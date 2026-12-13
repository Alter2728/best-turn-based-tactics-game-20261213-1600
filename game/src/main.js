// Thornwick Sigil — input, selection flow, abilities, turn loop, screenshot staging.
import { W, H, CLASSES } from './data.js';
import {
  G, startMission, reachableTiles, targetsFrom, strike, unitAt, alive, key,
  endPlayerTurn, beginPlayerTurn, logLine, floatText, checkEnd, finish,
} from './state.js';
import { drawBoard, TILE, OY } from './render.js';
import { runEnemyPhase } from './ai.js';
import { refreshPanel, showBanner, showTitle, showHelp, showPause, showResult, hideOverlay } from './ui.js';
import { sfx } from './audio.js';

const canvas = document.querySelector('#board');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 20261213);
const fast = params.has('fast');

const handlers = {
  start: (i) => { hideOverlay(); startMission(i, seed); selectFirst(); refresh(); showBanner(G.mission.name.split('—')[1]?.trim().toUpperCase() || 'BATTLE', G.mission.objectiveText); sfx('turn', G.muted); },
  close: () => { G.overlay = null; hideOverlay(); refresh(); },
  restart: () => handlers.start(G.missionIndex),
  title: () => { G.screen = 'title'; G.overlay = null; showTitle(handlers); refresh(); },
  next: () => handlers.start(G.missionIndex + 1),
  end: () => endTurn(),
  ability: () => armAbility(),
  wait: () => { if (G.selected) finishUnit(G.selected); },
  danger: () => { G.danger = !G.danger; refresh(); },
  help: () => { G.overlay = 'help'; showHelp(handlers); },
  mute: () => { G.muted = !G.muted; refresh(); },
};

function refresh() {
  refreshPanel(handlers);
  if (G.screen === 'over' && G.result && !G.overlay) { G.overlay = 'result'; showResult(handlers); }
}

function select(unit) {
  G.selected = unit; G.mode = 'move'; G.preview = null;
  G.reachable = unit && !unit.moved ? reachableTiles(unit) : new Map(unit ? [[key(unit.x, unit.y), { x: unit.x, y: unit.y, cost: 0, path: [] }]] : []);
  G.targets = unit ? targetsFrom(unit) : [];
  if (unit) G.cursor = { x: unit.x, y: unit.y };
  refresh();
}
function selectFirst() {
  const u = alive('ally').find((a) => !a.acted);
  if (u) select(u); else { G.selected = null; refresh(); }
}
function finishUnit(unit) {
  unit.acted = true; unit.moved = true;
  logLine(`${unit.name} waits.`);
  selectFirst();
  if (!alive('ally').some((a) => !a.acted) && G.screen === 'play') endTurn();
}

function armAbility() {
  const u = G.selected;
  if (!u || u.acted || u.cd > 0 || G.phase !== 'player' || G.busy) return;
  if (u.cls === 'knight') {
    u.shield = 6; u.cd = 3;
    floatText(u.x, u.y, 'SHIELDWALL +6 DEF', '#9fd0ff');
    logLine(`${u.name} raises Shieldwall (+6 DEF).`);
    sfx('heal', G.muted);
    finishUnit(u);
    return;
  }
  G.mode = 'ability'; G.preview = null;
  if (u.cls === 'cleric') G.targets = alive('ally').filter((a) => a !== u && Math.abs(a.x - u.x) + Math.abs(a.y - u.y) <= 3 && a.hp < a.maxHp);
  else if (u.cls === 'mage') G.targets = alive('enemy').filter((e) => { const d = Math.abs(e.x - u.x) + Math.abs(e.y - u.y); return d >= 2 && d <= 3; });
  else if (u.cls === 'archer') G.targets = targetsFrom(u);
  else { G.mode = 'move'; logLine('Backstab is passive — strike from forest or beside an ally.'); }
  refresh();
}

function useAbilityOn(target) {
  const u = G.selected;
  u.cd = 3;
  if (u.cls === 'cleric') {
    const healed = Math.min(14, target.maxHp - target.hp);
    target.hp += healed;
    floatText(target.x, target.y, `+${healed} HP`, '#9fd08a');
    logLine(`${u.name} mends ${target.name} for ${healed}.`);
    sfx('heal', G.muted);
  } else if (u.cls === 'mage') {
    sfx('nova', G.muted);
    logLine(`${u.name} unleashes Ember Nova on ${target.name}\u2019s tile!`);
    for (const v of G.units.filter((x) => x.hp > 0 && Math.abs(x.x - target.x) <= 1 && Math.abs(x.y - target.y) <= 1)) {
      const dmg = v === target ? 12 : 8;
      v.hp -= dmg; v.flash = 1;
      floatText(v.x, v.y, `-${dmg}`, '#ffb46b');
      if (v.hp <= 0 && v.side === 'enemy') { G.kills++; G.score += 100 + v.maxHp; u.xp += 2; }
      logLine(`Nova burns ${v.name} for ${dmg}.`);
    }
    checkEnd();
  } else if (u.cls === 'archer') {
    const r = strike(u, target);
    if (r.hit && target.hp > 0) { target.rooted = true; floatText(target.x, target.y, 'ROOTED', '#b8e986'); logLine(`${target.name} is pinned — move 0 next phase.`); }
    sfx('strike', G.muted);
  }
  if (G.screen === 'play') finishUnit(u); else refresh();
}

