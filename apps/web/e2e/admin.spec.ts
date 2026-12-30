import { expect } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { emailOf, mailedLink, newName, signUp } from './members.ts';
import { expectAccessible, newGuest, playAgainstBot, startBotMatch, test } from './play.ts';

const PASSWORD = 'correct horse battery';

test('an administrator manages accounts and settings', async ({ browser }) => {
  const [boss, player] = [await newGuest(browser), await newGuest(browser)];
  const [bossName, name] = [newName('Boss'), newName('Pip')];
  await signUp(boss, bossName);
  await signUp(player, name);

  await boss.goto('/admin');
  await expect(boss.getByRole('alert')).toHaveText('You are not allowed to do this.');
  await expect(boss.getByRole('link', { name: 'Administration' })).toHaveCount(0);
  execFileSync('node', ['src/tools/admin.ts', bossName], { cwd: '../server' });
  await boss.goto('/lobby');
  await boss.getByRole('link', { name: 'Administration' }).click();
  await expect(boss.getByRole('heading', { name: 'Administration' })).toBeVisible();
  // Nothing would start the development server again.
  await expect(boss.getByText('This server cannot be restarted from here')).toBeVisible();

  // Accounts
  await boss.getByLabel('Name or email address').fill(emailOf(name));
  await boss.getByRole('button', { name: 'Find', exact: true }).click();
  const row = boss.getByRole('listitem').filter({ hasText: emailOf(name) });
  await expect(row).toBeVisible();
  await expect(boss.getByRole('button', { name: /^Manage: / })).toHaveCount(1);
  await expectAccessible(boss);
  await row.getByRole('button', { name: `Manage: ${name}` }).click();
  const dialog = boss.getByRole('dialog');
  await expectAccessible(boss);
  await dialog.getByRole('button', { name: 'Make this player a moderator' }).click();
  await expect(row).toContainText('(moderator)');
  await dialog.getByRole('button', { name: 'End the role of moderator' }).click();

  await dialog.getByRole('button', { name: 'Disable the account' }).click();
  await expect(row).toContainText('(disabled)');
  await player.goto('/sign-in');
  await player.getByLabel('Email address').fill(emailOf(name));
  await player.getByLabel('Password').fill(PASSWORD);
  await player.getByRole('button', { name: 'Sign in' }).click();
  await expect(player.getByRole('alert')).toContainText('This account has been disabled.');
  await dialog.getByRole('button', { name: 'Enable the account again' }).click();
  await expect(row).not.toContainText('(disabled)');

  await dialog.getByRole('button', { name: 'Reset the password' }).click();
  await expect(dialog.getByRole('status')).toHaveText('The email with the link is on its way.');
  await player.getByRole('button', { name: 'Sign in' }).click();
  await expect(player.getByRole('alert')).toContainText('password is wrong');
  await player.goto(await mailedLink(player, emailOf(name), '/reset'));
  await player.getByRole('textbox', { name: 'New password' }).fill('another long password');
  await player.getByRole('button', { name: 'Save' }).click();
  await expect(player.getByRole('link', { name })).toBeVisible();

  const remove = dialog.getByRole('button', { name: 'Delete account' });
  await dialog.getByLabel('Password').fill('wrong password');
  await remove.click();
  await expect(dialog.getByRole('alert')).toContainText('password is wrong');
  await dialog.getByLabel('Password').fill(PASSWORD);
  await remove.click();
  await expect(dialog).toHaveCount(0);
  await expect(row).toHaveCount(0);

  // Settings. Other tests use the same server, so only something that does not disturb them.
  const address = boss.getByLabel('Address of the operator', { exact: true });
  const save = boss.getByRole('button', { name: 'Save' });
  const saved = boss.getByText('The settings are saved and in use.');
  await address.fill(`Street of ${bossName}`);
  await save.click();
  await expect(saved).toBeVisible();
  await boss.reload();
  await expect(address).toHaveValue(`Street of ${bossName}`);
  await address.fill('');
  await save.click();
  await expect(saved).toBeVisible();
  await boss.goto('/moderation');
  await expect(
    boss.getByRole('listitem').filter({ hasText: 'Settings changed' }).first(),
  ).toContainText('Address of the operator');
});

