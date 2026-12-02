// =====================================================================
//  sound.js: the 4-channel sound chip
// ---------------------------------------------------------------------
//  Channel 0 & 1: PULSE waves (square-ish; "duty" changes the tone)
//  Channel 2:     WAVE: plays a custom 32-step waveform (great for bass)
//  Channel 3:     NOISE: random static from a shift register (drums, explosions)
//
//  Each channel plays one note at a time, just like the real chips. We use the
//  Web Audio API: an oscillator per note, fed through a gain (volume) node.
// =====================================================================

import { CHANNELS } from './specs.js';

const NOTE_OFFSETS = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const DUTIES = [0.125, 0.25, 0.5, 0.75];

/** "C4" -> 60, "F#3" -> 54, "Bb5" -> 82. Numbers are treated as MIDI note numbers. */
export function noteToMidi(note) {
  if (typeof note === 'number') return note;
  const m = /^([A-Ga-g])([#b]?)(-?\d)$/.exec(String(note).trim());
  if (!m) throw new Error(`Bad note "${note}" (try "C4", "F#3" or "Bb5")`);
  const accidental = m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0;
  return (parseInt(m[3], 10) + 1) * 12 + NOTE_OFFSETS[m[1].toUpperCase()] + accidental;
}

export const midiToFreq = (m) => 440 * 2 ** ((m - 69) / 12);

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

export class Sound {
  constructor() {
    this.ctx = null;
    // Default wave channel shape: a triangle, 32 steps of 0-15 (4-bit, like the real thing).
    this.waveSamples = Array.from({ length: 32 }, (_, i) => (i < 16 ? i : 31 - i));
    this.volume = 0.5;
  }

  /** Browsers only allow audio after a click/keypress, so this is called from the RUN button. */
  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return true;
    }
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!AC) return false;
    const ctx = (this.ctx = new AC());
    this.master = ctx.createGain();
    this.master.gain.value = this.volume * 0.5;
    this.master.connect(ctx.destination);
    this.channels = Array.from({ length: CHANNELS }, () => {
      const bus = ctx.createGain();
      bus.connect(this.master);
      return { bus, nodes: new Set(), timer: null };
    });
    // Pulse waves: 64 samples high for `duty` of the cycle, low for the rest.
    this.pulseWaves = DUTIES.map((d) => this._periodicWave(Array.from({ length: 64 }, (_, i) => (i / 64 < d ? 1 : -1))));
    this._rebuildWaveTable();
    this.noiseBuffer = this._makeNoise();
    return true;
  }

  setVolume(v) {
    this.volume = clamp(v, 0, 1);
    if (this.master) this.master.gain.value = this.volume * 0.5;
  }

  // Turn one cycle of samples into a PeriodicWave with a discrete Fourier transform.
  // Every repeating sound is a sum of sine waves; this finds which ones.
  _periodicWave(samples) {
    const N = samples.length, half = N / 2;
    const real = new Float32Array(half), imag = new Float32Array(half);
    for (let k = 1; k < half; k++) {
      let re = 0, im = 0;
      for (let n = 0; n < N; n++) {
        const a = (2 * Math.PI * k * n) / N;
        re += samples[n] * Math.cos(a);
        im += samples[n] * Math.sin(a);
      }
      real[k] = (2 * re) / N;
      imag[k] = (2 * im) / N;
    }
    return this.ctx.createPeriodicWave(real, imag);
  }

  _rebuildWaveTable() {
    this.waveTable = this._periodicWave(this.waveSamples.map((s) => s / 7.5 - 1));
  }

  // Noise from a 15-bit linear feedback shift register, the same trick the hardware used.
  _makeNoise() {
    const len = this.ctx.sampleRate;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    let lfsr = 0x7fff, v = 1;
    for (let i = 0; i < len; i++) {
      if (i % 4 === 0) {
        const bit = (lfsr ^ (lfsr >> 1)) & 1;
        lfsr = (lfsr >> 1) | (bit << 14);
        v = lfsr & 1 ? 1 : -1;
      }
      data[i] = v * 0.7;
    }
    return buf;
  }

  // Schedule one note on a channel at audio-clock time t0.
  _voice(ch, midi, t0, dur, vol, opts = {}) {
    const ctx = this.ctx, chan = this.channels[ch];
    const freq = midiToFreq(midi);
    dur = Math.max(0.02, dur);
    let src;
    if (ch === 3) {
      src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      src.loop = true;
      const rate = clamp(freq / 1046, 0.05, 8);
      src.playbackRate.setValueAtTime(rate, t0);
      if (opts.slide) src.playbackRate.exponentialRampToValueAtTime(clamp(rate * 2 ** (opts.slide / 12), 0.01, 16), t0 + dur);
    } else {
      src = ctx.createOscillator();
      src.setPeriodicWave(ch === 2 ? this.waveTable : this.pulseWaves[(opts.duty ?? 2) & 3]);
      src.frequency.setValueAtTime(freq, t0);
      if (opts.slide) src.frequency.exponentialRampToValueAtTime(freq * 2 ** (opts.slide / 12), t0 + dur);
    }
    // Volume envelope. 16 volume steps (4-bit), like the real chip.
    const v = Math.round(clamp(vol, 0, 1) * 15) / 15;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(v, t0 + 0.004);
    if (!opts.decay) g.gain.setValueAtTime(v, t0 + dur - 0.01);
    g.gain.linearRampToValueAtTime(0, t0 + dur);

    src.connect(g);
    g.connect(chan.bus);
    src.start(t0);
    src.stop(t0 + dur + 0.02);
    chan.nodes.add(src);
    src.onended = () => { chan.nodes.delete(src); g.disconnect(); };
  }

  /** Play a single note now. sound(ch, note, seconds, volume, { duty, slide, decay }) */
  sound(ch, note, dur = 0.2, vol = 0.5, opts = {}) {
    if (!this.ctx) return;
    ch = clamp(ch | 0, 0, CHANNELS - 1);
    const midi = noteToMidi(note);
    this.quiet(ch);
    this._voice(ch, midi, this.ctx.currentTime, dur, vol, opts);
  }

  /**
   * Play a sequence like "C4 E4 G4 - . C5" on one channel.
   *   note = play it, "-" = hold the previous note one step longer, "." = rest
   * opts: { bpm = 120, vol = 0.5, loop = false, duty, decay }. Each step is an 8th note.
   */
  play(ch, seq, opts = {}) {
    if (!this.ctx) return;
    ch = clamp(ch | 0, 0, CHANNELS - 1);
    const { bpm = 120, vol = 0.5, loop = false, duty, decay } = opts;
    const step = 60 / bpm / 2;
    const tokens = String(seq).trim().split(/\s+/).filter(Boolean);
    const events = [];
    let last = null;
    tokens.forEach((tok, i) => {
      if (tok === '-') { if (last) last.len++; }
      else if (tok === '.') last = null;
      else { last = { midi: noteToMidi(tok), start: i, len: 1 }; events.push(last); }
    });
    const total = tokens.length * step;
    this.quiet(ch);
    if (!tokens.length) return;
    const chan = this.channels[ch];
    const schedule = (t0) => {
      for (const e of events) this._voice(ch, e.midi, t0 + e.start * step, e.len * step - 0.01, vol, { duty, decay });
      if (loop) {
        // Wake up shortly before this loop ends and schedule the next one on the audio clock.
        const wait = (t0 + total - this.ctx.currentTime - 0.2) * 1000;
        chan.timer = setTimeout(() => schedule(t0 + total), Math.max(0, wait));
      }
    };
    schedule(this.ctx.currentTime + 0.02);
  }

  /** Stop a channel, or all channels if none given. */
  quiet(ch) {
    if (!this.ctx) return;
    const list = ch === undefined ? this.channels : [this.channels[clamp(ch | 0, 0, CHANNELS - 1)]];
    for (const chan of list) {
      clearTimeout(chan.timer);
      chan.timer = null;
      for (const n of chan.nodes) { try { n.stop(); } catch { /* already stopped */ } }
      chan.nodes.clear();
    }
  }

  /** Set the wave channel's shape: 32 numbers from 0 to 15. */
  wave(samples) {
    if (!Array.isArray(samples) || samples.length !== 32) throw new Error('wave() needs an array of 32 numbers (0-15)');
    this.waveSamples = samples.map((s) => clamp(Math.round(s), 0, 15));
    if (this.ctx) this._rebuildWaveTable();
  }
}
