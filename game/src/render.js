// render.js — draws the world: sunset sky with a striped sun, layered mountains, the pseudo-3D road with red/white rumbles and a chequered finish, palms/pines/billboards/grandstands, glowing item crates, coin arcs, boost pads, oil, bubbles, particles and eight detailed karts (shadow, spoiler, helmet, exhaust flames, name plates).
import { W, H, SEG, ROAD_W, CAM_H, CAM_DEPTH, PLAYER_Z, DRAW, FOG, clamp, lerp } from './config.js';

const COLORS = {
  light: { road: '#606473', grass: '#47b357', rumble: '#e33f4e', lane: '#ffe9a8' },
  dark:  { road: '#585c6a', grass: '#3da34c', rumble: '#f4f1e6', lane: null },
  fog: 'rgba(255,150,90,',
};

function project(p, camX, camY, camZ) {
  p.camera.x = (p.world.x || 0) - camX;
  p.camera.y = (p.world.y || 0) - camY;
  p.camera.z = (p.world.z || 0) - camZ;
  p.screen.scale = CAM_DEPTH / p.camera.z;
  p.screen.x = Math.round(W / 2 + p.screen.scale * p.camera.x * W / 2);
  p.screen.y = Math.round(H / 2 - p.screen.scale * p.camera.y * H / 2);
  p.screen.w = Math.round(p.screen.scale * ROAD_W * W / 2);
}
function poly(ctx, x1, y1, x2, y2, x3, y3, x4, y4, color) {
  ctx.fillStyle = color; ctx.beginPath();
  ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.lineTo(x4, y4);
  ctx.closePath(); ctx.fill();
}
function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

export function renderWorld(ctx, race, track, time) {
  const position = race.positionZ;
  const baseSeg = track.segments[Math.floor(position / SEG) % track.N];
  const basePct = (position % SEG) / SEG;
  const playerSeg = track.segments[Math.floor((position + PLAYER_Z) / SEG) % track.N];
  const playerPct = ((position + PLAYER_Z) % SEG) / SEG;
  const playerY = lerp(playerSeg.p1.world.y, playerSeg.p2.world.y, playerPct);

  ctx.save();
  if (race.shake > 0) ctx.translate((Math.random() - 0.5) * race.shake * 22, (Math.random() - 0.5) * race.shake * 14);
  drawSky(ctx, race, time);

  // ---- project & draw road segments, near to far ----
  let maxy = H, x = 0, dx = -(baseSeg.curve * basePct);
  const padsBySeg = new Map(track.pads.map(p => [p.seg, p]));
  for (let n = 0; n < DRAW; n++) {
    const seg = track.segments[(baseSeg.index + n) % track.N];
    seg.looped = seg.index < baseSeg.index;
    seg.fog = 1 - Math.exp(-FOG * Math.pow(n / DRAW, 2) * 2.2);
    seg.clip = maxy;
    const camZ = position - (seg.looped ? track.trackLength : 0);
    project(seg.p1, race.playerX * ROAD_W - x, playerY + CAM_H, camZ);
    project(seg.p2, race.playerX * ROAD_W - x - dx, playerY + CAM_H, camZ);
    x += dx; dx += seg.curve;
    if (seg.p1.camera.z <= CAM_DEPTH || seg.p2.screen.y >= seg.p1.screen.y || seg.p2.screen.y >= maxy) continue;
    drawSegment(ctx, seg, track, padsBySeg.get(seg.index));
    maxy = seg.p1.screen.y;
  }

  // ---- entities, far to near ----
  const ents = [];
  const rel = (dist) => { const L = track.trackLength; return (((dist - race.playerDist) % L) + L) % L; };
  for (const k of race.karts) { const r = rel(k.dist); if (r < DRAW * SEG) ents.push({ kind: 'kart', r, dist: k.dist, x: k.x, k }); }
  for (const c of track.crates) if (c.taken <= 0) { const d = c.seg * SEG; const r = rel(d); if (r < DRAW * SEG) ents.push({ kind: 'crate', r, dist: d, x: c.x }); }
  for (const c of track.coins) if (c.taken <= 0) { const d = c.seg * SEG; const r = rel(d); if (r < DRAW * SEG) ents.push({ kind: 'coin', r, dist: d, x: c.x }); }
  for (const o of race.oils) { const r = rel(o.dist); if (r < DRAW * SEG) ents.push({ kind: 'oil', r, dist: o.dist, x: o.x }); }
  for (const b of race.bubbles) { const r = rel(b.dist); if (r < DRAW * SEG) ents.push({ kind: 'bubble', r, dist: b.dist, x: b.x }); }
  for (const p of race.particles) { const r = rel(p.dist); if (r > 200 && r < DRAW * SEG) ents.push({ kind: 'particle', r, dist: p.dist, x: p.x, p }); }
  // roadside sprites ride along with their segment
  for (let n = DRAW - 1; n >= 0; n--) {
    const seg = track.segments[(baseSeg.index + n) % track.N];
    for (const s of seg.sprites) drawSprite(ctx, race, track, seg, s, time);
  }
  ents.sort((a, b) => b.r - a.r);
  for (const e of ents) drawEntity(ctx, race, track, e, time);

  drawPlayerKart(ctx, race, time);
  if (race.boostT > 0) drawSpeedLines(ctx, time);
  ctx.restore();
}

