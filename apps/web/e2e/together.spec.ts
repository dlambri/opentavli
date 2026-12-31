import { expect, type Page } from '@playwright/test';
import { emailOf, mailedLink, newName, PASSWORD, signUp } from './members.ts';
import {
  expectAccessible,
  newGuest,
  playAgainstBot,
  primary,
  startBotMatch,
  test,
} from './play.ts';

async function startPrivate(host: Page, visitor: Page, clock: RegExp): Promise<void> {
  await host.goto('/new');
  await host.getByLabel('Online, by sending a link').check();
  await host.getByLabel(clock).check();
  await host.getByRole('button', { name: 'Create link' }).click();
  await visitor.goto(await host.getByLabel('Link to the match').inputValue());
  await visitor.getByRole('button', { name: 'Join match' }).click();
  for (const page of [host, visitor]) await expect(page.locator('.board')).toBeVisible();
}

const bank = async (page: Page, side: 'first' | 'last') => {
  const text = await page.locator('.clock')[side]().textContent();
  return Number(/(\d+):\d\d/.exec(text ?? '')?.[1]);
};

test('two players agree on more time, a pause and going on', async ({ browser }) => {
  test.setTimeout(90_000);
  const [host, visitor] = [await newGuest(browser), await newGuest(browser)];
  await startPrivate(host, visitor, /^Long/);
  expect(await bank(host, 'first')).toBeGreaterThanOrEqual(24);

  const timing = (page: Page) => page.getByRole('button', { name: 'Time and pause' });
  await timing(host).click();
  await expectAccessible(host);
  await host.getByRole('button', { name: '5 more minutes for both' }).click();
  await expect(host.getByText('You proposed 5 more minutes for both.')).toBeVisible();
  await expect(visitor.getByRole('alert')).toHaveText(
    'Your opponent proposes 5 more minutes for both.',
  );
  await expectAccessible(visitor);
  await visitor.getByRole('button', { name: 'Accept' }).click();
  for (const page of [host, visitor]) {
    await expect(page.getByText('more minutes for both')).toHaveCount(0);
    for (const side of ['first', 'last'] as const) {
      await expect.poll(() => bank(page, side)).toBeGreaterThanOrEqual(29);
    }
  }

  await timing(visitor).click();
  await visitor.getByRole('button', { name: 'Pause and save the match' }).click();
  await host.getByRole('button', { name: 'Decline' }).click();
  await expect(visitor.getByRole('alert')).toHaveText('Your opponent declined.');

  await timing(host).click();
  await host.getByRole('button', { name: 'Pause and save the match' }).click();
  await visitor.getByRole('button', { name: 'Accept' }).click();
  for (const page of [host, visitor]) {
    await expect(page.getByText('The match is paused and saved.')).toBeVisible();
    await expect(timing(page)).toHaveCount(0);
  }
  await expectAccessible(host);

  // Both leave, and find the match again on the page with their games.
  await visitor.goto('/games');
  await host.goto('/games');
  await expect(host.getByText(/^Paused · Kept until/)).toBeVisible();
  await expectAccessible(host);
  for (const page of [host, visitor]) {
    await page.getByRole('link', { name: 'Continue: Guest' }).click();
    await expect(page.locator('.board')).toBeVisible();
  }
  await host.getByRole('button', { name: 'Continue the match' }).click();
  await visitor.getByRole('button', { name: 'Accept' }).click();
  for (const page of [host, visitor]) {
    await expect(page.getByText('The match is paused and saved.')).toHaveCount(0);
    await expect(timing(page)).toBeVisible();
  }
});

test('a match without a clock waits for its players', async ({ browser }) => {
  const [host, visitor] = [await newGuest(browser), await newGuest(browser)];
  await startPrivate(host, visitor, /^Unlimited/);
  await expect(host.locator('.clock')).toHaveCount(0);
  await expect(host.getByRole('button', { name: 'Time and pause' })).toHaveCount(0);
  await expectAccessible(host);
  await host.goto('/games');
  await expect(host.getByText(/Tavli, first to 5 · Unlimited|Unlimited/).first()).toBeVisible();
  await expect(host.getByRole('link', { name: 'Continue: Guest' })).toBeVisible();
});

