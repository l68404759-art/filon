// Collisions et navigation. Le terrain est un ensemble de boîtes posées au sol : simple, rapide, testable sans 3D.
const CELL = .75, BODY = .32;
const SIDES = [[-1, 0], [1, 0], [0, -1], [0, 1]];
export const STEP = .46;

export class Physics {
  constructor(boxes, half) {
    this.half = half;
    this.boxes = boxes.map(([x, z, w, d, h]) => ({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, h }));
    const n = this.n = Math.ceil(half * 2 / CELL);
    this.blocked = new Uint8Array(n * n);
    this.exits = new Uint8Array(n * n); // bits : sorties franchissables à pied vers -x, +x, -z, +z
    for (let c = 0; c < n * n; c++) {
      const x = this.cx(c % n), z = this.cx(Math.floor(c / n)), g = this.ground(x, z, 0, 99);
      if (g > 3 || this.wall(x, z, BODY, g)) this.blocked[c] = 1;
    }
    for (let c = 0; c < n * n; c++) SIDES.forEach(([a, b], k) => { if (this.walk(c % n, Math.floor(c / n), a, b)) this.exits[c] |= 1 << k; });
    this.dist = new Float32Array(n * n).fill(1e9);
    this.queue = new Int32Array(n * n * 8);
  }
  /** Une boîte trop haute touche-t-elle le disque ? */
  wall(x, z, r, y) { return this.boxes.some(b => b.h > y + STEP && x > b.x0 - r && x < b.x1 + r && z > b.z0 - r && z < b.z1 + r); }
  /** Simule la marche d'une case à sa voisine. */
  walk(i, j, a, b) {
    if (i + a < 0 || i + a >= this.n || j + b < 0 || j + b >= this.n) return false;
    let y = this.ground(this.cx(i), this.cx(j), 0, 99);
    const from = this.blocked[j * this.n + i];
    for (let k = 1; k <= 8; k++) {
      const x = this.cx(i) + a * CELL * k / 8, z = this.cx(j) + b * CELL * k / 8;
      if (this.wall(x, z, from ? 0 : BODY, y)) return false;
      y = this.ground(x, z, .1, y);
    }
    return true;
  }
  cx(i) { return -this.half + (i + .5) * CELL; }
  ci(x) { return Math.max(0, Math.min(this.n - 1, Math.floor((x + this.half) / CELL))); }

  /** Hauteur du sol accessible sous un disque, pour des pieds à la hauteur y. */
  ground(x, z, r, y) {
    let h = 0;
    for (const b of this.boxes) if (b.h > h && b.h <= y + STEP && x > b.x0 - r && x < b.x1 + r && z > b.z0 - r && z < b.z1 + r) h = b.h;
    return h;
  }
  /** Repousse un cercle hors des boîtes trop hautes pour être franchies. */
  push(p, r, y) {
    for (let k = 0; k < 2; k++) for (const b of this.boxes) {
      if (b.h <= y + STEP) continue;
      const qx = Math.max(b.x0, Math.min(p.x, b.x1)), qz = Math.max(b.z0, Math.min(p.z, b.z1));
      const dx = p.x - qx, dz = p.z - qz, d2 = dx * dx + dz * dz;
      if (d2 >= r * r) continue;
      if (d2 > 1e-9) { const d = Math.sqrt(d2), m = (r - d) / d; p.x += dx * m; p.z += dz * m; continue; }
      const e = [p.x - b.x0, b.x1 - p.x, p.z - b.z0, b.z1 - p.z], i = e.indexOf(Math.min(...e));
      if (i === 0) p.x = b.x0 - r; else if (i === 1) p.x = b.x1 + r; else if (i === 2) p.z = b.z0 - r; else p.z = b.z1 + r;
    }
    const m = this.half - r;
    p.x = Math.max(-m, Math.min(m, p.x)); p.z = Math.max(-m, Math.min(m, p.z));
  }
  /** Lancer de rayon : distance au premier obstacle (ou max) ; la normale est dans this.nx, ny, nz. */
  ray(ox, oy, oz, dx, dy, dz, max) {
    let best = max; this.nx = this.ny = this.nz = 0;
    if (dy < 0) { const t = -oy / dy; if (t >= 0 && t < best) { best = t; this.ny = 1; } }
    for (const b of this.boxes) {
      let t0 = 0, t1 = best, ax = -1, sg = 0;
      const slab = (o, d, lo, hi, a) => {
        if (Math.abs(d) < 1e-9) return o > lo && o < hi;
        let a0 = (lo - o) / d, a1 = (hi - o) / d, s = -1;
        if (a0 > a1) { [a0, a1] = [a1, a0]; s = 1; }
        if (a0 > t0) { t0 = a0; ax = a; sg = s; }
        if (a1 < t1) t1 = a1;
        return t0 <= t1;
      };
      if (slab(ox, dx, b.x0, b.x1, 0) && slab(oz, dz, b.z0, b.z1, 2) && slab(oy, dy, -1, b.h, 1) && ax >= 0 && t0 < best) {
        best = t0; this.nx = ax === 0 ? sg : 0; this.ny = ax === 1 ? sg : 0; this.nz = ax === 2 ? sg : 0;
      }
    }
    return best;
  }
  sees(ax, ay, az, bx, by, bz) {
    const dx = bx - ax, dy = by - ay, dz = bz - az, d = Math.hypot(dx, dy, dz) || 1e-6;
    return this.ray(ax, ay, az, dx / d, dy / d, dz / d, d) >= d - .01;
  }

