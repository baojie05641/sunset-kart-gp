// main.js — boots Sunset Kart GP: builds the three circuits, runs the menu (single race /
// Grand Cup, circuit select, mouse + keyboard), the cup points flow across all three
// tracks, sound and the frame loop. Also hosts demo scenes (?scene=menu|night|race|cup|
// snow|grid|curve|boost|finish|standings) and an autopilot (?auto=1, &mode=cup,
// &track=neon, &fast=8) used to play-test hands-free.
import { buildTrack } from './track.js';
import { Race } from './race.js';
import { renderWorld } from './render.js';
import { drawHud, MENU } from './hud.js';
import { Input } from './input.js';
import { Sound } from './audio.js';
import { SEG, MAX_SPEED, TRACKS, RACERS, POINTS, TOTAL_LAPS, CUP_LAPS, W, H } from './config.js';

const canvas = document.getElementById('cv');
const ctx = canvas.getContext('2d');
const startBtn = document.getElementById('startBtn');
const againBtn = document.getElementById('againBtn');
const menuBtn = document.getElementById('menuBtn');
const muteBtn = document.getElementById('muteBtn');

const tracks = TRACKS.map(t => buildTrack(t.id));
const sound = new Sound();
const race = new Race(tracks[0], (ev) => {
  if (ev === 'go') sound.beep(true);
  else if (ev === 'beep') sound.beep(false);
  else if (sound[ev]) sound[ev]();
});
const input = new Input(canvas);
const params = new URLSearchParams(location.search);
const autopilot = params.has('auto');
const timeScale = Math.max(1, Math.min(16, parseInt(params.get('fast') || '1', 10) || 1));
const lapOverride = parseInt(params.get('laps') || '0', 10) || 0;
let frozen = false;

// ---- menu + cup state ----
const menu = { mode: params.get('mode') === 'cup' ? 'cup' : 'single', sel: 0 };
let cup = null; // { active, round, points{}, wins{}, standings[], done, scoredRound }
const trackIndex = (id) => Math.max(0, TRACKS.findIndex(t => t.id === id));
if (params.has('track')) menu.sel = trackIndex(params.get('track'));

function refreshButtons() {
  const title = race.mode === 'title';
  startBtn.style.display = title && !frozen ? 'block' : 'none';
  startBtn.textContent = menu.mode === 'cup' ? '🏆 START GRAND CUP' : `🏁 START · ${TRACKS[menu.sel].name}`;
  const finished = race.mode === 'finished' && !frozen;
  againBtn.style.display = finished ? 'block' : 'none';
  menuBtn.style.display = finished ? 'block' : 'none';
  againBtn.textContent = cup?.active && !cup.done && cup.round < TRACKS.length - 1
    ? `▶ NEXT RACE · ${TRACKS[cup.round + 1].name}`
    : cup?.done ? '🏆 PLAY AGAIN' : '↻ RACE AGAIN';
}
function selectTrack(i) {
  menu.sel = (i + TRACKS.length) % TRACKS.length;
  if (race.mode === 'title') race.setTrack(tracks[menu.sel]); // menu backdrop follows selection
  refreshButtons();
}
function setMenuMode(mode) {
  menu.mode = mode;
  if (race.mode === 'title' && mode === 'cup') race.setTrack(tracks[0]);
  if (race.mode === 'title' && mode === 'single') race.setTrack(tracks[menu.sel]);
  refreshButtons();
}
function computeStandings() {
  return RACERS.map(r => ({
    name: r.name, color: r.color, dark: r.dark, player: !!r.player,
    pts: cup.points[r.name] || 0, wins: cup.wins[r.name] || 0,
  })).sort((a, b) => b.pts - a.pts || b.wins - a.wins);
}
function startRaceOn(trackIdx, laps) {
  sound.ensure();
  race.setTrack(tracks[trackIdx]);
  race.cup = cup;
  race.startCountdown(lapOverride || laps);
  refreshButtons();
}
function beginFromMenu() {
  if (menu.mode === 'cup') {
    cup = { active: true, round: 0, points: {}, wins: {}, standings: [], done: false, scoredRound: -1 };
    cup.standings = computeStandings();
    startRaceOn(0, CUP_LAPS);
  } else {
    cup = null; race.cup = null;
    startRaceOn(menu.sel, TOTAL_LAPS);
  }
}
function scoreCup() {
  if (!cup?.active || cup.scoredRound === cup.round || !race.results) return;
  cup.scoredRound = cup.round;
  race.results.forEach((r, i) => { cup.points[r.name] = (cup.points[r.name] || 0) + POINTS[i]; });
  const winner = race.results[0].name;
  cup.wins[winner] = (cup.wins[winner] || 0) + 1;
  cup.standings = computeStandings();
  if (cup.round >= TRACKS.length - 1) cup.done = true;
  refreshButtons();
}
function nextRace() {
  if (cup?.active && !cup.done) { cup.round++; startRaceOn(cup.round, CUP_LAPS); }
  else if (cup?.done) toMenu();
  else startRaceOn(trackIndex(race.track.id), TOTAL_LAPS);
}
function toMenu() {
  cup = null; race.cup = null;
  race.setTrack(tracks[menu.mode === 'cup' ? 0 : menu.sel]);
  race.mode = 'title';
  refreshButtons();
}
startBtn.addEventListener('click', beginFromMenu);
againBtn.addEventListener('click', nextRace);
menuBtn.addEventListener('click', toMenu);
muteBtn.addEventListener('click', () => {
  sound.ensure();
  muteBtn.textContent = sound.toggleMute() ? '🔇' : '🔊';
});

