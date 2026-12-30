import { expect } from '@playwright/test';
import { expectAccessible, newGuest, startBotMatch, test } from './play.ts';

const start = '2026-12-28T12:00:00.000Z';
const players = ['Ada', 'Bob'].map((name) => ({ kind: 'account', name, rating: null }));

test('two people find each other with one press', async ({ browser }) => {
  // The least common choice, because other tests look for opponents, too.
  const [one, two] = [await newGuest(browser), await newGuest(browser)];
  await one.goto('/');
  await one.getByLabel('Plakoto, 3 points').check();
  await one.getByRole('button', { name: /^Unlimited/ }).click();
  await expect(one.getByRole('heading', { name: 'Waiting for an opponent' })).toBeVisible();
  const { pathname } = new URL(one.url());

  await two.goto('/');
  const open = two.getByRole('region', { name: 'Open matches' });
  await expect(open.locator(`[href="${pathname}"]`)).toBeVisible();
  await expectAccessible(two);
  await two.getByLabel('Plakoto, 3 points').check();
  await two.getByRole('button', { name: /^Unlimited/ }).click();
  for (const page of [one, two]) await expect(page.locator('.board')).toBeVisible();
  await two.getByRole('button', { name: 'Resign' }).click();
  await two.getByRole('button', { name: /^The whole match/ }).click();
});

test('the start page leads to every way to play', async ({ browser }) => {
  const page = await newGuest(browser);
  const ways = page.getByRole('navigation', { name: 'Other ways to play' });
  for (const [link, option] of [
    ['Invite a player by name', 'Online, by inviting a player by name'],
    ['Against the computer', 'Against the computer'],
    ['With a friend, by sending a link', 'Online, by sending a link to your opponent'],
    ['Two players on this device', 'Two players on this device'],
    ['Open a match with your own rules', 'Online, open to everyone in the lobby'],
  ] as const) {
    await page.goto('/');
    await ways.getByRole('link', { name: link }).click();
    await expect(page.getByLabel(option)).toBeChecked();
  }
  await page.goto('/');
  await page.getByRole('region', { name: 'Puzzle of the day' }).locator('.picture').click();
  await expect(page.getByText('Find the best turn.')).toBeVisible();
});

test('the start page can be reached from a match and leads back to it', async ({ browser }) => {
  const page = await newGuest(browser);
  await startBotMatch(page, ['Portes', 'Single game', 'Easy']);
  await expect(page).toHaveURL(/\/play$/);
  await page.getByRole('link', { name: 'OpenTavli: Start page' }).click();
  await expect(page.getByRole('heading', { name: 'New match' })).toBeVisible();
  await expectAccessible(page);
  await page.getByRole('link', { name: 'Continue: Computer (Easy)' }).click();
  await expect(page.locator('.board')).toBeVisible();

  // Without a match there is only the start page.
  await page.getByRole('button', { name: 'Leave match' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Leave match' }).click();
  await expect(page).toHaveURL(/\/$/);
  await page.goto('/play');
  await expect(page.getByRole('heading', { name: 'New match' })).toBeVisible();
});

test('the menu has the main pages, which lead to the others', async ({ browser }) => {
  const page = await newGuest(browser);
  await page.goto('/');
  const menu = page.getByRole('navigation', { name: 'More pages' });
  await expect(menu.getByRole('link')).toHaveText([
    ...['Start page', 'Learn', 'Tools', 'Community', 'Players', 'My games'],
  ]);
  for (const [from, to] of [
    ['learn', 'rules'],
    ['learn', 'history'],
    ['learn', 'puzzles'],
    ['tools', 'puzzles'],
    ['community', 'watch'],
    ['community', 'tournaments'],
  ] as const) {
    await page.goto(`/${from}`);
    await page.getByRole('main').locator(`a[href="/${to}"]`).click();
    await expect(page).toHaveURL(new RegExp(`/${to}$`));
    await page.getByRole('link', { name: 'OpenTavli: Start page' }).click();
    await expect(page.getByRole('heading', { name: 'New match' })).toBeVisible();
  }
});

test('starting another match keeps the one that is being played', async ({ browser }) => {
  const page = await newGuest(browser);
  await startBotMatch(page, ['Fevga', 'Single game', 'Easy']);
  await startBotMatch(page, ['Portes', 'Single game', 'Easy']);
  await page.goto('/games');
  await expect(page.getByRole('listitem').filter({ hasText: 'Computer (Easy)' })).toHaveCount(2);
  await expect(page.getByRole('region', { name: 'Saved on this device' })).toContainText('Fevga');
});

for (const theme of ['light', 'dark']) {
  test(`the start page shows what happens now (${theme})`, async ({ browser }) => {
    const page = await newGuest(browser, { theme });
    const terms = { format: { type: 'tavli', target: 5 }, clock: 'blitz', rated: true };
    const plan = (id: string, status: string) => ({
      ...{ ...terms, id, status, startsAt: start, endsAt: '2026-12-28T13:00:00.000Z' },
      ...{ createdBy: 'Ada', players: 12 },
    });
    for (const [path, json] of Object.entries({
      live: { matches: [{ ...terms, id: '000000000001', players }] },
      tournaments: {
        tournaments: [plan('000000000002', 'running'), plan('000000000003', 'finished')],
      },
      'leaderboards/tavli': {
        leaders: [{ rank: 1, name: 'WWWWWWWWWWWWWWWWWWWW', value: 2000, matches: 90 }],
        own: null,
      },
      lobby: {
        matches: [
          { ...terms, id: '000000000004', standardRules: true, own: false, host: players[1] },
        ],
      },
    })) {
      await page.route(`**/api/${path}`, (route) => route.fulfill({ json }));
    }
    await page.goto('/');
    await expect(page.getByRole('region', { name: 'Matches being played now' })).toContainText(
      'Ada',
    );
    await expect(page.getByRole('region', { name: 'Open matches' })).toContainText('Bob');
    await expect(page.getByRole('region', { name: 'Best tavli players' })).toContainText('2000');
    await expect(page.getByRole('link', { name: /^View: Tavli/ })).toHaveCount(1);
    await expect(page.locator('.picture')).toBeVisible();
    await expectAccessible(page);
  });
}

test('the start page says when online play is switched off', async ({ browser }) => {
  const page = await newGuest(browser);
  const on = { signUps: true, guestPlay: true, tournaments: true };
  await page.route('**/api/site', (route) =>
    route.fulfill({ json: { ...on, onlinePlay: false, announcement: '', operator: null } }),
  );
  await page.goto('/');
  await expect(page.getByText('New online matches cannot begin at the moment.')).toBeVisible();
  await expect(page.getByRole('button', { name: /^Blitz/ })).toHaveCount(0);
});
