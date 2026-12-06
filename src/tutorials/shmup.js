// =====================================================================
//  Tutorial: STAR LANCE (vertical shoot-'em-up)
// =====================================================================

import { makeCart, sprite } from './util.js';

const CODE = `// =============================================
//  STAR LANCE: shoot-'em-up tutorial cart
// =============================================
// Open the LEARN tab for the full walkthrough!
//
// Controls: arrows move, Z (A button) fires.
//
// The big idea: a shmup is mostly LISTS OF THINGS.
// Bullets, enemies, particles: each is an array of
// objects. Every frame we update every object in
// every list, then remove the ones that are finished.

// ---------- tuning knobs (try changing these!) ----------
const SHIP_SPEED = 1.6;
const FIRE_DELAY = 6;      // frames between shots (lower = faster)
const BULLET_SPEED = 4;
const START_LIVES = 3;

// ---------- game state ----------
let state;                 // "title", "play" or "over"
let ship;                  // the player
let bullets, enemies, shots, particles, stars;
let score, lives, timer, shake;
let hiscore = 0;

function init() {
  // Stars move at 3 different speeds. Faster ones look closer.
  // This fake depth is called "parallax".
  stars = [];
  for (let i = 0; i < 50; i++) {
    stars.push({ x: rnd(160), y: rnd(144), speed: 0.3 + rndi(3) * 0.5 });
  }
  particles = [];
  state = "title";
}

function startGame() {
  ship = { x: 76, y: 120, cooldown: 0, invincible: 60 };
  bullets = [];    // the player's bullets
  enemies = [];
  shots = [];      // enemy bullets
  particles = [];
  score = 0;
  lives = START_LIVES;
  timer = 0;
  shake = 0;
  state = "play";
  play(2, "A2 . A2 . C3 . A2 . G2 . G2 . E2 . G2 .", { bpm: 180, vol: 0.4, loop: true });
}

// =============================================
//  HELPERS
// =============================================

// Do two things overlap? Compare their positions: if they're
// closer than r pixels on BOTH axes, they touch. Cheap and good enough!
function touching(a, b, r) {
  return abs(a.x - b.x) < r && abs(a.y - b.y) < r;
}

// An explosion is just lots of particles flying outward.
function explode(x, y, count, colors) {
  for (let i = 0; i < count; i++) {
    const angle = rnd(PI * 2);
    const speed = rnd(2);
    particles.push({
      x: x + 4, y: y + 4,
      vx: cos(angle) * speed,   // cos/sin turn an angle into a direction
      vy: sin(angle) * speed,
      life: 15 + rndi(15),      // frames until it disappears
      color: colors[rndi(colors.length)],
    });
  }
  sound(3, "C3", 0.3, 0.5, { slide: -12, decay: true });
}

// =============================================
//  UPDATE: runs 60 times per second
// =============================================

function update() {
  // stars always move, even on the title screen
  for (const s of stars) {
    s.y += s.speed;
    if (s.y > 144) { s.y = 0; s.x = rnd(160); }
  }

  if (state === "title") {
    if (btnp("a") || btnp("start")) startGame();
    return;
  }
  if (state === "over") {
    timer++;
    updateParticles();
    // wait a second so a mashed fire button doesn't instantly restart
    if (timer > 60 && (btnp("a") || btnp("start"))) startGame();
    return;
  }

  timer++;
  updateShip();
  updateBullets();
  updateEnemies();
  updateShots();
  updateParticles();
  if (shake > 0) shake--;
}

function updateShip() {
  if (btn("left")) ship.x -= SHIP_SPEED;
  if (btn("right")) ship.x += SHIP_SPEED;
  if (btn("up")) ship.y -= SHIP_SPEED;
  if (btn("down")) ship.y += SHIP_SPEED;
  ship.x = clamp(ship.x, 0, 152);
  ship.y = clamp(ship.y, 12, 136);

  // Auto-fire: hold the button, and a "cooldown" timer
  // limits how often a new bullet can spawn.
  if (ship.cooldown > 0) ship.cooldown--;
  if (btn("a") && ship.cooldown === 0) {
    bullets.push({ x: ship.x, y: ship.y - 6 });
    ship.cooldown = FIRE_DELAY;
    sound(0, "A5", 0.06, 0.25, { duty: 0, slide: -7 });
  }
  if (ship.invincible > 0) ship.invincible--;
}

function updateBullets() {
  // Loop BACKWARDS when you might remove items: removing
  // item i shifts the later items down, and going backwards
  // means we never skip one.
  for (let i = bullets.length - 1; i >= 0; i--) {
    bullets[i].y -= BULLET_SPEED;
    if (bullets[i].y < -8) bullets.splice(i, 1);
  }
}

function spawnEnemy() {
  // As time passes, more of the enemies are fast "darts".
  const dartChance = min(0.15 + timer / 3600, 0.5);
  if (rnd(1) < dartChance) {
    enemies.push({ type: "dart", x: 8 + rnd(144), y: -8, hp: 1, t: 0, flash: 0 });
  } else {
    const x = 16 + rnd(128);
    enemies.push({ type: "saucer", x: x, baseX: x, y: -8, hp: 3, t: 0, flash: 0 });
  }
}

function updateEnemies() {
  // Spawn every few frames, and faster as the game goes on.
  const every = max(14, 50 - flr(timer / 120));
  if (timer % every === 0) spawnEnemy();

  for (let i = enemies.length - 1; i >= 0; i--) {
    const e = enemies[i];
    e.t++;

    // Each enemy type has its own movement "behavior".
    if (e.type === "saucer") {
      e.y += 0.5;
      e.x = e.baseX + sin(e.t / 30) * 20;  // sine wave = smooth weaving
      if (e.t % 90 === 45) fireAt(e);      // shoot every 1.5 seconds
    } else {
      e.y += 1.6;
      e.x += sgn(ship.x - e.x) * 0.5;      // steer toward the player
    }

    // Did any player bullet hit this enemy?
    for (let j = bullets.length - 1; j >= 0; j--) {
      if (touching(e, bullets[j], 6)) {
        bullets.splice(j, 1);
        e.hp--;
        e.flash = 4;   // flash white for 4 frames
      }
    }
    if (e.flash > 0) e.flash--;

    if (e.hp <= 0) {
      score += e.type === "saucer" ? 30 : 10;
      explode(e.x, e.y, 14, [13, 12, 11, 8]);
      enemies.splice(i, 1);
      continue;
    }
    if (touching(e, ship, 7)) hurtShip();
    if (e.y > 150) enemies.splice(i, 1);   // flew off the bottom
  }
}

// Aim at the player. atan2(dy, dx) gives the angle from the
// enemy to the ship; cos/sin turn it into an x/y speed.
function fireAt(e) {
  const angle = atan2(ship.y - e.y, ship.x - e.x);
  shots.push({ x: e.x, y: e.y, vx: cos(angle) * 1.2, vy: sin(angle) * 1.2 });
  sound(1, "E4", 0.08, 0.2, { duty: 1, slide: -5 });
}

function updateShots() {
  for (let i = shots.length - 1; i >= 0; i--) {
    const s = shots[i];
    s.x += s.vx;
    s.y += s.vy;
    if (touching(s, ship, 5)) { shots.splice(i, 1); hurtShip(); continue; }
    if (s.x < -8 || s.x > 168 || s.y < -8 || s.y > 152) shots.splice(i, 1);
  }
}

function hurtShip() {
  // "Invincibility frames": after a hit you're safe for a moment.
  if (ship.invincible > 0 || state !== "play") return;
  lives--;
  shake = 12;
  explode(ship.x, ship.y, 30, [5, 20, 21, 13]);
  ship.invincible = 120;   // 2 seconds
  if (lives <= 0) {
    state = "over";
    timer = 0;
    hiscore = max(hiscore, score);
    quiet(2);
    play(0, "C5 B4 A4 G4 F4 E4 D4 C4 - -", { bpm: 240, vol: 0.4, duty: 1 });
  }
}

function updateParticles() {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.x += p.vx;
    p.y += p.vy;
    p.vx *= 0.94;   // drag: slow down a little every frame
    p.vy *= 0.94;
    p.life--;
    if (p.life <= 0) particles.splice(i, 1);
  }
}

// =============================================
//  DRAW
// =============================================

function center(text, y, color, scale) {
  print(text, (160 - textw(text, scale)) / 2, y, color, scale);
}

function draw() {
  cls(0);
  for (const s of stars) pset(s.x, s.y, s.speed > 1 ? 5 : s.speed > 0.6 ? 3 : 2);

  if (state === "title") {
    center("STAR LANCE", 40, 12, 2);
    center("PRESS {A} TO START", 80, frame() % 40 < 20 ? 5 : 3);
    center("HI-SCORE " + hiscore, 120, 3);
    spr(1, 76, 96);
    return;
  }

  // Screen shake: nudge the camera randomly for a few frames.
  if (shake > 0) camera(rnd(4) - 2, rnd(4) - 2);
  else camera();

  for (const b of bullets) spr(2, b.x, b.y);
  for (const e of enemies) {
    // Palette 5 is all white. Drawing with it = a hit flash!
    const opts = e.flash > 0 ? { pal: 5 } : {};
    spr(e.type === "saucer" ? 3 : 4, e.x, e.y, opts);
  }
  for (const s of shots) spr(5, s.x, s.y);

  // While invincible, only draw the ship on some frames = blinking.
  const blink = ship.invincible > 0 && frame() % 6 < 3;
  if (state === "play" && !blink) spr(1, ship.x, ship.y);

  for (const p of particles) pset(p.x, p.y, p.color);

  // The HUD ignores the camera so it doesn't shake.
  camera();
  print("SCORE " + score, 2, 2, 5);
  for (let i = 0; i < lives; i++) spr(6, 151 - i * 8, 1);

  if (state === "over") {
    center("GAME OVER", 56, 8, 2);
    center("SCORE " + score, 74, 5);
    if (timer > 60) center("PRESS {A}", 90, frame() % 40 < 20 ? 5 : 3);
  }
}
`;

