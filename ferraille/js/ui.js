// Affichage tête haute et menus.
import * as D from './data.js';
import { save, store } from './save.js';
import { sfx, configure } from './audio.js';

const P = {
  fire: 'M12 1.500a10.500 10.500 0 1 0 0 21 10.500 10.500 0 0 0 0-21zM11 4.200v3.300h2V4.200A8 8 0 0 1 19.800 11h-3.300v2h3.300A8 8 0 0 1 13 19.800v-3.300h-2v3.300A8 8 0 0 1 4.200 13h3.300v-2H4.200A8 8 0 0 1 11 4.200z',
  aim: 'M12 4.500c5 0 9 3.500 11 7.500-2 4-6 7.500-11 7.500S3 16 1 12c2-4 6-7.500 11-7.500zm0 3a4.500 4.500 0 1 0 0 9 4.500 4.500 0 0 0 0-9zm0 2.500a2 2 0 1 1 0 4 2 2 0 0 1 0-4z',
  jump: 'M12 3l8 9h-5v8H9v-8H4z', reload: 'M12 4a8 8 0 0 1 7.400 5H22l-4 5-4-5h2.200A5 5 0 1 0 17 15h3A8 8 0 1 1 12 4z', swap: 'M7 3v4h12v3H7v4L1.500 8.500zm10 7v4H5v3h12v4l5.500-5.500z',
  nade: 'M10 2h7l3 4-1.500 1.200L16 4.500V7a7.500 7.500 0 1 1-6-.400zM8.500 11.500l-2 4 1.800.9 2-4z', pause: 'M5 3h5v18H5zm9 0h5v18h-5z', back: 'M15.500 3L18 5.500 11.500 12l6.500 6.500-2.500 2.500-9-9z', home: 'M12 2l10 9h-3v10h-5v-6h-4v6H5V11H2z',
  star: 'M12 1l3 7 8 1-6 5 2 8-7-4.500L5 22l2-8-6-5 8-1z', cr: 'M12 1.500l9 5.200v10.600l-9 5.200-9-5.200V6.700zm0 5a5.500 5.500 0 1 0 0 11 5.500 5.500 0 0 0 0-11zm0 2.500a3 3 0 1 1 0 6 3 3 0 0 1 0-6z', lock: 'M7 10V7a5 5 0 0 1 10 0v3h2v12H5V10zm2.500 0h5V7a2.500 2.500 0 0 0-5 0z', check: 'M9 20L1.500 12.500l3-3L9 14 19.500 3.500l3 3z', gear: 'M10 1h4l.6 3 1.900.8L19.200 3 22 5.800l-1.700 2.700.8 1.900 2.900.6v4l-3 .6-.8 1.900 1.700 2.500-2.800 2.800-2.600-1.700-1.900.8L14 23h-4l-.6-3-1.900-.8L4.800 21 2 18.200l1.700-2.700-.8-1.900L0 13V9l3-.6.8-1.900L2 4l2.800-2.800L7.500 3l1.900-.8zm2 7a4 4 0 1 0 0 8 4 4 0 0 0 0-8z',
  dmg: 'M12 1l3 5v9H9V6zM8 17h8v5H8z', rate: 'M3 4l7 8-7 8zm8 0l7 8-7 8zm8 0h3v16h-3z', mag: 'M6 2h12v20H6zm3 3v2h6V5zm0 4v2h6V9zm0 4v2h6v-2z', hp: 'M9 2h6v7h7v6h-7v7H9v-7H2V9h7z', regen: 'M12 22C4 16 1 12 1 7.500A5.800 5.800 0 0 1 12 5a5.800 5.800 0 0 1 11 2.500C23 12 20 16 12 22z', head: 'M11 1h2v4a7 7 0 0 1 6 6h4v2h-4a7 7 0 0 1-6 6v4h-2v-4a7 7 0 0 1-6-6H1v-2h4a7 7 0 0 1 6-6zm1 8a3 3 0 1 0 0 6 3 3 0 0 0 0-6z', leech: 'M12 1.500c4 5.500 7 9 7 13.500a7 7 0 0 1-14 0c0-4.500 3-8 7-13.500z', speed: 'M2 5h12v3H2zm-1 6h16v3H1zm3 6h11v3H4zM16 4l7 8-7 8z', spark: 'M14 1L3.500 14H11l-1.500 9L20.500 9.500H13z',
};
export const svg = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${P[n]}"/></svg>`;
const $ = id => document.getElementById(id), put = (e, h) => { if (e._h !== h) { e._h = h; e.innerHTML = h; } }, money = n => Math.floor(n).toLocaleString('fr-FR'), clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const cr = n => `<span class="cr">${svg('cr')}${money(n)}</span>`, stars = n => [1, 2, 3].map(i => `<span class="${i <= n ? 'on' : ''}">${svg('star')}</span>`).join('');

