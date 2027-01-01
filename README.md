# 🪁 Basant Sky Duel

**▶ Play now: https://faryal-anum.github.io/basant-sky-duel/**

A Basant kite fighting game you can play in the browser, no install needed:
**bo kata!** Fly your yellow kite over the rooftops, dive across rival kites
to cut their strings, ride the wind gusts, chase the rare golden kite — and
watch your own string tension, because a red bar held too long snaps your dor.

![Basant Sky Duel preview](assets/social-preview.png)

## How it plays

- **Cut or be cut** — hold **Space** to dive and cross a rival, or drop onto
  it fast from above. A slow head-on crossing loses: the rival cuts you.
- **Wind and tension** — gusts shift every few seconds and push every kite.
  Speed, wind and diving all raise string tension; sustained overload snaps
  your string and costs one of your three kites.
- **Golden kite** — rare, faster, worth 300 points. Combos add up to +200 more.
- **Levels** — every 5 cuts, rivals arrive faster and in greater numbers.
- Keyboard (**Arrows / WASD**, **Space** dive, **P** pause), mouse and touch
  drag all work. Copy your score to challenge a friend; your best is saved.

## How it works

Plain canvas JavaScript, no libraries and no build step.

| File | Role |
| --- | --- |
| `src/game.js` | Pure logic: seeded rival spawns, kite physics, wind, tension snap, cut rules, combo and levels. No DOM, unit tested directly. |
| `src/app.js` | Canvas renderer: sunset sky, rooftops with water tanks and antennas, two-tone kites with bow tails, strings, particles, sound. |
| `index.html` / `styles.css` | Game page, HUD, tension meter and how-to-play card. |
| `tests/` | Node test suite (23 tests) including a headless render smoke test that starts and flies through the real handlers. |

## Run it locally

Open `index.html` in any browser, or serve the folder:

```bash
python3 -m http.server 8000
# then visit http://localhost:8000
```

## Tests

```bash
node --test tests/game.test.js tests/render-smoke.test.js
```

23 tests cover seeded determinism, steering and sky bounds, cut rules
(dive, speed, drop-from-above, slow head-on loss), golden kite scoring,
combo chaining and reset, level escalation, tension growth and string snap,
invulnerability after respawn, rival spawning, game over and restart, wind
bounds over a simulated minute, an auto-pilot that actually scores — plus a
headless run of the real drawing code.

## License

MIT
