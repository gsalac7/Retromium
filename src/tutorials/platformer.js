// =====================================================================
//  Tutorial: MOSSY PEAKS (2D platformer)
// =====================================================================

import { makeCart, sprite, flags, asciiMap } from './util.js';

const CODE = `// =============================================
//  MOSSY PEAKS: platformer tutorial cart
// =============================================
// Open the LEARN tab for the full walkthrough!
//
// Controls: arrows run, Z (A) jumps. Hold Z to jump higher.
//
// Sprite flags used by this cart (see the SPRITES tab):
//   flag 0 = solid ground       flag 3 = enemy spawn marker
//   flag 1 = coin               flag 4 = goal flag
//   flag 2 = hazard (spikes)    flag 5 = player start marker

// ---------- physics knobs: game feel lives here ----------
const ACCEL = 0.25;        // how quickly we speed up
const MAX_SPEED = 1.6;
const FRICTION = 0.75;     // speed kept each frame when not pressing (lower = stops faster)
const GRAVITY = 0.22;
const JUMP_POWER = 3.6;
const JUMP_CUT = 1.2;      // releasing jump early caps upward speed to this
const MAX_FALL = 4;
const COYOTE_FRAMES = 6;   // you can still jump this long after running off a ledge
const BUFFER_FRAMES = 6;   // a jump pressed this early before landing still counts

const LEVEL_W = 80;        // level size in tiles
const LEVEL_H = 18;

let p;                     // the player
let enemies;
let camX, coins, deaths, state, startX, startY, winTime;

function init() {
  enemies = [];
  // Scan the map ONCE. "Marker" tiles become game objects and are
  // erased from the map. This way you place enemies and the start
  // point in the MAP editor instead of typing coordinates!
  for (let y = 0; y < LEVEL_H; y++) {
    for (let x = 0; x < LEVEL_W; x++) {
      const t = mget(x, y);
      if (fget(t, 3)) {
        enemies.push({ x: x * 8, y: y * 8, dir: -1, alive: true });
        mset(x, y, 0);
      }
      if (fget(t, 5)) {
        startX = x * 8;
        startY = y * 8;
        mset(x, y, 0);
      }
    }
  }
  coins = 0;
  deaths = 0;
  camX = 0;
  state = "play";
  spawn();
  play(2, "E3 . B3 . G3 . B3 . D3 . A3 . F#3 . A3 .", { bpm: 160, vol: 0.45, loop: true });
}

function spawn() {
  p = { x: startX, y: startY, vx: 0, vy: 0, onGround: false, flip: false, coyote: 0, buffer: 0 };
}

// =============================================
//  TILE COLLISION HELPERS
// =============================================

// Which map tile is under this pixel?
function tileAt(px, py) { return mget(flr(px / 8), flr(py / 8)); }
function solid(px, py) { return fget(tileAt(px, py), 0); }

// Would a player-sized box at (x, y) overlap solid ground?
// The box is 6 wide (x+1 .. x+6) and 8 tall: we test its 4 corners.
function hits(x, y) {
  return solid(x + 1, y) || solid(x + 6, y) ||
         solid(x + 1, y + 7) || solid(x + 6, y + 7);
}

// =============================================
//  UPDATE
// =============================================

function update() {
  if (state === "win") return;

  // ----- running: accelerate toward the pressed direction -----
  const dir = (btn("right") ? 1 : 0) - (btn("left") ? 1 : 0);
  if (dir !== 0) {
    p.vx = clamp(p.vx + dir * ACCEL, -MAX_SPEED, MAX_SPEED);
    p.flip = dir < 0;
  } else {
    p.vx *= FRICTION;
    if (abs(p.vx) < 0.05) p.vx = 0;
  }

  // ----- jumping, with coyote time and a jump buffer -----
  // coyote: frames left where a jump is still allowed
  p.coyote = p.onGround ? COYOTE_FRAMES : p.coyote - 1;
  // buffer: frames left where a recent jump press is remembered
  p.buffer = btnp("a") ? BUFFER_FRAMES : p.buffer - 1;
  if (p.buffer > 0 && p.coyote > 0) {
    p.vy = -JUMP_POWER;
    p.buffer = 0;
    p.coyote = 0;
    sound(0, "G4", 0.12, 0.4, { duty: 1, slide: 7 });
  }
  // variable jump height: let go early = shorter hop
  if (!btn("a") && p.vy < -JUMP_CUT) p.vy = -JUMP_CUT;

  p.vy = min(p.vy + GRAVITY, MAX_FALL);

  // ----- move and collide, ONE AXIS AT A TIME -----
  p.x += p.vx;
  if (hits(p.x, p.y)) {
    // snap flush against the wall we ran into
    if (p.vx > 0) p.x = flr((p.x + 6) / 8) * 8 - 7;
    else p.x = flr((p.x + 1) / 8) * 8 + 7;
    p.vx = 0;
  }
  p.x = clamp(p.x, 0, LEVEL_W * 8 - 8);

  p.y += p.vy;
  if (hits(p.x, p.y)) {
    if (p.vy > 0) p.y = flr((p.y + 7) / 8) * 8 - 8;  // landed: stand on the tile
    else p.y = flr(p.y / 8) * 8 + 8;                 // bonked our head
    p.vy = 0;
  }
  // standing on something = there's ground 1 pixel below us
  p.onGround = hits(p.x, p.y + 1);

  // ----- what tile is at our center? -----
  const cx = flr((p.x + 4) / 8), cy = flr((p.y + 4) / 8);
  const t = mget(cx, cy);
  if (fget(t, 1)) {                       // coin
    mset(cx, cy, 0);
    coins++;
    play(1, "B5 E6 -", { bpm: 480, duty: 1, vol: 0.35 });
  }
  if (fget(t, 2) || p.y > LEVEL_H * 8) { die(); return; }   // spikes or a pit
  if (fget(t, 4)) { win(); return; }                         // goal flag

  updateEnemies();

  // ----- camera: ease toward the player instead of snapping -----
  const target = clamp(p.x - 72, 0, LEVEL_W * 8 - 160);
  camX = lerp(camX, target, 0.15);
}

function updateEnemies() {
  for (const e of enemies) {
    if (!e.alive) continue;

    // Patrol: walk until there's a wall ahead or no floor ahead, then turn.
    const ahead = e.dir > 0 ? e.x + 8 : e.x - 1;
    const wall = solid(ahead, e.y + 4);
    const floor = solid(ahead, e.y + 9);
    if (wall || !floor) e.dir = -e.dir;
    else e.x += e.dir * 0.4;

    // Touching the player?
    if (abs(e.x - p.x) < 6 && abs(e.y - p.y) < 7) {
      if (p.vy > 0 && p.y < e.y - 2) {
        // Falling onto its head from above: stomp!
        e.alive = false;
        p.vy = -2.8;   // bounce
        sound(3, "G4", 0.15, 0.5, { slide: -12 });
      } else {
        die();
        return;
      }
    }
  }
}

function die() {
  deaths++;
  sound(3, "C3", 0.5, 0.6, { slide: -24 });
  spawn();
}

function win() {
  state = "win";
  winTime = t();
  quiet(2);
  play(0, "C5 E5 G5 C6 - E6 - G6 - - -", { bpm: 280, vol: 0.45 });
}

// =============================================
//  DRAW
// =============================================

function center(text, y, color, scale) {
  print(text, (160 - textw(text, scale)) / 2, y, color, scale);
}

function draw() {
  cls(21);  // sky

  // distant hills: drawn with a camera that moves at 30% speed (parallax)
  camera(camX * 0.3, 0);
  for (let i = 0; i < 12; i++) circfill(i * 50 + 20, 150, 45, 20);

  // the level, enemies and player move with the real camera
  camera(camX, 0);
  map();
  for (const e of enemies) {
    if (e.alive) spr(frame() % 30 < 15 ? 8 : 9, e.x, e.y, { flipX: e.dir > 0 });
  }

  // choose an animation frame from what the player is doing
  let s = 1;                                           // standing
  if (!p.onGround) s = 3;                              // jumping / falling
  else if (abs(p.vx) > 0.2) s = frame() % 12 < 6 ? 2 : 1;  // running
  spr(s, p.x, p.y, { flipX: p.flip });

  // HUD
  camera();
  rectfill(0, 0, 160, 10, 0);
  spr(4, 1, 1);
  print(coins, 11, 3, 13);
  print("DEATHS " + deaths, 112, 3, 9);

  if (state === "win") {
    rectfill(16, 40, 128, 56, 0);
    rect(16, 40, 128, 56, 12);
    center("YOU MADE IT!", 48, 12, 2);
    center("COINS " + coins + "   DEATHS " + deaths, 66, 5);
    center("TIME " + winTime.toFixed(1) + "S", 74, 5);
    center("PRESS RUN TO PLAY AGAIN", 86, 3);
  }
}
`;

