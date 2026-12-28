import { isStandardRules, type OpenMatch, type Opponent, type Pairing } from '@opentavli/protocol';
import { DEFAULT_CONFIG, type MatchFormat } from '@opentavli/rules';
import type { Redis } from 'ioredis';
import { AppError } from '../errors.ts';
import { identityOf, idsOf, type Identity, type Viewer } from '../sessions.ts';
import type { OpenInvitation } from './live-match.ts';
import type { MatchService } from './match-service.ts';

const KEY = 'lobby';

interface Entry extends Omit<OpenMatch, 'own'> {
  hostId: string;
  createdAt: number;
}

const formatKey = (format: MatchFormat): string =>
  format.type === 'tavli'
    ? `tavli ${format.target}`
    : `${format.variant} ${format.type === 'game' ? 1 : format.target}`;

/**
 * The open invitations, in Redis. An entry exists only while its host is connected, and whoever
 * removes it has claimed it. The matches themselves stay in PostgreSQL, so everything here can be
 * lost and is listed again by the next sweep.
 */
export class LobbyStore {
  readonly #redis: Redis;

  constructor(redis: Redis) {
    this.#redis = redis;
  }

  async clear(): Promise<void> {
    await this.#redis.del(KEY);
  }

  async put({ config, players, createdAt, ...match }: OpenInvitation): Promise<void> {
    const [host] = players;
    if (!host?.playerId) return;
    const entry: Entry = {
      id: match.id,
      format: match.format,
      clock: match.clock,
      rated: match.rated,
      standardRules: isStandardRules(config),
      host: host.view,
      hostId: host.playerId,
      createdAt: createdAt.getTime(),
    };
    await this.#redis.hset(KEY, match.id, JSON.stringify(entry));
  }

  /** Returns whether the entry was still there. */
  async remove(id: string): Promise<boolean> {
    return (await this.#redis.hdel(KEY, id)) === 1;
  }

  /** The longest waiting first. */
  async all(): Promise<Entry[]> {
    const values = await this.#redis.hvals(KEY);
    return values
      .map((value) => JSON.parse(value) as Entry)
      .sort((a, b) => a.createdAt - b.createdAt);
  }
}

/** Lets people find opponents: a list of open matches, and quick pairing. */
export class Lobby {
  readonly #store: LobbyStore;
  readonly #service: MatchService;
  #queue: Promise<unknown> = Promise.resolve();

  constructor(store: LobbyStore, service: MatchService) {
    this.#store = store;
    this.#service = service;
  }

  async list(viewer: Viewer): Promise<OpenMatch[]> {
    const ids = idsOf(viewer);
    const identity = identityOf(viewer);
    const blocked = identity ? await this.#service.blocked(identity) : [];
    const entries = (await this.#store.all()).filter(({ hostId }) => !blocked.includes(hostId));
    return entries.map((entry) => {
      const { id, format, clock, rated, standardRules, host, hostId } = entry;
      return { id, format, clock, rated, standardRules, host, own: ids.includes(hostId) };
    });
  }

  /** Withdraws the viewer's own entries, so that nobody is seated in two new matches at once. */
  async withdrawOwn(viewer: Viewer, except?: string): Promise<void> {
    const ids = idsOf(viewer);
    const own = (await this.#store.all()).filter(
      ({ id, hostId }) => ids.includes(hostId) && id !== except,
    );
    await this.#service.withdraw(own.map(({ id }) => id));
  }

  /**
   * Joins the best open match with the same terms, or opens a new one. One request at a time, so
   * that two people who ask together find each other.
   */
  pair(identity: Identity, viewer: Viewer, terms: Pairing): Promise<string> {
    const run = this.#queue.then(() => this.#pair(identity, viewer, terms));
    this.#queue = run.catch(() => undefined);
    return run;
  }

  async #pair(identity: Identity, viewer: Viewer, terms: Pairing): Promise<string> {
    if (terms.rated && identity.kind !== 'account') throw new AppError('signIn');
    await this.#service.checkFailures(identity);
    await this.withdrawOwn(viewer);
    const ids = idsOf(viewer);
    const blocked = await this.#service.blocked(identity);
    const candidates = (await this.#store.all()).filter(
      (entry) =>
        entry.standardRules &&
        entry.rated === terms.rated &&
        entry.clock === terms.clock &&
        formatKey(entry.format) === formatKey(terms.format) &&
        !ids.includes(entry.hostId) &&
        !blocked.includes(entry.hostId),
    );
    if (terms.rated) {
      const own = await this.#service.ratingOf(identity, terms.format);
      const distance = (host: Opponent) => Math.abs((host.rating?.value ?? own) - own);
      candidates.sort((a, b) => distance(a.host) - distance(b.host));
    }
    for (const { id } of candidates) {
      if (!(await this.#store.remove(id))) continue;
      try {
        await this.#service.join(id, identity, viewer);
        return id;
      } catch (error) {
        // The host has just left. There may be another one.
        if (!(error instanceof AppError)) throw error;
      }
    }
    return this.#service.create(identity, { ...terms, config: DEFAULT_CONFIG, lobby: true });
  }
}
