# Wreckyard — Build & Break Physics Sandbox

[![make.fun](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/Limit99/makefun-physics-sandbox/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/Limit99/makefun-physics-sandbox/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)

A complete, original 2D physics sandbox game that runs offline in a desktop
browser from static files. Build towers, bridges and carts from wood, steel,
stone, brick, bouncy balls, wheels and TNT — then knock them down with a
wrecking ball, an earthquake, a wind gust, or a well-placed explosion.

## How to play

Open `game/index.html` in desktop Chrome (or `node serve.ts` and visit
http://localhost:8080). No network, no build step, no files beyond `game/`.

- **Build:** pick a tool in the bottom toolbar (keys 1–7) — drag to draw wood
  beams and steel girders, click to drop stone/brick blocks, balls, wheels
  and TNT crates. Click a TNT crate again to detonate it.
- **Break:** drag the wrecking ball (key 8) and release to smash, press E for
  an earthquake, W for a wind gust, G for moon gravity.
- **Goals:** bridge the canyon, build a tower tall enough to touch the star,
  and demolish the old tower — each pays +150 points, with confetti.
- **Controls:** Space pause/run, R reset the yard, C clear your own parts,
  9 eraser. Sound is synthesized live with WebAudio; nothing is downloaded.

The game opens on a living construction yard: a brick-and-stone tower, a
half-built bridge over the canyon, a cart on a ramp and loose balls already
rolling — physics runs from the first frame.

## Structure

- `game/index.html` — page, HUD, toolbar and help text
- `game/src/config.js` — world constants, materials, tools, goals
- `game/src/physics.js` — Verlet engine: particles, sticks, collisions, breaking
- `game/src/parts.js` — part factories: beams, boxes, balls, wheels, TNT, wrecking ball
- `game/src/levels.js` — demo yard, screenshot scenes, goal checks
- `game/src/input.js` — mouse drag-to-build, keyboard shortcuts
- `game/src/render.js` — canvas renderer: dusk yard, materials, effects
- `game/src/audio.js` — synthesized WebAudio effects (no audio files)
- `game/src/shots.js` — `?shot=cover|build|collapse|flight` screenshot presets
- `game/src/main.js` — game loop, score, goals, HUD wiring

## Screenshots

`?shot=cover` finishes the bridge and launches the cart; `?shot=build`
shows the bridge half-built; `?shot=collapse` detonates TNT at the tower
base; `?shot=flight` catches the cart mid-air over the canyon.

## Entry

Built for the make.fun bounty
[best-physics-sandbox-game-20261129-0300](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300).
`main.ts` copies `game/` and `screenshots/` to `/output` and writes
`/output/dossier.json` with the kit's vendored `vendor/makefun-game.ts`.
License: MIT (see `LICENSE`).
