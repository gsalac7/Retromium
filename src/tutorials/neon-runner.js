// =====================================================================
//  Demo game: NEON RUNNER (endless runner)
// =====================================================================

import { makeCart, sprites, sfxList, pattern, song, seq, rep } from './util.js';

const CODE = `// =============================================
//  NEON RUNNER: run as far as you can
// =============================================
// Controls: Z jumps (hold for higher), down slides.
// Jump crates and gaps, slide under drones, grab orbs.
//
// Big ideas in this cart:
//  * The player never moves sideways: the WORLD scrolls past.
//  * PROCEDURAL GENERATION: obstacles are made up as you go.
//  * PARALLAX: far layers scroll slower, which looks like depth.
//  * Difficulty that ramps up with speed.

// ---------- tuning knobs ----------
const GRAVITY = 0.35;
const JUMP = 4.6;          // jump strength
const START_SPEED = 1.6;   // pixels per frame
const MAX_SPEED = 4;
const ACCEL = 0.0008;      // speed gained every frame
const COYOTE = 6;          // frames you can still jump after running off an edge
const BUFFER = 6;          // frames a jump press is remembered before landing

const GROUND = 120;        // y of the top of the ground
const PX = 32;             // the runner's x on screen (always!)

let state, timer, best, newBest;
let p, speed, dist, orbs, obstacles, nextSpawn, parts, skyline, milestone;

function init() {
  best = load("best", 0);
  state = "title";
  timer = 0;
  parts = [];
  speed = START_SPEED;
  dist = 0;
  obstacles = [];
  // two layers of buildings, made once and repeated forever
  skyline = [makeBuildings(55, 100, 0.2), makeBuildings(20, 60, 0.5)];
  music(0);
}

// A row of random buildings, LAYER_W pixels long, that wraps around.
const LAYER_W = 320;
function makeBuildings(minH, maxH, factor) {
  const list = [];
  let x = 0;
  while (x < LAYER_W) {
    const w = 12 + rndi(18);
    list.push({ x, w, h: minH + rndi(maxH - minH), seed: rndi(1000) });
    x += w + 1 + rndi(4);
  }
  return { list, factor };
}

function startGame() {
  p = { y: GROUND, vy: 0, onGround: true, coyote: 0, buffer: 0, slide: 0, anim: 0 };
  speed = START_SPEED;
  dist = 0;
  orbs = 0;
  obstacles = [];
  nextSpawn = 120;
  milestone = 100;
  newBest = false;
  state = "play";
  timer = 0;
  music(0);
  sfx(5);
}

// =============================================
//  UPDATE
// =============================================
function update() {
  timer++;
  updateParts();
  if (state === "title" || state === "over") {
    dist += START_SPEED;                       // keep the city scrolling behind the menus
    if (timer > 40 && btnp("a")) startGame();
    return;
  }
  if (state === "dead") {
    if (timer > 50) {
      state = "over";
      timer = 0;
    }
    return;
  }

  // the world speeds up
  speed = min(MAX_SPEED, speed + ACCEL);
  dist += speed;
  if (score() >= milestone) { milestone += 100; sfx(6); }

  updateRunner();
  updateObstacles();

  watch("speed", speed);
  watch("dist", flr(dist));
  watch("nextSpawn", flr(nextSpawn));
  watch("obstacles", obstacles.length);
  const b = runnerBox();
  hitbox(b.x, b.y, b.w, b.h, 12);
}

function score() { return flr(dist / 10) + orbs * 50; }

function updateRunner() {
  // remember a jump press for a few frames ("jump buffering")
  if (btnp("a")) p.buffer = BUFFER; else if (p.buffer > 0) p.buffer--;
  // after leaving the ground you can still jump for a few frames ("coyote time")
  if (p.onGround) p.coyote = COYOTE; else if (p.coyote > 0) p.coyote--;

  if (p.buffer > 0 && p.coyote > 0) {
    p.vy = -JUMP;
    p.buffer = 0;
    p.coyote = 0;
    p.onGround = false;
    p.slide = 0;
    sfx(0);
  }
  // let go early for a short hop
  if (!btn("a") && p.vy < -2) p.vy = -2;

  // slide while down is held (only on the ground)
  if (btn("down") && p.onGround) {
    if (p.slide === 0) sfx(3);
    p.slide++;
  } else {
    p.slide = 0;
  }

  p.vy += GRAVITY;
  p.y += p.vy;

  // land on the ground, unless we're over a gap
  const overGap = obstacles.some((o) => o.type === "gap" && PX + 2 > o.x && PX + 6 < o.x + o.w);
  if (p.y >= GROUND && !overGap && p.y - p.vy <= GROUND + 2) {
    if (!p.onGround) sfx(1);
    p.y = GROUND;
    p.vy = 0;
    p.onGround = true;
  } else if (p.y < GROUND || overGap) {
    p.onGround = false;
  }
  if (p.y > 160) crash();
  p.anim += speed * 0.1;
}

// The runner's collision box: shorter while sliding.
function runnerBox() {
  if (p.slide) return { x: PX - 2, y: p.y - 7, w: 14, h: 7 };
  return { x: PX + 1, y: p.y - 15, w: 6, h: 15 };
}

const overlap = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

// =============================================
//  MAKING THE WORLD AS WE GO
// =============================================
function updateObstacles() {
  for (const o of obstacles) o.x -= speed;
  obstacles = obstacles.filter((o) => o.x + o.w > -10);

  nextSpawn -= speed;
  if (nextSpawn <= 0) spawn();

  const me = runnerBox();
  for (const o of obstacles) {
    if (o.type !== "gap") hitbox(o.x, o.y, o.w, o.h, o.type === "orb" ? 12 : 8);
    if (o.type === "gap" || o.taken || !overlap(me, o)) continue;
    if (o.type === "orb") {
      o.taken = true;
      orbs++;
      sfx(2);
      burst(o.x + 4, o.y + 4, [12, 13, 5]);
    } else {
      crash();
    }
  }
  obstacles = obstacles.filter((o) => !o.taken);
}

// Pick a random "chunk" to put just off the right edge of the screen.
// The faster we go, the wider the space between chunks, so it stays fair.
function spawn() {
  const x = 170;
  const r = rnd(1);
  if (r < 0.3) {
    obstacles.push({ type: "crate", x, y: GROUND - 8, w: 8, h: 8 });
    if (rnd(1) < 0.4) obstacles.push({ type: "crate", x, y: GROUND - 16, w: 8, h: 8 });   // a stack
  } else if (r < 0.5) {
    const w = 20 + rndi(12) + flr(speed * 4);
    obstacles.push({ type: "gap", x, y: GROUND, w, h: 30 });
    obstacles.push({ type: "orb", x: x + w / 2 - 4, y: GROUND - 34, w: 8, h: 8 });   // reward the jump
  } else if (r < 0.72) {
    obstacles.push({ type: "drone", x, y: GROUND - 15, w: 8, h: 7 });   // slide under it!
  } else {
    // a line of orbs, sometimes in an arc
    const arc = rnd(1) < 0.5;
    for (let i = 0; i < 4; i++) {
      const h = arc ? [10, 22, 22, 10][i] : 10;
      obstacles.push({ type: "orb", x: x + i * 12, y: GROUND - 8 - h, w: 8, h: 8 });
    }
  }
  nextSpawn = 50 + rnd(60) + speed * 16;
}

function crash() {
  if (state !== "play") return;
  state = "dead";
  timer = 0;
  music();                     // stop the music
  sfx(4);
  burst(PX + 4, p.y - 8, [24, 25, 20, 5]);
  const s = score();
  if (s > best) {
    best = s;
    newBest = true;
    save("best", best);
  }
}

// ---------- particles ----------
function burst(x, y, colors) {
  for (let i = 0; i < 16; i++) {
    const a = rnd(PI * 2), v = 0.5 + rnd(2);
    parts.push({ x, y, vx: cos(a) * v, vy: sin(a) * v - 1, life: 20 + rndi(20), c: colors[rndi(colors.length)] });
  }
}

function updateParts() {
  for (const q of parts) {
    q.x += q.vx;
    q.y += q.vy;
    q.vy += 0.1;
    q.life--;
  }
  parts = parts.filter((q) => q.life > 0);
}

// =============================================
//  DRAW
// =============================================
function center(s, y, c, scale = 1) {
  print(s, flr(80 - textw(s) * scale / 2), y, c, scale);
}

function draw() {
  drawSky();
  drawGround();

  for (const o of obstacles) {
    if (o.type === "crate") spr(9, o.x, o.y);
    if (o.type === "drone") spr(7, o.x, o.y + sin(t() * 8) * 1, { flipX: frame() % 8 < 4 });
    if (o.type === "orb") spr(8, o.x, o.y + sin(t() * 5 + o.x * 0.1) * 1.5);
  }

  if (state === "play") drawRunner();
  for (const q of parts) pset(q.x, q.y, q.c);

  if (state === "title") {
    rectfill(14, 20, 132, 90, 0);
    rect(14, 20, 132, 90, 24);
    center("NEON", 26, 24, 3);
    center("RUNNER", 46, 20, 3);
    center("BEST " + best, 72, 12);
    if (frame() % 50 < 34) center("PRESS {A} TO RUN", 86, 5);
    center("{A} JUMP   DOWN SLIDE", 100, 3);
    return;
  }

  // HUD
  print("" + score(), 3, 3, 5, 2);
  print("BEST " + best, 120, 3, 3);

  if (state === "over") {
    rectfill(28, 40, 104, 48, 0);
    rect(28, 40, 104, 48, 24);
    center("CRASHED!", 46, 24, 2);
    center("SCORE " + score(), 62, 5);
    center(newBest ? "NEW BEST!" : "BEST " + best, 72, newBest ? 12 : 3);
    if (timer > 40 && frame() % 40 < 26) center("PRESS {A}", 80, 5);
  }
}

function drawSky() {
  cls(0);
  // stars that barely move
  for (let i = 0; i < 30; i++) {
    const sx = (i * 53 - dist * 0.05) % 160;
    pset(sx < 0 ? sx + 160 : sx, (i * 37) % 70, i % 3 ? 2 : 4);
  }
  circfill(126, 22, 10, 25);   // a pink moon
  circfill(122, 19, 9, 0);
  // the buildings: each layer scrolls at its own speed (factor)
  skyline.forEach((layer, li) => {
    const off = (dist * layer.factor) % LAYER_W;
    for (const b of layer.list) {
      for (const wrap of [0, LAYER_W]) {
        const x = flr(b.x - off + wrap);
        if (x > 160 || x + b.w < 0) continue;
        const top = GROUND - b.h;
        rectfill(x, top, b.w, b.h, li === 0 ? 22 : 1);
        // windows: lit or not, picked by a number so they don't flicker
        for (let wy = top + 4; wy < GROUND - 4; wy += 6) {
          for (let wx = x + 3; wx < x + b.w - 3; wx += 5) {
            const lit = (b.seed * 31 + (wx - x) * 17 + wy * 13) % 7 < (li === 0 ? 2 : 3);
            if (lit) rectfill(wx, wy, 2, 3, li === 0 ? 23 : (b.seed % 2 ? 12 : 24));
          }
        }
      }
    }
  });
}

function drawGround() {
  rectfill(0, GROUND, 160, 24, 22);
  // stripes that scroll at full speed: this is what sells the speed
  for (let x = -((dist * 1) % 16); x < 160; x += 16) line(x, GROUND + 4, x - 8, 143, 23);
  rectfill(0, GROUND, 160, 2, 24);
  // gaps: cut holes in the ground
  for (const o of obstacles) {
    if (o.type !== "gap") continue;
    rectfill(o.x, GROUND, o.w, 24, 0);
    rectfill(o.x - 1, GROUND, 1, 24, 25);
    rectfill(o.x + o.w, GROUND, 1, 24, 25);
  }
}

function drawRunner() {
  const x = PX, y = flr(p.y);
  if (p.slide) {
    spr(5, x - 4, y - 8, { w: 2 });
    if (frame() % 4 === 0) parts.push({ x: x - 4, y: y - 1, vx: -1 - rnd(1), vy: -rnd(0.5), life: 10, c: 24 });
  } else if (!p.onGround) {
    spr(3, x, y - 16, { h: 2 });
  } else {
    spr(flr(p.anim) % 2 ? 2 : 1, x, y - 16, { h: 2 });
  }
}
`;

