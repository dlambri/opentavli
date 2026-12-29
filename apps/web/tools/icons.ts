// Draws the PNG icons in public/ from icon.svg. Run it after changing the icon:
// node tools/icons.ts
import { chromium } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

const folder = join(import.meta.dirname, '../public');
const svg = await readFile(join(folder, 'icon.svg'), 'utf8');
const BACKGROUND = '#23404a';

/** Systems cut these icons into their own shape, so the background fills the square. */
const filled = (scale: number) =>
  `<div style="background:${BACKGROUND};display:grid;place-items:center;height:100vh">
    <div style="width:${scale * 100}%;height:${scale * 100}%">${svg}</div></div>`;

const icons = [
  { name: 'icon-192.png', size: 192, html: svg },
  { name: 'icon-512.png', size: 512, html: svg },
  { name: 'icon-maskable.png', size: 512, html: filled(0.75) },
  { name: 'icon-apple.png', size: 180, html: filled(0.9) },
];

const browser = await chromium.launch({ channel: 'chrome' });
for (const { name, size, html } of icons) {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  await page.setContent(`<style>body { margin: 0 } svg { display: block }</style>${html}`);
  await page.screenshot({ path: join(folder, name), omitBackground: true });
  await page.close();
}
await browser.close();
