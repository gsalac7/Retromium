// =====================================================================
//  Tutorial: HOLLOW GROVE (top-down action adventure)
// =====================================================================

import { makeCart, sprite, flags, asciiMap } from './util.js';

const CODE = `// =============================================
//  HOLLOW GROVE: top-down adventure tutorial cart
// =============================================
// Open the LEARN tab for the full walkthrough!
//
// Controls: arrows walk, Z (A) swings your sword / reads signs.
// Goal: find the key, open the gate, claim the treasure.
//
// The world is 6 rooms (3 wide, 2 tall), each 20x16 tiles,
// all painted in the MAP tab. Sprite flags give tiles meaning:
//   flag 0 = solid        flag 4 = sign (read with Z)
//   flag 1 = cuttable     flag 5 = enemy spawn marker
//   flag 2 = locked door  flag 6 = player start marker
//   flag 3 = pickup (key #13, heart #14, chest #15)

const ROOM_W = 20, ROOM_H = 16;   // room size in tiles
const TOP = 16;                   // the HUD takes the top 16 pixels
const SCROLL_FRAMES = 30;         // how long a room transition takes

const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };

const SIGN_TEXT =
  "WELCOME TO HOLLOW GROVE!\\n" +
  "AN OLD CHEST LIES PAST THE\\n" +
  "LOCKED GATE. FIND THE KEY\\n" +
  "IN THE RUINS TO THE EAST.";

let p;          // player
let room;       // which room we're in: { x, y }
let home;       // where to respawn
let enemies;
let keys, msg, scroll, state, swing;

function init() {
  enemies = [];
  // Scan the whole world for marker tiles.
  for (let ty = 0; ty < ROOM_H * 2; ty++) {
    for (let tx = 0; tx < ROOM_W * 3; tx++) {
      const t = mget(tx, ty);
      if (fget(t, 5)) {
        enemies.push({
          rx: flr(tx / ROOM_W), ry: flr(ty / ROOM_H),       // its room
          x: (tx % ROOM_W) * 8, y: (ty % ROOM_H) * 8,       // position inside the room
          hp: 2, dx: 0, dy: 0, timer: 0, hurt: 0, kx: 0, ky: 0,
        });
        mset(tx, ty, 0);
      }
      if (fget(t, 6)) {
        home = { rx: flr(tx / ROOM_W), ry: flr(ty / ROOM_H), x: (tx % ROOM_W) * 8, y: (ty % ROOM_H) * 8 };
        mset(tx, ty, 0);
      }
    }
  }
  keys = 0;
  swing = 0;
  respawn();
  play(2, "D3 . A3 . F3 . A3 . C3 . G3 . E3 . G3 .", { bpm: 120, vol: 0.4, loop: true });
}

function respawn() {
  room = { x: home.rx, y: home.ry };
  p = { x: home.x, y: home.y, dir: "down", hp: 6, maxHp: 6, attack: 0, hurt: 0, knock: 0, kx: 0, ky: 0, walk: 0 };
  msg = null;
  scroll = null;
  state = "play";
}

// =============================================
//  TILES (positions are in pixels INSIDE the current room)
// =============================================

function tileAt(px, py) {
  return mget(room.x * ROOM_W + flr(px / 8), room.y * ROOM_H + flr(py / 8));
}
function solidAt(px, py) { return fget(tileAt(px, py), 0); }

// The hitbox is a bit smaller than the sprite (x+1..x+6, y+2..y+7)
// so you can squeeze through gaps. Top-down games feel better that way.
function blocked(x, y) {
  return solidAt(x + 1, y + 2) || solidAt(x + 6, y + 2) ||
         solidAt(x + 1, y + 7) || solidAt(x + 6, y + 7);
}

// Move on each axis separately so you slide along walls.
function tryMove(o, dx, dy) {
  if (!blocked(o.x + dx, o.y)) o.x += dx;
  if (!blocked(o.x, o.y + dy)) o.y += dy;
}

// The map tile just in front of the player (in world tile coordinates).
function front() {
  const [fx, fy] = DIRS[p.dir];
  return {
    tx: room.x * ROOM_W + flr((p.x + 4 + fx * 6) / 8),
    ty: room.y * ROOM_H + flr((p.y + 5 + fy * 6) / 8),
  };
}

// =============================================
//  UPDATE
// =============================================

function update() {
  if (state === "win") return;
  if (state === "dead") {
    if (btnp("a") || btnp("start")) respawn();
    return;
  }
  // A message box pauses the game until Z is pressed.
  if (msg) {
    if (btnp("a")) msg = null;
    return;
  }
  // During a room transition, only the scroll animation runs.
  if (scroll) {
    scroll.t++;
    if (scroll.t >= SCROLL_FRAMES) {
      room.x += scroll.dx;
      room.y += scroll.dy;
      p.x = scroll.nx;
      p.y = scroll.ny;
      scroll = null;
    }
    return;
  }

  updatePlayer();
  updateEnemies();
  checkPickups();
  checkExits();
}

function updatePlayer() {
  if (p.hurt > 0) p.hurt--;
  if (p.attack > 0) p.attack--;

  // Knockback overrides walking for a few frames.
  if (p.knock > 0) {
    p.knock--;
    tryMove(p, p.kx, p.ky);
    return;
  }
  if (p.attack > 0) return;  // can't walk mid-swing

  let dx = 0, dy = 0;
  if (btn("left")) { dx = -1; p.dir = "left"; }
  else if (btn("right")) { dx = 1; p.dir = "right"; }
  if (btn("up")) { dy = -1; if (!dx) p.dir = "up"; }
  else if (btn("down")) { dy = 1; if (!dx) p.dir = "down"; }

  if (dx || dy) {
    p.walk++;
    const ox = p.x, oy = p.y;
    tryMove(p, dx, dy);
    // Didn't move? Maybe we're pushing on a locked door.
    if (p.x === ox && p.y === oy) tryDoor();
  }

  if (btnp("a")) {
    const f = front();
    if (fget(mget(f.tx, f.ty), 4)) { msg = SIGN_TEXT; return; }          // read sign
    if (fget(mget(f.tx, f.ty), 2) && keys === 0) { msg = "THE GATE IS LOCKED."; return; }
    p.attack = 14;
    swing++;  // a new swing id, so each swing hits an enemy only once
    sound(0, "E5", 0.1, 0.35, { duty: 0, slide: -12 });
  }
  if (p.attack > 4) swordHits();
}

function tryDoor() {
  const f = front();
  if (!fget(mget(f.tx, f.ty), 2) || keys === 0) return;
  keys--;
  // open EVERY door tile in this room (the gate is 2 tiles tall)
  for (let y = 0; y < ROOM_H; y++) {
    for (let x = 0; x < ROOM_W; x++) {
      const tx = room.x * ROOM_W + x, ty = room.y * ROOM_H + y;
      if (fget(mget(tx, ty), 2)) mset(tx, ty, 0);
    }
  }
  play(1, "C5 E5 G5 C6 -", { bpm: 400, vol: 0.4 });
}

// The sword's hitbox is an 8x8 square in front of the player.
function swordBox() {
  const [fx, fy] = DIRS[p.dir];
  return { x: p.x + fx * 8, y: p.y + fy * 8 };
}

function swordHits() {
  const s = swordBox();
  // enemies
  for (const e of enemies) {
    if (e.hp <= 0 || e.rx !== room.x || e.ry !== room.y || e.lastSwing === swing) continue;
    if (abs(e.x - s.x) < 8 && abs(e.y - s.y) < 8) {
      e.lastSwing = swing;
      e.hp--;
      e.hurt = 10;
      [e.kx, e.ky] = DIRS[p.dir];   // knocked back in the sword's direction
      sound(3, "A4", 0.1, 0.5, { slide: -12 });
      if (e.hp <= 0) dropLoot(e.x + 4, e.y + 4, 0.3);
    }
  }
  // cuttable tiles (bushes)
  const tx = room.x * ROOM_W + flr((s.x + 4) / 8);
  const ty = room.y * ROOM_H + flr((s.y + 4) / 8);
  if (fget(mget(tx, ty), 1)) {
    mset(tx, ty, 0);
    sound(3, "C6", 0.08, 0.3);
    dropLoot(s.x + 4, s.y + 4, 0.25);
  }
}

// Sometimes leave a heart behind, by putting a heart tile in the map!
function dropLoot(px, py, chance) {
  if (rnd(1) > chance) return;
  const tx = room.x * ROOM_W + flr(px / 8), ty = room.y * ROOM_H + flr(py / 8);
  if (mget(tx, ty) === 0) mset(tx, ty, 14);
}

function updateEnemies() {
  for (const e of enemies) {
    if (e.hp <= 0 || e.rx !== room.x || e.ry !== room.y) continue;

    if (e.hurt > 0) {          // being knocked back
      e.hurt--;
      moveEnemy(e, e.kx * 2, e.ky * 2);
      continue;
    }
    // Wander: every so often, pick a random direction (or stand still).
    e.timer--;
    if (e.timer <= 0) {
      const choices = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]];
      [e.dx, e.dy] = choices[rndi(choices.length)];
      e.timer = 30 + rndi(60);
    }
    if (frame() % 2 === 0) moveEnemy(e, e.dx, e.dy);   // half speed

    if (p.hurt === 0 && abs(e.x - p.x) < 7 && abs(e.y - p.y) < 7) hurtPlayer(e);
  }
}

// Enemies move like the player, but can't leave their room.
function moveEnemy(e, dx, dy) {
  const nx = e.x + dx, ny = e.y + dy;
  if (nx >= 0 && nx <= 152 && !blocked(nx, e.y)) e.x = nx;
  if (ny >= 0 && ny <= 120 && !blocked(e.x, ny)) e.y = ny;
}

function hurtPlayer(src) {
  p.hp--;
  p.hurt = 45;               // invincibility frames
  p.knock = 8;
  // push the player directly away from whatever hit them
  const dx = p.x - src.x, dy = p.y - src.y;
  if (abs(dx) > abs(dy)) { p.kx = sgn(dx) * 2; p.ky = 0; }
  else { p.kx = 0; p.ky = sgn(dy) * 2; }
  sound(3, "D3", 0.25, 0.6, { slide: -12 });
  if (p.hp <= 0) {
    state = "dead";
    play(0, "G4 F4 E4 D4 C4 - -", { bpm: 200, vol: 0.4 });
  }
}

function checkPickups() {
  const tx = room.x * ROOM_W + flr((p.x + 4) / 8);
  const ty = room.y * ROOM_H + flr((p.y + 5) / 8);
  const t = mget(tx, ty);
  if (!fget(t, 3)) return;
  mset(tx, ty, 0);
  if (t === 13) { keys++; play(1, "G5 C6 E6 -", { bpm: 400, vol: 0.4 }); }
  if (t === 14) { p.hp = min(p.maxHp, p.hp + 2); sound(1, "C6", 0.15, 0.35, { slide: 5 }); }
  if (t === 15) {
    state = "win";
    quiet(2);
    play(0, "C5 C5 C5 - G4 - A4 - C5 - A4 C5 - - -", { bpm: 300, vol: 0.45 });
  }
}

// Walked off the edge of the room? Start sliding to the next one.
function checkExits() {
  if (p.x < -2) startScroll(-1, 0);
  else if (p.x > 154) startScroll(1, 0);
  else if (p.y < -3) startScroll(0, -1);
  else if (p.y > 122) startScroll(0, 1);
}

function startScroll(dx, dy) {
  scroll = {
    dx, dy, t: 0,
    // where the player will stand in the new room
    nx: dx < 0 ? 152 : dx > 0 ? 0 : p.x,
    ny: dy < 0 ? 120 : dy > 0 ? 0 : p.y,
  };
}

// =============================================
//  DRAW
// =============================================

function drawRoom(rx, ry, ox, oy) {
  rectfill(ox, TOP + oy, 160, 128, 17);   // the grass floor is just a filled rectangle
  map(rx * ROOM_W, ry * ROOM_H, ox, TOP + oy, ROOM_W, ROOM_H);
}

function drawPlayer(x, y) {
  if (p.hurt > 0 && frame() % 4 < 2) return;    // blink while invincible
  const step = p.walk % 16 < 8;
  // Walking down/up: mirror the sprite every few frames. Two frames from one drawing!
  if (p.dir === "down") spr(1, x, y, { flipX: step });
  else if (p.dir === "up") spr(2, x, y, { flipX: step });
  else spr(step ? 3 : 4, x, y, { flipX: p.dir === "left" });
}

function drawSword() {
  if (p.attack <= 0) return;
  const s = swordBox();
  const [fx, fy] = DIRS[p.dir];
  if (fy !== 0) spr(5, s.x, s.y + TOP, { flipY: fy > 0 });
  else spr(6, s.x, s.y + TOP, { flipX: fx < 0 });
}

function draw() {
  cls(0);
  if (scroll) {
    // Draw the old room sliding out and the new room sliding in.
    const k = scroll.t / SCROLL_FRAMES;
    const ox = -scroll.dx * k * 160, oy = -scroll.dy * k * 128;
    drawRoom(room.x, room.y, ox, oy);
    drawRoom(room.x + scroll.dx, room.y + scroll.dy, ox + scroll.dx * 160, oy + scroll.dy * 128);
    drawPlayer(lerp(p.x, scroll.nx, k), lerp(p.y, scroll.ny, k) + TOP);
  } else {
    drawRoom(room.x, room.y, 0, 0);
    for (const e of enemies) {
      if (e.hp <= 0 || e.rx !== room.x || e.ry !== room.y) continue;
      if (e.hurt > 0 && frame() % 4 < 2) continue;
      spr(frame() % 40 < 20 ? 17 : 18, e.x, e.y + TOP);
    }
    if (p.dir === "up") { drawSword(); drawPlayer(p.x, p.y + TOP); }
    else { drawPlayer(p.x, p.y + TOP); drawSword(); }
  }
  drawHud();
  if (msg) drawMessage(msg);
  if (state === "dead") drawMessage("YOU FAINTED...\\n\\nPRESS {A} TO TRY AGAIN.");
  if (state === "win") drawMessage("YOU FOUND THE TREASURE\\nOF HOLLOW GROVE!\\n\\nTHANKS FOR PLAYING.");
}

function drawHud() {
  rectfill(0, 0, 160, TOP, 0);
  // Hearts: every heart is 2 hp. Empty ones are the SAME sprite drawn
  // with a gray palette (pal 2). Half hearts draw sprite 20 on top.
  for (let i = 0; i < p.maxHp / 2; i++) {
    const left = p.hp - i * 2;
    const x = 4 + i * 9;
    spr(14, x, 4, left >= 2 ? {} : { pal: 2 });
    if (left === 1) spr(20, x, 4);
  }
  // mini-map: one little box per room
  for (let ry = 0; ry < 2; ry++) {
    for (let rx = 0; rx < 3; rx++) {
      const here = rx === room.x && ry === room.y;
      rectfill(66 + rx * 8, 3 + ry * 6, 7, 5, here ? 12 : 2);
    }
  }
  spr(13, 128, 4);
  print("X" + keys, 138, 6, 5);
}

function drawMessage(text) {
  rectfill(6, 98, 148, 42, 0);
  rect(6, 98, 148, 42, 5);
  print(text, 12, 104, 5);
}
`;

