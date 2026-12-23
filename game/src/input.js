// input.js — keyboard (arrows/WASD, Space = item, Shift = drift, P pause, M mute, R restart) plus mouse: click the track to fire your item, buttons for start/again/mute.
export class Input {
  constructor(canvas) {
    this.keys = {};
    this.itemPressed = false;
    this.pausePressed = false;
    this.mutePressed = false;
    this.restartPressed = false;
    this.anyPressed = false;
    addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
      if (e.repeat) return;
      this.keys[e.code] = true;
      this.anyPressed = true;
      if (e.code === 'Space' || e.code === 'KeyE') this.itemPressed = true;
      if (e.code === 'KeyP' || e.code === 'Escape') this.pausePressed = true;
      if (e.code === 'KeyM') this.mutePressed = true;
      if (e.code === 'KeyR') this.restartPressed = true;
    });
    addEventListener('keyup', (e) => { this.keys[e.code] = false; });
    canvas.addEventListener('pointerdown', () => { this.itemPressed = true; this.anyPressed = true; });
  }
  get left() { return !!(this.keys.ArrowLeft || this.keys.KeyA); }
  get right() { return !!(this.keys.ArrowRight || this.keys.KeyD); }
  get up() { return !!(this.keys.ArrowUp || this.keys.KeyW); }
  get down() { return !!(this.keys.ArrowDown || this.keys.KeyS); }
  get drift() { return !!(this.keys.ShiftLeft || this.keys.ShiftRight); }
  // Consume one-shot presses once per frame.
  take(name) { const v = this[name]; this[name] = false; return v; }
}
