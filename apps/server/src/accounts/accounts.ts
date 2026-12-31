import type { AccountSettings, Locale, MatchInfo, SignIn, SignUp } from '@opentavli/protocol';
import { and, count, eq, gt, inArray, isNotNull, isNull, lt, or, sql } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import type { Database, Transaction } from '../db/database.ts';
import {
  emailTokens,
  guests,
  matches,
  matchPlayers,
  pushSubscriptions,
  sessions,
  suspendedEmails,
  users,
} from '../db/schema.ts';
import { AppError } from '../errors.ts';
import { createToken, hashToken } from '../sessions.ts';
import { writeInvitation } from './invitation-mail.ts';
import { writeMail, type Mail, type Mailer } from './mail.ts';
import { hashPassword, verifyPassword } from './passwords.ts';

export interface AccountsOptions {
  db: Database;
  mailer: Mailer;
  /** The web address that links in emails lead to. */
  webUrl: string;
  onMailError: (error: unknown) => void;
}

const CONFIRM_MS = 24 * 60 * 60 * 1000;
const RESET_MS = 60 * 60 * 1000;
/** More invitations than this reach a player only on the pages and as notifications. */
const INVITE_MAILS_PER_HOUR = 5;
/** One account cannot make the server send more emails than this to other people. */
const INVITE_MAILS_PER_HOST_AND_DAY = 20;
const HOUR_MS = 60 * 60 * 1000;
const UNFINISHED = ['waiting', 'committing', 'revealing', 'playing', 'paused'] as const;

const UNIQUE_VIOLATION = '23505';
function isUniqueViolation(error: unknown): boolean {
  let inner = error;
  while (inner instanceof Error && inner.cause instanceof Error) inner = inner.cause;
  return inner instanceof Error && 'code' in inner && inner.code === UNIQUE_VIOLATION;
}

/**
 * Accounts and their emails. The answers never tell whether an email address has an account,
 * except to someone who knows the password.
 */
export class Accounts {
  readonly #options: AccountsOptions;
  readonly #db: Database;
  readonly #sending = new Set<Promise<void>>();

  constructor(options: AccountsOptions) {
    this.#options = options;
    this.#db = options.db;
  }

