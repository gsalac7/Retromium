// =====================================================================
//  Demo game: RHYTHM RANGER (rhythm game)
// =====================================================================

import { makeCart, bigSprite, sfxList } from './util.js';

const CODE = `// =============================================
//  RHYTHM RANGER: hit the arrows on the beat
// =============================================
// Controls: the arrow keys, when an arrow reaches the line at the bottom.
// On the title screen, left/right change the timing OFFSET if
// your hits feel early or late.
//
// Big ideas in this cart:
//  * TIME is everything: one clock (songFrame) drives the music,
//    the scrolling arrows and the judging.
//  * The game plays its own music, step by step, so sound and
//    picture can never drift apart.
//  * A CHART is just data: text that says which arrow, when.
//  * Timing windows: how close is close enough?

// ---------- tuning knobs ----------
const STEP = 8;            // frames per 16th note: 60 * 60 / (112.5 bpm * 4) = 8
const SPEED = 1.6;         // pixels per frame the arrows move
const WINDOWS = [3, 6, 9]; // frames early/late for PERFECT, GOOD, OK
const HIT_Y = 116;         // the line you hit arrows on

// ---------- the chart ----------
// 4 lanes (LEFT, DOWN, UP, RIGHT). Each string is 2 bars = 32 sixteenth notes,
// written in groups of 4 (one beat). x = an arrow, . = nothing.
const SECTIONS = [
  [ // A: on the beat
    "x... .... .... .... x... .... .... ....",
    ".... .... x... .... .... .... x... ....",
    ".... x... .... .... .... x... .... ....",
    ".... .... .... x... .... .... .... x...",
  ],
  [ // B: eighth notes
    "x... .... x... x... .... .... x... ....",
    ".... x... .... x... .... x... .... x...",
    "..x. .... .... ..x. ..x. .... ..x. ....",
    ".... ..x. .... .... x... ..x. .... ..x.",
  ],
  [ // C: sixteenths
    "x... x... x.x. .... x... .... x.x. x...",
    ".x.. .... x... ..x. ..x. .... ..x. ....",
    "..x. .... ..x. ..x. .... x... ..x. ....",
    "...x .... ..x. .... x... x.x. .... x.x.",
  ],
  [ // D: the finale
    "x.x. x.x. .... .... x... x... x... x...",
    ".... .... x.x. x.x. ..x. ..x. ..x. ..x.",
    "x... x... x... x... x.x. x.x. x.x. x.x.",
    ".... .... .... .... .... .... .... ...x",
  ],
];
const ORDER = [0, 0, 1, 1, 2, 1, 2, 3];   // which sections, in which order

// The music: one chord per bar, cycling. [root note, minor?]
const CHORDS = [[45, true], [41, false], [48, false], [43, false]];   // A minor, F, C, G

const LANES = ["left", "down", "up", "right"];
const LANE_X = [40, 60, 80, 100];
const LANE_COLORS = [24, 20, 16, 8];

let state, timer, best, offset, songFrame, notes, endFrame;
let score, combo, maxCombo, energy, counts, judgement, flashes, cheer;

function init() {
  best = load("best", 0);
  offset = load("offset", 0);
  state = "title";
  timer = 0;
  notes = buildNotes();
}

// Turn the chart text into a list of notes, each with a time in frames.
function buildNotes() {
  const list = [];
  ORDER.forEach((sec, i) => {
    SECTIONS[sec].forEach((text, lane) => {
      const steps = text.replace(/ /g, "");
      if (steps.length !== 32) throw new Error("section " + sec + " lane " + lane + " has " + steps.length + " steps, not 32");
      for (let s = 0; s < 32; s++) {
        if (steps[s] === "x") list.push({ lane, t: (i * 32 + s) * STEP, done: false });
      }
    });
  });
  return list.sort((a, b) => a.t - b.t);
}

function startSong() {
  notes = buildNotes();
  songFrame = -64;                     // two bars... of counting in
  endFrame = ORDER.length * 32 * STEP + 90;
  score = 0; combo = 0; maxCombo = 0; energy = 50;
  counts = { PERFECT: 0, GOOD: 0, OK: 0, MISS: 0 };
  judgement = null;
  flashes = [0, 0, 0, 0];
  cheer = 0;
  state = "play";
}

// =============================================
//  UPDATE
// =============================================
function update() {
  timer++;
  if (state === "title" || state === "results") {
    if (state === "title") {
      if (btnp("left")) { offset--; save("offset", offset); sfx(0); }
      if (btnp("right")) { offset++; save("offset", offset); sfx(0); }
    }
    if (timer > 30 && btnp("a")) startSong();
    return;
  }

  songFrame++;
  if (songFrame % STEP === 0) playStep(songFrame / STEP);   // the band plays

  // presses: find the closest unhit arrow in that lane
  LANES.forEach((b, lane) => {
    if (!btnp(b)) return;
    flashes[lane] = 6;
    let target = null;
    for (const n of notes) {
      if (n.done || n.lane !== lane) continue;
      const diff = abs(songFrame - (n.t + offset));
      if (diff <= WINDOWS[2] && (!target || diff < abs(songFrame - (target.t + offset)))) target = n;
    }
    if (target) judge(target, abs(songFrame - (target.t + offset)));
  });

  // arrows that went past the line without being hit
  for (const n of notes) {
    if (!n.done && songFrame > n.t + offset + WINDOWS[2]) miss(n);
  }

  for (let i = 0; i < 4; i++) if (flashes[i] > 0) flashes[i]--;
  if (judgement) { judgement.t--; if (judgement.t <= 0) judgement = null; }
  if (cheer > 0) cheer--;

  if (energy <= 0) { state = "results"; timer = 0; failed(); return; }
  if (songFrame >= endFrame) { state = "results"; timer = 0; finish(); }

  watch("songFrame", songFrame);
  watch("step", flr(songFrame / STEP));
  watch("offset", offset);
  watch("combo", combo);
  watch("energy", energy);
}

function judge(n, diff) {
  n.done = true;
  const name = diff <= WINDOWS[0] ? "PERFECT" : diff <= WINDOWS[1] ? "GOOD" : "OK";
  counts[name]++;
  combo++;
  maxCombo = max(maxCombo, combo);
  score += { PERFECT: 100, GOOD: 70, OK: 40 }[name] * (1 + flr(combo / 10) * 0.1);   // combo bonus
  energy = min(100, energy + { PERFECT: 2, GOOD: 1, OK: 0 }[name]);
  judgement = { text: name, c: name === "PERFECT" ? 12 : name === "GOOD" ? 16 : 20, t: 24 };
  if (combo % 25 === 0) { cheer = 40; sfx(2); }
}

function miss(n) {
  n.done = true;
  counts.MISS++;
  combo = 0;
  energy -= 8;
  judgement = { text: "MISS", c: 8, t: 24 };
  sfx(1);
}

function finish() {
  score = flr(score);
  if (score > best) { best = score; save("best", best); }
  sfx(3);
}

function failed() {
  score = flr(score);
  sfx(4);
}

// =============================================
//  THE BAND: played one 16th note at a time
// =============================================
function playStep(step) {
  if (step < 0) {                                  // count-in: a click on every beat
    if (step % 4 === 0) sound(3, 80, 0.03, 0.3);
    return;
  }
  const s = step % 16;                             // position inside the bar
  const [root, minor] = CHORDS[flr(step / 16) % CHORDS.length];
  const third = minor ? 3 : 4;
  const section = flr(step / 32);
  // drums: kick on every beat, a hi-hat in between
  if (s % 4 === 0) sound(3, 30, 0.08, 0.6, { decay: true });
  else if (s % 4 === 2) sound(3, 90, 0.03, 0.25);
  // bass on the wave channel: root on eighth notes, jumping up an octave
  if (s % 2 === 0) sound(2, root + (s % 8 === 6 ? 12 : 0), 0.13, 0.4);
  // a simple arpeggio (chord notes one after another), busier in later sections
  const arp = [0, third, 7, 12, 7, third];
  if (section >= 2 || s % 2 === 0) sound(1, root + 24 + arp[s % arp.length], 0.07, 0.12, { duty: 1 });
}

// =============================================
//  DRAW
// =============================================
function center(s, y, c, scale = 1) {
  print(s, flr(80 - textw(s) * scale / 2), y, c, scale);
}

// one arrow: sprite 1 points left (flip it for right), sprite 3 points up (flip for down)
function arrow(lane, x, y, pal) {
  const up = lane === 1 || lane === 2;
  spr(up ? 3 : 1, x, y, { w: 2, h: 2, flipX: lane === 3, flipY: lane === 1, pal });
}

function draw() {
  cls(0);
  if (state === "title") return drawTitle();
  if (state === "results") return drawResults();

  // the background pulses on every beat
  const pulse = 1 - ((songFrame + 64) % 32) / 32;
  for (let i = 0; i < 6; i++) {
    const r = 20 + i * 14 + pulse * 6;
    circ(80, 72, r, pulse > 0.8 && i % 2 ? 23 : 22);
  }

  // lanes and the hit line
  for (let lane = 0; lane < 4; lane++) {
    rectfill(LANE_X[lane], 0, 16, 144, flashes[lane] ? 1 : 0);
    arrow(lane, LANE_X[lane], HIT_Y, flashes[lane] ? 6 : 5);
  }

  // the arrows: where is each one? (time until it should be hit) x speed
  for (const n of notes) {
    if (n.done) continue;
    const y = HIT_Y - (n.t - songFrame) * SPEED;
    if (y < -16 || y > 150) continue;
    arrow(n.lane, LANE_X[n.lane], y, n.lane + 1);
  }

  if (judgement) center(judgement.text, 96 - (24 - judgement.t) / 4, judgement.c);
  if (combo >= 5) center(combo + " COMBO", 86, 5);
  if (songFrame < 0) center("" + ceil(-songFrame / 16), 50, 12, 3);

  // left panel: score and energy
  print("SCORE", 2, 4, 3);
  print("" + flr(score), 2, 11, 5);
  print("ENERGY", 2, 26, 3);
  rect(2, 33, 32, 6, 4);
  rectfill(3, 34, flr(30 * energy / 100), 4, energy < 25 ? 8 : 16);

  // right panel: the ranger dances on the beat
  const beat = flr((songFrame + 64) / 16) % 2;
  const happy = cheer > 0 || combo >= 10;
  spr(happy ? 7 : 5, 124, 60 - (beat ? 2 : 0) - (cheer > 0 ? abs(sin(t() * 10)) * 6 : 0), { w: 2, h: 2, flipX: beat === 1 });
  print(happy ? "YEAH!" : judgement && judgement.text === "MISS" ? "OOPS" : "", 122, 46, 12);
}

function drawTitle() {
  for (let lane = 0; lane < 4; lane++) arrow(lane, LANE_X[lane], 30 + sin(t() * 4 + lane) * 4, lane + 1);
  center("RHYTHM RANGER", 56, 12, 2);
  center("BEST " + best, 74, 5);
  center("OFFSET " + (offset > 0 ? "+" : "") + offset + " FRAMES  < >", 88, 3);
  if (frame() % 50 < 34) center("PRESS Z", 102, 5);
  center("HIT THE ARROWS ON THE LINE", 124, 3);
  center("WITH THE ARROW KEYS", 132, 3);
}

function drawResults() {
  const total = counts.PERFECT + counts.GOOD + counts.OK + counts.MISS || 1;
  const acc = (counts.PERFECT + counts.GOOD * 0.7 + counts.OK * 0.4) / total;
  const failedSong = energy <= 0;
  const grade = failedSong ? "F" : acc >= 0.95 ? "S" : acc >= 0.85 ? "A" : acc >= 0.7 ? "B" : acc >= 0.5 ? "C" : "D";
  center(failedSong ? "OUT OF ENERGY" : "SONG CLEAR!", 10, failedSong ? 8 : 16);
  center(grade, 24, grade === "S" ? 12 : 5, 4);
  print("PERFECT " + counts.PERFECT, 40, 56, 12);
  print("GOOD    " + counts.GOOD, 40, 64, 16);
  print("OK      " + counts.OK, 40, 72, 20);
  print("MISS    " + counts.MISS, 40, 80, 8);
  print("MAX COMBO " + maxCombo, 40, 92, 5);
  print("SCORE " + score, 40, 100, 5);
  center(score >= best && !failedSong ? "NEW BEST!" : "BEST " + best, 112, 12);
  if (timer > 40 && frame() % 40 < 26) center("PRESS Z", 126, 5);
}
`;

