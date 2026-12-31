import { AxeBuilder } from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { playByClicking, primary, seedDice, startMatch } from './play.ts';

test.beforeEach(async ({ page }) => {
  await seedDice(page, 7);
  page.on('pageerror', (error) => {
    throw error;
  });
});

const status = (page: Page) => page.getByRole('status');
const place = (page: Page, name: number | string) => page.locator(`[data-place="${name}"]`);

async function rollUntilTurn(page: Page): Promise<void> {
  while ((await primary(page).textContent()) === 'Roll to start') await primary(page).click();
  await primary(page).click();
  await expect(status(page)).toContainText('rolled');
}

test('plays a full tavli match with the pointer', async ({ page }) => {
  test.setTimeout(120_000);
  await startMatch(page, ['3 points']);
  const seen: (string | null)[] = [];
  for (let game = 1; ; game++) {
    seen.push(await page.locator('.scoreboard h2').textContent());
    await playByClicking(page, ['Next game', 'New match']);
    if ((await primary(page).textContent()) === 'New match') break;
    await primary(page).click();
  }
  await expect(status(page)).toContainText(/wins the match/);
  expect(seen[0]).toContain('Portes');
  expect(seen[1]).toContain('Plakoto');
});

for (const [name, english] of [
  ['Πόρτες', 'portes'],
  ['Πλακωτό', 'plakoto'],
  ['Φεύγα', 'fevga'],
] as const) {
  test(`plays a full game of ${english} in Greek`, async ({ page }) => {
    test.setTimeout(60_000);
    await page.addInitScript(() => {
      localStorage.setItem('settings', '{"locale":"el"}');
    });
    await startMatch(page, [name, 'Μία παρτίδα'], 'Έναρξη');
    await playByClicking(page, ['Νέος αγώνας']);
    await expect(status(page)).toContainText(/κερδίζουν|ισόπαλη/);
  });
}

test('plays a full game with the keyboard only', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Phones are played by touch');
  test.setTimeout(120_000);
  await page.goto('/new');
  await page.getByLabel('Tavli: Portes, Plakoto and Fevga in turn').focus();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await expect(page.getByLabel('Plakoto', { exact: true })).toBeChecked();
  await page.getByLabel('5 points').focus();
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowUp');
  await expect(page.getByLabel('Single game')).toBeChecked();
  await page.keyboard.press('Enter');
  await expect(primary(page)).toBeFocused();
  // The board comes just before the undo and main buttons.
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Shift+Tab');
  await expect(place(page, 24)).toBeFocused();

  /** The arrow keys that lead from the focused place to the first with the given mark. */
  const route = (mark: 'source' | 'target') =>
    page.evaluate((name) => {
      const goal = document.querySelector(`[data-${name}]`)?.getBoundingClientRect();
      const from = document.activeElement?.getBoundingClientRect();
      if (!goal || !from) return null;
      const places = [...document.querySelectorAll('[data-place]')];
      const middle = (box: DOMRect) => box.left + box.width / 2;
      const columns = [
        ...new Set(places.map((p) => Math.round(middle(p.getBoundingClientRect())))),
      ];
      columns.sort((x, y) => x - y);
      const column = (box: DOMRect) => columns.indexOf(Math.round(middle(box)));
      const sideways = column(goal) - column(from);
      const keys = Array<string>(Math.abs(sideways)).fill(
        sideways > 0 ? 'ArrowRight' : 'ArrowLeft',
      );
      // The bar spans both rows and leads back to the top one, so change rows at the end.
      if (goal.height < 1.5 * from.height || from.height > 1.5 * goal.height) {
        keys.push(
          goal.top > (places[0]?.getBoundingClientRect().top ?? 0) + 5 ? 'ArrowDown' : 'ArrowUp',
        );
      }
      return keys;
    }, mark);

  for (let i = 0; ; i++) {
    expect(i).toBeLessThan(2000);
    if ((await primary(page).textContent()) === 'New match') break;
    if ((await primary(page).getAttribute('aria-disabled')) === 'false') {
      await page.keyboard.press('r');
      continue;
    }
    for (const mark of ['source', 'target'] as const) {
      const keys = await route(mark);
      if (!keys) throw new Error(`Nothing is marked as a ${mark}`);
      for (const key of keys) await page.keyboard.press(key);
      await page.keyboard.press('Enter');
    }
  }
  await expect(status(page)).toContainText(/wins|draw/);
});

test('moves by dragging, undoes, and survives a refresh', async ({ page, isMobile }) => {
  test.skip(isMobile, 'The mouse is a desktop input. Taps are tested separately.');
  await startMatch(page, ['Portes']);
  await rollUntilTurn(page);
  const source = page.locator('[data-source]').first();
  const from = await source.getAttribute('data-place');
  const box = await source.boundingBox();
  if (!box) throw new Error('The point is not visible');
  const before = await source.getAttribute('aria-label');
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + 60, box.y + 60, { steps: 4 });
  await expect(page.locator('.dragged')).toBeVisible();
  const target = await page.locator('[data-target]').first().boundingBox();
  if (!target) throw new Error('There is no destination');
  await page.mouse.move(target.x + target.width / 2, target.y + target.height / 2, { steps: 4 });
  await page.mouse.up();
  await expect(page.locator('.dragged')).toHaveCount(0);
  await expect(page.locator('.die.used').first()).toBeVisible();
  const moved = await status(page).textContent();

  await page.reload();
  await expect(status(page)).toHaveText(moved ?? '');

  const undo = page.getByRole('button', { name: 'Undo' });
  while ((await undo.getAttribute('aria-disabled')) === 'false') await undo.click();
  await expect(page.locator('.die.used')).toHaveCount(0);
  await expect(place(page, from ?? '')).toHaveAttribute('aria-label', before ?? '');
});

