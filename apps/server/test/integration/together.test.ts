import {
  clockFor,
  meSchema,
  notificationSchema,
  ownMatchesSchema,
  playerListSchema,
  type CreateMatch,
  type Notification,
  type ProposalTerms,
} from '@opentavli/protocol';
import { DEFAULT_CONFIG } from '@opentavli/rules';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { PushTarget } from '../../src/notifications/push.ts';
import {
  clearRedis,
  createDatabase,
  FAST_CLOCK,
  GAME,
  Guest,
  mover,
  ORIGIN,
  playTurn,
  signedUp,
  startBetween,
  startPair,
  startServer,
  until,
  type Pair,
  type TestServer,
} from './harness.ts';

const sent: { target: PushTarget; notification: Notification }[] = [];
/** Endpoints whose browser has withdrawn its permission. */
const gone = new Set<string>();
const options = {
  clockFor: (preset: CreateMatch['clock'], format: CreateMatch['format']) =>
    preset === 'unlimited' ? clockFor(preset, format) : FAST_CLOCK,
  pusher: {
    publicKey: 'public',
    send: (target: PushTarget, payload: string) => {
      const notification = notificationSchema.parse(JSON.parse(payload));
      sent.push({ target, notification });
      return Promise.resolve(!gone.has(target.endpoint));
    },
  },
};

let database: Awaited<ReturnType<typeof createDatabase>>;
let server: TestServer;
beforeAll(async () => {
  await clearRedis(9);
  database = await createDatabase();
  server = await startServer(database.url, 9, options);
});
afterAll(async () => {
  await server.stop();
  await database.drop();
});
beforeEach(() => {
  sent.length = 0;
});

const refused = (error: string, status: number) => ({ status, body: { error } });
const own = async (person: Guest) =>
  ownMatchesSchema.parse((await person.request('GET', '/api/own-matches')).body);

/** The proposal that this person sees now, from the latest message about it. */
const lastProposal = (person: Guest) =>
  person.messages.findLast((message) => message.type === 'proposal');

async function propose(from: Guest, to: Guest, terms: ProposalTerms) {
  from.send({ type: 'propose', terms });
  return until('the proposal arrives', () => {
    const proposal = lastProposal(to)?.proposal;
    return proposal && JSON.stringify(proposal.terms) === JSON.stringify(terms) ? proposal : null;
  });
}
async function agree(from: Guest, to: Guest, terms: ProposalTerms): Promise<void> {
  const { id } = await propose(from, to, terms);
  to.send({ type: 'answerProposal', id, accept: true });
}
const lastTime = (person: Guest) =>
  person.messages.findLast((message) => message.type === 'actions')?.time;
const bothAre = (pair: Pair, status: string) =>
  until(`the match is ${status}`, () => pair.guests.every((g) => g.view?.status === status));
const pauseMatch = async (pair: Pair) => {
  await agree(pair.guests[0], pair.guests[1], { type: 'pause' });
  await bothAre(pair, 'paused');
};

describe('more time', () => {
  it('goes to both players when both want it', async () => {
    const pair = await startPair(server.url);
    const [host, visitor] = pair.guests;
    // A tie at the start makes more than one entry.
    const more = host.seen + 1;
    await agree(host, visitor, { type: 'time', minutes: 5 });
    await until('the clocks change', () => host.seen === more && visitor.seen === more);
    expect(lastTime(visitor)?.banks).toEqual([360_000, 360_000]);
    expect(lastProposal(host)?.proposal).toBeNull();
    await playTurn(pair);
  });

  it('is not given when the opponent declines, and not asked for again at once', async () => {
    const { guests } = await startPair(server.url);
    const [host, visitor] = guests;
    const { seen } = host;
    const { id } = await propose(host, visitor, { type: 'time', minutes: 2 });
    // Nobody can accept the own proposal.
    host.send({ type: 'answerProposal', id, accept: true });
    visitor.send({ type: 'answerProposal', id, accept: false });
    await until('the answer arrives', () => lastProposal(host)?.declinedBy === 1);
    const start = visitor.messages.length;
    host.send({ type: 'propose', terms: { type: 'time', minutes: 10 } });
    // The answer to a chat message shows that the proposal before it was handled.
    await host.chat({ phrase: 'hello' });
    expect(visitor.messages.slice(start).some(({ type }) => type === 'proposal')).toBe(false);
    expect(host.seen).toBe(seen);
  });

  it('can be withdrawn, and an answer to an old proposal does nothing', async () => {
    const { guests } = await startPair(server.url);
    const [host, visitor] = guests;
    const { seen } = visitor;
    const { id } = await propose(host, visitor, { type: 'time', minutes: 2 });
    host.send({ type: 'withdrawProposal', id });
    await until('it is withdrawn', () => lastProposal(visitor)?.proposal === null);
    await propose(host, visitor, { type: 'time', minutes: 10 });
    visitor.send({ type: 'answerProposal', id, accept: true });
    await visitor.chat({ phrase: 'hello' });
    expect(visitor.seen).toBe(seen);
  });
});

