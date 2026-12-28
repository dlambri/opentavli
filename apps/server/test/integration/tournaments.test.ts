import {
  tournamentPageSchema,
  tournamentsSchema,
  type CreateTournament,
} from '@opentavli/protocol';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  clearRedis,
  createDatabase,
  Guest,
  signedUp,
  startServer,
  until,
  type TestServer,
} from './harness.ts';

let database: Awaited<ReturnType<typeof createDatabase>>;
let server: TestServer;
beforeAll(async () => {
  await clearRedis(7);
  database = await createDatabase();
  server = await startServer(database.url, 7, { seedTimeoutMs: 1000 });
});
afterAll(async () => {
  await server.stop();
  await database.drop();
});

const ARENA: CreateTournament = {
  format: { type: 'game', variant: 'portes' },
  clock: 'blitz',
  rated: true,
  startsAt: new Date(0).toISOString(),
  minutes: 30,
};
const HOUR_MS = 60 * 60 * 1000;
const later = (ms: number) => new Date(Date.now() + ms).toISOString();

const page = async (guest: Guest, id: string) =>
  tournamentPageSchema.parse((await guest.request('GET', `/api/tournaments/${id}`)).body);
const post = (guest: Guest, id: string, what: 'join' | 'leave' | 'cancel') =>
  guest.request('POST', `/api/tournaments/${id}/${what}`);
async function create(member: Guest, change: Partial<CreateTournament> = {}): Promise<string> {
  const answer = await member.request('POST', '/api/tournaments', { ...ARENA, ...change });
  expect(answer.status).toBe(201);
  return answer.body['id'] as string;
}
/** Looks at the page like a browser does until there is a match, and connects to it. */
async function nextMatch(member: Guest, id: string, except?: string): Promise<string> {
  const matchId = await until('there is a match', async () => {
    const next = (await page(member, id)).you?.matchId;
    return next === except ? null : next;
  });
  await member.connect(matchId);
  return matchId;
}
const scores = async (guest: Guest, id: string) =>
  (await page(guest, id)).standings.map(({ rank, name, points }) => [rank, name, points]);

