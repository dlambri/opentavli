/** Someone in a tournament who waits for a match. */
export interface Waiting {
  id: string;
  points: number;
  rating: number;
  lastOpponent: string | null;
  waitedMs: number;
}

/** After this time, the last opponent is better than no opponent. */
export const REMATCH_AFTER_MS = 20_000;

type Pairs = [string, string][];

/**
 * Pairs people with similar points. Nobody meets the same opponent twice in a row unless there is
 * no one else for a while. With an odd number someone is left over: the one who came last, unless
 * others can only play if someone else is left out.
 */
export function pairUp(waiting: readonly Waiting[]): Pairs {
  if (waiting.length % 2 === 0) return pairEven(waiting);
  let best: Pairs = [];
  for (const left of [...waiting].sort((a, b) => a.waitedMs - b.waitedMs)) {
    const pairs = pairEven(waiting.filter((player) => player !== left));
    if (pairs.length > best.length) best = pairs;
    if (best.length === (waiting.length - 1) / 2) break;
  }
  return best;
}

function pairEven(waiting: readonly Waiting[]): Pairs {
  let players = [...waiting].sort((a, b) => b.points - a.points || b.rating - a.rating);
  const pairs: Pairs = [];
  for (;;) {
    const [first, ...others] = players;
    const [other] = others;
    if (!first || !other) return pairs;
    const metLast = (a: Waiting, b: Waiting) => a.lastOpponent === b.id && b.lastOpponent === a.id;
    const partner = others.find((candidate) => !metLast(first, candidate));
    if (partner) {
      pairs.push([first.id, partner.id]);
      players = others.filter((player) => player !== partner);
      continue;
    }
    // Only two are left, and they have just met. They can change places with the pair before them.
    const above = pairs.pop();
    if (above) pairs.push([above[0], first.id], [above[1], other.id]);
    else if (Math.min(first.waitedMs, other.waitedMs) >= REMATCH_AFTER_MS) {
      pairs.push([first.id, other.id]);
    }
    return pairs;
  }
}