describe('a pause', () => {
  it('stops the clocks and keeps the match until both continue', async () => {
    const pair = await startPair(server.url);
    const [host, visitor] = pair.guests;
    await playTurn(pair);
    await pauseMatch(pair);
    expect(lastTime(host)?.running).toBeNull();
    expect(await (await mover(pair)).act({ type: 'roll' })).toBe('notPlaying');
    expect(await host.chat({ phrase: 'goodbye' })).toBe('sent');
    const [saved] = (await own(visitor)).matches;
    expect(saved).toMatchObject({ id: pair.id, paused: true, opponent: { kind: 'guest' } });
    expect(Date.parse(saved?.keptUntil ?? '')).toBeGreaterThan(Date.now() + 89 * 86_400_000);

    // One player alone cannot start the clocks, and the wish ends when that player leaves.
    await propose(host, visitor, { type: 'continue' });
    host.disconnect();
    await until('the wish is gone', () => lastProposal(visitor)?.proposal === null);
    await host.connect(pair.id);
    // The same wish on both sides is an agreement, too.
    await propose(visitor, host, { type: 'continue' });
    host.send({ type: 'propose', terms: { type: 'continue' } });
    await bothAre(pair, 'playing');
    await playTurn(pair);
  });

  it('survives a restart of the server, without anyone in memory', async () => {
    const pair = await startPair(server.url);
    await playTurn(pair);
    await pauseMatch(pair);
    const { play } = pair.guests[0];
    await server.stop();
    await until('the sockets close', () => pair.guests.every((g) => g.closeCode !== undefined));
    server = await startServer(database.url, 9, options);
    for (const guest of pair.guests) {
      guest.url = server.url;
      await guest.connect(pair.id);
      expect(guest.play).toEqual(play);
      expect(guest.view?.status).toBe('paused');
    }
    await agree(pair.guests[1], pair.guests[0], { type: 'continue' });
    await bothAre(pair, 'playing');
    await playTurn(pair);
  });

  it('can end with a resignation', async () => {
    const pair = await startPair(server.url);
    await pauseMatch(pair);
    expect(await pair.guests[1].act({ type: 'resignMatch' })).toBe('accepted');
    await bothAre(pair, 'finished');
    expect(pair.guests[0].view?.transcript).not.toBeNull();
    expect((await own(pair.guests[0])).matches).toEqual([]);
  });

  it('ends without a result when nobody continues for months', async () => {
    const pair = await startPair(server.url);
    const kept = await startPair(server.url);
    await pauseMatch(pair);
    await pauseMatch(kept);
    pair.guests.forEach((guest) => {
      guest.disconnect();
    });
    const age = 91 * 24 * 60 * 60 * 1000;
    await server.pool.query('UPDATE match_actions SET at = at - $2 WHERE match_id = $1', [
      pair.id,
      age,
    ]);
    // A server that starts looks for such matches after an hour. Nothing else calls it earlier.
    const { MatchStore } = await import('../../src/matches/match-store.ts');
    const { openDatabase } = await import('../../src/db/database.ts');
    const store = new MatchStore(openDatabase(server.pool));
    const before = Date.now() - 90 * 24 * 60 * 60 * 1000;
    expect(await store.dormantSince(before)).toEqual([pair.id]);
  });
});

describe('a match without a time limit', () => {
  const UNLIMITED: CreateMatch = { ...GAME, clock: 'unlimited', lobby: true };

  it('has no clock, needs no pause and is never rated', async () => {
    const pair = await startPair(server.url, { ...UNLIMITED, lobby: false });
    expect(pair.guests[0].view?.clockSettings.bankMs).toBeNull();
    pair.guests[0].send({ type: 'propose', terms: { type: 'pause' } });
    pair.guests[0].send({ type: 'propose', terms: { type: 'time', minutes: 5 } });
    await pair.guests[0].chat({ phrase: 'hello' });
    expect(pair.guests[0].messages.some(({ type }) => type === 'proposal')).toBe(false);
    await playTurn(pair);
    const { matches } = await own(pair.guests[0]);
    expect(matches).toMatchObject([{ id: pair.id, paused: false }]);
    expect(matches[0]?.keptUntil).not.toBeNull();
    const member = await signedUp(server, 'Slow');
    const rated = { ...UNLIMITED, rated: true };
    expect(await member.request('POST', '/api/matches', rated)).toEqual(refused('invalid', 400));
  });

  it('leaves the list of live matches when nobody plays', async () => {
    const { id } = await startPair(server.url, UNLIMITED);
    const listed = async () => {
      const { body } = await new Guest(server.url).request('GET', '/api/live');
      return (body['matches'] as { id: string }[]).some((match) => match.id === id);
    };
    expect(await listed()).toBe(true);
    await server.pool.query('UPDATE match_actions SET at = at - 3600000 WHERE match_id = $1', [id]);
    expect(await listed()).toBe(false);
  });
});

