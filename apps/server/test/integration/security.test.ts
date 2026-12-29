import * as fc from 'fast-check';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import WebSocket from 'ws';
import { openDatabase } from '../../src/db/database.ts';
import { MatchStore } from '../../src/matches/match-store.ts';
import {
  clearRedis,
  createDatabase,
  GAME,
  Guest,
  ORIGIN,
  signedUp,
  startPair,
  startServer,
  until,
  type TestServer,
} from './harness.ts';

const METRICS_TOKEN = 'a token for the metrics';
const REQUESTS_PER_MINUTE = 50;

let database: Awaited<ReturnType<typeof createDatabase>>;
/** With limits so high that they do not matter, and one that is behind a proxy with low limits. */
let server: TestServer;
let limited: TestServer;
beforeAll(async () => {
  await clearRedis(8);
  database = await createDatabase();
  server = await startServer(database.url, 8, { metricsToken: METRICS_TOKEN });
  limited = await startServer(database.url, 8, {
    trustedProxies: ['loopback'],
    requestsPerMinute: REQUESTS_PER_MINUTE,
    socketsPerMinute: 8,
    socketsPerAddress: 3,
  });
});
afterAll(async () => {
  await Promise.all([server.stop(), limited.stop()]);
  await database.drop();
});

const from = (address: string, path = '/api/account') =>
  fetch(limited.url + path, { headers: { 'x-forwarded-for': address } });

/** Opens a socket, and returns it or the status of the refusal. */
const openSocket = (url: string, id: string, headers: Record<string, string>) =>
  new Promise<WebSocket | number>((resolve) => {
    const socket = new WebSocket(`${url.replace('http', 'ws')}/api/matches/${id}/socket`, {
      headers,
    });
    socket.once('open', () => {
      resolve(socket);
    });
    socket.once('unexpected-response', (_request, response) => {
      resolve(response.statusCode ?? 0);
    });
    socket.on('error', () => undefined);
  });

const CHANGING = [
  '/api/matches',
  '/api/lobby/pair',
  '/api/matches/abcdefghijkl/join',
  '/api/matches/abcdefghijkl/cancel',
  '/api/matches/abcdefghijkl/rematch',
  '/api/account/sign-up',
  '/api/account/confirm',
  '/api/account/sign-in',
  '/api/account/sign-out',
  '/api/account/forgot-password',
  '/api/account/reset-password',
  '/api/account/delete',
  '/api/players/someone/follow',
  '/api/players/someone/block',
  '/api/tournaments',
  '/api/tournaments/abcdefghijkl/join',
  '/api/tournaments/abcdefghijkl/leave',
  '/api/tournaments/abcdefghijkl/cancel',
  '/api/reports',
  '/api/moderation/reports/abc/close',
  '/api/moderation/players/someone/sanction',
];

