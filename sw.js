// Généré par tools/build.mjs : ne pas modifier sw.js à la main.
// Chaque fichier est rangé avec son empreinte : une mise à jour ne retélécharge que ce qui a changé.
const FILES = {
 "assets/ferraille.webp": "4fce9dfb20",
 "assets/filon.webp": "614bcd55d4",
 "ferraille/assets/armes.glb": "6536576628",
 "ferraille/assets/canyon.glb": "b5b7d060d5",
 "ferraille/assets/canyon.json": "df61c19825",
 "ferraille/assets/canyon.webp": "83c9ad6105",
 "ferraille/assets/depot.glb": "02f1a558aa",
 "ferraille/assets/depot.json": "02219936cc",
 "ferraille/assets/depot.webp": "90c0b3a221",
 "ferraille/assets/ennemis.glb": "9e45dede16",
 "ferraille/assets/givre.glb": "9d6197fad0",
 "ferraille/assets/givre.json": "58c36ed053",
 "ferraille/assets/givre.webp": "b9277fd265",
 "ferraille/assets/objets.glb": "5f3a9fff28",
 "ferraille/index.html": "a64a1f4102",
 "ferraille/js/audio.js": "33624a901a",
 "ferraille/js/data.js": "dd2ac2ed5a",
 "ferraille/js/enemies.js": "1293337ea4",
 "ferraille/js/fx.js": "96ff3add11",
 "ferraille/js/gun.js": "1a7845d100",
 "ferraille/js/input.js": "01111e720c",
 "ferraille/js/main.js": "2346be7bff",
 "ferraille/js/match.js": "b27ee23cd8",
 "ferraille/js/physics.js": "6478c8a59c",
 "ferraille/js/save.js": "6fe1d961bc",
 "ferraille/js/stage.js": "cf0621638e",
 "ferraille/js/ui.js": "4f71d00624",
 "ferraille/style.css": "a278ca3233",
 "ferraille/vendor/three.js": "07c273133a",
 "filon/index.html": "9f8d87d6dd",
 "filon/js/art.js": "07d9e63f09",
 "filon/js/audio.js": "c005bd1e48",
 "filon/js/data.js": "c2c7dfd8a1",
 "filon/js/engine.js": "f14f7f8bf0",
 "filon/js/icons.js": "3b488c3d68",
 "filon/js/main.js": "99bd672e70",
 "filon/js/render.js": "f57918ea54",
 "filon/js/ui.js": "a37a0e52ba",
 "filon/style.css": "b1de0e9052",
 "hub.css": "6ea454982e",
 "hub.js": "36573937a7",
 "icons/icon-180.png": "564ced8a22",
 "icons/icon-192.png": "e6b8ed7d88",
 "icons/icon-512.png": "da9e1fc5c9",
 "index.html": "2dd592eb20",
 "manifest.webmanifest": "29e489a809"
};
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
