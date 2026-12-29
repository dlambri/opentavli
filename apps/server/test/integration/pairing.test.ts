import type { OpenMatch, PastMatch, Profile } from '@opentavli/protocol';
import { DEFAULT_CONFIG } from '@opentavli/rules';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Redis } from 'ioredis';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { MatchStore } from '../../src/matches/match-store.ts';
import {
  clearRedis,
  createDatabase,
  GAME,
  Guest,
  playToEnd,
  redisUrl,
  signedUp,
  startBetween,
  startServer,
  until,
  type TestServer,
} from './harness.ts';

let database: Awaited<ReturnType<typeof createDatabase>>;
let server: TestServer;
beforeAll(async () => {
  await clearRedis(5);
  database = await createDatabase();
  server = await startServer(database.url, 5);
});
afterAll(async () => {
  await server.stop();
  await database.drop();
});

const RATED = { ...GAME, rated: true };
const TERMS = { format: GAME.format, clock: GAME.clock, rated: false };

async function pair(guest: Guest, terms: object = TERMS): Promise<string> {
  const { status, body } = await guest.request('POST', '/api/lobby/pair', terms);
  if (status !== 200) throw new Error(`Could not pair: ${JSON.stringify(body)}`);
  return body['id'] as string;
}
const lobby = async (guest = new Guest(server.url)) =>
  (await guest.request('GET', '/api/lobby')).body['matches'] as OpenMatch[];
const profile = async (name: string) =>
  (await new Guest(server.url).request('GET', `/api/players/${name}`)).body as unknown as Profile;
const ratingIn = async (name: string, category: string) =>
  (await profile(name)).ratings.find((rating) => rating.category === category);
const history = async (name: string, query = '') =>
  (await new Guest(server.url).request('GET', `/api/players/${name}/matches${query}`))
    .body as unknown as { matches: PastMatch[]; more: boolean };

describe('quick pairing', () => {
  it('seats two people who want the same', async () => {
    const [first, second] = [new Guest(server.url), new Guest(server.url)];
    const id = await pair(first);
    await first.connect(id);
    expect(await pair(second)).toBe(id);
    await second.connect(id);
    await until('the match starts', () => second.view?.status === 'playing');
    expect(await lobby()).toEqual([]);
  });

  it('pairs people who ask at the same moment, each only once', async () => {
    const people = Array.from({ length: 6 }, () => new Guest(server.url));
    const ids = await Promise.all(people.map((person) => pair(person)));
    expect(new Set(ids).size).toBe(3);
    for (const id of ids) expect(ids.filter((other) => other === id)).toHaveLength(2);
  });

  it('keeps different terms apart', async () => {
    const people = Array.from({ length: 4 }, () => new Guest(server.url));
    const [a, b, c, d] = people as [Guest, Guest, Guest, Guest];
    const ids = [
      await pair(a),
      await pair(b, { ...TERMS, clock: 'rapid' }),
      await pair(c, { ...TERMS, format: { type: 'game', variant: 'fevga' } }),
      await pair(d, { ...TERMS, format: { type: 'variant', variant: 'portes', target: 3 } }),
    ];
    expect(new Set(ids).size).toBe(4);
    for (const [i, person] of people.entries()) {
      await person.request('POST', `/api/matches/${ids[i]}/cancel`);
    }
  });

  it('never pairs people with themselves and keeps one seat for each', async () => {
    const person = new Guest(server.url);
    const first = await pair(person);
    const second = await pair(person);
    expect(second).not.toBe(first);
    expect((await person.request('GET', `/api/matches/${first}`)).body['status']).toBe('cancelled');
    expect((await lobby(person)).map(({ id, own }) => [id, own])).toEqual([[second, true]]);
    await person.request('POST', `/api/matches/${second}/cancel`);
    expect(await lobby()).toEqual([]);
  });

  it('skips someone who has closed the page', async () => {
    const [gone, next] = [new Guest(server.url), new Guest(server.url)];
    const id = await pair(gone);
    await gone.connect(id);
    gone.disconnect();
    await until('the lobby is empty', async () => (await lobby()).length === 0);
    const other = await pair(next);
    expect(other).not.toBe(id);
    expect((await next.request('POST', `/api/matches/${id}/join`)).status).toBe(410);
    await next.request('POST', `/api/matches/${other}/cancel`);
  });

  it('finds the closest rating', async () => {
    const names = ['Weak', 'Middle', 'Strong'];
    const [weak, middle, strong] = (await Promise.all(
      names.map((name) => signedUp(server, name)),
    )) as [Guest, Guest, Guest];
    for (const [name, value] of [
      ['Weak', 1200],
      ['Middle', 1650],
      ['Strong', 1700],
    ]) {
      await server.pool.query(
        `INSERT INTO ratings SELECT id, 'portes', $2, 50, 0.06, 9, now() FROM users WHERE name = $1`,
        [name, value],
      );
    }
    const terms = { ...TERMS, rated: true };
    const weakId = await weak.create({ ...RATED, lobby: true });
    const middleId = await middle.create({ ...RATED, lobby: true });
    expect(await pair(strong, terms)).toBe(middleId);
    await weak.request('POST', `/api/matches/${weakId}/cancel`);
  });
});

