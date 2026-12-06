// =====================================================================
//  Demo game: PIPE DREAMER (pipe-laying puzzle)
// =====================================================================

import { makeCart, sfxList } from './util.js';

const CODE = `// =============================================
//  PIPE DREAMER: lay pipe before the water arrives
// =============================================
// Controls: arrows move the cursor, Z places the next pipe,
// X makes the water flow faster when you're ready.
// The water starts flowing from the tap after a countdown.
// Fill enough pipes (NEED) before it spills to clear the level.
//
// Big ideas in this cart:
//  * BITMASKS: a pipe's openings are 4 on/off bits (N E S W)
//  * Following a path one tile at a time
//  * A queue: the upcoming pieces
//  * Random choices with weights (some pieces are more common)

// ---------- tuning knobs ----------
const START_COUNTDOWN = 900;  // frames before the water flows (60 = 1 second)
const START_FLOW = 0.12;      // pixels per frame the water moves at level 1
const FAST_FLOW = 1.5;        // speed when you press X
const QUEUE_LEN = 5;

// ---------- the board ----------
const COLS = 8, ROWS = 7, T = 16;     // 8x7 tiles of 16x16 pixels
const BX = 30, BY = 16;

// Directions as bits. A pipe's "mask" adds up the sides that are open:
//   a straight left-right pipe is E + W = 2 + 8 = 10.
const N = 1, E = 2, S = 4, W = 8;
const DIRS = [N, E, S, W];
const DX = { 1: 0, 2: 1, 4: 0, 8: -1 };
const DY = { 1: -1, 2: 0, 4: 1, 8: 0 };
const OPPOSITE = { 1: S, 2: W, 4: N, 8: E };

// Pieces with weights: bigger weight = shows up more often.
const PIECES = [
  { mask: E | W, weight: 3 },   // ─
  { mask: N | S, weight: 3 },   // │
  { mask: N | E, weight: 2 },   // └
  { mask: E | S, weight: 2 },   // ┌
  { mask: S | W, weight: 2 },   // ┐
  { mask: W | N, weight: 2 },   // ┘
  { mask: 15, weight: 1 },      // ┼ (water goes straight through, twice!)
];

let state, timer, level, score, best, newBest;
let board, queue, cursor, head, countdown, flowSpeed, filled, need, held;

function init() {
  best = load("best", 0);
  state = "title";
  timer = 0;
  level = 0;
  board = [];
}

function startGame() {
  level = 0;
  score = 0;
  newBest = false;
  startLevel();
}

function startLevel() {
  board = [];
  for (let y = 0; y < ROWS; y++) {
    const row = [];
    for (let x = 0; x < COLS; x++) row.push({ mask: 0, wet: 0, rock: false, source: false });
    board.push(row);
  }
  // the tap: somewhere away from the edges, pointing into the board
  const sx = 1 + rndi(COLS - 2), sy = 1 + rndi(ROWS - 2);
  const dir = DIRS[rndi(4)];
  board[sy][sx] = { mask: dir, wet: 0, rock: false, source: true };
  // rocks from level 2 on: tiles you can't build on
  for (let i = 0; i < min(level * 2, 10); i++) {
    const x = rndi(COLS), y = rndi(ROWS);
    const t = board[y][x];
    const inFront = x === sx + DX[dir] && y === sy + DY[dir];
    if (!t.source && !inFront) t.rock = true;
  }
  queue = [];
  for (let i = 0; i < QUEUE_LEN; i++) queue.push(randomPiece());
  cursor = { x: 0, y: 0 };
  held = {};
  // the water starts inside the tap, half way through it (p = 8)
  head = { x: sx, y: sy, from: 0, to: dir, p: 8 };
  countdown = max(300, START_COUNTDOWN - level * 90);
  flowSpeed = START_FLOW + level * 0.02;
  need = min(24, 6 + level * 2);
  filled = 0;
  state = "play";
  timer = 0;
}

// Weighted random: roll a number up to the total weight, then walk
// the list until the roll is used up.
function randomPiece() {
  let total = 0;
  for (const p of PIECES) total += p.weight;
  let roll = rnd(total);
  for (const p of PIECES) {
    roll -= p.weight;
    if (roll < 0) return p.mask;
  }
  return PIECES[0].mask;
}

// Held arrow keys repeat, so the cursor glides.
function repeat(b) {
  if (!btn(b)) { held[b] = 0; return false; }
  held[b] = (held[b] || 0) + 1;
  return held[b] === 1 || (held[b] > 12 && held[b] % 4 === 0);
}

// =============================================
//  UPDATE
// =============================================
function update() {
  timer++;
  if (state === "title" || state === "over") {
    if (timer > 40 && btnp("a")) { startGame(); sfx(6); }
    return;
  }
  if (state === "clear") {
    if (timer > 120) { level++; startLevel(); }
    return;
  }

  // ----- the cursor and placing pipes -----
  if (repeat("left")) { cursor.x = max(0, cursor.x - 1); sfx(0); }
  if (repeat("right")) { cursor.x = min(COLS - 1, cursor.x + 1); sfx(0); }
  if (repeat("up")) { cursor.y = max(0, cursor.y - 1); sfx(0); }
  if (repeat("down")) { cursor.y = min(ROWS - 1, cursor.y + 1); sfx(0); }
  if (btnp("a")) place();

  // ----- the water -----
  if (countdown > 0) {
    countdown--;
    if (countdown > 0 && countdown <= 180 && countdown % 60 === 0) sfx(6);   // tick... tick...
    if (btnp("b")) countdown = 0;
  } else {
    const speed = btn("b") ? FAST_FLOW : flowSpeed;
    head.p += speed;
    if (head.p >= T) flowOn();
  }

  watch("head", head.x + "," + head.y + " p=" + flr(head.p));
  watch("countdown", countdown);
  watch("filled", filled + "/" + need);
  hitbox(BX + cursor.x * T, BY + cursor.y * T, T, T, 12);
}

function place() {
  const t = board[cursor.y][cursor.x];
  // can't build on the tap, rocks, or pipes that already have water in them
  if (t.source || t.rock || t.wet || (head.x === cursor.x && head.y === cursor.y)) { sfx(7); return; }
  if (t.mask) { score = max(0, score - 10); sfx(2); }   // replacing costs points
  else sfx(1);
  t.mask = queue.shift();
  queue.push(randomPiece());
}

// The water reached the end of its tile: find the next one.
function flowOn() {
  const t = board[head.y][head.x];
  t.wet |= head.from | head.to;           // both arms we passed through are now full of water
  const nx = head.x + DX[head.to], ny = head.y + DY[head.to];
  const from = OPPOSITE[head.to];         // we enter the next tile from the opposite side
  const next = nx >= 0 && ny >= 0 && nx < COLS && ny < ROWS ? board[ny][nx] : null;

  // spill! no pipe there, or it doesn't open towards us
  if (!next || next.rock || !(next.mask & from)) return spill();

  // which way out? a cross goes straight on; any other pipe takes its other opening
  const to = next.mask === 15 ? head.to : next.mask & ~from;
  if (next.mask === 15 && next.wet & (from | to)) return spill();   // already crossed this way
  const crossBonus = next.mask === 15 && next.wet;
  head = { x: nx, y: ny, from: from, to: to, p: 0 };
  filled++;
  score += crossBonus ? 50 : 10;
  sfx(3);
}

function spill() {
  head.p = T;
  if (filled >= need) {
    state = "clear";
    score += (filled - need) * 20 + 100;   // bonus for going beyond the target
    sfx(5);
  } else {
    state = "over";
    sfx(4);
    if (score > best) { best = score; newBest = true; save("best", best); }
  }
  timer = 0;
}

// =============================================
//  DRAW
// =============================================
function center(s, y, c, scale = 1) {
  print(s, flr(80 - textw(s) * scale / 2), y, c, scale);
}

// Draw the pipe arms of a mask. Each arm goes from the center to one side.
//   inset 0 = the whole pipe (5 wide), inset 1 = the channel inside (3 wide)
function arms(px, py, mask, c, inset) {
  const a = 5 + inset, w = 6 - inset * 2;
  for (const d of DIRS) {
    if (!(mask & d)) continue;
    if (d === N) rectfill(px + a, py, w, 8, c);
    if (d === S) rectfill(px + a, py + 8, w, 8, c);
    if (d === W) rectfill(px, py + a, 8, w, c);
    if (d === E) rectfill(px + 8, py + a, 8, w, c);
  }
  if (mask) rectfill(px + a, py + a, w, w, c);
}

// Part of one arm filled with water, measured from the outer edge (len 0-8)
function partArm(px, py, d, len, fromEdge, c) {
  const l = flr(len);
  if (l <= 0) return;
  if (d === N) rectfill(px + 6, fromEdge ? py : py + 8 - l, 4, l, c);
  if (d === S) rectfill(px + 6, fromEdge ? py + 16 - l : py + 8, 4, l, c);
  if (d === W) rectfill(fromEdge ? px : px + 8 - l, py + 6, l, 4, c);
  if (d === E) rectfill(fromEdge ? px + 16 - l : px + 8, py + 6, l, 4, c);
}

function drawTile(t, px, py, x, y) {
  rectfill(px, py, T, T, (x + y) % 2 ? 14 : 15);   // grass checkerboard
  if (t.rock) {
    circfill(px + 8, py + 9, 6, 27);
    circfill(px + 7, py + 8, 4, 28);
    return;
  }
  if (t.source) {
    rectfill(px + 3, py + 3, 10, 10, 8);
    rect(px + 3, py + 3, 10, 10, 7);
  }
  arms(px, py, t.mask, 4, 0);
  arms(px, py, t.mask, 1, 1);
  arms(px, py, t.wet, 20, 1);   // the full arms: water!
  if (t.source) circfill(px + 8, py + 8, 2, 21);
}

function draw() {
  cls(0);
  if (state === "title") return drawTitle();

  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) drawTile(board[y][x], BX + x * T, BY + y * T, x, y);

  // the water's moving front
  const hx = BX + head.x * T, hy = BY + head.y * T;
  if (head.from) partArm(hx, hy, head.from, min(head.p, 8), true, 21);
  if (head.p > 8) {
    rectfill(hx + 6, hy + 6, 4, 4, 21);
    partArm(hx, hy, head.to, head.p - 8, false, 21);
  }

  // cursor: a blinking frame, with a ghost of the piece you'd place
  const cx = BX + cursor.x * T, cy = BY + cursor.y * T;
  if (state === "play") {
    arms(cx, cy, queue[0], 3, 0);
    rect(cx, cy, T, T, frame() % 30 < 20 ? 12 : 13);
  }

  // the queue of upcoming pieces, next one at the top
  print("NEXT", 4, 16, 3);
  for (let i = 0; i < QUEUE_LEN; i++) {
    const py = 24 + i * 18;
    rectfill(6, py, T, T, i === 0 ? 15 : 14);
    arms(6, py, queue[i], i === 0 ? 5 : 3, 0);
    arms(6, py, queue[i], 1, 1);
  }

  // HUD
  print("LV " + (level + 1), 2, 3, 12);
  print("SCORE " + score, 28, 3, 5);
  print("NEED " + max(0, need - filled), 120, 3, filled >= need ? 16 : 8);
  if (countdown > 0) {
    const w = flr(countdown / max(300, START_COUNTDOWN - level * 90) * 128);
    rectfill(BX, 132, 128, 4, 1);
    rectfill(BX, 132, w, 4, countdown < 180 ? 8 : 20);
    print("WATER IN " + ceil(countdown / 60) + "  ({B}: NOW)", BX, 138, 3);
  } else {
    print("{B}: FASTER", BX, 136, 3);
  }

  if (state === "clear") {
    rectfill(30, 56, 100, 30, 0);
    rect(30, 56, 100, 30, 16);
    center("LEVEL CLEAR!", 62, 16, 1);
    center(filled + " PIPES FILLED", 74, 5);
  }
  if (state === "over") {
    rectfill(24, 46, 112, 52, 0);
    rect(24, 46, 112, 52, 8);
    center("SPILLED!", 52, 8, 2);
    center("SCORE " + score, 68, 5);
    center(newBest ? "NEW BEST!" : "BEST " + best, 78, newBest ? 12 : 3);
    if (timer > 40 && frame() % 40 < 26) center("PRESS {A}", 88, 5);
  }
}

function drawTitle() {
  // a decorative pipe that fills up over and over
  const path = [[1, 2, E | W], [2, 2, W | S], [2, 3, N | E], [3, 3, W | E], [4, 3, W | N], [4, 2, S | E], [5, 2, W | E], [6, 2, W | S], [6, 3, N | S]];
  const wetCount = flr(t() * 3) % (path.length + 3);
  path.forEach(([x, y, m], i) => {
    const px = 16 + x * T, py = 10 + y * T;
    arms(px, py, m, 4, 0);
    arms(px, py, m, 1, 1);
    if (i < wetCount) arms(px, py, m, 20, 1);
  });
  center("PIPE DREAMER", 86, 20, 2);
  center("BEST " + best, 104, 12);
  if (frame() % 50 < 34) center("PRESS {A} TO START", 116, 5);
  center("{DPAD} MOVE  {A} PLACE  {B} HURRY", 132, 3);
}
`;