describe('limits', () => {
  it('count each visitor behind a proxy, and not the proxy', async () => {
    const statuses: number[] = [];
    for (let i = 0; i < REQUESTS_PER_MINUTE + 1; i++)
      statuses.push((await from('192.0.2.1')).status);
    expect(statuses.filter((status) => status === 200)).toHaveLength(REQUESTS_PER_MINUTE);
    expect(statuses.at(-1)).toBe(429);
    expect((await from('192.0.2.2')).status).toBe(200);
  });

  it('do not believe an address that a visitor adds', async () => {
    // The last entry comes from the proxy. The visitor wrote the ones before.
    expect((await from('203.0.113.9, 192.0.2.1')).status).toBe(429);
  });

  it('count a network of IPv6 addresses as one visitor', async () => {
    for (let i = 0; i < REQUESTS_PER_MINUTE; i++) await from(`2001:db8::${(i + 1).toString(16)}`);
    expect((await from('2001:db8::ffff')).status).toBe(429);
    expect((await from('2001:db8:0:1::1')).status).toBe(200);
  });

  it('ignore the header without a trusted proxy', async () => {
    const start = server.logs.length;
    await fetch(`${server.url}/api/lobby`, { headers: { 'x-forwarded-for': '192.0.2.77' } });
    expect(server.logs.slice(start).join('')).not.toContain('192.0.2.77');
  });

  it('keep one address from opening many sockets', async () => {
    const { id } = await startPair(server.url);
    const headers = { origin: ORIGIN, 'x-forwarded-for': '192.0.2.3' };
    const sockets: WebSocket[] = [];
    for (let i = 0; i < 3; i++) {
      const socket = await openSocket(limited.url, id, headers);
      if (typeof socket === 'number') throw new Error(`Refused with ${socket}`);
      sockets.push(socket);
    }
    expect(await openSocket(limited.url, id, headers)).toBe(429);
    sockets[0]?.close();
    const again = await until('there is room again', async () => {
      const socket = await openSocket(limited.url, id, headers);
      return typeof socket === 'number' ? null : socket;
    });
    [...sockets, again].forEach((socket) => {
      socket.terminate();
    });
    // The attempts count as well.
    const other = { ...headers, 'x-forwarded-for': '192.0.2.4' };
    const results: (WebSocket | number)[] = [];
    for (let i = 0; i < 9; i++) {
      const socket = await openSocket(limited.url, id, other);
      results.push(socket);
      if (typeof socket !== 'number') {
        socket.close();
        await new Promise((resolve) => socket.once('close', resolve));
      }
    }
    expect(results.at(-1)).toBe(429);
  });

  it('keep a player from opening a match in very many windows', async () => {
    const { id, guests } = await startPair(server.url);
    const headers = guests[0].headers();
    // One is open already.
    for (let i = 0; i < 9; i++) {
      expect(await openSocket(server.url, id, headers)).toBeInstanceOf(WebSocket);
    }
    expect(await openSocket(server.url, id, headers)).toBe(429);
    expect(await openSocket(server.url, id, guests[1].headers())).toBeInstanceOf(WebSocket);
  });
});

describe('requests', () => {
  it('that change something must come from the own site', async () => {
    for (const path of CHANGING) {
      for (const headers of [{}, { origin: 'https://evil.test' }, { origin: 'null' }]) {
        const response = await fetch(server.url + path, { method: 'POST', headers });
        expect([path, response.status]).toEqual([path, 403]);
      }
    }
    const { id } = await startPair(server.url);
    expect(await openSocket(server.url, id, { origin: 'https://evil.test' })).toBe(403);
  });

  it('for moderators are refused to everyone else', async () => {
    const member = await signedUp(server, 'curious');
    const report = '6b1f0c1e-6a55-4d3c-9a43-111111111111';
    const requests = [
      ['GET', '/api/moderation/reports'],
      ['GET', '/api/moderation/audit'],
      ['GET', '/api/moderation/players/curious'],
      ['POST', `/api/moderation/reports/${report}/close`, { upheld: true }],
      ['POST', '/api/moderation/players/curious/sanction', { type: 'mute', days: 0, note: '' }],
    ] as const;
    for (const [method, path, body] of requests) {
      expect((await new Guest(server.url).request(method, path, body)).status).toBe(401);
      expect((await member.request(method, path, body)).status).toBe(403);
    }
  });

  it('with any content never break the server', { timeout: 60_000 }, async () => {
    const member = await signedUp(server, 'fuzzer');
    const word = fc.oneof(
      fc.string({ unit: 'binary', maxLength: 30 }),
      fc.constantFrom("'; DROP TABLE users; --", '\u0000', '__proto__', '%00', '../..', '<script>'),
    );
    const known = fc.constantFrom(
      ...['format', 'config', 'clock', 'name', 'email', 'password', 'token', 'locale', 'on'],
      ...['type', 'days', 'note', 'reason', 'text', 'matchId', 'startsAt', 'minutes', 'rated'],
    );
    const body = fc.oneof(fc.jsonValue(), fc.dictionary(known, fc.oneof(word, fc.jsonValue())));
    await fc.assert(
      fc.property(fc.constantFrom(...CHANGING), body, async (path, content) => {
        // Signing out or deleting the account would end the test early.
        if (path.endsWith('sign-out') || path.endsWith('delete')) return;
        const { status } = await member.request('POST', path, content);
        expect(status).toBeLessThan(500);
      }),
      { numRuns: 250 },
    );
    const paths = ['players', 'matches', 'tournaments', 'leaderboards'];
    await fc.assert(
      fc.property(fc.constantFrom(...paths), word, word, async (path, name, query) => {
        const url = `/api/${path}/${encodeURIComponent(name)}/matches?before=${encodeURIComponent(query)}`;
        for (const address of [url, url.replace(/\/matches\?.*$/, '')]) {
          expect((await member.request('GET', address)).status).toBeLessThan(500);
        }
      }),
      { numRuns: 100 },
    );
  });
});