export class HUD {
  constructor(input) {
    this.input = input; $('pads').innerHTML = [['fire', 'fire', 'Tirer'], ['fire2', 'fire', 'Tirer, main gauche'], ['aim', 'aim', 'Viser'], ['jump', 'jump', 'Sauter'], ['reload', 'reload', 'Recharger'], ['nade', 'nade', 'Grenade'], ['swap', 'swap', "Changer d'arme"], ['pause', 'pause', 'Pause']].map(([k, i, l]) => `<button class="${k}" data-k="${k}" aria-label="${l}">${svg(i)}${k === 'nade' ? '<em></em>' : ''}</button>`).join('');
    this.g = $('radar').getContext('2d'); this.markT = 0; this.hurtA = 0; this.cx = [...$('cross').querySelectorAll('i')]; this.aimB = document.querySelector('#pads .aim'); this.nadeN = document.querySelector('#pads .nade em');
  }
  banner(a, b) { const e = $('banner'); e.children[0].textContent = a; e.children[1].textContent = b; e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); }
  marker(crit, kill) { this.markT = kill ? .28 : .16; $('mark').className = kill ? 'kill' : crit ? 'crit' : ''; }
  feed(t, n) { const e = document.createElement('div'); e.textContent = t; if (n) { const m = document.createElement('em'); m.textContent = '+' + n; e.append(m); } $('feed').prepend(e); while ($('feed').children.length > 4) $('feed').lastChild.remove(); setTimeout(() => e.remove(), 1700); }
  hurt(ang, n) { this.hurtA = Math.min(1, this.hurtA + .3 + n * .02); const e = document.createElement('i'); e.style.transform = `rotate(${-ang}rad)`; $('dirs').append(e); while ($('dirs').children.length > 4) $('dirs').firstChild.remove(); setTimeout(() => e.remove(), 700); }
  clear() { $('dirs').innerHTML = $('feed').innerHTML = ''; this.hurtA = this.markT = 0; $('banner').classList.remove('on'); }
  update(m, dt) {
    const p = m.pl, gun = m.gun, s = gun.s; this.markT -= dt; $('mark').style.opacity = this.markT > 0 ? 1 : 0; this.hurtA = Math.max(0, this.hurtA - dt * 1.7); $('hurt').style.opacity = Math.max(this.hurtA, p.hp < p.max * .3 ? .4 + .12 * Math.sin(m.time * 5) : 0).toFixed(2);
    const scoped = s.w.scope && gun.ads > .82; $('scope').style.display = scoped ? 'block' : 'none'; $('cross').style.opacity = scoped ? 0 : 1 - Math.min(1, gun.ads * 1.6) * (s.w.pellets ? .3 : 1);
    const gap = 4 + gun.spread(m) * 420; this.cx[0].style.transform = `translateY(${-gap - 9}px)`; this.cx[1].style.transform = `translateY(${gap}px)`; this.cx[2].style.transform = `translateX(${-gap - 9}px)`; this.cx[3].style.transform = `translateX(${gap}px)`;
    if ((this.t = (this.t || 0) - dt) > 0) return; this.t = .06; // le reste n'a pas besoin de 60 images par seconde
    $('cross').classList.toggle('foe', m.onTarget(gun)); put($('obj'), m.objective); const k = p.hp / p.max; $('life').querySelector('i').style.transform = `scaleX(${k.toFixed(3)})`; put($('life').querySelector('b'), String(Math.ceil(p.hp))); $('life').classList.toggle('low', k < .35);
    const a = $('ammo'); put(a.children[0], gun.reloading ? '…' : String(s.ammo)); put(a.children[1], s.res === Infinity ? '∞' : String(s.res)); put(a.children[2], s.w.name); a.classList.toggle('low', s.ammo <= gun.magOf(s.w) * .25); put(this.nadeN, String(p.nades)); this.aimB.classList.toggle('on', this.input.aim); $('pads').classList.toggle('mouse', !this.input.touch);
    const boss = m.enemies.list.find(e => e.c.boss) || (m.genHit && !m.genHit.dead ? m.genHit : null); $('bossbar').style.display = boss ? 'block' : 'none'; if (boss) { put($('bossbar').firstElementChild, boss.c ? boss.c.name : 'Générateur'); $('bossbar').querySelector('i').style.transform = `scaleX(${Math.max(0, boss.hp / boss.max).toFixed(3)})`; } this.radar(m);
  }
  radar(m) {
    const g = this.g, C = 88, S = C / 24, p = m.pl, c = Math.cos(p.yaw), s = Math.sin(p.yaw); g.clearRect(0, 0, 176, 176); g.save(); g.beginPath(); g.arc(C, C, 85, 0, 7); g.clip(); g.translate(C, C); g.rotate(p.yaw); g.scale(S, S); g.translate(-p.x, -p.z); g.fillStyle = 'rgba(255,255,255,.2)'; for (const b of m.phys.boxes) if (b.h > .9) g.fillRect(b.x0, b.z0, b.x1 - b.x0, b.z1 - b.z0); g.restore();
    const dot = (x, z, col, r) => { let dx = x - p.x, dz = z - p.z; const l = Math.hypot(dx, dz) * S, k = l > 78 ? 78 / l : 1; dx *= S * k; dz *= S * k; g.fillStyle = col; g.beginPath(); g.arc(C + dx * c - dz * s, C + dx * s + dz * c, r, 0, 7); g.fill(); };
    if (m.zone) dot(m.zone.x, m.zone.z, '#57e0bd', 8); for (const q of m.gens) if (!q.dead) dot(q.x, q.z, '#ffc94a', 8); for (const i of m.items) dot(i.x, i.z, i.kind === 'soin' ? '#6df0a8' : '#c9d2dc', 3.5); for (const e of m.enemies.list) dot(e.x, e.z, '#ff4b3e', e.c.boss ? 10 : 5.5);
    g.fillStyle = '#fff'; g.beginPath(); g.moveTo(C, C - 9); g.lineTo(C + 6, C + 6); g.lineTo(C, C + 3); g.lineTo(C - 6, C + 6); g.fill();
  }
}

