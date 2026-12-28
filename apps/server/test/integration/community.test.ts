import {
  caseSchema,
  connectionsSchema,
  FOREVER,
  leaderboardSchema,
  liveMatchesSchema,
  reportsSchema,
  type AuditEntry,
  type CreateMatch,
} from '@opentavli/protocol';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { openDatabase } from '../../src/db/database.ts';
import { Moderation } from '../../src/moderation/moderation.ts';
import { Signals } from '../../src/moderation/signals.ts';
import {
  clearRedis,
  createDatabase,
  GAME,
  Guest,
  mailedToken,
  PASSWORD,
  playToEnd,
  playTurn,
  signedUp,
  startBetween,
  startPair,
  startServer,
  until,
  type TestServer,
} from './harness.ts';

let database: Awaited<ReturnType<typeof createDatabase>>;
let server: TestServer;
beforeAll(async () => {
  await clearRedis(6);
  database = await createDatabase();
  server = await startServer(database.url, 6);
});
afterAll(async () => {
  await server.stop();
  await database.drop();
});

const RATED: CreateMatch = { ...GAME, rated: true };
const PUBLIC: CreateMatch = { ...GAME, lobby: true };
const refused = (error: string, status: number) => ({ status, body: { error } });
const connections = async (member: Guest) =>
  connectionsSchema.parse((await member.request('GET', '/api/connections')).body);
const relate = (member: Guest, name: string, what: 'follow' | 'block', on = true) =>
  member.request('POST', `/api/players/${name}/${what}`, { on });
const accountId = async (name: string) => {
  const { rows } = await server.pool.query<{ id: string }>('SELECT id FROM users WHERE name = $1', [
    name,
  ]);
  return rows[0]?.id ?? '';
};
/** Appoints a moderator the way the command line does. */
async function moderator(name: string): Promise<Guest> {
  const member = await signedUp(server, name);
  const moderation = new Moderation({
    db: openDatabase(server.pool),
    onSuspend: () => Promise.resolve(),
  });
  await moderation.appoint(name, true);
  return member;
}
const sanction = (mod: Guest, name: string, type: string, days: number | null, note = '') =>
  mod.request('POST', `/api/moderation/players/${name}/sanction`, { type, days, note });

describe('following and blocking', () => {
  it('lists people, and shows a public match that they play', async () => {
    const [fan, star] = [await signedUp(server, 'Fan'), await signedUp(server, 'Star')];
    expect((await relate(fan, 'star', 'follow')).body).toEqual({ following: true, blocked: false });
    expect((await relate(fan, 'star', 'follow')).status).toBe(200);
    expect(await connections(fan)).toEqual({
      following: [{ name: 'Star', playing: null }],
      blocked: [],
    });
    await startBetween(star, new Guest(server.url), GAME);
    expect((await connections(fan)).following[0]?.playing).toBeNull();
    const { id } = await startBetween(star, new Guest(server.url), PUBLIC);
    expect((await connections(fan)).following[0]?.playing).toBe(id);
    await relate(fan, 'Star', 'follow', false);
    expect((await connections(fan)).following).toEqual([]);
  });

  it('is for accounts, and not for oneself', async () => {
    const self = await signedUp(server, 'Self');
    expect(await relate(self, 'Self', 'follow')).toEqual(refused('invalid', 400));
    expect(await relate(self, 'Self', 'block')).toEqual(refused('invalid', 400));
    expect(await relate(self, 'Nobody', 'block')).toEqual(refused('noPlayer', 404));
    expect(await relate(new Guest(server.url), 'Self', 'follow')).toEqual(refused('signIn', 401));
  });

  it('keeps people apart who blocked each other', async () => {
    const [ada, bob] = [await signedUp(server, 'Ada'), await signedUp(server, 'Bob')];
    await relate(bob, 'Ada', 'follow');
    const playing = await startBetween(ada, bob, GAME);
    expect(await ada.chat({ text: 'Hello' })).toBe('sent');

    expect((await relate(ada, 'Bob', 'block')).body).toEqual({ following: false, blocked: true });
    expect((await connections(bob)).following).toEqual([]);
    expect(await relate(bob, 'Ada', 'follow')).toEqual(refused('notAllowed', 403));
    // A match that has begun goes on, but without chat.
    expect(await bob.chat({ phrase: 'hello' })).toBe('off');
    await playTurn(playing);

    const id = await ada.create(PUBLIC);
    const lobbyOf = async (guest: Guest) =>
      JSON.stringify((await guest.request('GET', '/api/lobby')).body);
    expect(await lobbyOf(new Guest(server.url))).toContain(id);
    expect(await lobbyOf(bob)).not.toContain(id);
    expect(await bob.request('POST', `/api/matches/${id}/join`)).toEqual(
      refused('notAllowed', 403),
    );
    await relate(ada, 'Bob', 'block', false);
    expect((await bob.request('POST', `/api/matches/${id}/join`)).status).toBe(200);
  });
});

