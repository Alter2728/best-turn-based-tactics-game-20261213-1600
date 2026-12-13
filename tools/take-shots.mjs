// Live playtest + deterministic screenshots for Thornwick Sigil (Playwright).
// Serves game/ with serve.ts, plays a real battle (title -> select -> move ->
// forecast -> strike -> ability -> enemy phase -> victory -> next mission),
// then renders shots.json into screenshots/ as 1280x720 JPEG.
// Run: node tools/take-shots.mjs
import { chromium } from '/home/hatch/workspace/makefun/token-radar-01-shots-tmp/node_modules/playwright-core/index.mjs';
import { spawn } from 'node:child_process';
import { readFileSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const repo = join(here, '..');
const PORT = 8947;
const SHELL = '/home/hatch/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell';
const shots = JSON.parse(readFileSync(join(repo, 'shots.json'), 'utf8'));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const server = spawn('node', ['serve.ts', '--port', String(PORT)], { cwd: repo, stdio: 'ignore' });
  await sleep(1200);
  const browser = await chromium.launch({ executablePath: SHELL, args: ['--no-sandbox'] });
  const failures = [];
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    const consoleErrors = [], external = [];
    page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });
    page.on('pageerror', (e) => consoleErrors.push(String(e)));
    page.on('request', (req) => {
      const u = req.url();
      if (!u.startsWith(`http://localhost:${PORT}`) && !u.startsWith('data:')) external.push(u);
    });
    const check = async (label, fn, arg) => {
      const ok = await page.evaluate(fn, arg);
      console.log(`${ok ? 'PASS' : 'FAIL'} ${label}`);
      if (!ok) failures.push(label);
      return ok;
    };
    const tileClick = async (x, y) => {
      const box = await page.evaluate(() => {
        const r = document.querySelector('#board').getBoundingClientRect();
        return { left: r.left, top: r.top, width: r.width, height: r.height };
      });
      await page.mouse.click(box.left + (x * 60 + 30) / 780 * box.width, box.top + (24 + y * 60 + 30) / 588 * box.height);
      await sleep(220);
    };

    await page.goto(`http://localhost:${PORT}/?seed=20261213&fast=1`, { waitUntil: 'load' });
    await sleep(700);
    await check('title shows campaign + roster', () =>
      window.__game.G.screen === 'title' &&
      document.querySelector('#overlay').textContent.includes('THORNWICK') &&
      document.querySelector('#overlay').textContent.includes('Ser Branna'));
    await page.keyboard.press('Enter'); await sleep(400);
    await check('Enter starts mission 1, player phase, 5 heroes vs 6 foes', () => {
      const G = window.__game.G;
      return G.screen === 'play' && G.phase === 'player' && G.turn === 1 &&
        G.units.filter((u) => u.side === 'ally' && u.hp > 0).length === 5 &&
        G.units.filter((u) => u.side === 'enemy' && u.hp > 0).length === 6;
    });
    await check('knight auto-selected with blue move tiles + turn order', () =>
      window.__game.G.selected?.cls === 'knight' && window.__game.G.reachable.size > 8 &&
      document.querySelectorAll('.to-chip').length === 11 &&
      document.querySelector('#hud-counts').textContent.includes('Heroes'));
    // Move knight toward the enemy (tile 3,6 reachable through thornwood).
    await tileClick(3, 6);
    await check('click moves knight and spends movement', () => {
      const k = window.__game.G.units[0];
      return k.x === 3 && k.y === 6 && k.moved === true;
    });
    await page.keyboard.press('KeyH'); await sleep(200);
    await check('H opens help with terrain + abilities', () =>
      window.__game.G.overlay === 'help' &&
      document.querySelector('#overlay').textContent.includes('Ember Nova'));
    await page.keyboard.press('Escape'); await sleep(150);
    await page.keyboard.press('KeyP'); await sleep(200);
    await check('P pauses', () => window.__game.G.overlay === 'pause' &&
      document.querySelector('#overlay').textContent.includes('Paused'));
    await page.keyboard.press('Escape'); await sleep(150);
    await page.keyboard.press('KeyM'); await sleep(150);
    await check('M mutes', () => window.__game.G.muted === true);
    await page.keyboard.press('KeyM'); await sleep(100);
    await page.keyboard.press('KeyD'); await sleep(150);
    await check('D paints danger zone', () => window.__game.G.danger === true);
    await page.keyboard.press('KeyD'); await sleep(100);

    // Stage a forecast + strike through real clicks: archer vs husk at range 3.
    await page.evaluate(() => {
      const G = window.__game.G;
      const archer = G.units[1], husk = G.units.find((u) => u.side === 'enemy');
      Object.assign(archer, { x: 5, y: 4, acted: false, moved: false });
      Object.assign(husk, { x: 8, y: 4, hp: 20 });
      window.__game.select(archer);
    });
    await tileClick(8, 4);
    await check('clicking foe previews forecast (damage/hit/counter)', () =>
      window.__game.G.preview?.cls === 'husk' &&
      document.querySelector('#forecast').textContent.includes('Hit') &&
      document.querySelector('#forecast').textContent.includes('Click again'));
    const hpBefore = await page.evaluate(() => window.__game.G.preview.hp);
    await tileClick(8, 4);
    await check('second click strikes and spends the archer', (before) => {
      const G = window.__game.G;
      const husk = G.units.find((u) => u.side === 'enemy');
      return G.units[1].acted === true && (husk.hp < before || G.log[0].includes('miss'));
    }, hpBefore);

    // Cleric Mend ability through real UI.
    await page.evaluate(() => {
      const G = window.__game.G;
      Object.assign(G.units[0], { x: 4, y: 4, hp: 10 });
      Object.assign(G.units[3], { x: 4, y: 5, acted: false, moved: false, cd: 0 });
      window.__game.select(G.units[3]);
    });
    await page.keyboard.press('KeyF'); await sleep(200);
    await check('F arms Mend with ally targets', () =>
      window.__game.G.mode === 'ability' && window.__game.G.targets.length >= 1);
    await tileClick(4, 4);
    await check('Mend heals the knight by 14', () => window.__game.G.units[0].hp === 24);

    // End turn: enemy phase runs, then turn 2 player phase.
    await page.evaluate(() => { window.__game.G.units.forEach((u) => { if (u.side === 'ally') u.hp = u.maxHp; }); });
    await page.keyboard.press('KeyE');
    await sleep(2500);
    await check('enemy phase resolves back to player turn 2', () => {
      const G = window.__game.G;
      return G.screen === 'play' && G.phase === 'player' && G.turn === 2 && !G.busy;
    });

    // Victory: leave one 1-HP foe in archer range and strike it down.
    await page.evaluate(() => {
      const G = window.__game.G;
      const foes = G.units.filter((u) => u.side === 'enemy');
      foes.forEach((f, i) => { if (i > 0) f.hp = 0; });
      Object.assign(foes[0], { x: 8, y: 4, hp: 1 });
      Object.assign(G.units[1], { x: 5, y: 4, acted: false, moved: false });
      G.rng = () => 0.01; // deterministic hit for the finishing blow
      window.__game.select(G.units[1]);
    });
    await tileClick(8, 4); await tileClick(8, 4);
    await sleep(400);
    await check('routing the last foe wins with counted score', () => {
      const G = window.__game.G;
      return G.screen === 'over' && G.result?.won === true && G.result.score > 0 &&
        document.querySelector('#overlay').textContent.includes('VICTORY');
    });
    await page.click('#overlay [data-next]'); await sleep(500);
    await check('Next mission starts the Ford (seize objective)', () => {
      const G = window.__game.G;
      return G.screen === 'play' && G.missionIndex === 1 && G.mission.objective === 'seize' &&
        G.units.filter((u) => u.side === 'enemy' && u.hp > 0).length === 7;
    });

    if (consoleErrors.length) { failures.push('console errors'); console.log('FAIL console errors', consoleErrors); }
    else console.log('PASS zero console errors');
    if (external.length) { failures.push('external requests'); console.log('FAIL external requests', external); }
    else console.log('PASS zero external requests');

    for (const shot of shots) {
      await page.goto(`http://localhost:${PORT}/${shot.query}`, { waitUntil: 'load' });
      await sleep(900);
      await page.screenshot({ path: join(repo, 'screenshots', shot.name), type: 'jpeg', quality: 82 });
      const bytes = statSync(join(repo, 'screenshots', shot.name)).size;
      console.log(`SHOT ${shot.name} ${bytes} bytes`);
      if (bytes > 262144) failures.push(`${shot.name} over 256KiB`);
    }
  } finally {
    await browser.close();
    server.kill();
  }
  if (failures.length) { console.log('FAILURES:', failures.join('; ')); process.exit(1); }
  console.log('ALL PLAYTEST CHECKS PASSED');
}
main().catch((e) => { console.error(e); process.exit(1); });
