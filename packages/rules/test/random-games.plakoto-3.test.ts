import { expect, it } from 'vitest';
import { playRandomGames } from './random-games.ts';

// Four files make up 10,000 games, so that they run in parallel.
it('plays 2,500 random plakoto games, part 3 of 4', { timeout: 600_000 }, () => {
  expect(() => {
    playRandomGames('plakoto', 2500, 3);
  }).not.toThrow();
});
