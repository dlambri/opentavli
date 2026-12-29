import { opponentPoint, type Player, type Variant } from '@opentavli/rules';

/**
 * Places are named from the viewer, who sits at the bottom: 1-24 are the viewer's own points
 * (1 at the bottom right, 24 at the top right), and the bar and the trays have names.
 */
export type Place = number | 'bar' | 'trayTop' | 'trayBottom';

export const WIDTH = 700;
export const HEIGHT = 580;
export const COLUMN = 50;
export const BAR_WIDTH = 44;
export const TRAY_WIDTH = 56;
export const EDGE = 24;
export const RADIUS = 22;
const HALF_BOARD = 6 * COLUMN;

const range = (from: number, to: number): number[] => {
  const direction = from <= to ? 1 : -1;
  return Array.from({ length: Math.abs(to - from) + 1 }, (_, i) => from + i * direction);
};

/** The rows of the board from left to right, as the arrow keys walk through them. */
export const ROWS: readonly (readonly Place[])[] = [
  [...range(13, 18), 'bar', ...range(19, 24), 'trayTop'],
  [...range(12, 7), 'bar', ...range(6, 1), 'trayBottom'],
];
export const PLACES: readonly Place[] = [...new Set(ROWS.flat())];

export const isTop = (point: number): boolean => point > 12;

/** The left edge of a column: 0-5, 6 for the bar, 7-12, and 13 for the trays. */
const columnLeft = (column: number): number => {
  if (column < 6) return column * COLUMN;
  if (column === 6) return HALF_BOARD;
  if (column < 13) return HALF_BOARD + BAR_WIDTH + (column - 7) * COLUMN;
  return 2 * HALF_BOARD + BAR_WIDTH;
};

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

export function placeBox(place: Place): Box {
  const row = ROWS.findIndex((places) => places.includes(place));
  const column = ROWS[row]?.indexOf(place) ?? 0;
  const width = column === 6 ? BAR_WIDTH : column === 13 ? TRAY_WIDTH : COLUMN;
  const x = columnLeft(column);
  if (place === 'bar') return { x, y: 0, width, height: HEIGHT };
  return { x, y: row === 0 ? 0 : HEIGHT / 2, width, height: HEIGHT / 2 };
}

export const centerX = (place: Place): number => {
  const { x, width } = placeBox(place);
  return x + width / 2;
};

/** The middle of checker `i` of a pile of `n` that grows from an edge. Tall piles overlap. */
export function checkerY(top: boolean, i: number, n: number): number {
  const spacing = Math.min(2 * RADIUS, (4 * 2 * RADIUS) / Math.max(n - 1, 1));
  const offset = EDGE + RADIUS + i * spacing;
  return top ? offset : HEIGHT - offset;
}

export function placeAt(x: number, y: number): Place | null {
  return (
    PLACES.find((place) => {
      const box = placeBox(place);
      return x >= box.x && x < box.x + box.width && y >= box.y && y < box.y + box.height;
    }) ?? null
  );
}

/** Converts between a place and a player's own point: 25 is the bar and 0 is off. */
export function toPoint(variant: Variant, viewer: Player, player: Player, place: Place): number {
  if (place === 'bar') return 25;
  if (typeof place === 'string') return 0;
  return player === viewer ? place : opponentPoint(variant, place);
}

export function toPlace(variant: Variant, viewer: Player, player: Player, point: number): Place {
  if (point === 25) return 'bar';
  if (point === 0) return player === viewer ? 'trayBottom' : 'trayTop';
  return player === viewer ? point : opponentPoint(variant, point);
}

export function movePlace(from: Place, key: string): Place | null {
  const row = ROWS.findIndex((places) => places.includes(from));
  const column = ROWS[row]?.indexOf(from) ?? 0;
  switch (key) {
    case 'ArrowLeft':
      return ROWS[row]?.[Math.max(column - 1, 0)] ?? null;
    case 'ArrowRight':
      return ROWS[row]?.[Math.min(column + 1, 13)] ?? null;
    case 'ArrowUp':
      return ROWS[0]?.[column] ?? null;
    case 'ArrowDown':
      return ROWS[1]?.[column] ?? null;
    default:
      return null;
  }
}
