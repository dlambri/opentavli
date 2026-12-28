import { it } from 'vitest';
import { beatRandomPlayer } from './strength.ts';

it('beats a random player in 250 games of fevga, part 1 of 4', { timeout: 900_000 }, () => {
  beatRandomPlayer('fevga', 1);
});