export function build() {
  const cart = makeCart('rhythm ranger', CODE, [
    [0, 5, 4, 3],      // P0
    [0, 22, 24, 25],   // P1 left arrows: purple
    [0, 18, 20, 21],   // P2 down: blue
    [0, 14, 16, 17],   // P3 up: green
    [0, 6, 8, 9],      // P4 right: red
    [0, 3, 2, 1],      // P5 the target arrows: dim gray
    [0, 5, 4, 5],      // P6 target arrows lit up
    [0, 26, 28, 15],   // P7 the ranger: brown, skin, green hat
  ]);
  bigSprite(cart, 1, 1, [   // arrow pointing left
    '0000000000000000', '0000001100000000', '0000012100000000', '0000122100000000',
    '0001223100000000', '0012233111111110', '0122333222222221', '1223333333333321',
    '1223333333333321', '0122333222222221', '0012233111111110', '0001223100000000',
    '0000122100000000', '0000012100000000', '0000001100000000', '0000000000000000']);
  bigSprite(cart, 3, 1, [   // arrow pointing up
    '0000000110000000', '0000001221000000', '0000012332100000', '0000123333210000',
    '0001223333221000', '0012233333322100', '0122333333332210', '1111123333211111',
    '0000123333210000', '0000123333210000', '0000123333210000', '0000123333210000',
    '0000123333210000', '0000123333210000', '0000122222210000', '0000011111100000']);
  bigSprite(cart, 5, 7, [   // the ranger
    '0000000000000000', '0000033333300000', '0000333333330000', '0003333333333300',
    '0000122222210000', '0000121221210000', '0000122222210000', '0000012222100000',
    '0001111111111000', '0012111111112100', '0120111111110210', '0200111111110020',
    '0000111001110000', '0000110000110000', '0000110000110000', '0001110000111000']);
  bigSprite(cart, 7, 7, [   // the ranger, cheering
    '0000000000000000', '0000033333300000', '0000333333330000', '0003333333333300',
    '0200122222210020', '0120121221210210', '0012122222212100', '0001212112121000',
    '0000111111110000', '0000111111110000', '0000111111110000', '0000111111110000',
    '0000111001110000', '0000110000110000', '0000110000110000', '0001110000111000']);
  sfxList(cart, [
    { inst: 1, speed: 1, pitch: [36], vol: [5] },                              // 0 menu tick
    { inst: 5, speed: 2, pitch: [20, 16], vol: [6, 3] },                       // 1 miss
    { inst: 2, speed: 2, pitch: [36, 40, 43, 48], vol: [7, 7, 7, 7] },         // 2 combo cheer
    { inst: 2, speed: 5, pitch: [24, 28, 31, 36, 31, 36, 40, 43], vol: [10, 10, 10, 12, 8, 10, 12, 12] }, // 3 song clear
    { inst: 2, speed: 6, pitch: [31, 30, 28, 26, 24, 19], vol: [12, 11, 10, 9, 8, 6] },              // 4 failed
  ]);
  return cart;
}

