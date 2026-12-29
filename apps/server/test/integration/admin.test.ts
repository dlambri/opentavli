import {
  adminAccountsSchema,
  adminStateSchema,
  auditSchema,
  siteSchema,
  type SiteSettings,
} from '@opentavli/protocol';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { openDatabase } from '../../src/db/database.ts';
import { Moderation } from '../../src/moderation/moderation.ts';
import {
  clearRedis,
  createDatabase,
  GAME,
  Guest,
  mailedToken,
  PASSWORD,
  signedUp,
  startBetween,
  startServer,
  until,
  type TestServer,
} from './harness.ts';

const OPERATOR = { name: 'Ada', address: 'Street 1, Town', email: 'ada@example.org' };
const SETTINGS: SiteSettings = {
  signUps: true,
  onlinePlay: true,
  guestPlay: true,
  chatText: true,
  tournaments: true,
  announcement: '',
  operatorName: OPERATOR.name,
  operatorAddress: OPERATOR.address,
  operatorEmail: OPERATOR.email,
};

let database: Awaited<ReturnType<typeof createDatabase>>;
let server: TestServer;
let boss: Guest;
const restart = vi.fn();
beforeAll(async () => {
  await clearRedis(10);
  database = await createDatabase();
  server = await startServer(database.url, 10, { operator: OPERATOR, restart });
  boss = await admin('Boss');
});
afterAll(async () => {
  await server.stop();
  await database.drop();
});
beforeEach(async () => {
  expect((await configure({})).status).toBe(200);
});

const refused = (error: string, status: number) => ({ status, body: { error } });

/** Appoints an administrator the way the command line does. */
async function admin(name: string): Promise<Guest> {
  const member = await signedUp(server, name);
  const moderation = new Moderation({
    db: openDatabase(server.pool),
    onSuspend: () => Promise.resolve(),
  });
  await moderation.appoint(name, true, 'admin');
  return member;
}
const configure = (settings: Partial<SiteSettings>) =>
  boss.request('POST', '/api/admin/settings', { ...SETTINGS, ...settings });
const act = (name: string, what: string, body: object) =>
  boss.request('POST', `/api/admin/accounts/${name}/${what}`, body);
const find = async (search: string) =>
  adminAccountsSchema.parse(
    (await boss.request('POST', '/api/admin/accounts/search', { search })).body,
  );
const site = async () =>
  siteSchema.parse((await new Guest(server.url).request('GET', '/api/site')).body);
const account = async (guest: Guest) =>
  ((await guest.request('GET', '/api/account')).body as { account: unknown }).account;
const signIn = (name: string, password = PASSWORD) =>
  new Guest(server.url).request('POST', '/api/account/sign-in', {
    email: `${name}@example.org`,
    password,
    locale: 'en',
  });
const audit = async () =>
  auditSchema.parse((await boss.request('GET', '/api/moderation/audit')).body).entries;

describe('the administration', () => {
  it('is closed to everyone else', async () => {
    const plain = await signedUp(server, 'Plain');
    const helper = await signedUp(server, 'Helper');
    await act('Helper', 'moderator', { on: true });
    const requests = [
      ['GET', '/api/admin'],
      ['POST', '/api/admin/accounts/search', {}],
      ['POST', '/api/admin/settings', SETTINGS],
      ['POST', '/api/admin/accounts/Boss/moderator', { on: true }],
      ['POST', '/api/admin/accounts/Boss/disabled', { on: true }],
      ['POST', '/api/admin/accounts/Boss/reset-password', { locale: 'en' }],
      ['POST', '/api/admin/accounts/Boss/delete', { password: PASSWORD }],
      ['POST', '/api/admin/restart', { password: PASSWORD }],
    ] as const;
    for (const [method, path, body] of requests) {
      for (const member of [plain, helper]) {
        expect(await member.request(method, path, body)).toEqual(refused('notAllowed', 403));
      }
      const stranger = new Guest(server.url);
      expect(await stranger.request(method, path, body)).toEqual(refused('signIn', 401));
    }
    expect(restart).not.toHaveBeenCalled();
  });

  it('finds accounts by name and address', async () => {
    await signedUp(server, 'Findme');
    const [found] = (await find('INDM')).accounts;
    expect(found).toMatchObject({ name: 'Findme', confirmed: true, disabled: false, admin: false });
    expect((await find('findme@example')).total).toBe(1);
    expect(server.logs.join('')).toContain('/api/admin/accounts/search');
    expect(server.logs.join('')).not.toContain('findme@example');
    // Neither is a wildcard.
    expect((await find('%')).total).toBe(0);
    expect((await find('_')).total).toBe(0);
  });

  it('cannot act against administrators', async () => {
    await admin('Second');
    for (const name of ['Second', 'Boss']) {
      expect(await act(name, 'disabled', { on: true })).toEqual(refused('notAllowed', 403));
      expect(await act(name, 'delete', { password: PASSWORD })).toEqual(refused('notAllowed', 403));
    }
    const mute = { type: 'mute', days: 1, note: '' };
    expect(await boss.request('POST', '/api/moderation/players/Second/sanction', mute)).toEqual(
      refused('notAllowed', 403),
    );
  });
});

