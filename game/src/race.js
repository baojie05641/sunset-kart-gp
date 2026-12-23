// race.js — the race itself: 12-kart grid start on any of the three circuits, countdown, player physics with drifting and mini-turbos, eleven AI rivals with rubber-banding and items of their own, crates/coins/boost pads, oil slicks, homing bubbles, lap counting, positions and the finish (cup points are scored in main.js).
import { SEG, PLAYER_Z, MAX_SPEED, ACCEL, BRAKE, DECEL, OFFROAD_DECEL, OFFROAD_LIMIT, CENTRIFUGAL, TOTAL_LAPS, RACERS, PLAYER, KART_W, clamp, overlap } from './config.js';

export class Race {
  constructor(track, onEvent) {
    this.track = track;
    this.onEvent = onEvent || (() => {});
    this.reset();
  }
  get line() { return this.track.startSeg * SEG; }
  setTrack(track) { this.track = track; this.reset(); }
  reset() {
    const t = this.track;
    t.crates.forEach(c => c.taken = 0);
    t.coins.forEach(c => c.taken = 0);
    this.mode = 'title';            // title | countdown | race | finished
    this.laps = this.laps || TOTAL_LAPS;
    this.countT = 0; this.lastCount = 4;
    this.raceTime = 0; this.lapTime = 0; this.bestLap = null; this.lastLap = null;
    this.playerDist = this.line - 6600;   // back of the 12-kart grid
    this.playerX = 0.48; this.speed = 0; this.steerVis = 0;
    this.item = null; this.roulette = 0; this.tripleLeft = 0;
    this.boostT = 0; this.shieldT = 0; this.spinT = 0; this.coins = 0;
    this.driftDir = 0; this.driftCharge = 0;
    this.oils = []; this.bubbles = []; this.particles = [];
    this.message = null; this.messageT = 0;
    this.finishedAt = null; this.results = null; this.paused = false;
    this.skyOff = 0; this.hillOff = 0; this.shake = 0;
    // Eleven rivals on the grid ahead of you, two abreast, quickest on pole.
    this.karts = RACERS.filter(r => !r.player).map((def, i) => {
      const slot = i + 1, row = Math.floor(slot / 2), col = slot % 2;
      return {
        def, dist: this.line - 6600 + row * 950 + (col ? 220 : 0),
        x: col ? -0.48 : 0.48, speed: 0, lane: col ? -0.48 : 0.48, laneT: 1 + i * 0.7,
        spinT: 0, boostT: 0, shieldT: 0, itemT: 6 + i * 2.3, wobble: i * 1.7, finishedAt: null,
      };
    });
    this.position = RACERS.length; this.prevPosition = RACERS.length;
  }
  get positionZ() { // camera base position, wrapped into the lap
    const L = this.track.trackLength;
    return (((this.playerDist - PLAYER_Z) % L) + L) % L;
  }
  segAt(dist) {
    const L = this.track.trackLength;
    const z = ((dist % L) + L) % L;
    return this.track.segments[Math.floor(z / SEG) % this.track.N];
  }
  get lap() { return clamp(Math.floor((this.playerDist - this.line) / this.track.trackLength) + 1, 1, this.laps); }
  say(text, color = '#fff') { this.message = text; this.messageT = 2.2; this.messageColor = color; }

  startCountdown(laps = TOTAL_LAPS) { this.laps = laps; this.reset(); this.mode = 'countdown'; this.countT = 3.6; this.lastCount = 4; }

  grantItem() {
    const behind = this.position; // 1 = leading … 12 = last: worse spot, better luck
    const table = behind <= 3 ? ['oil', 'shield', 'turbo', 'oil']
      : behind <= 8 ? ['turbo', 'bubble', 'shield', 'oil', 'turbo']
      : ['triple', 'bubble', 'turbo', 'triple', 'shield'];
    this.item = table[(Math.random() * table.length) | 0];
    if (this.item === 'triple') this.tripleLeft = 3;
    this.onEvent('pickup');
  }

  useItem() {
    if (!this.item || this.mode !== 'race' || this.spinT > 0) return;
    const it = this.item;
    if (it === 'turbo' || it === 'triple') {
      this.boostT = Math.max(this.boostT, 2.1); this.onEvent('boost');
      if (it === 'triple' && --this.tripleLeft > 0) return; // keep the item, charges remain
    } else if (it === 'shield') { this.shieldT = 9; this.onEvent('pickup'); }
    else if (it === 'oil') { this.oils.push({ dist: this.playerDist - 500, x: this.playerX, owner: 'YOU', age: 0 }); this.onEvent('spin'); }
    else if (it === 'bubble') {
      this.bubbles.push({ dist: this.playerDist + 600, x: this.playerX, speed: MAX_SPEED * 1.45, owner: 'YOU', target: null });
      this.onEvent('boost');
    }
    this.item = null;
  }

