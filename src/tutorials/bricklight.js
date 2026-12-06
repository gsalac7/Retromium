// =====================================================================
//  Demo game: BRICKLIGHT (paddle and ball)
// =====================================================================

import { makeCart, sprites, sfxList } from './util.js';

const CODE = `// =============================================
//  BRICKLIGHT: a paddle-and-ball game
// =============================================
// Controls: left/right move the paddle, Z launches the ball.
// Read the walkthrough in the LEARN tab!
//
// Big ideas in this cart:
//  * VELOCITY: the ball has a speed on x (vx) and on y (vy).
//    Bouncing is just flipping the sign: vx = -vx.
//  * SUB-STEPS: a fast ball is moved in small steps so it
//    can't jump straight through a thin brick.
//  * LEVELS AS TEXT: each level is a few lines of characters.

// ---------- tuning knobs ----------
const PADDLE_SPEED = 2.5;
const PADDLE_W = 24;       // normal paddle width
const BALL_SPEED = 1.6;    // speed at the start of level 1
const SPEEDUP = 0.02;      // the ball gets this much faster per brick
const MAX_SPEED = 3.2;
const DROP_CHANCE = 0.14;  // chance a broken brick drops a power-up

// ---------- the play area ----------
const PADDLE_Y = 132;
const COLS = 10, BW = 14, BH = 6;   // 10 bricks across, each 14x6 pixels
const LEFT = 10, TOP = 18;
const WALL_L = 3, WALL_R = 157, WALL_T = 12;

// brick colors by digit: [main, shadow]
const COLORS = { "1": [16, 15], "2": [20, 19], "3": [12, 11], "4": [8, 7], "5": [24, 23], "#": [3, 2] };

// Each level is rows of 10 characters:
//   1-5 = a brick (higher numbers take more hits)   # = unbreakable   . = empty
const LEVELS = [
  ["..........",
   "1111111111",
   "2222222222",
   "3333333333",
   "4444444444"],
  [".44444444.",
   "4.333333.4",
   "43.2222.34",
   "432.11.234",
   "4321..1234"],
  ["5555555555",
   "#.#.##.#.#",
   "3333333333",
   "2222222222",
   "1111111111"],
  ["..######..",
   "5555555555",
   "4#4#44#4#4",
   "3333333333",
   "2#2#22#2#2",
   "1111111111"],
];

// ---------- game state ----------
let state, timer, level, score, lives, best, newBest, shake;
let paddle, balls, bricks, caps, parts;

// The power-ups: letter on the capsule, palette, what it does (see collect())
const POWERS = [
  { letter: "W", pal: 1 },   // wide paddle
  { letter: "M", pal: 2 },   // multi-ball
  { letter: "S", pal: 3 },   // slow ball
  { letter: "L", pal: 4 },   // extra life
];

function init() {
  best = load("best", 0);   // the high score survives closing the game!
  state = "title";
  timer = 0;
  parts = [];
  shake = 0;
}

function startGame() {
  score = 0;
  lives = 3;
  level = 0;
  newBest = false;
  loadLevel();
  state = "play";
}

// Turn the text rows of the current level into brick objects.
function loadLevel() {
  bricks = [];
  const rows = LEVELS[level % LEVELS.length];
  rows.forEach((row, r) => {
    for (let c = 0; c < COLS; c++) {
      const ch = row[c];
      if (ch === ".") continue;
      bricks.push({
        x: LEFT + c * BW, y: TOP + r * BH, kind: ch,
        hp: ch === "#" ? -1 : ceil(+ch / 2),   // -1 means "can't be broken"
        flash: 0, dead: false,
      });
    }
  });
  paddle = { x: 80, w: PADDLE_W, wide: 0 };
  caps = [];
  serve();
}

// A new ball, stuck to the paddle until you press Z.
function serve() {
  // every 4 levels the whole set repeats, a bit faster
  const speed = BALL_SPEED + level * 0.15;
  balls = [{ x: paddle.x, y: PADDLE_Y - 3, vx: 0, vy: 0, speed: speed, stuck: true }];
}

// =============================================
//  UPDATE
// =============================================
function update() {
  timer++;
  if (shake > 0) shake--;
  updateParticles();

  if (state === "title" || state === "over") {
    if (timer > 30 && btnp("a")) { startGame(); sfx(5); }
    return;
  }
  if (state === "clear") {
    if (timer > 100) { level++; loadLevel(); state = "play"; timer = 0; }
    return;
  }

  // ----- the paddle -----
  if (btn("left")) paddle.x -= PADDLE_SPEED;
  if (btn("right")) paddle.x += PADDLE_SPEED;
  if (paddle.wide > 0) {
    paddle.wide--;
    if (paddle.wide === 0) paddle.w = PADDLE_W;
  }
  paddle.x = clamp(paddle.x, WALL_L + paddle.w / 2, WALL_R - paddle.w / 2);

  // ----- the balls -----
  for (const b of balls) {
    if (b.stuck) {
      b.x = paddle.x;
      b.y = PADDLE_Y - 3;
      if (btnp("a")) launch(b);
    } else {
      moveBall(b);
    }
  }
  balls = balls.filter((b) => b.y < 150);   // forget balls that fell off the bottom
  if (balls.length === 0) loseLife();

  bricks = bricks.filter((k) => !k.dead);
  for (const k of bricks) if (k.flash > 0) k.flash--;
  updateCaps();

  // Level clear when no breakable bricks remain
  if (!bricks.some((k) => k.hp > 0)) {
    state = "clear";
    timer = 0;
    score += 100;
    sfx(6);
  }

  // ----- debugging: open the DEBUG panel under the console -----
  watch("level", level + 1);
  watch("balls", balls.length);
  watch("speed", balls.length ? balls[0].speed : 0);
  hitbox(paddle.x - paddle.w / 2, PADDLE_Y, paddle.w, 4, 12);
  for (const b of balls) hitbox(b.x - 1, b.y - 1, 3, 3, 8);
}

function launch(b) {
  b.stuck = false;
  aim(b, rnd(0.8) - 0.4);
  sfx(0);
}

// Point the ball in a direction. angle 0 = straight up,
// negative = up-left, positive = up-right (in radians: 1 is about 57 degrees).
function aim(b, angle) {
  b.vx = sin(angle) * b.speed;
  b.vy = -cos(angle) * b.speed;
}

// Change speed but keep the direction.
function setSpeed(b, s) {
  const len = sqrt(b.vx * b.vx + b.vy * b.vy) || 1;
  b.speed = s;
  b.vx = b.vx / len * s;
  b.vy = b.vy / len * s;
}

// Move in small steps, and move x and y SEPARATELY: then we know
// which side we hit. Hit while moving sideways = flip vx; up/down = flip vy.
function moveBall(b) {
  const steps = ceil(b.speed);
  for (let i = 0; i < steps; i++) {
    b.x += b.vx / steps;
    if (b.x < WALL_L || b.x > WALL_R) {
      b.vx = -b.vx;
      b.x = clamp(b.x, WALL_L, WALL_R);
      sfx(3);
    } else if (hitBrick(b)) {
      b.x -= b.vx / steps;   // step back out of the brick
      b.vx = -b.vx;
    }

    b.y += b.vy / steps;
    if (b.y < WALL_T) {
      b.vy = abs(b.vy);
      sfx(3);
    } else if (hitBrick(b)) {
      b.y -= b.vy / steps;
      b.vy = -b.vy;
    }

    // the paddle: only when falling, so the ball can't get stuck inside it
    if (b.vy > 0 && b.y >= PADDLE_Y - 2 && b.y <= PADDLE_Y + 2 && abs(b.x - paddle.x) <= paddle.w / 2 + 1) {
      bounceOffPaddle(b);
    }
  }
}

// Where the ball lands on the paddle decides where it goes:
// the middle sends it straight up, the edges send it off at an angle.
// This is what gives the player control.
function bounceOffPaddle(b) {
  const rel = clamp((b.x - paddle.x) / (paddle.w / 2), -1, 1);  // -1 (left edge) to 1 (right edge)
  aim(b, rel * 1.05);   // up to about 60 degrees
  b.y = PADDLE_Y - 3;
  sfx(0);
}

// Is the ball (a 3x3 box around b.x, b.y) touching a brick? Damage the first one found.
function hitBrick(b) {
  for (const k of bricks) {
    if (k.dead) continue;
    if (b.x + 1 >= k.x && b.x - 1 <= k.x + BW - 2 && b.y + 1 >= k.y && b.y - 1 <= k.y + BH - 2) {
      damage(k);
      return true;
    }
  }
  return false;
}

function damage(k) {
  k.flash = 6;
  if (k.hp < 0) { sfx(7); return; }        // unbreakable: just clank
  k.hp--;
  if (k.hp > 0) { sfx(1); score += 5; return; }
  // broken!
  k.dead = true;
  score += 10 * +k.kind;
  sfx(2);
  burst(k.x + BW / 2, k.y + BH / 2, COLORS[k.kind][0]);
  for (const b of balls) if (!b.stuck) setSpeed(b, min(MAX_SPEED, b.speed + SPEEDUP));
  if (rnd(1) < DROP_CHANCE) caps.push({ x: k.x + BW / 2 - 4, y: k.y, type: rndi(POWERS.length) });
}

function loseLife() {
  lives--;
  shake = 10;
  sfx(4);
  caps = [];
  paddle.w = PADDLE_W;
  paddle.wide = 0;
  if (lives <= 0) {
    state = "over";
    timer = 0;
    if (score > best) {
      best = score;
      newBest = true;
      save("best", best);
    }
  } else {
    serve();
  }
}

// ---------- power-up capsules ----------
function updateCaps() {
  for (const c of caps) {
    c.y += 0.7;
    const caught = c.y + 7 >= PADDLE_Y && c.y <= PADDLE_Y + 3 && abs(c.x + 4 - paddle.x) <= paddle.w / 2 + 4;
    if (caught) { collect(c.type); c.y = 999; }
    hitbox(c.x, c.y, 8, 7, 11);
  }
  caps = caps.filter((c) => c.y < 144);
}

function collect(type) {
  sfx(5);
  score += 50;
  if (type === 0) {                 // W: wide paddle for 10 seconds
    paddle.w = 36;
    paddle.wide = 600;
  } else if (type === 1) {          // M: two extra balls
    const src = balls[0];
    if (src.stuck) launch(src);
    const dir = atan2(src.vx, -src.vy);   // the ball's current angle
    for (const a of [-0.5, 0.5]) {
      const nb = { x: src.x, y: src.y, vx: 0, vy: 0, speed: src.speed, stuck: false };
      aim(nb, dir + a);
      balls.push(nb);
    }
  } else if (type === 2) {          // S: slow everything down
    for (const b of balls) if (!b.stuck) setSpeed(b, max(1.2, b.speed * 0.7));
  } else {                          // L: extra life
    lives++;
  }
}

// ---------- particles ----------
function burst(x, y, c) {
  for (let i = 0; i < 10; i++) {
    parts.push({ x, y, vx: rnd(2) - 1, vy: rnd(1.5) - 1.2, life: 20 + rndi(10), c });
  }
}

function updateParticles() {
  for (const p of parts) {
    p.x += p.vx;
    p.y += p.vy;
    p.vy += 0.08;   // gravity pulls the bits down
    p.life--;
  }
  parts = parts.filter((p) => p.life > 0);
}

// =============================================
//  DRAW
// =============================================
function center(s, y, c, scale = 1) {
  print(s, flr(80 - textw(s) * scale / 2), y, c, scale);
}

function draw() {
  cls(1);
  if (state === "title") return drawTitle();

  camera(shake > 0 ? rndi(3) - 1 : 0, shake > 0 ? rndi(3) - 1 : 0);
  drawField();
  camera(0, 0);
  drawHud();

  if (state === "play" && balls.length && balls[0].stuck && frame() % 60 < 40) center("PRESS {A} TO LAUNCH", 100, 5);
  if (state === "clear") {
    center("LEVEL " + (level + 1) + " CLEAR!", 60, 12, 2);
    center("+100", 80, 5);
  }
  if (state === "over") {
    rectfill(20, 44, 120, 56, 0);
    rect(20, 44, 120, 56, 5);
    center("GAME OVER", 52, 8, 2);
    center("SCORE " + score, 70, 5);
    center(newBest ? "NEW BEST!" : "BEST " + best, 80, newBest ? 12 : 3);
    if (timer > 30 && frame() % 40 < 26) center("PRESS {A}", 90, 5);
  }
}

function drawField() {
  // walls
  rectfill(0, 10, 2, 134, 3);
  rectfill(158, 10, 2, 134, 3);
  rectfill(0, 10, 160, 2, 3);

  for (const k of bricks) {
    const [main, dark] = COLORS[k.kind];
    const c = k.flash > 0 ? 5 : main;
    rectfill(k.x, k.y, BW - 1, BH - 1, c);
    rectfill(k.x, k.y + BH - 2, BW - 1, 1, dark);          // shadow along the bottom
    // a crack on bricks that have been hit
    if (k.hp > 0 && k.hp < ceil(+k.kind / 2)) line(k.x + 4, k.y + 1, k.x + 7, k.y + 3, dark);
  }

  for (const c of caps) {
    const p = POWERS[c.type];
    spr(1, c.x, c.y, { pal: p.pal });
    print(p.letter, c.x + 3, c.y + 1, 0);
  }

  // the paddle
  const px = flr(paddle.x - paddle.w / 2);
  rectfill(px, PADDLE_Y, paddle.w, 4, 20);
  rectfill(px, PADDLE_Y, paddle.w, 1, 21);
  rectfill(px, PADDLE_Y + 3, paddle.w, 1, 19);
  if (paddle.wide > 0 && paddle.wide < 120 && frame() % 10 < 5) rect(px, PADDLE_Y, paddle.w, 4, 5); // about to shrink

  for (const b of balls) {
    rectfill(flr(b.x) - 1, flr(b.y) - 1, 3, 3, 5);
    pset(flr(b.x) - 1, flr(b.y) - 1, 4);
  }
  for (const p of parts) pset(p.x, p.y, p.c);
}

function drawHud() {
  rectfill(0, 0, 160, 10, 0);
  print("SCORE " + score, 3, 3, 5);
  print("LV" + (level + 1), 72, 3, 12);
  for (let i = 0; i < min(lives, 6); i++) rectfill(150 - i * 6, 4, 4, 3, 8);
}

function drawTitle() {
  // a rainbow of bricks
  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < COLS; c++) {
      const [m, d] = COLORS[String(r + 1)];
      const y = 20 + r * BH + flr(sin(t() * 2 + c * 0.6) * 2);
      rectfill(LEFT + c * BW, y, BW - 1, BH - 1, m);
      rectfill(LEFT + c * BW, y + BH - 2, BW - 1, 1, d);
    }
  }
  center("BRICKLIGHT", 66, 5, 2);
  center("BEST " + best, 86, 12);
  if (frame() % 50 < 34) center("PRESS {A} TO START", 104, 5);
  center("LEFT/RIGHT MOVE   {A} LAUNCH", 128, 3);
  for (const p of parts) pset(p.x, p.y, p.c);
}
`;

