import { defineConfig, devices } from '@playwright/test';

/** Set E2E_URL to test a copy of the app that already runs somewhere else. */
const url = process.env['E2E_URL'] ?? 'http://localhost:5173';

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env['CI'],
  use: { baseURL: url, channel: 'chrome' },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], channel: 'chrome' } },
    { name: 'mobile', use: { ...devices['Pixel 7'], viewport: { width: 360, height: 740 } } },
  ],
  webServer: {
    command: 'pnpm --dir ../.. dev',
    url,
    reuseExistingServer: true,
  },
});
