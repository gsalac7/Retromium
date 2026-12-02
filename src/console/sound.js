// =====================================================================
//  sound.js: the 4-channel sound chip
// ---------------------------------------------------------------------
//  Channel 0 & 1: PULSE waves (square-ish; "duty" changes the tone)
//  Channel 2:     WAVE: plays a custom 32-step waveform (great for bass)
//  Channel 3:     NOISE: random static from a shift register (drums, explosions)
//
//  Each channel plays one note at a time, just like the real chips. We use the
//  Web Audio API: an oscillator per note, fed through a gain (volume) node.
//
//  Sound effects and music share the channels. When a game plays a sound
//  effect, the music on that channel is muted ("ducked") until the effect
//  ends, then comes back: the same trick handheld games used.
// =====================================================================

import { CHANNELS, PATTERN_ROWS, ROWS_PER_BEAT, NOTE_OFF, DEFAULT_WAVE, cellIndex, SFX_BASE_NOTE } from './specs.js';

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
    // Wave channel shape: 32 steps of 0-15 (4-bit, like the real thing).
    this.waveSamples = DEFAULT_WAVE.slice();
    this.song = null; // the music sequencer's state while a song plays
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
      const bus = ctx.createGain();        // sound effects
      bus.connect(this.master);
      const musicBus = ctx.createGain();   // music (muted while an effect plays)
      const mix = ctx.createGain();        // the music editor's mute/solo
      musicBus.connect(mix);
      mix.connect(this.master);
      return { bus, musicBus, mix, nodes: new Set(), musicNodes: new Set(), timer: null };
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

    const set = opts.music ? chan.musicNodes : chan.nodes;
    src.connect(g);
    g.connect(opts.music ? chan.musicBus : chan.bus);
    src.start(t0);
    src.stop(t0 + dur + 0.02);
    set.add(src);
    src.onended = () => { set.delete(src); g.disconnect(); };
  }

  // Mute the music on one channel from now until `until` (or until quiet(ch) if Infinity).
  _duck(ch, until) {
    const g = this.channels[ch].musicBus.gain, now = this.ctx.currentTime;
    g.cancelScheduledValues(now);
    g.setValueAtTime(0, now);
    if (Number.isFinite(until)) g.setValueAtTime(1, until);
  }

  _unduck(ch) {
    const g = this.channels[ch].musicBus.gain, now = this.ctx.currentTime;
    g.cancelScheduledValues(now);
    g.setValueAtTime(1, now);
  }

  /** Play a single note now. sound(ch, note, seconds, volume, { duty, slide, decay }) */
  sound(ch, note, dur = 0.2, vol = 0.5, opts = {}) {
    if (!this.ctx) return;
    ch = clamp(ch | 0, 0, CHANNELS - 1);
    const midi = noteToMidi(note);
    this.quiet(ch);
    const now = this.ctx.currentTime;
    this._voice(ch, midi, now, dur, vol, opts);
    this._duck(ch, now + Math.max(0.02, dur) + 0.02);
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
    const t0 = this.ctx.currentTime + 0.02;
    this._duck(ch, loop ? Infinity : t0 + total);
    schedule(t0);
  }

  /** Stop a channel, or all channels (and the music) if none given. */
  quiet(ch) {
    if (!this.ctx) return;
    if (ch === undefined) this.stopMusic();
    const list = ch === undefined ? this.channels : [this.channels[clamp(ch | 0, 0, CHANNELS - 1)]];
    for (const chan of list) {
      clearTimeout(chan.timer);
      chan.timer = null;
      for (const n of chan.nodes) { try { n.stop(); } catch { /* already stopped */ } }
      chan.nodes.clear();
    }
    for (let c = 0; c < CHANNELS; c++) if (ch === undefined || c === clamp(ch | 0, 0, CHANNELS - 1)) this._unduck(c);
  }

  // =====================================================================
  //  MUSIC SEQUENCER
  //  A song is a list of patterns played in order. We turn it into a
  //  "timeline" of note events, then a scheduler wakes up every 25ms and
  //  books every note due in the next 0.2s on the audio clock. JavaScript
  //  timers are jittery, the audio clock is not, so the music stays tight.
  // =====================================================================

  /** Turn a song into per-step note events: eventsAt[step] = [{ ch, midi, len, duty, vol, fx }]. */
  static timeline(song, patterns) {
    const steps = song.order.length * PATTERN_ROWS;
    const eventsAt = Array.from({ length: steps }, () => []);
    for (let ch = 0; ch < CHANNELS; ch++) {
      let last = null;
      for (let s = 0; s < steps; s++) {
        const i = cellIndex(song.order[Math.floor(s / PATTERN_ROWS)], ch, s % PATTERN_ROWS);
        const note = patterns[i];
        if (note === 0) continue;               // empty: the previous note keeps sounding
        if (last) last.len = s - last.start;
        if (note === NOTE_OFF) { last = null; continue; }
        last = { ch, start: s, len: 1, midi: note, duty: patterns[i + 1], vol: patterns[i + 2], fx: patterns[i + 3] };
        eventsAt[s].push(last);
      }
      if (last) last.len = steps - last.start;  // the last note rings to the end
    }
    return { steps, eventsAt };
  }

  /**
   * Play a song: { bpm, loop, order: [pattern numbers] }.
   * onStep(orderIndex, row) is called as each row plays (for the editor's playhead).
   */
  playMusic(song, patterns, onStep = null) {
    this.stopMusic();
    if (!this.ctx || !song || !song.order.length) return;
    const { steps, eventsAt } = Sound.timeline(song, patterns);
    const stepDur = 60 / (song.bpm || 120) / ROWS_PER_BEAT;
    const m = (this.song = { cursor: 0, start: this.ctx.currentTime + 0.06, timers: new Set(), interval: null, onStep });
    const tick = () => {
      const ahead = this.ctx.currentTime + 0.2;
      for (;;) {
        const t = m.start + m.cursor * stepDur;
        if (t > ahead) break;
        if (!song.loop && m.cursor >= steps) {
          clearInterval(m.interval);
          const done = setTimeout(() => { if (this.song === m) this.stopMusic(); }, (t - this.ctx.currentTime) * 1000);
          m.timers.add(done);
          break;
        }
        const s = m.cursor % steps;
        for (const e of eventsAt[s]) {
          let dur = e.len * stepDur - 0.005;
          if (e.fx === 4) dur = Math.min(dur, stepDur * 0.5);   // short
          const slide = e.fx === 1 ? 12 : e.fx === 2 ? -12 : 0;
          this._voice(e.ch, e.midi, t, dur, e.vol / 15, { duty: e.duty, slide, decay: e.fx === 3, music: true });
        }
        if (onStep) {
          const id = setTimeout(() => { m.timers.delete(id); if (this.song === m) onStep(Math.floor(s / PATTERN_ROWS), s % PATTERN_ROWS); },
            Math.max(0, (t - this.ctx.currentTime) * 1000));
          m.timers.add(id);
        }
        m.cursor++;
      }
    };
    m.interval = setInterval(tick, 25);
    tick();
  }

  get musicPlaying() { return !!this.song; }

  /** The music editor's mixer: 1 = normal, 0 = muted. Only affects music, not sound effects. */
  setMusicMix(ch, gain) {
    if (!this.ctx) return;
    this.channels[ch].mix.gain.setValueAtTime(gain, this.ctx.currentTime);
  }

  stopMusic() {
    const m = this.song;
    if (!m) return;
    this.song = null;
    clearInterval(m.interval);
    for (const id of m.timers) clearTimeout(id);
    for (const chan of this.channels) {
      for (const n of chan.musicNodes) { try { n.stop(); } catch { /* already stopped */ } }
      chan.musicNodes.clear();
    }
    m.onStep?.(-1, -1);
  }

  // =====================================================================
  //  SOUND EFFECTS (made in the SFX tab)
  //  One oscillator plays the whole effect. At every step we change its
  //  pitch and volume on the audio clock, exactly on time.
  // =====================================================================

  /** Which channel an effect plays on if the game doesn't say. */
  static sfxChannel(fx) {
    return fx.inst === 5 ? 3 : fx.inst === 4 ? 2 : 1;
  }

  /** Play a sound effect: { speed, inst, len, pitch[], vol[] }. Returns its length in seconds. */
  playSfx(fx, ch) {
    if (!this.ctx || !fx) return 0;
    ch = clamp((ch ?? -1) < 0 ? Sound.sfxChannel(fx) : ch | 0, 0, CHANNELS - 1);
    const ctx = this.ctx, chan = this.channels[ch];
    const len = clamp(fx.len | 0, 1, fx.pitch.length);
    const dt = Math.max(1, fx.speed) / 60;               // seconds per step
    const t0 = ctx.currentTime + 0.005, end = t0 + len * dt;
    this.quiet(ch);

    let src, setPitch;
    if (fx.inst === 5) {                                  // noise: pitch = how fast we read the noise
      src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      src.loop = true;
      setPitch = (midi, t) => src.playbackRate.setValueAtTime(clamp(midiToFreq(midi) / 1046, 0.05, 8), t);
    } else {
      src = ctx.createOscillator();
      src.setPeriodicWave(fx.inst === 4 ? this.waveTable : this.pulseWaves[fx.inst & 3]);
      setPitch = (midi, t) => src.frequency.setValueAtTime(midiToFreq(midi), t);
    }
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t0);
    for (let i = 0; i < len; i++) {
      const t = t0 + i * dt;
      setPitch(SFX_BASE_NOTE + fx.pitch[i], t);
      g.gain.setTargetAtTime(clamp(fx.vol[i] / 15, 0, 1), t, 0.003);  // tiny smoothing: no clicks
    }
    g.gain.setTargetAtTime(0, end, 0.004);
    src.connect(g);
    g.connect(chan.bus);
    src.start(t0);
    src.stop(end + 0.05);
    chan.nodes.add(src);
    src.onended = () => { chan.nodes.delete(src); g.disconnect(); };
    this._duck(ch, end + 0.03);
    return end - t0;
  }

  /** Set the wave channel's shape: 32 numbers from 0 to 15. */
  wave(samples) {
    if (!Array.isArray(samples) || samples.length !== 32) throw new Error('wave() needs an array of 32 numbers (0-15)');
    this.waveSamples = samples.map((s) => clamp(Math.round(s), 0, 15));
    if (this.ctx) this._rebuildWaveTable();
  }
}
