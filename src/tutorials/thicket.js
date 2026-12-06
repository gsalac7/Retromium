// =====================================================================
//  Tutorial: THICKET (top-down hide-and-seek)
//  Shows the newer console features: map layers (map / maptop),
//  scenes (scene(obj, "fade")) and juice (burst, shake, tween).
// =====================================================================

import { makeCart, sprites, flags, asciiMap } from './util.js';
import { MAP_W } from '../console/specs.js';

const CODE = `// =============================================
//  THICKET: a hide-and-seek forest
// =============================================
// Open the LEARN tab for the full walkthrough!
//
// Controls: arrows walk, Z starts. Find every lost acorn,
// and keep away from the beetles. Beetles hate shade:
// under the trees you are safe.
//
// This cart shows three newer console features:
//   MAP LAYERS  map() draws the GROUND layer, maptop() draws
//               the TOP layer (treetops, the hut roof) in FRONT of you.
//   SCENES      title, playing, won and lost are separate objects.
//               scene(playing, "fade") switches between them.
//   JUICE       burst() sparks, shake() on a bite, tween() pop-ups.
//
// Sprite flags (see the SPRITES tab):
//   flag 0 = solid           flag 1 = acorn marker
//   flag 2 = beetle marker   flag 3 = start marker

const WORLD_W = 40, WORLD_H = 27;   // the forest's size in tiles
const SPEED = 1;                    // how fast you walk
const BEETLE_SPEED = 0.5;
const HEARTS = 3;

// Where everything starts. Found once, when the cart starts (see init).
// These live OUTSIDE the scenes, so every scene can use them.
let acornSpots = [], beetleSpots = [], startX = 0, startY = 0;

// One game's state. playing.init() resets all of it.
let p, acorns, beetles, hearts, popups, clock;
let camX = 0, camY = 0;
let best = 0, newBest = false;

// =============================================
//  init(): runs once. Turn marker tiles into lists, then show the title.
// =============================================
function init() {
  for (let y = 0; y < WORLD_H; y++) {
    for (let x = 0; x < WORLD_W; x++) {
      const t = mget(x, y);
      if (fget(t, 1)) acornSpots.push({ x: x * 8, y: y * 8 });
      if (fget(t, 2)) beetleSpots.push({ x: x * 8, y: y * 8 });
      if (fget(t, 3)) { startX = x * 8; startY = y * 8; }
      // erase the marker: copy the tile on its left over it, so the floor matches
      if (fget(t, 1) || fget(t, 2) || fget(t, 3)) mset(x, y, mget(x - 1, y));
    }
  }
  best = load("best", 0);
  scene(title);
}

// =============================================
//  TITLE scene
// =============================================
const logo = { y: -20 };

const title = {
  init() {
    logo.y = -20;
    tween(logo, { y: 30 }, 60, "bounce");      // the name drops in and bounces
  },
  update() {
    if (btnp("a") || btnp("start")) scene(playing, "fade");
  },
  draw() {
    cls(15);
    camera(80 + sin(t() / 4) * 60, 40);       // the forest drifts by behind the title
    map();
    maptop();
    camera();
    rectfill(0, logo.y - 6, 160, 24, 14);
    center("THICKET", logo.y, 13, 2);
    rectfill(0, 92, 160, best > 0 ? 22 : 12, 14);    // dark bands keep the text readable
    center("FIND THE " + acornSpots.length + " LOST ACORNS", 95, 5);
    if (best > 0) center("BEST TIME " + timeText(best), 105, 17);
    rectfill(0, 119, 160, 11, 14);
    if (frame() % 60 < 40) center("PRESS {A}", 122, 12);
  },
};

// =============================================
//  PLAYING scene: the game itself
// =============================================
const playing = {
  init() {
    p = { x: startX, y: startY, flip: false, moving: false, hurt: 0 };
    acorns = acornSpots.map((a) => ({ x: a.x, y: a.y }));     // fresh copies every game
    beetles = beetleSpots.map((b) => ({ x: b.x, y: b.y, dx: 1, dy: 0, turn: 0 }));
    hearts = HEARTS;
    popups = [];
    clock = 0;
    [camX, camY] = cameraTarget();                            // start with the camera in place
    play(2, "E4 . G4 . A4 - G4 . E4 . D4 - . . C4 . D4 . E4 - G4 . E4 . D4 . C4 - . .", { bpm: 110, vol: 0.25, loop: true });
  },

  update() {
    clock++;
    movePlayer();
    for (const b of beetles) moveBeetle(b);

    // pick up any acorn we're standing on
    for (let i = acorns.length - 1; i >= 0; i--) {
      const a = acorns[i];
      if (!touching(p, a)) continue;
      acorns.splice(i, 1);
      sound(0, "E6", 0.1, 0.4, { slide: 12 });
      burst(a.x + 4, a.y + 4, [12, 13, 5], 14);             // sparks!
      // a "+1" that floats up, then removes itself when the tween is done
      const pop = { x: a.x, y: a.y - 4 };
      popups.push(pop);
      tween(pop, { y: pop.y - 14 }, 40, { ease: "out", then: () => popups.splice(popups.indexOf(pop), 1) });
      if (acorns.length === 0) scene(won, "fade");
    }

    // beetles bite, unless we were bitten a moment ago
    if (p.hurt > 0) p.hurt--;
    for (const b of beetles) {
      if (p.hurt > 0 || !touching(p, b)) continue;
      hearts--;
      p.hurt = 90;                                           // 1.5 seconds to get away
      shake(4, 15);
      burst(p.x + 4, p.y + 4, [8, 7], 10, { speed: 1 });
      sound(3, "C3", 0.3, 0.6, { decay: true });
      if (hearts <= 0) scene(lost, "fade");
    }

    // every 2 seconds, hidden acorns twinkle, so you know where to look
    if (clock % 120 === 0) {
      for (const a of acorns) burst(a.x + 4, a.y + 2, [13, 5], 2, { speed: 0.3, life: 25 });
    }

    // the camera glides after the player
    const [tx, ty] = cameraTarget();
    camX = lerp(camX, tx, 0.1);
    camY = lerp(camY, ty, 0.1);
  },

  draw() {
    cls(15);                       // grass green shows through empty pixels
    camera(flr(camX), flr(camY));

    map();                         // 1. the GROUND layer: grass, paths, trunks, the hut floor
    for (const a of acorns) spr(4, a.x, a.y);
    for (const b of beetles) spr(frame() % 20 < 10 ? 5 : 6, b.x, b.y, { flipX: b.dx < 0 });
    // 2. the player (blinking while safe after a bite)
    if (p.hurt === 0 || frame() % 8 < 4) spr(p.moving && frame() % 16 < 8 ? 2 : 1, p.x, p.y, { flipX: p.flip });
    maptop();                      // 3. the TOP layer: treetops and the roof cover what's under them

    // hidden under the TOP layer? a ring shows where you are
    if (topAt(p.x + 4, p.y + 4)) circ(p.x + 4, p.y + 4, 7, frame() % 20 < 10 ? 5 : 13);
    for (const pop of popups) print("+1", pop.x, pop.y, 13);
    particles();                   // 4. sparks: on top of the trees, so twinkles show through
    drawHud();                     // 5. the HUD, last of all
  },
};

// =============================================
//  WON and LOST scenes
// =============================================
const won = {
  init() {
    quiet(2);
    play(0, "C5 E5 G5 C6 - - - -", { bpm: 240, vol: 0.4 });
    newBest = best === 0 || clock < best;
    if (newBest) { best = clock; save("best", best); }
  },
  update() {
    // fireworks
    if (frame() % 20 === 0) burst(20 + rnd(120), 20 + rnd(50), [12, 24, 20, 5], 16, { gravity: 0.03 });
    if (btnp("a")) scene(title, "fade");
  },
  draw() {
    camera();
    cls(14);
    center("ALL ACORNS FOUND!", 76, 13);
    center("TIME " + timeText(clock), 90, 5);
    center(newBest ? "A NEW BEST TIME!" : "BEST " + timeText(best), 100, newBest ? 12 : 17);
    center("{A}: BACK TO THE TITLE", 124, 16);
  },
};

const lost = {
  init() { quiet(2); },
  update() { if (btnp("a")) scene(playing, "fade"); },
  draw() {
    camera();
    cls(22);
    center("THE BEETLES GOT YOU", 56, 24);
    center("ACORNS " + (acornSpots.length - acorns.length) + "/" + acornSpots.length, 72, 13);
    center("{A}: TRY AGAIN", 100, 5);
  },
};

// =============================================
//  HELPERS
// =============================================

// Is there a solid tile (flag 0) on the GROUND layer at this pixel?
function solidAt(px, py) { return fget(mget(flr(px / 8), flr(py / 8)), 0); }
// Is there anything on the TOP layer at this pixel? (a treetop or the roof: shade)
function topAt(px, py) { return mget(flr(px / 8), flr(py / 8), "top") !== 0; }

// Does test() say yes for any corner of an 8x8 thing at (x, y)?
// We test a 6x6 box inside it, so it can slip between trees.
function anyCorner(x, y, test) {
  return test(x + 1, y + 1) || test(x + 6, y + 1) || test(x + 1, y + 6) || test(x + 6, y + 6);
}

function movePlayer() {
  const dx = (btn("right") ? 1 : 0) - (btn("left") ? 1 : 0);
  const dy = (btn("down") ? 1 : 0) - (btn("up") ? 1 : 0);
  p.moving = dx !== 0 || dy !== 0;
  if (dx !== 0) p.flip = dx < 0;
  // one axis at a time, so you slide along walls instead of sticking to them
  if (!anyCorner(p.x + dx * SPEED, p.y, solidAt)) p.x += dx * SPEED;
  if (!anyCorner(p.x, p.y + dy * SPEED, solidAt)) p.y += dy * SPEED;
}

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

function moveBeetle(b) {
  b.turn--;
  const nx = b.x + b.dx * BEETLE_SPEED, ny = b.y + b.dy * BEETLE_SPEED;
  // beetles hate shade: the TOP layer counts as a wall for them
  if (b.turn <= 0 || anyCorner(nx, ny, solidAt) || anyCorner(nx, ny, topAt)) {
    const d = DIRS[rndi(4)];
    b.dx = d[0];
    b.dy = d[1];
    b.turn = 60 + rndi(120);       // walk this way for 1-3 seconds
  } else {
    b.x = nx;
    b.y = ny;
  }
}

function touching(a, b) { return abs(a.x - b.x) < 6 && abs(a.y - b.y) < 6; }

// Where the camera wants to be: the player in the middle, but never past the forest's edges.
function cameraTarget() {
  return [clamp(p.x - 76, 0, WORLD_W * 8 - W), clamp(p.y - 72, -10, WORLD_H * 8 - H)];   // -10: room for the HUD
}

function drawHud() {
  camera();
  rectfill(0, 0, 160, 10, 14);
  spr(4, 2, 1);
  print((acornSpots.length - acorns.length) + "/" + acornSpots.length, 12, 3, 13);
  print(timeText(clock), 66, 3, 5);
  for (let i = 0; i < HEARTS; i++) circfill(132 + i * 9, 5, 3, i < hearts ? 8 : 1);
}

// 754 frames -> "0:12"
function timeText(frames) {
  const s = flr(frames / 60);
  return flr(s / 60) + ":" + (s % 60 < 10 ? "0" : "") + (s % 60);
}

function center(text, y, c, scale = 1) {
  print(text, (W - textw(text, scale)) / 2, y, c, scale);
}
`;

