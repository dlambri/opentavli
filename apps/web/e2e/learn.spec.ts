import { expect, type Page } from '@playwright/test';
import { LESSONS } from '../src/learn/lessons.ts';
import { loadPuzzles } from '../src/learn/puzzles.ts';
import { applyTurn, legalTurns, parseTurn, VARIANTS, type Turn } from '@opentavli/rules';
import { expectAccessible, newGuest, primary, test } from './play.ts';

/** Plays steps of White on a board seen from White. */
async function play(page: Page, steps: Turn): Promise<void> {
  const place = (point: number) => (point === 25 ? 'bar' : point === 0 ? 'trayBottom' : point);
  for (const { from, to } of steps) {
    await page.locator(`[data-place="${place(from)}"]`).click();
    await page.locator(`[data-place="${place(to)}"]`).click();
  }
}

for (const variant of VARIANTS) {
  test(`goes through the ${variant} lesson and solves every task`, async ({ browser }) => {
    test.setTimeout(90_000);
    const greek = variant === 'plakoto';
    const page = await newGuest(browser, greek ? { locale: 'el', theme: 'dark' } : {});
    await page.goto('/');
    await page.getByRole('link', { name: greek ? 'Μάθε' : 'Learn', exact: true }).click();
    await page.locator(`a[href="/learn/${variant}"]`).click();
    for (const [i, { state, task, texts }] of LESSONS[variant].entries()) {
      const { title, done } = texts[greek ? 'el' : 'en'];
      await expect(page.getByRole('heading', { name: title })).toBeVisible();
      if (task && done !== undefined) {
        const right = legalTurns(state, task.dice).find((turn) =>
          task.goal(applyTurn(state, task.dice, turn), turn),
        );
        await play(page, right ?? []);
        await page.getByRole('button', { name: greek ? 'Επιβεβαίωση' : 'Confirm' }).click();
        await expect(page.getByRole('status')).toContainText(done);
      }
      if (i < 3) await expectAccessible(page);
      await primary(page).click();
    }
    await expect(page.getByText(greek ? 'Ολοκληρώθηκε' : 'Finished')).toBeVisible();
    await page.reload();
    await expect(page.getByText(greek ? 'Ολοκληρώθηκε' : 'Finished')).toBeVisible();
    await expectAccessible(page);
  });
}

test('explains a wrong turn in a lesson and stays there after a refresh', async ({ browser }) => {
  const page = await newGuest(browser);
  await page.goto('/learn/portes#2');
  await play(page, [{ from: 13, to: 10, die: 3 }]);
  await page.getByRole('button', { name: 'Undo' }).click();
  await play(page, [
    { from: 13, to: 10, die: 3 },
    { from: 10, to: 9, die: 1 },
  ]);
  await page.getByRole('button', { name: 'Confirm' }).click();
  await expect(page.getByRole('status')).toContainText('not the one that is asked for');
  await page.getByRole('button', { name: 'Try again' }).click();
  await page.getByRole('button', { name: 'Skip' }).click();
  await expect(page.getByRole('heading', { name: 'Blocked points' })).toBeFocused();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Blocked points' })).toBeVisible();
  await page.goto('/learn');
  await expect(page.getByText('2 of 9 steps done')).toBeVisible();
  await page.getByRole('link', { name: 'Continue: Portes' }).click();
  await expect(page.getByRole('heading', { name: 'Blocked points' })).toBeVisible();
});

