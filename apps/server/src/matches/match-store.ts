import type {
  ChatMessage,
  ChatRefusal,
  ClockPreset,
  ClockSettings,
  LiveMatchInfo,
  MatchStatus,
  Opponent,
  Rating,
  RatingCategory,
  RatingChange,
} from '@opentavli/protocol';
import type { MatchFormat, Player, RuleConfig } from '@opentavli/rules';
import {
  and,
  asc,
  count,
  desc,
  eq,
  gt,
  inArray,
  isNotNull,
  lt,
  ne,
  not,
  or,
  sql,
  type SQL,
} from 'drizzle-orm';
import type { Database, Transaction } from '../db/database.ts';
import {
  blocks,
  chatMessages,
  matchActions,
  matches,
  matchPlayers,
  ratingChanges,
  ratings,
  serverState,
  tournamentPlayers,
  users,
} from '../db/schema.ts';
import { applyRatings, viewRating } from '../ratings/rating-store.ts';
import type { Identity } from '../sessions.ts';
import type { LogEntry } from './match-state.ts';

export interface StoredPlayer {
  /** The id of the guest or the account, or null after the account has been deleted. */
  playerId: string | null;
  view: Opponent;
  seedHash: string | null;
  seed: string | null;
}

export interface StoredMatch {
  id: string;
  status: MatchStatus;
  format: MatchFormat;
  config: RuleConfig;
  category: RatingCategory;
  rated: boolean;
  lobby: boolean;
  clock: ClockPreset;
  clockSettings: ClockSettings;
  rulesVersion: number;
  diceVersion: number;
  serverSeed: string | null;
  serverHash: string | null;
  createdAt: Date;
  endedAt: Date | null;
  tournamentId: string | null;
  /** The account that is meant to join, if the host has named one. */
  invited: { id: string; name: string } | null;
  /** By slot. The second player is missing while the match waits for one. */
  players: StoredPlayer[];
  log: LogEntry[];
  ratingChanges: [RatingChange, RatingChange] | null;
  rematch: { id: string; by: Player } | null;
  chat: ChatMessage[];
}

/** How a match ended, as it is written with the last action. */
export interface Outcome {
  winner: Player | null;
  scores: readonly [number, number];
  endedBy: 'play' | 'resignation' | 'timeout';
}

export type NewMatch = Omit<
  StoredMatch,
  | 'status'
  | 'category'
  | 'serverSeed'
  | 'serverHash'
  | 'createdAt'
  | 'endedAt'
  | 'tournamentId'
  | 'invited'
  | 'players'
  | 'log'
  | 'ratingChanges'
  | 'rematch'
  | 'chat'
> & {
  host: Identity;
  rematchOf: string | null;
  invitedId: string | null;
};

export const LIVE: MatchStatus[] = ['committing', 'revealing', 'playing'];
/** Nobody waits long for a match with a clock. */
const hasClock = ne(matches.clock, 'unlimited');

const MAX_WATCHABLE = 50;
const MAX_CURRENT = 50;

/** Whether something happened lately in a match, which a match with a clock always means. */
export const isLively = (id: SQL | typeof matches.id, clock: SQL | typeof matches.clock): SQL =>
  sql`(${clock} <> 'unlimited' OR EXISTS (SELECT 1 FROM match_actions a WHERE a.match_id = ${id} AND a.at > extract(epoch FROM now() - interval '10 minutes') * 1000))`;

export function viewOpponent(player: {
  guestId: string | null;
  name: string | null;
  rating: Rating | null;
}): Opponent {
  const { guestId, name, rating } = player;
  if (name !== null) return { kind: 'account', name, rating };
  return { kind: guestId === null ? 'deleted' : 'guest', name: null, rating: null };
}

const seatOf = ({ kind, id }: Identity) => (kind === 'guest' ? { guestId: id } : { userId: id });
const isSeat = (identity: Identity) =>
  eq(identity.kind === 'guest' ? matchPlayers.guestId : matchPlayers.userId, identity.id);

