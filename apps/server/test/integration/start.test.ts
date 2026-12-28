import { commitSeed } from '@opentavli/dice';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import WebSocket from 'ws';
import {
  clearRedis,
  createDatabase,
  GAME,
  Guest,
  mover,
  seatPair,
  startPair,
  startServer,
  until,
  type TestServer,
} from './harness.ts';

let database: Awaited<ReturnType<typeof createDatabase>>;
let server: TestServer;
beforeAll(async () => {
  await clearRedis(2);
  database = await createDatabase();
  server = await startServer(database.url, 2, {
    seedTimeoutMs: 300,
    clockFor: () => ({ bankMs: 400, delayMs: 200, pauseMs: 100 }),
  });
});
afterAll(async () => {
  await server.stop();
  await database.drop();
});

describe('guests and invitations', () => {
  it('get a protected cookie', async () => {
    const response = await fetch(`${server.url}/api/matches`, {
      method: 'POST',
      headers: { origin: 'http://web.test', 'content-type': 'application/json' },
      body: JSON.stringify(GAME),
    });
    const [cookie = ''] = response.headers.getSetCookie();
    for (const part of ['HttpOnly', 'Secure', 'SameSite=Strict', 'Expires=']) {
      expect(cookie).toContain(part);
    }
  });

  it('do not accept a forged or expired cookie', async () => {
    const host = new Guest(server.url);
    const id = await host.create();
    const good = host.cookie ?? '';
    expect((await host.request('GET', `/api/matches/${id}`)).body['slot']).toBe(0);
    host.cookie = good.slice(0, -3) + 'abc';
    expect((await host.request('GET', `/api/matches/${id}`)).body['slot']).toBeNull();
    host.cookie = good;
    await server.pool.query(
      `UPDATE guests SET expires_at = now() - interval '1 minute' FROM match_players p
       WHERE p.guest_id = guests.id AND p.match_id = $1`,
      [id],
    );
    expect((await host.request('GET', `/api/matches/${id}`)).body['slot']).toBeNull();
  });

  it('seat one opponent only', async () => {
    const { id } = await seatPair(server.url);
    const third = new Guest(server.url);
    const answer = await third.request('POST', `/api/matches/${id}/join`);
    expect(answer).toEqual({ status: 409, body: { error: 'full' } });
    // There is no seat for a third person, who can only watch.
    await third.connect(id);
    expect(third.view?.slot).toBeNull();
    third.send({ type: 'commit', hash: 'a'.repeat(64) });
    await until('the connection is closed', () => third.closeCode === 1008);
  });

  it('seat one of two guests who join together', async () => {
    const host = new Guest(server.url);
    const id = await host.create();
    const answers = await Promise.all(
      [new Guest(server.url), new Guest(server.url)].map((guest) =>
        guest.request('POST', `/api/matches/${id}/join`),
      ),
    );
    expect(answers.map(({ status }) => status).sort()).toEqual([200, 409]);
  });

  it('cannot be used after they are withdrawn or too old', async () => {
    const host = new Guest(server.url);
    const visitor = new Guest(server.url);
    const withdrawn = await host.create();
    expect((await visitor.request('POST', `/api/matches/${withdrawn}/cancel`)).status).toBe(403);
    await host.request('POST', `/api/matches/${withdrawn}/cancel`);
    expect((await visitor.request('POST', `/api/matches/${withdrawn}/join`)).status).toBe(410);

    const old = await host.create();
    await server.pool.query(
      `UPDATE matches SET created_at = now() - interval '25 hours' WHERE id = $1`,
      [old],
    );
    expect((await visitor.request('POST', `/api/matches/${old}/join`)).status).toBe(410);
  });

  it('reject bad input and other origins', async () => {
    const guest = new Guest(server.url);
    const bad = { ...GAME, format: { type: 'tavli', target: 99 } };
    expect(await guest.request('POST', '/api/matches', bad)).toEqual({
      status: 400,
      body: { error: 'invalid' },
    });
    expect((await guest.request('GET', '/api/matches/unknown')).status).toBe(404);
    expect((await guest.request('GET', '/api/matches/abcdefghijkl')).status).toBe(404);

    const id = await guest.create();
    const forged = await fetch(`${server.url}/api/matches/${id}/cancel`, {
      method: 'POST',
      headers: guest.headers('http://evil.test'),
    });
    expect(forged.status).toBe(403);
    const socket = new WebSocket(`${server.url.replace('http', 'ws')}/api/matches/${id}/socket`, {
      headers: guest.headers('http://evil.test'),
    });
    await expect(
      new Promise((resolve, reject) => {
        socket.on('open', resolve);
        socket.on('error', reject);
      }),
    ).rejects.toThrow('403');
  });
});