test('solves a puzzle, gets one wrong, and keeps the score', async ({ browser }) => {
  const puzzles = await loadPuzzles();
  const [first, second] = puzzles;
  if (!first || !second) throw new Error('No puzzles');
  const page = await newGuest(browser);
  await page.goto('/puzzles');
  await expect(page.getByRole('status')).toContainText('Find the best turn.');
  await expectAccessible(page);

  // The board is seen from the player to move, so both colors play in the same way.
  await play(page, parseTurn(first.solution));
  await page.getByRole('button', { name: 'Confirm' }).click();
  await expect(page.getByRole('status')).toHaveText('Right! This is the best turn.');
  await expect(page.getByText(`Solved at the first try: 1 of ${puzzles.length}`)).toBeVisible();
  await page.getByRole('button', { name: 'Next puzzle' }).click();
  await expect(page).toHaveURL(new RegExp(`#${second.id}$`));

  await expect(page.locator('[data-source]').first()).toBeVisible();
  await page.evaluate(async () => {
    // Moves the last checker that can move, again and again.
    const pause = () => new Promise((resolve) => setTimeout(resolve, 20));
    for (let i = 0; i < 4; i++) {
      [...document.querySelectorAll<HTMLButtonElement>('[data-source]')].at(-1)?.click();
      await pause();
      document.querySelector<HTMLButtonElement>('[data-target]')?.click();
      await pause();
    }
  });
  await page.getByRole('button', { name: 'Confirm' }).click();
  await expect(page.getByRole('status')).toContainText('There is a better turn. Lost');
  await page.getByRole('button', { name: 'Show the solution' }).click();
  await expect(page.getByRole('status')).toContainText('The best turn is');
  await expectAccessible(page);
  await page.reload();
  await expect(page.getByText(`Solved at the first try: 1 of ${puzzles.length}`)).toBeVisible();

  await page.getByLabel('Game').selectOption('fevga');
  await page.getByLabel('Difficulty').selectOption('hard');
  await expect(page).toHaveURL(/#fevga-\d+$/);
  await page.getByRole('button', { name: 'Show the solution' }).click();
  await page.getByRole('link', { name: 'Analyse this position' }).click();
  await expect(page.getByRole('list', { name: 'Best turns' })).toBeVisible();
});

test('sets up a position, analyses it and plays on', async ({ browser }) => {
  const page = await newGuest(browser);
  await page.goto('/learn');
  await page.getByRole('link', { name: 'Open the editor' }).click();
  await page.getByLabel('Game').selectOption('plakoto');
  await page.getByRole('button', { name: 'Clear the board' }).click();
  const status = page.getByRole('status').first();
  await expect(status).toHaveText('The board needs at least one checker.');
  const point = (n: number) => page.locator(`[data-place="${n}"]`);
  for (const n of [24, 18, 15, 6, 6]) await point(n).click();
  await page.getByLabel('Add Black').check();
  await point(12).click();
  await point(1).click();
  await expect(status).toContainText('White 5, Black 2');
  await point(24).focus();
  await page.keyboard.press('Enter');
  await expect(point(24)).toHaveAccessibleName(/1 White, pinned/);
  await page.getByLabel('Remove a checker').check();
  await point(24).click();
  await expect(point(24)).toHaveAccessibleName('Point 24: 1 White');
  await expectAccessible(page);
  await page.reload();
  await expect(status).toContainText('White 5, Black 2');

  await page.getByRole('link', { name: 'Analyse this position' }).click();
  await expect(status).toContainText('points per game');
  await page.getByLabel('Die 1').selectOption('6');
  await page.getByLabel('Die 2').selectOption('3');
  await expect(page.getByRole('list', { name: 'Best turns' })).toBeVisible();
  await play(page, [
    { from: 18, to: 12, die: 6 },
    { from: 15, to: 12, die: 3 },
  ]);
  await page.getByRole('button', { name: 'Play this turn' }).click();
  await expect(status).toContainText('Black to roll');
  await page.goBack();
  await expect(page.getByLabel('Die 1')).toHaveValue('6');
  await page.getByRole('link', { name: 'Change this position' }).click();
  await expect(status).toContainText('White 5, Black 2');

  await page.getByLabel('Game').selectOption('portes');
  await page.getByLabel('Add White').check();
  await point(6).click();
  await expect(status).toHaveText('All 15 checkers of White are on the board.');
});
