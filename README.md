# Tumble Yard — a physics sandbox game

[![make.fun](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/c/best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/alucardjajang-droid/physics-sandbox-20261129/rank.svg)](https://make.fun/c/best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/alucardjajang-droid/physics-sandbox-20261129/reward.svg)](https://make.fun/c/best-physics-sandbox-game-20261129-0300)

A 2D physics sandbox in a desktop browser: build with blocks, planks, balls,
wheels, ropes and an egg, then watch gravity, collisions and your own quakes
bring the yard down. No libraries, no network requests, no media files —
plain canvas, a verlet point-mass engine, and synthesized WebAudio blips.

## Play

Open `game/index.html` in a desktop browser.

- **Build** — pick a part in the toolbar (or press `1`–`8`), then click or
  drag on the yard. Planks are drag-to-size and weld onto nearby parts, so
  beams join blocks and wheels into real structures.
- **Grab** (`7`) — drag any part around. **Erase** (`8`) — click a part to
  remove it.
- **Quake** (`Q`) — shake the yard. **Pause** (`Space`), **Gravity** (`G`)
  flips gravity on and off, **Clear** (`C`), **Reset** (`R`), **Help** (`H`).

## Challenges (right panel, ★ +100 each)

1. **Bridge the Gap** — span the canyon (x 580–780) with one beam.
2. **Egg Guard** — keep the egg whole for 4 seconds after a quake.
3. **Into the Basket** — land a ball or wheel in the basket (x 1050–1130).

Every part placed scores +10.

## How it works

| File | Job |
| --- | --- |
| `game/src/physics.js` | Verlet engine: particles, distance constraints, segment contacts |
| `game/src/parts.js` | Part factories (block, plank, ball, wheel, rope, egg) and welding |
| `game/src/world.js` | Terrain, canyon, basket, pedestal, challenges, starter yard |
| `game/src/render.js` | Canvas drawing: sky, parts, ghost beam, dust |
| `game/src/input.js` | Mouse, keyboard, toolbar, ghost placement |
| `game/src/shots.js` | Scripted scenes behind `?shot=1..4&seed=7` |
| `game/src/main.js` | Boot, game loop, scoring, sleep-damping for settled stacks |
| `main.ts` | Hands the game in: copies `game/` + `screenshots/` to `/output` and writes `dossier.json` via the vendored make.fun library |

The engine is verlet point-masses with distance constraints (rods and ropes)
and solid edge segments, so balls rest on planks and crates stack. Contacts
push particles out without turning the push into velocity, and parts that
have barely moved for a third of a second freeze, so a settled stack stands
still until something really hits it.

## Screenshots

1. `screenshots/01-shot.jpg` — built parts in motion (tower, balls, bridge ball)
2. `screenshots/02-shot.jpg` — a tower mid-collapse after a quake
3. `screenshots/03-shot.jpg` — the build toolbar and a beam being placed
4. `screenshots/04-shot.jpg` — the finished bridge, a ball crossing, banner lit

## License

MIT — see `LICENSE`.
