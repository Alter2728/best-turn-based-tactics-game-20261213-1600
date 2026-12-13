// Thornwick Sigil — side panel, title/help/pause/victory overlays.
import { CLASSES, MISSIONS, HEROES, TERRAIN } from './data.js';
import { G, alive, forecast, terrainAt, unitAt } from './state.js';

const $ = (s) => document.querySelector(s);

export function refreshPanel(handlers) {
  const heroes = alive('ally').length, foes = alive('enemy').length;
  $('#hud-counts').innerHTML = G.mission
    ? `<span class="chip">Turn <b>${G.turn}/${G.mission.turnLimit}</b></span>
       <span class="chip">Heroes <b>${heroes}/5</b></span>
       <span class="chip">Foes <b>${foes}</b></span>
       <span class="chip">Score <b>${G.score}</b></span>`
    : '';
  $('#mission-line').textContent = G.mission ? G.mission.name : 'A turn-based tactics campaign';
  if (!G.mission) { $('#panel').innerHTML = '<h3>Command</h3><p>Pick a mission to begin.</p>'; return; }

  const order = [...G.units].filter((u) => u.hp > 0).sort((a, b) => b.spd - a.spd);
  const orderHtml = order.map((u) => {
    const done = u.side === 'ally' && u.acted;
    const now = G.selected === u;
    return `<span class="to-chip ${u.side} ${done ? 'done' : ''} ${now ? 'now' : ''}" title="${u.name} (${CLASSES[u.cls].label}) SPD ${u.spd}">${CLASSES[u.cls].glyph}</span>`;
  }).join('');

  const sel = G.selected || unitAt(G.cursor.x, G.cursor.y);
  let card = '<div class="name">No unit selected</div><div class="cls">Click a hero — blue tiles are movement, red are attack range.</div>';
  if (sel) {
    const c = CLASSES[sel.cls];
    card = `<div class="name">${sel.name} <span class="cls">Lv${sel.level} ${c.label}${sel.side === 'enemy' ? ' (foe)' : ''}</span></div>
      <div class="hpbar"><i style="width:${Math.max(0, sel.hp / sel.maxHp * 100)}%"></i></div>
      <div class="statgrid">
        <span>HP <b>${sel.hp}/${sel.maxHp}</b></span><span>ATK <b>${sel.atk}</b></span><span>DEF <b>${sel.def + (sel.shield || 0)}</b></span>
        <span>MOVE <b>${sel.rooted ? 0 : sel.move}</b></span><span>RANGE <b>${sel.range[0]}-${sel.range[1]}</b></span><span>HIT <b>${sel.hit}%</b></span>
      </div>
      <div class="cls" style="margin-top:5px">${c.ability ? `<b>${c.ability}</b> — ${c.abilityText}` : ''}${sel.cd > 0 ? ` (cooldown ${sel.cd})` : ''}</div>`;
  }

  let fc = 'Hover or click a red foe to preview damage, hit chance and the counter before you commit.';
  if (G.preview && G.selected) {
    const f = forecast(G.selected, G.preview);
    fc = `<b>${G.selected.name} \u2192 ${G.preview.name}</b><br>
      Damage <b>${f.dmg}</b> · Hit <b>${f.hit}%</b> · Crit ${f.crit}%${f.cover ? ` · ${f.terrain} cover -${f.cover}%` : ''}<br>
      ${f.note}${f.counter ? `Counter: <b>${f.counter}</b> damage back.` : 'No counter.'}
      <br><b>Click again / Enter to strike.</b>`;
  } else if (G.mode === 'ability' && G.selected) {
    fc = `<b>${CLASSES[G.selected.cls].ability}</b> — ${CLASSES[G.selected.cls].abilityText} Pick a highlighted target.`;
  }
  const tile = terrainAt(G.cursor.x, G.cursor.y);
  const canAct = G.phase === 'player' && !G.busy && G.screen === 'play';
  const selHero = G.selected && G.selected.side === 'ally' && !G.selected.acted;
  $('#panel').innerHTML = `
    <h3>Objective</h3><div id="objective">${G.mission.objectiveText}</div>
    <h3>Turn order (by speed)</h3><div id="turn-order">${orderHtml}</div>
    <h3>${G.selected ? 'Selected unit' : 'Unit / tile'}</h3>
    <div id="unit-card">${card}<div class="cls">Tile: ${tile.name}${tile.cover ? ` · cover -${tile.cover}% hit, +${tile.def} DEF` : ''}${tile.high ? ' · +2 damage, +10% hit' : ''}</div></div>
    <h3>Combat forecast</h3><div id="forecast">${fc}</div>
    <div class="btnrow">
      <button class="act primary" data-action="end" ${canAct ? '' : 'disabled'}>End Turn (E)</button>
      <button class="act" data-action="ability" ${canAct && selHero && G.selected.cd === 0 && CLASSES[G.selected.cls].ability ? '' : 'disabled'}>Ability (F)</button>
      <button class="act" data-action="wait" ${canAct && selHero ? '' : 'disabled'}>Wait</button>
      <button class="act" data-action="danger">${G.danger ? 'Hide' : 'Show'} Danger (D)</button>
      <button class="act" data-action="help">Help (H)</button>
      <button class="act" data-action="mute">${G.muted ? 'Unmute' : 'Mute'} (M)</button>
    </div>
    <h3>Battle log</h3><div id="log">${G.log.map((l) => `<div>${l}</div>`).join('') || '<div>—</div>'}</div>`;
  for (const btn of document.querySelectorAll('#panel [data-action]')) {
    btn.addEventListener('click', () => handlers[btn.dataset.action]?.());
  }
}

