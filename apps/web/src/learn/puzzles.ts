import type { Dice, Variant } from '@opentavli/rules';

export const DIFFICULTIES = ['easy', 'medium', 'hard'] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];

/** A roll for which one turn is clearly the best. Made by packages/engine/tools/puzzles.ts. */
export interface Puzzle {
  id: string;
  variant: Variant;
  position: string;
  dice: Dice;
  /** The best turn, in the notation of the rules package. */
  solution: string;
  difficulty: Difficulty;
}

/** Loads the puzzles, which are files of their own. The three games take turns. */
export async function loadPuzzles(): Promise<readonly Puzzle[]> {
  const lists = await Promise.all([
    import('./puzzles/portes.ts'),
    import('./puzzles/plakoto.ts'),
    import('./puzzles/fevga.ts'),
  ]);
  const longest = Math.max(...lists.map(({ PUZZLES }) => PUZZLES.length));
  return Array.from({ length: longest }, (_, i) =>
    lists.flatMap(({ PUZZLES }) => PUZZLES[i] ?? []),
  ).flat();
}

export interface PuzzleFilter {
  variant: Variant | 'all';
  difficulty: Difficulty | 'all';
}

export const matches = (puzzle: Puzzle, { variant, difficulty }: PuzzleFilter): boolean =>
  (variant === 'all' || puzzle.variant === variant) &&
  (difficulty === 'all' || puzzle.difficulty === difficulty);

/** The next puzzle after `current` without an answer, or simply the next one when all have one. */
export function nextPuzzle(
  puzzles: readonly Puzzle[],
  filter: PuzzleFilter,
  answered: ReadonlySet<string>,
  current: string | null,
): Puzzle | null {
  const at = puzzles.findIndex(({ id }) => id === current);
  const ahead = [...puzzles.slice(at + 1), ...puzzles.slice(0, at + 1)].filter((puzzle) =>
    matches(puzzle, filter),
  );
  return ahead.find(({ id }) => !answered.has(id) && id !== current) ?? ahead[0] ?? null;
}

const DAY_MS = 24 * 60 * 60 * 1000;
/** Another one every day, by the time of Greenwich. After the last comes the first. */
export const puzzleOfDay = (puzzles: readonly Puzzle[], now: number): Puzzle | undefined =>
  puzzles[Math.floor(now / DAY_MS) % puzzles.length];
