// Une partie : joueur, règles, vagues, objectifs, projectiles, ramassage.
import * as T from '../vendor/three.js';
import * as D from './data.js';
import { sfx, setIntensity } from './audio.js';

const GRAV = 17, EYE = 1.62, R = .34, a = new T.Vector3(), b = new T.Vector3(), TAU = Math.PI * 2;
const angle = d => { d %= TAU; return d > Math.PI ? d - TAU : d < -Math.PI ? d + TAU : d; };

export class Match {
  /** cfg : { map, mission? } ; sans mission, c'est la survie. */
  constructor(core, cfg) {
    const { stage, fx, enemies, gun, save, hud, input } = core; Object.assign(this, { stage, fx, enemies, gun, save, hud, input, cfg });
    this.level = stage.level; this.phys = this.level.phys; this.data = this.level.data; this.mission = cfg.mission; this.time = 0; this.over = null; this.shake = 0;
    const g = save.gear; this.mods = { dmg: 1, rate: 1, reload: 1, mag: 1, regen: 1, head: 1, leech: 0, speed: 1 + (g.boots || 0) * .03, blast: 1, spark: 0 }; this.perks = {};
    const max = 100 + (g.armor || 0) * 12, [x, z, yaw] = this.data.start;
    this.pl = { x, z, y: 0, vx: 0, vz: 0, vy: 0, yaw, pitch: 0, hp: max, max, air: false, sprint: false, hurtT: 9, dead: false, nades: 2 + (g.grenades || 0) }; this.nadeMax = this.pl.nades;
    this.st = { kills: 0, shots: 0, hits: 0, credits: 0, crits: 0, dealt: 0 }; this.recoil = 0; this.eyeY = 0; this.fov = 1; this.streak = 0; this.streakT = 0;
    fx.clear(); fx.setSnow(this.level.snow); enemies.clear(); this.items = []; this.nades = []; this.rockets = []; this.mortars = []; this.barrels = []; this.gens = []; this.objs = [];
    gun.equip(save.load, save.weapons, g, this.mods);
    for (const [bx, bz] of this.data.barrels) this.addBarrel(bx, bz);
    for (const [ix, iz] of this.data.items.slice(0, 4)) this.addItem(Math.random() < .5 ? 'soin' : 'munitions', ix, iz, true);
    this.left = 0; this.queue = []; this.spawnT = 1.4; this.wave = 0; this.lvl = this.mission?.lvl ?? 0; this.hold = 0;
    if (!this.mission) this.nextWave(); else {
      const m = this.mission; this.left = m.n || 0; this.toSpawn = m.n || Infinity;
      if (m.type === 'gens') for (const [gx, gz] of this.data.gens) this.addGen(gx, gz);
      if (m.type === 'hold') this.addZone(); hud.banner(m.name, D.OBJECTIVE[m.type](m));
    }
    setIntensity(1);
  }
  put(name, x, y, z) { const o = this.stage.props[name].clone(); o.position.set(x, y, z); this.stage.scene.add(o); this.objs.push(o); return o; }
  drop(o) { this.stage.scene.remove(o); const i = this.objs.indexOf(o); if (i >= 0) this.objs.splice(i, 1); }
  addBarrel(x, z) { const y = this.phys.ground(x, z, .1, 9); if (y > 2) return; const o = this.put('baril', x, y, z), box = { x0: x - .32, x1: x + .32, z0: z - .32, z1: z + .32, h: y + 1 }; this.phys.boxes.push(box); this.barrels.push({ x, y, z, o, box, hp: 30 }); }
  addGen(x, z) { const o = this.put('generateur', x, 0, z), box = { x0: x - .7, x1: x + .7, z0: z - .7, z1: z + .7, h: 2.2 }; this.phys.boxes.push(box); const hp = 300 * (1 + this.lvl * .1); this.gens.push({ x, z, o, box, hp, max: hp }); }
  addZone() { const [x, z, r] = this.data.zones[0]; this.zone = { x, z, r }; const m = new T.Mesh(new T.CylinderGeometry(r, r, 1.1, 48, 1, true), new T.MeshBasicMaterial({ color: 0x4fe0c0, transparent: true, opacity: .28, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending })); m.position.set(x, .5, z); this.stage.scene.add(m); this.objs.push(m); this.zone.o = m; }
  addItem(kind, x, z, fixed) { const y = this.phys.ground(x, z, .2, fixed ? 9 : 2); this.items.push({ kind, x, y, z, o: this.put(kind, x, y, z), t: fixed ? Infinity : 22, fixed }); }
  end() { for (const o of [...this.objs]) this.drop(o); for (const s of [...this.barrels, ...this.gens]) { const i = this.phys.boxes.indexOf(s.box); if (i >= 0) this.phys.boxes.splice(i, 1); } this.enemies.clear(); this.fx.clear(); setIntensity(0); }

