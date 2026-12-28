import { expect, test } from '@playwright/test';

test('reports what the server says about its readiness', async ({ page, request }) => {
  await expect.poll(async () => (await request.get('/api/health/live')).status()).toBe(200);
  const ready = (await request.get('/api/health/ready')).ok();
  await page.goto('/');
  await expect(page.getByRole('status')).toHaveText(
    ready ? 'The server is ready.' : 'The server is running, but its database is unavailable.',
  );
});

test('switches to Greek and remembers it', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Language').selectOption('el');
  await expect(page.getByRole('heading', { level: 2 })).toHaveText('Κατάσταση διακομιστή');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('lang', 'el');
});

test('has no horizontal scrolling', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBe(0);
});
