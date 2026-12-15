// =====================================================================
//  music-editor.js: the MUSIC tab, laid out like a desktop DAW
// ---------------------------------------------------------------------
//  Top to bottom:
//    TRANSPORT    play / stop / cycle, tempo, position display
//    ARRANGEMENT  one lane per track (the 4 sound-chip channels), with
//                 REGIONS laid out along a bar ruler. Each region is one
//                 pattern; the song plays them left to right.
//    EDITOR       the PIANO ROLL for the selected region and track
//                 (pitch up the side, time across), plus a velocity lane.
//                 A TRACKER view (the classic grid) is one click away.
//    INSPECTOR    settings for the region, track and selected note.
//
//  How it maps onto the cart: a pattern holds 32 steps (16th notes) for
//  all 4 tracks, and a song is a list of pattern numbers. So the regions
//  in one column are the same pattern, and two regions with the same
//  number are LINKED: editing one changes both.
//
//  Each track plays one note at a time (like the real chip), so a note
//  lasts until the next note on its track, or until a note-off.
// =====================================================================

import {
  CHANNELS, PATTERN_COUNT, PATTERN_ROWS, SONG_COUNT, NOTE_OFF, FX_NAMES, cellIndex, DEFAULT_WAVE, ROWS_PER_BEAT,
} from '../console/specs.js';
import { noteToMidi } from '../console/sound.js';

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const TRACKS = [
  { name: 'PULSE 1', color: '#4fb0e8', about: 'A pulse wave: the classic chiptune lead. DUTY changes its tone from thin (12%) to hollow (50%).' },
  { name: 'PULSE 2', color: '#6cc04a', about: 'A second pulse wave, for harmony, chords played as fast arpeggios, or counter-melodies.' },
  { name: 'WAVE', color: '#f7c23a', about: 'Plays the shape drawn below, over and over. Great for bass lines. Draw your own shape!' },
  { name: 'NOISE', color: '#e8708a', about: 'Noise for drums: high notes hiss like hi-hats and snares, low notes rumble like kicks.' },
];
const FX_LABELS = ['none', 'slide up', 'slide down', 'fade out', 'short'];
const LENGTHS = [[1, '1/16'], [2, '1/8'], [4, '1/4'], [8, '1/2'], [16, '1 bar']];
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
const TRACKER_FIELDS = ['note', 'duty', 'vol', 'fx'];

// Ready-made sounds. A pulse or wave "instrument" is just a duty, volume and effect for new notes.
// Noise has drum pads instead: each one writes a drum hit at the ▼ marker.
const INSTRUMENTS = {
  pulse: [
    { name: 'LEAD', duty: 2, vol: 12, fx: 0, about: 'round and clear: melodies' },
    { name: 'PLUCK', duty: 1, vol: 13, fx: 4, about: 'short and bright: fast notes, arpeggios' },
    { name: 'SOFT', duty: 2, vol: 7, fx: 3, about: 'quiet, fading: harmony, echoes' },
    { name: 'BUZZ', duty: 0, vol: 11, fx: 0, about: 'thin and sharp: stands out' },
    { name: 'BELL', duty: 3, vol: 12, fx: 3, about: 'fades away like a chime' },
  ],
  wave: [
    { name: 'BASS', vol: 13, fx: 0, about: 'steady low notes' },
    { name: 'SLAP', vol: 15, fx: 4, about: 'short punchy bass' },
    { name: 'PAD', vol: 8, fx: 3, about: 'soft, fading background' },
    { name: 'DROP', vol: 12, fx: 2, about: 'slides down: wobbly' },
  ],
  noise: [
    { name: 'KICK', midi: 40, len: 2, vol: 15, fx: 2, about: 'low thump: beats 1 and 3' },
    { name: 'SNARE', midi: 72, len: 2, vol: 12, fx: 4, about: 'crack: beats 2 and 4' },
    { name: 'HAT', midi: 96, len: 1, vol: 6, fx: 4, about: 'tick: in between' },
    { name: 'CRASH', midi: 88, len: 8, vol: 11, fx: 3, about: 'big splash: start of a section' },
  ],
};
const instrumentsFor = (ch) => INSTRUMENTS[ch < 2 ? 'pulse' : ch === 2 ? 'wave' : 'noise'];
// A basic rock beat on the noise track, as [row, pad] (16th-note rows, 2 bars)
const BASIC_BEAT = [0, 16].flatMap((bar) => [[bar, 'KICK'], [bar + 4, 'HAT'], [bar + 6, 'HAT'], [bar + 8, 'SNARE'], [bar + 10, 'KICK'], [bar + 12, 'HAT'], [bar + 14, 'HAT'], [bar + 2, 'HAT']]);

// Piano roll and arrangement sizes (CSS pixels)
const KEYS_W = 46;          // the piano keyboard down the left of the roll
const ROW_H = 12;           // one semitone
const LOW = 24, HIGH = 108; // C1 .. C8
const REGION_PX = 4;        // arrangement: pixels per step (a region is 128px)
const RULER_H = 18, LANE_H = 34;

const isBlack = (m) => [1, 3, 6, 8, 10].includes(m % 12);
export const noteLabel = (m) => NOTE_NAMES[m % 12] + (Math.floor(m / 12) - 1);
const trackerName = (n) => (n === 0 ? '···' : n === NOTE_OFF ? 'OFF' : (NOTE_NAMES[n % 12] + '-').slice(0, 2) + (Math.floor(n / 12) - 1));

// ---------------------------------------------------------------------
//  Notes <-> pattern cells. A track's column of 32 cells becomes a list of
//  notes { row, len, midi, duty, vol, fx }, and back again.
// ---------------------------------------------------------------------

/** The notes on one track of one pattern. A note lasts until the next note, a note-off, or the end. */
export function readNotes(patterns, p, ch) {
  const out = [];
  let cur = null;
  for (let r = 0; r < PATTERN_ROWS; r++) {
    const i = cellIndex(p, ch, r), n = patterns[i];
    if (n === 0) continue;
    if (cur) { cur.len = r - cur.row; cur = null; }
    if (n === NOTE_OFF) continue;
    cur = { row: r, len: 1, midi: n, duty: patterns[i + 1], vol: patterns[i + 2], fx: patterns[i + 3] };
    out.push(cur);
  }
  if (cur) cur.len = PATTERN_ROWS - cur.row;
  return out;
}

/** Write a list of notes back into a track. Overlaps are cut short: a track plays one note at a time. */
export function writeNotes(patterns, p, ch, notes) {
  // A note-off before the first note silences a note ringing in from the previous pattern: keep it.
  let leadOff = false;
  for (let r = 0; r < PATTERN_ROWS; r++) {
    const n = patterns[cellIndex(p, ch, r)];
    if (n === NOTE_OFF) { leadOff = true; break; }
    if (n > NOTE_OFF) break;
  }
  for (let r = 0; r < PATTERN_ROWS; r++) { const i = cellIndex(p, ch, r); patterns.fill(0, i, i + 4); }
  if (leadOff) patterns[cellIndex(p, ch, 0)] = NOTE_OFF;
  const byRow = new Map();
  for (const n of notes) if (n.row >= 0 && n.row < PATTERN_ROWS) byRow.set(n.row, n);   // later notes win a shared start
  const sorted = [...byRow.values()].sort((a, b) => a.row - b.row);
  sorted.forEach((n, k) => {
    const next = sorted[k + 1];
    const end = Math.min(n.row + Math.max(1, n.len), next ? next.row : PATTERN_ROWS);
    const i = cellIndex(p, ch, n.row);
    patterns[i] = n.midi;
    patterns[i + 1] = n.duty ?? 2;
    patterns[i + 2] = n.vol ?? 12;
    patterns[i + 3] = n.fx ?? 0;
    if (end < PATTERN_ROWS && (!next || next.row > end)) patterns[cellIndex(p, ch, end)] = NOTE_OFF;
  });
}

