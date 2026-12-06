// =====================================================================
//  templates.js: starter games for FILE → New cart
// ---------------------------------------------------------------------
//  A blank page is scary. Each template is a tiny game that already
//  works: press RUN and play it, then make it yours. The numbers worth
//  changing are at the top of the code, under "CHANGE THESE".
// =====================================================================

import { emptyCart } from './cart.js';
import { makeCart, sprites, flags, asciiMap } from './tutorials/util.js';
import { FINAL_CODE as CATCH_CODE } from './tutorials/build-along.js';

// ---------------------------------------------------------------------
//  PLATFORMER
// ---------------------------------------------------------------------
const PLATFORMER_CODE = `// MY PLATFORMER
// Press RUN to play: arrows run, Z jumps. Grab every coin!
//
// Make it yours:
//   - change the numbers under CHANGE THESE, then press RUN again
//   - redraw the hero (sprite 1) or the ground (sprite 16) in SPRITES
//   - paint a new level in MAP: sprite 16 is ground, 17 is a coin
// Flags (in SPRITES): flag 0 = solid, flag 1 = coin

// ===== CHANGE THESE =====
const SPEED = 1.5;      // how fast you run
const JUMP = 3.5;       // how high you jump
const GRAVITY = 0.2;    // how quickly you fall back down
const LEVEL_W = 40;     // the level's width, in tiles

let p, coins, total, camX;

function init() {
  respawn();
  coins = 0;
  camX = 0;
  // count the coins painted on the map
  total = 0;
  for (let y = 0; y < 18; y++) {
    for (let x = 0; x < LEVEL_W; x++) {
      if (fget(mget(x, y), 1)) total++;
    }
  }
}

// Put the hero back at the start.
// w and h are the hero's size for collisions: 6 wide (a little thinner than
// the 8-pixel sprite, so you can fit through gaps), 8 tall.
function respawn() {
  p = { x: 16, y: 104, w: 6, h: 8, vx: 0, vy: 0, onGround: false, flip: false };
}

function update() {
  // run
  p.vx = 0;
  if (btn("left")) { p.vx = -SPEED; p.flip = true; }
  if (btn("right")) { p.vx = SPEED; p.flip = false; }

  // jump, but only from the ground
  if (btnp("a") && p.onGround) {
    p.vy = -JUMP;
    sound(0, "C5", 0.1, 0.4, { slide: 7 });
  }
  p.vy = min(p.vy + GRAVITY, 4);

  // move, stopping right at walls and floors (tiles with flag 0)
  const hit = move(p, p.vx, p.vy);
  if (hit.y) p.vy = 0;            // landed, or bumped your head
  p.onGround = hit.ground;

  // grab a coin: the tile in the middle of the hero
  const tx = flr((p.x + 3) / 8), ty = flr((p.y + 4) / 8);
  if (fget(mget(tx, ty), 1)) {
    mset(tx, ty, 0);
    coins++;
    sound(1, "E6", 0.08, 0.4);
    burst(tx * 8 + 4, ty * 8 + 4, [12, 5], 8);
  }

  // fell in a hole? back to the start (the coins you got stay got)
  if (p.y > 144) {
    sound(3, "C2", 0.3, 0.5, { decay: true });
    respawn();
  }

  // the camera follows the hero, but stops at the level's edges
  camX = clamp(p.x - 76, 0, LEVEL_W * 8 - W);
}

function draw() {
  cls(20);                        // the sky
  camera(camX, 0);
  map();
  spr(1, p.x - 1, p.y, { flipX: p.flip });   // -1: the sprite is 8 wide, the hero's box is 6
  camera();
  print("COINS " + coins + "/" + total, 4, 4, 5);
  if (coins === total) print("YOU GOT THEM ALL!", 46, 40, 12);
}
`;

const PLATFORMER_LEVEL = [
  '........................................',
  '........................................',
  '........................................',
  '........................................',
  '........................................',
  '........................................',
  '........................................',
  '........................................',
  '..................oooo..................',
  '..................####..................',
  '........................................',
  '..........o..oooo.........o..oooo.......',
  '.............####............####.......',
  '........................................',
  '....ooo............................ooo..',
  '#########...#############...############',
  '#########...#############...############',
  '#########...#############...############',
];

