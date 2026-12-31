import type { Locale } from '@opentavli/protocol';
import { and, eq, gt, isNull } from 'drizzle-orm';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import type { Database } from './db/database.ts';
import { guests, sessions, users } from './db/schema.ts';
import { AppError } from './errors.ts';

const GUEST_COOKIE = 'guest';
const SESSION_COOKIE = 'session';
const LIFETIME_MS = 30 * 24 * 60 * 60 * 1000;
/** A session in use is extended once this much of its lifetime has passed. */
const RENEW_AFTER_MS = 24 * 60 * 60 * 1000;

export const createToken = (): string => randomBytes(32).toString('base64url');
export const hashToken = (token: string): string =>
  createHash('sha256').update(token).digest('hex');

/** Who takes a seat in a match. */
export interface Identity {
  kind: 'account' | 'guest';
  id: string;
}

export interface User {
  id: string;
  name: string;
  email: string;
  moderator: boolean;
  admin: boolean;
  mutedUntil: Date | null;
  suspendedUntil: Date | null;
  locale: Locale | null;
  inviteMails: boolean;
}

/**
 * Who sent a request. Someone who signs in keeps the guest identity as well, and with it the
 * seats in matches that began before.
 */
export interface Viewer {
  user: User | null;
  guestId: string | null;
}

/** Fails for a suspended account. Call it before anything that involves other people. */
export function checkSuspension({ user }: Viewer): void {
  if (user?.suspendedUntil && user.suspendedUntil > new Date()) throw new AppError('suspended');
}

/** All ids under which the viewer can have a seat. */
export const idsOf = ({ user, guestId }: Viewer): string[] =>
  [user?.id, guestId].filter((id) => typeof id === 'string');

/** Under which identity the viewer plays new matches, or null for a stranger. */
export function identityOf({ user, guestId }: Viewer): Identity | null {
  if (user) return { kind: 'account', id: user.id };
  return guestId === null ? null : { kind: 'guest', id: guestId };
}

const nearEnd = (expiresAt: Date): boolean =>
  expiresAt.getTime() - Date.now() < LIFETIME_MS - RENEW_AFTER_MS;

/** Guests and signed-in accounts: random tokens in signed cookies, and hashes in the database. */
export class Sessions {
  readonly #db: Database;
  readonly #guestsMayPlay: () => boolean;

  constructor(db: Database, guestsMayPlay: () => boolean) {
    this.#db = db;
    this.#guestsMayPlay = guestsMayPlay;
  }

  /** With a reply, a session that is still in use is also extended. */
  async find(request: FastifyRequest, reply?: FastifyReply): Promise<Viewer> {
    const [user, guestId] = await Promise.all([
      this.#findUser(request, reply),
      this.#findGuest(request, reply),
    ]);
    return { user, guestId };
  }

  /** The account that sent a request. Fails for everyone else. */
  async needUser(request: FastifyRequest): Promise<User> {
    const { user } = await this.find(request);
    if (!user) throw new AppError('signIn');
    return user;
  }

  /** Like `needUser`, but a suspended account fails too. */
  async needMember(request: FastifyRequest): Promise<User> {
    const user = await this.needUser(request);
    checkSuspension({ user, guestId: null });
    return user;
  }

  /** The identity for a new match. A stranger becomes a guest. */
  async identify(request: FastifyRequest, reply: FastifyReply): Promise<[Identity, Viewer]> {
    const viewer = await this.find(request, reply);
    checkSuspension(viewer);
    if (!viewer.user && !this.#guestsMayPlay()) throw new AppError('signIn');
    const known = identityOf(viewer);
    if (known) return [known, viewer];
    const id = randomUUID();
    const token = createToken();
    const expiresAt = new Date(Date.now() + LIFETIME_MS);
    await this.#db.insert(guests).values({ id, tokenHash: hashToken(token), expiresAt });
    this.#setCookie(reply, GUEST_COOKIE, token, expiresAt);
    return [
      { kind: 'guest', id },
      { user: null, guestId: id },
    ];
  }

  async signIn(reply: FastifyReply, userId: string): Promise<void> {
    const token = createToken();
    const expiresAt = new Date(Date.now() + LIFETIME_MS);
    await this.#db.insert(sessions).values({ tokenHash: hashToken(token), userId, expiresAt });
    this.#setCookie(reply, SESSION_COOKIE, token, expiresAt);
  }

  async signOut(request: FastifyRequest, reply: FastifyReply): Promise<void> {
    const token = this.#token(request, SESSION_COOKIE);
    if (token !== null) {
      await this.#db.delete(sessions).where(eq(sessions.tokenHash, hashToken(token)));
    }
    void reply.clearCookie(SESSION_COOKIE, { path: '/api' });
  }

  async #findUser(request: FastifyRequest, reply?: FastifyReply): Promise<User | null> {
    const token = this.#token(request, SESSION_COOKIE);
    if (token === null) return null;
    const tokenHash = hashToken(token);
    const [row] = await this.#db
      .select({
        id: users.id,
        name: users.name,
        email: users.email,
        moderator: users.moderator,
        admin: users.admin,
        mutedUntil: users.mutedUntil,
        suspendedUntil: users.suspendedUntil,
        locale: users.locale,
        inviteMails: users.inviteMails,
        expiresAt: sessions.expiresAt,
      })
      .from(sessions)
      .innerJoin(users, eq(users.id, sessions.userId))
      .where(
        and(
          eq(sessions.tokenHash, tokenHash),
          gt(sessions.expiresAt, new Date()),
          isNull(users.disabledAt),
        ),
      );
    if (!row) return null;
    const { expiresAt: end, ...user } = row;
    if (reply && nearEnd(end)) {
      const expiresAt = new Date(Date.now() + LIFETIME_MS);
      await this.#db.update(sessions).set({ expiresAt }).where(eq(sessions.tokenHash, tokenHash));
      this.#setCookie(reply, SESSION_COOKIE, token, expiresAt);
    }
    return user;
  }

  async #findGuest(request: FastifyRequest, reply?: FastifyReply): Promise<string | null> {
    const token = this.#token(request, GUEST_COOKIE);
    if (token === null) return null;
    const [guest] = await this.#db
      .select()
      .from(guests)
      .where(and(eq(guests.tokenHash, hashToken(token)), gt(guests.expiresAt, new Date())));
    if (!guest) return null;
    if (reply && nearEnd(guest.expiresAt)) {
      const expiresAt = new Date(Date.now() + LIFETIME_MS);
      await this.#db.update(guests).set({ expiresAt }).where(eq(guests.id, guest.id));
      this.#setCookie(reply, GUEST_COOKIE, token, expiresAt);
    }
    return guest.id;
  }

  #token(request: FastifyRequest, name: string): string | null {
    const cookie = request.cookies[name];
    if (cookie === undefined) return null;
    const { valid, value } = request.unsignCookie(cookie);
    return valid ? value : null;
  }

  #setCookie(reply: FastifyReply, name: string, token: string, expires: Date): void {
    void reply.setCookie(name, token, {
      signed: true,
      httpOnly: true,
      // Browsers treat http://localhost as secure, so this also works in development.
      secure: true,
      sameSite: 'strict',
      path: '/api',
      expires,
    });
  }
}
