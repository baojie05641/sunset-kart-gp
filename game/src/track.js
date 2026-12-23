// track.js — builds the three circuits from one segment engine: Sunset Coast (palms,
// lighthouse, hairpin), Neon City (midnight streets between neon towers) and Frost Peak
// (snowy climbs, switchbacks, snowmen). Each has its own layout, palette and roadside
// dressing, plus item crates, coin arcs and boost pads.
import { SEG, RUMBLE, TRACKS } from './config.js';

const easeIn = (a, b, t) => a + (b - a) * t * t;
const easeInOut = (a, b, t) => a + (b - a) * (-Math.cos(t * Math.PI) / 2 + 0.5);
const lastY = (segs) => (segs.length === 0 ? 0 : segs[segs.length - 1].p2.world.y);

// Deterministic scatter so every circuit looks the same on every load (and in every screenshot).
let seed = 20261223;
const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };

// Road/ground palette + billboard slogans per theme (sky is painted in render.js).
const THEMES = {
  sunset: {
    seed: 20261223, arch: '🏁 SUNSET KART GP 🏁',
    boards: ['TURBO!', 'GO GO GO', 'SUNSET GP', 'DRIFT!', 'PEPPER POWER', 'LAP IT UP'],
    colors: {
      light: { road: '#606473', grass: '#47b357', rumble: '#e33f4e', lane: '#ffe9a8' },
      dark:  { road: '#585c6a', grass: '#3da34c', rumble: '#f4f1e6', lane: null },
      fog: 'rgba(255,150,90,',
    },
  },
  neon: {
    seed: 777001, arch: '🌃 NEON CITY GP 🌃',
    boards: ['NEON!', 'MIDNIGHT GP', 'TURBO!', 'DRIFT CITY', 'GO GO GO', 'PEPPER POWER'],
    colors: {
      light: { road: '#2c2f45', grass: '#141830', rumble: '#ff2ea6', lane: '#22e6ff' },
      dark:  { road: '#262940', grass: '#10142a', rumble: '#22e6ff', lane: null },
      fog: 'rgba(18,28,80,',
    },
  },
  snow: {
    seed: 424242, arch: '🏔️ FROST PEAK GP 🏔️',
    boards: ['FROST GP', 'DRIFT!', 'TURBO!', 'SNOW GO GO', 'PEPPER POWER', 'LAP IT UP'],
    colors: {
      light: { road: '#7d8aa0', grass: '#f4f9ff', rumble: '#e33f4e', lane: '#ffffff' },
      dark:  { road: '#72809a', grass: '#e2eefb', rumble: '#ffffff', lane: null },
      fog: 'rgba(210,230,250,',
    },
  },
};