function platformer() {
  const cart = makeCart('my platformer', PLATFORMER_CODE, [
    [0, 16, 15, 27],   // P0 ground: grass and earth
    [0, 5, 4, 3],      // P1 grays
    [0, 29, 8, 0],     // P2 hero: skin, red, black
    [0, 13, 12, 10],   // P3 coin: gold
    [0, 21, 20, 19], [0, 25, 24, 22], [0, 13, 11, 6], [0, 28, 27, 26],
  ]);
  sprites(cart, {
    1: [2, ['00222200', '02222220', '00111300', '00111100', '03222230', '00222200', '00300300', '03300330']],
    16: [0, ['11111111', '12121212', '22222222', '23222232', '22222222', '22232222', '32222223', '22222222']],
    17: [3, ['00000000', '00333300', '03222230', '03212230', '03212230', '03222230', '00333300', '00000000']],
  });
  flags(cart, { 16: 0b1, 17: 0b10 });
  asciiMap(cart, PLATFORMER_LEVEL, { '.': 0, '#': 16, 'o': 17 });
  return cart;
}

// ---------------------------------------------------------------------
//  TOP-DOWN ADVENTURE
// ---------------------------------------------------------------------
const TOPDOWN_CODE = `// MY ADVENTURE
// Press RUN to play: arrows walk. Find all the gems,
// and don't let the slime catch you!
//
// Make it yours:
//   - change the numbers under CHANGE THESE, then press RUN again
//   - redraw the hero (1), the slime (2 and 3), walls (16) or gems (17) in SPRITES
//   - paint a new room in MAP: 16 is a wall, 17 is a gem, 18 is grass
// Flags (in SPRITES): flag 0 = solid, flag 1 = gem

// ===== CHANGE THESE =====
const SPEED = 1;          // how fast you walk
const SLIME_SPEED = 0.4;  // how fast the slime chases you

let p, slime, gems, total;

function init() {
  p = { x: 76, y: 120, flip: false };   // 8x8, the size move() and overlap() use if you don't give w and h
  slime = { x: 76, y: 24 };
  gems = 0;
  // count the gems painted on the map
  total = 0;
  for (let y = 0; y < 18; y++) {
    for (let x = 0; x < 20; x++) {
      if (fget(mget(x, y), 1)) total++;
    }
  }
}

function update() {
  if (gems === total) return;      // you won: everything stops

  // walk; move() stops you at walls and lets you slide along them
  let dx = 0, dy = 0;
  if (btn("left")) { dx = -SPEED; p.flip = true; }
  if (btn("right")) { dx = SPEED; p.flip = false; }
  if (btn("up")) dy = -SPEED;
  if (btn("down")) dy = SPEED;
  move(p, dx, dy);

  // pick up a gem
  const tx = flr((p.x + 4) / 8), ty = flr((p.y + 4) / 8);
  if (fget(mget(tx, ty), 1)) {
    mset(tx, ty, 18);              // put grass where the gem was
    gems++;
    sound(0, "G5", 0.1, 0.4, { slide: 12 });
    burst(tx * 8 + 4, ty * 8 + 4, [20, 21, 5], 12);
  }

  // the slime slowly follows you (walls stop it too)
  move(slime, sgn(p.x - slime.x) * SLIME_SPEED, sgn(p.y - slime.y) * SLIME_SPEED);

  // caught!
  if (overlap(p, slime)) {
    sound(3, "C3", 0.3, 0.6, { decay: true });
    shake(3);
    init();
  }
}

function draw() {
  cls(15);
  map();
  spr(anim([2, 3], 15), slime.x, slime.y);    // the slime wobbles: sprites 2 and 3, 15 frames each
  spr(1, p.x, p.y, { flipX: p.flip });
  print("GEMS " + gems + "/" + total, 4, 1, 5);
  if (gems === total) {
    rectfill(30, 60, 100, 20, 0);
    print("YOU FOUND THEM ALL!", 42, 67, 12);
  }
}
`;

