// hud.js — everything drawn over the world: the menu (mode select, three circuit cards,
// twelve-racer roster), lap/position pills, the item slot with its roulette, race clock,
// speedometer, minimap with live kart dots, countdown, centre-screen messages, the finish
// results table, Grand Cup standings and the champion podium.
import { W, H, TRACKS, RACERS, POINTS, TOTAL_LAPS, CUP_LAPS, ITEMS, MAX_SPEED, fmtTime, clamp } from './config.js';
import { drawKart } from './render.js';

// Menu geometry, shared with main.js for mouse hit-testing.
export const MENU = {
  modes: [{ x: 302, y: 104, w: 330, h: 50 }, { x: 648, y: 104, w: 330, h: 50 }],
  cards: [0, 1, 2].map(i => ({ x: 64 + i * 390, y: 172, w: 372, h: 216 })),
};

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function pill(ctx, x, y, w, h, fill = 'rgba(18,10,44,0.72)') {
  ctx.fillStyle = fill; rr(ctx, x, y, w, h, h / 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 2; ctx.stroke();
}
function text(ctx, s, x, y, size, color = '#fff', align = 'center', weight = 900) {
  ctx.font = `${weight} ${size}px "Trebuchet MS", "Segoe UI", sans-serif`;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.lineWidth = Math.max(3, size / 7); ctx.strokeStyle = 'rgba(24,8,48,0.85)';
  ctx.strokeText(s, x, y); ctx.fillStyle = color; ctx.fillText(s, x, y);
}
const ordinal = (n) => n + (['th', 'st', 'nd', 'rd'][((n % 100) > 10 && (n % 100) < 14) ? 0 : Math.min(n % 10, 4)] || 'th');

export function drawHud(ctx, race, track, time, ui = {}) {
  if (race.mode === 'title') return drawMenu(ctx, race, time, ui);
  if (race.mode === 'finished' && race.results) { // clean results over the world, no race HUD
    if (race.cup?.done) drawChampion(ctx, race, time); else drawResults(ctx, race, time);
    return;
  }
  // lap + position, top-left
  pill(ctx, 22, 20, 196, 58);
  text(ctx, `LAP ${race.lap}/${race.laps}`, 120, 50, 34, '#ffd93d');
  pill(ctx, 22, 88, 196, 58, race.position === 1 ? 'rgba(146,96,0,0.85)' : 'rgba(18,10,44,0.72)');
  text(ctx, `${ordinal(race.position)} / ${RACERS.length}`, 120, 118, 34, race.position === 1 ? '#ffe98a' : '#fff');
  text(ctx, `🪙 ${race.coins}`, 120, 168, 24, '#ffd93d');
  if (race.cup?.active) text(ctx, `🏆 CUP RACE ${race.cup.round + 1}/3`, 120, 198, 20, '#ffb03d');
  // clock, top-right (below the mute button)
  pill(ctx, W - 252, 70, 230, 52);
  text(ctx, `⏱ ${fmtTime(race.raceTime)}`, W - 137, 97, 30);
  if (race.bestLap) text(ctx, `BEST ${fmtTime(race.bestLap)}`, W - 137, 142, 20, '#9fe8ff');
  if (race.mode !== 'countdown') drawItemSlot(ctx, race, time);
  drawSpeedo(ctx, race);
  drawMinimap(ctx, race, track);
  if (race.driftDir !== 0) { // drift charge bar over your kart
    const w = 190, x = W / 2 - w / 2, y = H - 292;
    pill(ctx, x, y, w, 20, 'rgba(18,10,44,0.6)');
    ctx.fillStyle = race.driftCharge > 1 ? '#ffb03d' : '#4dc9ff';
    rr(ctx, x + 3, y + 3, (w - 6) * clamp(race.driftCharge / 1.6, 0, 1), 14, 7); ctx.fill();
    text(ctx, 'DRIFT!', W / 2, y - 16, 20, '#ffb03d');
  }
  if (race.mode === 'race' && race.raceTime < 7) {
    text(ctx, '↑ drive   ← → steer   SHIFT drift   SPACE item', W / 2, H - 24, 21, 'rgba(255,255,255,0.92)');
  }
  if (race.messageT > 0 && race.message) {
    const pop = 1 + Math.max(0, race.messageT - 1.9) * 1.4;
    ctx.save(); ctx.translate(W / 2, 244); ctx.scale(pop, pop);
    text(ctx, race.message, 0, 0, 52, race.messageColor || '#fff');
    ctx.restore();
  }
  if (race.mode === 'countdown') {
    const n = Math.ceil(race.countT);
    text(ctx, race.cup?.active ? `🏆 GRAND CUP · RACE ${race.cup.round + 1} OF 3` : 'GET READY…', W / 2, 170, 38, '#ffe98a');
    text(ctx, `${track.meta.icon} ${track.meta.name} · ${race.laps} LAPS`, W / 2, 214, 30, '#fff');
    if (n >= 1) text(ctx, String(n), W / 2, 322, 150, '#ff5340');
    text(ctx, `You start ${ordinal(RACERS.length)} of ${RACERS.length} — chase them down!`, W / 2, 446, 27);
  }
  if (race.paused) {
    ctx.fillStyle = 'rgba(16,8,40,0.55)'; ctx.fillRect(0, 0, W, H);
    text(ctx, '⏸ PAUSED', W / 2, H / 2 - 30, 64);
    text(ctx, 'P to resume · R to restart', W / 2, H / 2 + 34, 26, '#cdbfff');
  }
}

// ---------------- menu ----------------
function drawMenu(ctx, race, time, ui) {
  const cup = ui.menuMode === 'cup';
  const shade = ctx.createLinearGradient(0, 0, 0, H);
  shade.addColorStop(0, 'rgba(16,6,40,0.42)'); shade.addColorStop(0.55, 'rgba(16,6,40,0.30)'); shade.addColorStop(1, 'rgba(16,6,40,0.78)');
  ctx.fillStyle = shade; ctx.fillRect(0, 0, W, H);

  const bob = Math.sin(time * 2) * 4;
  ctx.save(); ctx.translate(W / 2, 56 + bob);
  ctx.font = '900 68px "Trebuchet MS", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.lineWidth = 14; ctx.strokeStyle = 'rgba(36,8,64,0.92)';
  ctx.strokeText('🏁 SUNSET KART GP 🏆', 0, 0);
  const g = ctx.createLinearGradient(0, -38, 0, 38);
  g.addColorStop(0, '#ffe98a'); g.addColorStop(0.55, '#ff9a3d'); g.addColorStop(1, '#ff4d6d');
  ctx.fillStyle = g; ctx.fillText('🏁 SUNSET KART GP 🏆', 0, 0);
  ctx.restore();

  // mode select
  const modes = [
    { label: '🏁 SINGLE RACE', sub: `${TOTAL_LAPS} laps` },
    { label: '🏆 GRAND CUP', sub: `3 tracks · points` },
  ];
  modes.forEach((m, i) => {
    const b = MENU.modes[i], active = (i === 1) === cup;
    ctx.fillStyle = active ? 'rgba(255,154,61,0.95)' : 'rgba(18,10,44,0.78)';
    rr(ctx, b.x, b.y, b.w, b.h, 25); ctx.fill();
    ctx.strokeStyle = active ? '#ffe98a' : 'rgba(255,255,255,0.4)'; ctx.lineWidth = active ? 4 : 2; ctx.stroke();
    text(ctx, m.label, b.x + b.w / 2, b.y + 17, 23, active ? '#3a1503' : '#fff');
    text(ctx, m.sub, b.x + b.w / 2, b.y + 38, 14, active ? 'rgba(58,21,3,0.85)' : '#cdbfff', 'center', 700);
  });

  // circuit cards
  TRACKS.forEach((t, i) => {
    const c = MENU.cards[i];
    const selected = cup || ui.sel === i;
    ctx.save();
    ctx.shadowColor = selected ? t.accent : 'rgba(0,0,0,0.5)'; ctx.shadowBlur = selected ? 26 : 10;
    ctx.fillStyle = 'rgba(18,10,44,0.88)'; rr(ctx, c.x, c.y, c.w, c.h, 20); ctx.fill();
    ctx.restore();
    ctx.strokeStyle = selected ? t.accent : 'rgba(255,255,255,0.3)';
    ctx.lineWidth = selected ? 5 : 2; rr(ctx, c.x, c.y, c.w, c.h, 20); ctx.stroke();
    // preview: sky gradient, icon, road trapezoid, circuit outline
    ctx.save(); rr(ctx, c.x + 8, c.y + 8, c.w - 16, 104, 14); ctx.clip();
    const pg = ctx.createLinearGradient(0, c.y, 0, c.y + 112);
    pg.addColorStop(0, t.sky[0]); pg.addColorStop(1, t.sky[1]);
    ctx.fillStyle = pg; ctx.fillRect(c.x + 8, c.y + 8, c.w - 16, 104);
    if (t.id === 'neon') { // stars + skyline hint
      ctx.fillStyle = '#fff';
      for (let k = 0; k < 26; k++) ctx.fillRect(c.x + 14 + (k * 53) % (c.w - 30), c.y + 14 + (k * 29) % 46, 2, 2);
      ctx.fillStyle = '#0d1233';
      for (let k = 0; k < 7; k++) ctx.fillRect(c.x + 16 + k * 50, c.y + 112 - 34 - (k % 3) * 16, 38, 60);
    }
    if (t.id === 'snow') { // peaks
      ctx.fillStyle = '#5d86b3'; ctx.beginPath();
      ctx.moveTo(c.x + 8, c.y + 112); ctx.lineTo(c.x + 90, c.y + 34); ctx.lineTo(c.x + 160, c.y + 112);
      ctx.lineTo(c.x + 240, c.y + 26); ctx.lineTo(c.x + c.w - 8, c.y + 112); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath();
      ctx.moveTo(c.x + 74, c.y + 50); ctx.lineTo(c.x + 90, c.y + 34); ctx.lineTo(c.x + 106, c.y + 50); ctx.closePath();
      ctx.moveTo(c.x + 222, c.y + 44); ctx.lineTo(c.x + 240, c.y + 26); ctx.lineTo(c.x + 258, c.y + 44); ctx.closePath(); ctx.fill();
    }
    if (t.id === 'sunset') { // striped sun
      ctx.fillStyle = '#ffb03d'; ctx.beginPath(); ctx.arc(c.x + 74, c.y + 62, 34, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(123,45,139,0.6)';
      for (let k = 0; k < 3; k++) ctx.fillRect(c.x + 38, c.y + 72 + k * 10, 72, 3 + k);
    }
    // road trapezoid
    ctx.fillStyle = t.id === 'snow' ? '#72809a' : t.id === 'neon' ? '#262940' : '#585c6a';
    ctx.beginPath();
    ctx.moveTo(c.x + c.w / 2 - 22, c.y + 74); ctx.lineTo(c.x + c.w / 2 + 22, c.y + 74);
    ctx.lineTo(c.x + c.w / 2 + 86, c.y + 112); ctx.lineTo(c.x + c.w / 2 - 86, c.y + 112); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = t.accent; ctx.lineWidth = 4; ctx.setLineDash([9, 8]);
    ctx.beginPath(); ctx.moveTo(c.x + c.w / 2, c.y + 76); ctx.lineTo(c.x + c.w / 2, c.y + 112); ctx.stroke();
    ctx.setLineDash([]);
    // circuit outline, top-right of the preview
    const outline = ui.tracks?.[i]?.minimap;
    if (outline) {
      const ox = c.x + c.w - 104, oy = c.y + 16, ow = 88, oh = 66;
      ctx.fillStyle = 'rgba(10,6,32,0.55)'; rr(ctx, ox - 6, oy - 6, ow + 12, oh + 12, 10); ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.lineJoin = 'round'; ctx.beginPath();
      outline.forEach((p, k) => k === 0 ? ctx.moveTo(ox + p[0] * ow, oy + p[1] * oh) : ctx.lineTo(ox + p[0] * ow, oy + p[1] * oh));
      ctx.closePath(); ctx.stroke();
    }
    text(ctx, t.icon, c.x + 40, c.y + 36, 34);
    ctx.restore();
    // card text
    text(ctx, t.name, c.x + c.w / 2, c.y + 134, 31, selected ? '#fff' : '#e6defc');
    text(ctx, t.sub, c.x + c.w / 2, c.y + 162, 18, '#cdbfff', 'center', 700);
    const stars = '★'.repeat(t.difficulty) + '☆'.repeat(3 - t.difficulty);
    text(ctx, `${stars}  ·  ${cup ? CUP_LAPS : TOTAL_LAPS} LAPS`, c.x + c.w / 2, c.y + 190, 20, t.accent);
    if (cup) { // cup order badge
      ctx.fillStyle = t.accent; ctx.beginPath(); ctx.arc(c.x + 30, c.y + 30, 21, 0, 7); ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.stroke();
      text(ctx, String(i + 1), c.x + 30, c.y + 31, 24, '#1b1035');
    } else if (ui.sel === i) {
      pill(ctx, c.x + c.w / 2 - 74, c.y - 15, 148, 30, t.accent);
      text(ctx, '▶ SELECTED', c.x + c.w / 2, c.y, 17, '#1b1035');
    }
  });

  // twelve-racer roster
  ctx.fillStyle = 'rgba(18,10,44,0.72)'; rr(ctx, 48, 404, W - 96, 106, 18); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.3)'; ctx.lineWidth = 2; ctx.stroke();
  text(ctx, cup
    ? `🏆 GRAND CUP · 12 RACERS · POINTS ${POINTS.join('-')}`
    : '🏎️ 12 RACERS · YOU START 12TH · 🎁 ITEM CRATES · 💨 DRIFT MINI-TURBOS',
    W / 2, 424, 19, '#ffe9a8');
  RACERS.forEach((r, i) => {
    const cx = 64 + 48 + i * 96;
    if (r.player) { ctx.fillStyle = 'rgba(142,45,226,0.5)'; rr(ctx, cx - 44, 438, 88, 64, 12); ctx.fill(); }
    drawKart(ctx, cx, 486, 58, r, { time, label: false });
    text(ctx, r.player ? 'YOU ★' : r.name, cx, 498, 15, r.player ? '#e9d5ff' : '#fff');
  });

  pill(ctx, W / 2 - 460, 646, 920, 42, 'rgba(18,10,44,0.72)');
  text(ctx, '← → pick circuit · ↑ ↓ / TAB mode · ENTER start · in race: ↑ drive · SHIFT drift · SPACE item · P pause · M mute',
    W / 2, 668, 19, '#e6defc', 'center', 700);
}

// ---------------- race HUD pieces ----------------
function drawItemSlot(ctx, race, time) {
  const s = 104, x = W / 2 - s / 2, y = 18;
  ctx.fillStyle = 'rgba(18,10,44,0.78)'; rr(ctx, x, y, s, s, 20); ctx.fill();
  const item = race.item ? ITEMS[race.item] : null;
  ctx.strokeStyle = item ? item.color : 'rgba(255,255,255,0.4)';
  ctx.lineWidth = 4; rr(ctx, x, y, s, s, 20); ctx.stroke();
  if (race.roulette > 0) {
    const icons = Object.values(ITEMS);
    const it = icons[Math.floor(time * 14) % icons.length];
    text(ctx, it.icon, W / 2, y + s / 2, 56);
  } else if (item) {
    const bob = Math.sin(time * 5) * 3;
    text(ctx, item.icon, W / 2, y + s / 2 - 6 + bob, 58);
    if (race.item === 'triple') text(ctx, '●'.repeat(race.tripleLeft), W / 2, y + s - 14, 17, '#ffb03d');
    pill(ctx, W / 2 - 118, y + s + 8, 236, 36, 'rgba(18,10,44,0.72)');
    text(ctx, item.label, W / 2, y + s + 27, 21, item.color);
    text(ctx, 'SPACE / CLICK', W / 2, y + s + 62, 16, 'rgba(255,255,255,0.85)');
  } else {
    text(ctx, '?', W / 2, y + s / 2, 54, 'rgba(255,255,255,0.4)');
    text(ctx, 'ITEM', W / 2, y + s + 24, 17, 'rgba(255,255,255,0.75)');
  }
}

function drawSpeedo(ctx, race) {
  const cx = W - 128, cy = H - 104, r = 86;
  ctx.fillStyle = 'rgba(18,10,44,0.72)';
  ctx.beginPath(); ctx.arc(cx, cy, r + 14, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.3)'; ctx.lineWidth = 2; ctx.stroke();
  const pct = clamp(race.speed / (MAX_SPEED * 1.32), 0, 1);
  ctx.lineWidth = 13; ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.beginPath(); ctx.arc(cx, cy, r - 8, Math.PI * 0.75, Math.PI * 2.25); ctx.stroke();
  const g = ctx.createLinearGradient(cx - r, cy, cx + r, cy);
  g.addColorStop(0, '#4dc9ff'); g.addColorStop(0.6, '#ffd93d'); g.addColorStop(1, '#ff5340');
  ctx.strokeStyle = g;
  ctx.beginPath(); ctx.arc(cx, cy, r - 8, Math.PI * 0.75, Math.PI * (0.75 + 1.5 * pct)); ctx.stroke();
  const kmh = Math.round(race.speed / MAX_SPEED * 198);
  text(ctx, String(kmh), cx, cy - 8, 52, race.boostT > 0 ? '#ffb03d' : '#fff');
  text(ctx, 'km/h', cx, cy + 32, 20, '#cdbfff');
  if (race.boostT > 0) text(ctx, '🔥 TURBO', cx, cy - r - 22, 24, '#ffb03d');
}

function drawMinimap(ctx, race, track) {
  const w = 196, h = 156, x = 22, y = H - h - 20;
  ctx.fillStyle = 'rgba(18,10,44,0.66)'; rr(ctx, x, y, w, h, 18); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.3)'; ctx.lineWidth = 2; ctx.stroke();
  const px = (p) => x + 16 + p[0] * (w - 32), py = (p) => y + 26 + p[1] * (h - 42);
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 5; ctx.lineJoin = 'round';
  ctx.beginPath();
  track.minimap.forEach((p, i) => i === 0 ? ctx.moveTo(px(p), py(p)) : ctx.lineTo(px(p), py(p)));
  ctx.closePath(); ctx.stroke();
  const dot = (dist, color, r, ring) => {
    const f = (((dist % track.trackLength) + track.trackLength) % track.trackLength) / track.trackLength;
    const p = track.minimap[Math.floor(f * track.minimap.length) % track.minimap.length];
    ctx.fillStyle = color; ctx.beginPath(); ctx.arc(px(p), py(p), r, 0, 7); ctx.fill();
    if (ring) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5; ctx.stroke(); }
  };
  for (const k of race.karts) dot(k.dist, k.def.color, 5.5, false);
  dot(race.playerDist, '#c77dff', 7.5, true);
  text(ctx, `${track.meta.icon} ${track.meta.name}`, x + w / 2, y + 15, 15, '#ffe9a8');
}

