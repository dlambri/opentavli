import { expect } from '@playwright/test';
import { expectAccessible, newGuest, test } from './play.ts';

/** The longest names, without a place to break, in a font wider than most. */
const NAMES = ['WWWWWWWWWWWWWWWWWWWW', 'MMMMMMMMMMMMMMMMMMMM'] as const;
const rating = { value: 1500, provisional: true };
const start = '2026-12-28T12:00:00.000Z';

test('tables with long names fit on a narrow screen', async ({ browser }) => {
  const page = await newGuest(browser, { locale: 'el' });
  await page.route('**/api/tournaments/*', (route) =>
    route.fulfill({
      json: {
        tournament: {
          id: '000000000000',
          status: 'finished',
          format: { type: 'game', variant: 'fevga' },
          clock: 'blitz',
          rated: true,
          startsAt: start,
          endsAt: start,
          createdBy: NAMES[0],
          players: 2,
        },
        standings: NAMES.map((name) => ({
          rank: 100,
          name,
          rating,
          points: 40,
          wins: 20,
          draws: 10,
          losses: 10,
          active: false,
        })),
        matches: [
          {
            id: '000000000001',
            format: { type: 'game', variant: 'fevga' },
            clock: 'blitz',
            rated: true,
            players: NAMES.map((name) => ({ kind: 'account', name, rating })),
          },
        ],
        you: null,
        mayCancel: false,
      },
    }),
  );
  await page.route('**/api/leaderboards/*', (route) =>
    route.fulfill({
      json: {
        leaders: NAMES.map((name) => ({ rank: 100, name, value: 2000, matches: 1000 })),
        own: null,
      },
    }),
  );
  await page.route('**/api/players?*', (route) =>
    route.fulfill({
      json: {
        players: NAMES.map((name) => ({
          name,
          joinedAt: start,
          ratings: [rating, rating, null, rating],
        })),
        total: 2,
      },
    }),
  );
  for (const path of ['/tournament/000000000000', '/leaderboard', '/players']) {
    await page.goto(path);
    await page.addStyleTag({ content: ':root { font-family: Verdana, "DejaVu Sans" !important }' });
    await expect(page.getByRole('row')).toHaveCount(3);
    await expectAccessible(page);
  }
});
