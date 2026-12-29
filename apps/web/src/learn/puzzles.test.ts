import { applyTurn, decode, encode, legalTurns, parseTurn, VARIANTS } from '@opentavli/rules';
import { describe, expect, it } from 'vitest';
import { DIFFICULTIES, loadPuzzles, nextPuzzle, puzzleOfDay, type Puzzle } from './puzzles.ts';

const puzzles = await loadPuzzles();

describe('the puzzles', () => {
  it('exist for every game and difficulty', () => {
    for (const variant of VARIANTS) {
      for (const difficulty of DIFFICULTIES) {
        const some = puzzles.filter((p) => p.variant === variant && p.difficulty === difficulty);
        expect(some.length, `${variant} ${difficulty}`).toBeGreaterThanOrEqual(10);
      }
    }
    expect(new Set(puzzles.map(({ id }) => id)).size).toBe(puzzles.length);
    expect(new Set(puzzles.map((p) => `${p.position}/${p.dice.join('')}`)).size).toBe(
      puzzles.length,
    );
  });

  it('have a legal solution and a real choice', () => {
    for (const { id, variant, position, dice, solution } of puzzles) {
      const state = decode(position);
      expect(state.variant, id).toBe(variant);
      const turns = legalTurns(state, dice);
      expect(turns.length, id).toBeGreaterThan(3);
      const reached = encode(applyTurn(state, dice, parseTurn(solution)));
      expect(
        turns.some((turn) => encode(applyTurn(state, dice, turn)) === reached),
        id,
      ).toBe(true);
    }
  });
});

describe('nextPuzzle', () => {
  const make = (
    id: string,
    variant: Puzzle['variant'],
    difficulty: Puzzle['difficulty'],
  ): Puzzle => ({
    id,
    variant,
    difficulty,
    position: '',
    dice: [1, 1],
    solution: '',
  });
  const list = [
    make('a', 'portes', 'easy'),
    make('b', 'fevga', 'easy'),
    make('c', 'portes', 'hard'),
    make('d', 'portes', 'easy'),
  ];
  const any = { variant: 'all', difficulty: 'all' } as const;
  const next = (
    filter: Parameters<typeof nextPuzzle>[1],
    answered: string[],
    from: string | null,
  ) => nextPuzzle(list, filter, new Set(answered), from)?.id;

  it('goes on to the next one without an answer, and starts again at the end', () => {
    expect(next(any, [], null)).toBe('a');
    expect(next(any, ['b'], 'a')).toBe('c');
    expect(next(any, ['b'], 'd')).toBe('a');
  });

  it('keeps to the filter', () => {
    expect(next({ variant: 'portes', difficulty: 'all' }, ['a'], 'a')).toBe('c');
    expect(next({ variant: 'portes', difficulty: 'easy' }, [], 'a')).toBe('d');
    expect(next({ variant: 'plakoto', difficulty: 'all' }, [], 'a')).toBeUndefined();
  });

  it('repeats puzzles when all have an answer', () => {
    expect(next(any, ['a', 'b', 'c', 'd'], 'a')).toBe('b');
  });
});

it('has another puzzle every day, and begins again after the last', async () => {
  const puzzles = await loadPuzzles();
  const day = 24 * 60 * 60 * 1000;
  const start = Date.UTC(2027, 0, 1);
  const ids = puzzles.map((_, i) => puzzleOfDay(puzzles, start + i * day)?.id);
  expect(new Set(ids).size).toBe(puzzles.length);
  expect(puzzleOfDay(puzzles, start + day - 1)?.id).toBe(ids[0]);
  expect(puzzleOfDay(puzzles, start + puzzles.length * day)?.id).toBe(ids[0]);
});
