// Scène de jeu : canvas, animations et particules.
import { BIOMES } from './data.js';
import { biomeOf, fmt } from './engine.js';
import * as A from './art.js';

const FONT = 'ui-rounded, "SF Pro Rounded", "Nunito", "Segoe UI", system-ui, sans-serif';
const MAX_PARTS = 240;
const TAU = Math.PI * 2;

export class Scene {
  constructor(canvas, game) {
    this.cv = canvas; this.g = canvas.getContext('2d', { alpha: false }); this.game = game;
    this.t = 0; this.parts = []; this.picks = []; this.beams = [];
    this.hitK = 0; this.popT = 1; this.shake = 0; this.scroll = 1; this.flash = 0;
    this.bat = null; this.goldAt = [0, 0]; this.gemAt = [0, 0];
    this.lunge = game.s.robots.map((_, i) => i * .37 % 1.6);
    this.dust = Array.from({ length: 22 }, () => ({ x: Math.random(), y: Math.random(), v: .01 + Math.random() * .03, r: .8 + Math.random() * 1.8 }));
    this.dispHp = 1;
  }

  /** `top` et `bottom` délimitent la zone visible entre le bandeau et le panneau. */
  resize(w, h, top, bottom) {
    const dpr = Math.min(2.5, window.devicePixelRatio || 1);
    if (this.w !== w || this.h !== h || this.dpr !== dpr) {
      this.cv.width = Math.round(w * dpr); this.cv.height = Math.round(h * dpr);
    }
    Object.assign(this, { w, h, dpr });
    const room = bottom - top;
    this.R = Math.min(w * .25, room * .36);
    this.targetY = top + room * .55;
    this.cy ??= this.targetY;
    this.groundY = this.targetY + this.R * 1.02;
    this.cave = this.paintCave(this.game.s.floor, this.cave);
    this.paintBlock();
  }

  /** Peint un calque. Réutilise `old` : iOS plafonne la mémoire totale des canvas. */
  layer(w, h, paint, old) {
    const c = old || document.createElement('canvas');
    c.width = Math.ceil(w * this.dpr); c.height = Math.ceil(h * this.dpr);
    const g = c.getContext('2d');
    g.scale(this.dpr, this.dpr);
    paint(g);
    return c;
  }
  paintCave(floor, old) { return this.layer(this.w, this.h, g => A.drawCave(g, this.w, this.h, this.groundY, floor, biomeOf(floor)), old); }

  paintBlock() {
    if (!this.R) return;
    const { game } = this, R = this.R, S = R * 3;
    this.biome = biomeOf(game.s.floor);
    this.seed ??= Math.floor(Math.random() * 1e9);
    this.block = this.layer(S, S, g => { g.translate(S / 2, S / 2); this.shape = A.drawRock(g, R, this.seed, this.biome, game.kind); }, this.block);
    this.cracks = A.makeCracks(R, this.seed);
    this.halo = this.layer(R * 4.4, R * 4.4, g => {
      const c = R * 2.2, r = g.createRadialGradient(c, c, 0, c, c, c);
      const col = { golden: '#ffd84a', geode: '#ff7fc4', boss: '#ff6a45' }[game.kind] || BIOMES[this.biome].oreC;
      r.addColorStop(0, A.alpha(col, .5)); r.addColorStop(1, A.alpha(col, 0));
      g.fillStyle = r; g.fillRect(0, 0, c * 2, c * 2);
    }, this.halo);
  }

