import { AxeBuilder } from '@axe-core/playwright';
import { expect, test, type Browser, type Page } from '@playwright/test';
import { primary } from './play.ts';

const status = (page: Page) => page.getByRole('status');

async function expectAccessible(page: Page): Promise<void> {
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
async function newGuest(browser: Browser, settings: object = {}): Promise<Page> {
  const context = await browser.newContext();
  await context.addInitScript((saved) => {
    localStorage.setItem('settings', JSON.stringify({ locale: 'en', ...saved }));
  }, settings);
  const page = await context.newPage();
  page.on('pageerror', (error) => {
    throw error;
  });
  return page;
}

async function startOnline(
  host: Page,
  visitor: Page,
  options: (string | RegExp)[],
): Promise<string> {
  await host.goto('/');
  await host.getByLabel('Online, by sending a link').check();
  for (const option of options) await host.getByLabel(option, { exact: true }).check();
  await host.getByRole('button', { name: 'Create link' }).click();
  const link = await host.getByLabel('Link to the match').inputValue();
  await visitor.goto(link);
  await visitor.locator('.page .primary').click();
  for (const page of [host, visitor]) await expect(page.locator('.board')).toBeVisible();
  return link;
}

/** Plays this page's turns until the match ends, no faster than the server allows. */
async function autoplay(page: Page, maxTurns = Infinity): Promise<void> {
  const problem = await page.evaluate(async (limit) => {
    const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
    const deadline = Date.now() + 200_000;
    for (let turns = 0; turns < limit;) {
      if (Date.now() > deadline) return 'The match did not end';
      await wait(5);
      const main = document.querySelector<HTMLButtonElement>('.controls .primary');
      if (!main) continue;
      if (main.textContent.includes('ematch')) return null;
      // A turn without a legal move must pass by itself.
      if (main.textContent === 'Pass') continue;
      if (main.getAttribute('aria-disabled') === 'false') {
        if (main.textContent !== 'Roll dice') turns++;
        main.click();
        await wait(230);
        continue;
      }
      const source = document.querySelector<HTMLButtonElement>('[data-source]');
      if (!source) continue;
      source.click();
      await wait(0);
      document.querySelector<HTMLButtonElement>('[data-target]')?.click();
    }
    return null;
  }, maxTurns);
  expect(problem).toBeNull();
}

test('two guests complete a private match and verify its dice', async ({ browser }) => {
  test.setTimeout(240_000);
  const host = await newGuest(browser);
  const visitor = await newGuest(browser);
  await startOnline(host, visitor, ['Portes', 'Single game']);
  await expect(host.locator('.scoreboard li').first()).toContainText('White (you)');
  await expect(visitor.locator('.scoreboard li').last()).toContainText('Black (you)');

  await Promise.all([autoplay(host, 3), autoplay(visitor, 3)]);
  // Both refresh in the middle of the match and find it as it was.
  const before = await host.locator('.extras').textContent();
  await Promise.all([host.reload(), visitor.reload()]);
  await expect(host.locator('.extras')).toHaveText(before ?? '');
  await expect(visitor.locator('.extras')).toHaveText(before ?? '');

  await Promise.all([autoplay(host), autoplay(visitor)]);
  for (const page of [host, visitor]) {
    await expect(status(page)).toContainText(/wins \d points?/);
    const check = page.getByRole('region', { name: 'Dice check' });
    await expect(check).toContainText(/\d+ rolls checked\. Everything matches/);
    await expect(check).toContainText('Your own secret number was used.');
    await check.getByRole('link').click();
    await expect(page.locator('.dice-check')).toContainText(
      /\d+ rolls checked\. Everything matches/,
    );
    await expect(page.locator('td', { hasText: 'correct' }).first()).toBeVisible();
    await expect(page.getByText('wrong')).toHaveCount(0);
    await expectAccessible(page);
  }
});

test('shows a lost opponent, resignation offers and a rematch', async ({ browser }) => {
  test.setTimeout(60_000);
  const host = await newGuest(browser);
  const visitor = await newGuest(browser, { locale: 'el', theme: 'dark' });
  const link = await startOnline(host, visitor, ['Fevga', 'Single game', /^Blitz/]);

  await expect(host.locator('.board')).toBeInViewport({ ratio: 1 });
  await expect(primary(host)).toBeInViewport({ ratio: 1 });
  const opponent = host.locator('.scoreboard li').last();
  await visitor.goto('/api/health/live');
  await expect(opponent).toContainText('offline');
  await visitor.goto(link);
  await expect(opponent).not.toContainText('offline');

  await host.getByRole('button', { name: 'Resign' }).click();
  await expectAccessible(host);
  await host.getByRole('button', { name: 'The game, for 1 point, if' }).click();
  await expect(host.getByText('You offered to resign')).toBeVisible();
  await expectAccessible(visitor);
  await visitor.getByRole('button', { name: 'Απόρριψη' }).click();
  await expect(host.getByText('You offered to resign')).toHaveCount(0);

  await visitor.getByRole('button', { name: 'Εγκατάλειψη' }).click();
  await visitor.getByRole('button', { name: 'Την παρτίδα, για 2 πόντους' }).click();
  await expect(status(host)).toContainText('Black resigned. White wins 2 points.');
  await expectAccessible(host);

  await primary(host).click();
  await primary(visitor).filter({ hasText: 'Αποδοχή ρεβάνς' }).click();
  for (const page of [host, visitor]) {
    await expect(page).not.toHaveURL(link);
    await expect(page.locator('.board')).toBeVisible();
    await expect(page.locator('.clock').first()).toBeVisible();
  }
});

test('explains invitations that cannot be used', async ({ browser }) => {
  const host = await newGuest(browser);
  const visitor = await newGuest(browser);
  const link = await startOnline(host, visitor, ['Portes']);
  const third = await newGuest(browser);
  await third.goto(link);
  await expect(third.getByRole('alert')).toHaveText('This match already has two players.');
  await third.goto('/match/000000000000');
  await expect(third.getByRole('alert')).toHaveText('There is no match at this address.');

  await third.goto('/');
  await third.getByLabel('Online, by sending a link').check();
  await expectAccessible(third);
  await third.getByRole('button', { name: 'Create link' }).click();
  const withdrawn = await third.getByLabel('Link to the match').inputValue();
  await expectAccessible(third);
  await visitor.goto(withdrawn);
  await expect(visitor.getByRole('heading', { name: 'You are invited' })).toBeVisible();
  await expectAccessible(visitor);
  await third.getByRole('button', { name: 'Withdraw invitation' }).click();
  await visitor.getByRole('button', { name: 'Join match' }).click();
  await expect(visitor.getByRole('alert')).toHaveText('This invitation is no longer open.');
});