export function build() {
  const cart = makeCart('bricklight', CODE, [
    [0, 5, 4, 3],      // P0 grays
    [0, 18, 20, 21],   // P1 wide: blues
    [0, 22, 24, 25],   // P2 multi: purples
    [0, 14, 16, 17],   // P3 slow: greens
    [0, 6, 8, 9],      // P4 life: reds
    [0, 10, 12, 13],   // P5
    [0, 26, 28, 29],   // P6
    [0, 1, 2, 3],      // P7
  ]);
  sprites(cart, {
    // a power-up capsule: outline (1) and fill (2). The letter is printed on top.
    1: [1, ['01111110', '12222221', '12222221', '12222221', '12222221', '12222221', '01111110', '00000000']],
  });
  sfxList(cart, [
    { inst: 2, speed: 2, pitch: [24, 31], vol: [10, 6] },                  // 0 paddle
    { inst: 1, speed: 2, pitch: [36, 40], vol: [9, 5] },                   // 1 brick hit
    { inst: 1, speed: 2, pitch: [40, 47, 52], vol: [10, 8, 4] },           // 2 brick break
    { inst: 1, speed: 2, pitch: [19], vol: [6] },                          // 3 wall
    'HURT',                                                                // 4 ball lost
    'POWERUP',                                                             // 5 power-up
    { inst: 2, speed: 5, pitch: [24, 28, 31, 36, 31, 36, 40, 43], vol: [10, 10, 10, 12, 8, 10, 12, 12] }, // 6 level clear
    { inst: 5, speed: 2, pitch: [50, 45], vol: [10, 4] },                  // 7 clank
  ]);
  return cart;
}

