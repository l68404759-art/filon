// Logique du jeu, sans DOM : testable et simulable avec Node.
import * as D from './data.js';

const SAVE_VERSION = 1;
const RESPAWN = .16;
const MIN_LIFE = .14; // un rocher reste visible au moins ce temps, même pulvérisé d'un coup
const COMBO_WINDOW = 1.3;

export const isBoss = f => f % D.BOSS_EVERY === 0;
export const biomeOf = f => Math.floor((f - 1) / D.FLOORS_PER_BIOME) % D.BIOMES.length;
export const blockHp = f => 10 * Math.pow(1.6, f - 1) * (isBoss(f) ? (f % D.FLOORS_PER_BIOME === 0 ? 10 : 7) : 1);
export const blockGold = f => 1.1 * Math.pow(1.5, f - 1) * (isBoss(f) ? 8 : 1);
export const shardsFor = f => (f < D.PRESTIGE_FLOOR ? 0 : Math.floor(5 * Math.pow(1.05, f - D.PRESTIGE_FLOOR) + (f - D.PRESTIGE_FLOOR) / 3));
/** Palier de puissance : ×2 aux niveaux 10, 25, 50 puis tous les 25. */
export const milestone = l => (l < 10 ? 0 : l < 25 ? 1 : 1 + Math.floor(l / 25));
export const nextMilestone = l => (l < 10 ? 10 : (Math.floor(l / 25) + 1) * 25);
export const dayKey = (t = Date.now()) => { const d = new Date(t); return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); };

const SUFFIX = ['', 'K', 'M', 'Md', 'Bn', 'Bd', 'Tn', 'Td'];
export function fmt(n) {
  if (!Number.isFinite(n)) return '∞';
  if (n < 1000) return String(n < 10 && n % 1 ? Math.floor(n * 10) / 10 : Math.floor(n)).replace('.', ',');
  let e = Math.floor(Math.log10(n) / 3);
  let m = n / Math.pow(1000, e);
  if (m >= 999.95) { m /= 1000; e++; }
  const k = e - SUFFIX.length;
  const s = k < 0 ? SUFFIX[e] : String.fromCharCode(97 + Math.floor(k / 26), 97 + k % 26);
  return (m < 10 ? m.toFixed(2) : m < 100 ? m.toFixed(1) : m.toFixed(0)).replace('.', ',') + ' ' + s;
}

export function freshState() {
  return {
    v: SAVE_VERSION, gold: 0, gems: 0, shards: 0, shardsTotal: 0,
    ores: D.BIOMES.map(() => 0), alloys: D.BIOMES.map(() => 0),
    floor: 1, idx: 0, runBest: 1, farm: false,
    pick: 1, tier: 0, ups: {}, robots: D.ROBOTS.map(() => 0),
    relics: {}, pity: 0, talents: {}, cds: {}, active: {},
    stats: { taps: 0, blocks: 0, best: 1, bosses: 0, crits: 0, botsBought: 0, golden: 0, bats: 0, skills: 0, ores: 0, relics: 0, prestiges: 0, goldAll: 0, time: 0 },
    ach: {}, daily: { day: 0, base: {}, list: [], done: [] }, login: { day: 0, n: 0 },
    set: { sfx: true, music: true, shake: true }, last: Date.now(), seenInstall: false,
  };
}

/** Fusionne une sauvegarde dans un état neuf en ne gardant que les valeurs du bon type. */
function merge(base, src) {
  if (!src || typeof src !== 'object') return base;
  for (const k of Object.keys(base)) {
    const b = base[k], s = src[k];
    if (Array.isArray(b)) {
      if (Array.isArray(s)) base[k] = b.length ? b.map((d, i) => (Number.isFinite(s[i]) ? s[i] : d)) : s.filter(Number.isFinite);
    } else if (b && typeof b === 'object') {
      if (s && typeof s === 'object') {
        if (Object.keys(b).length) merge(b, s);
        else for (const [kk, vv] of Object.entries(s)) if (/^\w+$/.test(kk) && Number.isFinite(vv)) b[kk] = vv;
      }
    } else if (typeof s === typeof b && (typeof s !== 'number' || Number.isFinite(s))) base[k] = s;
  }
  return base;
}

