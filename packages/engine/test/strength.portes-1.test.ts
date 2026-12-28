import { it } from 'vitest';
import { beatRandomPlayer } from './strength.ts';

it('beats a random player in 250 games of portes, part 1 of 4', { timeout: 900_000 }, () => {
  beatRandomPlayer('portes', 1);
});