// The level, as text. Each character is one tile:
//   . empty   # grass   = dirt   ^ spikes   o coin   e slime   P start   F flag   c cloud
const LEVEL = [
  '................................................................................',
  '................................................................................',
  '...................c............................c..........................c....',
  '.....c........................................................c.................',
  '.................................c..............................................',
  '................................................................................',
  '................................................................................',
  '................................................................................',
  '.............ooo..................................ooo...........................',
  '.............===........................oo........===.................ooo.......',
  '....................................ooo...............................===.......',
  '.........ooo.....ooo................===......oooo...............................',
  '.........===..................e..............====.........oo....####............',
  '..........................########..............................====............',
  '..P..ooo...............^^.========............e.......^e........====.....e...F..',
  '#################...######========........###############...####====############',
  '=================...==============........===============...====================',
  '=================...==============........===============...====================',
];

export function build() {
  const cart = makeCart('mossy peaks', CODE, [
    [0, 16, 27, 26],  // P0 grass + dirt: green, brown, dark brown
    [0, 5, 4, 3],     // P1 cloud
    [0, 29, 19, 0],   // P2 hero: skin, blue, black
    [0, 13, 12, 10],  // P3 coin
    [0, 4, 3, 2],     // P4 spikes: grays
    [0, 25, 24, 23],  // P5 slime: purple
    [0, 5, 8, 3],     // P6 flag: white, red, gray
    [0, 12, 11, 10],  // P7 start marker
  ]);
  sprite(cart, 1, 2, ['00333300', '03333330', '03113130', '00111100', '02222220', '01222210', '00220220', '00330330']); // stand
  sprite(cart, 2, 2, ['00333300', '03333330', '03113130', '00111100', '02222220', '01222210', '02200220', '03300033']); // run
  sprite(cart, 3, 2, ['00333300', '03333330', '03113130', '10111101', '12222221', '02222220', '02200220', '03000030']); // jump
  sprite(cart, 4, 3, ['00333300', '03222230', '32212223', '32212223', '32212223', '32212223', '03222230', '00333300']); // coin
  sprite(cart, 5, 0, ['11111111', '12111211', '22222222', '22322222', '22222232', '23222222', '22222322', '22222222']); // grass
  sprite(cart, 6, 0, ['22222222', '22322222', '22222232', '23222222', '22222322', '22222222', '32222222', '22222232']); // dirt
  sprite(cart, 7, 4, ['00000000', '00000000', '00100010', '00100010', '01210121', '01210121', '12221222', '33333333']); // spikes
  sprite(cart, 8, 5, ['00000000', '00011000', '00122100', '01222210', '12322321', '12222221', '12222221', '01111110']); // slime
  sprite(cart, 9, 5, ['00000000', '00000000', '00011000', '01122110', '12322321', '12222221', '12222221', '11111111']); // slime squish
  sprite(cart, 10, 6, ['32220000', '32222200', '32222220', '32222000', '30000000', '30000000', '30000000', '30000000']); // flag
  sprite(cart, 11, 7, ['00011000', '00111100', '01111110', '00022000', '00022000', '00022000', '00033000', '00000000']); // start marker
  sprite(cart, 12, 1, ['00000000', '00011000', '00111100', '01111110', '11111111', '11111111', '02222220', '00000000']); // cloud
  flags(cart, { 5: 0b1, 6: 0b1, 4: 0b10, 7: 0b100, 8: 0b1000, 10: 0b10000, 11: 0b100000 });
  asciiMap(cart, LEVEL, { '.': 0, '#': 5, '=': 6, '^': 7, 'o': 4, 'e': 8, 'P': 11, 'F': 10, 'c': 12 });
  return cart;
}

