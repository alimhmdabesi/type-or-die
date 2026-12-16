/**
 * Procedural sound engine — every effect is synthesized with the Web Audio
 * API, so the repo ships zero binary audio assets.
 *
 * The AudioContext is created lazily on the first user gesture
 * (browsers block autoplay otherwise).
 */

import { storage } from '../utils/storage.js';

const SETTINGS_KEY = 'tod_settings_v1';

export class SFX {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.noiseBuf = null;
    this._muted = !!storage.get(SETTINGS_KEY, { muted: false }).muted;
  }

  get muted() {
    return this._muted;
  }

  setMuted(v) {
    this._muted = !!v;
    storage.set(SETTINGS_KEY, { muted: this._muted });
    if (this.master) this.master.gain.value = this._muted ? 0 : 0.5;
  }

  /** Create / resume the audio context. Safe to call on every gesture. */
  ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      try {
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = this._muted ? 0 : 0.5;
        this.master.connect(this.ctx.destination);

        // 0.5 s of white noise, reused by every noise-based effect.
        const len = Math.floor(this.ctx.sampleRate * 0.5);
        this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const data = this.noiseBuf.getChannelData(0);
        for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      } catch {
        this.ctx = null;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  _ok() {
    return this.ctx && !this._muted;
  }

  /** Simple enveloped oscillator tone. */
  _tone({ type = 'sine', f0 = 440, f1 = null, at = 0, dur = 0.2, peak = 0.2 }) {
    const ctx = this.ctx;
    const t0 = ctx.currentTime + at;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, t0);
    if (f1) osc.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(peak, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  /** Filtered white-noise burst. */
  _noise({ at = 0, dur = 0.2, peak = 0.3, filter = 'lowpass', freq = 1000, q = 0.7 }) {
    const ctx = this.ctx;
    const t0 = ctx.currentTime + at;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;
    const fl = ctx.createBiquadFilter();
    fl.type = filter;
    fl.frequency.value = freq;
    fl.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(peak, t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(fl);
    fl.connect(g);
    g.connect(this.master);
    src.start(t0);
    src.stop(t0 + dur + 0.05);
  }

  /** Rifle shot: sharp crack + low thump. */
  shot() {
    if (!this._ok()) return;
    this._noise({ dur: 0.08, peak: 0.35, filter: 'bandpass', freq: 2600, q: 0.6 });
    this._tone({ type: 'triangle', f0: 150, f1: 55, dur: 0.09, peak: 0.22 });
  }

  /** Wrong keystroke. */
  error() {
    if (!this._ok()) return;
    this._tone({ type: 'square', f0: 130, f1: 95, dur: 0.14, peak: 0.12 });
  }

  /** Enemy destroyed. */
  kill() {
    if (!this._ok()) return;
    this._noise({ dur: 0.45, peak: 0.5, filter: 'lowpass', freq: 900 });
    this._tone({ type: 'sine', f0: 110, f1: 40, dur: 0.4, peak: 0.3 });
    this._noise({ at: 0.02, dur: 0.12, peak: 0.25, filter: 'highpass', freq: 3000 });
  }

  /** Enemy breached the perimeter — big boom + alarm. */
  leak() {
    if (!this._ok()) return;
    this._noise({ dur: 0.6, peak: 0.6, filter: 'lowpass', freq: 700 });
    this._tone({ type: 'sawtooth', f0: 90, f1: 35, dur: 0.5, peak: 0.35 });
    this._tone({ type: 'square', f0: 660, dur: 0.09, peak: 0.12 });
    this._tone({ type: 'square', f0: 495, at: 0.12, dur: 0.12, peak: 0.12 });
  }

  /** New wave horn. */
  wave() {
    if (!this._ok()) return;
    this._tone({ type: 'sawtooth', f0: 98, dur: 0.22, peak: 0.14 });
    this._tone({ type: 'sawtooth', f0: 147, at: 0.16, dur: 0.3, peak: 0.14 });
  }

  /** Wave cleared fanfare. */
  clear() {
    if (!this._ok()) return;
    this._tone({ type: 'triangle', f0: 392, dur: 0.12, peak: 0.16 });
    this._tone({ type: 'triangle', f0: 523, at: 0.12, dur: 0.18, peak: 0.16 });
  }

  /** UI button blip. */
  ui() {
    if (!this._ok()) return;
    this._tone({ type: 'square', f0: 720, dur: 0.05, peak: 0.07 });
  }

  /** Score logged. */
  save() {
    if (!this._ok()) return;
    this._tone({ type: 'triangle', f0: 523, dur: 0.1, peak: 0.15 });
    this._tone({ type: 'triangle', f0: 784, at: 0.1, dur: 0.16, peak: 0.15 });
  }

  /** Mission failed. */
  over() {
    if (!this._ok()) return;
    [392, 311, 247, 165].forEach((f, i) =>
      this._tone({ type: 'sawtooth', f0: f, dur: 0.4, at: i * 0.28, peak: 0.14 }));
    this._noise({ at: 1.1, dur: 0.8, peak: 0.2, filter: 'lowpass', freq: 300 });
  }
}
