import {
  applyTurn,
  decode,
  DEFAULT_CONFIG,
  encode,
  initialState,
  legalOutcomes,
  legalTurns,
  result,
  VARIANTS,
  type Dice,
  type GameState,
  type Variant,
} from '@opentavli/rules';
import { describe, expect, it } from 'vitest';
import { featuresOf, FEATURES } from '../src/features.ts';
import {
  acceptsResignation,
  analyseTurn,
  answer,
  bestTurns,
  chooseTurn,
  Engine,
  EVALUATORS,
  LEVELS,
  ROLLS,
  summarise,
  type EngineRequest,
} from '../src/index.ts';
import { seededRandom } from '../tools/random.ts';

const SEARCH = { depth: 1, candidates: 5 };

/** Positions from random games, in which every variant gets into strange situations. */
function somePositions(variant: Variant, count: number, seed: number): [GameState, Dice][] {
  const random = seededRandom(seed);
  const die = () => Math.floor(random() * 6) + 1;
  const found: [GameState, Dice][] = [];
  while (found.length < count) {
    let state = initialState(variant, DEFAULT_CONFIG, random() < 0.5 ? 0 : 1);
    while (!result(state) && found.length < count) {
      const dice: Dice = [die(), die()];
      if (random() < 0.1) found.push([state, dice]);
      const outcomes = legalOutcomes(state, dice);
      const next = outcomes[Math.floor(random() * outcomes.length)];
      if (!next) throw new Error('No outcome');
      state = next.state;
    }
  }
  return found;
}

/** The same position with the players exchanged. */
const mirrored = (state: GameState): GameState => ({
  ...state,
  turn: state.turn === 0 ? 1 : 0,
  points: [state.points[1], state.points[0]],
  pinned: [state.pinned[1], state.pinned[0]],
});

it('knows all rolls and their probabilities', () => {
  expect(ROLLS).toHaveLength(21);
  expect(ROLLS.reduce((sum, { probability }) => sum + probability, 0)).toBeCloseTo(1);
});

describe.each(VARIANTS)('in %s', { timeout: 60_000 }, (variant) => {
  const positions = somePositions(variant, 60, 5);
  const engine = new Engine();

  it('has one weight for every feature', () => {
    const [[state] = [initialState(variant, DEFAULT_CONFIG, 0)]] = positions;
    expect(featuresOf(state)).toHaveLength(FEATURES[variant].length);
  });

  it('judges both players alike and stays in range', () => {
    for (const [state] of positions) {
      const value = EVALUATORS[variant].evaluate(state);
      expect(Math.abs(value)).toBeLessThanOrEqual(2);
      expect(EVALUATORS[variant].evaluate(mirrored(state))).toBe(value);
      expect(engine.value(state, 0, 1)).toBeCloseTo(-engine.value(state, 1, 1), 10);
    }
  });

  it('ranks every distinct legal turn once, the best first', () => {
    for (const [state, dice] of positions) {
      const ranked = engine.rank(state, dice, SEARCH);
      const ends = ranked.map((turn) => encode(applyTurn(state, dice, turn.steps)));
      const legal = legalTurns(state, dice).map((steps) => encode(applyTurn(state, dice, steps)));
      expect([...ends].sort()).toEqual(legal.sort());
      expect(ranked.map((turn) => encode(turn.state))).toEqual(ends);
      const searched = ranked.filter((turn) => turn.searched).map((turn) => turn.equity);
      expect(searched).toEqual([...searched].sort((a, b) => b - a));
      expect(searched).toHaveLength(Math.min(ranked.length, SEARCH.candidates));
    }
  });

  it('looks ahead exactly as the plain definition says', () => {
    const { evaluate } = EVALUATORS[variant];
    const plain = (state: GameState): number =>
      ROLLS.reduce((sum, { dice, probability }) => {
        const values = legalOutcomes(state, dice).map((outcome) => {
          const end = result(outcome.state);
          if (!end) return -evaluate(outcome.state);
          return end.type === 'draw' ? 0 : end.winner === state.turn ? end.points : -end.points;
        });
        return sum + probability * Math.max(...values);
      }, 0);
    for (const [state] of positions.slice(0, 20)) {
      expect(new Engine().value(state, state.turn, 1)).toBeCloseTo(plain(state), 10);
    }
  });

  it('plays legal and plausible turns on every level', () => {
    const random = seededRandom(3);
    for (const [state, dice] of positions) {
      const [best] = engine.rank(state, dice, { depth: 0, candidates: 1 });
      for (const level of LEVELS) {
        const steps = chooseTurn(engine, state, dice, level, random);
        const after = applyTurn(state, dice, steps);
        const loss = (best?.equity ?? 0) - engine.value(after, state.turn, 0);
        if (level < 5) expect(loss).toBeLessThanOrEqual([0.8, 0.4, 0.2, 0][level - 1] ?? 0);
      }
    }
  });

  it('finds no fault in its own best turn, and measures the loss of others', () => {
    for (const [state, dice] of positions.slice(0, 25)) {
      const ranked = bestTurns(engine, state, dice);
      const good = analyseTurn(engine, { before: state, dice, steps: ranked[0]?.steps ?? [] });
      expect(good.loss).toBe(0);
      expect(['good', 'forced']).toContain(good.verdict);
      expect(good.options.filter((option) => option.played)).toHaveLength(1);
      const all = engine.rank(state, dice, { depth: 0, candidates: 1 });
      const worst = all.at(-1);
      if (!worst || all.length < 2) continue;
      const bad = analyseTurn(engine, { before: state, dice, steps: worst.steps });
      expect(bad.loss).toBeGreaterThanOrEqual(0);
      expect(bad.options.filter((option) => option.played)).toHaveLength(1);
      expect(bad.verdict === 'good').toBe(bad.loss < 0.05);
    }
  });

  it('measures luck so that it is zero on average', () => {
    for (const [state] of positions.slice(0, 4)) {
      const luck = ROLLS.reduce((sum, { dice, probability }) => {
        const [steps = []] = legalTurns(state, dice);
        return sum + probability * analyseTurn(engine, { before: state, dice, steps }).luck;
      }, 0);
      expect(luck).toBeCloseTo(0, 10);
    }
  });
});

