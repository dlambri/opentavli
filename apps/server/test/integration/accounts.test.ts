import { afterAll, beforeAll, describe, expect, it } from 'vitest';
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

let database: Awaited<ReturnType<typeof createDatabase>>;
let server: TestServer;
beforeAll(async () => {
  await clearRedis(4);
  database = await createDatabase();
  server = await startServer(database.url, 4);
});
afterAll(async () => {
  await server.stop();
  await database.drop();
});

const details = (name: string, change: object = {}) => ({
  name,
  email: `${name}@example.org`.toLowerCase(),
  password: PASSWORD,
  locale: 'en',
  ...change,
});
const post = (guest: Guest, path: string, body?: unknown) =>
  guest.request('POST', `/api/account/${path}`, body);
const nameOf = async (guest: Guest) => {
  const { body } = await guest.request('GET', '/api/account');
  return (body['account'] as { name: string } | null)?.name ?? null;
};
const signIn = (guest: Guest, name: string, password = PASSWORD) =>
  post(guest, 'sign-in', { email: `${name}@example.org`, password, locale: 'en' });

describe('signing up', () => {
  it('needs the email and the password', async () => {
    const person = new Guest(server.url);
    expect(await nameOf(person)).toBeNull();
    expect((await post(person, 'sign-up', details('Anna'))).status).toBe(202);
    expect(await nameOf(person)).toBeNull();
    const token = await mailedToken(server, 'anna@example.org');

    const thief = new Guest(server.url);
    expect(await post(thief, 'confirm', { token, password: 'a wrong guess' })).toEqual({
      status: 401,
      body: { error: 'wrongLogin' },
    });
    expect((await post(person, 'confirm', { token, password: PASSWORD })).status).toBe(200);
    expect(await nameOf(person)).toBe('Anna');
    expect(await nameOf(thief)).toBeNull();
    expect((await post(thief, 'confirm', { token, password: PASSWORD })).body).toEqual({
      error: 'badLink',
    });
  });

  it('sends the link again to someone who signs in before confirming', async () => {
    const person = new Guest(server.url);
    await post(person, 'sign-up', details('Early'));
    const first = await mailedToken(server, 'early@example.org');
    expect((await signIn(person, 'early')).body).toEqual({ error: 'confirmEmail' });
    expect((await signIn(person, 'early', 'a wrong guess')).body).toEqual({ error: 'wrongLogin' });
    const again = await until('a second link arrives', async () => {
      const token = await mailedToken(server, 'early@example.org');
      return token !== first && token;
    });
    expect((await post(person, 'confirm', { token: again, password: PASSWORD })).status).toBe(200);
  });

  it('does not reveal that an address has an account', async () => {
    await signedUp(server, 'Known');
    const stranger = new Guest(server.url);
    const sameAddress = details('Other', { email: 'KNOWN@example.org ' });
    expect(await post(stranger, 'sign-up', sameAddress)).toEqual({ status: 202, body: {} });
    const mail = server.mails.findLast(({ to }) => to === 'known@example.org');
    expect(mail?.subject).toContain('already have');
    expect(
      await post(stranger, 'forgot-password', { email: 'no@example.org', locale: 'en' }),
    ).toEqual({ status: 202, body: {} });
    expect(server.mails.some(({ to }) => to === 'no@example.org')).toBe(false);
  });

  it('gives every name once, in any case', async () => {
    await signedUp(server, 'Unique');
    const other = details('uNIQUE', { email: 'second@example.org' });
    expect((await post(new Guest(server.url), 'sign-up', other)).body).toEqual({
      error: 'nameTaken',
    });
    const answers = await Promise.all(
      ['a', 'b', 'c'].map((x) =>
        post(new Guest(server.url), 'sign-up', details('Race', { email: `${x}@race.org` })),
      ),
    );
    expect(answers.map(({ status }) => status).sort()).toEqual([202, 409, 409]);
  });

  it('frees the name of an account that was never confirmed', async () => {
    await post(new Guest(server.url), 'sign-up', details('Ghost'));
    await server.pool.query(
      `UPDATE users SET created_at = now() - interval '25 hours' WHERE name = 'Ghost'`,
    );
    const next = details('Ghost', { email: 'new@ghost.org' });
    expect((await post(new Guest(server.url), 'sign-up', next)).status).toBe(202);
  });

  it.each([
    { name: 'ab' },
    { name: 'Νίκος' },
    { name: 'a/b' },
    { email: 'nobody' },
    { password: 'short' },
    { locale: 'xx' },
  ])('rejects %j', async (change) => {
    const answer = await post(new Guest(server.url), 'sign-up', details('Valid', change));
    expect(answer).toEqual({ status: 400, body: { error: 'invalid' } });
  });

  it.each([
    ['el', 'Γεια'],
    ['de', 'Hallo'],
    ['es', 'Hola'],
    ['it', 'Ciao'],
    ['ro', 'Salut'],
  ])('writes in the language of the browser (%s)', async (locale, hello) => {
    const email = `reader-${locale}@example.org`;
    await post(new Guest(server.url), 'sign-up', details(`Reader-${locale}`, { locale, email }));
    await mailedToken(server, email);
    expect(server.mails.findLast(({ to }) => to === email)?.text).toContain(hello);
  });
});

