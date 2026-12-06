// Offline cache: bump VERSION whenever index.html or bank.json changes so phones pick up the update.
const VERSION = 'qbank-v2';
const FILES = ['./', 'index.html', 'bank.json', 'manifest.webmanifest', 'icon.svg', 'supabase-config.js'];
self.addEventListener('install', e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const u = new URL(e.request.url);
  // Never touch Supabase traffic (database, sign-in, token refresh): straight to the network, never cached.
  if (/(^|\.)supabase\.(co|in|com)$/.test(u.hostname) || /^\/(auth|rest|realtime|storage|functions)\/v1\//.test(u.pathname)) return;
  if (u.origin !== location.origin) return; // fonts, the pinned Supabase library etc. go to the network
  // Pages opened from a sign-in link carry one-time codes in the address: don't store those copies.
  const keep = !u.search;
  e.respondWith(fetch(e.request).then(r => { if (keep && r.ok) { const cp = r.clone(); caches.open(VERSION).then(c => c.put(e.request, cp)); } return r; })
    .catch(() => caches.match(e.request, { ignoreSearch: !keep }).then(m => m || caches.match('index.html'))));
});
