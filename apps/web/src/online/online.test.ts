import { commitSeed, createSeed, deriveRoll } from '@opentavli/dice';
import type {
  ClientMessage,
  LoggedAction,
  MatchView,
  ServerMessage,
  Transcript,
} from '@opentavli/protocol';
import { DEFAULT_CONFIG, type Dice } from '@opentavli/rules';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { parseRoute } from '../router.ts';
import { checkDice } from './dice-check.ts';
import { MatchClient, type Socket } from './match-client.ts';
import { readSeedRecord } from './seed-record.ts';

class FakeSocket implements Socket {
  readyState = 1;
  onmessage: Socket['onmessage'] = null;
  onclose: Socket['onclose'] = null;
  sent: ClientMessage[] = [];
  closed = false;
  send(data: string): void {
    this.sent.push(JSON.parse(data) as ClientMessage);
  }
  close(): void {
    this.closed = true;
  }
  receive(message: ServerMessage): void {
    const event = { data: JSON.stringify(message) } as MessageEvent;
    this.onmessage?.call(this as unknown as WebSocket, event);
  }
  fail(): void {
    this.onclose?.call(this as unknown as WebSocket, {} as CloseEvent);
  }
}

const serverSeed = createSeed();
const time = { banks: [60_000, 60_000] as [number, number], running: 0 as const, elapsedMs: 0 };
let matches = 0;
let id = '';
let client: MatchClient;
let sockets: FakeSocket[];
const socket = (): FakeSocket => {
  const last = sockets.at(-1);
  if (!last) throw new Error('No socket');
  return last;
};
const state = () => client.store.getState();
const actions = (seq: number, ...list: LoggedAction[]): ServerMessage => ({
  type: 'actions',
  seq,
  actions: list,
  time,
});

function view(change: Partial<MatchView> = {}): MatchView {
  return {
    id,
    status: 'playing',
    format: { type: 'tavli', target: 3 },
    config: DEFAULT_CONFIG,
    clock: 'rapid',
    rated: false,
    lobby: false,
    invited: null,
    proposal: null,
    clockSettings: { bankMs: 60_000, delayMs: 5000, pauseMs: 8000 },
    slot: 0,
    players: [
      { kind: 'guest', name: null, rating: null },
      { kind: 'guest', name: null, rating: null },
    ],
    serverHash: commitSeed(serverSeed),
    clientHashes: [null, null],
    ready: [false, false],
    actions: [{ type: 'opening', dice: [6, 1] }],
    time,
    online: [true, true],
    transcript: null,
    ratingChanges: null,
    rematch: null,
    tournamentId: null,
    chat: [],
    watchers: 0,
    ...change,
  };
}
const snapshot = (change?: Partial<MatchView>) => {
  socket().receive({ type: 'snapshot', match: view(change) });
};
const lastAct = () => {
  const message = socket().sent.at(-1);
  if (message?.type !== 'act') throw new Error('No action was sent');
  return message;
};

beforeEach(() => {
  vi.useFakeTimers();
  id = `match${String(matches++).padStart(7, '0')}`;
  sockets = [];
  client = new MatchClient(id, () => {
    sockets.push(new FakeSocket());
    return socket();
  });
  client.start();
});
afterEach(() => {
  client.stop();
  vi.useRealTimers();
});

describe('the seed exchange', () => {
  const start = () => {
    snapshot({ status: 'committing', actions: [] });
    const [commit] = socket().sent;
    if (commit?.type !== 'commit') throw new Error('No hash was sent');
    return commit.hash;
  };

  it('sends the hash first, and the seed only when both hashes are fixed', () => {
    const hash = start();
    const seed = readSeedRecord(id)?.seed ?? '';
    expect(commitSeed(seed)).toBe(hash);
    expect(JSON.stringify(socket().sent)).not.toContain(seed);
    snapshot({ status: 'revealing', actions: [], clientHashes: [hash, 'ab'.repeat(32)] });
    expect(socket().sent.at(-1)).toEqual({ type: 'reveal', seed });
    expect(readSeedRecord(id)?.clientHashes).toEqual([hash, 'ab'.repeat(32)]);
  });

  it('uses the same seed after a refresh', () => {
    const hash = start();
    socket().fail();
    vi.advanceTimersByTime(1000);
    expect(sockets).toHaveLength(2);
    expect(start()).toBe(hash);
  });

  it('keeps the seed back when the server changes a hash', () => {
    const hash = start();
    const other = 'cd'.repeat(32);
    const revealing: Partial<MatchView> = { status: 'revealing', actions: [] };
    snapshot({ ...revealing, clientHashes: [hash, other], serverHash: other });
    snapshot({ ...revealing, clientHashes: [other, other] });
    snapshot({ ...revealing, clientHashes: [hash, null] });
    expect(socket().sent.map((message) => message.type)).toEqual(['commit']);
    expect(state().exchangeBroken).toBe(true);
  });
});

