// Thornwick Sigil — enemy AI: every foe scores every reachable tile and target.
import { G, alive, reachableTiles, targetsFrom, forecast, strike, terrainAt, dist, floatText, logLine } from './state.js';

export function planEnemyMove(unit) {
  const heroes = alive('ally');
  if (!heroes.length) return { tile: { x: unit.x, y: unit.y }, target: null };
  let best = null;
  for (const tile of reachableTiles(unit).values()) {
    const coverBonus = terrainAt(tile.x, tile.y).cover * 0.06 + terrainAt(tile.x, tile.y).def;
    for (const target of targetsFrom(unit, tile)) {
      const f = forecast(unit, target, tile);
      const expected = f.dmg * f.hit / 100;
      const killBonus = f.dmg >= target.hp ? 30 : 0;
      const focusBonus = (target.maxHp - target.hp) * 0.35;
      const counterRisk = f.counter * 0.7;
      const score = expected * 2 + killBonus + focusBonus + coverBonus - counterRisk;
      if (!best || score > best.score) best = { tile, target, score };
    }
    // No shot from here: value closing on the nearest hero (or holding a shrine).
    const nearest = Math.min(...heroes.map((h) => Math.abs(h.x - tile.x) + Math.abs(h.y - tile.y)));
    const advance = -nearest * 1.6 + coverBonus + (terrainAt(tile.x, tile.y).shrine ? 4 : 0);
    if (!best || advance > best.score) best = { tile, target: null, score: advance };
  }
  return best;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function runEnemyPhase(hooks) {
  G.busy = true;
  hooks.banner('ENEMY PHASE', `Turn ${G.turn} — the thorns move`);
  hooks.sfx('enemy');
  await sleep(hooks.fast ? 30 : 750);
  const foes = alive('enemy').sort((a, b) => b.spd - a.spd);
  for (const foe of foes) {
    if (G.screen !== 'play' || foe.hp <= 0) break;
    const plan = planEnemyMove(foe);
    if (plan.tile.x !== foe.x || plan.tile.y !== foe.y) {
      await hooks.slide(foe, plan.tile);
      foe.x = plan.tile.x; foe.y = plan.tile.y;
    }
    hooks.refresh();
    await sleep(hooks.fast ? 20 : 260);
    if (plan.target && plan.target.hp > 0) {
      hooks.sfx('strike');
      strike(foe, plan.target);
      hooks.refresh();
      await sleep(hooks.fast ? 30 : 620);
    }
    foe.rooted = false;
    if (G.screen !== 'play') break;
  }
  G.busy = false;
  if (G.screen === 'play') {
    hooks.banner('PLAYER PHASE', `Turn ${G.turn + 1} — your move`);
    hooks.sfx('turn');
  }
}