  /** Champ de distances vers (x, z) : tous les robots le partagent. */
  flow(x, z) {
    const { n, dist, queue, exits, blocked } = this, start = this.ci(z) * n + this.ci(x);
    dist.fill(1e9); dist[start] = 0;
    let a = 0, b = 0; queue[b++] = start;
    const spread = () => { while (a < b) {
      const c = queue[a++], i = c % n, j = (c - i) / n, d = dist[c] + 1;
      if (blocked[c]) continue; // on peut en sortir, pas y passer
      for (let k = 0; k < 4; k++) {
        const u = i + SIDES[k][0], v = j + SIDES[k][1], m = v * n + u;
        // La marche se fait de m vers c : on lit la sortie opposée de m
        if (u < 0 || v < 0 || u >= n || v >= n || dist[m] <= d || !(exits[m] >> (k ^ 1) & 1)) continue;
        dist[m] = d; queue[b++] = m;
      }
    } };
    spread();
    if (b > 150) return;
    // Joueur perché ou collé à un mur : on vise les cases voisines
    const si = start % n, sj = (start - si) / n;
    for (let v = -2; v <= 2; v++) for (let u = -2; u <= 2; u++) {
      const i = si + u, j = sj + v, m = j * n + i;
      if (i < 0 || j < 0 || i >= n || j >= n || blocked[m] || dist[m] < 1e9) continue;
      dist[m] = 1 + Math.hypot(u, v); queue[b++] = m;
    }
    spread();
  }
  distAt(x, z) { return this.dist[this.ci(z) * this.n + this.ci(x)]; }
  /** Direction à suivre depuis (x, z), écrite dans out. Renvoie false s'il n'y a pas de chemin. */
  dir(x, z, out) {
    const { n, dist, exits } = this, i = this.ci(x), j = this.ci(z), c = j * n + i;
    let best = dist[c], bi = 0, bj = 0;
    const ok = (m, k) => exits[m] >> k & 1;
    for (let k = 0; k < 4; k++) {
      if (!ok(c, k)) continue;
      const [a, b] = SIDES[k], m = c + a + b * n;
      if (dist[m] < best) { best = dist[m]; bi = a; bj = b; }
      for (const q of k < 2 ? [2, 3] : []) { // diagonale : les deux détours doivent être libres
        const e = c + SIDES[q][1] * n, g = m + SIDES[q][1] * n;
        if (ok(m, q) && ok(c, q) && ok(e, k) && dist[g] + .4 < best) { best = dist[g] + .4; bi = a; bj = SIDES[q][1]; }
      }
    }
    if (!bi && !bj) return false;
    const dx = this.cx(i + bi) - x, dz = this.cx(j + bj) - z, l = Math.hypot(dx, dz) || 1;
    out.x = dx / l; out.z = dz / l;
    return true;
  }
}