describe('playing', () => {
  it('sends one action at a time and shows only what the server confirms', () => {
    snapshot();
    client.roll();
    client.roll();
    expect(socket().sent).toHaveLength(1);
    expect(state().play?.phase).toBe('roll');
    socket().receive(actions(1, { type: 'roll', dice: [3, 1] }));
    socket().receive({ type: 'accepted', key: lastAct().key });
    expect(state()).toMatchObject({ pending: null, play: { phase: 'move', dice: [3, 1] } });
  });

  it('sends an unanswered action again after reconnecting, with the same key', () => {
    snapshot();
    client.roll();
    const first = lastAct();
    socket().fail();
    expect(state().connection).toBe('lost');
    vi.advanceTimersByTime(1000);
    snapshot();
    expect(lastAct()).toEqual(first);
    // This time it had been carried out, and only the answer was lost.
    socket().fail();
    vi.advanceTimersByTime(1000);
    snapshot({
      actions: [
        { type: 'opening', dice: [6, 1] },
        { type: 'roll', dice: [3, 1] },
      ],
    });
    expect(lastAct()).toEqual(first);
    socket().receive({ type: 'accepted', key: first.key });
    expect(state()).toMatchObject({ pending: null, play: { rolls: 2 } });
  });

  it('repeats a roll that crossed an offer, but not one that is too late', () => {
    snapshot();
    client.roll();
    const first = lastAct();
    socket().receive(actions(1, { type: 'resign', player: 1, points: 1 }));
    socket().receive({ type: 'rejected', key: first.key, reason: 'stale' });
    const second = lastAct();
    expect(second).toMatchObject({ seq: 2, action: { type: 'roll' } });
    expect(second.key).not.toBe(first.key);
    socket().receive(actions(2, { type: 'roll', dice: [3, 1] }));
    socket().receive({ type: 'rejected', key: second.key, reason: 'stale' });
    expect(state().pending).toBeNull();
    expect(lastAct()).toEqual(second);
  });

  it('keeps unconfirmed steps through offers and reconnections', () => {
    const rolled: LoggedAction[] = [
      { type: 'opening', dice: [6, 1] },
      { type: 'roll', dice: [3, 1] },
    ];
    snapshot({ actions: rolled });
    client.move([{ from: 8, to: 5, die: 3 }]);
    const offer = { type: 'resign', player: 1, points: 1 } as const;
    socket().receive(actions(2, offer));
    expect(state().partial).toHaveLength(1);
    socket().fail();
    vi.advanceTimersByTime(1000);
    snapshot({ actions: [...rolled, offer] });
    expect(state().partial).toHaveLength(1);
    client.undo();
    expect(state().partial).toHaveLength(0);
  });

  it('shows the end of a game until the next one begins', () => {
    snapshot();
    const { type, seq } = { type: 'actions', seq: 1 } as const;
    const list: LoggedAction[] = [{ type: 'resign', player: 1, points: 2 }, { type: 'next' }];
    socket().receive({ type, seq, actions: list, time: { ...time, elapsedMs: -8000 } });
    expect(state()).toMatchObject({
      play: { match: { gameNumber: 2 } },
      finishedGame: { phase: 'gameOver' },
    });
    vi.advanceTimersByTime(8000);
    expect(state().finishedGame).toBeNull();
  });

  it('starts over when it missed something or hears nothing', () => {
    snapshot();
    socket().receive(actions(5, { type: 'roll', dice: [3, 1] }));
    expect(state().connection).toBe('lost');
    client.retryNow();
    expect(sockets).toHaveLength(2);
    snapshot();
    expect(state().connection).toBe('open');
    vi.advanceTimersByTime(20_000);
    socket().receive({ type: 'heartbeat' });
    vi.advanceTimersByTime(20_000);
    expect(state().connection).toBe('open');
    vi.advanceTimersByTime(10_000);
    expect(sockets.length).toBeGreaterThan(2);
    expect(sockets[1]?.closed).toBe(true);
  });
});