test('moves with taps on a phone and fits the screen', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'Needs a touch screen');
  await startMatch(page, ['Fevga']);
  await rollUntilTurn(page);
  await page.locator('[data-source]').first().tap();
  await page.locator('[data-target]').first().tap();
  await expect(page.locator('.die.used').first()).toBeVisible();
  // The board and the main button are on screen together, and every point can be tapped.
  await page.evaluate(() => {
    window.scrollTo(0, 0);
  });
  await expect(page.locator('.board')).toBeInViewport({ ratio: 1 });
  await expect(primary(page)).toBeInViewport({ ratio: 1 });
  const point = await place(page, 24).boundingBox();
  expect(point?.width).toBeGreaterThanOrEqual(24);
});

test('flips the board and keeps the numbers of the player to move', async ({ page }) => {
  await startMatch(page, ['Portes']);
  await rollUntilTurn(page);
  const label = (await place(page, 24).getAttribute('aria-label'))?.split(',')[0];
  await page.getByRole('button', { name: 'Flip board' }).click();
  await expect(place(page, 1)).toHaveAttribute('aria-label', new RegExp(`^${label ?? '-'}`));
});

test('rolls and confirms automatically if asked to', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('settings', '{"locale":"en","autoRoll":true,"autoConfirm":true}');
  });
  await startMatch(page, ['Portes']);
  while ((await primary(page).textContent()) === 'Roll to start') await primary(page).click();
  const turns = page.locator('.moves li');
  await page.locator('summary', { hasText: 'Moves' }).click();
  await expect(async () => {
    if ((await page.locator('[data-source]').count()) > 0) {
      await page.locator('[data-source]').first().click();
      await page.locator('[data-target]').first().click();
    }
    expect(await turns.count()).toBeGreaterThanOrEqual(3);
  }).toPass({ timeout: 25_000 });
});

test('asks before leaving a match', async ({ page }) => {
  await startMatch(page, []);
  const leave = page.getByRole('button', { name: 'Leave match' });
  await leave.click();
  await page.keyboard.press('Escape');
  await expect(leave).toBeFocused();
  await leave.click();
  await page.getByRole('dialog').getByRole('button', { name: 'Leave match' }).click();
  await expect(page.getByRole('heading', { name: 'New match' })).toBeFocused();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'New match' })).toBeVisible();
});

test('remembers settings', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Settings' }).click();
  const settings = page.getByRole('dialog');
  await settings.getByLabel('Theme').selectOption('Dark');
  await settings.getByLabel('Board').selectOption('High contrast');
  await settings.getByLabel('Language').selectOption('el');
  await page.getByRole('button', { name: 'Κλείσιμο' }).click();
  await page.reload();
  const html = page.locator('html');
  await expect(html).toHaveAttribute('lang', 'el');
  await expect(html).toHaveAttribute('data-theme', 'dark');
  await expect(html).toHaveAttribute('data-board', 'contrast');
});

test('a colored background has filled buttons', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Settings' }).click();
  const settings = page.getByRole('dialog');
  await settings.getByLabel('Theme').selectOption('Sea');
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(197, 220, 233)');
  await page.getByRole('button', { name: 'Close' }).click();
  await expect(page.getByRole('button', { name: 'Settings' })).toHaveCSS(
    'background-color',
    'rgb(23, 80, 111)',
  );
});

test('draws the walnut board with its shine', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('dialog').getByLabel('Board').selectOption('Walnut');
  await page.getByRole('button', { name: 'Close' }).click();
  await startMatch(page, []);
  const checker = page.locator('.checker.player-0 .body').first();
  await expect(checker).toHaveCSS('fill', /shine-0/);
  await expect(page.locator('.board .diamond')).toHaveCount(2);
  await expect(page.locator('.checker .shadow')).toHaveCount(30);
});

for (const [theme, locales] of Object.entries({
  light: ['en', 'el'],
  dark: ['en', 'el'],
  sand: ['en'],
  sea: ['en'],
  olive: ['en'],
  night: ['en'],
})) {
  for (const locale of locales) {
    test(`has no accessibility errors or overflow (${theme}, ${locale})`, async ({ page }) => {
      await page.addInitScript(
        (settings) => {
          localStorage.setItem('settings', JSON.stringify(settings));
        },
        { theme, locale },
      );
      const check = async () => {
        const { violations } = await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
          .analyze();
        expect(violations).toEqual([]);
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        );
        expect(overflow).toBe(0);
      };
      await page.goto('/new');
      await page.locator('summary').click();
      await check();
      await page.locator('.setup .primary').click();
      await primary(page).click();
      for (const summary of await page.locator('summary').all()) await summary.click();
      await check();
      await page.locator('header button').click();
      await check();
    });
  }
}