export class MusicEditor {
  constructor(store, root, sound) {
    this.store = store;
    this.root = root;
    this.sound = sound;
    this.songIndex = 0;
    this.orderPos = 0;       // which region (slot in the song) is selected
    this.ch = 0;             // which track
    this.row = 0;            // the insert point for typed notes (and the tracker cursor)
    this.sel = -1;           // the selected note, by its start row (-1 = none)
    this.view = 'roll';      // 'roll' or 'tracker'
    this.field = 0;          // tracker column
    this.octave = 4;
    this.duty = 2;
    this.vol = 12;
    this.fx = 0;
    this.noteLen = 2;        // new notes are 1/8 long
    this.cycle = false;
    this.mute = [false, false, false, false];
    this.solo = [false, false, false, false];
    this.play = null;        // { order, row } while playing
    this.clip = null;
    this.build();
    this.openFirstTrack();
    store.on((kind, info) => {
      if (kind === 'restore' && info.kind === 'music') {   // UNDO / REDO / HISTORY
        this.orderPos = Math.max(0, Math.min(this.orderPos, this.song.order.length - 1));
        this.sel = -1;
        this.render();
      }
      if (kind === 'load') {
        this.songIndex = 0; this.orderPos = 0; this.row = 0; this.sel = -1;
        this.stop();
        this.openFirstTrack();
      }
    });
  }

  /** Start on the first track that has notes in the first region (so a new cart doesn't open on an empty roll). */
  openFirstTrack() {
    const c = [0, 1, 2, 3].find((k) => readNotes(this.cart.patterns, this.pattern, k).length);
    this.ch = c ?? 0;
    this.scrollToNotes = true;
  }

  get cart() { return this.store.cart; }
  get song() { return this.cart.songs[this.songIndex]; }
  get pattern() { return this.song.order[this.orderPos]; }
  get notes() { return readNotes(this.cart.patterns, this.pattern, this.ch); }
  get selNote() { return this.notes.find((n) => n.row === this.sel) || null; }

  // =====================================================================
  //  BUILDING THE PAGE
  // =====================================================================
  build() {
    this.root.classList.add('daw');
    this.root.innerHTML = `
      <div class="daw-transport">
        <div class="daw-group">
          <button class="daw-btn" data-act="to-start" title="Go to the start (Enter)">⏮</button>
          <button class="daw-btn play" data-act="play" title="Play from the selected region (Space)">▶ Play</button>
          <button class="daw-btn" data-act="stop" title="Stop (Space)">■ Stop</button>
          <button class="daw-btn" data-act="cycle" title="Cycle: loop the selected region while you edit it">↻ Cycle</button>
        </div>
        <div class="daw-lcd">
          <div><span class="lcd-big" data-out="pos">1 . 1 . 1</span><span class="lcd-cap">BAR · BEAT · 16TH</span></div>
          <div><input type="number" class="lcd-big lcd-input" aria-label="Tempo in beats per minute" data-in="bpm" min="40" max="300" step="1"><span class="lcd-cap">BPM</span></div>
          <div><span class="lcd-big" data-out="song"></span><span class="lcd-cap">SONG</span></div>
        </div>
        <div class="daw-group">
          <button class="pixel-btn small" data-act="song-prev" title="Previous song">&lt;</button>
          <button class="pixel-btn small" data-act="song-next" title="Next song">&gt;</button>
          <label class="music-check" title="When a game plays this song with music(n), start again at the end"><input type="checkbox" data-in="loop"> LOOP IN GAME</label>
        </div>
        <span class="music-spacer"></span>
        <div class="daw-group">
          <span class="music-label">TYPING OCTAVE</span>
          <button class="pixel-btn small" data-act="oct-down">-</button><span class="music-value" data-out="octave"></span><button class="pixel-btn small" data-act="oct-up">+</button>
        </div>
      </div>

      <div class="daw-body">
        <div class="daw-center">
          <div class="daw-arrange">
            <div class="daw-heads">
              <div class="daw-heads-top">TRACKS</div>
              ${TRACKS.map((t, c) => `
                <div class="track-head" data-track="${c}" style="--track:${t.color}">
                  <span class="track-color"></span>
                  <button class="track-name" aria-label="Edit ${t.name}">${t.name}</button>
                  <button class="track-btn" data-mute="${c}" aria-label="Mute ${t.name}" title="Mute: silence this track while you listen">M</button>
                  <button class="track-btn" data-solo="${c}" aria-label="Solo ${t.name}" title="Solo: hear only this track (and other soloed ones)">S</button>
                  <span class="track-meter"><span data-meter="${c}"></span></span>
                </div>`).join('')}
            </div>
            <div class="daw-lanes" data-out="lanesWrap"><canvas data-out="lanes"></canvas></div>
          </div>

          <div class="daw-region-bar">
            <span class="music-label">REGION</span><span class="music-value" data-out="slot"></span>
            <button class="pixel-btn small" data-act="region-new" title="Add an empty region after this one">+ NEW</button>
            <button class="pixel-btn small" data-act="region-dup" title="Repeat this region (linked: same pattern, edits change both)">Repeat linked</button>
            <button class="pixel-btn small" data-act="region-copy" title="Copy this region into a new pattern, so you can change the copy on its own">Copy</button>
            <button class="pixel-btn small" data-act="region-del" title="Remove this region from the song">DELETE</button>
            <span class="music-spacer"></span>
            <label class="music-label daw-group">Note length
            <select class="daw-select" data-in="len" title="How long a new note is">${LENGTHS.map(([n, l]) => `<option value="${n}">${l}</option>`).join('')}</select></label>
            <div class="seg daw-view">
              <button class="pixel-btn small" data-view="roll" title="Notes as bars: pitch up the side, time across">PIANO ROLL</button>
              <button class="pixel-btn small" data-view="tracker" title="The classic tracker grid: type notes, duty, volume and effects">TRACKER</button>
            </div>
          </div>

          <div class="note-tools">
            <strong data-out="target"></strong>
            <span data-out="gesture"></span>
            <button class="pixel-btn small" data-act="center" title="Scroll to the notes on this track">Find notes</button>
            <button class="pixel-btn small" data-act="undo">Undo</button>
            <button class="pixel-btn small" data-act="redo">Redo</button>
          </div>
          <div class="daw-editor">
            <div class="roll" data-out="roll">
              <canvas class="roll-ruler" data-out="ruler" title="Click to set where typed notes go"></canvas>
              <div class="roll-scroll" data-out="rollScroll"><canvas data-out="grid"></canvas></div>
              <div class="roll-vel-label">Note volume · drag a bar to adjust</div>
              <canvas class="roll-vel" data-out="vel" title="Drag a bar up or down to change a note's volume"></canvas>
            </div>
            <div class="pattern-grid" data-out="tracker" tabindex="0" hidden></div>
          </div>
        </div>

        <div class="daw-inspector">
          <div class="insp-section">
            <div class="panel-title">REGION</div>
            <div class="music-bar">
              <span class="music-label">PATTERN</span>
              <button class="pixel-btn small" data-act="pat-prev" title="Play a different pattern in this slot">&lt;</button>
              <span class="music-value" data-out="pattern"></span>
              <button class="pixel-btn small" data-act="pat-next">&gt;</button>
            </div>
            <div class="hint" data-out="linked"></div>
          </div>
          <div class="insp-section">
            <div class="panel-title" data-out="trackTitle"></div>
            <div class="hint" data-out="trackAbout"></div>
            <div class="music-bar instr-bar"><span class="music-label" data-out="instrLabel">SOUND</span><div class="instr-btns" data-out="instr"></div></div>
            <div class="hint" data-out="instrAbout"></div>
            <div class="music-bar" data-out="dutyRow"><span class="music-label">DUTY</span><div class="seg" data-out="duty"></div></div>
            <div data-out="waveBox">
              <canvas class="wave-canvas framed pixelated" width="256" height="128" data-out="wave" title="Draw the wave shape"></canvas>
              <div class="music-bar">${Object.keys(WAVE_PRESETS).map((k) => `<button class="pixel-btn small" data-wave="${k}">${k}</button>`).join('')}</div>
            </div>
          </div>
          <div class="insp-section">
            <div class="panel-title">NOTE</div>
            <div class="hint" data-out="noteInfo"></div>
            <div class="music-bar"><span class="music-label">VOLUME</span><input type="range" min="0" max="15" data-in="vol" class="music-range"><span class="music-value" data-out="vol"></span></div>
            <div class="music-bar"><span class="music-label">EFFECT</span><select class="daw-select" data-in="fx">${FX_LABELS.map((l, i) => `<option value="${i}">${l}</option>`).join('')}</select></div>
          </div>
          <div class="insp-section">
            <div class="panel-title">FEEL</div>
            <div class="hint">Changes every note on this track in this region.</div>
            <div class="music-bar feel-bar">
              <button class="pixel-btn small" data-act="feel-apply" title="Give every note on this track (in this region) the current duty, volume and effect">APPLY SOUND</button>
              <button class="pixel-btn small" data-act="feel-accent" title="Make notes on the beat louder and the ones between softer, so the rhythm is clearer">ACCENT BEATS</button>
              <button class="pixel-btn small" data-act="feel-human" title="Nudge every note's volume up or down a little, like a real player">HUMANIZE</button>
              <button class="pixel-btn small" data-act="feel-octave-up" title="Move every note on this track up an octave">OCT +</button>
              <button class="pixel-btn small" data-act="feel-octave-down" title="Move every note on this track down an octave">OCT -</button>
            </div>
          </div>
          <div class="insp-section">
            <div class="panel-title">HOW TO</div>
            <div class="hint music-help" data-out="help"></div>
          </div>
        </div>
      </div>`;

    this.out = Object.fromEntries([...this.root.querySelectorAll('[data-out]')].map((el) => [el.dataset.out, el]));
    this.inp = Object.fromEntries([...this.root.querySelectorAll('[data-in]')].map((el) => [el.dataset.in, el]));
    this.meters = [...this.root.querySelectorAll('[data-meter]')];

    this.dutyEls = ['12%', '25%', '50%', '75%'].map((label, i) => {
      const b = document.createElement('button');
      b.className = 'pixel-btn small';
      b.textContent = label;
      b.addEventListener('click', () => this.setNoteProp('duty', i));
      this.out.duty.append(b);
      return b;
    });

    this.root.addEventListener('click', (e) => {
      const t = e.target;
      const act = t.closest('[data-act]')?.dataset.act;
      if (act) this.action(act);
      const instr = t.closest('[data-instr]')?.dataset.instr;
      if (instr) { this.useInstrument(instr); return; }
      const wave = t.closest('[data-wave]')?.dataset.wave;
      if (wave) this.setWave(WAVE_PRESETS[wave].slice());
      const view = t.closest('[data-view]')?.dataset.view;
      if (view) { this.view = view; this.render(); }
      const m = t.closest('[data-mute]'), s = t.closest('[data-solo]');
      if (m) { this.mute[+m.dataset.mute] = !this.mute[+m.dataset.mute]; this.applyMix(); this.render(); return; }
      if (s) { this.solo[+s.dataset.solo] = !this.solo[+s.dataset.solo]; this.applyMix(); this.render(); return; }
      const head = t.closest('[data-track]');
      if (head) this.selectTrack(+head.dataset.track);
    });
    this.inp.bpm.addEventListener('change', () => {
      this.song.bpm = Math.min(300, Math.max(40, Math.round(+this.inp.bpm.value) || 120));
      this.changed();
    });
    this.inp.loop.addEventListener('change', () => { this.song.loop = this.inp.loop.checked; this.changed(); });
    this.inp.len.addEventListener('change', () => { this.noteLen = +this.inp.len.value; });
    this.inp.vol.addEventListener('input', () => this.setNoteProp('vol', +this.inp.vol.value, true));
    this.inp.vol.addEventListener('change', () => this.store.changed('music'));
    this.inp.fx.addEventListener('change', () => this.setNoteProp('fx', +this.inp.fx.value));

    this.setupLanes();
    this.setupRoll();
    this.setupVelocity();
    this.setupTracker();
    this.setupWave();
    // When the roll shrinks, keep the same pitches in the middle of the grid.
    // Ignore zero-height measurements while a different editor is open.
    let previousHeight = 0;
    new ResizeObserver(() => {
      const grid = this.out.rollScroll;
      if (!grid.clientHeight) return;
      if (previousHeight && !this.scrollToNotes) {
        grid.scrollTop += (previousHeight - grid.clientHeight) / 2;
      }
      previousHeight = grid.clientHeight;
      this.draw();
    }).observe(this.out.rollScroll);
  }

