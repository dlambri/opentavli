import type { Plugin } from 'vite';

/**
 * What the page may load, all of it from its own server. It is part of the page, so that it holds
 * on every web server. The development server needs more, so only the build has it.
 */
const POLICY = [
  "default-src 'none'",
  ...['script-src', 'style-src', 'img-src', 'connect-src', 'worker-src', 'manifest-src'].map(
    (kind) => `${kind} 'self'`,
  ),
  "form-action 'self'",
  "base-uri 'none'",
].join('; ');

export const contentPolicy = (): Plugin => ({
  name: 'content-policy',
  apply: 'build',
  transformIndexHtml: () => [
    {
      tag: 'meta',
      attrs: { 'http-equiv': 'Content-Security-Policy', content: POLICY },
      injectTo: 'head-prepend',
    },
  ],
});