  // ---------- Événements ----------
  onSpawn() { this.seed = Math.floor(Math.random() * 1e9); this.popT = 0; this.dispHp = 1; this.paintBlock(); }
  onFloor() {
    if (!this.w) return;
    [this.prevCave, this.cave] = [this.cave, this.prevCave];
    this.cave = this.paintCave(this.game.s.floor, this.cave);
    this.scroll = 0;
  }
  onHit({ dmg, crit, x, y, auto }) {
    const R = this.R;
    if (x == null) { x = this.w / 2 + (Math.random() - .5) * R * 1.3; y = this.cy + (Math.random() - .5) * R * 1.2; }
    // Le coup porte sur le rocher même si le doigt est à côté
    const dx = x - this.w / 2, dy = y - this.cy, d = Math.hypot(dx, dy) || 1, k = Math.min(1, R * .85 / d);
    const hx = this.w / 2 + dx * k, hy = this.cy + dy * k;
    this.hitK = 1; this.hitDir = Math.sign(dx) || 1;
    if (crit) this.addShake(5);
    this.picks.push({ x: hx, y: hy, t: 0, s: dx >= 0 ? 1 : -1 });
    if (this.picks.length > 4) this.picks.shift();
    for (let i = 0; i < (crit ? 9 : auto ? 2 : 4); i++) this.chip(hx, hy, 1);
    this.parts.push({ type: 'ring', x: hx, y: hy, t: 0, life: .22, r: R * (crit ? .6 : .34) });
    this.parts.push({ type: 'text', x: hx + (Math.random() - .5) * 34, y: hy - 18, vx: (Math.random() - .5) * 40, vy: -150, t: 0, life: crit ? .95 : .7, s: fmt(dmg), size: crit ? 30 : 20, c: crit ? '#ffd23c' : '#fffaf0' });
  }
  chip(x, y, force) {
    const a = Math.random() * TAU, v = (90 + Math.random() * 200) * force;
    this.parts.push({ type: 'chip', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 130, t: 0, life: .7, r: this.R * (.03 + Math.random() * .06) * Math.min(2, force + .2), a, va: (Math.random() - .5) * 14, c: A.shade(this.shape.base, (Math.random() - .5) * .6) });
  }
  onBreak({ kind, gold, biome, gems }) {
    const x = this.w / 2, y = this.cy, big = kind === 'boss' || kind === 'golden';
    this.addShake(big ? 16 : 4);
    if (big) this.flash = 1;
    for (let i = 0; i < (big ? 34 : 13); i++) this.chip(x + (Math.random() - .5) * this.R, y + (Math.random() - .5) * this.R, big ? 2 : 1.4);
    this.parts.push({ type: 'ring', x, y, t: 0, life: .4, r: this.R * (big ? 2.4 : 1.15) });
    this.coins(x, y, big ? 18 : 5);
    for (let i = 0; i < (big ? 6 : 2); i++) this.fly('ore', x, y, [this.w / 2, this.h], BIOMES[biome].oreC);
    for (let i = 0; i < Math.min(8, gems); i++) this.fly('gem', x, y, this.gemAt, '#ff7fc4');
    this.parts.push({ type: 'text', x: x + (big ? 0 : (Math.random() - .5) * this.R), y: y - this.R * .8, vx: 0, vy: -70, t: 0, life: big ? 1.2 : .7, s: '+' + fmt(gold), size: big ? 32 : 22, c: '#ffd23c' });
  }
  coins(x, y, n) { for (let i = 0; i < n; i++) this.fly('coin', x, y, this.goldAt, '#ffd23c'); }
  fly(type, x, y, to, c) {
    const a = Math.random() * TAU, v = 60 + Math.random() * 150;
    this.parts.push({ type, x, y, x0: x + Math.cos(a) * v * .6, y0: y + Math.sin(a) * v * .45, to, t: -Math.random() * .12, life: .75 + Math.random() * .25, c });
  }
  addShake(n) { if (this.game.s.set.shake) this.shake = Math.min(18, this.shake + n); }
  onSkill(id) {
    if (id === 'tnt') { this.flash = 1; this.addShake(18); for (let i = 0; i < 26; i++) this.chip(this.w / 2, this.cy, 2.2); }
  }
  spawnBat() { this.bat = { t: 0, dir: Math.random() < .5 ? 1 : -1 }; }
  batPos() {
    const b = this.bat, k = b.t / 9;
    return [b.dir > 0 ? -30 + k * (this.w + 60) : this.w + 30 - k * (this.w + 60), this.targetY - this.R * 1.15 + Math.sin(b.t * 2.6) * this.R * .4];
  }
  hitBat(x, y) {
    if (!this.bat) return null;
    const p = this.batPos();
    if (Math.hypot(p[0] - x, p[1] - y) > 46) return null;
    this.bat = null;
    return p;
  }

