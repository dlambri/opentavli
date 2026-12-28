import type { ClockPreset, ClockSettings, MatchStatus } from '@opentavli/protocol';
import type { MatchFormat, Player, RuleConfig } from '@opentavli/rules';
import { and, asc, count, eq, gt, inArray, sql } from 'drizzle-orm';
import type { Database } from '../db/database.ts';
import { matchActions, matches, matchPlayers, serverState } from '../db/schema.ts';
import type { LogEntry } from './match-state.ts';

export interface StoredPlayer {
  guestId: string;
  seedHash: string | null;
  seed: string | null;
}

export interface StoredMatch {
  id: string;
  status: MatchStatus;
  format: MatchFormat;
  config: RuleConfig;
  clock: ClockPreset;
  clockSettings: ClockSettings;
  rulesVersion: number;
  diceVersion: number;
  serverSeed: string | null;
  serverHash: string | null;
  createdAt: Date;
  /** By slot. The second player is missing while the match waits for one. */
  players: StoredPlayer[];
  log: LogEntry[];
  rematch: { id: string; by: Player } | null;
}

export type NewMatch = Omit<
  StoredMatch,
  'status' | 'serverSeed' | 'serverHash' | 'createdAt' | 'players' | 'log' | 'rematch'
> & {
  guestId: string;
  rematchOf: string | null;
};

const LIVE: MatchStatus[] = ['committing', 'revealing', 'playing'];

/** All reading and writing of matches. Each method is one transaction. */
export class MatchStore {
  readonly #db: Database;

  constructor(db: Database) {
    this.#db = db;
  }

  /** Returns false if the old match already has a rematch. */
  async create({ guestId, ...match }: NewMatch): Promise<boolean> {
    return this.#db.transaction(async (tx) => {
      const created = await tx
        .insert(matches)
        .values({ ...match, status: 'waiting' })
        .onConflictDoNothing({ target: matches.rematchOf })
        .returning({ id: matches.id });
      if (created.length === 0) return false;
      await tx.insert(matchPlayers).values({ matchId: match.id, slot: 0, guestId });
      return true;
    });
  }

  async load(id: string): Promise<StoredMatch | null> {
    // One snapshot for all four reads, so that they fit together.
    return this.#db.transaction(
      async (tx) => {
        const [match] = await tx.select().from(matches).where(eq(matches.id, id));
        if (!match) return null;
        const players = await tx
          .select()
          .from(matchPlayers)
          .where(eq(matchPlayers.matchId, id))
          .orderBy(asc(matchPlayers.slot));
        const log = await tx
          .select()
          .from(matchActions)
          .where(eq(matchActions.matchId, id))
          .orderBy(asc(matchActions.seq));
        const [next] = await tx
          .select({ id: matches.id, guestId: matchPlayers.guestId })
          .from(matches)
          .innerJoin(
            matchPlayers,
            and(eq(matchPlayers.matchId, matches.id), eq(matchPlayers.slot, 0)),
          )
          .where(eq(matches.rematchOf, id));
        return {
          ...match,
          players: players.map(({ guestId, seedHash, seed }) => ({ guestId, seedHash, seed })),
          log: log.map(({ key, at, action }) => ({ key, at, action })),
          rematch: next ? { id: next.id, by: next.guestId === players[0]?.guestId ? 0 : 1 } : null,
        };
      },
      { isolationLevel: 'repeatable read', accessMode: 'read only' },
    );
  }

  /** Seats the second player and fixes the server's seed. */
  async join(id: string, guestId: string, serverSeed: string, serverHash: string): Promise<void> {
    await this.#db.transaction(async (tx) => {
      await tx.insert(matchPlayers).values({ matchId: id, slot: 1, guestId });
      await tx
        .update(matches)
        .set({ status: 'committing', serverSeed, serverHash })
        .where(eq(matches.id, id));
    });
  }

  async saveSeedHash(id: string, slot: Player, seedHash: string, both: boolean): Promise<void> {
    await this.#db.transaction(async (tx) => {
      await tx
        .update(matchPlayers)
        .set({ seedHash })
        .where(and(eq(matchPlayers.matchId, id), eq(matchPlayers.slot, slot)));
      if (both) await tx.update(matches).set({ status: 'revealing' }).where(eq(matches.id, id));
    });
  }

  /** Records a seed. The last one also starts the match with its first actions. */
  async saveSeed(id: string, slot: Player, seed: string, start: LogEntry[] | null): Promise<void> {
    await this.#db.transaction(async (tx) => {
      await tx
        .update(matchPlayers)
        .set({ seed })
        .where(and(eq(matchPlayers.matchId, id), eq(matchPlayers.slot, slot)));
      if (!start) return;
      await tx
        .update(matches)
        .set({ status: 'playing', startedAt: sql`now()` })
        .where(eq(matches.id, id));
      await tx
        .insert(matchActions)
        .values(start.map((entry, seq) => ({ ...entry, seq, matchId: id })));
    });
  }

  /** Fails if another process has already written an action with the same number. */
  async append(
    id: string,
    firstSeq: number,
    entries: LogEntry[],
    finished: boolean,
  ): Promise<void> {
    await this.#db.transaction(async (tx) => {
      await tx
        .insert(matchActions)
        .values(entries.map((entry, i) => ({ ...entry, seq: firstSeq + i, matchId: id })));
      if (finished) {
        await tx
          .update(matches)
          .set({ status: 'finished', endedAt: sql`now()` })
          .where(eq(matches.id, id));
      }
    });
  }

  /** Cancels a match before its start. `failed` lists who made the seed exchange fail. */
  async cancel(id: string, failed: Player[]): Promise<void> {
    await this.#db.transaction(async (tx) => {
      await tx
        .update(matches)
        .set({ status: 'cancelled', endedAt: sql`now()` })
        .where(eq(matches.id, id));
      if (failed.length === 0) return;
      await tx
        .update(matchPlayers)
        .set({ seedFailedAt: sql`now()` })
        .where(and(eq(matchPlayers.matchId, id), inArray(matchPlayers.slot, failed)));
    });
  }

  async seedFailuresSince(guestId: string, since: Date): Promise<number> {
    const [row] = await this.#db
      .select({ n: count() })
      .from(matchPlayers)
      .where(and(eq(matchPlayers.guestId, guestId), gt(matchPlayers.seedFailedAt, since)));
    return row?.n ?? 0;
  }

  async liveIds(): Promise<string[]> {
    const rows = await this.#db
      .select({ id: matches.id })
      .from(matches)
      .where(inArray(matches.status, LIVE));
    return rows.map(({ id }) => id);
  }

  async lastAlive(): Promise<number | null> {
    const [row] = await this.#db.select().from(serverState);
    return row?.aliveAt ?? null;
  }

  async markAlive(aliveAt: number): Promise<void> {
    await this.#db
      .insert(serverState)
      .values({ id: 1, aliveAt })
      .onConflictDoUpdate({ target: serverState.id, set: { aliveAt } });
  }
}
