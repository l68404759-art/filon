// Robots ennemis : déplacement, tir, animation des pièces, dégâts.
import * as T from '../vendor/three.js';
import { ENEMIES } from './data.js';
import { sfx } from './audio.js';

const PARTS = ['body', 'head', 'armL', 'armR', 'legL', 'legR', 'kneeL', 'kneeR', 'rotorL', 'rotorR', 'leg0', 'leg1', 'leg2', 'leg3'];
const d2 = {}, rnd = (a = 1) => (Math.random() - .5) * 2 * a;
const turn = (a, b, m) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return a + Math.max(-m, Math.min(m, d)); };

export class Enemies {
  /** `m` : la partie en cours (joueur, physique, effets, dégâts). */
  constructor(stage, fx) { this.stage = stage; this.fx = fx; this.pool = {}; this.list = []; this.flowT = 0; }
  clear() { for (const e of this.list) this.release(e); this.list = []; }
  release(e) { this.stage.scene.remove(e.o); (this.pool[e.type] ||= []).push(e.o); }

  spawn(m, type, x, z, lvl) {
    const c = ENEMIES[type];
    let o = this.pool[type]?.pop();
    if (!o) { // matériaux propres à chaque robot : ils blanchissent quand on les touche
      o = this.stage.enemies[type].clone(); const mats = { matte: this.stage.mats.matte.clone(), metal: this.stage.mats.metal.clone(), glow: this.stage.mats.glow };
      o.traverse(q => { if (q.isMesh) { q.userData.shared = q.material; q.material = mats[q.userData.mat] || mats.matte; } });
      o.userData.mats = [mats.matte, mats.metal]; o.userData.parts = Object.fromEntries(PARTS.map(p => [p, o.getObjectByName(`${type}_${p}`)]).filter(p => p[1]));
    }
    const hp = c.hp * (1 + lvl * .09), y = m.phys.ground(x, z, .2, 1);
    const e = { type, c, o, p: o.userData.parts, x, z, y, fy: 0, hp, max: hp, dmg: c.dmg * (1 + lvl * .035), yaw: Math.atan2(-(m.pl.x - x), -(m.pl.z - z)), walk: Math.random() * 6, cd: .8 + Math.random() * 1.5, shots: 0, gap: 0, strafe: Math.random() < .5 ? 1 : -1, st: Math.random() * 2, flash: 0, sees: false, see: Math.random() * .3, born: 0, stuck: 0, rise: 0, recoil: 0, pr: Math.min(c.r, .42) };
    this.stage.scene.add(o); this.list.push(e); this.fx.smoke(x, y + .4, z, 5, .7, .3);
    return e;
  }

  eye(e) { return e.y + (e.c.fly ? 0 : e.c.h * .82); }

