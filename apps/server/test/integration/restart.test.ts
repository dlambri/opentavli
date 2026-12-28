import { spawn, type ChildProcess } from 'node:child_process';
import { createServer, type AddressInfo } from 'node:net';
import { join } from 'node:path';
import { afterAll, beforeAll, expect, it } from 'vitest';
import {
  clearRedis,
  createDatabase,
  GAME,
  mover,
  ORIGIN,
  playTurn,
  redisUrl,
  seatPair,
  startPair,
  startServer,
  until,
} from './harness.ts';

let database: Awaited<ReturnType<typeof createDatabase>>;
beforeAll(async () => {
  await clearRedis(3);
  database = await createDatabase();
});
afterAll(() => database.drop());

it('continues a match after the server restarts, without charging the clocks', async () => {
  const clockFor = () => ({ bankMs: 1500, delayMs: 0, pauseMs: 0 });
  const first = await startServer(database.url, 3, { clockFor });
  const pair = await startPair(first.url);
  await playTurn(pair);
  await first.stop();
  await until('the sockets close', () => pair.guests.every((g) => g.closeCode !== undefined));
  const before = pair.guests[0].play;
  // Longer than the whole time bank.
  await new Promise((resolve) => setTimeout(resolve, 2000));

  const second = await startServer(database.url, 3, { clockFor });
  for (const guest of pair.guests) {
    guest.url = second.url;
    await guest.connect(pair.id);
  }
  expect(pair.guests[0].play).toEqual(before);
  expect(pair.guests[0].view?.status).toBe('playing');
  expect(await (await mover(pair)).act({ type: 'roll' })).toBe('accepted');
  await second.stop();
});

it('lets a seed exchange finish after a restart', async () => {
  const first = await startServer(database.url, 3);
  const pair = await seatPair(first.url, GAME, false);
  await first.stop();
  const second = await startServer(database.url, 3);
  for (const guest of pair.guests) {
    guest.url = second.url;
    guest.exchangesSeeds = true;
    await guest.connect(pair.id);
  }
  await until('the match starts', () => pair.guests.every((g) => g.view?.status === 'playing'));
  await second.stop();
});

it('survives a crash of the real server process', { timeout: 60_000 }, async () => {
  const port = await new Promise<number>((resolve) => {
    const probe = createServer().listen(0, '127.0.0.1', () => {
      const { port: free } = probe.address() as AddressInfo;
      probe.close(() => {
        resolve(free);
      });
    });
  });
  const url = `http://127.0.0.1:${port}`;
  const launch = async (): Promise<ChildProcess> => {
    const child = spawn(process.execPath, [join(import.meta.dirname, '../../src/main.ts')], {
      env: {
        ...process.env,
        PORT: String(port),
        DATABASE_URL: database.url,
        REDIS_URL: redisUrl(3),
        ORIGINS: ORIGIN,
      },
      stdio: 'ignore',
    });
    await until(
      'the server is ready',
      () =>
        fetch(`${url}/api/health/ready`).then(
          (r) => r.ok,
          () => false,
        ),
      20_000,
    );
    return child;
  };
  let child = await launch();
  try {
    const pair = await startPair(url);
    for (let i = 0; i < 5; i++) await playTurn(pair, i);
    const { play } = await mover(pair);
    child.kill('SIGKILL');
    await until('the sockets close', () => pair.guests.every((g) => g.closeCode !== undefined));
    child = await launch();
    for (const guest of pair.guests) {
      await guest.connect(pair.id);
      expect(guest.play).toEqual(play);
    }
    await playTurn(pair);
    await (await mover(pair)).act({ type: 'resignMatch' });
    await until('the match ends', () => pair.guests[0].view?.status === 'finished');
    expect(pair.guests[0].view?.transcript).not.toBeNull();
  } finally {
    child.kill('SIGKILL');
  }
});
