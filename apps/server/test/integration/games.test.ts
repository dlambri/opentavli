import { adminGamesSchema, deviceGameSchema, type ReportGame } from '@opentavli/protocol';
import {
  applyAction,
  createPlay,
  DEFAULT_CONFIG,
  legalTurns,
  RULES_VERSION,
  type MatchPlay,
  type PlayAction,
} from '@opentavli/rules';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { openDatabase } from '../../src/db/database.ts';
import { Moderation } from '../../src/moderation/moderation.ts';
import {
  clearRedis,
  createDatabase,
  GAME,
  Guest,
  PASSWORD,
  playToEnd,
  signedUp,
  startBetween,
  startServer,
  type TestServer,
} from './harness.ts';

const REDIS = 11;
const format = { type: 'game', variant: 'portes' } as const;

let database: Awaited<ReturnType<typeof createDatabase>>;
let server: TestServer;
let boss: Guest;
beforeAll(async () => {
  await clearRedis(REDIS);
  database = await createDatabase();
  server = await startServer(database.url, REDIS, { gameReportsPerMinute: 1000 });
  boss = await signedUp(server, 'Boss');
  const moderation = new Moderation({
    db: openDatabase(server.pool),
    onSuspend: () => Promise.resolve(),
  });
  await moderation.appoint('Boss', true, 'admin');
});
afterAll(async () => {
  await server.stop();
  await database.drop();
});

const newId = () => randomUUID().slice(-12);

/** A whole game, always with the first legal turn. */
function wholeGame(): MatchPlay {
  let play = createPlay(format, DEFAULT_CONFIG);
  const act = (action: PlayAction) => {
    play = applyAction(play, action);
  };
  act({ type: 'opening', dice: [6, 1] });
  for (let i = 0; play.phase !== 'matchOver'; i++) {
    act({ type: 'roll', dice: [(i % 6) + 1, ((i * 5 + 2) % 6) + 1] });
    const [steps = []] = play.dice ? legalTurns(play.state, play.dice) : [];
    act({ type: 'turn', steps });
  }
  return play;
}
const GAME_PLAYED = wholeGame();

const reportOf = (key: string, from: number, to: number): ReportGame => ({
  ...{ key, from, format, config: DEFAULT_CONFIG, rulesVersion: RULES_VERSION, level: 2 },
  actions: GAME_PLAYED.actions.slice(from, to),
  age: 60_000,
  left: false,
});
const send = (guest: Guest, id: string, report: ReportGame) =>
  guest.request('POST', `/api/device-games/${id}`, report);
const games = async (live = false) =>
  adminGamesSchema.parse((await boss.request('GET', `/api/admin/games?live=${live}`)).body).games;
const find = async (id: string, live = false) => (await games(live)).find((game) => game.id === id);
const refused = (error: string, status: number) => ({ status, body: { error } });