  // ---------- Image ----------
  draw(dt) {
    const { g, w, h, R, game } = this;
    if (!R) return;
    this.t += dt;
    this.cy += (this.targetY - this.cy) * Math.min(1, dt * 12);
    this.hitK = Math.max(0, this.hitK - dt * 7);
    this.popT = Math.min(1, this.popT + dt * 8);
    this.shake = Math.max(0, this.shake - dt * 45);
    this.flash = Math.max(0, this.flash - dt * 4);
    this.scroll = Math.min(1, this.scroll + dt * 2.4);
    this.dispHp += (game.hp / game.hpMax - this.dispHp) * Math.min(1, dt * 14);

    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    // Descente à l'étage suivant : l'ancien décor monte et sort de l'écran
    const e = 1 - Math.pow(1 - this.scroll, 3), off = (1 - e) * h;
    if (this.scroll < 1 && this.prevCave) g.drawImage(this.prevCave, 0, off - h, w, h);
    g.drawImage(this.cave, 0, off, w, h);
    g.save();
    g.translate((Math.random() - .5) * this.shake, (Math.random() - .5) * this.shake + off);

    g.fillStyle = 'rgba(255,240,200,.35)';
    for (const d of this.dust) {
      d.y -= d.v * dt; if (d.y < 0) { d.y = 1; d.x = Math.random(); }
      g.globalAlpha = .5 + .5 * Math.sin(this.t * 2 + d.x * 30);
      g.beginPath(); g.arc((d.x + Math.sin(this.t * .4 + d.y * 9) * .02) * w, d.y * this.groundY, d.r, 0, TAU); g.fill();
    }
    g.globalAlpha = 1;
    this.drawBots(dt, true);
    this.drawBlock();
    this.drawBots(0, false);
    this.drawPicks(dt);
    g.restore();
    this.drawParts(dt);
    if (this.bat) this.drawBat(dt);
    if (this.flash) { g.fillStyle = `rgba(255,236,190,${this.flash * .5})`; g.fillRect(0, 0, w, h); }
  }

  drawBlock() {
    const { g, R, game, t } = this, x = this.w / 2, boss = game.kind === 'boss';
    const y = this.cy + (boss ? Math.sin(t * 2) * R * .03 : 0);
    g.fillStyle = 'rgba(20,6,26,.45)';
    g.beginPath(); g.ellipse(x, this.groundY + 4, R * 1.05, R * .15, 0, 0, TAU); g.fill();
    if (game.respawn > 0) return;
    const pulse = 1 + Math.sin(t * 3) * .04;
    g.drawImage(this.halo, x - R * 2.2 * pulse, y - R * 2.2 * pulse, R * 4.4 * pulse, R * 4.4 * pulse);
    // Apparition avec léger dépassement, puis écrasement à chaque coup
    const p = this.popT, pop = 1 + 2.7 * Math.pow(p - 1, 3) + 1.7 * Math.pow(p - 1, 2), k = this.hitK * this.hitK;
    g.save();
    g.translate(x, y + R * .9);
    g.rotate(k * .035 * (this.hitDir || 1));
    g.scale(pop * (1 + k * .07), pop * (1 - k * .08));
    g.translate(0, -R * .9);
    g.drawImage(this.block, -R * 1.5, -R * 1.5, R * 3, R * 3);
    const dmg = 1 - game.hp / game.hpMax;
    g.lineCap = g.lineJoin = 'round';
    for (const c of this.cracks) {
      if (dmg < c.at) continue;
      const path = o => { g.beginPath(); c.pts.forEach((q, i) => (i ? g.lineTo(q[0] + o, q[1] + o) : g.moveTo(q[0] + o, q[1] + o))); g.stroke(); };
      g.lineWidth = c.w; g.strokeStyle = A.shade(this.shape.base, .35); path(R * .018);
      g.strokeStyle = A.shade(this.shape.base, -.85); path(0);
    }
    if (boss) A.drawBossFace(g, R, t, BIOMES[this.biome].oreC, dmg, k);
    if (k > .3) { g.globalAlpha = (k - .3) * .35; g.globalCompositeOperation = 'lighter'; g.drawImage(this.block, -R * 1.5, -R * 1.5, R * 3, R * 3); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; }
    g.restore();
    if (boss) for (const s of [-1, 1]) {
      g.save(); g.translate(x + s * R * 1.22, y + R * .45 + Math.sin(t * 2.4 + s) * R * .1); g.scale(s, 1); A.drawFist(g, R, this.biome); g.restore();
    }
  }

