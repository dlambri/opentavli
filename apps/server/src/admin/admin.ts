import {
  ACCOUNTS_PER_PAGE,
  siteSettingsSchema,
  usernameSchema,
  type AdminAccounts,
  type AdminQuery,
  type AuditAction,
  type Locale,
  type SiteSettings,
} from '@opentavli/protocol';
import { asc, count, eq, or, sql } from 'drizzle-orm';
import type { Accounts } from '../accounts/accounts.ts';
import type { Database } from '../db/database.ts';
import { users } from '../db/schema.ts';
import { AppError } from '../errors.ts';
import { active, log } from '../moderation/moderation.ts';
import type { User } from '../sessions.ts';
import type { Settings } from './settings.ts';

export interface AdminOptions {
  db: Database;
  accounts: Accounts;
  settings: Settings;
  /** Ends the matches, invitations and tournaments of an account. */
  onLeave: (userId: string) => Promise<void>;
}

type Account = typeof users.$inferSelect;

/** What administrators do. Every change is in the audit log, without email addresses. */
export class Admin {
  readonly #options: AdminOptions;
  readonly #db: Database;

  constructor(options: AdminOptions) {
    this.#options = options;
    this.#db = options.db;
  }

  async count(): Promise<number> {
    const [row] = await this.#db.select({ n: count() }).from(users);
    return row?.n ?? 0;
  }

  /** All accounts, also those that were never confirmed. */
  async accounts({ search = '', page = 1 }: AdminQuery): Promise<AdminAccounts> {
    const text = search.toLowerCase();
    // `position` knows no wildcards, unlike LIKE. Zero bytes do not exist in PostgreSQL.
    const found = text.includes('\0')
      ? sql`false`
      : or(
          sql`position(${text} in lower(${users.name})) > 0`,
          sql`position(${text} in ${users.email}) > 0`,
        );
    const [[counted], rows] = await Promise.all([
      this.#db.select({ n: count() }).from(users).where(found),
      this.#db
        .select()
        .from(users)
        .where(found)
        .orderBy(asc(sql`lower(${users.name})`))
        .limit(ACCOUNTS_PER_PAGE)
        .offset((page - 1) * ACCOUNTS_PER_PAGE),
    ]);
    return {
      total: counted?.n ?? 0,
      accounts: rows.map((user) => ({
        name: user.name,
        email: user.email,
        createdAt: user.createdAt.toISOString(),
        confirmed: user.verifiedAt !== null,
        disabled: user.disabledAt !== null,
        suspendedUntil: active(user.suspendedUntil),
        moderator: user.moderator,
        admin: user.admin,
      })),
    };
  }

  async setSettings(admin: User, value: SiteSettings): Promise<void> {
    const { settings } = this.#options;
    const before = settings.current;
    const changed = siteSettingsSchema.keyof().options.filter((key) => before[key] !== value[key]);
    if (changed.length === 0) return;
    await this.#db.transaction(async (tx) => {
      await settings.save(tx, value);
      // Only the names, because the values can be an address.
      await log(tx, entry(admin, 'settings', null, changed.join(', ')));
    });
    settings.use(value);
  }

  async setModerator(admin: User, name: string, on: boolean): Promise<void> {
    const target = await this.#target(name);
    if (target.verifiedAt === null) throw new AppError('notAllowed');
    await this.#db.transaction(async (tx) => {
      await tx.update(users).set({ moderator: on }).where(eq(users.id, target.id));
      await log(tx, entry(admin, on ? 'appoint' : 'dismiss', target.id));
    });
  }

  /** A disabled account keeps its data and its name, but nobody can use it. */
  async setDisabled(admin: User, name: string, on: boolean): Promise<void> {
    const target = await this.#target(name);
    const { accounts, onLeave } = this.#options;
    await this.#db.transaction(async (tx) => {
      const disabledAt = on ? new Date() : null;
      await tx.update(users).set({ disabledAt }).where(eq(users.id, target.id));
      if (on) await accounts.signOutEverywhere(tx, target.id);
      await log(tx, entry(admin, on ? 'disable' : 'enable', target.id));
    });
    if (on) await onLeave(target.id);
  }

  /** The old password stops working at once, and a link for a new one goes to the owner. */
  async resetPassword(admin: User, name: string, locale: Locale): Promise<void> {
    const target = await this.#target(name);
    // Without this, the link would confirm an address that nobody has confirmed.
    if (target.verifiedAt === null || target.disabledAt !== null) throw new AppError('notAllowed');
    await this.#options.accounts.forceReset(target, locale, (tx) =>
      log(tx, entry(admin, 'resetPassword', target.id)),
    );
  }

  async delete(admin: User, name: string): Promise<void> {
    const target = await this.#target(name);
    await this.#options.onLeave(target.id);
    // The entry stays, but not whom it was about.
    await this.#options.accounts.delete(target.id, (tx) =>
      log(tx, entry(admin, 'deleteAccount', null)),
    );
  }

  async noteRestart(admin: User): Promise<void> {
    await this.#db.transaction((tx) => log(tx, entry(admin, 'restart', null)));
  }

  /** Administrators can only be changed on the command line of the server. */
  async #target(name: string): Promise<Account> {
    if (!usernameSchema.safeParse(name).success) throw new AppError('noPlayer');
    const [user] = await this.#db
      .select()
      .from(users)
      .where(eq(sql`lower(${users.name})`, name.toLowerCase()));
    if (!user) throw new AppError('noPlayer');
    if (user.admin) throw new AppError('notAllowed');
    return user;
  }
}

const entry = (admin: User, action: AuditAction, targetId: string | null, note = '') => ({
  moderatorId: admin.id,
  action,
  targetId,
  note,
});