const TOPDOWN_LEVEL = [
  '....................',
  '####################',
  '#..................#',
  '#..g....,.......g..#',
  '#..................#',
  '#....##......##....#',
  '#....#........#....#',
  '#...........,......#',
  '#........##........#',
  '#.,......##......,.#',
  '#......,...........#',
  '#.........g........#',
  '#....#........#....#',
  '#....##......##....#',
  '#..................#',
  '#..g.......,....g..#',
  '#..................#',
  '####################',
];

function topdown() {
  const cart = makeCart('my adventure', TOPDOWN_CODE, [
    [0, 3, 2, 1],      // P0 stone walls
    [0, 15, 16, 13],   // P1 grass and flowers
    [0, 29, 19, 26],   // P2 hero: skin, blue, brown
    [0, 20, 21, 5],    // P3 gem
    [0, 16, 17, 14],   // P4 slime: greens
    [0, 25, 24, 22], [0, 13, 11, 6], [0, 28, 27, 26],
  ]);
  sprites(cart, {
    1: [2, ['00333300', '03333330', '03113130', '00111100', '02222220', '01222210', '00200200', '00300300']],
    2: [4, ['00000000', '00033000', '00311300', '03111130', '31311313', '31111113', '31111113', '03333330']],
    3: [4, ['00000000', '00000000', '00333300', '03111130', '31311313', '31111113', '31111113', '33333333']],
    16: [0, ['11121111', '11121111', '22222222', '12111121', '12111121', '22222222', '11121111', '33333333']],
    17: [3, ['00000000', '00011000', '00133100', '01333310', '01322310', '00122100', '00011000', '00000000']],
    18: [1, ['11111111', '11121111', '11111111', '12111112', '11111111', '11112111', '11111111', '21111111']],
    19: [1, ['11111111', '11311111', '13231111', '11311121', '11111111', '11111311', '11113231', '11111311']],
  });
  flags(cart, { 16: 0b1, 17: 0b10 });
  asciiMap(cart, TOPDOWN_LEVEL, { '.': 18, '#': 16, 'g': 17, ',': 19 });
  for (let x = 0; x < 20; x++) cart.map[x] = 0;   // row 0: left empty for the gem counter
  return cart;
}