// Menu mouse: click mode pills / circuit cards (clicking the selected card starts).
canvas.addEventListener('pointerdown', (e) => {
  if (race.mode !== 'title' || frozen) return;
  const r = canvas.getBoundingClientRect();
  const x = (e.clientX - r.left) / r.width * W, y = (e.clientY - r.top) / r.height * H;
  const hit = (b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
  MENU.modes.forEach((b, i) => { if (hit(b)) setMenuMode(i === 1 ? 'cup' : 'single'); });
  MENU.cards.forEach((b, i) => {
    if (!hit(b)) return;
    if (menu.mode === 'cup') beginFromMenu();
    else if (menu.sel === i) beginFromMenu();
    else selectTrack(i);
  });
});
// Menu keyboard: ←→ circuit, ↑↓/Tab mode, Enter/Space start.
addEventListener('keydown', (e) => {
  if (race.mode !== 'title' || frozen) return;
  if (e.code === 'ArrowLeft' || e.code === 'KeyA') selectTrack(menu.sel - 1);
  else if (e.code === 'ArrowRight' || e.code === 'KeyD') selectTrack(menu.sel + 1);
  else if (e.code === 'ArrowUp' || e.code === 'ArrowDown' || e.code === 'Tab') {
    e.preventDefault(); setMenuMode(menu.mode === 'cup' ? 'single' : 'cup');
  } else if (e.code === 'Enter' || e.code === 'Space') { input.take('itemPressed'); beginFromMenu(); }
});

// ---- demo scenes: real race state, posed at the moments that show the game best ----
function stageScene(name) {
  frozen = name !== 'menu';
  if (name === 'menu') { setMenuMode(menu.mode); selectTrack(menu.sel); refreshButtons(); return; }
  const id = name === 'night' ? 'neon' : name === 'snow' || name === 'cup' ? 'snow' : 'sunset';
  race.setTrack(tracks[trackIndex(id)]);
  race.reset();
  const L = race.track.trackLength;
  const place = (dist, x, speed) => { race.playerDist = dist; race.playerX = x; race.speed = speed; };
  const rivals = (offsets) => offsets.forEach(([d, x], i) => {
    if (!race.karts[i]) return;
    race.karts[i].dist = race.playerDist + d; race.karts[i].x = x; race.karts[i].lane = x;
    race.karts[i].speed = MAX_SPEED * 0.9;
  });
  const pack = [[900, 0.4], [1700, -0.5], [2500, 0.15], [3400, -0.35], [4300, 0.55], [5300, -0.15],
    [6400, 0.35], [-2400, 0.5], [7600, -0.55], [-4000, -0.45], [9000, 0.1]];
  if (name === 'grid') {
    race.mode = 'countdown'; race.countT = 1.8; race.lastCount = 2;
  } else if (name === 'curve' || name === 'race') {
    race.mode = 'race'; race.raceTime = 38.4; race.lapTime = 12.6; race.bestLap = 25.8; race.coins = 14;
    place(L + 184 * SEG, -0.25, MAX_SPEED * 0.88);
    rivals(pack);
    race.item = 'turbo'; race.driftDir = -1; race.driftCharge = 1.15; race.steerVis = -0.8;
    race.say('LAP 2!', '#ffd93d'); race.messageT = 2.0;
  } else if (name === 'night') {
    race.mode = 'race'; race.raceTime = 31.2; race.lapTime = 9.4; race.bestLap = 24.1; race.coins = 18;
    place(L + 238 * SEG, 0.15, MAX_SPEED * 1.18);
    rivals(pack.map(([d, x]) => [d, -x]));
    race.item = 'bubble'; race.boostT = 1.4; race.shieldT = 6; race.steerVis = 0.5;
    race.bubbles.push({ dist: race.playerDist + 2600, x: -0.2, speed: MAX_SPEED * 1.45, owner: 'YOU', target: null });
    race.oils.push({ dist: race.playerDist + 5600, x: 0.45, owner: 'VESK', age: 3 });
    race.say('🌃 NEON CITY!', '#ff2ea6'); race.messageT = 2.0;
  } else if (name === 'snow') {
    race.mode = 'race'; race.raceTime = 44.6; race.lapTime = 15.2; race.bestLap = 27.3; race.coins = 21;
    place(L + 210 * SEG, -0.2, MAX_SPEED * 0.95);
    rivals(pack);
    race.item = 'shield'; race.driftDir = 1; race.driftCharge = 0.9; race.steerVis = 0.7;
    race.say('🏔️ FROST PEAK!', '#4dc9ff'); race.messageT = 2.0;
  } else if (name === 'boost') {
    race.mode = 'race'; race.raceTime = 57.2; race.lapTime = 6.1; race.bestLap = 25.4; race.coins = 23;
    place(L + 336 * SEG, 0.1, MAX_SPEED * 1.24);
    rivals(pack);
    race.boostT = 1.7; race.shieldT = 6;
    race.bubbles.push({ dist: race.playerDist + 2400, x: -0.2, speed: MAX_SPEED * 1.45, owner: 'YOU', target: null });
    race.oils.push({ dist: race.playerDist + 5200, x: 0.45, owner: 'BORIS', age: 3 });
    race.say('TURBO PEPPER! 🌶️', '#ffb03d'); race.messageT = 2.0;
  } else if (name === 'finish' || name === 'standings' || name === 'cup') {
    const laps = name === 'finish' ? TOTAL_LAPS : CUP_LAPS;
    race.laps = laps; race.mode = 'race'; race.raceTime = 53.8; race.lapTime = 17.4; race.bestLap = 17.4; race.coins = 31;
    place(race.line + laps * L + 950, 0, MAX_SPEED * 0.72);
    rivals(pack.map(([d, x], i) => [-1500 - i * 1150, x]));
    race.finish();
    race.boostT = 0.9;
    if (name !== 'finish') { // pose a believable cup: you won races 1–2, VESK close behind
      cup = { active: true, round: name === 'cup' ? 2 : 0, points: {}, wins: {}, standings: [], done: false, scoredRound: -1 };
      if (name === 'cup') {
        RACERS.forEach((r, i) => { cup.points[r.name] = [9, 11, 13, 15, 17, 19, 21, 23, 25, 28, 33, 42][i]; });
        cup.wins = { YOU: 2, VESK: 1 };
      }
      race.cup = cup;
      scoreCup();
      if (name === 'cup') cup.done = true;
    }
  }
  race.position = race.karts.filter(k => k.dist > race.playerDist).length + 1;
  race.prevPosition = race.position;
  refreshButtons();
}
if (params.has('scene')) stageScene(params.get('scene'));
else { selectTrack(menu.sel); setMenuMode(menu.mode); }
if (autopilot) { beginFromMenu(); race.countT = 0.05; }

let last = performance.now(), time = 0, prevMode = race.mode, autoAdvanceT = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now; time += dt;

  if (input.take('mutePressed')) muteBtn.click();
  if (input.take('pausePressed') && (race.mode === 'race' || race.mode === 'countdown')) race.paused = !race.paused;
  if (input.take('restartPressed') && (race.mode === 'race' || race.mode === 'countdown')) {
    startRaceOn(trackIndex(race.track.id), cup?.active ? CUP_LAPS : TOTAL_LAPS);
  }
  if (input.take('itemPressed')) { sound.ensure(); race.useItem(); }
  if (autopilot && race.mode === 'race' && race.item) race.useItem();

  if (!frozen) for (let i = 0; i < timeScale; i++) race.update(dt, input, autopilot);
  else race.updateParticles(dt);

  if (race.mode === 'finished' && prevMode !== 'finished') { scoreCup(); refreshButtons(); }
  prevMode = race.mode;
  if (autopilot && race.mode === 'finished' && cup?.active && !cup.done) {
    autoAdvanceT += dt;
    if (autoAdvanceT > 0.8) { autoAdvanceT = 0; nextRace(); race.countT = 0.05; }
  }

  renderWorld(ctx, race, race.track, time);
  drawHud(ctx, race, race.track, time, { menuMode: menu.mode, sel: menu.sel, tracks });
  sound.engine(race.speed / MAX_SPEED, race.boostT > 0);
  sound.music(dt, race.mode === 'race');
}
requestAnimationFrame(frame);

// A small handle for play-testing in the console / headless checks.
window.__kart = {
  race, tracks, menu, stageScene, beginFromMenu, nextRace, toMenu, selectTrack, setMenuMode,
  get cup() { return cup; },
};