// Screen position of a world point (dist along track, lateral x in road half-widths).
function posAt(race, track, dist, x) {
  const L = track.trackLength;
  const z = ((dist % L) + L) % L;
  const seg = track.segments[Math.floor(z / SEG) % track.N];
  const pct = (z % SEG) / SEG;
  const sx = lerp(seg.p1.screen.x, seg.p2.screen.x, pct);
  const sy = lerp(seg.p1.screen.y, seg.p2.screen.y, pct);
  const scale = lerp(seg.p1.screen.scale, seg.p2.screen.scale, pct);
  return { x: sx + scale * x * ROAD_W * W / 2, y: sy, scale, clip: seg.clip, roadW: lerp(seg.p1.screen.w, seg.p2.screen.w, pct) };
}
const sizeAt = (scale, roadUnits) => scale * (W / 2) * ROAD_W * roadUnits;

function drawSegment(ctx, seg, track, pad) {
  const c = COLORS[seg.color];
  const { x: x1, y: y1, w: w1 } = seg.p1.screen, { x: x2, y: y2, w: w2 } = seg.p2.screen;
  ctx.fillStyle = c.grass; ctx.fillRect(0, y2, W, y1 - y2);
  const r1 = w1 * 1.16, r2 = w2 * 1.16;
  poly(ctx, x1 - r1, y1, x1 - w1, y1, x2 - w2, y2, x2 - r2, y2, c.rumble);
  poly(ctx, x1 + r1, y1, x1 + w1, y1, x2 + w2, y2, x2 + r2, y2, c.rumble);
  poly(ctx, x1 - w1, y1, x1 + w1, y1, x2 + w2, y2, x2 - w2, y2, c.road);
  if (seg.index === track.startSeg || seg.index === track.startSeg + 1) drawChequers(ctx, x1, y1, w1, x2, y2, w2);
  else if (c.lane) {
    for (const lx of [-0.34, 0.34]) {
      const lw1 = w1 * 0.018, lw2 = w2 * 0.018;
      poly(ctx, x1 + w1 * lx - lw1, y1, x1 + w1 * lx + lw1, y1, x2 + w2 * lx + lw2, y2, x2 + w2 * lx - lw2, y2, c.lane);
    }
  }
  if (pad) { // glowing cyan boost chevrons
    const px1 = x1 + w1 * pad.x, px2 = x2 + w2 * pad.x, pw1 = w1 * 0.3, pw2 = w2 * 0.3;
    ctx.fillStyle = 'rgba(60,220,255,0.85)';
    poly(ctx, px1 - pw1, y1, px1, y1 - (y1 - y2) * 0.7, px1 + pw1, y1, px1, y1 - (y1 - y2) * 0.25, 'rgba(60,220,255,0.9)');
    void px2; void pw2;
  }
  if (seg.fog > 0.02) { ctx.fillStyle = COLORS.fog + (seg.fog * 0.75) + ')'; ctx.fillRect(0, y2, W, y1 - y2); }
}
function drawChequers(ctx, x1, y1, w1, x2, y2, w2) {
  const cols = 8;
  for (let i = 0; i < cols; i++) {
    const a = -1 + (2 * i) / cols, b = -1 + (2 * (i + 1)) / cols;
    poly(ctx, x1 + w1 * a, y1, x1 + w1 * b, y1, x2 + w2 * b, y2, x2 + w2 * a, y2, i % 2 ? '#14141c' : '#ffffff');
  }
}

