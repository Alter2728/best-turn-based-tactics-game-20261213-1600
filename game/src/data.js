// Thornwick Sigil — classes, terrain and the four campaign missions.
// Terrain chars: . plain  F forest(cover)  H hill  ~ water  # wall  S shrine  B bridge
export const W = 13, H = 9;

export const TERRAIN = {
  '.': { name: 'Meadow', cost: 1, cover: 0, def: 0 },
  'F': { name: 'Thornwood', cost: 2, cover: 25, def: 2 },
  'H': { name: 'High ground', cost: 2, cover: 10, def: 1, high: true },
  '~': { name: 'River', cost: 99, cover: 0, def: 0 },
  '#': { name: 'Ruined wall', cost: 99, cover: 0, def: 0 },
  'S': { name: 'Sigil shrine', cost: 1, cover: 15, def: 1, shrine: true },
  'B': { name: 'Bridge', cost: 1, cover: 0, def: 0 },
};

export const CLASSES = {
  knight: { label: 'Knight', glyph: 'K', color: '#4a7fc9', hp: 30, move: 4, range: [1, 1], atk: 11, def: 5, hit: 88, spd: 5,
    ability: 'Shieldwall', abilityText: 'Gain +6 DEF until next turn and taunt nearby foes.' },
  archer: { label: 'Archer', glyph: 'A', color: '#58a65c', hp: 20, move: 5, range: [2, 3], atk: 10, def: 2, hit: 92, spd: 8,
    ability: 'Pinning Shot', abilityText: 'A shot that also roots the target (move 0 next turn).' },
  mage: { label: 'Ember Mage', glyph: 'M', color: '#b45cc9', hp: 18, move: 4, range: [1, 2], atk: 13, def: 1, hit: 86, spd: 6,
    ability: 'Ember Nova', abilityText: 'Blast a 3x3 area at range 2-3. Friendly fire!' },
  cleric: { label: 'Cleric', glyph: 'C', color: '#e3c75a', hp: 21, move: 5, range: [1, 2], atk: 7, def: 3, hit: 90, spd: 7,
    ability: 'Mend', abilityText: 'Restore 14 HP to an ally within range 3.' },
  rogue: { label: 'Rogue', glyph: 'R', color: '#3fbfae', hp: 22, move: 6, range: [1, 1], atk: 10, def: 3, hit: 95, spd: 10,
    ability: 'Backstab', abilityText: 'Passive: +6 damage striking from forest or behind an ally\u2019s foe.' },
  husk:   { label: 'Thorn Husk', glyph: 'h', color: '#8a5a3b', hp: 20, move: 4, range: [1, 1], atk: 9, def: 3, hit: 82, spd: 4 },
  spitter:{ label: 'Spitter', glyph: 's', color: '#7a9a2e', hp: 16, move: 4, range: [2, 3], atk: 9, def: 1, hit: 84, spd: 6 },
  brute:  { label: 'Brute', glyph: 'B', color: '#a03d34', hp: 36, move: 3, range: [1, 1], atk: 14, def: 4, hit: 78, spd: 3 },
  hexer:  { label: 'Hexer', glyph: 'x', color: '#6b4a9e', hp: 17, move: 4, range: [1, 2], atk: 12, def: 1, hit: 85, spd: 6 },
  wraith: { label: 'Wraith', glyph: 'w', color: '#5a6b7a', hp: 18, move: 6, range: [1, 1], atk: 11, def: 2, hit: 90, spd: 9 },
  boss:   { label: 'The Briar King', glyph: '\u265b', color: '#7a1f2b', hp: 58, move: 4, range: [1, 2], atk: 15, def: 5, hit: 86, spd: 7 },
};

export const HEROES = [
  { cls: 'knight', name: 'Ser Branna' },
  { cls: 'archer', name: 'Fenwick' },
  { cls: 'mage', name: 'Odile' },
  { cls: 'cleric', name: 'Mother Sef' },
  { cls: 'rogue', name: 'Pell' },
];

