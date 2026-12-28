import { expect, type Page } from '@playwright/test';

/** Makes the browser's dice repeatable, so that a failing test can be repeated. */
export async function seedDice(page: Page, seed: number): Promise<void> {
  await page.addInitScript((initial) => {
    let a = initial;
    crypto.getRandomValues = (array) => {
      const bytes = array as unknown as Uint8Array;
      for (let i = 0; i < bytes.length; i++) {
        a = (a + 0x6d2b79f5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        bytes[i] = (t ^ (t >>> 14)) & 255;
      }
      return array;
    };
  }, seed);
}

export async function startMatch(page: Page, options: string[], start = 'Start'): Promise<void> {
  await page.goto('/');
  for (const option of options) await page.getByLabel(option, { exact: true }).check();
  await page.getByRole('button', { name: start, exact: true }).click();
  await expect(page.locator('.board')).toBeVisible();
}

export const primary = (page: Page) => page.locator('.controls .primary');

/**
 * Plays by clicking buttons inside the page, which is much faster than one call per click. It
 * presses the main button when it can, and otherwise moves some checker that may move. It stops
 * when the main button has one of the texts in `until`.
 */
export async function playByClicking(page: Page, until: string[]): Promise<void> {
  const problem = await page.evaluate(async (stop) => {
    const settled = () => new Promise((resolve) => setTimeout(resolve, 0));
    const button = () => document.querySelector<HTMLButtonElement>('.controls .primary');
    for (let i = 0; i < 20_000; i++) {
      const main = button();
      if (main && stop.includes(main.textContent)) return null;
      if (main?.getAttribute('aria-disabled') === 'false') main.click();
      else {
        const sources = document.querySelectorAll<HTMLButtonElement>('[data-source]');
        const source = sources[i % sources.length];
        if (!source) return 'No checker can move, but the turn is not complete';
        source.click();
        await settled();
        const targets = document.querySelectorAll<HTMLButtonElement>('[data-target]');
        const target = targets[i % targets.length];
        if (!target) return 'The checker has nowhere to go';
        target.click();
      }
      await settled();
    }
    return 'The game did not end';
  }, until);
  expect(problem).toBeNull();
}
