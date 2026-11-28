/* Minimal offline support for the Hybrid Fitness PWA.
 * - Hashed build assets (_expo/, assets/) are cache-first (immutable).
 * - Navigations are network-first, falling back to the cached app shell.
 * Bump CACHE when changing this file's logic.
 */
const CACHE = 'hybrid-fitness-v3';
const scope = self.registration.scope; // e.g. https://user.github.io/hybrid-fitness-app/

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll([scope, scope + 'manifest.json'])).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || !req.url.startsWith(scope)) return;

  if (req.mode === 'navigate') {
    // GitHub Pages serves SPA deep links (/train, /workout/log, …) through 404.html with a
    // 404 status, which logs "Failed to load resource" on every reload. The body is the app
    // shell, so re-issue it as a 200.
    e.respondWith(
      fetch(req)
        .then((res) => {
          const ok = res.status === 404 ? new Response(res.body, { status: 200, statusText: 'OK', headers: res.headers }) : res;
          if (ok.ok) {
            const copy = ok.clone();
            caches.open(CACHE).then((c) => c.put(scope, copy));
          }
          return ok;
        })
        .catch(() => caches.match(scope)),
    );
    return;
  }

  if (req.url.includes('/_expo/') || req.url.includes('/assets/') || req.url.includes('/icons/')) {
    e.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copy));
            return res;
          }),
      ),
    );
  }
});