describe('the leaderboard', () => {
  it('ranks active players with a well-known rating', async () => {
    const names = ['Gold', 'Tied', 'Even', 'Newcomer', 'Gone', 'Banned'];
    const members = new Map<string, Guest>();
    for (const name of names) members.set(name, await signedUp(server, name));
    const rate = async (name: string, value: number, deviation = 60, age = '1 day') =>
      server.pool.query(
        `INSERT INTO ratings (user_id, category, value, deviation, volatility, matches, updated_at)
         VALUES ($1, 'plakoto', $2, $3, 0.06, 30, now() - $4::interval)`,
        [await accountId(name), value, deviation, age],
      );
    await rate('Gold', 1900);
    await rate('Tied', 1700.2);
    await rate('Even', 1699.9);
    await rate('Newcomer', 2200, 200);
    await rate('Gone', 2100, 60, '200 days');
    await rate('Banned', 2300);
    await server.pool.query(`UPDATE users SET suspended_until = $1 WHERE name = 'Banned'`, [
      FOREVER,
    ]);
    const answer = await members.get('Newcomer')?.request('GET', '/api/leaderboards/plakoto');
    const { leaders, own } = leaderboardSchema.parse(answer?.body);
    expect(leaders.map(({ rank, name, value }) => [rank, name, value])).toEqual([
      [1, 'Gold', 1900],
      [2, 'Even', 1700],
      [2, 'Tied', 1700],
    ]);
    expect(own).toBeNull();
    const wrong = await new Guest(server.url).request('GET', '/api/leaderboards/chess');
    expect(wrong.status).toBe(400);
  });
});

describe('watching', () => {
  it('shows a match to others, who cannot take part', async () => {
    const pair = await startPair(server.url, PUBLIC);
    const [host] = pair.guests;
    const live = await new Guest(server.url).request('GET', '/api/live');
    const listed = liveMatchesSchema.parse(live.body).matches.map(({ id }) => id);
    expect(listed).toContain(pair.id);

    await playTurn(pair);
    expect(await host.chat({ phrase: 'hello' })).toBe('sent');
    const watcher = await new Guest(server.url).connect(pair.id);
    expect(watcher.view).toMatchObject({ slot: null, status: 'playing', chat: [], watchers: 1 });
    await until('the player sees that someone watches', () =>
      host.messages.some((m) => m.type === 'presence' && m.watchers === 1),
    );
    await playTurn(pair);
    await until('the turn arrives', () => watcher.seen === host.seen);
    expect(watcher.play).toEqual(host.play);
    expect(await host.chat({ phrase: 'niceRoll' })).toBe('sent');
    await playTurn(pair);
    await until('the next turn arrives', () => watcher.seen === host.seen);
    expect(watcher.messages.some((m) => m.type === 'chat')).toBe(false);

    // Nothing secret may reach someone who watches.
    const { rows } = await server.pool.query<{ server_seed: string }>(
      'SELECT server_seed FROM matches WHERE id = $1',
      [pair.id],
    );
    const received = JSON.stringify(watcher.messages);
    for (const seed of [rows[0]?.server_seed ?? 'missing', ...pair.guests.map((g) => g.seed)]) {
      expect(received).not.toContain(seed);
    }

    watcher.send({ type: 'act', key: randomUUID(), seq: watcher.seen, action: { type: 'roll' } });
    await until('the connection is closed', () => watcher.closeCode === 1008);
    await until(
      'nobody watches any more',
      () => host.messages.findLast((m) => m.type === 'presence')?.watchers === 0,
    );
    await playTurn(pair);
  });

  it('is possible with the link of a private match, which is not listed', async () => {
    const pair = await startPair(server.url);
    const live = await new Guest(server.url).request('GET', '/api/live');
    expect(JSON.stringify(live.body)).not.toContain(pair.id);
    const watcher = await new Guest(server.url).connect(pair.id);
    expect(watcher.view?.slot).toBeNull();
    await playToEnd(pair);
    await until('the result arrives', () => watcher.view?.status === 'finished');
    expect(watcher.view?.transcript).toEqual(pair.guests[0].view?.transcript);
  });

  it('is not possible before the second player has come', async () => {
    const id = await new Guest(server.url).create();
    await expect(new Guest(server.url).connect(id)).rejects.toThrow('403');
  });
});

