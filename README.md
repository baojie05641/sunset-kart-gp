# Sunset Kart GP

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/baojie05641/sunset-kart-gp/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/baojie05641/sunset-kart-gp/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

An original pseudo-3D kart racer that plays offline in a desktop browser.
Built for the make.fun bounty "Make the best kart racer game"
(https://make.fun/bounty/best-kart-racer-game-20261222-1600).

You start 8th on the grid at sunset on the Sunset Coast circuit: seven rival
karts ahead of you, three laps, and a finish line you can cross first.
Grab glowing item crates for a Turbo Pepper, Bubble Shield, Oil Slick,
Homing Bubble or Triple Turbo; hold Shift through a bend to drift and release
for a mini-turbo; hit cyan boost pads, collect coins, and watch the minimap.

## Play

Open `game/index.html` in desktop Chrome (or serve `game/` with any static
server). No build step, no network requests, no external assets — all art is
drawn in code and all sound is synthesised with WebAudio.

- ↑ / W — drive, ↓ / S — brake, ← → / A D — steer
- Shift + steer — drift (release for a mini-turbo)
- Space / E / mouse click — use item
- P — pause, M — mute, R — restart
- Buttons for start / race again / mute (mouse)

Demo scenes: `game/index.html?scene=grid|curve|boost|finish`,
autopilot play-test: `game/index.html?auto=1`.

## Layout

- `main.ts` — Node 22 hand-in program: copies `game/` + `screenshots/` to the
  output dir (`MAKEFUN_OUTPUT_DIR`, default `/output`) and writes
  `dossier.json` via `vendor/makefun-game.ts` (kit copy, unchanged).
- `game/` — the game: `index.html` plus ES modules in `game/src/`
  (`config`, `track`, `race`, `render`, `hud`, `input`, `audio`, `main`).
- `screenshots/` — four real renders of the game (grid, drift, turbo, finish).

## Verify the hand-in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # writes out/dossier.json
```

MIT licensed. Original idea, art, sounds and names; not affiliated with any
commercial kart game.