describe('sessions', () => {
  it('begin with the password and end when signing out', async () => {
    const first = await signedUp(server, 'Session');
    const second = new Guest(server.url);
    expect((await signIn(second, 'session', 'a wrong guess')).status).toBe(401);
    expect((await signIn(second, 'session')).status).toBe(200);
    const stolen = second.cookies.get('session') ?? '';
    await post(second, 'sign-out');
    expect(await nameOf(second)).toBeNull();
    second.cookies.set('session', stolen);
    expect(await nameOf(second)).toBeNull();
    expect(await nameOf(first)).toBe('Session');
  });

  it('use a protected cookie and store only hashes', async () => {
    const response = await fetch(`${server.url}/api/account/sign-in`, {
      method: 'POST',
      headers: { origin: 'http://web.test', 'content-type': 'application/json' },
      body: JSON.stringify({ email: 'session@example.org', password: PASSWORD, locale: 'en' }),
    });
    const [cookie = ''] = response.headers.getSetCookie();
    for (const part of ['session=', 'HttpOnly', 'Secure', 'SameSite=Strict', 'Expires=']) {
      expect(cookie).toContain(part);
    }
    const token = /session=([^.]+)/.exec(cookie)?.[1] ?? '';
    expect(token.length).toBeGreaterThan(40);
    const { rows } = await server.pool.query<{ found: string }>(
      `SELECT (SELECT count(*) FROM sessions WHERE token_hash = $1) AS found`,
      [token],
    );
    expect(rows[0]?.found).toBe('0');
  });

  it('expire', async () => {
    const person = await signedUp(server, 'Expired');
    await server.pool.query(
      `UPDATE sessions SET expires_at = now() - interval '1 minute' FROM users u
       WHERE u.id = sessions.user_id AND u.name = 'Expired'`,
    );
    expect(await nameOf(person)).toBeNull();
  });

  it('keep the seat that someone took as a guest', async () => {
    const guest = new Guest(server.url);
    const id = await guest.create();
    await signedUp(server, 'Seated');
    await signIn(guest, 'seated');
    expect(await nameOf(guest)).toBe('Seated');
    expect((await guest.request('GET', `/api/matches/${id}`)).body['slot']).toBe(0);
  });
});

describe('a forgotten password', () => {
  it('can be replaced once, and signs out every device', async () => {
    const old = await signedUp(server, 'Forgot');
    const person = new Guest(server.url);
    await post(person, 'forgot-password', { email: 'forgot@example.org', locale: 'en' });
    const token = await until('the reset link arrives', () => {
      const mail = server.mails.findLast(({ to }) => to === 'forgot@example.org');
      return /reset#(.{43})/.exec(mail?.text ?? '')?.[1];
    });
    // A link of one kind does not work as the other.
    expect((await post(person, 'confirm', { token, password: PASSWORD })).status).toBe(410);
    const password = 'an entirely new one';
    const answers = await Promise.all([
      post(person, 'reset-password', { token, password }),
      post(new Guest(server.url), 'reset-password', { token, password: 'another new one' }),
    ]);
    expect(answers.map(({ status }) => status).sort()).toEqual([200, 410]);
    expect(await nameOf(old)).toBeNull();
    expect((await signIn(new Guest(server.url), 'forgot')).status).toBe(401);
  });

  it('cannot be replaced with an old link', async () => {
    await signedUp(server, 'Late');
    const person = new Guest(server.url);
    await post(person, 'forgot-password', { email: 'late@example.org', locale: 'en' });
    const token = await until('the reset link arrives', () => {
      const mail = server.mails.findLast(({ to }) => to === 'late@example.org');
      return /reset#(.{43})/.exec(mail?.text ?? '')?.[1];
    });
    await server.pool.query(`UPDATE email_tokens SET expires_at = now() - interval '1 minute'`);
    const answer = await post(person, 'reset-password', { token, password: PASSWORD });
    expect(answer.body).toEqual({ error: 'badLink' });
  });
});