describe('an arena tournament', () => {
  it('pairs whoever is free and keeps live standings', async () => {
    const [ann, ben] = [await signedUp(server, 'Ann'), await signedUp(server, 'Ben')];
    const id = await create(ann);
    expect((await post(ben, id, 'join')).status).toBe(200);
    expect((await post(new Guest(server.url), id, 'join')).body).toEqual({ error: 'signIn' });

    const matchId = await nextMatch(ann, id);
    expect(await nextMatch(ben, id)).toBe(matchId);
    await until('the match starts', () => ann.view?.status === 'playing');
    const visitor = new Guest(server.url);
    const watched = await page(visitor, id);
    expect(watched.matches.map((match) => match.id)).toEqual([matchId]);
    expect(watched.you).toBeNull();
    expect(JSON.stringify((await visitor.request('GET', '/api/live')).body)).toContain(matchId);

    await ben.act({ type: 'resignMatch' });
    await until('the match ends', () => ann.view?.status === 'finished');
    expect(await scores(visitor, id)).toEqual([
      [1, 'Ann', 2],
      [2, 'Ben', 0],
    ]);
    // In a tournament, the next opponent comes from the pairing.
    expect((await ann.request('POST', `/api/matches/${matchId}/rematch`)).status).not.toBe(200);
    const { rows } = await server.pool.query('SELECT 1 FROM rating_changes WHERE match_id = $1', [
      matchId,
    ]);
    expect(rows).toHaveLength(2);

    // A third person makes a new pair possible at once.
    const cat = await signedUp(server, 'Cat');
    await post(cat, id, 'join');
    const second = await until('someone meets Cat', async () => {
      await Promise.all([page(ann, id), page(ben, id)]);
      return (await page(cat, id)).you?.matchId;
    });
    expect(second).not.toBe(matchId);
  });

  it('leaves out someone who does not appear, until they join again', async () => {
    const [eva, fay] = [await signedUp(server, 'Eva'), await signedUp(server, 'Fay')];
    const id = await create(eva);
    await post(fay, id, 'join');
    await nextMatch(eva, id);
    const active = async () =>
      (await page(eva, id)).standings.find(({ name }) => name === 'Fay')?.active;
    await until('Fay is left out', async () => (await active()) === false);
    expect((await page(eva, id)).you?.standing.active).toBe(true);
    await post(fay, id, 'join');
    expect(await active()).toBe(true);
    await post(fay, id, 'leave');
    expect(await active()).toBe(false);
  });

  it('goes on after a restart of the server', async () => {
    const [gus, hal] = [await signedUp(server, 'Gus'), await signedUp(server, 'Hal')];
    const id = await create(gus);
    await post(hal, id, 'join');
    const first = await nextMatch(gus, id);
    await nextMatch(hal, id);
    await until('the match starts', () => gus.view?.status === 'playing');
    await hal.act({ type: 'resignMatch' });
    await until('the match ends', () => gus.view?.status === 'finished');

    await server.stop();
    server = await startServer(database.url, 7, { seedTimeoutMs: 1000 });
    for (const member of [gus, hal]) member.url = server.url;
    expect(await scores(gus, id)).toEqual([
      [1, 'Gus', 2],
      [2, 'Hal', 0],
    ]);
    const ida = await signedUp(server, 'Ida');
    await post(ida, id, 'join');
    expect(await nextMatch(ida, id, first)).not.toBe(first);
  });

  it('starts, ends and closes by its times', async () => {
    const [joe, kim] = [await signedUp(server, 'Joe'), await signedUp(server, 'Kim')];
    const id = await create(joe, { startsAt: later(HOUR_MS) });
    await post(kim, id, 'join');
    expect((await page(joe, id)).tournament).toMatchObject({ status: 'planned', players: 2 });
    await post(kim, id, 'leave');
    expect((await page(joe, id)).tournament.players).toBe(1);
    await post(kim, id, 'join');
    await new Promise((resolve) => setTimeout(resolve, 300));
    expect((await page(joe, id)).you?.matchId).toBeNull();

    const move = (from: string, to: string) =>
      server.pool.query('UPDATE tournaments SET starts_at = $2, ends_at = $3 WHERE id = $1', [
        id,
        from,
        to,
      ]);
    await move(later(-HOUR_MS), later(HOUR_MS));
    await nextMatch(joe, id);
    await nextMatch(kim, id);
    await until('the match starts', () => joe.view?.status === 'playing');
    await move(later(-HOUR_MS), later(-1000));
    // The last matches count to their end.
    expect((await page(joe, id)).tournament.status).toBe('finishing');
    expect((await post(await signedUp(server, 'Late'), id, 'join')).body).toEqual({
      error: 'closed',
    });
    await joe.act({ type: 'resignMatch' });
    await until('the match ends', () => kim.view?.status === 'finished');
    expect((await page(joe, id)).tournament.status).toBe('finished');
    expect(await scores(joe, id)).toEqual([
      [1, 'Kim', 2],
      [2, 'Joe', 0],
    ]);
  });

  it('can be planned by accounts, one at a time, and cancelled before the start', async () => {
    const [lou, max] = [await signedUp(server, 'Lou'), await signedUp(server, 'Max')];
    const guest = await new Guest(server.url).request('POST', '/api/tournaments', ARENA);
    expect(guest.status).toBe(401);
    const startsAt = later(HOUR_MS);
    const id = await create(lou, { startsAt });
    expect((await lou.request('POST', '/api/tournaments', ARENA)).body).toEqual({
      error: 'hasTournament',
    });
    const tooFar = { ...ARENA, startsAt: later(15 * 24 * HOUR_MS) };
    expect((await max.request('POST', '/api/tournaments', tooFar)).status).toBe(400);
    expect((await max.request('POST', '/api/tournaments', { ...ARENA, minutes: 5 })).status).toBe(
      400,
    );
    expect((await page(max, id)).mayCancel).toBe(false);
    expect((await post(max, id, 'cancel')).body).toEqual({ error: 'notAllowed' });
    expect((await page(lou, id)).mayCancel).toBe(true);
    expect((await post(lou, id, 'cancel')).status).toBe(200);
    expect((await page(max, id)).tournament.status).toBe('cancelled');
    const list = await max.request('GET', '/api/tournaments');
    const listed = tournamentsSchema.parse(list.body).tournaments.map((t) => t.id);
    expect(listed).not.toContain(id);
    await create(lou, { startsAt });
  });
});
