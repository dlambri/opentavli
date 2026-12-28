import { describe, expect, it } from 'vitest';
import { NEW_RATING, updateRating } from '../src/ratings/glicko2.ts';

const rated = (value: number, deviation: number) => ({ value, deviation, volatility: 0.06 });

describe('Glicko-2', () => {
  it("gives the result of Glickman's published example", () => {
    const after = updateRating(
      rated(1500, 200),
      [
        { opponent: rated(1400, 30), score: 1 },
        { opponent: rated(1550, 100), score: 0 },
        { opponent: rated(1700, 300), score: 0 },
      ],
      1,
    );
    expect(after.value).toBeCloseTo(1464.05, 1);
    expect(after.deviation).toBeCloseTo(151.52, 1);
    expect(after.volatility).toBeCloseTo(0.05999, 4);
  });

  it('treats both sides of a match alike', () => {
    const winner = updateRating(NEW_RATING, [{ opponent: NEW_RATING, score: 1 }], 0);
    const loser = updateRating(NEW_RATING, [{ opponent: NEW_RATING, score: 0 }], 0);
    expect(winner.value - 1500).toBeCloseTo(1500 - loser.value, 6);
    expect(winner.value).toBeGreaterThan(1600);
    const drawn = updateRating(NEW_RATING, [{ opponent: NEW_RATING, score: 0.5 }], 0);
    expect(drawn.value).toBeCloseTo(1500, 6);
    expect(drawn.deviation).toBeLessThan(350);
  });

  it('is less certain after a long break, but never less than about a new player', () => {
    const outcome = [{ opponent: rated(1500, 60), score: 1 }];
    const soon = updateRating(rated(1500, 60), outcome, 0);
    const late = updateRating(rated(1500, 60), outcome, 73);
    const veryLate = updateRating(rated(1500, 60), outcome, 1e9);
    expect(late.value).toBeGreaterThan(soon.value);
    expect(veryLate.deviation).toBeLessThanOrEqual(350);
  });

  it('stays finite and movable over thousands of matches', () => {
    let player = NEW_RATING;
    for (let i = 0; i < 5000; i++) {
      player = updateRating(player, [{ opponent: rated(1500, 45), score: i % 3 === 0 ? 0 : 1 }], 0);
    }
    expect(player.deviation).toBe(45);
    // Two wins out of three are worth about 120 points.
    expect(player.value).toBeGreaterThan(1580);
    expect(player.value).toBeLessThan(1660);
  });
});