  spinPlayer(why) {
    if (this.shieldT > 0) { this.shieldT = 0; this.say('SHIELD SAVED YOU!', '#4dc9ff'); this.onEvent('pickup'); return; }
    if (this.spinT > 0) return;
    this.spinT = 1.15; this.boostT = 0; this.shake = 0.5;
    this.say(why, '#ff6b6b'); this.onEvent('spin');
  }
  spinKart(k, why) {
    if (k.shieldT > 0) { k.shieldT = 0; return; }
    if (k.spinT > 0) return;
    k.spinT = 1.3; k.boostT = 0;
    this.say(`${k.def.name} ${why}`, '#ffd93d'); this.onEvent('hit');
  }

  update(dt, input, autopilot = false) {
    if (this.paused) return;
    if (this.messageT > 0) this.messageT -= dt;
    if (this.shake > 0) this.shake -= dt;
    this.updateParticles(dt);

    if (this.mode === 'countdown') {
      this.countT -= dt;
      const c = Math.ceil(this.countT);
      if (c !== this.lastCount && c >= 0) { this.lastCount = c; this.onEvent(c === 0 ? 'go' : 'beep'); }
      if (input.up) this.shake = Math.max(this.shake, 0.06); // revving on the grid
      if (this.countT <= 0) { this.mode = 'race'; this.say('GO!', '#7dff6a'); }
      return;
    }
    if (this.mode === 'title') return;

    const seg = this.segAt(this.playerDist);
    const speedPct = this.speed / MAX_SPEED;
    const racing = this.mode === 'race';

    // ---- steering & drifting ----
    let steer = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    if (autopilot) steer = clamp((-seg.curve * 0.11 - this.playerX) * 1.6, -1, 1); // smooth racing-line following
    this.steerVis += ((steer || 0) - this.steerVis) * Math.min(1, dt * 10);
    const dx = dt * 2.1 * speedPct;
    if (this.spinT > 0) { this.spinT -= dt; }
    else if (racing || this.mode === 'finished') {
      if (input.drift && steer !== 0 && speedPct > 0.45 && Math.abs(this.playerX) < 1.15) {
        if (this.driftDir === 0) this.driftDir = steer;
        this.driftCharge = Math.min(1.6, this.driftCharge + dt);
        this.playerX += steer * dx * 1.25;
        this.spawnSmoke(this.playerX, 0.25);
      } else {
        if (this.driftDir !== 0 && this.driftCharge > 0.55) { // release: mini-turbo!
          this.boostT = Math.max(this.boostT, 0.7 + this.driftCharge * 0.55);
          this.say('MINI-TURBO!', '#ffb03d'); this.onEvent('boost');
        }
        this.driftDir = 0; this.driftCharge = 0;
        this.playerX += steer * dx;
      }
      this.playerX -= dx * speedPct * seg.curve * CENTRIFUGAL; // centrifugal push
    }
    this.playerX = clamp(this.playerX, -2.3, 2.3);
    this.skyOff += seg.curve * speedPct * dt * 0.6;
    this.hillOff += seg.curve * speedPct * dt * 1.4;

    // ---- throttle ----
    const boosting = this.boostT > 0;
    if (this.boostT > 0) this.boostT -= dt;
    if (this.shieldT > 0) this.shieldT -= dt;
    const topSpeed = MAX_SPEED * (boosting ? 1.32 : 1) * (this.spinT > 0 ? 0.25 : 1);
    if ((input.up || autopilot) && racing) this.speed += (boosting ? ACCEL * 1.9 : ACCEL) * dt;
    else if (input.down && racing) this.speed += BRAKE * dt;
    else this.speed += DECEL * dt;
    if (Math.abs(this.playerX) > 1 && this.speed > OFFROAD_LIMIT) { // grass slows you, rumble shakes
      this.speed += OFFROAD_DECEL * dt; this.shake = Math.max(this.shake, 0.12);
      if (Math.random() < 0.5) this.spawnSmoke(this.playerX, 0.1, '#8a6b3d');
    }
    this.speed = clamp(this.speed, 0, topSpeed);
    if (boosting) this.spawnFlame();

    const prevDist = this.playerDist, prevLap = this.lap;
    this.playerDist += this.speed * dt;
    if (racing) {
      this.raceTime += dt; this.lapTime += dt;
      if (this.lap > prevLap) {
        this.lastLap = this.lapTime; this.lapTime = 0;
        if (!this.bestLap || this.lastLap < this.bestLap) this.bestLap = this.lastLap;
        this.say(this.lap === this.laps ? '🏁 FINAL LAP!' : `LAP ${this.lap}!`, '#ffd93d');
        this.onEvent('pickup');
      }
      if (this.playerDist >= this.line + this.laps * this.track.trackLength) this.finish();
    }
    void prevDist;

    this.updateAI(dt);
    this.updatePickups(dt);
    this.updateProjectiles(dt);
    this.updatePosition();
    if (this.roulette > 0) { this.roulette -= dt; if (this.roulette <= 0) this.grantItem(); }
  }

