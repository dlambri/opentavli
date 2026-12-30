import { expect, type Browser, type Page } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { newName, signUp } from './members.ts';
import { expectAccessible, newGuest, primary, test } from './play.ts';

async function member(browser: Browser, start: string, settings: object = {}) {
  const page = await newGuest(browser, settings);
  const name = newName(start);
  await signUp(page, name);
  return { page, name };
}

/** Opens a match in the lobby, which everyone can watch, and lets someone join it. */
async function startPublic(host: Page, visitor: Page): Promise<string> {
  await host.goto('/new');
  await host.getByLabel('Online, open to everyone in the lobby').check();
  await host.getByLabel('Portes', { exact: true }).check();
  await host.getByRole('button', { name: 'Open match' }).click();
  await expect(host.getByRole('heading', { name: 'Waiting for an opponent' })).toBeVisible();
  const { pathname } = new URL(host.url());
  await visitor.goto(pathname);
  await visitor.getByRole('button', { name: 'Join match' }).click();
  for (const page of [host, visitor]) await expect(page.locator('.board')).toBeVisible();
  return pathname;
}

/** On wide screens the chat is open from the start. */
async function openChat(page: Page): Promise<void> {
  const chat = page.locator('.chat');
  if (!(await chat.evaluate((element: HTMLDetailsElement) => element.open))) {
    await chat.locator('summary').click();
  }
}

test('players chat, someone watches, and a moderator handles a report', async ({ browser }) => {
  test.setTimeout(120_000);
  const ann = await member(browser, 'Ann', { chatOpen: false });
  const bob = await member(browser, 'Bob');
  const path = await startPublic(ann.page, bob.page);

  // Chat
  await openChat(bob.page);
  await bob.page.getByRole('button', { name: 'Good luck!' }).click();
  await expect(ann.page.locator('.bubble')).toHaveText(`${bob.name}: Good luck!`);
  await expect(ann.page.locator('.chat summary')).toContainText('1 new');
  await bob.page.getByLabel('Message', { exact: true }).fill('<img src=x> something rude');
  await bob.page.getByRole('button', { name: 'Send' }).click();
  await openChat(ann.page);
  const log = ann.page.getByRole('log');
  await expect(log).toContainText('<img src=x> something rude');
  await expect(log.locator('img')).toHaveCount(0);
  await expect(ann.page.locator('.bubble')).toBeEmpty();
  await expectAccessible(ann.page);
  await ann.page.reload();
  await openChat(ann.page);
  await expect(log).toContainText('something rude');
  await ann.page.getByRole('button', { name: 'Hide messages from opponents' }).click();
  await expect(log).not.toContainText('something rude');
  await ann.page.getByRole('button', { name: 'Hide messages from opponents' }).click();

  // Watching
  const fan = await newGuest(browser);
  await fan.goto('/watch');
  await expectAccessible(fan);
  await fan.getByRole('link', { name: new RegExp(`^Watch: ${ann.name}`) }).click();
  await expect(fan.locator('.board')).toBeVisible();
  await expect(fan.getByText('You are watching this match.')).toBeVisible();
  await expect(fan.locator('.chat')).toHaveCount(0);
  await expect(primary(fan)).toBeHidden();
  await expect(ann.page.getByText('1 watching')).toBeVisible();
  await expectAccessible(fan);
  const mover = (await primary(ann.page).textContent()) === 'Opponent’s turn' ? bob : ann;
  const status = await fan.getByRole('status').textContent();
  await primary(mover.page).filter({ hasText: 'Roll dice' }).click();
  await expect(fan.getByRole('status')).not.toHaveText(status ?? '');

  // Report
  await ann.page.getByRole('button', { name: 'Report' }).click();
  await expectAccessible(ann.page);
  await ann.page.getByLabel('What happened? (optional)').fill(`This was rude, ${bob.name}.`);
  await ann.page.getByRole('dialog').getByRole('button', { name: 'Send' }).click();
  await expect(ann.page.getByRole('dialog')).toContainText('Your report was sent.');
  await ann.page.getByRole('button', { name: 'Close' }).click();

  // Moderation
  const judge = await member(browser, 'Judge');
  await judge.page.goto('/moderation');
  await expect(judge.page.getByRole('alert')).toHaveText('You are not allowed to do this.');
  execFileSync('node', ['src/tools/moderator.ts', judge.name], { cwd: '../server' });
  await judge.page.reload();
  const report = judge.page.getByRole('listitem').filter({ hasText: ann.name });
  await expect(report).toContainText(`This was rude, ${bob.name}.`);
  await report.getByText('Chat', { exact: true }).click();
  await expect(report).toContainText('<img src=x> something rude');
  await expectAccessible(judge.page);
  await report.getByRole('button', { name: 'Report is right' }).click();
  // It moves from the open reports to the log.
  await expect(report).toHaveCount(0);
  await expect(judge.page.getByText(`This was rude, ${bob.name}.`)).toHaveCount(1);
  await judge.page.goto(`/player/${bob.name}`);
  await judge.page.getByLabel('Reason, for the log').fill('Rude chat');
  await judge.page.getByRole('button', { name: 'Apply' }).click();
  const moderation = judge.page.getByRole('region', { name: 'Moderation' });
  await expect(moderation.getByRole('status')).toContainText('Muted until');
  await expectAccessible(judge.page);
  await bob.page.getByRole('button', { name: 'Sorry!' }).click();
  await expect(bob.page.getByText('A moderator has switched off chat')).toBeVisible();

  await judge.page.getByLabel('Action').selectOption('Suspend the account');
  await judge.page.getByLabel('Duration').selectOption('without an end');
  await judge.page.getByLabel('Reason, for the log').fill('It went on');
  await judge.page.getByRole('button', { name: 'Apply' }).click();
  await expect(ann.page.getByRole('status')).toContainText('resigned');
  await bob.page.goto('/lobby');
  await expect(bob.page.getByText('Your account is suspended without an end.')).toBeVisible();
  await fan.goto(path);
  await expect(fan.getByRole('link', { name: 'Replay and analysis' })).toBeVisible();
});