/** The players by slot, with their names and ratings. */
async function loadPlayers(tx: Transaction, id: string) {
  const rows = await tx
    .select({ player: matchPlayers, name: users.name, rating: ratings, change: ratingChanges })
    .from(matchPlayers)
    .innerJoin(matches, eq(matches.id, matchPlayers.matchId))
    .leftJoin(users, eq(users.id, matchPlayers.userId))
    .leftJoin(
      ratings,
      and(eq(ratings.userId, matchPlayers.userId), eq(ratings.category, matches.category)),
    )
    .leftJoin(
      ratingChanges,
      and(
        eq(ratingChanges.matchId, matchPlayers.matchId),
        eq(ratingChanges.slot, matchPlayers.slot),
      ),
    )
    .where(eq(matchPlayers.matchId, id))
    .orderBy(asc(matchPlayers.slot));
  const players = rows.map(({ player, name, rating, change }): StoredPlayer => {
    const { guestId, userId, seedHash, seed } = player;
    // After a rated match, the rating that the player had in it.
    const shown = change
      ? { value: Math.round(change.before), provisional: change.provisional }
      : viewRating(rating ?? undefined);
    return {
      playerId: userId ?? guestId,
      view: viewOpponent({ guestId, name, rating: shown }),
      seedHash,
      seed,
    };
  });
  const [first, second] = rows.map(
    ({ change }) =>
      change && { before: Math.round(change.before), after: Math.round(change.after) },
  );
  const changes: StoredMatch['ratingChanges'] = first && second ? [first, second] : null;
  return { players, ratingChanges: changes };
}

/** All reading and writing of matches. Each method is one transaction. */
export class MatchStore {
  readonly #db: Database;

  constructor(db: Database) {
    this.#db = db;
  }

