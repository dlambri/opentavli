import { DICE_PROTOCOL_VERSION } from '@opentavli/dice';
import type { ClockPreset, ClockSettings, CreateMatch } from '@opentavli/protocol';
import { RULES_VERSION, RulesError, type MatchFormat } from '@opentavli/rules';
import { randomInt } from 'node:crypto';
import { AppError } from '../errors.ts';
import { invitationExpired, LiveMatch } from './live-match.ts';
import type { MatchStore } from './match-store.ts';

export interface MatchServiceOptions {
  store: MatchStore;
  clockFor: (preset: ClockPreset, format: MatchFormat) => ClockSettings;
  seedTimeoutMs: number;
  onError: (error: unknown) => void;
}

/** A player who breaks this many seed exchanges in an hour must wait. */
const MAX_SEED_FAILURES = 3;
const FAILURE_WINDOW_MS = 60 * 60 * 1000;

const ID_CHARACTERS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
const createId = (): string =>
  Array.from({ length: 12 }, () => ID_CHARACTERS[randomInt(ID_CHARACTERS.length)]).join('');

/** Finds, creates and connects matches. One server process owns all live matches. */
export class MatchService {
  readonly #options: MatchServiceOptions;
  readonly #live = new Map<string, Promise<LiveMatch>>();

  constructor(options: MatchServiceOptions) {
    this.#options = options;
  }

  /** Takes up the unfinished matches, without charging players for the server's downtime. */
  async resumeAll(): Promise<void> {
    const { store } = this.#options;
    const now = Date.now();
    const downSince = (await store.lastAlive()) ?? now;
    for (const id of await store.liveIds()) {
      try {
        const match = await this.get(id);
        await match.resume(downSince, now);
      } catch (error) {
        // One match that cannot be replayed must not keep the server from starting.
        if (!(error instanceof AppError || error instanceof RulesError)) throw error;
        this.#options.onError(error);
      }
    }
    await store.markAlive(now);
  }

  async create(guestId: string, request: CreateMatch, rematchOf: string | null = null) {
    await this.#checkFailures(guestId);
    const id = createId();
    const { format, config, clock } = request;
    const created = await this.#options.store.create({
      id,
      format,
      config,
      clock,
      clockSettings: this.#options.clockFor(clock, format),
      rulesVersion: RULES_VERSION,
      diceVersion: DICE_PROTOCOL_VERSION,
      guestId,
      rematchOf,
    });
    return created ? id : null;
  }

  async get(id: string): Promise<LiveMatch> {
    const known = this.#live.get(id);
    if (known) return known;
    const loading = this.#load(id);
    this.#live.set(id, loading);
    try {
      return await loading;
    } catch (error) {
      if (this.#live.get(id) === loading) this.#live.delete(id);
      throw error;
    }
  }

  async join(id: string, guestId: string): Promise<LiveMatch> {
    const match = await this.get(id);
    if (match.slotOf(guestId) !== null) return match;
    await this.#checkFailures(guestId);
    await match.join(guestId);
    return match;
  }

  /** Offers a new match to the same opponent, or returns the one already offered. */
  async rematch(id: string, guestId: string): Promise<string> {
    const match = await this.get(id);
    const slot = match.slotOf(guestId);
    if (slot === null) throw new AppError('notAllowed');
    const { status, format, config, clock } = match.info(slot);
    if (status !== 'finished') throw new AppError('invalid');
    const created = await this.create(guestId, { format, config, clock }, id);
    if (created) {
      match.offerRematch({ id: created, by: slot });
      return created;
    }
    const stored = await this.#options.store.load(id);
    if (!stored?.rematch) throw new AppError('unavailable');
    return stored.rematch.id;
  }

  async heartbeat(): Promise<void> {
    await this.#options.store.markAlive(Date.now());
  }

  /** Regular care: sends heartbeats and drops matches from memory that nobody uses. */
  async sweep(): Promise<void> {
    for (const [id, loading] of [...this.#live]) {
      const match = await loading.catch(() => null);
      if (match?.retire()) this.#live.delete(id);
      else match?.heartbeat();
    }
  }

  async close(): Promise<void> {
    const matches = await Promise.allSettled([...this.#live.values()]);
    this.#live.clear();
    await Promise.all(
      matches.flatMap((match) => (match.status === 'fulfilled' ? [match.value.close()] : [])),
    );
  }

  async #load(id: string): Promise<LiveMatch> {
    const { store, seedTimeoutMs, onError } = this.#options;
    const stored = await store.load(id);
    if (!stored) throw new AppError('notFound');
    // Until the rules change there is one version, and old matches must not run on new rules.
    if (stored.rulesVersion !== RULES_VERSION) throw new AppError('unavailable');
    if (invitationExpired(stored)) stored.status = 'cancelled';
    const match = new LiveMatch(stored, {
      store,
      seedTimeoutMs,
      onError,
      onAbandon: () => {
        void this.#forget(id, match);
      },
    });
    return match;
  }

  async #forget(id: string, match: LiveMatch): Promise<void> {
    const current = this.#live.get(id);
    if (current && (await current) === match && this.#live.get(id) === current) {
      this.#live.delete(id);
    }
  }

  async #checkFailures(guestId: string): Promise<void> {
    const since = new Date(Date.now() - FAILURE_WINDOW_MS);
    const failures = await this.#options.store.seedFailuresSince(guestId, since);
    if (failures >= MAX_SEED_FAILURES) throw new AppError('tooMany');
  }
}
