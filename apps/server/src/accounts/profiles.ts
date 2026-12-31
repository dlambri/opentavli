import {
  RATING_CATEGORIES,
  type HistoryPage,
  type HistoryQuery,
  type Profile,
  type RatingCategory,
  type RatingHistory,
} from '@opentavli/protocol';
import { and, asc, desc, eq, isNotNull, isNull, ne, sql, type SQL } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { findPlayer } from '../community/social.ts';
import type { Database } from '../db/database.ts';
import {
  blocks,
  chatMessages,
  deviceGames,
  follows,
  matches,
  matchPlayers,
  matchSignals,
  pushSubscriptions,
  ratingChanges,
  ratings,
  reports,
  sessions,
  tournamentPlayers,
  users,
} from '../db/schema.ts';
import { viewOpponent } from '../matches/match-store.ts';
import { NEW_RATING } from '../ratings/glicko2.ts';
import { viewRating } from '../ratings/rating-store.ts';

const PAGE = 20;

/** What everyone can see about an account, and the export that only its owner gets. */
export class Profiles {
  readonly #db: Database;

  constructor(db: Database) {
    this.#db = db;
  }

  async profile(name: string): Promise<Profile> {
    const user = await findPlayer(this.#db, name);
    const rows = await this.#db.select().from(ratings).where(eq(ratings.userId, user.id));
    return {
      name: user.name,
      joinedAt: user.createdAt.toISOString(),
      ratings: RATING_CATEGORIES.map((category) => {
        const rating = rows.find((row) => row.category === category) ?? {
          ...NEW_RATING,
          matches: 0,
        };
        return {
          category,
          ...viewRating(rating),
          deviation: Math.round(rating.deviation),
          matches: rating.matches,
        };
      }),
    };
  }

  async ratingHistory(name: string, category: RatingCategory): Promise<RatingHistory> {
    const { id } = await findPlayer(this.#db, name);
    const rows = await this.#db
      .select({ at: ratingChanges.at, after: ratingChanges.after })
      .from(ratingChanges)
      .where(and(eq(ratingChanges.userId, id), eq(ratingChanges.category, category)))
      .orderBy(asc(ratingChanges.at));
    return {
      points: rows.map(({ at, after }) => ({ at: at.toISOString(), value: Math.round(after) })),
    };
  }

  /** Finished matches, newest first. */
  async history(name: string, query: HistoryQuery): Promise<HistoryPage> {
    const { id } = await findPlayer(this.#db, name);
    const own = alias(matchPlayers, 'own');
    const other = alias(matchPlayers, 'other');
    const opponent = alias(users, 'opponent');
    const change = alias(ratingChanges, 'change');
    const opponentChange = alias(ratingChanges, 'opponent_change');
    const filters: SQL[] = [
      eq(own.userId, id),
      eq(matches.status, 'finished'),
      isNotNull(matches.scores),
    ];
    if (query.category) filters.push(eq(matches.category, query.category));
    if (query.rated) filters.push(eq(matches.rated, query.rated === 'true'));
    if (query.result === 'draw') filters.push(isNull(matches.winner));
    if (query.result === 'win') filters.push(eq(matches.winner, own.slot));
    if (query.result === 'loss') filters.push(ne(matches.winner, own.slot));
    if (query.before !== undefined) {
      filters.push(
        sql`(${matches.endedAt}, ${matches.id}) < (SELECT ended_at, id FROM matches WHERE id = ${query.before})`,
      );
    }
    const rows = await this.#db
      .select({
        match: matches,
        slot: own.slot,
        guestId: other.guestId,
        name: opponent.name,
        before: change.before,
        after: change.after,
        opponentBefore: opponentChange.before,
        opponentProvisional: opponentChange.provisional,
      })
      .from(own)
      .innerJoin(matches, eq(matches.id, own.matchId))
      .innerJoin(other, and(eq(other.matchId, matches.id), ne(other.slot, own.slot)))
      .leftJoin(opponent, eq(opponent.id, other.userId))
      .leftJoin(change, and(eq(change.matchId, matches.id), eq(change.slot, own.slot)))
      .leftJoin(
        opponentChange,
        and(eq(opponentChange.matchId, matches.id), eq(opponentChange.slot, other.slot)),
      )
      .where(and(...filters))
      .orderBy(desc(matches.endedAt), desc(matches.id))
      .limit(PAGE + 1);
    return {
      more: rows.length > PAGE,
      matches: rows.slice(0, PAGE).map((row) => {
        const { match, slot } = row;
        const [first, second] = match.scores ?? [0, 0];
        return {
          id: match.id,
          endedAt: (match.endedAt ?? match.createdAt).toISOString(),
          format: match.format,
          clock: match.clock,
          rated: match.rated,
          opponent: viewOpponent({
            guestId: row.guestId,
            name: row.name,
            rating:
              row.opponentBefore === null
                ? null
                : {
                    value: Math.round(row.opponentBefore),
                    provisional: row.opponentProvisional ?? false,
                  },
          }),
          result: match.winner === null ? 'draw' : match.winner === slot ? 'win' : 'loss',
          endedBy: match.endedBy ?? 'play',
          score: slot === 0 ? [first, second] : [second, first],
          ratingChange:
            row.before === null || row.after === null
              ? null
              : { before: Math.round(row.before), after: Math.round(row.after) },
        };
      }),
    };
  }

  /** Everything stored about an account, except its password hash and secrets of the dice. */
  async export(userId: string): Promise<Record<string, unknown>> {
    const [user] = await this.#db
      .select({
        name: users.name,
        email: users.email,
        createdAt: users.createdAt,
        emailConfirmedAt: users.verifiedAt,
        moderator: users.moderator,
        admin: users.admin,
        mutedUntil: users.mutedUntil,
        suspendedUntil: users.suspendedUntil,
        locale: users.locale,
        inviteMails: users.inviteMails,
      })
      .from(users)
      .where(eq(users.id, userId));
    const played = await this.#db
      .select({
        id: matches.id,
        status: matches.status,
        format: matches.format,
        rules: matches.config,
        clock: matches.clock,
        rated: matches.rated,
        lobby: matches.lobby,
        slot: matchPlayers.slot,
        createdAt: matches.createdAt,
        startedAt: matches.startedAt,
        endedAt: matches.endedAt,
        winner: matches.winner,
        scores: matches.scores,
        endedBy: matches.endedBy,
        actions: sql<unknown>`(SELECT coalesce(json_agg(json_build_object('at', a.at, 'action', a.action) ORDER BY a.seq), '[]') FROM match_actions a WHERE a.match_id = ${matches.id})`,
      })
      .from(matchPlayers)
      .innerJoin(matches, eq(matches.id, matchPlayers.matchId))
      .where(eq(matchPlayers.userId, userId))
      .orderBy(asc(matches.createdAt));
    const names = (table: typeof follows | typeof blocks) =>
      this.#db
        .select({ name: users.name, at: table.at })
        .from(table)
        .innerJoin(users, eq(users.id, table.targetId))
        .where(eq(table.userId, userId));
    const [following, blocked, chat, reported, joined, signals] = await Promise.all([
      names(follows),
      names(blocks),
      this.#db
        .select({
          matchId: chatMessages.matchId,
          at: chatMessages.at,
          content: chatMessages.content,
        })
        .from(chatMessages)
        .where(eq(chatMessages.userId, userId))
        .orderBy(asc(chatMessages.at)),
      this.#db
        .select({
          at: reports.at,
          reason: reports.reason,
          text: reports.text,
          matchId: reports.matchId,
        })
        .from(reports)
        .where(eq(reports.reporterId, userId))
        .orderBy(asc(reports.at)),
      this.#db
        .select({ id: tournamentPlayers.tournamentId, joinedAt: tournamentPlayers.joinedAt })
        .from(tournamentPlayers)
        .where(eq(tournamentPlayers.userId, userId))
        .orderBy(asc(tournamentPlayers.joinedAt)),
      this.#db.select().from(matchSignals).where(eq(matchSignals.userId, userId)),
    ]);
    const [current, changes, signedIn, browsers] = await Promise.all([
      this.#db.select().from(ratings).where(eq(ratings.userId, userId)),
      this.#db
        .select()
        .from(ratingChanges)
        .where(eq(ratingChanges.userId, userId))
        .orderBy(asc(ratingChanges.at)),
      this.#db
        .select({ createdAt: sessions.createdAt, expiresAt: sessions.expiresAt })
        .from(sessions)
        .where(eq(sessions.userId, userId)),
      this.#db
        .select({
          endpoint: pushSubscriptions.endpoint,
          locale: pushSubscriptions.locale,
          createdAt: pushSubscriptions.createdAt,
        })
        .from(pushSubscriptions)
        .where(eq(pushSubscriptions.userId, userId)),
    ]);
    const computerGames = await this.#db
      .select({
        id: deviceGames.id,
        level: deviceGames.level,
        format: deviceGames.format,
        rules: deviceGames.config,
        startedAt: deviceGames.startedAt,
        updatedAt: deviceGames.updatedAt,
        finished: deviceGames.finished,
        winner: deviceGames.winner,
        scores: deviceGames.scores,
        actions: deviceGames.actions,
      })
      .from(deviceGames)
      .where(eq(deviceGames.userId, userId))
      .orderBy(asc(deviceGames.startedAt));
    return {
      account: user,
      sessions: signedIn,
      notifications: browsers,
      ratings: current.map((row) => ({ ...row, userId: undefined })),
      ratingHistory: changes.map((row) => ({ ...row, userId: undefined })),
      matches: played,
      computerGames,
      following,
      blocked,
      chat,
      reports: reported,
      tournaments: joined,
      engineComparisons: signals.map((row) => ({ ...row, userId: undefined })),
    };
  }
}
