// Sauvegarde locale de Ferraille.
const KEY = 'ferraille-save';
const fresh = () => ({
  v: 1, credits: 0, weapons: { moustique: 1, corsaire: 1 }, load: ['corsaire', 'moustique'], gear: {}, stars: {}, best: {}, kills: 0,
  set: { sens: 1, auto: true, assist: true, sfx: true, music: true, invert: false, quality: 'auto' },
});
export let save = fresh();
try {
  const s = JSON.parse(localStorage.getItem(KEY));
  if (s && typeof s === 'object') {
    for (const k of Object.keys(save)) {
      const a = save[k], b = s[k];
      if (Array.isArray(a)) { if (Array.isArray(b) && b.length === a.length) save[k] = b; } else if (a && typeof a === 'object') { if (b && typeof b === 'object') Object.assign(a, b); } else if (typeof a === typeof b) save[k] = b;
    }
  }
} catch { /* sauvegarde illisible : on repart de zéro */ }
save.load = save.load.map((id, i) => (save.weapons[id] ? id : ['corsaire', 'moustique'][i]));
export function store() { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* stockage indisponible */ } }