export const lesson = {
  id: 'platformer',
  title: 'Mossy Peaks',
  genre: '2D platformer',
  level: 'Beginner+',
  summary: 'Tile collisions, acceleration, coyote time, jump buffering, patrolling enemies.',
  build,
  doc: [
    ['h1', 'Mossy Peaks: build a platformer'],
    ['p', 'Platformers live or die on <b>game feel</b>: how the jump arcs, how fast you speed up and stop, how forgiving the edges are. This cart shows the handful of small tricks that turn stiff movement into something that feels great.'],
    ['h2', 'What you\'ll learn'],
    ['ul', [
      'Building levels in the MAP editor and placing objects with <b>marker tiles</b>',
      'Using <b>sprite flags</b> to give tiles meaning (solid, coin, hazard, goal)',
      'Axis-separated tile collision that never gets stuck in walls',
      'Acceleration and friction instead of instant movement',
      'Variable jump height, <b>coyote time</b> and <b>jump buffering</b>',
      'Patrolling enemies that turn at walls and ledges, and stomping them',
      'A smooth-follow camera and parallax backgrounds',
    ]],

    ['h2', '1. Tiles that mean something'],
    ['p', 'Open the SPRITES tab and click the grass tile (#005). Its <b>flag 0</b> is lit. Your code asks "is this tile solid?" with <code>fget(tileNumber, 0)</code>. This cart uses six flags:'],
    ['table', [['Flag', 'Meaning', 'Sprites'], ['0', 'Solid', 'grass #5, dirt #6'], ['1', 'Coin (collect it)', '#4'], ['2', 'Hazard (kills)', 'spikes #7'], ['3', 'Enemy spawn marker', 'slime #8'], ['4', 'Goal', 'flag #10'], ['5', 'Player start marker', '#11']]],
    ['p', 'Because the <i>meaning</i> lives in flags rather than code, you can draw a new solid tile (say, a stone block), tick flag 0, paint it in the map, and it works without touching the code.'],

    ['h2', '2. Marker tiles'],
    ['p', 'Open the MAP tab: you\'ll see slimes and a yellow arrow painted right into the level. At start-up, <code>init()</code> scans every tile. Any tile with flag 3 becomes an enemy object and any tile with flag 5 becomes the start position. Then <code>mset(x, y, 0)</code> erases the marker. This is how many classic games were built: the level editor <i>is</i> the object placer.'],
    ['code', `if (fget(t, 3)) {
  enemies.push({ x: x * 8, y: y * 8, dir: -1, alive: true });
  mset(x, y, 0);
}`],
    ['tip', 'Changes made by <code>mset</code> only happen in the console\'s RAM. When you press RUN, the cart is copied fresh, so your map in the editor is never damaged.'],

    ['h2', '3. Collision, one axis at a time'],
    ['p', 'The player is a 6×8 box. <code>hits(x, y)</code> tests its four corners against solid tiles. The key trick: <b>move on X, fix X; then move on Y, fix Y</b>. If you move diagonally and then check, you can\'t tell whether you hit a wall or a floor.'],
    ['code', `p.x += p.vx;
if (hits(p.x, p.y)) {
  if (p.vx > 0) p.x = flr((p.x + 6) / 8) * 8 - 7;  // snap left of the wall
  else p.x = flr((p.x + 1) / 8) * 8 + 7;           // snap right of the wall
  p.vx = 0;
}`],
    ['p', 'Instead of just undoing the move (which leaves a gap), we <b>snap</b> flush to the tile edge. <code>flr(px / 8)</code> is the tile column; multiplying by 8 gets back the tile\'s left edge in pixels. The Y axis does the same for floors and ceilings.'],
    ['p', 'Finally, <code>p.onGround = hits(p.x, p.y + 1)</code> asks whether there is ground one pixel below us. It\'s simpler and more reliable than tracking landings.'],

    ['h2', '4. Acceleration and friction'],
    ['p', 'Instead of setting the speed instantly, holding a direction <i>adds</i> <code>ACCEL</code> each frame up to <code>MAX_SPEED</code>, and letting go multiplies speed by <code>FRICTION</code>. Try <code>FRICTION = 0.97</code> for ice physics, or <code>ACCEL = 2</code> for instant, twitchy control.'],

    ['h2', '5. Three jump tricks players never notice (but always feel)'],
    ['ul', [
      '<b>Variable height</b>: if you let go of jump while still rising fast, upward speed is capped to <code>JUMP_CUT</code>. Tap for a hop, hold for a full jump.',
      '<b>Coyote time</b>: for <code>COYOTE_FRAMES</code> after running off a ledge you can still jump. Without it, players swear they pressed jump in time (and they did!).',
      '<b>Jump buffer</b>: pressing jump a few frames <i>before</i> landing is remembered and fires the moment you touch ground.',
    ]],
    ['code', `p.coyote = p.onGround ? COYOTE_FRAMES : p.coyote - 1;
p.buffer = btnp("a") ? BUFFER_FRAMES : p.buffer - 1;
if (p.buffer > 0 && p.coyote > 0) { /* jump! */ }`],
    ['p', 'Both are just counters that count down every frame. Set <code>COYOTE_FRAMES</code> and <code>BUFFER_FRAMES</code> to 0 and play again to feel the difference.'],

    ['h2', '6. Enemies'],
    ['p', 'Each slime looks one pixel ahead of itself. If there\'s a wall there, or <i>no floor</i> below that spot, it turns around. That one rule gives you patrols that never walk off ledges.'],
    ['p', 'When a slime touches you, the code checks <i>how</i>: if you\'re falling (<code>p.vy &gt; 0</code>) and your feet are above its middle, it\'s a stomp. You bounce, and it\'s gone. Otherwise, you die and respawn.'],

    ['h2', '7. Camera and parallax'],
    ['p', '<code>camX = lerp(camX, target, 0.15)</code> moves the camera 15% of the remaining distance each frame. It starts fast and slows as it arrives, which feels smooth. The hills are drawn with <code>camera(camX * 0.3, 0)</code>, so they scroll slower than the level and look far away.'],

    ['h2', 'Code map'],
    ['table', [['Function', 'What it does'],
      ['init()', 'scans the map for markers (start, enemies), counts coins, starts the music'],
      ['spawn()', 'puts the player back at the start position with zero speed'],
      ['tileAt(px, py)', 'which tile is under this pixel?'],
      ['solid(px, py)', 'is that tile solid (flag 0)?'],
      ['hits(x, y)', 'would the player\'s box overlap a solid tile at (x, y)?'],
      ['update()', 'running, jumping, collisions, coins, hazards, the goal, the camera'],
      ['updateEnemies()', 'patrols, turning at walls and ledges, stomps'],
      ['die()', 'counts a death, plays a sound, respawns'],
      ['win()', 'stops the clock and plays the fanfare'],
      ['draw()', 'sky, parallax hills, the map, enemies, the player, then the HUD']]],

    ['h2', 'The math of a jump'],
    ['p', 'With <code>JUMP_POWER = 3.6</code> and <code>GRAVITY = 0.22</code>, you can work out the jump before you ever play it:'],
    ['ul', [
      '<b>Time to the top</b>: speed drops by 0.22 every frame, so it reaches 0 after 3.6 ÷ 0.22 ≈ <b>16 frames</b>.',
      '<b>Height</b>: speed² ÷ (2 × gravity) = 3.6² ÷ 0.44 ≈ <b>29 pixels</b>, a bit under 4 tiles.',
      '<b>Time in the air</b>: about twice the rise, ≈ 33 frames (just over half a second).',
      '<b>Distance</b>: at full running speed (1.6) that\'s 1.6 × 33 ≈ <b>53 pixels</b>, about 6 tiles.',
    ]],
    ['p', 'So any gap up to about 6 tiles wide, or any ledge up to 3 tiles high, can be crossed. Level designers keep numbers like these in mind when they build levels. Every jump in Mossy Peaks was placed using them.'],
    ['tip', 'Higher gravity together with a higher jump power gives the same height but a snappier, faster jump. Try <code>GRAVITY = 0.4</code> with <code>JUMP_POWER = 4.8</code>.'],

    ['h2', 'Order matters inside update()'],
    ['ul', [
      '<b>1. Input → speed</b>: accelerate or slow down; handle jump (with coyote time and the buffer).',
      '<b>2. Gravity</b>: add <code>GRAVITY</code> to <code>vy</code>, capped at <code>MAX_FALL</code> so falls don\'t get so fast that you pass through floors.',
      '<b>3. Move X, resolve X. Move Y, resolve Y.</b>',
      '<b>4. Ground check</b>: are we standing on something now?',
      '<b>5. Tile effects</b>: coins under the player, spikes, the goal.',
      '<b>6. Camera</b>: follow the new position.',
    ]],
    ['p', 'Swap steps 3 and 4 and the ground check would use the old position, so jumping would sometimes fail. Order bugs like this are very common in game code. When something feels "one frame off", check the order.'],

    ['h2', 'Tuning table'],
    ['table', [['Change', 'Feel'],
      ['<code>FRICTION = 0.95</code>', 'slippery ice level'],
      ['<code>ACCEL = 0.08</code>', 'heavy and floaty, like a big character'],
      ['<code>MAX_FALL = 2</code>', 'parachute: slow, controllable falls'],
      ['<code>JUMP_CUT = 3.6</code>', 'turns off variable jump height: every jump is a full jump'],
      ['<code>COYOTE_FRAMES = 0</code>', 'feel how unfair ledges become'],
      ['<code>COYOTE_FRAMES = 30</code>', 'cartoon physics: run on air for half a second']]],

    ['h2', 'Common bugs'],
    ['ul', [
      '<b>Tunneling</b>: if you fall faster than 8 pixels a frame, you can skip a whole tile and fall through the floor. <code>MAX_FALL = 4</code> prevents it.',
      '<b>Sticking to walls</b>: moving both axes and then fixing them together leaves you stuck in corners. Separate the axes.',
      '<b>Jittering on the floor</b>: if you undo the move instead of snapping to the tile edge, the player hovers 1 to 3 pixels above the ground and bounces.',
      '<b>Off-by-one hitboxes</b>: the player box is pixels 1 to 6 across, not 0 to 7. The sprite has empty columns, and a tighter box feels fairer.',
    ]],
    ['h2', 'Try this'],
    ['ul', [
      'Draw a <b>spring</b> tile, give it a new flag (6), and launch the player with <code>p.vy = -6</code> when standing on it.',
      'Add <b>checkpoints</b>: a flag tile that updates <code>startX/startY</code> when touched.',
      'Let the player <b>wall-jump</b>: if in the air and pressing toward a wall, allow a jump that also pushes <code>vx</code> away from it.',
      'Extend the level: the map is 128 tiles wide. Change <code>LEVEL_W</code> to match.',
    ]],
  ],
};
