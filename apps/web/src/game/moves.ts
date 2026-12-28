import { legalNextSteps, type Dice, type GameState, type Step, type Turn } from '@opentavli/rules';

/** The last point is 0 for bearing off. */
export type Destinations = ReadonlyMap<number, Turn>;

/**
 * Where the checker on `from` can go now, using one die or several in a row. Each destination
 * maps to the shortest way there, and to the smallest die that bears the checker off.
 */
export function destinations(
  state: GameState,
  dice: Dice,
  partial: Turn,
  from: number,
): Destinations {
  const found = new Map<number, Turn>();
  let paths: Step[][] = [[]];
  while (paths.length > 0) {
    const longer: Step[][] = [];
    for (const path of paths) {
      const at = path.at(-1)?.to ?? from;
      const steps = legalNextSteps(state, dice, [...partial, ...path])
        .filter((step) => step.from === at)
        .sort((a, b) => a.die - b.die);
      for (const step of steps) {
        if (found.has(step.to)) continue;
        const extended = [...path, step];
        found.set(step.to, extended);
        if (step.to > 0) longer.push(extended);
      }
    }
    paths = longer;
  }
  return found;
}

/** The dice of a roll in display order, each marked as used or not. */
export function diceUsage(dice: Dice, partial: Turn): { value: number; used: boolean }[] {
  const spent = partial.map((step) => step.die);
  const all = dice[0] === dice[1] ? [...dice, ...dice] : [...dice];
  return all.map((value) => {
    const index = spent.indexOf(value);
    if (index >= 0) spent.splice(index, 1);
    return { value, used: index >= 0 };
  });
}
