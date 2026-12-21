// Mats Fiske PB service worker: app-shell caching, offline API fallback, push notifications.
const VERSION = 'mfpb-v1';
const SHELL = ['/', '/manifest.webmanifest', '/icons/icon.svg', '/icons/icon-192.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET') return;
  // API: network only (the app keeps its own IndexedDB cache for offline reads)
  if (url.origin === location.origin && url.pathname.startsWith('/api/')) return;
  // Navigations: network first, fall back to cached shell so the app opens offline
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then((r) => { const copy = r.clone(); caches.open(VERSION).then((c) => c.put('/', copy)); return r; }).catch(() => caches.match('/')));
    return;
  }
  // Hashed assets, uploads, fonts, map tiles: cache first, then network (stale-while-revalidate for tiles)
  const cacheable = url.origin === location.origin || /fonts\.(googleapis|gstatic)\.com|tile\.openstreetmap\.org|basemaps\.cartocdn\.com|arcgisonline\.com/.test(url.host);
  if (!cacheable) return;
  e.respondWith(caches.open(VERSION).then(async (c) => {
    const hit = await c.match(req);
    const net = fetch(req).then((r) => { if (r.ok || r.type === 'opaque') c.put(req, r.clone()); return r; }).catch(() => hit);
    return hit || net;
  }));
});

const TEXT = {
  friend_pb: (p) => ['🏆 Nytt PB i flödet!', `${p.user} slog personbästa${p.weight_g ? ` – ${(p.weight_g / 1000).toFixed(2)} kg` : ''}`, p.catch_id ? `/catch/${p.catch_id}` : '/community'],
  own_pb: (p) => ['🔥 Nytt personbästa!', 'Every PB makes history.', `/catch/${p.catch_id}`],
  like: (p) => ['♥ Ny gilla-markering', `${p.user} gillade din fångst`, `/catch/${p.catch_id}`],
  comment: (p) => ['💬 Ny kommentar', `${p.user}: ${p.body}`, `/catch/${p.catch_id}`],
  follow: (p) => ['👋 Ny följare', `${p.user} följer dig`, `/u/${p.user_id}`],
  achievement: () => ['🏅 Nytt märke!', 'Du har låst upp ett nytt märke', '/achievements'],
  comp_result: (p) => ['🏁 Tävlingsresultat', `${p.title}: du kom #${p.rank}`, `/competitions/${p.comp_id}`],
  entry_pending: (p) => ['✋ Fångst att granska', `${p.user} i ${p.title}`, `/competitions/${p.comp_id}`],
  entry_reviewed: (p) => ['🚩 Din fångst granskades', p.title, `/competitions/${p.comp_id}`],
  comp_join: (p) => ['🚩 Ny deltagare', `${p.user} gick med i ${p.title}`, `/competitions/${p.comp_id}`],
  test: () => ['🎣 Mats Fiske PB', 'Testnotis – allt fungerar!', '/settings'],
};
self.addEventListener('push', (e) => {
  let p = {};
  try { p = e.data.json(); } catch { /* ignore */ }
  const [title, body, url] = (TEXT[p.type] || (() => ['Mats Fiske PB', 'Ny händelse', '/notifications']))(p);
  e.waitUntil(self.registration.showNotification(title, { body, icon: '/icons/icon-192.png', badge: '/icons/icon-192.png', data: { url }, tag: p.type }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = e.notification.data?.url || '/';
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then((list) => {
    for (const c of list) if ('focus' in c) { c.navigate(url); return c.focus(); }
    return self.clients.openWindow(url);
  }));
});
