/**
 * Generates the demo avatars (assets/avatars/<userId>.png) with DiceBear's
 * "adventurer" style — local, no network, no stock photos. Re-run only if the
 * demo users change:  node scripts/make-avatars.mjs
 * Requires the dev deps @dicebear/core + @dicebear/collection and Playwright's Chromium.
 */
import { createAvatar } from '@dicebear/core';
import { adventurer } from '@dicebear/collection';
import { createRequire } from 'module';
import fs from 'fs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const USERS = [
  ['coach-aj', 'AJ Craw', 'e10600'],
  ['client-jordan', 'Jordan Reeves', '48c0c8'],
  ['client-maya', 'Maya Chen', 'bb6df7'],
  ['client-tom', 'Tom Okafor', 'f5c04a'],
  ['client-priya', 'Priya Shah', '3ddc84'],
  ['client-sam', 'Sam Walker', '5b8def'],
  ['client-leo', 'Leo Martins', 'ff4d4d'],
];

const browser = await chromium.launch();
const page = await browser.newPage();
await page.setViewportSize({ width: 256, height: 256 });
for (const [id, name, bg] of USERS) {
  const svg = createAvatar(adventurer, { seed: name, backgroundColor: [bg], size: 256 }).toString();
  await page.setContent(`<html><body style="margin:0">${svg}</body></html>`);
  await page.locator('svg').screenshot({ path: `assets/avatars/${id}.png` });
  console.log('wrote', id);
}
await browser.close();
