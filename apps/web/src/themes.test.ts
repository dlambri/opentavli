import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { THEMES } from './settings.ts';

const styles = readFileSync(new URL('./styles.css', import.meta.url), 'utf8');
const FILLED = THEMES.filter((theme) => !['auto', 'light', 'dark'].includes(theme));

const luminance = (color: string): number => {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((start) => {
    const part = parseInt(color.slice(start, start + 2), 16) / 255;
    return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string): number => {
  const [low = 0, high = 0] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (high + 0.05) / (low + 0.05);
};

describe.each(FILLED)('the theme %s', (theme) => {
  const block = new RegExp(`data-theme='${theme}'\\] \\{([^}]*)\\}`).exec(styles)?.[1] ?? '';
  const color = (name: string): string =>
    new RegExp(`--${name}: (#[0-9a-f]{6});`).exec(block)?.[1] ?? '';

  it('has buttons that stand out from the background', () => {
    for (const button of ['button', 'accent']) {
      expect([button, contrast(color(button), color('background')) >= 4.5]).toEqual([button, true]);
    }
  });

  it('has texts that are easy to read', () => {
    expect(contrast(color('on-button'), color('button'))).toBeGreaterThanOrEqual(4.5);
    for (const text of ['text', 'muted', 'accent']) {
      for (const behind of ['background', 'surface']) {
        const enough = contrast(color(text), color(behind)) >= 4.5;
        expect([text, behind, enough]).toEqual([text, behind, true]);
      }
    }
  });
});
