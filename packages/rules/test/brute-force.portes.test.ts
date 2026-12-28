import { expect, it } from 'vitest';
import { compareWithBruteForce } from './compare.ts';

it('agrees with the brute-force generator on random portes positions', { timeout: 300_000 }, () => {
  expect(() => {
    compareWithBruteForce('portes', 1500, 20261228);
  }).not.toThrow();
});
