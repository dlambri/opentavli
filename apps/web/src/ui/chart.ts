/** A range of round numbers around the values, and the lines to draw in it. */
export function chartScale(values: readonly number[]): {
  min: number;
  max: number;
  ticks: number[];
} {
  const low = Math.min(...values);
  const high = Math.max(...values);
  const step = [10, 20, 50, 100, 200, 500, 1000].find((s) => (high - low) / s <= 3) ?? 2000;
  const min = Math.floor(low / step) * step;
  const max = Math.max(min + step, Math.ceil(high / step) * step);
  const ticks = Array.from({ length: (max - min) / step + 1 }, (_, i) => min + i * step);
  return { min, max, ticks };
}