  // =====================================================================
  //  EDITING
  // =====================================================================
  changed() {
    this.store.changed('music');
    this.render();
  }

  // An edit is about to start: what came before becomes its own step in the HISTORY.
  snapshot() { this.store.history?.checkpoint(); }

  undo() { this.store.history?.undo('music'); }
  redo() { this.store.history?.redo('music'); }

  setNotes(notes) { writeNotes(this.cart.patterns, this.pattern, this.ch, notes); }

  /** Change a setting: it applies to the selected note (if any) and to new notes. */
  setNoteProp(key, value, live = false) {
    this[key] = value;
    const notes = this.notes, n = notes.find((x) => x.row === this.sel);
    if (n) {
      if (!live) this.snapshot();
      n[key] = value;
      this.setNotes(notes);
      if (!live) this.store.changed('music');
    }
    this.render();
  }

  selectTrack(c) {
    if (c === this.ch) return;
    this.ch = c;
    this.sel = -1;
    this.scrollToNotes = true;
    this.render();
  }

  selectRegion(i, c = this.ch) {
    const changed = i !== this.orderPos || c !== this.ch;
    this.orderPos = Math.max(0, Math.min(this.song.order.length - 1, i));
    this.ch = c;
    if (changed) { this.sel = -1; this.scrollToNotes = true; }
    this.render();
  }

  preview(ch, midi, duty = this.duty, vol = this.vol) {
    if (!this.sound.init()) return;
    this.sound.wave(this.cart.waveform);
    this.sound.sound(ch, midi, ch === 3 ? 0.15 : 0.3, vol / 15, { duty, decay: ch === 3 });
  }

  /** An instrument button: set the sound for new notes, or (noise) write a drum hit at the marker. */
  useInstrument(name) {
    const ins = instrumentsFor(this.ch).find((i) => i.name === name);
    if (!ins) return;
    this.instrument = name;
    if (this.ch === 3) {
      const notes = this.notes, len = Math.min(ins.len, PATTERN_ROWS - this.row);
      this.snapshot();
      this.setNotes([...notes.filter((o) => o.row !== this.row), { row: this.row, len, midi: ins.midi, duty: 2, vol: ins.vol, fx: ins.fx }]);
      this.preview(3, ins.midi, 2, ins.vol);
      this.sel = this.row;
      this.row = Math.min(PATTERN_ROWS - 1, this.row + Math.max(2, len));
      this.scrollToPitch(ins.midi);
      this.changed();
      return;
    }
    if (ins.duty != null) this.duty = ins.duty;
    this.vol = ins.vol;
    this.fx = ins.fx;
    const n = this.selNote;
    if (n) {   // the selected note changes too
      this.snapshot();
      const notes = this.notes, sel = notes.find((x) => x.row === this.sel);
      Object.assign(sel, { vol: ins.vol, fx: ins.fx }, ins.duty != null ? { duty: ins.duty } : {});
      this.setNotes(notes);
      this.store.changed('music');
    }
    this.preview(this.ch, n?.midi ?? (this.octave + 1) * 12 + (this.ch === 2 ? -12 : 0), this.duty, this.vol);
    this.render();
  }

  /** Fill this region's noise track with a simple beat (kick, snare, hi-hats). */
  basicBeat() {
    const pads = Object.fromEntries(INSTRUMENTS.noise.map((i) => [i.name, i]));
    this.snapshot();
    writeNotes(this.cart.patterns, this.pattern, 3, BASIC_BEAT
      .map(([row, pad]) => ({ row, len: Math.min(2, pads[pad].len), midi: pads[pad].midi, duty: 2, vol: pads[pad].vol, fx: pads[pad].fx }))
      .sort((a, b) => a.row - b.row));
    this.selectTrack(3);
    this.scrollToPitch(72);
    this.store.changed('music');
  }

  setWave(samples) {
    this.cart.waveform = samples;
    this.sound.wave(samples);
    this.changed();
    this.preview(2, noteToMidi('C4'));
  }

  freshPattern() {
    const used = new Set(this.cart.songs.flatMap((s) => s.order));
    for (let p = 0; p < PATTERN_COUNT; p++) {
      if (used.has(p)) continue;
      const start = cellIndex(p, 0, 0), end = cellIndex(p + 1, 0, 0);
      if (this.cart.patterns.subarray(start, end).every((v) => v === 0)) return p;   // unused and empty
    }
    for (let p = 0; p < PATTERN_COUNT; p++) if (!used.has(p)) return p;             // unused
    return -1;
  }

