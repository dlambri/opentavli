import { defineConfig } from 'vitest/config';

/** Tests that need PostgreSQL and Redis. Each file uses a database of its own. */
export default defineConfig({
  test: {
    include: ['apps/server/test/integration/**/*.test.ts'],
    testTimeout: 20_000,
    hookTimeout: 20_000,
  },
});
