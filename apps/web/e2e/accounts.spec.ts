import { expect, test, type Page } from '@playwright/test';
import { randomBytes } from 'node:crypto';
import { expectAccessible, newGuest } from './play.ts';

const MAIL = 'http://localhost:8026/api/v1';
const PASSWORD = 'correct horse battery';

/** The link in the newest email to an address, from the mail catcher of Docker Compose. */
async function mailedLink(page: Page, email: string, path: string): Promise<string> {
  let link: string | undefined;
  await expect
    .poll(async () => {
      const search = await page.request.get(`${MAIL}/search`, { params: { query: `to:${email}` } });
      const { messages } = (await search.json()) as { messages: { ID: string }[] };
      for (const { ID } of messages) {
        const mail = await page.request.get(`${MAIL}/message/${ID}`);
        const { Text } = (await mail.json()) as { Text: string };
        link = new RegExp(`http\\S+${path}#\\S+`).exec(Text)?.[0];
        if (link !== undefined) break;
      }
      return link;
    })
    .toBeDefined();
  return link ?? '';
}

const newName = (start: string) => `${start}_${randomBytes(5).toString('hex')}`;
const emailOf = (name: string) => `${name}@example.org`.toLowerCase();

async function signUp(page: Page, name: string): Promise<void> {
  await page.goto('/sign-up');
  await page.getByLabel('Name').fill(name);
  await page.getByLabel('Email address').fill(emailOf(name));
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByRole('status')).toContainText(emailOf(name));
  await page.goto(await mailedLink(page, emailOf(name), '/confirm'));
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Confirm' }).click();
  await expect(page.getByRole('link', { name })).toBeVisible();
}

test('two members find each other, play rated matches and see their history', async ({
  browser,
}) => {
  test.setTimeout(90_000);
  const [ann, bob] = [await newGuest(browser), await newGuest(browser)];
  const [annName, bobName] = [newName('Ann'), newName('Bob')];
  await Promise.all([signUp(ann, annName), signUp(bob, bobName)]);
  await expectAccessible(ann);

  // Terms of its own for each project, because both run on one server at the same time.
  const clock = test.info().project.name === 'mobile' ? /^Blitz/ : /^Classic/;
  await ann.getByLabel(/^Fevga/).check();
  await ann.getByLabel(clock).check();
  await expect(ann.getByLabel('Rated match')).toBeChecked();
  await ann.getByRole('button', { name: 'Find an opponent' }).click();
  await expect(ann.getByRole('heading', { name: 'Waiting for an opponent' })).toBeVisible();
  await expectAccessible(ann);

  const row = bob.getByRole('listitem').filter({ hasText: annName });
  await expect(row).toContainText('Rated');
  await expectAccessible(bob);
  await bob.getByLabel(/^Fevga/).check();
  await bob.getByLabel(clock).check();
  await bob.getByRole('button', { name: 'Find an opponent' }).click();
  for (const page of [ann, bob]) {
    await expect(page.locator('.board')).toBeVisible();
    await expect(page.locator('.scoreboard')).toContainText(annName);
    await expect(page.locator('.scoreboard')).toContainText(bobName);
    await expect(page.locator('.controls .primary')).toBeInViewport({ ratio: 1 });
  }
  await expectAccessible(ann);

  const resign = async (page: Page) => {
    await page.getByRole('button', { name: 'Resign' }).click();
    await page.getByRole('button', { name: 'The whole match' }).click();
  };
  await resign(bob);
  await expect(ann.getByText(/Your new rating is 1[67]\d\d \(\+\d+\)/)).toBeVisible();
  await expect(bob.getByText(/Your new rating is 1[34]\d\d \(−\d+\)/)).toBeVisible();
  await expectAccessible(ann);

  await ann.getByRole('button', { name: 'Rematch' }).click();
  await bob.getByRole('button', { name: 'Accept rematch' }).click();
  await expect(ann.locator('.controls .primary')).not.toHaveText('Rematch');
  await expect(ann.locator('.board')).toBeVisible();
  await resign(ann);
  await expect(ann.getByText(/Your new rating is/)).toBeVisible();

  await ann.getByRole('link', { name: annName }).first().click();
  await expect(ann.getByRole('heading', { name: annName })).toBeVisible();
  await expect(ann.getByRole('row', { name: /Fevga/ })).toContainText('2');
  await expect(ann.getByRole('img', { name: 'Rating after each of 2 matches' })).toBeVisible();
  const history = ann.locator('.rows li');
  await expect(history).toHaveCount(2);
  await expectAccessible(ann);
  await ann.getByLabel('Result').selectOption('Won');
  await expect(history).toHaveCount(1);
  await expect(history).toContainText(bobName);
  await ann.getByLabel('Kind').selectOption('Casual');
  await expect(ann.getByText('No matches found.')).toBeVisible();
  await ann.getByLabel('Kind').selectOption('Rated');
  await history.getByRole('link', { name: 'Dice check' }).click();
  await expect(ann.locator('.dice-check')).toContainText('Everything matches');
});

