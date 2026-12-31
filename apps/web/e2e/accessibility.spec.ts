import { LOCALES } from '@opentavli/protocol';
import { expect, type Page } from '@playwright/test';
import { expectAccessible, newGuest, test } from './play.ts';

// The text spacing test adds a style, which the content policy of the finished build forbids.
test.use({ bypassCSP: true });

/** Every kind of page that needs no other person. The pages of matches have their own tests. */
const PAGES = {
  '/': 'OpenTavli',
  '/new': 'New match – OpenTavli',
  '/lobby': 'Lobby – OpenTavli',
  '/learn': 'Learn – OpenTavli',
  '/learn/plakoto': 'Lesson: Plakoto – OpenTavli',
  '/rules': 'Rules and FAQ – OpenTavli',
  '/puzzles': 'Puzzles – OpenTavli',
  '/position': 'Position – OpenTavli',
  '/editor': 'Position editor – OpenTavli',
  '/replay': 'Replay – OpenTavli',
  '/watch': 'Watch – OpenTavli',
  '/leaderboard': 'Leaderboard – OpenTavli',
  '/tournaments': 'Tournaments – OpenTavli',
  '/players': 'Players – OpenTavli',
  '/invite': 'Invite to a match – OpenTavli',
  '/games': 'My games – OpenTavli',
  '/history': 'The history of tavli – OpenTavli',
  '/privacy': 'Privacy notice – OpenTavli',
  '/tools': 'Tools – OpenTavli',
  '/openings': 'Opening rolls – OpenTavli',
  '/import': 'Open a game from text – OpenTavli',
  '/community': 'Community – OpenTavli',
  '/sign-in': 'Sign in – OpenTavli',
  '/sign-up': 'Create account – OpenTavli',
  '/forgot': 'Forgot your password? – OpenTavli',
  '/reset': 'Choose a new password – OpenTavli',
  '/confirm': 'Confirm your email address – OpenTavli',
  '/nowhere': 'Page not found – OpenTavli',
};
const PATHS = Object.keys(PAGES);
const LOADING =
  /^(Loading…|Φόρτωση…|Wird geladen…|Cargando…|Caricamento…|Se încarcă…|Chargement…)$/;

async function open(page: Page, path: string): Promise<void> {
  await page.goto(path);
  await expect(page.getByRole('main')).toBeVisible();
  // The engine needs some seconds for all opening rolls.
  await expect(page.getByText(LOADING)).toHaveCount(0, { timeout: 30_000 });
}

const overflow = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

for (const theme of ['light', 'dark', 'sand', 'sea', 'olive', 'night']) {
  test(`every page passes the automatic checks in the ${theme} theme`, async ({ browser }) => {
    test.setTimeout(180_000);
    const page = await newGuest(browser, { theme });
    for (const path of PATHS) {
      await open(page, path);
      await test.step(path, () => expectAccessible(page));
    }
  });
}

test('every page has its own title', async ({ browser }) => {
  const page = await newGuest(browser);
  for (const [path, title] of Object.entries(PAGES)) {
    await page.goto(path);
    await expect(page).toHaveTitle(title);
  }
});

test('going to a page moves the focus there', async ({ browser }) => {
  const page = await newGuest(browser);
  await open(page, '/');
  const main = page.getByRole('main');
  await expect(main).not.toBeFocused();
  await page.getByRole('link', { name: 'Community', exact: true }).press('Enter');
  await expect(page).toHaveTitle(PAGES['/community']);
  await expect(main).toBeFocused();
  await expect(main).toHaveAccessibleName('Community');
  await page.goBack();
  await expect(page).toHaveTitle(PAGES['/']);
  await expect(main).toBeFocused();
});

test('the first key press offers to skip the menus', async ({ browser }) => {
  const page = await newGuest(browser);
  await open(page, '/lobby');
  await page.keyboard.press('Tab');
  const skip = page.getByRole('link', { name: 'Skip to content' });
  await expect(skip).toBeFocused();
  await expect(skip).toBeInViewport();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('main')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('radio').first()).toBeFocused();
});

for (const locale of LOCALES) {
  test(`pages fit when enlarged or with more space in the text (${locale})`, async ({
    browser,
  }) => {
    test.setTimeout(180_000);
    const page = await newGuest(browser, { locale });
    for (const path of PATHS) {
      // As wide as a screen of 1280 pixels enlarged to 400%.
      await page.setViewportSize({ width: 320, height: 640 });
      await open(page, path);
      await expect(page.locator('html')).toHaveAttribute('lang', locale);
      expect([path, 'narrow', await overflow(page)]).toEqual([path, 'narrow', 0]);
      // The spacing that WCAG 1.4.12 names.
      await page.addStyleTag({
        content: `* { line-height: 1.5 !important; letter-spacing: 0.12em !important;
          word-spacing: 0.16em !important } p { margin-bottom: 2em !important }`,
      });
      await page.setViewportSize({ width: 360, height: 740 });
      expect([path, 'spaced', await overflow(page)]).toEqual([path, 'spaced', 0]);
      const cut = await page.evaluate(() =>
        [...document.querySelectorAll<HTMLElement>('main *, nav *, button')]
          .filter((element) => !element.closest('.visually-hidden, svg, input, select'))
          // A wide table may be scrolled, if the keyboard can do it as well.
          .filter((element) => !element.matches('.scroll[role=region][tabindex="0"]'))
          .filter(
            ({ scrollWidth, clientWidth }) => clientWidth > 0 && scrollWidth > clientWidth + 1,
          )
          .filter((element) => getComputedStyle(element).overflowX !== 'visible')
          .map((element) => element.outerHTML.slice(0, 80)),
      );
      expect([path, cut]).toEqual([path, []]);
      // Text at twice its size.
      await open(page, path);
      await page.setViewportSize({ width: 1280, height: 800 });
      await page.addStyleTag({ content: 'html { font-size: 200% }' });
      expect([path, 'large', await overflow(page)]).toEqual([path, 'large', 0]);
    }
  });
}
