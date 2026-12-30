import { defineConfig, devices } from '@playwright/test';

/** Set E2E_URL to test a copy of the app that already runs somewhere else. */
const url = process.env['E2E_URL'] ?? 'http://localhost:5173';
/** The finished build, which has a service worker and a content policy. It needs no server. */
const buildUrl = 'http://localhost:4173';

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env['CI'],
  use: { baseURL: url, channel: 'chrome' },
  projects: [
    {
      name: 'desktop',
      testIgnore: 'offline.spec.ts',
      use: { ...devices['Desktop Chrome'], channel: 'chrome' },
    },
    {
      name: 'mobile',
      testIgnore: 'offline.spec.ts',
      use: { ...devices['Pixel 7'], viewport: { width: 360, height: 740 } },
    },
    {
      name: 'build',
      testMatch: 'offline.spec.ts',
      use: { ...devices['Desktop Chrome'], channel: 'chrome', baseURL: buildUrl },
    },
  ],
  webServer: [
    {
      command: 'pnpm --dir ../.. dev',
      url,
      reuseExistingServer: true,
      // The tests sign up more people than one address may in an hour.
      env: { MAILS_PER_HOUR: '200' },
    },
    {
      command: 'pnpm build && pnpm exec vite preview --port 4173 --strictPort',
      url: buildUrl,
      reuseExistingServer: true,
    },
  ],
});
