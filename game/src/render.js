// Thornwick Sigil — canvas painting: terrain, overlays, unit silhouettes, effects.
import { W, H, CLASSES } from './data.js';
import { G, key, dangerTiles, terrainAt } from './state.js';

export const TILE = 60, OX = 0, OY = 24;
export const tileCenter = (x, y) => ({ px: OX + x * TILE + TILE / 2, py: OY + y * TILE + TILE / 2 });

function hash(x, y, n = 0) {
  let h = (x * 374761393 + y * 668265263 + n * 2246822519) >>> 0;
  h = (h ^ (h >> 13)) * 1274126177 >>> 0;
  return ((h ^ (h >> 16)) >>> 0) / 4294967296;
}

function paintTile(ctx, x, y, t) {
  const px = OX + x * TILE, py = OY + y * TILE;
  const alt = (x + y) % 2 === 0;
  const base = { '.': alt ? '#4a6b3a' : '#426334', F: '#2e4d2c', H: '#7a6a45', '~': '#2e5a7a', '#': '#5c564c', S: '#6b5a8a', B: '#8a6a44' }[t];
  ctx.fillStyle = base; ctx.fillRect(px, py, TILE, TILE);
  // speckles
  ctx.fillStyle = 'rgba(255,255,240,0.10)';
  for (let i = 0; i < 5; i++) ctx.fillRect(px + hash(x, y, i) * 54, py + hash(y, x, i) * 54, 3, 2);
  if (t === 'F') { // thornwood pines
    for (const [ox, oy, s] of [[14, 34, 1], [34, 22, 1.25], [46, 40, 0.85]]) {
      ctx.fillStyle = '#4a3520'; ctx.fillRect(px + ox - 2, py + oy + 8, 4, 8);
      ctx.fillStyle = '#1e3d24';
      ctx.beginPath(); ctx.moveTo(px + ox, py + oy - 18 * s); ctx.lineTo(px + ox - 12 * s, py + oy + 10); ctx.lineTo(px + ox + 12 * s, py + oy + 10); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#2c5a34';
      ctx.beginPath(); ctx.moveTo(px + ox, py + oy - 18 * s); ctx.lineTo(px + ox - 7 * s, py + oy + 2); ctx.lineTo(px + ox + 7 * s, py + oy + 2); ctx.closePath(); ctx.fill();
    }
  } else if (t === 'H') {
    ctx.strokeStyle = '#97835a'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(px + 8, py + 46); ctx.lineTo(px + 30, py + 16); ctx.lineTo(px + 52, py + 46); ctx.stroke();
    ctx.strokeStyle = '#b39d6b'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(px + 20, py + 46); ctx.lineTo(px + 34, py + 26); ctx.lineTo(px + 46, py + 46); ctx.stroke();
  } else if (t === '~') {
    ctx.strokeStyle = 'rgba(190,225,255,0.55)'; ctx.lineWidth = 2;
    for (let r = 0; r < 3; r++) {
      ctx.beginPath();
      for (let i = 0; i <= 4; i++) ctx.lineTo(px + 6 + i * 12, py + 14 + r * 16 + Math.sin(i * 1.7 + x + r) * 3);
      ctx.stroke();
    }
  } else if (t === '#') {
    ctx.fillStyle = '#6e675c'; ctx.fillRect(px + 5, py + 12, 50, 38);
    ctx.fillStyle = '#7d766a'; ctx.fillRect(px + 5, py + 12, 50, 10);
    ctx.strokeStyle = '#454038'; ctx.lineWidth = 2;
    ctx.strokeRect(px + 5, py + 12, 50, 38);
    ctx.beginPath(); ctx.moveTo(px + 5, py + 31); ctx.lineTo(px + 55, py + 31); ctx.moveTo(px + 30, py + 12); ctx.lineTo(px + 30, py + 31); ctx.moveTo(px + 18, py + 31); ctx.lineTo(px + 18, py + 50); ctx.stroke();
  } else if (t === 'S') {
    ctx.strokeStyle = '#e8d8ff'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(px + 30, py + 30, 19, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#f4d98a'; ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + i * (Math.PI * 4 / 5);
      const vx = px + 30 + Math.cos(a) * 15, vy = py + 30 + Math.sin(a) * 15;
      i === 0 ? ctx.moveTo(vx, vy) : ctx.lineTo(vx, vy);
    }
    ctx.closePath(); ctx.stroke();
  } else if (t === 'B') {
    ctx.fillStyle = '#9a7a50';
    for (let i = 0; i < 4; i++) ctx.fillRect(px + 2, py + 6 + i * 14, 56, 9);
    ctx.fillStyle = '#6e5330'; ctx.fillRect(px, py, 5, TILE); ctx.fillRect(px + 55, py, 5, TILE);
  }
  ctx.strokeStyle = 'rgba(0,0,0,0.22)'; ctx.lineWidth = 1; ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
}

