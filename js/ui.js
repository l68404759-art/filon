// Interface HTML : bandeau, panneaux, fenêtres.
import * as D from './data.js';
import { fmt, isBoss, biomeOf, milestone, nextMilestone, blockHp } from './engine.js';
import { icon } from './art.js';
import { svg } from './icons.js';
import { sfx, configure } from './audio.js';

const $ = id => document.getElementById(id);
const img = (type, i) => `<img alt="" src="${icon(type, i)}">`;
/** N'écrit dans le DOM que si la valeur a changé. */
const put = (el, html) => { if (el && el._h !== html) { el._h = html; el.innerHTML = html; } };
const cls = (el, c, on) => { if (el && el.classList.contains(c) !== !!on) el.classList.toggle(c, !!on); };
const scaleX = (el, k) => { el.style.transform = `scaleX(${Math.max(0, Math.min(1, k)).toFixed(3)})`; };
const price = (n, ic = 'coin') => `<span>${svg(ic)}${fmt(n)}</span>`;
const duration = s => { const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60); return h ? `${h} h ${String(m).padStart(2, '0')}` : `${m} min`; };

const TABS = [
  { id: 'pick', icon: 'pick', label: 'Pioche', title: 'Atelier' },
  { id: 'bots', icon: 'bot', label: 'Robots', title: 'Robots mineurs' },
  { id: 'relics', icon: 'relic', label: 'Reliques', title: 'Reliques' },
  { id: 'core', icon: 'core', label: 'Noyau', title: 'Le Noyau' },
  { id: 'goals', icon: 'flag', label: 'Objectifs', title: 'Objectifs' },
];

export class UI {
  constructor(game, scene, hooks) {
    Object.assign(this, { game, scene, hooks });
    this.app = $('app'); this.body = $('panel-body'); this.head = $('panel-head');
    this.tab = 'pick'; this.open = true; this.qty = 1; this.updaters = []; this.queue = []; this.shown = null;
    $('btn-settings').innerHTML = svg('gear');
    $('gold-ico').innerHTML = svg('coin'); $('gem-ico').innerHTML = svg('gem');
    $('pips').innerHTML = '<i></i>'.repeat(D.BLOCKS_PER_FLOOR);
    $('tabs').innerHTML = TABS.map(t => `<button data-tab="${t.id}">${svg(t.icon)}${t.label}<i class="dot" hidden></i></button>`).join('');
    $('skills').innerHTML = D.SKILLS.map(k => `<button class="skill" data-skill="${k.id}" aria-label="${k.name}">${svg(k.icon)}<i class="veil"></i><em></em></button>`).join('');
    this.skillEls = [...$('skills').children].map(el => ({ el, veil: el.querySelector('.veil'), em: el.querySelector('em') }));
    this.pips = [...$('pips').children];
    this.tabEls = [...$('tabs').children];
    this.bind();
    this.showTab('pick', true);
  }

