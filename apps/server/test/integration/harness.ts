import { commitSeed, createSeed } from '@opentavli/dice';
import {
  serverMessageSchema,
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
  type PlayAction,
} from '@opentavli/rules';
import type { FastifyInstance } from 'fastify';
import { Redis } from 'ioredis';
import { randomUUID } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { Writable } from 'node:stream';
import pg from 'pg';
import WebSocket from 'ws';
import { buildApp, type AppOptions } from '../../src/app.ts';
import { loadConfig } from '../../src/config.ts';

export const ORIGIN = 'http://web.test';
const config = loadConfig(process.env);

/**
 * Each test file counts its requests in a Redis database of its own. Otherwise the rate limits of
 * one file, or of a running development server, would stop another.
 */
export function redisUrl(index: 1 | 2 | 3): string {
  const url = new URL(config.REDIS_URL);
  url.pathname = String(index);
  return url.href;
}

export const FAST_CLOCK: ClockSettings = { bankMs: 60_000, delayMs: 5000, pauseMs: 0 };

export async function until<T>(what: string, check: () => T | Promise<T>, ms = 5000) {
  const end = Date.now() + ms;
  for (;;) {
    const value = await check();
    if (value) return value as NonNullable<T>;
    if (Date.now() > end) throw new Error(`Timed out waiting until ${what}`);
    await new Promise((resolve) => setTimeout(resolve, 5));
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
  stop: () => Promise<void>;
}

export async function startServer(
  databaseUrl: string,
  redisIndex: 1 | 2 | 3,
  options: Partial<AppOptions> = {},
): Promise<TestServer> {
  const pool = new pg.Pool({ connectionString: databaseUrl });
  const redis = new Redis(redisUrl(redisIndex));
  const logs: string[] = [];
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
    joinsPerMinute: 100_000,
    messagesPerSecond: 1000,
    clockFor: () => FAST_CLOCK,
    ...options,
  });
  await app.listen({ host: '127.0.0.1', port: 0 });
  const url = `http://127.0.0.1:${(app.server.address() as AddressInfo).port}`;
  await until('the server is ready', async () => (await fetch(`${url}/api/health/ready`)).ok);
  return {
    app,
    pool,
    url,
    logs,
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
};

/** A guest's browser: keeps its cookie and follows one match like the web client. */
export class Guest {
  url: string;
  cookie: string | null = null;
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

  headers(origin = ORIGIN): Record<string, string> {
    return { origin, ...(this.cookie !== null && { cookie: this.cookie }) };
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
    const [cookie] = response.headers.getSetCookie();
    if (cookie !== undefined) this.cookie = cookie.split(';')[0] ?? null;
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
      .filter((action): action is PlayAction => action.type !== 'resume')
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

  disconnect(): void {
    this.socket?.terminate();
  }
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
