// Effets : particules, traçantes, tirs ennemis, explosions, impacts, débris, neige.
import * as T from '../vendor/three.js';

const MAX = 700, TRACERS = 40, BOLTS = 90, HOLES = 60, SHADOWS = 26;
const v = new T.Vector3(), q = new T.Quaternion(), m4 = new T.Matrix4(), s3 = new T.Vector3(), UP = new T.Vector3(0, 1, 0), FWD = new T.Vector3(0, 0, 1), col = new T.Color();

function dot(stops) {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  stops.forEach(([a, k]) => r.addColorStop(a, k)); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new T.CanvasTexture(c);
}

export class FX {
  constructor(scene) {
    this.scene = scene; this.g = new T.Group(); scene.add(this.g);
    // Particules : un seul nuage de points, taille et couleur par point
    this.p = Array.from({ length: MAX }, () => ({ life: 0 })); this.pi = 0;
    const geo = this.geo = new T.BufferGeometry();
    for (const [n, k] of [['position', 3], ['tint', 4], ['size', 1]]) geo.setAttribute(n, new T.BufferAttribute(new Float32Array(MAX * k), k).setUsage(T.DynamicDrawUsage));
    this.pm = new T.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { k: { value: 600 } },
      vertexShader: 'attribute vec4 tint; attribute float size; varying vec4 c; uniform float k; void main(){ c = tint; vec4 p = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * p; gl_PointSize = min(size * k / max(-p.z, .2), 300.); }',
      fragmentShader: 'varying vec4 c; void main(){ float d = length(gl_PointCoord - .5) * 2.; float a = smoothstep(1., .1, d) * abs(c.a); if (a < .01) discard; gl_FragColor = vec4(c.rgb, a); }',
    });
    const pts = new T.Points(geo, this.pm); pts.frustumCulled = false; pts.renderOrder = 5; this.g.add(pts);

    const inst = (geom, mat, n) => { const i = new T.InstancedMesh(geom, mat, n); i.frustumCulled = false; i.instanceMatrix.setUsage(T.DynamicDrawUsage); for (let k = 0; k < n; k++) { i.setMatrixAt(k, m4.makeScale(0, 0, 0)); i.setColorAt(k, col.set(1, 1, 1)); } this.g.add(i); return i; };
    const glow = (o = {}) => new T.MeshBasicMaterial({ color: new T.Color(1.6, 1.6, 1.6), blending: T.AdditiveBlending, transparent: true, depthWrite: false, fog: false, ...o });
    const beam = new T.CylinderGeometry(1, 1, 1, 5, 1, true); beam.rotateX(Math.PI / 2);
    this.tr = inst(beam, glow(), TRACERS); this.trs = Array.from({ length: TRACERS }, () => ({ t: 0 })); this.ti = 0;
    this.bm = inst(new T.SphereGeometry(1, 8, 6), new T.MeshBasicMaterial({ color: new T.Color(2.6, 2.6, 2.6), fog: false }), BOLTS); this.bolts = [];
    const plane = new T.PlaneGeometry(1, 1);
    this.hm = inst(plane, new T.MeshBasicMaterial({ map: dot([[0, 'rgba(12,8,10,.95)'], [.3, 'rgba(20,14,16,.8)'], [.45, 'rgba(60,50,50,.35)'], [1, 'rgba(60,50,50,0)']]), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }), HOLES); this.hi = 0;
    this.sm = inst(plane, new T.MeshBasicMaterial({ map: dot([[0, 'rgba(10,6,16,.62)'], [.5, 'rgba(10,6,16,.4)'], [1, 'rgba(10,6,16,0)']]), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), SHADOWS);
    this.booms = Array.from({ length: 6 }, () => { const b = new T.Mesh(new T.SphereGeometry(1, 16, 12), glow()), r = new T.Mesh(new T.RingGeometry(.93, 1, 48), glow({ side: T.DoubleSide })); r.rotation.x = -Math.PI / 2; b.visible = r.visible = false; this.g.add(b, r); return { b, r, t: 1 }; }); this.bi = 0;
    this.debris = []; this.light = 0; this.snow = null;
  }
  clear() {
    this.p.forEach(p => { p.life = 0; }); this.trs.forEach(t => { t.t = 0; }); this.bolts.length = 0; this.debris.forEach(d => this.g.remove(d.o)); this.debris.length = 0; this.booms.forEach(b => { b.t = 1; });
    for (let i = 0; i < HOLES; i++) this.hm.setMatrixAt(i, m4.makeScale(0, 0, 0)); this.hm.instanceMatrix.needsUpdate = true;
  }
  setSnow(on) {
    if (this.snow) { this.g.remove(this.snow); this.snow = null; } if (!on) return;
    const n = 700, a = new Float32Array(n * 3); for (let i = 0; i < a.length; i++) a[i] = Math.random() * 30;
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(a, 3));
    this.snow = new T.Points(g, new T.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, c: { value: new T.Vector3() } },
      vertexShader: 'uniform float t; uniform vec3 c; void main(){ vec3 p = position; p.y -= t * (1.4 + fract(p.x * 7.) * .8); p.x += sin(t * .6 + p.z) * .8 + t * .9; p = mod(p - c, 30.) - 15. + c; vec4 q = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * q; gl_PointSize = clamp(70. / -q.z, 1.5, 9.); }',
      fragmentShader: 'void main(){ float a = smoothstep(.5, .1, length(gl_PointCoord - .5)); gl_FragColor = vec4(vec3(.92, .96, 1.), a * .75); }',
    })); this.snow.frustumCulled = false; this.g.add(this.snow);
  }

  part(x, y, z, vx, vy, vz, r, g, b, size, life, o = {}) {
    const p = this.p[this.pi = (this.pi + 1) % MAX];
    p.x = x; p.y = y; p.z = z; p.vx = vx; p.vy = vy; p.vz = vz; p.r = r; p.g = g; p.b = b; p.size = size; p.life = p.max = life; p.grav = o.grav ?? 9; p.grow = o.grow ?? 0; p.a = o.a ?? 1; p.drag = o.drag ?? 0;
  }
  sparks(x, y, z, n, c = [1, .72, .28], speed = 5, nx = 0, ny = .5, nz = 0) {
    for (let i = 0; i < n; i++) { const k = speed * (.3 + Math.random()); this.part(x, y, z, (Math.random() - .5 + nx * .7) * k, (Math.random() - .5 + ny * .7) * k, (Math.random() - .5 + nz * .7) * k, ...c, .035 + Math.random() * .04, .25 + Math.random() * .3); }
  }
  smoke(x, y, z, n, size = .5, tone = .24, life = 1) { for (let i = 0; i < n; i++) this.part(x + (Math.random() - .5) * size, y, z + (Math.random() - .5) * size, (Math.random() - .5) * 1.4, .7 + Math.random() * 1.3, (Math.random() - .5) * 1.4, tone, tone * .92, tone * .9, size * (.6 + Math.random() * .6), life * (.6 + Math.random() * .7), { grav: -.6, grow: size * 1.4, a: .42, drag: 1.4 }); }
  impact(x, y, z, nx, ny, nz) {
    this.sparks(x, y, z, 4, undefined, 4, nx, ny, nz); this.part(x, y, z, nx * .8, ny * .8 + .4, nz * .8, .62, .57, .52, .16, .4, { grav: -.3, grow: .5, a: .5, drag: 2 });
    v.set(nx, ny, nz); q.setFromUnitVectors(FWD, v); m4.compose(s3.set(x + nx * .012, y + ny * .012, z + nz * .012), q, v.set(.16, .16, .16)); this.hm.setMatrixAt(this.hi = (this.hi + 1) % HOLES, m4); this.hm.instanceMatrix.needsUpdate = true;
  }
  tracer(ax, ay, az, bx, by, bz, c = '#ffd9a0', w = .012, t = .07) { Object.assign(this.trs[this.ti = (this.ti + 1) % TRACERS], { ax, ay, az, bx, by, bz, c, w, t, max: t }); }
  bolt(o) { if (this.bolts.length < BOLTS) this.bolts.push(o); }
  boom(x, y, z, r) {
    const b = this.booms[this.bi = (this.bi + 1) % this.booms.length]; b.t = 0; b.R = r; b.b.position.set(x, y, z); b.r.position.set(x, Math.max(.06, y - .4), z);
    this.sparks(x, y, z, 26, [1, .6, .16], 11); this.smoke(x, y, z, 9, r * .42, .2, 1.5); this.light = 1; this.lightAt = [x, y + .6, z];
    for (let i = 0; i < 9; i++) this.part(x, y, z, (Math.random() - .5) * r * 1.6, Math.random() * r, (Math.random() - .5) * r * 1.6, 1, .5 + Math.random() * .25, .12, r * .34, .3 + Math.random() * .25, { grav: -1, grow: 1, a: .75, drag: 3 });
  }
  /** Le robot vole en morceaux : chaque pièce du modèle part de son côté. */
  shatter(root, power, floor, dx = 0, dz = 0) {
    root.updateWorldMatrix(true, true);
    root.traverse(m => {
      if (!m.isMesh || m.userData.mat === 'metal' && Math.random() < .3) return;
      if (this.debris.length > 46) this.g.remove(this.debris.shift().o);
      const o = new T.Mesh(m.geometry, m.userData.shared || m.material); m.matrixWorld.decompose(o.position, o.quaternion, o.scale);
      // Pivot au centre de la pièce, pour qu'elle tourne sur elle-même
      m.geometry.boundingBox || m.geometry.computeBoundingBox(); const c = m.geometry.boundingBox.getCenter(new T.Vector3());
      this.g.add(o); this.debris.push({ o, c, vx: (Math.random() - .5) * power + dx, vy: 2 + Math.random() * power * .7, vz: (Math.random() - .5) * power + dz, ax: v.randomDirection().clone(), w: 3 + Math.random() * 8, t: 0, floor });
    });
  }

  update(dt, eye, pxH, fov) {
    this.pm.uniforms.k.value = pxH / (2 * Math.tan(fov * Math.PI / 360));
    const P = this.geo.attributes.position.array, C = this.geo.attributes.tint.array, S = this.geo.attributes.size.array;
    for (let i = 0; i < MAX; i++) {
      const p = this.p[i]; if (p.life <= 0) { S[i] = 0; C[i * 4 + 3] = 0; continue; }
      p.life -= dt; p.vy -= p.grav * dt; if (p.drag) { const k = Math.max(0, 1 - p.drag * dt); p.vx *= k; p.vy *= k; p.vz *= k; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.size += p.grow * dt; if (p.y < .02 && p.grav > 0) { p.y = .02; p.vy *= -.35; }
      P[i * 3] = p.x; P[i * 3 + 1] = p.y; P[i * 3 + 2] = p.z; C[i * 4] = p.r; C[i * 4 + 1] = p.g; C[i * 4 + 2] = p.b; C[i * 4 + 3] = p.a * Math.min(1, p.life / p.max * 1.6); S[i] = p.size;
    }
    for (const a of Object.values(this.geo.attributes)) a.needsUpdate = true;

    this.trs.forEach((t, i) => {
      if (t.t <= 0) { if (t.on) { t.on = false; this.tr.setMatrixAt(i, m4.makeScale(0, 0, 0)); } return; }
      t.t -= dt; t.on = true; const k = Math.max(0, t.t / t.max);
      v.set(t.bx - t.ax, t.by - t.ay, t.bz - t.az); const l = v.length() || 1; q.setFromUnitVectors(FWD, v.divideScalar(l));
      m4.compose(s3.set((t.ax + t.bx) / 2, (t.ay + t.by) / 2, (t.az + t.bz) / 2), q, v.set(t.w * k, t.w * k, l)); this.tr.setMatrixAt(i, m4); this.tr.setColorAt(i, col.set(t.c));
    });
    this.tr.instanceMatrix.needsUpdate = this.tr.instanceColor.needsUpdate = true;

    for (let i = 0; i < BOLTS; i++) {
      const b = this.bolts[i]; if (!b) { this.bm.setMatrixAt(i, m4.makeScale(0, 0, 0)); continue; }
      v.set(b.vx, b.vy, b.vz).normalize(); q.setFromUnitVectors(FWD, v); const w = b.r || .055; m4.compose(s3.set(b.x, b.y, b.z), q, v.set(w, w, w * (b.long || 4.5))); this.bm.setMatrixAt(i, m4); this.bm.setColorAt(i, col.set(b.c || '#ff5a34'));
    }
    this.bm.instanceMatrix.needsUpdate = this.bm.instanceColor.needsUpdate = true;

    for (const b of this.booms) {
      const on = b.t < 1; b.b.visible = b.r.visible = on; if (!on) continue; b.t += dt * 3.2; const k = Math.min(1, b.t), e = 1 - (1 - k) ** 3;
      b.b.scale.setScalar(Math.max(.01, b.R * .34 * e)); b.b.material.color.setRGB(1.5 * (1 - k) ** 2, .62 * (1 - k) ** 2, .16 * (1 - k) ** 2); b.r.scale.setScalar(Math.max(.01, b.R * e)); b.r.material.color.setRGB(.7 * (1 - k), .34 * (1 - k), .12 * (1 - k));
    }
    this.light = Math.max(0, this.light - dt * 4);
    this.debris = this.debris.filter(d => {
      d.t += dt; if (d.t > 3.4) { this.g.remove(d.o); return false; }
      const c = v.copy(d.c).multiply(d.o.scale).applyQuaternion(d.o.quaternion).add(d.o.position).clone();
      if (d.t < 2.6) {
        d.vy -= 14 * dt; c.x += d.vx * dt; c.y += d.vy * dt; c.z += d.vz * dt;
        if (c.y < d.floor + .1 && d.vy < 0) { c.y = d.floor + .1; d.vy *= -.35; d.vx *= .6; d.vz *= .6; d.w *= .45; }
        d.o.quaternion.premultiply(q.setFromAxisAngle(d.ax, d.w * dt));
      } else c.y -= dt * .5;
      d.o.position.copy(c.sub(v.copy(d.c).multiply(d.o.scale).applyQuaternion(d.o.quaternion))); return true;
    });
    if (this.snow) { this.snow.material.uniforms.t.value += dt; this.snow.material.uniforms.c.value.copy(eye); }
  }
  /** Ombres rondes sous les personnages : [x, y du sol, z, rayon, opacité par taille]. */
  shadows(list) {
    q.setFromAxisAngle(v.set(1, 0, 0), -Math.PI / 2);
    for (let i = 0; i < SHADOWS; i++) { const s = list[i]; this.sm.setMatrixAt(i, s ? m4.compose(s3.set(s[0], s[1] + .02, s[2]), q, v.set(s[3] * 2, s[3] * 2, 1)) : m4.makeScale(0, 0, 0)); }
    this.sm.instanceMatrix.needsUpdate = true;
  }
}