function paintUnit(ctx, u, time) {
  const c = CLASSES[u.cls];
  const { px, py } = tileCenter(u.x, u.y);
  const bob = Math.sin(time / 480 + u.id) * 1.6;
  const done = u.side === 'ally' && u.acted && G.phase === 'player';
  ctx.save();
  if (done) ctx.globalAlpha = 0.55;
  // shadow + side ring
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(px, py + 21, 17, 6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = u.side === 'ally' ? '#7db8ff' : '#ff7a5e'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(px, py + 20, 18, 7, 0, 0, Math.PI * 2); ctx.stroke();
  const body = u.flash > 0 ? '#ffffff' : c.color;
  const cy = py + bob;
  // distinct silhouettes per class
  ctx.fillStyle = body; ctx.strokeStyle = 'rgba(0,0,0,0.55)'; ctx.lineWidth = 2;
  const shape = u.cls;
  ctx.beginPath();
  if (shape === 'knight' || shape === 'brute' || shape === 'boss') { // broad pauldrons + helm
    ctx.moveTo(px - 15, cy + 18); ctx.lineTo(px - 16, cy - 4); ctx.lineTo(px - 7, cy - 12); ctx.lineTo(px + 7, cy - 12);
    ctx.lineTo(px + 16, cy - 4); ctx.lineTo(px + 15, cy + 18); ctx.closePath();
  } else if (shape === 'mage' || shape === 'hexer' || shape === 'cleric') { // robe triangle
    ctx.moveTo(px, cy - 14); ctx.lineTo(px + 14, cy + 18); ctx.lineTo(px - 14, cy + 18); ctx.closePath();
  } else if (shape === 'wraith') { // tattered ghost
    ctx.moveTo(px - 12, cy + 16); ctx.quadraticCurveTo(px - 14, cy - 14, px, cy - 15);
    ctx.quadraticCurveTo(px + 14, cy - 14, px + 12, cy + 16);
    ctx.lineTo(px + 6, cy + 10); ctx.lineTo(px, cy + 17); ctx.lineTo(px - 6, cy + 10); ctx.closePath();
  } else { // slim cloak (archer/rogue/husk/spitter)
    ctx.moveTo(px - 10, cy + 18); ctx.quadraticCurveTo(px - 12, cy - 10, px, cy - 13);
    ctx.quadraticCurveTo(px + 12, cy - 10, px + 10, cy + 18); ctx.closePath();
  }
  ctx.fill(); ctx.stroke();
  // head + class headgear
  ctx.fillStyle = u.side === 'ally' ? '#f2d5b0' : '#c9b8a0';
  ctx.beginPath(); ctx.arc(px, cy - 15, 7.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = body;
  if (shape === 'mage' || shape === 'hexer') { // pointed hat
    ctx.beginPath(); ctx.moveTo(px - 10, cy - 18); ctx.lineTo(px + 3, cy - 36); ctx.lineTo(px + 10, cy - 18); ctx.closePath(); ctx.fill(); ctx.stroke();
  } else if (shape === 'knight' || shape === 'brute' || shape === 'boss') { // helm crest
    ctx.fillRect(px - 8, cy - 24, 16, 6);
    ctx.fillStyle = shape === 'boss' ? '#f4d98a' : '#d94f3d'; ctx.fillRect(px - 2, cy - 32, 4, 9);
  } else if (shape === 'archer' || shape === 'rogue') { // hood
    ctx.beginPath(); ctx.arc(px, cy - 16, 9, Math.PI, 0); ctx.fill(); ctx.stroke();
  } else if (shape === 'cleric') { // halo circlet
    ctx.strokeStyle = '#f4d98a'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.ellipse(px, cy - 25, 8, 3, 0, 0, Math.PI * 2); ctx.stroke();
  } else if (shape === 'husk' || shape === 'spitter') { // thorn spikes
    ctx.strokeStyle = '#3d2a18'; ctx.lineWidth = 3;
    for (const dx of [-7, 0, 7]) { ctx.beginPath(); ctx.moveTo(px + dx, cy - 20); ctx.lineTo(px + dx * 1.5, cy - 30); ctx.stroke(); }
  }
  // weapon hint
  ctx.strokeStyle = '#e8e2d0'; ctx.lineWidth = 3;
  if (shape === 'knight' || shape === 'rogue' || shape === 'wraith' || shape === 'boss') {
    ctx.beginPath(); ctx.moveTo(px + 12, cy + 8); ctx.lineTo(px + 20, cy - 12); ctx.stroke();
  } else if (shape === 'archer' || shape === 'spitter') {
    ctx.beginPath(); ctx.arc(px + 14, cy - 2, 11, -1.2, 1.2); ctx.stroke();
  } else if (shape === 'mage' || shape === 'cleric' || shape === 'hexer') {
    ctx.beginPath(); ctx.moveTo(px + 13, cy + 14); ctx.lineTo(px + 16, cy - 18); ctx.stroke();
    ctx.fillStyle = shape === 'cleric' ? '#f4d98a' : '#ff9a4d';
    ctx.beginPath(); ctx.arc(px + 16, cy - 20, 4.5, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  // HP bar + numbers
  const frac = Math.max(0, u.hp / u.maxHp);
  ctx.fillStyle = 'rgba(0,0,0,0.65)'; ctx.fillRect(px - 19, py + 24, 38, 7);
  ctx.fillStyle = frac > 0.5 ? '#7fc95e' : frac > 0.25 ? '#e8c84a' : '#e05252';
  ctx.fillRect(px - 18, py + 25, 36 * frac, 5);
  ctx.fillStyle = '#fff'; ctx.font = 'bold 11px Georgia'; ctx.textAlign = 'center';
  ctx.fillText(`${u.hp}`, px, py + 41);
  if (u.rooted) { ctx.fillStyle = '#b8e986'; ctx.font = 'bold 13px Georgia'; ctx.fillText('ROOTED', px, py - 36); }
  if (u.shield > 0) { ctx.fillStyle = '#9fd0ff'; ctx.font = 'bold 13px Georgia'; ctx.fillText('SHIELD', px, py - 36); }
}

export function drawBoard(ctx, time) {
  ctx.clearRect(0, 0, 780, 588);
  // header strip inside canvas: phase + turn order summary
  ctx.fillStyle = '#1c281b'; ctx.fillRect(0, 0, 780, OY);
  ctx.fillStyle = '#f4d98a'; ctx.font = 'bold 15px Georgia'; ctx.textAlign = 'left';
  const phaseText = G.screen === 'play'
    ? `${G.phase === 'player' ? '\u25b6 PLAYER PHASE' : '\u25b6 ENEMY PHASE'} · Turn ${G.turn}/${G.mission.turnLimit} · ${G.mission.name}`
    : 'THORNWICK SIGIL';
  ctx.fillText(phaseText, 10, 17);
  if (!G.map.length) return;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) paintTile(ctx, x, y, G.map[y][x]);

  if (G.danger && G.screen === 'play') {
    ctx.fillStyle = 'rgba(224,60,50,0.30)';
    for (const k of dangerTiles()) {
      const [x, y] = k.split(',').map(Number);
      ctx.fillRect(OX + x * TILE + 2, OY + y * TILE + 2, TILE - 4, TILE - 4);
    }
  }
  // movement overlay
  if (G.selected && G.phase === 'player' && !G.busy) {
    for (const t of G.reachable.values()) {
      ctx.fillStyle = 'rgba(70,140,255,0.38)';
      ctx.fillRect(OX + t.x * TILE + 2, OY + t.y * TILE + 2, TILE - 4, TILE - 4);
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.beginPath(); ctx.arc(OX + t.x * TILE + 30, OY + t.y * TILE + 30, 3.5, 0, Math.PI * 2); ctx.fill();
    }
    // path preview to hovered reachable tile
    const hov = G.hover && G.reachable.get(key(G.hover.x, G.hover.y));
    if (hov && hov.path.length) {
      ctx.strokeStyle = '#ffe9a8'; ctx.lineWidth = 4; ctx.setLineDash([2, 7]); ctx.lineCap = 'round';
      ctx.beginPath();
      let p = tileCenter(G.selected.x, G.selected.y); ctx.moveTo(p.px, p.py);
      for (const step of hov.path) { p = tileCenter(step.x, step.y); ctx.lineTo(p.px, p.py); }
      ctx.stroke(); ctx.setLineDash([]);
    }
    // attack / ability targets
    for (const t of G.targets) {
      const isHeal = G.mode === 'ability' && G.selected.cls === 'cleric';
      ctx.fillStyle = isHeal ? 'rgba(90,220,120,0.40)' : G.mode === 'ability' ? 'rgba(190,90,255,0.55)' : 'rgba(240,70,55,0.55)';
      ctx.fillRect(OX + t.x * TILE + 2, OY + t.y * TILE + 2, TILE - 4, TILE - 4);
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
      ctx.strokeRect(OX + t.x * TILE + 4, OY + t.y * TILE + 4, TILE - 8, TILE - 8);
    }
    // selected ring
    const p = tileCenter(G.selected.x, G.selected.y);
    ctx.strokeStyle = '#ffe9a8'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.ellipse(p.px, p.py + 20, 21 + Math.sin(time / 200) * 2, 9, 0, 0, Math.PI * 2); ctx.stroke();
    // range label
    ctx.fillStyle = 'rgba(10,14,10,0.85)';
    const label = `MOVE ${G.selected.move} · RANGE ${G.selected.range[0]}-${G.selected.range[1]}`;
    ctx.font = 'bold 13px Georgia';
    const w = ctx.measureText(label).width + 16;
    ctx.fillRect(Math.min(780 - w - 4, Math.max(4, p.px - w / 2)), Math.max(OY + 2, p.py - 58), w, 20);
    ctx.fillStyle = '#ffe9a8'; ctx.textAlign = 'center';
    ctx.fillText(label, Math.min(780 - w / 2 - 4, Math.max(w / 2 + 4, p.px)), Math.max(OY + 16, p.py - 44));
  }
  // cursor
  if (G.screen === 'play') {
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5;
    ctx.strokeRect(OX + G.cursor.x * TILE + 3, OY + G.cursor.y * TILE + 3, TILE - 6, TILE - 6);
  }
  const sorted = [...G.units].filter((u) => u.hp > 0).sort((a, b) => a.y - b.y);
  for (const u of sorted) paintUnit(ctx, u, time);
  // beams
  for (const b of G.beams) {
    const a = tileCenter(b.x1, b.y1), c = tileCenter(b.x2, b.y2);
    ctx.strokeStyle = b.color; ctx.lineWidth = 4; ctx.globalAlpha = Math.max(0, 1 - b.t);
    ctx.beginPath(); ctx.moveTo(a.px, a.py - 10); ctx.lineTo(c.px, c.py - 10); ctx.stroke();
    ctx.globalAlpha = 1;
  }
  // floating combat text
  ctx.textAlign = 'center';
  for (const f of G.floats) {
    const p = tileCenter(f.x, f.y);
    ctx.font = 'bold 19px Georgia';
    ctx.globalAlpha = Math.max(0, 1 - f.t);
    ctx.fillStyle = '#000'; ctx.fillText(f.text, p.px + 1, p.py - 34 - f.t * 34 + 1);
    ctx.fillStyle = f.color; ctx.fillText(f.text, p.px, p.py - 34 - f.t * 34);
    ctx.globalAlpha = 1;
  }
}
