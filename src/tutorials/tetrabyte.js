// =====================================================================
//  Demo game: TETRABYTE (falling-block puzzle)
// =====================================================================

import { makeCart, sprites, sfxList } from './util.js';

const CODE = `// =============================================
//  TETRABYTE: a falling-block puzzle
// =============================================
// Controls: left/right move, down drops faster, up drops instantly,
// Z rotates clockwise, X rotates the other way.
// Fill a whole row to clear it. Don't let the stack reach the top!
//
// Big ideas in this cart:
//  * A GRID stored as a 2D array: grid[y][x]
//  * Shapes as lists of cells, and ROTATION as a tiny formula
//  * "Does it fit?" as the one question behind every move
//  * Timers: gravity, lock delay and key repeat are all frame counters

// ---------- tuning knobs ----------
const START_SPEED = 48;    // frames per row at level 0 (60 = one row per second)
const SPEED_STEP = 4;      // how much faster each level is
const LOCK_DELAY = 30;     // frames a piece can slide on the floor before it locks
const REPEAT_DELAY = 10;   // hold left/right this long before it repeats
const REPEAT_RATE = 3;     // then move every 3 frames

// ---------- the board ----------
const COLS = 10, ROWS = 18, CELL = 8;
const BX = 40;             // board's left edge on screen

// Each piece: its box size and the cells it fills inside that box.
const PIECES = [
  { size: 4, cells: [[0, 1], [1, 1], [2, 1], [3, 1]] },   // the long bar
  { size: 2, cells: [[0, 0], [1, 0], [0, 1], [1, 1]] },   // the square
  { size: 3, cells: [[1, 0], [0, 1], [1, 1], [2, 1]] },   // the T
  { size: 3, cells: [[1, 0], [2, 0], [0, 1], [1, 1]] },   // the S
  { size: 3, cells: [[0, 0], [1, 0], [1, 1], [2, 1]] },   // the Z
  { size: 3, cells: [[0, 0], [0, 1], [1, 1], [2, 1]] },   // the J
  { size: 3, cells: [[2, 0], [0, 1], [1, 1], [2, 1]] },   // the L
];
const LINE_SCORES = [0, 40, 100, 300, 1200];

let state, timer, grid, piece, nextKind, bag;
let score, lines, level, best, newBest;
let fallTimer, lockTimer, lockMoves, clearing, clearTimer, held;

function init() {
  best = load("best", 0);
  state = "title";
  timer = 0;
  grid = emptyGrid();
}

function emptyGrid() {
  const g = [];
  for (let y = 0; y < ROWS; y++) g.push(new Array(COLS).fill(0));
  return g;
}

function startGame() {
  grid = emptyGrid();
  score = 0; lines = 0; level = 0;
  newBest = false;
  bag = [];
  clearing = [];
  held = { left: 0, right: 0 };
  nextKind = fromBag();
  spawn();
  state = "play";
}

// The "bag": shuffle all 7 pieces, deal them out, refill when empty.
// You never wait too long for the piece you need.
function fromBag() {
  if (bag.length === 0) {
    bag = [0, 1, 2, 3, 4, 5, 6];
    for (let i = bag.length - 1; i > 0; i--) {   // shuffle
      const j = rndi(i + 1);
      [bag[i], bag[j]] = [bag[j], bag[i]];
    }
  }
  return bag.pop();
}

function spawn() {
  const def = PIECES[nextKind];
  piece = { kind: nextKind, size: def.size, cells: def.cells.map((c) => c.slice()), x: def.size === 2 ? 4 : 3, y: 0 };
  nextKind = fromBag();
  fallTimer = 0;
  lockTimer = 0;
  lockMoves = 0;
  if (!fits(piece.cells, piece.x, piece.y)) gameOver();
}

// THE question: would these cells fit at (x, y)? Inside the walls and
// not overlapping a filled square. Every move just asks this first.
function fits(cells, x, y) {
  for (const [cx, cy] of cells) {
    const gx = x + cx, gy = y + cy;
    if (gx < 0 || gx >= COLS || gy >= ROWS) return false;
    if (gy >= 0 && grid[gy][gx]) return false;
  }
  return true;
}

// Rotating a cell clockwise in a size x size box: (x, y) -> (size-1-y, x)
function rotated(cells, size, dir) {
  return cells.map(([x, y]) => (dir > 0 ? [size - 1 - y, x] : [y, size - 1 - x]));
}

function tryMove(dx, dy) {
  if (!fits(piece.cells, piece.x + dx, piece.y + dy)) return false;
  piece.x += dx;
  piece.y += dy;
  touchedFloor();
  return true;
}

function tryRotate(dir) {
  if (piece.size === 2) return;                    // the square looks the same
  const cells = rotated(piece.cells, piece.size, dir);
  // "wall kicks": if it doesn't fit, try nudging it sideways
  for (const kick of [0, -1, 1, -2, 2]) {
    if (fits(cells, piece.x + kick, piece.y)) {
      piece.cells = cells;
      piece.x += kick;
      sfx(1);
      touchedFloor();
      return;
    }
  }
}

// Moving a piece that's resting on the floor gives you a little more time
// (but not forever, or you could stall the game).
function touchedFloor() {
  if (!fits(piece.cells, piece.x, piece.y + 1) && lockMoves < 15) {
    lockTimer = 0;
    lockMoves++;
  }
}

// Held buttons: move once, wait, then repeat quickly. Like typing.
function repeat(b) {
  if (!btn(b)) { held[b] = 0; return false; }
  held[b]++;
  return held[b] === 1 || (held[b] > REPEAT_DELAY && held[b] % REPEAT_RATE === 0);
}

// =============================================
//  UPDATE
// =============================================
function update() {
  timer++;
  if (state !== "play") {
    if (timer > 40 && btnp("a")) { startGame(); sfx(7); }
    return;
  }

  // rows flashing before they disappear
  if (clearing.length) {
    clearTimer--;
    if (clearTimer <= 0) removeLines();
    return;
  }

  if (repeat("left") && tryMove(-1, 0)) sfx(0);
  if (repeat("right") && tryMove(1, 0)) sfx(0);
  if (btnp("a")) tryRotate(1);
  if (btnp("b")) tryRotate(-1);

  if (btnp("up")) {                     // hard drop
    let n = 0;
    while (fits(piece.cells, piece.x, piece.y + 1)) { piece.y++; n++; }
    score += n * 2;
    sfx(6);
    lock();
    return;
  }

  // gravity: fall one row every "speed" frames (faster while holding down)
  const speed = btn("down") ? 2 : max(3, START_SPEED - level * SPEED_STEP);
  fallTimer++;
  if (fallTimer >= speed) {
    fallTimer = 0;
    if (fits(piece.cells, piece.x, piece.y + 1)) {
      piece.y++;
      if (btn("down")) score += 1;
    }
  }

  // resting on something? count down to locking it in place
  if (!fits(piece.cells, piece.x, piece.y + 1)) {
    lockTimer++;
    if (lockTimer >= LOCK_DELAY) lock();
  }

  watch("level", level);
  watch("speed", speed);
  watch("lockTimer", lockTimer);
  watch("bag", bag.join(","));
  for (const [cx, cy] of piece.cells) hitbox(BX + (piece.x + cx) * CELL, (piece.y + cy) * CELL, CELL, CELL, 5);
}

// Copy the piece into the grid, then look for full rows.
function lock() {
  for (const [cx, cy] of piece.cells) {
    const gy = piece.y + cy;
    if (gy < 0) { gameOver(); return; }   // locked above the top: you lose
    grid[gy][piece.x + cx] = piece.kind + 1;
  }
  sfx(2);
  clearing = [];
  for (let y = 0; y < ROWS; y++) if (grid[y].every((c) => c > 0)) clearing.push(y);
  if (clearing.length) {
    clearTimer = 20;
    sfx(clearing.length === 4 ? 4 : 3);
  } else {
    spawn();
  }
}

function removeLines() {
  // remove the full rows, then add empty rows at the top
  grid = grid.filter((row, y) => !clearing.includes(y));
  while (grid.length < ROWS) grid.unshift(new Array(COLS).fill(0));
  const n = clearing.length;
  score += LINE_SCORES[n] * (level + 1);
  lines += n;
  const newLevel = flr(lines / 10);
  if (newLevel > level) { level = newLevel; sfx(7); }
  clearing = [];
  spawn();
}

function gameOver() {
  state = "over";
  timer = 0;
  sfx(5);
  if (score > best) {
    best = score;
    newBest = true;
    save("best", best);
  }
}

// =============================================
//  DRAW
// =============================================
function center(s, x, y, c, scale = 1) {
  print(s, flr(x - textw(s) * scale / 2), y, c, scale);
}

// One square of a piece. Each piece has its own palette (1-7).
function block(kind, x, y) {
  spr(1, x, y, { pal: kind });
}

function draw() {
  cls(0);
  // a slowly scrolling checker background
  for (let y = -2; y < 19; y++) for (let x = 0; x < 20; x++) {
    if ((x + y) % 2) rectfill(x * 8, y * 8 + flr(t() * 4) % 16, 8, 8, 22);
  }
  // the well
  rectfill(BX - 2, 0, COLS * CELL + 4, 144, 2);
  rectfill(BX, 0, COLS * CELL, 144, 0);

  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const k = grid[y][x];
      if (!k) continue;
      if (clearing.includes(y)) rectfill(BX + x * CELL, y * CELL, CELL, CELL, clearTimer % 6 < 3 ? 5 : 12);
      else block(k, BX + x * CELL, y * CELL);
    }
  }

  if (state === "play" && !clearing.length) {
    // the ghost: where the piece would land
    let gy = piece.y;
    while (fits(piece.cells, piece.x, gy + 1)) gy++;
    for (const [cx, cy] of piece.cells) rect(BX + (piece.x + cx) * CELL + 1, (gy + cy) * CELL + 1, CELL - 2, CELL - 2, 2);
    for (const [cx, cy] of piece.cells) {
      if (piece.y + cy >= 0) block(piece.kind + 1, BX + (piece.x + cx) * CELL, (piece.y + cy) * CELL);
    }
  }

  drawPanels();

  if (state === "title") {
    rectfill(BX, 40, 80, 64, 0);
    center("TETRA", 80, 46, 12, 2);
    center("BYTE", 80, 60, 24, 2);
    center("BEST " + best, 80, 78, 5);
    if (frame() % 50 < 34) center("PRESS {A}", 80, 92, 5);
  }
  if (state === "over") {
    rectfill(BX, 48, 80, 48, 0);
    rect(BX, 48, 80, 48, 8);
    center("GAME OVER", 80, 54, 8);
    center("" + score, 80, 66, 5, 2);
    center(newBest ? "NEW BEST!" : "BEST " + best, 80, 80, newBest ? 12 : 3);
    if (timer > 40 && frame() % 40 < 26) center("PRESS {A}", 80, 88, 5);
  }
}

function drawPanels() {
  // left: score
  const lx = 3;
  print("SCORE", lx, 8, 24);
  print("" + (score || 0), lx, 16, 5);
  print("LINES", lx, 32, 24);
  print("" + (lines || 0), lx, 40, 5);
  print("LEVEL", lx, 56, 24);
  print("" + (level || 0), lx, 64, 5);
  print("BEST", lx, 80, 24);
  print("" + best, lx, 88, 12);

  // right: the next piece
  const rx = 124;
  print("NEXT", rx + 2, 8, 24);
  rectfill(rx, 16, 34, 26, 0);
  if (state === "play") {
    const def = PIECES[nextKind];
    const ox = rx + 17 - def.size * 4, oy = 29 - (def.size === 4 ? 12 : def.size * 4);
    for (const [cx, cy] of def.cells) block(nextKind + 1, ox + cx * CELL, oy + cy * CELL);
  }
  print("{A}/{B}", rx + 2, 110, 3);
  print("TURN", rx + 2, 117, 3);
  print("UP", rx + 2, 128, 3);
  print("DROP", rx + 2, 135, 3);
}
`;