test('an administrator lists all games and watches one against the computer', async ({
  browser,
}) => {
  test.setTimeout(90_000);
  const [boss, player] = [await newGuest(browser), await newGuest(browser)];
  const [bossName, name] = [newName('Boss'), newName('Pip')];
  await signUp(boss, bossName);
  await signUp(player, name);
  execFileSync('node', ['src/tools/admin.ts', bossName], { cwd: '../server' });

  await startBotMatch(player, ['Portes', 'Single game', 'Easy']);
  await expect(
    player.getByText('The administrators of this site can see this game.'),
  ).toBeVisible();
  await playAgainstBot(player, 2);

  await boss.goto('/admin');
  await boss.getByRole('link', { name: 'Open the list of games' }).click();
  const live = boss.getByRole('region', { name: 'Matches being played now' });
  const all = boss.getByRole('region', { name: 'All games, newest first' });
  const inLive = live.getByRole('listitem').filter({ hasText: name });
  const inAll = all.getByRole('listitem').filter({ hasText: name });
  await expect(inLive).toContainText('Computer (Easy)');
  await expect(inLive).toContainText('Being played');
  await expect(inAll).toHaveCount(1);
  await expectAccessible(boss);

  // The board follows the game.
  await inLive.getByRole('link', { name: /^Watch: / }).click();
  await expect(boss.getByText('You are watching this match.')).toBeVisible();
  await expect(boss.locator('.scoreboard')).toContainText(name);
  await expectAccessible(boss);
  const moves = boss.locator('.moves li');
  const seen = await moves.count();
  await playAgainstBot(player, 2);
  await expect.poll(() => moves.count()).toBeGreaterThan(seen);

  // Once it is over, it can be replayed.
  await player.getByRole('button', { name: 'Resign' }).click();
  await player
    .getByRole('dialog')
    .getByRole('button', { name: /2 points/ })
    .click();
  await expect(boss.getByRole('button', { name: 'Analyse this game' })).toBeVisible();
  await boss.getByRole('link', { name: 'All games' }).click();
  await expect(inAll).toContainText('Finished');
  await expect(inAll).toContainText('Computer (Easy) won');
  await expect(inLive).toHaveCount(0);

  // Someone without an account can be watched in the same way.
  const guest = await newGuest(browser);
  await startBotMatch(guest, ['Fevga', 'Single game', 'Easy']);
  await playAgainstBot(guest, 1);
  const { id } = await guest.evaluate(() => {
    const { report } = JSON.parse(localStorage.getItem('local-game') ?? '') as {
      report: { id: string };
    };
    return report;
  });
  const byGuest = live.getByRole('listitem').filter({ has: boss.locator(`[href$="/${id}"]`) });
  await expect(byGuest).toContainText('Guest – Computer (Easy)');
  await byGuest.getByRole('link', { name: 'Watch: Guest' }).click();
  await expect(boss.getByText('You are watching this match.')).toBeVisible();
  await expect(boss.locator('.scoreboard')).toContainText('Guest');
  const before = await moves.count();
  await playAgainstBot(guest, 2);
  await expect.poll(() => moves.count()).toBeGreaterThan(before);

  await player.goto('/admin/games');
  await expect(player.getByRole('alert')).toHaveText('You are not allowed to do this.');
});

test('everyone sees what administrators have set', async ({ page }) => {
  // For this browser only, because other tests use the same server.
  await page.route('**/api/site', (route) =>
    route.fulfill({
      json: {
        signUps: false,
        onlinePlay: true,
        guestPlay: true,
        tournaments: true,
        announcement: 'The server is away at 20:00.',
        operator: { name: 'Ada', address: 'Street 1, Town', email: 'ada@example.org' },
      },
    }),
  );
  await page.goto('/sign-up');
  await expect(page.getByText('The server is away at 20:00.')).toBeVisible();
  await expect(page.getByText('New accounts cannot be created at the moment.')).toBeVisible();
  await page.goto('/privacy');
  await expect(page.getByRole('link', { name: 'ada@example.org' })).toBeVisible();
  await expectAccessible(page);
});
