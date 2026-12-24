// Réglages de jeu de Ferraille : armes, ennemis, missions, bonus.

export const WEAPONS = [
  { id: 'moustique', name: 'Moustique', kind: 'Pistolet', price: 0, dmg: 24, rpm: 330, mag: 14, reserve: Infinity, reload: 1.15, hip: .014, ads: .004, kick: .9, range: 40, zoom: 1.25, sound: 'pistol', hint: 'Munitions infinies' },
  { id: 'corsaire', name: 'Corsaire', kind: "Fusil d'assaut", price: 0, dmg: 21, rpm: 600, mag: 30, reserve: 180, reload: 1.75, hip: .024, ads: .006, kick: .55, range: 60, zoom: 1.5, auto: true, sound: 'rifle', hint: 'Fiable à toutes les distances' },
  { id: 'abeille', name: 'Abeille', kind: 'Mitraillette', price: 900, dmg: 14, rpm: 920, mag: 36, reserve: 216, reload: 1.5, hip: .03, ads: .014, kick: .35, range: 32, zoom: 1.3, auto: true, move: 1.08, sound: 'smg', hint: 'Très rapide, idéale en mouvement' },
  { id: 'tonnerre', name: 'Tonnerre', kind: 'Fusil à pompe', price: 1800, dmg: 13, pellets: 9, rpm: 82, mag: 6, reserve: 42, reload: 2.2, hip: .06, ads: .045, kick: 2.6, range: 18, zoom: 1.2, pump: true, sound: 'shotgun', hint: 'Dévastateur de près' },
  { id: 'faucon', name: 'Faucon', kind: 'Fusil de précision', price: 3200, dmg: 170, rpm: 50, mag: 5, reserve: 35, reload: 2.3, hip: .07, ads: 0, kick: 3, range: 100, zoom: 4, scope: true, pierce: true, pump: true, sound: 'sniper', hint: 'Traverse plusieurs robots' },
  { id: 'marteau', name: 'Marteau', kind: 'Lance-roquettes', price: 5500, dmg: 230, rpm: 60, mag: 1, reserve: 16, reload: 1.9, hip: .02, ads: .004, kick: 3.4, range: 80, zoom: 1.3, rocket: 4.4, sound: 'rocket', hint: 'Explose sur une large zone' },
];
export const WEAPON_MAX = 10;
export const weaponDmg = (w, l) => w.dmg * (1 + .13 * (l - 1));
export const weaponUp = (w, l) => Math.round((180 + w.price * .12) * Math.pow(1.42, l - 1) / 10) * 10;

export const GEAR = [
  { id: 'armor', name: 'Blindage', desc: l => `${100 + l * 12} points de vie`, cost: 300 },
  { id: 'grenades', name: 'Ceinture', desc: l => `${2 + l} grenades`, cost: 350, max: 4 },
  { id: 'hands', name: 'Gants rapides', desc: l => `Rechargement ${l * 6} % plus court`, cost: 300 },
  { id: 'boots', name: 'Bottes', desc: l => `Déplacement +${l * 3} %`, cost: 250 },
  { id: 'magnet', name: 'Récupérateur', desc: l => `Crédits gagnés +${l * 10} %`, cost: 400 },
];
export const GEAR_MAX = 6;
export const gearCost = (g, l) => Math.round(g.cost * Math.pow(1.6, l) / 10) * 10;

// hits : sphères [décalage y, décalage avant, rayon, multiplicateur]
export const ENEMIES = {
  rodeur: { name: 'Rôdeur', hp: 62, speed: 2.7, r: .38, h: 1.8, range: 17, keep: 7, dmg: 5, cd: 1.8, burst: 3, gap: .13, bolt: 21, credits: 8, hits: [[1.64, 0, .2, 2], [1.22, 0, .36, 1], [.75, 0, .27, 1], [.32, 0, .25, 1]] },
  punaise: { name: 'Punaise', hp: 30, speed: 5.2, r: .4, h: .7, range: 1.7, keep: 0, dmg: 19, credits: 6, boom: 3.2, hits: [[.38, 0, .38, 1]] },
  frelon: { name: 'Frelon', hp: 40, speed: 4.2, r: .4, h: .4, fly: 2.7, range: 15, keep: 8, dmg: 4, cd: 1.7, burst: 2, gap: .16, bolt: 23, credits: 9, hits: [[0, .2, .2, 2], [0, 0, .38, 1]] },
  blinde: { name: 'Blindé', hp: 300, speed: 1.55, r: .6, h: 2.2, range: 20, keep: 6, dmg: 3, cd: 2.6, burst: 14, gap: .085, bolt: 25, credits: 26, twin: true, hits: [[2.0, 0, .24, 2], [1.5, 0, .55, 1], [.95, 0, .42, 1], [.4, 0, .36, 1]] },
  veilleur: { name: 'Veilleur', hp: 75, speed: 2, r: .4, h: 1.9, range: 50, keep: 16, dmg: 24, cd: 3.4, laser: 1.5, credits: 16, hits: [[1.72, 0, .27, 2], [1.25, 0, .22, 1], [.75, 0, .34, 1]] },
  colosse: { name: 'Colosse', hp: 2100, speed: 1.75, r: .8, h: 4, range: 30, keep: 7, dmg: 3, cd: 3.2, burst: 12, gap: .075, bolt: 24, credits: 320, twin: true, boss: true, hits: [[2.85, .55, .34, 2.5], [3.78, 0, .44, 1.6], [2.8, 0, .95, 1], [1.8, 0, .7, 1], [.8, 0, .7, 1]] },
};

