// =====================================================================
//  music-editor.js: a tracker for the 4-channel sound chip
// ---------------------------------------------------------------------
//  Trackers were how most 8/16-bit music was written: a grid where time
//  runs downward, one column per channel. Each row is a 16th note.
//  A SONG is a list of PATTERNS played in order (the "order list").
//
//  Keyboard (when the MUSIC tab is open):
//    Z S X D C V G B H N J M   = notes C..B (lower octave)
//    Q 2 W 3 E R 5 T 6 Y 7 U I = notes C..C (upper octave)
//    1 = note off · Delete/Backspace = clear · [ ] = octave down/up
//    arrows move · Tab = next channel · Space = play/stop pattern
// =====================================================================

import {
  CHANNELS, PATTERN_COUNT, PATTERN_ROWS, SONG_COUNT, NOTE_OFF, FX_NAMES, cellIndex, DEFAULT_WAVE,
} from '../console/specs.js';
import { noteToMidi } from '../console/sound.js';

const NOTE_NAMES = ['C-', 'C#', 'D-', 'D#', 'E-', 'F-', 'F#', 'G-', 'G#', 'A-', 'A#', 'B-'];
const CHANNEL_NAMES = ['PULSE 1', 'PULSE 2', 'WAVE', 'NOISE'];
const FIELDS = ['note', 'duty', 'vol', 'fx'];
const PIANO = {
  KeyZ: 0, KeyS: 1, KeyX: 2, KeyD: 3, KeyC: 4, KeyV: 5, KeyG: 6, KeyB: 7, KeyH: 8, KeyN: 9, KeyJ: 10, KeyM: 11, Comma: 12,
  KeyQ: 12, Digit2: 13, KeyW: 14, Digit3: 15, KeyE: 16, KeyR: 17, Digit5: 18, KeyT: 19, Digit6: 20, KeyY: 21, Digit7: 22, KeyU: 23, KeyI: 24,
};
const WAVE_PRESETS = {
  TRI: DEFAULT_WAVE,
  SAW: Array.from({ length: 32 }, (_, i) => Math.floor(i / 2)),
  SQR: Array.from({ length: 32 }, (_, i) => (i < 16 ? 15 : 0)),
  SINE: Array.from({ length: 32 }, (_, i) => Math.round(7.5 + 7.5 * Math.sin((i / 32) * Math.PI * 2))),
};

const noteName = (n) => (n === 0 ? '···' : n === NOTE_OFF ? 'OFF' : NOTE_NAMES[n % 12] + (Math.floor(n / 12) - 1));

export class MusicEditor {
  constructor(store, root, sound) {
    this.store = store;
    this.root = root;
    this.sound = sound;
    this.songIndex = 0;
    this.orderPos = 0;
    this.row = 0;
    this.ch = 0;
    this.field = 0;
    this.octave = 4;
    this.duty = 2;
    this.vol = 12;
    this.step = 1;
    this.playRow = -1;
    this.clip = null;
    this.undoStack = [];
    this.build();
    store.on((kind) => {
      if (kind === 'load') { this.songIndex = 0; this.orderPos = 0; this.row = 0; this.undoStack = []; this.stop(); }
    });
  }

  get cart() { return this.store.cart; }
  get song() { return this.cart.songs[this.songIndex]; }
  get pattern() { return this.song.order[this.orderPos]; }

  // ---------- UI construction ----------

