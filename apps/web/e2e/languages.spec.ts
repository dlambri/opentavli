import { expect } from '@playwright/test';
import { expectAccessible, newGuest, test } from './play.ts';

/** The name of the language, and the first question on the page with the rules. */
const LANGUAGES = {
  el: ['Ελληνικά', 'Κοστίζει κάτι;'],
  de: ['Deutsch', 'Kostet das etwas?'],
  es: ['Español', '¿Cuesta algo?'],
  it: ['Italiano', 'Costa qualcosa?'],
  ro: ['Română', 'Costă ceva?'],
  fr: ['Français', 'Est-ce que cela coûte quelque chose ?'],
} as const;

test('the rules show an example for every game and lead to the lessons', async ({ browser }) => {
  const page = await newGuest(browser);
  await page.goto('/learn');
  await page.getByRole('main').getByRole('link', { name: 'Read the rules' }).click();
  await expect(page).toHaveTitle('Rules and FAQ – OpenTavli');
  for (const game of ['Portes', 'Plakoto', 'Fevga']) {
    const section = page.getByRole('region', { name: game, exact: true });
    await expect(section.getByRole('img').nth(3)).toBeVisible();
    await page
      .getByRole('navigation', { name: 'On this page' })
      .getByRole('link', { name: game })
      .click();
    await expect(section.getByRole('heading', { name: game, exact: true })).toBeInViewport();
  }
  const pin = page.getByRole('img', { name: /6-3/ }).first();
  await expect(pin).toHaveAccessibleName(/Black: 12 on 1, 2 on 8, 1 on 12\./);
  await page.getByRole('main').getByRole('link', { name: 'Lesson: Fevga' }).click();
  await expect(page).toHaveTitle('Lesson: Fevga – OpenTavli');
});

test('a link leads to one part of the rules', async ({ browser }) => {
  const page = await newGuest(browser);
  await page.goto('/rules#fevga');
  await expect(page.getByRole('heading', { name: 'Fevga', exact: true })).toBeInViewport();
});

for (const [locale, [name, question]] of Object.entries(LANGUAGES)) {
  test(`speaks ${name} after it was chosen, also after a new start`, async ({ page }) => {
    // Other tests set the language at every start, which would undo the choice.
    await page.goto('/rules');
    await page.getByRole('button', { name: 'Settings' }).click();
    await page.getByRole('combobox', { name: 'Language' }).selectOption(name);
    await page.keyboard.press('Escape');
    await expect(page.getByRole('heading', { name: question })).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('lang', locale);
    await page.reload();
    await expect(page.getByRole('heading', { name: question })).toBeVisible();
    await expectAccessible(page);
    await page.goto('/learn/plakoto');
    await expect(page.locator('.board')).toBeVisible();
    await expectAccessible(page);
  });
}