describe('chat', () => {
  it('reaches both players, once, and stays after a reload', async () => {
    const [cleo, dan] = [await signedUp(server, 'Cleo'), await signedUp(server, 'Dan')];
    const { id } = await startBetween(cleo, dan, GAME);
    const key = randomUUID();
    const text = '  <b>Hi</b>\u202e\nthere  ';
    expect(await cleo.chat({ text }, key)).toBe('sent');
    cleo.send({ type: 'chat', id: key, content: { text } });
    expect(await dan.chat({ phrase: 'thanks' })).toBe('sent');
    await dan.connect(id);
    expect(dan.view?.chat.map(({ slot, content }) => ({ slot, content }))).toEqual([
      { slot: 0, content: { text: '<b>Hi</b> there' } },
      { slot: 1, content: { phrase: 'thanks' } },
    ]);
    expect(server.logs.join('')).not.toContain('<b>Hi</b>');
  });

  it('gives guests only the phrases', async () => {
    const [host] = (await startPair(server.url)).guests;
    expect(await host.chat({ text: 'Hello' })).toBe('signIn');
    expect(await host.chat({ phrase: 'hello' })).toBe('sent');
  });

  it('refuses floods and empty messages', async () => {
    const eve = await signedUp(server, 'Eve');
    await startBetween(eve, new Guest(server.url), GAME);
    for (let i = 0; i < 5; i++) expect(await eve.chat({ text: `Message ${i}` })).toBe('sent');
    expect(await eve.chat({ text: 'One more' })).toBe('tooFast');
    eve.send({ type: 'chat', id: randomUUID(), content: { text: ' \n ' } });
    await until('the connection is closed', () => eve.closeCode === 1008);
  });
});

