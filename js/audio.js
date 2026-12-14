/* All sound is synthesised with WebAudio — no audio files, so the site stays tiny and offline-safe. */

export class CatAudio {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.master = null;
    this.purr = null;
    this.purrGain = null;
    this.noiseBuffer = null;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return this.ctx;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.enabled ? 0.55 : 0;
    this.master.connect(this.ctx.destination);
    return this.ctx;
  }

  setEnabled(on) {
    this.enabled = on;
    if (this.master) {
      this.master.gain.cancelScheduledValues(this.ctx.currentTime);
      this.master.gain.linearRampToValueAtTime(on ? 0.55 : 0, this.ctx.currentTime + 0.12);
    }
    if (!on) this.stopPurr();
  }

  noise() {
    if (this.noiseBuffer) return this.noiseBuffer;
    const ctx = this.ctx;
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 3.2;
    }
    this.noiseBuffer = buf;
    return buf;
  }

  /* meow: a pitch contour through a resonant formant filter */
  meow(pitch = 420, energy = 0.5) {
    const ctx = this.ensure();
    if (!ctx || !this.enabled) return;
    const t0 = ctx.currentTime;
    const dur = 0.5 + energy * 0.32;

    const out = ctx.createGain();
    out.gain.setValueAtTime(0.0001, t0);
    out.gain.exponentialRampToValueAtTime(0.16, t0 + 0.06);
    out.gain.exponentialRampToValueAtTime(0.1, t0 + dur * 0.5);
    out.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    out.connect(this.master);

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 4.2;
    filter.frequency.setValueAtTime(pitch * 1.4, t0);
    filter.frequency.linearRampToValueAtTime(pitch * 2.9, t0 + dur * 0.45);
    filter.frequency.linearRampToValueAtTime(pitch * 1.1, t0 + dur);
    filter.connect(out);

    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(pitch * 0.82, t0);
    osc.frequency.linearRampToValueAtTime(pitch * 1.22, t0 + dur * 0.4);
    osc.frequency.linearRampToValueAtTime(pitch * 0.7, t0 + dur);

    const vib = ctx.createOscillator();
    vib.frequency.value = 5.5 + energy * 2;
    const vibGain = ctx.createGain();
    vibGain.gain.value = pitch * 0.012;
    vib.connect(vibGain).connect(osc.frequency);

    const sub = ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(pitch * 0.41, t0);
    sub.frequency.linearRampToValueAtTime(pitch * 0.6, t0 + dur * 0.4);
    sub.frequency.linearRampToValueAtTime(pitch * 0.36, t0 + dur);
    const subGain = ctx.createGain();
    subGain.gain.value = 0.25;
    sub.connect(subGain).connect(out);

    osc.connect(filter);
    osc.start(t0);
    sub.start(t0);
    vib.start(t0);
    osc.stop(t0 + dur + 0.05);
    sub.stop(t0 + dur + 0.05);
    vib.stop(t0 + dur + 0.05);
  }

  /* purr: filtered noise with a low amplitude wobble */
  startPurr(intensity = 0.5) {
    const ctx = this.ensure();
    if (!ctx || !this.enabled || this.purr) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noise();
    src.loop = true;

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 420 + intensity * 260;
    lp.Q.value = 1.2;

    const wobble = ctx.createOscillator();
    wobble.frequency.value = 24 + intensity * 6;
    const wobbleGain = ctx.createGain();
    wobbleGain.gain.value = 0.35;

    const g = ctx.createGain();
    g.gain.value = 0;
    g.gain.linearRampToValueAtTime(0.05 + intensity * 0.05, ctx.currentTime + 0.4);

    src.connect(lp).connect(g);
    wobble.connect(wobbleGain).connect(g.gain);
    g.connect(this.master);
    src.start();
    wobble.start();
    this.purr = src;
    this.purrWobble = wobble;
    this.purrGain = g;
  }

  setPurrLevel(level) {
    if (!this.purrGain || !this.ctx) return;
    const target = this.purr ? 0.03 + level * 0.07 : 0;
    this.purrGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.25);
  }

  stopPurr() {
    if (!this.purr) return;
    const ctx = this.ctx;
    try {
      this.purrGain.gain.setTargetAtTime(0, ctx.currentTime, 0.2);
      this.purr.stop(ctx.currentTime + 0.8);
      this.purrWobble.stop(ctx.currentTime + 0.8);
    } catch (e) { /* already stopped */ }
    this.purr = null;
    this.purrGain = null;
  }

  chirp(up = true) {
    const ctx = this.ensure();
    if (!ctx || !this.enabled) return;
    const t0 = ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(up ? 700 : 1100, t0);
    o.frequency.exponentialRampToValueAtTime(up ? 1500 : 620, t0 + 0.12);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(0.12, t0 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.16);
    o.connect(g).connect(this.master);
    o.start(t0);
    o.stop(t0 + 0.18);
  }

  crunch() {
    const ctx = this.ensure();
    if (!ctx || !this.enabled) return;
    const t0 = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noise();
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1800;
    bp.Q.value = 1.6;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.18, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.18);
    src.connect(bp).connect(g).connect(this.master);
    src.start(t0);
    src.stop(t0 + 0.2);
  }

  sparkle() {
    const ctx = this.ensure();
    if (!ctx || !this.enabled) return;
    const t0 = ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'triangle';
      o.frequency.value = f;
      const start = t0 + i * 0.07;
      g.gain.setValueAtTime(0.0001, start);
      g.gain.exponentialRampToValueAtTime(0.09, start + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, start + 0.32);
      o.connect(g).connect(this.master);
      o.start(start);
      o.stop(start + 0.34);
    });
  }
}
