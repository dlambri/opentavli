import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    exclude: ['**/node_modules/**', 'apps/server/test/integration/**'],
    include: ['{apps,packages}/*/{src,test}/**/*.test.{ts,tsx}'],
  },
});
