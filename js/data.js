// Données statiques du jeu : biomes, robots, reliques, talents, succès…

export const FLOORS_PER_BIOME = 10;
export const BLOCKS_PER_FLOOR = 8;
export const BOSS_EVERY = 5;

export const BIOMES = [
  { name: "Carrière d'argile", ore: 'Cuivre', rock: '#b06c48', oreC: '#ffa45e', bg: ['#5b2f3a', '#2c1626'], boss: 'Grogneterre' },
  { name: 'Galerie moussue', ore: 'Jade', rock: '#62825a', oreC: '#7df5b0', bg: ['#1f4a45', '#0f2429'], boss: 'Vieux Lichen' },
  { name: 'Grotte bleue', ore: 'Saphir', rock: '#4d6d9c', oreC: '#7fd0ff', bg: ['#23407a', '#121b3f'], boss: 'Abyssor' },
  { name: "Veine d'améthyste", ore: 'Améthyste', rock: '#715a9c', oreC: '#da9dff', bg: ['#4a2a70', '#1f1238'], boss: 'Dame Prisme' },
  { name: 'Chambre de sel', ore: 'Quartz rose', rock: '#c48d98', oreC: '#ffe6ee', bg: ['#8a4a63', '#3a1c34'], boss: 'Le Saunier' },
  { name: 'Forge de lave', ore: 'Rubis', rock: '#5a3840', oreC: '#ff6a45', bg: ['#8a2a1c', '#2b0d14'], boss: 'Braisemâche' },
  { name: 'Glacier enfoui', ore: 'Cyanite', rock: '#7eb0c8', oreC: '#e6fcff', bg: ['#2b7391', '#10304a'], boss: 'Frimas' },
  { name: 'Le Noyau', ore: 'Solarite', rock: '#4b4266', oreC: '#ffdc55', bg: ['#6a3f1c', '#1b1024'], boss: 'Cœur-Ancien' },
];

// body : 0 rond, 1 carré, 2 capsule, 3 scarabée — tool : 0 foret, 1 marteau, 2 laser, 3 pince
export const ROBOTS = [
  { name: 'Taupinet', c: '#e8a13c', body: 0, tool: 0 },
  { name: 'Bip-Foreuse', c: '#4fb0a5', body: 1, tool: 0 },
  { name: 'Casse-Caillou', c: '#d9604c', body: 1, tool: 1 },
  { name: 'Scarabot', c: '#6f9e4b', body: 3, tool: 3 },
  { name: 'Lampion', c: '#f2c94c', body: 0, tool: 2 },
  { name: 'Marteleur', c: '#8c6bc4', body: 2, tool: 1 },
  { name: 'Turbotaupe', c: '#c97b4a', body: 3, tool: 0 },
  { name: 'Laserin', c: '#4a8fd9', body: 2, tool: 2 },
  { name: 'Broyeur', c: '#a3475f', body: 1, tool: 3 },
  { name: 'Magnétor', c: '#5a6fc0', body: 0, tool: 3 },
  { name: 'Vaporin', c: '#b98a5e', body: 2, tool: 0 },
  { name: 'Draguignol', c: '#3f9a6b', body: 3, tool: 2 },
  { name: 'Quantique', c: '#d36fc0', body: 0, tool: 2 },
  { name: 'Titan', c: '#8894a8', body: 1, tool: 1 },
].map((r, i) => ({ ...r, cost: 40 * Math.pow(9, i) * Math.pow(1.06, i * i), dps: 4 * Math.pow(6.8, i) * Math.pow(1.045, i * i) }));

export const PICKS = [
  { name: 'Pioche de bois', c: '#a9865e' }, { name: 'Pioche de cuivre', c: '#e88a4c' },
  { name: 'Pioche de jade', c: '#4fd191' }, { name: 'Pioche de saphir', c: '#58b4f5' },
  { name: "Pioche d'améthyste", c: '#b878f0' }, { name: 'Pioche de quartz', c: '#f5bfd0' },
  { name: 'Pioche de rubis', c: '#f0503a' }, { name: 'Pioche de cyanite', c: '#b8ecf5' },
  { name: 'Pioche solaire', c: '#ffd23c' },
];

// Améliorations d'atelier (en or, remises à zéro à la renaissance)
export const UPS = [
  { id: 'critC', icon: 'target', name: 'Affûtage', cost: 400, g: 2.4, max: 25, desc: l => `Chance de critique +${l} %` },
  { id: 'critD', icon: 'burst', name: 'Contrepoids', cost: 1500, g: 3.6, max: 200, desc: l => `Dégâts critiques +${l * 25} %` },
  { id: 'gold', icon: 'bag', name: 'Grosse sacoche', cost: 2500, g: 4, max: 200, desc: l => `Or gagné +${l * 15} %` },
  { id: 'bot', icon: 'oil', name: 'Huile fine', cost: 4000, g: 4, max: 200, desc: l => `Dégâts des robots +${l * 15} %` },
  { id: 'combo', icon: 'glove', name: 'Gants agrippants', cost: 8000, g: 5, max: 20, desc: l => `Combo maximum ${50 + l * 10}` },
  { id: 'echo', icon: 'wave', name: 'Résonance', cost: 20000, g: 6, max: 15, desc: l => `Chaque coup ajoute ${2 + l} % des robots` },
];

