import { verifyTranscript } from '@opentavli/dice';
import { matchRecordSchema, transcriptSchema } from '@opentavli/protocol';
import { DEFAULT_CONFIG } from '@opentavli/rules';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  clearRedis,
  createDatabase,
  GAME,
  mover,
  playToEnd,
  playTurn,
  startPair,
  startServer,
  until,
  type TestServer,
} from './harness.ts';

let database: Awaited<ReturnType<typeof createDatabase>>;
let server: TestServer;
beforeAll(async () => {
  await clearRedis(1);
  database = await createDatabase();
  server = await startServer(database.url, 1);
});
afterAll(async () => {
  await server.stop();
  await database.drop();
});

describe('a complete match', () => {
  it('is played, ends for both, and has verifiable dice', { timeout: 60_000 }, async () => {
    const format = { type: 'tavli', target: 3 } as const;
    const pair = await startPair(server.url, { ...GAME, format });
    const [host, visitor] = pair.guests;
    await playToEnd(pair);
    expect(host.play).toEqual(visitor.play);
    expect(host.play?.endedBy).toBe('play');

    const response = await host.request('GET', `/api/matches/${pair.id}/transcript`);
    const transcript = transcriptSchema.parse(response.body);
    expect(verifyTranscript(transcript, { slot: 0, seed: host.seed })).toEqual([]);
    expect(verifyTranscript(transcript, { slot: 1, seed: visitor.seed })).toEqual([]);
    expect(host.view?.transcript).toEqual(transcript);
    const record = await host.request('GET', `/api/matches/${pair.id}/record`);
    expect(matchRecordSchema.parse(record.body).actions).toEqual(host.view?.actions);
    expect(transcript.serverHash).toBe(host.view?.serverHash);
    const rolls = host.play?.actions.flatMap((action) => ('dice' in action ? [action.dice] : []));
    expect(transcript.rolls.map((roll) => roll.dice)).toEqual(rolls);
  });

  it('keeps every seed secret until the end, on the wire and in the log', async () => {
    const pair = await startPair(server.url);
    const [host, visitor] = pair.guests;
    await playTurn(pair);
    const { rows } = await server.pool.query<{ server_seed: string }>(
      'SELECT server_seed FROM matches WHERE id = $1',
      [pair.id],
    );
    const secrets = [rows[0]?.server_seed ?? 'missing', host.seed, visitor.seed];
    const wire = JSON.stringify([host.messages, visitor.messages]);
    for (const secret of secrets) expect(wire).not.toContain(secret);
    expect((await host.request('GET', `/api/matches/${pair.id}/transcript`)).status).toBe(403);
    expect((await host.request('GET', `/api/matches/${pair.id}/record`)).status).toBe(403);
    await playToEnd(pair);
    for (const secret of secrets) {
      expect(JSON.stringify(host.view?.transcript)).toContain(secret);
      expect(server.logs.join('')).not.toContain(secret);
    }
    expect(server.logs.length).toBeGreaterThan(0);
  });
});

describe('actions', () => {
  it('are rejected when stale, illegal, or out of turn', async () => {
    const pair = await startPair(server.url);
    const active = await mover(pair);
    const waiting = pair.guests.find((guest) => guest !== active) ?? active;
    expect(await waiting.act({ type: 'roll' })).toBe('notYourTurn');
    expect(await active.act({ type: 'turn', steps: [] })).toBe('illegal');
    expect(await active.act({ type: 'roll' }, { seq: active.seen - 1 })).toBe('stale');
    expect(await active.act({ type: 'roll' }, { seq: active.seen + 1 })).toBe('stale');
    expect(await active.act({ type: 'roll' })).toBe('accepted');
    expect(await active.act({ type: 'roll' })).toBe('illegal');
    const step = { from: 24, to: 1, die: 6 };
    expect(await active.act({ type: 'turn', steps: [step] })).toBe('illegal');
  });

  it('are applied once, however often they are sent', async () => {
    const pair = await startPair(server.url);
    const active = await mover(pair);
    const key = randomUUID();
    const seq = active.seen;
    expect(await active.act({ type: 'roll' }, { key, seq })).toBe('accepted');
    expect(await active.act({ type: 'roll' }, { key, seq })).toBe('accepted');
    expect(active.seen).toBe(seq + 1);
  });

  it('are applied one at a time when they arrive together', async () => {
    const pair = await startPair(server.url);
    const active = await mover(pair);
    const seq = active.seen;
    const answers = await Promise.all(
      Array.from({ length: 5 }, () => active.act({ type: 'roll' }, { seq })),
    );
    expect(answers.toSorted()).toEqual(['accepted', 'stale', 'stale', 'stale', 'stale']);
  });

  it('are in the database before anyone hears of them', async () => {
    const pair = await startPair(server.url);
    const active = await mover(pair);
    const key = randomUUID();
    await active.act({ type: 'roll' }, { key });
    const { rows } = await server.pool.query(
      'SELECT seq FROM match_actions WHERE match_id = $1 AND key = $2',
      [pair.id, key],
    );
    expect(rows).toEqual([{ seq: active.seen - 1 }]);
  });

  it('close the connection when malformed', async () => {
    const pair = await startPair(server.url);
    const [host] = pair.guests;
    host.socket?.send('{"type":"act"}');
    await until('the malformed message is punished', () => host.closeCode === 1008);
  });
});