export const lesson = {
  id: 'bricklight',
  title: 'Bricklight',
  genre: 'Paddle and ball',
  level: 'Beginner',
  summary: 'Velocity, bouncing, sub-steps, levels from text, power-ups, a saved high score.',
  build,
  doc: [
    ['h1', 'Bricklight: paddle and ball'],
    ['p', 'One of the oldest kinds of video game: a paddle at the bottom, a ball, and a wall of bricks to knock out. It is small enough to understand completely, and it teaches the idea behind <b>all</b> moving things in games: <b>velocity</b>.'],
    ['p', 'Load the cart, press <b>RUN</b>, and play a round (left/right to move, <b>Z</b> to launch). Then open the CODE tab and read along.'],
    ['h2', 'What you\'ll learn'],
    ['ul', [
      'Velocity: moving by <code>vx</code> and <code>vy</code> every frame',
      'Bouncing by flipping the sign of a velocity',
      'Why fast objects pass through walls, and how sub-steps fix it',
      'Building levels from rows of text',
      'Giving the player control with the paddle angle',
      'Random power-up drops',
      'Sound effects from the SFX tab with <code>sfx(n)</code>',
      'Saving a high score with <code>save()</code> and <code>load()</code>',
    ]],

    ['h2', '1. Velocity: how anything moves'],
    ['p', 'The ball stores where it is (<code>x</code>, <code>y</code>) and how far it moves each frame (<code>vx</code>, <code>vy</code>). Every frame we add one to the other:'],
    ['code', `b.x += b.vx;   // vx = 1.5 means "1.5 pixels to the right every frame"
b.y += b.vy;   // vy = -2 means "2 pixels UP every frame" (y grows downward)`],
    ['p', 'That\'s it. Change <code>vx</code>/<code>vy</code> and the ball changes direction. Pixel positions can be fractions (1.5); they get rounded when drawn.'],

    ['h2', '2. Bouncing'],
    ['p', 'Hitting the left or right wall means "go the other way sideways": flip the sign of <code>vx</code>. Hitting the ceiling flips <code>vy</code>.'],
    ['code', `if (b.x < WALL_L || b.x > WALL_R) b.vx = -b.vx;
if (b.y < WALL_T) b.vy = abs(b.vy);   // abs() makes it positive: always go DOWN after the ceiling`],
    ['tip', 'Why <code>abs()</code> instead of <code>-b.vy</code> for the ceiling? If the ball ends up a little past the ceiling, flipping twice in two frames would send it back up into the wall and it gets stuck. "Always move down" can\'t get stuck.'],

    ['h2', '3. Moving x and y separately'],
    ['p', 'When the ball hits a brick, which way should it bounce? <code>moveBall()</code> solves this neatly: it moves on <b>x first</b> and checks for a brick, then moves on <b>y</b> and checks again. If the x-move caused the hit, it hit the brick\'s side, so flip <code>vx</code>. If the y-move did, it hit the top or bottom, so flip <code>vy</code>.'],

    ['h2', '4. Sub-steps: stop the ball tunnelling'],
    ['p', 'A brick is 6 pixels tall. If the ball moves 3 pixels a frame, one frame it might be just above a brick and the next frame just past it, and it never "touched". This bug is called <b>tunnelling</b>. The fix: split each frame\'s movement into small steps of at most one pixel.'],
    ['code', `const steps = ceil(b.speed);     // speed 2.4 -> 3 steps
for (let i = 0; i < steps; i++) {
  b.x += b.vx / steps;           // a third of the move at a time
  ...check walls and bricks...
}`],

    ['h2', '5. Levels from text'],
    ['p', 'Each level in <code>LEVELS</code> is a list of strings, one character per brick. <code>loadLevel()</code> reads them and makes a brick object for each digit. Designing a new level is typing a new picture:'],
    ['code', `["5555555555",
 "#.#.##.#.#",    // # can't be broken, . is empty
 "3333333333"]`],
    ['p', 'Higher digits need more hits: <code>hp = ceil(digit / 2)</code>. The level is done when no brick with <code>hp > 0</code> is left (unbreakable ones have <code>hp = -1</code>).'],

    ['h2', '6. The paddle angle: giving the player control'],
    ['p', 'If the ball always bounced straight back, you could only wait. Instead, <b>where</b> it lands decides the angle: the middle sends it straight up, the edges send it off sideways.'],
    ['code', `const rel = (b.x - paddle.x) / (paddle.w / 2);  // -1 at left edge, 0 middle, 1 right edge
aim(b, rel * 1.05);                               // up to ~60 degrees`],
    ['p', '<code>aim()</code> uses <code>sin</code> and <code>cos</code>. You don\'t need trigonometry to use them: <b>for an angle, <code>sin</code> gives the sideways part and <code>cos</code> the up/down part</b> of a direction. Multiply both by the speed and you have <code>vx</code> and <code>vy</code>.'],

    ['h2', '7. Power-ups'],
    ['p', 'Every broken brick rolls a random number: <code>if (rnd(1) < DROP_CHANCE)</code> is true 14% of the time. Then a capsule falls. Catch it with the paddle and <code>collect()</code> applies it: W widens the paddle for 600 frames (10 seconds), M splits the ball into three, S slows the balls, L gives a life.'],

    ['h2', '8. Sound effects'],
    ['p', 'Open the <b>SFX</b> tab. This cart has 8 sound effects. Click one and press PLAY. Each is a short curve of pitches and volumes. In code, one line plays one:'],
    ['code', `sfx(0);   // paddle bounce
sfx(2);   // brick breaks`],
    ['p', 'Try redrawing effect 2 to make breaking bricks sound different. The game uses the new sound next time you RUN.'],

    ['h2', '9. Saving the high score'],
    ['code', `best = load("best", 0);      // in init(): 0 if nothing was saved yet
...
if (score > best) {
  best = score;
  save("best", best);        // kept even after the browser closes
}`],
    ['p', '<code>save(key, value)</code> stores numbers, text, lists or objects under a name. Each cart has its own save slot, named after the cart.'],

    ['h2', '10. Debugging it'],
    ['p', 'Press <b>🐞 DEBUG</b> under the console while the game runs. The <code>watch()</code> calls in <code>update()</code> list the level, the number of balls and the speed. Tick <b>HITBOXES</b> to see the boxes the game uses for collisions, and use <b>PAUSE</b> and <b>STEP</b> to watch a bounce one frame at a time.'],

    ['h2', 'Tuning table'],
    ['table', [
      ['Constant', 'Default', 'Try'],
      ['<code>PADDLE_SPEED</code>', '2.5', '1.5 (sluggish) or 4 (twitchy)'],
      ['<code>BALL_SPEED</code>', '1.6', '1 for a gentle game'],
      ['<code>SPEEDUP</code>', '0.02', '0 to keep the speed constant'],
      ['<code>DROP_CHANCE</code>', '0.14', '0.5 for a power-up party'],
    ]],

    ['h2', 'Common bugs'],
    ['ul', [
      '<b>The ball gets stuck in the paddle, buzzing.</b> Only bounce when the ball is moving down (<code>b.vy > 0</code>) and push it above the paddle after bouncing.',
      '<b>The ball goes through bricks.</b> Tunnelling: the ball moves more than a brick\'s height in one step. Use sub-steps.',
      '<b>Removing bricks inside the loop skips some.</b> Mark them <code>dead</code>, then filter the list once at the end of the frame.',
    ]],

    ['h2', 'Try this'],
    ['ul', [
      'Add a fifth level to <code>LEVELS</code>. Draw your initials in bricks!',
      'Add a new power-up: a "sticky" paddle that catches the ball until you press Z again.',
      'Make bricks of type 5 explode and break their neighbours.',
      'Show a combo counter: bricks broken without touching the paddle.',
    ]],
  ],
};
