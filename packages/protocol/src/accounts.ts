import { z } from 'zod';
import { CLOCK_PRESETS } from './clock.ts';
import { LOCALES } from './config.ts';
import { matchIdSchema } from './online.ts';
import {
  opponentSchema,
  RATING_CATEGORIES,
  ratingCategorySchema,
  ratingChangeSchema,
  ratingSchema,
} from './ratings.ts';
import { matchFormatSchema } from './rules-schemas.ts';

// Accounts

/** Latin letters only, so that no two names look the same and every name fits in an address. */
export const usernameSchema = z.string().regex(/^[0-9A-Za-z][0-9A-Za-z_-]{2,19}$/);
export const emailSchema = z.string().trim().toLowerCase().max(254).pipe(z.email());
export const MIN_PASSWORD_LENGTH = 10;
const newPassword = z.string().min(MIN_PASSWORD_LENGTH).max(200);
const anyPassword = z.string().min(1).max(200);
const token = z.string().regex(/^[0-9A-Za-z_-]{43}$/);
/** The language of the emails that the server sends. */
const locale = z.enum(LOCALES);

export const signUpSchema = z.object({
  name: usernameSchema,
  email: emailSchema,
  password: newPassword,
  locale,
});
export type SignUp = z.infer<typeof signUpSchema>;

export const signInSchema = z.object({ email: emailSchema, password: anyPassword, locale });
export type SignIn = z.infer<typeof signInSchema>;

/** The password proves that the person who opened the email also made the account. */
export const confirmEmailSchema = z.object({ token, password: anyPassword });
export const forgotPasswordSchema = z.object({ email: emailSchema, locale });
export const resetPasswordSchema = z.object({ token, password: newPassword });
export const deleteAccountSchema = z.object({ password: anyPassword });

export const accountSchema = z.object({
  name: z.string(),
  email: z.string(),
  moderator: z.boolean(),
  admin: z.boolean(),
  suspendedUntil: z.iso.datetime().nullable(),
  mutedUntil: z.iso.datetime().nullable(),
  /** The language of emails, or null as long as the browser has not told it. */
  locale: locale.nullable(),
  /** Whether invitations by name also come by email. */
  inviteMails: z.boolean(),
});
export type Account = z.infer<typeof accountSchema>;
export const meSchema = z.object({ account: accountSchema.nullable() });
export type Me = z.infer<typeof meSchema>;

export const accountSettingsSchema = z
  .object({ locale, inviteMails: z.boolean() })
  .partial()
  .refine((settings) => Object.keys(settings).length > 0);
export type AccountSettings = z.infer<typeof accountSettingsSchema>;

// Profiles

export const profileSchema = z.object({
  name: z.string(),
  joinedAt: z.iso.datetime(),
  ratings: z.array(
    ratingSchema.extend({ category: ratingCategorySchema, deviation: z.int(), matches: z.int() }),
  ),
});
export type Profile = z.infer<typeof profileSchema>;

export const ratingHistorySchema = z.object({
  points: z.array(z.object({ at: z.iso.datetime(), value: z.int() })),
});
export type RatingHistory = z.infer<typeof ratingHistorySchema>;

export const MATCH_RESULTS = ['win', 'loss', 'draw'] as const;

export const historyQuerySchema = z.object({
  category: z.enum(RATING_CATEGORIES).optional(),
  result: z.enum(MATCH_RESULTS).optional(),
  rated: z.enum(['true', 'false']).optional(),
  /** Continue after this match. */
  before: matchIdSchema.optional(),
});
export type HistoryQuery = z.infer<typeof historyQuerySchema>;

export const pastMatchSchema = z.object({
  id: matchIdSchema,
  endedAt: z.iso.datetime(),
  format: matchFormatSchema,
  clock: z.enum(CLOCK_PRESETS),
  rated: z.boolean(),
  opponent: opponentSchema,
  result: z.enum(MATCH_RESULTS),
  endedBy: z.enum(['play', 'resignation', 'timeout']),
  /** The player's own points, then the opponent's. */
  score: z.tuple([z.int(), z.int()]),
  ratingChange: ratingChangeSchema.nullable(),
});
export type PastMatch = z.infer<typeof pastMatchSchema>;

export const historyPageSchema = z.object({
  matches: z.array(pastMatchSchema),
  more: z.boolean(),
});
export type HistoryPage = z.infer<typeof historyPageSchema>;