describe('the seed exchange', () => {
  it('shows hashes only when both are recorded', async () => {
    const { guests } = await seatPair(server.url, GAME, false);
    const [host, visitor] = guests;
    await until('the exchange starts', () => host.view?.status === 'committing');
    expect(host.view?.serverHash).toMatch(/^[0-9a-f]{64}$/);
    host.send({ type: 'commit', hash: commitSeed(host.seed) });
    await until('the first hash is recorded', () => visitor.view?.ready[0]);
    expect(visitor.view?.clientHashes).toEqual([null, null]);
    // Too early: the other hash is still missing.
    host.send({ type: 'reveal', seed: host.seed });
    visitor.send({ type: 'commit', hash: commitSeed(visitor.seed) });
    await until('both hashes arrive', () => host.view?.status === 'revealing');
    expect(host.view?.clientHashes).toEqual([commitSeed(host.seed), commitSeed(visitor.seed)]);
    expect(host.view?.ready).toEqual([false, false]);
  });

  it('does not let a player change a recorded hash', async () => {
    const { guests } = await seatPair(server.url, GAME, false);
    const [host, visitor] = guests;
    host.send({ type: 'commit', hash: commitSeed(host.seed) });
    host.send({ type: 'commit', hash: commitSeed(visitor.seed) });
    visitor.send({ type: 'commit', hash: commitSeed(visitor.seed) });
    await until('both hashes arrive', () => host.view?.status === 'revealing');
    expect(host.view?.clientHashes[0]).toBe(commitSeed(host.seed));
  });

  it('cancels when a seed does not fit its hash', async () => {
    const { id, guests } = await seatPair(server.url, GAME, false);
    const [host, visitor] = guests;
    host.send({ type: 'commit', hash: commitSeed(host.seed) });
    visitor.send({ type: 'commit', hash: commitSeed(visitor.seed) });
    await until('both hashes arrive', () => host.view?.status === 'revealing');
    host.send({ type: 'reveal', seed: visitor.seed });
    await until('the match is cancelled', () => visitor.view?.status === 'cancelled');
    expect(visitor.view?.actions).toEqual([]);
    expect(visitor.view?.transcript).toBeNull();
    expect((await host.request('GET', `/api/matches/${id}/transcript`)).status).toBe(403);
  });

  it.each(['committing', 'revealing'] as const)(
    'cancels after a timeout while %s',
    async (stage) => {
      const { id, guests } = await seatPair(server.url, GAME, false);
      const [host, visitor] = guests;
      host.send({ type: 'commit', hash: commitSeed(host.seed) });
      if (stage === 'revealing') {
        visitor.send({ type: 'commit', hash: commitSeed(visitor.seed) });
        await until('both hashes arrive', () => host.view?.status === 'revealing');
        host.send({ type: 'reveal', seed: host.seed });
      }
      await until('the match is cancelled', () => host.view?.status === 'cancelled');
      const { rows } = await server.pool.query(
        'SELECT slot FROM match_players WHERE match_id = $1 AND seed_failed_at IS NOT NULL',
        [id],
      );
      expect(rows).toEqual([{ slot: 1 }]);
    },
  );

  it('makes a repeat offender wait', async () => {
    const offender = new Guest(server.url);
    offender.exchangesSeeds = false;
    for (let i = 0; i < 3; i++) {
      const host = new Guest(server.url);
      const id = await host.create();
      await host.connect(id);
      await offender.request('POST', `/api/matches/${id}/join`);
      await until('the match is cancelled', () => host.view?.status === 'cancelled');
    }
    expect((await offender.request('POST', '/api/matches', GAME)).status).toBe(429);
    const id = await new Guest(server.url).create();
    expect((await offender.request('POST', `/api/matches/${id}/join`)).status).toBe(429);
  });
});

describe('running out of time', () => {
  it('loses the match, even while disconnected', async () => {
    const pair = await startPair(server.url, { ...GAME, format: { type: 'tavli', target: 3 } });
    const active = await mover(pair);
    const waiting = pair.guests.find((guest) => guest !== active) ?? active;
    active.disconnect();
    await until('the match ends', () => waiting.view?.status === 'finished');
    expect(waiting.play).toMatchObject({
      endedBy: 'timeout',
      match: { over: true, winner: waiting.view?.slot },
    });
    expect(waiting.view?.time.banks[active === pair.guests[0] ? 0 : 1]).toBe(0);
  });
});

describe('rate limits', () => {
  it('stop a flood of messages', async () => {
    const strict = await startServer(database.url, 2, { messagesPerSecond: 5 });
    const { guests } = await seatPair(strict.url);
    for (let i = 0; i < 40; i++) guests[1].send({ type: 'commit', hash: '0'.repeat(64) });
    await until('the flood is stopped', () => guests[1].closeCode === 1008);
    await strict.stop();
  });

  it('stop too many new matches', async () => {
    const strict = await startServer(database.url, 2, { joinsPerMinute: 2 });
    const guest = new Guest(strict.url);
    const statuses: number[] = [];
    for (let i = 0; i < 40 && !statuses.includes(429); i++) {
      statuses.push((await guest.request('POST', '/api/matches', GAME)).status);
    }
    await strict.stop();
    expect(statuses.at(-1)).toBe(429);
  });
});