  build() {
    this.root.innerHTML = `
      <div class="music-main">
        <div class="music-bar">
          <span class="music-label">SONG</span>
          <button class="pixel-btn small" data-act="song-prev">&lt;</button>
          <span class="music-value" data-out="song"></span>
          <button class="pixel-btn small" data-act="song-next">&gt;</button>
          <span class="music-label">BPM</span>
          <input type="number" class="music-input" data-in="bpm" min="40" max="300" step="5">
          <label class="music-check"><input type="checkbox" data-in="loop"> LOOP</label>
          <span class="music-spacer"></span>
          <button class="pixel-btn small run" data-act="play-song" title="Play the whole song (Enter)">▶ SONG</button>
          <button class="pixel-btn small" data-act="play-pattern" title="Loop this pattern (Space)">▶ PATTERN</button>
          <button class="pixel-btn small" data-act="stop" title="Stop">■</button>
        </div>
        <div class="music-bar">
          <span class="music-label">ORDER</span>
          <div class="order-list" data-out="order"></div>
          <button class="pixel-btn small" data-act="order-add" title="Add a new pattern after this one">+</button>
          <button class="pixel-btn small" data-act="order-dup" title="Repeat this pattern again">DUP</button>
          <button class="pixel-btn small" data-act="order-del" title="Remove from the order list">−</button>
          <span class="music-label">PATTERN</span>
          <button class="pixel-btn small" data-act="pat-prev">&lt;</button>
          <span class="music-value" data-out="pattern"></span>
          <button class="pixel-btn small" data-act="pat-next">&gt;</button>
        </div>
        <div class="pattern-grid" data-out="grid" tabindex="0"></div>
      </div>
      <div class="music-side">
        <div class="panel-title">INPUT</div>
        <div class="music-bar">
          <span class="music-label">OCT</span>
          <button class="pixel-btn small" data-act="oct-down">-</button><span class="music-value" data-out="octave"></span><button class="pixel-btn small" data-act="oct-up">+</button>
        </div>
        <div class="music-bar">
          <span class="music-label">DUTY</span>
          <div class="seg" data-out="duty"></div>
        </div>
        <div class="music-bar">
          <span class="music-label">VOL</span>
          <input type="range" min="0" max="15" data-in="vol" class="music-range"><span class="music-value" data-out="vol"></span>
        </div>
        <div class="music-bar">
          <span class="music-label">STEP</span>
          <input type="number" class="music-input" data-in="step" min="0" max="16">
        </div>
        <div class="panel-title">WAVE CHANNEL SHAPE</div>
        <canvas class="wave-canvas framed pixelated" width="256" height="128" data-out="wave"></canvas>
        <div class="music-bar">${Object.keys(WAVE_PRESETS).map((k) => `<button class="pixel-btn small" data-wave="${k}">${k}</button>`).join('')}</div>
        <div class="panel-title">KEYS</div>
        <div class="hint music-help">
          <b>Z S X D C V G B H N J M</b> notes (lower octave)<br>
          <b>Q 2 W 3 E R 5 T 6 Y 7 U</b> notes (upper octave)<br>
          <b>1</b> note off · <b>Del</b> clear · <b>[ ]</b> octave<br>
          <b>arrows</b> move · <b>Tab</b> next channel<br>
          <b>Space</b> play pattern · <b>Enter</b> play song<br>
          <b>Ctrl+C / V</b> copy / paste pattern · <b>Ctrl+Z</b> undo<br>
          In a column: <b>duty</b> 0-3 · <b>vol</b> 0-F<br>
          <b>fx</b>: 1 U slide up · 2 D slide down · 3 F fade · 4 S short<br><br>
          In your game: <code>music(${'0'})</code> plays song 0, <code>music()</code> stops.
        </div>
      </div>`;

    this.$ = (sel) => this.root.querySelector(sel);
    this.out = Object.fromEntries([...this.root.querySelectorAll('[data-out]')].map((el) => [el.dataset.out, el]));
    this.inp = Object.fromEntries([...this.root.querySelectorAll('[data-in]')].map((el) => [el.dataset.in, el]));

    // duty selector buttons
    this.dutyEls = ['12%', '25%', '50%', '75%'].map((label, i) => {
      const b = document.createElement('button');
      b.className = 'pixel-btn small';
      b.textContent = label;
      b.addEventListener('click', () => { this.duty = i; this.render(); });
      this.out.duty.append(b);
      return b;
    });

    this.root.addEventListener('click', (e) => {
      const act = e.target.closest('[data-act]')?.dataset.act;
      if (act) this.action(act);
      const wave = e.target.closest('[data-wave]')?.dataset.wave;
      if (wave) this.setWave(WAVE_PRESETS[wave].slice());
    });
    this.inp.bpm.addEventListener('change', () => {
      this.song.bpm = Math.min(300, Math.max(40, +this.inp.bpm.value || 120));
      this.changed();
    });
    this.inp.loop.addEventListener('change', () => { this.song.loop = this.inp.loop.checked; this.changed(); });
    this.inp.vol.addEventListener('input', () => { this.vol = +this.inp.vol.value; this.render(); });
    this.inp.step.addEventListener('change', () => { this.step = Math.min(16, Math.max(0, +this.inp.step.value | 0)); });

    // clicking a cell moves the cursor there
    this.out.grid.addEventListener('pointerdown', (e) => {
      const cell = e.target.closest('[data-row]');
      if (!cell) return;
      this.row = +cell.dataset.row;
      this.ch = +cell.dataset.ch;
      this.field = +cell.dataset.field;
      this.render();
    });

    // drawing the wave shape
    const wc = this.out.wave;
    const paintWave = (e) => {
      const r = wc.getBoundingClientRect();
      const i = Math.floor(((e.clientX - r.left) / r.width) * 32);
      const v = 15 - Math.floor(((e.clientY - r.top) / r.height) * 16);
      if (i < 0 || i > 31) return;
      this.cart.waveform[i] = Math.max(0, Math.min(15, v));
      this.sound.wave(this.cart.waveform);
      this.renderWave();
    };
    wc.addEventListener('pointerdown', (e) => { wc.setPointerCapture(e.pointerId); this.wavePainting = true; paintWave(e); });
    wc.addEventListener('pointermove', (e) => { if (this.wavePainting) paintWave(e); });
    wc.addEventListener('pointerup', () => {
      this.wavePainting = false;
      this.changed();
      this.preview(2, noteToMidi('C4'));
    });
  }

