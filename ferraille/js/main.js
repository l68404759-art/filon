// Démarrage de Ferraille : boucle, menus, enchaînement des parties.
import { Stage } from './stage.js';
import { FX } from './fx.js';
import { Enemies } from './enemies.js';
import { Gun } from './gun.js';
import { Match } from './match.js';
import { Input } from './input.js';
import { HUD, Menu } from './ui.js';
import { MISSIONS, ENEMIES } from './data.js';
import { save, store } from './save.js';
import * as audio from './audio.js';

const $ = id => document.getElementById(id), loader = $('load');
const progress = (k, t) => { loader.classList.remove('off'); loader.querySelector('i').style.width = k + '%'; if (t) loader.querySelector('span').textContent = t; };
let match = null, paused = false, view = 'accueil', shown = null, last = performance.now(), clock = 0, stage, core, menu, busy = false;

function dispose() { if (match) { match.ended = true; match.end(); match = null; } core.input.stop(); $('play').hidden = true; }

async function play(cfg) {
  if (busy) return; busy = true;
  try {
    dispose(); menu.hide(); showcase(null); clearIdle(); progress(30, 'Préparation de la carte'); await stage.setMap(cfg.map);
    // Compile les ombrages avant le premier combat pour éviter les saccades
    progress(75, 'Réveil des robots'); const warm = Object.keys(ENEMIES).map(k => { const o = stage.enemies[k]; o.position.set(0, -50, 0); stage.scene.add(o); return o; }); for (const id of save.load) core.gun.model(id).o.visible = true;
    core.gun.root.visible = true; stage.r.compile(stage.scene, stage.cam); stage.r.compile(stage.gun, stage.gunCam); warm.forEach(o => stage.scene.remove(o));
    match = new Match(core, cfg); match.onEnd = r => finish(r, cfg); match.onPerks = list => { core.input.stop(); menu.perks(list, match.perks, id => { match.givePerk(id); resume(); }); paused = true; };
    core.hud.clear(); $('play').hidden = false; resume(); progress(100); setTimeout(() => loader.classList.add('off'), 120);
    if (stage.portrait && core.input.touch) menu.toast('Tourne ton téléphone : c\'est bien plus confortable');
  } catch (e) { console.error(e); dispose(); loader.classList.add('off'); menu.show('accueil'); menu.toast('Chargement impossible. Vérifie ta connexion, puis réessaie.'); } finally { busy = false; last = performance.now(); }
}
function resume() { paused = false; core.input.start(); if (!core.input.touch) core.input.lock(); last = performance.now(); }
function pause() {
  if (!match || paused || match.over) return; paused = true; core.input.stop(); audio.pause();
  menu.box('<h2>Pause</h2>', [{ t: 'Reprendre', hot: true, f: () => { audio.unlock(); resume(); } }, { t: 'Recommencer', f: () => play(match.cfg) }, { t: 'Quitter', f: () => { bank(match.st.credits); if (!match.mission) record(match.cfg.map, match.wave); home(); } }]);
}
function bank(n) { save.credits += Math.round(n); store(); }
function record(map, wave) { const better = wave > (save.best[map] || 0); if (better) save.best[map] = wave; store(); return better; }
function finish(r, cfg) {
  paused = true; core.input.stop(); save.kills += r.kills; if (cfg.mission) { if (r.win) save.stars[cfg.i] = Math.max(save.stars[cfg.i] || 0, r.stars); } else r.record = record(cfg.map, r.wave); bank(r.credits);
  const next = cfg.i + 1, acts = [{ t: 'Menu', f: home }, { t: 'Rejouer', f: () => play(cfg) }]; if (r.win && next < MISSIONS.length) acts.push({ t: 'Suivante', hot: true, f: () => play({ map: MISSIONS[next].map, mission: MISSIONS[next], i: next }) }); else acts[1].hot = true; menu.result(r, acts);
}
function home() { dispose(); paused = false; menu.show('accueil'); }

