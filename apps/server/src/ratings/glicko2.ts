/** Glicko-2 as described by Mark Glickman, on the usual scale around 1500. */
export interface Glicko {
  value: number;
  deviation: number;
  volatility: number;
}

export const NEW_RATING: Glicko = { value: 1500, deviation: 350, volatility: 0.06 };

const SCALE = 173.7178;
/** How strongly the volatility may change. */
const TAU = 0.5;
const PRECISION = 0.000001;
/** Ratings are updated after every match, so without a limit an active player's would freeze. */
const MIN_DEVIATION = 45;

export interface Outcome {
  opponent: Glicko;
  /** 1 for a win, 0.5 for a draw, 0 for a loss. */
  score: number;
}

/** The new volatility, by the Illinois method of the original description. */
function newVolatility(sigma: number, phi: number, v: number, delta: number): number {
  const a = Math.log(sigma ** 2);
  const f = (x: number): number => {
    const e = Math.exp(x);
    const d = phi ** 2 + v + e;
    return (e * (delta ** 2 - d)) / (2 * d ** 2) - (x - a) / TAU ** 2;
  };
  let low = a;
  let high: number;
  if (delta ** 2 > phi ** 2 + v) high = Math.log(delta ** 2 - phi ** 2 - v);
  else {
    let k = 1;
    while (f(a - k * TAU) < 0) k++;
    high = a - k * TAU;
  }
  let fLow = f(low);
  let fHigh = f(high);
  while (Math.abs(high - low) > PRECISION) {
    const next = low + ((low - high) * fLow) / (fHigh - fLow);
    const fNext = f(next);
    if (fNext * fHigh <= 0) {
      low = high;
      fLow = fHigh;
    } else fLow /= 2;
    high = next;
    fHigh = fNext;
  }
  return Math.exp(low / 2);
}

/**
 * The rating after some results. `periods` is the time since the last update in rating periods.
 * The longer it is, the less certain the old rating has become.
 */
export function updateRating(player: Glicko, outcomes: readonly Outcome[], periods: number) {
  const mu = (player.value - 1500) / SCALE;
  const phi = player.deviation / SCALE;
  let information = 0;
  let surprise = 0;
  for (const { opponent, score } of outcomes) {
    const g = 1 / Math.sqrt(1 + (3 * (opponent.deviation / SCALE) ** 2) / Math.PI ** 2);
    const expected = 1 / (1 + Math.exp(-g * (mu - (opponent.value - 1500) / SCALE)));
    information += g ** 2 * expected * (1 - expected);
    surprise += g * (score - expected);
  }
  const v = 1 / information;
  const volatility = newVolatility(player.volatility, phi, v, v * surprise);
  const before = Math.min(
    NEW_RATING.deviation / SCALE,
    Math.sqrt(phi ** 2 + volatility ** 2 * periods),
  );
  const after = 1 / Math.sqrt(1 / before ** 2 + information);
  return {
    value: 1500 + SCALE * (mu + after ** 2 * surprise),
    deviation: Math.max(MIN_DEVIATION, SCALE * after),
    volatility,
  };
}
