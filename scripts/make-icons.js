/**
 * Renders the app icon SVG to every PNG size we need (PWA, iOS, Android, Expo).
 * Requires Playwright with Chromium available: `node scripts/make-icons.js`.
 * Output is committed, so you only need to re-run this when the logo changes.
 */
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const RED = '#E10600';

function svg({ size, bg = true, pad = 0 }) {
  const s = size;
  const inner = s * (1 - pad * 2);
  const o = s * pad;
  const u = inner / 100; // design units
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${s}" height="${s}" viewBox="0 0 ${s} ${s}">
  ${bg ? `<rect width="${s}" height="${s}" fill="#000"/>` : ''}
  <g transform="translate(${o},${o})">
    <rect x="${14 * u}" y="${76 * u}" width="${72 * u}" height="${7 * u}" rx="${3.5 * u}" fill="${RED}"/>
    <text x="${50 * u}" y="${68 * u}" font-family="Arial Black, Helvetica, Arial, sans-serif" font-weight="900"
      font-size="${46 * u}" fill="#fff" text-anchor="middle" letter-spacing="${-2 * u}">HF</text>
    <polyline points="${14 * u},${22 * u} ${32 * u},${22 * u} ${38 * u},${12 * u} ${45 * u},${29 * u} ${51 * u},${18 * u} ${86 * u},${18 * u}"
      fill="none" stroke="${RED}" stroke-width="${4 * u}" stroke-linecap="round" stroke-linejoin="round"/>
  </g>
</svg>`;
}

const outputs = [
  ['public/icons/icon-192.png', { size: 192, pad: 0.08 }],
  ['public/icons/icon-512.png', { size: 512, pad: 0.08 }],
  ['public/icons/maskable-512.png', { size: 512, pad: 0.18 }],
  ['public/icons/apple-touch-icon.png', { size: 180, pad: 0.1 }],
  ['assets/images/favicon.png', { size: 48, pad: 0.02 }],
  ['assets/images/icon.png', { size: 1024, pad: 0.1 }],
  ['assets/images/splash-icon.png', { size: 512, bg: false, pad: 0.05 }],
  ['assets/images/android-icon-foreground.png', { size: 1024, bg: false, pad: 0.22 }],
];

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  for (const [file, opts] of outputs) {
    const s = opts.size;
    await page.setViewportSize({ width: s, height: s });
    await page.setContent(`<html><body style="margin:0;background:transparent">${svg(opts)}</body></html>`);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    await page.locator('svg').screenshot({ path: file, omitBackground: true });
    console.log('wrote', file);
  }
  fs.writeFileSync('public/icons/icon.svg', svg({ size: 512, pad: 0.08 }));
  await browser.close();
})();
