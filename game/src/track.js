// track.js — builds the Sunset Coast circuit: ~840 pseudo-3D segments of straights, sweepers, a hairpin and climbs, dressed with palms, pines, billboards, grandstands, item crates, coin arcs and boost pads.
import { SEG, RUMBLE } from './config.js';

const easeIn = (a, b, t) => a + (b - a) * t * t;
const easeInOut = (a, b, t) => a + (b - a) * (-Math.cos(t * Math.PI) / 2 + 0.5);
const lastY = (segs) => (segs.length === 0 ? 0 : segs[segs.length - 1].p2.world.y);

// Deterministic scatter so the circuit looks the same every load (and in every screenshot).
let seed = 20261223;
const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };

export function buildTrack() {
  seed = 20261223;
  const segments = [];
  const addSegment = (curve, y) => {
    const n = segments.length;
    segments.push({
      index: n, curve,
      p1: { world: { x: 0, y: lastY(segments), z: n * SEG }, camera: {}, screen: {} },
      p2: { world: { x: 0, y, z: (n + 1) * SEG }, camera: {}, screen: {} },
      sprites: [], fog: 0, clip: 0, looped: false,
      color: Math.floor(n / RUMBLE) % 2 ? 'dark' : 'light',
    });
  };
  const addRoad = (enter, hold, leave, curve, y) => {
    const startY = lastY(segments), endY = startY + y, total = enter + hold + leave;
    for (let n = 0; n < enter; n++) addSegment(easeIn(0, curve, n / enter), easeInOut(startY, endY, n / total));
    for (let n = 0; n < hold; n++) addSegment(curve, easeInOut(startY, endY, (enter + n) / total));
    for (let n = 0; n < leave; n++) addSegment(easeInOut(curve, 0, n / leave), easeInOut(startY, endY, (enter + hold + n) / total));
  };
  const straight = (n) => addRoad(n, n, n, 0, 0);
  const curve = (n, c, y = 0) => addRoad(n, n, n, c, y);

  // ---- Sunset Coast GP layout (one lap ≈ 25 s flat out) ----
  straight(14);                 // start/finish straight, grandstands either side
  curve(22, 2, 900);            // Palm Bend, climbing into the sunset
  curve(20, -3, 700);           // left sweeper past the lighthouse
  straight(10);
  curve(16, 4, -500);           // Canyon Drop
  curve(16, -4, -600);          // S-curves, first flick
  curve(16, 5, 300);            // S-curves, second flick
  straight(12);                 // harbour straight, boost pads
  curve(24, 6, 1200);           // Lighthouse Climb, long right-hander
  curve(18, -2, 400);
  curve(14, -7, -900);          // the Hairpin — brake, drift, mini-turbo out
  straight(8);
  curve(20, 3, -700);           // downhill through the pines
  curve(20, -5, 500);           // cliff-edge left
  curve(18, 2, -800);           // final descent
  curve(16, -3, 0);             // last bend onto the straight
  straight(10);

  const N = segments.length;
  const startSeg = 10;

  // ---- roadside dressing ----
  const boards = ['TURBO!', 'GO GO GO', 'SUNSET GP', 'DRIFT!', 'PEPPER POWER', 'LAP IT UP'];
  for (let n = 0; n < N; n++) {
    const seg = segments[n];
    if (n === startSeg) seg.sprites.push({ type: 'arch', offset: 0 });
    if (((n > 2 && n < 34) || n > N - 38) && n % 4 === 0) { // grandstands around the start/finish
      seg.sprites.push({ type: 'stand', offset: -4.3 });
      seg.sprites.push({ type: 'stand', offset: 4.3 });
    }
    if (n % 58 === 44) seg.sprites.push({ type: 'gantry', offset: 0, text: boards[(n / 58 | 0) % boards.length] });
    if (n % 23 === 6) seg.sprites.push({ type: 'board', offset: (rnd() < 0.5 ? -1 : 1) * (2.7 + rnd()), text: boards[(rnd() * boards.length) | 0] });
    if (n % 5 === 0) {                              // trees, both verges
      const side = rnd() < 0.5 ? -1 : 1;
      seg.sprites.push({ type: ['palm', 'pine', 'round'][((rnd() * 3) | 0)], offset: side * (2.0 + rnd() * 2.8), s: 0.8 + rnd() * 0.7 });
      if (rnd() < 0.55) seg.sprites.push({ type: ['palm', 'pine', 'round'][((rnd() * 3) | 0)], offset: -side * (2.1 + rnd() * 3.1), s: 0.8 + rnd() * 0.7 });
    }
    if (n % 9 === 3) seg.sprites.push({ type: 'flag', offset: (rnd() < 0.5 ? -1.55 : 1.55), hue: (rnd() * 360) | 0 });
    if (n % 61 === 30) seg.sprites.push({ type: 'house', offset: (rnd() < 0.5 ? -4.6 : 4.6) });
    if (n % 83 === 40) seg.sprites.push({ type: 'balloon', offset: (rnd() < 0.5 ? -6 : 6), hue: (rnd() * 360) | 0 });
    if (n % 7 === 2 && rnd() < 0.5) seg.sprites.push({ type: 'rock', offset: (rnd() < 0.5 ? -1 : 1) * (1.5 + rnd() * 1.6), s: 0.5 + rnd() * 0.8 });
  }
  segments[150].sprites.push({ type: 'lighthouse', offset: 5.2 });
  segments[151].sprites.push({ type: 'lighthouse', offset: -6.5 });

  // ---- pickups: item crates in rows of four, coin arcs between, boost pads on straights ----
  const crates = [], coins = [], pads = [];
  for (let n = 64; n < N - 20; n += 58) {
    for (const x of [-0.78, -0.26, 0.26, 0.78]) crates.push({ seg: n, x, taken: 0 });
    for (let k = 0; k < 6; k++) coins.push({ seg: n + 14 + k * 2, x: Math.sin(k / 5 * Math.PI) * 0.7 - 0.35, taken: 0 });
  }
  for (const n of [118, 119, 330, 331, 560, 561]) pads.push({ seg: n, x: n % 2 ? 0.45 : -0.45 });

  // ---- minimap outline: integrate heading from curvature, then normalise ----
  const pts = []; let hx = 0, hz = 0, ang = -Math.PI / 2;
  for (let n = 0; n < N; n += 4) {
    ang += segments[n].curve * 0.021 * 4;
    hx += Math.cos(ang) * 4; hz += Math.sin(ang) * 4;
    pts.push([hx, hz]);
  }
  const xs = pts.map(p => p[0]), zs = pts.map(p => p[1]);
  const minX = Math.min(...xs), maxX = Math.max(...xs), minZ = Math.min(...zs), maxZ = Math.max(...zs);
  const minimap = pts.map(([x, z]) => [(x - minX) / (maxX - minX || 1), (z - minZ) / (maxZ - minZ || 1)]);

  return { segments, N, trackLength: N * SEG, startSeg, crates, coins, pads, minimap };
}