export function build() {
  const cart = makeCart('neon runner', CODE, [
    [0, 5, 4, 3],      // P0
    [0, 1, 20, 24],    // P1 runner: outline, cyan suit, pink visor
    [0, 4, 8, 9],      // P2 drone
    [0, 11, 12, 13],   // P3 orb
    [0, 23, 22, 25],   // P4 crate
    [0, 1, 2, 3],      // P5
    [0, 1, 2, 3],      // P6
    [0, 1, 2, 3],      // P7
  ]);
  const TOP = ['00111100', '01222210', '01233331', '01222210', '00122100', '01222210', '12122121', '10122101'];
  sprites(cart, {
    // running frame A (sprites 1 + 17), running frame B (2 + 18), jumping (3 + 19)
    1: [1, TOP], 17: [1, ['00122100', '00122100', '00211200', '00200120', '01200012', '01000001', '11000011', '00000000']],
    2: [1, TOP], 18: [1, ['00122100', '00122100', '00122100', '00122100', '00211200', '00211200', '00110110', '00000000']],
    3: [1, ['00111100', '01222210', '01233331', '01222210', '10122101', '12222221', '01222210', '00122100']],
    19: [1, ['00122100', '01222210', '12011021', '10022001', '00200200', '00100100', '00000000', '00000000']],
    // sliding: two sprites side by side
    5: [1, ['00000000', '00000000', '01110000', '12331000', '12221111', '12222222', '01111111', '00000000']],
    6: [1, ['00000000', '00000000', '00000000', '00000000', '11111100', '22222210', '11111221', '00000011']],
    7: [2, ['01100110', '11111111', '00011000', '01222210', '12333321', '12222221', '01111110', '00000000']],   // drone
    8: [3, ['00011000', '00122100', '01233210', '12333321', '12333321', '01233210', '00122100', '00011000']],   // orb
    9: [4, ['11111111', '13222231', '12322321', '12233221', '12233221', '12322321', '13222231', '11111111']],   // crate
  });
  sfxList(cart, [
    { inst: 1, speed: 2, pitch: [24, 28, 32, 36], vol: [10, 9, 7, 4] },           // 0 jump
    { inst: 5, speed: 2, pitch: [20], vol: [5] },                                  // 1 land
    'COIN',                                                                        // 2 orb
    { inst: 5, speed: 2, pitch: [40, 42, 44, 46], vol: [5, 4, 3, 2] },             // 3 slide
    'BOOM',                                                                        // 4 crash
    { inst: 2, speed: 3, pitch: [24, 31, 36], vol: [10, 10, 10] },                 // 5 start
    { inst: 1, speed: 3, pitch: [43, 48, 43, 48], vol: [8, 8, 8, 8] },             // 6 every 100 points
  ]);
  // a looping two-pattern tune for the MUSIC tab: bass on the wave channel, drums on noise
  pattern(cart, 0, 0, seq('E5/2 _/2 A5/2 G5/2 E5/4 D5/4 C5/2 D5/2 E5/4 _/8'), { duty: 1, vol: 7 });
  pattern(cart, 0, 2, seq('A2/4 A2/4 C3/4 C3/4 F2/4 F2/4 G2/4 G2/4'), { vol: 10 });
  pattern(cart, 0, 3, seq(rep('C6/2 _/2 C3/2 _/2', 4)), { vol: 6 });
  pattern(cart, 1, 0, seq('C5/2 _/2 F5/2 E5/2 C5/4 A4/4 B4/2 C5/2 E5/4 _/8'), { duty: 1, vol: 7 });
  pattern(cart, 1, 2, seq('F2/4 F2/4 G2/4 G2/4 A2/4 A2/4 E2/4 E2/4'), { vol: 10 });
  pattern(cart, 1, 3, seq(rep('C6/2 _/2 C3/2 _/2', 4)), { vol: 6 });
  song(cart, 0, { bpm: 150, order: [0, 1] });
  return cart;
}

