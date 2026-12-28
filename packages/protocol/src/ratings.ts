import type { MatchFormat } from '@opentavli/rules';
import { z } from 'zod';

/** Every account has a separate rating for each of these. */
export const RATING_CATEGORIES = ['tavli', 'portes', 'plakoto', 'fevga'] as const;
export const ratingCategorySchema = z.enum(RATING_CATEGORIES);
export type RatingCategory = z.infer<typeof ratingCategorySchema>;

/** Single games and matches of one variant share a rating. */
export const categoryOf = (format: MatchFormat): RatingCategory =>
  format.type === 'tavli' ? 'tavli' : format.variant;

/** A rating is provisional while its deviation is above this. */
export const PROVISIONAL_DEVIATION = 110;

export const ratingSchema = z.object({
  /** Rounded for display. */
  value: z.int(),
  provisional: z.boolean(),
});
export type Rating = z.infer<typeof ratingSchema>;

/** Someone in a match. A name and a rating belong to accounts only. */
export const opponentSchema = z.object({
  kind: z.enum(['account', 'guest', 'deleted']),
  name: z.string().nullable(),
  rating: ratingSchema.nullable(),
});
export type Opponent = z.infer<typeof opponentSchema>;

export const ratingChangeSchema = z.object({ before: z.int(), after: z.int() });
export type RatingChange = z.infer<typeof ratingChangeSchema>;