export function showBanner(title, sub = '') {
  const b = $('#banner');
  b.innerHTML = `${title}${sub ? `<small>${sub}</small>` : ''}`;
  b.classList.remove('hidden');
  clearTimeout(showBanner._t);
  showBanner._t = setTimeout(() => b.classList.add('hidden'), 1400);
}

export function showTitle(handlers) {
  const ov = $('#overlay');
  const roster = HEROES.map((h) => {
    const c = CLASSES[h.cls];
    return `<div><b>${h.name}</b>${c.label}<br>HP ${c.hp} · MOVE ${c.move}<br>RANGE ${c.range[0]}-${c.range[1]}<br><i>${c.ability}</i></div>`;
  }).join('');
  const missions = MISSIONS.map((m, i) => `
    <button class="mission-btn" data-mission="${i}" ${i < G.unlocked ? '' : 'disabled'}>
      <b>${m.name}</b>${i < G.unlocked ? '' : ' 🔒'}
      <small>${m.objectiveText}</small>
    </button>`).join('');
  let best = 0;
  try { best = Number(localStorage.getItem('thornwick-best') || 0); } catch { /* optional */ }
  ov.innerHTML = `
    <h1>THORNWICK SIGIL</h1>
    <div class="sub">Five heroes. Four thorn-choked battlefields. Every tile is a decision.${best ? ` Best score: ${best}.` : ''}</div>
    <div class="roster">${roster}</div>
    ${missions}
    <button class="mission-btn" data-mission="-1"><b>Skirmish — Seeded Field</b><small>A repeatable 8-foe battle from the seed in the URL (?seed=123).</small></button>
    <p style="text-align:center">Click a hero: <b style="color:#7db8ff">blue = move</b>, <b style="color:#ff8a6b">red = attack</b>. Preview damage before you strike. Forest and hills protect; the shrine heals.</p>`;
  ov.classList.remove('hidden');
  for (const btn of ov.querySelectorAll('[data-mission]')) {
    btn.addEventListener('click', () => handlers.start(Number(btn.dataset.mission)));
  }
}