function drawSky(ctx, race, time) {
  const g = ctx.createLinearGradient(0, 0, 0, H * 0.62);
  g.addColorStop(0, '#2b1a5e'); g.addColorStop(0.35, '#7b2d8b'); g.addColorStop(0.62, '#e8507a');
  g.addColorStop(0.85, '#ff8a3d'); g.addColorStop(1, '#ffc65c');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // striped sunset sun
  const sunX = W * 0.68 - race.skyOff * 30, sunY = H * 0.46, sunR = 118;
  const sg = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, sunR * 2.1);
  sg.addColorStop(0, 'rgba(255,220,130,0.85)'); sg.addColorStop(1, 'rgba(255,140,60,0)');
  ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(sunX, sunY, sunR * 2.1, 0, 7); ctx.fill();
  ctx.save(); ctx.beginPath(); ctx.arc(sunX, sunY, sunR, 0, 7); ctx.clip();
  const sunG = ctx.createLinearGradient(0, sunY - sunR, 0, sunY + sunR);
  sunG.addColorStop(0, '#ffe98a'); sunG.addColorStop(0.6, '#ffb03d'); sunG.addColorStop(1, '#ff5e62');
  ctx.fillStyle = sunG; ctx.fillRect(sunX - sunR, sunY - sunR, sunR * 2, sunR * 2);
  ctx.fillStyle = 'rgba(123,45,139,0.55)';
  for (let i = 0; i < 5; i++) ctx.fillRect(sunX - sunR, sunY + 18 + i * 20, sunR * 2, 3 + i * 2.2);
  ctx.restore();
  // clouds drifting with the curves
  ctx.fillStyle = 'rgba(255,190,170,0.75)';
  for (let i = 0; i < 9; i++) {
    const cx = ((i * 263 - race.skyOff * 140 - time * 4) % (W + 320) + W + 320) % (W + 320) - 160;
    const cy = 42 + (i % 4) * 46, s = 0.7 + (i % 3) * 0.35;
    cloud(ctx, cx, cy, s);
  }
  // two mountain layers
  mountainLayer(ctx, race.hillOff * 26, H * 0.5, 120, '#5b2a72', 0.9);
  mountainLayer(ctx, race.hillOff * 55, H * 0.53, 82, '#3d1d5c', 1.7);
  // sea glitter at the horizon edges
  ctx.fillStyle = 'rgba(255,170,90,0.35)';
  for (let i = 0; i < 40; i++) {
    const sx = (i * 173 + ((time * 30) | 0)) % W;
    ctx.fillRect(sx, H * 0.535 + (i % 5) * 3, 16 + (i % 4) * 9, 2);
  }
}
function cloud(ctx, x, y, s) {
  ctx.beginPath();
  ctx.ellipse(x, y, 62 * s, 17 * s, 0, 0, 7);
  ctx.ellipse(x - 38 * s, y + 6 * s, 42 * s, 13 * s, 0, 0, 7);
  ctx.ellipse(x + 42 * s, y + 5 * s, 46 * s, 14 * s, 0, 0, 7);
  ctx.fill();
}
function mountainLayer(ctx, off, base, amp, color, freq) {
  ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(0, base + 60);
  for (let x = 0; x <= W; x += 32) {
    const y = base - Math.abs(Math.sin((x + off) * 0.004 * freq)) * amp - Math.sin((x + off) * 0.011 * freq) * amp * 0.3;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(W, base + 60); ctx.closePath(); ctx.fill();
}

// ---------- roadside sprites ----------
function drawSprite(ctx, race, track, seg, s, time) {
  const p = posAt(race, track, seg.index * SEG, s.offset);
  if (p.y > H + 200 || !(p.scale > 0) || sizeAt(p.scale, 1) > 620) return; // skip sprites at/behind the camera
  ctx.save();
  if (p.clip < p.y) { ctx.beginPath(); ctx.rect(0, 0, W, p.clip); ctx.clip(); }
  ctx.globalAlpha = clamp(1 - seg.fog * 0.75, 0.15, 1);
  const u = (roadUnits) => sizeAt(p.scale, roadUnits);
  if (s.type === 'arch' || s.type === 'gantry') drawArch(ctx, race, p, u, s, time);
  else if (s.type === 'stand') drawStand(ctx, p, (n)=>u(n*0.82));
  else if (s.type === 'board') drawBoard(ctx, p, (n)=>u(n*0.68), s.text);
  else if (s.type === 'palm') drawPalm(ctx, p, u(0.85 * (s.s || 1)));
  else if (s.type === 'pine') drawPine(ctx, p, u(0.8 * (s.s || 1)));
  else if (s.type === 'round') drawRoundTree(ctx, p, u(0.82 * (s.s || 1)));
  else if (s.type === 'flag') drawFlag(ctx, p, u(0.34), s.hue, time);
  else if (s.type === 'house') drawHouse(ctx, p, u(1.7));
  else if (s.type === 'balloon') drawBalloon(ctx, p, u(1.3), s.hue, time);
  else if (s.type === 'rock') drawRock(ctx, p, u(0.7 * (s.s || 1)));
  else if (s.type === 'lighthouse') drawLighthouse(ctx, p, u(2.2), time);
  ctx.restore();
}
function drawArch(ctx, race, p, u, s, time) {
  const roadHalf = p.roadW, top = p.y - u(1.55), pillarW = Math.max(3, u(0.16));
  for (const side of [-1, 1]) {
    const px = p.x + side * roadHalf * 1.22;
    ctx.fillStyle = '#2b2b3d'; ctx.fillRect(px - pillarW / 2, top, pillarW, p.y - top);
    ctx.fillStyle = '#ffd93d';
    for (let i = 0; i < 5; i++) ctx.fillRect(px - pillarW / 2, top + (p.y - top) * i / 5, pillarW, (p.y - top) / 10);
  }
  const bx = p.x - roadHalf * 1.3, bw = roadHalf * 2.6, bh = u(0.42);
  const g = ctx.createLinearGradient(bx, top - bh, bx, top);
  g.addColorStop(0, '#8e2de2'); g.addColorStop(1, '#e8507a');
  ctx.fillStyle = g; rr(ctx, bx, top - bh, bw, bh, Math.min(14, bh * 0.3)); ctx.fill();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = Math.max(1.5, bh * 0.05); ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = `900 ${Math.max(9, bh * 0.52)}px "Trebuchet MS", sans-serif`;
  ctx.fillText(s.type === 'arch' ? '🏁 SUNSET KART GP 🏁' : s.text, p.x, top - bh / 2 + 1);
  // chequered bunting under the banner
  const n = 16;
  for (let i = 0; i < n; i++) {
    const fx = bx + bw * i / n, fy = top + Math.sin(i / n * Math.PI) * bh * 0.22 + Math.sin(time * 3 + i) * 1.5;
    ctx.fillStyle = i % 2 ? '#14141c' : '#fff';
    ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(fx + bw / n, fy); ctx.lineTo(fx + bw / n / 2, fy + bh * 0.34); ctx.closePath(); ctx.fill();
  }
  if (s.type === 'arch' && race.mode === 'countdown') { // start lights on the arch
    const lit = race.countT > 2.4 ? 1 : race.countT > 1.2 ? 2 : 3;
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = i < lit ? '#ff4040' : '#40151c';
      ctx.beginPath(); ctx.arc(p.x + (i - 1) * bh * 0.55, top + bh * 0.62, bh * 0.2, 0, 7); ctx.fill();
    }
  }
}
function drawStand(ctx, p, u) {
  const w = u(2.5), h = u(1.15), x = p.x - w / 2, y = p.y - h;
  ctx.fillStyle = '#4a3a6e'; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = '#ff8a3d'; ctx.beginPath();
  ctx.moveTo(x - w * 0.04, y); ctx.lineTo(x + w * 0.5, y - h * 0.34); ctx.lineTo(x + w * 1.04, y); ctx.closePath(); ctx.fill();
  const cols = ['#ffd93d', '#ff6ec7', '#4dc9ff', '#7dff6a', '#ffffff', '#ff8a3d'];
  for (let r = 0; r < 4; r++) for (let i = 0; i < 22; i++) {
    ctx.fillStyle = cols[(i * 7 + r * 3) % cols.length];
    ctx.beginPath(); ctx.arc(x + w * (0.04 + i * 0.043), y + h * (0.22 + r * 0.2), Math.max(1, w * 0.013), 0, 7); ctx.fill();
  }
}
function drawBoard(ctx, p, u, text) {
  const w = u(1.5), h = w * 0.42, x = p.x - w / 2, y = p.y - h - u(0.5);
  ctx.fillStyle = '#3a3a4d'; ctx.fillRect(p.x - w * 0.03, y + h, w * 0.06, u(0.5));
  const g = ctx.createLinearGradient(x, y, x + w, y + h);
  g.addColorStop(0, '#ffb03d'); g.addColorStop(1, '#ff5e62');
  ctx.fillStyle = g; rr(ctx, x, y, w, h, Math.min(10, h * 0.18)); ctx.fill();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = Math.max(1, h * 0.05); ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = `900 ${Math.max(8, h * 0.44)}px "Trebuchet MS", sans-serif`;
  ctx.fillText(text, p.x, y + h / 2);
}
function drawPalm(ctx, p, w) {
  const h = w * 1.7;
  ctx.strokeStyle = '#8a5a33'; ctx.lineWidth = Math.max(2, w * 0.09); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.quadraticCurveTo(p.x + w * 0.12, p.y - h * 0.6, p.x + w * 0.3, p.y - h); ctx.stroke();
  ctx.strokeStyle = '#1f9d55'; ctx.lineWidth = Math.max(2, w * 0.07);
  for (let i = 0; i < 7; i++) {
    const a = Math.PI * (0.05 + i * 0.15);
    ctx.beginPath(); ctx.moveTo(p.x + w * 0.3, p.y - h);
    ctx.quadraticCurveTo(p.x + w * 0.3 + Math.cos(a) * w * 0.55, p.y - h - Math.sin(a) * w * 0.4,
      p.x + w * 0.3 + Math.cos(a) * w * 0.85, p.y - h - Math.sin(a) * w * 0.42 + w * 0.3);
    ctx.stroke();
  }
  ctx.fillStyle = '#6b4423';
  ctx.beginPath(); ctx.arc(p.x + w * 0.26, p.y - h + w * 0.05, w * 0.07, 0, 7); ctx.arc(p.x + w * 0.36, p.y - h + w * 0.07, w * 0.06, 0, 7); ctx.fill();
}
function drawPine(ctx, p, w) {
  const h = w * 1.9;
  ctx.fillStyle = '#6b4423'; ctx.fillRect(p.x - w * 0.05, p.y - h * 0.18, w * 0.1, h * 0.18);
  for (let i = 0; i < 3; i++) {
    const tw = w * (1 - i * 0.26), ty = p.y - h * (0.14 + i * 0.3);
    ctx.fillStyle = ['#177245', '#1c8a52', '#22a35f'][i];
    ctx.beginPath(); ctx.moveTo(p.x - tw / 2, ty); ctx.lineTo(p.x, ty - h * 0.42); ctx.lineTo(p.x + tw / 2, ty); ctx.closePath(); ctx.fill();
  }
}
function drawRoundTree(ctx, p, w) {
  ctx.fillStyle = '#7a4a26'; ctx.fillRect(p.x - w * 0.045, p.y - w * 0.55, w * 0.09, w * 0.55);
  const blobs = [[0, -1.05, 0.52], [-0.34, -0.8, 0.38], [0.34, -0.82, 0.4], [0, -0.68, 0.42]];
  for (const [bx, by, br] of blobs) {
    const g = ctx.createRadialGradient(p.x + bx * w - br * w * 0.3, p.y + by * w - br * w * 0.3, br * w * 0.2, p.x + bx * w, p.y + by * w, br * w);
    g.addColorStop(0, '#5fd06e'); g.addColorStop(1, '#1f8a45');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x + bx * w, p.y + by * w, br * w, 0, 7); ctx.fill();
  }
  ctx.fillStyle = '#ff5e62';
  for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.arc(p.x + Math.sin(i * 2.4) * w * 0.36, p.y - w * (0.75 + (i % 3) * 0.18), Math.max(1.2, w * 0.035), 0, 7); ctx.fill(); }
}
function drawFlag(ctx, p, w, hue, time) {
  const h = w * 2.1;
  ctx.strokeStyle = '#e8e8f0'; ctx.lineWidth = Math.max(1.5, w * 0.06);
  ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x, p.y - h); ctx.stroke();
  const wave = Math.sin(time * 6 + p.x * 0.05) * w * 0.1;
  ctx.fillStyle = `hsl(${hue} 85% 60%)`;
  ctx.beginPath(); ctx.moveTo(p.x, p.y - h);
  ctx.quadraticCurveTo(p.x + w * 0.55, p.y - h + wave, p.x + w * 0.95, p.y - h + w * 0.22 + wave);
  ctx.quadraticCurveTo(p.x + w * 0.5, p.y - h + w * 0.42, p.x, p.y - h + w * 0.5);
  ctx.closePath(); ctx.fill();
}
function drawHouse(ctx, p, w) {
  const h = w * 0.62, x = p.x - w / 2, y = p.y - h;
  ctx.fillStyle = '#ffe3c2'; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = '#c94f38'; ctx.beginPath();
  ctx.moveTo(x - w * 0.08, y); ctx.lineTo(p.x, y - h * 0.62); ctx.lineTo(x + w * 1.08, y); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffd93d';
  ctx.fillRect(x + w * 0.14, y + h * 0.3, w * 0.18, h * 0.3); ctx.fillRect(x + w * 0.68, y + h * 0.3, w * 0.18, h * 0.3);
  ctx.fillStyle = '#7a4a26'; ctx.fillRect(x + w * 0.42, y + h * 0.42, w * 0.17, h * 0.58);
}
function drawBalloon(ctx, p, w, hue, time) {
  const y = p.y - w * 2.6 + Math.sin(time * 0.9 + hue) * w * 0.12;
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = `hsl(${(hue + i * 36) % 360} 85% ${58 + (i % 2) * 10}%)`;
    ctx.beginPath(); ctx.ellipse(p.x, y, w * (0.5 - Math.abs(i - 2) * 0.1), w * 0.58, 0, 0, 7); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(40,30,60,0.7)'; ctx.lineWidth = Math.max(1, w * 0.02);
  ctx.beginPath(); ctx.moveTo(p.x - w * 0.2, y + w * 0.5); ctx.lineTo(p.x - w * 0.12, y + w * 0.95);
  ctx.moveTo(p.x + w * 0.2, y + w * 0.5); ctx.lineTo(p.x + w * 0.12, y + w * 0.95); ctx.stroke();
  ctx.fillStyle = '#8a5a33'; ctx.fillRect(p.x - w * 0.14, y + w * 0.95, w * 0.28, w * 0.2);
}
function drawRock(ctx, p, w) {
  ctx.fillStyle = '#8d8fa3';
  ctx.beginPath(); ctx.moveTo(p.x - w / 2, p.y); ctx.lineTo(p.x - w * 0.25, p.y - w * 0.55);
  ctx.lineTo(p.x + w * 0.18, p.y - w * 0.72); ctx.lineTo(p.x + w / 2, p.y - w * 0.2); ctx.lineTo(p.x + w / 2, p.y); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#a9abc0';
  ctx.beginPath(); ctx.moveTo(p.x - w * 0.25, p.y - w * 0.55); ctx.lineTo(p.x + w * 0.18, p.y - w * 0.72); ctx.lineTo(p.x + w * 0.1, p.y - w * 0.3); ctx.closePath(); ctx.fill();
}
function drawLighthouse(ctx, p, w, time) {
  const h = w * 2.3, x = p.x - w * 0.22;
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = i % 2 ? '#e33f4e' : '#ffffff';
    const tw = w * (0.44 - i * 0.035);
    ctx.fillRect(p.x - tw / 2, p.y - h * (i + 1) / 5, tw, h / 5 + 1);
  }
  ctx.fillStyle = '#2b2b3d'; ctx.fillRect(x, p.y - h - w * 0.16, w * 0.44, w * 0.16);
  ctx.fillStyle = '#ffd93d'; ctx.beginPath(); ctx.arc(p.x, p.y - h - w * 0.08, w * 0.09, 0, 7); ctx.fill();
  const beam = ctx.createLinearGradient(p.x, p.y - h, p.x + w * 3.4, p.y - h);
  beam.addColorStop(0, 'rgba(255,240,170,0.5)'); beam.addColorStop(1, 'rgba(255,240,170,0)');
  ctx.fillStyle = beam;
  ctx.beginPath(); ctx.moveTo(p.x, p.y - h - w * 0.08);
  ctx.lineTo(p.x + Math.cos(time * 0.7) * w * 3.4, p.y - h + Math.sin(time * 0.7) * w * 0.8 - w * 0.3);
  ctx.lineTo(p.x + Math.cos(time * 0.7) * w * 3.4, p.y - h + Math.sin(time * 0.7) * w * 0.8 + w * 0.3);
  ctx.closePath(); ctx.fill();
}