// ---------- Décors des menus ----------
let idle = null;
function clearIdle() { if (idle) { core.enemies.clear(); idle = null; } }
function showcase(id) { // arme seule sur fond de carte, dans l'Arsenal
  if (shown) { shown.o.visible = false; shown.o.rotation.set(0, 0, 0); shown = null; } core.gun.root.visible = false; if (!id) return;
  const m = core.gun.model(id); for (const q of Object.values(core.gun.models)) q.o.visible = false; core.gun.reset.call({ m }); m.o.visible = true; m.handR.visible = m.handL.o.visible = false; core.gun.root.visible = true; core.gun.muzzle.visible = false; stage.gFlash.intensity = 0; shown = m;
}
function scene(page, wid) { view = page; showcase(page === 'armes' ? wid : null); }
function menuFrame(dt) {
  clock += dt; const c = stage.cam, a = clock * .05; stage.setZoom(1);
  if (!idle) { idle = { pl: { x: 0, y: 0, z: 0, vx: 0, vz: 0, dead: true }, phys: stage.level.phys, time: 0, shake: 0, farSpawn: () => [0, 10], pan: () => 0 }; const [x, z] = stage.level.data.start; idle.foe = core.enemies.spawn(idle, 'rodeur', x, z - 6, 0); }
  // Un Rôdeur fait les cent pas devant la caméra
  const [x, z] = stage.level.data.start, e = idle.foe, ph = Math.sin(clock * .35) * 1.3; idle.time = clock; e.vx = 0; e.sees = true; idle.pl.x = c.position.x; idle.pl.z = c.position.z; idle.pl.y = c.position.y - 1.3; const nx = x + (stage.portrait ? 0 : .9) + ph; const sp = Math.abs(nx - e.x) / Math.max(dt, .001); e.x = nx; e.z = z - 5; e.y = 0; e.yaw = Math.atan2(-(c.position.x - e.x), -(c.position.z - e.z)) + .25; core.enemies.pose(idle, e, dt, Math.min(2.7, sp), 4);
  c.position.set(x + Math.sin(a) * .7, 1.45, z - 1.6); c.rotation.set(-.02 + (stage.portrait ? -.14 : 0), Math.sin(a * 1.3) * .08 + (stage.portrait ? 0 : .06), 0); core.fx.shadows([[e.x, 0, e.z, .6]]); core.fx.update(dt, c.position, stage.r.domElement.height, c.fov);
  if (shown) { const r = core.gun.root, p = stage.portrait; r.rotation.set(.1 + Math.sin(clock * .8) * .05, 0, 0); const len = Math.max(.3, shown.muzzle.length()); shown.o.rotation.y = -Math.PI / 2 + Math.sin(clock * .5) * .75; shown.o.position.set(0, 0, 0); r.position.set(p ? 0 : -.2 * len / .7, p ? .14 : .02, -(p ? 1.75 : 1.25) * len / .7); }
}

function frame(now) {
  requestAnimationFrame(frame); const raw = (now - last) / 1000; last = now; const dt = Math.min(.05, Math.max(.001, raw)); // jamais nul : les vitesses divisent par dt
  if (!stage.level || busy) return;
  if (match) { if (!paused) { stage.adapt(raw); match.update(dt); core.hud.update(match, dt); if (core.input.take('pause')) pause(); } stage.render(core.gun.root.visible); } else { menuFrame(dt); stage.render(!!shown); }
}

async function boot() {
  stage = new Stage($('c')); stage.quality = save.set.quality; stage.resize(); progress(12, 'Chargement'); audio.configure(save.set);
  const input = new Input(document.body, $('stick')), fx = new FX(stage.scene), hud = new HUD(input), enemies = new Enemies(stage, fx); core = { stage, fx, enemies, hud, input, save };
  await stage.loadCommon(); progress(55); core.gun = new Gun(stage); core.gun.root.visible = false; await stage.setMap(Object.keys(save.stars).length ? MISSIONS[Math.min(MISSIONS.length - 1, Object.keys(save.stars).length)].map : 'depot'); progress(100);
  menu = new Menu({ play, scene, quality: () => { stage.quality = save.set.quality; stage.scale = 1; stage.resize(); } }); menu.show('accueil'); setTimeout(() => loader.classList.add('off'), 150);
  last = performance.now(); requestAnimationFrame(frame);
  if (location.hostname === 'localhost') window.ferraille = { core, get match() { return match; }, play, menu, pause, home, save }; // accès pour les tests
}

addEventListener('resize', () => stage?.resize()); addEventListener('orientationchange', () => setTimeout(() => stage?.resize(), 350));
for (const e of ['touchend', 'click', 'keydown']) addEventListener(e, () => { if (!paused) audio.unlock(); }, { passive: true });
document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(); audio.pause(); store(); } else if (!match) audio.unlock(); });
document.addEventListener('gesturestart', e => e.preventDefault()); document.addEventListener('dblclick', e => e.preventDefault());
if ('serviceWorker' in navigator) navigator.serviceWorker.register('../sw.js').catch(() => {});
boot().catch(e => { console.error(e); loader.querySelector('span').textContent = 'Impossible de lancer la 3D. Ferme l\'app, puis rouvre-la.'; });
