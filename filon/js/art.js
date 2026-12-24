// Dessins procéduraux : rochers, robots, pioches, minerais. Aucun fichier image requis.
import { BIOMES, ROBOTS, PICKS } from './data.js';

export const rand = seed => () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);

/** Éclaircit (k > 0) ou assombrit (k < 0) une couleur hexadécimale. */
export function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16);
  // Ombres tirées vers le violet, lumières vers le jaune : plus vivant qu'un simple noir/blanc
  const to = k > 0 ? [255, 244, 214] : [28, 12, 40];
  const a = Math.min(1, Math.abs(k));
  const c = [n >> 16, n >> 8 & 255, n & 255].map((v, i) => Math.round(v + (to[i] - v) * a));
  return `rgb(${c})`;
}
export function alpha(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${n >> 16},${n >> 8 & 255},${n & 255},${a})`;
}

export function poly(g, pts, fill, stroke, w) {
  g.beginPath();
  pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])));
  g.closePath();
  if (fill) { g.fillStyle = fill; g.fill(); }
  if (stroke) { g.strokeStyle = stroke; g.lineWidth = w; g.lineJoin = 'round'; g.stroke(); }
}

/** Un éclat de cristal pointant vers `a`, base en (x, y). */
export function shard(g, x, y, a, len, w, color) {
  g.save();
  g.translate(x, y); g.rotate(a + Math.PI / 2);
  poly(g, [[-w, 0], [-w, -len * .68], [0, -len], [w, -len * .68], [w, 0], [0, w * .7]], shade(color, -.75), shade(color, -.75), w * .55);
  poly(g, [[-w, 0], [-w, -len * .68], [0, -len], [0, w * .7]], shade(color, .45));
  poly(g, [[0, w * .7], [0, -len], [w, -len * .68], [w, 0]], shade(color, -.18));
  poly(g, [[-w * .55, -len * .1], [-w * .55, -len * .62], [-w * .2, -len * .72], [-w * .2, -len * .1]], 'rgba(255,255,255,.55)');
  g.restore();
}

export function crystalCluster(g, x, y, size, color, rnd, dir = -Math.PI / 2) {
  for (const [da, l] of [[-.75, .62], [.7, .7], [0, 1]]) shard(g, x + Math.sin(da) * size * .22, y, dir + da + (rnd() - .5) * .3, size * l, size * .2, color);
}

/** Rocher à facettes centré en (0, 0). Renvoie son contour pour les fissures et les débris. */
export function drawRock(g, R, seed, biome, kind) {
  const rnd = rand(seed), b = BIOMES[biome];
  const base = kind === 'golden' ? '#f0b02e' : kind === 'geode' ? '#54456e' : b.rock;
  const ore = kind === 'golden' ? '#fff0a8' : kind === 'geode' ? '#ff7fc4' : b.oreC;
  const N = 13, outer = [], inner = [];
  for (let i = 0; i < N; i++) {
    const a = i / N * Math.PI * 2 + (rnd() - .5) * .22, c = Math.cos(a), s = Math.sin(a);
    const r = R / Math.pow(Math.abs(c) ** 3 + Math.abs(s) ** 3, 1 / 3) * (.86 + rnd() * .12);
    outer.push([c * r, s * r]);
    inner.push([c * r * (.56 + rnd() * .12) - R * .05, s * r * (.54 + rnd() * .12) - R * .1]);
  }
  poly(g, outer, shade(base, -.78), shade(base, -.78), R * .13);
  const mid = [-R * .08, -R * .16];
  const light = (p, q) => { const a = Math.atan2(p[1] + q[1], p[0] + q[0]); return Math.cos(a) * -.45 + Math.sin(a) * -.85; };
  const tri = (pts, k) => { const c = shade(base, k); poly(g, pts, c, c, 1); };
  for (let i = 0; i < N; i++) {
    const j = (i + 1) % N, l = light(outer[i], outer[j]);
    tri([outer[i], outer[j], inner[i]], l * .4 - .08 + rnd() * .1);
    tri([outer[j], inner[j], inner[i]], l * .32 + rnd() * .1);
    tri([inner[i], inner[j], mid], .1 + l * .14 + rnd() * .08);
  }
  // Liseré de lumière sur l'arête supérieure
  g.lineCap = 'round';
  for (let i = 0; i < N; i++) {
    const j = (i + 1) % N;
    if (light(outer[i], outer[j]) < .45) continue;
    g.strokeStyle = shade(base, .6); g.lineWidth = R * .03;
    g.beginPath(); g.moveTo(outer[i][0] * .96, outer[i][1] * .96); g.lineTo(outer[j][0] * .96, outer[j][1] * .96); g.stroke();
  }
  const spots = kind === 'boss' ? [[-.72, -.62], [.7, -.66], [-.78, .5], [.76, .5]]
    : kind === 'geode' ? [[0, .12], [-.3, .25], [.32, .22], [-.55, -.35], [.55, -.42]]
      : [[-.48, -.3], [.44, -.42], [.52, .34], [-.42, .5], [.04, .1]];
  for (const [x, y] of spots) crystalCluster(g, (x + (rnd() - .5) * .12) * R, (y + (rnd() - .5) * .12) * R + R * .12, R * (kind === 'geode' ? .4 : .24 + rnd() * .12), ore, rnd, -Math.PI / 2 + x * .7);
  return { outer, base, ore };
}

/** Fissures ramifiées, révélées une à une quand le rocher s'abîme. */
export function makeCracks(R, seed) {
  const rnd = rand(seed ^ 0x5bd1e995), out = [];
  const grow = (x, y, a, len, w, at) => {
    const pts = [[x, y]];
    const steps = 3 + Math.floor(rnd() * 2);
    for (let i = 0; i < steps; i++) {
      a += (rnd() - .5) * 1.1;
      x += Math.cos(a) * len / steps; y += Math.sin(a) * len / steps;
      pts.push([x, y]);
      if (w > .5 && rnd() < .45) grow(x, y, a + (rnd() < .5 ? -1 : 1) * .9, len * .4, w * .5, at + .08);
    }
    out.push({ pts, w: w * R * .04, at });
  };
  for (let i = 0; i < 8; i++) grow((rnd() - .5) * R * .2, (rnd() - .5) * R * .2, i * 2.4 + rnd(), R * (.65 + rnd() * .2), 1, .08 + i * .105);
  return out;
}

/** Visage du boss, animé : yeux, sourcils, mâchoire. */
export function drawBossFace(g, R, t, color, anger, hurt) {
  const blink = Math.sin(t * 1.7) > .985 || hurt > .6 ? .15 : 1;
  const eye = anger > .5 ? '#ff5638' : color;
  for (const s of [-1, 1]) {
    g.save();
    g.translate(s * R * .34, -R * .16);
    g.fillStyle = 'rgba(24,8,30,.92)';
    g.beginPath(); g.ellipse(0, 0, R * .21, R * .19 * Math.max(.4, blink), 0, 0, 7); g.fill();
    g.fillStyle = eye;
    g.beginPath(); g.ellipse(Math.sin(t * .9) * R * .04, R * .01, R * .115, R * .125 * blink, 0, 0, 7); g.fill();
    g.fillStyle = '#fff';
    g.beginPath(); g.arc(-R * .04, -R * .05 * blink, R * .035 * blink, 0, 7); g.fill();
    g.rotate(s * (.22 + anger * .2));
    poly(g, [[-R * .27, -R * .3], [R * .27, -R * .3], [R * .23, -R * .15], [-R * .23, -R * .15]], 'rgba(30,12,38,.95)');
    g.restore();
  }
  const open = .1 + anger * .08 + Math.abs(Math.sin(t * 2.2)) * .05 + hurt * .1;
  g.fillStyle = 'rgba(24,8,30,.95)';
  g.beginPath(); g.roundRect(-R * .38, R * .22, R * .76, R * (open + .12), R * .08); g.fill();
  for (let i = 0; i < 4; i++) {
    const x = -R * .3 + i * R * .2;
    poly(g, [[x - R * .07, R * .22], [x + R * .07, R * .22], [x, R * .34]], '#fff3dc');
  }
}

export function drawFist(g, R, biome) {
  const c = BIOMES[biome].rock;
  const p = [[-.24, -.16], [-.08, -.27], [.16, -.24], [.27, -.02], [.2, .22], [-.1, .26], [-.26, .1]].map(q => [q[0] * R, q[1] * R]);
  poly(g, p, shade(c, -.1), shade(c, -.78), R * .07);
  poly(g, [p[0], p[1], p[2], [0, -R * .05]], shade(c, .28));
  poly(g, [p[2], p[3], p[4], [0, -R * .05]], shade(c, -.22));
}

/** Robot mineur centré en (0, 0), taille `s`, tourné vers la droite. */
export function drawRobot(g, i, s, t, attack = 0) {
  const { c, body, tool } = ROBOTS[i];
  const ink = '#2a1730', L = s * .09;
  g.lineJoin = g.lineCap = 'round';
  // Outil, derrière le corps
  g.save();
  g.translate(s * .4, s * .1);
  if (tool === 0) {
    const w = Math.sin(t * 40) * attack * s * .02;
    poly(g, [[0, -s * .2 + w], [s * .42, 0], [0, s * .2 + w]], '#c9d2dc', ink, L);
    g.strokeStyle = '#7f8b9a'; g.lineWidth = s * .05;
    for (const k of [.1, .22]) { g.beginPath(); g.moveTo(s * k, -s * (.15 - k * .35)); g.lineTo(s * (k + .04), s * (.15 - k * .35)); g.stroke(); }
  } else if (tool === 1) {
    g.rotate(-.7 + attack * 1.3);
    g.strokeStyle = ink; g.lineWidth = s * .16; g.beginPath(); g.moveTo(0, 0); g.lineTo(s * .34, 0); g.stroke();
    g.strokeStyle = '#a87443'; g.lineWidth = s * .07; g.stroke();
    g.fillStyle = '#c9d2dc'; g.strokeStyle = ink; g.lineWidth = L;
    g.beginPath(); g.roundRect(s * .26, -s * .24, s * .22, s * .48, s * .05); g.fill(); g.stroke();
  } else if (tool === 2) {
    g.fillStyle = '#5b5270'; g.strokeStyle = ink; g.lineWidth = L;
    g.beginPath(); g.roundRect(-s * .05, -s * .1, s * .34, s * .2, s * .06); g.fill(); g.stroke();
    g.fillStyle = attack > .3 ? '#fff' : '#ff8f6b';
    g.beginPath(); g.arc(s * .3, 0, s * .08, 0, 7); g.fill();
  } else {
    for (const k of [-1, 1]) {
      g.save(); g.rotate(k * (.5 - attack * .4));
      g.strokeStyle = ink; g.lineWidth = s * .2; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(s * .25, k * s * .16, s * .38, 0); g.stroke();
      g.strokeStyle = '#c9d2dc'; g.lineWidth = s * .09; g.stroke();
      g.restore();
    }
  }
  g.restore();
  // Rotor
  g.strokeStyle = ink; g.lineWidth = s * .08;
  g.beginPath(); g.moveTo(0, -s * .4); g.lineTo(0, -s * .62); g.stroke();
  g.fillStyle = 'rgba(255,255,255,.75)';
  g.beginPath(); g.ellipse(0, -s * .63, s * (.16 + .26 * Math.abs(Math.cos(t * 28))), s * .05, 0, 0, 7); g.fill();
  // Corps
  const shape = () => {
    g.beginPath();
    if (body === 0) g.arc(0, 0, s * .44, 0, 7);
    else if (body === 1) g.roundRect(-s * .42, -s * .4, s * .84, s * .8, s * .16);
    else if (body === 2) g.roundRect(-s * .34, -s * .48, s * .68, s * .94, s * .34);
    else g.ellipse(0, s * .04, s * .5, s * .4, 0, 0, 7);
  };
  shape(); g.fillStyle = c; g.fill();
  g.save(); g.clip();
  g.fillStyle = shade(c, -.28); g.beginPath(); g.ellipse(-s * .05, s * .5, s * .7, s * .34, 0, 0, 7); g.fill();
  g.fillStyle = shade(c, .4); g.beginPath(); g.ellipse(-s * .2, -s * .34, s * .22, s * .08, -.4, 0, 7); g.fill();
  if (body === 3) { g.strokeStyle = shade(c, -.45); g.lineWidth = s * .05; g.beginPath(); g.moveTo(-s * .12, -s * .4); g.quadraticCurveTo(-s * .24, 0, -s * .12, s * .5); g.stroke(); }
  g.restore();
  shape(); g.strokeStyle = ink; g.lineWidth = L; g.stroke();
  // Œil
  const blink = Math.sin(t * 1.3 + i * 2) > .97 ? .15 : 1;
  g.fillStyle = '#fffaf0'; g.beginPath(); g.ellipse(s * .12, -s * .06, s * .2, s * .2 * blink, 0, 0, 7); g.fill();
  g.lineWidth = s * .06; g.stroke();
  g.fillStyle = ink; g.beginPath(); g.ellipse(s * .17, -s * .05, s * .09, s * .1 * blink, 0, 0, 7); g.fill();
}

/** Pioche : le manche part de (0, 0), la tête est en haut. */
export function drawPick(g, tier, s) {
  const c = PICKS[tier].c, ink = '#2a1730';
  g.lineCap = g.lineJoin = 'round';
  g.strokeStyle = ink; g.lineWidth = s * .2; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -s * .92); g.stroke();
  g.strokeStyle = '#a0683a'; g.lineWidth = s * .1; g.stroke();
  g.strokeStyle = '#d09a5c'; g.lineWidth = s * .03; g.beginPath(); g.moveTo(-s * .02, -s * .04); g.lineTo(-s * .02, -s * .7); g.stroke();
  const bulge = .1 + tier * .008;
  const head = [[-.62, -.6], [-.3, -.88 - bulge * .4], [0, -.96 - bulge * .4], [.3, -.88 - bulge * .4], [.62, -.6], [.27, -.74 + bulge * .2], [0, -.76 + bulge * .2], [-.27, -.74 + bulge * .2]].map(p => [p[0] * s, p[1] * s]);
  poly(g, head, c, ink, s * .11);
  poly(g, head, c);
  poly(g, [head[0], head[1], head[2], head[3], head[4], [s * .28, -s * .84], [0, -s * .89], [-s * .28, -s * .84]], shade(c, .55));
  if (tier >= 3) shard(g, 0, -s * .74, -Math.PI / 2, s * .2, s * .07, shadeHex(c));
}
const shadeHex = c => (c === '#ffd23c' ? '#ff7a4c' : '#fff1b0');

export function drawOre(g, i, s) { crystalCluster(g, 0, s * .36, s * .82, BIOMES[i].oreC, rand(i + 3)); }

const cache = new Map();
/** Icône d'un dessin sous forme d'URL, pour l'interface HTML. */
export function icon(type, i, px = 132) {
  const key = type + i;
  if (cache.has(key)) return cache.get(key);
  const cv = document.createElement('canvas');
  cv.width = cv.height = px;
  const g = cv.getContext('2d');
  g.translate(px / 2, px / 2);
  if (type === 'bot') { g.translate(-px * .07, px * .07); drawRobot(g, i, px * .72, 0); }
  else if (type === 'pick') { g.rotate(.6); g.translate(0, px * .4); drawPick(g, i, px * .82); }
  else drawOre(g, i, px);
  const url = cv.toDataURL();
  cache.set(key, url);
  return url;
}

/** Décor de la mine : dégradé, parois, stalactites, étais, lanterne, sol. */
export function drawCave(g, w, h, groundY, floorNo, biome) {
  const b = BIOMES[biome], rnd = rand(biome * 77 + Math.floor((floorNo - 1) / 2) * 13 + 5);
  const [top, bottom] = b.bg;
  const sky = g.createLinearGradient(0, 0, 0, groundY * 1.1);
  sky.addColorStop(0, bottom); sky.addColorStop(.55, top); sky.addColorStop(1, shade(top, .12));
  g.fillStyle = sky; g.fillRect(0, 0, w, h);
  const glow = g.createRadialGradient(w / 2, groundY * .62, 0, w / 2, groundY * .62, w * .75);
  glow.addColorStop(0, alpha(b.oreC, .34)); glow.addColorStop(1, alpha(b.oreC, 0));
  g.fillStyle = glow; g.fillRect(0, 0, w, h);

  // Trois plans de parois, du plus lointain au plus proche
  [[.3, .1], [.2, -.22], [.1, -.5]].forEach(([depth, k], layer) => {
    const col = shade(top, k);
    for (const side of [0, 1]) {
      const pts = [[side ? w : 0, -10]];
      for (let y = -10; y <= groundY + 30; y += h * .055) {
        const n = w * depth * (.55 + rnd() * .75) * (.75 + .5 * Math.abs(y / groundY - .5));
        pts.push([side ? w - n : n, y]);
      }
      pts.push([side ? w : 0, groundY + 40]);
      poly(g, pts, col);
    }
    for (let i = 0; i < 7; i++) {
      const x = rnd() * w, l = h * (.05 + rnd() * .1) * (1.5 - layer * .3), ww = w * (.03 + rnd() * .05);
      poly(g, [[x - ww, -4], [x + ww, -4], [x + ww * .2, l]], col);
    }
  });
  // Cristaux incrustés dans les parois
  for (let i = 0; i < 8; i++) {
    const left = i % 2, x = left ? rnd() * w * .1 : w - rnd() * w * .1, y = groundY * (.3 + rnd() * .62);
    crystalCluster(g, x, y, w * (.035 + rnd() * .035), b.oreC, rnd, left ? -.3 : Math.PI + .3);
  }
  // Étais en bois
  const wood = '#7a4a2c', post = w * .05, beamY = groundY * .3;
  const plank = (x, y, pw, ph) => {
    g.fillStyle = shade(wood, -.72); g.fillRect(x - 2, y - 2, pw + 4, ph + 4);
    g.fillStyle = shade(wood, -.2); g.fillRect(x, y, pw, ph);
    g.fillStyle = shade(wood, .12);
    if (pw > ph) g.fillRect(x, y, pw, ph * .3); else g.fillRect(x, y, pw * .3, ph);
  };
  plank(w * .045, beamY, post, groundY - beamY); plank(w * .955 - post, beamY, post, groundY - beamY);
  plank(-4, beamY - post * .5, w + 8, post);
  // Lanternes
  for (const x of [w * .2, w * .8]) {
    const y = beamY + post * 1.5;
    const l = g.createRadialGradient(x, y, 0, x, y, w * .26);
    l.addColorStop(0, 'rgba(255,214,120,.6)'); l.addColorStop(.3, 'rgba(255,180,80,.2)'); l.addColorStop(1, 'rgba(255,170,70,0)');
    g.fillStyle = l; g.fillRect(x - w * .3, y - w * .3, w * .6, w * .6);
    g.strokeStyle = '#2a1730'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, beamY + post * .4); g.lineTo(x, y - 8); g.stroke();
    g.fillStyle = '#2a1730'; g.beginPath(); g.roundRect(x - 8, y - 10, 16, 22, 5); g.fill();
    g.fillStyle = '#ffe08a'; g.beginPath(); g.roundRect(x - 5, y - 5, 10, 12, 3); g.fill();
  }
  // Sol
  const ground = [[0, groundY + 6]];
  for (let x = 0; x <= w + 20; x += w / 9) ground.push([x, groundY + (rnd() - .5) * 9]);
  ground.push([w, h], [0, h]);
  poly(g, ground, shade(b.rock, -.42));
  g.strokeStyle = shade(b.rock, .02); g.lineWidth = 4;
  g.beginPath(); ground.slice(1, -2).forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); g.stroke();
  for (let i = 0; i < 16; i++) {
    const x = rnd() * w, y = groundY + 10 + rnd() * (h - groundY), r = 3 + rnd() * 9;
    poly(g, [[x - r, y + r * .5], [x - r * .4, y - r * .5], [x + r * .7, y - r * .3], [x + r, y + r * .5]], shade(b.rock, rnd() < .5 ? -.55 : -.28));
  }
}
