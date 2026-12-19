// Synthesized sound, no files: a puttering engine whose pitch follows
// the throttle, wind that rises with speed, and small chimes for rings
// and lanterns. Starts only after a user gesture; M mutes.
export class Sound {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  ensure() {
    if (this.ctx || typeof window === 'undefined') return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.5;
    this.master.connect(ctx.destination);

    // Engine: two detuned saws through a lowpass, putter from an LFO.
    this.engineGain = ctx.createGain();
    this.engineGain.gain.value = 0.0;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 520;
    this.oscA = ctx.createOscillator();
    this.oscA.type = 'sawtooth';
    this.oscB = ctx.createOscillator();
    this.oscB.type = 'square';
    const putter = ctx.createOscillator();
    putter.type = 'sine';
    putter.frequency.value = 11;
    const putterGain = ctx.createGain();
    putterGain.gain.value = 0.35;
    putter.connect(putterGain);
    putterGain.connect(this.engineGain.gain);
    this.oscA.connect(filter);
    this.oscB.connect(filter);
    filter.connect(this.engineGain);
    this.engineGain.connect(this.master);
    this.oscA.start();
    this.oscB.start();
    putter.start();

    // Wind: looped filtered noise.
    const len = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = 700;
    band.Q.value = 0.6;
    this.windGain = ctx.createGain();
    this.windGain.gain.value = 0;
    noise.connect(band);
    band.connect(this.windGain);
    this.windGain.connect(this.master);
    noise.start();
  }

  update(speed, throttle, flying) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const base = 52 + throttle * 58 + speed * 0.35;
    this.oscA.frequency.setTargetAtTime(base, t, 0.08);
    this.oscB.frequency.setTargetAtTime(base * 0.5 + 2, t, 0.08);
    this.engineGain.gain.setTargetAtTime(flying ? 0.10 + throttle * 0.08 : 0.0, t, 0.15);
    this.windGain.gain.setTargetAtTime(flying ? Math.min(0.14, speed / 700) : 0, t, 0.2);
  }

  tone(freq, dur, type = 'sine', gain = 0.16, slideTo = null, delay = 0) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  ring() { this.tone(880, 0.5, 'sine', 0.18); this.tone(1318, 0.65, 'sine', 0.14, null, 0.07); }
  lantern() { this.tone(1568, 0.35, 'triangle', 0.10); }
  near() { this.tone(1175, 0.22, 'triangle', 0.08, 1568); }
  hit() { this.tone(140, 0.4, 'sawtooth', 0.2, 55); this.tone(90, 0.5, 'square', 0.14, 40, 0.03); }
  leg() { this.tone(659, 0.5, 'triangle', 0.12); this.tone(988, 0.7, 'triangle', 0.12, null, 0.14); }
  land() { [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.7, 'triangle', 0.14, null, i * 0.13)); }
  crash() { this.tone(110, 1.1, 'sawtooth', 0.22, 32); }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }
}