function attackPreviewOrStrike(target) {
  if (G.preview !== target || !G.previewLocked) {
    G.preview = target; G.previewLocked = true; sfx('select', G.muted); refresh();
    return;
  }
  const u = G.selected;
  G.preview = null;
  sfx('strike', G.muted);
  strike(u, target);
  if (G.screen === 'play') finishUnit(u); else refresh();
}

function clickTile(x, y) {
  if (G.screen !== 'play' || G.phase !== 'player' || G.busy || G.overlay) return;
  G.cursor = { x, y };
  const clicked = unitAt(x, y);
  const sel = G.selected;
  if (sel && !sel.acted && G.mode === 'ability' && G.targets.includes(clicked)) return useAbilityOn(clicked);
  if (sel && !sel.acted && clicked && clicked.side === 'enemy' && G.targets.includes(clicked)) return attackPreviewOrStrike(clicked);
  if (clicked && clicked.side === 'ally') { sfx('select', G.muted); return select(clicked); }
  if (sel && !sel.acted && !sel.moved && G.reachable.has(key(x, y))) {
    sel.x = x; sel.y = y; sel.moved = true;
    sfx('move', G.muted);
    logLine(`${sel.name} moves to (${x + 1},${y + 1}).`);
    G.reachable = new Map([[key(x, y), { x, y, cost: 0, path: [] }]]);
    G.targets = targetsFrom(sel);
    G.preview = null;
    refresh();
    return;
  }
  if (clicked && clicked.side === 'enemy') { // inspect foe
    G.selected = null; G.targets = []; G.reachable = new Map(); G.preview = null;
    refresh();
    // show foe card via cursor unit fallback
    return;
  }
  sfx('deny', G.muted);
  refresh();
}

async function endTurn() {
  if (G.screen !== 'play' || G.phase !== 'player' || G.busy) return;
  if (endPlayerTurn() === 'over') { refresh(); return; }
  refresh();
  await runEnemyPhase({
    fast,
    banner: showBanner,
    sfx: (k) => sfx(k, G.muted),
    refresh,
    slide: async (unit, tile) => {
      // simple hop animation via floats-free interpolation in render loop state
      const from = { x: unit.x, y: unit.y };
      unit.x = tile.x; unit.y = tile.y;
      floatText(tile.x, tile.y, '\u00b7', '#fff');
      refresh();
      await new Promise((r) => setTimeout(r, fast ? 10 : 180));
      return from;
    },
  });
  if (G.screen === 'play') {
    beginPlayerTurn();
    selectFirst();
  }
  refresh();
}

canvas.addEventListener('pointermove', (e) => {
  const r = canvas.getBoundingClientRect();
  const x = Math.floor((e.clientX - r.left) * (canvas.width / r.width) / TILE);
  const y = Math.floor(((e.clientY - r.top) * (canvas.height / r.height) - OY) / TILE);
  if (x >= 0 && x < W && y >= 0 && y < H) {
    G.hover = { x, y };
    if (G.selected && G.mode === 'move') {
      const foe = unitAt(x, y);
      if (foe && foe.side === 'enemy' && G.targets.includes(foe) && !G.previewLocked) G.preview = foe;
    }
  }
});
canvas.addEventListener('click', (e) => {
  const r = canvas.getBoundingClientRect();
  const x = Math.floor((e.clientX - r.left) * (canvas.width / r.width) / TILE);
  const y = Math.floor(((e.clientY - r.top) * (canvas.height / r.height) - OY) / TILE);
  if (x >= 0 && x < W && y >= 0 && y < H) clickTile(x, y);
});

document.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (G.screen === 'title') {
    if (k === 'enter' || k === ' ') { e.preventDefault(); handlers.start(0); }
    return;
  }
  if (k === 'm') return handlers.mute();
  if (k === 'h') { G.overlay === 'help' ? handlers.close() : handlers.help(); return; }
  if (k === 'p' || k === 'escape') {
    if (G.overlay) return handlers.close();
    if (k === 'p' && G.screen === 'play') { G.overlay = 'pause'; showPause(handlers); }
    else if (G.selected) { G.preview = null; G.mode = 'move'; G.targets = targetsFrom(G.selected); refresh(); }
    return;
  }
  if (G.screen === 'over') { if (k === 'enter') handlers.next?.() || handlers.restart(); return; }
  if (G.overlay || G.busy || G.phase !== 'player') return;
  const moves = { arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1], arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: null };
  if (k === 'd' && !e.shiftKey && G.cursor) { /* D is danger below; WASD right is arrow only to avoid clash */ }
  if (moves[k]) {
    e.preventDefault();
    G.cursor.x = Math.max(0, Math.min(W - 1, G.cursor.x + moves[k][0]));
    G.cursor.y = Math.max(0, Math.min(H - 1, G.cursor.y + moves[k][1]));
    G.hover = { ...G.cursor };
    refresh();
  } else if (k === 'enter' || k === ' ') { e.preventDefault(); clickTile(G.cursor.x, G.cursor.y); }
  else if (k === 'tab') {
    e.preventDefault();
    const ready = alive('ally').filter((a) => !a.acted);
    if (ready.length) select(ready[(ready.indexOf(G.selected) + 1) % ready.length]);
  } else if (k === 'e') endTurn();
  else if (k === 'f') armAbility();
  else if (k === 'd') handlers.danger();
});