export class Game {
  constructor(save, rng = Math.random) {
    this.rng = rng;
    this.listeners = {};
    this.s = merge(freshState(), save);
    const s = this.s;
    s.floor = Math.max(1, Math.floor(s.floor));
    s.tier = Math.min(D.PICKS.length - 1, Math.max(0, Math.floor(s.tier)));
    s.daily.list = s.daily.list.filter(i => D.MISSIONS[i]);
    this.combo = 0; this.comboT = 0; this.autoTap = 0;
    this.batT = 45; this.respawn = 0;
    this.derive();
    this.spawn();
  }

  on(ev, fn) { (this.listeners[ev] ||= []).push(fn); }
  emit(ev, data) { for (const fn of this.listeners[ev] || []) fn(data); }

  // ---------- Statistiques dérivées ----------
  /** Recalcule tous les bonus. À appeler après chaque achat. */
  derive() {
    const s = this.s, T = id => s.talents[id] || 0, U = id => s.ups[id] || 0;
    const b = { tap: 1, bot: 1, gold: 1, critC: 0, critD: 0, bossT: 0, bossD: 1, cd: 0, dur: 0, off: 0, ore: 0, gem: 0, golden: 0 };
    const multiplicative = new Set(['tap', 'bot', 'gold', 'bossD']);
    const add = (k, v) => { if (multiplicative.has(k)) b[k] *= 1 + v; else b[k] += v; };
    for (const r of D.RELICS) {
      const l = s.relics[r.id] || 0;
      if (l) for (const [k, v] of Object.entries(r.fx)) add(k, v * l);
    }
    D.ALLOYS.forEach((a, i) => { if (s.alloys[i]) add(a.key, a.v * s.alloys[i]); });
    const soul = 1 + s.shardsTotal * .1;
    const cost = 1 - T('deal') * .04;
    const dps = s.robots.map((l, i) => D.ROBOTS[i].dps * l * Math.pow(2, milestone(l)));
    const botMult = b.bot * soul * Math.pow(1.6, T('gears')) * (1 + U('bot') * .15) * Math.pow(1.3, s.tier);
    this.robotDps = dps.map(d => d * botMult);
    const total = this.robotDps.reduce((a, c) => a + c, 0);
    this.d = {
      cost, soul, dps: total,
      tap: s.pick * Math.pow(2, milestone(s.pick)) * Math.pow(2.2, s.tier) * b.tap * soul * Math.pow(1.6, T('force')) + total * (.02 + U('echo') * .01),
      gold: b.gold * Math.pow(1.5, T('greed')) * (1 + U('gold') * .15),
      critC: Math.min(.8, .04 + U('critC') * .01 + T('luck') * .02 + b.critC),
      critD: 3 + U('critD') * .25 + b.critD,
      bossTime: 30 + T('time') * 3 + b.bossT, bossD: b.bossD,
      cd: Math.max(.3, 1 - T('focus') * .05 - b.cd), dur: 1 + b.dur,
      offRate: (.5 + T('sleep') * .1) * (1 + b.off), offCap: (8 + T('sleep') * 2) * 3600,
      ore: 1 + b.ore, gem: 1 + b.gem, golden: .03 + T('vein') * .01 + b.golden,
      comboMax: 50 + U('combo') * 10,
    };
  }
  get dpsNow() { return this.d.dps * (this.s.active.over > 0 ? 3 : 1); }
  get comboMult() { return 1 + this.combo * .01; }
  get goldMult() { return this.d.gold * (this.s.active.midas > 0 ? 4 : 1); }

  // ---------- Rochers ----------
  spawn() {
    const f = this.s.floor, r = this.rng();
    this.kind = isBoss(f) ? 'boss' : r < this.d.golden ? 'golden' : r < this.d.golden + .012 ? 'geode' : 'rock';
    this.hpMax = blockHp(f);
    this.hp = this.hpMax;
    if (this.kind === 'boss') this.bossT = this.d.bossTime;
    this.respawn = 0; this.age = 0;
    this.emit('spawn', { kind: this.kind });
  }