  update(m, dt) {
    const pl = m.pl; if ((this.flowT -= dt) <= 0) { this.flowT = .22; m.phys.flow(pl.x, pl.z); }
    for (const e of this.list) {
      const c = e.c, dx = pl.x - e.x, dz = pl.z - e.z, dist = Math.hypot(dx, dz) || .01;
      e.born += dt; e.flash = Math.max(0, e.flash - dt * 7); e.recoil = Math.max(0, e.recoil - dt * 8);
      if ((e.see -= dt) <= 0) { e.see = .18 + Math.random() * .1; e.sees = !pl.dead && m.phys.sees(e.x, this.eye(e), e.z, pl.x, pl.y + 1.35, pl.z); }
      // ---- Déplacement
      let mx = 0, mz = 0, sp = c.speed * (e.shots || e.charge ? .35 : 1);
      if ((e.st -= dt) <= 0) { e.st = 1.2 + Math.random() * 2; e.strafe *= Math.random() < .6 ? -1 : 1; }
      const engaged = e.sees && dist < c.range * .85;
      if (c.fly) {
        const want = dist > c.keep + 2 ? 1 : dist < c.keep - 1 ? -1 : 0; mx = dx / dist * want - dz / dist * e.strafe * .8; mz = dz / dist * want + dx / dist * e.strafe * .8;
      } else if (engaged && dist < c.keep * 1.6 && c.keep) {
        const want = dist < c.keep * .6 ? -.7 : 0; mx = dx / dist * want - dz / dist * e.strafe * .7; mz = dz / dist * want + dx / dist * e.strafe * .7;
      } else if (m.phys.dir(e.x, e.z, d2)) { mx = d2.x; mz = d2.z; } else if (dist > 1.2 && e.sees) { mx = dx / dist; mz = dz / dist; }
      for (const f of this.list) if (f !== e && !!f.c.fly === !!c.fly) { const ax = e.x - f.x, az = e.z - f.z, q = ax * ax + az * az, r = e.c.r + f.c.r + .25; if (q < r * r && q > 1e-5) { const l = Math.sqrt(q), k = (r - l) / l * 2.4; mx += ax * k; mz += az * k; } }
      const l = Math.hypot(mx, mz); if (l > 1) { mx /= l; mz /= l; }
      e.vx = (e.vx || 0) + (mx * sp - (e.vx || 0)) * Math.min(1, dt * 7); e.vz = (e.vz || 0) + (mz * sp - (e.vz || 0)) * Math.min(1, dt * 7);
      const ox = e.x, oz = e.z; e.x += e.vx * dt; e.z += e.vz * dt;
      if (c.fly) {
        const h = m.phys.half - .6; e.x = Math.max(-h, Math.min(h, e.x)); e.z = Math.max(-h, Math.min(h, e.z));
        const g = m.phys.ground(e.x, e.z, .5, 9); e.y += (Math.max(g + 1.1, Math.max(0, pl.y) + c.fly + Math.sin(e.born * 1.8 + e.walk) * .3) - e.y) * Math.min(1, dt * 2.2);
      } else {
        m.phys.push(e, e.pr, e.y); const g = m.phys.ground(e.x, e.z, .16, e.y);
        if (g < e.y - .02) { e.fy -= 16 * dt; e.y = Math.max(g, e.y + e.fy * dt); } else { e.fy = 0; e.y += (g - e.y) * Math.min(1, dt * 14); }
        // Coincé loin du joueur : le robot repart d'un autre accès
        const moved = Math.hypot(e.x - ox, e.z - oz) / dt; e.stuck = moved < .3 && !e.sees && !e.charge ? e.stuck + dt : 0;
        if (e.stuck > 6) { const s = m.farSpawn(); e.x = s[0]; e.z = s[1]; e.y = 0; e.stuck = 0; }
      }
      const speed = Math.hypot(e.x - ox, e.z - oz) / dt;
      const face = e.sees || dist < 6 ? Math.atan2(-dx, -dz) : Math.atan2(-e.vx, -e.vz); e.yaw = turn(e.yaw, face, dt * (c.boss ? 1.9 : 5));

      // ---- Attaque
      if (!pl.dead && e.born > .7) this.attack(m, e, dt, dist);
      if (e.dead) continue;
      this.pose(m, e, dt, speed, dist);
    }
    this.list = this.list.filter(e => !e.dead);
  }

