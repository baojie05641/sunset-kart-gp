// audio.js — all sound is synthesised with WebAudio: engine hum that follows your speed, pickup chimes, boost whoosh, countdown beeps, a finish fanfare and a little sunset bassline. No audio files.
export class Sound {
  constructor() { this.ctx = null; this.muted = false; this.musicT = 0; this.note = 0; }
  ensure() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain(); this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
    // engine: two detuned saws through a lowpass, pitch set every frame
    this.engOsc = this.ctx.createOscillator(); this.engOsc.type = 'sawtooth';
    this.engOsc2 = this.ctx.createOscillator(); this.engOsc2.type = 'square';
    this.engFilter = this.ctx.createBiquadFilter(); this.engFilter.type = 'lowpass'; this.engFilter.frequency.value = 700;
    this.engGain = this.ctx.createGain(); this.engGain.gain.value = 0;
    this.engOsc.connect(this.engFilter); this.engOsc2.connect(this.engFilter);
    this.engFilter.connect(this.engGain); this.engGain.connect(this.master);
    this.engOsc.start(); this.engOsc2.start();
  }
  engine(speedPct, boosting) {
    if (!this.ctx) return;
    const f = 55 + speedPct * 165 + (boosting ? 35 : 0);
    const t = this.ctx.currentTime;
    this.engOsc.frequency.setTargetAtTime(f, t, 0.05);
    this.engOsc2.frequency.setTargetAtTime(f * 1.5 + 3, t, 0.05);
    this.engFilter.frequency.setTargetAtTime(500 + speedPct * 1600, t, 0.08);
    this.engGain.gain.setTargetAtTime(this.muted ? 0 : 0.028 + speedPct * 0.05, t, 0.1);
  }
  tone(freq, dur = 0.15, type = 'sine', vol = 0.2, slideTo = null, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + dur + 0.02);
  }
  noise(dur = 0.4, vol = 0.25, freq = 900) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime, len = this.ctx.sampleRate * dur;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource(); src.buffer = buf;
    const f = this.ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq;
    const g = this.ctx.createGain(); g.gain.value = vol;
    src.connect(f); f.connect(g); g.connect(this.master); src.start(t);
  }
  pickup() { this.tone(880, 0.1, 'triangle', 0.22); this.tone(1318, 0.16, 'triangle', 0.22, null, 0.07); }
  coin() { this.tone(1568, 0.09, 'square', 0.08); this.tone(2093, 0.14, 'square', 0.07, null, 0.05); }
  boost() { this.noise(0.55, 0.3, 1400); this.tone(220, 0.5, 'sawtooth', 0.1, 660); }
  hit() { this.noise(0.3, 0.35, 300); this.tone(160, 0.35, 'triangle', 0.3, 60); }
  spin() { this.tone(900, 0.6, 'sine', 0.2, 180); }
  beep(go) { this.tone(go ? 1046 : 523, go ? 0.55 : 0.22, 'square', 0.18); }
  fanfare() { [523, 659, 784, 1046, 784, 1046].forEach((f, i) => this.tone(f, 0.32, 'triangle', 0.24, null, i * 0.14)); }
  // A lazy two-bar bassline + sparkle arp while racing (called once per frame).
  music(dt, racing) {
    if (!this.ctx || this.muted || !racing) return;
    this.musicT -= dt;
    if (this.musicT > 0) return;
    this.musicT = 0.21;
    const bass = [110, 0, 110, 0, 131, 0, 110, 0, 98, 0, 98, 0, 147, 0, 131, 0];
    const arp = [440, 523, 659, 784, 659, 523, 587, 659];
    const b = bass[this.note % 16];
    if (b) this.tone(b, 0.19, 'triangle', 0.16);
    if (this.note % 2 === 0) this.tone(arp[(this.note / 2 | 0) % 8], 0.16, 'sine', 0.045);
    this.note++;
  }
  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }
}