test('someone invites a player by name', async ({ browser }) => {
  test.setTimeout(90_000);
  const [ada, ben] = [await newGuest(browser), await newGuest(browser)];
  const [adaName, benName] = [newName('Ada'), newName('Ben')];
  await signUp(ada, adaName);
  await signUp(ben, benName);

  await ada.goto('/players');
  await ada.getByLabel('Find a player').fill(benName);
  await expect(ada.getByRole('row')).toHaveCount(2);
  await expectAccessible(ada);
  await ada.getByRole('row').getByRole('link', { name: benName, exact: true }).click();
  await ada.getByRole('link', { name: 'Invite to a match' }).click();
  await expect(ada.getByRole('heading', { name: `Invite ${benName} to a match` })).toBeVisible();
  await expectAccessible(ada);
  await ada.getByRole('button', { name: 'Send invitation' }).click();
  await expect(ada.getByRole('heading', { name: `Waiting for ${benName}` })).toBeVisible();
  await expectAccessible(ada);

  // Ben also gets an email. Its link works for someone who has to sign in first.
  const { pathname } = new URL(ada.url());
  expect(new URL(await mailedLink(ben, emailOf(benName), '/match', '/')).pathname).toBe(pathname);
  const signedOut = await newGuest(browser);
  await signedOut.goto(pathname);
  await signedOut.getByRole('link', { name: 'Sign in' }).last().click();
  await signedOut.getByLabel('Email address').fill(emailOf(benName));
  await signedOut.getByLabel('Password').fill(PASSWORD);
  await signedOut.getByRole('button', { name: 'Sign in' }).click();
  await expect(signedOut.getByRole('button', { name: 'Join match' })).toBeVisible();
  await signedOut.goto('/account');
  const mails = signedOut.getByLabel('Send me an email when someone invites me to a match');
  await expect(mails).toBeChecked();
  await mails.uncheck();
  await expect(mails).not.toBeChecked();
  await expectAccessible(signedOut);
  await signedOut.reload();
  await expect(mails).not.toBeChecked();

  // Ada looks at something else, and Ben wants to start.
  await ada.goto('/');
  await expect(ada.getByRole('region', { name: 'Invitations you have sent' })).toContainText(
    benName,
  );
  await expectAccessible(ada);
  await ben.goto(pathname);
  await ben.getByRole('button', { name: 'Join match' }).click();
  await expect(ben.getByRole('alert')).toContainText('Your opponent is not here now');
  await ada.reload();
  await ada.getByRole('link', { name: `View: ${benName} is ready to play` }).click();
  await expect(ada.getByRole('heading', { name: `Waiting for ${benName}` })).toBeVisible();

  const banner = ben.getByRole('region', { name: 'Invitations' });
  await ben.goto('/learn');
  await expect(banner).toContainText(`${adaName} invites you to a match.`);
  await expectAccessible(ben);
  await banner.getByRole('link').click();
  await expect(ben.getByText(`${adaName} is here and waits for you.`)).toBeVisible();
  await expectAccessible(ben);

  // Nobody else can take the place.
  const third = await newGuest(browser);
  await third.goto(new URL(ada.url()).pathname);
  await expect(third.getByRole('button', { name: 'Join match' })).toHaveCount(0);

  await ben.getByRole('button', { name: 'Join match' }).click();
  for (const page of [ada, ben]) await expect(page.locator('.board')).toBeVisible();

  await ada.getByRole('button', { name: 'Resign' }).click();
  await ada.getByRole('button', { name: 'The whole match' }).click();
  await ada.goto('/invite');
  const field = ada.getByLabel('Name of the player');
  await field.fill(benName.slice(0, -1));
  // The browser itself draws the list, so only its content can be tested.
  await expect(ada.locator(`datalist option[value="${benName}"]`)).toHaveCount(1);
  await field.fill(benName);
  await ada.getByRole('button', { name: 'Send invitation' }).click();
  await expect(ada.getByRole('heading', { name: `Waiting for ${benName}` })).toBeVisible();
  await ben.goto('/tools');
  await banner.getByRole('button', { name: /^Decline/ }).click();
  await expect(banner).toBeEmpty();
  await expect(ada.getByText(`${benName} may have declined it.`)).toBeVisible();
});