export function build() {
  const cart = makeCart('pipe dreamer', CODE);
  sfxList(cart, [
    { inst: 1, speed: 1, pitch: [34], vol: [4] },                                   // 0 cursor
    { inst: 2, speed: 2, pitch: [24, 31], vol: [10, 6] },                           // 1 place
    { inst: 5, speed: 2, pitch: [36, 30, 24], vol: [10, 7, 3] },                    // 2 replace
    { inst: 4, speed: 2, pitch: [26, 31, 33], vol: [8, 7, 4] },                     // 3 water fills a pipe
    { inst: 5, speed: 4, pitch: [30, 28, 26, 24, 22, 20, 18, 16], vol: [12, 12, 11, 10, 9, 7, 5, 3] }, // 4 spill
    { inst: 2, speed: 4, pitch: [24, 28, 31, 36, 40, 43, 48], vol: [10, 10, 10, 12, 10, 10, 12] },    // 5 level clear
    { inst: 1, speed: 3, pitch: [43], vol: [8] },                                   // 6 tick / start
    { inst: 0, speed: 2, pitch: [12, 12], vol: [10, 6] },                           // 7 can't place
  ]);
  return cart;
}

export const lesson = {
  id: 'pipes',
  title: 'Pipe Dreamer',
  genre: 'Pipe puzzle',
  level: 'Beginner',
  summary: 'Bitmasks, following a path tile by tile, a piece queue, weighted random.',
  build,
  doc: [
    ['h1', 'Pipe Dreamer: lay pipe before the water arrives'],
    ['p', 'A tap sits somewhere on the board. After a countdown, water starts flowing out of it. You place pipe pieces, in the order the queue gives you, to build the longest path you can. When the water reaches an open end, it spills. Fill at least <b>NEED</b> pipes before that to clear the level.'],
    ['p', 'Controls: <b>arrows</b> move the cursor, <b>Z</b> places the next piece (on top of an old dry pipe if you like, for 10 points), <b>X</b> starts the water early or speeds it up.'],
    ['h2', 'What you\'ll learn'],
    ['ul', [
      'Bitmasks: packing several yes/no facts into one number',
      'Following a path from tile to tile',
      'A queue of upcoming pieces',
      'Weighted random choices',
      'Animating progress smoothly within a tile',
    ]],

    ['h2', '1. Pipes as bitmasks'],
    ['p', 'A pipe tile can be open on any of four sides. We give each side a number that is a power of two: <code>N = 1</code>, <code>E = 2</code>, <code>S = 4</code>, <code>W = 8</code>. A pipe\'s <b>mask</b> is the sum of its open sides:'],
    ['table', [
      ['Pipe', 'Open sides', 'Mask'],
      ['─ straight', 'E + W', '2 + 8 = 10'],
      ['│ straight', 'N + S', '1 + 4 = 5'],
      ['┌ corner', 'E + S', '2 + 4 = 6'],
      ['┼ cross', 'all four', '15'],
    ]],
    ['p', 'Because each side is a different power of two, the sum never mixes them up. Two operators read and change single sides:'],
    ['code', `mask & W        // not 0 if the west side is open ("and")
wet |= E        // mark the east arm as wet ("or")
mask & ~from    // every open side EXCEPT the one we came from`],
    ['tip', 'Bitmasks are everywhere in games: sprite flags in Retromium are exactly this: 8 on/off bits in one number.'],

    ['h2', '2. Following the water'],
    ['p', 'The water\'s front is <code>head</code>: which tile it\'s in, which side it came <code>from</code>, which side it goes <code>to</code>, and how far through the tile it is (<code>p</code>, 0 to 16 pixels). Every frame <code>p</code> grows. When it reaches 16, <code>flowOn()</code> looks at the neighbouring tile:'],
    ['ul', [
      'Step to the neighbour in the <code>to</code> direction.',
      'We enter it from the <b>opposite</b> side (leaving east means arriving from the west).',
      'If there\'s no pipe or it isn\'t open on that side: <b>spill</b>.',
      'Otherwise the way out is its other opening (a cross goes straight on).',
    ]],
    ['p', 'This "look at the next cell, decide, move" loop is how lots of things travel on grids: snakes, trains, conveyor belts, even simple enemy patrols.'],

    ['h2', '3. Smooth movement inside a tile'],
    ['p', 'Even though the logic is tile-by-tile, the water animates pixel-by-pixel: <code>partArm()</code> draws the entry arm growing for the first 8 pixels of <code>p</code>, then the center, then the exit arm. Separating the <i>logic</i> (which tile) from the <i>look</i> (how far along) is a common trick.'],

    ['h2', '4. The queue'],
    ['p', 'The upcoming pieces are an array. Placing takes the first one with <code>queue.shift()</code> and adds a new random one at the end with <code>queue.push()</code>. First in, first out, like a line at a shop.'],

    ['h2', '5. Weighted random'],
    ['p', 'Straight pipes should appear more often than crosses. Each piece has a weight; <code>randomPiece()</code> rolls a number up to the total weight and walks the list subtracting weights until the roll runs out. A piece with weight 3 is three times as likely as one with weight 1.'],

    ['h2', 'Tuning table'],
    ['table', [
      ['Constant', 'Default', 'Effect'],
      ['<code>START_COUNTDOWN</code>', '900', 'Thinking time before the water flows (15 s)'],
      ['<code>START_FLOW</code>', '0.12', 'Water speed in pixels per frame'],
      ['<code>QUEUE_LEN</code>', '5', 'How far ahead you can see'],
      ['weights in <code>PIECES</code>', '3/2/1', 'Make crosses common for an easier game'],
    ]],

    ['h2', 'Common bugs'],
    ['ul', [
      '<b>Water flows backwards.</b> Remember to enter from <code>OPPOSITE[to]</code>, not <code>to</code>.',
      '<b>Using <code>&&</code> instead of <code>&</code>.</b> <code>&&</code> is "and" for true/false, while <code>&</code> compares the bits. <code>2 && 4</code> is 4 (both are "true"), but <code>2 & 4</code> is 0 (no open side in common).',
      '<b>Placing on the water.</b> Wet tiles and the current tile must be locked, or you could reroute water that is already flowing.',
    ]],

    ['h2', 'Try this'],
    ['ul', [
      'Add a "reservoir" tile that holds the water for 3 seconds.',
      'Add bonus tiles: if the water passes through, score +200.',
      'Make the board bigger: change <code>COLS</code> and <code>ROWS</code> and use 8x8 tiles.',
      'Show a little splash animation where the water spills.',
    ]],
  ],
};