const WORLD = [
  'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
  'T..................TT..................TT..................T',
  'T..*......TT....*..TT..bb.......e......TT.WWWWWW.....e.....T',
  'T.........TT.......TT..bb..............TT.WWWWWW...........T',
  'T...S..............TT.........RR.......TT.WWW..............T',
  'T.......*..........TT.....e...RR...*...TT.WW.....RRRRRR....T',
  'T...@..........b...TT..................TT........R....R.e..T',
  'T..............b.................................R.k..R....T',
  'T................................................R....R....T',
  'T....RR............TT...*......e.......TT...e....RR..RR....T',
  'T....RR.....*......TT..........bb......TT..................T',
  'T..*...............TT....RR....bb......TT....*.......e.....T',
  'T.........b........TT....RR............TT..........b.......T',
  'T..................TT..........*....e..TT................h.T',
  'T..................TT..................TT..................T',
  'TTTTTTTTT..TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
  'TTTTTTTTT..TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
  'T..................TT..............T...TT..................T',
  'T..*..........*....TT.h.........*..T...TT..................T',
  'T...WWWWWWWW.......TT...RR.........T...TT...*.....*........T',
  'T..WWWWWWWWWW...b..TT...RR.....e...T...TT..................T',
  'T..WWWWWWWWWW...hb.TT..............T...TT......*.....*.....T',
  'T..WWWWWWWWWW...b..TT..............T...TT..b...............T',
  'T...WWWWWWWW..............e........D.......b......C........T',
  'T..................................D.......b...............T',
  'T..................TT..............T...TT..b...............T',
  'T........RR....e...TT..............T...TT......*.....*.....T',
  'T........RR........TT.......RR.....T...TT..................T',
  'T...*.e............TT..*....RR.e...T...TT.........*....*...T',
  'T.........*........TT..............T...TT..................T',
  'T..................TT..............T...TT..................T',
  'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
];