export class Menu {
  /** hooks : play(cfg), scene(nom, id), quality() */
  constructor(hooks) {
    this.h = hooks; this.el = $('menu'); this.over = $('over'); this.wid = save.load[0];
    this.el.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b) this.act(b.dataset.a, b.dataset.v, b); });
  }
  toast(t) { const e = $('toast'); e.textContent = t; e.classList.add('on'); clearTimeout(this.tt); this.tt = setTimeout(() => e.classList.remove('on'), 2200); }
  act(a, v, b) {
    let s = 'click';
    if (a === 'go') this.show(v); else if (a === 'hub') location.href = '../'; else if (a === 'mission') { const i = +v; if (this.locked(i)) { s = 'deny'; this.toast(`Termine d'abord « ${D.MISSIONS[i - 1].name} »`); } else this.h.play({ map: D.MISSIONS[i].map, mission: D.MISSIONS[i], i }); } else if (a === 'survie') this.h.play({ map: v });
    else if (a === 'weapon') { this.wid = v; this.show('armes'); } else if (a === 'buy') s = this.buy(D.WEAPONS.find(w => w.id === v)) ? 'buy' : 'deny'; else if (a === 'equip') this.equip(v);
    else if (a === 'gear') { const g = D.GEAR.find(q => q.id === v), l = save.gear[g.id] || 0; if (l < (g.max || D.GEAR_MAX) && this.pay(D.gearCost(g, l))) { save.gear[g.id] = l + 1; s = 'buy'; } else s = 'deny'; this.keep('atelier'); }
    else if (a === 'toggle') { save.set[v] = !save.set[v]; b.classList.toggle('on', save.set[v]); b.setAttribute('aria-checked', save.set[v]); configure(save.set); } else if (a === 'q') { save.set.quality = v; this.h.quality(); this.keep('reglages'); }
    store(); sfx(s);
  }
  pay(n) { if (save.credits < n) { this.toast(`Il te manque ${money(n - save.credits)} crédits`); return false; } save.credits -= n; return true; }
  buy(w) { const l = save.weapons[w.id]; if (l >= D.WEAPON_MAX || !this.pay(l ? D.weaponUp(w, l) : w.price)) return false; save.weapons[w.id] = (l || 0) + 1; if (!l) { save.load = [w.id, save.load[0] === w.id ? save.load[1] : save.load[0]]; this.toast(`${w.name} équipé`); } this.show('armes'); return true; }
  equip(id) { save.load = [id, save.load.find(q => q !== id)]; this.show('armes'); }
  locked(i) { return i > 0 && !save.stars[i - 1]; }
  keep(p) { const y = this.el.querySelector('.scroll')?.scrollTop || 0; this.show(p); const s = this.el.querySelector('.scroll'); if (s) s.scrollTop = y; }
  hide() { this.el.hidden = true; }
  head(t, back = 'accueil') { return `<div class="bar1"><button class="sq" data-a="go" data-v="${back}" aria-label="Retour">${svg('back')}</button><h1>${t}</h1><div class="money">${svg('cr')}${money(save.credits)}</div></div>`; }
  show(page) {
    this.page = page; this.el.hidden = false; this.el.className = ['armes'].includes(page) ? 'arms' : page === 'accueil' ? '' : 'solid'; this.h.scene(page, this.wid); this.el.innerHTML = this[page](); if (page === 'reglages') { const r = this.el.querySelector('input'); r.oninput = () => { save.set.sens = +r.value; store(); }; }
  }
  accueil() {
    const n = Object.values(save.stars).reduce((a, b) => a + b, 0), next = D.MISSIONS.findIndex((_, i) => !save.stars[i]);
    return `<div class="bar1"><button class="sq" data-a="hub" aria-label="Tous les jeux">${svg('home')}</button><h1></h1><div class="money">${svg('cr')}${money(save.credits)}</div></div><div class="home"><h1>Ferraille</h1><p>Les robots du dépôt ont grillé un fusible. À toi de les démonter.</p>
      <button class="btn hot" data-a="${next < 0 ? 'go' : 'mission'}" data-v="${next < 0 ? 'campagne' : next}">${next < 0 ? 'Rejouer une mission' : n ? `Continuer : ${D.MISSIONS[next].name}` : 'Commencer'}</button><div class="two"><button class="btn" data-a="go" data-v="campagne">Campagne</button><button class="btn" data-a="go" data-v="survie">Survie</button><button class="btn" data-a="go" data-v="armes">Arsenal</button><button class="btn" data-a="go" data-v="atelier">Atelier</button></div><button class="btn" data-a="go" data-v="reglages">${svg('gear')}Réglages</button></div>`;
  }
  campagne() {
    return this.head('Campagne') + '<div class="scroll">' + Object.entries(D.MAPS).map(([k, m]) => `<h2>${m.name}</h2><div class="sub">${m.sub}</div><div class="grid">${D.MISSIONS.map((q, i) => (q.map !== k ? '' : `<button class="mis ${this.locked(i) ? 'lock' : ''}" style="--mc:${m.c}" data-a="mission" data-v="${i}"><b>${i + 1}. ${q.name}</b><span>${D.OBJECTIVE[q.type](q)}</span><div class="stars">${this.locked(i) ? svg('lock') : stars(save.stars[i] || 0)}<em>${cr(q.reward)}</em></div></button>`)).join('')}</div>`).join('') + '</div>';
  }
  survie() { return this.head('Survie') + '<div class="scroll"><div class="sub">Des vagues sans fin, un bonus à choisir après chacune, un Colosse toutes les cinq vagues.</div><div class="grid">' + Object.entries(D.MAPS).map(([k, m]) => `<button class="mis" style="--mc:${m.c}" data-a="survie" data-v="${k}"><b>${m.name}</b><span>${m.sub}</span><span>${save.best[k] ? `Record : vague ${save.best[k]}` : 'Pas encore de record'}</span></button>`).join('') + '</div></div>'; }
  armes() {
    const w = D.WEAPONS.find(q => q.id === this.wid), l = save.weapons[w.id] || 0, eq = save.load.includes(w.id), bar = (n, v) => `<div class="stat"><span>${n}</span><div><i style="width:${Math.min(100, Math.max(4, v * 100)).toFixed(0)}%"></i></div></div>`, d = D.weaponDmg(w, Math.max(1, l)) * (w.pellets || 1), full = l >= D.WEAPON_MAX, cost = l ? D.weaponUp(w, l) : w.price;
    return this.head('Arsenal') + `<div class="tabsw">${D.WEAPONS.map(q => `<button class="${q.id === w.id ? 'on' : ''}" data-a="weapon" data-v="${q.id}">${save.weapons[q.id] ? (save.load.includes(q.id) ? svg('check') : '') : svg('lock')}${q.name}</button>`).join('')}</div><div class="armory"><div></div><div class="info"><div><h2>${w.name}</h2><span class="kind">${w.kind}${l ? `, niveau ${l}` : ''}. ${w.hint}.</span></div>${bar('Dégâts', Math.sqrt(d / 600))}${bar('Cadence', w.rpm / 950)}${bar('Portée', w.range / 100)}${bar('Chargeur', w.mag / 36)}
      <button class="btn hot ${full || save.credits < cost ? 'off' : ''}" data-a="buy" data-v="${w.id}">${full ? 'Niveau maximum' : `${l ? 'Améliorer' : 'Acheter'} ${svg('cr')}${money(cost)}`}</button>${l ? `<button class="btn ${eq ? 'off' : ''}" data-a="${eq ? '' : 'equip'}" data-v="${w.id}">${eq ? 'Équipé' : 'Équiper'}</button>` : ''}</div></div>`;
  }
  atelier() { return this.head('Atelier') + '<div class="scroll"><div class="sub">Des améliorations permanentes, valables dans tous les modes.</div><div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(290px,1fr))">' + D.GEAR.map(g => { const l = save.gear[g.id] || 0, mx = g.max || D.GEAR_MAX, c = D.gearCost(g, l); return `<div class="gear"><b>${g.name}</b><span>${g.desc(l)}${l < mx ? `, puis ${g.desc(l + 1).match(/[+\d]+( %)?/)[0]}` : ''}</span><div class="pipsl">${Array.from({ length: mx }, (_, i) => `<i class="${i < l ? 'on' : ''}"></i>`).join('')}</div><button class="btn hot ${l >= mx || save.credits < c ? 'off' : ''}" data-a="gear" data-v="${g.id}">${l >= mx ? 'Max' : svg('cr') + money(c)}</button></div>`; }).join('') + '</div></div>'; }
  reglages() {
    const s = save.set, t = (k, n, d) => `<button class="set ${s[k] ? 'on' : ''}" data-a="toggle" data-v="${k}" role="switch" aria-checked="${s[k]}"><span>${n}<small>${d}</small></span><i class="sw"></i></button>`;
    return this.head('Réglages') + `<div class="scroll"><label class="set"><span>Sensibilité</span><input type="range" min="0.4" max="2.2" step="0.05" value="${s.sens}"></label>${t('auto', 'Tir automatique', 'Tire dès que le viseur est sur un robot')}${t('assist', 'Aide à la visée', 'Ralentit et accroche légèrement le viseur')}${t('invert', 'Inverser la visée verticale', 'Glisser vers le haut fait regarder en bas')}${t('sfx', 'Bruitages', 'Tirs, robots, explosions')}${t('music', 'Musique', 'Plus nerveuse pendant les combats')}<div class="set"><span>Graphismes<small>Auto s'adapte à ton téléphone</small></span><div class="seg">${[['low', 'Bas'], ['auto', 'Auto'], ['high', 'Haut']].map(([k, n]) => `<button class="${s.quality === k ? 'on' : ''}" data-a="q" data-v="${k}">${n}</button>`).join('')}</div></div></div>`;
  }
  // ---------- Fenêtres pendant la partie ----------
  box(html, acts, wide) { this.over.innerHTML = `<div class="box ${wide ? 'wide' : ''}">${html}<div class="row">${acts.map((a, i) => `<button class="btn ${a.hot ? 'hot' : ''}" data-i="${i}">${a.t}</button>`).join('')}</div></div>`; this.over.hidden = false; this.over.querySelectorAll('[data-i]').forEach(b => { b.onclick = () => { sfx('click'); this.over.hidden = true; acts[b.dataset.i].f(); }; }); }
  perks(list, have, pick) { this.box('<h2>Choisis un bonus</h2><div class="perks">' + list.map(p => `<button class="perk" data-p="${p.id}">${svg(p.id)}<b>${p.name}${have[p.id] ? ` ×${have[p.id] + 1}` : ''}</b><span>${p.desc}</span></button>`).join('') + '</div>', [], true); this.over.querySelectorAll('[data-p]').forEach(b => { b.onclick = () => { sfx('buy'); this.over.hidden = true; pick(b.dataset.p); }; }); }
  result(r, acts) {
    const facts = [['Robots', r.kills], ['Temps', clock(r.time)], ['Précision', Math.round(r.acc * 100) + ' %']].map(([a, b]) => `<div><b>${b}</b>${a}</div>`).join('');
    this.box(r.mission ? `<h2>${r.win ? 'Mission réussie' : 'Mission échouée'}</h2>${r.win ? `<div class="stars">${stars(r.stars)}</div>` : ''}<p>${r.win ? `2e étoile : moins de ${clock(r.mission.par)}. 3e étoile : ${Math.round(D.PRECISION * 100)} % de précision.` : 'Améliore une arme dans l\'Arsenal, puis retente ta chance.'}</p><div class="facts">${facts}</div><div class="big">${svg('cr')}+${money(r.credits)}</div>` : `<h2>Vague ${r.wave}</h2><p>${r.record ? 'Nouveau record sur cette carte !' : `Record : vague ${save.best[r.map]}`}</p><div class="facts">${facts}</div><div class="big">${svg('cr')}+${money(r.credits)}</div>`, acts);
  }
}
