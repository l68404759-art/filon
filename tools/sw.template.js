// Généré par tools/build.mjs : ne pas modifier sw.js à la main.
// Chaque fichier est rangé avec son empreinte : une mise à jour ne retélécharge que ce qui a changé.
const FILES = /*FILES*/{};
const CACHE = 'arcado', base = self.registration.scope, key = p => `${base}${p}?v=${FILES[p]}`;

self.addEventListener('install', e => e.waitUntil((async () => {
  const c = await caches.open(CACHE);
  await Promise.all(Object.keys(FILES).map(async p => {
    if (await c.match(key(p))) return;
    const r = await fetch(base + p, { cache: 'no-cache' }); if (!r.ok) throw new Error(`${p} : ${r.status}`);
    await c.put(key(p), r);
  }));
  await self.skipWaiting();
})()));

self.addEventListener('activate', e => e.waitUntil((async () => {
  const c = await caches.open(CACHE), keep = new Set(Object.keys(FILES).map(key));
  await Promise.all((await c.keys()).filter(r => !keep.has(r.url)).map(r => c.delete(r)));
  // Caches de la toute première version de Filon
  await Promise.all((await caches.keys()).filter(n => /^filon-\d+$/.test(n)).map(n => caches.delete(n)));
  await self.clients.claim();
})()));

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const u = e.request.url.split(/[?#]/)[0]; if (!u.startsWith(base)) return;
  let p = u.slice(base.length); if (!p || p.endsWith('/')) p += 'index.html'; if (!FILES[p]) return;
  e.respondWith(caches.open(CACHE).then(c => c.match(key(p))).then(r => r || fetch(e.request)));
});
