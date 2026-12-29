import { AxeBuilder } from '@axe-core/playwright';
import {
  test as base,
  expect,
  type Browser,
  type BrowserContext,
  type Page,
} from '@playwright/test';

const guests = new Set<BrowserContext>();

/** Closes the browsers of the guests after each test. Their pages would go on running otherwise. */
export const test = base.extend<{ goodbye: undefined }>({
  goodbye: [
    // Playwright wants a pattern here, even without a fixture to use.
    // eslint-disable-next-line no-empty-pattern
    async ({}, use) => {
      await use(undefined);
      await Promise.all([...guests].map((context) => context.close()));
      guests.clear();
    },
    { auto: true },
  ],
});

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
  await page.goto('/new');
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

/** Starts a match against the computer. */
export async function startBotMatch(page: Page, options: string[]): Promise<void> {
  await page.goto('/new');
  await page.getByLabel('Against the computer').check();
  for (const option of options) await page.getByLabel(option, { exact: true }).check();
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await expect(page.locator('.board')).toBeVisible();
}

/** Plays the person's turns until the game ends or the person has moved often enough. */
export async function playAgainstBot(page: Page, turns: number): Promise<void> {
  const problem = await page.evaluate(async (wanted) => {
    const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
    let confirmed = 0;
    for (const end = Date.now() + 200_000; Date.now() < end; await pause(5)) {
      const main = document.querySelector<HTMLButtonElement>('.controls .primary');
      const text = main?.textContent ?? '';
      if (['New match', 'Next game'].includes(text)) return null;
      if (main?.getAttribute('aria-disabled') === 'false') {
        if (text === 'Confirm' || text === 'Pass') confirmed++;
        main.click();
        if (confirmed >= wanted) return null;
        continue;
      }
      document.querySelector<HTMLButtonElement>('[data-source]')?.click();
      await pause(0);
      document.querySelector<HTMLButtonElement>('[data-target]')?.click();
    }
    return 'The game did not end';
  }, turns);
  expect(problem).toBeNull();
}

export async function expectAccessible(page: Page): Promise<void> {
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(violations).toEqual([]);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBe(0);
}

/** A guest in a browser of their own, with separate cookies and storage. */
export async function newGuest(browser: Browser, settings: object = {}): Promise<Page> {
  const context = await browser.newContext();
  guests.add(context);
  await context.addInitScript((saved) => {
    localStorage.setItem('settings', JSON.stringify({ locale: 'en', ...saved }));
  }, settings);
  const page = await context.newPage();
  page.on('pageerror', (error) => {
    throw error;
  });
  return page;
}
