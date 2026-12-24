// Arcado : liste des jeux, sauvegarde commune, mise à jour automatique.
const read = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };

// Ajouter un jeu : un dossier, une image, une ligne ici, puis `node tools/build.mjs`
const GAMES = [
  { id: 'ferraille', name: 'Ferraille', key: 'ferraille-save', color: '#5c1f14', pos: '38% 40%', about: 'FPS : démonte des robots devenus fous', state: s => { const n = Object.values(s.stars || {}).reduce((a, b) => a + b, 0), w = Math.max(0, ...Object.values(s.best || {})); return [n && `${n} étoile${n > 1 ? 's' : ''} sur 36`, w && `survie : vague ${w}`].filter(Boolean).join(', '); } },
  { id: 'filon', name: 'Filon', key: 'filon-save', color: '#2c1a52', pos: 'center 45%', about: 'Mine, robots et reliques, même hors ligne', state: s => (s.stats?.blocks ? `Étage ${s.floor}, record ${s.stats.best}` : '') },
];
const KEYS = GAMES.map(g => g.key), $ = id => document.getElementById(id);

function render() {
  const recent = localStorage.getItem('arcado-last');
  $('games').innerHTML = [...GAMES].sort((a, b) => (b.id === recent) - (a.id === recent)).map(g => { const s = read(g.key); let t = ''; try { t = s && g.state(s); } catch { /* sauvegarde inattendue */ } return `<a class="game" href="${g.id}/" data-id="${g.id}" style="--gc:${g.color};--art:url(assets/${g.id}.webp);--pos:${g.pos}"><div><h2>${g.name}</h2><p></p></div><span class="go">Jouer</span></a>`.replace('<p></p>', () => `<p>${String(t || g.about).replace(/[<&]/g, '')}</p>`); }).join('');
}
$('games').addEventListener('click', e => { const a = e.target.closest('[data-id]'); if (a) try { localStorage.setItem('arcado-last', a.dataset.id); } catch { /* sans importance */ } });

// Une fenêtre ouverte passe devant tout le reste : le message doit être dedans pour rester visible
function toast(t) { const e = $('toast'); ($('sheet').open ? $('sheet') : document.body).append(e); e.textContent = t; e.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('on'), 2300); }
function sheet(html, acts) { const d = $('sheet'); document.body.append($('toast')); d.innerHTML = html + acts.map((a, i) => `<button class="b ${a.hot ? 'hot' : ''}" data-i="${i}">${a.t}</button>`).join(''); d.querySelectorAll('[data-i]').forEach(b => { b.onclick = () => { if (acts[b.dataset.i].f?.(d) !== false) { document.body.append($('toast')); d.close(); } }; }); if (!d.open) d.showModal(); }

const pack = () => 'ARCADO1:' + btoa(JSON.stringify(Object.fromEntries(KEYS.map(k => [k, read(k)]).filter(x => x[1]))));
/** Accepte un code Arcado, ou un ancien code Filon. */
function unpack(code) {
  try {
    const m = code.trim().match(/^(ARCADO1|FILON1):([\w+/=]+)$/); if (!m) return false;
    const data = JSON.parse(atob(m[2])), all = m[1] === 'FILON1' ? { 'filon-save': data } : data; let n = 0;
    for (const k of KEYS) if (all[k] && typeof all[k] === 'object') { localStorage.setItem(k, JSON.stringify(all[k])); n++; }
    return n > 0;
  } catch { return false; }
}
$('more').addEventListener('click', () => sheet('<h2>Sauvegarde</h2><p>Un seul code garde ta progression dans tous les jeux. Copie-le dans tes Notes. Pour restaurer une partie, colle ton code ici. Les codes de Filon marchent aussi.</p><textarea autocapitalize="off" autocorrect="off" spellcheck="false" aria-label="Code de sauvegarde"></textarea>', [
  { t: 'Copier mon code', hot: true, f: d => { const a = d.querySelector('textarea'); a.value = pack(); (navigator.clipboard?.writeText(a.value) || Promise.reject()).then(() => toast('Code copié'), () => { a.select(); toast('Sélectionne le code pour le copier'); }); return false; } },
  { t: 'Restaurer ce code', f: d => { if (!unpack(d.querySelector('textarea').value)) { toast("Ce code n'est pas valide"); return false; } render(); toast('Progression restaurée'); } }, { t: 'Fermer' }]));

render(); addEventListener('pageshow', render);
document.addEventListener('gesturestart', e => e.preventDefault());

// Hors de l'écran d'accueil, on explique l'installation une seule fois
const alone = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
if (/iPhone|iPad|iPod/.test(navigator.userAgent) && !alone && !localStorage.getItem('arcado-hint')) { localStorage.setItem('arcado-hint', '1'); sheet("<h2>Installe Arcado</h2><p>Dans Safari, touche <b>Partager</b>, puis <b>Sur l'écran d'accueil</b>. Joue ensuite depuis l'icône : sa progression est séparée de celle de Safari.</p>", [{ t: 'Compris', hot: true }]); }

navigator.storage?.persist?.().catch(() => {});
if ('serviceWorker' in navigator) {
  // Une nouvelle version vient de s'installer : le menu se recharge tout seul, sauf si une fenêtre est ouverte
  const had = !!navigator.serviceWorker.controller; let done = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && !done && !$('sheet').open) { done = true; location.reload(); } });
  navigator.serviceWorker.register('sw.js').then(r => { document.addEventListener('visibilitychange', () => { if (!document.hidden) r.update().catch(() => {}); }); }).catch(() => {});
}