describe('settings', () => {
  it('take effect at once and survive a restart', async () => {
    expect(await site()).toMatchObject({ operator: OPERATOR, announcement: '' });
    await configure({ announcement: 'Back at 8', operatorName: 'Bob', operatorEmail: '' });
    // An incomplete operator is not shown.
    expect(await site()).toMatchObject({ announcement: 'Back at 8', operator: null });
    const again = await startServer(database.url, 10, { operator: OPERATOR });
    const answer = await new Guest(again.url).request('GET', '/api/site');
    await again.stop();
    expect(answer.body).toMatchObject({ announcement: 'Back at 8', operator: null });
    // The log names the setting, not its value.
    expect((await audit())[0]).toMatchObject({
      action: 'settings',
      moderator: 'Boss',
      note: 'announcement, operatorName, operatorEmail',
    });
  });

  it('close sign-ups', async () => {
    await configure({ signUps: false });
    const details = { name: 'Late', email: 'late@example.org', password: PASSWORD, locale: 'en' };
    expect(await new Guest(server.url).request('POST', '/api/account/sign-up', details)).toEqual(
      refused('off', 403),
    );
  });

  it('stop new matches, and let the others go on', async () => {
    const [one, two] = [await signedUp(server, 'One'), await signedUp(server, 'Two')];
    await startBetween(one, two, GAME);
    const open = await one.create(GAME);
    await configure({ onlinePlay: false });
    expect(await two.request('POST', '/api/matches', GAME)).toEqual(refused('off', 403));
    expect(await two.request('POST', `/api/matches/${open}/join`)).toEqual(refused('off', 403));
    expect(await two.chat({ text: 'Still here' })).toBe('sent');
    await configure({ chatText: false });
    expect(await two.chat({ text: 'And now?' })).toBe('textOff');
    expect(await two.chat({ phrase: 'hello' })).toBe('sent');
  });

  it('keep guests out', async () => {
    await configure({ guestPlay: false });
    expect(await new Guest(server.url).request('POST', '/api/matches', GAME)).toEqual(
      refused('signIn', 401),
    );
    const member = await signedUp(server, 'Member');
    expect((await member.request('POST', '/api/matches', GAME)).status).toBe(201);
  });

  it('leave tournaments to moderators', async () => {
    await configure({ tournaments: false });
    const plan = {
      format: { type: 'game', variant: 'portes' },
      clock: 'blitz',
      rated: false,
      minutes: 30,
      startsAt: new Date(Date.now() + 60 * 60_000).toISOString(),
    };
    const member = await signedUp(server, 'Planner');
    expect(await member.request('POST', '/api/tournaments', plan)).toEqual(refused('off', 403));
    expect((await boss.request('POST', '/api/tournaments', plan)).status).toBe(201);
  });
});