  action(act) {
    const song = this.song;
    const say = (msg) => { this.flash = msg; setTimeout(() => { if (this.flash === msg) { this.flash = null; this.render(); } }, 2500); };
    switch (act) {
      case 'undo': this.undo(); return;
      case 'redo': this.redo(); return;
      case 'center': this.scrollToNotes = true; break;
      case 'song-prev': this.stop(); this.songIndex = (this.songIndex + SONG_COUNT - 1) % SONG_COUNT; this.selectRegion(0); break;
      case 'song-next': this.stop(); this.songIndex = (this.songIndex + 1) % SONG_COUNT; this.selectRegion(0); break;
      case 'pat-prev': case 'pat-next':
        this.snapshot();
        song.order[this.orderPos] = (this.pattern + (act === 'pat-next' ? 1 : PATTERN_COUNT - 1)) % PATTERN_COUNT;
        this.sel = -1;
        this.store.changed('music');
        break;
      case 'region-new': case 'region-copy': {
        if (song.order.length >= 64) { say('A song can have up to 64 regions.'); break; }
        const p = this.freshPattern();
        if (p < 0) { say('All 32 patterns are used. Delete or reuse one.'); break; }
        this.snapshot();
        if (act === 'region-copy') this.cart.patterns.copyWithin(cellIndex(p, 0, 0), cellIndex(this.pattern, 0, 0), cellIndex(this.pattern + 1, 0, 0));
        else this.cart.patterns.fill(0, cellIndex(p, 0, 0), cellIndex(p + 1, 0, 0));
        song.order.splice(this.orderPos + 1, 0, p);
        this.store.changed('music');
        this.selectRegion(this.orderPos + 1);
        break;
      }
      case 'region-dup':
        if (song.order.length >= 64) { say('A song can have up to 64 regions.'); break; }
        this.snapshot();
        song.order.splice(this.orderPos + 1, 0, this.pattern);
        this.store.changed('music');
        this.selectRegion(this.orderPos + 1);
        break;
      case 'region-del':
        if (song.order.length <= 1) { say('A song needs at least one region.'); break; }
        this.snapshot();
        song.order.splice(this.orderPos, 1);
        this.store.changed('music');
        this.selectRegion(Math.min(this.orderPos, song.order.length - 1));
        break;
      case 'to-start': this.selectRegion(0); this.row = 0; break;
      case 'play': this.startPlayback(); break;
      case 'stop': this.stop(); break;
      case 'cycle': this.cycle = !this.cycle; if (this.play) this.startPlayback(); break;
      case 'oct-down': this.octave = Math.max(0, this.octave - 1); break;
      case 'oct-up': this.octave = Math.min(8, this.octave + 1); break;
      case 'beat': this.basicBeat(); break;
      case 'feel-apply': case 'feel-accent': case 'feel-human': case 'feel-octave-up': case 'feel-octave-down': {
        const notes = this.notes;
        if (!notes.length) { say('No notes on this track in this region yet.'); break; }
        this.snapshot();
        for (const n of notes) {
          if (act === 'feel-apply') { n.vol = this.vol; n.fx = this.fx; if (this.ch < 2) n.duty = this.duty; }
          if (act === 'feel-accent') n.vol = Math.max(1, Math.min(15, n.vol + (n.row % 16 === 0 ? 3 : n.row % 4 === 0 ? 1 : -2)));
          if (act === 'feel-human') n.vol = Math.max(1, Math.min(15, n.vol + Math.floor(Math.random() * 5) - 2));
          if (act === 'feel-octave-up') n.midi = Math.min(HIGH, n.midi + 12);
          if (act === 'feel-octave-down') n.midi = Math.max(LOW, n.midi - 12);
        }
        this.setNotes(notes);
        this.store.changed('music');
        break;
      }
      default: break;
    }
    this.render();
  }

  // =====================================================================
  //  PLAYBACK
  // =====================================================================
  startPlayback() {
    if (!this.sound.init()) return;
    this.sound.wave(this.cart.waveform);
    const from = this.orderPos;
    const order = this.cycle ? [this.pattern] : this.song.order.slice(from);
    this.applyMix(true);
    this.play = { order: from, row: 0 };
    this.sound.playMusic({ bpm: this.song.bpm, loop: this.cycle, order }, this.cart.patterns, (i, row) => {
      if (i < 0) { this.play = null; this.applyMix(false); this.meters.forEach((m) => { m.style.width = '0'; }); this.render(); return; }
      const slot = this.cycle ? from : from + i;
      this.play = { order: slot, row };
      if (slot !== this.orderPos) { this.orderPos = slot; this.sel = -1; }   // the editor follows the playhead
      this.updateMeters(slot, row);
      this.render();
    });
    this.render();
  }

  stop() {
    this.sound.stopMusic?.();
    this.play = null;
    this.applyMix(false);
  }

  /** Mute and solo, applied to the sound chip's music while the editor plays. */
  applyMix(on = !!this.play) {
    const anySolo = this.solo.some(Boolean);
    for (let c = 0; c < CHANNELS; c++) {
      const audible = !on || (anySolo ? this.solo[c] : !this.mute[c]);
      this.sound.setMusicMix?.(c, audible ? 1 : 0);
    }
  }

  updateMeters(slot, row) {
    const p = this.song.order[slot];
    for (let c = 0; c < CHANNELS; c++) {
      const n = readNotes(this.cart.patterns, p, c).find((x) => row >= x.row && row < x.row + x.len);
      const heard = this.solo.some(Boolean) ? this.solo[c] : !this.mute[c];
      const level = n && heard ? (n.vol / 15) * (row === n.row ? 1 : 0.75) : 0;
      this.meters[c].style.width = `${Math.round(level * 100)}%`;
    }
  }

  // =====================================================================
  //  THE ARRANGEMENT (regions on track lanes)
  // =====================================================================
  setupLanes() {
    const cv = this.out.lanes;
    const hit = (e) => {
      const r = cv.getBoundingClientRect();
      const x = e.clientX - r.left, y = e.clientY - r.top;
      return { x, y, slot: Math.floor(x / (PATTERN_ROWS * REGION_PX)), lane: Math.floor((y - RULER_H) / LANE_H) };
    };
    cv.addEventListener('pointerdown', (e) => {
      const h = hit(e);
      const n = this.song.order.length;
      if (h.slot >= n) { this.action('region-new'); return; }        // the "+" ghost region at the end
      const ch = h.lane >= 0 && h.lane < CHANNELS ? h.lane : this.ch;
      this.selectRegion(h.slot, ch);
      if (h.lane >= 0) { cv.setPointerCapture(e.pointerId); this.drag = { kind: 'region', from: h.slot, x0: h.x, to: h.slot, moved: false }; }
    });
    cv.addEventListener('pointermove', (e) => {
      const d = this.drag;
      if (!d || d.kind !== 'region') return;
      const h = hit(e);
      if (Math.abs(h.x - d.x0) > 6) d.moved = true;
      d.to = Math.max(0, Math.min(this.song.order.length - 1, Math.round(h.x / (PATTERN_ROWS * REGION_PX) - 0.5)));
      this.drawLanes();
    });
    cv.addEventListener('pointerup', () => {
      const d = this.drag;
      this.drag = null;
      if (!d || d.kind !== 'region' || !d.moved || d.to === d.from) { this.drawLanes(); return; }
      // drag a region to reorder the song
      this.snapshot();
      const [p] = this.song.order.splice(d.from, 1);
      this.song.order.splice(d.to, 0, p);
      this.orderPos = d.to;
      this.changed();
    });
  }