  updateAI(dt) {
    const racing = this.mode === 'race' || this.mode === 'finished';
    for (const k of this.karts) {
      const seg = this.segAt(k.dist + SEG * 6);
      let target = MAX_SPEED * k.def.skill;
      target *= 1 - Math.min(0.38, Math.abs(seg.curve) * 0.055);          // brake for bends
      const gap = k.dist - this.playerDist;
      if (gap > 7000) target *= 0.92; else if (gap < -7000) target *= 1.06; // gentle rubber-band
      if (k.boostT > 0) { k.boostT -= dt; target *= 1.3; }
      if (k.shieldT > 0) k.shieldT -= dt;
      if (k.spinT > 0) { k.spinT -= dt; target *= 0.22; }
      if (!racing) target = 0;
      k.speed += clamp(target - k.speed, -MAX_SPEED * 0.8 * dt, ACCEL * 0.92 * dt);
      k.dist += k.speed * dt;
      // lane choice: racing line, avoid oil, don't sit on top of each other
      k.laneT -= dt;
      if (k.laneT <= 0) { k.laneT = 1.4 + Math.random() * 2.2; k.lane = clamp(-seg.curve * 0.13 + (Math.random() - 0.5) * 0.9, -0.78, 0.78); }
      for (const o of this.oils) if (Math.abs(o.dist - k.dist) < 1400 && Math.abs(o.x - k.x) < 0.5) k.lane = o.x > 0 ? -0.7 : 0.7;
      k.x += clamp(k.lane - k.x, -dt * 1.1, dt * 1.1);
      if (Math.abs(seg.curve) > 3.4 && k.speed > MAX_SPEED * 0.55 && Math.random() < 0.35) this.spawnSmoke(k.x, 0.2, '#ffffff', k.dist);
      // AI items: boost, shield, drop oil when ahead of you, bubble you when behind
      k.itemT -= dt;
      if (k.itemT <= 0 && this.mode === 'race') {
        k.itemT = 7 + Math.random() * 8;
        const g = k.dist - this.playerDist, r = Math.random();
        if (g > 800 && g < 5200 && r < 0.4) { this.oils.push({ dist: k.dist - 500, x: k.x, owner: k.def.name, age: 0 }); }
        else if (g < -800 && g > -6500 && r < 0.38) { this.bubbles.push({ dist: k.dist + 600, x: k.x, speed: MAX_SPEED * 1.42, owner: k.def.name, target: 'YOU' }); this.say(`🎈 ${k.def.name} LAUNCHED A BUBBLE!`, '#ff6ec7'); }
        else if (r < 0.72) k.boostT = 1.8;
        else k.shieldT = 8;
      }
      if (k.finishedAt == null && k.dist >= this.line + this.laps * this.track.trackLength) k.finishedAt = this.raceTime;
      // bumping into the player
      if (Math.abs(k.dist - this.playerDist) < 520 && overlap(this.playerX, KART_W, k.x, KART_W, 0.8)) {
        if (this.speed > k.speed) { this.speed = k.speed * 0.96; this.shake = Math.max(this.shake, 0.18); this.onEvent('hit'); }
        this.playerX += (this.playerX < k.x ? -1 : 1) * dt * 1.6;
      }
    }
  }

  nearSeg(dist) { return ((Math.floor(dist / SEG) % this.track.N) + this.track.N) % this.track.N; }
  updatePickups(dt) {
    const pSeg = this.nearSeg(this.playerDist);
    for (const c of this.track.crates) {
      if (c.taken > 0) { c.taken -= dt; continue; }
      if (Math.abs(c.seg - pSeg) <= 1 && overlap(this.playerX, KART_W, c.x, 0.42, 1) && !this.item && this.roulette <= 0 && this.mode === 'race') {
        c.taken = 6; this.roulette = 0.85; this.onEvent('coin');
      }
      for (const k of this.karts) if (c.taken <= 0 && Math.abs(c.seg - this.nearSeg(k.dist)) <= 1 && overlap(k.x, KART_W, c.x, 0.42, 1)) c.taken = 6;
    }
    for (const c of this.track.coins) {
      if (c.taken > 0) { c.taken -= dt; continue; }
      if (Math.abs(c.seg - pSeg) <= 1 && overlap(this.playerX, KART_W, c.x, 0.4, 1) && this.mode === 'race') {
        c.taken = 20; this.coins++; this.onEvent('coin');
        if (this.coins % 10 === 0) this.say(`🪙 ${this.coins} COINS!`, '#ffd93d');
      }
    }
    for (const p of this.track.pads) {
      if (Math.abs(p.seg - pSeg) <= 1 && overlap(this.playerX, KART_W, p.x, 0.62, 1) && this.mode === 'race' && this.boostT < 0.4) {
        this.boostT = 1.15; this.say('BOOST PAD!', '#4dc9ff'); this.onEvent('boost');
      }
    }
  }