  /** Returns false if the old match already has a rematch. */
  async create({ host, ...match }: NewMatch): Promise<boolean> {
    return this.#db.transaction(async (tx) => {
      const created = await tx
        .insert(matches)
        .values({ ...match, status: 'waiting' })
        .onConflictDoNothing({ target: matches.rematchOf })
        .returning({ id: matches.id });
      if (created.length === 0) return false;
      await tx.insert(matchPlayers).values({ matchId: match.id, slot: 0, ...seatOf(host) });
      return true;
    });
  }

  /** Creates a match of a tournament with both players in their seats. */
  async createSeated(
    match: Omit<NewMatch, 'host' | 'rematchOf' | 'invitedId'> & {
      tournamentId: string;
      serverSeed: string;
      serverHash: string;
    },
    userIds: readonly [string, string],
  ): Promise<void> {
    await this.#db.transaction(async (tx) => {
      await tx.insert(matches).values({ ...match, status: 'committing' });
      await tx.insert(matchPlayers).values([
        { matchId: match.id, slot: 0, userId: userIds[0] },
        { matchId: match.id, slot: 1, userId: userIds[1] },
      ]);
    });
  }

  async load(id: string): Promise<StoredMatch | null> {
    // One snapshot for all four reads, so that they fit together.
    return this.#db.transaction(
      async (tx) => {
        const [row] = await tx
          .select({ match: matches, invited: { id: users.id, name: users.name } })
          .from(matches)
          .leftJoin(users, eq(users.id, matches.invitedId))
          .where(eq(matches.id, id));
        if (!row) return null;
        const { match, invited } = row;
        const { players, ratingChanges: changes } = await loadPlayers(tx, id);
        const log = await tx
          .select()
          .from(matchActions)
          .where(eq(matchActions.matchId, id))
          .orderBy(asc(matchActions.seq));
        const chat = await tx
          .select()
          .from(chatMessages)
          .where(eq(chatMessages.matchId, id))
          .orderBy(asc(chatMessages.at));
        const [next] = await tx
          .select({
            id: matches.id,
            guestId: matchPlayers.guestId,
            userId: matchPlayers.userId,
          })
          .from(matches)
          .innerJoin(
            matchPlayers,
            and(eq(matchPlayers.matchId, matches.id), eq(matchPlayers.slot, 0)),
          )
          .where(eq(matches.rematchOf, id));
        return {
          ...match,
          invited,
          players,
          ratingChanges: changes,
          log: log.map(({ key, at, action }) => ({ key, at, action })),
          chat: chat.map(({ id: messageId, slot, at, content }) => ({
            id: messageId,
            slot,
            at: at.toISOString(),
            content,
          })),
          rematch: next
            ? {
                id: next.id,
                by: (next.userId ?? next.guestId) === players[0]?.playerId ? 0 : 1,
              }
            : null,
        };
      },
      { isolationLevel: 'repeatable read', accessMode: 'read only' },
    );
  }

  /** Seats the second player and fixes the server's seed. */
  async join(
    id: string,
    visitor: Identity,
    serverSeed: string,
    serverHash: string,
  ): Promise<StoredPlayer[]> {
    return this.#db.transaction(async (tx) => {
      await tx.insert(matchPlayers).values({ matchId: id, slot: 1, ...seatOf(visitor) });
      await tx
        .update(matches)
        .set({ status: 'committing', serverSeed, serverHash })
        .where(eq(matches.id, id));
      return (await loadPlayers(tx, id)).players;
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

  /**
   * Writes new actions. The last ones come with the outcome, which also updates the ratings, all
   * or nothing. Fails if an action with the same number exists or the match has finished already.
   */
  async append(
    id: string,
    firstSeq: number,
    entries: LogEntry[],
    outcome: Outcome | null,
    status: MatchStatus,
  ): Promise<StoredMatch['ratingChanges']> {
    const write = (db: Database | Transaction) =>
      db
        .insert(matchActions)
        .values(entries.map((entry, i) => ({ ...entry, seq: firstSeq + i, matchId: id })));
    // Nearly every action. One statement is all or nothing by itself, and needs one round trip.
    if (!outcome) {
      const pausing = entries.some(
        ({ action: { type } }) => type === 'pause' || type === 'continue',
      );
      if (!pausing) await write(this.#db);
      else {
        await this.#db.transaction(async (tx) => {
          await write(tx);
          await tx.update(matches).set({ status }).where(eq(matches.id, id));
        });
      }
      return null;
    }
    return this.#db.transaction(async (tx) => {
      await write(tx);
      const { winner, scores, endedBy } = outcome;
      const [match] = await tx
        .update(matches)
        .set({
          status: 'finished',
          endedAt: sql`now()`,
          winner,
          scores: [scores[0], scores[1]],
          endedBy,
        })
        .where(and(eq(matches.id, id), inArray(matches.status, ['playing', 'paused'])))
        .returning({ rated: matches.rated, category: matches.category });
      if (!match) throw new Error('The match is not being played');
      if (!match.rated) return null;
      const seats = await tx
        .select({ userId: matchPlayers.userId })
        .from(matchPlayers)
        .where(eq(matchPlayers.matchId, id))
        .orderBy(asc(matchPlayers.slot));
      const [first, second] = seats;
      if (!first?.userId || !second?.userId) throw new Error('A rated match needs two accounts');
      const userIds = [first.userId, second.userId] as const;
      await applyRatings(tx, { matchId: id, category: match.category, userIds, winner });
      return (await loadPlayers(tx, id)).ratingChanges;
    });
  }

  /** Cancels a match before its start. `failed` lists who made the seed exchange fail. */
  async cancel(id: string, failed: Player[]): Promise<void> {
    await this.#db.transaction(async (tx) => {
      const [match] = await tx
        .update(matches)
        .set({ status: 'cancelled', endedAt: sql`now()` })
        .where(eq(matches.id, id))
        .returning({ tournamentId: matches.tournamentId });
      if (failed.length === 0) return;
      const missing = await tx
        .update(matchPlayers)
        .set({ seedFailedAt: sql`now()` })
        .where(and(eq(matchPlayers.matchId, id), inArray(matchPlayers.slot, failed)))
        .returning({ userId: matchPlayers.userId });
      if (!match?.tournamentId) return;
      // Someone who does not appear gets no more matches until they come back by themselves.
      await tx
        .update(tournamentPlayers)
        .set({ active: false })
        .where(
          and(
            eq(tournamentPlayers.tournamentId, match.tournamentId),
            inArray(
              tournamentPlayers.userId,
              missing.flatMap(({ userId }) => userId ?? []),
            ),
          ),
        );
    });
  }

  async seedFailuresSince(identity: Identity, since: Date): Promise<number> {
    const [row] = await this.#db
      .select({ n: count() })
      .from(matchPlayers)
      .where(and(isSeat(identity), gt(matchPlayers.seedFailedAt, since)));
    return row?.n ?? 0;
  }

  async rating(userId: string, category: RatingCategory): Promise<number> {
    const [row] = await this.#db
      .select()
      .from(ratings)
      .where(and(eq(ratings.userId, userId), eq(ratings.category, category)));
    return viewRating(row).value;
  }

  /** Returns why the message was refused, or null once it is stored. */
  async saveChat(matchId: string, message: ChatMessage): Promise<ChatRefusal | null> {
    return this.#db.transaction(async (tx) => {
      const seats = await tx
        .select({
          slot: matchPlayers.slot,
          userId: matchPlayers.userId,
          mutedUntil: users.mutedUntil,
          suspendedUntil: users.suspendedUntil,
          disabledAt: users.disabledAt,
        })
        .from(matchPlayers)
        .leftJoin(users, eq(users.id, matchPlayers.userId))
        .where(eq(matchPlayers.matchId, matchId));
      const own = seats.find(({ slot }) => slot === message.slot);
      const other = seats.find(({ slot }) => slot !== message.slot);
      const userId = own?.userId ?? null;
      if ('text' in message.content && userId === null) return 'signIn';
      const now = new Date();
      const silent = [own?.mutedUntil, own?.suspendedUntil].some((until) => until && until > now);
      // The page of a disabled account can still be open.
      if (silent || own?.disabledAt) return 'muted';
      if (userId && other?.userId && (await this.blocked(userId, tx)).includes(other.userId)) {
        return 'off';
      }
      await tx
        .insert(chatMessages)
        .values({ ...message, at: new Date(message.at), matchId, userId })
        .onConflictDoNothing();
      return null;
    });
  }

  /** The accounts that this one has blocked or is blocked by. */
  async blocked(userId: string, db: Database | Transaction = this.#db): Promise<string[]> {
    const rows = await db
      .select()
      .from(blocks)
      .where(or(eq(blocks.userId, userId), eq(blocks.targetId, userId)));
    return rows.map((row) => (row.userId === userId ? row.targetId : row.userId));
  }

  /** The matches that someone waits for or plays. */
  async unfinishedOf(userId: string): Promise<string[]> {
    const rows = await this.#db
      .select({ id: matches.id })
      .from(matchPlayers)
      .innerJoin(matches, eq(matches.id, matchPlayers.matchId))
      .where(
        and(
          eq(matchPlayers.userId, userId),
          inArray(matches.status, ['waiting', 'paused', ...LIVE]),
        ),
      );
    return rows.map(({ id }) => id);
  }

  /** The matches in play or paused of someone with these ids, the latest first. */
  async currentOf(ids: readonly string[]): Promise<string[]> {
    if (ids.length === 0) return [];
    const rows = await this.#db
      .select({ id: matches.id })
      .from(matchPlayers)
      .innerJoin(matches, eq(matches.id, matchPlayers.matchId))
      .where(
        and(
          or(inArray(matchPlayers.userId, [...ids]), inArray(matchPlayers.guestId, [...ids])),
          inArray(matches.status, ['playing', 'paused']),
        ),
      )
      .orderBy(desc(matches.startedAt))
      .limit(MAX_CURRENT);
    return rows.map(({ id }) => id);
  }

  /** The open matches to which an account is invited, and who invites it. Newest first. */
  async invitationsFor(userId: string): Promise<{ id: string; hostId: string | null }[]> {
    return this.#db
      .select({ id: matches.id, hostId: matchPlayers.userId })
      .from(matches)
      .innerJoin(matchPlayers, eq(matchPlayers.matchId, matches.id))
      .where(and(eq(matches.invitedId, userId), eq(matches.status, 'waiting')))
      .orderBy(desc(matches.createdAt))
      .limit(MAX_CURRENT);
  }

  /** The open matches to which an account invites someone. */
  async invitationsBy(userId: string): Promise<{ id: string; invitedId: string | null }[]> {
    return this.#db
      .select({ id: matches.id, invitedId: matches.invitedId })
      .from(matches)
      .innerJoin(matchPlayers, eq(matchPlayers.matchId, matches.id))
      .where(
        and(
          eq(matchPlayers.userId, userId),
          eq(matches.status, 'waiting'),
          isNotNull(matches.invitedId),
        ),
      );
  }

  /** Paused matches and matches without a limit in which nothing has happened since a time. */
  async dormantSince(before: number): Promise<string[]> {
    const rows = await this.#db
      .select({ id: matches.id })
      .from(matches)
      .where(
        and(
          or(eq(matches.status, 'paused'), and(eq(matches.status, 'playing'), not(hasClock))),
          sql`NOT EXISTS (SELECT 1 FROM ${matchActions} WHERE ${matchActions.matchId} = ${matches.id} AND ${matchActions.at} >= ${before})`,
        ),
      );
    return rows.map(({ id }) => id);
  }

  /** Matches in play that everyone may find, or only those of one tournament. Newest first. */
  async watchable(tournamentId?: string): Promise<LiveMatchInfo[]> {
    const isPublic: SQL | undefined =
      tournamentId === undefined
        ? or(matches.lobby, isNotNull(matches.tournamentId))
        : eq(matches.tournamentId, tournamentId);
    const rows = await this.#db
      .select()
      .from(matches)
      .where(and(eq(matches.status, 'playing'), isPublic, isLively(matches.id, matches.clock)))
      .orderBy(desc(matches.startedAt))
      .limit(MAX_WATCHABLE);
    const seats = await this.seatsOf(rows.map(({ id }) => id));
    return rows.flatMap(({ id, format, clock, rated }) => {
      const players = seats.get(id);
      return players ? [{ id, format, clock, rated, players }] : [];
    });
  }

  /** Both players of several matches, with their current ratings. */
  async seatsOf(ids: readonly string[]): Promise<Map<string, [Opponent, Opponent]>> {
    if (ids.length === 0) return new Map();
    const seats = await this.#db
      .select({ player: matchPlayers, name: users.name, rating: ratings })
      .from(matchPlayers)
      .innerJoin(matches, eq(matches.id, matchPlayers.matchId))
      .leftJoin(users, eq(users.id, matchPlayers.userId))
      .leftJoin(
        ratings,
        and(eq(ratings.userId, matchPlayers.userId), eq(ratings.category, matches.category)),
      )
      .where(inArray(matchPlayers.matchId, [...ids]));
    const found = new Map<string, [Opponent, Opponent]>();
    for (const id of ids) {
      const [first, second] = ([0, 1] as const).map((slot) => {
        const seat = seats.find(({ player }) => player.matchId === id && player.slot === slot);
        return (
          seat &&
          viewOpponent({
            guestId: seat.player.guestId,
            name: seat.name,
            rating: viewRating(seat.rating ?? undefined),
          })
        );
      });
      if (first && second) found.set(id, [first, second]);
    }
    return found;
  }

  async liveIds(): Promise<string[]> {
    const rows = await this.#db
      .select({ id: matches.id })
      .from(matches)
      .where(and(inArray(matches.status, LIVE), hasClock));
    return rows.map(({ id }) => id);
  }

  /** Deletes matches that never started and were created before a time. */
  async deleteUnplayed(before: Date): Promise<void> {
    await this.#db
      .delete(matches)
      .where(and(inArray(matches.status, ['waiting', 'cancelled']), lt(matches.createdAt, before)));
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