describe('obvious decisions', () => {
  const engine = new Engine();
  const play = (position: string, dice: Dice) => {
    const state = decode(position);
    return applyTurn(
      state,
      dice,
      chooseTurn(engine, state, dice, 5, () => 0),
    );
  };

  it('bears off the last checkers', () => {
    const after = play('1.portes.21c2.22a1.0-0.1.hbqp', [2, 1]);
    expect(after.points[0][0]).toBeGreaterThanOrEqual(13);
  });

  it('wins at once by pinning the mother', () => {
    // Black's mother stands alone on White's 1-point, and White has left the start.
    const after = play('1.plakoto.12n6a4.a15n7.0-0.1.hbqp', [3, 1]);
    expect(result(after)).toMatchObject({ winner: 0, reason: 'mana' });
  });

  it('takes 1 point when 2 are unlikely, and plays on when they are certain', () => {
    const even = initialState('portes', DEFAULT_CONFIG, 0);
    expect(acceptsResignation(engine, even, 1)).toBe(true);
    // White has one checker left, and Black has borne off nothing.
    const won = decode('1.portes.23a.18o5.0-0.1.hbqp');
    expect(acceptsResignation(engine, won, 0)).toBe(false);
  });
});

describe('requests', () => {
  const state = initialState('fevga', DEFAULT_CONFIG, 0);
  const ask = (request: EngineRequest) => answer(new Engine(), request, () => 0.5);

  it('are answered with plain data', async () => {
    const dice: Dice = [6, 3];
    const chosen = await ask({ id: 1, task: 'choose', input: { state, dice, level: 5 } });
    expect(chosen).toEqual({ id: 1, output: legalTurns(state, dice)[0] });
    const best = await ask({ id: 2, task: 'best', input: { state, dice } });
    expect(structuredClone(best)).toEqual(best);
  });

  it('that make no sense get an error', async () => {
    const input = { state, dice: [7, 1] as const };
    expect(await ask({ id: 3, task: 'best', input })).toMatchObject({
      id: 3,
      error: expect.stringContaining('Dice') as string,
    });
  });
});

it('sums up a game for each player', () => {
  const turn = { player: 0 as const, luck: 0.1, options: [] };
  const summary = summarise(
    [
      { ...turn, verdict: 'forced', loss: 0 },
      { ...turn, verdict: 'good', loss: 0.02 },
      { ...turn, verdict: 'blunder', loss: 0.3 },
      { ...turn, player: 1, verdict: 'mistake', loss: 0.1 },
    ],
    0,
  );
  expect(summary.decisions).toBe(2);
  expect(summary.loss).toBeCloseTo(0.32);
  expect(summary.averageLoss).toBeCloseTo(0.16);
  expect(summary.luck).toBeCloseTo(0.3);
  expect(summary.verdicts).toMatchObject({ forced: 1, good: 1, blunder: 1, mistake: 0 });
});