// ---------------- results / cup ----------------
function confetti(ctx, x, y, w, h, time, n = 46) {
  for (let i = 0; i < n; i++) {
    const fx = x + ((i * 137 + time * (30 + i * 3)) % w);
    const fy = y + ((i * 89 + time * (55 + i * 5)) % h);
    ctx.fillStyle = ['#ffd93d', '#ff6ec7', '#4dc9ff', '#7dff6a'][i % 4];
    ctx.save(); ctx.translate(fx, fy); ctx.rotate(time * 3 + i); ctx.fillRect(-5, -2.5, 10, 5); ctx.restore();
  }
}
function panel(ctx, x, y, w, h, stroke = '#ffd93d') {
  ctx.fillStyle = 'rgba(20,10,50,0.9)'; rr(ctx, x, y, w, h, 24); ctx.fill();
  ctx.strokeStyle = stroke; ctx.lineWidth = 4; rr(ctx, x, y, w, h, 24); ctx.stroke();
}
function resultRows(ctx, rows, x, y, w, fmt) {
  rows.forEach((r, i) => {
    const ry = y + i * 31;
    if (r.player) { ctx.fillStyle = 'rgba(142,45,226,0.55)'; rr(ctx, x + 18, ry - 15, w - 36, 30, 15); ctx.fill(); }
    text(ctx, `${i + 1}`, x + 48, ry, 21, i === 0 ? '#ffd93d' : '#fff');
    ctx.fillStyle = r.color; ctx.beginPath(); ctx.arc(x + 84, ry, 9, 0, 7); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();
    text(ctx, r.player ? 'YOU ★' : r.name, x + 106, ry, 21, '#fff', 'left');
    text(ctx, fmt(r, i), x + w - 36, ry, 21, '#9fe8ff', 'right');
  });
}

