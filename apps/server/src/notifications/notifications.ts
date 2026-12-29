import { APP_NAME, type Locale, type Notification, type Subscribe } from '@opentavli/protocol';
import { and, desc, eq, inArray } from 'drizzle-orm';
import type { Database } from '../db/database.ts';
import { pushSubscriptions } from '../db/schema.ts';
import type { Pusher } from './push.ts';

/** More browsers than this are not kept for one account. */
const MAX_BROWSERS = 10;

type Kind = 'invite' | 'join' | 'continue';
type Texts = Record<Kind, (name: string) => string> & { open: string; guest: string };

const TEXTS: Record<Locale, Texts> = {
  en: {
    invite: (name) => `${name} invites you to a match`,
    join: (name) => `${name} is ready to play and waits for you`,
    continue: (name) => `${name} wants to continue your match`,
    open: `Open ${APP_NAME} to answer.`,
    guest: 'A guest',
  },
  el: {
    invite: (name) => `Πρόσκληση σε αγώνα από: ${name}`,
    join: (name) => `Έτοιμος αντίπαλος σε περιμένει: ${name}`,
    continue: (name) => `Πρόταση να συνεχίσετε τον αγώνα σας από: ${name}`,
    open: `Άνοιξε το ${APP_NAME} για να απαντήσεις.`,
    guest: 'Επισκέπτης',
  },
  de: {
    invite: (name) => `${name} lädt dich zu einem Match ein`,
    join: (name) => `${name} ist spielbereit und wartet auf dich`,
    continue: (name) => `${name} möchte euer Match fortsetzen`,
    open: `Öffne ${APP_NAME}, um zu antworten.`,
    guest: 'Ein Gast',
  },
  es: {
    invite: (name) => `${name} te invita a una partida`,
    join: (name) => `${name} quiere empezar y te espera`,
    continue: (name) => `${name} quiere continuar vuestra partida`,
    open: `Abre ${APP_NAME} para responder.`,
    guest: 'Un invitado',
  },
  it: {
    invite: (name) => `${name} ti invita a una partita`,
    join: (name) => `${name} vuole iniziare e ti aspetta`,
    continue: (name) => `${name} vuole continuare la vostra partita`,
    open: `Apri ${APP_NAME} per rispondere.`,
    guest: 'Un ospite',
  },
  ro: {
    invite: (name) => `${name} te invită la un meci`,
    join: (name) => `${name} vrea să înceapă și te așteaptă`,
    continue: (name) => `${name} vrea să continuați meciul`,
    open: `Deschide ${APP_NAME} ca să răspunzi.`,
    guest: 'Un vizitator',
  },
  fr: {
    invite: (name) => `${name} vous invite à un match`,
    join: (name) => `${name} veut commencer et vous attend`,
    continue: (name) => `${name} veut continuer votre match`,
    open: `Ouvrez ${APP_NAME} pour répondre.`,
    guest: 'Un invité',
  },
};

/** Tells accounts on their devices that someone wants to play, if they asked for it. */
export class Notifications {
  readonly #db: Database;
  readonly #pusher: Pusher | null;
  readonly #onError: (error: unknown) => void;
  readonly #sending = new Set<Promise<void>>();

  constructor(db: Database, pusher: Pusher | null, onError: (error: unknown) => void) {
    this.#db = db;
    this.#pusher = pusher;
    this.#onError = onError;
  }

  get publicKey(): string | null {
    return this.#pusher?.publicKey ?? null;
  }

  async subscribe(userId: string, { subscription, locale }: Subscribe): Promise<void> {
    const { endpoint, keys } = subscription;
    const values = { userId, ...keys, locale };
    await this.#db
      .insert(pushSubscriptions)
      .values({ endpoint, ...values })
      .onConflictDoUpdate({ target: pushSubscriptions.endpoint, set: values });
    const old = await this.#db
      .select({ endpoint: pushSubscriptions.endpoint })
      .from(pushSubscriptions)
      .where(eq(pushSubscriptions.userId, userId))
      .orderBy(desc(pushSubscriptions.createdAt))
      .offset(MAX_BROWSERS);
    await this.#forget(old.map((row) => row.endpoint));
  }

  async unsubscribe(userId: string, endpoint: string): Promise<void> {
    await this.#db
      .delete(pushSubscriptions)
      .where(and(eq(pushSubscriptions.userId, userId), eq(pushSubscriptions.endpoint, endpoint)));
  }

  /** Does not wait for the push services. Nothing happens for guests. */
  notify(userId: string, kind: Kind, name: string | null, matchId: string): void {
    const sending = this.#send(userId, kind, name, matchId)
      .catch(this.#onError)
      .finally(() => this.#sending.delete(sending));
    this.#sending.add(sending);
  }

  async close(): Promise<void> {
    await Promise.all(this.#sending);
  }

  async #send(userId: string, kind: Kind, name: string | null, matchId: string): Promise<void> {
    const pusher = this.#pusher;
    if (!pusher) return;
    const browsers = await this.#db
      .select()
      .from(pushSubscriptions)
      .where(eq(pushSubscriptions.userId, userId));
    const gone: string[] = [];
    await Promise.all(
      browsers.map(async ({ endpoint, p256dh, auth, locale }) => {
        const texts = TEXTS[locale];
        const notification: Notification = {
          title: texts[kind](name ?? texts.guest),
          body: texts.open,
          matchId,
        };
        try {
          const wanted = await pusher.send(
            { endpoint, p256dh, auth },
            JSON.stringify(notification),
          );
          if (!wanted) gone.push(endpoint);
        } catch (error) {
          this.#onError(error);
        }
      }),
    );
    await this.#forget(gone);
  }

  async #forget(endpoints: string[]): Promise<void> {
    if (endpoints.length === 0) return;
    await this.#db.delete(pushSubscriptions).where(inArray(pushSubscriptions.endpoint, endpoints));
  }
}