  // ---------- editing ----------

  changed() {
    this.store.changed('music');
    this.render();
  }

  snapshot() {
    this.undoStack.push({ patterns: this.cart.patterns.slice(), songs: JSON.stringify(this.cart.songs) });
    if (this.undoStack.length > 100) this.undoStack.shift();
  }

  undo() {
    const s = this.undoStack.pop();
    if (!s) return;
    this.cart.patterns.set(s.patterns);
    this.cart.songs = JSON.parse(s.songs);
    this.orderPos = Math.min(this.orderPos, this.song.order.length - 1);
    this.changed();
  }

  cell(row = this.row, ch = this.ch) { return cellIndex(this.pattern, ch, row); }

  setWave(samples) {
    this.cart.waveform = samples;
    this.sound.wave(samples);
    this.changed();
    this.preview(2, noteToMidi('C4'));
  }

  preview(ch, midi, duty = this.duty, vol = this.vol) {
    if (!this.sound.init()) return;
    this.sound.wave(this.cart.waveform);
    this.sound.sound(ch, midi, ch === 3 ? 0.15 : 0.3, vol / 15, { duty, decay: ch === 3 });
  }

  advance() {
    this.row = (this.row + this.step) % PATTERN_ROWS;
  }

  enterNote(midi) {
    this.snapshot();
    const i = this.cell();
    const p = this.cart.patterns;
    p[i] = midi;
    p[i + 1] = this.duty;
    p[i + 2] = this.vol;
    if (this.ch !== 3 || midi !== NOTE_OFF) this.preview(this.ch, midi);
    this.advance();
    this.changed();
  }

  setField(value) {
    const i = this.cell();
    const p = this.cart.patterns;
    if (p[i] <= NOTE_OFF) return; // only notes have duty/vol/fx
    this.snapshot();
    p[i + this.field] = value;
    this.advance();
    this.changed();
  }

  clearCell() {
    this.snapshot();
    const i = this.cell();
    for (let k = 0; k < 4; k++) this.cart.patterns[i + k] = 0;
    this.advance();
    this.changed();
  }