// Alliages : puits infini pour les minerais, conservés à la renaissance
export const ALLOYS = [
  { key: 'tap', v: .25, label: 'Dégâts de pioche' }, { key: 'gold', v: .15, label: 'Or gagné' },
  { key: 'bot', v: .25, label: 'Dégâts des robots' }, { key: 'critD', v: .25, label: 'Dégâts critiques' },
  { key: 'gold', v: .2, label: 'Or gagné' }, { key: 'bossD', v: .3, label: 'Dégâts aux boss' },
  { key: 'bot', v: .4, label: 'Dégâts des robots' }, { key: 'tap', v: .5, label: 'Dégâts de pioche' },
];

export const SKILLS = [
  { id: 'tnt', icon: 'tnt', name: 'Dynamite', floor: 4, cd: 60, dur: 0, desc: 'Explosion immédiate : 25 s de dégâts des robots et 40 coups de pioche' },
  { id: 'frenzy', icon: 'pick', name: 'Frénésie', floor: 8, cd: 180, dur: 15, desc: 'La pioche frappe toute seule 12 fois par seconde' },
  { id: 'over', icon: 'bolt', name: 'Surcharge', floor: 13, cd: 240, dur: 30, desc: 'Robots trois fois plus puissants' },
  { id: 'midas', icon: 'coin', name: 'Midas', floor: 18, cd: 300, dur: 20, desc: 'Or multiplié par 4' },
];

export const RARITY = [
  { name: 'Commune', odds: 60, c: '#8a8f7c' }, { name: 'Rare', odds: 27, c: '#2f86c9' },
  { name: 'Épique', odds: 10, c: '#9a4fd0' }, { name: 'Légendaire', odds: 3, c: '#d98200' },
];
export const RELIC_MAX = 10;
export const CHEST_COST = 30;
export const PITY = 10;

const pct = (v, l) => `+${Math.round(v * l * 1000) / 10} %`.replace('.', ',');
export const RELICS = [
  { id: 'lantern', r: 0, name: 'Lanterne fêlée', fx: { gold: .1 }, desc: l => `Or ${pct(.1, l)}` },
  { id: 'glove', r: 0, name: 'Gant usé', fx: { tap: .15 }, desc: l => `Pioche ${pct(.15, l)}` },
  { id: 'nut', r: 0, name: 'Boulon porte-bonheur', fx: { bot: .15 }, desc: l => `Robots ${pct(.15, l)}` },
  { id: 'flask', r: 0, name: 'Gourde sans fond', fx: { off: .15 }, desc: l => `Gains hors ligne ${pct(.15, l)}` },
  { id: 'sieve', r: 0, name: 'Tamis ancien', fx: { ore: .2 }, desc: l => `Minerais ${pct(.2, l)}` },
  { id: 'compass', r: 1, name: 'Boussole tordue', fx: { golden: .006 }, desc: l => `Rochers dorés ${pct(.006, l)}` },
  { id: 'hourglass', r: 1, name: 'Sablier de poche', fx: { bossT: 1.5 }, desc: l => `Temps de boss +${String(1.5 * l).replace('.', ',')} s` },
  { id: 'tooth', r: 1, name: 'Dent de golem', fx: { bossD: .3 }, desc: l => `Dégâts aux boss ${pct(.3, l)}` },
  { id: 'clover', r: 1, name: 'Trèfle fossile', fx: { critC: .012 }, desc: l => `Chance de critique ${pct(.012, l)}` },
  { id: 'fuse', r: 1, name: 'Mèche lente', fx: { dur: .1 }, desc: l => `Durée des pouvoirs ${pct(.1, l)}` },
  { id: 'eye', r: 2, name: 'Œil de saphir', fx: { critD: .6 }, desc: l => `Dégâts critiques ${pct(.6, l)}` },
  { id: 'engine', r: 2, name: 'Moteur perpétuel', fx: { bot: .5 }, desc: l => `Robots ${pct(.5, l)}` },
  { id: 'mask', r: 2, name: 'Masque doré', fx: { gold: .4 }, desc: l => `Or ${pct(.4, l)}` },
  { id: 'clock', r: 2, name: 'Horloge arrêtée', fx: { cd: .035 }, desc: l => `Recharge des pouvoirs −${pct(.035, l).slice(1)}` },
  { id: 'heart', r: 3, name: 'Cœur de la montagne', fx: { tap: 1, bot: 1 }, desc: l => `Tous les dégâts ${pct(1, l)}` },
  { id: 'crown', r: 3, name: 'Couronne du roi-taupe', fx: { gold: 1 }, desc: l => `Or ${pct(1, l)}` },
  { id: 'star', r: 3, name: "Larme d'étoile", fx: { gem: .3 }, desc: l => `Gemmes des géodes et boss ${pct(.3, l)}` },
];

