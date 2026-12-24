// Simulation d'équilibrage : un joueur « moyen » (5 coups/s la moitié du temps). node tools/sim.mjs [heures]
import { Game, fmt } from '../js/engine.js';
import * as D from '../js/data.js';

const hours = +process.argv[2] || 6;
let seed = 7;
const rng = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
const g = new Game(null, rng), s = g.s, dt = .1;
let last = 0, lastFloor = 1, stuck = 0;
const mark = {};
for (let i = 0; i * dt < hours * 3600; i++) {
  const t = i * dt;
  if (i % 2 === 0 && (t % 120 < 60 || g.kind === 'boss')) g.tap(0, 0);
  g.tick(dt);
  if (i % 10 === 0) {
    for (const k of D.SKILLS) g.useSkill(k.id);
    for (let n = 0; n < 60; n++) {
      // Achète le meilleur rapport dégâts / coût
      const o = [[g.pickCost(1).cost, g.d.tap * 3 / s.pick, () => g.buyPick(1)]];
      D.ROBOTS.forEach((r, j) => { if (!j || s.robots[j - 1] > 0) o.push([g.robotCost(j).cost, Math.max(r.dps * g.d.soul, g.robotDps[j] / Math.max(1, s.robots[j])), () => g.buyRobot(j, 1)]); });
      o.sort((a, b) => b[1] / b[0] - a[1] / a[0]);
      if (!o[0][2]()) break;
    }
    for (const u of D.UPS) if (g.upCost(u) < s.gold * .3) g.buyUp(u);
    g.forge(); if (s.tier >= 8) s.alloys.forEach((_, j) => g.buyAlloy(j));
    while (s.gems >= D.CHEST_COST) g.openChest();
    for (const a of D.ACHIEVEMENTS) g.claimAch(a);
  }
  if (s.runBest > lastFloor) { lastFloor = s.runBest; stuck = t; }
  if (!mark[s.stats.best] && s.stats.best % 10 === 0) { mark[s.stats.best] = 1; console.log(`étage ${s.stats.best} à ${(t / 60).toFixed(1)} min  dps ${fmt(g.d.dps)} tap ${fmt(g.d.tap)} pioche ${s.pick} t${s.tier} robots ${s.robots.join(',')}`); }
  if (g.pendingShards && t - stuck > 420) {
    const n = g.prestige();
    for (let k = 0; k < 200; k++) { const c = [...D.TALENTS].sort((a, b) => g.talentCost(a) - g.talentCost(b)); if (!c.some(x => g.buyTalent(x))) break; }
    console.log(`  >> renaissance ${s.stats.prestiges} à ${(t / 60).toFixed(0)} min (étage ${lastFloor}, +${n}, run ${((t - last) / 60).toFixed(0)} min)`);
    last = t; lastFloor = s.floor; stuck = t;
  }
}
console.log('fin : étage', s.floor, 'record', s.stats.best, 'reliques', s.stats.relics);