  pan(x, z) { return Math.sin(angle(this.pl.yaw - Math.atan2(-(x - this.pl.x), -(z - this.pl.z)))); }
  farSpawn() { const o = this.data.spawns.map(s => [s, Math.hypot(s[0] - this.pl.x, s[1] - this.pl.z) + Math.random() * 14]).filter(q => q[1] > 11).sort((p, q) => q[1] - p[1]); return o[Math.floor(Math.random() * Math.min(5, o.length))][0]; }
  spawn(type) { const [x, z] = this.farSpawn(); return this.enemies.spawn(this, type, x + (Math.random() - .5), z + (Math.random() - .5), this.lvl); }

  // ---------- Règles ----------
  nextWave() {
    this.wave++; this.lvl = (this.wave - 1) * .85; this.queue = D.wave(this.wave); this.left = this.queue.length; this.spawnT = 2; this.rest = 0; this.hud.banner(`Vague ${this.wave}`, this.wave % 5 === 0 ? 'Un Colosse approche' : `${this.left} robots`); sfx('wave'); setIntensity(1);
  }
  givePerk(id) {
    const m = this.mods, p = this.pl; this.perks[id] = (this.perks[id] || 0) + 1;
    ({ dmg: () => { m.dmg *= 1.2; }, rate: () => { m.rate *= 1.12; }, reload: () => { m.reload *= .8; }, mag: () => { m.mag *= 1.3; }, hp: () => { p.max += 30; p.hp = p.max; }, regen: () => { m.regen *= 2; }, head: () => { m.head *= 1.35; }, leech: () => { m.leech += 4; }, speed: () => { m.speed *= 1.1; }, nade: () => { this.nadeMax += 2; p.nades = this.nadeMax; m.blast *= 1.25; }, spark: () => { m.spark++; } })[id]();
    this.nextWave();
  }
  rules(dt) {
    const alive = this.enemies.list.length, m = this.mission; this.spawnT -= dt;
    if (!m) {
      if (this.queue.length && this.spawnT <= 0 && alive < Math.min(12, 4 + this.wave)) { this.spawn(this.queue.shift()); this.spawnT = Math.max(.35, 1.3 - this.wave * .06); }
      if (!this.queue.length && !alive && !this.rest) { // vague terminée : ravitaillement puis choix d'un bonus
        this.rest = 1; this.gun.refill(.5); this.pl.nades = Math.min(this.nadeMax, this.pl.nades + 1); this.st.credits += 40 + this.wave * 15; sfx('win'); setIntensity(0);
        for (const [x, z] of this.data.items) if (!this.items.some(i => i.x === x && i.z === z) && Math.random() < .6) this.addItem(Math.random() < .5 ? 'soin' : 'munitions', x, z, true);
        this.wait = 1.4;
      }
      if (this.rest === 1 && (this.wait -= dt) <= 0) { this.rest = 2; this.onPerks?.([...D.PERKS].sort(() => Math.random() - .5).slice(0, 3)); }
      return;
    }
    if (this.toSpawn > 0 && this.spawnT <= 0 && alive < m.cap) { this.spawnT = m.type === 'elim' ? 1.1 : 2.6; if (m.type === 'elim') this.toSpawn--; this.spawn(D.pick(m.mix)); }
    if (m.type === 'boss' && !this.boss && this.time > 3) { this.boss = this.spawn('colosse'); this.hud.banner('Colosse', 'Vise le noyau sur son torse'); sfx('wave'); }
    if (m.type === 'hold') { const z = this.zone, p = this.pl; z.in = Math.hypot(p.x - z.x, p.z - z.z) < z.r; if (z.in) this.hold += dt; z.o.material.color.set(z.in ? 0x4fe0c0 : 0xffb030); if (this.hold >= m.time) this.finish(true); }
    if (m.type === 'elim' && this.left <= 0 || m.type === 'gens' && this.gens.every(g => g.dead) || m.type === 'boss' && this.boss?.dead) this.finish(true);
  }
  finish(win) { if (this.over) return; this.over = { win, t: 1.8 }; if (win) for (const e of [...this.enemies.list]) this.enemies.kill(this, e, true); sfx(win ? 'win' : 'lose'); setIntensity(0); }
  get objective() {
    const m = this.mission; if (!m) return this.rest ? 'Vague terminée' : `${this.left} robots restants`;
    if (m.type === 'elim') return `${Math.max(0, this.left)} robots restants`; if (m.type === 'gens') return `Générateurs : ${this.gens.filter(g => g.dead).length}/3`;
    if (m.type === 'hold') return this.zone.in ? `Zone tenue : ${Math.floor(this.hold)}/${m.time} s` : `Rejoins la zone (${Math.floor(this.hold)}/${m.time} s)`; return this.boss ? 'Abats le Colosse' : 'Il arrive…';
  }

