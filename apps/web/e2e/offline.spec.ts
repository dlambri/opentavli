import { expect, test, type Page } from '@playwright/test';
import { newGuest, playAgainstBot, startBotMatch } from './play.ts';

/** Opens the app and waits until the browser has its own copy. */
async function install(page: Page): Promise<void> {
  await page.goto('/');
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller) {
      await new Promise((resolve) => {
        navigator.serviceWorker.addEventListener('controllerchange', resolve, { once: true });
      });
    }
  });
}

test('is an app that browsers can install', async ({ page }) => {
  await page.goto('/');
  const session = await page.context().newCDPSession(page);
  const { errors, url } = await session.send('Page.getAppManifest');
  expect(url).toContain('/manifest.webmanifest');
  expect(errors).toEqual([]);
  await install(page);
  // What Chrome itself finds missing.
  const { installabilityErrors } = await session.send('Page.getInstallabilityErrors');
  // Private windows, which tests use, can never install.
  expect(installabilityErrors.filter(({ errorId }) => errorId !== 'in-incognito')).toEqual([]);
});

for (const variant of ['Portes', 'Plakoto', 'Fevga']) {
  test(`plays ${variant} against the computer without a network`, async ({ browser }) => {
    const page = await newGuest(browser);
    const blocked: string[] = [];
    page.on('console', (message) => {
      if (message.text().includes('Content Security Policy')) blocked.push(message.text());
    });
    await install(page);
    await page.context().setOffline(true);
    // The heuristics take over when a network cannot be loaded, and that must not be needed here.
    const failed: string[] = [];
    page.on('requestfailed', (request) => {
      if (!request.url().includes('/api/')) failed.push(request.url());
    });
    await startBotMatch(page, [variant, 'Single game', 'Strong']);
    await expect(page.getByText('You are offline.')).toBeVisible();
    await playAgainstBot(page, 4);
    // A new start finds the match again.
    await page.reload();
    await expect(page.locator('.scoreboard')).toContainText('Computer (Strong)');
    await playAgainstBot(page, 1);
    expect(failed).toEqual([]);
    expect(blocked).toEqual([]);
  });
}

test('opens every other page without a network and says what is missing', async ({ browser }) => {
  const page = await newGuest(browser);
  await install(page);
  await page.context().setOffline(true);
  await page.goto('/learn/fevga');
  await expect(page.locator('.board')).toBeVisible();
  await page.goto('/puzzles');
  await expect(page.getByText('Find the best turn.')).toBeVisible();
  await page.goto('/rules');
  await expect(page.getByRole('heading', { name: 'Fevga', exact: true })).toBeVisible();
  // A language that this browser has never shown.
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('combobox', { name: 'Language' }).selectOption('Română');
  await expect(page.getByRole('heading', { name: 'Costă ceva?' })).toBeAttached();
  await page.getByRole('combobox', { name: 'Limbă' }).selectOption('English');
  await page.goto('/lobby');
  await expect(page.getByRole('alert')).toContainText('The server cannot be reached');
  await expect(page.getByText('You are offline.')).toBeVisible();
  await page.context().setOffline(false);
  await expect(page.getByText('You are offline.')).toBeHidden();
});

test('keeps no answers of the server', async ({ browser }) => {
  const page = await newGuest(browser);
  await install(page);
  await page.goto('/lobby');
  const paths = await page.evaluate(async () => {
    const names = await caches.keys();
    const requests = await Promise.all(names.map(async (name) => (await caches.open(name)).keys()));
    return requests.flat().map(({ url }) => new URL(url).pathname);
  });
  expect(paths).toContain('/');
  expect(paths.filter((path) => path.startsWith('/api'))).toEqual([]);
});
