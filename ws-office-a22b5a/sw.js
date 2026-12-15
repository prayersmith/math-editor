// 15 Dec: the worksheet works without a network. Every file is asked of the network first, so an update shows at once;
// the copy kept here is used only when there is no network. V follows ws.js?v= in index.html (the gate checks it).
const V = '254', C = 'ws-office-' + V;
const PRE = ['./', 'index.html', 'ws.js?v=' + V, 'eq.html?v=v' + V, 'manifest.webmanifest', '../fonts.css', '../icon-192.png', '../apple-touch-icon.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(C).then(c => Promise.all(PRE.map(u => c.add(u).catch(() => null)))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('ws-office-') && k !== C).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => { const q = e.request; if (q.method !== 'GET' || new URL(q.url).origin !== location.origin) return;
  e.respondWith(fetch(q).then(r => { if (r && r.ok && r.type === 'basic') { const cp = r.clone(); caches.open(C).then(c => c.put(q, cp)).catch(() => null); } return r; })
    .catch(() => caches.match(q).then(hit => hit || caches.match(q, { ignoreSearch: true })).then(hit => hit || (q.mode === 'navigate' ? caches.match('index.html') : Response.error())))); });
