import { createPlay, DEFAULT_CONFIG } from '@opentavli/rules';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useGame } from './store.ts';
import { useSavedGames } from './saved-games.ts';

const values = new Map<string, string>();
let full = false;
vi.stubGlobal('localStorage', {
  getItem: (key: string) => values.get(key) ?? null,
  setItem: (key: string, value: string) => {
    if (full) throw new Error('No room');
    values.set(key, value);
  },
  removeItem: (key: string) => values.delete(key),
});

const format = { type: 'tavli', target: 3 } as const;
const game = () => useGame.getState();
const saved = () => useSavedGames.getState().saved;

beforeEach(() => {
  full = false;
  values.clear();
  useSavedGames.setState({ saved: [] });
  game().leave();
});

describe('matches that are put aside', () => {
  it('come back with their rolls, their steps and the level of the computer', () => {
    game().start(format, DEFAULT_CONFIG, 4);
    game().roll();
    const before = game().game;
    expect(game().saveForLater()).toBe(true);
    expect(game().game).toBeNull();
    expect(saved()).toHaveLength(1);
    game().openSaved(saved()[0]?.id ?? '');
    expect(game().game).toEqual(before);
    expect(game().bot).toBe(4);
    expect(saved()).toEqual([]);
  });

  it('change places with the current match', () => {
    game().start(format, DEFAULT_CONFIG, 2);
    game().saveForLater();
    game().start({ type: 'game', variant: 'fevga' }, DEFAULT_CONFIG);
    game().openSaved(saved()[0]?.id ?? '');
    expect(game().bot).toBe(2);
    expect(saved()).toHaveLength(1);
    game().openSaved(saved()[0]?.id ?? '');
    expect(game().bot).toBeUndefined();
    expect(game().game?.format).toEqual({ type: 'game', variant: 'fevga' });
  });

  it('are never lost when the browser has no room', () => {
    game().start(format, DEFAULT_CONFIG);
    full = true;
    expect(game().saveForLater()).toBe(false);
    expect(game().game).toEqual(createPlay(format, DEFAULT_CONFIG));
    expect(saved()).toEqual([]);
  });

  it('stay in the list when they are damaged', () => {
    const damaged = { id: 'a', savedAt: new Date().toISOString(), text: '{}' };
    values.set('saved-games', JSON.stringify([damaged]));
    game().openSaved('a');
    expect(game().game).toBeNull();
    expect(saved()).toEqual([damaged]);
  });
});