  // ---------- Combat ----------
  shoot(w, s, gun) {
    const p = this.pl, cam = this.stage.cam; gun.muzzleWorld(cam, b); this.stage.flash.position.copy(b); this.flashI = 1; this.st.shots++;
    const kick = w.kick * (1 - gun.ads * .35); this.recoil += kick * .013; p.yaw += (Math.random() - .5) * kick * .006; gun.bloom = Math.min(.03, (gun.bloom || 0) + (w.auto ? .0035 : .002)); this.shake = Math.max(this.shake, w.kick * .035);
    const sp = gun.spread(this), dmg = s.dmg * this.mods.dmg;
    if (w.rocket) { this.aim(0, a); this.rockets.push({ o: this.put('roquette', b.x, b.y, b.z), x: b.x, y: b.y, z: b.z, vx: a.x * 30, vy: a.y * 30, vz: a.z * 30, dmg, r: w.rocket, t: 4 }); return; }
    let hit = false;
    for (let i = 0; i < (w.pellets || 1); i++) {
      this.aim(sp, a); const o = cam.position, wall = this.phys.ray(o.x, o.y, o.z, a.x, a.y, a.z, w.range * 1.7), n = [this.phys.nx, this.phys.ny, this.phys.nz], hits = this.enemies.cast(o.x, o.y, o.z, a.x, a.y, a.z, wall, this.input.touch ? .05 : 0); let end = wall;
      for (const h of hits) {
        const fall = h.t > w.range * .5 ? Math.max(.45, 1 - (h.t - w.range * .5) / w.range) : 1, crit = h.mult > 1; hit = true; const x = o.x + a.x * h.t, y = o.y + a.y * h.t, z = o.z + a.z * h.t;
        this.fx.sparks(x, y, z, crit ? 8 : 4, crit ? [1, .95, .5] : undefined, 5, -a.x, .3, -a.z); this.enemies.damage(this, h.e, dmg * fall * h.mult * (crit ? this.mods.head : 1), crit); if (!w.pierce) { end = h.t; break; }
      }
      if (end === wall && wall < w.range * 1.7 - .01) { const x = o.x + a.x * wall, y = o.y + a.y * wall, z = o.z + a.z * wall; this.fx.impact(x, y, z, ...n); this.hitStatic(x, y, z, dmg); }
      if (i < 5) this.fx.tracer(b.x, b.y, b.z, o.x + a.x * end, o.y + a.y * end, o.z + a.z * end, '#ffdca0', w.scope ? .03 : .011, w.scope ? .2 : .06);
    }
    if (hit) this.st.hits++;
  }
  aim(sp, out) { const r = Math.sqrt(Math.random()) * sp, q = Math.random() * TAU; return out.set(Math.cos(q) * r, Math.sin(q) * r, -1).applyQuaternion(this.stage.cam.quaternion).normalize(); }
  hitStatic(x, y, z, dmg) {
    for (const k of this.barrels) if (!k.dead && Math.hypot(k.x - x, k.z - z) < .5 && Math.abs(k.y + .5 - y) < .7) { k.hp -= dmg; if (k.hp <= 0) this.blow(k); }
    for (const g of this.gens) if (!g.dead && Math.hypot(g.x - x, g.z - z) < 1.15) { g.hp -= dmg; this.hud.marker(false); this.genHit = g; if (g.hp <= 0) { g.dead = true; this.unbox(g); this.explode(g.x, 1, g.z, 4.5, 120); this.fx.shatter(g.o, 8, 0); this.drop(g.o); this.st.credits += 30; this.hud.feed('Générateur détruit', 30); } }
  }
  unbox(k) { const i = this.phys.boxes.indexOf(k.box); if (i >= 0) this.phys.boxes.splice(i, 1); }
  blow(k) { k.dead = true; this.unbox(k); this.drop(k.o); this.explode(k.x, k.y + .6, k.z, 4.2, 130); }
  /** foe : explosion ennemie, ne blesse que le joueur. */
  explode(x, y, z, r, dmg, foe, quiet) {
    if (!foe) r *= this.mods.blast; const p = this.pl, d = Math.hypot(p.x - x, p.y + 1 - y, p.z - z); this.fx.boom(x, y, z, r); sfx('boom', d * .5, this.pan(x, z)); this.shake = Math.max(this.shake, Math.min(1, 1.5 * (1 - d / (r * 3.5))));
    if (d < r && this.phys.sees(x, y + .3, z, p.x, p.y + 1.2, p.z)) this.hurt(dmg * (foe ? 1 : .28) * (1 - d / r * .7), x, z);
    if (!foe) for (const e of [...this.enemies.list]) { const h = Math.hypot(e.x - x, this.enemies.eye(e) * .6 + e.y * .4 - y, e.z - z) - e.c.r; if (h < r) this.enemies.damage(this, e, dmg * (1 - Math.max(0, h) / r * .65), false); }
    if (!quiet) for (const k of this.barrels) if (!k.dead && Math.hypot(k.x - x, k.z - z) < r * .8) { k.dead = true; setTimeout(() => { if (this.ended) return; k.dead = false; this.blow(k); }, 130); }
    if (!foe) for (const g of this.gens) if (!g.dead && Math.hypot(g.x - x, g.z - z) < r) this.hitStatic(g.x, 1, g.z, dmg * .7);
  }
  mortar(x, y, z, tx, tz, dmg) {
    const h = this.phys.half - 1; tx = Math.max(-h, Math.min(h, tx)); tz = Math.max(-h, Math.min(h, tz)); const ty = this.phys.ground(tx, tz, .1, 9), T0 = 1.5;
    const m = new T.Mesh(new T.RingGeometry(.86, 1, 32), new T.MeshBasicMaterial({ color: 0xff4020, transparent: true, opacity: .85, depthWrite: false, side: T.DoubleSide })); m.rotation.x = -Math.PI / 2; m.position.set(tx, ty + .05, tz); m.scale.setScalar(2.3); this.stage.scene.add(m); this.objs.push(m);
    this.mortars.push({ m, o: this.put('roquette', x, y, z), x, y, z, vx: (tx - x) / T0, vz: (tz - z) / T0, vy: (ty - y) / T0 + 9 * T0 / 2, t: T0, tx, ty, tz, dmg });
  }
  hurt(n, sx, sz) {
    const p = this.pl; if (p.dead || this.over) return; p.hp -= n; p.hurtT = 0; this.hud.hurt(angle(Math.atan2(-(sx - p.x), -(sz - p.z)) - p.yaw), n); sfx('hurt'); this.shake = Math.max(this.shake, Math.min(.5, n * .018));
    if (p.hp <= 0) { p.hp = 0; p.dead = true; this.finish(false); }
  }
  onHit(e, dmg, crit) { this.st.dealt += dmg; if (crit) this.st.crits++; this.hud.marker(crit, e.hp <= 0); sfx(crit ? 'crit' : 'hit'); }
  onKill(e, silent) {
    this.left--; if (silent) return; const p = this.pl; this.st.kills++; this.streak = this.streakT > 0 ? this.streak + 1 : 1; this.streakT = 3.2; const gain = Math.round(e.c.credits * (1 + (this.save.gear.magnet || 0) * .1) * (1 + Math.min(5, this.streak - 1) * .1)); this.st.credits += gain; this.hud.feed(e.c.name + (this.streak > 1 ? ` ×${this.streak}` : ''), gain);
    if (this.mods.leech) p.hp = Math.min(p.max, p.hp + this.mods.leech);
    if (this.mods.spark) for (const f of [...this.enemies.list]) if (f !== e && !f.dead && Math.hypot(f.x - e.x, f.z - e.z) < 4.5) { this.fx.tracer(e.x, e.y + 1, e.z, f.x, this.enemies.eye(f), f.z, '#7fd8ff', .04, .2); this.enemies.damage(this, f, 22 * this.mods.spark * (1 + this.lvl * .1), false); }
    const low = p.hp < p.max * .5; if (!e.c.fly || true) { const r = Math.random(); if (r < (low ? .2 : .08)) this.addItem('soin', e.x, e.z); else if (r < .3) this.addItem('munitions', e.x, e.z); }
  }
  throwNade() {
    const p = this.pl; if (p.nades <= 0 || this.gun.throwT < 1 || p.dead) return; p.nades--; this.gun.throwT = 0; sfx('swap'); this.aim(0, a); const c = this.stage.cam.position;
    this.nades.push({ o: this.put('grenade', c.x, c.y, c.z), x: c.x + a.x * .4, y: c.y + a.y * .4, z: c.z + a.z * .4, vx: a.x * 15 + p.vx * .5, vy: a.y * 15 + 3.6, vz: a.z * 15 + p.vz * .5, t: 1.7 });
  }