  botPos(i) {
    const side = i % 2 ? 1 : -1, row = Math.floor(i / 2);
    const reach = Math.min(this.w / 2 - 24, this.R * (row % 2 ? 1.82 : 1.45));
    return [this.w / 2 + side * reach, this.cy + this.R * (.72 - row * .33), side];
  }
  /** Rangées du haut derrière le rocher, rangées du bas devant. */
  drawBots(dt, back) {
    const { g, game, t } = this, s = Math.max(24, this.R * .36), fast = game.s.active.over > 0 ? 3 : 1;
    game.s.robots.forEach((l, i) => {
      if (!l) return;
      if (dt) {
        this.lunge[i] += dt * fast;
        if (this.lunge[i] > 1.6) {
          this.lunge[i] = 0;
          if (game.respawn <= 0) {
            const [x, y, side] = this.botPos(i);
            this.parts.push({ type: 'spark', x: x - side * this.R * .55, y, t: 0, life: .25, c: BIOMES[this.biome].oreC });
            if (this.parts.length < 100) this.chip(x - side * this.R * .6, y, .7);
          }
        }
      }
      if ((i >= 6) !== back) return;
      const [x, y, side] = this.botPos(i), a = Math.max(0, 1 - this.lunge[i] / .35);
      g.save();
      g.translate(x - side * a * s * .45, y + Math.sin(t * 3 + i * 1.7) * s * .1);
      if (fast > 1) { g.fillStyle = 'rgba(120,220,255,.28)'; g.beginPath(); g.arc(0, 0, s * .8, 0, TAU); g.fill(); }
      g.scale(-side, 1);
      A.drawRobot(g, i, s, t, a);
      g.restore();
    });
  }

  drawPicks(dt) {
    const { g } = this;
    this.picks = this.picks.filter(p => (p.t += dt) < .2);
    for (const p of this.picks) {
      const k = Math.min(1, p.t / .07), s = this.R * .8;
      g.save();
      g.globalAlpha = p.t > .12 ? 1 - (p.t - .12) / .08 : 1;
      g.translate(p.x + p.s * s * .75, p.y + s * .55); g.scale(p.s, 1);
      g.rotate(.5 - k * 1.35);
      A.drawPick(g, this.game.s.tier, s);
      g.restore();
    }
  }

