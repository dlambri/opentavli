import {
  categoryOf,
  MAX_TOURNAMENT_AHEAD_MS,
  POINTS_FOR_DRAW,
  POINTS_FOR_WIN,
  type CreateTournament,
  type Standing,
  type Tournament,
  type TournamentPage,
} from '@opentavli/protocol';
import { randomInt } from 'node:crypto';
import { and, asc, count, desc, eq, gt, inArray, isNull, lte, sql } from 'drizzle-orm';
import type { Database } from '../db/database.ts';
import {
  auditLog,
  matches,
  matchPlayers,
  ratings,
  tournamentPlayers,
  tournaments,
  users,
} from '../db/schema.ts';
import { AppError } from '../errors.ts';
import { createId, type MatchService } from '../matches/match-service.ts';
import { LIVE } from '../matches/match-store.ts';
import { viewRating } from '../ratings/rating-store.ts';
import type { User } from '../sessions.ts';
import { pairUp } from './pairing.ts';

export interface TournamentsOptions {
  db: Database;
  service: MatchService;
  onError: (error: unknown) => void;
}

/** Someone whose page has not asked for this long gets no match. */
const PRESENT_MS = 15_000;
/** Old tournaments stay in the list for this long. Their pages stay for ever. */
const LISTED_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_LISTED = 100;
const SHOWN_STANDINGS = 100;

type Row = typeof tournaments.$inferSelect;

/**
 * Arena tournaments: whoever is free gets the next opponent until the time is up. Nothing about
 * the course of a tournament is stored. The status follows from its times, and the standings from
 * its finished matches, so a restart or a repeated ending changes nothing.
 */
export class Tournaments {
  readonly #db: Database;
  readonly #service: MatchService;
  readonly #onError: (error: unknown) => void;
  /** By tournament and account: when the page last asked, and since when the player is free. */
  readonly #present = new Map<string, number>();
  readonly #freeSince = new Map<string, number>();
  #pairing: Promise<void> | null = null;

  constructor({ db, service, onError }: TournamentsOptions) {
    this.#db = db;
    this.#service = service;
    this.#onError = onError;
  }

