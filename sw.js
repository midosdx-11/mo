const CACHE = 'gofhub-v33';
const SHELL = ['./', './config.js', './modern.css', './push.js', './push-config.js', './gas-bridge.js', './manifest.webmanifest', './icon-192.png', './icon-512.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE).then((c) => Promise.all(SHELL.map((u) => c.add(u).catch(() => null)))).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())
  );
});

// نفس الموقع + مكتبات CDN + الخطوط: نعرض من الكاش فوراً ونحدّث في الخلفية
// طلبات Apps Script (POST) مبتتخزنش أبداً
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const ok = url.origin === location.origin || /cdnjs\.cloudflare\.com|cdn\.jsdelivr\.net|fonts\.googleapis\.com|fonts\.gstatic\.com/.test(url.host);
  if (!ok) return;
  e.respondWith(
    caches.open(CACHE).then(async (c) => {
      const hit = await c.match(req);
      const net = fetch(req).then((r) => { if (r && (r.ok || r.type === 'opaque')) c.put(req, r.clone()); return r; }).catch(() => hit);
      return hit || net;
    })
  );
});

// إشعارات والتطبيق مقفول
self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data.json().data || {}; } catch (err) {}
  const o = { body: d.body || '', icon: 'icon-192.png', badge: 'icon-192.png', dir: 'rtl', lang: 'ar' };
  if (d.tag) { o.tag = d.tag; o.renotify = d.loud === '1'; } // نفس الـ tag = يتحدث مكانه
  e.waitUntil(self.registration.showNotification(d.title || 'Game Of Fantasy', o));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((l) => (l.length ? l[0].focus() : self.clients.openWindow('./'))));
});