function drawResults(ctx, race, time) {
  const cup = race.cup?.active;
  const win = race.finalPosition === 1;
  const y = 78, h = 512;
  if (!cup) {
    const w = 560, x = W / 2 - w / 2;
    panel(ctx, x, y, w, h);
    text(ctx, win ? '🏆 YOU WIN!' : `🏁 ${ordinal(race.finalPosition)} PLACE`, W / 2, y + 44, 48, win ? '#ffd93d' : '#fff');
    text(ctx, `${race.track.meta.icon} ${race.track.meta.name} · ${win ? 'champion of this circuit!' : 'so close — one more race?'}`, W / 2, y + 84, 22, '#cdbfff');
    resultRows(ctx, race.results, x, y + 122, w, (r) => fmtTime(r.time));
    confetti(ctx, x, y, w, h, time);
    text(ctx, `🪙 ${race.coins} coins · best lap ${fmtTime(race.bestLap)}`, W / 2, y + h - 22, 20, '#ffe9a8');
    return;
  }
  // cup: race result (left) + championship standings (right)
  const w = 540, x1 = 64, x2 = W - 64 - w;
  panel(ctx, x1, y, w, h);
  text(ctx, `🏁 RACE ${race.cup.round + 1} RESULT`, x1 + w / 2, y + 40, 36, '#fff');
  text(ctx, `${race.track.meta.icon} ${race.track.meta.name} · you finished ${ordinal(race.finalPosition)} (+${POINTS[race.finalPosition - 1]} pts)`, x1 + w / 2, y + 76, 20, '#cdbfff');
  resultRows(ctx, race.results, x1, y + 112, w, (r, i) => `+${POINTS[i]} pts`);
  text(ctx, `🪙 ${race.coins} coins · best lap ${fmtTime(race.bestLap)}`, x1 + w / 2, y + h - 22, 19, '#ffe9a8');
  panel(ctx, x2, y, w, h, '#ff2ea6');
  text(ctx, '🏆 CUP STANDINGS', x2 + w / 2, y + 40, 36, '#ffd93d');
  text(ctx, race.cup.round < 2 ? `Next: ${TRACKS[race.cup.round + 1].icon} ${TRACKS[race.cup.round + 1].name}` : 'Final standings', x2 + w / 2, y + 76, 20, '#cdbfff');
  resultRows(ctx, race.cup.standings, x2, y + 112, w, (r) => `${r.pts} pts`);
  confetti(ctx, x1, y, W - 128, h, time, 60);
}