  drawParts(dt) {
    const { g } = this;
    if (this.parts.length > MAX_PARTS) this.parts.splice(0, this.parts.length - MAX_PARTS);
    this.parts = this.parts.filter(p => (p.t += dt) < p.life);
    for (const p of this.parts) {
      if (p.t < 0) continue;
      const k = p.t / p.life;
      if (p.type === 'chip') {
        p.vy += 900 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.a += p.va * dt;
        if (p.y > this.groundY && p.vy > 0) { p.vy *= -.35; p.vx *= .6; }
        g.globalAlpha = Math.min(1, (1 - k) * 3);
        const c = Math.cos(p.a) * p.r, s = Math.sin(p.a) * p.r;
        A.poly(g, [[p.x + c, p.y + s], [p.x - s, p.y + c], [p.x - c * .8, p.y - s * .8], [p.x + s * .6, p.y - c * .6]], p.c);
      } else if (p.type === 'ring') {
        g.globalAlpha = 1 - k; g.strokeStyle = '#fff3cf'; g.lineWidth = 5 * (1 - k);
        g.beginPath(); g.arc(p.x, p.y, p.r * (.35 + .65 * (1 - (1 - k) ** 2)), 0, TAU); g.stroke();
      } else if (p.type === 'spark') {
        g.globalAlpha = 1 - k; g.fillStyle = p.c; const r = 11 * (1 - k * .5);
        A.poly(g, [0, 1, 2, 3, 4, 5, 6, 7].map(i => { const a = i / 8 * TAU, q = i % 2 ? r * .35 : r; return [p.x + Math.cos(a) * q, p.y + Math.sin(a) * q]; }), p.c);
      } else if (p.type === 'text') {
        p.x += p.vx * dt; p.y += p.vy * dt; p.vy *= 1 - 3 * dt;
        const pop = Math.min(1, p.t / .08);
        g.globalAlpha = Math.min(1, (1 - k) * 2.5);
        g.font = `800 ${p.size * (.6 + .4 * pop)}px ${FONT}`; g.textAlign = 'center';
        g.lineWidth = p.size * .22; g.lineJoin = 'round'; g.strokeStyle = 'rgba(36,14,44,.85)';
        g.strokeText(p.s, p.x, p.y); g.fillStyle = p.c; g.fillText(p.s, p.x, p.y);
      } else {
        // Butin : jaillit, puis file vers son compteur
        const out = Math.min(1, k / .35), go = Math.max(0, (k - .35) / .65) ** 2;
        const bx = p.x + (p.x0 - p.x) * (1 - (1 - out) ** 2), by = p.y + (p.y0 - p.y) * (1 - (1 - out) ** 2);
        const x = bx + (p.to[0] - bx) * go, y = by + (p.to[1] - by) * go;
        g.globalAlpha = 1;
        if (p.type === 'coin') {
          const sq = Math.abs(Math.cos(this.t * 9 + p.x0));
          g.fillStyle = '#8a4a08'; g.beginPath(); g.ellipse(x, y, 8 * sq + 2, 9.5, 0, 0, TAU); g.fill();
          g.fillStyle = p.c; g.beginPath(); g.ellipse(x, y, 6 * sq + 1, 7.5, 0, 0, TAU); g.fill();
        } else A.shard(g, x, y + 7, -Math.PI / 2 + Math.sin(this.t * 6 + p.x0) * .5, 17, 5, p.c);
      }
    }
    g.globalAlpha = 1;
  }

  drawBat(dt) {
    const { g } = this, b = this.bat;
    b.t += dt;
    if (b.t > 9) { this.bat = null; return; }
    const [x, y] = this.batPos(), flap = Math.sin(b.t * 16);
    g.save(); g.translate(x, y);
    const l = g.createRadialGradient(0, 0, 0, 0, 0, 52);
    l.addColorStop(0, 'rgba(255,220,90,.7)'); l.addColorStop(1, 'rgba(255,220,90,0)');
    g.fillStyle = l; g.fillRect(-52, -52, 104, 104);
    g.lineJoin = 'round';
    for (const s of [-1, 1]) A.poly(g, [[s * 6, -4], [s * 20, -14 - flap * 11], [s * 36, -4 - flap * 15], [s * 27, 2 - flap * 5], [s * 19, 0], [s * 13, 8], [s * 6, 7]], '#ffbf2e', '#5a2a10', 2.5);
    A.poly(g, [[-9, -6], [-8, -17], [-2, -10], [2, -10], [8, -17], [9, -6], [7, 9], [0, 13], [-7, 9]], '#ffd95c', '#5a2a10', 2.5);
    g.fillStyle = '#3a1420';
    for (const s of [-1, 1]) { g.beginPath(); g.arc(s * 3.6, -2, 2.1, 0, TAU); g.fill(); }
    g.restore();
  }
}
