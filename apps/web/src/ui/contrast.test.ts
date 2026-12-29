import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Automatic checks of pages do not look at drawings, so the colors of the boards are checked here.
const css = readFileSync(new URL('../styles.css', import.meta.url), 'utf8');

function colorsOf(selector: string): Map<string, string> {
  const start = css.indexOf(`${selector} {`);
  const block = css.slice(start, css.indexOf('}', start));
  return new Map(
    [...block.matchAll(/--([\w-]+): (#[0-9a-f]{6});/g)].map(([, name = '', color = '']) => [
      name,
      color,
    ]),
  );
}

function luminance(color: string): number {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((i) => {
    const part = Number.parseInt(color.slice(i, i + 2), 16) / 255;
    return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** The contrast of two colors as WCAG defines it, from 1 to 21. */
function contrast(a: string, b: string): number {
  const [light = 0, dark = 0] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

const olive = colorsOf(':root');
const boards = {
  olive,
  walnut: new Map([...olive, ...colorsOf(":root[data-board='walnut']")]),
  aegean: new Map([...olive, ...colorsOf(":root[data-board='aegean']")]),
  contrast: new Map([...olive, ...colorsOf(":root[data-board='contrast']")]),
};

describe.each(Object.entries(boards))('the %s board', (_name, colors) => {
  const between = (a: string, b: string): number => {
    const [first, second] = [colors.get(a), colors.get(b)];
    if (!first || !second) throw new Error(`Unknown color ${a} or ${b}`);
    return contrast(first, second);
  };

  it('shows checkers on every ground by their body or their edge', () => {
    for (const ground of ['field', 'odd', 'even', 'frame']) {
      const white = Math.max(between('white', ground), between('white-edge', ground));
      const black = Math.max(between('black', ground), between('black-mark', ground));
      expect(white, `white on ${ground}`).toBeGreaterThanOrEqual(3);
      expect(black, `black on ${ground}`).toBeGreaterThanOrEqual(3);
    }
  });

  it('tells the players, the points and the marks apart', () => {
    expect(between('white', 'black')).toBeGreaterThanOrEqual(7);
    expect(between('white-mark', 'white')).toBeGreaterThanOrEqual(3);
    expect(between('black-mark', 'black')).toBeGreaterThanOrEqual(3);
    expect(between('point-edge', 'field')).toBeGreaterThanOrEqual(3);
    expect(between('highlight', 'field')).toBeGreaterThanOrEqual(3);
    // Its light edge shows it on the frame.
    expect(between('frame-text', 'highlight')).toBeGreaterThanOrEqual(3);
    expect(between('frame-text', 'frame')).toBeGreaterThanOrEqual(3);
    expect(between('last', 'field')).toBeGreaterThanOrEqual(3);
  });

  it('has readable numbers', () => {
    expect(between('frame-text', 'frame')).toBeGreaterThanOrEqual(4.5);
  });
});

it('keeps the shine of the walnut board readable', () => {
  const color = (name: string): string => boards.walnut.get(name) ?? '';
  expect(contrast(color('white'), color('black-light'))).toBeGreaterThanOrEqual(4.5);
  expect(contrast(color('white-mark'), color('white-light'))).toBeGreaterThanOrEqual(3);
  expect(contrast(color('black-mark'), color('black-light'))).toBeGreaterThanOrEqual(3);
  expect(contrast(color('frame-text'), color('frame-light'))).toBeGreaterThanOrEqual(4.5);
  // The trays are dark, and the light edges show the checkers in them.
  expect(contrast(color('frame-text'), color('tray'))).toBeGreaterThanOrEqual(4.5);
  expect(contrast(color('black-mark'), color('tray'))).toBeGreaterThanOrEqual(3);
  expect(contrast(color('frame-light'), color('black-mark'))).toBeGreaterThanOrEqual(3);
});