export function build() {
  const cart = makeCart('star lance', CODE, [
    [0, 5, 20, 19],   // P0 ship: white, light blue, blue
    [0, 9, 8, 7],     // P1 saucer: reds
    [0, 13, 12, 11],  // P2 player bullet: yellow
    [0, 25, 24, 23],  // P3 enemy bullet: pink
    [0, 17, 16, 15],  // P4 dart: greens
    [0, 5, 5, 5],     // P5 all white (hit flash)
    [0, 9, 8, 7],     // P6 life icon
    [0, 4, 3, 2],     // P7 grays
  ]);
  sprite(cart, 1, 0, ['00011000', '00011000', '00211200', '00222200', '02222220', '22322322', '23300332', '03000030']); // ship
  sprite(cart, 2, 2, ['00000000', '00011000', '00011000', '00022000', '00022000', '00033000', '00000000', '00000000']); // bullet
  sprite(cart, 3, 1, ['00011000', '01111110', '12211221', '11111111', '03111130', '00300300', '00000000', '00000000']); // saucer
  sprite(cart, 4, 4, ['10000001', '11000011', '11211211', '01111110', '00111100', '00011000', '00011000', '00000000']); // dart
  sprite(cart, 5, 3, ['00000000', '00000000', '00011000', '00122100', '00122100', '00011000', '00000000', '00000000']); // enemy shot
  sprite(cart, 6, 6, ['00000000', '00011000', '00122100', '01222210', '01222210', '00300300', '00000000', '00000000']); // life icon
  return cart;
}