export function build() {
  const cart = makeCart('tetrabyte', CODE, [
    [0, 5, 4, 3],      // P0
    [0, 21, 20, 19],   // P1 bar: cyan-blue
    [0, 13, 12, 11],   // P2 square: yellow
    [0, 25, 24, 23],   // P3 T: purple
    [0, 17, 16, 15],   // P4 S: green
    [0, 9, 8, 7],      // P5 Z: red
    [0, 21, 19, 18],   // P6 J: deep blue
    [0, 13, 11, 10],   // P7 L: orange
  ]);
  sprites(cart, {
    // a bevelled block: light top-left edge (1), body (2), dark bottom-right edge (3)
    1: [1, ['11111112', '12222223', '12222223', '12211223', '12211223', '12222223', '12222223', '23333333']],
  });
  sfxList(cart, [
    { inst: 1, speed: 1, pitch: [30], vol: [5] },                              // 0 move
    { inst: 2, speed: 1, pitch: [36, 40], vol: [6, 4] },                       // 1 rotate
    { inst: 5, speed: 2, pitch: [20, 16], vol: [8, 3] },                       // 2 lock
    { inst: 1, speed: 3, pitch: [36, 40, 43, 48], vol: [10, 10, 10, 8] },      // 3 lines
    { inst: 2, speed: 3, pitch: [36, 40, 43, 48, 43, 48, 52, 55], vol: [12, 12, 12, 12, 12, 12, 12, 10] }, // 4 four lines
    { inst: 2, speed: 6, pitch: [31, 30, 28, 26, 24, 19], vol: [12, 11, 10, 9, 8, 6] },              // 5 game over
    { inst: 5, speed: 2, pitch: [44, 30, 22], vol: [12, 8, 4] },               // 6 hard drop
    { inst: 2, speed: 3, pitch: [24, 31, 36, 43], vol: [10, 10, 10, 10] },     // 7 start / level up
  ]);
  return cart;
}