  tap(x, y, auto = false) {
    const s = this.s;
    if (!auto) {
      s.stats.taps++;
      this.combo = Math.min(this.d.comboMax, this.combo + 1);
      this.comboT = COMBO_WINDOW;
    }
    if (this.respawn > 0) return;
    const crit = this.rng() < this.d.critC;
    if (crit) s.stats.crits++;
    const dmg = this.d.tap * this.comboMult * (crit ? this.d.critD : 1) * (this.kind === 'boss' ? this.d.bossD : 1);
    this.emit('hit', { dmg, crit, x, y, auto });
    this.damage(dmg);
  }

  damage(n) {
    if (this.respawn > 0) return;
    this.hp -= n;
    if (this.hp > 0) return;
    this.hp = 0;
    if (this.age >= MIN_LIFE) this.breakBlock(); // sinon, tick() s'en charge
  }

  breakBlock() {
    const s = this.s, st = s.stats, f = s.floor, boss = this.kind === 'boss';
    const gold = blockGold(f) * this.goldMult * (this.kind === 'golden' ? 10 : 1);
    this.addGold(gold);
    st.blocks++;
    if (this.kind === 'golden') st.golden++;
    const biome = biomeOf(f);
    const ore = Math.max(1, Math.round((1 + this.rng() * 2) * (boss ? 6 : 1) * this.d.ore));
    s.ores[biome] += ore; st.ores += ore;
    let gems = this.kind === 'geode' ? 2 : 0;
    let relic = null;
    if (boss) {
      st.bosses++;
      const first = f >= st.best;
      if (first) gems += 3;
      if (first && f % D.FLOORS_PER_BIOME === 0 || this.rng() < .03) relic = this.grantRelic(this.rollRarity());
    }
    gems = Math.round(gems * this.d.gem);
    s.gems += gems;
    this.respawn = boss ? .7 : RESPAWN;
    this.emit('break', { kind: this.kind, gold, ore, biome, gems, relic });
    if (!s.farm && (boss || ++s.idx >= D.BLOCKS_PER_FLOOR)) this.goFloor(f + 1);
  }

  goFloor(f) {
    const s = this.s, prev = s.floor;
    s.floor = f; s.idx = 0;
    s.runBest = Math.max(s.runBest, f);
    s.stats.best = Math.max(s.stats.best, f);
    this.emit('floor', { floor: f, prev });
  }

  failBoss() {
    this.s.farm = true;
    this.emit('bossFail', {});
    this.goFloor(this.s.floor - 1);
    this.respawn = .5;
  }
  challenge() {
    if (!this.s.farm) return;
    this.s.farm = false;
    this.goFloor(this.s.floor + 1);
    this.spawn();
  }

  addGold(n) { this.s.gold += n; this.s.stats.goldAll += n; }

  // ---------- Boucle ----------
  tick(dt) {
    const s = this.s;
    s.stats.time += dt;
    if (this.comboT > 0 && (this.comboT -= dt) <= 0) this.combo = 0;
    for (const k of D.SKILLS) {
      if (s.active[k.id] > 0) s.active[k.id] = Math.max(0, s.active[k.id] - dt);
      if (s.cds[k.id] > 0) s.cds[k.id] = Math.max(0, s.cds[k.id] - dt);
    }
    if ((this.batT -= dt) <= 0) { this.batT = 70 + this.rng() * 80; this.emit('bat', {}); }

    if (this.respawn > 0) { if ((this.respawn -= dt) <= 0) this.spawn(); return; }
    this.age += dt;
    if (this.hp <= 0) { if (this.age >= MIN_LIFE) this.breakBlock(); return; }
    if (s.active.frenzy > 0) {
      this.autoTap += dt * 12;
      while (this.autoTap >= 1) { this.autoTap--; this.tap(null, null, true); }
      if (this.respawn > 0) return;
    }
    if (this.dpsNow > 0) this.damage(this.dpsNow * (this.kind === 'boss' ? this.d.bossD : 1) * dt);
    if (this.respawn > 0) return;
    if (this.kind === 'boss' && (this.bossT -= dt) <= 0) return this.failBoss();
    // Les robots suffisent à battre le boss : on y retourne sans attendre le joueur
    if (s.farm && this.d.dps * this.d.bossD * this.d.bossTime * .95 > blockHp(s.floor + 1)) this.challenge();
  }

