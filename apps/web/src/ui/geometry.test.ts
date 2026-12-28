import { VARIANTS } from '@opentavli/rules';
import { describe, expect, it } from 'vitest';
import { movePlace, placeAt, placeBox, PLACES, toPlace, toPoint } from './geometry.ts';

describe('board geometry', () => {
  it('has 24 points, a bar and two trays, each found at its own center', () => {
    expect(PLACES).toHaveLength(27);
    for (const place of PLACES) {
      const { x, y, width, height } = placeBox(place);
      expect(placeAt(x + width / 2, y + height / 2)).toBe(place);
    }
    expect(placeAt(-1, 5)).toBeNull();
  });

  it('converts between places and the points of either player', () => {
    for (const variant of VARIANTS) {
      for (const player of [0, 1] as const) {
        for (let point = 0; point <= 25; point++) {
          const place = toPlace(variant, 0, player, point);
          expect(toPoint(variant, 0, player, place)).toBe(point);
        }
      }
    }
    // The opposing start is straight across in Portes and diagonally opposite in Fevga.
    expect(toPlace('portes', 0, 1, 24)).toBe(1);
    expect(toPlace('fevga', 0, 1, 24)).toBe(12);
  });

  it('moves with the arrow keys and stops at the edges', () => {
    expect(movePlace(24, 'ArrowRight')).toBe('trayTop');
    expect(movePlace('trayTop', 'ArrowRight')).toBe('trayTop');
    expect(movePlace(18, 'ArrowRight')).toBe('bar');
    expect(movePlace('bar', 'ArrowLeft')).toBe(18);
    expect(movePlace(24, 'ArrowDown')).toBe(1);
    expect(movePlace(24, 'a')).toBeNull();
  });
});
