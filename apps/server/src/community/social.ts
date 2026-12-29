import {
  PROVISIONAL_DEVIATION,
  usernameSchema,
  type Connections,
  type Leader,
  type Leaderboard,
  type RatingCategory,
  type Relation,
} from '@opentavli/protocol';
import { and, asc, eq, gt, isNotNull, isNull, lte, or, sql } from 'drizzle-orm';
import type { Database } from '../db/database.ts';
import { blocks, follows, ratings, users } from '../db/schema.ts';
import { AppError } from '../errors.ts';

const LEADERS = 100;
/** Someone who has not played a rated match for this long leaves the leaderboard. */
const ACTIVE_MS = 180 * 24 * 60 * 60 * 1000;

/** Finds a confirmed account by its name, in any case. */
export async function findPlayer(db: Database, name: string) {
  // Nobody has any other name, and PostgreSQL does not accept every character.
  if (!usernameSchema.safeParse(name).success) throw new AppError('noPlayer');
  const [user] = await db
    .select()
    .from(users)
    .where(and(eq(sql`lower(${users.name})`, name.toLowerCase()), isNotNull(users.verifiedAt)));
  if (!user) throw new AppError('noPlayer');
  return user;
}

/** Following, blocking and leaderboards. */
export class Social {
  readonly #db: Database;

  constructor(db: Database) {
    this.#db = db;
  }

  async relation(userId: string, name: string): Promise<Relation> {
    const { id } = await findPlayer(this.#db, name);
    const [following, blocked] = await Promise.all(
      [follows, blocks].map((table) =>
        this.#db
          .select({ at: table.at })
          .from(table)
          .where(and(eq(table.userId, userId), eq(table.targetId, id))),
      ),
    );
    return { following: following?.length === 1, blocked: blocked?.length === 1 };
  }

  async follow(userId: string, name: string, on: boolean): Promise<Relation> {
    const { id } = await findPlayer(this.#db, name);
    if (id === userId) throw new AppError('invalid');
    const pair = { userId, targetId: id };
    if (!on) await this.#db.delete(follows).where(isPair(follows, pair));
    else {
      await this.#db.transaction(async (tx) => {
        const inTheWay = await tx
          .select({ at: blocks.at })
          .from(blocks)
          .where(or(isPair(blocks, pair), isPair(blocks, { userId: id, targetId: userId })));
        if (inTheWay.length > 0) throw new AppError('notAllowed');
        await tx.insert(follows).values(pair).onConflictDoNothing();
      });
    }
    return this.relation(userId, name);
  }

  /** Blocking also ends the following in both directions. */
  async block(userId: string, name: string, on: boolean): Promise<Relation> {
    const { id } = await findPlayer(this.#db, name);
    if (id === userId) throw new AppError('invalid');
    const pair = { userId, targetId: id };
    await this.#db.transaction(async (tx) => {
      if (!on) {
        await tx.delete(blocks).where(isPair(blocks, pair));
        return;
      }
      await tx.insert(blocks).values(pair).onConflictDoNothing();
      await tx
        .delete(follows)
        .where(or(isPair(follows, pair), isPair(follows, { userId: id, targetId: userId })));
    });
    return this.relation(userId, name);
  }

  async connections(userId: string): Promise<Connections> {
    const [following, blocked] = await Promise.all([
      this.#db
        .select({
          name: users.name,
          playing: sql<string | null>`(
            SELECT m.id FROM match_players p JOIN matches m ON m.id = p.match_id
            WHERE p.user_id = ${users.id} AND m.status = 'playing'
              AND (m.lobby OR m.tournament_id IS NOT NULL)
            ORDER BY m.started_at DESC LIMIT 1)`,
        })
        .from(follows)
        .innerJoin(users, eq(users.id, follows.targetId))
        .where(eq(follows.userId, userId))
        .orderBy(asc(sql`lower(${users.name})`)),
      this.#db
        .select({ name: users.name })
        .from(blocks)
        .innerJoin(users, eq(users.id, blocks.targetId))
        .where(eq(blocks.userId, userId))
        .orderBy(asc(sql`lower(${users.name})`)),
    ]);
    return { following, blocked };
  }

  /** The best players with a well-known rating who still play. Equal ratings share a place. */
  async leaderboard(category: RatingCategory, viewerId: string | null): Promise<Leaderboard> {
    const now = new Date();
    const ranked = this.#db
      .select({
        userId: ratings.userId,
        name: users.name,
        value: sql<number>`round(${ratings.value})::int`.as('shown'),
        matches: ratings.matches,
        rank: sql<number>`(rank() OVER (ORDER BY round(${ratings.value}) DESC))::int`.as('rank'),
      })
      .from(ratings)
      .innerJoin(users, eq(users.id, ratings.userId))
      .where(
        and(
          eq(ratings.category, category),
          lte(ratings.deviation, PROVISIONAL_DEVIATION),
          gt(ratings.updatedAt, new Date(now.getTime() - ACTIVE_MS)),
          or(isNull(users.suspendedUntil), lte(users.suspendedUntil, now)),
        ),
      )
      .as('ranked');
    const rows = await this.#db
      .select()
      .from(ranked)
      .orderBy(asc(ranked.rank), asc(ranked.name))
      .limit(LEADERS);
    const show = ({ rank, name, value, matches }: Leader): Leader => ({
      rank,
      name,
      value,
      matches,
    });
    let own: Leader | null = null;
    if (viewerId !== null && !rows.some(({ userId }) => userId === viewerId)) {
      const [row] = await this.#db.select().from(ranked).where(eq(ranked.userId, viewerId));
      own = row ? show(row) : null;
    }
    return { leaders: rows.map(show), own };
  }
}

const isPair = (
  table: typeof follows | typeof blocks,
  { userId, targetId }: { userId: string; targetId: string },
) => and(eq(table.userId, userId), eq(table.targetId, targetId));