  attack(m, e, dt, dist) {
    const c = e.c, pl = m.pl;
    if (e.type === 'punaise') {
      if (dist < 2 && Math.abs(pl.y - e.y) < 1.8 && !e.fuse) { e.fuse = .42; sfx('beep', dist); }
      if (e.fuse && (e.fuse -= dt) <= 0) { m.explode(e.x, e.y + .4, e.z, c.boom, e.dmg, true); this.kill(m, e, true); }
      return;
    }
    if (c.laser) {
      if (e.charge) {
        // Le rayon suit la cible puis se fige juste avant le tir : c'est le moment de bouger
        e.charge -= dt; if (e.charge > .35) { e.tx = pl.x; e.ty = pl.y + 1.2; e.tz = pl.z; }
        const h = this.eye(e) + .16, k = 1 - e.charge / c.laser; this.fx.tracer(e.x, h, e.z, e.tx, e.ty, e.tz, e.charge < .35 ? '#ffffff' : '#ff2f5e', .006 + k * .012, .03);
        if (e.charge <= 0) {
          e.charge = 0; e.cd = c.cd + Math.random(); e.recoil = 1; sfx('laser', dist * .5, m.pan(e.x, e.z)); this.fx.tracer(e.x, h, e.z, e.tx, e.ty, e.tz, '#ff6f92', .06, .22);
          if (Math.hypot(pl.x - e.tx, pl.z - e.tz) < .75 && m.phys.sees(e.x, h, e.z, pl.x, pl.y + 1.2, pl.z)) m.hurt(e.dmg, e.x, e.z);
        }
      } else if ((e.cd -= dt) <= 0 && e.sees && dist < c.range) { e.charge = c.laser; e.tx = pl.x; e.ty = pl.y + 1.2; e.tz = pl.z; sfx('charge', dist * .5, m.pan(e.x, e.z)); }
      return;
    }
    if (c.boss) this.bossMoves(m, e, dt, dist);
    if (e.shots > 0) { if ((e.gap -= dt) <= 0) { e.gap = c.gap; e.shots--; this.fire(m, e, dist); if (!e.shots) e.cd = c.cd * (.8 + Math.random() * .5); } } else if ((e.cd -= dt) <= 0 && e.sees && dist < c.range && (c.boss || this.firing(m))) { e.shots = c.burst; e.gap = .25; }
  }
  /** Peu de robots tirent en même temps : le joueur a toujours une fenêtre pour riposter. */
  firing(m) { return this.list.filter(e => e.shots > 0 && !e.c.boss).length < 2 + m.lvl * .15; }
  bossMoves(m, e, dt, dist) {
    e.salvo = (e.salvo ?? 5) - dt;
    if (e.salvo <= 0) { e.salvo = e.hp < e.max * .5 ? 7.5 : 10; e.rockets = 6; e.rt = 0; }
    if (e.rockets && (e.rt -= dt) <= 0) { e.rt = .22; e.rockets--; const a = Math.random() * 6.3, r = Math.random() * 3.2; m.mortar(e.x + Math.cos(e.yaw) * (e.rockets % 2 ? 1 : -1) * 1.5, e.y + 4.2, e.z - Math.sin(e.yaw) * (e.rockets % 2 ? 1 : -1) * 1.5, m.pl.x + Math.cos(a) * r + m.pl.vx * .8, m.pl.z + Math.sin(a) * r + m.pl.vz * .8, e.dmg * 2.8); sfx('rocket', dist * .4, m.pan(e.x, e.z)); }
    e.stomp = Math.max(0, (e.stomp || 0) - dt); if (dist < 3 && !e.stomp) { e.stomp = 2.4; e.slam = .5; }
    if (e.slam && (e.slam -= dt) <= 0) { e.slam = 0; m.explode(e.x, e.y + .3, e.z, 4.2, e.dmg * 3.2, true, true); }
  }
  fire(m, e, dist) {
    const c = e.c, pl = m.pl, side = c.twin ? (e.shots % 2 ? 1 : -1) : 1, k = e.type === 'colosse' ? 2.3 : e.type === 'blinde' ? 1.22 : 1, a = e.yaw, lat = c.fly ? 0 : (c.twin ? .55 : .43) * k * side, fw = c.fly ? .45 : .62 * k;
    const x = e.x + Math.cos(a) * lat - Math.sin(a) * fw, z = e.z - Math.sin(a) * lat - Math.cos(a) * fw, y = c.fly ? e.y - .2 : e.y + 1.05 * k;
    // Vise un peu devant un joueur en mouvement ; un joueur qui court est plus dur à toucher
    const t = dist / c.bolt * .55, sway = .035 + (c.boss ? .05 : c.twin ? .03 : 0) + Math.hypot(pl.vx, pl.vz) * .006;
    let vx = pl.x + pl.vx * t - x, vy = pl.y + 1.1 - y, vz = pl.z + pl.vz * t - z; const l = Math.hypot(vx, vy, vz); vx = vx / l + rnd(sway); vy = vy / l + rnd(sway * .6); vz = vz / l + rnd(sway);
    this.fx.bolt({ x, y, z, vx: vx * c.bolt, vy: vy * c.bolt, vz: vz * c.bolt, dmg: e.dmg, t: 3, sx: e.x, sz: e.z, c: c.twin ? '#ffae2e' : '#ff5a34' }); this.fx.part(x, y, z, 0, 0, 0, 1, .7, .3, .28, .06, { grav: 0 });
    e.recoil = 1; e.arm = side; sfx('enemy', dist * .7, m.pan(e.x, e.z));
  }