// The GROUND layer, as text. Each character is one tile:
//   . grass  , flowers  : path  ~ water  # rock  T tree trunk
//   H hut wall  f hut floor  D door  a acorn  b beetle  P start
// Every T also gets a treetop on the TOP layer (see build), and the hut gets a roof.
const FOREST = [
  '########################################',
  '#....,...............,.................#',
  '#.,...,..........#...........~~........#',
  '#.........,..,....,T....,..~~~~~~......#',
  '#...T.a.....T...,....,..T.~~~~~~~~..TT.#',
  '#......T........a....,,...~~~~~~~~.....#',
  '#.#..........,..T.....,b...~~~~~~......#',
  '#.........T......,.........,.~~..,..,..#',
  '#...,T.........................a.......#',
  '#.............T,.,...:::::::::::::::...#',
  '#,...,,.a......,,...,:.#.......#...:,..#',
  '#..T....T............:......a......:..,#',
  '#...........,....T...:......T......:...#',
  '#..........T.........:...T.........:...#',
  '#.....T............,.:.....,...a...:.#.#',
  '#.........b........,.:........T....:...#',
  '#........a.....T,....:....T........:...#',
  '#........T........a..:...,.b.......:...#',
  '#...T.............T..:....,.......,:...#',
  '#....................:..T....HHHHHHH...#',
  '#...........T........:.....,.HfffffH..,#',
  '#.,....T...........#.:.....#.HfafffH...#',
  '#....................:,......HfffffH...#',
  '#..::::::::::::::::::::,.....HHHDHHH.,.#',
  '#..P...,.....#........:.....,...:......#',
  '#..................,,.:::::::::::......#',
  '########################################',
];

