import { PROVISIONAL_DEVIATION, type Rating, type RatingCategory } from '@opentavli/protocol';
import { and, eq, inArray, sql } from 'drizzle-orm';
import type { Transaction } from '../db/database.ts';
import { ratingChanges, ratings } from '../db/schema.ts';
import { NEW_RATING, updateRating, type Glicko } from './glicko2.ts';

/** After about a year without a match, a well-known rating becomes provisional again. */
const PERIOD_MS = 5 * 24 * 60 * 60 * 1000;

export const viewRating = ({ value, deviation }: Omit<Glicko, 'volatility'> = NEW_RATING) =>
  ({
    value: Math.round(value),
    provisional: deviation > PROVISIONAL_DEVIATION,
  }) satisfies Rating;

export interface RatedMatch {
  matchId: string;
  category: RatingCategory;
  /** The accounts by slot. */
  userIds: readonly [string, string];
  winner: 0 | 1 | null;
}

/**
 * Updates both ratings after a match. It belongs in the transaction that finishes the match, and
 * the primary key of the change makes a second update for the same match fail.
 */
export async function applyRatings(
  tx: Transaction,
  { matchId, category, userIds, winner }: RatedMatch,
): Promise<void> {
  const at = new Date();
  // Always in the same order, so that two matches ending together cannot block each other.
  const ordered = userIds.toSorted();
  await tx
    .insert(ratings)
    .values(
      ordered.map((userId) => ({ ...NEW_RATING, userId, category, matches: 0, updatedAt: at })),
    )
    .onConflictDoNothing();
  const rows = await tx
    .select()
    .from(ratings)
    .where(and(eq(ratings.category, category), inArray(ratings.userId, ordered)))
    .orderBy(ratings.userId)
    .for('update');
  for (const slot of [0, 1] as const) {
    const own = rows.find((row) => row.userId === userIds[slot]);
    const opponent = rows.find((row) => row.userId === userIds[slot === 0 ? 1 : 0]);
    if (!own || !opponent) throw new Error('A rating is missing');
    const score = winner === null ? 0.5 : winner === slot ? 1 : 0;
    const periods = Math.max(0, at.getTime() - own.updatedAt.getTime()) / PERIOD_MS;
    const after = updateRating(own, [{ opponent, score }], periods);
    await tx.insert(ratingChanges).values({
      matchId,
      slot,
      userId: own.userId,
      category,
      before: own.value,
      provisional: viewRating(own).provisional,
      after: after.value,
      at,
    });
    await tx
      .update(ratings)
      .set({ ...after, matches: sql`${ratings.matches} + 1`, updatedAt: at })
      .where(and(eq(ratings.userId, own.userId), eq(ratings.category, category)));
  }
}
