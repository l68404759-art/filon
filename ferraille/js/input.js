// Commandes : tactile (joystick flottant à gauche, regard à droite) et clavier-souris sur ordinateur.
const DEAD = .12, RAD = 56;

export class Input {
  constructor(root, stick) {
    this.root = root; this.stick = stick; this.knob = stick.firstElementChild; this.on = false; this.touch = matchMedia('(pointer: coarse)').matches; this.reset();
    const pads = new Map(); this.pads = pads;
    const down = e => {
      if (!this.on) return; const b = e.target.closest?.('[data-k]'); if (!b && !e.target.closest?.('#play')) return; e.preventDefault();
      if (e.pointerType === 'mouse') { if (!this.touch && !document.pointerLockElement) this.lock(); if (this.touch || document.pointerLockElement) { if (e.button === 0 && !b) this.keyFire = true; if (e.button === 2) this.keyAim = !this.keyAim; } if (!this.touch) return; } else this.touch = true;
      const k = b?.dataset.k, r = root.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, p = { x, y, k };
      if (k) { b.classList.add('down'); p.b = b; if (k === 'aim') this.tAim = !this.tAim; else if (!k.startsWith('fire')) this.tap[k] = b.dataset.v ? +b.dataset.v : true; p.look = k !== 'pause'; }
      else if (x < r.width * .42 && y > r.height * .22 && ![...pads.values()].some(q => q.move)) { p.move = true; p.ox = x; p.oy = y; this.stick.style.cssText = `left:${x}px;top:${y}px`; this.stick.classList.add('on'); }
      else p.look = true;
      pads.set(e.pointerId, p);
    };
    const move = e => {
      if (!this.on) return; if (document.pointerLockElement) { this.lx += e.movementX; this.ly += e.movementY; return; }
      const p = pads.get(e.pointerId); if (!p) return; const r = root.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      if (p.move) {
        let dx = x - p.ox, dy = y - p.oy; const l = Math.hypot(dx, dy); if (l > RAD * 1.5) { p.ox += dx * (1 - RAD * 1.5 / l); p.oy += dy * (1 - RAD * 1.5 / l); dx = x - p.ox; dy = y - p.oy; this.stick.style.left = p.ox + 'px'; this.stick.style.top = p.oy + 'px'; }
        const q = Math.hypot(dx, dy) || 1, m = Math.min(1, q / RAD); this.knob.style.transform = `translate(${dx / q * m * RAD}px,${dy / q * m * RAD}px)`; const v = m < DEAD ? 0 : m; this.mx = dx / q * v; this.my = -dy / q * v;
      } else if (p.look) { this.lx += x - p.x; this.ly += y - p.y; } p.x = x; p.y = y;
    };
    const up = e => { if (e.pointerType === 'mouse') this.keyFire = false; const p = pads.get(e.pointerId); if (!p) return; pads.delete(e.pointerId); p.b?.classList.remove('down'); if (p.move) { this.mx = this.my = 0; this.stick.classList.remove('on'); this.knob.style.transform = ''; } };
    root.addEventListener('pointerdown', down); addEventListener('pointermove', move); for (const n of ['pointerup', 'pointercancel']) addEventListener(n, up);
    root.addEventListener('contextmenu', e => e.preventDefault());
    // iOS : empêche le zoom, la loupe et le retour par balayage pendant la partie
    root.addEventListener('touchstart', e => { if (this.on) e.preventDefault(); }, { passive: false }); root.addEventListener('touchmove', e => { if (this.on) e.preventDefault(); }, { passive: false });
    const K = { KeyR: 'reload', KeyG: 'nade', KeyQ: 'swap', KeyA: '', Space: 'jump', KeyP: 'pause' };
    addEventListener('keydown', e => { if (!this.on || e.repeat) return; this.keys.add(e.code); if (K[e.code]) { this.tap[K[e.code]] = true; e.preventDefault(); } if (/^Digit[12]$/.test(e.code)) this.tap.slot = +e.code[5]; });
    addEventListener('keyup', e => this.keys.delete(e.code)); addEventListener('blur', () => this.reset());
    addEventListener('wheel', () => { if (this.on) this.tap.swap = true; }, { passive: true });
    document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && this.on && !this.touch) this.tap.pause = true; });
  }
  lock() { try { this.root.requestPointerLock?.()?.catch?.(() => {}); } catch { /* refusé par le navigateur */ } }
  reset() { this.keys = new Set(); this.tap = {}; this.mx = this.my = this.lx = this.ly = 0; this.keyFire = this.keyAim = this.tAim = false; this.pads?.forEach(p => p.b?.classList.remove('down')); this.pads?.clear(); this.stick?.classList.remove('on'); }
  start() { this.reset(); this.on = true; }
  stop() { this.on = false; this.reset(); if (document.pointerLockElement) document.exitPointerLock(); }
  /** Lit une action une seule fois. */
  take(k) { const v = this.tap[k]; delete this.tap[k]; return v; }
  look() { const v = [this.lx, this.ly]; this.lx = this.ly = 0; return v; }
  move() { const k = c => (c.some(q => this.keys.has(q)) ? 1 : 0), x = k(['KeyD', 'ArrowRight']) - k(['KeyA', 'ArrowLeft']), y = k(['KeyW', 'ArrowUp']) - k(['KeyS', 'ArrowDown']); return x || y ? [x, y] : [this.mx, this.my]; }
  get fire() { return this.keyFire || [...this.pads.values()].some(p => p.k?.startsWith('fire')); }
  get aim() { return this.keyAim || this.tAim; }
}