export function buildTrack(id = 'sunset') {
  const meta = TRACKS.find(t => t.id === id) || TRACKS[0];
  const theme = THEMES[meta.id];
  seed = theme.seed;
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

  if (meta.id === 'sunset') {
    // ---- Sunset Coast layout (one lap ≈ 25 s flat out) ----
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
  } else if (meta.id === 'neon') {
    // ---- Neon City: tighter, flatter, relentless left-right flicks between towers ----
    straight(12);                 // start straight under the neon arch
    curve(14, -5, 150);           // hard left into the grid
    curve(14, 6, -100);           // flick right
    curve(12, -6, 0);             // flick left again — drift chain
    straight(8);
    curve(18, 4, 350);            // elevated sweeper
    curve(12, -7, -200);          // alley hairpin
    straight(10);                 // boulevard, boost pads
    curve(16, 5, 0);
    curve(16, -5, 250);           // S-bend past the signs
    curve(12, 7, -350);           // tight right
    straight(7);
    curve(20, -3, 500);           // long climb to the skyline
    curve(14, 6, -600);           // drop back down
    curve(14, -4, 0);
    curve(16, 3, -200);           // final kink onto the straight
    straight(9);
  } else {
    // ---- Frost Peak: big climbs, long descents, icy switchbacks ----
    straight(13);                 // start straight by the cabins
    curve(24, 3, 1500);           // the long climb
    curve(16, -6, 600);           // switchback left
    curve(16, 6, 400);            // switchback right
    straight(9);                  // ridge straight, boost pads
    curve(18, -4, -900);          // descent begins
    curve(14, 7, -700);           // icy hairpin
    curve(20, -2, -500);          // sweeping valley run
    straight(11);
    curve(22, 5, 1100);           // second climb
    curve(14, -7, 300);           // summit hairpin
    curve(18, 4, -1200);          // the big drop
    curve(16, -5, -800);
    curve(18, 2, -600);           // final descent to the line
    straight(10);
  }

  const N = segments.length;
  const startSeg = 10;

  // ---- roadside dressing, per theme ----
  const boards = theme.boards;
  const verge = { // [sprite types, how often (every n segs), offset range]
    sunset: [['palm', 'pine', 'round'], 5, 2.0],
    neon:   [['building', 'building', 'lamp'], 4, 3.4],
    snow:   [['snowpine', 'snowpine', 'snowpine'], 5, 2.0],
  }[meta.id];
  for (let n = 0; n < N; n++) {
    const seg = segments[n];
    if (n === startSeg) seg.sprites.push({ type: 'arch', offset: 0 });
    if (((n > 2 && n < 34) || n > N - 38) && n % 4 === 0) { // grandstands around the start/finish
      seg.sprites.push({ type: 'stand', offset: -4.3 });
      seg.sprites.push({ type: 'stand', offset: 4.3 });
    }
    if (n % 58 === 44) seg.sprites.push({ type: 'gantry', offset: 0, text: boards[(n / 58 | 0) % boards.length] });
    if (n % 23 === 6) seg.sprites.push({ type: meta.id === 'neon' ? 'neonsign' : 'board', offset: (rnd() < 0.5 ? -1 : 1) * (2.7 + rnd()), text: boards[(rnd() * boards.length) | 0], hue: (rnd() * 360) | 0 });
    if (n % verge[1] === 0) {      // trees / towers, both verges
      const side = rnd() < 0.5 ? -1 : 1;
      const pick = () => verge[0][((rnd() * verge[0].length) | 0)];
      seg.sprites.push({ type: pick(), offset: side * (verge[2] + rnd() * 2.8), s: 0.8 + rnd() * 0.9, hue: (rnd() * 360) | 0 });
      if (rnd() < 0.6) seg.sprites.push({ type: pick(), offset: -side * (verge[2] + 0.1 + rnd() * 3.1), s: 0.8 + rnd() * 0.9, hue: (rnd() * 360) | 0 });
    }
    if (meta.id === 'neon' && n % 6 === 3) { // street lamps lining the boulevards
      seg.sprites.push({ type: 'lamp', offset: -1.6, hue: 320 });
      seg.sprites.push({ type: 'lamp', offset: 1.6, hue: 190 });
    }
    if (n % 9 === 3) seg.sprites.push({ type: 'flag', offset: (rnd() < 0.5 ? -1.55 : 1.55), hue: (rnd() * 360) | 0 });
    if (n % 61 === 30 && meta.id !== 'neon') seg.sprites.push({ type: meta.id === 'snow' ? 'cabin' : 'house', offset: (rnd() < 0.5 ? -4.6 : 4.6) });
    if (n % 83 === 40 && meta.id === 'sunset') seg.sprites.push({ type: 'balloon', offset: (rnd() < 0.5 ? -6 : 6), hue: (rnd() * 360) | 0 });
    if (n % 37 === 18 && meta.id === 'snow') seg.sprites.push({ type: 'snowman', offset: (rnd() < 0.5 ? -1.9 : 1.9) });
    if (n % 7 === 2 && rnd() < 0.5 && meta.id !== 'neon') seg.sprites.push({ type: 'rock', offset: (rnd() < 0.5 ? -1 : 1) * (1.5 + rnd() * 1.6), s: 0.5 + rnd() * 0.8 });
  }
  if (meta.id === 'sunset') {
    segments[150].sprites.push({ type: 'lighthouse', offset: 5.2 });
    segments[151].sprites.push({ type: 'lighthouse', offset: -6.5 });
  }

  // ---- pickups: item crates in rows of four, coin arcs between, boost pads on straights ----
  const crates = [], coins = [], pads = [];
  for (let n = 64; n < N - 20; n += 58) {
    for (const x of [-0.78, -0.26, 0.26, 0.78]) crates.push({ seg: n, x, taken: 0 });
    for (let k = 0; k < 6; k++) coins.push({ seg: n + 14 + k * 2, x: Math.sin(k / 5 * Math.PI) * 0.7 - 0.35, taken: 0 });
  }
  for (const f of [0.16, 0.44, 0.72]) {
    const n = Math.floor(N * f);
    pads.push({ seg: n, x: -0.45 }, { seg: n + 1, x: 0.45 });
  }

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

  return { id: meta.id, meta, theme, segments, N, trackLength: N * SEG, startSeg, crates, coins, pads, minimap };
}
