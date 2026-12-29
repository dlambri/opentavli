import { commitSeed, createSeed, DICE_PROTOCOL_VERSION } from '@opentavli/dice';
import {
  categoryOf,
  isStandardRules,
  type ClockPreset,
  type ClockSettings,
  type CreateMatch,
  type LiveMatchInfo,
} from '@opentavli/protocol';
import { DEFAULT_CONFIG, RULES_VERSION, RulesError, type MatchFormat } from '@opentavli/rules';
import { randomInt } from 'node:crypto';
import { AppError } from '../errors.ts';
import { checkSuspension, identityOf, idsOf, type Identity, type Viewer } from '../sessions.ts';
import { invitationExpired, LiveMatch } from './live-match.ts';
import type { LobbyStore } from './lobby.ts';
import type { MatchStore } from './match-store.ts';

export interface MatchServiceOptions {
  store: MatchStore;
  lobby: LobbyStore;
  clockFor: (preset: ClockPreset, format: MatchFormat) => ClockSettings;
  seedTimeoutMs: number;
  onError: (error: unknown) => void;
}

/** A player who breaks this many seed exchanges in an hour must wait. */
const MAX_SEED_FAILURES = 3;
const FAILURE_WINDOW_MS = 60 * 60 * 1000;

/** How long matches stay that never started. */
const KEEP_UNPLAYED_MS = 7 * 24 * 60 * 60 * 1000;

const ID_CHARACTERS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
/** For matches and tournaments. */
export const createId = (): string =>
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

  async create(host: Identity, request: CreateMatch): Promise<string> {
    const id = await this.#create(host, request, null);
    if (id === null) throw new AppError('unavailable');
    if (request.lobby) await this.#list(await this.get(id));
    return id;
  }

  /** Returns null if the old match already has a rematch. */
  async #create(
    host: Identity,
    request: CreateMatch,
    rematchOf: string | null,
  ): Promise<string | null> {
    const { format, config, clock, rated, lobby } = request;
    if (rated && host.kind !== 'account') throw new AppError('signIn');
    if (rated && !isStandardRules(config)) throw new AppError('invalid');
    await this.checkFailures(host);
    const id = createId();
    const created = await this.#options.store.create({
      id,
      format,
      config,
      rated,
      lobby,
      clock,
      clockSettings: this.#options.clockFor(clock, format),
      rulesVersion: RULES_VERSION,
      diceVersion: DICE_PROTOCOL_VERSION,
      host,
      rematchOf,
    });
    return created ? id : null;
  }

  /** Starts a match of a tournament. Both players must appear within the time for their seeds. */
  async startTournamentMatch(
    terms: { id: string; format: MatchFormat; clock: ClockPreset; rated: boolean },
    userIds: readonly [string, string],
  ): Promise<string> {
    const { format, clock, rated } = terms;
    const id = createId();
    const serverSeed = createSeed();
    await this.#options.store.createSeated(
      {
        id,
        format,
        config: DEFAULT_CONFIG,
        rated,
        lobby: false,
        clock,
        clockSettings: this.#options.clockFor(clock, format),
        rulesVersion: RULES_VERSION,
        diceVersion: DICE_PROTOCOL_VERSION,
        tournamentId: terms.id,
        serverSeed,
        serverHash: commitSeed(serverSeed),
      },
      userIds,
    );
    await this.get(id);
    return id;
  }

  /** Matches that everyone may find and watch, or those of one tournament. */
  watchable(tournamentId?: string): Promise<LiveMatchInfo[]> {
    return this.#options.store.watchable(tournamentId);
  }

  /** The accounts that this person has blocked or is blocked by. */
  async blocked({ kind, id }: Identity): Promise<string[]> {
    return kind === 'account' ? this.#options.store.blocked(id) : [];
  }

  /** Ends everything that an account waits for or plays. */
  async forfeitAll(userId: string): Promise<void> {
    for (const id of await this.#options.store.unfinishedOf(userId)) {
      try {
        const match = await this.get(id);
        const slot = match.slotOf([userId]);
        if (slot !== null) await match.forfeit(slot);
      } catch (error) {
        // The match has ended by itself, or its rules are too old to continue.
        if (!(error instanceof AppError || error instanceof RulesError)) throw error;
      }
    }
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

  async join(id: string, visitor: Identity, viewer: Viewer): Promise<LiveMatch> {
    const match = await this.get(id);
    if (match.slotOf(idsOf(viewer)) !== null) return match;
    await this.checkFailures(visitor);
    const blocked = await this.blocked(visitor);
    if (match.playerIds().some((host) => host !== null && blocked.includes(host))) {
      throw new AppError('notAllowed');
    }
    await match.join(visitor);
    return match;
  }

  /** Withdraws invitations, except those that someone has just accepted. */
  async withdraw(ids: readonly string[]): Promise<void> {
    for (const id of ids) {
      try {
        await (await this.get(id)).cancelInvitation();
      } catch (error) {
        if (!(error instanceof AppError)) throw error;
      }
    }
  }

  async ratingOf({ id }: Identity, format: MatchFormat): Promise<number> {
    return this.#options.store.rating(id, categoryOf(format));
  }

  /** Offers a new match to the same opponent, or returns the one already offered. */
  async rematch(id: string, viewer: Viewer): Promise<string> {
    checkSuspension(viewer);
    const match = await this.get(id);
    const slot = match.slotOf(idsOf(viewer));
    const host = identityOf(viewer);
    if (slot === null || !host) throw new AppError('notAllowed');
    const { status, format, config, clock, rated, tournamentId } = match.info(slot);
    if (status !== 'finished' || tournamentId !== null) throw new AppError('invalid');
    const created = await this.#create(host, { format, config, clock, rated, lobby: false }, id);
    if (created) {
      match.offerRematch({ id: created, by: slot });
      return created;
    }
    const stored = await this.#options.store.load(id);
    if (!stored?.rematch) throw new AppError('unavailable');
    return stored.rematch.id;
  }

  /** How many matches are in memory. */
  get size(): number {
    return this.#live.size;
  }

  /** Removes old invitations that led to no match. */
  async cleanUp(): Promise<void> {
    await this.#options.store.deleteUnplayed(new Date(Date.now() - KEEP_UNPLAYED_MS));
  }

  async heartbeat(): Promise<void> {
    await this.#options.store.markAlive(Date.now());
  }

  /** Regular care: sends heartbeats and drops matches from memory that nobody uses. */
  async sweep(): Promise<void> {
    for (const [id, loading] of [...this.#live]) {
      const match = await loading.catch(() => null);
      if (match?.openInvitation()) await this.#list(match);
      else await match?.withdrawIfAbandoned().catch(this.#options.onError);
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
      onInvitation: () => void this.#list(match),
    });
    return match;
  }

  async #forget(id: string, match: LiveMatch): Promise<void> {
    const current = this.#live.get(id);
    if (current && (await current) === match && this.#live.get(id) === current) {
      this.#live.delete(id);
    }
  }

  /** Brings the lobby up to date with a match. The next sweep makes up for a failure. */
  async #list(match: LiveMatch): Promise<void> {
    const { lobby, onError } = this.#options;
    const invitation = match.openInvitation();
    try {
      if (invitation) await lobby.put(invitation);
      else await lobby.remove(match.info(null).id);
    } catch (error) {
      onError(error);
    }
  }

  async checkFailures(identity: Identity): Promise<void> {
    const since = new Date(Date.now() - FAILURE_WINDOW_MS);
    const failures = await this.#options.store.seedFailuresSince(identity, since);
    if (failures >= MAX_SEED_FAILURES) throw new AppError('tooMany');
  }
}
