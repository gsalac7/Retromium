// =====================================================================
//  BASICS: reading lessons for people who have never made a game.
//  No cart to load: each one explains an idea, with small code
//  examples you can paste into the CODE tab and try.
// =====================================================================

import { CHALLENGES } from './challenges.js';

// A reading lesson. Its challenges (if any) go at the end, under "Your turn".
const lesson = (id, title, summary, doc) => ({
  id, title, genre: 'Basics', level: 'Read me', summary,
  doc: CHALLENGES[id]
    ? [...doc, ['h2', 'Your turn'], ['p', 'Edit the code, press <b>▶ RUN</b> to try it on the console, then <b>✓ CHECK</b> to see if it\'s solved. Your code is kept, so you can come back later.'], ...CHALLENGES[id].map((c) => ['challenge', c])]
    : doc,
});

export const BASICS = [
  lesson('b-what', 'What is a game?', 'The game loop, and the three things every game does 60 times a second.', [
    ['h1', 'What is a game, to a computer?'],
    ['p', 'A video game looks like a moving world, but to the computer it\'s a <b>flip-book</b>. Sixty times every second it draws a new still picture, each one slightly different from the last. Your eyes blend them into motion.'],
    ['p', 'Between pictures, the game does a tiny bit of thinking. Every game ever made repeats the same three steps, forever:'],
    ['table', [
      ['Step', 'Question it answers', 'Example'],
      ['<b>1. Input</b>', 'What is the player pressing?', '"Right is held down"'],
      ['<b>2. Update</b>', 'How does the world change this frame?', '"Move the hero 1 pixel right"'],
      ['<b>3. Draw</b>', 'What does the world look like now?', '"Clear the screen, draw the hero at x = 41"'],
    ]],
    ['p', 'This repeating cycle is called the <b>game loop</b>, and one trip around it is a <b>frame</b>. Retromium runs the loop for you. You just fill in what happens:'],
    ['code', `function init()   { /* once, when the game starts: set things up */ }
function update() { /* 60 times a second: read buttons, move things */ }
function draw()   { /* after each update: paint the picture */ }`],
    ['tip', 'Keep <b>thinking</b> in <code>update()</code> and <b>painting</b> in <code>draw()</code>. If you change a score inside <code>draw()</code>, you\'ll have a hard time finding bugs later.'],

    ['h2', 'The game remembers things in variables'],
    ['p', 'Between frames, the game needs to remember where everything is: the hero\'s position, the score, how many lives are left. Those memories are <b>variables</b>. The whole "world" of a game is really just a bunch of numbers that <code>update()</code> changes a little every frame.'],
    ['try', `let x = 10;                 // the hero's position

function update() {
  if (btn("right")) x += 1;  // holding right? move 1 pixel
}

function draw() {
  cls(0);                    // wipe last frame's picture
  rectfill(x, 60, 8, 8, 8);  // a red square where the hero is
}`],
    ['p', 'Press <b>▶ RUN</b> on the example above and hold the right arrow. (Examples with a RUN button are editable: change a number and run it again! They never touch your own cart.) You just made something move: that\'s the heart of every game.'],

    ['h2', 'Why 60 times a second?'],
    ['p', 'Fewer pictures per second looks choppy; 60 is smooth on almost every screen. Retromium calls <code>update()</code> exactly 60 times a second on every computer, so "1 pixel per frame" is always 60 pixels per second. Because of this, games often measure time in <b>frames</b>: 60 frames is one second, 30 is half a second.'],

    ['h2', 'Where to go next'],
    ['p', 'Read the Basics lessons in order, or jump to whatever you\'re curious about. When something clicks, load a tutorial game and look for the idea in its code.'],
  ]),

  lesson('b-pixels', 'Pixels and coordinates', 'The screen as a grid of numbers, where (0, 0) is, and how colors work.', [
    ['h1', 'Pixels, coordinates and colors'],
    ['p', 'The Retromium screen is a grid of tiny squares called <b>pixels</b>: 160 across and 144 down. Every pixel has an address, a pair of numbers <code>(x, y)</code>:'],
    ['ul', [
      '<code>x</code> counts across from the <b>left</b> edge: 0 to 159.',
      '<code>y</code> counts down from the <b>top</b> edge: 0 to 143.',
      '<code>(0, 0)</code> is the top-left corner. <code>(159, 143)</code> is the bottom-right.',
    ]],
    ['tip', 'In school maths, y goes <i>up</i>. On screens it goes <b>down</b>. So moving up means <i>subtracting</i> from y: <code>y -= 1</code>. Almost every beginner trips on this once!'],
    ['try', `pset(0, 0, 8);        // one red pixel in the top-left corner
pset(80, 72, 5);      // one white pixel in the middle
line(0, 143, 159, 0, 12);   // a yellow line from bottom-left to top-right`],

    ['h2', 'Colors are numbers'],
    ['p', 'Retromium has 32 colors, numbered 0 to 31. You can see them all in the COLORS chart at the bottom of the cheat sheet in the CODE tab. Every drawing function takes a color number as its last argument:'],
    ['try', `cls(1);                        // fill the screen with color 1 (dark gray)
rectfill(10, 10, 30, 20, 8);   // x, y, width, height, color: a red box
circfill(80, 72, 15, 12);      // center x, center y, radius, color: a yellow ball
print("HI!", 70, 100, 5);      // text, x, y, color`],
    ['p', 'Old consoles had a fixed set of colors too. Limits like this give a game a consistent look, and save you from choosing between millions of shades.'],

    ['h2', 'Drawing order matters'],
    ['p', 'Each drawing call paints <b>on top</b> of what\'s already there, like layers of paint. So draw the background first, then the characters, then the score:'],
    ['code', `function draw() {
  cls(18);                       // 1. sky
  rectfill(0, 120, 160, 24, 15); // 2. ground
  circfill(x, 110, 8, 8);        // 3. the player
  print("SCORE 10", 2, 2, 5);    // 4. HUD on top of everything
}`],

    ['h2', 'Sprites: little pictures'],
    ['p', 'Drawing everything with rectangles gets old fast. A <b>sprite</b> is a small picture, 8×8 pixels, that you draw once in the SPRITES tab and stamp anywhere with one call:'],
    ['code', `spr(1, x, y);                        // sprite #1 at (x, y)
spr(1, x, y, { flipX: true });       // mirrored, for facing left
spr(16, x, y, { w: 2, h: 2 });       // a 16x16 character made of 4 sprites`],
    ['p', 'More about sprites and palettes in <b>The editors</b> lesson.'],

    ['h2', 'Moving the "camera"'],
    ['p', 'A level bigger than the screen is drawn the same way, just shifted. <code>camera(cx, cy)</code> moves everything you draw afterwards by <code>-cx, -cy</code>, so the screen becomes a window looking at part of a bigger world. Call <code>camera(0, 0)</code> before drawing the score so it stays put.'],
  ]),

  lesson('b-js', 'JavaScript in 15 minutes', 'Just enough code: variables, if, loops, functions, lists and objects.', [
    ['h1', 'JavaScript in 15 minutes'],
    ['p', 'Retromium games are written in <b>JavaScript</b>, the language of web browsers. You only need a handful of its features to make real games. Try each example in the CODE tab: use <code>log(...)</code> to print things in the panel under the console.'],

    ['h2', 'Variables: remembering things'],
    ['code', `let lives = 3;          // a number
let name = "ZARA";      // text (a "string"), in quotes
let alive = true;       // true or false (a "boolean")
const SPEED = 2;        // const = a value that never changes

lives = lives - 1;      // change it: now 2
lives -= 1;             // shorter way to say the same: now 1
lives++;                // add one: now 2`],
    ['p', 'Use <code>let</code> for things that change and <code>const</code> for settings that don\'t. Writing settings in CAPITALS (like <code>SPEED</code>) is a common habit, so they\'re easy to find and tweak.'],

    ['h2', 'if: making decisions'],
    ['code', `if (lives <= 0) {
  state = "gameover";
} else if (lives === 1) {
  print("LAST LIFE!", 50, 2, 8);
} else {
  print("LIVES " + lives, 2, 2, 5);
}`],
    ['table', [
      ['Write', 'Means'],
      ['<code>a === b</code>', 'a equals b (use three =)'],
      ['<code>a !== b</code>', 'a is not b'],
      ['<code>a < b</code>, <code>a <= b</code>', 'less than, less than or equal'],
      ['<code>a && b</code>', 'both are true'],
      ['<code>a || b</code>', 'at least one is true'],
      ['<code>!a</code>', 'not a'],
    ]],
    ['tip', '<code>=</code> <b>stores</b> a value; <code>===</code> <b>compares</b>. Writing <code>if (lives = 0)</code> sets lives to 0 instead of checking it. A classic bug!'],

    ['h2', 'Functions: naming a chunk of work'],
    ['code', `function hurt(amount) {
  lives -= amount;
  sfx(3);
  if (lives <= 0) state = "gameover";
}

hurt(1);   // run it

function distance(x1, y1, x2, y2) {
  return sqrt((x2 - x1) ** 2 + (y2 - y1) ** 2);   // return hands a value back
}`],
    ['p', 'Functions keep code tidy: you write the "how" once and then just say <code>hurt(1)</code> wherever it\'s needed. <code>init</code>, <code>update</code> and <code>draw</code> are functions too; Retromium calls them for you.'],

    ['h2', 'Loops: doing something many times'],
    ['try', `for (let i = 0; i < 10; i++) {
  circfill(10 + i * 14, 72, 5, 12);   // 10 coins in a row
}`],
    ['p', 'Read it as: start <code>i</code> at 0; while <code>i</code> is less than 10, run the block, then add 1 to <code>i</code>. Loops are how you draw rows of things or check every enemy.'],

    ['h2', 'Arrays: lists of things'],
    ['code', `let scores = [120, 80, 300];
scores[0];            // 120 (counting starts at 0!)
scores.length;        // 3
scores.push(50);      // add to the end: [120, 80, 300, 50]

for (const s of scores) log(s);   // visit each one`],

    ['h2', 'Objects: things with properties'],
    ['code', `let player = { x: 20, y: 100, hp: 5, facing: "right" };
player.x += 2;        // read and change a property
log(player.hp);`],
    ['p', 'Put them together and you have the shape of most game code: <b>a list of objects</b>, updated in a loop.'],
    ['code', `let enemies = [];

function update() {
  if (rnd(1) < 0.02) enemies.push({ x: 160, y: rnd(144) });  // sometimes add one
  for (const e of enemies) e.x -= 1;                        // move them all
  enemies = enemies.filter((e) => e.x > -8);                // forget those off-screen
}

function draw() {
  cls(0);
  for (const e of enemies) rectfill(e.x, e.y, 6, 6, 8);
}`],
    ['p', '<code>filter</code> keeps only the items for which the little function returns true. <code>(e) => e.x > -8</code> is a short way of writing a function, called an <b>arrow function</b>.'],

    ['h2', 'Errors are normal'],
    ['p', 'When you make a mistake, the game stops and shows the error under the console with a line number. Click it to jump there. Read the message: it usually says exactly what\'s wrong ("x is not defined" means you used a variable you never created). Every programmer sees dozens of these a day.'],
  ]),

  lesson('b-move', 'Making things move', 'Position, velocity, acceleration, gravity and friction: motion that feels good.', [
    ['h1', 'Making things move'],
    ['p', 'Movement in games builds up in three layers. Each one makes things feel more alive.'],

    ['h2', 'Layer 1: position'],
    ['p', 'Change <code>x</code> and <code>y</code> directly when a button is held. Simple and precise: perfect for menus, puzzle cursors and top-down games.'],
    ['code', `if (btn("left")) x -= 2;
if (btn("right")) x += 2;`],

    ['h2', 'Layer 2: velocity'],
    ['p', '<b>Velocity</b> is "how much the position changes each frame". Store it in its own variables, <code>vx</code> and <code>vy</code>, and add it to the position every frame. Now things can keep moving on their own: a thrown ball, a bullet, a jump.'],
    ['code', `let x = 0, y = 70, vx = 1.5, vy = -0.5;

function update() {
  x += vx;      // 1.5 pixels right every frame
  y += vy;      // half a pixel up every frame
}`],
    ['p', 'Bouncing off a wall is just flipping the sign: <code>vx = -vx</code>.'],

    ['h2', 'Layer 3: acceleration'],
    ['p', '<b>Acceleration</b> changes the velocity a little every frame. Gravity is the classic example: it pulls the velocity downwards, so a jump rises, slows, stops and falls back in a nice curve.'],
    ['code', `const GRAVITY = 0.25;
let y = 100, vy = 0;

function update() {
  if (btnp("a") && y >= 100) vy = -5;   // jump: a sudden upward velocity
  vy += GRAVITY;                         // gravity pulls it back down
  y += vy;
  if (y > 100) { y = 100; vy = 0; }      // landed on the "ground"
}`],
    ['p', 'Here it is as a complete game you can run. Press Z to jump. Try changing <code>GRAVITY</code> to 0.1 (moon jump) or 0.5 (heavy). Tiny numbers make big differences in how a game feels.'],
    ['try', `const GRAVITY = 0.25;
let y = 100, vy = 0;

function update() {
  if (btnp("a") && y >= 100) vy = -5;
  vy += GRAVITY;
  y += vy;
  if (y > 100) { y = 100; vy = 0; }
}

function draw() {
  cls(18);
  rectfill(0, 108, 160, 36, 15);
  rectfill(76, y, 8, 8, 8);
  print("{A} TO JUMP", 62, 4, 5);
}`],

    ['h2', 'Speeding up and slowing down'],
    ['p', 'Characters that start and stop instantly feel stiff. Instead, push the velocity towards a target speed, and use <b>friction</b> to slow down when no button is held:'],
    ['code', `const ACCEL = 0.2, MAX = 2, FRICTION = 0.85;

if (btn("right")) vx = min(vx + ACCEL, MAX);
else if (btn("left")) vx = max(vx - ACCEL, -MAX);
else vx *= FRICTION;          // multiply by less than 1: slows smoothly
x += vx;`],

    ['h2', 'Moving at an angle'],
    ['p', 'To move in any direction at a set speed (towards the player, or the way a ship is facing), use an <b>angle</b>. You don\'t need to understand trigonometry to use it:'],
    ['code', `const angle = atan2(target.y - y, target.x - x);   // which way is the target?
vx = cos(angle) * SPEED;   // cos gives the "across" part of the direction
vy = sin(angle) * SPEED;   // sin gives the "down" part`],
    ['p', 'Angles here are in <b>radians</b>: a full circle is <code>PI * 2</code> (about 6.28), not 360. Curious how it works? <b>UNDER THE HOOD → Angles</b> explains it with pictures.'],

    ['h2', 'See it in the tutorials'],
    ['ul', [
      '<b>Bricklight</b>: velocity and bouncing.',
      '<b>Mossy Peaks</b>: acceleration, friction, gravity and jumps that feel great.',
      '<b>Neon Runner</b>: variable jump height, coyote time and jump buffering.',
    ]],
  ]),

  lesson('b-collide', 'Collisions', 'Do two things touch? Boxes, circles and tiles.', [
    ['h1', 'Collisions: do two things touch?'],
    ['p', 'Games are full of questions like "did the bullet hit the enemy?" and "is the player standing on the floor?". The answers come from simple geometry, using shapes much simpler than the sprites you see.'],

    ['h2', 'Boxes (the most common)'],
    ['p', 'Give each thing an invisible rectangle, a <b>hitbox</b>: its <code>x</code>, <code>y</code>, width <code>w</code> and height <code>h</code>. Two boxes overlap when they overlap <b>across</b> AND <b>down</b>:'],
    ['code', `function overlap(a, b) {
  return a.x < b.x + b.w && b.x < a.x + a.w &&
         a.y < b.y + b.h && b.y < a.y + a.h;
}

if (overlap(player, coin)) { score++; coin.taken = true; }`],
    ['p', 'This is called <b>AABB</b> collision ("axis-aligned bounding box"). It\'s fast, and good enough for almost everything.'],
    ['tip', 'Make the player\'s hitbox a little <b>smaller</b> than its sprite, and pickups a little <b>bigger</b>. Players forgive near-misses that save them, never hits that look like they shouldn\'t have counted.'],

    ['h2', 'Circles'],
    ['p', 'Two circles touch when the distance between their centers is less than their radiuses added together. Squaring both sides avoids a slow square root:'],
    ['code', `const dx = a.x - b.x, dy = a.y - b.y;
if (dx * dx + dy * dy < (a.r + b.r) ** 2) { /* touching */ }`],

    ['h2', 'Tiles'],
    ['p', 'For walls and floors drawn with the MAP tab, there\'s no list of objects to compare against. Instead, ask the map what\'s at a point:'],
    ['code', `function solid(px, py) {
  const tile = mget(flr(px / 8), flr(py / 8));   // which tile is under this pixel?
  return fget(tile, 0);                          // does its sprite have flag 0 ("solid")?
}`],
    ['p', 'Mark wall sprites with flag 0 in the SPRITES tab, and <code>solid()</code> works for any level you paint.'],

    ['h2', 'Responding: move, check, undo'],
    ['p', 'Knowing you hit a wall isn\'t enough; you have to stop. The simplest reliable method is to move on <b>one axis at a time</b>: move across, and if that put you in a wall, step back. Then move down, and do the same.'],
    ['code', `x += vx;
if (solid(x, y) || solid(x + 7, y) || solid(x, y + 7) || solid(x + 7, y + 7)) {
  x -= vx;   // undo the sideways move
  vx = 0;
}
y += vy;
if (/* same four corners */) { y -= vy; vy = 0; }`],
    ['p', 'Doing the axes separately means you know which side you hit, so you can slide along walls instead of sticking to them.'],

    ['h2', 'Built in: overlap(), solid() and move()'],
    ['p', 'Everything above is worth understanding, but you don\'t have to type it in every game. The console has all three built in:'],
    ['table', [
      ['Shortcut', 'What it does'],
      ['<code>overlap(a, b)</code>', 'true if two things touch. Each needs <code>x</code> and <code>y</code>; <code>w</code> and <code>h</code> are 8 if you leave them out.'],
      ['<code>solid(x, y)</code>', 'true if the map tile under that pixel has flag 0 ("solid") switched on.'],
      ['<code>move(obj, dx, dy)</code>', 'moves <code>obj</code> a pixel at a time and stops it right at walls, sliding along them. It tells you what it bumped.'],
    ]],
    ['code', `const hit = move(player, vx, vy);
if (hit.x) vx = 0;              // bumped a wall on the left or right
if (hit.y) vy = 0;              // landed on a floor, or bonked a ceiling
if (hit.ground) canJump = true; // standing on something

if (overlap(player, coin)) score++;`],
    ['p', 'The lesson <b>Shortcuts: less code</b> has runnable examples of each one.'],

    ['h2', 'Seeing your hitboxes'],
    ['p', 'Call <code>hitbox(x, y, w, h)</code> in <code>update()</code>, run the game, open <b>🐞 DEBUG</b> and tick <b>HITBOXES</b>. The boxes are drawn on top of the game, so you can see exactly what\'s being compared. When a collision "feels wrong", this usually shows why in seconds.'],
  ]),

  lesson('b-states', 'Game states and scenes', 'Title screens, game over, pause menus: organising a game into states.', [
    ['h1', 'Game states: title, play, game over'],
    ['p', 'A real game is more than the action: there\'s a title screen, maybe a menu, the game itself, a pause screen, a game over screen. Each needs different input and drawing. The tidy way to handle this is a <b>state</b> variable:'],
    ['code', `let state = "title";

function update() {
  if (state === "title") {
    if (btnp("a")) startGame();
  } else if (state === "play") {
    updatePlayer();
    updateEnemies();
    if (lives <= 0) state = "over";
  } else if (state === "over") {
    if (btnp("a")) state = "title";
  }
}

function draw() {
  if (state === "title") drawTitle();
  else if (state === "play") drawGame();
  else drawGameOver();
}`],
    ['p', 'The game is always in exactly one state, and each state decides when to move to another. Drawn as boxes and arrows, this is called a <b>state machine</b>:'],
    ['code', `  [title] --Z--> [play] --no lives--> [over]
     ^                                  |
     +---------------Z------------------+`],

    ['h2', 'A start function'],
    ['p', 'Put everything that resets a game in one function, like <code>startGame()</code>: score to 0, full lives, empty enemy list, player back at the start. Then "play again" is one line, and you can\'t forget to reset something.'],

    ['h2', 'Timers inside states'],
    ['p', 'Many states need a short wait: show "GET READY" for 2 seconds, ignore buttons for half a second on the game over screen so the player doesn\'t skip it by accident. Count frames:'],
    ['code', `let timer = 0;

// when entering the state:
state = "ready"; timer = 0;

// in update():
if (state === "ready") {
  timer++;
  if (timer > 120) state = "play";   // 120 frames = 2 seconds
}`],

    ['h2', 'Scenes: one object per screen'],
    ['p', 'As a game grows, the big <code>if</code> chains above get long. Retromium has a tidier way: make each screen a <b>scene</b>, an object with its own <code>init</code>, <code>update</code> and <code>draw</code>. Then <code>scene(title)</code> switches to it. Add <code>"fade"</code> for a retro fade through black:'],
    ['try', `let x = 0, timer = 0;

const title = {
  update() { if (btnp("a")) scene(playing, "fade"); },
  draw() { cls(1); print("MY GAME", 66, 50, 12); print("PRESS {A}", 66, 80, 5); },
};

const playing = {
  init() { x = 76; timer = 0; },            // runs every time this scene starts
  update() {
    if (btn("left")) x -= 1;
    if (btn("right")) x += 1;
    timer++;
    if (timer > 300) scene(gameOver, "fade");   // 300 frames = 5 seconds
  },
  draw() { cls(0); rectfill(x, 100, 8, 8, 12); print("MOVE FOR 5 SECONDS", 4, 4, 5); },
};

const gameOver = {
  update() { if (btnp("a")) scene(title, "fade"); },
  draw() { cls(22); print("THE END. {A} = AGAIN", 44, 70, 5); },
};

function init() { scene(title); }   // start on the title screen`],
    ['p', 'Each scene only worries about itself, and its <code>init</code> is the "start function" from above, run automatically every time the scene begins. You don\'t need to write a global <code>update()</code> or <code>draw()</code> at all. If you do, they run first, every frame, whichever scene is on.'],
    ['tip', 'Pick scene names that aren\'t already console functions. <code>play</code> and <code>map</code> are taken, so call them <code>playing</code> or <code>world</code>.'],

    ['h2', 'A state you get for free: talking'],
    ['p', 'Conversations are a state too: while someone is talking, the game should wait. <code>say(text)</code> does it for you. It opens a text box, types the words out, waits for the player to press A, and holds <code>update()</code> until they\'ve read it all. See <b>Shortcuts: less code</b> for an example.'],

    ['h2', 'States are everywhere'],
    ['p', 'The same idea works at every size: a whole game (title/play/over), a character (standing/running/jumping), an enemy\'s brain (patrol/chase/flee), a door (closed/opening/open). Whenever you find yourself writing lots of <code>if</code>s about what something is "doing", a state variable is usually the answer.'],
    ['p', 'See <b>Emberfall</b> for scenes with transitions, <b>Starforge</b> for a turn-based game built as phases, and <b>Burrow</b> for enemies with moods.'],
  ]),

  lesson('b-feel', 'Animation and game feel', 'Frames, timers, easing and "juice": why some games feel great.', [
    ['h1', 'Animation and game feel'],
    ['p', 'Two games can have the same rules and still feel completely different: one dull, one delightful. The difference is <b>feel</b>, built from animation and small effects. Developers call the extra effects <b>juice</b>.'],

    ['h2', 'Frame animation'],
    ['p', 'Draw a few sprites for each step of a walk cycle (say sprites 1, 2, 3, 2) and switch between them over time. <code>frame()</code> counts frames since the game started, so dividing it slows the animation down:'],
    ['code', `const WALK = [1, 2, 3, 2];
const n = moving ? WALK[flr(frame() / 8) % WALK.length] : 1;   // a new picture every 8 frames
spr(n, x, y, { flipX: facingLeft });`],
    ['p', '<code>%</code> is the <b>remainder</b>: <code>10 % 4</code> is 2. It makes numbers wrap around, which is exactly what looping animations need.'],
    ['p', 'That line is so common that the console has a shortcut for it, <code>anim(list, speed)</code>. It picks the right item from the list for this moment:'],
    ['code', `spr(moving ? anim([1, 2, 3, 2], 8) : 1, x, y, { flipX: facingLeft });`],
    ['p', 'To start an animation from its first picture, such as a one-time explosion, give it the frame it began on: <code>boomAt = frame()</code> when it happens, then <code>anim([20, 21, 22], 5, boomAt)</code>.'],

    ['h2', 'Smooth motion with lerp'],
    ['p', '<code>lerp(a, b, k)</code> gives the value a fraction <code>k</code> of the way from <code>a</code> to <code>b</code>. Moving a fraction of the remaining distance every frame gives a smooth ease-out: fast at first, gently settling.'],
    ['code', `camX = lerp(camX, player.x - 76, 0.1);   // the camera glides after the player`],

    ['h2', 'Juice: small things that add a lot'],
    ['table', [
      ['Effect', 'How'],
      ['<b>Screen shake</b> on hits', '<code>shake(3)</code> rattles the screen for a moment'],
      ['<b>Hit flash</b>', 'Draw the sprite in white (<code>pal</code> option) for 2-3 frames'],
      ['<b>Particles</b>', '<code>burst(x, y, 12)</code> throws out a puff of sparks'],
      ['<b>Slide, don\'t pop</b>', '<code>tween(menu, { y: 40 }, 20)</code> glides things into place'],
      ['<b>Squash and stretch</b>', 'Draw a landing character wider and shorter for a moment'],
      ['<b>Hit pause</b>', 'Skip <code>update()</code> for 3-4 frames on a big hit: it feels powerful'],
      ['<b>Sound</b>', 'Every action gets a sound: <code>sfx(n)</code>'],
      ['<b>Invincibility blink</b>', 'After being hurt, draw only on every other few frames'],
    ]],
    ['p', 'Three helpers do the most common juice in one line each. Press the arrows to slide the box, Z for a boom:'],
    ['try', `const box = { x: 20, y: 60 };

function update() {
  if (btnp("right")) tween(box, { x: 124 }, 30, "back");    // slide right, overshoot a little
  if (btnp("left")) tween(box, { x: 20 }, 30, "bounce");    // slide back and bounce
  if (btnp("a")) {
    burst(box.x + 8, box.y + 8, [12, 11, 5], 20);           // 20 sparks: yellow, then orange, then white
    shake(3);
  }
}

function draw() {
  cls(0);
  rectfill(box.x, box.y, 16, 16, 8);
  print("{DPAD}: SLIDE  {A}: BOOM", 4, 4, 5);
}`],
    ['p', '<code>tween(thing, { x: 124 }, 30, "back")</code> means: over 30 frames, change <code>thing.x</code> to 124. The last word is the <b>ease</b>, the way it moves:'],
    ['table', [
      ['Ease', 'Feels like'],
      ['<code>"out"</code>', 'Fast, then gently stops. The default, and right most of the time.'],
      ['<code>"in"</code>', 'Starts slow, speeds up. Good for things leaving the screen.'],
      ['<code>"back"</code>', 'Goes a little too far, then settles. Lively menus and pop-ups.'],
      ['<code>"bounce"</code>', 'Lands like a dropped ball.'],
      ['<code>"elastic"</code>', 'Wobbles like a spring.'],
      ['<code>"linear"</code>', 'The same speed the whole way: robotic.'],
    ]],
    ['p', 'Want to know how <code>burst</code> works inside? It\'s just a list of dots. Each one has a position, a velocity and a life that counts down; every frame they move and the dead ones are removed. You could write it yourself:'],
    ['code', `for (let i = 0; i < 12; i++) {
  parts.push({ x, y, vx: rnd(2) - 1, vy: rnd(2) - 1, life: 20 });
}
// update: move each one, count down its life, remove dead ones
// draw:   pset(p.x, p.y, 12) for each`],
    ['tip', 'Add juice <b>after</b> the game works. A dull game with good rules can be made fun; a juicy game with broken rules can\'t.'],

    ['h2', 'Forgiveness'],
    ['p', 'Part of good feel is invisible: the game quietly helps. Slightly small hitboxes on the player, a jump that still works a few frames after running off a ledge ("coyote time"), a jump press remembered just before landing ("buffering"). Players never notice these, but they notice immediately when they\'re missing. See <b>Mossy Peaks</b> and <b>Neon Runner</b>.'],
  ]),

  lesson('b-shortcuts', 'Shortcuts: less code', 'Built-in helpers for the things every game needs: walls, touching, animation, talking and two players.', [
    ['h1', 'Shortcuts: less code, more game'],
    ['p', 'Some jobs come up in almost every game: stop at walls, notice when two things touch, flip through animation frames, show a line of dialog. They\'re fiddly to write, so the console has them built in. Each one is a single line in your game.'],
    ['table', [
      ['Shortcut', 'What it does'],
      ['<code>move(obj, dx, dy)</code>', 'Move something, stopping right at walls'],
      ['<code>solid(x, y)</code>', 'Is there a wall at this pixel?'],
      ['<code>overlap(a, b)</code>', 'Are these two things touching?'],
      ['<code>anim(list, speed)</code>', 'Which animation frame to show right now'],
      ['<code>say(text, who)</code>', 'A text box that types out, like in an RPG'],
      ['<code>talking()</code>', 'Is a text box open?'],
      ['<code>btn(b, 2)</code>', 'Player 2\'s buttons'],
    ]],
    ['tip', 'Want to know how one works inside? <b>Collisions</b> and <b>Animation and game feel</b> build the same things by hand.'],

    ['h2', 'Things: an object with x and y'],
    ['p', 'The collision shortcuts work on <b>things</b>: objects with an <code>x</code> and <code>y</code> (the top-left corner). They\'re 8×8 pixels, the size of a sprite, unless you give them a <code>w</code> (width) and <code>h</code> (height):'],
    ['code', `let hero = { x: 20, y: 40 };                 // 8 by 8
let bullet = { x: 0, y: 0, w: 2, h: 4 };    // a thin 2 by 4 box`],

    ['h2', 'move(): walls that stop you'],
    ['p', '<code>move(thing, dx, dy)</code> moves a thing <code>dx</code> pixels across and <code>dy</code> down, one pixel at a time. When the next pixel would put it inside a wall, it stops there. A wall is any GROUND tile on the map whose sprite has <b>flag 0</b> switched on in the SPRITES tab.'],
    ['p', 'It hands back what happened, so you can react:'],
    ['table', [
      ['Answer', 'true when…'],
      ['<code>hit.x</code>', 'it bumped something moving left or right'],
      ['<code>hit.y</code>', 'it bumped something moving up or down (a floor or a ceiling)'],
      ['<code>hit.ground</code>', 'it is standing on something'],
    ]],
    ['p', 'Here\'s a whole platformer hero in a few lines. Arrows walk, Z jumps. The example builds its own floor and wall, so it works with any cart:'],
    ['try', `let p;

function init() {
  p = { x: 20, y: 20, vy: 0 };              // 8 by 8
  fset(255, 0, true);                              // sprite 255 is a wall (flag 0)
  for (let x = 0; x < 20; x++) mset(x, 16, 255);   // a floor
  for (let y = 12; y < 16; y++) mset(12, y, 255);  // a wall to jump over
  for (let y = 0; y < 16; y++) { mset(0, y, 255); mset(19, y, 255); }   // and the sides
}

function update() {
  let dx = 0;
  if (btn("left")) dx = -1.5;
  if (btn("right")) dx = 1.5;
  p.vy = min(p.vy + 0.3, 4);                // gravity
  const hit = move(p, dx, p.vy);
  if (hit.y) p.vy = 0;                      // landed, or bonked your head
  if (hit.ground && btnp("a")) p.vy = -5;   // jump, but only from the ground
}

function draw() {
  cls(0);
  for (let ty = 0; ty < 18; ty++)           // draw a gray block on every wall tile
    for (let tx = 0; tx < 20; tx++)
      if (solid(tx * 8, ty * 8)) rectfill(tx * 8, ty * 8, 8, 8, 3);
  rectfill(p.x, p.y, 8, 8, 8);
}`],
    ['p', 'For a top-down game, leave out gravity and give <code>move()</code> both directions: <code>move(p, dx, dy)</code>. Because it moves across first and then down, you slide along walls instead of sticking to them.'],
    ['tip', 'Want the hero to fit through gaps more easily? Make its box a little thinner than the sprite: <code>{ x, y, w: 6, h: 8 }</code>, then draw the sprite 1 pixel to the left: <code>spr(1, p.x - 1, p.y)</code>.'],

    ['h2', 'solid(): is there a wall here?'],
    ['p', '<code>solid(x, y)</code> takes a <b>pixel</b> position (not a tile) and says whether a wall is there. Use it for things <code>move()</code> doesn\'t do, like turning an enemy around at a wall, or checking the ground in front of it before it walks off a ledge:'],
    ['code', `if (solid(e.x + 8, e.y) || !solid(e.x + 8, e.y + 8)) e.dir = -e.dir;   // wall ahead, or no floor ahead: turn`],

    ['h2', 'overlap(): are they touching?'],
    ['p', '<code>overlap(a, b)</code> is true when two things touch. Use it for coins, enemies, bullets, doors: anything that isn\'t a wall. Arrows move, and you collect the coins:'],
    ['try', `let p = { x: 76, y: 110 };
let coins = [];
let score = 0;

function init() {
  for (let i = 0; i < 5; i++) coins.push({ x: 14 + i * 30, y: 40, w: 5, h: 5 });
}

function update() {
  if (btn("left")) p.x -= 2;
  if (btn("right")) p.x += 2;
  if (btn("up")) p.y -= 2;
  if (btn("down")) p.y += 2;
  for (const c of coins) {
    if (!c.got && overlap(p, c)) {
      c.got = true;
      score++;
      sound(0, "C6", 0.1);
    }
  }
}

function draw() {
  cls(0);
  for (const c of coins) if (!c.got) rectfill(c.x, c.y, c.w, c.h, 12);   // yellow
  rectfill(p.x, p.y, 8, 8, 8);
  print("SCORE " + score, 4, 4, 5);
}`],

    ['h2', 'anim(): flip-book animation'],
    ['p', '<code>anim(list, speed)</code> picks an item from a list, moving on to the next one every <code>speed</code> frames and going back to the start at the end. Give it sprite numbers and you have a walk cycle:'],
    ['code', `spr(anim([1, 2, 3, 2], 8), x, y);   // sprites 1, 2, 3, 2, 1, 2… a new one every 8 frames`],
    ['p', 'It works on any list, not just sprites. Here it flashes colors and pulses a size:'],
    ['try', `function draw() {
  cls(0);
  const color = anim([8, 11, 12, 11], 10);    // a new color every 10 frames
  const size = anim([10, 12, 14, 12], 6);   // and a new size every 6
  circfill(80, 72, size, color);
  print("ANIM!", 70, 100, anim([5, 0], 20)); // blinking text
}`],
    ['p', 'Smaller speed = faster. Something that should play once from the start, like an explosion, takes a third number: the frame it began. Set <code>boomAt = frame()</code> when it happens, then draw <code>anim([20, 21, 22], 5, boomAt)</code>.'],

    ['h2', 'say(): talking'],
    ['p', '<code>say(text, who)</code> opens a text box and types the words out letter by letter, with a little blip. Pressing <b>Z</b> (A) shows the whole thing; pressing it again moves on. Long text is split into pages for you, and several <code>say()</code>s wait in line, one after another.'],
    ['p', 'While the box is open the game <b>holds still</b>: the console stops calling <code>update()</code> until everything has been read. <code>draw()</code> keeps going, so the world stays on screen behind the box. Press Z near the owl:'],
    ['try', `let p = { x: 20, y: 70 };
let owl = { x: 120, y: 70 };

function update() {
  if (btn("left")) p.x -= 1;
  if (btn("right")) p.x += 1;
  const near = abs(p.x - owl.x) < 20;
  if (near && btnp("a")) {
    say("Hoo! It is dangerous to go into the forest at night.", "Owl");
    say("Take this lantern. And watch out for the slimes!", "Owl");
  }
}

function draw() {
  cls(1);
  rectfill(owl.x, owl.y, 8, 8, 10);
  rectfill(p.x, p.y, 8, 8, 8);
  if (!talking()) print("WALK TO THE OWL, PRESS {A}", 30, 20, 5);
}`],
    ['table', [
      ['Option', 'What it does'],
      ['<code>say("Hi!", "Owl")</code>', 'puts the speaker\'s name on a tab above the box'],
      ['<code>say("Hi!", { top: true })</code>', 'puts the box at the top of the screen instead'],
      ['<code>say("Hi!", { speed: 3 })</code>', 'types 3 letters a frame (1 is normal, 0.5 is slow and dramatic)'],
      ['<code>say("Hi!", { sound: false })</code>', 'types quietly'],
    ]],
    ['p', '<code>talking()</code> is true while a box is open. Use it in <code>draw()</code> to hide things that would get in the way, like the score or a hint.'],
    ['tip', 'Put a <code>\\n</code> in the text to start a new line.'],

    ['h2', '{A} in text: prompts that match the controller'],
    ['p', 'Write a button in curly brackets inside any text, and the console shows it the way the player is playing. On the keyboard <code>"PRESS {A}"</code> says <b>PRESS Z</b>; pick up a gamepad (or tap the on-screen buttons) and it shows a little <b>A button</b> instead. It switches by itself, whenever the player changes.'],
    ['table', [
      ['Write', 'Keyboard shows', 'Gamepad shows'],
      ['<code>{A}</code>', 'Z', 'an A button'],
      ['<code>{B}</code>', 'X', 'a B button'],
      ['<code>{DPAD}</code>', 'ARROWS', 'a d-pad'],
      ['<code>{START}</code>', 'ENTER', 'START'],
      ['<code>{SELECT}</code>', 'SHIFT', 'SELECT'],
    ]],
    ['try', `function draw() {
  cls(1);
  print("PRESS {A} TO JUMP", 4, 40, 5);
  print("{B}: RUN   {DPAD}: MOVE", 4, 56, 12);
  print("{START}: PAUSE", 4, 72, 3);
  // Plug in a gamepad (or tap the A and B buttons under the screen) and press a button.
  // Then press a key. The prompts change to match.
}`],
    ['tip', 'It works in <code>print()</code>, <code>say()</code> and <code>textw()</code>, so centered text stays centered. Every game in LEARN uses it.'],

    ['h2', 'btn(b, 2): two players'],
    ['p', 'Two people can share one keyboard. Add a <b>2</b> to read player 2\'s buttons: <code>btn("left", 2)</code>, <code>btnp("a", 2)</code>. Plain <code>btn("left")</code> is still player 1.'],
    ['table', [
      ['Button', 'Player 1', 'Player 2'],
      ['move', 'arrow keys', 'W A S D'],
      ['A', 'Z', 'Q'],
      ['B', 'X', 'E'],
      ['start', 'Enter', '1'],
      ['select', 'Shift', '2'],
    ]],
    ['p', 'Gamepads work too: the first one plugged in is player 1, the second is player 2. In this game of tag, red chases blue:'],
    ['try', `let red = { x: 30, y: 70 }, blue = { x: 120, y: 70 };
let tags = 0;

// one function moves either player: n is 1 or 2
function steer(p, n) {
  if (btn("left", n)) p.x -= 1.5;
  if (btn("right", n)) p.x += 1.5;
  if (btn("up", n)) p.y -= 1.5;
  if (btn("down", n)) p.y += 1.5;
  p.x = clamp(p.x, 0, W - 8);   // stay on screen
  p.y = clamp(p.y, 0, H - 8);
}

function update() {
  steer(red, 1);    // arrow keys
  steer(blue, 2);   // W A S D
  if (overlap(red, blue)) {
    tags++;
    blue.x = rnd(140); blue.y = rnd(120);
    shake(3);
  }
}

function draw() {
  cls(0);
  rectfill(red.x, red.y, 8, 8, 8);
  rectfill(blue.x, blue.y, 8, 8, 20);
  print("TAGS " + tags, 4, 4, 5);
}`],
    ['tip', 'Click the game screen first so it gets the keys. When it isn\'t listening, it shows <b>CLICK TO PLAY</b>, so you can type in the editor without moving anyone.'],

    ['h2', 'See them in the templates'],
    ['p', '<b>FILE → New game…</b> starts you from a template that already uses these: the platformer uses <code>move()</code>, the adventure uses <code>move()</code>, <code>overlap()</code> and <code>anim()</code>, and the shooter uses <code>overlap()</code> for every hit.'],
  ]),

  lesson('b-editors', 'The editors: sprites, map, music, SFX', 'A tour of every tab and how it connects to your code.', [
    ['h1', 'The editors'],
    ['p', 'Retromium has a tool for each kind of thing a game needs. Everything you make is saved in the cart together with the code.'],

    ['h2', 'SPRITES'],
    ['ul', [
      'The sheet holds <b>256 sprites</b> of 8×8 pixels. Click one to edit it. Draw with left click, erase with right click.',
      '<b>SIZE</b> switches between editing one sprite, a 2×2 block (16×16) or a 4×4 block (32×32) as a single picture. Draw a block with <code>spr(n, x, y, { w: 2, h: 2 })</code>.',
      'The buttons come in groups. <b>DRAW</b>: PEN, LINE, BOX, FILL. <b>CHANGE</b>: MIRROR, UPSIDE DOWN, TURN. <b>MOVE</b>: arrows that nudge the whole picture. <b>EDIT</b>: UNDO, COPY, PASTE, CLEAR.',
      'Each pixel stores a <b>slot</b> 0-3, not a color. Slot 0 is see-through. The sprite\'s <b>palette</b> (P0-P7) decides which of the 32 colors slots 1-3 become. Change a palette and every sprite using it changes. That\'s how one drawing can be a red enemy and a blue enemy.',
      '<b>FLAGS</b> (click to unfold): 8 on/off switches per sprite. They mean whatever you decide: flag 0 = "solid", flag 1 = "coin"... Your code reads them with <code>fget(n, flag)</code>.',
      '<b>ANIMATION PREVIEW</b> (click to unfold) plays the open sprite and the next ones on the sheet as a loop, so you can check a walk cycle before writing any code.',
    ]],

    ['h2', 'MAP'],
    ['ul', [
      'A 128×64 grid of tiles. Each tile is just a sprite number. Pick a tile on the right, paint on the left.',
      'Drag across several sprites in the sheet to paint a multi-tile <b>stamp</b>.',
      'Tools: PEN, RECT (fill an area), FILL (flood a connected region), SELECT (then COPY or CUT to make a stamp, or DEL to erase).',
      '<b>FLAGS</b> shows each tile\'s flags as colored stripes, which is handy for checking your walls really are solid. <b>SCREENS</b> shows where each 20×18-tile screen begins.',
      'The map has two <b>LAYERS</b>. <b>GROUND</b> is everything behind the player: floors, walls, grass. <b>TOP</b> is for things in front: treetops, roofs, the top of an archway. Switch with the LAYER buttons; the other layer fades so you can see which one you\'re painting.',
      'In code: <code>map()</code> draws the ground and <code>maptop()</code> draws the top layer. Draw in this order: <code>map()</code>, then your sprites, then <code>maptop()</code>, and the player walks <i>behind</i> the trees.',
      '<code>mget(x, y)</code> reads a tile, <code>mset(x, y, n)</code> changes one while the game runs (e.g. removing a coin). Add <code>"top"</code> to either for the top layer: <code>mget(x, y, "top")</code>.',
    ]],

    ['h2', 'MUSIC'],
    ['p', 'Laid out like the music apps professionals use (a <b>DAW</b>, "digital audio workstation"). Along the top is the <b>transport</b>: play, stop, cycle and tempo. Below it, the <b>arrangement</b> has one lane per track (the 4 sound channels), with <b>regions</b> laid out from left to right; the song plays them in order. Click a region and its notes open in the <b>piano roll</b>: pitch up the side, time across. Click to add a note, drag to move or stretch it, right-click to delete it. The <b>velocity</b> lane underneath sets how loud each note is. You can also type notes like a piano (Z S X D C... for the lower octave).'],
    ['p', 'Each region is a <b>pattern</b> (2 bars for all 4 tracks). Regions with the same number are <b>linked</b>: change one and every copy changes, which is handy for a chorus that repeats. Use COPY when you want a variation instead. Prefer the old-school grid? Switch to TRACKER. In code, <code>music(0)</code> plays song 0 and <code>music()</code> stops.'],

    ['h2', 'SFX'],
    ['p', 'Sound effects, drawn rather than composed. Each effect is up to 32 <b>steps</b>; drag on PITCH to draw the tune and on VOLUME to shape the loudness. Pick a sound (pulse waves sound bright and buzzy, NOISE is for hits and explosions) and a SPEED. The PRESETS buttons give you a starting point: try LASER, then drag the pitch line to make it your own.'],
    ['code', `sfx(0);   // play effect 0 from the SFX tab`],
    ['tip', 'Recipes: falling pitch = laser or "hurt"; rising pitch = jump or power-up; two quick high notes = coin; noise fading out = explosion; noise very short = footstep or hit.'],

    ['h2', 'Undo, redo and HISTORY'],
    ['p', 'Made a mistake? In any tab, <b>Ctrl+Z</b> (Cmd+Z on a Mac) undoes that tab\'s last change, and <b>Ctrl+Shift+Z</b> brings it back. Each tab keeps its own: undoing in SPRITES never touches your code. One brush stroke, one dragged note or one burst of typing counts as one change.'],
    ['p', 'The <b>HISTORY</b> button at the top lists every change you\'ve made to the game, in every tab, newest first: <i>Sprite 12</i>, <i>Map: 40 tiles</i>, <i>Code: lines 8-10</i>. Click one to put the game back the way it was right after it. Nothing is lost: the changes you went back over stay in the list, faded, so you can click forward again.'],
    ['tip', 'Trying something risky, like redrawing the whole map? Just do it. If you don\'t like it, open HISTORY and click the change before it. (History lasts until you close the page or open another game. To keep a version for good, use MY GAMES → COPY.)'],

    ['h2', 'The handheld\'s screen'],
    ['p', 'In <b>⚙ SETTINGS</b>, SCREEN FILTER makes the console look like a CRT TV (scanlines), a handheld LCD (with ghosting, where moving things leave a faint trail) or an old pea-green 4-shade screen. It only changes how things look, not your game.'],
  ]),

  lesson('b-sound', 'Sound and music', 'Channels, sound effects vs music, and making things sound right.', [
    ['h1', 'Sound and music'],
    ['p', 'Sound is half of how a game feels. A jump without a sound feels weak; the same jump with a rising "boing" feels springy.'],

    ['h2', 'Four channels'],
    ['p', 'Like real handhelds, Retromium\'s sound chip has <b>4 channels</b>, and each can play one sound at a time:'],
    ['table', [
      ['Channel', 'Sound', 'Good for'],
      ['0, 1', 'Pulse wave', 'melodies, beeps, lasers, coins'],
      ['2', 'Wave (any shape you draw)', 'bass lines, soft tones'],
      ['3', 'Noise', 'drums, explosions, footsteps, hits'],
    ]],
    ['p', 'When a sound effect plays on a channel, the music on that channel goes quiet until it finishes. This is how old games mixed effects and music on so few channels, and why their soundtracks often leave one channel mostly free.'],

    ['h2', 'Three ways to make sound'],
    ['code', `sfx(2);                               // play effect 2 from the SFX tab
music(0);                             // play song 0 from the MUSIC tab (music() stops it)
sound(0, "C5", 0.1, 0.5);             // one note right now: channel, note, seconds, volume`],
    ['p', 'Most games use <code>sfx</code> for effects and <code>music</code> for the soundtrack. <code>sound()</code> is handy for quick experiments and for sounds that change, like an engine whose pitch follows your speed (see Kart Kid). Notes can be names (<code>"C5"</code>, <code>"F#3"</code>) or numbers (60 = middle C, +12 per octave).'],

    ['h2', 'Tips'],
    ['ul', [
      'Short is good. Most effects should be well under half a second.',
      'Give the most important actions the most noticeable sounds: getting hurt must be unmistakable.',
      'Vary sounds that repeat a lot (footsteps, shots), or they get annoying.',
      'Keep the music quieter than the effects, so the effects carry information.',
      'Silence is a tool: stopping the music when the player dies makes the moment land.',
    ]],
    ['p', 'See <b>Rhythm Ranger</b> for music generated by code, perfectly in sync with the game.'],
  ]),

  lesson('b-random', 'Randomness', 'rnd(), fair dice, weighted choices and procedural levels.', [
    ['h1', 'Randomness'],
    ['p', 'A little unpredictability keeps a game fresh: where enemies appear, what an item drop is, the layout of a level.'],
    ['code', `rnd(10)      // a random decimal from 0 up to (not including) 10, e.g. 3.7215
rndi(6)      // a random whole number 0, 1, 2, 3, 4 or 5
rndi(6) + 1  // a dice roll: 1-6
rnd(1) < 0.25          // true 25% of the time
list[rndi(list.length)] // a random item from a list`],

    ['h2', 'Weighted choices'],
    ['p', 'Sometimes options shouldn\'t be equally likely: common enemies more than rare ones. Give each a weight and roll against the total:'],
    ['code', `const DROPS = [{ item: "coin", w: 70 }, { item: "heart", w: 25 }, { item: "star", w: 5 }];
let roll = rnd(100);                // weights add up to 100
for (const d of DROPS) {
  roll -= d.w;
  if (roll < 0) return d.item;      // 70% coin, 25% heart, 5% star
}`],

    ['h2', 'Fair randomness'],
    ['p', 'Truly random can feel unfair: three bad rolls in a row happen more often than people expect. Two common fixes:'],
    ['ul', [
      '<b>The bag</b>: put every option in a list, shuffle it, deal them out, refill when empty. Every option comes up once per bag (used in Tetrabyte).',
      '<b>Guarantees</b>: track how long since something good happened and force it after a while.',
    ]],

    ['h2', 'Procedural generation'],
    ['p', 'Using rules plus randomness to <i>make content</i> (levels, maps, items) is called procedural generation. Start simple: hand-design small chunks and pick them at random, adjusting for difficulty. Always make sure every generated level can actually be finished. See <b>Neon Runner</b>, <b>Burrow</b> and <b>Starforge</b>.'],
    ['tip', 'For things that should look random but stay the same every frame (stars, window lights, grass specks), use a formula of the position instead of <code>rnd()</code>, such as <code>(x * 7 + y * 13) % 5</code>. Otherwise they flicker.'],
  ]),

  lesson('b-debug', 'Debugging', 'Finding and fixing bugs: errors, log, watch, hitboxes, pause and step.', [
    ['h1', 'Debugging: finding what went wrong'],
    ['p', 'A <b>bug</b> is when the game does something you didn\'t mean. All programmers spend lots of time debugging. The skill is less about being clever and more about <b>looking at what is actually happening</b> instead of guessing.'],

    ['h2', 'Change it while it runs'],
    ['p', 'With <b>⚡ LIVE</b> on (the button next to RUN), you can edit while the game is running. Redraw a sprite, paint the map or change a number in the code, and the running game updates a moment later. The game <b>keeps going</b>: the player stays where they are and the score stays the same. That makes it quick to tune things like jump height while you play.'],
    ['ul', [
      'Variables you didn\'t touch keep their current values. Change a <code>let x = 10</code> to <code>let x = 20</code> and x becomes 20.',
      '<code>const</code> values (like <code>SPEED</code>) always use the new number.',
      '<code>init()</code> doesn\'t run again. If your change needs a fresh start (a new list set up in <code>init()</code>), press <b>RUN</b>.',
      'Half-typed code doesn\'t break anything: the game keeps the old code until yours makes sense again.',
    ]],

    ['h2', 'When the game crashes'],
    ['p', 'The screen shows CART CRASHED and the panel under the console shows the error and line. Click it to jump to that line in the code. Common messages:'],
    ['table', [
      ['Message', 'Usually means'],
      ['<code>x is not defined</code>', 'A typo in a name, or you forgot <code>let x</code>'],
      ['<code>Cannot read properties of undefined</code>', 'Something you expected (like <code>enemies[5]</code>) doesn\'t exist'],
      ['<code>x is not a function</code>', 'A typo in a function name, or calling a number'],
      ['<code>Unexpected token</code>', 'A missing bracket <code>)</code> <code>}</code> or comma somewhere above'],
    ]],

    ['h2', 'Print things: log()'],
    ['code', `log("jumped! vy =", p.vy);`],
    ['p', 'Shows up in the panel under the console. Simple and very effective: put one where you think the problem is and see if it runs, and with what values.'],

    ['h2', 'The DEBUG panel'],
    ['p', 'Press <b>🐞 DEBUG</b> under the console. While your game runs, it shows:'],
    ['ul', [
      '<b>FPS</b> (frames drawn per second, should be 60) and how many milliseconds <code>update()</code> and <code>draw()</code> take. A frame has 16.7 ms in total, so numbers in red mean you\'re using a lot.',
      '<b>Watched values</b>: call <code>watch("name", value)</code> in <code>update()</code> and it\'s listed live, every frame. Much tidier than <code>log()</code> for things that change constantly.',
      '<b>HITBOXES</b>: draws every box you report with <code>hitbox(x, y, w, h)</code>.',
      '<b>PAUSE</b> (F6) freezes the game, and <b>STEP</b> (F7) runs exactly one frame. Step through a jump or a collision and watch the numbers change one frame at a time.',
    ]],
    ['code', `function update() {
  ...
  watch("player", { x: p.x, y: p.y });
  watch("onGround", p.onGround);
  hitbox(p.x, p.y, 8, 8);
}`],

    ['h2', 'A method that always works'],
    ['ul', [
      '<b>Make it happen again.</b> Find the steps that cause the bug every time.',
      '<b>Say what you expected</b> and what happened instead, out loud or in a comment.',
      '<b>Look, don\'t guess.</b> Watch the values involved. Where does a number first go wrong?',
      '<b>Change one thing</b> at a time, then test again.',
      '<b>Undo freely.</b> Ctrl/Cmd+Z in any tab, or open <b>HISTORY</b> to go back to before the bug appeared. Make a copy in MY GAMES before big changes.',
    ]],
    ['tip', 'Explaining the problem to someone else, or even to a rubber duck on your desk, often makes the answer pop out. Programmers really do this: it\'s called "rubber duck debugging".'],
  ]),

  lesson('b-save', 'Saving and sharing', 'High scores with save/load, cartridge pictures, and publishing your game.', [
    ['h1', 'Saving and sharing'],

    ['h2', 'Saving inside your game'],
    ['p', 'Games can remember things between plays (a high score, unlocked levels, settings) with two functions:'],
    ['code', `best = load("best", 0);        // read it, or 0 if nothing was saved yet

if (score > best) {
  best = score;
  save("best", best);           // kept even after closing the browser
}`],
    ['ul', [
      'You can save numbers, text, true/false, lists and objects: <code>save("progress", { level: 3, coins: 40 })</code>.',
      'Each cart has its own save slot, named after the cart (the CART box at the top).',
      '<code>save("best", null)</code> forgets a value.',
      'Save at sensible moments (end of a level, game over), not every frame.',
    ]],

    ['h2', 'Saving your cart (your work)'],
    ['ul', [
      'Your game <b>saves itself</b> as you work, and goes in <b>MY GAMES</b> (the button at the top). Every game you make waits there with a picture of it: click one to carry on. Nothing is lost when you switch.',
      '<b>FILE → Download backup</b> downloads a <code>.rcart.json</code> file: a backup you can keep or send to someone who has Retromium.',
      '<b>FILE → More formats → Save as cartridge picture</b> downloads a PNG that looks like a game cartridge, with a picture of your game on the label. The whole game is hidden inside the image file! Open it with FILE → Open backup, or just drag it onto the page.',
    ]],
    ['tip', 'How can a picture hold a game? A PNG file is made of labelled chunks, and image viewers skip chunks they don\'t recognise. Retromium adds one more chunk containing your compressed cart. Some websites strip extra chunks when you upload, so share the file itself.'],

    ['h2', 'Sharing your game with anyone'],
    ['p', '<b>PUBLISH</b> downloads a single <code>.html</code> file with the console and your game built in, and no editors. Anyone can double-click it to play in their browser, offline, on any computer. You can upload it to game sites like itch.io as an HTML game.'],
  ]),

  lesson('b-design', 'Designing your first game', 'Start tiny, find the fun, finish it. A practical plan.', [
    ['h1', 'Designing your first game'],
    ['p', 'The hardest part of making games isn\'t code: it\'s choosing what to make and actually finishing it. Here\'s a plan that works.'],

    ['h2', '1. Start smaller than you think'],
    ['p', 'Your first game should be something you could explain in one sentence and build in a weekend. "Catch the falling fruit, avoid the bombs." "Dodge asteroids for as long as you can." Big ideas (an RPG with a story!) are great for later, once you\'ve finished a few small ones.'],
    ['tip', 'You don\'t have to start from nothing. <b>FILE → New game</b> offers small games that already work: a platformer, an adventure, a space shooter and a catching game. Pick the closest one to your idea, play it, then change it piece by piece until it\'s yours.'],

    ['h2', '2. Find the core loop'],
    ['p', 'The <b>core loop</b> is what the player does over and over: <i>jump, land, jump</i>; <i>aim, shoot, dodge</i>; <i>move, match, clear</i>. Build only that first, with rectangles and no art, and play it. Is it at least a little fun? Fiddle with the numbers (speed, gravity, timing) until it is. If it isn\'t fun as rectangles, art won\'t save it.'],

    ['h2', '3. Add a goal and a challenge'],
    ['ul', [
      '<b>Goal</b>: what is the player trying to do? Reach the exit, collect 10 gems, survive 60 seconds, beat a score.',
      '<b>Challenge</b>: what makes that hard? Enemies, a timer, limited moves, getting faster.',
      '<b>Feedback</b>: how does the player know how they\'re doing? Score, lives, sounds, effects.',
    ]],

    ['h2', '4. Make a list, in order'],
    ['code', `1. square moves with arrows            <- playable!
2. fruit falls from the top; catching it adds 1 to score
3. bombs fall too; catching one = game over
4. title screen and game over screen, press Z to restart
5. speed up over time
6. sprites for the player, fruit, bombs
7. sounds: catch, explode, game over
8. high score with save()/load()
9. juice: particles, screen shake
10. PUBLISH and send it to a friend`],
    ['p', 'Each step leaves you with a working game. If you run out of time at step 6, you still have a finished game. Ideas that come up along the way go on a "maybe later" list, not into the current step.'],

    ['h2', '5. Playtest'],
    ['p', 'Watch someone else play without helping them. Where do they get confused? Where do they smile? Where do they get bored? You\'ll learn more in five minutes than in an hour of guessing.'],

    ['h2', 'Borrow freely (ideas, not art)'],
    ['p', 'Every game builds on ideas from older ones: the tutorial games here are classic genres. Copy <b>mechanics</b> you like, then twist one thing: what if the platformer\'s gravity flipped? What if the shooter was in slow motion? Make the art, names and music your own.'],

    ['h2', 'Ideas for a first game'],
    ['ul', [
      'Catch-the-falling-things with a twist (a rhythm, a growing basket, colors to match).',
      'A one-screen maze where the walls move every few seconds.',
      'A dodging game where you control two characters at once.',
      'A tiny platformer with three hand-made levels.',
      'A "find the difference" or memory game with sprites.',
    ]],
  ]),

  lesson('b-glossary', 'Glossary', 'Game development words, explained simply.', [
    ['h1', 'Glossary'],
    ['p', 'Words you\'ll see in the lessons, in code comments and around the game-making world.'],
    ['table', [
      ['Word', 'Meaning'],
      ['<b>AABB</b>', 'Axis-aligned bounding box: an upright rectangle used for simple collision checks.'],
      ['<b>A* (A star)</b>', 'A pathfinding method that finds the shortest route through a grid or maze (see Burrow).'],
      ['<b>Array</b>', 'A list of values: <code>[1, 2, 3]</code>. Counting starts at 0.'],
      ['<b>Bitmask</b>', 'A number used as a set of on/off switches, one per bit. Sprite flags are one.'],
      ['<b>Camera</b>', 'Which part of a bigger world the screen shows. <code>camera(x, y)</code>.'],
      ['<b>Cart</b>', 'A Retromium game: code, sprites, map, sound and music in one file.'],
      ['<b>Chunk</b>', 'A hand-made piece of level that is placed during procedural generation.'],
      ['<b>Collision</b>', 'Two things touching or overlapping.'],
      ['<b>Coyote time</b>', 'A few frames after leaving a ledge when jumping still works.'],
      ['<b>Delta / velocity</b>', 'How much something changes each frame (<code>vx</code>, <code>vy</code>).'],
      ['<b>Easing</b>', 'Changing a value smoothly (slow-fast-slow) instead of at a constant rate.'],
      ['<b>Flag</b>', 'An on/off property of a sprite, read with <code>fget</code>.'],
      ['<b>Frame</b>', 'One picture of the game. Retromium runs 60 per second.'],
      ['<b>FPS</b>', 'Frames per second.'],
      ['<b>Game loop</b>', 'Input → update → draw, repeated every frame.'],
      ['<b>Hitbox</b>', 'The invisible shape used for collisions.'],
      ['<b>HUD</b>', 'Heads-up display: score, lives, health bars drawn on top of the game.'],
      ['<b>Juice</b>', 'Extra feedback (shake, particles, sound) that makes actions feel good.'],
      ['<b>Layer</b>', 'One of the map\'s two sheets of tiles: GROUND behind the player, TOP in front.'],
      ['<b>Lerp</b>', 'Linear interpolation: a value part-way between two others.'],
      ['<b>Palette</b>', 'A small set of colors. In Retromium, 4 slots picked from 32 colors.'],
      ['<b>Parallax</b>', 'Background layers scrolling at different speeds to suggest depth.'],
      ['<b>Particle</b>', 'A tiny short-lived dot or bit, used in groups for sparks, dust and explosions. <code>burst()</code> makes them.'],
      ['<b>Procedural</b>', 'Generated by rules and randomness instead of by hand.'],
      ['<b>Radians</b>', 'The unit for angles in code. A full turn is <code>PI * 2</code>.'],
      ['<b>Raycasting</b>', 'Drawing a 3D view by sending a "ray" out for each column of the screen (see Gloomhold).'],
      ['<b>Scene</b>', 'One screen or part of a game (title, level, game over) with its own init, update and draw. <code>scene(obj)</code>.'],
      ['<b>Screen shake</b>', 'Rattling the picture for a moment so a hit feels strong. <code>shake()</code>.'],
      ['<b>Sprite</b>', 'A small picture you draw once and place anywhere.'],
      ['<b>Sprite sheet</b>', 'All of a game\'s sprites arranged in one big grid.'],
      ['<b>State machine</b>', 'Something that is always in one of a few states, with rules for switching.'],
      ['<b>Tile / tilemap</b>', 'A grid of small images that make up a level.'],
      ['<b>DAW</b>', 'Digital audio workstation: a music app with tracks, regions and a piano roll, like the MUSIC tab.'],
      ['<b>Piano roll</b>', 'A music editor where notes are bars: higher notes higher up, longer notes longer.'],
      ['<b>Tracker</b>', 'A music editor where time runs down a grid of notes (the MUSIC tab\'s TRACKER view).'],
      ['<b>Tween</b>', 'Short for "in-between": sliding a value from one number to another over time. <code>tween()</code>.'],
      ['<b>Tunnelling</b>', 'A fast object passing through a thin wall between two frames.'],
      ['<b>Utility AI</b>', 'AI that scores every possible action and picks the best (see Starforge).'],
    ]],
  ]),
];
