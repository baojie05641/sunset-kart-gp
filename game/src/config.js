// config.js — every tuning knob for Sunset Kart GP: road geometry, kart speeds, the eight racers and the item table.
export const W = 1280, H = 720;
export const SEG = 200;                 // length of one road segment (world units)
export const RUMBLE = 3;                // segments per red/white rumble stripe
export const ROAD_W = 2150;             // half-width of the road (world units)
export const CAM_H = 1180;              // camera height above the road
export const CAM_DEPTH = 0.84;          // camera depth (field of view)
export const PLAYER_Z = CAM_H * CAM_DEPTH;
export const DRAW = 170;                // segments drawn ahead
export const FOG = 5.2;                 // fog density towards the horizon
export const MAX_SPEED = SEG * 62;      // 12,400 u/s ≈ 198 km/h on the dial
export const ACCEL = MAX_SPEED / 4.2;
export const BRAKE = -MAX_SPEED * 0.9;
export const DECEL = -MAX_SPEED / 6;
export const OFFROAD_DECEL = -MAX_SPEED * 0.85;
export const OFFROAD_LIMIT = MAX_SPEED / 3.4;
export const CENTRIFUGAL = 0.30;
export const TOTAL_LAPS = 3;
export const KART_W = 0.62;             // kart width in road half-widths (collision)

// The grid: you start 8th, in the plum kart, with seven rivals to chase down.
export const RACERS = [
  { name: 'PIP',   color: '#ffcf3f', dark: '#c78f00', skill: 0.93 },
  { name: 'ZARA',  color: '#ff4d6d', dark: '#b81f42', skill: 0.94 },
  { name: 'MOSS',  color: '#3ecf6e', dark: '#1c8a42', skill: 0.922 },
  { name: 'BORIS', color: '#4da3ff', dark: '#1d5fc0', skill: 0.948 },
  { name: 'LULU',  color: '#ff8a3d', dark: '#c2540d', skill: 0.915 },
  { name: 'NIX',   color: '#38d6d0', dark: '#148a86', skill: 0.936 },
  { name: 'ROSA',  color: '#c77dff', dark: '#7d3fc4', skill: 0.928 },
  { name: 'YOU',   color: '#8e2de2', dark: '#4a0e8f', skill: 1.0, player: true },
];

// Items you can pull from a glowing crate. Worse position, better luck (see race.js).
export const ITEMS = {
  turbo:  { label: 'TURBO PEPPER', icon: '🌶️', color: '#ff5340' },
  shield: { label: 'BUBBLE SHIELD', icon: '🫧', color: '#4dc9ff' },
  oil:    { label: 'OIL SLICK', icon: '🛢️', color: '#5a4a72' },
  bubble: { label: 'HOMING BUBBLE', icon: '🎈', color: '#ff6ec7' },
  triple: { label: 'TRIPLE TURBO', icon: '🔥', color: '#ffb03d' },
};

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const overlap = (x1, w1, x2, w2, pct = 1) => {
  const h1 = (w1 * pct) / 2, h2 = (w2 * pct) / 2;
  return !(x1 + h1 < x2 - h2 || x1 - h1 > x2 + h2);
};
export const fmtTime = (t) => {
  if (t == null || !isFinite(t)) return '--:--.-';
  const m = Math.floor(t / 60), s = t - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
};
