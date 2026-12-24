// Vérifie que chaque apparition, objectif et objet est atteignable sur les trois cartes. node ferraille/tools/nav.mjs
import { readFileSync } from 'node:fs';
import { Physics } from '../js/physics.js';
let bad = 0;
for (const m of ['depot', 'canyon', 'givre']) {
  const d = JSON.parse(readFileSync(new URL(`../assets/${m}.json`, import.meta.url))), p = new Physics(d.boxes, d.half);
  const t = performance.now(); p.flow(d.start[0], d.start[1]); const ms = performance.now() - t;
  for (const k of ['spawns', 'items', 'zones', 'gens', 'barrels']) for (const [x, z] of d[k]) {
    const h = p.ground(x, z, .3, 99);
    if (h > 1.8 || (k !== 'gens' && k !== 'barrels' && p.distAt(x, z) > 1e8)) { bad++; console.log('PROBLEME', m, k, x, z, 'h', h); }
  }
  // Un robot simulé doit vraiment rejoindre le joueur, au sol comme sur l'estrade
  for (const [tx, tz] of [[d.start[0], d.start[1]], d.items[0]]) {
    p.flow(tx, tz);
    for (const s of d.spawns) {
      const e = { x: s[0], z: s[1] }; let y = 0, k = 0; const o = {};
      for (; k < 3000 && Math.hypot(e.x - tx, e.z - tz) > 1.6; k++) { if (p.dir(e.x, e.z, o)) { e.x += o.x * .045; e.z += o.z * .045; } p.push(e, .38, y); const g = p.ground(e.x, e.z, .15, y); y = g > y ? g : Math.max(g, y - .1); }
      if (k === 3000) { bad++; console.log('BLOQUE', m, s, '->', tx, tz, 'en', e.x.toFixed(1), e.z.toFixed(1), 'y', y.toFixed(1)); }
    }
  }
  console.log(m, 'ok, champ calculé en', ms.toFixed(1), 'ms');
}
process.exit(bad ? 1 : 0);
