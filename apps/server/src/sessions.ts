import { eq } from 'drizzle-orm';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import type { Database } from './db/database.ts';
import { guests } from './db/schema.ts';

const COOKIE = 'guest';
const LIFETIME_MS = 30 * 24 * 60 * 60 * 1000;
/** A session in use is extended once this much of its lifetime has passed. */
const RENEW_AFTER_MS = 24 * 60 * 60 * 1000;

const hashToken = (token: string): string => createHash('sha256').update(token).digest('hex');

/** Guest identities: a random token in a signed cookie, and its hash in the database. */
export class GuestSessions {
  readonly #db: Database;

  constructor(db: Database) {
    this.#db = db;
  }

  /** The guest who sent the request, or null without a valid session. */
  async find(request: FastifyRequest, reply?: FastifyReply): Promise<string | null> {
    const cookie = request.cookies[COOKIE];
    if (cookie === undefined) return null;
    const { valid, value: token } = request.unsignCookie(cookie);
    if (!valid) return null;
    const tokenHash = hashToken(token);
    const [guest] = await this.#db.select().from(guests).where(eq(guests.tokenHash, tokenHash));
    const left = (guest?.expiresAt.getTime() ?? 0) - Date.now();
    if (!guest || left <= 0) return null;
    if (reply && left < LIFETIME_MS - RENEW_AFTER_MS) {
      const expiresAt = new Date(Date.now() + LIFETIME_MS);
      await this.#db.update(guests).set({ expiresAt }).where(eq(guests.id, guest.id));
      this.#setCookie(reply, token, expiresAt);
    }
    return guest.id;
  }

  async findOrCreate(request: FastifyRequest, reply: FastifyReply): Promise<string> {
    const known = await this.find(request, reply);
    if (known !== null) return known;
    const id = randomUUID();
    const token = randomBytes(32).toString('base64url');
    const expiresAt = new Date(Date.now() + LIFETIME_MS);
    await this.#db.insert(guests).values({ id, tokenHash: hashToken(token), expiresAt });
    this.#setCookie(reply, token, expiresAt);
    return id;
  }

  #setCookie(reply: FastifyReply, token: string, expires: Date): void {
    void reply.setCookie(COOKIE, token, {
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