  drawLanes() {
    const cv = this.out.lanes, wrap = this.out.lanesWrap;
    const order = this.song.order;
    const regionW = PATTERN_ROWS * REGION_PX;
    const w = Math.max(wrap.clientWidth, (order.length + 1) * regionW + 8);
    const h = RULER_H + LANE_H * CHANNELS;
    const ctx = fitCanvas(cv, w, h);
    const css = getComputedStyle(document.documentElement);
    const bg = css.getPropertyValue('--code-bg').trim() || '#0f0d17';
    const dim = css.getPropertyValue('--dim').trim() || '#8a83a3';
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // ruler: a pattern is 2 bars of 4 beats
    ctx.fillStyle = css.getPropertyValue('--panel').trim();
    ctx.fillRect(0, 0, w, RULER_H);
    ctx.font = '8px "Press Start 2P", monospace';
    ctx.textBaseline = 'middle';
    for (let bar = 0; bar * 16 * REGION_PX < w; bar++) {
      const x = bar * 16 * REGION_PX;
      ctx.fillStyle = dim;
      ctx.fillRect(x, 4, 1, RULER_H - 4);
      ctx.fillText(String(bar + 1), x + 4, RULER_H / 2 + 1);
      ctx.fillStyle = 'rgba(128,128,160,0.10)';
      ctx.fillRect(x, RULER_H, 1, h - RULER_H);
    }
    // lane separators
    for (let c = 0; c < CHANNELS; c++) {
      ctx.fillStyle = c === this.ch ? 'rgba(255,255,255,0.04)' : 'transparent';
      ctx.fillRect(0, RULER_H + c * LANE_H, w, LANE_H);
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(0, RULER_H + (c + 1) * LANE_H - 1, w, 1);
    }

    const counts = {};
    for (const p of order) counts[p] = (counts[p] || 0) + 1;
    order.forEach((p, i) => {
      const x = i * regionW;
      for (let c = 0; c < CHANNELS; c++) {
        const y = RULER_H + c * LANE_H;
        const notes = readNotes(this.cart.patterns, p, c);
        const col = TRACKS[c].color;
        const active = i === this.orderPos;
        ctx.globalAlpha = active ? 0.55 : notes.length ? 0.32 : 0.12;
        ctx.fillStyle = col;
        ctx.fillRect(x + 2, y + 2, regionW - 4, LANE_H - 5);
        ctx.globalAlpha = 1;
        ctx.strokeStyle = active && c === this.ch ? '#ffffff' : col;
        ctx.lineWidth = active && c === this.ch ? 2 : 1;
        ctx.strokeRect(x + 2.5, y + 2.5, regionW - 5, LANE_H - 6);
        // a tiny picture of the notes inside
        if (notes.length) {
          const lo = Math.min(...notes.map((n) => n.midi)) - 2, hi = Math.max(...notes.map((n) => n.midi)) + 2;
          ctx.fillStyle = active ? '#ffffff' : col;
          for (const n of notes) {
            const ny = y + 12 + (1 - (n.midi - lo) / Math.max(1, hi - lo)) * (LANE_H - 18);
            ctx.fillRect(x + 3 + n.row * REGION_PX, Math.round(ny), Math.max(2, n.len * REGION_PX - 1), 2);
          }
        }
        ctx.fillStyle = active ? '#ffffff' : 'rgba(255,255,255,0.75)';
        ctx.fillText(`P${String(p).padStart(2, '0')}${counts[p] > 1 ? ' ∞' : ''}`, x + 6, y + 9);
      }
    });
    // the "add a region" ghost at the end
    const gx = order.length * regionW;
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = dim;
    ctx.strokeRect(gx + 2.5, RULER_H + 2.5, regionW - 5, LANE_H * CHANNELS - 6);
    ctx.setLineDash([]);
    ctx.fillStyle = dim;
    ctx.fillText('+ NEW REGION', gx + 16, RULER_H + (LANE_H * CHANNELS) / 2);

    // drop marker while dragging a region
    if (this.drag?.kind === 'region' && this.drag.moved) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(this.drag.to * regionW + (this.drag.to > this.drag.from ? regionW : 0) - 2, RULER_H, 3, h - RULER_H);
    }
    // the playhead
    if (this.play) {
      const px = (this.play.order * PATTERN_ROWS + this.play.row) * REGION_PX;
      ctx.fillStyle = '#ff5a5a';
      ctx.fillRect(px, 0, 2, h);
      if (px < wrap.scrollLeft || px > wrap.scrollLeft + wrap.clientWidth - 20) wrap.scrollLeft = px - 40;
    }
  }

  // =====================================================================
  //  THE PIANO ROLL
  // =====================================================================
  stepW() { return Math.max(1, (this.out.rollScroll.clientWidth - KEYS_W) / PATTERN_ROWS); }

  setupRoll() {
    const cv = this.out.grid;
    const at = (e) => {
      const r = cv.getBoundingClientRect();
      const x = e.clientX - r.left, y = e.clientY - r.top, sw = this.stepW();
      return { x, y, col: Math.floor((x - KEYS_W) / sw), midi: HIGH - Math.floor(y / ROW_H), sw };
    };
    cv.addEventListener('contextmenu', (e) => e.preventDefault());
    cv.addEventListener('pointerdown', (e) => {
      const h = at(e);
      if (h.midi < LOW || h.midi > HIGH) return;
      if (h.x < KEYS_W) { this.preview(this.ch, h.midi); this.drag = { kind: 'keys' }; cv.setPointerCapture(e.pointerId); return; }
      if (h.col < 0 || h.col >= PATTERN_ROWS) return;
      const notes = this.notes;
      const hitNote = notes.find((n) => n.midi === h.midi && h.col >= n.row && h.col < n.row + n.len);
      // right-click or Alt-click erases
      if (e.button === 2 || e.altKey) {
        if (hitNote) { this.snapshot(); this.setNotes(notes.filter((n) => n !== hitNote)); this.sel = -1; this.changed(); }
        return;
      }
      this.snapshot();
      cv.setPointerCapture(e.pointerId);
      if (hitNote) {
        const endX = KEYS_W + (hitNote.row + hitNote.len) * h.sw;
        const resize = h.x > endX - Math.min(6, h.sw * 0.4);
        this.sel = hitNote.row;
        this.drag = { kind: resize ? 'resize' : 'move', base: notes, note: hitNote, col0: h.col, midi0: h.midi, last: hitNote.midi };
        if (!resize) this.preview(this.ch, hitNote.midi, hitNote.duty, hitNote.vol);
        Object.assign(this, { vol: hitNote.vol, fx: hitNote.fx, duty: this.ch < 2 ? hitNote.duty : this.duty });
      } else {
        // a new note; keep dragging right to make it longer
        const n = { row: h.col, len: Math.min(this.noteLen, PATTERN_ROWS - h.col), midi: h.midi, duty: this.duty, vol: this.vol, fx: this.fx };
        this.drag = { kind: 'resize', base: notes, note: n, created: true };
        this.sel = n.row;
        this.row = n.row;
        this.setNotes([...notes, n]);
        this.preview(this.ch, n.midi);
      }
      this.render();
    });
    cv.addEventListener('pointermove', (e) => {
      const d = this.drag;
      if (!d || d.kind === 'keys' || d.kind === 'vel' || d.kind === 'region') return;
      const h = at(e);
      const n = { ...d.note };
      if (d.kind === 'resize') {
        n.len = Math.max(1, Math.min(PATTERN_ROWS - n.row, h.col - n.row + 1));
      } else {
        n.row = Math.max(0, Math.min(PATTERN_ROWS - 1, d.note.row + h.col - d.col0));
        n.midi = Math.max(LOW, Math.min(HIGH, d.note.midi + h.midi - d.midi0));
        n.len = Math.min(n.len, PATTERN_ROWS - n.row);
        if (n.midi !== d.last) { d.last = n.midi; this.preview(this.ch, n.midi, n.duty, n.vol); }
      }
      // always rebuild from the notes as they were, so dragging over a note doesn't destroy it
      const others = d.base.filter((o) => o !== d.note && (d.kind === 'resize' || o.row !== n.row));
      this.setNotes([...others, n]);
      this.sel = n.row;
      this.render();
    });
    const end = () => {
      if (this.drag && this.drag.kind !== 'region') { const was = this.drag; this.drag = null; if (was.kind !== 'keys') this.changed(); }
    };
    cv.addEventListener('pointerup', end);
    cv.addEventListener('pointercancel', end);

    // the ruler above the roll sets the insert point for typed notes
    this.out.ruler.addEventListener('pointerdown', (e) => {
      const r = this.out.ruler.getBoundingClientRect();
      const col = Math.floor((e.clientX - r.left - KEYS_W) / this.stepW());
      if (col >= 0 && col < PATTERN_ROWS) { this.row = col; this.render(); }
    });
  }

  setupVelocity() {
    const cv = this.out.vel;
    const set = (e) => {
      const r = cv.getBoundingClientRect();
      const col = Math.floor((e.clientX - r.left - KEYS_W) / this.stepW());
      const v = Math.max(0, Math.min(15, Math.round((1 - (e.clientY - r.top - 4) / (r.height - 8)) * 15)));
      const notes = this.notes;
      const n = notes.find((x) => x.row === col) || notes.find((x) => col >= x.row && col < x.row + x.len);
      if (!n) return;
      n.vol = v;          // only this note: the default for new notes stays as it was
      this.sel = n.row;
      this.setNotes(notes);
      this.render();
    };
    cv.addEventListener('pointerdown', (e) => { this.snapshot(); cv.setPointerCapture(e.pointerId); this.drag = { kind: 'vel' }; set(e); });
    cv.addEventListener('pointermove', (e) => { if (this.drag?.kind === 'vel') set(e); });
    cv.addEventListener('pointerup', () => { if (this.drag?.kind === 'vel') { this.drag = null; this.changed(); } });
  }

  drawRoll() {
    const scroll = this.out.rollScroll;
    const sw = this.stepW();
    const w = KEYS_W + sw * PATTERN_ROWS;
    const h = (HIGH - LOW + 1) * ROW_H;
    const ctx = fitCanvas(this.out.grid, w, h);
    const css = getComputedStyle(document.documentElement);
    const bg = css.getPropertyValue('--code-bg').trim() || '#0f0d17';
    const color = TRACKS[this.ch].color;
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    ctx.font = '7px "Press Start 2P", monospace';
    ctx.textBaseline = 'middle';

    // pitch rows: black-key rows are darker; C rows get a line
    for (let m = HIGH; m >= LOW; m--) {
      const y = (HIGH - m) * ROW_H;
      if (isBlack(m)) { ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.fillRect(KEYS_W, y, w - KEYS_W, ROW_H); }
      if (m % 12 === 0) { ctx.fillStyle = 'rgba(255,255,255,0.10)'; ctx.fillRect(KEYS_W, y + ROW_H - 1, w - KEYS_W, 1); }
    }
    // Use a contrasting grid on paper as well as on the dark themes.
    const light = bg.startsWith('#') && parseInt(bg.slice(1, 3), 16) > 160;
    const gridInk = light ? '40,32,65' : '255,255,255';
    // time: 16th lines, brighter beats, brightest bars
    for (let c = 0; c <= PATTERN_ROWS; c++) {
      const x = Math.round(KEYS_W + c * sw);
      ctx.fillStyle = `rgba(${gridInk},${c % 16 === 0 ? 0.32 : c % ROWS_PER_BEAT === 0 ? 0.19 : 0.065})`;
      ctx.fillRect(x, 0, 1, h);
    }
    // the insert point
    ctx.fillStyle = 'rgba(247,194,58,0.35)';
    ctx.fillRect(Math.round(KEYS_W + this.row * sw), 0, 2, h);

    // the notes
    for (const n of this.notes) {
      const x = KEYS_W + n.row * sw + 1, y = (HIGH - n.midi) * ROW_H + 1;
      const nw = n.len * sw - 2;
      ctx.globalAlpha = 0.45 + 0.55 * (n.vol / 15);   // quieter notes look fainter
      ctx.fillStyle = color;
      ctx.fillRect(x, y, nw, ROW_H - 2);
      ctx.globalAlpha = 1;
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.fillRect(x + nw - 3, y, 3, ROW_H - 2);          // the resize handle
      if (n.row === this.sel) { ctx.strokeStyle = light ? '#21172c' : '#ffffff'; ctx.lineWidth = 2; ctx.strokeRect(x, y, nw, ROW_H - 2); }
      if (nw > 26) { ctx.fillStyle = '#0d0b14'; ctx.fillText(noteLabel(n.midi), x + 3, y + ROW_H / 2); }
    }

    // the playhead
    if (this.play && this.play.order === this.orderPos) {
      ctx.fillStyle = '#ff5a5a';
      ctx.fillRect(Math.round(KEYS_W + this.play.row * sw), 0, 2, h);
    }

    // the keyboard down the left (drawn last so it sits on top)
    for (let m = HIGH; m >= LOW; m--) {
      const y = (HIGH - m) * ROW_H;
      ctx.fillStyle = isBlack(m) ? '#1c1828' : '#e8e3f5';
      ctx.fillRect(0, y, KEYS_W - (isBlack(m) ? 14 : 0), ROW_H);
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.fillRect(0, y + ROW_H - 1, KEYS_W, 1);
      if (m % 12 === 0) { ctx.fillStyle = '#4a4462'; ctx.fillText(noteLabel(m), 3, y + ROW_H / 2 + 1); }
    }
    ctx.fillStyle = '#0d0b14';
    ctx.fillRect(KEYS_W - 1, 0, 1, h);

    // scroll to the notes when a new region or track is opened
    if (this.scrollToNotes && scroll.clientHeight) {
      this.scrollToNotes = false;
      const notes = this.notes;
      const mid = notes.length ? (Math.min(...notes.map((n) => n.midi)) + Math.max(...notes.map((n) => n.midi))) / 2 : 60;
      scroll.scrollTop = (HIGH - mid) * ROW_H - scroll.clientHeight / 2;
    }
    this.drawRuler(sw, w);
    this.drawVelocity(sw, w, color);
  }

  drawRuler(sw, w) {
    const ctx = fitCanvas(this.out.ruler, w, 18);
    const css = getComputedStyle(document.documentElement);
    ctx.fillStyle = css.getPropertyValue('--panel').trim();
    ctx.fillRect(0, 0, w, 18);
    ctx.font = '7px "Press Start 2P", monospace';
    ctx.textBaseline = 'middle';
    const bar0 = this.orderPos * 2;
    for (let c = 0; c < PATTERN_ROWS; c += ROWS_PER_BEAT) {
      const x = Math.round(KEYS_W + c * sw);
      ctx.fillStyle = c % 16 === 0 ? css.getPropertyValue('--ink').trim() : css.getPropertyValue('--dim').trim();
      ctx.fillRect(x, c % 16 === 0 ? 2 : 10, 1, 16);
      ctx.fillText(c % 16 === 0 ? String(bar0 + c / 16 + 1) : `.${(c % 16) / 4 + 1}`, x + 3, 9);
    }
    ctx.fillStyle = css.getPropertyValue('--accent').trim();
    const ix = Math.round(KEYS_W + this.row * sw);
    ctx.beginPath(); ctx.moveTo(ix - 5, 10); ctx.lineTo(ix + 5, 10); ctx.lineTo(ix, 17); ctx.fill();
    ctx.fillStyle = css.getPropertyValue('--dim').trim();
    ctx.fillText('BAR', 4, 9);
  }

  drawVelocity(sw, w, color) {
    const h = 56;
    const ctx = fitCanvas(this.out.vel, w, h);
    const css = getComputedStyle(document.documentElement);
    ctx.fillStyle = css.getPropertyValue('--code-bg').trim() || '#0f0d17';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = css.getPropertyValue('--panel').trim();
    ctx.fillRect(0, 0, KEYS_W - 1, h);
    for (let c = 0; c <= PATTERN_ROWS; c += ROWS_PER_BEAT) {
      ctx.fillStyle = c % 16 === 0 ? 'rgba(255,255,255,0.2)' : 'rgba(255,255,255,0.07)';
      ctx.fillRect(Math.round(KEYS_W + c * sw), 0, 1, h);
    }
    for (const n of this.notes) {
      const x = KEYS_W + n.row * sw + Math.max(1, sw / 2 - 3);
      const bh = Math.max(2, (n.vol / 15) * (h - 8));
      ctx.fillStyle = n.row === this.sel ? '#ffffff' : color;
      ctx.fillRect(x, h - 4 - bh, 6, bh);
      ctx.fillRect(x - 2, h - 4 - bh, 10, 2);
    }
  }

  // =====================================================================
  //  THE TRACKER VIEW (the classic grid)
  // =====================================================================
  setupTracker() {
    this.out.tracker.addEventListener('pointerdown', (e) => {
      const cell = e.target.closest('[data-row]');
      if (!cell) return;
      this.row = +cell.dataset.row;
      this.ch = +cell.dataset.ch;
      this.field = +cell.dataset.field;
      this.render();
    });
  }

  trackerCell(row = this.row, ch = this.ch) { return cellIndex(this.pattern, ch, row); }

  trackerNote(midi) {
    this.snapshot();
    const i = this.trackerCell();
    const p = this.cart.patterns;
    p[i] = midi;
    p[i + 1] = this.duty;
    p[i + 2] = this.vol;
    p[i + 3] = this.fx;
    if (midi !== NOTE_OFF) this.preview(this.ch, midi);
    this.row = (this.row + 1) % PATTERN_ROWS;
    this.changed();
  }

  drawTracker() {
    const pat = this.cart.patterns;
    const playRow = this.play && this.play.order === this.orderPos ? this.play.row : -1;
    let html = `<div class="pg-row pg-head"><span class="pg-num"></span>${TRACKS.map((t, c) => `<span class="pg-ch${c === this.ch ? ' cur' : ''}" style="color:${t.color}">${t.name}</span>`).join('')}</div>`;
    for (let r = 0; r < PATTERN_ROWS; r++) {
      const cls = ['pg-row'];
      if (r % 4 === 0) cls.push('beat');
      if (r === this.row) cls.push('cursor-row');
      if (r === playRow) cls.push('play-row');
      html += `<div class="${cls.join(' ')}"><span class="pg-num">${String(r).padStart(2, '0')}</span>`;
      for (let c = 0; c < CHANNELS; c++) {
        const i = cellIndex(this.pattern, c, r);
        const note = pat[i];
        const has = note > NOTE_OFF;
        const vals = [trackerName(note), has && c < 2 ? String(pat[i + 1]) : '·', has ? pat[i + 2].toString(16).toUpperCase() : '·', has ? FX_NAMES[pat[i + 3]] ?? '-' : '·'];
        html += '<span class="pg-cell">';
        vals.forEach((v, f) => {
          const cur = r === this.row && c === this.ch && f === this.field ? ' cur' : '';
          html += `<span class="pg-f pg-${TRACKER_FIELDS[f]}${cur}${note === 0 ? ' empty' : ''}" data-row="${r}" data-ch="${c}" data-field="${f}">${v}</span>`;
        });
        html += '</span>';
      }
      html += '</div>';
    }
    this.out.tracker.innerHTML = html;
    this.out.tracker.children[(playRow >= 0 ? playRow : this.row) + 1]?.scrollIntoView({ block: 'nearest' });
  }

  // =====================================================================
  //  KEYBOARD
  // =====================================================================
  onKey(e) {
    const mod = e.ctrlKey || e.metaKey;
    if (mod) {
      const k = e.key.toLowerCase();
      if (k === 'z') { e.preventDefault(); if (e.shiftKey) this.redo(); else this.undo(); }
      if (k === 'y') { e.preventDefault(); this.redo(); }
      if (k === 'c') { this.clip = this.cart.patterns.slice(cellIndex(this.pattern, 0, 0), cellIndex(this.pattern + 1, 0, 0)); }
      if (k === 'v' && this.clip) { e.preventDefault(); this.snapshot(); this.cart.patterns.set(this.clip, cellIndex(this.pattern, 0, 0)); this.changed(); }
      return;
    }
    // Enter should activate a focused button, including the track selectors.
    if (e.code === 'Enter' && e.target.closest?.('button')) return;
    // shared keys
    if (e.code === 'Space') { e.preventDefault(); if (this.play) this.stop(); else this.startPlayback(); this.render(); return; }
    if (e.code === 'Enter') { e.preventDefault(); this.action('to-start'); return; }
    if (e.code === 'BracketLeft') { this.action('oct-down'); return; }
    if (e.code === 'BracketRight') { this.action('oct-up'); return; }
    if (e.code === 'KeyC' && e.shiftKey) { this.action('cycle'); return; }
    if (this.view === 'tracker') return this.trackerKey(e);

    // piano roll keys
    const notes = this.notes, n = notes.find((x) => x.row === this.sel);
    const edit = (fn) => { e.preventDefault(); this.snapshot(); fn(); this.setNotes(notes); this.changed(); };
    switch (e.code) {
      case 'Delete': case 'Backspace':
        if (n) edit(() => { notes.splice(notes.indexOf(n), 1); this.sel = -1; });
        return;
      case 'ArrowUp': case 'ArrowDown':
        if (n) edit(() => { n.midi = Math.max(LOW, Math.min(HIGH, n.midi + (e.code === 'ArrowUp' ? 1 : -1) * (e.shiftKey ? 12 : 1))); this.preview(this.ch, n.midi, n.duty, n.vol); });
        else if (e.code === 'ArrowUp' || e.code === 'ArrowDown') { e.preventDefault(); this.selectTrack((this.ch + (e.code === 'ArrowDown' ? 1 : CHANNELS - 1)) % CHANNELS); }
        return;
      case 'ArrowLeft': case 'ArrowRight': {
        const dir = e.code === 'ArrowRight' ? 1 : -1;
        if (n) {
          const to = n.row + dir * (e.shiftKey ? n.len : 1);
          if (to < 0 || to >= PATTERN_ROWS || notes.some((o) => o !== n && o.row === to)) return;
          edit(() => { n.row = to; n.len = Math.min(n.len, PATTERN_ROWS - to); this.sel = to; });
        } else { e.preventDefault(); this.row = Math.max(0, Math.min(PATTERN_ROWS - 1, this.row + dir)); this.render(); }
        return;
      }
      case 'Escape': this.sel = -1; this.render(); return;
      case 'Tab': e.preventDefault(); this.selectTrack((this.ch + (e.shiftKey ? CHANNELS - 1 : 1)) % CHANNELS); return;
      default: break;
    }
    // musical typing: Z S X D C... plays and writes a note at the insert point
    if (e.code in PIANO && !e.shiftKey) {
      e.preventDefault();
      const midi = Math.max(LOW, Math.min(HIGH, (this.octave + 1) * 12 + PIANO[e.code]));
      const len = Math.min(this.noteLen, PATTERN_ROWS - this.row);
      this.snapshot();
      this.setNotes([...notes.filter((o) => o.row !== this.row), { row: this.row, len, midi, duty: this.duty, vol: this.vol, fx: this.fx }]);
      this.preview(this.ch, midi);
      this.sel = this.row;
      this.row = Math.min(PATTERN_ROWS - 1, this.row + len);
      this.scrollToPitch(midi);
      this.changed();
    }
  }

  scrollToPitch(midi) {
    const s = this.out.rollScroll, y = (HIGH - midi) * ROW_H;
    if (y < s.scrollTop || y > s.scrollTop + s.clientHeight - ROW_H) s.scrollTop = y - s.clientHeight / 2;
  }

  trackerKey(e) {
    const field = TRACKER_FIELDS[this.field];
    let handled = true;
    switch (e.code) {
      case 'ArrowUp': this.row = (this.row + PATTERN_ROWS - 1) % PATTERN_ROWS; break;
      case 'ArrowDown': this.row = (this.row + 1) % PATTERN_ROWS; break;
      case 'ArrowLeft':
        if (this.field > 0) this.field--;
        else { this.ch = (this.ch + CHANNELS - 1) % CHANNELS; this.field = TRACKER_FIELDS.length - 1; }
        break;
      case 'ArrowRight':
        if (this.field < TRACKER_FIELDS.length - 1) this.field++;
        else { this.ch = (this.ch + 1) % CHANNELS; this.field = 0; }
        break;
      case 'Tab': this.ch = (this.ch + (e.shiftKey ? CHANNELS - 1 : 1)) % CHANNELS; this.field = 0; break;
      case 'Delete': case 'Backspace': {
        this.snapshot();
        const i = this.trackerCell();
        this.cart.patterns.fill(0, i, i + 4);
        this.row = (this.row + 1) % PATTERN_ROWS;
        this.changed();
        return e.preventDefault();
      }
      default: handled = false;
    }
    if (handled) { e.preventDefault(); this.render(); return; }
    if (field === 'note') {
      if (e.code === 'Digit1') { e.preventDefault(); this.trackerNote(NOTE_OFF); return; }
      if (e.code in PIANO) { e.preventDefault(); this.trackerNote(Math.min(119, (this.octave + 1) * 12 + PIANO[e.code])); }
      return;
    }
    const hex = parseInt(e.key, 16);
    if (Number.isNaN(hex) || e.key.length !== 1) return;
    const i = this.trackerCell();
    if (this.cart.patterns[i] <= NOTE_OFF) return;   // only notes have duty / volume / effect
    const limit = { duty: 3, vol: 15, fx: FX_NAMES.length - 1 }[field];
    if (hex > limit) return;
    e.preventDefault();
    this.snapshot();
    this.cart.patterns[i + this.field] = hex;
    this.row = (this.row + 1) % PATTERN_ROWS;
    this.changed();
  }

  // =====================================================================
  //  THE WAVE SHAPE (inspector, WAVE track)
  // =====================================================================
  setupWave() {
    const wc = this.out.wave;
    const paint = (e) => {
      const r = wc.getBoundingClientRect();
      const i = Math.floor(((e.clientX - r.left) / r.width) * 32);
      const v = 15 - Math.floor(((e.clientY - r.top) / r.height) * 16);
      if (i < 0 || i > 31) return;
      this.cart.waveform[i] = Math.max(0, Math.min(15, v));
      this.sound.wave(this.cart.waveform);
      this.drawWave();
    };
    wc.addEventListener('pointerdown', (e) => { wc.setPointerCapture(e.pointerId); this.wavePainting = true; paint(e); });
    wc.addEventListener('pointermove', (e) => { if (this.wavePainting) paint(e); });
    wc.addEventListener('pointerup', () => { this.wavePainting = false; this.changed(); this.preview(2, noteToMidi('C4')); });
  }

  drawWave() {
    const cv = this.out.wave, ctx = cv.getContext('2d');
    const w = cv.width / 32, h = cv.height / 16;
    const css = getComputedStyle(document.documentElement);
    ctx.fillStyle = css.getPropertyValue('--code-bg') || '#0f0d17';
    ctx.fillRect(0, 0, cv.width, cv.height);
    ctx.fillStyle = 'rgba(128,128,160,0.15)';
    ctx.fillRect(0, 7.5 * h, cv.width, 1);
    ctx.fillStyle = TRACKS[2].color;
    this.cart.waveform.forEach((v, i) => ctx.fillRect(i * w + 1, (15 - v) * h, w - 2, h));
  }

  // =====================================================================
  //  RENDER
  // =====================================================================
  render() {
    const song = this.song;
    if (this.orderPos >= song.order.length) this.orderPos = song.order.length - 1;
    const n = this.selNote;

    // transport
    const step = this.play ? this.play.order * PATTERN_ROWS + this.play.row : this.orderPos * PATTERN_ROWS + this.row;
    this.out.pos.textContent = `${Math.floor(step / 16) + 1} . ${Math.floor((step % 16) / 4) + 1} . ${(step % 4) + 1}`;
    this.out.song.textContent = String(this.songIndex);
    if (document.activeElement !== this.inp.bpm) this.inp.bpm.value = song.bpm;
    this.inp.loop.checked = song.loop;
    this.out.octave.textContent = String(this.octave);
    this.root.querySelector('[data-act="play"]').classList.toggle('on', !!this.play);
    this.root.querySelector('[data-act="cycle"]').classList.toggle('on', this.cycle);

    // track heads
    this.root.querySelectorAll('.track-head').forEach((el, c) => el.classList.toggle('active', c === this.ch));
    this.root.querySelectorAll('[data-mute]').forEach((el, c) => el.classList.toggle('on', this.mute[c]));
    this.root.querySelectorAll('[data-solo]').forEach((el, c) => el.classList.toggle('on', this.solo[c]));

    this.root.querySelector('[data-act=stop]').disabled = !this.play;
    for (const button of this.root.querySelectorAll('[data-mute], [data-solo], [data-act=cycle], [data-act=play]')) {
      button.setAttribute('aria-pressed', button.classList.contains('on'));
    }

    // region bar
    this.out.slot.textContent = `${this.orderPos + 1} / ${song.order.length}`;
    this.inp.len.value = String(this.noteLen);
    for (const b of this.root.querySelectorAll('[data-view]')) {
      b.setAttribute('aria-pressed', b.classList.toggle('active', b.dataset.view === this.view));
    }
    this.out.roll.hidden = this.view !== 'roll';
    this.out.tracker.hidden = this.view !== 'tracker';

    // inspector
    const uses = song.order.filter((p) => p === this.pattern).length;
    this.out.pattern.textContent = String(this.pattern).padStart(2, '0');
    this.out.linked.innerHTML = this.flash ? `<b class="warn">${this.flash}</b>`
      : uses > 1 ? `Plays <b>${uses}×</b> in this song (∞ linked). Editing it changes every copy. Use <b>COPY</b> to make one you can change on its own.`
        : 'Each region is a <b>pattern</b>: 2 bars for all 4 tracks.';
    const t = TRACKS[this.ch];
    this.out.trackTitle.textContent = t.name;
    this.out.target.textContent = t.name;
    this.out.target.style.setProperty('--track', t.color);
    this.out.gesture.textContent = this.view === 'roll'
      ? 'Click to add. Drag the end to resize. Right-click to erase.'
      : 'Type Z S X D C for notes. Tab switches tracks.';
    this.root.querySelector('[data-act=center]').hidden = this.view !== 'roll';
    this.out.trackTitle.style.color = t.color;
    this.out.trackAbout.textContent = t.about;
    this.out.dutyRow.hidden = this.ch > 1;
    const list = instrumentsFor(this.ch);
    this.out.instrLabel.textContent = this.ch === 3 ? 'DRUMS' : 'SOUND';
    this.out.instr.innerHTML = list.map((i) => `<button class="pixel-btn small${this.ch < 3 && this.instrument === i.name && this.vol === i.vol && this.fx === i.fx ? ' active' : ''}" data-instr="${i.name}" title="${i.about}">${i.name}</button>`).join('')
      + (this.ch === 3 ? '<button class="pixel-btn small" data-act="beat" title="Fill this region\'s drum track with a simple beat (undo with Ctrl+Z)">♪ BASIC BEAT</button>' : '');
    this.out.instrAbout.innerHTML = this.ch === 3
      ? 'Click a drum to write it at the <b>▼</b> marker (then the marker moves on). Kick on beats 1 and 3, snare on 2 and 4, hats in between.'
      : (() => {
        const cur = list.find((i) => i.name === this.instrument);
        return cur ? `<b>${cur.name}</b>: ${cur.about}. New notes (and the selected one) use it.` : 'Pick a ready-made sound for new notes (and the selected one).';
      })();
    this.out.waveBox.hidden = this.ch !== 2;
    const duty = n && this.ch < 2 ? n.duty : this.duty;
    this.dutyEls.forEach((b, i) => b.classList.toggle('active', i === duty));
    const vol = n ? n.vol : this.vol, fx = n ? n.fx : this.fx;
    this.inp.vol.value = vol;
    this.out.vol.textContent = String(vol);
    this.inp.fx.value = String(fx);
    this.out.noteInfo.innerHTML = n
      ? `<b>${noteLabel(n.midi)}</b> · starts at step ${n.row + 1} · ${n.len} step${n.len > 1 ? 's' : ''} long`
      : 'No note selected: these settings are used for <b>new notes</b>.';
    this.out.help.innerHTML = this.view === 'roll'
      ? `<b>Click</b> the grid to add a note (drag right for longer).<br>
         <b>Drag</b> a note to move it, its <b>right edge</b> to resize.<br>
         <b>Right-click</b> (or Alt-click) deletes. <b>Del</b> deletes the selected one.<br>
         <b>↑ ↓</b> transpose (Shift: octave) · <b>← →</b> move.<br>
         <b>Type Z S X D C V…</b> to play notes in at the ▼ marker.<br>
         <b>Space</b> play/stop · <b>Enter</b> to start · <b>Shift+C</b> cycle<br>
         <b>Ctrl+Z</b> undo · <b>Ctrl+Shift+Z</b> redo · <b>Ctrl+C / V</b> copy / paste a region<br><br>
         In your game: <code>music(${this.songIndex})</code> plays this song, <code>music()</code> stops.`
      : `<b>Z S X D C V…</b> type notes · <b>1</b> note off · <b>Del</b> clear<br>
         <b>arrows</b> move · <b>Tab</b> next track<br>
         Columns: <b>note</b> · <b>duty</b> 0-3 · <b>vol</b> 0-F · <b>fx</b> 0-4<br>
         fx: 1 slide up · 2 slide down · 3 fade · 4 short<br><br>
         In your game: <code>music(${this.songIndex})</code> plays this song.`;

    this.draw();
  }

  draw() {
    if (!this.out.lanesWrap.clientWidth) return;   // the tab is hidden
    this.drawLanes();
    if (this.view === 'roll') this.drawRoll();
    else this.drawTracker();
    if (this.ch === 2) this.drawWave();
  }
}

/** Size a canvas for crisp drawing on high-DPI screens; returns its context in CSS pixels. */
function fitCanvas(cv, w, h) {
  const dpr = globalThis.devicePixelRatio || 1;
  if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
    cv.width = Math.round(w * dpr);
    cv.height = Math.round(h * dpr);
    cv.style.width = `${w}px`;
    cv.style.height = `${h}px`;
  }
  const ctx = cv.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.imageSmoothingEnabled = false;
  return ctx;
}
