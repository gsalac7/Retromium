// =====================================================================
//  Demo game: STARFORGE (turn-based grid strategy)
// =====================================================================

import { makeCart, bigSprite, sfxList } from './util.js';

const CODE = `// =============================================
//  STARFORGE: turn-based tactics in an asteroid field
// =============================================
// Your turn: move the cursor, Z picks a ship, Z again moves it,
// then pick a target in range and Z to fire (X to skip firing).
// X cancels. START ends your turn early.
// Destroy every enemy to clear the sector.
//
// Big ideas in this cart:
//  * TURNS and PHASES: a state machine drives the whole game
//  * FLOOD FILL (breadth-first search) to find where a ship can move
//  * Range checks with grid distance
//  * Enemy AI that SCORES every option and picks the best one
//  * An animation that the game waits for before continuing

// ---------- the board ----------
const W = 10, H = 8, T = 16;           // 10x8 tiles of 16x16 pixels
const SPACE = 0, ROCK = 1, NEBULA = 2;  // nebula costs 2 movement
const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]];

// ---------- ship types ----------
// move = movement points, min/max = attack range in tiles
const TYPES = {
  fighter: { name: "FIGHTER", hp: 10, move: 5, atk: 4, def: 1, min: 1, max: 1, spr: 1, team: 0 },
  bastion: { name: "BASTION", hp: 16, move: 3, atk: 5, def: 3, min: 1, max: 1, spr: 3, team: 0 },
  lancer:  { name: "LANCER",  hp: 8,  move: 4, atk: 4, def: 0, min: 2, max: 3, spr: 5, team: 0 },
  drone:   { name: "DRONE",   hp: 6,  move: 4, atk: 3, def: 0, min: 1, max: 1, spr: 7, team: 1 },
  turret:  { name: "TURRET",  hp: 8,  move: 0, atk: 3, def: 1, min: 2, max: 3, spr: 9, team: 1 },
  hunter:  { name: "HUNTER",  hp: 10, move: 5, atk: 4, def: 1, min: 1, max: 1, spr: 7, team: 1, pal: 3 },
};

let state, timer, sector, turn, best, newBest;
let map, units, cursor, sel, reachInfo, targets, tIndex, anim, enemyQueue, delay, banner, floaters, parts, held;

function init() {
  best = load("best", 0);
  state = "title";
  timer = 0;
  floaters = [];
  parts = [];
  held = {};
}

// ---------- setting up a sector ----------
function newSector() {
  map = [];
  for (let y = 0; y < H; y++) map.push(new Array(W).fill(SPACE));
  for (let i = 0; i < min(14, 8 + sector); i++) map[rndi(H)][2 + rndi(W - 4)] = ROCK;
  for (let i = 0; i < 6; i++) map[rndi(H)][2 + rndi(W - 4)] = NEBULA;

  units = [];
  addUnit("fighter", 0, 2);
  addUnit("bastion", 1, 4);
  addUnit("lancer", 0, 5);
  const count = min(2 + sector, 7);
  for (let i = 0; i < count; i++) {
    const kind = sector >= 3 && i % 3 === 2 ? "hunter" : sector >= 2 && i % 3 === 1 ? "turret" : "drone";
    let x, y;
    do { x = W - 1 - rndi(3); y = rndi(H); } while (unitAt(x, y));
    addUnit(kind, x, y);
  }
  // make sure nobody starts on a rock
  for (const u of units) map[u.y][u.x] = SPACE;
  cursor = { x: 0, y: 2 };
  turn = 1;
  startPlayerTurn();
}

function addUnit(kind, x, y) {
  const t = TYPES[kind];
  units.push({ kind, ...t, x, y, hp: t.hp, ready: true, flash: 0, face: t.team ? -1 : 1 });
}

const unitAt = (x, y) => units.find((u) => u.x === x && u.y === y && u.hp > 0);
const team = (n) => units.filter((u) => u.team === n && u.hp > 0);
const inside = (x, y) => x >= 0 && y >= 0 && x < W && y < H;

// =============================================
//  FLOOD FILL: every tile a ship can reach
// =============================================
// Breadth-first search: start at the ship, look at its 4 neighbours,
// then THEIR neighbours, and so on, adding up the movement cost.
// Stop when the cost goes over the ship's movement points.
// We also remember where we came from, to walk the path later.
function reach(u) {
  const cost = new Map(), from = new Map();
  const start = u.y * W + u.x;
  cost.set(start, 0);
  const queue = [start];
  while (queue.length) {
    const k = queue.shift();
    const x = k % W, y = flr(k / W);
    for (const [dx, dy] of DIRS) {
      const nx = x + dx, ny = y + dy;
      if (!inside(nx, ny) || map[ny][nx] === ROCK) continue;
      const other = unitAt(nx, ny);
      if (other && other.team !== u.team) continue;      // enemies block the way
      const c = cost.get(k) + (map[ny][nx] === NEBULA ? 2 : 1);
      const nk = ny * W + nx;
      if (c > u.move || c >= (cost.get(nk) ?? 99)) continue;
      cost.set(nk, c);
      from.set(nk, k);
      queue.push(nk);
    }
  }
  return { cost, from };
}

// Walk the "from" links backwards to get the list of tiles to travel.
function pathTo(info, x, y) {
  const path = [];
  let k = y * W + x;
  while (info.from.has(k)) {
    path.unshift({ x: k % W, y: flr(k / W) });
    k = info.from.get(k);
  }
  return path;
}

// Can attacker a, standing at (x, y), hit target b? Distance counts tiles across + down.
function inRange(a, x, y, b) {
  const d = abs(b.x - x) + abs(b.y - y);
  return d >= a.min && d <= a.max;
}

const damageOf = (a, b) => max(1, a.atk - b.def);

// =============================================
//  UPDATE: one big state machine
// =============================================
function update() {
  timer++;
  updateEffects();
  if (banner) { banner.t--; if (banner.t <= 0) banner = null; }

  if (state === "title" || state === "lost") {
    if (timer > 40 && btnp("a")) { sector = 1; newBest = false; newSector(); sfx(6); }
    return;
  }
  if (state === "won") {
    if (timer > 100) { sector++; newSector(); }
    return;
  }
  if (anim) { stepAnim(); return; }      // wait for movement to finish

  if (state === "enemy") return enemyTurn();
  moveCursor();
  if (state === "select") selectState();
  else if (state === "move") moveState();
  else if (state === "target") targetState();

  watch("state", state);
  watch("turn", turn);
  watch("ready", team(0).filter((u) => u.ready).map((u) => u.name).join(" "));
  hitbox(cursor.x * T, cursor.y * T, T, T, 12);
}

function repeat(b) {
  if (!btn(b)) { held[b] = 0; return false; }
  held[b] = (held[b] || 0) + 1;
  return held[b] === 1 || (held[b] > 12 && held[b] % 4 === 0);
}

function moveCursor() {
  if (state === "target") return;
  let moved = false;
  if (repeat("left") && cursor.x > 0) { cursor.x--; moved = true; }
  if (repeat("right") && cursor.x < W - 1) { cursor.x++; moved = true; }
  if (repeat("up") && cursor.y > 0) { cursor.y--; moved = true; }
  if (repeat("down") && cursor.y < H - 1) { cursor.y++; moved = true; }
  if (moved) sfx(0);
}

// --- phase 1: pick one of your ships ---
function selectState() {
  if (btnp("start")) return endPlayerTurn();
  if (!btnp("a")) return;
  const u = unitAt(cursor.x, cursor.y);
  if (u && u.team === 0 && u.ready) {
    sel = u;
    reachInfo = reach(u);
    state = "move";
    sfx(1);
  } else {
    sfx(7);
  }
}

// --- phase 2: pick where it goes ---
function moveState() {
  if (btnp("b")) { state = "select"; sel = null; sfx(7); return; }
  if (!btnp("a")) return;
  const k = cursor.y * W + cursor.x;
  const other = unitAt(cursor.x, cursor.y);
  if (!reachInfo.cost.has(k) || (other && other !== sel)) { sfx(7); return; }
  sfx(2);
  moveAlong(sel, pathTo(reachInfo, cursor.x, cursor.y), afterMove);
}

function afterMove() {
  targets = team(1).filter((e) => inRange(sel, sel.x, sel.y, e));
  if (targets.length) {
    state = "target";
    tIndex = 0;
  } else {
    finishUnit();
  }
}

// --- phase 3: pick a target ---
function targetState() {
  if (btnp("left") || btnp("up")) { tIndex = (tIndex + targets.length - 1) % targets.length; sfx(0); }
  if (btnp("right") || btnp("down")) { tIndex = (tIndex + 1) % targets.length; sfx(0); }
  const tgt = targets[tIndex];
  cursor.x = tgt.x;
  cursor.y = tgt.y;
  if (btnp("a")) { attack(sel, tgt); finishUnit(); }
  else if (btnp("b")) finishUnit();
}

function finishUnit() {
  sel.ready = false;
  sel = null;
  state = "select";
  if (checkEnd()) return;
  if (!team(0).some((u) => u.ready)) endPlayerTurn();
}

function startPlayerTurn() {
  for (const u of team(0)) u.ready = true;
  state = "select";
  banner = { text: "YOUR TURN", c: 20, t: 60 };
  sfx(6);
}

function endPlayerTurn() {
  state = "enemy";
  enemyQueue = team(1);
  delay = 50;
  banner = { text: "ENEMY TURN", c: 8, t: 50 };
}

// =============================================
//  ENEMY AI: score every option, pick the best
// =============================================
function enemyTurn() {
  if (--delay > 0) return;
  // dead enemies drop out of the queue
  while (enemyQueue.length && enemyQueue[0].hp <= 0) enemyQueue.shift();
  if (!enemyQueue.length) {
    turn++;
    startPlayerTurn();
    return;
  }
  const e = enemyQueue.shift();
  const plan = planFor(e);
  delay = 25;
  cursor.x = plan.x;
  cursor.y = plan.y;
  moveAlong(e, plan.path, () => {
    if (plan.target) attack(e, plan.target);
    checkEnd();
  });
}

function planFor(e) {
  const info = reach(e);
  let choice = null;
  // Option A: every tile I can reach x every enemy I could shoot from there
  for (const [k, cost] of info.cost) {
    const x = k % W, y = flr(k / W);
    const occ = unitAt(x, y);
    if (occ && occ !== e) continue;
    for (const p of team(0)) {
      if (!inRange(e, x, y, p)) continue;
      const dmg = damageOf(e, p);
      // how good is this? more damage is good, a kill is great, walking far is slightly bad
      const score = dmg + (dmg >= p.hp ? 10 : 0) - cost * 0.1;
      if (!choice || score > choice.score) choice = { x, y, target: p, score };
    }
  }
  // Option B: nobody in range, so get as close as possible to the nearest ship
  if (!choice) {
    for (const [k, cost] of info.cost) {
      const x = k % W, y = flr(k / W);
      const occ = unitAt(x, y);
      if (occ && occ !== e) continue;
      let near = 99;
      for (const p of team(0)) near = min(near, abs(p.x - x) + abs(p.y - y));
      const score = -near - cost * 0.01;
      if (!choice || score > choice.score) choice = { x, y, target: null, score };
    }
  }
  choice.path = pathTo(info, choice.x, choice.y);
  return choice;
}

// =============================================
//  ACTIONS AND ANIMATION
// =============================================
// Slide a ship along a path, 5 frames per tile, then call done().
function moveAlong(u, path, done) {
  if (!path.length) { done(); return; }
  anim = { u, points: [{ x: u.x, y: u.y }, ...path], i: 0, t: 0, done };
}

function stepAnim() {
  const a = anim;
  a.t++;
  if (a.t >= 5) {
    a.t = 0;
    a.i++;
    const p = a.points[a.i];
    if (p.x !== a.u.x) a.u.face = sgn(p.x - a.u.x);
    a.u.x = p.x;
    a.u.y = p.y;
    if (a.i >= a.points.length - 1) {
      anim = null;
      a.done();
    }
  }
}

function attack(a, b) {
  const dmg = damageOf(a, b);
  b.hp -= dmg;
  b.flash = 12;
  if (b.x !== a.x) a.face = sgn(b.x - a.x);
  floaters.push({ x: b.x * T + 6, y: b.y * T, text: "-" + dmg, life: 40, c: 5 });
  laser(a, b);
  sfx(3);
  if (b.hp <= 0) {
    sfx(4);
    burst(b.x * T + 8, b.y * T + 8);
  }
}

function checkEnd() {
  if (!team(1).length) {
    state = "won";
    timer = 0;
    banner = null;
    sfx(5);
    if (sector > best) { best = sector; newBest = true; save("best", best); }
    return true;
  }
  if (!team(0).length) {
    state = "lost";
    timer = 0;
    banner = null;
    sfx(4);
    return true;
  }
  return false;
}

// ---------- effects ----------
function laser(a, b) {
  const x0 = a.x * T + 8, y0 = a.y * T + 8, x1 = b.x * T + 8, y1 = b.y * T + 8;
  for (let i = 0; i <= 10; i++) {
    parts.push({ x: x0 + (x1 - x0) * i / 10, y: y0 + (y1 - y0) * i / 10, vx: 0, vy: 0, life: 8 + i, c: a.team ? 8 : 21 });
  }
}

function burst(x, y) {
  for (let i = 0; i < 24; i++) {
    const ang = rnd(PI * 2), v = rnd(2);
    parts.push({ x, y, vx: cos(ang) * v, vy: sin(ang) * v, life: 20 + rndi(20), c: [8, 11, 12, 5][rndi(4)] });
  }
}

function updateEffects() {
  for (const p of parts) { p.x += p.vx; p.y += p.vy; p.vx *= 0.95; p.vy *= 0.95; p.life--; }
  parts = parts.filter((p) => p.life > 0);
  for (const f of floaters) { f.y -= 0.4; f.life--; }
  floaters = floaters.filter((f) => f.life > 0);
  if (units) for (const u of units) if (u.flash > 0) u.flash--;
  if (units) units = units.filter((u) => u.hp > 0);
}

// =============================================
//  DRAW
// =============================================
function center(s, y, c, scale = 1) {
  print(s, flr(80 - textw(s) * scale / 2), y, c, scale);
}

function draw() {
  cls(0);
  if (state === "title") return drawTitle();

  // the board
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const sx = x * T, sy = y * T, m = map[y][x];
      const h = (x * 17 + y * 31) % 13;     // a fixed "random" number per tile
      pset(sx + h, sy + (h * 5) % 16, h % 3 ? 2 : 4);
      if (m === NEBULA) {
        for (let i = 0; i < 16; i += 2) for (let j = (i / 2) % 2; j < 16; j += 2) pset(sx + j, sy + i, 22);
      }
      if (m === ROCK) spr(11, sx, sy, { w: 2, h: 2 });
    }
  }

  // where the selected ship can go
  if (state === "move" && reachInfo) {
    for (const k of reachInfo.cost.keys()) {
      const x = k % W, y = flr(k / W);
      rect(x * T + 1, y * T + 1, T - 2, T - 2, frame() % 30 < 15 ? 19 : 20);
    }
  }
  // targets in range
  if (state === "target") for (const e of targets) rect(e.x * T + 1, e.y * T + 1, T - 2, T - 2, 8);

  // the ships
  for (const u of units) {
    if (u.flash && frame() % 4 < 2) continue;
    const pal = u.team === 0 && !u.ready && state !== "enemy" ? 6 : u.pal;
    let x = u.x * T, y = u.y * T;
    if (anim && anim.u === u && anim.i < anim.points.length - 1) {
      const a = anim.points[anim.i], b = anim.points[anim.i + 1], k = anim.t / 5;
      x = (a.x + (b.x - a.x) * k) * T;
      y = (a.y + (b.y - a.y) * k) * T;
    }
    spr(u.spr, x, y + sin(t() * 3 + u.x) * 0.8, { w: 2, h: 2, flipX: u.face < 0, pal });
    // health bar
    rectfill(x + 2, y + 14, 12, 2, 1);
    rectfill(x + 2, y + 14, ceil(12 * u.hp / TYPES[u.kind].hp), 2, u.team ? 8 : 16);
  }
  for (const p of parts) pset(p.x, p.y, p.c);
  for (const f of floaters) print(f.text, f.x, f.y, f.c);

  // the cursor: four blinking corners
  if (state !== "enemy" || anim) {
    const cx = cursor.x * T, cy = cursor.y * T, o = frame() % 30 < 15 ? 0 : 1, c = state === "target" ? 8 : 12;
    for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
      const px = cx - o + dx * (T - 3 + o * 2), py = cy - o + dy * (T - 3 + o * 2);
      rectfill(px, py, 3, 1, c);
      rectfill(px + (dx ? 2 : 0), py + (dy ? -2 : 0), 1, 3, c);
    }
  }

  drawInfo();
  if (banner) {
    rectfill(0, 56, 160, 16, 0);
    center(banner.text, 61, banner.c, 1);
  }
  if (state === "won") {
    rectfill(20, 44, 120, 40, 0);
    rect(20, 44, 120, 40, 16);
    center("SECTOR " + sector + " CLEAR", 52, 16);
    center(newBest ? "NEW BEST!" : "ONWARD...", 66, 12);
  }
  if (state === "lost") {
    rectfill(20, 40, 120, 52, 0);
    rect(20, 40, 120, 52, 8);
    center("FLEET LOST", 46, 8, 2);
    center("REACHED SECTOR " + sector, 62, 5);
    center("BEST: SECTOR " + best, 72, 3);
    if (timer > 40 && frame() % 40 < 26) center("PRESS {A}", 82, 5);
  }
}

// The bottom bar: what's under the cursor.
function drawInfo() {
  rectfill(0, 128, 160, 16, 1);
  const u = unitAt(cursor.x, cursor.y);
  if (u) {
    print(u.name, 3, 131, u.team ? 8 : 20);
    rectfill(3, 138, 30, 3, 0);
    rectfill(3, 138, ceil(30 * u.hp / TYPES[u.kind].hp), 3, u.team ? 8 : 16);
    print(u.hp + "/" + TYPES[u.kind].hp, 36, 137, 5);
    print("ATK" + u.atk + " DEF" + u.def, 64, 131, 4);
    print("MOV" + u.move + " RNG" + (u.min === u.max ? u.max : u.min + "-" + u.max), 64, 137, 4);
    if (state === "target" && sel && u.team === 1) print("DMG " + damageOf(sel, u), 124, 134, 12);
  } else {
    const m = map[cursor.y][cursor.x];
    print(m === ROCK ? "ASTEROID: BLOCKS" : m === NEBULA ? "NEBULA: 2 MOVES" : "OPEN SPACE", 3, 131, 3);
    print(state === "move" ? "{A} MOVE HERE  {B} BACK" : "{A} SHIP  {START} END TURN", 3, 137, 2);
  }
  print("S" + sector + " T" + turn, 132, 131, 12);
}

function drawTitle() {
  for (let i = 0; i < 60; i++) pset((i * 47 + frame() * (1 + i % 3) * 0.2) % 160, (i * 29) % 144, i % 3 ? 2 : 4);
  spr(1, 30, 70 + sin(t() * 2) * 3, { w: 2, h: 2 });
  spr(3, 12, 88 + sin(t() * 2 + 1) * 3, { w: 2, h: 2 });
  spr(5, 30, 104 + sin(t() * 2 + 2) * 3, { w: 2, h: 2 });
  spr(7, 118, 80 + sin(t() * 2 + 3) * 3, { w: 2, h: 2, flipX: true });
  spr(9, 130, 100 + sin(t() * 2 + 4) * 3, { w: 2, h: 2, flipX: true });
  center("STARFORGE", 24, 12, 2);
  center("BEST: SECTOR " + best, 44, 3);
  if (frame() % 50 < 34) center("PRESS {A}", 56, 5);
}
`;