function drawChampion(ctx, race, time) {
  ctx.fillStyle = 'rgba(14,6,38,0.55)'; ctx.fillRect(0, 0, W, H);
  const champ = race.cup.standings[0];
  text(ctx, '🏆 GRAND CUP CHAMPION 🏆', W / 2, 58, 54, '#ffd93d');
  text(ctx, champ.player ? 'YOU take the cup — Sunset, Neon & Frost conquered!' : `${champ.name} takes the cup with ${champ.pts} points`,
    W / 2, 104, 25, '#fff');
  // podium with the top three karts
  const baseY = 560, slots = [
    { row: race.cup.standings[1], cx: 250, h: 120, label: '2' },
    { row: race.cup.standings[0], cx: 440, h: 185, label: '1' },
    { row: race.cup.standings[2], cx: 630, h: 84, label: '3' },
  ];
  for (const s of slots) {
    const w = 168, x = s.cx - w / 2, y = baseY - s.h;
    const g = ctx.createLinearGradient(0, y, 0, baseY);
    g.addColorStop(0, s.label === '1' ? '#ffd93d' : s.label === '2' ? '#d7dce8' : '#e09a5a');
    g.addColorStop(1, s.label === '1' ? '#c78f00' : s.label === '2' ? '#8a8fa3' : '#9c5a24');
    ctx.fillStyle = g; rr(ctx, x, y, w, s.h, 10); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 3; ctx.stroke();
    text(ctx, s.label, s.cx, y + 40, 52, 'rgba(27,16,53,0.85)');
    const def = RACERS.find(r => r.name === s.row.name) || s.row;
    drawKart(ctx, s.cx, y - 6, s.label === '1' ? 168 : 138, def, { time, label: false, boost: s.label === '1' });
    pill(ctx, s.cx - 74, baseY + 12, 148, 36, s.row.player ? 'rgba(142,45,226,0.9)' : 'rgba(18,10,44,0.85)');
    text(ctx, `${s.row.player ? 'YOU ★' : s.row.name} · ${s.row.pts}`, s.cx, baseY + 31, 20, '#fff');
  }
  text(ctx, '🏆', 440, 196 + Math.sin(time * 2.4) * 7, 84);
  // final standings
  const w = 430, x = W - 56 - w, y = 140, h = 452;
  panel(ctx, x, y, w, h, '#ff2ea6');
  text(ctx, 'FINAL STANDINGS', x + w / 2, y + 36, 30, '#ffd93d');
  resultRows(ctx, race.cup.standings, x, y + 76, w, (r) => `${r.pts} pts`);
  confetti(ctx, 0, 0, W, H, time, 90);
}
