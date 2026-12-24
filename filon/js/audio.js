// Sons et musique synthétisés avec Web Audio : aucun fichier à télécharger.
let ctx, sfxBus, musicBus, noise, timer = null, next = 0, step = 0;
const set = { sfx: true, music: true };
const last = {};

/** À appeler dans un geste de l'utilisateur : iOS bloque le son sinon. */
export function unlock() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    const comp = ctx.createDynamicsCompressor(); comp.connect(ctx.destination);
    sfxBus = ctx.createGain(); sfxBus.gain.value = .5; sfxBus.connect(comp);
    musicBus = ctx.createGain(); musicBus.gain.value = .16; musicBus.connect(comp);
    noise = ctx.createBuffer(1, ctx.sampleRate * .6, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  // « interrupted » : état propre à iOS après un appel ou une mise en veille
  if (ctx.state !== 'running') ctx.resume().catch(() => {});
  if (set.music) startMusic();
}
export function configure(s) {
  Object.assign(set, s);
  if (!ctx) return;
  if (set.music) startMusic(); else stopMusic();
}
export function pause() { stopMusic(); ctx?.suspend?.().catch(() => {}); }

function tone(f, t, dur, { type = 'sine', vol = .3, to, bus = sfxBus, attack = .004 } = {}) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(.0008, t + dur);
  o.connect(g).connect(bus); o.start(t); o.stop(t + dur + .02);
}
function burst(t, dur, freq, vol, type = 'bandpass', q = 1) {
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noise; f.type = type; f.frequency.value = freq; f.Q.value = q;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0008, t + dur);
  s.connect(f).connect(g).connect(sfxBus); s.start(t, Math.random() * .1, dur);
}
const arp = (t, notes, gap, o) => notes.forEach((n, i) => tone(n, t + i * gap, .28, o));

const SOUNDS = {
  hit: t => { const p = .9 + Math.random() * .25; burst(t, .06, 2600 * p, .5, 'bandpass', 2); tone(210 * p, t, .09, { type: 'triangle', vol: .4, to: 90 }); tone(1500 * p, t, .05, { vol: .07 }); },
  crit: t => { burst(t, .12, 3400, .6); tone(320, t, .16, { type: 'square', vol: .16, to: 110 }); tone(1900, t, .2, { vol: .14, to: 2500 }); },
  break: t => { burst(t, .26, 700, .8, 'lowpass'); tone(130, t, .22, { type: 'triangle', vol: .5, to: 45 }); arp(t + .05, [1320, 1760], .05, { vol: .09 }); },
  golden: t => { burst(t, .3, 900, .6, 'lowpass'); arp(t, [784, 988, 1175, 1568, 1976], .06, { type: 'triangle', vol: .2 }); },
  buy: t => arp(t, [620, 930], .05, { type: 'triangle', vol: .22 }),
  deny: t => tone(170, t, .12, { type: 'square', vol: .1, to: 120 }),
  tab: t => tone(520, t, .05, { type: 'triangle', vol: .12 }),
  boss: t => { tone(70, t, .9, { type: 'sawtooth', vol: .3, to: 42 }); tone(74, t + .12, .8, { type: 'sawtooth', vol: .25, to: 40 }); burst(t, .5, 260, .5, 'lowpass'); },
  bossWin: t => { burst(t, .5, 500, .9, 'lowpass'); arp(t, [523, 659, 784, 1047, 1319], .09, { type: 'triangle', vol: .28 }); },
  fail: t => arp(t, [392, 330, 262], .14, { type: 'triangle', vol: .22 }),
  tnt: t => { burst(t, .6, 380, 1.2, 'lowpass'); tone(95, t, .5, { vol: .7, to: 28 }); },
  skill: t => { tone(300, t, .35, { type: 'sawtooth', vol: .12, to: 1200 }); arp(t + .1, [880, 1320], .07, { vol: .16 }); },
  gem: t => arp(t, [1319, 1568, 2093], .06, { vol: .16 }),
  relic: t => arp(t, [523, 784, 1047, 1319, 1568, 2093], .08, { type: 'triangle', vol: .22 }),
  forge: t => { for (const d of [0, .18, .36]) { burst(t + d, .1, 3800, .5, 'bandpass', 4); tone(880, t + d, .3, { type: 'triangle', vol: .16 }); } arp(t + .5, [784, 1175, 1568], .07, { vol: .2 }); },
  prestige: t => { tone(60, t, 1.6, { type: 'sawtooth', vol: .3, to: 240 }); burst(t, .6, 300, .7, 'lowpass'); arp(t + .7, [523, 659, 784, 1047, 1319, 1568, 2093], .08, { type: 'triangle', vol: .24 }); },
};
export function sfx(name) {
  if (!ctx || !set.sfx || ctx.state !== 'running') return;
  const t = ctx.currentTime;
  if (t - (last[name] ?? -1) < .045) return; // évite la bouillie quand tout casse à la fois
  last[name] = t;
  SOUNDS[name](t);
}

// Musique : boîte à musique pentatonique lente, avec basse
const SCALE = [0, 3, 5, 7, 10, 12, 15];
const ROOTS = [110, 87.31, 130.81, 98];
const PATTERN = [0, null, 3, null, 4, 2, null, null, 5, null, 3, null, 2, null, null, 1];
function schedule() {
  if (ctx.state !== 'running') { next = ctx.currentTime + .1; return; }
  while (next < ctx.currentTime + .4) {
    const root = ROOTS[Math.floor(step / 16) % ROOTS.length], n = PATTERN[(step + Math.floor(step / 64) * 3) % 16];
    if (step % 8 === 0) tone(root, next, 1.8, { type: 'triangle', vol: .5, bus: musicBus, attack: .05 });
    if (n !== null && Math.random() < .85) tone(440 * Math.pow(2, SCALE[n] / 12), next, 1.1, { vol: .32, bus: musicBus });
    if (step % 4 === 2) tone(root * 2 * 1.5, next, .5, { vol: .14, bus: musicBus, attack: .03 });
    next += .27; step++;
  }
}
function startMusic() { if (timer || !ctx) return; next = ctx.currentTime + .1; timer = setInterval(schedule, 150); }
function stopMusic() { clearInterval(timer); timer = null; }