export function showHelp(handlers) {
  const ov = $('#overlay');
  ov.innerHTML = `<h2>How to command</h2>
    <p><b>Your phase:</b> each hero may move once (blue tiles, terrain costs movement) and take one action — attack a red foe, use an ability (F), or Wait. Preview shows damage, hit %, crit and the counter; click the foe again to strike.</p>
    <p><b>Enemy phase:</b> foes act fastest-first. They hunt wounded heroes, use cover, and punish clusters. Press <b>D</b> to paint every tile they can reach and hit.</p>
    <div class="terrain-key">
      ${Object.values(TERRAIN).map((t) => `<span><b>${t.name}</b>: ${t.cost >= 99 ? 'impassable' : `cost ${t.cost}`}${t.cover ? `, cover -${t.cover}% hit +${t.def} DEF` : ''}${t.high ? ', +2 dmg +10% hit' : ''}${t.shrine ? ', heals 5/turn' : ''}</span>`).join('')}
    </div>
    <p><b>Abilities:</b> Knight Shieldwall (+6 DEF, taunt) · Archer Pinning Shot (roots) · Mage Ember Nova (3x3 blast, friendly fire) · Cleric Mend (+14 HP) · Rogue Backstab (+6 from forest or beside an ally\u2019s foe). Cooldown 2 turns.</p>
    <p><b>Keys:</b> Arrows/WASD cursor · Enter/Space select &amp; confirm · Tab next hero · F ability · E end turn · D danger · H help · P pause · M mute · Esc cancel.</p>
    <p>Win by the mission objective before the turn limit. Survivors with 3+ XP level up for the next mission.</p>
    <div class="btnrow" style="justify-content:center"><button class="act primary" data-close>Back to battle</button></div>`;
  ov.classList.remove('hidden');
  ov.querySelector('[data-close]').addEventListener('click', handlers.close);
}

export function showPause(handlers) {
  const ov = $('#overlay');
  ov.innerHTML = `<h2>Paused</h2><p style="text-align:center">${G.mission ? G.mission.name : ''} · Turn ${G.turn} · Score ${G.score}</p>
    <div class="btnrow" style="justify-content:center">
      <button class="act primary" data-close>Resume (P)</button>
      <button class="act" data-restart>Restart mission</button>
      <button class="act" data-title>Mission select</button>
    </div>`;
  ov.classList.remove('hidden');
  ov.querySelector('[data-close]').addEventListener('click', handlers.close);
  ov.querySelector('[data-restart]').addEventListener('click', handlers.restart);
  ov.querySelector('[data-title]').addEventListener('click', handlers.title);
}

export function showResult(handlers) {
  const r = G.result, ov = $('#overlay');
  const next = G.missionIndex >= 0 && G.missionIndex < MISSIONS.length - 1;
  ov.innerHTML = `<h2>${r.won ? 'VICTORY' : 'DEFEAT'}</h2>
    <div class="sub">${r.why}</div>
    <p style="text-align:center;font-size:19px;line-height:1.7">
      Turns taken: <b>${r.turns}</b> · Foes felled: <b>${r.kills}</b> · Heroes standing: <b>${alive('ally').length}/5</b><br>
      Speed bonus +${r.turnBonus} · Survivor bonus +${r.survivorBonus}<br>
      <span style="font-size:27px;color:#f4d98a">Score ${r.score}</span></p>
    <div class="btnrow" style="justify-content:center">
      ${r.won && next ? '<button class="act primary" data-next>Next mission \u2192</button>' : ''}
      <button class="act ${r.won && next ? '' : 'primary'}" data-restart>${r.won ? 'Replay mission' : 'Try again'}</button>
      <button class="act" data-title>Mission select</button>
    </div>`;
  ov.classList.remove('hidden');
  ov.querySelector('[data-next]')?.addEventListener('click', handlers.next);
  ov.querySelector('[data-restart]').addEventListener('click', handlers.restart);
  ov.querySelector('[data-title]').addEventListener('click', handlers.title);
}

export function hideOverlay() { $('#overlay').classList.add('hidden'); }