  updateProjectiles(dt) {
    for (const o of this.oils) {
      o.age += dt;
      if (o.age > 0.4 && Math.abs(o.dist - this.playerDist) < 420 && overlap(this.playerX, KART_W, o.x, 0.55, 1)) {
        o.age = 999; this.spinPlayer('OIL SLICK! 💥');
      }
      for (const k of this.karts) {
        if (o.age > 0.4 && o.age < 900 && Math.abs(o.dist - k.dist) < 420 && overlap(k.x, KART_W, o.x, 0.55, 1)) { o.age = 999; this.spinKart(k, 'HIT THE OIL! 💥'); }
      }
    }
    this.oils = this.oils.filter(o => o.age < 26);
    for (const b of this.bubbles) {
      b.dist += b.speed * dt;
      const target = b.target === 'YOU' ? null
        : this.karts.filter(k => k.dist > b.dist - 300).sort((a, c) => a.dist - c.dist)[0];
      if (b.target === 'YOU') {
        b.x += clamp(this.playerX - b.x, -dt * 1.7, dt * 1.7);
        if (Math.abs(b.dist - this.playerDist) < 460 && overlap(this.playerX, KART_W, b.x, 0.5, 1)) { b.dead = true; this.spinPlayer('BUBBLE HIT! 🎈💥'); }
        if (b.dist > this.playerDist + 3000) b.dead = true;
      } else if (target) {
        b.x += clamp(target.x - b.x, -dt * 1.9, dt * 1.9);
        if (Math.abs(b.dist - target.dist) < 460 && overlap(target.x, KART_W, b.x, 0.5, 1)) { b.dead = true; this.spinKart(target, 'GOT BUBBLED! 🎈💥'); }
      }
      if (b.dist > this.playerDist + MAX_SPEED * 2.2) b.dead = true;
    }
    this.bubbles = this.bubbles.filter(b => !b.dead);
  }

  updatePosition() {
    const ahead = this.karts.filter(k => k.dist > this.playerDist).length;
    this.position = ahead + 1;
    if (this.mode === 'race' && this.position !== this.prevPosition) {
      if (this.position < this.prevPosition) this.say(`P${this.position}! ${this.position === 1 ? 'YOU LEAD! 👑' : 'KEEP PUSHING!'}`, '#7dff6a');
      this.prevPosition = this.position;
    }
  }

  finish() {
    this.mode = 'finished'; this.finishedAt = this.raceTime;
    const rows = [{ name: 'YOU', color: PLAYER.color, dark: PLAYER.dark, time: this.raceTime, dist: this.playerDist, player: true }];
    for (const k of this.karts) {
      const remain = this.line + this.laps * this.track.trackLength - k.dist;
      rows.push({ name: k.def.name, color: k.def.color, dark: k.def.dark, time: k.finishedAt ?? (this.raceTime + Math.max(0, remain) / (MAX_SPEED * 0.82)), dist: k.dist });
    }
    rows.sort((a, b) => a.time - b.time);
    this.results = rows;
    this.finalPosition = rows.findIndex(r => r.player) + 1;
    this.onEvent('fanfare');
  }

  // ---- particles (smoke, flames, sparkles) ----
  spawnSmoke(x, size, color = '#ffffff', dist = null) {
    this.particles.push({ kind: 'smoke', x: x + (Math.random() - 0.5) * 0.3, dist: dist ?? this.playerDist - 300, y: Math.random() * 0.2, life: 0.7, max: 0.7, size, color });
  }
  spawnFlame() {
    this.particles.push({ kind: 'flame', x: this.playerX + (Math.random() - 0.5) * 0.22, dist: this.playerDist - 350, y: 0.12, life: 0.32, max: 0.32, size: 0.3 + Math.random() * 0.25, color: Math.random() < 0.5 ? '#ff9a3d' : '#4dc9ff' });
  }
  updateParticles(dt) {
    for (const p of this.particles) { p.life -= dt; p.y += dt * (p.kind === 'smoke' ? 0.55 : 0.1); }
    this.particles = this.particles.filter(p => p.life > 0);
    if (this.particles.length > 260) this.particles.splice(0, this.particles.length - 260);
  }
}