describe('an invitation by name', () => {
  const browser = (n: number) => ({
    endpoint: `https://fcm.googleapis.com/fcm/send/${n}`,
    keys: { p256dh: 'p'.repeat(87), auth: 'a'.repeat(22) },
  });
  const subscribe = (member: Guest, subscription: object, locale = 'en') =>
    member.request('POST', '/api/notifications/subscribe', { subscription, locale });

  it('reaches one player, who alone can join, and calls the host when needed', async () => {
    const [ina, jon, kay] = [
      await signedUp(server, 'Ina'),
      await signedUp(server, 'Jon'),
      await signedUp(server, 'Kay'),
    ];
    expect((await jon.request('GET', '/api/notifications/key')).body).toEqual({ key: 'public' });
    await subscribe(jon, browser(1), 'de');
    await subscribe(ina, browser(2));

    const id = await ina.create({ ...GAME, rated: true, invite: 'JON' });
    await until('Jon is told', () => sent.length === 1);
    expect(sent[0]).toMatchObject({
      target: { endpoint: browser(1).endpoint },
      notification: { title: 'Ina lädt dich zu einem Match ein', matchId: id },
    });
    expect((await own(jon)).invitations).toMatchObject([
      { id, host: { name: 'Ina' }, hostOnline: false, rated: true },
    ]);
    expect((await own(kay)).invitations).toEqual([]);

    expect((await own(ina)).sent).toMatchObject([{ id, name: 'Jon', rated: true, ready: false }]);
    expect((await own(jon)).sent).toEqual([]);

    const join = `/api/matches/${id}/join`;
    expect(await kay.request('POST', join)).toEqual(refused('notAllowed', 403));
    expect(await new Guest(server.url).request('POST', join)).toMatchObject({ status: 403 });
    // The match cannot begin without the host, who is called once.
    expect(await jon.request('POST', join)).toEqual(refused('hostAway', 409));
    expect(await jon.request('POST', join)).toEqual(refused('hostAway', 409));
    await until('Ina is told', () => sent.length === 2);
    expect(sent[1]?.notification.title).toBe('Jon is ready to play and waits for you');

    expect((await own(ina)).sent).toMatchObject([{ id, ready: true }]);

    await ina.connect(id);
    expect(ina.view?.invited).toBe('Jon');
    expect((await own(jon)).invitations).toMatchObject([{ hostOnline: true }]);
    expect(await jon.request('POST', join)).toMatchObject({ status: 200 });
    await jon.connect(id);
    await until('the match starts', () => jon.view?.status === 'playing');
    expect((await own(jon)).invitations).toEqual([]);
    expect((await own(ina)).sent).toEqual([]);
    expect(sent).toHaveLength(2);
  });

  const mailsTo = (name: string) =>
    server.mails.filter(({ to, text }) => to === `${name}@example.org` && text.includes('/match/'));

  it('also comes by email, with the link, the host and the terms, in the language of the player', async () => {
    const [ann, bob] = [await signedUp(server, 'Ann'), await signedUp(server, 'Bob')];
    const change = (settings: object) => bob.request('POST', '/api/account/settings', settings);
    expect((await change({ locale: 'de' })).status).toBe(200);
    expect(meSchema.parse((await bob.request('GET', '/api/account')).body).account).toMatchObject({
      locale: 'de',
      inviteMails: true,
    });
    const id = await ann.create({
      ...GAME,
      format: { type: 'variant', variant: 'fevga', target: 5 },
      config: { ...DEFAULT_CONFIG, forbidStartQuadrantPrime: true, allowHitAndRunInHome: true },
      invite: 'bob',
    });
    await until('the email arrives', () => mailsTo('bob').length === 1);
    const [mail] = mailsTo('bob');
    expect(mail?.subject).toBe('Ann lädt dich zu einem Match ein');
    expect(mail?.text).toContain(`${ORIGIN}/match/${id}\n`);
    expect(mail?.text).toContain(`${ORIGIN}/account`);
    expect(mail?.text).toContain('Spiel: Fevga, 5 Punkte');
    expect(mail?.text).toContain('Bedenkzeit: Blitz, 1:00 für jede Seite, dazu 5 Sekunden');
    expect(mail?.text).toContain('Ungewertet');
    expect(mail?.text).toContain('Startviertels');
    // This house rule is one of another game.
    expect(mail?.text).not.toContain('Portes:');
    // Nobody else hears of it, and no address is in the log.
    expect(mailsTo('ann')).toEqual([]);
    expect(server.logs.join('')).not.toContain('bob@example.org');
  });

  it('comes without an email to someone who has turned them off', async () => {
    const [cat, dan] = [await signedUp(server, 'Cat'), await signedUp(server, 'Dan')];
    const settings = '/api/account/settings';
    expect((await dan.request('POST', settings, { inviteMails: false })).status).toBe(200);
    expect(await dan.request('POST', settings, {})).toEqual(refused('invalid', 400));
    const guest = new Guest(server.url);
    expect(await guest.request('POST', settings, { inviteMails: true })).toEqual(
      refused('signIn', 401),
    );
    await cat.create({ ...GAME, invite: 'Dan' });
    // This email starts later, so the other one would be there before it.
    await dan.create({ ...GAME, invite: 'Cat' });
    await until('Cat gets an email', () => mailsTo('cat').length === 1);
    expect((await own(dan)).invitations).toHaveLength(1);
    expect(mailsTo('dan')).toEqual([]);
  });

  it('cannot be used to flood someone with emails', async () => {
    const [eve, fox, gus] = [
      await signedUp(server, 'Eve'),
      await signedUp(server, 'Fox'),
      await signedUp(server, 'Gus'),
    ];
    for (let i = 1; i <= 5; i++) {
      await eve.create({ ...GAME, invite: 'Fox' });
      await until(`email ${i} arrives`, () => mailsTo('fox').length === i);
    }
    await eve.create({ ...GAME, invite: 'Fox' });
    await eve.create({ ...GAME, invite: 'Gus' });
    await until('Gus gets an email', () => mailsTo('gus').length === 1);
    expect(mailsTo('fox')).toHaveLength(5);
    expect((await own(fox)).invitations).toHaveLength(1);
    // Eve has sent 7 today. After 20 there are no more emails, whoever gets them.
    await server.pool.query(
      `INSERT INTO matches (id, format, config, status, rated, lobby, clock, clock_settings, rules_version, dice_version, invited_id)
       SELECT 'flood' || lpad(n::text, 7, '0'), format, config, 'cancelled', rated, lobby, clock, clock_settings, rules_version, dice_version, NULL
       FROM (SELECT * FROM matches WHERE invited_id = (SELECT id FROM users WHERE name = 'Gus') LIMIT 1) m, generate_series(1, 13) n`,
    );
    await server.pool.query(
      `UPDATE matches SET invited_id = (SELECT id FROM users WHERE name = 'Ann') WHERE id LIKE 'flood%'`,
    );
    await server.pool.query(
      `INSERT INTO match_players (match_id, slot, user_id)
       SELECT m.id, 0, u.id FROM matches m, users u WHERE m.id LIKE 'flood%' AND u.name = 'Eve'`,
    );
    await eve.create({ ...GAME, invite: 'Gus' });
    await gus.create({ ...GAME, invite: 'Eve' });
    await until('Eve gets an email', () => mailsTo('eve').length === 1);
    expect(mailsTo('gus')).toHaveLength(1);
  });

  it('can be declined, and a new one takes the place of the old one', async () => {
    const [lea, max] = [await signedUp(server, 'Lea'), await signedUp(server, 'Max')];
    const invite = { ...GAME, invite: 'Max' };
    const first = await lea.create(invite);
    const second = await lea.create(invite);
    expect((await own(max)).invitations.map(({ id }) => id)).toEqual([second]);
    const decline = (person: Guest, id: string) =>
      person.request('POST', `/api/matches/${id}/decline`);
    expect(await decline(lea, second)).toEqual(refused('closed', 410));
    expect(await decline(max, first)).toEqual(refused('closed', 410));
    expect((await decline(max, second)).status).toBe(200);
    expect((await own(max)).invitations).toEqual([]);
    expect((await own(lea)).sent).toEqual([]);

    await max.request('POST', '/api/players/Lea/block', { on: true });
    const answer = await lea.request('POST', '/api/matches', invite);
    expect(answer).toEqual(refused('notAllowed', 403));
  });

  it('needs an account and an opponent who exists', async () => {
    const guest = new Guest(server.url);
    const create = (person: Guest, invite: string, change = {}) =>
      person.request('POST', '/api/matches', { ...GAME, invite, ...change });
    expect(await create(guest, 'Max')).toEqual(refused('signIn', 401));
    const nia = await signedUp(server, 'Nia');
    expect(await create(nia, 'nobody')).toEqual(refused('noPlayer', 404));
    expect(await create(nia, 'Nia')).toEqual(refused('invalid', 400));
    expect(await create(nia, 'Max', { lobby: true })).toEqual(refused('invalid', 400));
  });

  it('is sent only to browsers that want it, and only through known services', async () => {
    const [ole, pia] = [await signedUp(server, 'Ole'), await signedUp(server, 'Pia')];
    for (const endpoint of [
      'http://fcm.googleapis.com/x',
      'https://127.0.0.1/x',
      'https://fcm.googleapis.com:8443/x',
      'https://fcm.googleapis.com.example.org/x',
      'https://user@localhost/x',
    ]) {
      const answer = await subscribe(ole, { ...browser(3), endpoint });
      expect([endpoint, answer.status]).toEqual([endpoint, 400]);
    }
    expect((await subscribe(new Guest(server.url), browser(3))).status).toBe(401);
    await subscribe(ole, browser(3));
    await subscribe(ole, browser(4));
    await subscribe(ole, browser(5));
    gone.add(browser(4).endpoint);
    const { endpoint } = browser(5);
    // Only the owner can take a browser away.
    await pia.request('POST', '/api/notifications/unsubscribe', { endpoint });
    await pia.create({ ...GAME, invite: 'Ole' });
    await until('all are asked', () => sent.length === 3);
    await until('the old one is forgotten', async () => {
      const { rowCount } = await server.pool.query(
        'SELECT 1 FROM push_subscriptions WHERE endpoint = $1',
        [browser(4).endpoint],
      );
      return rowCount === 0;
    });
    await ole.request('POST', '/api/notifications/unsubscribe', { endpoint });
    await pia.create({ ...GAME, invite: 'Ole' });
    await until('one is asked', () => sent.length === 4);
    expect(sent[3]?.target.endpoint).toBe(browser(3).endpoint);
    // The addresses of browsers are secrets.
    expect(server.logs.join('')).not.toContain('fcm/send');
  });

  it('calls someone who is away to continue a paused match', async () => {
    const [quin, rob] = [await signedUp(server, 'Quin'), await signedUp(server, 'Rob')];
    await subscribe(rob, browser(6), 'fr');
    const pair = await startBetween(quin, rob, GAME);
    await pauseMatch(pair);
    rob.disconnect();
    await until('Rob is gone', () => {
      const presence = quin.messages.findLast((message) => message.type === 'presence');
      return presence?.online[1] === false;
    });
    quin.send({ type: 'propose', terms: { type: 'continue' } });
    await until('Rob is told', () => sent.length === 1);
    expect(sent[0]?.notification.title).toBe('Quin veut continuer votre match');
    await rob.connect(pair.id);
    expect(rob.view?.proposal).toMatchObject({ by: 0, terms: { type: 'continue' } });
  });
});