  /** Or gagné par les robots pendant `sec` secondes d'absence. */
  offline(sec) {
    const t = Math.min(Math.max(0, sec), this.d.offCap);
    if (!t || !this.d.dps) return 0;
    const f = isBoss(this.s.floor) ? Math.max(1, this.s.floor - 1) : this.s.floor;
    return blockGold(f) * this.d.gold * t / (blockHp(f) / this.d.dps + RESPAWN + MIN_LIFE) * this.d.offRate;
  }

  // ---------- Achats ----------
  /** Coût de `n` niveaux d'une suite géométrique, ou du maximum abordable si n = 'max'. */
  bulk(base, g, lvl, n) {
    const first = base * Math.pow(g, lvl) * this.d.cost;
    if (n === 'max') n = Math.max(1, Math.floor(Math.log(this.s.gold * (g - 1) / first + 1) / Math.log(g) + 1e-9));
    return { n, cost: Math.ceil(first * (Math.pow(g, n) - 1) / (g - 1)) };
  }
  pickCost(n = 1) { return this.bulk(5, 1.08, this.s.pick - 1, n); }
  robotCost(i, n = 1) { return this.bulk(D.ROBOTS[i].cost, 1.08, this.s.robots[i], n); }
  upCost(u) { return this.bulk(u.cost, u.g, this.s.ups[u.id] || 0, 1).cost; }
  pay(cost) {
    if (!(this.s.gold >= cost)) return false;
    this.s.gold -= cost;
    return true;
  }
  bought() { this.derive(); this.emit('buy', {}); return true; }

  buyPick(n) { const c = this.pickCost(n); if (!this.pay(c.cost)) return false; this.s.pick += c.n; return this.bought(); }
  buyRobot(i, n) {
    const c = this.robotCost(i, n);
    if (!this.pay(c.cost)) return false;
    this.s.robots[i] += c.n; this.s.stats.botsBought += c.n;
    return this.bought();
  }
  buyUp(u) {
    const l = this.s.ups[u.id] || 0;
    if (l >= u.max || !this.pay(this.upCost(u))) return false;
    this.s.ups[u.id] = l + 1;
    return this.bought();
  }

  /** Minerais requis pour la prochaine pioche, ou null si tout est forgé. */
  forgeCost() {
    const t = this.s.tier;
    if (t >= D.PICKS.length - 1) return null;
    const need = [{ i: t, n: 35 + t * 6 }];
    if (t > 0) need.push({ i: t - 1, n: 25 + t * 4 });
    return need;
  }
  canForge() { const c = this.forgeCost(); return !!c && c.every(o => this.s.ores[o.i] >= o.n); }
  forge() {
    if (!this.canForge()) return false;
    for (const o of this.forgeCost()) this.s.ores[o.i] -= o.n;
    this.s.tier++;
    return this.bought();
  }
  alloyCost(i) { return Math.ceil(40 * Math.pow(1.22, this.s.alloys[i])); }
  buyAlloy(i) {
    const c = this.alloyCost(i);
    if (this.s.ores[i] < c) return false;
    this.s.ores[i] -= c; this.s.alloys[i]++;
    return this.bought();
  }

  // ---------- Pouvoirs ----------
  skillUnlocked(k) { return this.s.stats.best >= k.floor; }
  useSkill(id) {
    const s = this.s, k = D.SKILLS.find(o => o.id === id);
    if (!k || !this.skillUnlocked(k) || s.cds[id] > 0) return false;
    s.cds[id] = k.cd * this.d.cd;
    if (k.dur) s.active[id] = k.dur * this.d.dur;
    s.stats.skills++;
    this.emit('skill', { id });
    if (id === 'tnt') this.damage((this.dpsNow * 25 + this.d.tap * 40) * (this.kind === 'boss' ? this.d.bossD : 1));
    return true;
  }
  catchBat() {
    const s = this.s;
    s.stats.bats++;
    if (this.rng() < .3) { s.gems += 3; return { gems: 3 }; }
    const f = Math.max(1, s.floor - (isBoss(s.floor) ? 1 : 0));
    const gold = blockGold(f) * this.goldMult * 40;
    this.addGold(gold);
    return { gold };
  }

