import {
  MAX_GAME_ACTIONS,
  type DeviceGame,
  type GameStatus,
  type ReportGame,
} from '@opentavli/protocol';
import { applyAction, createPlay, RulesError, type MatchPlay } from '@opentavli/rules';
import { eq, sql } from 'drizzle-orm';
import { createHash } from 'node:crypto';
import type { Database } from '../db/database.ts';
import { deviceGames, users } from '../db/schema.ts';
import { AppError } from '../errors.ts';
import { viewOpponent } from '../matches/match-store.ts';

/** Without a move for this long, nobody is playing any more. */
export const IDLE_MINUTES = 10;
/** Games that are kept in memory, so that a report does not replay the whole game. */
const MAX_KNOWN = 500;
const MAX_AGE_MS = 365 * 24 * 60 * 60 * 1000;

const hash = (key: string) => createHash('sha256').update(key).digest('hex');

type Row = Pick<typeof deviceGames.$inferSelect, 'finished' | 'leftAt' | 'updatedAt'>;

export function statusOf({ finished, leftAt, updatedAt }: Row): GameStatus {
  if (finished) return 'finished';
  const idle = Date.now() - updatedAt.getTime() > IDLE_MINUTES * 60_000;
  return leftAt || idle ? 'unfinished' : 'playing';
}

/**
 * Matches against the computer. The browser rolls their dice and says what happened, so they
 * prove nothing and never count for a rating. Only their legality is checked.
 */
export class DeviceGames {
  readonly #db: Database;
  readonly #known = new Map<string, MatchPlay>();

  constructor(db: Database) {
    this.#db = db;
  }

  /** Adds what the server does not have yet. Returns how many actions it has now. */
  async report(id: string, userId: string | null, report: ReportGame): Promise<number> {
    const { key, format, config, level, rulesVersion, from, actions, left } = report;
    return this.#db.transaction(async (tx) => {
      const [row] = await tx.select().from(deviceGames).where(eq(deviceGames.id, id)).for('update');
      if (row && row.keyHash !== hash(key)) throw new AppError('notAllowed');
      const count = row?.actions.length ?? 0;
      // The browser and the server disagree about what was sent, so the browser starts from here.
      if (from !== count || (!row && actions.length === 0)) return count;
      if (count + actions.length > MAX_GAME_ACTIONS) throw new AppError('invalid');
      const before = row
        ? this.#play(id, row.format, row.config, row.actions)
        : createPlay(format, config);
      const play = replay(before, actions);
      const progress = {
        updatedAt: new Date(),
        finished: play.phase === 'matchOver',
        ...(left && { leftAt: new Date() }),
        winner: play.phase === 'matchOver' ? (play.match?.winner ?? null) : null,
        scores: [...(play.match?.scores ?? [0, 0])] as [number, number],
      };
      if (row) {
        // Nothing new must not make an old game look as if it were being played.
        if (actions.length === 0 && !left) return count;
        await tx
          .update(deviceGames)
          .set({
            ...progress,
            actions: sql`${deviceGames.actions} || ${JSON.stringify(actions)}::jsonb`,
          })
          .where(eq(deviceGames.id, id));
      } else {
        const startedAt = new Date(Date.now() - Math.min(report.age, MAX_AGE_MS));
        await tx.insert(deviceGames).values({
          ...{ id, keyHash: hash(key), userId, guest: userId === null },
          ...{ level, format, config, rulesVersion, actions, startedAt },
          ...progress,
        });
      }
      this.#remember(id, play);
      return play.actions.length;
    });
  }

  async get(id: string): Promise<DeviceGame> {
    const [found] = await this.#db
      .select({ game: deviceGames, name: users.name })
      .from(deviceGames)
      .leftJoin(users, eq(users.id, deviceGames.userId))
      .where(eq(deviceGames.id, id));
    if (!found) throw new AppError('notFound');
    const { game, name } = found;
    const { startedAt, level, format, config, actions } = game;
    return {
      startedAt: startedAt.toISOString(),
      status: statusOf(game),
      player: viewPlayer(game.guest, name),
      level,
      format,
      config,
      actions,
    };
  }

  #play(id: string, ...[format, config, actions]: Parameters<typeof start>): MatchPlay {
    const known = this.#known.get(id);
    // A transaction that failed can leave a game in memory that is ahead of the database.
    return known?.actions.length === actions.length ? known : start(format, config, actions);
  }

  #remember(id: string, play: MatchPlay): void {
    this.#known.delete(id);
    if (play.phase === 'matchOver') return;
    this.#known.set(id, play);
    const [oldest] = this.#known.keys();
    if (this.#known.size > MAX_KNOWN && oldest !== undefined) this.#known.delete(oldest);
  }
}

export const viewPlayer = (guest: boolean, name: string | null) =>
  viewOpponent({ guestId: guest ? '' : null, name, rating: null });

const start = (
  format: MatchPlay['format'],
  config: MatchPlay['config'],
  actions: MatchPlay['actions'],
): MatchPlay => replay(createPlay(format, config), actions);

function replay(play: MatchPlay, actions: MatchPlay['actions']): MatchPlay {
  try {
    return actions.reduce(applyAction, play);
  } catch (error) {
    if (error instanceof RulesError) throw new AppError('invalid');
    throw error;
  }
}