// Sprite numbers
const S = {
  hero: 1, heroWalk: 2, acorn: 4, beetle: 5, beetleWalk: 6, start: 7,
  grass: 16, flowers: 17, path: 18, water: 19, trunk: 20, rock: 21, wall: 22, floor: 23,
  // treetops: top row (left, middle, right) and bottom row
  topL: 32, topM: 33, topR: 34, botL: 48, botM: 49, botR: 50,
  roof: 36,
};

export function build() {
  const cart = makeCart('thicket', CODE, [
    [0, 15, 16, 13],  // P0 grass: green, light green, pale yellow flowers
    [0, 28, 27, 26],  // P1 path, trunks and acorns: tan, brown, dark brown
    [0, 29, 19, 26],  // P2 hero: skin, blue, brown
    [0, 14, 30, 15],  // P3 treetops: dark greens, darker than the grass so they stand out
    [0, 19, 20, 18],  // P4 water
    [0, 3, 2, 4],     // P5 rocks: grays
    [0, 22, 24, 1],   // P6 beetles: dark purple, shine, legs
    [0, 27, 26, 7],   // P7 hut: wood, dark wood, red roof
  ]);
  sprites(cart, {
    [S.hero]: [2, ['00333300', '03333330', '03113130', '00111100', '02222220', '01222210', '00200200', '00300300']],
    [S.heroWalk]: [2, ['00333300', '03333330', '03113130', '00111100', '02222220', '01222210', '02000020', '03000030']],
    [S.acorn]: [1, ['00033000', '03333330', '33333333', '02222220', '02122220', '02222220', '00222200', '00022000']],
    [S.beetle]: [6, ['30011003', '03111130', '01211210', '31111113', '01121110', '31111113', '03111130', '30000003']],
    [S.beetleWalk]: [6, ['03011030', '30111103', '01211210', '01111110', '31121113', '01111110', '30111103', '03000030']],
    [S.start]: [1, ['30000003', '03000030', '00300300', '00033000', '00033000', '00300300', '03000030', '30000003']],
    [S.grass]: [0, ['11111111', '11121111', '11111111', '12111112', '11111111', '11112111', '11111111', '21111111']],
    [S.flowers]: [0, ['11111111', '11311111', '13231111', '11311121', '11111111', '11111311', '11113231', '11111311']],
    [S.path]: [1, ['11111111', '11121111', '11111111', '11111121', '12111111', '11111111', '11112111', '11111111']],
    [S.water]: [4, ['11111111', '11222111', '11111111', '11111111', '11111221', '11111111', '12211111', '11111111']],
    [S.trunk]: [1, ['00222200', '02232220', '02322320', '02232220', '02322320', '02232220', '22222222', '23233232']],
    [S.rock]: [5, ['00000000', '00222200', '02311120', '23111112', '21111112', '21111122', '02222220', '00000000']],
    [S.wall]: [7, ['11211211', '11211211', '22222222', '12112112', '12112112', '22222222', '11211211', '11211211']],
    [S.floor]: [7, ['11111111', '12111121', '11111111', '11121111', '11111111', '12111112', '11111111', '11112111']],
    [S.roof]: [7, ['33333333', '32333233', '22222222', '33323333', '33323333', '22222222', '32333233', '33333333']],
    [S.topL]: [3, ['00000111', '00011311', '00113331', '01133111', '01131111', '11311111', '11111111', '11111111']],
    [S.topM]: [3, ['10111101', '13311311', '33113331', '11111111', '11131111', '11333111', '11111111', '11111111']],
    [S.topR]: [3, ['11100000', '11311000', '13331100', '11111110', '11113110', '11111111', '11111111', '11111111']],
    [S.botL]: [3, ['11111111', '11111111', '11112111', '01111111', '01121111', '00111211', '00011110', '00000110']],
    [S.botM]: [3, ['11111111', '11211111', '11111211', '11111111', '12111112', '21121211', '12212121', '02022020']],
    [S.botR]: [3, ['11111111', '11111111', '11121111', '11111110', '11112110', '11211100', '01111000', '01100000']],
  });
  flags(cart, {
    [S.water]: 0b1, [S.trunk]: 0b1, [S.rock]: 0b1, [S.wall]: 0b1,
    [S.acorn]: 0b10, [S.beetle]: 0b100, [S.start]: 0b1000,
  });
  asciiMap(cart, FOREST, {
    '.': S.grass, ',': S.flowers, ':': S.path, '~': S.water, '#': S.rock, 'T': S.trunk,
    'H': S.wall, 'f': S.floor, 'D': S.floor, 'a': S.acorn, 'b': S.beetle, 'P': S.start,
  });

  // ---- the TOP layer ----
  // Each tree trunk gets a treetop 3 tiles wide and 2 tall, just above it.
  const H = FOREST.length, W = FOREST[0].length;
  const leafy = (x, y) => x >= 0 && y >= 0 && x < W && y < H && shade[y][x];
  const shade = FOREST.map((row) => [...row].map(() => false));
  FOREST.forEach((row, y) => [...row].forEach((ch, x) => {
    if (ch !== 'T') return;
    for (let dy = -2; dy <= -1; dy++) for (let dx = -1; dx <= 1; dx++) if (y + dy >= 0) shade[y + dy][x + dx] = true;
  }));
  // Pick each treetop tile from its neighbours, so trees standing together make one big canopy.
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (!shade[y][x]) continue;
      const top = !leafy(x, y - 1);
      const left = !leafy(x - 1, y), right = !leafy(x + 1, y);
      const col = left && !right ? 'L' : right && !left ? 'R' : 'M';
      cart.mapTop[y * MAP_W + x] = S[(top ? 'top' : 'bot') + col];
    }
  }
  // The hut's roof covers the whole hut.
  FOREST.forEach((row, y) => [...row].forEach((ch, x) => {
    if ('Hf'.includes(ch) || (ch === 'D')) cart.mapTop[y * MAP_W + x] = S.roof;
  }));
  return cart;
}

