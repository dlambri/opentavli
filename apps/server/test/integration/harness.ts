import { commitSeed, createSeed } from '@opentavli/dice';
import {
  isPlayAction,
  serverMessageSchema,
  type ChatContent,
  type ClientAction,
  type ClientMessage,
  type ClockSettings,
  type CreateMatch,
  type MatchView,
  type ServerMessage,
} from '@opentavli/protocol';
import {
  applyAction,
  createPlay,
  DEFAULT_CONFIG,
  legalTurns,
  type MatchPlay,
} from '@opentavli/rules';
import type { FastifyInstance } from 'fastify';
import { Redis } from 'ioredis';
import { randomUUID } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { Writable } from 'node:stream';
import pg from 'pg';
import WebSocket from 'ws';
import type { Mail } from '../../src/accounts/mail.ts';
import { buildApp, type AppOptions } from '../../src/app.ts';
import { loadConfig } from '../../src/config.ts';

export const ORIGIN = 'http://web.test';
const config = loadConfig(process.env);

/**
 * Each test file counts its requests in a Redis database of its own. Otherwise the rate limits of
 * one file, or of a running development server, would stop another.
 */
type RedisIndex = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11;

export function redisUrl(index: RedisIndex): string {
  const url = new URL(config.REDIS_URL);
  url.pathname = String(index);
  return url.href;
}

/**
 * Forgets what an earlier run counted. Some limits last an hour, and the tests use the same email
 * addresses every time.
 */
export async function clearRedis(index: RedisIndex): Promise<void> {
  const redis = new Redis(redisUrl(index));
  await redis.flushdb();
  redis.disconnect();
}

export const FAST_CLOCK: ClockSettings = { bankMs: 60_000, delayMs: 5000, pauseMs: 0 };

export async function until<T>(what: string, check: () => T | Promise<T>, ms = 5000, everyMs = 5) {
  const end = Date.now() + ms;
  for (;;) {
    const value = await check();
    if (value) return value as NonNullable<T>;
    if (Date.now() > end) throw new Error(`Timed out waiting until ${what}`);
    await new Promise((resolve) => setTimeout(resolve, everyMs));
  }
}

/** A new, empty database for one test file. */
export async function createDatabase(): Promise<{ url: string; drop: () => Promise<void> }> {
  const name = `test_${randomUUID().replaceAll('-', '')}`;
  const run = async (sql: string) => {
    const client = new pg.Client({ connectionString: config.DATABASE_URL });
    await client.connect();
    await client.query(sql).finally(() => client.end());
  };
  await run(`CREATE DATABASE ${name}`);
  const url = new URL(config.DATABASE_URL);
  url.pathname = name;
  return { url: url.href, drop: () => run(`DROP DATABASE ${name} WITH (FORCE)`) };
}

export interface TestServer {
  app: FastifyInstance;
  pool: pg.Pool;
  url: string;
  logs: string[];
  mails: Mail[];
  stop: () => Promise<void>;
}

export async function startServer(
  databaseUrl: string,
  redisIndex: RedisIndex,
  options: Partial<AppOptions> = {},
): Promise<TestServer> {
  const pool = new pg.Pool({ connectionString: databaseUrl });
  const redis = new Redis(redisUrl(redisIndex));
  const logs: string[] = [];
  const mails: Mail[] = [];
  const logStream = new Writable({
    write: (chunk: Buffer, _encoding, done) => {
      logs.push(chunk.toString());
      done();
    },
  });
  const app = await buildApp({
    logLevel: 'trace',
    logStream,
    pool,
    redis,
    cookieSecret: config.COOKIE_SECRET,
    origins: [ORIGIN],
    mailer: {
      send: (mail) => {
        mails.push(mail);
        return Promise.resolve();
      },
    },
    mailsPerHour: 100_000,
    attemptsPerMinute: 100_000,
    requestsPerMinute: 100_000,
    joinsPerMinute: 100_000,
    socketsPerMinute: 100_000,
    socketsPerAddress: 100_000,
    messagesPerSecond: 1000,
    changesPerMinute: 100_000,
    reportsPerHour: 100_000,
    pairingMs: 50,
    clockFor: () => FAST_CLOCK,
    ...options,
  });
  await app.listen({ host: '127.0.0.1', port: 0 });
  const url = `http://127.0.0.1:${(app.server.address() as AddressInfo).port}`;
  // Asking the server many times while it connects would use up the requests of a low limit.
  await until('the connections are open', async () => {
    await pool.query('SELECT 1');
    return redis.status === 'ready';
  });
  // Not often, because the questions count for the limit of requests, too.
  const isReady = async () => (await fetch(`${url}/api/health/ready`)).ok;
  await until('the server is ready', isReady, 8000, 200);
  return {
    app,
    pool,
    url,
    logs,
    mails,
    stop: async () => {
      await app.close();
      redis.disconnect();
      await pool.end();
    },
  };
}