export function build() {
  const cart = makeCart('hollow grove', CODE, [
    [0, 29, 20, 26],  // P0 hero: skin, light blue, dark brown
    [0, 16, 15, 14],  // P1 plants: greens
    [0, 4, 3, 2],     // P2 stone + sword + empty hearts: grays
    [0, 21, 20, 19],  // P3 water: blues
    [0, 13, 12, 10],  // P4 gold: key, chest
    [0, 9, 8, 6],     // P5 blob enemy: reds
    [0, 5, 8, 7],     // P6 hearts and flowers
    [0, 28, 27, 26],  // P7 wood: door, sign
  ]);
  sprite(cart, 1, 0, ['00333300', '03333330', '01311310', '01111110', '02222220', '12222221', '02222220', '03300300']); // hero down
  sprite(cart, 2, 0, ['00333300', '03333330', '03333330', '01333310', '02222220', '12222221', '02222220', '03300300']); // hero up
  sprite(cart, 3, 0, ['00333300', '03333330', '03331310', '00311110', '00222200', '00221200', '00222200', '00330330']); // hero side
  sprite(cart, 4, 0, ['00333300', '03333330', '03331310', '00311110', '00222200', '00221200', '00222200', '03300030']); // hero side step
  sprite(cart, 5, 2, ['00010000', '00121000', '00121000', '00121000', '00121000', '03333300', '00030000', '00030000']); // sword up
  sprite(cart, 6, 2, ['00000000', '00000000', '00300000', '33321111', '33322220', '00300000', '00000000', '00000000']); // sword right
  sprite(cart, 7, 1, ['00111100', '01112210', '11211121', '12111211', '11121111', '01111110', '00033000', '00033000']); // tree
  sprite(cart, 8, 2, ['00111100', '01122110', '11222211', '12222221', '12222321', '12223221', '01222210', '00333300']); // rock
  sprite(cart, 9, 3, ['22222222', '22112222', '21221222', '22222222', '22222112', '22221221', '22222222', '22222222']); // water
  sprite(cart, 10, 1, ['00000000', '00111100', '01211210', '11111111', '12112121', '11211111', '01111110', '00000000']); // bush
  sprite(cart, 11, 6, ['00000000', '00100000', '01210000', '00100100', '00001210', '00000100', '00000000', '00000000']); // flowers
  sprite(cart, 12, 7, ['33333333', '32222223', '32222223', '32213223', '32233223', '32223223', '32222223', '33333333']); // locked gate
  sprite(cart, 13, 4, ['00000000', '02220000', '20002000', '20002222', '02220202', '00000202', '00000000', '00000000']); // key
  sprite(cart, 14, 6, ['00000000', '02202200', '21222220', '22222220', '02222200', '00222000', '00020000', '00000000']); // heart
  sprite(cart, 15, 4, ['00000000', '03333330', '32222223', '32222223', '33313333', '32212223', '32222223', '33333333']); // chest
  sprite(cart, 16, 7, ['33333333', '31111113', '31221113', '31112213', '33333333', '00033000', '00033000', '00033000']); // sign
  sprite(cart, 17, 5, ['00000000', '00111100', '01111110', '11311311', '11111111', '12222221', '12222221', '01100110']); // blob
  sprite(cart, 18, 5, ['00000000', '00000000', '00111100', '01311310', '11111111', '12222221', '12222221', '11111111']); // blob squish
  sprite(cart, 19, 4, ['00011000', '00111100', '01111110', '00022000', '00022000', '00022000', '00033000', '00000000']); // start marker
  sprite(cart, 20, 6, ['00000000', '02200000', '21222000', '22222000', '02222000', '00222000', '00020000', '00000000']); // half heart
  flags(cart, {
    7: 0b1, 8: 0b1, 9: 0b1, 10: 0b11, 12: 0b101, 16: 0b10001, // solid (+cuttable / door / sign)
    13: 0b1000, 14: 0b1000, 15: 0b1000,                       // pickups
    17: 0b100000, 19: 0b1000000,                              // markers
  });
  asciiMap(cart, WORLD, {
    '.': 0, 'T': 7, 'R': 8, 'W': 9, 'b': 10, '*': 11, 'D': 12, 'k': 13, 'h': 14, 'C': 15, 'S': 16, 'e': 17, '@': 19,
  });
  return cart;
}

