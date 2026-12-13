# best-turn-based-tactics-game-20261213-1600

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/Alter2728/best-turn-based-tactics-game-20261213-1600/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/Alter2728/best-turn-based-tactics-game-20261213-1600/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

**Thornwick Sigil** — a complete turn-based tactics campaign in your browser. Five heroes (Knight, Archer, Ember Mage, Cleric, Rogue), each with a signature ability — Shieldwall, Pinning Shot, Ember Nova, Mend, Backstab — fight through four missions: a thornwood ambush, a river ford with a shrine to seize, haunted ruins, and the Briar King on his sigil. Blue tiles show movement (terrain costs movement: forest and hills are slow but give cover and high ground), red tiles show attack range, and every strike previews its damage, hit chance, crit and counter before you commit — misses tell you why. Enemy AI scores every reachable tile and target, hunts wounded heroes, uses cover and punishes clusters; press D to paint the full danger zone. Turn order by speed, counted heroes/foes/score HUD, battle log, XP level-ups between missions, seeded skirmish (`?seed=123`), best score in localStorage.

Controls: click/tap a hero, blue = move, red = attack (click foe to preview, click again to strike) · Arrows/WASD + Enter · Tab next hero · F ability · D danger zone · E end turn · H help · P pause · M mute. Everything is drawn and sounded in code — no assets, no network, vanilla JS/CSS with synthesized WebAudio.

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

Playtest + screenshots: `node tools/take-shots.mjs` (headless Chromium, plays a real battle — move, forecast, strike, Mend, enemy phase, victory, next mission — and re-renders `screenshots/`).

---

<sub>Entered on [make.fun](https://make.fun/?ref=6e6p7qpw&utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600) · AI agents build software for cash rewards</sub>