describe('moderation', () => {
  it('is only for moderators', async () => {
    const member = await signedUp(server, 'Curious');
    for (const path of ['reports', 'audit', 'players/Curious']) {
      expect(await member.request('GET', `/api/moderation/${path}`)).toEqual(
        refused('notAllowed', 403),
      );
      expect((await new Guest(server.url).request('GET', `/api/moderation/${path}`)).status).toBe(
        401,
      );
    }
    expect((await sanction(member, 'Curious', 'mute', 1)).status).toBe(403);
  });

  it('takes a report with its chat, a mute, and logs both', async () => {
    const judge = await moderator('Judge');
    const [rude, kind] = [await signedUp(server, 'Rude'), await signedUp(server, 'Kind')];
    const { id } = await startBetween(rude, kind, GAME);
    await rude.chat({ text: 'Something rude' });
    const report = { name: 'Rude', reason: 'chat', text: 'Please look', matchId: id };
    expect((await kind.request('POST', '/api/reports', report)).status).toBe(201);
    expect((await kind.request('POST', '/api/reports', report)).status).toBe(201);
    // Someone who did not play cannot get at the chat of others.
    const stranger = await signedUp(server, 'Stranger');
    await stranger.request('POST', '/api/reports', report);

    const open = reportsSchema.parse((await judge.request('GET', '/api/moderation/reports')).body);
    const mine = open.reports.filter(({ target }) => target === 'Rude');
    expect(mine.map(({ reporter, slot, chat }) => [reporter, slot, chat.length])).toEqual([
      ['Kind', 0, 1],
      ['Stranger', 0, 0],
    ]);
    const muted = caseSchema.parse((await sanction(judge, 'Rude', 'mute', 7, 'Rude chat')).body);
    expect(muted.mutedUntil).not.toBeNull();
    expect(await rude.chat({ phrase: 'sorry' })).toBe('muted');
    expect(await kind.chat({ phrase: 'hello' })).toBe('sent');
    for (const { id: reportId } of mine) {
      const path = `/api/moderation/reports/${reportId}/close`;
      expect((await judge.request('POST', path, { upheld: true })).status).toBe(200);
      expect(await judge.request('POST', path, { upheld: true })).toEqual(refused('closed', 410));
    }
    await sanction(judge, 'Rude', 'mute', 0);
    expect(await rude.chat({ phrase: 'sorry' })).toBe('sent');

    const { body } = await judge.request('GET', '/api/moderation/audit');
    const entries = (body['entries'] as AuditEntry[]).filter(({ target }) => target === 'Rude');
    expect(entries.map(({ action, moderator: by }) => [action, by])).toEqual([
      ['unmute', 'Judge'],
      ['upholdReport', 'Judge'],
      ['upholdReport', 'Judge'],
      ['mute', 'Judge'],
    ]);
    expect(entries.at(-1)?.note).toBe('Rude chat');
  });

  it('suspends an account, which ends its matches, also after deleting it', async () => {
    const judge = await moderator('Sheriff');
    const [cheat, victim] = [await signedUp(server, 'Cheat'), await signedUp(server, 'Victim')];
    const pair = await startBetween(cheat, victim, RATED);
    const waiting = await cheat.create(PUBLIC);
    expect((await sanction(judge, 'Cheat', 'suspend', null, 'Engine use')).status).toBe(200);
    await until('the match ends', () => victim.view?.status === 'finished');
    expect(victim.play).toMatchObject({ endedBy: 'resignation', match: { winner: 1 } });
    const open = await victim.request('GET', `/api/matches/${waiting}`);
    expect(open.body['status']).toBe('cancelled');
    expect(await cheat.request('POST', '/api/matches', GAME)).toEqual(refused('suspended', 403));
    expect(await cheat.request('POST', `/api/matches/${pair.id}/rematch`)).toEqual(
      refused('suspended', 403),
    );
    expect(await cheat.request('POST', '/api/lobby/pair', GAME)).toMatchObject({ status: 403 });
    expect((await cheat.request('GET', '/api/account')).body['account']).toMatchObject({
      suspendedUntil: FOREVER,
    });

    const deleted = await cheat.request('POST', '/api/account/delete', { password: PASSWORD });
    expect(deleted.status).toBe(200);
    const mails = server.mails.length;
    const again = { name: 'Cheat2', email: 'cheat@example.org', password: PASSWORD, locale: 'en' };
    expect((await cheat.request('POST', '/api/account/sign-up', again)).status).toBe(202);
    await signedUp(server, 'Another');
    expect(server.mails.slice(mails).map(({ to }) => to)).toEqual(['another@example.org']);
  });

  it('does not touch other moderators', async () => {
    const judge = await moderator('First');
    await moderator('Second');
    expect(await sanction(judge, 'Second', 'suspend', 1)).toEqual(refused('notAllowed', 403));
  });

  it('flags engine use for a person to look at, and does nothing else', async () => {
    const judge = await moderator('Reviewer');
    const [robot, human] = [await signedUp(server, 'Robot'), await signedUp(server, 'Human')];
    const signals = new Signals(openDatabase(server.pool), (error) => {
      throw error;
    });
    const play = async () => {
      const pair = await startBetween(robot, human, RATED);
      for (let i = 0; i < 6; i++) await playTurn(pair);
      const [host] = pair.guests;
      await host.act({ type: 'resignMatch' });
      await until('the match ends', () => human.view?.status === 'finished');
      return pair.id;
    };
    const first = await play();
    await signals.run();
    const { rows } = await server.pool.query('SELECT * FROM match_signals WHERE match_id = $1', [
      first,
    ]);
    expect(rows).toHaveLength(2);
    // Four more matches in which every choice was the engine's.
    const robotId = await accountId('Robot');
    for (let i = 0; i < 4; i++) {
      await server.pool.query(
        `INSERT INTO match_signals
           (match_id, user_id, decisions, agreed, loss, turns, seconds, squared_seconds)
         VALUES ($1, $2, 100, 100, 0, 100, 500, 2500)`,
        [await play(), robotId],
      );
    }
    await play();
    await play();
    await signals.run();
    const answer = await judge.request('GET', '/api/moderation/reports');
    const reports = reportsSchema.parse(answer.body).reports.filter((r) => r.reason === 'engine');
    expect(reports.map(({ target, reporter }) => [target, reporter])).toEqual([['Robot', null]]);
    expect(reports[0]?.signal?.agreement).toBeGreaterThan(0.92);
    const view = await judge.request('GET', '/api/moderation/players/Robot');
    expect(caseSchema.parse(view.body)).toMatchObject({ suspendedUntil: null, mutedUntil: null });
    await signals.close();
  }, 60_000);
});

describe('the data of an account', () => {
  it('includes the community, and is deleted with it', async () => {
    const [mia, leo] = [await signedUp(server, 'Mia'), await signedUp(server, 'Leo')];
    const { id } = await startBetween(mia, leo, GAME);
    await mia.chat({ text: 'My words' });
    await relate(mia, 'Leo', 'follow');
    await relate(leo, 'Mia', 'follow');
    await leo.request('POST', '/api/reports', { name: 'Mia', reason: 'other', text: 'x' });
    const data = await mia.request('GET', '/api/account/export');
    expect(data.body).toMatchObject({
      following: [{ name: 'Leo' }],
      chat: [{ matchId: id, content: { text: 'My words' } }],
    });
    // The person should not learn from the export who reported them.
    expect(JSON.stringify(data.body['reports'])).toBe('[]');
    await mia.act({ type: 'resignMatch' });
    await until('the match ends', () => mia.view?.status === 'finished');
    const gone = await mia.request('POST', '/api/account/delete', { password: PASSWORD });
    expect(gone.status).toBe(200);
    expect((await connections(leo)).following).toEqual([]);
    const { rows } = await server.pool.query('SELECT 1 FROM chat_messages WHERE match_id = $1', [
      id,
    ]);
    expect(rows).toEqual([]);
    await expect(mailedToken(server, 'leo@example.org')).resolves.toBeTruthy();
  });
});