export const lesson = {
  id: 'shmup',
  title: 'Star Lance',
  genre: 'Shoot-\'em-up',
  level: 'Beginner',
  summary: 'Lists of objects, spawning, collisions, particles and screen shake.',
  build,
  doc: [
    ['h1', 'Star Lance: build a shoot-\'em-up'],
    ['p', 'Shoot-\'em-ups ("shmups") are a great first game: simple controls, instant feedback, and they teach the single most important pattern in game code: <b>keeping lists of things and updating them every frame</b>.'],
    ['h2', 'What you\'ll learn'],
    ['ul', [
      'Storing game objects (bullets, enemies, particles) in arrays',
      'Spawning objects over time and removing them safely',
      'Box-style collision checks',
      'Aiming with <code>atan2</code>, <code>cos</code> and <code>sin</code>',
      'Game "juice": particles, screen shake, hit flashes, invincibility blinking',
      'A simple state machine: title → play → game over',
    ]],
    ['p', 'Load the cart with the button above, press <b>RUN</b>, and play a round. Then read along here with the CODE tab open.'],

    ['h2', '1. Game states'],
    ['p', 'The game is always in exactly one <b>state</b>: <code>"title"</code>, <code>"play"</code> or <code>"over"</code>. Both <code>update()</code> and <code>draw()</code> check it and do different things. This is the simplest form of a <i>state machine</i>, and almost every game uses one.'],
    ['code', `if (state === "title") {
  if (btnp("a") || btnp("start")) startGame();
  return;   // skip the rest of update()
}`],
    ['p', '<code>startGame()</code> resets everything: new empty lists, score 0, full lives. Because all the setup lives in one function, restarting after a game over is just calling it again.'],

    ['h2', '2. Everything is a list'],
    ['p', 'Each bullet is a tiny object like <code>{ x: 80, y: 100 }</code>. All bullets live in one array. Firing <i>pushes</i> a new object; every frame we move each one; when it leaves the screen we <i>splice</i> it out.'],
    ['code', `for (let i = bullets.length - 1; i >= 0; i--) {
  bullets[i].y -= BULLET_SPEED;
  if (bullets[i].y < -8) bullets.splice(i, 1);
}`],
    ['tip', 'Why loop <b>backwards</b>? <code>splice(i, 1)</code> shifts every later item down one slot. Going forwards, you\'d skip the item that slid into slot <code>i</code>. Going backwards, the shifted items are ones you\'ve already handled.'],

    ['h2', '3. Fire rate with a cooldown'],
    ['p', 'Holding fire shouldn\'t spawn a bullet <i>every</i> frame (that\'s 60 per second!). A <b>cooldown</b> counter is set after each shot and counts down; you can only fire when it reaches 0. Change <code>FIRE_DELAY</code> to make the gun faster or slower.'],

    ['h2', '4. Spawning enemies'],
    ['p', 'Every <code>every</code> frames, <code>spawnEnemy()</code> adds an enemy above the top of the screen. <code>every</code> shrinks as <code>timer</code> grows, so the game gets harder over time. That\'s a <b>difficulty curve</b> in one line:'],
    ['code', `const every = max(14, 50 - flr(timer / 120));
if (timer % every === 0) spawnEnemy();`],
    ['p', 'Each enemy has a <code>type</code>. The <b>saucer</b> weaves using a sine wave (<code>sin</code> smoothly swings between -1 and 1), and the <b>dart</b> dives and steers toward you with <code>sgn()</code> (which gives -1 or 1).'],

    ['h2', '5. Collisions'],
    ['p', 'Real shapes are complicated, so most retro games just check whether two objects are <i>close enough</i> on both axes:'],
    ['code', `function touching(a, b, r) {
  return abs(a.x - b.x) < r && abs(a.y - b.y) < r;
}`],
    ['p', 'Notice the player\'s hitbox (<code>r = 5</code> for enemy bullets) is <b>smaller</b> than the ship sprite. Forgiving hitboxes make a game feel fair. That\'s a classic shmup trick.'],

    ['h2', '6. Aiming at the player'],
    ['p', '<code>atan2(dy, dx)</code> returns the angle pointing from one spot to another. <code>cos(angle)</code> and <code>sin(angle)</code> convert that angle back into an x and y step of length 1. Multiply by a speed and you have a bullet that flies straight at the target.'],
    ['code', `const angle = atan2(ship.y - e.y, ship.x - e.x);
shots.push({ x: e.x, y: e.y, vx: cos(angle) * 1.2, vy: sin(angle) * 1.2 });`],

    ['h2', '7. Juice: making it feel good'],
    ['ul', [
      '<b>Particles</b>: <code>explode()</code> pushes 14-30 dots with random directions. Each frame they move, slow down (drag), and die when <code>life</code> hits 0.',
      '<b>Screen shake</b>: when hit, <code>shake = 12</code>. While it counts down, <code>camera()</code> is offset by a random amount. The HUD is drawn after <code>camera()</code> resets, so it stays still.',
      '<b>Hit flash</b>: palette 5 is all white. Drawing an enemy with <code>{ pal: 5 }</code> for 4 frames makes it flash. No extra sprite needed!',
      '<b>Invincibility blink</b>: after getting hit, the ship is skipped on some frames (<code>frame() % 6 &lt; 3</code>), so it blinks while you\'re safe.',
    ]],

    ['h2', 'Sprites in this cart'],
    ['table', [['#', 'What', 'Palette'], ['1', 'Ship', 'P0'], ['2', 'Player bullet', 'P2'], ['3', 'Saucer enemy', 'P1'], ['4', 'Dart enemy', 'P4'], ['5', 'Enemy bullet', 'P3'], ['6', 'Life icon', 'P6']]],

    ['h2', 'Code map'],
    ['p', 'Keep this table open while you read the code. Every function is short and does one job.'],
    ['table', [['Function', 'What it does'],
      ['init()', 'runs once: makes the starfield, shows the title'],
      ['startGame()', 'resets every list, the score and lives, and starts the music'],
      ['update()', 'moves the stars, then runs whatever the current state needs'],
      ['updateShip()', 'moving, keeping on screen, auto-fire with a cooldown'],
      ['updateBullets()', 'moves your bullets up and deletes ones that left the screen'],
      ['spawnEnemy()', 'adds a saucer or a dart above the screen'],
      ['updateEnemies()', 'spawning, movement, bullet hits, scoring and explosions'],
      ['fireAt(e)', 'shoots an enemy bullet aimed at the ship'],
      ['updateShots()', 'moves enemy bullets and checks if they hit you'],
      ['hurtShip()', 'loses a life, shakes the screen, gives i-frames or ends the game'],
      ['explode(x, y, n, colors)', 'creates a burst of n particles'],
      ['updateParticles()', 'moves particles, slows them down, removes dead ones'],
      ['draw()', 'stars, then game objects, then the HUD on top']]],

    ['h2', 'One frame, step by step'],
    ['p', 'It helps to picture exactly what happens in a single 1/60th of a second while you play:'],
    ['ul', [
      '<b>1.</b> The stars move down. If one falls off the bottom, it wraps back to the top.',
      '<b>2.</b> <code>timer</code> goes up by 1. It\'s the game clock that the difficulty depends on.',
      '<b>3.</b> The ship reads the buttons and moves. If fire is held and the cooldown is 0, a bullet is pushed.',
      '<b>4.</b> Every bullet moves up 4 pixels.',
      '<b>5.</b> Maybe an enemy spawns. Every enemy moves, and every bullet is tested against every enemy.',
      '<b>6.</b> Enemy bullets move and are tested against the ship.',
      '<b>7.</b> Particles move and fade.',
      '<b>8.</b> <code>draw()</code> paints everything from scratch, back to front.',
    ]],
    ['p', 'Nothing is "remembered" on screen between frames: each frame clears the screen and redraws the whole world from the data in your lists. That\'s why changing a number in a list (like <code>e.y</code>) is all it takes to move something.'],

    ['h2', 'Tuning table'],
    ['p', 'Game designers spend most of their time adjusting numbers. Try these one at a time and notice how the game <i>feels</i> different:'],
    ['table', [['Change', 'What you\'ll notice'],
      ['<code>SHIP_SPEED = 2.5</code>', 'nimble, easy to dodge, maybe too easy'],
      ['<code>FIRE_DELAY = 2</code>', 'a bullet hose; enemies melt'],
      ['<code>FIRE_DELAY = 20</code>', 'every shot counts; slower and more tactical'],
      ['<code>max(14, 50 - ...)</code> → <code>max(6, ...)</code>', 'the late game becomes a swarm'],
      ['saucer <code>hp: 3</code> → <code>hp: 8</code>', 'tanky enemies; the flash feedback becomes important'],
      ['<code>touching(e, ship, 7)</code> → <code>3</code>', 'a tiny hitbox; feels unfair in the player\'s favor']]],

    ['h2', 'Common bugs (and how this cart avoids them)'],
    ['ul', [
      '<b>Skipping items while deleting</b>: looping forwards with <code>splice</code> skips the next item. Loop backwards.',
      '<b>Using an object after deleting it</b>: after <code>enemies.splice(i, 1)</code>, <code>e</code> is gone. That\'s why the code says <code>continue</code> right after removing a dead enemy.',
      '<b>Instant restart</b>: fire is also "start", so a mashed button would restart the game the moment it ends. The game-over screen waits 60 frames first.',
      '<b>Lists that grow forever</b>: anything that leaves the screen must be removed, or the game slows down over time. Use <code>log(bullets.length)</code> to check.',
    ]],
    ['h2', 'Try this'],
    ['ul', [
      'Make a <b>spread shot</b>: push 3 bullets per shot, the outer two with a small <code>vx</code> (you\'ll need to move bullets by <code>vx</code> too).',
      'Add a third enemy type that moves in a circle using both <code>sin</code> and <code>cos</code>.',
      'Drop a power-up when a saucer dies that lowers <code>FIRE_DELAY</code> for 5 seconds.',
      'Add a <b>boss</b> after 60 seconds: one big enemy (<code>spr(n, x, y, { w: 2, h: 2 })</code> draws a 16×16 sprite) with lots of hp and a bullet pattern.',
    ]],
  ],
};
