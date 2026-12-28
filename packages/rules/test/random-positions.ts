import {
  applyTurn,
  initialState,
  legalTurns,
  opponentPoint,
  result,
  validateState,
  type GameState,
  type Variant,
} from '../src/index.ts';
import { pick, randomConfig, randomInt, rollDice, type Random } from './helpers.ts';

/** A position reached by random play from the start. */
export function playedPosition(variant: Variant, random: Random): GameState {
  let state = initialState(variant, randomConfig(random), randomInt(random, 2) === 0 ? 0 : 1);
  for (let turns = randomInt(random, 90); turns > 0; turns--) {
    const dice = rollDice(random);
    const next = applyTurn(state, dice, pick(random, legalTurns(state, dice)));
    if (result(next)) break;
    state = next;
  }
  return state;
}

/** A Fevga position with a full stack behind five or six points of a prime. */
export function stackedPosition(random: Random): GameState {
  for (;;) {
    const turn = random() < 0.5 ? 0 : 1;
    const stack = 7 + randomInt(random, 18);
    const own = Array<number>(26).fill(0);
    const opp = Array<number>(26).fill(0);
    opp[stack] = 15;
    const gap = randomInt(random, 12); // Below 6, one point of the prime is missing.
    const spots = [1, 2, 3, 4, 5, 6]
      .filter((_, i) => i !== gap)
      .map((distance) => opponentPoint('fevga', stack - distance));
    while (spots.length < 15) spots.push(1 + randomInt(random, 24));
    for (const spot of spots) own[spot] = (own[spot] ?? 0) + 1;
    const state: GameState = {
      variant: 'fevga',
      config: randomConfig(random),
      turn,
      points: turn === 0 ? [own, opp] : [opp, own],
      pinned: [[], []],
    };
    if (own[opponentPoint('fevga', stack)] === 0) {
      validateState(state);
      return state;
    }
  }
}

/** Checkers scattered at random, to reach formations that random play rarely does. */
export function scatteredPosition(variant: Variant, random: Random): GameState {
  for (;;) {
    const points: [number[], number[]] = [Array<number>(26).fill(0), Array<number>(26).fill(0)];
    const pinned: [number[], number[]] = [[], []];
    for (const player of [0, 1] as const) {
      const own = points[player];
      const opp = points[player === 0 ? 1 : 0];
      const reach = pick(random, [6, 6, 12, 24, 24]);
      const spread = 1 + randomInt(random, 12);
      const spots = Array.from({ length: spread }, () => 1 + randomInt(random, reach));
      if (random() < 0.4) spots.push(24);
      if (variant === 'portes' && random() < 0.3) spots.push(25);
      for (let checker = 0; checker < 15; checker++) {
        const point = random() < 0.1 ? 0 : pick(random, spots);
        const theirs = opponentPoint(variant, point);
        const free = point === 0 || point === 25 || !opp[theirs];
        // In Plakoto a lone opposing checker may be pinned, or may pin a lone one of ours.
        const canPin = variant === 'plakoto' && opp[theirs] === 1 && !free;
        const target = free || canPin ? point : 0;
        own[target] = (own[target] ?? 0) + 1;
      }
    }
    if (variant === 'plakoto') {
      for (let point = 24; point >= 1; point--) {
        const theirs = opponentPoint(variant, point);
        const ours = points[0][point] ?? 0;
        const opposing = points[1][theirs] ?? 0;
        if (!ours || !opposing) continue;
        const weArePinned = ours === 1 && (opposing > 1 || random() < 0.5);
        if (weArePinned) pinned[0].push(point);
        else pinned[1].push(theirs);
      }
      pinned[1].sort((a, b) => b - a);
    }
    const state: GameState = {
      variant,
      config: randomConfig(random),
      turn: random() < 0.5 ? 0 : 1,
      points,
      pinned,
    };
    try {
      validateState(state);
    } catch {
      continue;
    }
    if (!result(state)) return state;
  }
}
