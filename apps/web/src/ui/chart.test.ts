import { describe, expect, it } from 'vitest';
import { chartScale } from './chart.ts';

describe('chartScale', () => {
  it.each([
    [[1500, 1662], 1500, 1700],
    [[1338, 1500, 1420], 1300, 1500],
    [[1500, 1500], 1500, 1510],
    [[-200, 3100], -2000, 4000],
  ])('puts round numbers around %j', (values, min, max) => {
    const scale = chartScale(values);
    expect([scale.min, scale.max]).toEqual([min, max]);
    expect(scale.ticks.at(0)).toBe(min);
    expect(scale.ticks.at(-1)).toBe(max);
    expect(scale.ticks.length).toBeLessThanOrEqual(5);
  });
});