export const lesson = {
  id: 'adventure',
  title: 'Hollow Grove',
  genre: 'Top-down adventure',
  level: 'Intermediate',
  summary: 'Flip-screen rooms, sword hitboxes, knockback, keys and doors, signs.',
  build,
  doc: [
    ['h1', 'Hollow Grove: build a top-down adventure'],
    ['p', 'A sword, a world split into screens, monsters to bonk, a locked gate and a treasure. Top-down adventures are about <b>exploring a space</b>, and they teach you how to organize a world bigger than one screen.'],
    ['h2', 'What you\'ll learn'],
    ['ul', [
      'Splitting a big map into <b>rooms</b> with slide transitions',
      'Room-local coordinates vs. world tile coordinates',
      'Facing directions and a <b>sword hitbox</b> in front of the player',
      'Knockback and invincibility frames',
      'Wandering enemy AI with random timers',
      'Keys, locked doors and pickups using flags and <code>mset</code>',
      'Signs and message boxes that pause the game',
      'A HUD with hearts (including half hearts) and a mini-map',
    ]],

    ['h2', '1. The world is a grid of rooms'],
    ['p', 'Open the MAP tab. The world is 60×32 tiles: <b>3 rooms across, 2 down</b>, each 20×16 tiles. The dashed screen lines in the editor are 20×18, but this cart reserves the top 2 tile rows for the HUD. That leaves 16 rows for the room.'],
    ['p', 'The game only cares about <b>one room at a time</b>. The player\'s <code>x, y</code> are pixels <i>inside</i> the current room (0-152, 0-120), and <code>room.x, room.y</code> say which room. To look up a tile, convert to world tiles:'],
    ['code', `function tileAt(px, py) {
  return mget(room.x * ROOM_W + flr(px / 8), room.y * ROOM_H + flr(py / 8));
}`],
    ['p', 'Drawing a room is one <code>map()</code> call that copies a 20×16 window of the world to the screen, below the HUD:'],
    ['code', `map(rx * ROOM_W, ry * ROOM_H, ox, TOP + oy, ROOM_W, ROOM_H);`],

    ['h2', '2. Room transitions'],
    ['p', 'When the player walks past an edge, <code>startScroll(dx, dy)</code> begins a 30-frame slide. During the slide, <code>update()</code> does nothing else, and <code>draw()</code> draws <b>two rooms</b>: the old one sliding out and the new one sliding in. Both use the same offset, so they move together.'],
    ['code', `const k = scroll.t / SCROLL_FRAMES;           // 0 → 1 over the slide
const ox = -scroll.dx * k * 160;               // old room slides away
drawRoom(room.x, room.y, ox, oy);
drawRoom(room.x + scroll.dx, room.y + scroll.dy, ox + scroll.dx * 160, oy + scroll.dy * 128);`],
    ['tip', 'For this to work, exits must line up: a gap on the right edge of one room needs a gap in the same rows on the left edge of the next. Check rooms A→B or D→E in the map editor.'],

    ['h2', '3. Sliding along walls'],
    ['p', '<code>tryMove</code> moves X and Y separately. If you walk diagonally into a wall, the blocked axis stops but the other one still moves. You slide along the wall instead of sticking to it. The hitbox is a bit smaller than the sprite (6×6 at the feet), so you can slip through 1-tile gaps.'],

    ['h2', '4. Facing and the sword'],
    ['p', 'The player remembers <code>p.dir</code>. The <code>DIRS</code> table turns a direction name into a step: <code>right → [1, 0]</code>. The sword\'s hitbox is simply one tile in front:'],
    ['code', `const [fx, fy] = DIRS[p.dir];
return { x: p.x + fx * 8, y: p.y + fy * 8 };`],
    ['p', 'Each swing gets a new <code>swing</code> number, and enemies remember the last swing that hit them. That stops one swing from hitting the same enemy every frame. The same box also checks for <b>cuttable</b> tiles (flag 1): bushes are erased with <code>mset</code> and sometimes drop a heart. The drop is a heart <i>tile</i> placed in the map.'],

    ['h2', '5. Getting hurt: knockback + i-frames'],
    ['p', 'When a blob touches you, <code>hurtPlayer</code> takes 1 hp, sets <code>p.hurt = 45</code> (invincible and blinking for 45 frames), and sets <code>p.knock = 8</code>. For those 8 frames, the player is pushed directly away from the enemy instead of walking. Enemies get the same treatment when you hit them.'],

    ['h2', '6. Enemy AI in five lines'],
    ['p', 'Each blob has a countdown timer. When it runs out, it picks a random direction from a list (including "stand still") and a new random timer. It moves every other frame, so it\'s half your speed. That\'s it: simple, readable and surprisingly lively.'],
    ['code', `if (e.timer <= 0) {
  const choices = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]];
  [e.dx, e.dy] = choices[rndi(choices.length)];
  e.timer = 30 + rndi(60);
}`],

    ['h2', '7. Keys, doors, signs, pickups'],
    ['p', 'Everything interactive is driven by flags:'],
    ['table', [['Flag', 'Meaning', 'Sprites'], ['0', 'Solid', 'tree, rock, water, bush, gate, sign'], ['1', 'Cuttable', 'bush #10'], ['2', 'Locked door', 'gate #12'], ['3', 'Pickup', 'key #13, heart #14, chest #15'], ['4', 'Sign', '#16'], ['5', 'Enemy spawn', 'blob #17'], ['6', 'Player start', '#19']]],
    ['ul', [
      '<b>Pickups</b>: the tile under the player\'s feet is checked each frame. If it has flag 3, it\'s erased and the code checks the sprite <i>number</i> to decide what it was.',
      '<b>Doors</b>: if you push against a door tile (you tried to move but didn\'t) and have a key, every door tile in the room is erased.',
      '<b>Signs</b>: pressing Z while facing a sign sets <code>msg</code>. While <code>msg</code> is set, <code>update()</code> returns early, which pauses the game.',
    ]],

    ['h2', '8. The HUD'],
    ['p', 'Hearts are <code>hp / 2</code>. A full heart is sprite 14. An empty heart is <i>the same sprite</i> drawn with the gray palette (<code>{ pal: 2 }</code>). A half heart draws the gray heart, then sprite 20 (the left half) on top. The mini-map is 6 tiny rectangles, with the current room highlighted.'],

    ['h2', 'Code map'],
    ['table', [['Function', 'What it does'],
      ['init()', 'finds the start marker and turns enemy markers into enemies'],
      ['respawn()', 'back to the start room with full hearts'],
      ['tileAt / solidAt / blocked', 'room pixels → world tiles → "can I stand here?"'],
      ['tryMove(o, dx, dy)', 'moves anything (player or blob), one axis at a time'],
      ['front()', 'the world tile right in front of the player'],
      ['updatePlayer()', 'walking, facing, attacking, knockback'],
      ['tryDoor()', 'opens locked gates if you have a key'],
      ['swordBox() / swordHits()', 'where the sword is and what it touches'],
      ['dropLoot()', 'maybe leaves a heart behind'],
      ['updateEnemies() / moveEnemy()', 'wandering, getting hit and knocked back'],
      ['hurtPlayer(src)', 'damage, knockback away from src, invincibility'],
      ['checkPickups()', 'keys, hearts and the treasure chest under your feet'],
      ['checkExits() / startScroll()', 'walking off an edge slides to the next room'],
      ['draw(), drawRoom(), drawHud()...', 'the room (or two rooms while sliding), sprites, then the HUD']]],

    ['h2', 'Three coordinate systems'],
    ['p', 'Most bugs in this kind of game come from mixing up coordinates. Hollow Grove uses three, and the code converts between them in just a few places:'],
    ['table', [['System', 'Example', 'Used for'],
      ['room pixels', 'p.x = 76', 'moving and drawing the player and enemies'],
      ['room tiles', 'flr(p.x / 8) = 9', 'thinking about one screen'],
      ['world tiles', 'room.x * 20 + 9 = 29', 'mget / mset (the whole map)']]],
    ['p', 'The rule of thumb: <b>store positions in room pixels, and convert to world tiles only when you talk to the map</b>. <code>tileAt()</code> and <code>front()</code> are the only places that do the conversion.'],

    ['h2', 'Why a flip-screen world?'],
    ['p', 'Early adventure games used separate screens instead of a smoothly scrolling camera. It has real advantages, even today:'],
    ['ul', [
      'Each room is a small puzzle you can design and test on its own.',
      'Only one room\'s enemies need updating, which was important on slow hardware.',
      'The slide between rooms gives the player a moment to breathe and get their bearings.',
      'The mini-map is simple: one rectangle per room.',
    ]],

    ['h2', 'Tuning table'],
    ['table', [['Change', 'Effect'],
      ['<code>SCROLL_FRAMES = 12</code>', 'snappy room changes'],
      ['<code>SCROLL_FRAMES = 60</code>', 'slow, cinematic slides'],
      ['<code>p.hurt = 45</code> → <code>90</code>', 'longer invincibility after a hit: easier'],
      ['blob <code>timer = 30 + rndi(60)</code> → <code>10 + rndi(20)</code>', 'twitchy, unpredictable enemies'],
      ['<code>dropLoot(..., 0.3)</code> → <code>1</code>', 'every bush and blob drops a heart']]],

    ['h2', 'Common bugs'],
    ['ul', [
      '<b>Getting hit 60 times a second</b>: without invincibility frames, one touch drains every heart instantly.',
      '<b>One swing, many hits</b>: the sword box exists for several frames. The <code>swing</code> counter makes sure each swing hits each enemy once.',
      '<b>Exits that don\'t line up</b>: walk through a gap and you\'re inside a tree in the next room. Exits must match on both sides.',
      '<b>Map changes that disappear</b>: <code>mset</code> changes RAM only. That\'s why bushes come back when you press RUN again, but stay cut while you play.',
    ]],
    ['h2', 'Try this'],
    ['ul', [
      'Add a second enemy type that <b>chases</b> the player when within 40 pixels (hint: <code>sgn(p.x - e.x)</code>).',
      'Give enemies a chance to drop a <b>key</b> instead of a heart, and add a second locked gate.',
      'Make a <b>new room</b>: the map is 128×64 tiles, so there\'s space for a 4th column of rooms. Update the mini-map loops.',
      'Add a ranged weapon: pressing X (the B button) shoots an arrow object that travels in <code>p.dir</code> until it hits a solid tile.',
      'Make enemies respawn when you re-enter a room (store their start positions).',
    ]],
  ],
};