export const lesson = {
  id: 'rhythm',
  title: 'Rhythm Ranger',
  genre: 'Rhythm game',
  level: 'Intermediate',
  summary: 'One clock for music and picture, charts as data, timing windows, combos.',
  build,
  doc: [
    ['h1', 'Rhythm Ranger: hit the arrows on the beat'],
    ['p', 'Arrows fall down four lanes. Press the matching arrow key just as each one crosses the line at the bottom. Hits on the beat score more and build a combo; misses drain your energy. Survive the whole song!'],
    ['p', 'If your hits feel consistently early or late (wireless keyboards and some speakers add a delay), change <b>OFFSET</b> on the title screen with left/right.'],
    ['h2', 'What you\'ll learn'],
    ['ul', [
      'Keeping music and graphics in sync with one clock',
      'Writing music in code, one 16th note at a time',
      'Charts (levels) as plain text data',
      'Timing windows: PERFECT, GOOD, OK',
      'Combos, an energy bar and a grade at the end',
    ]],

    ['h2', '1. One clock for everything'],
    ['p', 'The most important rule in a rhythm game: <b>everything must agree on what time it is</b>. Here that\'s <code>songFrame</code>, which goes up by 1 every frame. The music, the arrows\' positions and the judging all come from it, so they can never drift apart.'],
    ['p', 'The tempo is chosen so the numbers stay whole: at 112.5 beats per minute a 16th note lasts exactly <b>8 frames</b> (<code>STEP</code>). So step <i>n</i> of the song happens at frame <code>n * 8</code>.'],

    ['h2', '2. The game is the band'],
    ['p', 'Instead of starting a song and hoping, the game plays the music itself. Every 8 frames <code>playStep()</code> runs and decides what to play on this 16th note using plain <code>sound()</code> calls:'],
    ['ul', [
      '<b>Drums</b> (noise channel): a low kick on every beat, a high hi-hat between them.',
      '<b>Bass</b> (wave channel): the chord\'s root note on every 8th note.',
      '<b>Arpeggio</b> (pulse channel): the chord\'s notes played one after another. It gets busier in later sections.',
    ]],
    ['p', 'The chords come from <code>CHORDS</code>: one per bar, A minor, F, C, G and around again. That\'s one of the most common chord loops in pop music. Notes are MIDI numbers (60 = middle C, +12 = one octave up), so <code>root + 7</code> is the chord\'s fifth.'],

    ['h2', '3. The chart is just text'],
    ['p', 'Each section is four strings, one per lane, with one character per 16th note, grouped in fours (one beat). <code>x</code> means an arrow:'],
    ['code', `"x... .... x... x... .... .... x... ....",   // LEFT
".... x... .... x... .... x... .... x...",   // DOWN`],
    ['p', '<code>buildNotes()</code> turns this into a list of <code>{ lane, t }</code> objects, where <code>t</code> is the frame the arrow should be hit. <code>ORDER</code> strings sections together into the whole song, like the order list in the MUSIC tab. It even checks each line is exactly 32 steps and throws a clear error if not: checking your data early saves a lot of confused debugging later.'],

    ['h2', '4. Where to draw an arrow'],
    ['p', 'An arrow due at frame <code>t</code> should be on the line when <code>songFrame</code> reaches <code>t</code>. Before that it\'s higher up, by how long there is to wait times the speed:'],
    ['code', `const y = HIT_Y - (n.t - songFrame) * SPEED;`],
    ['p', 'This is just distance = time × speed. There\'s no moving involved: we work out where each arrow must be from the clock, every frame.'],

    ['h2', '5. Timing windows'],
    ['p', 'Nobody presses on the exact frame. When you press a lane, the game finds the closest unhit arrow in that lane and measures how far off you were, in frames:'],
    ['table', [
      ['Off by', 'Rating', 'Points', 'Energy'],
      ['0-3 frames (±50 ms)', 'PERFECT', '100', '+2'],
      ['4-6 frames', 'GOOD', '70', '+1'],
      ['7-9 frames', 'OK', '40', '0'],
      ['missed', 'MISS', '0', '-8'],
    ]],
    ['p', 'An arrow more than 9 frames past the line counts as a miss. Every 10 combo adds 10% to the points.'],

    ['h2', '6. Latency and OFFSET'],
    ['p', 'Sound takes a moment to reach your ears, and key presses take a moment to reach the game. If everyone\'s hits land a bit late, the fix is to shift where the game <i>expects</i> them: <code>offset</code> frames is added to each arrow\'s time when judging. It\'s saved with <code>save("offset", ...)</code> so you only set it once.'],

    ['h2', 'Tuning'],
    ['table', [
      ['Constant', 'Default', 'Effect'],
      ['<code>SPEED</code>', '1.6', 'Scroll speed. Faster is easier to read, believe it or not'],
      ['<code>WINDOWS</code>', '3, 6, 9', 'Make them bigger for an easy mode'],
      ['<code>ORDER</code>', '', 'Rearrange or repeat sections'],
    ]],

    ['h2', 'Common bugs'],
    ['ul', [
      '<b>Music and arrows drift apart.</b> Two clocks. Use one counter for everything.',
      '<b>One press hits two arrows.</b> Judge only the closest arrow in that lane, and mark it <code>done</code>.',
      '<b>A chart line is the wrong length.</b> Validate data when you load it, with a helpful error message.',
    ]],

    ['h2', 'Try this'],
    ['ul', [
      'Write a new section E and add it to <code>ORDER</code>.',
      'Add "hold" arrows: a long tail you keep the button pressed for.',
      'Change <code>CHORDS</code> to another loop, like C, G, A minor, F.',
      'Make a second song with a faster <code>STEP</code> (6 frames = 150 bpm) and a song-select screen.',
    ]],
  ],
};