// ---------- track entities ----------
function drawEntity(ctx, race, track, e, time) {
  const p = posAt(race, track, e.dist, e.x);
  if (!(p.scale > 0) || p.y > H + 160 || sizeAt(p.scale, 1) > 900) return;
  ctx.save();
  if (p.clip < p.y && e.kind !== 'kart') { ctx.beginPath(); ctx.rect(0, 0, W, p.clip + 4); ctx.clip(); }
  if (e.kind === 'kart') {
    const w = sizeAt(p.scale, 0.62) * 0.46;
    drawKart(ctx, p.x, p.y, w, e.k.def, {
      lean: clamp((e.k.lane - e.k.x) * 1.6, -0.3, 0.3), spin: e.k.spinT > 0 ? (1.3 - e.k.spinT) * 9 : 0,
      boost: e.k.boostT > 0, shield: e.k.shieldT > 0, time, label: w > 46,
    });
  } else if (e.kind === 'crate') {
    const w = sizeAt(p.scale, 0.4) * 0.62, bob = Math.sin(time * 3.2 + e.dist * 0.01) * w * 0.14;
    const y = p.y - w * 0.95 + bob;
    const glow = ctx.createRadialGradient(p.x, y, 2, p.x, y, w * 1.15);
    glow.addColorStop(0, 'rgba(120,240,255,0.75)'); glow.addColorStop(1, 'rgba(120,240,255,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(p.x, y, w * 1.15, 0, 7); ctx.fill();
    ctx.save(); ctx.translate(p.x, y); ctx.rotate(Math.sin(time * 2.4 + e.dist) * 0.14);
    const g = ctx.createLinearGradient(-w / 2, -w / 2, w / 2, w / 2);
    g.addColorStop(0, '#8ff4ff'); g.addColorStop(0.5, '#38b6ff'); g.addColorStop(1, '#7d3fc4');
    ctx.fillStyle = g; rr(ctx, -w / 2, -w / 2, w, w, w * 0.18); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = Math.max(1.5, w * 0.06); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = `900 ${w * 0.66}px "Trebuchet MS", sans-serif`; ctx.fillText('?', 0, w * 0.04);
    ctx.restore();
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath(); ctx.ellipse(p.x, p.y, w * 0.42, w * 0.1, 0, 0, 7); ctx.fill();
  } else if (e.kind === 'coin') {
    const w = sizeAt(p.scale, 0.3) * 0.42, squish = Math.abs(Math.cos(time * 4 + e.dist * 0.02));
    const y = p.y - w * 0.75 + Math.sin(time * 3 + e.dist) * w * 0.08;
    ctx.fillStyle = '#ffd93d'; ctx.strokeStyle = '#c78f00'; ctx.lineWidth = Math.max(1, w * 0.08);
    ctx.beginPath(); ctx.ellipse(p.x, y, w * 0.5 * (0.25 + squish * 0.75), w * 0.5, 0, 0, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#c78f00'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = `900 ${w * 0.62}px "Trebuchet MS", sans-serif`; ctx.fillText('★', p.x, y + 1);
  } else if (e.kind === 'oil') {
    const w = sizeAt(p.scale, 0.62) * 0.5;
    ctx.fillStyle = 'rgba(24,18,38,0.92)';
    ctx.beginPath(); ctx.ellipse(p.x, p.y - w * 0.06, w * 0.55, w * 0.17, 0, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(140,90,255,0.5)';
    ctx.beginPath(); ctx.ellipse(p.x - w * 0.16, p.y - w * 0.1, w * 0.2, w * 0.05, -0.3, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(80,220,255,0.45)';
    ctx.beginPath(); ctx.ellipse(p.x + w * 0.18, p.y - w * 0.05, w * 0.15, w * 0.04, 0.3, 0, 7); ctx.fill();
  } else if (e.kind === 'bubble') {
    const w = sizeAt(p.scale, 0.5) * 0.5, y = p.y - w * 0.85 + Math.sin(time * 9) * w * 0.07;
    const g = ctx.createRadialGradient(p.x - w * 0.18, y - w * 0.2, w * 0.08, p.x, y, w * 0.55);
    g.addColorStop(0, 'rgba(255,255,255,0.95)'); g.addColorStop(0.35, 'rgba(255,150,215,0.75)'); g.addColorStop(1, 'rgba(230,60,160,0.55)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, y, w * 0.52, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = Math.max(1, w * 0.045); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = `${w * 0.5}px sans-serif`; ctx.fillText('🎈', p.x, y);
  } else if (e.kind === 'particle') {
    const w = sizeAt(p.scale, e.p.size) * 0.5, a = clamp(e.p.life / e.p.max, 0, 1);
    ctx.globalAlpha = a * (e.p.kind === 'smoke' ? 0.5 : 0.9);
    ctx.fillStyle = e.p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y - w * (0.4 + e.p.y * 2), w * (1.6 - a * 0.7), 0, 7); ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

// ---------- the kart itself (rear view) ----------
export function drawKart(ctx, x, y, w, def, o = {}) {
  const h = w * 0.74;
  ctx.save();
  ctx.translate(x, y);
  if (o.spin) ctx.rotate(Math.sin(o.spin) * 0.5);
  ctx.rotate((o.lean || 0) * 0.14);
  // shadow
  ctx.fillStyle = 'rgba(20,10,40,0.35)';
  ctx.beginPath(); ctx.ellipse(0, -h * 0.02, w * 0.52, h * 0.1, 0, 0, 7); ctx.fill();
  if (o.boost) { // exhaust flames
    for (const side of [-1, 1]) {
      const fl = w * (0.34 + Math.random() * 0.3);
      const g = ctx.createLinearGradient(side * w * 0.16, -h * 0.16, side * w * 0.2, -h * 0.16 + fl);
      g.addColorStop(0, '#fff3b0'); g.addColorStop(0.4, '#ff9a3d'); g.addColorStop(1, 'rgba(80,200,255,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(side * w * 0.1, -h * 0.18); ctx.lineTo(side * w * 0.24, -h * 0.18);
      ctx.lineTo(side * w * 0.17, -h * 0.18 + fl); ctx.closePath(); ctx.fill();
    }
  }
  // rear tyres
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#191922';
    rr(ctx, side * w * 0.5 - w * 0.13, -h * 0.46, w * 0.26, h * 0.46, w * 0.07); ctx.fill();
    ctx.fillStyle = '#2e2e3d'; rr(ctx, side * w * 0.5 - w * 0.13, -h * 0.46, w * 0.26, h * 0.12, w * 0.05); ctx.fill();
    ctx.fillStyle = '#c9ccd8'; ctx.beginPath(); ctx.arc(side * w * 0.5, -h * 0.2, w * 0.055, 0, 7); ctx.fill();
    ctx.fillStyle = def.color; ctx.beginPath(); ctx.arc(side * w * 0.5, -h * 0.2, w * 0.028, 0, 7); ctx.fill();
  }
  // body
  const bg = ctx.createLinearGradient(0, -h * 0.72, 0, -h * 0.05);
  bg.addColorStop(0, def.color); bg.addColorStop(1, def.dark);
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.moveTo(-w * 0.42, -h * 0.08); ctx.lineTo(-w * 0.4, -h * 0.44); ctx.lineTo(-w * 0.26, -h * 0.6);
  ctx.lineTo(w * 0.26, -h * 0.6); ctx.lineTo(w * 0.4, -h * 0.44); ctx.lineTo(w * 0.42, -h * 0.08);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ctx.beginPath(); ctx.moveTo(-w * 0.4, -h * 0.44); ctx.lineTo(-w * 0.26, -h * 0.6); ctx.lineTo(-w * 0.05, -h * 0.6); ctx.lineTo(-w * 0.16, -h * 0.44); ctx.closePath(); ctx.fill();
  // number roundel + stripe
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, -h * 0.3, w * 0.115, 0, 7); ctx.fill();
  ctx.fillStyle = def.dark; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = `900 ${w * 0.15}px "Trebuchet MS", sans-serif`;
  ctx.fillText(def.player ? '★' : def.name[0], 0, -h * 0.29);
  ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.fillRect(-w * 0.42, -h * 0.13, w * 0.84, h * 0.045);
  // exhausts
  ctx.fillStyle = '#9aa0b4';
  for (const side of [-1, 1]) { ctx.beginPath(); ctx.arc(side * w * 0.17, -h * 0.17, w * 0.045, 0, 7); ctx.fill(); }
  ctx.fillStyle = '#22222e';
  for (const side of [-1, 1]) { ctx.beginPath(); ctx.arc(side * w * 0.17, -h * 0.17, w * 0.026, 0, 7); ctx.fill(); }
  // spoiler
  ctx.fillStyle = def.dark;
  ctx.fillRect(-w * 0.3, -h * 0.78, w * 0.07, h * 0.2); ctx.fillRect(w * 0.23, -h * 0.78, w * 0.07, h * 0.2);
  const sg = ctx.createLinearGradient(0, -h * 0.92, 0, -h * 0.76);
  sg.addColorStop(0, def.color); sg.addColorStop(1, def.dark);
  ctx.fillStyle = sg; rr(ctx, -w * 0.47, -h * 0.93, w * 0.94, h * 0.17, w * 0.05); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.font = `900 ${Math.max(6, w * 0.085)}px "Trebuchet MS", sans-serif`;
  if (w > 70) ctx.fillText(def.name, 0, -h * 0.845);
  // driver: suit, arms, helmet
  ctx.fillStyle = def.dark;
  ctx.beginPath(); ctx.ellipse(0, -h * 0.62, w * 0.17, h * 0.17, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = def.dark; ctx.lineWidth = w * 0.075; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-w * 0.14, -h * 0.66); ctx.lineTo(-w * 0.3, -h * 0.52); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(w * 0.14, -h * 0.66); ctx.lineTo(w * 0.3, -h * 0.52); ctx.stroke();
  const hg = ctx.createRadialGradient(-w * 0.06, -h * 0.95, w * 0.03, 0, -h * 0.86, w * 0.19);
  hg.addColorStop(0, '#ffffff'); hg.addColorStop(0.45, def.color); hg.addColorStop(1, def.dark);
  ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(0, -h * 0.86, w * 0.175, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.beginPath(); ctx.ellipse(0, -h * 0.93, w * 0.175, h * 0.075, 0, Math.PI, 0); ctx.fill();
  ctx.fillStyle = def.dark; ctx.fillRect(-w * 0.03, -h * 1.02, w * 0.06, h * 0.16);
  if (o.shield) { // bubble shield shell
    const sh = ctx.createRadialGradient(-w * 0.2, -h * 0.85, w * 0.1, 0, -h * 0.5, w * 0.72);
    sh.addColorStop(0, 'rgba(180,240,255,0.12)'); sh.addColorStop(0.8, 'rgba(90,200,255,0.18)'); sh.addColorStop(1, 'rgba(90,200,255,0.55)');
    ctx.fillStyle = sh; ctx.beginPath(); ctx.arc(0, -h * 0.5, w * 0.58, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(200,245,255,0.95)'; ctx.lineWidth = Math.max(1.5, w * 0.016); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath(); ctx.ellipse(-w * 0.34, -h * 0.88, w * 0.13, h * 0.07, -0.6, 0, 7); ctx.fill();
  }
  ctx.restore();
  if (o.label) { // name plate
    ctx.font = `800 ${clamp(w * 0.17, 11, 19)}px "Trebuchet MS", sans-serif`;
    const tw = ctx.measureText(def.name).width + 16;
    ctx.fillStyle = 'rgba(18,10,44,0.72)'; rr(ctx, x - tw / 2, y - h * 1.32, tw, 22, 11); ctx.fill();
    ctx.fillStyle = def.color; ctx.beginPath(); ctx.arc(x - tw / 2 + 11, y - h * 1.32 + 11, 5, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(def.name, x + 6, y - h * 1.32 + 12);
  }
}

function drawPlayerKart(ctx, race, time) {
  const speedPct = race.speed / 12400;
  const bounce = Math.sin(time * 31) * 2.2 * speedPct + (race.mode === 'countdown' && race.shake > 0 ? Math.random() * 3 : 0);
  const w = 302;
  const x = W / 2 + race.steerVis * 26;
  const y = H - 20 + bounce;
  if (race.driftDir !== 0) { // drift smoke at the rear tyres
    for (let i = 0; i < 3; i++) {
      ctx.globalAlpha = 0.35 - i * 0.09;
      ctx.fillStyle = race.driftCharge > 1 ? '#ffb03d' : '#ffffff';
      ctx.beginPath();
      ctx.arc(x - race.driftDir * (120 + i * 42 + Math.random() * 18), y - 18 - i * 16, 26 + i * 15, 0, 7);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  drawKart(ctx, x, y, w, { name: 'YOU', color: '#8e2de2', dark: '#4a0e8f', player: true }, {
    lean: race.steerVis, spin: race.spinT > 0 ? (1.15 - race.spinT) * 10 : 0,
    boost: race.boostT > 0, shield: race.shieldT > 0, time, label: false,
  });
}
function drawSpeedLines(ctx, time) {
  ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + time * 2.2;
    const r1 = 330 + ((i * 97 + time * 900) % 260), r2 = r1 + 90;
    ctx.beginPath();
    ctx.moveTo(W / 2 + Math.cos(a) * r1, H / 2 + Math.sin(a) * r1 * 0.62);
    ctx.lineTo(W / 2 + Math.cos(a) * r2, H / 2 + Math.sin(a) * r2 * 0.62);
    ctx.stroke();
  }
}