describe('checkDice', () => {
  const clientSeeds: [string, string] = [createSeed(), createSeed()];
  const matchId = 'abcdefghijkl';
  const dice = [...deriveRoll({ serverSeed, matchId, clientSeeds, gameNumber: 1, rollIndex: 0 })];
  const roll = [dice[0] ?? 0, dice[1] ?? 0] as const satisfies Dice;
  const transcript: Transcript = {
    protocolVersion: 1,
    matchId,
    serverSeed,
    serverHash: commitSeed(serverSeed),
    clientSeeds,
    clientHashes: [commitSeed(clientSeeds[0]), commitSeed(clientSeeds[1])],
    rolls: [{ gameNumber: 1, rollIndex: 0, type: 'opening', dice: [...roll] }],
  };
  const { serverHash, clientHashes } = transcript;
  const record = { seed: clientSeeds[1], serverHash, clientHashes };

  it('accepts honest dice', () => {
    expect(checkDice(transcript, 1, record, [roll])).toEqual([]);
    expect(checkDice(transcript, null, null, null)).toEqual([]);
  });

  it('notices everything that differs from what this browser saw', () => {
    const types = (...args: Parameters<typeof checkDice>) => checkDice(...args).map((p) => p.type);
    expect(types(transcript, 0, record, [roll])).toEqual(['ownSeedNotUsed']);
    expect(types(transcript, 1, { ...record, serverHash: 'x' }, null)).toEqual(['hashesChanged']);
    expect(types(transcript, 1, record, [])).toEqual(['rollsDiffer']);
  });
});

describe('parseRoute', () => {
  it('knows the pages', () => {
    expect(parseRoute('/')).toEqual({ page: 'home' });
    expect(parseRoute('/match/abcDEF123456')).toEqual({ page: 'match', id: 'abcDEF123456' });
    expect(parseRoute('/match/abcDEF123456/verify')).toMatchObject({ page: 'verify' });
    expect(parseRoute('/sign-in')).toEqual({ page: 'signIn' });
    expect(parseRoute('/player/Anna_1')).toEqual({ page: 'player', name: 'Anna_1' });
    expect(parseRoute('/toString')).toEqual({ page: 'notFound' });
    expect(parseRoute('/match/short')).toEqual({ page: 'notFound' });
  });
});

describe('chat', () => {
  const sentChats = () => socket().sent.filter((message) => message.type === 'chat');

  it('sends a message again after a lost connection, but not one that arrived', () => {
    snapshot();
    client.chat({ phrase: 'hello' });
    client.chat({ text: 'Lost' });
    const [first, second] = sentChats();
    if (!first || !second) throw new Error('Nothing was sent');
    socket().fail();
    vi.advanceTimersByTime(1000);
    const at = '2026-12-28T12:00:00.000Z';
    snapshot({ chat: [{ id: first.id, slot: 0, at, content: first.content }] });
    expect(sentChats()).toEqual([second]);

    const message = { id: second.id, slot: 0 as const, at, content: second.content };
    socket().receive({ type: 'chat', message });
    socket().receive({ type: 'chat', message });
    expect(state().view?.chat.map((known) => known.id)).toEqual([first.id, second.id]);
  });

  it('shows why a message was refused', () => {
    snapshot();
    client.chat({ text: 'Hello' });
    const [chat] = sentChats();
    socket().receive({ type: 'chatRefused', id: chat?.id ?? '', reason: 'muted' });
    expect(state().chatRefusal).toBe('muted');
    client.chat({ phrase: 'sorry' });
    expect(state().chatRefusal).toBeNull();
  });
});
