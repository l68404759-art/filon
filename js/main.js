// Démarrage : relie moteur, scène, interface, son et sauvegarde.
import { Game } from './engine.js';
import { Scene } from './render.js';
import { UI } from './ui.js';
import { fmt } from './engine.js';
import * as D from './data.js';
import * as audio from './audio.js';

const KEY = 'filon-save';
const AWAY = 60; // secondes d'absence avant de parler de gains hors ligne

let saved = null;
try { saved = JSON.parse(localStorage.getItem(KEY)); } catch { /* sauvegarde illisible : nouvelle partie */ }

const game = new Game(saved);
const canvas = document.getElementById('scene');
const scene = new Scene(canvas, game);
let frozen = false; // bloque la sauvegarde pendant un effacement ou une restauration

function save() {
  if (frozen) return;
  game.s.last = Date.now();
  try { localStorage.setItem(KEY, JSON.stringify(game.s)); } catch { /* stockage plein ou navigation privée */ }
}
const reload = data => {
  frozen = true;
  try { if (data) localStorage.setItem(KEY, data); else localStorage.removeItem(KEY); } finally { location.reload(); }
};

function layout() {
  const box = canvas.getBoundingClientRect(), h = box.height;
  const top = document.querySelector('.stage').getBoundingClientRect().bottom - box.top + 6;
  const tabs = document.getElementById('tabs').offsetHeight, panel = document.getElementById('panel').offsetHeight;
  scene.resize(box.width, h, top, h - tabs - (ui.open ? panel : 0) - 66);
  for (const [k, id] of [['goldAt', 'gold-ico'], ['gemAt', 'gem-ico']]) {
    const r = document.getElementById(id).getBoundingClientRect();
    scene[k] = [r.left - box.left + r.width / 2, r.top - box.top + r.height / 2];
  }
}

let ui = { open: true };
ui = new UI(game, scene, {
  save, layout: () => layout(),
  export: () => { save(); return 'FILON1:' + btoa(JSON.stringify(game.s)); },
  import: code => {
    try {
      const m = code.trim().match(/^FILON1:([\w+/=]+)$/), data = m && JSON.parse(atob(m[1]));
      if (!data || typeof data !== 'object' || !data.stats) return false;
      reload(JSON.stringify(data));
      return true;
    } catch { return false; }
  },
  wipe: () => reload(null),
});

// ---------- Événements du moteur ----------
game.on('hit', e => { scene.onHit(e); audio.sfx(e.crit ? 'crit' : 'hit'); });
game.on('spawn', e => { scene.onSpawn(e); if (e.kind === 'boss') audio.sfx('boss'); });
game.on('break', e => {
  scene.onBreak(e);
  ui.bumpGold();
  audio.sfx(e.kind === 'boss' ? 'bossWin' : e.kind === 'golden' ? 'golden' : e.gems ? 'gem' : 'break');
  if (e.gems) ui.toast(`+${e.gems} gemmes`);
  if (e.relic) setTimeout(() => { ui.relic(e.relic); audio.sfx('relic'); if (ui.tab === 'relics') ui.rebuild(); }, 700);
});
game.on('floor', ({ floor, prev }) => {
  scene.onFloor();
  if (floor < prev) return;
  const biome = D.BIOMES[Math.floor((floor - 1) / D.FLOORS_PER_BIOME) % D.BIOMES.length];
  if (floor % D.FLOORS_PER_BIOME === 1) ui.toast(`Nouvelle zone : ${biome.name}`);
  const k = floor === game.s.stats.best && D.SKILLS.find(o => o.floor === floor);
  if (k) ui.toast(`Pouvoir débloqué : ${k.name}`);
});
game.on('bossFail', () => { audio.sfx('fail'); ui.toast('Trop tard ! Renforce-toi et retente'); });
game.on('skill', ({ id }) => { scene.onSkill(id); audio.sfx(id === 'tnt' ? 'tnt' : 'skill'); });
game.on('bat', () => scene.spawnBat());
game.on('prestige', ({ gain }) => { scene.flash = 1; scene.onFloor(); audio.sfx('prestige'); ui.toast(`Renaissance : +${fmt(gain)} éclats`); });

// ---------- Toucher ----------
canvas.addEventListener('pointerdown', e => {
  e.preventDefault();
  const r = canvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
  const bat = scene.hitBat(x, y);
  if (!bat) return game.tap(x, y);
  const got = game.catchBat();
  scene.coins(bat[0], bat[1], 14);
  audio.sfx('golden');
  ui.toast(got.gems ? `Chauve-souris dorée : +${got.gems} gemmes` : `Chauve-souris dorée : +${fmt(got.gold)} or`);
});
// Sur iOS, « touchend » et « click » comptent comme gestes pour lancer le son, pas « pointerdown »
for (const ev of ['touchend', 'click', 'keydown']) window.addEventListener(ev, audio.unlock, { passive: true });
document.addEventListener('gesturestart', e => e.preventDefault());
document.addEventListener('contextmenu', e => { if (e.target.tagName !== 'TEXTAREA') e.preventDefault(); });
document.addEventListener('dblclick', e => e.preventDefault());

// ---------- Absence et retour ----------
function comeBack() {
  const sec = (Date.now() - game.s.last) / 1000;
  game.s.last = Date.now();
  if (sec > AWAY) {
    const gold = game.offline(sec);
    if (gold > 0) ui.offline(gold, Math.min(sec, game.d.offCap));
  }
  game.rollDaily();
  if (game.loginReady() && !loginAsked) { loginAsked = true; ui.login(); }
  if (ui.tab === 'goals') ui.rebuild();
}
let loginAsked = false;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { save(); audio.pause(); } else { last = performance.now(); loginAsked = false; comeBack(); audio.unlock(); }
});
window.addEventListener('pagehide', save);
window.addEventListener('resize', () => layout());
window.addEventListener('orientationchange', () => setTimeout(layout, 300));

// ---------- Boucle ----------
let last = performance.now();
function frame(now) {
  const dt = Math.min(.1, Math.max(0, (now - last) / 1000));
  last = now;
  // Une fenêtre ouverte met la partie en pause : un boss ne file pas pendant la lecture
  if (!ui.shown) game.tick(dt);
  scene.draw(dt);
  ui.hud();
  requestAnimationFrame(frame);
}

audio.configure(game.s.set);
layout();
const ios = /iPhone|iPad|iPod/.test(navigator.userAgent), standalone = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
if (ios && !standalone && !game.s.seenInstall) { game.s.seenInstall = true; ui.install(); }
if (saved) comeBack(); else { game.rollDaily(); game.s.last = Date.now(); loginAsked = true; }
setInterval(() => ui.refresh(), 200);
setInterval(save, 5000);
requestAnimationFrame(frame);

navigator.storage?.persist?.().catch(() => {});
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
if (location.hostname === 'localhost') window.filon = { game, scene, ui, save }; // accès pour les tests
