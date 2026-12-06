// =====================================================================
//  Demo game: BURROW (dig and chase, with A* pathfinding)
// =====================================================================

import { makeCart, sprites, sfxList } from './util.js';

const CODE = `// =============================================
//  BURROW: dig for gems, dodge the spirits
// =============================================
// Controls: arrows dig and move, Z throws a glow seed (stuns spirits).
// Walk into a stunned spirit to pop it. Dig under rocks to drop them.
// SELECT shows the paths the spirits are planning.
//
// Big ideas in this cart:
//  * A* PATHFINDING: the spirits find the shortest way to you
//    through the tunnels you dig
//  * Grid movement that still looks smooth
//  * Simple AI "moods": chase, give up and float through dirt, stunned

// ---------- tuning knobs ----------
const WALK = 7;            // frames per tile in a tunnel
const DIG = 12;            // frames per tile when digging
const SPIRIT_SPEED = 10;   // frames per tile for spirits at level 1
const GHOST_SPEED = 22;    // frames per tile when floating through dirt
const PATIENCE = 150;      // frames without a path before a spirit floats through dirt
const STUN = 180;          // frames a seed stuns a spirit

// ---------- the world ----------
const COLS = 20, ROWS = 16, GY = 16;   // 20x16 tiles, starting 16 pixels down
const DIRT = 1, ROCK = 2, GEM = 3;     // 0 = tunnel
const STEPS = [[0, -1], [1, 0], [0, 1], [-1, 0]];

let state, timer, level, score, lives, best, newBest;
let grid, player, spirits, rocks, seeds, parts, gemsLeft, showPaths, deathTimer;

function init() {
  best = load("best", 0);
  state = "title";
  timer = 0;
  showPaths = false;
  parts = [];
}

function startGame() {
  level = 0;
  score = 0;
  lives = 3;
  newBest = false;
  startLevel();
}

// ---------- building a level ----------
function startLevel() {
  grid = [];
  for (let y = 0; y < ROWS; y++) grid.push(new Array(COLS).fill(DIRT));
  // a tunnel down from the surface where the player starts
  for (let y = 0; y < 4; y++) grid[y][10] = 0;
  // pockets where the spirits wait
  spirits = [];
  const count = min(2 + level, 6);
  for (let i = 0; i < count; i++) {
    const y = 6 + rndi(ROWS - 7), x = 1 + rndi(COLS - 7);
    for (let k = 0; k < 5; k++) grid[y][x + k] = 0;
    spirits.push(newSpirit(x + 2, y));
  }
  // rocks and gems go in solid dirt
  rocks = [];
  for (let i = 0; i < 6; i++) {
    let c = solidCell(2);
    while (c.y === ROWS - 1 || grid[c.y + 1][c.x] !== DIRT) c = solidCell(2);   // solid dirt underneath
    grid[c.y][c.x] = ROCK;
    rocks.push({ x: c.x, y: c.y, mode: "idle", t: 0 });
  }
  gemsLeft = 10 + level * 2;
  for (let i = 0; i < gemsLeft; i++) {
    const c = solidCell(1);
    grid[c.y][c.x] = GEM;
  }
  seeds = [];
  resetPositions();
  state = "play";
  timer = 0;
}

function newSpirit(x, y) {
  return { x, y, tx: x, ty: y, t: 0, dur: 1, moving: false, homeX: x, homeY: y, path: null, lost: 0, ghost: false, stun: 0, gone: 0 };
}

// a random dirt cell at least minY tiles down
function solidCell(minY) {
  for (;;) {
    const x = rndi(COLS), y = minY + rndi(ROWS - minY);
    if (grid[y][x] === DIRT && x !== 10) return { x, y };
  }
}

function resetPositions() {
  player = { x: 10, y: 0, tx: 10, ty: 0, t: 0, dur: 1, moving: false, face: 1, flip: false, cooldown: 0 };
  for (const s of spirits) Object.assign(s, { x: s.homeX, y: s.homeY, tx: s.homeX, ty: s.homeY, moving: false, ghost: false, lost: 0, stun: 60, path: null });
  deathTimer = 0;
}

// =============================================
//  GRID MOVEMENT
// =============================================
// Something on the grid is at tile (x, y) moving to (tx, ty). t counts up to dur.
function startMove(m, tx, ty, dur) {
  m.tx = tx; m.ty = ty; m.t = 0; m.dur = dur; m.moving = true;
}

function advance(m) {
  if (!m.moving) return false;
  m.t++;
  if (m.t >= m.dur) { m.x = m.tx; m.y = m.ty; m.moving = false; return true; }
  return false;
}

// Pixel position, part-way between the two tiles: smooth movement on a grid.
function px(m) { return (m.x + (m.tx - m.x) * (m.moving ? m.t / m.dur : 0)) * 8; }
function py(m) { return GY + (m.y + (m.ty - m.y) * (m.moving ? m.t / m.dur : 0)) * 8; }

const inside = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
// what's at a tile: 0 tunnel, 1 dirt, 2 rock, 3 gem, -3 a gem in a freshly dug tunnel
const cell = (x, y) => (inside(x, y) ? grid[y][x] : ROCK);

// =============================================
//  A* PATHFINDING
// =============================================
// Find the shortest list of steps from (sx, sy) to (tx, ty) through tunnels.
// A* always explores the most promising tile next:
//   g = steps taken so far, h = a guess of the steps left (straight-line on the grid)
//   f = g + h; the lowest f goes first.
function findPath(sx, sy, tx, ty) {
  const key = (x, y) => y * COLS + x;
  const guess = (x, y) => abs(x - tx) + abs(y - ty);
  const open = [{ x: sx, y: sy, g: 0, f: guess(sx, sy) }];
  const cameFrom = new Map();
  const bestG = new Map([[key(sx, sy), 0]]);   // the fewest steps found to each tile
  const done = new Set();
  while (open.length) {
    // take the open tile with the lowest f
    let bi = 0;
    for (let i = 1; i < open.length; i++) if (open[i].f < open[bi].f) bi = i;
    const cur = open.splice(bi, 1)[0];
    const ck = key(cur.x, cur.y);
    if (cur.x === tx && cur.y === ty) {
      // walk back through cameFrom to build the path
      const path = [];
      let k = ck;
      while (k !== key(sx, sy)) {
        path.unshift({ x: k % COLS, y: flr(k / COLS) });
        k = cameFrom.get(k);
      }
      return path;
    }
    if (done.has(ck)) continue;
    done.add(ck);
    for (const [dx, dy] of STEPS) {
      const nx = cur.x + dx, ny = cur.y + dy;
      if (cell(nx, ny) > 0) continue;            // spirits can only use tunnels (0, or a dug gem)
      const nk = key(nx, ny), g = cur.g + 1;
      if (g < (bestG.get(nk) ?? 9999)) {
        bestG.set(nk, g);
        cameFrom.set(nk, ck);
        open.push({ x: nx, y: ny, g, f: g + guess(nx, ny) });
      }
    }
  }
  return null;   // no way through
}

// =============================================
//  UPDATE
// =============================================
function update() {
  timer++;
  updateParts();
  if (btnp("select")) showPaths = !showPaths;
  if (state === "title" || state === "over") {
    if (timer > 40 && btnp("a")) { startGame(); sfx(6); }
    return;
  }
  if (state === "clear") {
    if (timer > 120) { level++; startLevel(); }
    return;
  }
  if (state === "dying") {
    deathTimer++;
    if (deathTimer > 70) {
      if (lives <= 0) return gameOver();
      resetPositions();
      state = "play";
    }
    return;
  }

  updatePlayer();
  updateSeeds();
  for (const s of spirits) updateSpirit(s);
  updateRocks();
  touchSpirits();

  watch("gems left", gemsLeft);
  spirits.forEach((s, i) => watch("spirit " + i, s.gone ? "gone" : s.stun ? "stunned" : s.ghost ? "floating" : s.path ? "chasing, " + s.path.length + " steps" : "lost " + s.lost));
  hitbox(px(player) + 1, py(player) + 1, 6, 6, 12);
  for (const s of spirits) if (!s.gone) hitbox(px(s) + 1, py(s) + 1, 6, 6, 8);
}

function updatePlayer() {
  const p = player;
  if (p.cooldown > 0) p.cooldown--;
  if (btnp("a") && p.cooldown === 0) throwSeed();
  if (advance(p)) arrive();
  if (p.moving) return;
  // pick a direction from the arrows
  let dx = 0, dy = 0;
  if (btn("left")) dx = -1; else if (btn("right")) dx = 1; else if (btn("up")) dy = -1; else if (btn("down")) dy = 1;
  if (!dx && !dy) return;
  p.face = dx ? dx : p.face;
  p.dir = [dx, dy];
  if (dx) p.flip = dx < 0;
  const nx = p.x + dx, ny = p.y + dy, c = cell(nx, ny);
  if (c === ROCK) return;                      // rocks block the way
  const digging = c !== 0;
  if (digging) { grid[ny][nx] = c === GEM ? -GEM : 0; score += 1; sfx(1); }
  startMove(p, nx, ny, digging ? DIG : WALK);
}

// arrived in a new tile: pick up a gem if it had one
function arrive() {
  const p = player;
  if (grid[p.y][p.x] === -GEM) {
    grid[p.y][p.x] = 0;
    gemsLeft--;
    score += 50;
    sfx(2);
    burst(px(p) + 4, py(p) + 4, [20, 21, 5]);
    if (gemsLeft <= 0) {
      state = "clear";
      timer = 0;
      score += 500;
      sfx(5);
    }
  }
}

function throwSeed() {
  const [dx, dy] = player.dir || [player.face, 0];
  seeds.push({ x: px(player) + 4, y: py(player) + 4, dx: dx * 3, dy: dy * 3 });
  player.cooldown = 45;
  sfx(3);
}

function updateSeeds() {
  for (const s of seeds) {
    s.x += s.dx;
    s.y += s.dy;
    const cx = flr(s.x / 8), cy = flr((s.y - GY) / 8);
    if (cell(cx, cy) > 0) s.dead = true;       // hit dirt
    for (const sp of spirits) {
      if (sp.gone || sp.stun) continue;
      if (abs(px(sp) + 4 - s.x) < 6 && abs(py(sp) + 4 - s.y) < 6) {
        sp.stun = STUN;
        s.dead = true;
        sfx(4);
      }
    }
  }
  seeds = seeds.filter((s) => !s.dead);
}

// ---------- the spirits' brains ----------
function updateSpirit(s) {
  if (s.gone > 0) {                            // popped: come back later
    s.gone--;
    if (s.gone === 0) Object.assign(s, { x: s.homeX, y: s.homeY, moving: false, stun: 60 });
    return;
  }
  if (s.stun > 0) { s.stun--; return; }
  if (!advance(s) && s.moving) return;         // still walking to the next tile

  const tx = player.moving ? player.tx : player.x, ty = player.moving ? player.ty : player.y;
  const speed = max(5, SPIRIT_SPEED - level);

  // in a tunnel: plan a path to the player and take the first step of it
  if (cell(s.x, s.y) <= 0) {
    s.path = findPath(s.x, s.y, tx, ty);
    if (s.path && s.path.length) {
      s.ghost = false;
      s.lost = 0;
      startMove(s, s.path[0].x, s.path[0].y, speed);
      return;
    }
  }
  // no path: wander for a while, then give up and float through the dirt
  s.path = null;
  s.lost++;
  if (s.lost > PATIENCE || s.ghost) {
    s.ghost = true;
    const dx = sgn(tx - s.x) * (tx !== s.x ? 1 : 0), dy = sgn(ty - s.y) * (ty !== s.y ? 1 : 0);
    const goX = abs(tx - s.x) > abs(ty - s.y);
    const nx = s.x + (goX ? dx : 0), ny = s.y + (goX ? 0 : dy);
    if ((nx !== s.x || ny !== s.y) && cell(nx, ny) !== ROCK) startMove(s, nx, ny, GHOST_SPEED);
  } else {
    // shuffle around in the tunnel
    const [dx, dy] = STEPS[rndi(4)];
    if (cell(s.x + dx, s.y + dy) === 0) startMove(s, s.x + dx, s.y + dy, speed + 4);
  }
}

function touchSpirits() {
  for (const s of spirits) {
    if (s.gone) continue;
    if (abs(px(s) - px(player)) < 6 && abs(py(s) - py(player)) < 6) {
      if (s.stun) {                            // pop it!
        s.gone = 300;
        score += 200;
        sfx(2);
        burst(px(s) + 4, py(s) + 4, [24, 25, 5]);
      } else {
        die();
        return;
      }
    }
  }
}

// ---------- rocks ----------
function updateRocks() {
  for (const r of rocks) {
    if (r.mode === "idle") {
      if (cell(r.x, r.y + 1) === 0 && !(player.x === r.x && player.y === r.y + 1)) { r.mode = "wobble"; r.t = 40; }
    } else if (r.mode === "wobble") {
      if (--r.t <= 0) { r.mode = "fall"; r.t = 0; r.fell = 0; }
    } else if (r.mode === "fall") {
      if (++r.t < 5) continue;
      r.t = 0;
      if (cell(r.x, r.y + 1) === 0) {
        grid[r.y][r.x] = 0;
        r.y++;
        r.fell++;
        grid[r.y][r.x] = ROCK;
        crush(r);
      } else {
        // landed: crumble away
        r.mode = "crumble";
        r.t = 30;
        if (r.fell) sfx(7);
      }
    } else if (r.mode === "crumble") {
      if (--r.t <= 0) { grid[r.y][r.x] = 0; r.dead = true; burst(r.x * 8 + 4, GY + r.y * 8 + 4, [2, 3, 4]); }
    }
  }
  rocks = rocks.filter((r) => !r.dead);
}

function crush(r) {
  const under = (m) => abs(px(m) - r.x * 8) < 6 && abs(py(m) - (GY + r.y * 8)) < 6;
  for (const s of spirits) {
    if (!s.gone && under(s)) { s.gone = 300; score += 500; sfx(2); burst(px(s) + 4, py(s) + 4, [24, 25]); }
  }
  if (under(player)) die();
}

function die() {
  if (state !== "play") return;
  lives--;
  state = "dying";
  deathTimer = 0;
  sfx(0);
  burst(px(player) + 4, py(player) + 4, [28, 27, 25]);
}

function gameOver() {
  state = "over";
  timer = 0;
  if (score > best) { best = score; newBest = true; save("best", best); }
}

function burst(x, y, colors) {
  for (let i = 0; i < 12; i++) {
    parts.push({ x, y, vx: rnd(2) - 1, vy: rnd(2) - 1.5, life: 20 + rndi(15), c: colors[rndi(colors.length)] });
  }
}

function updateParts() {
  for (const q of parts) { q.x += q.vx; q.y += q.vy; q.vy += 0.08; q.life--; }
  parts = parts.filter((q) => q.life > 0);
}

// =============================================
//  DRAW
// =============================================
function center(s, y, c, scale = 1) {
  print(s, flr(80 - textw(s) * scale / 2), y, c, scale);
}

// dirt gets darker the deeper you go
const DIRT_COLORS = [[28, 27], [27, 26], [27, 10], [26, 10]];

function draw() {
  cls(0);
  if (state === "title") return drawTitle();

  for (let y = 0; y < ROWS; y++) {
    const [c1, c2] = DIRT_COLORS[min(3, flr(y / 4))];
    for (let x = 0; x < COLS; x++) {
      const c = grid[y][x], sx = x * 8, sy = GY + y * 8;
      if (c === 0 || c === -GEM) continue;     // tunnel: leave it black
      rectfill(sx, sy, 8, 8, c1);
      // a few specks, placed by a formula so they don't flicker
      const h = (x * 7 + y * 13) % 5;
      pset(sx + h + 1, sy + (h * 3) % 7, c2);
      pset(sx + (h * 2 + 3) % 7, sy + 5 - h % 3, c2);
      if (c === GEM) spr(6, sx, sy);
    }
  }
  // rocks
  for (const r of rocks) {
    const wob = r.mode === "wobble" ? (frame() % 6 < 3 ? -1 : 1) : 0;
    if (r.mode === "crumble" && frame() % 4 < 2) continue;
    spr(7, r.x * 8 + wob, GY + r.y * 8);
  }
  // planned paths (SELECT)
  if (showPaths) {
    for (const s of spirits) if (s.path) for (const c of s.path) rectfill(c.x * 8 + 3, GY + c.y * 8 + 3, 2, 2, 24);
  }
  // seeds
  for (const s of seeds) spr(8, s.x - 4, s.y - 4);
  // spirits
  for (const s of spirits) {
    if (s.gone) continue;
    const x = px(s), y = py(s);
    if (s.stun && frame() % 8 < 4) spr(3, x, y, { pal: 5 });
    else if (s.ghost) spr(5, x, y);
    else spr(frame() % 20 < 10 ? 3 : 4, x, y);
  }
  // the mole
  if (state !== "dying" || deathTimer % 8 < 4) {
    spr(player.moving && frame() % 10 < 5 ? 2 : 1, px(player), py(player), { flipX: player.flip });
  }
  for (const q of parts) pset(q.x, q.y, q.c);

  // HUD
  rectfill(0, 0, 160, GY, 18);
  rectfill(0, GY - 2, 160, 2, 15);   // grass
  print("SCORE " + score, 3, 4, 5);
  print("GEMS " + gemsLeft, 68, 4, 21);
  print("LV" + (level + 1), 108, 4, 12);
  for (let i = 0; i < lives; i++) spr(1, 150 - i * 9, 2);

  if (state === "clear") {
    rectfill(30, 60, 100, 26, 0);
    rect(30, 60, 100, 26, 21);
    center("ALL GEMS FOUND!", 66, 21);
    center("+500", 76, 5);
  }
  if (state === "over") {
    rectfill(24, 46, 112, 52, 0);
    rect(24, 46, 112, 52, 8);
    center("GAME OVER", 52, 8, 2);
    center("SCORE " + score, 68, 5);
    center(newBest ? "NEW BEST!" : "BEST " + best, 78, newBest ? 12 : 3);
    if (timer > 40 && frame() % 40 < 26) center("PRESS {A}", 88, 5);
  }
}

function drawTitle() {
  rectfill(0, 0, 160, 40, 18);
  rectfill(0, 40, 160, 104, 27);
  rectfill(0, 38, 160, 3, 15);
  // a tunnel with a mole being chased
  const x = (frame() * 0.7) % 200 - 20;
  rectfill(0, 100, 160, 10, 0);
  spr(frame() % 10 < 5 ? 2 : 1, x, 101);
  spr(frame() % 20 < 10 ? 3 : 4, x - 22, 101);
  spr(6, 70, 82);
  spr(6, 120, 120);
  spr(7, 30, 74);
  center("BURROW", 14, 5, 3);
  center("BEST " + best, 50, 13);
  if (frame() % 50 < 34) center("PRESS {A} TO DIG IN", 62, 5);
  center("{DPAD} DIG  {A} SEED  {SELECT} PATHS", 130, 13);
}
`;