describe('messages of a match', () => {
  it('with any content close the connection and leave the match alone', async () => {
    const { id, guests } = await startPair(server.url);
    const [host, visitor] = guests;
    const before = visitor.seen;
    const messages = [
      '',
      'null',
      '[]',
      '{"type":"act"}',
      '{"type":"act","key":"x","seq":-1,"action":{"type":"roll"}}',
      '{"__proto__":{"type":"roll"}}',
      '{"type":"chat","id":"1","content":{"phrase":"unknown"}}',
      'x'.repeat(5000),
      Buffer.from([0xff, 0x00]),
    ];
    for (const message of messages) {
      const socket = await openSocket(server.url, id, host.headers());
      if (typeof socket === 'number') throw new Error(`Refused with ${socket}`);
      const code = new Promise((resolve) => socket.once('close', resolve));
      socket.send(message);
      // 1009 is for messages that are too long.
      expect([1008, 1009]).toContain(await code);
    }
    expect(visitor.seen).toBe(before);
    expect(host.closeCode).toBeUndefined();
  });
});

describe('metrics', () => {
  const read = (headers: Record<string, string> = {}) =>
    fetch(`${server.url}/api/metrics`, { headers });

  it('are hidden without the token', async () => {
    for (const headers of [
      {},
      { authorization: 'Bearer wrong' },
      { authorization: METRICS_TOKEN },
    ]) {
      const response = await read(headers);
      expect([response.status, await response.json()]).toEqual([404, { error: 'notFound' }]);
    }
    expect((await from('192.0.2.5', '/api/metrics')).status).toBe(404);
  });

  it('count matches and time, without naming anyone', async () => {
    const { id, guests } = await startPair(server.url);
    const turn = guests[0].play?.state.turn ?? 0;
    // The winner of the opening roll plays it, so this is refused, and still measured.
    await guests[turn === 0 ? 1 : 0].act({ type: 'roll' });
    await signedUp(server, 'measured');
    await fetch(`${server.url}/api/players/measured`);
    const response = await read({ authorization: `Bearer ${METRICS_TOKEN}` });
    expect(response.status).toBe(200);
    const text = await response.text();
    expect(text).toMatch(/^tavli_matches [1-9]/m);
    expect(text).toMatch(/^tavli_connections [1-9]/m);
    expect(text).toMatch(/^tavli_message_duration_seconds_count\{type="act"\} [1-9]/m);
    expect(text).toContain('route="/api/players/:name"');
    expect(text).toContain('nodejs_eventloop_lag_p99_seconds');
    for (const secret of [id, 'measured', guests[0].seed]) expect(text).not.toContain(secret);
  });
});

describe('old data', () => {
  it('goes away if the match never started, and only then', async () => {
    const waiting = await new Guest(server.url).create(GAME);
    const recent = await new Guest(server.url).create(GAME);
    const { id: played } = await startPair(server.url);
    await server.pool.query(
      "UPDATE matches SET created_at = now() - interval '8 days' WHERE id = ANY($1)",
      [[waiting, played]],
    );
    const week = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    await new MatchStore(openDatabase(server.pool)).deleteUnplayed(week);
    const { rows } = await server.pool.query<{ id: string }>(
      'SELECT id FROM matches WHERE id = ANY($1)',
      [[waiting, recent, played]],
    );
    expect(rows.map(({ id }) => id).sort()).toEqual([recent, played].sort());
  });
});