test('someone replaces a forgotten password, exports the data and deletes the account', async ({
  browser,
}) => {
  test.setTimeout(60_000);
  const page = await newGuest(browser);
  const name = newName('Cleo');
  await signUp(page, name);
  await page.getByRole('link', { name }).click();
  await page.getByRole('link', { name: 'Account' }).click();
  await expectAccessible(page);
  const download = page.waitForEvent('download');
  await page.getByRole('link', { name: 'Download your data' }).click();
  expect((await download).suggestedFilename()).toBe('account.json');
  await page.getByRole('button', { name: 'Sign out' }).click();

  await page.getByRole('link', { name: 'Sign in' }).click();
  await page.getByLabel('Email address').fill(emailOf(name));
  await page.getByLabel('Password').fill('something else');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('alert')).toHaveText('The email address or the password is wrong.');
  await expectAccessible(page);
  await page.getByRole('link', { name: 'Forgot your password?' }).click();
  await page.getByLabel('Email address').fill(emailOf(name));
  await page.getByRole('button', { name: 'Send link' }).click();
  await expect(page.getByRole('status')).toContainText(emailOf(name));
  await page.goto(await mailedLink(page, emailOf(name), '/reset'));
  await expectAccessible(page);
  await page.getByLabel('New password').fill('a completely new one');
  await page.getByRole('button', { name: 'Save' }).click();

  await page.getByRole('link', { name }).click();
  await page.getByRole('link', { name: 'Account' }).click();
  await page.getByRole('button', { name: 'Delete account' }).click();
  await expectAccessible(page);
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Password').fill('a completely new one');
  await dialog.getByRole('button', { name: 'Delete account' }).click();
  await expect(page.getByRole('link', { name: 'Sign in' })).toBeVisible();
  await page.goto(`/player/${name}`);
  await expect(page.getByRole('alert')).toHaveText('There is no player with this name.');
});

test('guests use the lobby without an account, in Greek', async ({ browser }) => {
  const host = await newGuest(browser, { locale: 'el', theme: 'dark' });
  await host.goto('/');
  await host.getByLabel('Διαδικτυακά, ανοιχτός σε όλους στο λόμπι').check();
  await expect(host.getByText('χρειάζεται λογαριασμός')).toBeVisible();
  await host.getByLabel('Πλακωτό', { exact: true }).check();
  await host.getByText('Κανόνες του σπιτιού').click();
  await host.getByLabel(/^Πλακωτό: επιτρέπεται/).uncheck();
  await expectAccessible(host);
  await host.getByRole('button', { name: 'Άνοιγμα αγώνα' }).click();
  await expect(host.getByRole('heading', { name: 'Αναμονή για αντίπαλο' })).toBeVisible();
  const { pathname } = new URL(host.url());

  const visitor = await newGuest(browser);
  await visitor.goto('/lobby');
  await expectAccessible(visitor);
  const row = visitor
    .getByRole('listitem')
    .filter({ has: visitor.locator(`[href="${pathname}"]`) });
  await expect(row).toContainText('Guest');
  await expect(row).toContainText('other house rules');
  await row.getByRole('link', { name: 'View' }).click();
  await visitor.getByRole('button', { name: 'Join match' }).click();
  for (const page of [host, visitor]) await expect(page.locator('.board')).toBeVisible();
  await visitor.goto('/lobby');
  await expect(visitor.getByRole('heading', { name: 'Open matches' })).toBeVisible();
  await expect(visitor.locator(`[href="${pathname}"]`)).toHaveCount(0);
});
