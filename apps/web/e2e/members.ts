import { expect, type Page } from '@playwright/test';
import { randomBytes } from 'node:crypto';

const MAIL = `${process.env['MAIL_URL'] ?? 'http://localhost:8026'}/api/v1`;
export const PASSWORD = 'correct horse battery';

/** The link in the newest email to an address, from the mail catcher of Docker Compose. */
export async function mailedLink(
  page: Page,
  email: string,
  path: string,
  separator = '#',
): Promise<string> {
  let link: string | undefined;
  await expect
    .poll(async () => {
      const search = await page.request.get(`${MAIL}/search`, { params: { query: `to:${email}` } });
      const { messages } = (await search.json()) as { messages: { ID: string }[] };
      for (const { ID } of messages) {
        const mail = await page.request.get(`${MAIL}/message/${ID}`);
        const { Text } = (await mail.json()) as { Text: string };
        link = new RegExp(`http\\S+${path}${separator}\\S+`).exec(Text)?.[0];
        if (link !== undefined) break;
      }
      return link;
    })
    .toBeDefined();
  return link ?? '';
}

export const newName = (start: string) => `${start}_${randomBytes(5).toString('hex')}`;
export const emailOf = (name: string) => `${name}@example.org`.toLowerCase();

export async function signUp(page: Page, name: string): Promise<void> {
  await page.goto('/sign-up');
  await page.getByLabel('Name').fill(name);
  await page.getByLabel('Email address').fill(emailOf(name));
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByLabel('I am at least 15 years old').check();
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByRole('status')).toContainText(emailOf(name));
  await page.goto(await mailedLink(page, emailOf(name), '/confirm'));
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Confirm' }).click();
  await expect(page.getByRole('link', { name })).toBeVisible();
}
