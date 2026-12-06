// =====================================================================
//  demo-cart.js: "COIN HOP", the built-in example game
// ---------------------------------------------------------------------
//  Shows off sprites, palettes, flags, the tile map, camera scrolling,
//  collisions and sound. Load it from the DEMO button and read the code!
// =====================================================================

import { emptyCart } from './cart.js';
import { MAP_W } from './console/specs.js';
import { pattern, song } from './tutorials/util.js';

// Sprite art: each string is one row, each digit a palette slot (0 = transparent).
const ART = {
  3: { pal: 3, rows: ['00333300', '03222230', '32212223', '32212223', '32212223', '32212223', '03222230', '00333300'] }, // coin
  4: { pal: 0, rows: ['11111111', '12111211', '22222222', '22322232', '22222222', '23222322', '22222222', '32223222'] }, // grass
  5: { pal: 4, rows: ['11111113', '12222223', '12222223', '33333333', '11131111', '22232222', '22232222', '33333333'] }, // brick
  6: { pal: 1, rows: ['00000000', '00011000', '00111100', '01111110', '11111111', '11111111', '02222220', '00000000'] }, // cloud
};

// The hero: 16x16 pictures, each a 2x2 block of sprites (n, n+1 on top, n+16, n+17 below).
// Letters stand for palette slots: . see-through, o outline, r red cap, b blue clothes, s skin.
// Every 8x8 sprite has its own palette, so the top half uses palette 2 (outline, red, skin)
// and the bottom half palette 5 (outline, blue, skin). Outline and skin sit in the same
// slots in both, so the head can bob across the line between the halves.
const HERO = {
  32: [ // standing still
    '................',
    '.....ooooo......',
    '....orrrrro.....',
    '...orsrrrrro....',
    '...orrrrrrrrrro.',
    '...oosssssoooo..',
    '...ossssososo...',
    '...osssssssso...',
    '....osssssso....',
    '...obbbbbbbo....',
    '..obobbbbbobo...',
    '..osobbbbboso...',
    '...ooooosooo....',
    '...obbo.obbo....',
    '...obbo.obbo....',
    '...oooo.ooooo...',
  ],
  34: [ // blinking
    '................',
    '.....ooooo......',
    '....orrrrro.....',
    '...orsrrrrro....',
    '...orrrrrrrrrro.',
    '...oosssssoooo..',
    '...osssssssso...',
    '...osssssssso...',
    '....osssssso....',
    '...obbbbbbbo....',
    '..obobbbbbobo...',
    '..osobbbbboso...',
    '...ooooosooo....',
    '...obbo.obbo....',
    '...obbo.obbo....',
    '...oooo.ooooo...',
  ],
  36: [ // run: stride
    '................',
    '......ooooo.....',
    '.....orrrrro....',
    '....orsrrrrro...',
    '....orrrrrrrrrro',
    '....oosssssoooo.',
    '....ossssososo..',
    '....osssssssso..',
    '.....osssssso...',
    '...obbbbbbbooo..',
    '...obbbbbbbbbso.',
    '..oobbbbbbbooo..',
    '.osoooooosooo...',
    '..obbo...obbo...',
    '.obbo.....obbo..',
    '.ooo......oooo..',
  ],
  38: [ // run: legs passing, body 1 pixel up
    '......ooooo.....',
    '.....orrrrro....',
    '....orsrrrrro...',
    '....orrrrrrrrrro',
    '....oosssssoooo.',
    '....ossssososo..',
    '....osssssssso..',
    '.....osssssso...',
    '...obbbbbbbo....',
    '...obbbbbobbo...',
    '...obbbbboso....',
    '...ooooosooo....',
    '....obbbbbo.....',
    '...obboobbo.....',
    '...ooo..obbo....',
    '........oooo....',
  ],
  40: [ // run: stride, other arm forward
    '................',
    '......ooooo.....',
    '.....orrrrro....',
    '....orsrrrrro...',
    '....orrrrrrrrrro',
    '....oosssssoooo.',
    '....ossssososo..',
    '....osssssssso..',
    '.....osssssso...',
    '...obbbbbbbo....',
    '...obbbbbobbo...',
    '...obbbbboso....',
    '...ooooosooo....',
    '..obbo...obbo...',
    '.obbo.....obbo..',
    '.ooo......oooo..',
  ],
  42: [ // run: passing again
    '......ooooo.....',
    '.....orrrrro....',
    '....orsrrrrro...',
    '....orrrrrrrrrro',
    '....oosssssoooo.',
    '....ossssososo..',
    '....osssssssso..',
    '.....osssssso...',
    '...obbbbbbbooo..',
    '...obbbbbbbbbso.',
    '..oobbbbbbbooo..',
    '.osoooooosooo...',
    '....obbbbbo.....',
    '...obboobbo.....',
    '...ooo..obbo....',
    '........oooo....',
  ],
  44: [ // jump: going up
    '......ooooo.....',
    '.....orrrrro....',
    '....orsrrrrro...',
    '....orrrrrrrrrro',
    '....oosssssoooo.',
    '....ossssosososo',
    '....ossssssssoso',
    '.....ossssssoso.',
    '...obbbbbbbbo...',
    '..obbbbbbbbo....',
    '.osobbbbbbbo....',
    '...ooooosooo....',
    '...obbobbbo.....',
    '..obbo.ooo......',
    '..ooo...........',
    '................',
  ],
  46: [ // fall: coming down
    '................',
    '.....ooooo......',
    '....orrrrro.....',
    '...orsrrrrro....',
    '...orrrrrrrrrro.',
    '.o.oosssssoooo..',
    'osoossssosososo.',
    'osoossssssssoso.',
    '.osoossssssoso..',
    '..oobbbbbbboo...',
    '..obbbbbbbbbo...',
    '...obbbbbbbo....',
    '...ooooosooo....',
    '...obbo.obbo....',
    '..obbo...obbo...',
    '..ooo....oooo...',
  ],
};
const HERO_SLOT = { '.': 0, o: 1, r: 2, b: 2, s: 3 };