test('someone follows and blocks players and looks at the leaderboard', async ({ browser }) => {
  test.setTimeout(60_000);
  const [cleo, dan] = [await member(browser, 'Cleo'), await member(browser, 'Dan')];
  const { page } = cleo;
  await page.goto('/players');
  await expect(page.getByText('You do not follow anyone yet.')).toBeVisible();
  await page.getByLabel('Find a player').fill(dan.name.toUpperCase());
  await page.getByRole('button', { name: 'Find' }).click();
  await expect(page.getByRole('heading', { name: dan.name })).toBeVisible();
  await page.getByRole('button', { name: 'Follow' }).click();
  await expect(page.getByRole('button', { name: 'Stop following' })).toBeVisible();
  await expectAccessible(page);

  await startPublic(dan.page, await newGuest(browser));
  await page.goto('/players');
  await expect(page.getByRole('listitem').filter({ hasText: dan.name })).toContainText(
    'playing now',
  );
  await expectAccessible(page);

  await page.getByRole('listitem').getByRole('link', { name: dan.name, exact: true }).click();
  await page.getByRole('button', { name: 'Block' }).click();
  await expect(page.getByText('You have blocked this player.')).toBeVisible();
  await page.goto('/players');
  await expect(page.getByText('You do not follow anyone yet.')).toBeVisible();
  await page.getByRole('button', { name: `Unblock: ${dan.name}` }).click();
  await expect(page.getByText('You have not blocked anyone.')).toBeVisible();

  await page.getByRole('link', { name: 'Leaderboard' }).click();
  await expect(page.getByRole('heading', { name: 'Leaderboard' })).toBeVisible();
  await page.getByRole('combobox', { name: 'Game' }).selectOption('Fevga');
  await expectAccessible(page);
});