export function build() {
  const cart = makeCart('burrow', CODE, [
    [0, 5, 4, 3],      // P0
    [0, 26, 28, 25],   // P1 mole: brown outline, tan body, pink nose
    [0, 23, 24, 5],    // P2 spirit: purple
    [0, 19, 20, 21],   // P3 gem: blues
    [0, 2, 3, 4],      // P4 rock: grays
    [0, 15, 16, 5],    // P5 seed (and stunned spirits): greens
    [0, 1, 2, 3],      // P6
    [0, 1, 2, 3],      // P7
  ]);
  sprites(cart, {
    1: [1, ['00000000', '00111100', '01222210', '12221221', '12222233', '12222221', '01222210', '01100110']],   // mole
    2: [1, ['00000000', '00111100', '01222210', '12221221', '12222233', '12222221', '01222210', '00110011']],   // mole, other step
    3: [2, ['00111100', '01222210', '12322321', '12122121', '12222221', '12222221', '12121221', '01010110']],   // spirit
    4: [2, ['00111100', '01222210', '12322321', '12122121', '12222221', '12222221', '12212121', '10101010']],   // spirit, wiggle
    5: [2, ['00000000', '00000000', '03300330', '03100310', '00000000', '00000000', '00000000', '00000000']],   // just eyes: floating
    6: [3, ['00000000', '00111100', '01233210', '12333321', '01222210', '00122100', '00011000', '00000000']],   // gem
    7: [4, ['00111100', '01223310', '12223331', '12222331', '12222221', '11222211', '01111110', '00000000']],   // rock
    8: [5, ['00000000', '00000000', '00011000', '00133100', '00133100', '00011000', '00000000', '00000000']],   // seed
  });
  sfxList(cart, [
    'HURT',                                                                // 0 caught
    { inst: 5, speed: 1, pitch: [30, 26], vol: [3, 2] },                   // 1 dig
    'COIN',                                                                // 2 gem / pop
    { inst: 1, speed: 2, pitch: [36, 43, 48], vol: [8, 6, 4] },            // 3 throw seed
    { inst: 0, speed: 2, pitch: [48, 44, 40, 36, 32], vol: [10, 9, 8, 6, 4] }, // 4 stun
    { inst: 2, speed: 4, pitch: [24, 28, 31, 36, 40, 43, 48], vol: [10, 10, 10, 12, 10, 10, 12] }, // 5 level clear
    { inst: 2, speed: 3, pitch: [24, 31, 36], vol: [10, 10, 10] },         // 6 start
    { inst: 5, speed: 3, pitch: [18, 14, 10], vol: [12, 8, 4] },           // 7 rock lands
  ]);
  return cart;
}