describe('the list of players', () => {
  const list = async (query: string) => {
    const { status, body } = await new Guest(server.url).request('GET', `/api/players?${query}`);
    expect(status).toBe(200);
    return playerListSchema.parse(body);
  };

  it('shows everyone with ratings, in several orders', async () => {
    const names = ['list_b', 'list_A', 'list-c'];
    const members = [];
    for (const name of names) members.push(await signedUp(server, name));
    const [first, second] = members as [Guest, Guest];
    const pair = await startBetween(first, second, { ...GAME, rated: true });
    await first.act({ type: 'resignMatch' });
    await bothAre(pair, 'finished');

    const byName = await list('search=LIST_');
    expect(byName.players.map(({ name }) => name)).toEqual(['list_A', 'list_b']);
    expect(byName.total).toBe(2);
    expect(byName.players[0]?.ratings).toMatchObject([null, { provisional: true }, null, null]);
    const byRating = await list('search=list&order=portes');
    expect(byRating.players.map(({ name }) => name)).toEqual(['list_A', 'list_b', 'list-c']);
    const newest = await list('search=list&order=joined');
    expect(newest.players.map(({ name }) => name)).toEqual(['list-c', 'list_A', 'list_b']);
    expect((await list('page=99')).players).toEqual([]);
    const bad = await new Guest(server.url).request('GET', '/api/players?search=%25');
    expect(bad.status).toBe(400);
  });
});
