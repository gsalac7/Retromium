// =====================================================================
//  Mr. Hat's Great Adventure: the music
// =====================================================================
// Every song in the game, written as data, plus the short jingles the game
// plays with play(). Coin Hop's song (song 0, patterns 0-11) is the forest
// theme; this file adds the rest and never touches patterns 0-11 or song 0.
//
// The chip has 4 channels, used the same way in every song:
//   0 melody (pulse)   1 harmony (pulse, quieter)   2 bass (wave)   3 drums (noise)
// A pattern is 2 bars (32 steps of a 16th note). There are only 32 patterns,
// so each world gets 3 or 4 and its song REPEATS them in a 12-slot order
// (24 bars, as long as the forest song). Changing which pattern plays is how
// the beat and the bass change along the way.
//
//   song  world        key / tempo                 patterns  order (form)
//   0     forest       C major, 140 bpm            0-11      Coin Hop's song: A, B bridge, A'
//   1     desert       D Phrygian dominant, 124    20-22     A A B A A B
//   2     ice          D major (Lydian), 84        12-15     A A B A' A' B
//   3     underground  E minor (Phrygian), 100     16-19     A A B A' A' B
//   4     city         F major, 132                23-25     A A B A A B
//   5     sky          G major, 150                26-28     A A B A A B
//   6     overworld    A major, 116                29-30     one 4-bar tune
//   7     title        C major, 132                31, 0-3   a layered intro, then the forest tune's A part
//
//   A  = the tune: a motif, then the same rhythm on new notes, then an answer
//   B  = the bridge: a change of chords, the melody's highest note, and a
//        different beat (half-time, a tambourine, wind or toms)
//   A' = the tune again over a busier bass and beat (ice and underground,
//        which have a 4th pattern to spend)
// Each song's last 2 bars end on a chord that leads back to its first bar,
// so the loop has no seam and no note left ringing.
//
// Notes are written with seq(): "E5/4" plays E5 for 4 steps (a quarter note),
// "-/4" is 4 steps of silence, "_/2" is 2 empty steps (the last note rings on).
// 16 steps make one bar.
// =====================================================================

import { pattern, song, seq } from '../util.js';
import { PATTERN_ROWS, cellIndex } from '../../console/specs.js';
import { noteToMidi } from '../../console/sound.js';

// Which song plays where.
export const WORLD_SONGS = [0, 1, 2, 3, 4, 5];   // forest, desert, ice, underground, city, sky
export const OVERWORLD_SONG = 6;
export const TITLE_SONG = 7;

// ---------------------------------------------------------------------
//  Drums, one letter per step (as in Coin Hop). A low noise note thumps like
//  a kick, a high one hisses like a snare or hi-hat. [note, loudness, effect]
//  Effects: 2 slide down, 3 fade, 4 short.
// ---------------------------------------------------------------------
const DRUM = {
  k: ['C2', 12, 3],   // kick
  K: ['C2', 8, 3],    // soft kick (ice, underground)
  s: ['C6', 9, 3],    // snare
  S: ['C6', 5, 4],    // soft rim click
  h: ['C7', 4, 4],    // hi-hat
  c: ['C7', 2, 4],    // shaker or tambourine: the quietest thing in the mix
  t: ['A3', 9, 2],    // tom: the hiss slides down, so it sounds like a drum skin
  w: ['G4', 2, 3],    // wind: a low hiss that fades until the next drum
};

function beat(cart, p, text) {
  if (text.length !== PATTERN_ROWS) throw new Error(`drums for pattern ${p} need ${PATTERN_ROWS} steps`);
  [...text].forEach((ch, row) => {
    if (ch === '.') return;
    const [note, vol, fx] = DRUM[ch];
    const i = cellIndex(p, 3, row);
    cart.patterns[i] = noteToMidi(note);
    cart.patterns[i + 2] = vol;
    cart.patterns[i + 3] = fx;
  });
}