export const lesson = {
  id: 'burrow',
  title: 'Burrow',
  genre: 'Dig and chase',
  level: 'Intermediate',
  summary: 'A* pathfinding, smooth grid movement, enemy moods, falling rocks.',
  build,
  doc: [
    ['h1', 'Burrow: dig, and the spirits will find you'],
    ['p', 'You\'re a mole collecting gems underground. Every move digs a tunnel. Spirits live in pockets in the dirt, and as soon as your tunnels connect to theirs they <b>work out the shortest route to you</b> and chase you along it. Throw a glow seed (<b>Z</b>) to stun one, then touch it to pop it. Dig under a rock and it falls on whatever is below.'],
    ['p', 'Press <b>SELECT</b> while playing to see the paths the spirits are planning. This is the clearest way to understand the AI.'],
    ['h2', 'What you\'ll learn'],
    ['ul', [
      'The A* pathfinding algorithm, step by step',
      'Moving on a grid but drawing smoothly between tiles',
      'Enemy "moods": chase, give up, stunned, gone',
      'Falling objects with a warning wobble',
      'Using the DEBUG panel to see what your AI is thinking',
    ]],

    ['h2', '1. Grid movement that looks smooth'],
    ['p', 'The mole and the spirits are always moving <b>from one tile to the next</b>. Each remembers its tile (<code>x</code>, <code>y</code>), the tile it\'s heading to (<code>tx</code>, <code>ty</code>) and a timer <code>t</code> that counts up to <code>dur</code>. To draw it, we blend between the two:'],
    ['code', `// halfway there (t / dur = 0.5) -> halfway between the tiles
function px(m) { return (m.x + (m.tx - m.x) * (m.t / m.dur)) * 8; }`],
    ['p', 'Game logic stays simple (everything is on whole tiles), but the motion looks smooth. Digging just uses a bigger <code>dur</code>, so it\'s slower than walking.'],

    ['h2', '2. The problem: finding a way through a maze'],
    ['p', 'A spirit wants to reach you, but it can only travel through tunnels. Moving straight towards you would get it stuck against dirt. It needs to plan: <i>which sequence of tunnel tiles leads to the player, in the fewest steps?</i>'],

    ['h2', '3. A*, in plain words'],
    ['p', 'A* ("A star") is the most popular pathfinding method in games. Imagine spreading out from the spirit\'s tile, always exploring the tile that looks most promising first:'],
    ['ul', [
      '<b>g</b>: how many steps it took to get to this tile.',
      '<b>h</b>: a guess of how many steps are left. We use "across + down" distance to the player, ignoring walls. It\'s always an underestimate, which keeps A* correct.',
      '<b>f = g + h</b>: the estimated total length of a path through this tile.',
    ]],
    ['p', 'The algorithm keeps an <b>open list</b> of tiles to explore. Again and again it takes the one with the lowest <code>f</code>, looks at its 4 neighbours, and adds any tunnel neighbour it found a shorter route to, remembering <b>which tile it came from</b>. When it takes the player\'s tile off the list, it follows the "came from" links backwards to get the path.'],
    ['code', `const cur = /* the open tile with the lowest f */;
if (cur is the target) return the path (follow cameFrom backwards);
for (each neighbour that is a tunnel) {
  const g = cur.g + 1;
  if (g is better than any route we found there before) {
    cameFrom.set(neighbour, cur);
    open.push({ ...neighbour, g, f: g + guess(neighbour) });
  }
}`],
    ['p', 'If the open list runs out before reaching you, there\'s no path: you\'re sealed off by dirt.'],
    ['tip', 'Without the <code>h</code> guess this is called Dijkstra\'s algorithm or a "flood fill": it spreads out evenly in every direction. The guess makes A* rush towards the target and check far fewer tiles. With <code>h = 0</code> it still works, just more slowly.'],

    ['h2', '4. When to re-plan'],
    ['p', 'The player keeps moving, so a path goes stale quickly. Each spirit runs A* again every time it arrives at a tile, and takes just the first step. On a 20×16 grid, A* takes a fraction of a millisecond. Watch the <b>UPDATE</b> time in the DEBUG panel: it barely moves.'],

    ['h2', '5. Moods'],
    ['p', 'A spirit is always in one mood, checked in order in <code>updateSpirit()</code>:'],
    ['table', [
      ['Mood', 'What it does', 'How it ends'],
      ['gone', 'invisible, counting down', 'reappears at home'],
      ['stunned', 'doesn\'t move, blinks green', 'timer runs out'],
      ['chasing', 'follows its A* path', 'no path any more'],
      ['lost', 'shuffles about its tunnel', 'after <code>PATIENCE</code> frames: floating'],
      ['floating', 'drifts slowly through dirt as a pair of eyes', 'reaches a tunnel with a path'],
    ]],
    ['p', 'The "floating" mood stops you from simply walling yourself in. Giving enemies a few simple moods with clear rules for switching between them is called a <b>state machine</b>, and it\'s behind most game AI.'],

    ['h2', '6. Falling rocks'],
    ['p', 'Each rock is idle until the tile below it becomes a tunnel. Then it <b>wobbles</b> for 40 frames, a warning to get out of the way, then falls a tile every 5 frames, crushing whatever it passes, and crumbles when it lands. Spirits crushed by rocks are worth 500 points.'],

    ['h2', '7. Seeing inside the AI'],
    ['p', 'Open <b>🐞 DEBUG</b>: <code>watch()</code> lists every spirit\'s mood and path length live. Tick HITBOXES, then <b>PAUSE</b> and <b>STEP</b> through a chase frame by frame with SELECT\'s paths on screen. This is how real game programmers debug AI.'],

    ['h2', 'Tuning table'],
    ['table', [
      ['Constant', 'Default', 'Effect'],
      ['<code>WALK</code> / <code>DIG</code>', '7 / 12', 'Frames per tile for the mole'],
      ['<code>SPIRIT_SPEED</code>', '10', 'Frames per tile for spirits (lower = faster)'],
      ['<code>PATIENCE</code>', '150', 'How long a spirit waits before floating'],
      ['<code>STUN</code>', '180', 'How long a seed stuns'],
    ]],

    ['h2', 'Common bugs'],
    ['ul', [
      '<b>Spirits walk through walls.</b> The neighbour check in <code>findPath()</code> must skip anything that isn\'t a tunnel.',
      '<b>The game freezes.</b> A* that never ends: make sure you mark tiles as done, and only add neighbours you found a better route to.',
      '<b>Spirits jitter between two tiles.</b> Re-plan only on arrival, not every frame, or they keep changing their minds mid-step.',
    ]],

    ['h2', 'Try this'],
    ['ul', [
      'Give one spirit a different brain: aim for the tile 4 steps <i>in front of</i> the player, to cut you off.',
      'Make the <code>guess</code> return 0 and compare the UPDATE time in DEBUG.',
      'Let gems you\'ve dug past fall like rocks.',
      'Add a second player tool: a short-range dig that removes rocks.',
    ]],
  ],
};