test('two players meet in a tournament', async ({ browser }) => {
  test.setTimeout(90_000);
  const eva = await member(browser, 'Eva');
  const fay = await member(browser, 'Fay', { locale: 'en', theme: 'dark' });
  await eva.page.goto('/tournaments');
  await expectAccessible(eva.page);
  await eva.page.getByRole('combobox', { name: 'Game' }).selectOption('Fevga, Single game');
  await eva.page.getByRole('textbox', { name: 'Start' }).fill('2020-01-01T12:00');
  // The browser refuses a start in the past.
  await eva.page.getByRole('button', { name: 'Create tournament' }).click();
  await expect(eva.page).toHaveURL(/\/tournaments$/);
  const inTwoMinutes = new Date(Date.now() + 120_000 - new Date().getTimezoneOffset() * 60_000);
  await eva.page
    .getByRole('textbox', { name: 'Start' })
    .fill(inTwoMinutes.toISOString().slice(0, 16));
  await eva.page.getByRole('button', { name: 'Create tournament' }).click();
  await expect(eva.page.getByText(/Starts in \d:\d\d/)).toBeVisible();
  await expect(eva.page.getByText('You are taking part.')).toBeVisible();
  await expectAccessible(eva.page);
  await eva.page.getByRole('button', { name: 'Cancel tournament' }).click();
  await expectAccessible(eva.page);
  const dialog = eva.page.getByRole('dialog');
  await dialog.getByRole('button', { name: 'Cancel tournament' }).click();
  await expect(eva.page.getByText('This tournament was cancelled.')).toBeVisible();

  // One that starts at once, which the form offers only to the minute.
  const created = await eva.page.request.post('/api/tournaments', {
    headers: { origin: new URL(eva.page.url()).origin },
    data: {
      format: { type: 'game', variant: 'fevga' },
      clock: 'blitz',
      rated: true,
      startsAt: new Date().toISOString(),
      minutes: 30,
    },
  });
  const { id } = (await created.json()) as { id: string };
  await eva.page.goto('/tournaments');
  await eva.page.locator(`[href="/tournament/${id}"]`).click();
  await expect(eva.page.getByText('Looking for your next opponent.')).toBeVisible();
  await fay.page.goto(`/tournament/${id}`);
  await fay.page.getByRole('button', { name: 'Take part' }).click();
  for (const { page } of [eva, fay]) {
    await expect(page.locator('.board')).toBeVisible({ timeout: 15_000 });
    await expect(page.locator('.scoreboard')).toContainText(eva.name);
  }
  const fan = await newGuest(browser, { locale: 'el' });
  await fan.goto(`/tournament/${id}`);
  await expect(fan.getByRole('link', { name: /^Θεατές: / })).toBeVisible();
  await expectAccessible(fan);

  await fay.page.getByRole('button', { name: 'Resign' }).click();
  await fay.page.getByRole('button', { name: 'The game, for 2 points' }).click();
  await expect(fan.getByRole('row', { name: new RegExp(eva.name) })).toContainText('1, 0, 0');
  await primary(eva.page).filter({ hasText: 'Back to the tournament' }).click();
  await expect(eva.page.getByRole('row', { name: new RegExp(eva.name) })).toContainText('1, 0, 0');
  await eva.page.getByRole('button', { name: 'Take a break' }).click();
  await expect(eva.page.getByRole('button', { name: 'Continue playing' })).toBeVisible();
  await expectAccessible(eva.page);
});

test('the community pages work in Greek', async ({ browser }) => {
  const page = await newGuest(browser, { locale: 'el', theme: 'dark' });
  for (const [path, heading] of [
    ['/watch', 'Αγώνες που παίζονται τώρα'],
    ['/tournaments', 'Τουρνουά'],
    ['/leaderboard', 'Κατάταξη'],
    ['/players', 'Παίκτες'],
    ['/community', 'Κοινότητα'],
    ['/history', 'Η ιστορία του ταβλιού'],
    ['/privacy', 'Δήλωση απορρήτου'],
    ['/tools', 'Εργαλεία'],
  ] as const) {
    await page.goto(path);
    await expect(page.getByRole('heading', { name: heading, exact: true })).toBeVisible();
    await expectAccessible(page);
  }
});