export const GAME: CreateMatch = {
  format: { type: 'game', variant: 'portes' },
  config: DEFAULT_CONFIG,
  clock: 'blitz',
  rated: false,
  lobby: false,
};

/** A guest's browser: keeps its cookie and follows one match like the web client. */
export class Guest {
  url: string;
  /** The cookies by name, each as name=value. */
  readonly cookies = new Map<string, string>();
  socket: WebSocket | undefined;
  readonly messages: ServerMessage[] = [];
  view: MatchView | undefined;
  play: MatchPlay | undefined;
  seen = 0;
  closeCode: number | undefined;
  readonly seed = createSeed();
  /** Turn off to misbehave in the seed exchange. */
  exchangesSeeds = true;

  constructor(url: string) {
    this.url = url;
  }

  /** The guest cookie. */
  get cookie(): string | null {
    return this.cookies.get('guest') ?? null;
  }
  set cookie(cookie: string | null) {
    if (cookie === null) this.cookies.delete('guest');
    else this.cookies.set('guest', cookie);
  }

  headers(origin = ORIGIN): Record<string, string> {
    return {
      origin,
      ...(this.cookies.size > 0 && { cookie: [...this.cookies.values()].join('; ') }),
    };
  }

  async request(method: string, path: string, body?: unknown) {
    const response = await fetch(this.url + path, {
      method,
      headers: {
        ...this.headers(),
        ...(body !== undefined && { 'content-type': 'application/json' }),
      },
      ...(body !== undefined && { body: JSON.stringify(body) }),
    });
    for (const header of response.headers.getSetCookie()) {
      const [cookie = ''] = header.split(';');
      const [name = '', value] = cookie.split('=');
      if (value) this.cookies.set(name, cookie);
      else this.cookies.delete(name);
    }
    return { status: response.status, body: (await response.json()) as Record<string, unknown> };
  }

  async create(match: CreateMatch = GAME): Promise<string> {
    const { status, body } = await this.request('POST', '/api/matches', match);
    if (status !== 201) throw new Error(`Could not create a match: ${JSON.stringify(body)}`);
    return body['id'] as string;
  }

  async connect(id: string): Promise<this> {
    this.closeCode = undefined;
    this.view = undefined;
    const socket = new WebSocket(`${this.url.replace('http', 'ws')}/api/matches/${id}/socket`, {
      headers: this.headers(),
    });
    this.socket = socket;
    socket.on('message', (data: Buffer) => {
      this.#receive(serverMessageSchema.parse(JSON.parse(data.toString())));
    });
    socket.on('close', (code) => {
      this.closeCode = code;
    });
    await new Promise<void>((resolve, reject) => {
      socket.once('open', resolve);
      socket.once('error', reject);
    });
    await until('the first snapshot arrives', () => this.view);
    return this;
  }

  #receive(message: ServerMessage): void {
    this.messages.push(message);
    if (message.type === 'snapshot') {
      const { match } = message;
      this.view = match;
      this.play = undefined;
      this.#follow(match.actions);
      this.seen = match.actions.length;
      if (!this.exchangesSeeds) return;
      if (match.slot === null || match.ready[match.slot]) return;
      if (match.status === 'committing') this.send({ type: 'commit', hash: commitSeed(this.seed) });
      if (match.status === 'revealing') this.send({ type: 'reveal', seed: this.seed });
    } else if (message.type === 'actions') {
      if (message.seq !== this.seen) throw new Error('Missed an action');
      this.#follow(message.actions);
      this.seen += message.actions.length;
    }
  }

  #follow(actions: MatchView['actions']): void {
    if (!this.view) throw new Error('No snapshot yet');
    this.play = actions
      .filter(isPlayAction)
      .reduce(applyAction, this.play ?? createPlay(this.view.format, this.view.config));
  }

  send(message: ClientMessage): void {
    this.socket?.send(JSON.stringify(message));
  }

  /** Sends an action and returns "accepted" or the reason why it was rejected. */
  async act(action: ClientAction, { key = randomUUID(), seq = this.seen } = {}) {
    const start = this.messages.length;
    this.send({ type: 'act', key, seq, action });
    const answer = await until(`${action.type} is answered`, () =>
      this.messages
        .slice(start)
        .find((m) => (m.type === 'accepted' || m.type === 'rejected') && m.key === key),
    );
    return answer.type === 'rejected' ? answer.reason : 'accepted';
  }

  /** Sends a chat message and returns "sent" or the reason why it was refused. */
  async chat(content: ChatContent, id = randomUUID()): Promise<string> {
    const start = this.messages.length;
    this.send({ type: 'chat', id, content });
    const answer = await until('the message is answered', () =>
      this.messages
        .slice(start)
        .find(
          (m) =>
            (m.type === 'chat' && m.message.id === id) || (m.type === 'chatRefused' && m.id === id),
        ),
    );
    return answer.type === 'chatRefused' ? answer.reason : 'sent';
  }

  disconnect(): void {
    this.socket?.terminate();
  }
}

