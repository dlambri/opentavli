import type { ReportGame } from '@opentavli/protocol';
import { DEFAULT_CONFIG } from '@opentavli/rules';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { values } = vi.hoisted(() => {
  const stored = new Map<string, string>();
  Object.assign(globalThis, {
    localStorage: {
      getItem: (key: string) => stored.get(key) ?? null,
      setItem: (key: string, value: string) => stored.set(key, value),
      removeItem: (key: string) => stored.delete(key),
    },
  });
  return { values: stored };
});
const send = vi.hoisted(() => vi.fn());
vi.mock('../online/api.ts', () => ({
  sendGame: send,
  errorCode: (error: unknown) => (error instanceof Error ? error.message : 'unavailable'),
}));

import { useGame } from './store.ts';

const format = { type: 'game', variant: 'portes' } as const;
const game = () => useGame.getState();
const waiting = () => values.get('game-reports');
const reports = () => send.mock.calls.map(([, report]) => report as ReportGame);
/** Rolls until the match has begun. */
const open = () => {
  while (game().game?.phase === 'opening') game().roll();
};

/** A server that takes everything. */
const taken = new Map<string, number>();
const accept = (id: string, { from, actions }: ReportGame) => {
  const count = taken.get(id) ?? 0;
  if (from === count) taken.set(id, count + actions.length);
  return Promise.resolve({ count: taken.get(id) ?? 0 });
};

beforeEach(async () => {
  vi.useFakeTimers();
  send.mockReset().mockImplementation(accept);
  game().leave();
  await vi.runAllTimersAsync();
  send.mockClear();
});

describe('matches against the computer', () => {
  it('are reported as they go on, each action once', async () => {
    game().start(format, DEFAULT_CONFIG, 2);
    await vi.runAllTimersAsync();
    expect(send).not.toHaveBeenCalled();
    open();
    await vi.runAllTimersAsync();
    game().roll();
    await vi.runAllTimersAsync();
    expect(reports().flatMap(({ actions }) => actions)).toEqual(game().game?.actions);
    expect(reports().at(-1)).toMatchObject({ level: 2, left: false });
    expect(waiting()).toBeUndefined();
  });

  it('are reported when they are given up, but not when they are saved', async () => {
    game().start(format, DEFAULT_CONFIG, 2);
    open();
    game().saveForLater();
    await vi.runAllTimersAsync();
    expect(reports().map(({ left }) => left)).toEqual([false]);
    game().start(format, DEFAULT_CONFIG, 2);
    open();
    game().leave();
    await vi.runAllTimersAsync();
    expect(reports().at(-1)?.left).toBe(true);
  });

  it('wait in the browser until the server can be reached', async () => {
    send.mockRejectedValue(new Error('unavailable'));
    game().start(format, DEFAULT_CONFIG, 2);
    open();
    await vi.advanceTimersByTimeAsync(5000);
    expect(send).toHaveBeenCalledOnce();
    expect(waiting()).toBeDefined();
    send.mockImplementation(accept);
    await vi.advanceTimersByTimeAsync(40_000);
    expect(reports().at(-1)?.actions).toEqual(game().game?.actions);
    expect(waiting()).toBeUndefined();
  });

  it('are not sent again when the server refuses them', async () => {
    send.mockRejectedValue(new Error('invalid'));
    game().start(format, DEFAULT_CONFIG, 2);
    open();
    await vi.runAllTimersAsync();
    game().roll();
    await vi.runAllTimersAsync();
    expect(send).toHaveBeenCalledOnce();
    expect(waiting()).toBeUndefined();
  });

  it('are the only ones that leave the browser', async () => {
    game().start(format, DEFAULT_CONFIG);
    open();
    game().leave();
    await vi.runAllTimersAsync();
    expect(send).not.toHaveBeenCalled();
    expect(waiting()).toBeUndefined();
  });
});
