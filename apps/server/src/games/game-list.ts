import {
  GAMES_PER_PAGE,
  type AdminGame,
  type AdminGames,
  type GameStatus,
  type MatchStatus,
} from '@opentavli/protocol';
import { eq, inArray, sql } from 'drizzle-orm';
import type { Database } from '../db/database.ts';
import { deviceGames, matches, users } from '../db/schema.ts';
import { isLively, type MatchStore } from '../matches/match-store.ts';
import { IDLE_MINUTES, statusOf, viewPlayer } from './device-games.ts';

const STATUSES: Partial<Record<MatchStatus, GameStatus>> = {
  playing: 'playing',
  paused: 'paused',
  finished: 'finished',
};

/** All games for administrators: online matches and those against the computer, newest first. */
export class GameList {
  readonly #db: Database;
  readonly #store: MatchStore;
  readonly #scores: (id: string) => Promise<[number, number] | null>;

  constructor(
    db: Database,
    store: MatchStore,
    scores: (id: string) => Promise<[number, number] | null>,
  ) {
    this.#db = db;
    this.#store = store;
    this.#scores = scores;
  }

  async page({ live, page }: { live: boolean; page: number }): Promise<AdminGames> {
    const online = live
      ? sql`${matches.status} = 'playing' AND ${isLively(matches.id, matches.clock)}`
      : sql`true`;
    const onDevice = live
      ? sql`NOT ${deviceGames.finished} AND ${deviceGames.leftAt} IS NULL AND ${deviceGames.updatedAt} > now() - make_interval(mins => ${IDLE_MINUTES})`
      : sql`true`;
    // An online match without a start was never played.
    const all = sql`(
      SELECT ${matches.id} AS id, ${matches.startedAt} AS at, true AS online
      FROM ${matches} WHERE ${matches.startedAt} IS NOT NULL AND ${online}
      UNION ALL
      SELECT ${deviceGames.id}, ${deviceGames.startedAt}, false
      FROM ${deviceGames} WHERE ${onDevice}
    ) AS games`;
    const [counted, listed] = await Promise.all([
      this.#db.execute<{ n: number }>(sql`SELECT count(*)::int AS n FROM ${all}`),
      this.#db.execute<{ id: string; online: boolean }>(
        sql`SELECT id, online FROM ${all} ORDER BY at DESC, id LIMIT ${GAMES_PER_PAGE} OFFSET ${(page - 1) * GAMES_PER_PAGE}`,
      ),
    ]);
    const idsOf = (wanted: boolean) =>
      listed.rows.flatMap(({ id, online: isOnline }) => (isOnline === wanted ? [id] : []));
    const [first, second] = await Promise.all([
      this.#online(idsOf(true)),
      this.#onDevices(idsOf(false)),
    ]);
    const games = new Map([...first, ...second].map((game) => [game.id, game]));
    return {
      total: counted.rows[0]?.n ?? 0,
      games: listed.rows.flatMap(({ id }) => games.get(id) ?? []),
    };
  }

  async #online(ids: string[]): Promise<AdminGame[]> {
    if (ids.length === 0) return [];
    const [rows, seats] = await Promise.all([
      this.#db.select().from(matches).where(inArray(matches.id, ids)),
      this.#store.seatsOf(ids),
    ]);
    const found = rows.map(async (match): Promise<AdminGame[]> => {
      const { id, status, format, clock, rated, startedAt, winner, scores } = match;
      const players = seats.get(id);
      if (!players || !startedAt) return [];
      const progress = STATUSES[status] ?? 'unfinished';
      const running = progress === 'playing' || progress === 'paused';
      return [
        {
          ...{ id, format, winner, players },
          status: progress,
          startedAt: startedAt.toISOString(),
          score: scores ?? (running ? await this.#scores(id) : null),
          online: { clock, rated },
        },
      ];
    });
    return (await Promise.all(found)).flat();
  }

  async #onDevices(ids: string[]): Promise<AdminGame[]> {
    if (ids.length === 0) return [];
    const rows = await this.#db
      .select({
        // Not the actions, which can be long.
        id: deviceGames.id,
        guest: deviceGames.guest,
        name: users.name,
        level: deviceGames.level,
        format: deviceGames.format,
        startedAt: deviceGames.startedAt,
        updatedAt: deviceGames.updatedAt,
        finished: deviceGames.finished,
        leftAt: deviceGames.leftAt,
        winner: deviceGames.winner,
        scores: deviceGames.scores,
      })
      .from(deviceGames)
      .leftJoin(users, eq(users.id, deviceGames.userId))
      .where(inArray(deviceGames.id, ids));
    return rows.map((game) => ({
      id: game.id,
      startedAt: game.startedAt.toISOString(),
      format: game.format,
      status: statusOf(game),
      score: game.scores,
      winner: game.winner,
      players: [viewPlayer(game.guest, game.name), { level: game.level }],
      online: null,
    }));
  }
}