export const lesson = {
  id: 'runner',
  title: 'Neon Runner',
  genre: 'Endless runner',
  level: 'Beginner',
  summary: 'A scrolling world, procedural obstacles, parallax, coyote time, rising difficulty.',
  build,
  doc: [
    ['h1', 'Neon Runner: an endless runner'],
    ['p', 'You run through a city at night. You can\'t stop and you can\'t turn back: you can only <b>jump</b> (Z, hold for higher) and <b>slide</b> (down). The game gets faster the longer you survive. How far can you go?'],
    ['h2', 'What you\'ll learn'],
    ['ul', [
      'Making the world move instead of the player',
      'Procedural generation: inventing the level as you play',
      'Parallax scrolling for depth',
      'Jumps that feel good: variable height, coyote time, jump buffering',
      'Changing the hitbox while sliding',
      'Ramping difficulty, and background music with <code>music(n)</code>',
    ]],

    ['h2', '1. The world moves, not you'],
    ['p', 'The runner\'s x never changes: it\'s always <code>PX = 32</code>. Each frame, every obstacle moves <b>left</b> by <code>speed</code> pixels instead. To the player it looks exactly like running right. Anything that scrolls off the left edge is removed from the list:'],
    ['code', `for (const o of obstacles) o.x -= speed;
obstacles = obstacles.filter((o) => o.x + o.w > -10);`],
    ['p', '<code>dist</code> adds up how far we\'ve "run", and the score comes from it.'],

    ['h2', '2. Procedural generation'],
    ['p', 'There\'s no level designed by hand. <code>nextSpawn</code> counts down the pixels until the next "chunk", and <code>spawn()</code> picks one at random just off the right edge: a crate (or a stack of two), a gap with an orb above it, a drone, or a line of orbs.'],
    ['p', 'The trick to fair random levels: the space after each chunk grows with the speed (<code>speed * 16</code>). At high speed you need more room to react, so the game gives it to you.'],
    ['tip', 'Generating content from simple rules is called <b>procedural generation</b>. Big games use the same idea for whole worlds. Start small: random choices from a list of hand-made chunks is how most runners work.'],

    ['h2', '3. Parallax'],
    ['p', 'The city has two layers of buildings. The far layer scrolls at <code>0.2</code> of the speed and the near one at <code>0.5</code>, while the ground stripes scroll at full speed. Your eye reads "slower = further away", so a flat screen feels deep. The buildings are generated once in <code>makeBuildings()</code> and wrap around every 320 pixels with the <code>%</code> (remainder) operator.'],
    ['p', 'Windows use a sum of numbers instead of <code>rnd()</code> to decide if they\'re lit. Random would change every frame and flicker; a formula gives the same answer every time.'],

    ['h2', '4. Jumps that feel good'],
    ['p', 'Three small tricks make jumping feel fair:'],
    ['ul', [
      '<b>Variable height</b>: letting go of Z early cuts the upward speed, giving a short hop. Hold it for a full jump.',
      '<b>Coyote time</b>: for 6 frames after running off an edge you can still jump (like a cartoon character running off a cliff).',
      '<b>Jump buffering</b>: a press up to 6 frames <i>before</i> landing still counts.',
    ]],
    ['p', 'Both of the last two are just counters: set to 6, count down each frame, jump if both are above 0.'],

    ['h2', '5. A hitbox that changes'],
    ['p', '<code>runnerBox()</code> returns a tall thin box when running and a low wide one when sliding. Drones fly at head height, so they hit the tall box but miss the low one. Turn on <b>HITBOXES</b> in the DEBUG panel to see the box change shape.'],

    ['h2', '6. Getting harder'],
    ['p', '<code>speed</code> grows a tiny bit every frame (<code>ACCEL</code>) up to <code>MAX_SPEED</code>. Gaps get wider with speed too. One number controls the whole difficulty curve, which makes it easy to tune.'],

    ['h2', '7. Music'],
    ['p', 'Open the MUSIC tab: song 0 is two patterns with a lead, a bass on the wave channel and noise drums. <code>music(0)</code> starts it and <code>music()</code> stops it when you crash. Sound effects play over the top.'],

    ['h2', 'Tuning table'],
    ['table', [
      ['Constant', 'Default', 'Effect'],
      ['<code>JUMP</code>', '4.6', 'Jump strength'],
      ['<code>GRAVITY</code>', '0.35', 'Lower = floaty moon jumps'],
      ['<code>START_SPEED</code> / <code>MAX_SPEED</code>', '1.6 / 4', 'The difficulty range'],
      ['<code>ACCEL</code>', '0.0008', 'How quickly it ramps up'],
      ['<code>COYOTE</code> / <code>BUFFER</code>', '6 / 6', 'Set to 0 and feel how much harder it gets'],
    ]],

    ['h2', 'Common bugs'],
    ['ul', [
      '<b>Impossible patterns.</b> Two hazards spawned too close at high speed. Always leave room that grows with speed.',
      '<b>Landing inside the ground.</b> Snap <code>p.y = GROUND</code> on landing, or the runner sinks a little more each frame.',
      '<b>Collecting an orb twice.</b> Mark it <code>taken</code> and remove it right away.',
    ]],

    ['h2', 'Try this'],
    ['ul', [
      'Add a double jump (count jumps since you last touched the ground).',
      'Add a new chunk: a low ceiling you must slide under for a long time.',
      'Make orbs give a short shield that survives one crash.',
      'Change the city colors as the score climbs: dusk, night, neon.',
    ]],
  ],
};