  // ---------- Image par image ----------
  update(dt) {
    this.time += dt; const p = this.pl, inp = this.input, gun = this.gun, cam = this.stage.cam;
    if (this.over && (this.over.t -= dt) <= 0 && !this.ended) { this.ended = true; this.onEnd?.(this.result()); }
    this.streakT -= dt;
    // ---- Regard, avec aide à la visée au doigt
    const set = this.save.set, zoom = 1 + (gun.s.w.zoom - 1) * gun.ads; let [lx, ly] = inp.look(); const k = set.sens * (inp.touch ? .0052 : .0022) / Math.pow(zoom, .85); lx *= k; ly *= k * (set.invert ? -1 : 1);
    const cp = cam.position, tgt = inp.touch && set.assist && !p.dead ? this.target() : null;
    if (tgt && tgt.off < tgt.size * 2.4) { lx *= .58; ly *= .58; }
    if (tgt && (inp.fire || this.autoFire || gun.ads > .5) && tgt.off < .16) { const f = Math.min(1, dt * 5.5) * (1 - tgt.off / .16); p.yaw += tgt.dy * f; p.pitch += tgt.dp * f; }
    if (p.dead) lx = ly = 0; p.yaw -= lx; p.pitch = Math.max(-1.45, Math.min(1.45, p.pitch - ly));
    // ---- Déplacement
    let [mx, my] = p.dead || this.over?.win === false ? [0, 0] : inp.move(); const ml = Math.hypot(mx, my); if (ml > 1) { mx /= ml; my /= ml; }
    p.sprint = my > .72 && !inp.fire && !this.autoFire && !gun.reloading && gun.ads < .2; const sp = 4.5 * this.mods.speed * (gun.s.w.move || 1) * (p.sprint ? 1.42 : 1) * (1 - gun.ads * .42), s = Math.sin(p.yaw), c = Math.cos(p.yaw), acc = Math.min(1, dt * (p.air ? 3.5 : 13));
    p.vx += ((mx * c - my * s) * sp - p.vx) * acc; p.vz += ((-mx * s - my * c) * sp - p.vz) * acc;
    if (inp.take('jump') && !p.air && !p.dead) { p.vy = 6.5; p.air = true; sfx('jump'); }
    p.x += p.vx * dt; p.z += p.vz * dt; this.phys.push(p, R, p.y); const gr = this.phys.ground(p.x, p.z, R * .7, p.y);
    if (p.y > gr + .02 || p.vy > 0) { p.vy -= GRAV * dt; p.y += p.vy * dt; p.air = true; if (p.y <= gr) { if (p.vy < -5) { sfx('land'); gun.land = 1; } p.y = gr; p.vy = 0; p.air = false; } if (p.y < gr + STEP_DOWN && p.vy <= 0 && p.vy > -2) { p.y = gr; p.vy = 0; p.air = false; } } else { p.y = gr; p.vy = 0; p.air = false; }
    this.eyeY += (p.y - this.eyeY) * Math.min(1, dt * (p.air ? 40 : 16)); const v = Math.hypot(p.vx, p.vz); if (!p.air && v > 1) { this.stepD = (this.stepD || 0) + v * dt; if (this.stepD > 2.3) { this.stepD = 0; sfx('step'); } }
    p.hurtT += dt; if (!p.dead && p.hurtT > 3.5 && p.hp < p.max) p.hp = Math.min(p.max, p.hp + (11 + p.max * .03) * this.mods.regen * dt);

    // ---- Caméra
    this.recoil = Math.max(0, this.recoil - this.recoil * dt * 8); this.shake = Math.max(0, this.shake - dt * 1.9); const sh = this.shake * this.shake * .05, fall = p.dead ? Math.min(1, (1.8 - (this.over?.t ?? 0)) * 1.6) : 0;
    cam.position.set(p.x, this.eyeY + EYE - gun.land * .07 - fall * 1.2 + Math.abs(Math.cos(gun.bob)) * -.022 * Math.min(1, v / 5) * (1 - gun.ads), p.z); cam.rotation.set(p.pitch + this.recoil + (Math.random() - .5) * sh, p.yaw + (Math.random() - .5) * sh, (Math.random() - .5) * sh - mx * .012 + fall * .5);
    this.fov += (zoom * (p.sprint ? .94 : 1) - this.fov) * Math.min(1, dt * 14); this.stage.setZoom(gun.s.w.scope && gun.ads < .8 ? 1 + (this.fov - 1) * .3 : this.fov); cam.updateMatrixWorld();
    // ---- Arme
    if (!p.dead && !this.over) {
      if (inp.take('swap')) gun.swap(); const sl = inp.take('slot'); if (sl) gun.swap(sl - 1); if (inp.take('reload')) gun.reload(); if (inp.take('nade')) this.throwNade();
      this.autoFire = inp.touch && set.auto && !this.rest && this.onTarget(gun); if (inp.fire || this.autoFire) gun.fire(this); else if (gun.s.ammo === 0 && gun.cool < -.15) gun.reload();
    } else this.autoFire = false;
    gun.update(this, dt, inp.aim && !p.dead, lx, ly); gun.root.visible &&= !p.dead;
    this.flashI = Math.max(0, (this.flashI || 0) - dt * 16); if (this.fx.light > this.flashI) { this.stage.flash.position.set(...this.fx.lightAt); this.stage.flash.intensity = this.fx.light * 90; this.stage.flash.distance = 16; } else { this.stage.flash.intensity = this.flashI * 9; this.stage.flash.distance = 8; }

    this.enemies.update(this, dt); this.projectiles(dt); this.pickups(dt); if (!this.over) this.rules(dt);
    for (const g of this.gens) if (!g.dead && Math.random() < dt * 5 * (1 - g.hp / g.max)) this.fx.smoke(g.x, 1.8, g.z, 1, .6, .12);
    const sd = this.enemies.list.map(e => [e.x, this.phys.ground(e.x, e.z, .1, e.y), e.z, e.c.r * (e.c.fly ? .9 : 1.5)]); for (const i of this.items) sd.push([i.x, i.y, i.z, .35]); this.fx.shadows(sd);
    this.fx.update(dt, cam.position, this.stage.r.domElement.height, cam.fov);
  }
  /** Robot visible le plus proche du viseur : écart angulaire et corrections. */
  target() {
    const c = this.stage.cam.position; let best = null;
    for (const e of this.enemies.list) {
      if (!e.sees) continue; const [hy] = e.c.hits[Math.min(1, e.c.hits.length - 1)], dx = e.x - c.x, dy = e.y + hy - c.y, dz = e.z - c.z, d = Math.hypot(dx, dz), y = angle(Math.atan2(-dx, -dz) - this.pl.yaw), t = Math.atan2(dy, d) - this.pl.pitch, off = Math.hypot(y, t);
      if (off < .3 && (!best || off < best.off)) best = { e, off, dy: y, dp: t, size: Math.atan2(e.c.r * 1.2, d) };
    }
    return best;
  }
  onTarget(gun) { const c = this.stage.cam.position, w = gun.s.w; this.aim(0, a); const max = Math.min(this.phys.ray(c.x, c.y, c.z, a.x, a.y, a.z, w.range * (w.pellets ? .8 : 1))), h = this.enemies.cast(c.x, c.y, c.z, a.x, a.y, a.z, max, w.pellets ? .3 : .1); return h.length > 0 && h[0].e.born > .5 && !(w.rocket && h[0].t < 5); }