export const MAPS = {
  depot: { name: 'Dépôt 7', sub: 'Port de fret au coucher du soleil', c: '#e2703a' },
  canyon: { name: 'Canyon Rouille', sub: 'Forage abandonné dans le désert', c: '#d9a12b' },
  givre: { name: 'Base Givre', sub: 'Station polaire en pleine nuit', c: '#4aa8e0' },
};

// mix : poids d'apparition. par : temps à battre pour la 2e étoile, en secondes.
export const MISSIONS = [
  { map: 'depot', name: 'Premier contact', type: 'elim', n: 14, lvl: 0, cap: 4, par: 95, reward: 260, mix: { rodeur: 5, punaise: 1 } },
  { map: 'depot', name: 'Nid de punaises', type: 'elim', n: 24, lvl: 1, cap: 6, par: 120, reward: 320, mix: { rodeur: 2, punaise: 5 } },
  { map: 'depot', name: 'Couper le courant', type: 'gens', lvl: 2, cap: 4, par: 130, reward: 400, mix: { rodeur: 5, punaise: 2, frelon: 2 } },
  { map: 'depot', name: 'Le Colosse', type: 'boss', lvl: 2, cap: 1, par: 150, reward: 800, mix: { rodeur: 3, punaise: 2 } },
  { map: 'canyon', name: 'Tempête de sable', type: 'elim', n: 28, lvl: 4, cap: 7, par: 150, reward: 480, mix: { rodeur: 5, frelon: 4, punaise: 2 } },
  { map: 'canyon', name: 'Tenir la position', type: 'hold', time: 60, lvl: 5, cap: 5, par: 100, reward: 540, mix: { rodeur: 5, punaise: 4, blinde: 1 } },
  { map: 'canyon', name: 'Puits à sec', type: 'gens', lvl: 6, cap: 4, par: 140, reward: 600, mix: { rodeur: 4, frelon: 3, blinde: 2 } },
  { map: 'canyon', name: 'Colosse du désert', type: 'boss', lvl: 7, cap: 3, par: 170, reward: 1200, mix: { rodeur: 4, frelon: 3 } },
  { map: 'givre', name: 'Lignes de mire', type: 'elim', n: 32, lvl: 9, cap: 8, par: 180, reward: 720, mix: { rodeur: 5, veilleur: 3, punaise: 2 } },
  { map: 'givre', name: 'Garder la flamme', type: 'hold', time: 75, lvl: 10, cap: 6, par: 125, reward: 800, mix: { rodeur: 4, punaise: 4, veilleur: 1, blinde: 2 } },
  { map: 'givre', name: 'Panne générale', type: 'gens', lvl: 11, cap: 5, par: 150, reward: 900, mix: { rodeur: 3, frelon: 3, veilleur: 2, blinde: 2 } },
  { map: 'givre', name: 'Dernier Colosse', type: 'boss', lvl: 10, cap: 2, par: 200, reward: 2000, mix: { rodeur: 3, veilleur: 1, frelon: 3 } },
];
export const OBJECTIVE = {
  elim: m => `Détruis ${m.n} robots`, gens: () => 'Détruis les 3 générateurs',
  hold: m => `Tiens la zone ${m.time} secondes`, boss: () => 'Abats le Colosse',
};
export const PRECISION = .4; // 3e étoile

/** Composition d'une vague de survie : liste de types, boss compris. */
export function wave(k, rnd = Math.random) {
  const mix = { rodeur: 6, punaise: k > 1 ? 4 : 0, frelon: k > 2 ? 3 : 0, veilleur: k > 5 ? 1.5 : 0, blinde: k > 3 ? 1 + k * .12 : 0 };
  const out = Array.from({ length: Math.min(44, 5 + Math.round(k * 2.2)) }, () => pick(mix, rnd));
  if (k % 5 === 0) for (let i = 0; i < Math.min(3, Math.ceil(k / 15)); i++) out.splice(2, 0, 'colosse');
  return out;
}
export function pick(mix, rnd = Math.random) {
  let x = rnd() * Object.values(mix).reduce((a, b) => a + b, 0);
  for (const [k, v] of Object.entries(mix)) if ((x -= v) < 0) return k;
  return 'rodeur';
}

// Bonus de survie, à choisir après chaque vague
export const PERKS = [
  { id: 'dmg', name: 'Balles lourdes', desc: 'Dégâts +20 %' },
  { id: 'rate', name: 'Gâchette folle', desc: 'Cadence de tir +12 %' },
  { id: 'reload', name: 'Main leste', desc: 'Rechargement 20 % plus court' },
  { id: 'mag', name: 'Gros chargeurs', desc: 'Chargeurs +30 %' },
  { id: 'hp', name: 'Plaques en plus', desc: 'Vie maximum +30, soin complet' },
  { id: 'regen', name: 'Nanorobots', desc: 'La vie remonte deux fois plus vite' },
  { id: 'head', name: 'Œil de lynx', desc: 'Points faibles : dégâts +35 %' },
  { id: 'leech', name: 'Siphon', desc: '+4 points de vie par robot détruit' },
  { id: 'speed', name: 'Vérins', desc: 'Déplacement +10 %' },
  { id: 'nade', name: 'Artificier', desc: '+2 grenades, explosions +25 %' },
  { id: 'spark', name: 'Court-circuit', desc: 'Chaque robot détruit électrocute ses voisins' },
];
