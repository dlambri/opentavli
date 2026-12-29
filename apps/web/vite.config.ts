import { APP_NAME } from '@opentavli/protocol';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { contentPolicy } from './build/content-policy.ts';
import { offline } from './build/offline.ts';

export default defineConfig({
  plugins: [
    react(),
    { name: 'app-name', transformIndexHtml: (html) => html.replaceAll('%APP_NAME%', APP_NAME) },
    contentPolicy(),
    offline(),
  ],
  // Modules can load the network of a game when it is needed.
  worker: { format: 'es' },
  server: {
    port: 5173,
    strictPort: true,
    proxy: { '/api': { target: process.env['API_URL'] ?? 'http://127.0.0.1:3001', ws: true } },
  },
});