  projectiles(dt) {
    const p = this.pl, B = this.fx.bolts;
    for (let i = B.length - 1; i >= 0; i--) {
      const q = B[i], sp = Math.hypot(q.vx, q.vy, q.vz), st = sp * dt; q.t -= dt; const w = this.phys.ray(q.x, q.y, q.z, q.vx / sp, q.vy / sp, q.vz / sp, st);
      // Distance du trajet au corps du joueur (capsule verticale)
      const vx = q.vx * dt, vz = q.vz * dt, k = Math.max(0, Math.min(1, ((p.x - q.x) * vx + (p.z - q.z) * vz) / (vx * vx + vz * vz || 1))), hx = q.x + vx * k - p.x, hz = q.z + vz * k - p.z, hy = q.y + q.vy * dt * k;
      if (hx * hx + hz * hz < .13 && hy > p.y && hy < p.y + 1.8 && k * st <= w + .1) { this.hurt(q.dmg, q.sx, q.sz); B.splice(i, 1); continue; }
      if (w < st || q.t <= 0) { this.fx.sparks(q.x, q.y, q.z, 3, [1, .5, .2], 3); B.splice(i, 1); continue; } q.x += vx; q.y += q.vy * dt; q.z += vz;
    }
    this.rockets = this.rockets.filter(q => {
      const sp = 30, st = sp * dt, dx = q.vx / sp, dy = q.vy / sp, dz = q.vz / sp, w = this.phys.ray(q.x, q.y, q.z, dx, dy, dz, st), h = this.enemies.cast(q.x, q.y, q.z, dx, dy, dz, st, .15)[0]; q.t -= dt;
      if (w < st || h || q.t <= 0) { const t = Math.max(0, Math.min(w, h ? h.t : 9) - .1), hits = this.st.dealt; this.explode(q.x + dx * t, q.y + dy * t, q.z + dz * t, q.r, q.dmg); if (this.st.dealt > hits) this.st.hits++; this.drop(q.o); return false; }
      q.x += dx * st; q.y += dy * st; q.z += dz * st; q.o.position.set(q.x, q.y, q.z); q.o.lookAt(q.x - dx, q.y - dy, q.z - dz); this.fx.smoke(q.x, q.y, q.z, 1, .14, .5, .6); this.fx.part(q.x, q.y, q.z, 0, 0, 0, 1, .6, .2, .22, .08, { grav: 0 }); return true;
    });
    this.nades = this.nades.filter(q => {
      q.t -= dt; q.vy -= 15 * dt; const sp = Math.hypot(q.vx, q.vy, q.vz), st = sp * dt; if (sp > .01) { const w = this.phys.ray(q.x, q.y, q.z, q.vx / sp, q.vy / sp, q.vz / sp, st + .06); if (w < st + .06) { const { nx, ny, nz } = this.phys, d = (q.vx * nx + q.vy * ny + q.vz * nz) * 1.42; q.vx = (q.vx - d * nx) * .7; q.vy = (q.vy - d * ny) * .7; q.vz = (q.vz - d * nz) * .7; if (sp > 3) sfx('clank', 5); } else { q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; } } q.y = Math.max(.06, q.y);
      q.o.position.set(q.x, q.y, q.z); q.o.rotation.x += dt * sp; if (q.t <= 0 || this.enemies.list.some(e => Math.hypot(e.x - q.x, e.z - q.z) < e.c.r + .15 && Math.abs(e.y + 1 - q.y) < 1.4)) { this.explode(q.x, q.y + .2, q.z, 5, 150 * (1 + this.lvl * .08)); this.drop(q.o); return false; } return true;
    });
    this.mortars = this.mortars.filter(q => { q.t -= dt; q.vy -= 9 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; q.o.position.set(q.x, q.y, q.z); q.o.lookAt(q.x - q.vx, q.y - q.vy, q.z - q.vz); this.fx.smoke(q.x, q.y, q.z, 1, .16, .4, .5); q.m.material.opacity = .5 + .4 * Math.sin(this.time * 22); if (q.t <= 0) { this.explode(q.tx, q.ty + .3, q.tz, 2.8, q.dmg, true); this.drop(q.o); this.drop(q.m); return false; } return true; });
  }
  pickups(dt) {
    const p = this.pl; this.items = this.items.filter(i => {
      i.t -= dt; i.o.position.y = i.y + .12 + Math.sin(this.time * 3 + i.x) * .06; i.o.rotation.y += dt * 1.6; i.o.visible = i.t > 4 || Math.sin(i.t * 14) > 0; const d = Math.hypot(p.x - i.x, p.z - i.z);
      if (d < 1.15 && Math.abs(p.y - i.y) < 1.4 && !p.dead) {
        if (i.kind === 'soin') { if (p.hp >= p.max) return i.t > 0 || (this.drop(i.o), false); p.hp = Math.min(p.max, p.hp + p.max * .45); this.hud.feed('Soin'); } else { if (this.gun.slots.every(s => s.res >= s.w.reserve) && p.nades >= this.nadeMax) return i.t > 0 || (this.drop(i.o), false); this.gun.refill(.3); if (Math.random() < .35) p.nades = Math.min(this.nadeMax, p.nades + 1); this.hud.feed('Munitions'); }
        sfx('pickup'); this.drop(i.o); return false;
      }
      if (i.t <= 0) { this.drop(i.o); return false; } return true;
    });
  }
  result() {
    const s = this.st, acc = s.shots ? Math.min(1, s.hits / s.shots) : 0, m = this.mission, win = !!this.over.win, stars = win ? 1 + (this.time <= m.par ? 1 : 0) + (acc >= D.PRECISION ? 1 : 0) : 0;
    return { win, stars, acc, time: this.time, kills: s.kills, wave: this.wave, credits: s.credits + (win ? m.reward : 0), mission: m, map: this.cfg.map };
  }
}
const STEP_DOWN = .32; // colle le joueur aux marches en descente