export const MISSIONS = [
  {
    name: 'Mission 1 — The Thornwood Road', objective: 'rout',
    objectiveText: 'Rout the husks ambushing the road. Forest gives cover: -25% to be hit, +2 DEF.',
    turnLimit: 14,
    map: [
      '.............',
      '..FF....FF...',
      '..FF..HH..F..',
      '.....HH......',
      '.F........F..',
      '.F...##...F..',
      '.....##......',
      '..FF.....FF..',
      '.............',
    ],
    heroes: [[1, 7], [2, 8], [0, 8], [1, 8], [3, 7]],
    enemies: [['husk', 9, 2], ['husk', 10, 4], ['husk', 8, 5], ['spitter', 11, 1], ['husk', 10, 7], ['spitter', 11, 6]],
  },
  {
    name: 'Mission 2 — Ford of the Sigil', objective: 'seize',
    objectiveText: 'Seize the Sigil shrine (stand a hero on it at turn end) or rout the foe. The river can only be crossed at the bridge.',
    turnLimit: 16,
    map: [
      '......~......',
      '..FF..~..FF..',
      '......~......',
      '.HH...~...H..',
      '......B..S...',
      '.HH...~......',
      '......~..FF..',
      '..FF..~..FF..',
      '......~......',
    ],
    heroes: [[1, 4], [2, 3], [1, 6], [2, 5], [3, 4]],
    enemies: [['husk', 8, 3], ['husk', 9, 5], ['spitter', 10, 2], ['hexer', 11, 4], ['husk', 8, 6], ['wraith', 10, 7], ['spitter', 11, 6]],
  },
  {
    name: 'Mission 3 — Ruins of Thornwick', objective: 'rout',
    objectiveText: 'Clear the ruins. Wraiths are fast, brutes hit like falling oaks — kite them through the walls.',
    turnLimit: 16,
    map: [
      '.##.......##.',
      '.#..FF.FF..#.',
      '....F...F....',
      '..#..HHH..#..',
      '..#..HSH..#..',
      '..#..HHH..#..',
      '....F...F....',
      '.#..FF.FF..#.',
      '.##.......##.',
    ],
    heroes: [[1, 4], [2, 7], [0, 7], [1, 7], [2, 1]],
    enemies: [['wraith', 10, 1], ['brute', 9, 4], ['hexer', 11, 3], ['husk', 8, 2], ['husk', 8, 6], ['spitter', 11, 6], ['wraith', 10, 7], ['hexer', 9, 7]],
  },
  {
    name: 'Mission 4 — The Briar King', objective: 'boss',
    objectiveText: 'Defeat the Briar King on his shrine. He strikes at range 2 — do not cluster for his court.',
    turnLimit: 18,
    map: [
      '....FF.FF....',
      '..F.......F..',
      '....##.##....',
      '.H...#S#...H.',
      '.H....B....H.',
      '....##.##....',
      '..F..~~~..F..',
      '.....~B~.....',
      '.............',
    ],
    heroes: [[4, 8], [6, 8], [8, 8], [5, 8], [7, 8]],
    enemies: [['boss', 6, 3], ['brute', 4, 4], ['brute', 8, 4], ['hexer', 3, 2], ['hexer', 9, 2], ['wraith', 2, 5], ['wraith', 10, 5], ['spitter', 6, 1]],
  },
];

export function skirmishMission(rng) {
  const kinds = ['husk', 'spitter', 'hexer', 'wraith', 'brute'];
  const enemies = [];
  const used = new Set();
  for (let i = 0; i < 8; i++) {
    let x, y, k;
    do { x = 8 + Math.floor(rng() * 5); y = Math.floor(rng() * 9); k = x + ',' + y; } while (used.has(k));
    used.add(k);
    enemies.push([kinds[Math.floor(rng() * kinds.length)], x, y]);
  }
  return {
    name: 'Skirmish — Seeded Field', objective: 'rout',
    objectiveText: 'Rout the seeded warband. Same seed, same field (?seed=123).',
    turnLimit: 16,
    map: MISSIONS[Math.floor(rng() * 3)].map,
    heroes: [[1, 4], [2, 3], [1, 6], [2, 5], [3, 4]],
    enemies,
  };
}