  action(act) {
    const song = this.song;
    switch (act) {
      case 'song-prev': this.songIndex = (this.songIndex + SONG_COUNT - 1) % SONG_COUNT; this.orderPos = 0; break;
      case 'song-next': this.songIndex = (this.songIndex + 1) % SONG_COUNT; this.orderPos = 0; break;
      case 'pat-prev': this.snapshot(); song.order[this.orderPos] = (this.pattern + PATTERN_COUNT - 1) % PATTERN_COUNT; this.store.changed('music'); break;
      case 'pat-next': this.snapshot(); song.order[this.orderPos] = (this.pattern + 1) % PATTERN_COUNT; this.store.changed('music'); break;
      case 'order-add': {
        if (song.order.length >= 64) break;
        this.snapshot();
        // the first pattern number not used by any song yet
        const used = new Set(this.cart.songs.flatMap((s) => s.order));
        let fresh = 0;
        while (used.has(fresh) && fresh < PATTERN_COUNT - 1) fresh++;
        song.order.splice(this.orderPos + 1, 0, fresh);
        this.orderPos++;
        this.store.changed('music');
        break;
      }
      case 'order-dup':
        if (song.order.length >= 64) break;
        this.snapshot();
        song.order.splice(this.orderPos + 1, 0, this.pattern);
        this.orderPos++;
        this.store.changed('music');
        break;
      case 'order-del':
        if (song.order.length <= 1) break;
        this.snapshot();
        song.order.splice(this.orderPos, 1);
        this.orderPos = Math.min(this.orderPos, song.order.length - 1);
        this.store.changed('music');
        break;
      case 'play-song': this.playSong(); break;
      case 'play-pattern': this.playPattern(); break;
      case 'stop': this.stop(); break;
      case 'oct-down': this.octave = Math.max(0, this.octave - 1); break;
      case 'oct-up': this.octave = Math.min(8, this.octave + 1); break;
      default: {
        const m = /^order-(\d+)$/.exec(act);
        if (m) this.orderPos = +m[1];
      }
    }
    this.render();
  }

  // ---------- playback ----------

  playSong() {
    if (!this.sound.init()) return;
    this.sound.wave(this.cart.waveform);
    this.playing = 'song';
    this.sound.playMusic(this.song, this.cart.patterns, (orderIdx, row) => {
      if (orderIdx < 0) { this.playing = null; this.playRow = -1; this.render(); return; }
      this.orderPos = orderIdx;
      this.playRow = row;
      this.render();
    });
  }

  playPattern() {
    if (!this.sound.init()) return;
    this.sound.wave(this.cart.waveform);
    this.playing = 'pattern';
    const single = { bpm: this.song.bpm, loop: true, order: [this.pattern] };
    this.sound.playMusic(single, this.cart.patterns, (orderIdx, row) => {
      if (orderIdx < 0) { this.playing = null; this.playRow = -1; this.render(); return; }
      this.playRow = row;
      this.render();
    });
  }

  stop() {
    this.sound.stopMusic?.();
    this.playing = null;
    this.playRow = -1;
  }

  // ---------- keyboard ----------

  onKey(e) {
    const mod = e.ctrlKey || e.metaKey;
    if (mod) {
      const k = e.key.toLowerCase();
      if (k === 'z') { e.preventDefault(); this.undo(); }
      if (k === 'c') { this.clip = this.cart.patterns.slice(cellIndex(this.pattern, 0, 0), cellIndex(this.pattern + 1, 0, 0)); }
      if (k === 'v' && this.clip) { this.snapshot(); this.cart.patterns.set(this.clip, cellIndex(this.pattern, 0, 0)); this.changed(); }
      return;
    }
    const field = FIELDS[this.field];
    let handled = true;
    switch (e.code) {
      case 'ArrowUp': this.row = (this.row + PATTERN_ROWS - 1) % PATTERN_ROWS; break;
      case 'ArrowDown': this.row = (this.row + 1) % PATTERN_ROWS; break;
      case 'PageUp': this.row = Math.max(0, this.row - 8); break;
      case 'PageDown': this.row = Math.min(PATTERN_ROWS - 1, this.row + 8); break;
      case 'ArrowLeft':
        if (this.field > 0) this.field--;
        else { this.ch = (this.ch + CHANNELS - 1) % CHANNELS; this.field = FIELDS.length - 1; }
        break;
      case 'ArrowRight':
        if (this.field < FIELDS.length - 1) this.field++;
        else { this.ch = (this.ch + 1) % CHANNELS; this.field = 0; }
        break;
      case 'Tab': this.ch = (this.ch + (e.shiftKey ? CHANNELS - 1 : 1)) % CHANNELS; this.field = 0; break;
      case 'Space': if (this.playing) this.stop(); else this.playPattern(); break;
      case 'Enter': if (this.playing) this.stop(); else this.playSong(); break;
      case 'BracketLeft': this.octave = Math.max(0, this.octave - 1); break;
      case 'BracketRight': this.octave = Math.min(8, this.octave + 1); break;
      case 'Delete': case 'Backspace': this.clearCell(); return e.preventDefault();
      default: handled = false;
    }
    if (handled) { e.preventDefault(); this.render(); return; }

    if (field === 'note') {
      if (e.code === 'Digit1') { e.preventDefault(); this.enterNote(NOTE_OFF); return; }
      if (e.code in PIANO) {
        e.preventDefault();
        const midi = Math.min(119, (this.octave + 1) * 12 + PIANO[e.code]);
        this.enterNote(midi);
      }
      return;
    }
    const hex = parseInt(e.key, 16);
    if (Number.isNaN(hex) || e.key.length !== 1) return;
    e.preventDefault();
    if (field === 'duty' && hex <= 3) this.setField(hex);
    if (field === 'vol') this.setField(hex);
    if (field === 'fx' && hex < FX_NAMES.length) this.setField(hex);
  }

