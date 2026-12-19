// Keyboard and mouse flight controls. Keys: arrows / A,D bank, W,S or
// up/down pitch (W climbs), Shift/Ctrl or +/- throttle, Space boost,
// P pause, R restart, M mute, Enter start. Holding the mouse steers
// toward the pointer; the wheel works the throttle.
export class Input {
  constructor(canvas, hooks) {
    this.keys = new Set();
    this.pointer = null; // {x, y} in logical 1280x720 while held
    this.wheel = 0;
    this.hooks = hooks;
    window.addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
      if (!e.repeat) {
        if (k === 'enter') hooks.onStart();
        if (k === 'r') hooks.onRestart();
        if (k === 'p' || k === 'escape') hooks.onPause();
        if (k === 'm') hooks.onMute();
      }
      this.keys.add(k);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    window.addEventListener('blur', () => { this.keys.clear(); this.pointer = null; });
    const toLogical = (e) => {
      const rect = canvas.getBoundingClientRect();
      return {
        x: ((e.clientX - rect.left) / rect.width) * 1280,
        y: ((e.clientY - rect.top) / rect.height) * 720,
      };
    };
    canvas.addEventListener('pointerdown', (e) => {
      this.pointer = toLogical(e);
      hooks.onGesture();
    });
    canvas.addEventListener('pointermove', (e) => {
      if (this.pointer) this.pointer = toLogical(e);
    });
    const release = () => { this.pointer = null; };
    canvas.addEventListener('pointerup', release);
    canvas.addEventListener('pointercancel', release);
    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.wheel += e.deltaY < 0 ? 0.25 : -0.25;
    }, { passive: false });
  }

  /** Current control wish: {bank, pitch, throttleDelta} in -1..1. */
  read() {
    const k = this.keys;
    let bank = 0;
    let pitch = 0;
    let throttleDelta = 0;
    if (k.has('a') || k.has('arrowleft')) bank -= 1;
    if (k.has('d') || k.has('arrowright')) bank += 1;
    if (k.has('w') || k.has('arrowup')) pitch += 1;
    if (k.has('s') || k.has('arrowdown')) pitch -= 1;
    if (k.has('shift') || k.has('+') || k.has('=')) throttleDelta += 1;
    if (k.has('control') || k.has('-') || k.has('_')) throttleDelta -= 1;
    if (k.has(' ')) throttleDelta += 1.6;
    if (this.wheel !== 0) {
      throttleDelta += this.wheel * 4;
      this.wheel = 0;
    }
    if (this.pointer) {
      // Steer toward the held pointer: sideways banks, up climbs.
      const dx = (this.pointer.x - 640) / 420;
      const dy = (400 - this.pointer.y) / 320;
      bank = Math.max(-1, Math.min(1, dx));
      pitch = Math.max(-1, Math.min(1, dy));
    }
    return {
      bank: Math.max(-1, Math.min(1, bank)),
      pitch: Math.max(-1, Math.min(1, pitch)),
      throttleDelta: Math.max(-1.6, Math.min(1.6, throttleDelta)),
    };
  }
}
