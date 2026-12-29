import { APP_NAME } from '@opentavli/protocol';
import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { transformWithOxc, type Plugin } from 'vite';

const WORKER = join(import.meta.dirname, '../service-worker/service-worker.ts');

/** The colors are those of the light theme in styles.css, and of the icon. */
const manifest = {
  id: '/',
  name: APP_NAME,
  short_name: APP_NAME,
  description: 'Portes, Plakoto and Fevga, also without a network',
  lang: 'en',
  start_url: '/',
  scope: '/',
  display: 'standalone',
  background_color: '#faf7f1',
  theme_color: '#23404a',
  categories: ['games'],
  icons: [
    { src: '/icon.svg', sizes: 'any', type: 'image/svg+xml' },
    { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
    { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
    { src: '/icon-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
  ],
};

/** Makes the build an app that can be installed and works without a network. */
export function offline(): Plugin {
  let publicDir = '';
  return {
    name: 'offline',
    apply: 'build',
    enforce: 'post',
    configResolved(config) {
      ({ publicDir } = config);
    },
    transformIndexHtml: () => [
      { tag: 'link', attrs: { rel: 'manifest', href: '/manifest.webmanifest' }, injectTo: 'head' },
      {
        tag: 'link',
        attrs: { rel: 'apple-touch-icon', href: '/icon-apple.png' },
        injectTo: 'head',
      },
    ],
    async generateBundle(_options, bundle) {
      const files = new Map<string, string | Uint8Array>();
      for (const [path, file] of Object.entries(bundle)) {
        files.set(
          path === 'index.html' ? '/' : `/${path}`,
          'code' in file ? file.code : file.source,
        );
      }
      for (const name of await readdir(publicDir)) {
        files.set(`/${name}`, await readFile(join(publicDir, name)));
      }
      const manifestText = JSON.stringify(manifest);
      files.set('/manifest.webmanifest', manifestText);
      this.emitFile({ type: 'asset', fileName: 'manifest.webmanifest', source: manifestText });

      const version = createHash('sha256');
      for (const path of [...files.keys()].sort())
        version.update(path).update(files.get(path) ?? '');
      const { code } = await transformWithOxc(await readFile(WORKER, 'utf8'), WORKER);
      const constants = [
        `const VERSION = ${JSON.stringify(version.digest('hex').slice(0, 16))};`,
        `const FILES = ${JSON.stringify([...files.keys()].sort())};`,
      ];
      this.emitFile({
        type: 'asset',
        fileName: 'service-worker.js',
        source: [...constants, code].join('\n'),
      });
    },
  };
}