// ---------------------------------------------------------------------
//  SPACE SHOOTER
// ---------------------------------------------------------------------
const SHOOTER_CODE = `// MY SPACE SHOOTER
// Press RUN to play: arrows fly, Z fires. Don't let the
// saucers touch you!
//
// Make it yours:
//   - change the numbers under CHANGE THESE, then press RUN again
//   - redraw your ship (sprite 1) or the saucer (sprite 2) in SPRITES
//   - give the saucers a new way to move in update()

// ===== CHANGE THESE =====
const SHIP_SPEED = 1.5;   // how fast your ship flies
const SHOT_SPEED = 4;     // how fast your shots fly
const ENEMY_EVERY = 45;   // a new saucer every this many frames (lower = harder)
const LIVES = 3;

let ship, shots, enemies, stars, score, lives, timer, over;

function init() {
  ship = { x: 76, y: 124 };
  shots = [];
  enemies = [];
  score = 0;
  lives = LIVES;
  timer = 0;
  over = false;
  // a starfield: 40 dots at random places and speeds
  stars = [];
  for (let i = 0; i < 40; i++) stars.push({ x: rnd(W), y: rnd(H), speed: 0.2 + rnd(1) });
}

function update() {
  for (const s of stars) { s.y += s.speed; if (s.y > H) s.y = 0; }
  if (over) { if (btnp("a")) init(); return; }

  // fly
  if (btn("left")) ship.x -= SHIP_SPEED;
  if (btn("right")) ship.x += SHIP_SPEED;
  if (btn("up")) ship.y -= SHIP_SPEED;
  if (btn("down")) ship.y += SHIP_SPEED;
  ship.x = clamp(ship.x, 0, W - 8);
  ship.y = clamp(ship.y, 60, H - 8);

  // fire
  if (btnp("a")) {
    shots.push({ x: ship.x + 3, y: ship.y, w: 2, h: 4 });
    sound(0, "A5", 0.06, 0.3, { slide: -12 });
  }
  for (const s of shots) s.y -= SHOT_SPEED;   // shots are 2x4 boxes: { x, y, w: 2, h: 4 }
  shots = shots.filter((s) => s.y > -4);

  // new saucers drop in from the top
  timer--;
  if (timer <= 0) {
    timer = ENEMY_EVERY;
    enemies.push({ x: rnd(W - 8), y: -8, t: rnd(6) });
  }

  for (const e of enemies) {
    e.t += 0.05;
    e.y += 0.6;
    e.x += sin(e.t) * 0.8;                 // wobble from side to side

    // hit by a shot?
    for (const s of shots) {
      if (!e.dead && overlap(s, e)) {
        e.dead = true;
        s.y = -100;                         // the shot is used up (far above, where nothing can touch it)
        score++;
        burst(e.x + 4, e.y + 4, [12, 11, 8], 14);
        sound(3, "C4", 0.15, 0.4, { decay: true });
      }
    }

    // crashed into the ship?
    if (!e.dead && overlap(e, ship)) {
      e.dead = true;
      lives--;
      shake(4, 15);
      burst(ship.x + 4, ship.y + 4, [8, 7], 16);
      sound(3, "C2", 0.4, 0.7, { decay: true });
      if (lives <= 0) over = true;
    }
  }
  enemies = enemies.filter((e) => !e.dead && e.y < H);
}

function draw() {
  cls(0);
  for (const s of stars) pset(s.x, s.y, s.speed > 0.8 ? 5 : 2);
  for (const s of shots) rectfill(s.x, s.y, 2, 4, 12);
  for (const e of enemies) spr(2, e.x, e.y);
  if (!over) spr(1, ship.x, ship.y);
  print("SCORE " + score, 4, 4, 5);
  print("LIVES " + lives, 120, 4, 8);
  if (over) {
    print("GAME OVER", 44, 56, 8, 2);
    print("PRESS {A} TO PLAY AGAIN", 38, 76, 5);
  }
}
`;

function shooter() {
  const cart = makeCart('my space shooter', SHOOTER_CODE, [
    [0, 5, 3, 0], [0, 5, 4, 3],
    [0, 4, 19, 8],     // P2 ship: silver, blue, red
    [0, 16, 24, 23],   // P3 saucer: green dome, purple body
    [0, 21, 20, 19], [0, 25, 24, 22], [0, 13, 11, 6], [0, 28, 27, 26],
  ]);
  sprites(cart, {
    1: [2, ['00011000', '00011000', '00122100', '01122110', '11111111', '11311311', '10011001', '30000003']],
    2: [3, ['00011000', '00111100', '02222220', '22322322', '22222222', '02222220', '00200200', '00000000']],
  });
  return cart;
}

// ---------------------------------------------------------------------
//  The list shown in FILE → New cart
// ---------------------------------------------------------------------
export const TEMPLATES = [
  { id: 'blank', title: 'BLANK', about: 'A dot you can move. Start from almost nothing.', build: () => emptyCart('my game') },
  { id: 'platformer', title: 'PLATFORMER', about: 'Run, jump and grab coins across a level from the MAP tab.', build: platformer },
  { id: 'topdown', title: 'ADVENTURE', about: 'Walk around a room, find the gems, dodge a slime.', build: topdown },
  { id: 'shooter', title: 'SPACE SHOOTER', about: 'Fly, fire and blast the saucers before they hit you.', build: shooter },
  { id: 'catch', title: 'CATCH', about: 'Star Catcher from BUILD ALONG: catch stars, dodge rocks.', build: () => { const c = emptyCart('my catch game'); c.code = CATCH_CODE; return c; } },
];
