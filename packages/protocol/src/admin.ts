import { z } from 'zod';
import { LOCALES } from './config.ts';

// What administrators can do

export const MAX_ANNOUNCEMENT_LENGTH = 300;
export const ACCOUNTS_PER_PAGE = 25;

const line = (max: number) => z.string().trim().max(max);

/** What an administrator can change while the server runs. Secrets are not among it. */
export const siteSettingsSchema = z.object({
  /** New accounts. */
  signUps: z.boolean(),
  /** New online matches. Those that have begun go on. */
  onlinePlay: z.boolean(),
  /** Online matches of people without an account. */
  guestPlay: z.boolean(),
  /** Free text in chats. Ready phrases always work. */
  chatText: z.boolean(),
  /** Tournaments planned by players. Moderators and administrators can always plan them. */
  tournaments: z.boolean(),
  /** Shown on every page, in the language in which it was written. */
  announcement: line(MAX_ANNOUNCEMENT_LENGTH),
  /** Who runs the site, for the privacy notice. */
  operatorName: line(100),
  operatorAddress: line(200),
  operatorEmail: z.union([z.literal(''), line(254).pipe(z.email())]),
});
export type SiteSettings = z.infer<typeof siteSettingsSchema>;

/** What every visitor may know about the site. The operator is null until all details are known. */
export const siteSchema = z.object({
  ...siteSettingsSchema.pick({
    signUps: true,
    onlinePlay: true,
    guestPlay: true,
    tournaments: true,
    announcement: true,
  }).shape,
  operator: z.object({ name: z.string(), address: z.string(), email: z.string() }).nullable(),
});
export type Site = z.infer<typeof siteSchema>;
export type Operator = NonNullable<Site['operator']>;

export const adminStateSchema = z.object({
  settings: siteSettingsSchema,
  startedAt: z.iso.datetime(),
  /** Matches in memory, and open connections. */
  matches: z.int(),
  connections: z.int(),
  accounts: z.int(),
  /** False where nothing would start the server again, such as in development. */
  canRestart: z.boolean(),
});
export type AdminState = z.infer<typeof adminStateSchema>;

export const adminQuerySchema = z.object({
  /** Part of a name or an email address. */
  search: z.string().trim().max(100).default(''),
  page: z.int().min(1).max(100_000).default(1),
});
export type AdminQuery = z.input<typeof adminQuerySchema>;

export const adminAccountSchema = z.object({
  name: z.string(),
  email: z.string(),
  createdAt: z.iso.datetime(),
  confirmed: z.boolean(),
  disabled: z.boolean(),
  suspendedUntil: z.iso.datetime().nullable(),
  moderator: z.boolean(),
  admin: z.boolean(),
});
export type AdminAccount = z.infer<typeof adminAccountSchema>;
export const adminAccountsSchema = z.object({
  total: z.int(),
  accounts: z.array(adminAccountSchema),
});
export type AdminAccounts = z.infer<typeof adminAccountsSchema>;

/** Switches something about an account on or off. */
export const adminSwitchSchema = z.object({ on: z.boolean() });
/** The language of the email with the link. */
export const adminResetSchema = z.object({ locale: z.enum(LOCALES) });
/** What cannot be undone needs the password of the administrator again. */
export const adminConfirmSchema = z.object({ password: z.string().min(1).max(200) });