  // ---------- Entrées ----------
  bind() {
    $('tabs').addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (b) { sfx('tab'); this.showTab(b.dataset.tab); } });
    $('skills').addEventListener('click', e => {
      const b = e.target.closest('[data-skill]'); if (!b) return;
      const k = D.SKILLS.find(o => o.id === b.dataset.skill);
      if (!this.game.skillUnlocked(k)) this.toast(`${k.name} : se débloque à l'étage ${k.floor}`);
      else if (!this.game.useSkill(k.id) && !(this.game.s.active[k.id] > 0)) sfx('deny');
    });
    $('challenge').addEventListener('click', () => this.game.challenge());
    $('btn-settings').addEventListener('click', () => { sfx('tab'); this.settings(); });
    $('btn-gems').addEventListener('click', () => { sfx('tab'); this.showTab('relics', true); });
    this.head.addEventListener('click', e => { const b = e.target.closest('[data-qty]'); if (b) { this.qty = b.dataset.qty === 'max' ? 'max' : +b.dataset.qty; sfx('tab'); this.renderHead(); this.refresh(); } });
    // Achat au toucher, répété si on maintient ; annulé si le doigt fait défiler la liste
    let hold = null;
    const stop = () => { clearTimeout(hold?.timer); hold = null; };
    this.body.addEventListener('click', e => { const el = e.target.closest('[data-act]'); if (el && !this.held) this.act(el); this.held = false; });
    this.body.addEventListener('pointerdown', e => {
      this.held = false;
      const el = e.target.closest('[data-hold]'); if (!el) return;
      let delay = 170;
      const again = () => { if (!hold) return; this.held = true; if (!this.act(el, true)) return stop(); delay = Math.max(45, delay * .9); hold.timer = setTimeout(again, delay); };
      hold = { x: e.clientX, y: e.clientY, timer: setTimeout(again, 380) };
    });
    this.body.addEventListener('pointermove', e => { if (hold && Math.hypot(e.clientX - hold.x, e.clientY - hold.y) > 12) stop(); });
    for (const ev of ['pointerup', 'pointercancel']) window.addEventListener(ev, stop);
    this.body.addEventListener('scroll', stop, { passive: true });
  }

  act(el, repeat) {
    const g = this.game, [kind, arg] = el.dataset.act.split(':'), i = +arg;
    let ok = false, sound = 'buy';
    if (kind === 'pick') ok = g.buyPick(this.qty);
    else if (kind === 'bot') { const had = g.s.robots[i]; ok = g.buyRobot(i, this.qty); if (ok && !had) { this.toast(`${D.ROBOTS[i].name} rejoint l'équipe !`); this.rebuild(); } }
    else if (kind === 'up') ok = g.buyUp(D.UPS[i]);
    else if (kind === 'alloy') ok = g.buyAlloy(i);
    else if (kind === 'talent') ok = g.buyTalent(D.TALENTS[i]);
    else if (kind === 'forge') { ok = g.forge(); sound = 'forge'; if (ok) this.forged(); }
    else if (kind === 'chest') { const r = g.openChest(); ok = !!r; sound = 'relic'; if (r) { this.relic(r, true); this.rebuild(); } else this.toast(`Il te faut ${D.CHEST_COST} gemmes`); }
    else if (kind === 'relic') { this.relicInfo(D.RELICS[i]); return true; }
    else if (kind === 'prestige') { this.prestige(); return true; }
    else if (kind === 'mission' || kind === 'ach') {
      const n = kind === 'mission' ? g.claimMission(i) : g.claimAch(D.ACHIEVEMENTS[i]);
      ok = n > 0; sound = 'gem';
      if (ok) this.toast(`+${n} gemmes`);
    }
    if (ok) {
      sfx(sound);
      const card = el.closest('.card');
      if (card) { card.classList.remove('pop'); void card.offsetWidth; card.classList.add('pop'); }
      this.hooks.save();
    } else if (!repeat) sfx('deny');
    this.refresh();
    return ok;
  }

  // ---------- Panneaux ----------
  showTab(id, force) {
    if (this.tab === id && !force) this.open = !this.open; else this.open = true;
    this.tab = id;
    this.app.classList.toggle('closed', !this.open);
    this.tabEls.forEach(b => cls(b, 'on', this.open && b.dataset.tab === id));
    if (this.open) { this.rebuild(); this.body.scrollTop = 0; }
    this.hooks.layout();
  }
  renderHead() {
    const t = TABS.find(o => o.id === this.tab), q = this.tab === 'pick' || this.tab === 'bots';
    this.head.innerHTML = `<h2>${t.title}</h2>` + (q ? `<div class="seg">${[1, 10, 100, 'max'].map(n => `<button data-qty="${n}" class="${n === this.qty ? 'on' : ''}">${n === 'max' ? 'Max' : '×' + n}</button>`).join('')}</div>` : '');
  }
  rebuild() {
    this.renderHead();
    this.updaters = [];
    this.body.innerHTML = '';
    this['tab_' + this.tab]();
    this.refresh();
  }
  add(html) { this.body.insertAdjacentHTML('beforeend', html); return this.body.lastElementChild; }
  /** Carte avec bouton d'achat. `update` renvoie { t, d, btn, off } à chaque rafraîchissement. */
  card(pic, act, update, { hold = true, btnClass = '' } = {}) {
    const el = this.add(`<div class="card"><div class="pic">${pic}</div><div><div class="t"></div><div class="d"></div></div><button class="buy ${btnClass}" data-act="${act}" ${hold ? 'data-hold' : ''}></button></div>`);
    const t = el.querySelector('.t'), d = el.querySelector('.d'), b = el.querySelector('.buy');
    this.updaters.push(() => { const u = update(); put(t, u.t); put(d, u.d); put(b, u.btn); cls(b, 'off', u.off); });
    return el;
  }

  tab_pick() {
    const g = this.game, s = g.s;
    const pic = this.card(img('pick', s.tier), 'pick', () => {
      const c = g.pickCost(this.qty);
      return { t: `${D.PICKS[s.tier].name}<small>niv. ${s.pick}</small>`, d: `${fmt(g.d.tap)} de dégâts par coup<br>×2 au niveau ${nextMilestone(s.pick)}`, btn: `<small>+${c.n} niv.</small>${price(c.cost)}`, off: s.gold < c.cost };
    });
    pic.id = 'c-pick';
    if (g.forgeCost()) {
      this.card(img('pick', s.tier + 1), 'forge', () => {
        const need = g.forgeCost(); if (!need) return { t: '', d: '', btn: '', off: true };
        return { t: `Forger : ${D.PICKS[s.tier + 1].name}`, d: `Pioche ×2,2 et robots ×1,3<div class="need">${need.map(o => `<span class="${s.ores[o.i] < o.n ? 'ko' : ''}">${img('ore', o.i)}${fmt(s.ores[o.i])}/${o.n}</span>`).join('')}</div>`, btn: 'Forger', off: !g.canForge() };
      }, { hold: false, btnClass: 'go' });
    }
    this.add('<h3>Améliorations</h3>');
    D.UPS.forEach((u, i) => this.card(svg(u.icon), 'up:' + i, () => {
      const l = s.ups[u.id] || 0, c = g.upCost(u), full = l >= u.max;
      return { t: `${u.name}<small>niv. ${l}</small>`, d: u.desc(l) + (full ? '' : `<br>Ensuite : ${u.desc(l + 1).match(/(×|\+)?[\d,]+( %)?(?=[^\d]*$)/)?.[0] || ''}`), btn: full ? 'Max' : price(c), off: full || s.gold < c };
    }));
    this.add('<h3>Alliages</h3>');
    this.add('<p class="note">Fonds tes minerais en bonus. Ils restent après une renaissance.</p>');
    D.ALLOYS.forEach((a, i) => {
      if (s.stats.best <= i * D.FLOORS_PER_BIOME && !s.ores[i]) return;
      this.card(img('ore', i), 'alloy:' + i, () => {
        const l = s.alloys[i], c = g.alloyCost(i);
        return { t: `${D.BIOMES[i].ore}<small>niv. ${l}</small>`, d: `${a.label} +${Math.round(a.v * l * 100)} %<br>En stock : ${fmt(s.ores[i])}`, btn: `<span>${img('ore', i)}${fmt(c)}</span>`, off: s.ores[i] < c };
      });
    });
  }

  tab_bots() {
    const g = this.game, s = g.s;
    // On ne dévoile que le prochain robot, puis une silhouette
    let shown = 0;
    D.ROBOTS.forEach((r, i) => {
      if (!s.robots[i] && i && !s.robots[i - 1]) {
        if (shown++ === 0) this.add(`<div class="card mystery"><div class="pic">${img('bot', i)}</div><div><div class="t">???</div><div class="d">Recrute ${D.ROBOTS[i - 1].name} pour découvrir ce robot</div></div></div>`);
        return;
      }
      const el = this.card(img('bot', i), 'bot:' + i, () => {
        const l = s.robots[i], c = g.robotCost(i, this.qty), share = g.d.dps ? Math.round(g.robotDps[i] / g.d.dps * 100) : 0;
        return { t: `${r.name}<small>${l ? 'niv. ' + l : 'Nouveau'}</small>`, d: l ? `${fmt(g.robotDps[i])} /s, ${share} % du total` : `Mine tout seul : ${fmt(r.dps * g.d.soul)} /s`, btn: `<small>+${c.n} niv.</small>${price(c.cost)}`, off: s.gold < c.cost };
      });
      el.children[1].insertAdjacentHTML('beforeend', '<div class="bar"><i></i></div>');
      const bar = el.querySelector('.bar i');
      this.updaters.push(() => { const l = s.robots[i], n = nextMilestone(l), p = milestone(l) === 0 ? 0 : n === 25 ? 10 : n - 25; scaleX(bar, (l - p) / (n - p)); });
    });
    this.add('<p class="note">Un robot double sa puissance aux niveaux 10, 25, 50, puis tous les 25 niveaux. Maintiens le bouton pour acheter en continu.</p>');
  }

  tab_relics() {
    const g = this.game, s = g.s;
    const c = this.add(`<div class="chest"><svg viewBox="0 0 74 64" width="74"><path d="M6 28C6 12 14 6 24 6h26c10 0 18 6 18 22z" fill="#d9873a" stroke="#160a1c" stroke-width="4"/><path d="M6 28h62v28a4 4 0 0 1-4 4H10a4 4 0 0 1-4-4z" fill="#a85a26" stroke="#160a1c" stroke-width="4"/><path d="M16 7v52M58 7v52" stroke="#ffcf3f" stroke-width="6"/><path d="M6 29h62" stroke="#160a1c" stroke-width="4"/><path d="M37 20l9 10-9 12-9-12z" fill="#ff8cca" stroke="#160a1c" stroke-width="3"/></svg><div><div class="t">Coffre ancien</div><div class="d">${D.RARITY.map(r => `${r.name} ${r.odds} %`).join(', ')}<br><span class="pity"></span></div></div><button class="buy" data-act="chest"></button></div>`);
    const b = c.querySelector('.buy'), p = c.querySelector('.pity');
    this.updaters.push(() => { put(b, `<small>Ouvrir</small>${price(D.CHEST_COST, 'gem')}`); cls(b, 'off', s.gems < D.CHEST_COST); put(p, `Épique garantie dans ${D.PITY - s.pity} coffre${D.PITY - s.pity > 1 ? 's' : ''} au plus`); });
    const n = D.RELICS.filter(r => s.relics[r.id]).length;
    this.add(`<h3>Collection ${n}/${D.RELICS.length}</h3>`);
    this.add(`<div class="relics">${D.RELICS.map((r, i) => { const l = s.relics[r.id] || 0; return `<button class="relic ${l ? '' : 'none'}" style="--rc:${D.RARITY[r.r].c}" data-act="relic:${i}" aria-label="${r.name}">${svg(l ? r.id : 'lock')}<span>${l ? 'Niv. ' + l : D.RARITY[r.r].name}</span></button>`; }).join('')}</div>`);
    this.add('<p class="note" style="margin-top:14px">Tu gagnes aussi une relique à chaque premier boss des étages 10, 20, 30… Les doublons font monter de niveau.</p>');
  }

  tab_core() {
    const g = this.game, s = g.s;
    const box = this.add('<div class="corebox"><div class="big"></div><p></p><button class="buy core wide" data-act="prestige"></button></div>');
    const [big, p, b] = box.children;
    this.updaters.push(() => {
      const n = g.pendingShards;
      put(big, `${svg('core')}${fmt(s.shards)}`);
      put(p, `éclats à dépenser. Tu en as gagné ${fmt(s.shardsTotal)} : tous tes dégâts +${fmt(s.shardsTotal * 10)}\u00a0%.`);
      put(b, n ? `Renaître : +${fmt(n)} éclats` : `Atteins l'étage ${D.PRESTIGE_FLOOR} pour renaître`);
      cls(b, 'off', !n);
    });
    this.add('<h3>Talents permanents</h3>');
    D.TALENTS.forEach((t, i) => this.card(svg(t.icon), 'talent:' + i, () => {
      const l = s.talents[t.id] || 0, c = g.talentCost(t), full = l >= t.max;
      return { t: `${t.name}<small>niv. ${l}</small>`, d: full || !l ? t.desc(Math.max(1, l)) : `${t.desc(l)}<br>Ensuite : ${t.desc(l + 1).replace(/^[^:]*?(?=[×+−\d])/, '')}`, btn: full ? 'Max' : price(c, 'core'), off: full || s.shards < c };
    }, { btnClass: 'core' }));
  }

  tab_goals() {
    const g = this.game, s = g.s;
    const goal = (ic, act, info) => {
      const el = this.card(svg(ic), act, () => {
        const o = info();
        return { t: o.t, d: `${o.d}<div class="bar"><i style="width:${Math.min(100, o.have / o.n * 100).toFixed(0)}%"></i></div>`, btn: o.claimed ? svg('check') : `<small>${o.done ? 'Prendre' : 'Gain'}</small>${price(o.gems, 'gem')}`, off: !o.done || o.claimed };
      }, { hold: false, btnClass: 'go' });
      return el;
    };
    this.add('<h3>Missions du jour</h3>');
    for (const i of s.daily.list) goal('flag', 'mission:' + i, () => { const m = g.missionInfo(i); return { t: m.m.text(m.m.n), d: `${fmt(m.have)}/${fmt(m.m.n)}`, have: m.have, n: m.m.n, done: m.done, claimed: m.claimed, gems: m.m.gems }; });
    this.add('<h3>Succès</h3>');
    D.ACHIEVEMENTS.forEach((a, i) => goal('star', 'ach:' + i, () => {
      const o = g.achInfo(a), end = o.goal === undefined;
      return { t: `${a.name}<small>${Math.min(o.tier + 1, a.tiers.length)}/${a.tiers.length}</small>`, d: `${fmt(o.have)}${end ? '' : '/' + fmt(o.goal)} ${a.what}`, have: o.have, n: o.goal || 1, done: o.done, claimed: end, gems: o.gems };
    }));
  }

  // ---------- Rafraîchissement ----------
  refresh() {
    if (this.open) for (const u of this.updaters) u();
    const g = this.game, s = g.s;
    const dots = {
      pick: g.canForge(), bots: D.ROBOTS.some((r, i) => !s.robots[i] && (!i || s.robots[i - 1]) && s.gold >= g.robotCost(i).cost),
      relics: s.gems >= D.CHEST_COST, core: D.TALENTS.some(t => (s.talents[t.id] || 0) < t.max && s.shards >= g.talentCost(t)) || (g.pendingShards > 0 && !s.stats.prestiges),
      goals: s.daily.list.some(i => { const m = g.missionInfo(i); return m.done && !m.claimed; }) || D.ACHIEVEMENTS.some(a => g.achInfo(a).done),
    };
    this.tabEls.forEach(b => { b.querySelector('.dot').hidden = !dots[b.dataset.tab]; });
    put($('hint'), this.shown ? '' : this.hint());
  }
  hint() {
    const g = this.game, s = g.s, p = s.stats.prestiges;
    if (p) return '';
    if (s.stats.taps < 8) return 'Touche le rocher pour miner !';
    if (s.pick < 3 && s.gold >= g.pickCost().cost) return 'Améliore ta pioche juste en dessous';
    if (!s.robots[0] && s.gold >= g.robotCost(0).cost) return this.tab === 'bots' && this.open ? 'Recrute Taupinet, il mine tout seul' : 'Ouvre Robots pour recruter Taupinet';
    if (s.tier === 0 && g.canForge()) return 'Assez de cuivre : forge ta nouvelle pioche';
    return '';
  }

  /** Bandeau, à chaque image. */
  hud() {
    const g = this.game, s = g.s, boss = isBoss(s.floor), b = D.BIOMES[biomeOf(s.floor)];
    put($('gold'), fmt(s.gold)); put($('gems'), fmt(s.gems));
    put($('tap-dmg'), `${svg('pick')}${fmt(g.d.tap * g.comboMult)}`); put($('dps'), `${svg('bot')}${fmt(g.dpsNow)}/s`);
    put($('biome'), boss ? (s.floor % D.FLOORS_PER_BIOME === 0 ? b.boss : 'Gardien') : b.name);
    put($('floor'), `Étage ${s.floor}`);
    cls(this.app, 'boss', boss); cls(this.app, 'farm', s.farm);
    this.pips.forEach((p, i) => { cls(p, 'on', boss || s.farm || i < s.idx); cls(p, 'now', !boss && !s.farm && i === s.idx); });
    scaleX($('hp-fill'), this.scene.dispHp); put($('hp-text'), fmt(Math.ceil(g.hp)));
    if (boss) { scaleX($('timer').firstElementChild, g.bossT / g.d.bossTime); put($('timer').lastElementChild, `${Math.max(0, g.bossT).toFixed(1).replace('.', ',')} s`); }
    cls($('combo'), 'on', g.combo >= 5); if (g.combo >= 5) put($('combo').firstElementChild, `×${g.comboMult.toFixed(2).replace('.', ',')}`);
    D.SKILLS.forEach((k, i) => {
      const { el, veil, em } = this.skillEls[i], un = g.skillUnlocked(k), act = s.active[k.id] || 0, cd = s.cds[k.id] || 0;
      cls(el, 'locked', !un); cls(el, 'active', act > 0);
      veil.style.transform = `scaleY(${un && !act && cd ? (cd / (k.cd * g.d.cd)).toFixed(3) : 0})`;
      put(em, !un ? `Ét. ${k.floor}` : act ? '' : cd ? String(Math.ceil(cd)) : '');
    });
  }
  bumpGold() { const e = $('gold-ico'); e.classList.remove('bump'); void e.offsetWidth; e.classList.add('bump'); }

  toast(text) {
    const box = $('toasts'), el = document.createElement('div');
    el.className = 'toast'; el.textContent = text; box.append(el);
    if (box.children.length > 3) box.firstChild.remove();
    setTimeout(() => el.remove(), 2400);
  }

  // ---------- Fenêtres (en file d'attente) ----------
  modal(html, acts, { color, front } = {}) {
    const m = { html, acts, color };
    if (front) this.queue.unshift(m); else this.queue.push(m);
    if (!this.shown) this.nextModal();
  }
  nextModal() {
    const m = this.shown = this.queue.shift(), box = $('modal');
    box.hidden = !m; box.innerHTML = '';
    if (!m) { this.refresh(); return; }
    box.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" ${m.color ? `style="--rc:${m.color}"` : ''}>${m.html}<div class="acts"></div></div>`;
    const acts = box.querySelector('.acts');
    for (const a of m.acts) {
      const b = document.createElement('button');
      b.className = a.link ? 'link' : `buy wide ${a.c || ''}`; b.innerHTML = a.label;
      b.onclick = () => { sfx('tab'); if (a.fn?.(box) !== false) this.nextModal(); };
      acts.append(b);
    }
    m.ready?.(box);
  }

  relic(r, fromChest) {
    const R = D.RARITY[r.relic.r];
    this.modal(`<div class="medal">${svg(r.relic.id)}</div><div class="rar">${R.name}</div><h2>${r.relic.name}</h2><p>${r.relic.desc(r.level)}<br>${r.refund ? `Niveau maximum : +${r.refund} gemmes` : r.level > 1 ? `Passe au niveau ${r.level}` : 'Nouvelle relique !'}</p>`,
      [{ label: 'Super', c: 'go' }, ...(fromChest && this.game.s.gems >= D.CHEST_COST ? [{ label: `<span>Encore un coffre ${svg('gem')}${D.CHEST_COST}</span>`, fn: () => { const n = this.game.openChest(); if (n) { sfx('relic'); this.relic(n, true); this.rebuild(); this.hooks.save(); } } }] : [])], { color: R.c, front: fromChest });
  }
  relicInfo(r) {
    const l = this.game.s.relics[r.id] || 0, R = D.RARITY[r.r];
    this.modal(`<div class="medal">${svg(l ? r.id : 'lock')}</div><div class="rar">${R.name}</div><h2>${r.name}</h2><p>${l ? `Niveau ${l}/${D.RELIC_MAX} : ${r.desc(l)}${l < D.RELIC_MAX ? `<br>Niveau suivant : ${r.desc(l + 1)}` : ''}` : `Pas encore trouvée. ${r.desc(1)}`}</p>`, [{ label: 'Fermer' }], { color: R.c });
  }
  forged() {
    const t = this.game.s.tier;
    this.modal(`<img alt="" src="${icon('pick', t)}" width="132" height="132"><h2>${D.PICKS[t].name}</h2><p>Dégâts de pioche ×2,2 et robots ×1,3, pour toujours.</p>`, [{ label: 'Au boulot', c: 'go' }]);
    this.rebuild();
  }
  prestige() {
    const n = this.game.pendingShards;
    if (!n) { sfx('deny'); this.toast(`Descends jusqu'à l'étage ${D.PRESTIGE_FLOOR}`); return; }
    this.modal(`<h2>Renaître au Noyau ?</h2><div class="huge" style="color:#7a3fc0">${svg('core')}+${fmt(n)}</div><p>Tu perds : or, niveaux de pioche, robots, améliorations et étage.<br>Tu gardes : reliques, pioches forgées, minerais, alliages, gemmes et talents.</p>`,
      [{ label: 'Renaître', c: 'core', fn: () => { this.game.prestige(); this.showTab('core', true); this.hooks.save(); } }, { label: 'Pas encore' }]);
  }
  offline(gold, sec) {
    this.modal(`<img alt="" src="${icon('bot', 0)}" width="120" height="120"><h2>Tes robots ont bien bossé</h2><p>${duration(sec)} de minage pendant ton absence</p><div class="huge">${svg('coin')}${fmt(gold)}</div>`,
      [{ label: 'Encaisser', c: 'go', fn: () => { this.game.addGold(gold); sfx('golden'); this.scene.coins(this.scene.w / 2, this.scene.h / 2, 24); this.hooks.save(); } }]);
  }
  login() {
    const n = this.game.s.login.n % 7;
    this.modal(`<h2>Cadeau du jour</h2><p>Reviens chaque jour. Si tu en rates un, tu ne perds rien.</p><div class="days">${D.LOGIN.map((g, i) => `<div class="${i < n ? 'past' : i === n ? 'now' : ''}">Jour ${i + 1}<b><span class="gemc">${svg('gem')}</span>${g}</b></div>`).join('')}</div>`,
      [{ label: `Prendre ${D.LOGIN[n]} gemmes`, c: 'go', fn: () => { const g = this.game.claimLogin(); if (g) { sfx('gem'); this.toast(`+${g} gemmes`); this.hooks.save(); } } }]);
  }
  install() {
    this.modal(`<h2>Installe Filon</h2><p>Dans Safari, touche <b>Partager</b>, puis <b>Sur l'écran d'accueil</b>.</p><p>Fais-le avant de jouer : la partie de l'app installée est séparée de celle de Safari.</p>`, [{ label: 'Compris', c: 'go' }]);
  }

  settings() {
    const s = this.game.s, st = s.stats;
    const opts = [['sfx', 'Bruitages'], ['music', 'Musique'], ['shake', "Secousses d'écran"]];
    this.modal(`<h2>Réglages</h2>${opts.map(([k, l]) => `<button class="opt ${s.set[k] ? 'on' : ''}" data-k="${k}" role="switch" aria-checked="${s.set[k]}">${l}<i class="sw"></i></button>`).join('')}
      <div class="stats">${[['Record', 'étage ' + st.best], ['Or total', fmt(st.goldAll)], ['Rochers cassés', fmt(st.blocks)], ['Coups donnés', fmt(st.taps)], ['Renaissances', st.prestiges], ['Temps de jeu', duration(st.time)]].map(([a, b]) => `<div><span>${a}</span><b>${b}</b></div>`).join('')}</div>`,
    [{ label: 'Fermer', c: 'go' }, { label: 'Sauvegarde', fn: () => this.backup() }, { label: 'Tout effacer', link: true, fn: () => this.wipe() }]);
    $('modal').querySelectorAll('.opt').forEach(b => { b.onclick = () => { const k = b.dataset.k; s.set[k] = !s.set[k]; b.classList.toggle('on', s.set[k]); b.setAttribute('aria-checked', s.set[k]); configure(s.set); sfx('tab'); this.hooks.save(); }; });
  }
  backup() {
    this.modal(`<h2>Sauvegarde</h2><p>Copie ce code dans tes Notes pour garder ta partie. Colle un ancien code pour la restaurer.</p><textarea autocapitalize="off" autocorrect="off" spellcheck="false"></textarea>`, [
      { label: 'Copier mon code', c: 'go', fn: box => { const t = box.querySelector('textarea'); t.value = this.hooks.export(); (navigator.clipboard?.writeText(t.value) || Promise.reject()).then(() => this.toast('Code copié'), () => { t.select(); this.toast('Sélectionne le code pour le copier'); }); return false; } },
      { label: 'Restaurer ce code', fn: box => { if (!this.hooks.import(box.querySelector('textarea').value)) { sfx('deny'); this.toast("Ce code n'est pas valide"); } return false; } },
      { label: 'Fermer' }]);
  }
  wipe() {
    this.modal('<h2>Tout effacer ?</h2><p>Ta partie sera supprimée définitivement, reliques et talents compris.</p>', [{ label: 'Garder ma partie', c: 'go' }, { label: 'Effacer définitivement', link: true, fn: () => { this.hooks.wipe(); return false; } }]);
  }
}