describe('games for administrators', () => {
  it('are closed to everyone else', async () => {
    const plain = await signedUp(server, 'Plain');
    for (const path of ['/api/admin/games', `/api/admin/device-games/${newId()}`]) {
      expect(await plain.request('GET', path)).toEqual(refused('notAllowed', 403));
      expect(await new Guest(server.url).request('GET', path)).toEqual(refused('signIn', 401));
      expect((await boss.request('GET', path)).status).toBe(path.endsWith('games') ? 200 : 404);
    }
  });

  it('show a game against the computer from its beginning to its end', async () => {
    const ada = await signedUp(server, 'Ada');
    const [id, key] = [newId(), randomUUID()];
    expect((await send(ada, id, reportOf(key, 0, 3))).body).toEqual({ count: 3 });
    expect(await find(id, true)).toMatchObject({
      status: 'playing',
      players: [{ name: 'Ada', kind: 'account' }, { level: 2 }],
      score: [0, 0],
      online: null,
    });
    const started = Date.parse((await find(id))?.startedAt ?? '');
    expect(Math.abs(Date.now() - 60_000 - started)).toBeLessThan(20_000);

    // Sending something again, or too much, changes nothing. The answer says how to go on.
    expect((await send(ada, id, reportOf(key, 0, 3))).body).toEqual({ count: 3 });
    expect((await send(ada, id, reportOf(key, 9, 12))).body).toEqual({ count: 3 });
    const total = GAME_PLAYED.actions.length;
    for (let from = 3; from < total; from += 60) {
      const to = Math.min(total, from + 60);
      expect((await send(ada, id, reportOf(key, from, to))).body).toEqual({ count: to });
    }
    expect(await find(id, true)).toBeUndefined();
    expect(await find(id)).toMatchObject({
      status: 'finished',
      score: GAME_PLAYED.match?.scores,
      winner: GAME_PLAYED.match?.winner,
    });
    const { body } = await boss.request('GET', `/api/admin/device-games/${id}`);
    expect(deviceGameSchema.parse(body).actions).toEqual(GAME_PLAYED.actions);

    // It belongs to the data of the account, and stays without a name.
    const exported = (await ada.request('GET', '/api/account/export')).body;
    expect(exported).toMatchObject({ computerGames: [{ id }] });
    await ada.request('POST', '/api/account/delete', { password: PASSWORD });
    expect((await find(id))?.players[0]).toMatchObject({ kind: 'deleted', name: null });
  });

  it('know guests only as guests, and give them no cookie', async () => {
    const guest = new Guest(server.url);
    const id = newId();
    await send(guest, id, reportOf(randomUUID(), 0, 3));
    expect((await find(id))?.players[0]).toMatchObject({ kind: 'guest', name: null });
    const { rows } = await server.pool.query('SELECT count(*)::int AS n FROM guests');
    expect(rows).toEqual([{ n: 0 }]);
  });

  it('take only legal actions, and only from the browser with the game', async () => {
    const guest = new Guest(server.url);
    const [id, key] = [newId(), randomUUID()];
    const illegal = { ...reportOf(key, 0, 1), actions: [{ type: 'next' as const }] };
    expect(await send(guest, id, illegal)).toEqual(refused('invalid', 400));
    expect(await find(id)).toBeUndefined();
    await send(guest, id, reportOf(key, 0, 3));
    expect(await send(guest, id, reportOf(randomUUID(), 3, 5))).toEqual(refused('notAllowed', 403));
    expect(await send(guest, id, { ...reportOf(key, 3, 3), actions: illegal.actions })).toEqual(
      refused('invalid', 400),
    );
    // The refused one has left nothing behind.
    expect((await send(guest, id, reportOf(key, 3, 5))).body).toEqual({ count: 5 });
  });

  it('are not being played after the player has left or gone quiet', async () => {
    const guest = new Guest(server.url);
    const [left, quiet, key] = [newId(), newId(), randomUUID()];
    for (const id of [left, quiet]) await send(guest, id, reportOf(key, 0, 3));
    await send(guest, left, { ...reportOf(key, 3, 3), left: true });
    await server.pool.query(
      `UPDATE device_games SET updated_at = now() - interval '11 minutes' WHERE id = $1`,
      [quiet],
    );
    for (const id of [left, quiet]) {
      expect(await find(id, true)).toBeUndefined();
      expect((await find(id))?.status).toBe('unfinished');
    }
    // A quiet game can go on.
    await send(guest, quiet, reportOf(key, 3, 5));
    expect((await find(quiet, true))?.status).toBe('playing');
  });

  it('include online matches, also private ones, but no open invitations', async () => {
    const guests = [new Guest(server.url), new Guest(server.url)] as const;
    const waiting = await guests[0].request('POST', '/api/matches', GAME);
    const pair = await startBetween(...guests, GAME);
    const { id } = pair;
    expect(await find(id, true)).toMatchObject({
      status: 'playing',
      players: [{ kind: 'guest' }, { kind: 'guest' }],
      score: [0, 0],
      online: { rated: false },
    });
    await playToEnd(pair);
    expect(await find(id, true)).toBeUndefined();
    const found = await find(id);
    expect(found?.status).toBe('finished');
    expect(found?.score).toEqual(pair.guests[0].play?.match?.scores);
    expect((await games()).map((game) => game.id)).not.toContain(
      (waiting.body as { id: string }).id,
    );
  });
});