export function build() {
  const cart = makeCart('starforge', CODE, [
    [0, 5, 4, 3],      // P0
    [0, 18, 20, 21],   // P1 your fleet: blues
    [0, 7, 8, 9],      // P2 enemies: reds
    [0, 10, 11, 13],   // P3 hunters: orange
    [0, 26, 27, 28],   // P4 asteroids: browns
    [0, 1, 2, 3],      // P5
    [0, 1, 2, 3],      // P6 ships that already moved: gray
    [0, 1, 2, 3],      // P7
  ]);
  bigSprite(cart, 1, 1, [   // fighter
    '0000000000000000', '0000000000000000', '0001100000000000', '0001211000000000',
    '0001222110000000', '0000122221100000', '0111122222211000', '1223322222222110',
    '1223322222222110', '0111122222211000', '0000122221100000', '0001222110000000',
    '0001211000000000', '0001100000000000', '0000000000000000', '0000000000000000']);
  bigSprite(cart, 3, 1, [   // bastion
    '0000000000000000', '0000000000000000', '0011111111110000', '0122222222221000',
    '0123333333321000', '0123222222321100', '1123211112322210', '1223211112322221',
    '1223211112322221', '1123211112322210', '0123222222321100', '0123333333321000',
    '0122222222221000', '0011111111110000', '0000000000000000', '0000000000000000']);
  bigSprite(cart, 5, 1, [   // lancer
    '0000000000000000', '0000000000000000', '0000000000000000', '0001110000000000',
    '0001221000000000', '0000122100000000', '0011122211111110', '0122333222222221',
    '0122333222222221', '0011122211111110', '0000122100000000', '0001221000000000',
    '0001110000000000', '0000000000000000', '0000000000000000', '0000000000000000']);
  bigSprite(cart, 7, 2, [   // drone (and hunter, with another palette)
    '0000000000000000', '0000000000000000', '0000001111000000', '0000112222110000',
    '0001222222221000', '0012223333222100', '0122233113322210', '0122233113322210',
    '0122233333322210', '0012222222222100', '0001222222221000', '0000112222110000',
    '0000101001010000', '0001001001001000', '0000000000000000', '0000000000000000']);
  bigSprite(cart, 9, 2, [   // turret
    '0000000000000000', '0000000000000000', '0000000000000000', '0000000111100000',
    '0000001222210000', '0000012233221000', '0000012233221111', '0000012233222222',
    '0000012233222222', '0000012233221111', '0000012233221000', '0000001222210000',
    '0000000111100000', '0000000000000000', '0000000000000000', '0000000000000000']);
  bigSprite(cart, 11, 4, [  // asteroid
    '0000000000000000', '0000011111000000', '0001122222110000', '0012222322221000',
    '0122223332222100', '0122222322222100', '1222222222232210', '1223222222333210',
    '1233322222232210', '1223222222222210', '0122222232222100', '0122222333222100',
    '0012222232221000', '0001122222110000', '0000011111000000', '0000000000000000']);
  sfxList(cart, [
    { inst: 1, speed: 1, pitch: [36], vol: [4] },                              // 0 cursor
    { inst: 2, speed: 2, pitch: [31, 36], vol: [9, 7] },                       // 1 select
    { inst: 2, speed: 2, pitch: [24, 28, 31], vol: [7, 6, 5] },                // 2 move
    'LASER',                                                                   // 3 fire
    'BOOM',                                                                    // 4 explosion
    { inst: 2, speed: 4, pitch: [24, 28, 31, 36, 31, 36, 40, 43], vol: [10, 10, 10, 12, 8, 10, 12, 12] }, // 5 sector clear
    { inst: 1, speed: 3, pitch: [31, 36, 43], vol: [8, 8, 8] },                // 6 turn start
    { inst: 0, speed: 2, pitch: [14, 12], vol: [8, 5] },                       // 7 cancel / no
  ]);
  return cart;
}

