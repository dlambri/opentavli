import { opponentPoint, type Player, type Variant } from '@opentavli/rules';

/**
 * Places are named from the viewer, who sits at the bottom: 1-24 are the viewer's own points
 * (1 at the bottom right, 24 at the top right), and the bar and the trays have names.
 */
export type Place = number | 'bar' | 'trayTop' | 'trayBottom';

/** The sizes of a board, in units of the drawing. */
export interface Layout {
  width: number;
  height: number;
  /** The width of a point. */
  column: number;
  barWidth: number;
  trayWidth: number;
  /** The part of the frame above and below the points. */
  edge: number;
  /** The radius of a checker. */
  radius: number;
  pointLength: number;
  /** How far the last checker of a tall pile can be from the first one. */
  pile: number;
}

export const NORMAL: Layout = {
  width: 700,
  height: 580,
  column: 50,
  barWidth: 44,
  trayWidth: 56,
  edge: 24,
  radius: 22,
  pointLength: 236,
  pile: 4 * 2 * 22,
};

const WIDE_HEIGHT = 480;
const MAX_WIDE_RADIUS = 28;
/** The free part in the middle of a wide board, above and below the center. */
const WIDE_GAP = 20;

/**
 * A board that fills an area of this shape. Its checkers are as large as its points allow, and
 * those of a tall pile overlap more than on the normal board.
 */
export function wideLayout(aspect: number): Layout {
  const { trayWidth, edge } = NORMAL;
  const barWidth = 2 * MAX_WIDE_RADIUS + 4;
  const width = WIDE_HEIGHT * aspect;
  const column = (width - barWidth - trayWidth) / 12;
  const radius = Math.min(column / 2 - 2, MAX_WIDE_RADIUS);
  const length = WIDE_HEIGHT / 2 - edge - WIDE_GAP;
  return {
    width,
    height: WIDE_HEIGHT,
    column,
    barWidth,
    trayWidth,
    edge,
    radius,
    pointLength: length,
    pile: length - 2 * radius,
  };
}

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
const columnLeft = (index: number, { column, barWidth }: Layout): number => {
  if (index <= 6) return index * column;
  return 6 * column + barWidth + (index - 7) * column;
};

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

export function placeBox(place: Place, layout = NORMAL): Box {
  const { height } = layout;
  const row = ROWS.findIndex((places) => places.includes(place));
  const column = ROWS[row]?.indexOf(place) ?? 0;
  const width = column === 6 ? layout.barWidth : column === 13 ? layout.trayWidth : layout.column;
  const x = columnLeft(column, layout);
  if (place === 'bar') return { x, y: 0, width, height };
  return { x, y: row === 0 ? 0 : height / 2, width, height: height / 2 };
}

export const centerX = (place: Place, layout = NORMAL): number => {
  const { x, width } = placeBox(place, layout);
  return x + width / 2;
};

/** The middle of checker `i` of a pile of `n` that grows from an edge. Tall piles overlap. */
export function checkerY(top: boolean, i: number, n: number, layout = NORMAL): number {
  const { height, edge, radius, pile } = layout;
  const spacing = Math.min(2 * radius, pile / Math.max(n - 1, 1));
  const offset = edge + radius + i * spacing;
  return top ? offset : height - offset;
}

export function placeAt(x: number, y: number, layout = NORMAL): Place | null {
  return (
    PLACES.find((place) => {
      const box = placeBox(place, layout);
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