test('a match on this device can be put aside and continued', async ({ browser }) => {
  const page = await newGuest(browser);
  await startBotMatch(page, ['Fevga', 'Single game', 'Easy']);
  await primary(page).click();
  const log = await page.locator('.extras').textContent();
  await page.getByRole('button', { name: 'Save for later' }).click();
  await expect(page.getByRole('heading', { name: 'New match' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Saved on this device' })).toBeVisible();
  await expectAccessible(page);
  await page.goto('/games');
  await expect(page.getByRole('listitem').filter({ hasText: 'Computer (Easy)' })).toBeVisible();
  await expectAccessible(page);
  await page.getByRole('button', { name: /^Continue: Computer \(Easy\)/ }).click();
  await expect(page.locator('.board')).toBeVisible();
  await expect(page.locator('.scoreboard')).toContainText('Computer (Easy)');
  expect(log).not.toBeNull();

  await page.getByRole('button', { name: 'Save for later' }).click();
  await page.getByRole('button', { name: /^Delete: / }).click();
  await expectAccessible(page);
  await page.getByRole('dialog').getByRole('button', { name: 'Delete' }).click();
  await expect(page.getByRole('heading', { name: 'Saved on this device' })).toHaveCount(0);
});

test('the tools show openings, positions and games from text', async ({ browser }) => {
  test.setTimeout(90_000);
  const page = await newGuest(browser);
  await page.goto('/tools');
  await page.getByRole('link', { name: 'Opening rolls: Open' }).click();
  await expect(page.getByRole('row', { name: /^3-1 / })).toContainText('8/5 6/5', {
    timeout: 60_000,
  });
  await expect(page.getByText('Loading…')).toHaveCount(0, { timeout: 60_000 });
  await expect(page.getByText('…', { exact: true })).toHaveCount(0);
  await expectAccessible(page);
  await page.getByRole('link', { name: '3-1' }).click();
  await expect(page.locator('.board')).toBeVisible();

  await page.goto('/import');
  const field = page.getByLabel('Game as text');
  await field.fill('nothing useful');
  await page.getByRole('button', { name: 'Open' }).click();
  await expect(page.getByRole('alert')).toHaveText(
    'This is not a complete and correct game or position.',
  );
  await expectAccessible(page);

  await page.goto('/tools');
  await page.getByLabel('Address of the match').fill('nothing useful');
  await page.getByRole('button', { name: 'Check the dice' }).click();
  await expect(page.getByRole('alert')).toHaveText('This is not the address of a match.');
});

test('a game goes from its replay to text and back', async ({ browser }) => {
  const page = await newGuest(browser);
  await startBotMatch(page, ['Plakoto', 'Single game', 'Beginner']);
  await playAgainstBot(page, 3);
  await page.getByRole('button', { name: 'Resign' }).click();
  await page
    .getByRole('button', { name: /^The game, for/ })
    .last()
    .click();
  await page.getByRole('link', { name: 'Replay and analysis' }).click();
  const turns = page.locator('.turns li');
  const played = await turns.count();
  expect(played).toBeGreaterThan(2);
  await page.getByText('Game as text', { exact: true }).click();
  const field = page.getByRole('textbox', { name: 'Game as text' });
  const text = await field.inputValue();
  await expectAccessible(page);

  await page.goto('/import');
  await field.fill(text);
  await page.getByRole('button', { name: 'Open' }).click();
  await expect(page.locator('.board')).toBeVisible();
  await expect(turns).toHaveCount(played);
  await expectAccessible(page);
  await page.getByText('Game as text', { exact: true }).click();
  await expect(field).toHaveValue(text);
  await page.getByRole('button', { name: 'Open another game' }).click();
  await expect(page.getByRole('heading', { name: 'Open a game from text' })).toBeVisible();
});
