// Thornwick Sigil — battle state, movement ranges, combat forecast and resolution.
import { W, H, TERRAIN, CLASSES, HEROES, MISSIONS, skirmishMission } from './data.js';

export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

let nextId = 1;
export function makeUnit(cls, name, side, x, y, level = 1) {
  const c = CLASSES[cls];
  const bonus = (level - 1) * 2;
  return {
    id: nextId++, cls, name, side, x, y, level,
    hp: c.hp + bonus, maxHp: c.hp + bonus, move: c.move, range: c.range,
    atk: c.atk + (level - 1), def: c.def, hit: c.hit, spd: c.spd,
    acted: false, moved: false, cd: 0, rooted: false, shield: 0, xp: 0, flash: 0,
  };
}

export const G = {
  screen: 'title', overlay: null, missionIndex: 0, mission: null, map: [],
  units: [], turn: 1, phase: 'player', selected: null, mode: 'move',
  reachable: new Map(), targets: [], preview: null, cursor: { x: 1, y: 4 },
  danger: false, log: [], score: 0, kills: 0, muted: false, busy: false,
  unlocked: 1, levels: {}, floats: [], beams: [], result: null, seed: 20261213,
  rng: makeRng(20261213), hover: null,
};

export function terrainAt(x, y) { return TERRAIN[G.map[y]?.[x] ?? '.']; }
export function unitAt(x, y) { return G.units.find((u) => u.hp > 0 && u.x === x && u.y === y); }
export function alive(side) { return G.units.filter((u) => u.hp > 0 && u.side === side); }
export const key = (x, y) => x + ',' + y;
export const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

export function logLine(text) {
  G.log.unshift(text);
  G.log = G.log.slice(0, 6);
}

export function startMission(index, seed = G.seed) {
  G.seed = seed;
  G.rng = makeRng(seed + index * 7919);
  G.missionIndex = index;
  G.mission = index < 0 ? skirmishMission(makeRng(seed)) : MISSIONS[index];
  G.map = G.mission.map;
  G.units = [];
  G.mission.heroes.forEach(([x, y], i) => {
    const h = HEROES[i];
    G.units.push(makeUnit(h.cls, h.name, 'ally', x, y, G.levels[h.name] || 1));
  });
  for (const [cls, x, y] of G.mission.enemies) {
    G.units.push(makeUnit(cls, CLASSES[cls].label, 'enemy', x, y, 1 + Math.floor(Math.max(0, index) / 2)));
  }
  G.turn = 1; G.phase = 'player'; G.selected = null; G.preview = null;
  G.score = 0; G.kills = 0; G.result = null; G.overlay = null; G.busy = false;
  G.screen = 'play'; G.log = [];
  G.cursor = { x: G.units[0].x, y: G.units[0].y };
  logLine(`${G.mission.name} begins. Your move, commander.`);
}

export function reachableTiles(unit) {
  const out = new Map();
  if (unit.rooted) { out.set(key(unit.x, unit.y), { x: unit.x, y: unit.y, cost: 0, path: [] }); return out; }
  const frontier = [{ x: unit.x, y: unit.y, cost: 0, path: [] }];
  const seen = new Map([[key(unit.x, unit.y), 0]]);
  while (frontier.length) {
    frontier.sort((a, b) => a.cost - b.cost);
    const cur = frontier.shift();
    out.set(key(cur.x, cur.y), cur);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = cur.x + dx, y = cur.y + dy;
      if (x < 0 || y < 0 || x >= W || y >= H) continue;
      const t = terrainAt(x, y);
      if (t.cost >= 99) continue;
      const occ = unitAt(x, y);
      if (occ && occ.side !== unit.side) continue;
      const cost = cur.cost + t.cost;
      if (cost > unit.move) continue;
      if (seen.has(key(x, y)) && seen.get(key(x, y)) <= cost) continue;
      seen.set(key(x, y), cost);
      frontier.push({ x, y, cost, path: [...cur.path, { x, y }] });
    }
  }
  for (const [k, v] of [...out]) {
    const occ = unitAt(v.x, v.y);
    if (occ && occ !== unit) out.delete(k);
  }
  return out;
}

export function targetsFrom(unit, from = unit) {
  const foes = alive(unit.side === 'ally' ? 'enemy' : 'ally');
  return foes.filter((f) => {
    const d = Math.abs(f.x - from.x) + Math.abs(f.y - from.y);
    return d >= unit.range[0] && d <= unit.range[1];
  });
}

export function forecast(att, def, from = att) {
  const dt = terrainAt(def.x, def.y);
  const at = terrainAt(from.x, from.y);
  let dmg = att.atk - def.def - dt.def - (def.shield || 0);
  if (at.high) dmg += 2;
  let note = '';
  if (att.cls === 'rogue' && (G.map[from.y][from.x] === 'F' || alive(att.side).some((a) => a !== att && dist(a, def) === 1))) {
    dmg += 6; note = 'Backstab +6. ';
  }
  dmg = Math.max(1, dmg);
  const hit = Math.max(30, Math.min(99, att.hit - dt.cover + (at.high ? 10 : 0)));
  const d = Math.abs(def.x - from.x) + Math.abs(def.y - from.y);
  const canCounter = def.hp > dmg && d >= def.range[0] && d <= def.range[1];
  const counter = canCounter ? Math.max(1, def.atk - att.def - at.def - (att.shield || 0)) : 0;
  return { dmg, hit, crit: 10, counter, note, cover: dt.cover, terrain: dt.name };
}

export function floatText(x, y, text, color = '#fff') {
  G.floats.push({ x, y, text, color, t: 0 });
}