// Small helpers for repeated shapes.
const times = (text, n) => Array(n).fill(text).join(' ');
// Off-beat stabs: two chord notes on the "and" of each beat (with the "short"
// effect they go "chk"), one bar long.
const offbeat = (a, b) => times(`_/2 ${a}/2 _/2 ${b}/2`, 2);
// A broken chord, one note per step, played twice: one bar.
const arp = (notes) => times(notes, 2);

// ---------------------------------------------------------------------
//  The songs. Each pattern lists its 4 parts. A part is a seq() string, or
//  [string, { duty, vol, fx }] to change the song's usual sound for that part.
// ---------------------------------------------------------------------
const SONGS = [
  // ---- song 1, DESERT: D Phrygian dominant (D Eb F# G A Bb C) ----
  // The step from Eb up to F# (wider than the others) is what sounds "desert".
  // Chords: D and Eb take turns (the flat 2nd is the exotic part), G minor and
  // C minor in the bridge. The beat is a maqsum: dum-tek . tek dum . tek.
  {
    n: 1, bpm: 124, order: [20, 21, 20, 21, 22, 22, 20, 21, 20, 21, 22, 22],
    sound: { lead: { duty: 2, vol: 10 }, harm: { duty: 1, vol: 5, fx: 4 }, bass: { vol: 13 } },
    patterns: {
      20: { // A: the motif climbs D-Eb-F#-A, then answers over Eb, ending on a question (G)
        lead: 'A4/2 D5/2 Eb5/1 F#5/3 A5/4 G5/2 F#5/2  G5/3 F#5/1 Eb5/4 G5/2 Bb5/2 G5/4',
        harm: `${offbeat('F#4', 'A4')} ${offbeat('G4', 'Bb4')}`,
        bass: 'D2/3 D2/1 A2/2 D2/2 D3/2 D2/2 A2/2 D2/2  Eb2/3 Eb2/1 Bb2/2 Eb2/2 Eb3/2 Eb2/2 Bb2/2 Eb2/2',
        drums: 'k.s...s.k...s.h.' + 'k.s...s.k...s.h.',
      },
      21: { // A: the same rhythm a 4th higher (over G minor), then home to D
        lead: 'D5/2 G5/2 A5/1 Bb5/3 D6/4 C6/2 Bb5/2  G5/3 Bb5/1 G5/2 Eb5/2 F#5/2 Eb5/2 D5/4',
        harm: `${offbeat('Bb4', 'D5')} _/2 G4/2 _/2 Bb4/2 _/2 F#4/2 _/2 A4/2`,
        bass: 'G1/3 G1/1 D2/2 G1/2 G2/2 G1/2 D2/2 G1/2  Eb2/3 Eb2/1 Bb2/2 Eb2/2 D2/3 D2/1 A2/2 D2/2',
        drums: 'k.s.h.s.k.h.s.h.' + 'k.s.h.s.k.s.ssss',
      },
      22: { // B: C minor to D, long notes and the song's top note (Eb6); a walking bass,
            // a tambourine instead of the maqsum. Ends on D, which leads home.
        lead: 'Eb6/6 D6/2 C6/4 G5/4  F#5/4 A5/4 D6/8',
        harm: ['G4/16 F#4/16', { fx: 0, vol: 6 }],
        bass: 'C2/4 Eb2/4 G2/4 Bb2/4  D2/4 F#2/4 A2/4 C3/4',
        drums: 'k.c.c.c.s.c.c.c.' + 'k.c.c.c.s.c.ssss',
      },
    },
  },

  // ---- song 2, ICE: D major with a raised 4th (G#), slow and glassy ----
  // A soft pulse (12.5%) with the fade effect rings like a glass bell. Long
  // bass drones, a soft kick and rim click, wind in the bridge.
  // Chords: Dmaj7, E over D (the "Lydian" sound), Bm7, G then A.
  {
    n: 2, bpm: 84, order: [12, 13, 12, 13, 14, 14, 15, 13, 15, 13, 14, 14],
    sound: { lead: { duty: 0, vol: 9, fx: 3 }, harm: { duty: 1, vol: 4, fx: 3 }, bass: { vol: 11 } },
    patterns: {
      12: { // A: up a 3rd, up to C#6, settle; the same idea over E/D
        lead: 'F#5/2 A5/2 C#6/8 A5/4  B5/6 G#5/2 E5/8',
        harm: 'A4/4 C#5/4 F#5/4 E5/4  G#4/4 B4/4 E5/4 D5/4',
        bass: 'D2/32',
        drums: 'K.......S.......' + 'K.......S.....c.',
      },
      13: { // A answer: the motif a 3rd lower over Bm7, then G to A (leads back to D)
        lead: 'D5/2 F#5/2 B5/8 A5/4  G5/6 F#5/2 E5/4 C#5/4',
        harm: 'F#4/4 B4/4 D5/4 A4/4  G4/4 B4/4 A4/4 C#5/4',
        bass: 'B1/16 G1/8 A1/8',
        drums: 'K.......S.......' + 'K.......S...c.c.',
      },
      14: { // B: G to A, the highest note (E6) held long; no beat, just wind
        lead: 'B5/6 C#6/2 D6/8  E6/12 C#6/4',
        harm: ['F#4/16 E4/16', { fx: 0, vol: 5 }],
        bass: 'G1/16 A1/16',
        drums: 'w...............' + '........w.......',
      },
      15: { // A': the tune over a moving bass, 8th-note bells and a shaker
        lead: 'F#5/2 A5/2 C#6/8 A5/4  B5/6 G#5/2 E5/2 F#5/2 E5/4',
        harm: ['D5/2 F#5/2 A5/2 C#6/2 A5/2 F#5/2 E5/2 C#5/2  E5/2 G#5/2 B5/2 D6/2 B5/2 G#5/2 E5/2 B4/2', { vol: 3 }],
        bass: 'D2/4 A2/4 C#3/4 A2/4  D2/4 E2/4 B2/4 G#2/4',
        drums: 'K.c.S.c.K.c.S.c.' + 'K.c.S.c.K.c.S.cc',
      },
    },
  },

  // ---- song 3, UNDERGROUND: E minor with a flat 2nd (F): dark and tense ----
  // The melody rubs E against F (a half step), the bass sits on a low E drone,
  // and water drips (tiny high notes that slide up) fall at odd moments.
  // The bridge rises C - D - (E), with an 8th-note bass and toms.
  {
    n: 3, bpm: 100, order: [16, 17, 16, 17, 18, 18, 19, 17, 19, 17, 18, 18],
    sound: { lead: { duty: 0, vol: 9 }, harm: { duty: 0, vol: 4, fx: 1 }, bass: { vol: 12 } },
    patterns: {
      16: { // A: E-F-E, then a falling answer over F (above the E drone: tense)
        lead: 'E5/6 F5/2 E5/4 B4/4  -/4 A5/2 G5/2 F5/4 C5/4',
        harm: '-/5 B6 -/10  -/11 E7 -/2 G6 -/1',
        bass: 'E2/16 E2/12 F2/4',
        drums: 'K...............' + '........S.......',
      },
      17: { // A answer: the motif over A minor, then B major (the tense chord before home)
        lead: 'A5/6 B5/2 A5/4 E5/4  B4/2 D#5/2 F#5/4 A5/4 G5/2 F#5/2',
        harm: '-/3 G6 -/12  -/7 D7 -/3 B6 -/4',
        bass: 'A1/16 B1/12 F2/4',
        drums: 'K.......S.......' + 'K.......S...t.t.',
      },
      18: { // B: C to D, the top note (C6), toms and a driving 8th-note bass
        lead: 'E5/4 G5/4 C6/8  B5/6 A5/2 F#5/8',
        harm: [`${times('C5/2 G4/2 E5/2 G4/2', 2)} ${times('D5/2 A4/2 F#5/2 A4/2', 2)}`, { fx: 4 }],
        bass: 'C2/2 C2/2 G2/2 C2/2 C3/2 C2/2 G2/2 C2/2  D2/2 D2/2 A2/2 D2/2 D3/2 D2/2 A2/2 D2/2',
        drums: 't..t..t.s...t...' + 't..t..t.s.t.ssss',
      },
      19: { // A': the tune again, now over a pulsing bass and a steady beat
        lead: 'E5/6 F5/2 E5/4 B4/4  C6/4 A5/2 G5/2 F5/4 E5/4',
        harm: '-/1 E7 -/6 B6 -/7  -/3 G6 -/8 C7 -/3',
        bass: 'E2/2 E2/2 B1/2 E2/2 F2/2 E2/2 B1/2 E2/2  F2/2 F2/2 C2/2 F2/2 E2/2 F2/2 C2/2 F2/2',
        drums: 'k...S.h.k.k.S.h.' + 'k...S.h.k.k.S.hh',
      },
    },
  },

  // ---- song 4, CITY: F major, a bit jazzy ----
  // The chords go round F - Dm7 - Gm7 - C7 (I vi ii V), the bass walks in
  // quarter notes, the harmony stabs on the off-beats, the melody has gaps
  // (funk is as much the rests as the notes). Bridge: Bb to C, a bouncing bass.
  {
    n: 4, bpm: 132, order: [23, 24, 23, 24, 25, 25, 23, 24, 23, 24, 25, 25],
    sound: { lead: { duty: 2, vol: 10 }, harm: { duty: 1, vol: 5, fx: 4 }, bass: { vol: 13 } },
    patterns: {
      23: { // A: a choppy motif up the F chord, the same over D minor
        lead: 'F5/1 -/1 A5/2 -/1 C6/3 Bb5/2 A5/2 -/2 F5/2  D5/1 -/1 F5/2 -/1 A5/3 G5/2 F5/2 E5/2 D5/2',
        harm: `${offbeat('A4', 'E5')} ${offbeat('F4', 'C5')}`,
        bass: 'F2/4 A2/4 C3/4 C#3/4  D3/4 A2/4 F2/4 Ab2/4',
        drums: 'k.h.s.h.k.hks.h.' + 'k.h.s.h.k.hks.h.',
      },
      24: { // A answer: the motif over G minor (up to D6), then C7 runs down to C
        lead: 'G5/1 -/1 Bb5/2 -/1 D6/3 C6/2 Bb5/2 -/2 G5/2  E5/2 G5/2 Bb5/3 A5/3 G5/2 E5/2 C5/2',
        harm: `${offbeat('Bb4', 'F5')} ${offbeat('E4', 'Bb4')}`,
        bass: 'G2/4 Bb2/4 D3/4 B2/4  C3/4 Bb2/4 G2/4 E2/4',
        drums: 'k.h.s.h.k.hks.h.' + 'k.h.s.h.k.s.s.ss',
      },
      25: { // B: Bb to C, longer notes, a half-time beat and an octave-bouncing bass
        lead: 'F5/4 A5/4 D6/6 C6/2  Bb5/6 A5/2 G5/4 E5/2 G5/2',
        harm: ['D5/16 E5/16', { fx: 0 }],
        bass: `${times('Bb1/2 Bb2/2', 4)} ${times('C2/2 C3/2', 4)}`,
        drums: 'k.....h.s.....h.' + 'k.....h.s.s.ssss',
      },
    },
  },

  // ---- song 5, SKY: G major, soaring (the last world) ----
  // Big leaps up (D-G-B-D), a harp of 16th notes, a root-fifth bass in 8ths.
  // The bridge goes C to D (IV to V, the "lifting" move) and holds E6.
  {
    n: 5, bpm: 150, order: [26, 27, 26, 27, 28, 28, 26, 27, 26, 27, 28, 28],
    sound: { lead: { duty: 2, vol: 11 }, harm: { duty: 1, vol: 4, fx: 4 }, bass: { vol: 13 } },
    patterns: {
      26: { // A: the leap up the G chord, then a step down over C
        lead: 'D5/2 G5/2 B5/4 D6/6 B5/2  C6/4 B5/2 A5/2 G5/4 E5/4',
        harm: `${arp('G4 B4 D5 G5 D5 B4 G4 B4')} ${arp('C4 E4 G4 C5 G4 E4 C4 E4')}`,
        bass: `${times('G2/2 D3/2', 4)} ${times('C2/2 G2/2', 4)}`,
        drums: 'k.h.s.h.k.h.s.h.' + 'k.h.s.h.k.h.s.h.',
      },
      27: { // A answer: the leap again from E minor, then C to D, landing on F# (leads to G)
        lead: 'B4/2 E5/2 G5/4 B5/6 A5/2  C6/4 B5/2 G5/2 A5/4 F#5/4',
        harm: 'E4 G4 B4 E5 B4 G4 E4 G4 D4 F#4 A4 D5 A4 F#4 D4 F#4 C4 E4 G4 C5 G4 E4 C4 E4 D4 F#4 A4 D5 A4 F#4 D4 F#4',
        bass: 'E2/2 B2/2 E2/2 B2/2 D2/2 A2/2 D2/2 A2/2  C2/2 G2/2 C2/2 G2/2 D2/2 A2/2 D2/2 A2/2',
        drums: 'k.h.s.h.k.h.s.h.' + 'k.h.s.h.s.s.ssss',
      },
      28: { // B: the highest note (E6) held, then down to F# over D; a floating beat
        lead: 'E6/8 D6/4 C6/4  D6/6 A5/2 F#5/8',
        harm: ['G4/16 F#4/16', { fx: 0, vol: 5 }],
        bass: 'C2/4 E2/4 G2/4 C3/4  D2/4 F#2/4 A2/4 D3/4',
        drums: 'k...h...s...h...' + 'k...h...s.s.ssss',
      },
    },
  },

  // ---- song 6, OVERWORLD: A major, a short loop for the map ----
  // Mid tempo and mid register so it doesn't tire the ear; the melody leaves
  // gaps, and the last bar's pickup (C# D) leads straight back to the start.
  {
    n: 6, bpm: 116, order: [29, 30],
    sound: { lead: { duty: 2, vol: 10 }, harm: { duty: 1, vol: 5, fx: 4 }, bass: { vol: 12 } },
    patterns: {
      29: { // A then F#m: a little skip down and up the chord, twice
        lead: 'E5/2 -/1 C#5/1 E5/2 A5/2 G#5/2 A5/2 -/2 E5/2  F#5/2 -/1 C#5/1 F#5/2 A5/2 G#5/2 F#5/2 -/2 C#5/2',
        harm: `${offbeat('C#4', 'E4')} ${offbeat('C#4', 'F#4')}`,
        bass: 'A2/4 E2/4 A2/4 E2/4  F#2/4 C#2/4 F#2/4 C#3/4',
        drums: 'k.h.s.h.k.h.s.h.' + 'k.h.s.h.k.h.s.h.',
      },
      30: { // D then E: climbs to B, rests, pickup
        lead: 'D5/2 F#5/2 A5/2 B5/2 A5/4 F#5/4  G#5/4 E5/2 G#5/2 B5/4 -/2 C#5/1 D5/1',
        harm: `${offbeat('F#4', 'A4')} ${offbeat('G#4', 'B4')}`,
        bass: 'D2/4 A2/4 D3/4 A2/4  E2/4 B2/4 E3/4 G#2/4',
        drums: 'k.h.s.h.k.h.s.h.' + 'k.h.s.h.k.hhs.s.',
      },
    },
  },

  // ---- song 7, TITLE: the game's main motif ----
  // A pattern of its own (31), then the forest song's first 8 bars (patterns 0-3, free to
  // reuse). The intro adds parts in layers: melody and bass, then harmony and a
  // drum roll, then the full tune. Pattern 3 ends with a pickup (G A B) that
  // lands on this intro's first note, C6.
  {
    n: 7, bpm: 132, order: [31, 0, 1, 2, 3],
    sound: { lead: { duty: 2, vol: 10 }, harm: { duty: 1, vol: 6 }, bass: { vol: 13 } },
    patterns: {
      31: {
        lead: 'C6/4 G5/4 E5/4 G5/4  D6/6 B5/2 G5/4 C5/2 D5/2',   // C D lead into the motif's E
        harm: '-/16 B4/16',
        bass: 'C2/16 G1/16',
        drums: '................' + 'k...k...s.s.ssss',
      },
    },
  },
];