export const PRESTIGE_FLOOR = 40;
const x = (b, l) => `×${(Math.pow(b, l)).toLocaleString('fr-FR', { maximumFractionDigits: 1 })}`;
export const TALENTS = [
  { id: 'force', icon: 'pick', name: 'Bras de pierre', cost: 1, g: 1.9, max: 99, desc: l => `Dégâts de pioche ${x(1.6, l)}` },
  { id: 'gears', icon: 'bot', name: 'Engrenages éternels', cost: 1, g: 1.9, max: 99, desc: l => `Dégâts des robots ${x(1.6, l)}` },
  { id: 'greed', icon: 'coin', name: 'Avarice', cost: 2, g: 1.9, max: 99, desc: l => `Or gagné ${x(1.5, l)}` },
  { id: 'start', icon: 'down', name: 'Ascenseur', cost: 3, g: 1.7, max: 15, desc: l => `Commence à l'étage ${1 + l * 5}` },
  { id: 'sleep', icon: 'moon', name: 'Équipe de nuit', cost: 2, g: 1.8, max: 8, desc: l => `Hors ligne : ${50 + l * 10} % des gains, ${8 + l * 2} h max` },
  { id: 'time', icon: 'clock', name: 'Sang-froid', cost: 4, g: 2.2, max: 5, desc: l => `Temps de boss +${l * 3} s` },
  { id: 'luck', icon: 'target', name: 'Œil du mineur', cost: 3, g: 1.8, max: 10, desc: l => `Chance de critique +${l * 2} %` },
  { id: 'deal', icon: 'tag', name: 'Marchandage', cost: 4, g: 1.9, max: 10, desc: l => `Coûts en or −${l * 4} %` },
  { id: 'focus', icon: 'bolt', name: 'Concentration', cost: 4, g: 2, max: 8, desc: l => `Recharge des pouvoirs −${l * 5} %` },
  { id: 'vein', icon: 'gem', name: 'Flair des filons', cost: 5, g: 2.2, max: 5, desc: l => `Rochers dorés +${l} %` },
];

export const ACHIEVEMENTS = [
  { id: 'taps', name: 'Poignet de fer', what: 'coups donnés', tiers: [100, 1000, 5000, 20000, 100000] },
  { id: 'blocks', name: 'Démolition', what: 'rochers cassés', tiers: [50, 500, 2500, 10000, 50000] },
  { id: 'best', name: 'Toujours plus bas', what: 'étages atteints', tiers: [10, 25, 50, 80, 120, 200] },
  { id: 'bosses', name: 'Chasseur de golems', what: 'boss vaincus', tiers: [3, 15, 50, 200, 1000] },
  { id: 'crits', name: 'En plein mille', what: 'coups critiques', tiers: [25, 250, 2000, 10000] },
  { id: 'botsBought', name: "Chef d'usine", what: 'niveaux de robots', tiers: [25, 150, 600, 2500, 10000] },
  { id: 'golden', name: "Ruée vers l'or", what: 'rochers dorés', tiers: [3, 20, 100, 500] },
  { id: 'bats', name: 'Attrape-chauve-souris', what: 'chauves-souris attrapées', tiers: [1, 10, 50, 200] },
  { id: 'skills', name: 'Showman', what: 'pouvoirs utilisés', tiers: [5, 50, 250, 1000] },
  { id: 'ores', name: 'Collectionneur', what: 'minerais ramassés', tiers: [100, 1000, 10000, 100000] },
  { id: 'relics', name: 'Archéologue', what: 'reliques trouvées', tiers: [1, 10, 40, 100] },
  { id: 'prestiges', name: 'Éternel recommencement', what: 'renaissances', tiers: [1, 3, 10, 30] },
];

export const MISSIONS = [
  { id: 'taps', text: n => `Donner ${n} coups de pioche`, n: 400, gems: 10 },
  { id: 'blocks', text: n => `Casser ${n} rochers`, n: 80, gems: 10 },
  { id: 'bosses', text: n => `Vaincre ${n} boss`, n: 3, gems: 12 },
  { id: 'crits', text: n => `Réussir ${n} coups critiques`, n: 40, gems: 10 },
  { id: 'botsBought', text: n => `Acheter ${n} niveaux de robots`, n: 40, gems: 8 },
  { id: 'skills', text: n => `Utiliser ${n} pouvoirs`, n: 4, gems: 10 },
  { id: 'bats', text: n => `Attraper ${n} chauves-souris dorées`, n: 2, gems: 12 },
  { id: 'ores', text: n => `Ramasser ${n} minerais`, n: 150, gems: 8 },
];

export const LOGIN = [10, 15, 20, 25, 30, 40, 60]; // gemmes par jour, cycle de 7