  /** Creates an account that waits for its email address to be confirmed. */
  async signUp({ name, email, password, locale }: SignUp): Promise<void> {
    const passwordHash = await hashPassword(password);
    const id = randomUUID();
    const expired = new Date(Date.now() - CONFIRM_MS);
    let mail: Mail | null;
    try {
      mail = await this.#db.transaction(async (tx) => {
        // An account that was never confirmed does not keep its name or address for ever.
        await tx
          .delete(users)
          .where(
            and(isNull(users.verifiedAt), or(eq(users.email, email), lt(users.createdAt, expired))),
          );
        const [taken] = await tx
          .select({ id: users.id })
          .from(users)
          .where(eq(sql`lower(${users.name})`, name.toLowerCase()));
        if (taken) throw new AppError('nameTaken');
        const [known] = await tx.select().from(users).where(eq(users.email, email));
        if (known) return writeMail('exists', locale, known, this.#link('/sign-in'));
        const [suspended] = await tx
          .select()
          .from(suspendedEmails)
          .where(
            and(
              eq(suspendedEmails.emailHash, hashToken(email)),
              gt(suspendedEmails.until, new Date()),
            ),
          );
        // The answer stays the same, but no email comes, so the account cannot be confirmed.
        if (suspended) return null;
        await tx.insert(users).values({ id, name, email, passwordHash, locale });
        return this.#confirmMail(tx, { id, name, email }, locale);
      });
    } catch (error) {
      // Someone else took the name at the same moment.
      if (isUniqueViolation(error)) throw new AppError('nameTaken');
      throw error;
    }
    if (mail) this.#send(mail);
  }

  /** Confirms the address. Returns the id of the account. */
  async confirm(token: string, password: string): Promise<string> {
    const user = await this.#userOf(token, 'confirm');
    // Without this, someone could sign up with another person's address and share the account.
    if (!(await verifyPassword(password, user.passwordHash))) throw new AppError('wrongLogin');
    await this.#db.transaction(async (tx) => {
      await tx.update(users).set({ verifiedAt: new Date() }).where(eq(users.id, user.id));
      await tx.delete(emailTokens).where(eq(emailTokens.userId, user.id));
    });
    return user.id;
  }

  /** Returns the id of the account. */
  async signIn({ email, password, locale }: SignIn): Promise<string> {
    const [user] = await this.#db.select().from(users).where(eq(users.email, email));
    const right = await verifyPassword(password, user?.passwordHash ?? null);
    if (!user || !right) throw new AppError('wrongLogin');
    if (user.disabledAt) throw new AppError('disabled');
    if (!user.verifiedAt) {
      this.#send(await this.#confirmMail(this.#db, user, locale));
      throw new AppError('confirmEmail');
    }
    return user.id;
  }

  async change(userId: string, settings: AccountSettings): Promise<void> {
    await this.#db.update(users).set(settings).where(eq(users.id, userId));
  }

  /** Writes to a player whom someone has invited by name, unless the player does not want that. */
  async mailInvitation(userId: string, hostName: string, match: MatchInfo): Promise<void> {
    const [user] = await this.#db
      .select()
      .from(users)
      .where(and(eq(users.id, userId), eq(users.inviteMails, true), isNull(users.disabledAt)));
    if (!user || (await this.#tooManyInvitations(userId, match.id))) return;
    const links = { match: this.#link(`/match/${match.id}`), account: this.#link('/account') };
    this.#send(writeInvitation(user.locale ?? 'en', user, hostName, match, links));
  }

  /** Every invitation is a match, also a withdrawn one, so the matches of the last day tell. */
  async #tooManyInvitations(userId: string, matchId: string): Promise<boolean> {
    const since = (ms: number) => gt(matches.createdAt, new Date(Date.now() - ms));
    const [received] = await this.#db
      .select({ n: count() })
      .from(matches)
      .where(and(eq(matches.invitedId, userId), since(HOUR_MS)));
    const host = this.#db
      .select({ id: matchPlayers.userId })
      .from(matchPlayers)
      .where(and(eq(matchPlayers.matchId, matchId), eq(matchPlayers.slot, 0)));
    const [sent] = await this.#db
      .select({ n: count() })
      .from(matches)
      .innerJoin(matchPlayers, and(eq(matchPlayers.matchId, matches.id), eq(matchPlayers.slot, 0)))
      .where(
        and(inArray(matchPlayers.userId, host), isNotNull(matches.invitedId), since(24 * HOUR_MS)),
      );
    return (
      (received?.n ?? 0) > INVITE_MAILS_PER_HOUR || (sent?.n ?? 0) > INVITE_MAILS_PER_HOST_AND_DAY
    );
  }

  async forgotPassword(email: string, locale: Locale): Promise<void> {
    const [user] = await this.#db
      .select()
      .from(users)
      .where(and(eq(users.email, email), isNotNull(users.verifiedAt), isNull(users.disabledAt)));
    if (!user) return;
    const token = await this.#createToken(this.#db, user.id, 'reset', RESET_MS);
    this.#send(writeMail('reset', locale, user, this.#link('/reset', token)));
  }

  /** Changes the password and signs out every device. Returns the id of the account. */
  async resetPassword(token: string, password: string): Promise<string> {
    const { id } = await this.#userOf(token, 'reset');
    const passwordHash = await hashPassword(password);
    await this.#db.transaction(async (tx) => {
      const used = await tx
        .delete(emailTokens)
        .where(and(eq(emailTokens.userId, id), eq(emailTokens.purpose, 'reset')))
        .returning({ tokenHash: emailTokens.tokenHash });
      if (!used.some(({ tokenHash }) => tokenHash === hashToken(token))) {
        throw new AppError('badLink');
      }
      await tx.update(users).set({ passwordHash }).where(eq(users.id, id));
      await tx.delete(sessions).where(eq(sessions.userId, id));
      // Whoever knew the old password may have asked for notifications.
      await tx.delete(pushSubscriptions).where(eq(pushSubscriptions.userId, id));
    });
    return id;
  }

  /** Ends all sessions, notifications and links of an account. */
  async signOutEverywhere(tx: Transaction, userId: string): Promise<void> {
    await tx.delete(sessions).where(eq(sessions.userId, userId));
    await tx.delete(pushSubscriptions).where(eq(pushSubscriptions.userId, userId));
    await tx.delete(emailTokens).where(eq(emailTokens.userId, userId));
  }

  /** Makes the password useless and sends a link for a new one. */
  async forceReset(
    user: { id: string; name: string; email: string },
    locale: Locale,
    note: (tx: Transaction) => PromiseLike<unknown>,
  ): Promise<void> {
    // The hash of a secret that nobody has ever seen.
    const passwordHash = await hashPassword(createToken());
    const token = await this.#db.transaction(async (tx) => {
      await tx.update(users).set({ passwordHash }).where(eq(users.id, user.id));
      await this.signOutEverywhere(tx, user.id);
      await note(tx);
      return this.#createToken(tx, user.id, 'reset', RESET_MS);
    });
    this.#send(writeMail('reset', locale, user, this.#link('/reset', token)));
  }

  async checkPassword(userId: string, password: string): Promise<void> {
    const [user] = await this.#db.select().from(users).where(eq(users.id, userId));
    const right = await verifyPassword(password, user?.passwordHash ?? null);
    if (!right) throw new AppError('wrongLogin');
  }

  /** The invitations that this account has open. */
  async openInvitations(userId: string): Promise<string[]> {
    const rows = await this.#db
      .select({ id: matches.id })
      .from(matches)
      .innerJoin(matchPlayers, eq(matchPlayers.matchId, matches.id))
      .where(and(eq(matchPlayers.userId, userId), eq(matches.status, 'waiting')));
    return rows.map(({ id }) => id);
  }

  /**
   * Deletes everything about the account. Its opponents keep their matches, without its name. A
   * suspension continues for the email address, of which only a hash stays until it ends.
   */
  async delete(userId: string, note?: (tx: Transaction) => PromiseLike<unknown>): Promise<void> {
    await this.#db.transaction(async (tx) => {
      // Taking a seat needs this row too, so no match can begin before the account is gone.
      const [user] = await tx.select().from(users).where(eq(users.id, userId)).for('update');
      const [row] = await tx
        .select({ n: count() })
        .from(matchPlayers)
        .innerJoin(matches, eq(matches.id, matchPlayers.matchId))
        .where(and(eq(matchPlayers.userId, userId), inArray(matches.status, [...UNFINISHED])));
      if (row && row.n > 0) throw new AppError('inMatch');
      if (user?.suspendedUntil && user.suspendedUntil > new Date()) {
        const until = user.suspendedUntil;
        await tx
          .insert(suspendedEmails)
          .values({ emailHash: hashToken(user.email), until })
          .onConflictDoUpdate({ target: suspendedEmails.emailHash, set: { until } });
      }
      await tx.delete(users).where(eq(users.id, userId));
      await note?.(tx);
    });
  }

  /** Removes what has expired. Guests who played stay, because matches refer to them. */
  async cleanUp(): Promise<void> {
    const now = new Date();
    await this.#db.delete(sessions).where(lt(sessions.expiresAt, now));
    await this.#db.delete(emailTokens).where(lt(emailTokens.expiresAt, now));
    await this.#db.delete(suspendedEmails).where(lt(suspendedEmails.until, now));
    await this.#db
      .delete(users)
      .where(
        and(isNull(users.verifiedAt), lt(users.createdAt, new Date(now.getTime() - CONFIRM_MS))),
      );
    await this.#db
      .delete(guests)
      .where(
        and(
          lt(guests.expiresAt, now),
          sql`NOT EXISTS (SELECT 1 FROM ${matchPlayers} WHERE ${matchPlayers.guestId} = ${guests.id})`,
        ),
      );
  }

  /** Waits for emails on their way. */
  async close(): Promise<void> {
    await Promise.all(this.#sending);
  }

  async #userOf(token: string, purpose: 'confirm' | 'reset') {
    const [row] = await this.#db
      .select({ user: users })
      .from(emailTokens)
      .innerJoin(users, eq(users.id, emailTokens.userId))
      .where(
        and(
          eq(emailTokens.tokenHash, hashToken(token)),
          eq(emailTokens.purpose, purpose),
          gt(emailTokens.expiresAt, new Date()),
        ),
      );
    if (!row) throw new AppError('badLink');
    return row.user;
  }

  async #confirmMail(
    db: Database | Transaction,
    user: { id: string; name: string; email: string },
    locale: Locale,
  ): Promise<Mail> {
    const token = await this.#createToken(db, user.id, 'confirm', CONFIRM_MS);
    return writeMail('confirm', locale, user, this.#link('/confirm', token));
  }

  async #createToken(
    db: Database | Transaction,
    userId: string,
    purpose: 'confirm' | 'reset',
    lifetimeMs: number,
  ): Promise<string> {
    const token = createToken();
    const expiresAt = new Date(Date.now() + lifetimeMs);
    await db
      .insert(emailTokens)
      .values({ tokenHash: hashToken(token), userId, purpose, expiresAt });
    return token;
  }

  /** The token is behind a #, which browsers do not send to servers or other sites. */
  #link(path: string, token?: string): string {
    return new URL(token === undefined ? path : `${path}#${token}`, this.#options.webUrl).href;
  }

  /** Nobody waits for the email, because the time it takes would show that there is one. */
  #send(mail: Mail): void {
    const sending = this.#options.mailer
      .send(mail)
      .catch(this.#options.onMailError)
      .finally(() => this.#sending.delete(sending));
    this.#sending.add(sending);
  }
}