/** Write patterns 12-31 and songs 1-7 into a cart that already has Coin Hop's song. */
export function addMusic(cart) {
  for (const { n, bpm, order, sound, patterns } of SONGS) {
    for (const [p, parts] of Object.entries(patterns)) {
      if (+p < 12 || +p > 31) throw new Error(`music: pattern ${p} is outside 12-31`);
      [['lead', 0], ['harm', 1], ['bass', 2]].forEach(([part, ch]) => {
        const [text, opts] = Array.isArray(parts[part]) ? parts[part] : [parts[part], {}];
        pattern(cart, +p, ch, seq(text), { ...sound[part], ...opts });
      });
      beat(cart, +p, parts.drums);
    }
    song(cart, n, { bpm, order });
  }
}

// ---------------------------------------------------------------------
//  Jingles, for play(ch, notes, opts). Here each step is an 8th note:
//  "-" holds the note one step longer, "." is a rest. The game stops the
//  music, then starts every entry of a jingle at once (one per channel).
//  Lengths: steps x 30 / bpm seconds.
// ---------------------------------------------------------------------
export const JINGLES = {
  // About 2 s: a slow chromatic droop ("wah-wah"), a wobbly bass, then two
  // little "bup bup" notes to end on a smile.
  died: [
    { ch: 0, notes: 'E5 D#5 D5 C#5 C5 - . G4 . C4 - .', opts: { bpm: 180, duty: 1, vol: 0.5 } },
    { ch: 2, notes: 'C3 - - - F#2 - . G2 . C2 - .', opts: { bpm: 180, vol: 0.6 } },
  ],
  // About 3.7 s: a gentle fall in A minor (A minor, F, E, A minor), held at the end.
  gameOver: [
    { ch: 0, notes: 'E5 - D5 C5 - B4 - G#4 A4 - - - - .', opts: { bpm: 112, duty: 2, vol: 0.5 } },
    { ch: 1, notes: 'C5 - B4 A4 - G#4 - E4 C4 - - - - .', opts: { bpm: 112, duty: 1, vol: 0.3 } },
    { ch: 2, notes: 'A2 - - F2 - E2 - - A1 - - - - .', opts: { bpm: 112, vol: 0.6 } },
  ],
  // About 2.2 s: up the C chord, a step through F and G, and a held top C.
  clear: [
    { ch: 0, notes: 'G4 C5 E5 G5 . F5 A5 . G5 B5 C6 - - - .', opts: { bpm: 200, duty: 2, vol: 0.5 } },
    { ch: 1, notes: 'E4 G4 C5 E5 . D5 F5 . D5 G5 E5 - - - .', opts: { bpm: 200, duty: 1, vol: 0.3 } },
    { ch: 2, notes: 'C3 . . . . F2 . . G2 . C2 - - - .', opts: { bpm: 200, vol: 0.6 } },
  ],
  // About 4 s: a fanfare in three steps (C, F, G) that lands on a long C chord.
  worldClear: [
    { ch: 0, notes: 'C5 C5 G5 - E5 G5 C6 - A5 - F5 A5 D6 - B5 - C6 - - - .', opts: { bpm: 160, duty: 2, vol: 0.5 } },
    { ch: 1, notes: 'E4 E4 E5 - C5 E5 G5 - F5 - C5 F5 A5 - G5 - E5 - - - .', opts: { bpm: 160, duty: 1, vol: 0.3 } },
    { ch: 2, notes: 'C2 . C3 . C2 . C3 . F2 . F3 . F2 . G2 . C2 - - - .', opts: { bpm: 160, vol: 0.6 } },
  ],
  // A 0.2 s blip: two notes a 4th apart.
  pause: [
    { ch: 0, notes: 'B5 E6', opts: { bpm: 300, duty: 1, vol: 0.4 } },
  ],
  // Half a second: a quick climb up the C chord.
  oneUp: [
    { ch: 0, notes: 'C6 E6 G6 C7 G6 C7', opts: { bpm: 360, duty: 2, vol: 0.45 } },
  ],
};