  async create(user: User, request: CreateTournament): Promise<string> {
    const { format, clock, rated, minutes } = request;
    const now = Date.now();
    // A start in the past, by a clock that is slightly wrong, means now.
    const startsAt = new Date(Math.max(now, Date.parse(request.startsAt)));
    if (startsAt.getTime() > now + MAX_TOURNAMENT_AHEAD_MS) throw new AppError('invalid');
    const endsAt = new Date(startsAt.getTime() + minutes * 60_000);
    const id = createId();
    await this.#db.transaction(async (tx) => {
      // The lock keeps two requests at once from both finding nothing planned.
      await tx.select({ id: users.id }).from(users).where(eq(users.id, user.id)).for('update');
      const [open] = await tx
        .select({ n: count() })
        .from(tournaments)
        .where(
          and(
            eq(tournaments.createdBy, user.id),
            isNull(tournaments.cancelledAt),
            gt(tournaments.endsAt, new Date(now)),
          ),
        );
      if (open && open.n > 0) throw new AppError('hasTournament');
      await tx
        .insert(tournaments)
        .values({ id, format, clock, rated, startsAt, endsAt, createdBy: user.id });
      await tx.insert(tournamentPlayers).values({ tournamentId: id, userId: user.id });
    });
    return id;
  }

  async list(): Promise<Tournament[]> {
    const rows = await this.#select()
      .where(
        and(
          isNull(tournaments.cancelledAt),
          gt(tournaments.endsAt, new Date(Date.now() - LISTED_MS)),
        ),
      )
      .orderBy(asc(tournaments.startsAt), asc(tournaments.id))
      .limit(MAX_LISTED);
    return rows.map(view);
  }

  async page(id: string, user: User | null): Promise<TournamentPage> {
    const row = await this.#find(id);
    const tournament = view(row);
    const [standings, live] = await Promise.all([
      this.#standings(row.tournament),
      this.#service.watchable(id),
    ]);
    const own = standings.find(({ userId }) => userId === user?.id);
    let matchId: string | null = null;
    if (own) {
      this.#present.set(key(id, own.userId), Date.now());
      const [match] = await this.#db
        .select({ id: matches.id })
        .from(matches)
        .innerJoin(matchPlayers, eq(matchPlayers.matchId, matches.id))
        .where(
          and(
            eq(matches.tournamentId, id),
            eq(matchPlayers.userId, own.userId),
            inArray(matches.status, LIVE),
          ),
        );
      matchId = match?.id ?? null;
    }
    return {
      tournament,
      standings: standings.slice(0, SHOWN_STANDINGS).map(({ standing }) => standing),
      matches: live,
      you: own ? { standing: own.standing, matchId } : null,
      mayCancel: user !== null && mayCancel(row, user),
    };
  }

  async join(id: string, user: User): Promise<void> {
    const { status } = view(await this.#find(id));
    if (status !== 'planned' && status !== 'running') throw new AppError('closed');
    await this.#db
      .insert(tournamentPlayers)
      .values({ tournamentId: id, userId: user.id })
      .onConflictDoUpdate({
        target: [tournamentPlayers.tournamentId, tournamentPlayers.userId],
        set: { active: true },
      });
    this.#present.set(key(id, user.id), Date.now());
  }

  /** Takes someone out of the pairing. Points from earlier matches stay in the standings. */
  async leave(id: string, userId: string): Promise<void> {
    const { status } = view(await this.#find(id));
    const seat = and(eq(tournamentPlayers.tournamentId, id), eq(tournamentPlayers.userId, userId));
    if (status === 'planned') await this.#db.delete(tournamentPlayers).where(seat);
    else await this.#db.update(tournamentPlayers).set({ active: false }).where(seat);
  }

  async leaveAll(userId: string): Promise<void> {
    await this.#db
      .update(tournamentPlayers)
      .set({ active: false })
      .where(eq(tournamentPlayers.userId, userId));
  }

  /** Matches that have begun are played to their end. */
  async cancel(id: string, user: User): Promise<void> {
    const row = await this.#find(id);
    if (!mayCancel(row, user)) throw new AppError('notAllowed');
    await this.#db.transaction(async (tx) => {
      const cancelled = await tx
        .update(tournaments)
        .set({ cancelledAt: new Date() })
        .where(and(eq(tournaments.id, id), isNull(tournaments.cancelledAt)))
        .returning({ id: tournaments.id });
      if (cancelled.length === 0 || row.tournament.createdBy === user.id) return;
      await tx.insert(auditLog).values({
        moderatorId: user.id,
        action: 'cancelTournament',
        targetId: row.tournament.createdBy,
        note: id,
      });
    });
  }

  /** Gives everyone who is free an opponent. Runs every few seconds. */
  pair(): Promise<void> {
    this.#pairing ??= this.#pairAll()
      .catch(this.#onError)
      .finally(() => {
        this.#pairing = null;
      });
    return this.#pairing;
  }

  /** Waits for a pairing on its way. */
  async close(): Promise<void> {
    await this.#pairing;
  }

  async #pairAll(): Promise<void> {
    const now = Date.now();
    for (const [seat, at] of this.#present) {
      if (now - at > PRESENT_MS) this.#present.delete(seat);
    }
    const running = await this.#db
      .select()
      .from(tournaments)
      .where(
        and(
          isNull(tournaments.cancelledAt),
          lte(tournaments.startsAt, new Date(now)),
          gt(tournaments.endsAt, new Date(now)),
        ),
      );
    const stillFree = new Set<string>();
    for (const tournament of running) {
      const { id, format, clock, rated } = tournament;
      const free = await this.#free(id, now);
      free.forEach((userId) => stillFree.add(key(id, userId)));
      if (free.length < 2) continue;
      const standings = await this.#standings(tournament);
      const opponents = await this.#lastOpponents(id);
      const waiting = standings
        .filter(({ userId }) => free.includes(userId))
        .map(({ userId, standing }) => ({
          id: userId,
          points: standing.points,
          rating: standing.rating.value,
          lastOpponent: opponents.get(userId) ?? null,
          waitedMs: now - (this.#freeSince.get(key(id, userId)) ?? now),
        }));
      for (const [a, b] of pairUp(waiting)) {
        const userIds = randomInt(2) === 0 ? ([a, b] as const) : ([b, a] as const);
        await this.#service.startTournamentMatch({ id, format, clock, rated }, userIds);
      }
    }
    for (const seat of this.#freeSince.keys()) {
      if (!stillFree.has(seat)) this.#freeSince.delete(seat);
    }
    for (const seat of stillFree) {
      if (!this.#freeSince.has(seat)) this.#freeSince.set(seat, now);
    }
  }

  /** The players who look at the page of the tournament and are in no match anywhere. */
  async #free(id: string, now: number): Promise<string[]> {
    const rows = await this.#db
      .select({ userId: tournamentPlayers.userId })
      .from(tournamentPlayers)
      .innerJoin(users, eq(users.id, tournamentPlayers.userId))
      .where(
        and(
          eq(tournamentPlayers.tournamentId, id),
          tournamentPlayers.active,
          sql`(${users.suspendedUntil} IS NULL OR ${users.suspendedUntil} <= ${new Date(now)})`,
          sql`NOT EXISTS (
            SELECT 1 FROM match_players p JOIN matches m ON m.id = p.match_id
            WHERE p.user_id = ${tournamentPlayers.userId}
              AND m.status IN ('committing', 'revealing', 'playing'))`,
        ),
      );
    return rows.map(({ userId }) => userId).filter((userId) => this.#present.has(key(id, userId)));
  }

  async #lastOpponents(id: string): Promise<Map<string, string>> {
    const rows = await this.#db
      .select({ matchId: matches.id, userId: matchPlayers.userId })
      .from(matches)
      .innerJoin(matchPlayers, eq(matchPlayers.matchId, matches.id))
      .where(eq(matches.tournamentId, id))
      .orderBy(asc(matches.createdAt), asc(matches.id), asc(matchPlayers.slot));
    const last = new Map<string, string>();
    for (let i = 1; i < rows.length; i++) {
      const [a, b] = [rows[i - 1], rows[i]];
      if (!a?.userId || !b?.userId || a.matchId !== b.matchId) continue;
      last.set(a.userId, b.userId);
      last.set(b.userId, a.userId);
    }
    return last;
  }

  async #standings({ id, format }: Row): Promise<{ userId: string; standing: Standing }[]> {
    const played = this.#db
      .select({
        userId: matchPlayers.userId,
        wins: sql<number>`count(*) FILTER (WHERE ${matches.winner} = ${matchPlayers.slot})`.as(
          'wins',
        ),
        draws: sql<number>`count(*) FILTER (WHERE ${matches.winner} IS NULL)`.as('draws'),
        all: count().as('all'),
      })
      .from(matches)
      .innerJoin(matchPlayers, eq(matchPlayers.matchId, matches.id))
      .where(and(eq(matches.tournamentId, id), eq(matches.status, 'finished')))
      .groupBy(matchPlayers.userId)
      .as('played');
    const rows = await this.#db
      .select({
        userId: tournamentPlayers.userId,
        active: tournamentPlayers.active,
        name: users.name,
        rating: ratings,
        wins: sql<number>`coalesce(${played.wins}, 0)::int`,
        draws: sql<number>`coalesce(${played.draws}, 0)::int`,
        all: sql<number>`coalesce(${played.all}, 0)::int`,
      })
      .from(tournamentPlayers)
      .innerJoin(users, eq(users.id, tournamentPlayers.userId))
      .leftJoin(
        ratings,
        and(eq(ratings.userId, users.id), eq(ratings.category, categoryOf(format))),
      )
      .leftJoin(played, eq(played.userId, tournamentPlayers.userId))
      .where(eq(tournamentPlayers.tournamentId, id))
      .orderBy(desc(ratings.value), asc(users.name));
    const scored = rows.map(({ wins, draws, all, ...row }) => ({
      ...row,
      wins,
      draws,
      all,
      points: POINTS_FOR_WIN * wins + POINTS_FOR_DRAW * draws,
    }));
    // With equal points, fewer matches are better.
    scored.sort((a, b) => b.points - a.points || a.all - b.all);
    let rank = 0;
    return scored.map((row, i) => {
      const above = scored[i - 1];
      if (above?.points !== row.points || above.all !== row.all) rank = i + 1;
      const { userId, name, points, wins, draws, all, active } = row;
      const rating = viewRating(row.rating ?? undefined);
      const losses = all - wins - draws;
      return { userId, standing: { rank, name, rating, points, wins, draws, losses, active } };
    });
  }

  #select() {
    return this.#db
      .select({
        tournament: tournaments,
        creator: users.name,
        players: sql<number>`(SELECT count(*) FROM tournament_players p WHERE p.tournament_id = ${tournaments.id})::int`,
        playing: sql<boolean>`EXISTS (
          SELECT 1 FROM matches m WHERE m.tournament_id = ${tournaments.id}
            AND m.status IN ('committing', 'revealing', 'playing'))`,
      })
      .from(tournaments)
      .leftJoin(users, eq(users.id, tournaments.createdBy))
      .$dynamic();
  }

  async #find(id: string) {
    const [row] = await this.#select().where(eq(tournaments.id, id));
    if (!row) throw new AppError('notFound');
    return row;
  }
}

interface Selected {
  tournament: Row;
  creator: string | null;
  players: number;
  playing: boolean;
}

const key = (id: string, userId: string): string => `${id} ${userId}`;

function view({ tournament, creator, players, playing }: Selected): Tournament {
  const { id, format, clock, rated, startsAt, endsAt, cancelledAt } = tournament;
  const now = new Date();
  let status: Tournament['status'] = 'finished';
  if (cancelledAt) status = 'cancelled';
  else if (now < startsAt) status = 'planned';
  else if (now < endsAt) status = 'running';
  else if (playing) status = 'finishing';
  return {
    id,
    status,
    format,
    clock,
    rated,
    startsAt: startsAt.toISOString(),
    endsAt: endsAt.toISOString(),
    createdBy: creator,
    players,
  };
}

/** The creator until the start, and moderators until the end. */
function mayCancel(row: Selected, user: User): boolean {
  const { status } = view(row);
  if (status === 'planned' && row.tournament.createdBy === user.id) return true;
  return user.moderator && (status === 'planned' || status === 'running');
}