// render loop: effects decay + board paint
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  for (const f of G.floats) f.t += dt * 0.9;
  G.floats = G.floats.filter((f) => f.t < 1.15);
  for (const b of G.beams) b.t += dt * 1.6;
  G.beams = G.beams.filter((b) => b.t < 1);
  for (const u of G.units) if (u.flash > 0) u.flash = Math.max(0, u.flash - dt * 3);
  drawBoard(ctx, now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// ---- deterministic screenshot staging (?shot=cover|nova|boss|victory) ----
function stageShot(name) {
  hideOverlay();
  if (name === 'cover') {
    startMission(1, seed); // Ford of the Sigil: river, bridge, shrine
    G.turn = 3; G.score = 340; G.kills = 2;
    const [knight, archer, mage, cleric, rogue] = G.units;
    Object.assign(knight, { x: 6, y: 4, hp: 24 });
    Object.assign(archer, { x: 5, y: 3, hp: 20 });
    Object.assign(mage, { x: 5, y: 5, hp: 15 });
    Object.assign(cleric, { x: 4, y: 4, hp: 21 });
    Object.assign(rogue, { x: 7, y: 5, hp: 18 });
    const foes = G.units.filter((u) => u.side === 'enemy');
    Object.assign(foes[0], { x: 8, y: 3, hp: 13 });
    Object.assign(foes[1], { x: 8, y: 5, hp: 20 });
    Object.assign(foes[4], { x: 9, y: 4, hp: 9 });
    logLine('Fenwick lines up the husk on the far bank.');
    logLine('Ser Branna holds the bridge.');
    select(archer);
    G.preview = foes[0];
    G.hover = { x: 7, y: 3 };
  } else if (name === 'nova') {
    startMission(2, seed);
    G.turn = 4; G.score = 620; G.kills = 3; G.danger = true;
    const [knight, archer, mage, cleric, rogue] = G.units;
    Object.assign(knight, { x: 5, y: 4, hp: 19, shield: 6 });
    Object.assign(archer, { x: 3, y: 6, hp: 14 });
    Object.assign(mage, { x: 4, y: 4, hp: 18 });
    Object.assign(cleric, { x: 3, y: 4, hp: 21 });
    Object.assign(rogue, { x: 8, y: 2, hp: 22 });
    const foes = G.units.filter((u) => u.side === 'enemy');
    Object.assign(foes[1], { x: 7, y: 4, hp: 27 });
    Object.assign(foes[3], { x: 7, y: 3, hp: 12 });
    Object.assign(foes[4], { x: 7, y: 5, hp: 16 });
    logLine('Danger zone painted: every tile the foe can hit.');
    select(mage);
    armAbility();
  } else if (name === 'boss') {
    startMission(3, seed);
    G.turn = 6; G.score = 980; G.kills = 4;
    const [knight, archer, mage, cleric, rogue] = G.units;
    Object.assign(knight, { x: 6, y: 4, hp: 22 });
    Object.assign(archer, { x: 4, y: 6, hp: 17 });
    Object.assign(mage, { x: 8, y: 6, hp: 12 });
    Object.assign(cleric, { x: 6, y: 7, hp: 21 });
    Object.assign(rogue, { x: 5, y: 4, hp: 16 });
    const boss = G.units.find((u) => u.cls === 'boss');
    boss.hp = 41;
    logLine('The Briar King bleeds sap. Finish him!');
    select(knight);
    G.preview = boss; G.previewLocked = true;
  } else if (name === 'victory') {
    startMission(0, seed);
    G.turn = 7; G.score = 760; G.kills = 6;
    for (const e of G.units.filter((u) => u.side === 'enemy')) e.hp = 0;
    const [knight, archer, mage] = G.units;
    Object.assign(knight, { x: 8, y: 4 }); Object.assign(archer, { x: 7, y: 3 }); Object.assign(mage, { x: 7, y: 5 });
    G.units[0].xp = 4; G.units[1].xp = 3;
    select(knight);
    finish(true, 'The field is yours.');
    G.overlay = null;
    refresh();
  }
  refresh();
}

const shot = params.get('shot');
if (shot) stageShot(shot);
else { showTitle(handlers); refresh(); }

window.__game = { G, startMission, select, clickTile, endTurn, armAbility, stageShot, handlers, CLASSES };
