// Cache hors ligne. Changer VERSION à chaque mise en ligne pour diffuser la mise à jour.
const VERSION = 'filon-1';
const FILES = ['./', 'index.html', 'style.css', 'manifest.webmanifest', 'js/main.js', 'js/engine.js', 'js/data.js', 'js/render.js', 'js/art.js', 'js/ui.js', 'js/icons.js', 'js/audio.js', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  // Ne supprime que nos caches : le domaine peut héberger d'autres pages
  e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('filon-') && n !== VERSION).map(n => caches.delete(n)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(VERSION).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || fetch(e.request)));
});