  // ---------- drawing ----------

  render() {
    const song = this.song;
    this.out.song.textContent = String(this.songIndex);
    this.out.pattern.textContent = String(this.pattern).padStart(2, '0');
    this.out.octave.textContent = String(this.octave);
    this.out.vol.textContent = this.vol.toString(16).toUpperCase();
    if (document.activeElement !== this.inp.bpm) this.inp.bpm.value = song.bpm;
    this.inp.loop.checked = song.loop;
    this.inp.vol.value = this.vol;
    this.inp.step.value = this.step;
    this.dutyEls.forEach((b, i) => b.classList.toggle('active', i === this.duty));

    this.out.order.innerHTML = song.order
      .map((p, i) => `<button class="order-slot${i === this.orderPos ? ' active' : ''}" data-act="order-${i}">${String(p).padStart(2, '0')}</button>`)
      .join('');

    const pat = this.cart.patterns;
    let html = `<div class="pg-row pg-head"><span class="pg-num"></span>${CHANNEL_NAMES.map((n, c) => `<span class="pg-ch${c === this.ch ? ' cur' : ''}">${n}</span>`).join('')}</div>`;
    for (let r = 0; r < PATTERN_ROWS; r++) {
      const cls = ['pg-row'];
      if (r % 4 === 0) cls.push('beat');
      if (r === this.row) cls.push('cursor-row');
      if (r === this.playRow) cls.push('play-row');
      html += `<div class="${cls.join(' ')}"><span class="pg-num">${String(r).padStart(2, '0')}</span>`;
      for (let c = 0; c < CHANNELS; c++) {
        const i = cellIndex(this.pattern, c, r);
        const note = pat[i];
        const has = note > NOTE_OFF;
        const vals = [
          noteName(note),
          has && c < 2 ? String(pat[i + 1]) : '·',
          has ? pat[i + 2].toString(16).toUpperCase() : '·',
          has ? FX_NAMES[pat[i + 3]] ?? '-' : '·',
        ];
        html += '<span class="pg-cell">';
        vals.forEach((v, f) => {
          const cur = r === this.row && c === this.ch && f === this.field ? ' cur' : '';
          html += `<span class="pg-f pg-${FIELDS[f]}${cur}${note === 0 ? ' empty' : ''}" data-row="${r}" data-ch="${c}" data-field="${f}">${v}</span>`;
        });
        html += '</span>';
      }
      html += '</div>';
    }
    this.out.grid.innerHTML = html;
    // keep the cursor row (or the playing row) in view
    const target = this.out.grid.children[(this.playRow >= 0 ? this.playRow : this.row) + 1];
    target?.scrollIntoView({ block: 'nearest' });
    this.renderWave();
  }

  renderWave() {
    const ctx = this.out.wave.getContext('2d');
    const w = this.out.wave.width / 32, h = this.out.wave.height / 16;
    const css = getComputedStyle(document.documentElement);
    ctx.fillStyle = css.getPropertyValue('--code-bg') || '#0f0d17';
    ctx.fillRect(0, 0, this.out.wave.width, this.out.wave.height);
    ctx.fillStyle = 'rgba(128,128,160,0.15)';
    ctx.fillRect(0, 7.5 * h, this.out.wave.width, 1);
    ctx.fillStyle = css.getPropertyValue('--accent') || '#f7c23a';
    this.cart.waveform.forEach((v, i) => ctx.fillRect(i * w + 1, (15 - v) * h, w - 2, h));
  }
}