export const lesson = {
  id: 'tetrabyte',
  title: 'Tetrabyte',
  genre: 'Falling-block puzzle',
  level: 'Beginner',
  summary: 'Grids as 2D arrays, rotating shapes, "does it fit?", timers and key repeat.',
  build,
  doc: [
    ['h1', 'Tetrabyte: a falling-block puzzle'],
    ['p', 'Shapes made of four squares fall into a well. Move and rotate them so they fill complete rows; full rows vanish. It\'s a perfect puzzle game to learn from, because <b>everything happens on a grid</b>, and grids are one of the most useful tools in game programming.'],
    ['p', 'Controls: <b>left/right</b> move, <b>down</b> falls faster, <b>up</b> drops instantly, <b>Z</b> rotates clockwise and <b>X</b> the other way.'],
    ['h2', 'What you\'ll learn'],
    ['ul', [
      'Storing a grid as a 2D array, <code>grid[y][x]</code>',
      'Describing shapes as lists of cells',
      'Rotating with a one-line formula',
      'The "does it fit?" check that every move goes through',
      'Frame-counter timers: gravity, lock delay, key repeat',
      'A fair random order (the "bag")',
    ]],

    ['h2', '1. The grid'],
    ['p', 'The well is 10 squares wide and 18 tall. In code it\'s an array of 18 rows, each an array of 10 numbers: <code>0</code> means empty, <code>1</code>-<code>7</code> means a square from piece kind 1-7 (that number also picks its color).'],
    ['code', `grid[0][0]    // top-left square
grid[17][9]   // bottom-right square
grid[y][x] = 3;  // fill a square (y first: row, then column)`],
    ['tip', 'Grid squares and screen pixels are different units. Square <code>(x, y)</code> is drawn at pixel <code>(BX + x * 8, y * 8)</code>, because each square is 8 pixels and the well starts at pixel <code>BX</code>.'],

    ['h2', '2. Shapes as lists of cells'],
    ['p', 'Each piece is a few <code>[x, y]</code> pairs inside a small box. The T piece:'],
    ['code', `{ size: 3, cells: [[1, 0], [0, 1], [1, 1], [2, 1]] }
//  . X .
//  X X X
//  . . .`],
    ['p', 'The falling piece remembers its cells plus where its box is on the board (<code>piece.x</code>, <code>piece.y</code>). A cell\'s real square is <code>piece.x + cx</code>, <code>piece.y + cy</code>.'],

    ['h2', '3. Rotation in one line'],
    ['p', 'Turning a square box a quarter turn clockwise moves each cell from <code>(x, y)</code> to <code>(size - 1 - y, x)</code>. Try it on paper with the T above: <code>[1, 0]</code> (top middle) becomes <code>[2, 1]</code> (right middle). That\'s exactly a clockwise turn.'],
    ['code', `cells.map(([x, y]) => [size - 1 - y, x])`],

    ['h2', '4. "Does it fit?"'],
    ['p', 'This is the heart of the game. Before <i>any</i> move, rotation or fall, <code>fits()</code> checks the new position: every cell must be inside the walls and on an empty square. If it fits, do the move. If not, don\'t. There is no other collision code!'],
    ['code', `function tryMove(dx, dy) {
  if (!fits(piece.cells, piece.x + dx, piece.y + dy)) return false;
  piece.x += dx;
  piece.y += dy;
  return true;
}`],
    ['p', '<b>Wall kicks</b>: rotating next to a wall often doesn\'t fit. Rather than refusing, <code>tryRotate()</code> also tries the rotated shape shifted 1 or 2 squares left and right. That small kindness makes the game feel much better.'],

    ['h2', '5. Timers are just counters'],
    ['p', 'Since <code>update()</code> runs 60 times a second, counting frames measures time. Three timers run this game:'],
    ['ul', [
      '<b>Gravity</b>: <code>fallTimer</code> counts up; when it reaches the speed (48 frames at level 0), the piece falls one row and the count restarts.',
      '<b>Lock delay</b>: when the piece can\'t fall, <code>lockTimer</code> counts to 30 before the piece is glued down, so you can still slide it into a gap.',
      '<b>Key repeat</b>: holding left moves once, waits 10 frames, then moves every 3 frames, like holding a key while typing.',
    ]],

    ['h2', '6. Clearing rows'],
    ['p', 'After a piece locks, any row where every square is filled goes into <code>clearing</code>. They flash for 20 frames, then <code>removeLines()</code> removes them with <code>filter</code> and adds empty rows at the top with <code>unshift</code>. Everything above falls automatically, because the rows below it are gone.'],

    ['h2', '7. A fair random: the bag'],
    ['p', 'Pure randomness can give you the same piece 5 times in a row or hold back the one you need for ages. Instead, <code>fromBag()</code> shuffles all seven pieces like cards and deals them out, then refills. You always see each piece once every seven.'],

    ['h2', 'Tuning table'],
    ['table', [
      ['Constant', 'Default', 'Effect'],
      ['<code>START_SPEED</code>', '48', 'Frames per row at the start. 20 is very fast'],
      ['<code>SPEED_STEP</code>', '4', 'How much faster each level (every 10 lines)'],
      ['<code>LOCK_DELAY</code>', '30', 'Grace time on the floor. 0 is unforgiving'],
      ['<code>REPEAT_DELAY</code>/<code>RATE</code>', '10 / 3', 'Key repeat feel'],
    ]],

    ['h2', 'Common bugs'],
    ['ul', [
      '<b><code>grid[x][y]</code> instead of <code>grid[y][x]</code>.</b> The outer array is rows. Mixing them up gives a sideways board, or crashes when x > 17.',
      '<b>Pieces escape through the floor.</b> Check <code>gy >= ROWS</code> in <code>fits()</code>.',
      '<b>Crash at the top.</b> New pieces start partly above the board (negative y); don\'t read <code>grid[-1]</code>.',
    ]],

    ['h2', 'Try this'],
    ['ul', [
      'Add a "hold" slot: press SELECT to swap the current piece for a saved one.',
      'Add a new five-square piece to <code>PIECES</code> (give it a palette!).',
      'Start some games with "garbage": random filled squares in the bottom rows.',
      'Show "TETRA!" in big letters when you clear four rows at once.',
    ]],
  ],
};
