// Sons synthétisés : armes, robots, explosions, musique de tension.
let ctx, out, music, noise, timer, next = 0, step = 0;
const set = { sfx: true, music: true };
export let intensity = 0; // 0 : calme, 1 : combat
export const setIntensity = v => { intensity = v; };
const last = {};

/** À appeler dans un geste : iOS bloque le son sinon. */
export function unlock() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ctx = new AC();
    const c = ctx.createDynamicsCompressor(); c.threshold.value = -16; c.ratio.value = 7; c.connect(ctx.destination);
    out = ctx.createGain(); out.gain.value = .55; out.connect(c);
    music = ctx.createGain(); music.gain.value = .15; music.connect(c);
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ctx.state !== 'running') ctx.resume().catch(() => {});
  if (set.music && !timer) { next = ctx.currentTime + .1; timer = setInterval(schedule, 120); }
}
export function configure(s) { set.sfx = s.sfx; set.music = s.music; if (!set.music) { clearInterval(timer); timer = null; } else if (ctx) unlock(); }
export function pause() { clearInterval(timer); timer = null; ctx?.suspend().catch(() => {}); }

function tone(dst, f, t, dur, vol, type = 'sine', to = 0, attack = .003) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(.0006, t + dur);
  o.connect(g).connect(dst); o.start(t); o.stop(t + dur + .02);
}
function hiss(dst, t, dur, f, vol, type = 'lowpass', to = 0, q = .8) {
  const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noise; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); if (to) b.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0006, t + dur);
  s.connect(b).connect(g).connect(dst); s.start(t, Math.random() * .3, dur + .02);
}
/** Coup de feu : claquement, corps grave, écho de la zone. */
const shot = (d, t, body, crack, len, vol) => { hiss(d, t, .035, 7000, vol * .9, 'highpass'); hiss(d, t, len, crack, vol, 'lowpass', 240); tone(d, body, t, len * .7, vol * .9, 'triangle', 40); hiss(d, t + .09, len * 2.2, 900, vol * .14, 'lowpass', 200); };
const S = {
  pistol: (d, t) => shot(d, t, 230, 4200, .13, .6), rifle: (d, t) => shot(d, t, 180, 3600, .15, .62), smg: (d, t) => shot(d, t, 260, 5000, .09, .48),
  shotgun: (d, t) => shot(d, t, 120, 2600, .32, 1), sniper: (d, t) => { shot(d, t, 105, 3200, .42, 1); hiss(d, t + .15, 1.1, 1300, .2, 'lowpass', 180); },
  rocket: (d, t) => { hiss(d, t, .6, 500, .9, 'bandpass', 2400, 1.2); tone(d, 90, t, .4, .7, 'sawtooth', 45); },
  enemy: (d, t) => { tone(d, 760, t, .13, .22, 'sawtooth', 190); hiss(d, t, .06, 3000, .15, 'bandpass'); },
  charge: (d, t) => tone(d, 240, t, 1.4, .14, 'sawtooth', 1500, .3), laser: (d, t) => { tone(d, 1900, t, .35, .35, 'sawtooth', 90); hiss(d, t, .2, 5000, .3, 'highpass'); },
  beep: (d, t) => tone(d, 1250, t, .06, .25, 'square'), boom: (d, t) => { hiss(d, t, .9, 1500, 1.2, 'lowpass', 60); tone(d, 110, t, .6, 1, 'sine', 26); hiss(d, t, .1, 4000, .6, 'highpass'); },
  dead: (d, t) => { hiss(d, t, .3, 2400, .5, 'bandpass', 300, 2); tone(d, 420, t, .4, .22, 'square', 50); for (let i = 0; i < 3; i++) tone(d, 900 + Math.random() * 1500, t + .12 + i * .09, .12, .1, 'triangle'); },
  clank: (d, t) => { tone(d, 1400 + Math.random() * 700, t, .07, .12, 'triangle', 700); hiss(d, t, .04, 4500, .15, 'bandpass', 0, 3); },
  hit: (d, t) => tone(d, 1050, t, .045, .22, 'square', 800), crit: (d, t) => { tone(d, 1500, t, .06, .25, 'square'); tone(d, 2250, t + .03, .09, .2, 'triangle'); },
  hurt: (d, t) => { tone(d, 150, t, .2, .5, 'triangle', 60); hiss(d, t, .12, 900, .4); }, empty: (d, t) => tone(d, 900, t, .03, .15, 'square'),
  out: (d, t) => { hiss(d, t, .06, 2600, .3, 'bandpass', 0, 3); tone(d, 480, t, .05, .15, 'square', 300); }, in: (d, t) => { hiss(d, t, .07, 1900, .45, 'bandpass', 0, 3); tone(d, 260, t, .07, .25, 'square', 160); hiss(d, t + .16, .05, 3200, .35, 'bandpass', 0, 4); },
  step: (d, t) => hiss(d, t, .07, 420 + Math.random() * 200, .16), jump: (d, t) => hiss(d, t, .12, 700, .15), land: (d, t) => hiss(d, t, .12, 320, .4), swap: (d, t) => hiss(d, t, .1, 1700, .2, 'bandpass', 900, 2),
  pickup: (d, t) => { tone(d, 660, t, .1, .2, 'triangle'); tone(d, 990, t + .07, .14, .2, 'triangle'); }, click: (d, t) => tone(d, 620, t, .05, .14, 'triangle'),
  buy: (d, t) => [523, 784, 1047].forEach((f, i) => tone(d, f, t + i * .07, .2, .2, 'triangle')), deny: (d, t) => tone(d, 170, t, .14, .14, 'square', 110),
  wave: (d, t) => { tone(d, 98, t, .9, .4, 'sawtooth', 147); tone(d, 196, t + .2, .7, .2, 'sawtooth', 294); }, win: (d, t) => [392, 523, 659, 784, 1047].forEach((f, i) => tone(d, f, t + i * .12, .5, .25, 'triangle')), lose: (d, t) => [330, 277, 220, 165].forEach((f, i) => tone(d, f, t + i * .2, .5, .25, 'triangle')),
};
/** `dist` atténue, `pan` place le son à gauche ou à droite (-1 à 1). */
export function sfx(name, dist = 0, pan = 0) {
  if (!ctx || !set.sfx || ctx.state !== 'running' || dist > 60) return;
  const t = ctx.currentTime; if (t - (last[name] ?? -1) < .035) return; last[name] = t;
  let d = out;
  if (dist > 0) { const g = ctx.createGain(), p = ctx.createStereoPanner(); g.gain.value = 1 / (1 + dist * .11); p.pan.value = Math.max(-.85, Math.min(.85, pan)); g.connect(p).connect(out); d = g; }
  S[name](d, t);
}
// Musique : basse pulsée en ré mineur, qui se densifie pendant les combats
const BASS = [73.42, 73.42, 87.31, 65.41], ARP = [0, 7, 12, 15, 12, 7, 3, 7];
function schedule() {
  if (ctx.state !== 'running') { next = ctx.currentTime + .1; return; }
  while (next < ctx.currentTime + .35) {
    const r = BASS[Math.floor(step / 32) % 4];
    if (step % 4 === 0) tone(music, r, next, .3, .6, 'sawtooth', r * .98, .01);
    if (intensity > .3) {
      if (step % 4 === 0) { tone(music, 130, next, .14, .9, 'sine', 42); }
      if (step % 8 === 4) hiss(music, next, .12, 1800, .5, 'bandpass'); if (step % 2) hiss(music, next, .03, 8000, .22, 'highpass');
      if (step % 2 === 0) tone(music, r * 4 * Math.pow(2, ARP[step / 2 % 8] / 12), next, .16, .16, 'square');
    } else if (step % 16 === 0) tone(music, r * 4 * Math.pow(2, ARP[step / 16 % 8] / 12), next, 2.2, .25, 'triangle', 0, .3);
    next += .125; step++;
  }
}
