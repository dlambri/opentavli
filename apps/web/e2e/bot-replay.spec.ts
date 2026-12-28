import { expect, test, type Page } from '@playwright/test';
import { expectAccessible, newGuest, playByClicking, primary, seedDice } from './play.ts';

test.beforeEach(({ page }) => {
  page.on('pageerror', (error) => {
    throw error;
  });
});

/** Starts a match against the computer. */
async function startBotMatch(page: Page, options: string[]): Promise<void> {
  await page.goto('/');
  await page.getByLabel('Against the computer').check();
  for (const option of options) await page.getByLabel(option, { exact: true }).check();
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await expect(page.locator('.board')).toBeVisible();
}

/** Plays the person's turns until the game ends or the person has moved often enough. */
async function playAgainstBot(page: Page, turns: number): Promise<void> {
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

const turnList = (page: Page) => page.locator('.turns button');

for (const variant of ['Portes', 'Plakoto', 'Fevga']) {
  test(`plays a full game of ${variant} against the computer and analyses it`, async ({ page }) => {
    test.setTimeout(240_000);
    await seedDice(page, 11);
    await startBotMatch(page, [variant, 'Single game', 'Strongest']);
    await expect(page.locator('.scoreboard')).toContainText('Computer (Strongest)');
    await playAgainstBot(page, Infinity);
    await expect(primary(page)).toHaveText('New match');

    await page.getByRole('link', { name: 'Replay and analysis' }).click();
    await expect(page.getByRole('status').first()).toHaveText('Start position');
    await page.getByRole('button', { name: 'Analyse this game' }).click();
    await expect(page.locator('progress')).toBeVisible();
    await expect(page.locator('.summary')).toBeVisible({ timeout: 60_000 });
    await expect(page.locator('.summary')).toContainText('Luck, in points');
    await turnList(page).nth(4).click();
    await expect(page.locator('.analysis')).toContainText('Luck of the roll');
    await expectAccessible(page);
  });
}

test('restores a match against the computer after a refresh, and answers resignations', async ({
  page,
}) => {
  test.setTimeout(60_000);
  await seedDice(page, 5);
  await startBotMatch(page, ['Portes', '3 points', 'Easy']);
  await playAgainstBot(page, 2);
  await page.reload();
  await expect(page.locator('.scoreboard')).toContainText('Computer (Easy)');
  await playAgainstBot(page, 1);
  await expectAccessible(page);

  const resign = page.getByRole('button', { name: 'Resign' });
  await resign.click();
  await page.getByRole('button', { name: /^The game, for 1 point/ }).click();
  // Early in a game, 1 point now is better than the chance of 2.
  await expect(page.getByRole('status')).toContainText('White resigned. Black wins 1 point.');
  await primary(page).click();
  await expect(resign).toBeVisible();
  await resign.click();
  await page.getByRole('button', { name: 'The whole match' }).click();
  await expect(primary(page)).toHaveText('New match');
  await page.getByRole('link', { name: 'Replay and analysis' }).click();
  const games = page.getByRole('combobox', { name: 'Game' });
  await expect(games.getByRole('option')).toHaveText(['1. Portes, 0-0', '2. Portes, 0-1']);
  await games.selectOption('1');
  await expect(page.getByRole('status').first()).toContainText('Black wins the match.');
});

test('goes through a match with the keyboard and shares a position', async ({ browser }) => {
  test.setTimeout(120_000);
  const page = await newGuest(browser, { theme: 'dark' });
  await seedDice(page, 7);
  await page.goto('/replay');
  await expect(page.getByRole('alert')).toHaveText('There is no finished match to replay.');
  await page.goto('/');
  await page.getByLabel('Plakoto', { exact: true }).check();
  await page.getByLabel('Single game').check();
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await playByClicking(page, ['New match']);
  const end = await page.getByRole('status').textContent();
  await page.getByRole('link', { name: 'Replay and analysis' }).click();

  const status = page.getByRole('status').first();
  await expect(status).toHaveText('Start position');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await expect(status).toContainText(/^Turn 2 of/);
  await expect(turnList(page).nth(1)).toHaveAttribute('aria-current', 'true');
  await page.keyboard.press('ArrowLeft');
  await expect(status).toContainText(/^Turn 1 of/);
  await page.keyboard.press('End');
  await expect(status).toContainText((end ?? '').split('. ').at(-1) ?? '');
  await page.keyboard.press('Home');
  await page.getByRole('button', { name: 'Forward' }).click();
  await expect(status).toContainText(/^Turn 1 of/);

  await page.getByRole('link', { name: 'Open this position' }).click();
  await expect(page.getByRole('status').first()).toContainText('points per game');
  await page.getByLabel('Die 1').selectOption('6');
  await page.getByLabel('Die 2').selectOption('5');
  const options = page.getByRole('list', { name: 'Best turns' }).getByRole('button');
  await expect(options.first()).toBeVisible();
  await options.first().click();
  await expect(options.first()).toHaveAttribute('aria-pressed', 'true');
  await expectAccessible(page);
  const link = await page.getByLabel('Link to this position').inputValue();
  expect(link).toMatch(/\/position#1\.plakoto\.\S+\/65$/);

  const visitor = await newGuest(browser, { locale: 'el' });
  await visitor.goto(link);
  await expect(visitor.getByRole('list', { name: 'Καλύτερες κινήσεις' })).toBeVisible();
  await expectAccessible(visitor);
  await visitor.goto('/position#nonsense');
  await expect(visitor.getByRole('alert')).toBeVisible();
});

test('two guests replay their finished match, and others can too', async ({ browser }) => {
  const [host, guest] = [await newGuest(browser), await newGuest(browser)];
  await host.goto('/');
  await host.getByLabel(/^Online, by sending/).check();
  await host.getByRole('button', { name: 'Create link' }).click();
  const link = await host.getByLabel('Link to the match').inputValue();
  await guest.goto(link);
  await guest.getByRole('button', { name: 'Join match' }).click();
  await expect(host.locator('.board')).toBeVisible();
  const visitor = await newGuest(browser);
  await visitor.goto(`${link}/replay`);
  await expect(visitor.getByRole('alert')).toHaveText('There is no finished match to replay.');
  await guest.getByRole('button', { name: 'Resign' }).click();
  await guest.getByRole('button', { name: 'The whole match' }).click();
  await host.getByRole('link', { name: 'Replay and analysis' }).click();
  await expect(host.getByRole('status').first()).toContainText('White wins the match.');
  await expectAccessible(host);
  await visitor.reload();
  await expect(visitor.locator('.scoreboard')).toContainText('Guest');
});