  pose(m, e, dt, speed, dist) {
    const { o, p, c } = e, t = m.time; o.position.set(e.x, e.y, e.z); o.rotation.set(0, e.yaw, 0); const pitch = Math.atan2(m.pl.y + 1.2 - this.eye(e), dist);
    if (e.type === 'rodeur' || e.type === 'blinde' || e.type === 'colosse') {
      const k = c.boss ? 2.1 : e.type === 'blinde' ? 1.15 : 1, amp = Math.min(1, speed / (c.speed * .8)); e.walk += speed * dt * 2.5 / k;
      const s = Math.sin(e.walk), q = Math.cos(e.walk); const was = e.foot; e.foot = s > 0; if (was !== e.foot && c.boss && amp > .4) { sfx('land', dist * .5); m.shake = Math.max(m.shake, .25 * Math.max(0, 1 - dist / 16)); }
      p.legL.rotation.x = s * .62 * amp; p.legR.rotation.x = -s * .62 * amp; p.kneeL.rotation.x = -Math.max(0, q) * .9 * amp - .06; p.kneeR.rotation.x = -Math.max(0, -q) * .9 * amp - .06;
      p.body.position.y = (p.body.userData.y ??= p.body.position.y) + Math.abs(q) * .05 * k * amp - (e.slam ? .5 : 0); p.body.rotation.set(-.05 * amp, Math.sin(e.walk) * .06 * amp, 0);
      p.head.rotation.x = pitch * .7; const aim = e.sees ? pitch : -.35;
      p.armR.rotation.x += (aim + (e.arm === 1 ? e.recoil * .16 : 0) - p.armR.rotation.x) * Math.min(1, dt * 12); p.armL.rotation.x += ((c.twin ? aim + (e.arm === -1 ? e.recoil * .16 : 0) : -s * .5 * amp) - p.armL.rotation.x) * Math.min(1, dt * 12);
    } else if (e.type === 'punaise') {
      e.walk += speed * dt * 4.6; for (let i = 0; i < 4; i++) { const a = e.walk + (i === 0 || i === 3 ? 0 : Math.PI), l = p['leg' + i]; l.rotation.y = Math.sin(a) * .42; l.rotation.z = Math.max(0, Math.cos(a)) * .34 * (i % 2 ? 1 : -1); }
      p.body.position.y = .36 + Math.abs(Math.sin(e.walk * 2)) * .03; o.scale.setScalar(e.fuse ? 1 + (1 - e.fuse / .42) * .3 : 1); if (e.fuse) e.flash = Math.sin(t * 60) > 0 ? 1 : .2;
    } else if (e.type === 'frelon') {
      p.rotorL.rotation.y += dt * 42; p.rotorR.rotation.y -= dt * 42; const fx = -Math.sin(e.yaw), fz = -Math.cos(e.yaw), f = e.vx * fx + e.vz * fz, r = e.vx * -fz + e.vz * fx; p.body.rotation.set(-f * .07 + pitch * .35, 0, -r * .09);
    } else {
      e.walk += speed * dt * 4; for (let i = 0; i < 3; i++) p['leg' + i].rotation.x = Math.sin(e.walk + i * 2.1) * .18 * Math.min(1, speed); p.head.rotation.x = pitch + e.recoil * .15; p.head.position.z = (p.head.userData.z ??= p.head.position.z) + e.recoil * .12;
    }
    for (const q of o.userData.mats) q.emissive.setScalar(e.flash * .55);
  }

  /** Rayon contre tous les robots. Renvoie les touches triées : { e, t, mult }. */
  cast(ox, oy, oz, dx, dy, dz, max, fat = 0) {
    const out = [];
    for (const e of this.list) {
      const fx = -Math.sin(e.yaw), fz = -Math.cos(e.yaw); let best = null;
      for (const [hy, hf, hr, mult] of e.c.hits) {
        const cx = e.x + fx * hf - ox, cy = e.y + hy - oy, cz = e.z + fz * hf - oz, b = cx * dx + cy * dy + cz * dz; if (b < 0) continue;
        const r = hr + fat, q = cx * cx + cy * cy + cz * cz - b * b; if (q > r * r) continue;
        const t = Math.max(0, b - Math.sqrt(r * r - q)); if (t < max && (!best || (mult > best.mult && t < best.t + .5) || t < best.t && mult >= best.mult)) best = { e, t, mult };
      }
      if (best) out.push(best);
    }
    return out.sort((a, b) => a.t - b.t);
  }
  damage(m, e, dmg, crit) { if (e.dead) return false; e.hp -= dmg; e.flash = 1; if (!e.sees) e.see = 0; m.onHit(e, dmg, crit); if (e.hp <= 0) { this.kill(m, e); return true; } return false; }
  kill(m, e, silent) {
    if (e.dead) return; e.dead = true; const c = e.c, dist = Math.hypot(m.pl.x - e.x, m.pl.z - e.z), y = e.y + (c.fly ? 0 : c.h * .55);
    if (e.type === 'punaise') e.o.scale.setScalar(1);
    this.fx.shatter(e.o, c.boss ? 11 : 6, m.phys.ground(e.x, e.z, .2, e.y)); this.fx.sparks(e.x, y, e.z, c.boss ? 60 : 16, [1, .7, .25], 7); this.fx.smoke(e.x, y, e.z, 4, .5, .18);
    sfx('dead', dist * .6, m.pan(e.x, e.z)); if (c.boss) { this.fx.boom(e.x, e.y + 2.4, e.z, 7); sfx('boom'); m.shake = 1; } this.release(e); m.onKill(e, silent);
  }
}
