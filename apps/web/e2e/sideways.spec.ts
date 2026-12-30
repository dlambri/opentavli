import { expect, type Page } from '@playwright/test';
import {
  expectAccessible,
  newGuest,
  playAgainstBot,
  primary,
  startBotMatch,
  test,
} from './play.ts';

/** A phone held sideways, with the bars of the browser. */
const SIZES = [
  { width: 667, height: 320 },
  { width: 915, height: 412 },
];

test.beforeEach(({ isMobile }) => {
  test.skip(!isMobile, 'Only touch screens have this view');
});

const boardBox = async (page: Page) =>
  (await page.locator('.board').boundingBox()) ?? { x: 0, y: 0, width: 0, height: 0 };

for (const size of SIZES) {
  test(`the board fills a phone of ${size.width} pixels held sideways`, async ({ browser }) => {
    const page = await newGuest(browser);
    await startBotMatch(page, ['Portes', 'Single game', 'Easy']);
    const upright = await page.locator('.checker .body').first().boundingBox();
    await page.setViewportSize(size);
    await expect(page.getByRole('banner')).toBeHidden();
    await expect.poll(async () => (await boardBox(page)).height).toBe(size.height);
    const { x, y, width } = await boardBox(page);
    expect([x, y]).toEqual([0, 0]);
    expect(width).toBeGreaterThan(size.width * 0.75);
    const checker = await page.locator('.checker .body').first().boundingBox();
    expect(checker?.width).toBeGreaterThan((upright?.width ?? 0) * 1.3);

    // Everything for playing is on the screen, and each point is where it is drawn.
    await expect(primary(page)).toBeInViewport({ ratio: 1 });
    await expect(page.getByRole('button', { name: 'Undo' })).toBeInViewport({ ratio: 1 });
    await expectAccessible(page);
    await primary(page).click();
    await expect(page.locator('.dice .die')).toHaveCount(2);
    await playAgainstBot(page, 2);
    for (const die of await page.locator('.dice .die').all()) {
      await expect(die).toBeInViewport({ ratio: 1 });
    }
    await expectAccessible(page);
  });
}

test('a touch at the right edge opens everything else', async ({ browser }) => {
  const page = await newGuest(browser, { theme: 'dark' });
  await startBotMatch(page, ['Fevga', 'Single game', 'Easy']);
  await page.setViewportSize({ width: 780, height: 360 });
  const flip = page.getByRole('button', { name: 'Flip board' });
  await expect(flip).toHaveCount(0);
  await page.touchscreen.tap(775, 180);
  await expect(flip).toBeVisible();
  await expect(page.getByRole('region', { name: 'Score' })).toContainText('Computer (Easy)');
  await expect(page.getByRole('button', { name: 'Close' })).toBeFocused();
  await expectAccessible(page);
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Close' }).click();

  // A touch beside the panel closes it.
  await page.touchscreen.tap(100, 180);
  await expect(flip).toHaveCount(0);
  const edge = page.getByRole('button', { name: 'Score, chat and more' });
  await expect(edge).toBeFocused();
  await edge.press('Enter');
  await page.keyboard.press('Escape');
  await expect(edge).toBeFocused();
  await edge.click();
  await page.getByRole('link', { name: 'Start page' }).click();
  await expect(page.getByRole('heading', { name: 'New match' })).toBeVisible();
  await expect(page.getByRole('banner')).toBeVisible();
});

test('a puzzle has its board beside the text on a phone held sideways', async ({ browser }) => {
  const page = await newGuest(browser);
  await page.setViewportSize({ width: 780, height: 360 });
  await page.goto('/puzzles');
  await expect(page.locator('.board')).toBeInViewport({ ratio: 1 });
  await expect(page.locator('.scoreboard')).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole('link', { name: 'OpenTavli: Start page' })).toBeInViewport();
  await expectAccessible(page);
});