export const lesson = {
  id: 'thicket',
  title: 'Thicket',
  genre: 'Top-down explorer',
  level: 'Beginner',
  summary: 'Map layers you can hide under, scenes with fades, and juice: sparks, shake and tweens.',
  build,
  doc: [
    ['h1', 'Thicket: hide and seek in the forest'],
    ['p', 'Somewhere in this forest are 9 lost acorns. Most of them are hidden <b>under the treetops</b>, and one is inside a hut. Beetles wander the open grass, but they hate shade, so the trees are where you\'re safe. Load the cart, press RUN, and play a round before reading on.'],
    ['p', 'Thicket is small on purpose. It\'s here to show three newer console features working together in a real game:'],
    ['h2', 'What you\'ll learn'],
    ['ul', [
      '<b>Map layers</b>: a GROUND layer you walk on and a TOP layer that covers you',
      'Why <b>drawing order</b> matters: ground, then sprites, then the top layer, then the HUD',
      'Reading the top layer from code: <code>mget(x, y, "top")</code>',
      '<b>Scenes</b>: a title, the game, and win and lose screens, with fades between them',
      '<b>Juice</b>: <code>burst()</code> sparks, <code>shake()</code> when you\'re bitten, and a <code>tween()</code> pop-up',
    ]],

    ['h2', '1. Two layers'],
    ['p', 'Open the MAP tab. At the top there\'s a <b>LAYER</b> switch. On <b>GROUND</b> you see grass, paths, water, tree trunks and the hut\'s floor. Click <b>TOP</b>: now the treetops and the hut\'s roof are bright, and the ground fades. That\'s the second layer: tiles that sit <i>in front of</i> the player.'],
    ['p', 'Why not just paint treetops on the ground layer? Because then the player would walk <i>on top of</i> them. Splitting the map in two lets you walk <i>under</i> things: trees, roofs, bridges, archways, clouds.'],
    ['tip', 'Paint a new tree: on GROUND, put a trunk (sprite #20) somewhere. Switch to TOP and paint treetop tiles (#32-34 and #48-50) in the two rows above it. Run the game and walk under it.'],

    ['h2', '2. Drawing order is everything'],
    ['p', 'Things drawn later appear on top. So <code>playing.draw()</code> draws in this order:'],
    ['code', `map();                         // 1. ground
for (const a of acorns) spr(4, a.x, a.y);
spr(1, p.x, p.y);              // 2. acorns, beetles, the player
maptop();                      // 3. treetops cover everything under them
particles();                   // 4. sparks, over the trees
drawHud();                     // 5. the score bar, last`],
    ['p', 'Try swapping <code>maptop()</code> and the <code>spr</code> line for the player: now you walk over the treetops like a giant. Swap it back.'],
    ['p', 'Normally, particles from <code>burst()</code> are drawn after your <code>draw()</code> finishes. Calling <code>particles()</code> yourself chooses the moment. Here, it\'s after <code>maptop()</code>, so the twinkle of a hidden acorn shows <i>through</i> the leaves. That twinkle is your only clue where the acorns are.'],

    ['h2', '3. Reading the top layer'],
    ['p', '<code>mget(x, y)</code> reads the ground. Add <code>"top"</code> and it reads the top layer. Thicket uses that twice:'],
    ['code', `function topAt(px, py) { return mget(flr(px / 8), flr(py / 8), "top") !== 0; }

// 1. hidden under a treetop? draw a ring so you can't get lost
if (topAt(p.x + 4, p.y + 4)) circ(p.x + 4, p.y + 4, 7, 5);

// 2. beetles treat shade like a wall
if (anyCorner(nx, ny, solidAt) || anyCorner(nx, ny, topAt)) { /* turn around */ }`],
    ['p', 'The second one is a game design trick: the same tiles that hide you also <b>protect</b> you. One idea, used twice, makes the forest feel like it has rules. Players notice that kind of thing, even if they can\'t say why.'],

    ['h2', '4. Scenes'],
    ['p', 'The game has four screens, and each one is a <b>scene</b>: an object with its own <code>init</code>, <code>update</code> and <code>draw</code>.'],
    ['table', [['Scene', 'What it does', 'Goes to'],
      ['<code>title</code>', 'the name bounces in over the drifting forest', 'Z → <code>playing</code>'],
      ['<code>playing</code>', 'the game', 'all acorns → <code>won</code>, no hearts → <code>lost</code>'],
      ['<code>won</code>', 'your time, fireworks, a saved best time', 'Z → <code>title</code>'],
      ['<code>lost</code>', 'how many acorns you found', 'Z → <code>playing</code>']]],
    ['p', 'Switching is one line: <code>scene(won, "fade")</code>. The screen dithers to black, the new scene\'s <code>init()</code> runs in the dark, and it fades back in. While fading, both scenes stand still.'],
    ['p', 'Notice what lives <b>outside</b> the scenes: <code>acornSpots</code>, <code>best</code> and the helper functions. Anything more than one scene needs goes at the top of the cart. Anything one game needs (the player, the hearts, the clock) is reset in <code>playing.init()</code>, so "try again" is a fresh start.'],
    ['code', `function init() {
  // ... scan the map for markers, once ...
  scene(title);    // then hand over to the title scene
}`],
    ['tip', 'The cart has no global <code>update()</code> or <code>draw()</code> at all: the scenes do everything. If you wrote them, they would run first, every frame, in every scene. That\'s handy for something like a mute button.'],

    ['h2', '5. Juice'],
    ['table', [['Moment', 'Code', 'Why'],
      ['Grab an acorn', '<code>burst(a.x + 4, a.y + 4, [12, 13, 5], 14)</code>', 'a pop of yellow sparks that fade to white'],
      ['Grab an acorn', '<code>tween(pop, { y: pop.y - 14 }, 40, { then: ... })</code>', 'a "+1" floats up, and <code>then</code> removes it when it\'s done'],
      ['Beetle bite', '<code>shake(4, 15)</code> and a red <code>burst</code>', 'you <i>feel</i> the hit, even without sound'],
      ['Every 2 seconds', 'a tiny <code>burst</code> on each hidden acorn', 'a hint that never says a word'],
      ['Title screen', '<code>tween(logo, { y: 30 }, 60, "bounce")</code>', 'the name drops in and bounces'],
      ['Winning', 'a <code>burst</code> with <code>gravity</code> every 20 frames', 'fireworks!']]],
    ['p', 'Each is one line. Comment them out one at a time (put <code>//</code> in front) and play again. The game still works, but it feels flat. That\'s what juice is for.'],

    ['h2', '6. Tricks you\'ll see again (in Mossy Peaks and more)'],
    ['ul', [
      '<b>Marker tiles</b>: acorns, beetles and the start are painted on the map. <code>init()</code> turns them into lists and erases them. To erase one, it copies the tile on its left over it, so the acorn in the hut leaves floor behind, not grass.',
      '<b>One axis at a time</b>: the player tries to move on x, then on y. Walking into a tree diagonally slides you along it.',
      '<b>A 6×6 box in an 8×8 sprite</b>: <code>anyCorner</code> tests a slightly smaller box, so you can slip between two trees.',
      '<b>A smooth camera</b>: <code>lerp</code> glides it after you, and <code>clamp</code> stops it at the forest\'s edge.',
    ]],

    ['h2', 'Code map'],
    ['table', [['Part', 'What it does'],
      ['init()', 'scans the map for markers, loads the best time, starts the title scene'],
      ['title', 'bouncing name over the drifting forest'],
      ['playing', 'walking, beetles, acorns, bites, the twinkle hints, the camera, the layered drawing'],
      ['won / lost', 'end screens; won saves the best time'],
      ['solidAt / topAt', 'is there a wall on the ground / shade on the top layer at this pixel?'],
      ['anyCorner(x, y, test)', 'does test() say yes at any corner of a 6×6 box?'],
      ['movePlayer()', 'arrows → movement, one axis at a time'],
      ['moveBeetle(b)', 'walk; turn at walls, at shade, or every few seconds'],
      ['cameraTarget()', 'where the camera should be, kept inside the forest'],
      ['drawHud()', 'acorns found, the clock, hearts']]],

    ['h2', 'Try this'],
    ['ul', [
      'Paint more trees in the MAP tab (trunk on GROUND, treetop on TOP) to make bigger safe zones. Too many, and the game gets easy!',
      'Add a fourth beetle: paint a beetle (#5) on the GROUND layer somewhere open.',
      'Make beetles faster: <code>BEETLE_SPEED = 0.8</code>.',
      'Give the title a different ease: try <code>"elastic"</code> or <code>"back"</code> instead of <code>"bounce"</code>.',
      'Paint a <b>bridge</b> over the pond: path tiles on GROUND across the water, and a railing on TOP.',
      'Add a <code>pause</code> scene: when Enter is pressed in <code>playing</code>, <code>scene(paused)</code>; in <code>paused</code>, Enter goes back with <code>scene(playing)</code>... but careful: <code>playing.init()</code> would reset the game! How could you avoid that?',
    ]],
  ],
};
