// main.js — boots Sunset Kart GP: builds the circuit, wires keyboard/mouse/buttons and sound, runs the frame loop, and hosts the attract/demo scenes (?scene=grid|curve|boost|finish) plus an autopilot (?auto=1) used to play-test the full race hands-free.
import { buildTrack } from './track.js';
import { Race } from './race.js';
import { renderWorld } from './render.js';
import { drawHud } from './hud.js';
import { Input } from './input.js';
import { Sound } from './audio.js';
import { SEG, MAX_SPEED } from './config.js';

const canvas = document.getElementById('cv');
const ctx = canvas.getContext('2d');
const startBtn = document.getElementById('startBtn');
const againBtn = document.getElementById('againBtn');
const muteBtn = document.getElementById('muteBtn');

const track = buildTrack();
const sound = new Sound();
const race = new Race(track, (ev) => {
  if (ev === 'go') sound.beep(true);
  else if (ev === 'beep') sound.beep(false);
  else if (sound[ev]) sound[ev]();
});
const input = new Input(canvas);
const params = new URLSearchParams(location.search);
const autopilot = params.has('auto');
let frozen = false;

function beginRace() {
  sound.ensure();
  race.startCountdown();
  startBtn.style.display = 'none';
  againBtn.style.display = 'none';
}
startBtn.addEventListener('click', beginRace);
againBtn.addEventListener('click', beginRace);
muteBtn.addEventListener('click', () => {
  sound.ensure();
  muteBtn.textContent = sound.toggleMute() ? '🔇' : '🔊';
});

// Demo scenes: real race state, posed at the moments that show the game best.
function stageScene(name) {
  race.reset();
  startBtn.style.display = 'none';
  const L = track.trackLength;
  const place = (dist, x, speed) => { race.playerDist = dist; race.playerX = x; race.speed = speed; };
  const rivals = (offsets) => offsets.forEach(([d, x], i) => {
    race.karts[i].dist = race.playerDist + d; race.karts[i].x = x; race.karts[i].lane = x;
    race.karts[i].speed = MAX_SPEED * 0.9;
  });
  if (name === 'grid') {
    race.mode = 'countdown'; race.countT = 1.8; race.lastCount = 2;
  } else if (name === 'curve') {
    race.mode = 'race'; race.raceTime = 38.4; race.lapTime = 12.6; race.bestLap = 25.8; race.coins = 14;
    place(L + 196 * SEG, -0.25, MAX_SPEED * 0.88);
    rivals([[900, 0.4], [1900, -0.5], [2900, 0.15], [4100, -0.35], [5400, 0.55], [-1600, 0.5], [6800, -0.15]]);
    race.item = 'turbo'; race.driftDir = -1; race.driftCharge = 1.15; race.steerVis = -0.8;
    race.say('LAP 2!', '#ffd93d'); race.messageT = 2.0;
  } else if (name === 'boost') {
    race.mode = 'race'; race.raceTime = 57.2; race.lapTime = 6.1; race.bestLap = 25.4; race.coins = 23;
    place(L + 336 * SEG, 0.1, MAX_SPEED * 1.24);
    rivals([[1500, -0.35], [2800, 0.45], [4300, -0.1], [-2200, -0.5], [6100, 0.3], [7600, -0.55], [-3900, 0.45]]);
    race.boostT = 1.7; race.shieldT = 6;
    race.bubbles.push({ dist: race.playerDist + 2400, x: -0.2, speed: MAX_SPEED * 1.45, owner: 'YOU', target: null });
    race.oils.push({ dist: race.playerDist + 5200, x: 0.45, owner: 'BORIS', age: 3 });
    race.say('TURBO PEPPER! 🌶️', '#ffb03d'); race.messageT = 2.0;
  } else if (name === 'finish') {
    race.mode = 'race'; race.raceTime = 53.8; race.lapTime = 17.4; race.bestLap = 17.4; race.coins = 31;
    place(race.line + 3 * L + 950, 0, MAX_SPEED * 0.72);
    rivals([[-1500, -0.45], [-3100, 0.4], [-4700, -0.15], [-6500, 0.55], [-8400, -0.5], [-10500, 0.2], [-12800, -0.3]]);
    race.finish();
    race.boostT = 0.9;
  }
  race.position = race.karts.filter(k => k.dist > race.playerDist).length + 1;
  race.prevPosition = race.position;
  frozen = true;
}
if (params.has('scene')) stageScene(params.get('scene'));
if (autopilot) { race.startCountdown(); race.countT = 0.05; startBtn.style.display = 'none'; }

let last = performance.now(), time = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now; time += dt;

  if (input.take('mutePressed')) muteBtn.click();
  if (input.take('pausePressed') && (race.mode === 'race' || race.mode === 'countdown')) race.paused = !race.paused;
  if (input.take('restartPressed') && race.mode !== 'title') beginRace();
  if (race.mode === 'title' && (input.keys.Enter || input.keys.Space)) { input.take('itemPressed'); beginRace(); }
  if (input.take('itemPressed')) { sound.ensure(); race.useItem(); }
  if (autopilot && race.mode === 'race' && race.item) race.useItem();

  if (!frozen) race.update(dt, input, autopilot);
  else race.updateParticles(dt);
  if (race.mode === 'finished' && !frozen) againBtn.style.display = 'block';

  renderWorld(ctx, race, track, time);
  drawHud(ctx, race, track, time);
  sound.engine(race.speed / MAX_SPEED, race.boostT > 0);
  sound.music(dt, race.mode === 'race');
}
requestAnimationFrame(frame);

// A small handle for play-testing in the console / headless checks.
window.__kart = { race, track, stageScene, beginRace };