describe('the lobby', () => {
  it('shows open matches with their terms while the host is there', async () => {
    const host = await signedUp(server, 'Host');
    const config = { ...DEFAULT_CONFIG, allowHitAndRunInHome: false };
    const id = await host.create({ ...GAME, config, lobby: true });
    await new Guest(server.url).create();
    await host.connect(id);
    const entry = {
      id,
      format: GAME.format,
      clock: 'blitz',
      rated: false,
      standardRules: false,
      host: { kind: 'account', name: 'Host', rating: { value: 1500, provisional: true } },
    };
    expect(await lobby()).toEqual([{ ...entry, own: false }]);
    expect(await lobby(host)).toEqual([{ ...entry, own: true }]);

    // Quick pairing never surprises anyone with house rules.
    const other = new Guest(server.url);
    const otherId = await pair(other);
    expect(otherId).not.toBe(id);
    // Joining takes one's own entry out of the lobby.
    expect((await other.request('POST', `/api/matches/${id}/join`)).status).toBe(200);
    expect(await lobby()).toEqual([]);
  });

  it('is rebuilt when Redis has lost it', async () => {
    const quick = await startServer(database.url, 5);
    const host = new Guest(quick.url);
    const id = await host.create({ ...GAME, lobby: true });
    await host.connect(id);
    await new Guest(quick.url).request('GET', '/api/lobby');
    const redis = new Redis(redisUrl(5));
    await redis.del('lobby');
    redis.disconnect();
    await until(
      'the match is listed again',
      async () => {
        const { body } = await new Guest(quick.url).request('GET', '/api/lobby');
        return (body['matches'] as OpenMatch[]).some((match) => match.id === id);
      },
      8000,
    );
    await host.request('POST', `/api/matches/${id}/cancel`);
    await quick.stop();
  });
});

