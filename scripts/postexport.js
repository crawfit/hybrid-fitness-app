/**
 * Runs after `expo export --platform web` (see `npm run build:web`).
 *  - Injects PWA tags (manifest, iOS standalone meta, apple-touch-icon) into index.html
 *  - Registers the service worker
 *  - Copies index.html -> 404.html so GitHub Pages serves the SPA on deep links
 *  - Adds .nojekyll so GitHub Pages serves the `_expo/` folder
 *
 * Paths honour EXPO_PUBLIC_BASE_URL (e.g. "/hybrid-fitness-app") — the same value
 * app.config.ts passes to experiments.baseUrl.
 */
const fs = require('fs');
const path = require('path');

const dist = path.join(__dirname, '..', 'dist');
const base = (process.env.EXPO_PUBLIC_BASE_URL || '').replace(/\/$/, '');
const indexPath = path.join(dist, 'index.html');

let html = fs.readFileSync(indexPath, 'utf8');

const tags = `
    <link rel="manifest" href="${base}/manifest.json" />
    <link rel="apple-touch-icon" href="${base}/icons/apple-touch-icon.png" />
    <meta name="apple-mobile-web-app-capable" content="yes" />
    <meta name="mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
    <meta name="apple-mobile-web-app-title" content="Hybrid" />
    <meta name="description" content="Hybrid running + lifting coaching with AJ Craw." />
    <style>html,body{background:#000;}</style>
    <script>
      if ('serviceWorker' in navigator) {
        window.addEventListener('load', function () {
          navigator.serviceWorker.register('${base}/sw.js', { scope: '${base}/' }).catch(function () {});
        });
      }
    </script>
`;

if (!html.includes('rel="manifest"')) html = html.replace('</head>', `${tags}</head>`);
// viewport-fit=cover so the app can draw under the iPhone notch in standalone mode
html = html.replace('shrink-to-fit=no"', 'shrink-to-fit=no, viewport-fit=cover"');

fs.writeFileSync(indexPath, html);
fs.writeFileSync(path.join(dist, '404.html'), html);
fs.writeFileSync(path.join(dist, '.nojekyll'), '');
console.log(`postexport: PWA tags injected (base "${base || '/'}"), 404.html + .nojekyll written`);
