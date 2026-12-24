// L'arme en main : tir, rechargement, visée et animation.
import * as T from '../vendor/three.js';
import { WEAPONS, weaponDmg } from './data.js';
import { sfx } from './audio.js';

export const spec = id => WEAPONS.find(w => w.id === id);
const v = new T.Vector3(), lerp = (a, b, k) => a + (b - a) * k, ease = k => k * k * (3 - 2 * k);

export class Gun {
  constructor(stage) {
    this.stage = stage; this.root = new T.Group(); stage.gun.add(this.root); this.models = {};
    // Éclair de bouche : deux plans croisés, tournés au hasard à chaque tir
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.translate(64, 64);
    for (let i = 0; i < 7; i++) { g.rotate(Math.PI * 2 / 7); const q = g.createLinearGradient(0, 0, 0, -62); q.addColorStop(0, 'rgba(255,240,190,1)'); q.addColorStop(1, 'rgba(255,130,40,0)'); g.fillStyle = q; g.beginPath(); g.moveTo(-9, 0); g.lineTo(0, i % 2 ? -62 : -40); g.lineTo(9, 0); g.fill(); }
    const q = g.createRadialGradient(0, 0, 0, 0, 0, 30); q.addColorStop(0, 'rgba(255,255,240,1)'); q.addColorStop(1, 'rgba(255,170,70,0)'); g.fillStyle = q; g.fillRect(-64, -64, 128, 128);
    const mat = new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), blending: T.AdditiveBlending, transparent: true, depthWrite: false, color: new T.Color(2, 2, 2) });
    this.muzzle = new T.Mesh(new T.PlaneGeometry(.34, .34), mat); this.muzzle.visible = false; this.root.add(this.muzzle);
    this.bob = 0; this.swayX = this.swayY = 0; this.ads = 0; this.kick = 0; this.kickR = 0; this.flash = 0; this.swapT = 1; this.land = 0; this.throwT = 1;
  }
  model(id) {
    if (this.models[id]) return this.models[id];
    const o = this.stage.weapons[id], n = k => o.getObjectByName(`${id}_${k}`);
    o.updateMatrixWorld(true); const at = k => n(k).getWorldPosition(new T.Vector3()).sub(o.position);
    const keep = p => p && { o: p, p: p.position.clone(), r: p.rotation.clone() };
    const muzzle = at('muzzle'), sight = at('sight'); // avant l'ajout à l'arme en main, qui a sa propre position
    const wrap = new T.Group(); wrap.add(o); wrap.visible = false; this.root.add(wrap); // l'origine du modèle reste libre pour les vitrines
    return this.models[id] = { o: wrap, muzzle, sight, mag: keep(n('mag')), slide: keep(n('slide')), handL: keep(n('handL')), handR: n('handR') };
  }
  /** Prépare l'équipement d'une partie. `mods` contient les bonus de survie. */
  equip(ids, levels, gear, mods) {
    this.mods = mods; this.gear = gear;
    this.slots = ids.map(id => { const w = spec(id); return { w, dmg: weaponDmg(w, levels[id] || 1), ammo: this.magOf(w), res: w.reserve }; });
    this.i = 0; this.cool = 0; this.reloading = 0; this.show(); this.swapT = 0;
  }
  magOf(w) { return Math.max(1, Math.round(w.mag * (w.mag > 1 ? this.mods.mag : 1))); }
  get s() { return this.slots[this.i]; }
  show() { for (const m of Object.values(this.models)) m.o.visible = false; this.m = this.model(this.s.w.id); this.m.o.visible = true; this.m.handR.visible = true; this.reset(); }
  reset() { for (const k of ['mag', 'slide', 'handL']) if (this.m[k]) { this.m[k].o.position.copy(this.m[k].p); this.m[k].o.rotation.copy(this.m[k].r); this.m[k].o.visible = true; } }
  swap(i = (this.i + 1) % this.slots.length) { if (i === this.i || !this.slots[i] || this.swapT < 1) return; this.i = i; this.reloading = 0; this.show(); this.swapT = 0; this.cool = 0; sfx('swap'); }
  refill(k) { for (const s of this.slots) if (s.res !== Infinity) s.res = Math.min(s.w.reserve, s.res + Math.ceil(s.w.reserve * k)); }

  reload() {
    const s = this.s; if (this.reloading || s.ammo >= this.magOf(s.w) || s.res <= 0 || this.swapT < 1) return false;
    this.relMax = this.reloading = s.w.reload * (1 - (this.gear.hands || 0) * .06) * this.mods.reload; this.clicks = 0; return true;
  }
  /** Tente un tir. `held` : la détente était déjà enfoncée (les armes semi-automatiques l'acceptent, au rythme de l'arme). */
  fire(m) {
    const s = this.s, w = s.w; if (this.cool > 0 || this.swapT < 1 || this.reloading || this.throwT < .5) return false;
    if (s.ammo <= 0) { if (!this.reload()) { this.cool = .3; sfx('empty'); if (s.res <= 0) this.swap(); } return false; }
    s.ammo--; this.cool = 60 / (w.rpm * this.mods.rate); this.kick = 1; this.kickR = (Math.random() - .5); this.flash = .045; this.muzzle.rotation.z = Math.random() * 6; sfx(w.sound);
    m.shoot(w, s, this); return true;
  }
  spread(m) { const w = this.s.w, mv = Math.min(1, Math.hypot(m.pl.vx, m.pl.vz) / 5); return lerp(w.hip * (1 + mv * .7 + (m.pl.air ? 1 : 0)), w.ads * (1 + mv * .5), this.ads) + (this.bloom || 0) * (1 - this.ads * .6); }

  update(m, dt, aim, dyaw, dpitch) {
    const w = this.s.w, M = this.m, pl = m.pl;
    this.cool -= dt; this.swapT = Math.min(1, this.swapT + dt * 3.4); this.flash -= dt; this.throwT = Math.min(1, this.throwT + dt * 2.4); this.land = Math.max(0, this.land - dt * 5); this.bloom = Math.max(0, (this.bloom || 0) - dt * .11);
    const can = aim && !this.reloading && this.swapT > .6; this.ads += ((can ? 1 : 0) - this.ads) * Math.min(1, dt * (w.scope ? 11 : 15)); if (this.ads < .002) this.ads = 0;
    if (this.reloading) {
      this.reloading -= dt; const k = 1 - this.reloading / this.relMax; if (this.clicks === 0 && k > .16) { this.clicks = 1; sfx('out'); } if (this.clicks === 1 && k > .6) { this.clicks = 2; sfx('in'); }
      if (this.reloading <= 0) { this.reloading = 0; const s = this.s, n = Math.min(this.magOf(w) - s.ammo, s.res); s.ammo += n; if (s.res !== Infinity) s.res -= n; this.reset(); }
    }
    // Pièces mobiles
    const rk = this.reloading ? 1 - this.reloading / this.relMax : 0, out = this.reloading ? Math.sin(Math.min(1, Math.max(0, (rk - .1) / .6)) * Math.PI) : 0;
    this.kick = Math.max(0, this.kick - dt * (w.pump ? 3 : 9));
    if (M.mag) { M.mag.o.position.copy(M.mag.p); if (w.id === 'marteau') { M.mag.o.visible = this.s.ammo > 0 || rk > .45; M.mag.o.position.z = M.mag.p.z - (rk && rk < .75 ? (1 - Math.max(0, rk - .45) / .3) * .28 : 0); } else M.mag.o.position.y = M.mag.p.y - out * .3; }
    if (M.slide) { const back = w.pump ? Math.sin(Math.min(1, Math.max(0, (1 - this.kick - .25) / .6)) * Math.PI) * (this.kick > 0 ? 1 : 0) + (this.reloading && w.id === 'tonnerre' && rk > .82 ? Math.sin((rk - .82) / .18 * Math.PI) : 0) : this.kick * .6; M.slide.o.position.z = M.slide.p.z + back * (w.pump ? .11 : .045); if (w.id === 'tonnerre') M.handL.o.position.z = M.handL.p.z + back * .11; }
    if (M.handL && w.id !== 'tonnerre') { const h = M.handL; h.o.position.copy(h.p); h.o.position.y -= out * .26; h.o.position.z += out * .1; h.o.position.x -= out * .05; }

    // Balancement, recul et position de visée
    const sp = Math.hypot(pl.vx, pl.vz), run = pl.sprint && !this.ads ? 1 : 0; if (!pl.air) this.bob += sp * dt * 1.75; this.run = lerp(this.run || 0, run, Math.min(1, dt * 9));
    this.swayX = lerp(this.swayX, Math.max(-.05, Math.min(.05, dyaw * .55)), Math.min(1, dt * 9)); this.swayY = lerp(this.swayY, Math.max(-.05, Math.min(.05, dpitch * .55)), Math.min(1, dt * 9));
    const amp = Math.min(1, sp / 5) * (1 - this.ads * .88), a = ease(this.ads), portrait = this.stage.portrait;
    const hx = portrait ? .1 : .175, hy = portrait ? -.215 : -.185, hz = portrait ? -.5 : -.44;
    v.set(hx, hy, hz); const sx = -M.sight.x, sy = -M.sight.y, sz = -M.sight.z - (w.scope ? .13 : .24);
    const sw = 1 - ease(this.swapT), rl = this.reloading ? Math.sin(Math.min(1, rk * 1.05) * Math.PI) : 0, th = this.throwT < 1 ? Math.sin(this.throwT * Math.PI) : 0, big = w.pump || w.rocket ? 1.7 : 1;
    this.root.position.set(lerp(v.x, sx, a) + Math.sin(this.bob) * .011 * amp + this.swayX * .5 * (1 - a * .8) - this.run * .03, lerp(v.y, sy, a) - Math.abs(Math.cos(this.bob)) * .012 * amp + Math.sin(m.time * 1.6) * .0016 * (1 - a * .7) - this.swayY * .4 * (1 - a * .8) - sw * .3 - rl * .035 - this.land * .035 - th * .25 - this.run * .02, lerp(v.z, sz, a) + this.kick * .036 * big * (1 - a * .35) + rl * .02);
    this.root.rotation.set(this.kick * .055 * big * (1 - a * .72) - sw * .9 + rl * .32 - this.run * .16 - th * .5 + this.swayY * .6, this.swayX * 1.3 * (1 - a * .7) + this.run * .5 + (1 - a) * .035, -rl * .42 - this.swayX * .9 + this.kickR * this.kick * .07 + this.run * .1 + Math.sin(this.bob) * .012 * amp);
    this.root.visible = !(w.scope && this.ads > .82);
    this.muzzle.visible = this.flash > 0; this.muzzle.position.copy(M.muzzle); this.muzzle.position.z -= .05; this.muzzle.scale.setScalar((w.pump || w.rocket ? 1.7 : 1) * (.8 + Math.random() * .4)); this.stage.gFlash.position.copy(this.root.position).add(M.muzzle); this.stage.gFlash.intensity = this.flash > 0 ? 1.6 : 0;
  }
  /** Position du canon dans le monde, pour les traçantes. */
  muzzleWorld(cam, out) { out.copy(this.m.muzzle).applyEuler(this.root.rotation).add(this.root.position); out.x *= 1.15; return out.applyQuaternion(cam.quaternion).add(cam.position); }
}