export const lesson = {
  id: 'starforge',
  title: 'Starforge',
  genre: 'Grid strategy',
  level: 'Intermediate',
  summary: 'Turn phases, flood-fill movement ranges, attack ranges, an AI that scores its options.',
  build,
  doc: [
    ['h1', 'Starforge: turn-based tactics'],
    ['p', 'Three ships against an enemy squadron in an asteroid field. Each turn, every one of your ships can move once and fire once; then the enemy does the same. Nothing happens in real time, so you can stop and think, and so can the programmer: turn-based games are wonderful for learning AI.'],
    ['p', '<b>How to play</b>: move the cursor, <b>Z</b> on a ship shows where it can go, <b>Z</b> on a highlighted tile moves it. If an enemy is in range, choose a target with the arrows and <b>Z</b> to fire (<b>X</b> to hold fire). <b>X</b> also backs out of a move. <b>START</b> ends your turn early.'],
    ['table', [
      ['Ship', 'Strength', 'Weakness'],
      ['FIGHTER', 'moves 5', 'average at everything'],
      ['BASTION', 'tough (16 HP, DEF 3), hits hard', 'moves 3'],
      ['LANCER', 'shoots 2-3 tiles away', 'fragile, can\'t hit adjacent ships'],
    ]],
    ['h2', 'What you\'ll learn'],
    ['ul', [
      'Organising a whole game as a state machine of phases',
      'Breadth-first search (flood fill) to find movement ranges',
      'Grid distance for attack ranges',
      'AI that tries every option and scores them',
      'Pausing the game logic while an animation plays',
    ]],

    ['h2', '1. Phases: a state machine'],
    ['p', 'At any moment the game is in exactly one <code>state</code>, and <code>update()</code> just asks which:'],
    ['table', [
      ['State', 'Waiting for…', 'Goes to'],
      ['<code>select</code>', 'Z on one of your ready ships', '<code>move</code> (or <code>enemy</code> on START)'],
      ['<code>move</code>', 'Z on a highlighted tile', 'animation, then <code>target</code> or back to <code>select</code>'],
      ['<code>target</code>', 'Z to fire or X to skip', '<code>select</code>, or <code>enemy</code> when no ship is ready'],
      ['<code>enemy</code>', 'the AI to move each enemy', '<code>select</code> (next turn)'],
      ['<code>won</code> / <code>lost</code>', 'a timer / Z', 'the next sector / a new game'],
    ]],
    ['p', 'Turn-based games, menus, cutscenes and dialog all become much easier once you think of them as states with clear ways in and out. Open DEBUG and watch <code>state</code> change as you play.'],

    ['h2', '2. Where can this ship go? Flood fill'],
    ['p', '<code>reach(u)</code> answers this with a <b>breadth-first search</b>. Imagine pouring water on the ship\'s tile: it spreads to the 4 neighbours, then to their neighbours, and so on. Each step adds the tile\'s cost (1, or 2 in a nebula). Water stops spreading where the total would go over the ship\'s movement points, at asteroids, and at enemy ships.'],
    ['code', `const queue = [start];
while (queue.length) {
  const k = queue.shift();             // the oldest tile first: that's "breadth-first"
  for (each neighbour) {
    const c = cost.get(k) + tileCost;
    if (c > u.move || c >= (cost.get(nk) ?? 99)) continue;   // too far, or no better
    cost.set(nk, c);
    from.set(nk, k);                   // remember how we got here
    queue.push(nk);
  }
}`],
    ['p', 'Every tile that ends up in <code>cost</code> is reachable: those are the blinking squares. The <code>from</code> map lets <code>pathTo()</code> walk backwards from the chosen tile to build the route the ship flies along.'],
    ['tip', 'Tiles are stored as a single number <code>k = y * W + x</code>, so they can be keys in a <code>Map</code>. Get x and y back with <code>k % W</code> and <code>flr(k / W)</code>.'],

    ['h2', '3. Attack range'],
    ['p', 'On a grid where you move in 4 directions, the distance between two tiles is "tiles across plus tiles down": <code>abs(dx) + abs(dy)</code>. A ship can hit a target when that distance is between its <code>min</code> and <code>max</code> range. The Lancer\'s minimum of 2 means enemies that get right next to it are safe, which is a weakness you can plan around.'],

    ['h2', '4. Enemy AI: try everything, keep the best'],
    ['p', 'An enemy on its turn runs <code>planFor()</code>. It doesn\'t need to be clever, just thorough:'],
    ['ul', [
      'For <b>every</b> tile it can reach (from its own flood fill)…',
      '…and <b>every</b> player ship it could shoot from that tile…',
      '…give the option a <b>score</b>: damage dealt, +10 if it would destroy the ship, minus a little for walking far.',
      'Keep the highest-scoring option.',
      'If nothing is in range anywhere, choose the reachable tile closest to your nearest ship instead.',
    ]],
    ['code', `const score = dmg + (dmg >= p.hp ? 10 : 0) - cost * 0.1;
if (!choice || score > choice.score) choice = { x, y, target: p, score };`],
    ['p', 'This "score every option" approach is called a <b>utility AI</b>. To change the enemy\'s personality, change the scoring: favour the Lancer (it\'s fragile), avoid tiles next to the Bastion, prefer nebulas, and so on.'],

    ['h2', '5. Waiting for animations'],
    ['p', 'When a ship moves, we don\'t want the next enemy to start until it arrives. <code>moveAlong()</code> stores an <code>anim</code> object with the path and a function to call when it finishes. While <code>anim</code> exists, <code>update()</code> only advances it. When it finishes, the stored function runs (attack, then carry on). Passing a function to be called later is called a <b>callback</b>.'],

    ['h2', 'Tuning'],
    ['p', 'All the numbers are in <code>TYPES</code>. Try giving the drones range 2, the Bastion 6 movement, or changing how many enemies <code>newSector()</code> creates. Balancing a strategy game is mostly tweaking a table like this and playing again.'],

    ['h2', 'Common bugs'],
    ['ul', [
      '<b>Ships move through each other.</b> The flood fill must stop at enemy ships, and you must not finish a move on top of a friend.',
      '<b>The enemy turn never ends.</b> Destroyed enemies still in the queue: skip anything with <code>hp <= 0</code>.',
      '<b>The AI freezes when it has no options.</b> Always have a fallback plan (even "stay where you are").',
    ]],

    ['h2', 'Try this'],
    ['ul', [
      'Add a "repair" action for the Bastion that heals an adjacent friend by 4.',
      'Give each ship a special ability that recharges every 3 turns.',
      'Make the AI focus on the weakest ship by adding <code>- p.hp * 0.5</code> to the score.',
      'Show the enemy\'s attack range when you hover over it.',
    ]],
  ],
};