const COIN = 3, GRASS = 4, BRICK = 5;

const DEMO_CODE = `// ============================================
//  COIN HOP: a tiny Retromium demo cart
// ============================================
// Every Retromium game has 3 special functions:
//   init()   runs once when the cart starts
//   update() runs 60 times a second (game logic)
//   draw()   runs after update (puts pixels on screen)
//
// Controls: arrows to move, Z to jump.
// Try changing the numbers below, then press RUN again!

const GRAVITY = 0.2;
const JUMP = 3.8;
const SPEED = 1.2;
const LEVEL_W = 64; // level width in tiles

let p;      // the player: x, y is the top-left of its 16x16 picture
let camX;   // how far the camera has scrolled
let score, total;

function init() {
  p = { x: 16, y: 96, vx: 0, vy: 0, onGround: false, flip: false };
  camX = 0;
  score = 0;

  // count the coins in the level (tiles whose sprite has flag 1 set)
  total = 0;
  for (let y = 0; y < 18; y++)
    for (let x = 0; x < LEVEL_W; x++)
      if (fget(mget(x, y), 1)) total++;

  // start song 0 (open the MUSIC tab to see and edit it!)
  music(0);
}

// Is the map tile under pixel (px, py) solid? Solid sprites have flag 0 set.
function solid(px, py) {
  return fget(mget(flr(px / 8), flr(py / 8)), 0);
}

// The hero is drawn 16x16, but only its body bumps into things:
// a box 8 pixels wide (x+4 to x+11) and 13 tall (y+3 to y+15).
// The box is taller than a tile, so we check its middle as well as its corners.
function hits(x, y) {
  return solid(x + 4, y + 3) || solid(x + 11, y + 3) ||
         solid(x + 4, y + 9) || solid(x + 11, y + 9) ||
         solid(x + 4, y + 15) || solid(x + 11, y + 15);
}

function update() {
  // --- walk ---
  if (btn("left")) { p.vx = -SPEED; p.flip = true; }
  else if (btn("right")) { p.vx = SPEED; p.flip = false; }
  else p.vx *= 0.7; // friction

  // --- jump ---
  if (btnp("a") && p.onGround) {
    p.vy = -JUMP;
    sound(1, "C5", 0.15, 0.5, { duty: 1, slide: 12 });
  }

  // --- gravity ---
  p.vy = min(p.vy + GRAVITY, 4);

  // --- move on X, then on Y ---
  // Handling one axis at a time keeps collisions simple.
  p.x += p.vx;
  if (hits(p.x, p.y)) { p.x -= p.vx; p.vx = 0; }
  p.x = clamp(p.x, -4, LEVEL_W * 8 - 12);

  p.y += p.vy;
  if (hits(p.x, p.y)) {
    if (p.vy > 0) p.y = flr((p.y + 15) / 8) * 8 - 16;   // landed: feet on top of the tile
    else p.y = flr((p.y + 3) / 8) * 8 + 5;             // bonked our head on the tile above
    p.vy = 0;
  }
  p.onGround = hits(p.x, p.y + 1); // is there ground 1 pixel below us?

  // --- fell in a pit? ---
  if (p.y > 150) {
    sound(3, "C4", 0.4, 0.6, { slide: -24 });
    p.x = 16; p.y = 96; p.vx = 0; p.vy = 0;
  }

  // --- collect coins (sprite flag 1): check the hero's chest and feet ---
  for (const cy of [p.y + 6, p.y + 13]) {
    const tx = flr((p.x + 8) / 8), ty = flr(cy / 8);
    if (fget(mget(tx, ty), 1)) {
      mset(tx, ty, 0); // remove it from the map
      score++;
      play(1, "B5 E6 -", { bpm: 480, duty: 1, vol: 0.4 });
      if (score === total) play(0, "C5 E5 G5 C6 - - G5 C6 - -", { bpm: 300, vol: 0.4 });
    }
  }

  // --- camera follows the player ---
  camX = clamp(p.x + 8 - 80, 0, LEVEL_W * 8 - 160);
}

function draw() {
  cls(21); // sky blue (color 21 in the master palette)

  // clouds scroll at half speed: instant parallax!
  camera(camX / 2, 0);
  for (let i = 0; i < 8; i++) spr(6, i * 40 + 12, 14 + (i % 3) * 12);

  // the level and the player scroll with the camera
  camera(camX, 0);
  map();
  // The hero's pictures are 16x16 blocks on the SPRITES sheet (row 2-3):
  //   32 idle, 34 blink, 36-42 run, 44 jump, 46 fall
  let sprite;
  if (!p.onGround) sprite = p.vy < 0 ? 44 : 46;           // going up: jump, coming down: fall
  else if (abs(p.vx) > 0.3) sprite = anim([36, 38, 40, 42], 6);   // run cycle, 10 pictures a second
  else sprite = anim([32, 32, 32, 32, 32, 32, 32, 32, 32, 34], 12); // stand still, blink now and then
  spr(sprite, p.x, p.y, { flipX: p.flip, w: 2, h: 2 });

  // the HUD is drawn in screen space (camera reset)
  camera();
  rectfill(0, 0, 160, 10, 0);
  spr(3, 2, 1);
  print(score + "/" + total, 13, 3, 13);
  print("COIN HOP", 125, 3, 3);

  if (score === total) {
    const msg = "YOU GOT THEM ALL!";
    print(msg, (160 - textw(msg, 2)) / 2, 60, frame() % 20 < 10 ? 12 : 5, 2);
  }
}
`;