describe('the data of an account', () => {
  it('can be exported without secrets', async () => {
    const person = await signedUp(server, 'Export');
    const pair = await startBetween(person, new Guest(server.url), GAME);
    expect((await new Guest(server.url).request('GET', '/api/account/export')).status).toBe(401);
    const { status, body } = await person.request('GET', '/api/account/export');
    expect(status).toBe(200);
    expect(body).toMatchObject({
      account: { name: 'Export', email: 'export@example.org' },
      matches: [{ id: pair.id, status: 'playing', slot: 0 }],
    });
    const text = JSON.stringify(body);
    expect(text).not.toContain(person.seed);
    expect(text).not.toMatch(/argon2|serverSeed|server_seed|token/i);
  });

  it('can be deleted, but not in the middle of a match', async () => {
    const person = await signedUp(server, 'Leaver');
    const friend = await signedUp(server, 'Friend');
    const { id } = await startBetween(friend, person, { ...GAME, rated: true });
    const open = await person.create();
    const remove = (password: string) => post(person, 'delete', { password });
    expect((await remove('a wrong guess')).status).toBe(401);
    expect((await remove(PASSWORD)).body).toEqual({ error: 'inMatch' });
    await person.act({ type: 'resignMatch' });
    await until('the match ends', () => friend.view?.status === 'finished');
    expect((await remove(PASSWORD)).status).toBe(200);

    expect(await nameOf(person)).toBeNull();
    expect((await signIn(new Guest(server.url), 'leaver')).status).toBe(401);
    expect((await person.request('GET', '/api/players/Leaver')).body).toEqual({
      error: 'noPlayer',
    });
    expect((await friend.request('GET', `/api/matches/${open}`)).body['status']).toBe('cancelled');
    // The opponent keeps the match and its rating.
    const { body } = await friend.request('GET', '/api/players/Friend/matches');
    expect(body['matches']).toMatchObject([
      { id, result: 'win', opponent: { kind: 'deleted', name: null }, rated: true },
    ]);
    const { rows } = await server.pool.query(
      `SELECT 1 FROM users WHERE email LIKE 'leaver%'
       UNION ALL SELECT 1 FROM match_players WHERE match_id = $1 AND slot = 1 AND user_id IS NOT NULL`,
      [id],
    );
    expect(rows).toEqual([]);
  });
});

describe('protection', () => {
  it('does not log addresses, passwords or links', async () => {
    const token = await mailedToken(server, 'anna@example.org');
    const log = server.logs.join('');
    expect(log.length).toBeGreaterThan(1000);
    for (const secret of [PASSWORD, 'anna@example.org', token]) expect(log).not.toContain(secret);
  });

  it('refuses requests from other sites', async () => {
    const response = await fetch(`${server.url}/api/account/sign-out`, {
      method: 'POST',
      headers: { origin: 'http://evil.test' },
    });
    expect(response.status).toBe(403);
  });

  it('stops guessing the password of one account from many places', async () => {
    const statuses: number[] = [];
    for (let i = 0; i < 12; i++) {
      statuses.push((await signIn(new Guest(server.url), 'target', `guess ${i}`)).status);
    }
    expect(statuses.slice(0, 10)).toEqual(Array(10).fill(401));
    expect(statuses.slice(10)).toEqual([429, 429]);
  });

  it('stops a flood of emails to one address', async () => {
    const statuses: number[] = [];
    for (let i = 0; i < 7; i++) {
      const body = { email: 'flood@example.org', locale: 'en' };
      statuses.push((await post(new Guest(server.url), 'forgot-password', body)).status);
    }
    expect(statuses).toEqual([202, 202, 202, 202, 202, 429, 429]);
  });
});