describe('rated matches', () => {
  it('need two accounts and the standard rules', async () => {
    const guest = new Guest(server.url);
    const signIn = { status: 401, body: { error: 'signIn' } };
    expect(await guest.request('POST', '/api/matches', RATED)).toEqual(signIn);
    expect(await guest.request('POST', '/api/lobby/pair', { ...TERMS, rated: true })).toEqual(
      signIn,
    );
    const member = await signedUp(server, 'Rater');
    const config = { ...DEFAULT_CONFIG, afterDraw: 'advance' };
    expect((await member.request('POST', '/api/matches', { ...RATED, config })).status).toBe(400);
    const id = await member.create(RATED);
    expect(await guest.request('POST', `/api/matches/${id}/join`)).toEqual(signIn);
  });

  it('change the rating of their category once, and appear in the history', async () => {
    const [ada, ben] = [await signedUp(server, 'Ada'), await signedUp(server, 'Ben')];
    const match = await startBetween(ada, ben, RATED);
    await playToEnd(match);
    const { ratingChanges, players } = match.guests[0].view ?? {};
    const winner = match.guests[0].play?.match?.winner;
    expect(players?.map((player) => player?.rating?.value)).toEqual([1500, 1500]);
    const [a, b] = ratingChanges ?? [];
    expect((a?.after ?? 0) + (b?.after ?? 0)).toBe(3000);
    expect(ratingChanges?.[winner ?? 0].after).toBeGreaterThan(1600);

    expect(await ratingIn('ada', 'portes')).toMatchObject({ value: a?.after, matches: 1 });
    expect(await ratingIn('Ben', 'portes')).toMatchObject({ value: b?.after, matches: 1 });
    expect(await ratingIn('Ada', 'tavli')).toMatchObject({ value: 1500, matches: 0 });

    const { matches } = await history('Ada');
    expect(matches).toMatchObject([
      {
        id: match.id,
        result: winner === 0 ? 'win' : 'loss',
        rated: true,
        endedBy: 'play',
        opponent: { name: 'Ben', rating: { value: 1500, provisional: true } },
        ratingChange: a,
      },
    ]);
    const points = await ada.request('GET', '/api/players/Ada/ratings/portes');
    expect(points.body['points']).toMatchObject([{ value: a?.after }]);
  });

  it('leave ratings alone when they are casual', async () => {
    const [one, two] = [await signedUp(server, 'Cas1'), await signedUp(server, 'Cas2')];
    const { guests } = await startBetween(one, two, GAME);
    await guests[0].act({ type: 'resignMatch' });
    await until('the match ends', () => guests[1].view?.status === 'finished');
    expect(guests[1].view?.ratingChanges).toBeNull();
    expect(await ratingIn('Cas1', 'portes')).toMatchObject({ matches: 0 });
    expect((await history('Cas1')).matches).toMatchObject([{ rated: false, ratingChange: null }]);
  });

  it('never count twice, whatever repeats the end of a match', async () => {
    const [eva, tom] = [await signedUp(server, 'Eva'), await signedUp(server, 'Tom')];
    const { id, guests } = await startBetween(eva, tom, RATED);
    const { seen } = guests[0];
    const log = await server.pool.query('SELECT 1 FROM match_actions WHERE match_id = $1', [id]);
    expect(log.rowCount).toBe(seen);

    // Several writers that all believe they end the match, with the same and with later numbers.
    const store = new MatchStore(drizzle(server.pool));
    const end = (seq: number, player: 0 | 1) =>
      store.append(
        id,
        seq,
        [{ key: null, at: Date.now(), action: { type: 'resignMatch', player } }],
        { winner: player === 0 ? 1 : 0, scores: [0, 0], endedBy: 'resignation' },
        'finished',
      );
    const results = await Promise.allSettled([
      end(seen, 0),
      end(seen, 0),
      end(seen, 1),
      end(seen + 1, 0),
      end(seen + 2, 1),
    ]);
    expect(results.filter(({ status }) => status === 'fulfilled')).toHaveLength(1);
    await expect(end(seen + 9, 0)).rejects.toThrow();

    // The live copy does not know about it. Its own ending must fail and be replaced.
    const answer = await guests[0].act({ type: 'resignMatch' });
    expect(answer).toBe('failed');
    await until('the connection is closed', () => guests[0].closeCode);
    await guests[0].connect(id);
    expect(guests[0].view?.status).toBe('finished');
    await guests[0].act({ type: 'resignMatch' });

    for (const name of ['Eva', 'Tom']) {
      expect(await ratingIn(name, 'portes')).toMatchObject({ matches: 1 });
    }
    const { rows } = await server.pool.query(
      'SELECT count(*)::int AS n FROM rating_changes WHERE match_id = $1',
      [id],
    );
    expect(rows).toEqual([{ n: 2 }]);
  });

  it('do not count again after a restart', async () => {
    const own = await createDatabase();
    let running = await startServer(own.url, 5);
    const [one, two] = [await signedUp(running, 'Restart1'), await signedUp(running, 'Restart2')];
    const { id } = await startBetween(one, two, RATED);
    await one.act({ type: 'resignMatch' });
    await until('the match ends', () => two.view?.status === 'finished');
    await running.stop();
    running = await startServer(own.url, 5);
    one.url = running.url;
    await one.connect(id);
    expect(one.view?.ratingChanges).toEqual(two.view?.ratingChanges);
    const { body } = await one.request('GET', '/api/players/Restart1');
    expect((body as unknown as Profile).ratings.map(({ matches }) => matches)).toEqual([
      0, 1, 0, 0,
    ]);
    await running.stop();
    await own.drop();
  });

  it('count each of two matches that end together', async () => {
    const names = ['Multi1', 'Multi2'];
    const [one, two] = [await signedUp(server, 'Multi1'), await signedUp(server, 'Multi2')];
    const second = (name: string) => {
      const guest = new Guest(server.url);
      const source = name === 'Multi1' ? one : two;
      source.cookies.forEach((value, key) => guest.cookies.set(key, value));
      return guest;
    };
    const pairs = [
      await startBetween(one, two, RATED),
      await startBetween(second('Multi2'), second('Multi1'), RATED),
    ];
    await Promise.all(pairs.map(({ guests }) => guests[0].act({ type: 'resignMatch' })));
    for (const name of names) expect(await ratingIn(name, 'portes')).toMatchObject({ matches: 2 });
  });
});

