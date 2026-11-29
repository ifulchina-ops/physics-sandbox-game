// Tumbleworks audio — synthesized WebAudio bleeps, no audio files.
// Everything is generated with oscillators + filtered noise, so the
// game stays fully offline with zero assets.

export class Sfx {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.lastThud = 0;
    this.lastClick = 0;
  }

  ensure() {
    if (!this.ctx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        this.ctx = new AC();
      } catch {
        this.ctx = null;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') void this.ctx.resume();
    return this.ctx;
  }

  unlock() { this.ensure(); }

  tone(freq, dur, type = 'sine', gain = 0.12, slideTo = null) {
    const ctx = this.ensure();
    if (!ctx || !this.enabled) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(ctx.destination);
    osc.start(t); osc.stop(t + dur + 0.02);
  }

  noise(dur, gain = 0.25, lowpass = 1200) {
    const ctx = this.ensure();
    if (!ctx || !this.enabled) return;
    const t = ctx.currentTime;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = lowpass;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filter).connect(g).connect(ctx.destination);
    src.start(t);
  }

  // Soft wooden thud on a hard impact; throttled so a pile settling
  // doesn't become a drum roll.
  thud(strength) {
    const now = performance.now();
    if (now - this.lastThud < 70) return;
    this.lastThud = now;
    this.tone(140 + strength * 60, 0.09, 'triangle', 0.05 + strength * 0.12, 70);
    this.noise(0.05, 0.03 + strength * 0.05, 500);
  }

  click() {
    const now = performance.now();
    if (now - this.lastClick < 60) return;
    this.lastClick = now;
    this.tone(660, 0.05, 'square', 0.05, 880);
  }

  spawn() { this.tone(420, 0.08, 'sine', 0.08, 640); }

  boom() {
    this.noise(0.5, 0.4, 900);
    this.tone(90, 0.4, 'sine', 0.3, 30);
  }

  spring() { this.tone(300, 0.12, 'sine', 0.07, 620); }

  win() {
    [523, 659, 784, 1047].forEach((f, i) => {
      setTimeout(() => this.tone(f, 0.16, 'triangle', 0.12), i * 110);
    });
  }

  lose() { this.tone(220, 0.35, 'sawtooth', 0.07, 110); }
}