export const PASSWORD = 'correct horse battery';

/** The secret in the latest email to an address. */
export async function mailedToken(server: TestServer, email: string): Promise<string> {
  const mail = await until('an email arrives', () => server.mails.findLast((m) => m.to === email));
  return /#([0-9A-Za-z_-]{43})/.exec(mail.text)?.[1] ?? '';
}

/** A browser that is signed in to a new account. */
export async function signedUp(server: TestServer, name: string): Promise<Guest> {
  const member = new Guest(server.url);
  const email = `${name}@example.org`.toLowerCase();
  const details = { name, email, password: PASSWORD, locale: 'en' };
  const { status } = await member.request('POST', '/api/account/sign-up', details);
  if (status !== 202) throw new Error(`Could not sign up: ${status}`);
  const token = await mailedToken(server, email);
  const answer = await member.request('POST', '/api/account/confirm', {
    token,
    password: PASSWORD,
  });
  if (answer.status !== 200) throw new Error(`Could not confirm: ${answer.status}`);
  return member;
}

export interface Pair {
  id: string;
  /** By slot. */
  guests: [Guest, Guest];
}

/** Two guests who have joined a match and connected to it. */
export async function seatPair(url: string, match = GAME, exchangesSeeds = true): Promise<Pair> {
  const guests: [Guest, Guest] = [new Guest(url), new Guest(url)];
  const [host, visitor] = guests;
  guests.forEach((guest) => (guest.exchangesSeeds = exchangesSeeds));
  const id = await host.create(match);
  await host.connect(id);
  await visitor.request('POST', `/api/matches/${id}/join`);
  await visitor.connect(id);
  return { id, guests };
}

/** Seats these two in a new match and waits until it starts. */
export async function startBetween(host: Guest, visitor: Guest, match: CreateMatch): Promise<Pair> {
  const id = await host.create(match);
  await host.connect(id);
  const { status } = await visitor.request('POST', `/api/matches/${id}/join`);
  if (status !== 200) throw new Error(`Could not join: ${status}`);
  await visitor.connect(id);
  const guests: [Guest, Guest] = [host, visitor];
  await until('the match starts', () => guests.every((g) => g.view?.status === 'playing'));
  return { id, guests };
}

export async function startPair(url: string, match = GAME): Promise<Pair> {
  const pair = await seatPair(url, match);
  await until('the match starts', () => pair.guests.every((g) => g.view?.status === 'playing'));
  return pair;
}

/** The guest whose turn it is, once both have seen the same actions. */
export async function mover({ guests }: Pair): Promise<Guest> {
  await until('both guests are up to date', () => guests[0].seen === guests[1].seen);
  const turn = guests[0].play?.state.turn ?? 0;
  return guests[turn];
}

export async function playTurn(pair: Pair, choose = 0): Promise<void> {
  const guest = await mover(pair);
  if (guest.play?.phase === 'roll') {
    const answer = await guest.act({ type: 'roll' });
    if (answer !== 'accepted') throw new Error(`The roll was rejected: ${answer}`);
  }
  if (!guest.play?.dice) throw new Error('There are no dice');
  const turns = legalTurns(guest.play.state, guest.play.dice);
  const steps = turns[choose % turns.length] ?? [];
  const answer = await guest.act({ type: 'turn', steps });
  if (answer !== 'accepted') throw new Error(`The turn was rejected: ${answer}`);
}

export async function playToEnd(pair: Pair): Promise<void> {
  for (let i = 0; pair.guests[0].play?.phase !== 'matchOver'; i++) {
    if (i > 5000) throw new Error('The match does not end');
    await playTurn(pair, i);
  }
  await until('the match is finished', () =>
    pair.guests.every((guest) => guest.view?.status === 'finished'),
  );
}