describe('the match history', () => {
  it('can be filtered and read page by page', async () => {
    const [me, rival] = [await signedUp(server, 'Reader'), await signedUp(server, 'Rival')];
    const fevga = { type: 'game', variant: 'fevga' } as const;
    const won = await startBetween(me, rival, { ...RATED, format: fevga });
    await rival.act({ type: 'resignMatch' });
    await until('the match ends', () => me.view?.status === 'finished');
    const lost = await startBetween(me, new Guest(server.url), GAME);
    await me.act({ type: 'resignMatch' });
    await until('the match ends', () => me.view?.status === 'finished');

    const ids = async (query: string) => (await history('Reader', query)).matches.map((m) => m.id);
    expect(await ids('')).toEqual([lost.id, won.id]);
    expect(await ids('?result=win')).toEqual([won.id]);
    expect(await ids('?result=loss')).toEqual([lost.id]);
    expect(await ids('?result=draw')).toEqual([]);
    expect(await ids('?category=fevga')).toEqual([won.id]);
    expect(await ids('?rated=false')).toEqual([lost.id]);
    expect(await ids(`?before=${lost.id}`)).toEqual([won.id]);
    const bad = await me.request('GET', '/api/players/Reader/matches?result=maybe');
    expect(bad.status).toBe(400);

    // Copies of one match, all ending in the same instant, still appear exactly once each.
    await server.pool.query(
      `INSERT INTO matches (id, status, format, config, clock, clock_settings, rules_version,
         dice_version, created_at, ended_at, winner, scores, ended_by)
       SELECT 'copy0000' || to_char(n, 'FM0000'), status, format, config, clock, clock_settings,
         rules_version, dice_version, created_at, ended_at, NULL, '[0, 0]', 'play'
       FROM matches, generate_series(1, 45) n WHERE id = $1`,
      [lost.id],
    );
    await server.pool.query(
      `INSERT INTO match_players (match_id, slot, guest_id, user_id)
       SELECT m.id, p.slot, p.guest_id, p.user_id FROM matches m, match_players p
       WHERE m.id LIKE 'copy%' AND p.match_id = $1`,
      [lost.id],
    );
    const seen: string[] = [];
    for (let more = true; more;) {
      const before = seen.length > 0 ? `&before=${seen.at(-1)}` : '';
      const page = await history('Reader', `?result=draw${before}`);
      seen.push(...page.matches.map((m) => m.id));
      more = page.more;
    }
    expect(seen).toHaveLength(45);
    expect(new Set(seen).size).toBe(45);
  });
});
