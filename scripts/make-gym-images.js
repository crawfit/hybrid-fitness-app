/**
 * Renders the PLACEHOLDER gym "photos" in assets/images/gym/ from scripts/gym-scene.html (canvas).
 *   node scripts/make-gym-images.js
 * Swap any of the JPGs for a real licensed photo (same file name, ~1200x800, dark) and nothing else changes.
 */
const path = require('path');
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1200, height: 800 } });
  for (const s of ['barbell', 'dumbbells', 'kettlebells']) {
    await page.goto('file://' + path.join(__dirname, 'gym-scene.html') + '?s=' + s);
    await page.waitForFunction(() => document.title === 'done');
    await page.locator('#c').screenshot({ path: path.join(__dirname, '..', 'assets/images/gym', `gym-${s}.jpg`), type: 'jpeg', quality: 80 });
  }
  await browser.close();
})();