  // ---------- Reliques ----------
  rollRarity(min = 0) {
    const pool = D.RARITY.map((r, i) => (i >= min ? r.odds : 0));
    let x = this.rng() * pool.reduce((a, b) => a + b, 0);
    for (let i = 0; i < pool.length; i++) if (pool[i] && (x -= pool[i]) < 0) return i;
    return min;
  }
  grantRelic(rarity) {
    const s = this.s, pool = D.RELICS.filter(r => r.r === rarity);
    const relic = pool[Math.floor(this.rng() * pool.length)];
    const l = s.relics[relic.id] || 0;
    s.stats.relics++;
    if (l >= D.RELIC_MAX) { s.gems += 15; return { relic, level: l, refund: 15 }; }
    s.relics[relic.id] = l + 1;
    this.derive();
    return { relic, level: l + 1, refund: 0 };
  }
  openChest() {
    const s = this.s;
    if (s.gems < D.CHEST_COST) return null;
    s.gems -= D.CHEST_COST;
    const r = this.rollRarity(++s.pity >= D.PITY ? 2 : 0);
    if (r >= 2) s.pity = 0;
    return this.grantRelic(r);
  }

  // ---------- Renaissance ----------
  get pendingShards() { return shardsFor(this.s.runBest); }
  talentCost(t) { return Math.ceil(t.cost * Math.pow(t.g, this.s.talents[t.id] || 0)); }
  buyTalent(t) {
    const s = this.s, l = s.talents[t.id] || 0, c = this.talentCost(t);
    if (l >= t.max || s.shards < c) return false;
    s.shards -= c; s.talents[t.id] = l + 1;
    return this.bought();
  }
  prestige() {
    const s = this.s, gain = this.pendingShards;
    if (!gain) return 0;
    s.shards += gain; s.shardsTotal += gain; s.stats.prestiges++;
    const start = 1 + (s.talents.start || 0) * 5;
    Object.assign(s, { floor: start, runBest: start, idx: 0, farm: false, pick: 1, ups: {}, robots: D.ROBOTS.map(() => 0), active: {}, cds: {} });
    s.gold = start > 1 ? blockGold(start - 1) * 60 : 0; // pécule pour suivre le départ avancé
    this.combo = 0;
    this.derive();
    this.spawn();
    this.emit('prestige', { gain });
    return gain;
  }

  // ---------- Succès, missions, connexion ----------
  achInfo(a) {
    const tier = this.s.ach[a.id] || 0, goal = a.tiers[tier], have = this.s.stats[a.id];
    return { tier, goal, have, done: goal !== undefined && have >= goal, gems: 5 * (tier + 1) };
  }
  claimAch(a) {
    const i = this.achInfo(a);
    if (!i.done) return 0;
    this.s.ach[a.id] = i.tier + 1; this.s.gems += i.gems;
    return i.gems;
  }
  /** Tire trois missions au premier passage de la journée. */
  rollDaily(day = dayKey()) {
    const d = this.s.daily;
    if (d.day === day) return;
    const idx = D.MISSIONS.map((_, i) => i);
    for (let i = idx.length - 1; i > 0; i--) { const j = Math.floor(this.rng() * (i + 1)); [idx[i], idx[j]] = [idx[j], idx[i]]; }
    this.s.daily = { day, base: { ...this.s.stats }, list: idx.slice(0, 3), done: [] };
  }
  missionInfo(i) {
    const m = D.MISSIONS[i], d = this.s.daily;
    const have = Math.min(m.n, this.s.stats[m.id] - (d.base[m.id] || 0));
    return { m, have, claimed: d.done.includes(i), done: have >= m.n };
  }
  claimMission(i) {
    const n = this.missionInfo(i);
    if (!this.s.daily.list.includes(i) || !n.done || n.claimed) return 0;
    this.s.daily.done.push(i); this.s.gems += n.m.gems;
    return n.m.gems;
  }
  loginReady(day = dayKey()) { return this.s.login.day < day; }
  claimLogin(day = dayKey()) {
    if (!this.loginReady(day)) return 0;
    const g = D.LOGIN[this.s.login.n % 7];
    this.s.login = { day, n: this.s.login.n + 1 };
    this.s.gems += g;
    return g;
  }
}