describe('accounts', () => {
  it('are disabled and enabled again', async () => {
    const [ann, ben] = [await signedUp(server, 'Ann'), await signedUp(server, 'Ben')];
    const { id } = await startBetween(ann, ben, GAME);
    await act('Ann', 'disabled', { on: true });
    expect(await account(ann)).toBeNull();
    expect(await signIn('ann')).toEqual(refused('disabled', 403));
    // Nobody learns it without the password.
    expect(await signIn('ann', 'wrong password')).toEqual(refused('wrongLogin', 401));
    const { rows } = await server.pool.query('SELECT status FROM matches WHERE id = $1', [id]);
    expect(rows).toEqual([{ status: 'finished' }]);
    // Her page is still open.
    expect(await ann.chat({ text: 'One more word' })).toBe('muted');
    const players = JSON.stringify((await ben.request('GET', '/api/players?search=ann')).body);
    expect(players).not.toContain('Ann');
    expect(await ben.request('POST', '/api/matches', { ...GAME, invite: 'Ann' })).toEqual(
      refused('noPlayer', 404),
    );
    const mails = server.mails.length;
    const forgot = { email: 'ann@example.org', locale: 'en' };
    await new Guest(server.url).request('POST', '/api/account/forgot-password', forgot);
    expect(server.mails.length).toBe(mails);
    expect(await act('Ann', 'reset-password', { locale: 'en' })).toEqual(
      refused('notAllowed', 403),
    );
    await act('Ann', 'disabled', { on: false });
    expect((await signIn('ann')).status).toBe(200);
  });

  it('are disabled before they are confirmed, too', async () => {
    const guest = new Guest(server.url);
    const details = { name: 'New', email: 'new@example.org', password: PASSWORD, locale: 'en' };
    await guest.request('POST', '/api/account/sign-up', details);
    const token = await mailedToken(server, 'new@example.org');
    expect(await act('New', 'reset-password', { locale: 'en' })).toEqual(
      refused('notAllowed', 403),
    );
    await act('New', 'disabled', { on: true });
    expect(await signIn('new')).toEqual(refused('disabled', 403));
    const confirm = { token, password: PASSWORD };
    expect(await guest.request('POST', '/api/account/confirm', confirm)).toEqual(
      refused('badLink', 410),
    );
  });

  it('get a link for a new password, and the old one stops working', async () => {
    const eve = await signedUp(server, 'Eve');
    const mails = server.mails.length;
    expect((await act('Eve', 'reset-password', { locale: 'de' })).status).toBe(200);
    expect(await account(eve)).toBeNull();
    expect(await signIn('eve')).toEqual(refused('wrongLogin', 401));
    await until('the link arrives', () => server.mails.length > mails);
    const token = await mailedToken(server, 'eve@example.org');
    const password = 'another long password';
    expect(
      (await eve.request('POST', '/api/account/reset-password', { token, password })).status,
    ).toBe(200);
    expect((await signIn('eve', password)).status).toBe(200);
  });

  it('are deleted with the password of the administrator, also during a match', async () => {
    const [cat, dan] = [await signedUp(server, 'Cat'), await signedUp(server, 'Dan')];
    await startBetween(cat, dan, GAME);
    await cat.create(GAME);
    expect(await act('Cat', 'delete', { password: 'wrong password' })).toEqual(
      refused('wrongLogin', 401),
    );
    expect((await find('Cat')).total).toBe(1);
    expect((await act('Cat', 'delete', { password: PASSWORD })).status).toBe(200);
    expect((await find('Cat')).total).toBe(0);
    expect(await account(cat)).toBeNull();
    const [entry] = await audit();
    expect(entry).toMatchObject({ action: 'deleteAccount', moderator: 'Boss', target: null });
    expect(JSON.stringify(entry)).not.toContain('Cat');
  });

  it('become moderators', async () => {
    const mia = await signedUp(server, 'Mia');
    await act('Mia', 'moderator', { on: true });
    expect(await account(mia)).toMatchObject({ moderator: true, admin: false });
    await act('Mia', 'moderator', { on: false });
    expect(await mia.request('GET', '/api/moderation/reports')).toEqual(refused('notAllowed', 403));
  });
});

it('restarts only with the password, and answers first', async () => {
  const state = adminStateSchema.parse((await boss.request('GET', '/api/admin')).body);
  expect(state.canRestart).toBe(true);
  expect(await boss.request('POST', '/api/admin/restart', { password: 'wrong password' })).toEqual(
    refused('wrongLogin', 401),
  );
  expect(restart).not.toHaveBeenCalled();
  expect((await boss.request('POST', '/api/admin/restart', { password: PASSWORD })).status).toBe(
    200,
  );
  await until('the restart begins', () => restart.mock.calls.length === 1);
  expect((await audit())[0]?.action).toBe('restart');
});