export function demoCart() {
  const cart = emptyCart('coin hop');
  cart.code = DEMO_CODE;

  for (const [n, { pal, rows }] of Object.entries(ART)) {
    cart.spritePal[n] = pal;
    rows.forEach((row, y) => [...row].forEach((ch, x) => { cart.sprites[n * 64 + y * 8 + x] = +ch; }));
  }
  // hero palettes: 2 = cap half (outline, red, skin), 5 = clothes half (outline, blue, skin)
  cart.palettes.set([21, 22, 8, 29], 2 * 4);
  cart.palettes.set([5, 22, 19, 29], 5 * 4);
  for (const [n, rows] of Object.entries(HERO)) {
    rows.forEach((row, y) => [...row].forEach((ch, x) => {
      const sprite = +n + (y >> 3) * 16 + (x >> 3);   // which of the 4 sprites this pixel is in
      cart.sprites[sprite * 64 + (y & 7) * 8 + (x & 7)] = HERO_SLOT[ch];
      cart.spritePal[sprite] = y < 8 ? 2 : 5;
    }));
  }
  cart.flags[GRASS] = 0b01; // flag 0: solid
  cart.flags[BRICK] = 0b01; // flag 0: solid
  cart.flags[COIN] = 0b10;  // flag 1: collectible

  const put = (x, y, t) => { cart.map[y * MAP_W + x] = t; };
  const pits = [20, 21, 22, 40, 41, 42];
  for (let x = 0; x < 64; x++) {
    if (pits.includes(x)) continue;
    put(x, 15, GRASS);
    put(x, 16, BRICK);
    put(x, 17, BRICK);
  }
  for (let y = 0; y < 15; y++) put(63, y, BRICK); // wall at the end of the level

  // floating platforms: [x, y, length], each with a row of coins on top
  const platforms = [[8, 11, 4], [24, 11, 4], [29, 8, 3], [35, 10, 4], [45, 11, 4], [50, 8, 3], [55, 11, 3]];
  for (const [x, y, len] of platforms) {
    for (let i = 0; i < len; i++) { put(x + i, y, BRICK); put(x + i, y - 1, COIN); }
  }
  // a few more coins on the ground and over the pits
  for (const [x, y] of [[4, 14], [5, 14], [6, 14], [21, 11], [41, 11], [59, 14], [60, 14], [61, 14]]) put(x, y, COIN);

  // song 0: two patterns. Melody on pulse 1, arpeggios on pulse 2, bass on wave, drums on noise.
  const DRUMS = 'C2 . . . C6 . . . C2 . C2 . C6 . . . C2 . . . C6 . . . C2 . C2 . C6 . C6 .';
  pattern(cart, 0, 0, 'E5 . . . G5 . . . C6 . . . G5 . . . A5 . . . G5 . . . E5 . . . D5 . . .', { duty: 2, vol: 10 });
  pattern(cart, 0, 1, 'C4 E4 G4 E4 C4 E4 G4 E4 C4 E4 G4 E4 C4 E4 G4 E4 F4 A4 C5 A4 F4 A4 C5 A4 G4 B4 D5 B4 G4 B4 D5 B4', { duty: 1, vol: 5, fx: 4 });
  pattern(cart, 0, 2, 'C3 . . . . . . . C3 . . . . . . . F2 . . . . . . . G2 . . . . . . .', { vol: 13 });
  pattern(cart, 0, 3, DRUMS, { vol: 9, fx: 3 });
  pattern(cart, 1, 0, 'F5 . . . A5 . . . C6 . . . A5 . . . G5 . . . F5 . . . E5 . . . D5 . . .', { duty: 2, vol: 10 });
  pattern(cart, 1, 1, 'F4 A4 C5 A4 F4 A4 C5 A4 F4 A4 C5 A4 F4 A4 C5 A4 G4 B4 D5 B4 G4 B4 D5 B4 G4 B4 D5 B4 G4 B4 D5 B4', { duty: 1, vol: 5, fx: 4 });
  pattern(cart, 1, 2, 'F2 . . . . . . . F2 . . . . . . . G2 . . . . . . . G2 . . . . . . .', { vol: 13 });
  pattern(cart, 1, 3, DRUMS, { vol: 9, fx: 3 });
  song(cart, 0, { bpm: 140, order: [0, 1] });

  return cart;
}
