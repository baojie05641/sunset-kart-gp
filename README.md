# Sunset Kart GP

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/baojie05641/sunset-kart-gp/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/baojie05641/sunset-kart-gp/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

An original pseudo-3D kart racer that plays offline in a desktop browser.
Built for the make.fun bounty "Make the best kart racer game"
(https://make.fun/bounty/best-kart-racer-game-20261222-1600).

Twelve karts, three circuits, two ways to play. You start 12th on the grid
with eleven named rivals ahead of you — Lulu, Moss, Pip, Rosa, Kai, Zara,
Otto, Nix, Ivy, Boris and the pole-sitting Vesk, each with their own colours
and pace. Grab glowing item crates for a Turbo Pepper, Bubble Shield, Oil
Slick, Homing Bubble or Triple Turbo; hold Shift through a bend to drift and
release for a mini-turbo; hit cyan boost pads, collect coins, and watch the
minimap.

## Circuits & modes

- 🌅 **Sunset Coast** — palms, a lighthouse, grandstands and the Hairpin,
  under a striped sunset sun. ★★☆
- 🌃 **Neon City** — midnight streets between neon-lit towers: stars, a
  moon, street lamps and relentless left-right S-curves. ★★★
- 🏔️ **Frost Peak** — snowy climbs, icy switchbacks, snow pines, cabins
  and snowmen under falling snow. ★★★

- 🏁 **Single Race** — pick any circuit, 3 laps, full 12-kart results.
- 🏆 **Grand Cup** — all three circuits back to back, 2 laps each, points
  for every finishing position (15-12-10-9-8-7-6-5-4-3-2-1), a standings
  table after every race, and a champion's podium at the end.

The menu shows circuit cards (preview art, layout outline, difficulty,
laps) and the full twelve-racer roster. Click with the mouse, or use
← → to pick a circuit, ↑ ↓ / Tab to switch mode and Enter to start.

## Play

Open `game/index.html` in desktop Chrome (or serve `game/` with any static
server). No build step, no network requests, no external assets — all art is
drawn in code and all sound is synthesised with WebAudio.

- ↑ / W — drive, ↓ / S — brake, ← → / A D — steer
- Shift + steer — drift (release for a mini-turbo)
- Space / E / mouse click — use item
- P — pause, M — mute, R — restart race
- Buttons for start / next race / menu / mute (mouse)

Demo scenes: `game/index.html?scene=menu|night|race|cup|snow|grid|curve|boost|finish|standings`,
autopilot play-test: `game/index.html?auto=1` (add `&mode=cup`, `&track=neon`,
`&fast=8` as needed).

## Layout

- `main.ts` — Node 22 hand-in program: copies `game/` + `screenshots/` to the
  output dir (`MAKEFUN_OUTPUT_DIR`, default `/output`) and writes
  `dossier.json` via `vendor/makefun-game.ts` (kit copy, unchanged).
- `game/` — the game: `index.html` plus ES modules in `game/src/`
  (`config`, `track`, `race`, `render`, `hud`, `input`, `audio`, `main`).
- `screenshots/` — four real renders of the game (menu, Neon City, Sunset
  Coast pack racing, Grand Cup champion podium).

## Verify the hand-in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # writes out/dossier.json
```

MIT licensed. Original idea, art, sounds and names; not affiliated with any
commercial kart game.