export function strike(att, def, opts = {}) {
  const f = forecast(att, def);
  const roll = Math.floor(G.rng() * 100);
  G.beams.push({ x1: att.x, y1: att.y, x2: def.x, y2: def.y, t: 0, color: att.side === 'ally' ? '#ffd76b' : '#ff8a6b' });
  if (roll >= f.hit && !opts.sure) {
    floatText(def.x, def.y, `MISS (${f.hit}%)`, '#cfd8c8');
    logLine(`${att.name} misses ${def.name} — ${f.terrain} cover (${f.hit}% to hit).`);
    return { hit: false, dmg: 0, killed: false };
  }
  const crit = G.rng() * 100 < f.crit;
  const dmg = Math.round(f.dmg * (crit ? 1.6 : 1) * (0.9 + G.rng() * 0.2));
  def.hp -= dmg; def.flash = 1;
  floatText(def.x, def.y, `${crit ? 'CRIT ' : ''}-${dmg}`, crit ? '#ffb46b' : '#ff6b5e');
  logLine(`${att.name} hits ${def.name} for ${dmg}${crit ? ' (critical!)' : ''}.`);
  const killed = def.hp <= 0;
  if (killed) {
    floatText(def.x, def.y, 'FALLEN', '#f4d98a');
    logLine(`${def.name} falls.`);
    if (att.side === 'ally') { G.kills++; G.score += 100 + def.maxHp; att.xp += 2; }
  } else if (att.side === 'ally') att.xp += 1;
  if (!killed && !opts.noCounter) {
    const d = dist(att, def);
    if (d >= def.range[0] && d <= def.range[1]) {
      const cf = forecast(def, att);
      if (G.rng() * 100 < cf.hit) {
        const cd = Math.max(1, Math.round(cf.dmg * (0.9 + G.rng() * 0.2)));
        att.hp -= cd; att.flash = 1;
        floatText(att.x, att.y, `-${cd}`, '#ff6b5e');
        logLine(`${def.name} counters ${att.name} for ${cd}.`);
        if (att.hp <= 0) logLine(`${att.name} falls to the counter!`);
      } else {
        floatText(att.x, att.y, 'COUNTER MISSED', '#cfd8c8');
        logLine(`${def.name}\u2019s counter misses.`);
      }
    }
  }
  checkEnd();
  return { hit: true, dmg, killed };
}

export function checkEnd() {
  if (G.screen !== 'play' || G.result) return;
  const foes = alive('enemy'), heroes = alive('ally');
  const bossDown = G.mission.objective === 'boss' && !foes.some((u) => u.cls === 'boss');
  if (foes.length === 0 || bossDown) return finish(true, bossDown ? 'The Briar King is unmade.' : 'The field is yours.');
  if (heroes.length === 0) return finish(false, 'Your company has fallen.');
}

export function finish(won, why) {
  if (G.result) return;
  const turnBonus = won ? Math.max(0, (G.mission.turnLimit - G.turn + 1) * 40) : 0;
  const survivorBonus = alive('ally').length * 60;
  G.score += turnBonus + survivorBonus;
  G.result = { won, why, turnBonus, survivorBonus, turns: G.turn, kills: G.kills, score: G.score };
  G.screen = 'over';
  if (won) {
    for (const h of alive('ally')) {
      if (h.xp >= 3) { G.levels[h.name] = (G.levels[h.name] || 1) + 1; }
    }
    if (G.missionIndex >= 0) G.unlocked = Math.max(G.unlocked, Math.min(MISSIONS.length, G.missionIndex + 2));
    try {
      const best = Number(localStorage.getItem('thornwick-best') || 0);
      if (G.score > best) localStorage.setItem('thornwick-best', String(G.score));
    } catch { /* storage optional */ }
  }
}

export function endPlayerTurn() {
  // Seize check before the enemy phase.
  if (G.mission.objective === 'seize') {
    const onShrine = alive('ally').some((u) => terrainAt(u.x, u.y).shrine);
    if (onShrine) { finish(true, 'The Sigil shrine is seized.'); return 'over'; }
  }
  for (const u of alive('ally')) { u.acted = true; }
  G.selected = null; G.preview = null;
  G.phase = 'enemy';
  return 'enemy';
}

export function beginPlayerTurn() {
  G.turn++;
  if (G.turn > G.mission.turnLimit) { finish(false, `Turn ${G.mission.turnLimit} passed — the thorns close in.`); return; }
  for (const u of G.units) {
    if (u.side === 'ally') { u.acted = false; u.moved = false; u.shield = 0; }
    if (u.cd > 0) u.cd--;
  }
  G.phase = 'player';
  logLine(`Turn ${G.turn}. Your move.`);
  // Shrine mending at dawn of the turn.
  for (const u of alive('ally')) if (terrainAt(u.x, u.y).shrine && u.hp < u.maxHp) {
    u.hp = Math.min(u.maxHp, u.hp + 5); floatText(u.x, u.y, '+5 shrine', '#9fd08a');
  }
}

export function dangerTiles() {
  const set = new Set();
  for (const e of alive('enemy')) {
    for (const t of reachableTiles(e).values()) {
      for (let dx = -e.range[1]; dx <= e.range[1]; dx++) {
        for (let dy = -e.range[1]; dy <= e.range[1]; dy++) {
          const d = Math.abs(dx) + Math.abs(dy);
          if (d < e.range[0] || d > e.range[1]) continue;
          const x = t.x + dx, y = t.y + dy;
          if (x >= 0 && y >= 0 && x < W && y < H) set.add(key(x, y));
        }
      }
    }
  }
  return set;
}
