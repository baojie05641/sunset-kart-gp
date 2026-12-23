// hud.js — everything drawn over the world: lap/position pills, the item slot with its roulette, race clock, speedometer, minimap with live kart dots, countdown numbers, centre-screen messages, the title logo and the finish results table with trophy.
import { W, H, TOTAL_LAPS, ITEMS, MAX_SPEED, fmtTime, clamp } from './config.js';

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

export function drawHud(ctx, race, track, time) {
  if (race.mode === 'title') return drawTitle(ctx, time);
  // lap + position, top-left
  pill(ctx, 22, 20, 196, 58);
  text(ctx, `LAP ${race.lap}/${TOTAL_LAPS}`, 120, 50, 34, '#ffd93d');
  pill(ctx, 22, 88, 196, 58, race.position === 1 ? 'rgba(146,96,0,0.85)' : 'rgba(18,10,44,0.72)');
  text(ctx, `${ordinal(race.position)} / 8`, 120, 118, 34, race.position === 1 ? '#ffe98a' : '#fff');
  text(ctx, `🪙 ${race.coins}`, 120, 168, 24, '#ffd93d');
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
    text(ctx, 'GET READY…', W / 2, 196, 40, '#ffe98a');
    if (n >= 1) text(ctx, String(n), W / 2, 300, 150, '#ff5340');
    text(ctx, 'You start 8th — chase them down!', W / 2, 424, 27);
  }
  if (race.paused) {
    ctx.fillStyle = 'rgba(16,8,40,0.55)'; ctx.fillRect(0, 0, W, H);
    text(ctx, '⏸ PAUSED', W / 2, H / 2 - 30, 64);
    text(ctx, 'P to resume · R to restart', W / 2, H / 2 + 34, 26, '#cdbfff');
  }
  if (race.mode === 'finished' && race.results) drawResults(ctx, race, time);
}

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
  const px = (p) => x + 16 + p[0] * (w - 32), py = (p) => y + 14 + p[1] * (h - 28);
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
  text(ctx, 'SUNSET COAST', x + w / 2, y + h - 2, 13, 'rgba(255,255,255,0.0)');
}

function drawTitle(ctx, time) {
  const bob = Math.sin(time * 2) * 5;
  ctx.save(); ctx.translate(W / 2, 128 + bob);
  ctx.font = '900 96px "Trebuchet MS", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.lineWidth = 16; ctx.strokeStyle = 'rgba(36,8,64,0.9)';
  ctx.strokeText('SUNSET KART GP', 0, 0);
  const g = ctx.createLinearGradient(0, -52, 0, 52);
  g.addColorStop(0, '#ffe98a'); g.addColorStop(0.55, '#ff9a3d'); g.addColorStop(1, '#ff4d6d');
  ctx.fillStyle = g; ctx.fillText('SUNSET KART GP', 0, 0);
  ctx.restore();
  pill(ctx, W / 2 - 330, 196, 660, 46);
  text(ctx, '🏎️ 8 karts · 🎁 item crates · 💨 drift mini-turbos · 🏁 3 laps', W / 2, 220, 25, '#ffe9a8');
  pill(ctx, W / 2 - 392, 584, 784, 44, 'rgba(18,10,44,0.66)');
  text(ctx, '↑ / W drive · ← → steer · SHIFT + steer = drift · SPACE = item · click = item', W / 2, 607, 22);
  text(ctx, 'Start 8th. Grab a crate, drift the hairpin, cross the line first!', W / 2, 262, 26, '#fff');
}

function drawResults(ctx, race, time) {
  const w = 520, h = 470, x = W / 2 - w / 2, y = 92;
  ctx.fillStyle = 'rgba(20,10,50,0.88)'; rr(ctx, x, y, w, h, 26); ctx.fill();
  ctx.strokeStyle = '#ffd93d'; ctx.lineWidth = 4; rr(ctx, x, y, w, h, 26); ctx.stroke();
  const win = race.finalPosition === 1;
  text(ctx, win ? '🏆 YOU WIN!' : `🏁 ${ordinal(race.finalPosition)} PLACE`, W / 2, y + 52, 54, win ? '#ffd93d' : '#fff');
  text(ctx, win ? 'Sunset Coast champion!' : 'So close — one more race?', W / 2, y + 98, 24, '#cdbfff');
  race.results.forEach((r, i) => {
    const ry = y + 140 + i * 38;
    if (r.player) { ctx.fillStyle = 'rgba(142,45,226,0.55)'; rr(ctx, x + 26, ry - 17, w - 52, 34, 17); ctx.fill(); }
    text(ctx, `${i + 1}`, x + 62, ry, 24, i === 0 ? '#ffd93d' : '#fff');
    ctx.fillStyle = r.color; ctx.beginPath(); ctx.arc(x + 104, ry, 10, 0, 7); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();
    text(ctx, r.player ? 'YOU ★' : r.name, x + 132, ry, 24, '#fff', 'left');
    text(ctx, fmtTime(r.time), x + w - 52, ry, 24, '#9fe8ff', 'right');
  });
  // confetti
  for (let i = 0; i < 46; i++) {
    const fx = x + ((i * 137 + time * (30 + i * 3)) % w);
    const fy = y + ((i * 89 + time * (55 + i * 5)) % h);
    ctx.fillStyle = ['#ffd93d', '#ff6ec7', '#4dc9ff', '#7dff6a'][i % 4];
    ctx.save(); ctx.translate(fx, fy); ctx.rotate(time * 3 + i); ctx.fillRect(-5, -2.5, 10, 5); ctx.restore();
  }
  text(ctx, `🪙 ${race.coins} coins · best lap ${fmtTime(race.bestLap)}`, W / 2, y + h - 24, 21, '#ffe9a8');
}