describe('resignation', () => {
  it('ends the game at once for 2 points', async () => {
    const pair = await startPair(server.url, { ...GAME, format: { type: 'tavli', target: 5 } });
    const [host, visitor] = pair.guests;
    expect(await host.act({ type: 'resign', points: 2 })).toBe('accepted');
    await until('the next game starts', () => visitor.play?.match?.gameNumber === 2);
    expect(visitor.play).toMatchObject({
      match: { scores: [0, 2], starter: 1, variant: 'plakoto' },
      previousResult: { reason: 'resignation' },
    });
  });

  it('needs an answer for 1 point, and play goes on meanwhile', async () => {
    const pair = await startPair(server.url);
    const [host, visitor] = pair.guests;
    expect(await host.act({ type: 'resign', points: 1 })).toBe('accepted');
    await until('the offer arrives', () => visitor.play?.resignOffers[0]);
    expect(await host.act({ type: 'answerResign', accept: true })).toBe('illegal');
    expect(await visitor.act({ type: 'answerResign', accept: false })).toBe('accepted');
    await until('the answer arrives', () => !host.play?.resignOffers[0]);
    expect(await host.act({ type: 'resign', points: 1 })).toBe('illegal');

    await playTurn(pair);
    await mover(pair);
    expect(await host.act({ type: 'resign', points: 1 })).toBe('accepted');
    await until('the offer arrives', () => visitor.play?.resignOffers[0]);
    expect(await visitor.act({ type: 'answerResign', accept: true })).toBe('accepted');
    await until('the match ends', () => host.view?.status === 'finished');
    expect(host.play?.match).toMatchObject({ winner: 1, scores: [0, 1] });
  });

  it('can be withdrawn, and expires with the opposing turn', async () => {
    const pair = await startPair(server.url);
    const active = await mover(pair);
    const waiting = pair.guests.find((guest) => guest !== active) ?? active;
    await waiting.act({ type: 'resign', points: 1 });
    expect(await waiting.act({ type: 'withdrawResign' })).toBe('accepted');
    await playTurn(pair);
    await mover(pair);
    // It is now the other player's turn, so the first player's offer waits for that turn.
    await active.act({ type: 'resign', points: 1 });
    await playTurn(pair);
    await mover(pair);
    expect(await waiting.act({ type: 'answerResign', accept: true })).toBe('illegal');
  });

  it('can give up the whole match', async () => {
    const pair = await startPair(server.url, { ...GAME, format: { type: 'tavli', target: 7 } });
    const [host, visitor] = pair.guests;
    await visitor.act({ type: 'resignMatch' });
    await until('the match ends', () => host.view?.status === 'finished');
    expect(host.play).toMatchObject({ endedBy: 'resignation', match: { winner: 0 } });
    expect(host.view?.transcript).not.toBeNull();
    expect(await visitor.act({ type: 'roll' })).toBe('notPlaying');
  });
});

describe('disconnecting', () => {
  it('shows the opponent as away, and brings back the full state', async () => {
    const pair = await startPair(server.url);
    const [host, visitor] = pair.guests;
    await playTurn(pair);
    visitor.disconnect();
    await until('the host sees it', () =>
      host.messages.some((m) => m.type === 'presence' && !m.online[1]),
    );
    if (host.play?.state.turn === 0) await host.act({ type: 'roll' });
    await visitor.connect(pair.id);
    expect(visitor.play).toEqual(host.play);
    expect(visitor.view?.online).toEqual([true, true]);
    expect(visitor.view?.time.running).toBe(host.play?.state.turn);
    await playTurn(pair);
  });

  it('keeps a player online while another of their windows is open', async () => {
    const pair = await startPair(server.url);
    const [host] = pair.guests;
    const first = host.socket;
    await host.connect(pair.id);
    first?.terminate();
    await playTurn(pair);
    expect(host.messages.filter((m) => m.type === 'presence').at(-1)?.online).not.toContain(false);
  });
});

describe('rematch', () => {
  it('is one new match for both, whoever asks', async () => {
    const pair = await startPair(server.url, { ...GAME, config: DEFAULT_CONFIG });
    const [host, visitor] = pair.guests;
    const path = `/api/matches/${pair.id}/rematch`;
    expect((await host.request('POST', path)).status).toBe(400);
    await host.act({ type: 'resignMatch' });
    const offered = (await visitor.request('POST', path)).body['id'] as string;
    await until('the offer arrives', () => host.messages.some((m) => m.type === 'rematch'));
    expect((await host.request('POST', path)).body['id']).toBe(offered);
    await host.connect(pair.id);
    expect(host.view?.rematch).toEqual({ id: offered, by: 1 });
    const joined = await host.request('POST', `/api/matches/${offered}/join`);
    expect(joined.body).toMatchObject({ slot: 1, status: 'committing' });
  });
});
