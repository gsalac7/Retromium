// =====================================================================
//  UNDER THE HOOD: the math behind games, explained for beginners.
//  How numbers become pixels (the framebuffer, rasterizing lines and
//  circles, sprites, cameras, fake 3D), and the problems in movement and
//  physics that the math functions (flr, clamp, sqrt, sin, cos, atan2,
//  lerp, ease...) exist to fix. Reading lessons: no cart to load, but
//  every ['try', code] example runs on the console.
// =====================================================================

const lesson = (id, title, summary, doc) => ({ id, title, genre: 'Under the hood', level: 'Read me', summary, doc });

// Master colors used in the pictures
const NAVY = 18, YELLOW = 12, RED = 8, GREEN = 16, DGRAY = 1, WHITE = 5, SKY = 20;

// A steep line from (1, 0) to (4, 9), drawn two ways (see the rasterizing lesson)
const LINE_NAIVE = ['010000', '000000', '000000', '001000', '000000', '000000', '000100', '000000', '000000', '000010'];
const LINE_GOOD = ['010000', '010000', '001000', '001000', '001000', '000100', '000100', '000100', '000010', '000010'];
// A circle of radius 4: the 4 pixels the console works out (2), and their 7 mirror copies (1)
const CIRCLE = ['000111000', '011000110', '010000010', '100000001', '100000002', '100000002', '010000020', '011000120', '000111000'];
// A flag sprite, and the same sprite flipped by reading each row backwards
const FLAG = ['01110000', '01111100', '01111110', '01111000', '01000000', '01000000', '01000000', '11100000'];
const FLAG_FLIPPED = FLAG.map((row) => [...row].reverse().join(''));

export const UNDER_THE_HOOD = [
  // -------------------------------------------------------------------
  lesson('m-screen', 'How the screen works', 'The screen is a list of 23,040 numbers. Palettes, clearing, and why the order you draw in matters.', [
    ['h1', 'How the screen works'],
    ['p', 'You never really "draw a circle". Underneath, the console keeps a long list of numbers, one for every pixel on the screen, and every drawing function just changes some of those numbers. This list is called the <b>framebuffer</b>. Once you see it that way, everything else in graphics makes sense.'],

    ['h2', 'A grid stored as one long list'],
    ['p', 'The screen is 160 pixels across and 144 down: 160 × 144 = <b>23,040 pixels</b>. They are stored row after row, like words on a page: the first 160 numbers are the top row, the next 160 are the second row, and so on. So the pixel at <code>(x, y)</code> lives at position:'],
    ['code', `index = y * 160 + x     // skip y whole rows, then go x along`],
    ['p', 'That one line is how <code>pset(x, y, c)</code> works: it works out the index and stores <code>c</code> there. <code>pget(x, y)</code> reads it back.'],

    ['h2', 'Numbers, not colors'],
    ['p', 'Each number in the framebuffer is a <b>color number</b> from 0 to 31, not a real color. Only at the very end of the frame does the console look each number up in the 32-color master palette and send real colors to your monitor. Old consoles did this to save memory (a small number takes less space than a full color), and it gives you tricks for free: change what a number means and every pixel using it changes at once.'],
    ['p', 'Run this: it fills every pixel with a number worked out from its position. Change the <code>10</code>s to other values and see the pattern change.'],
    ['try', `function draw() {
  for (let y = 0; y < 144; y++) {
    for (let x = 0; x < 160; x++) {
      pset(x, y, flr(x / 10 + y / 10) % 32);   // the color number is just math
    }
  }
}`],

    ['h2', 'Every frame starts again'],
    ['p', 'Games don\'t move things on the screen. They <b>redraw the whole screen</b> 60 times a second, each time with things in slightly different places, like the pages of a flip book. That\'s why <code>draw()</code> almost always starts with <code>cls()</code>: it fills all 23,040 numbers with one color, wiping the last frame. Forget it and every frame is drawn on top of the last, leaving smeared trails.'],

    ['h2', 'Later draws cover earlier ones'],
    ['p', 'Because drawing just overwrites numbers, whatever you draw <b>last</b> ends up in front. This is called the <b>painter\'s algorithm</b>, because painters work the same way: sky first, then hills, then people. In a game the usual order is: clear, background map, characters, the map\'s top layer (<code>maptop()</code>), and the score bar last of all.'],
    ['try', `function draw() {
  cls(18);                        // 1. wipe the screen to dark blue
  circfill(80, 72, 30, 12);       // 2. a big yellow sun
  rectfill(0, 80, 160, 64, 15);   // 3. hills, drawn after the sun, so they cover its bottom half
  rectfill(76, 72, 8, 8, 8);      // 4. a red "player" in front of everything
  // Try: swap lines 2 and 3, and the sun sits in front of the hills.
  // Try: move cls(18) to the end. Everything vanishes!
}`],
    ['tip', 'Sprites draw in front of whatever is already there, and their color 0 is skipped (see-through). So a sprite never "erases" anything; it only adds pixels on top.'],
  ]),

  // -------------------------------------------------------------------
  lesson('m-raster', 'Drawing shapes: rasterizing', 'How lines, circles, sprites and text become pixels, and how fake 3D works.', [
    ['h1', 'Drawing shapes: from math to pixels'],
    ['p', 'In math, a line is perfectly thin and smooth. A screen is a grid of square pixels. Turning a perfect shape into the best set of squares is called <b>rasterizing</b> (a "raster" is a grid of dots). Every shape function in the console is a small, clever rasterizer.'],

    ['h2', 'Pixels are whole numbers'],
    ['p', 'There is no pixel 10.7. When you draw at a position with decimals, the console <b>rounds it down</b> (that\'s <code>flr</code>) to pick a pixel. This is why your game can keep positions like <code>x = 10.7</code> (and it should; see <i>Worlds, tiles and cameras</i>), but what you see always snaps to the grid.'],

    ['h2', 'Lines'],
    ['p', 'The obvious way to draw a line is to step across one pixel at a time and work out the height at each step. That works for flat lines, but on a steep line it leaves gaps, because the line climbs several pixels for every pixel it moves across:'],
    ['pixels', { items: [
      { rows: LINE_NAIVE, pal: [NAVY, RED], caption: 'step across x: gaps' },
      { rows: LINE_GOOD, pal: [NAVY, GREEN], caption: 'line(): one pixel per step' },
    ] }],
    ['p', 'The console\'s <code>line()</code> uses <b>Bresenham\'s line algorithm</b> (1962). It always steps along the <i>longer</i> direction, one pixel at a time, and keeps a running "error" number: how far the true line has drifted from the pixels drawn so far. When the error gets too big, it takes a step in the other direction too. It only adds and compares whole numbers, so it was fast even on 1960s computers.'],
    ['try', `// Two ways to turn the same line into pixels.
function naiveLine(x0, y0, x1, y1, c) {
  const slope = (y1 - y0) / (x1 - x0);    // how far down for each step across
  for (let x = x0; x <= x1; x++) pset(x, round(y0 + (x - x0) * slope), c);
}

let tipY = 72;
function update() { tipY = 72 + sin(t()) * 68; }   // swing the end up and down

function draw() {
  cls(1);
  naiveLine(10, 72, 70, tipY, 8);   // red: breaks into dots when steep
  line(90, 72, 150, tipY, 16);      // green: the console's line(), never a gap
  print("STEP ACROSS", 12, 2, 8);
  print("LINE()", 108, 2, 16);
}`],

    ['h2', 'Circles'],
    ['p', 'A circle is every point at the same distance from the middle. Checking every pixel with a square root would be slow, so <code>circ()</code> uses the <b>midpoint circle algorithm</b>, which has two tricks:'],
    ['ul', [
      '<b>Symmetry</b>: a circle looks the same mirrored left-right, up-down and across the diagonal. So the console only works out <b>one eighth</b> of it and copies each pixel 8 times.',
      '<b>A running error</b>, like the line: going around that eighth, each step either goes straight on or also moves one pixel inwards, whichever stays closer to the true circle.',
    ]],
    ['pixels', { items: [
      { rows: CIRCLE, pal: [NAVY, YELLOW, RED], caption: 'radius 4: red is worked out, yellow is mirrored' },
    ] }],
    ['p', '<b>Filled shapes</b> are drawn as <b>spans</b>: straight horizontal runs of pixels. <code>circfill()</code> works out the circle\'s edges exactly like <code>circ()</code>, then fills each row from its left edge to its right edge in one go. Filling a row of numbers is about the fastest thing a computer can do.'],

    ['h2', 'Off the edge is fine'],
    ['p', 'Before writing a pixel, the console checks it\'s on the screen (x from 0 to 159, y from 0 to 143) and quietly skips it if not. This is called <b>clipping</b>. It\'s why you can draw a sprite half off the edge, or a huge circle, without anything breaking.'],

    ['h2', 'Sprites and text'],
    ['p', 'A sprite is 64 small numbers (8 × 8), each 0 to 3. Drawing it copies them onto the framebuffer one by one: number 0 is skipped (that\'s see-through), and 1 to 3 are looked up in the sprite\'s palette to get a color number. <b>Flipping</b> is just reading each row backwards, so a sprite facing right can face left without drawing it twice:'],
    ['pixels', { items: [
      { rows: FLAG, pal: [null, RED], caption: 'spr(n, x, y)' },
      { rows: FLAG_FLIPPED, pal: [null, RED], caption: '{ flipX: true }' },
    ] }],
    ['p', 'Text works the same way. Every letter is a tiny 3 × 5 picture stored in the console, and <code>print()</code> copies them one after another, 4 pixels apart.'],

    ['h2', 'Bonus: fake 3D is one division'],
    ['p', 'Things far away look smaller. In numbers: a thing\'s position on screen is its position in the world <b>divided by how far away it is</b> (its "depth", usually called <code>z</code>). Double the distance and it\'s half as far from the middle of the screen. This one idea, called <b>perspective projection</b>, powers the racing road in <b>Kart Kid</b> and the walls in <b>Gloomhold</b>. Here it is with stars flying towards you:'],
    ['try', `const stars = [];
for (let i = 0; i < 80; i++) stars.push({ x: rnd(200) - 100, y: rnd(200) - 100, z: rnd(10) + 1 });

function update() {
  for (const s of stars) {
    s.z -= 0.08;                              // move every star closer
    if (s.z < 0.3) { s.x = rnd(200) - 100; s.y = rnd(200) - 100; s.z = 10; }  // gone past? start again far away
  }
}

function draw() {
  cls(0);
  for (const s of stars) {
    const sx = 80 + s.x / s.z * 8;            // divide by depth: far stars bunch up in the middle
    const sy = 72 + s.y / s.z * 8;
    pset(sx, sy, s.z < 3 ? 5 : s.z < 6 ? 3 : 2);   // and near stars are brighter
  }
}`],
  ]),

  // -------------------------------------------------------------------
  lesson('m-world', 'Worlds, tiles and cameras', 'World vs screen positions, which tile am I on, keeping the decimals, and wrapping around.', [
    ['h1', 'Worlds, tiles and cameras'],
    ['p', 'Most games are bigger than one screen. That means every position has two meanings: <b>where it is in the world</b>, and <b>where it shows up on the screen</b>. Keeping those apart, and moving between them, is a lot of what game math is.'],

    ['h2', 'The camera is a subtraction'],
    ['p', 'Imagine the world is a big poster and the screen is a small window you slide over it. If the window\'s left edge is at world x 300, then a thing at world x 340 appears 40 pixels from the left of the screen:'],
    ['code', `screenX = worldX - camX     // where it shows up
worldX  = screenX + camX    // and back again`],
    ['p', '<code>camera(camX, camY)</code> tells the console to do that subtraction for you on everything you draw next. Your game keeps thinking in world positions; only the drawing moves. Call <code>camera()</code> with nothing to go back to plain screen positions, for things that shouldn\'t scroll, like the score.'],
    ['try', `let px = 80, camX = 0;

function update() {
  if (btn("right")) px += 1.5;
  if (btn("left")) px -= 1.5;
  px = clamp(px, 0, 632);                // the world is 640 pixels wide
  camX = clamp(px - 76, 0, 640 - 160);   // keep the player in the middle, but never show past the edges
}

function draw() {
  cls(20);
  camera(camX, 0);                       // from here on, everything is in world positions
  for (let i = 0; i < 640; i += 40) rectfill(i, 100, 20, 44, 15);
  print("START", 4, 90, 5);
  print("END", 618, 90, 5);
  rectfill(px, 92, 8, 8, 8);
  camera();                              // back to screen positions for the text
  print("WORLD X " + flr(px) + "   SCREEN X " + flr(px - camX), 2, 2, 0);
}`],
    ['p', 'Notice the two <code>clamp</code>s. The first stops the player leaving the world; the second stops the camera showing empty space past the ends. <code>clamp(v, lo, hi)</code> is "keep v between lo and hi", and you\'ll use it constantly.'],

    ['h2', 'Which tile am I on?'],
    ['p', 'The map is made of 8 × 8 tiles. To find the tile under a world position, <b>divide by 8 and round down</b>. To get back to the tile\'s top-left pixel, multiply by 8:'],
    ['code', `const tx = flr(x / 8), ty = flr(y / 8);   // pixel 21 is in tile 2 (tiles 0, 1, 2 cover pixels 0-23)
const tile = mget(tx, ty);                  // which sprite is painted there
const left = tx * 8;                        // tile 2 starts at pixel 16
const inside = x % 8;                       // and 21 is 5 pixels into it`],
    ['p', 'The <code>%</code> sign means "the remainder after dividing". It answers "how far into the tile am I?", and it\'s also how you make things repeat: <code>(tx + ty) % 2</code> is 0, 1, 0, 1... a checkerboard. <code>frame() % 30 &lt; 15</code> is true half the time: blinking text.'],

    ['h2', 'Keep the decimals'],
    ['p', 'Pixels are whole numbers, so it\'s tempting to round positions as you go. Don\'t: slow things would never move. Moving a quarter of a pixel each frame and then rounding takes you straight back where you started, every time. Keep the decimals in your variables, and let drawing do the rounding:'],
    ['try', `let a = 10, b = 10;

function update() {
  a = a + 0.25;          // keeps the decimals: 10.25, 10.5, 10.75, 11...
  b = round(b + 0.25);   // rounds every frame: 10.25 becomes 10 again. Stuck forever!
}

function draw() {
  cls(1);
  rectfill(a, 40, 8, 8, 16);
  rectfill(b, 90, 8, 8, 8);
  print("KEEPS DECIMALS", 2, 30, 16);
  print("ROUNDS EVERY FRAME", 2, 80, 8);
}`],

    ['h2', 'Wrapping around'],
    ['p', 'In games like Asteroids, leaving one side of the screen brings you back on the other. That\'s <code>%</code> again: <code>x = (x + 160) % 160</code>. The <code>+ 160</code> matters, because in JavaScript <code>-1 % 160</code> is <code>-1</code>, not 159. Adding a whole screen first keeps it positive.'],
  ]),

  // -------------------------------------------------------------------
  lesson('m-angles', 'Angles: sin, cos and atan2', 'Circles, waves and aiming, explained with pictures instead of formulas.', [
    ['h1', 'Angles: sin, cos and atan2'],
    ['p', '"Trigonometry" sounds scary, but games only use three ideas from it, and each one answers a simple question. You don\'t need to remember any formulas, just what question each function answers.'],

    ['h2', 'Radians: measuring a turn'],
    ['p', 'You probably know angles in degrees: a full turn is 360. Computers use <b>radians</b> instead: a full turn is <code>PI * 2</code>, about 6.28. Half a turn is <code>PI</code> (3.14), and a quarter turn is <code>PI / 2</code> (1.57). If you think in degrees, convert with <code>degrees * PI / 180</code>.'],
    ['p', 'One thing that surprises people: on a screen, y goes <b>down</b>. So angles turn <b>clockwise</b>: angle 0 points right, a quarter turn points down, half a turn points left, and three quarters points up.'],

    ['h2', 'cos and sin: "which way is that angle?"'],
    ['p', 'Imagine an arrow 1 pixel long, pointing at some angle. <b><code>cos(angle)</code> is how far across it goes</b>, and <b><code>sin(angle)</code> is how far down it goes</b>. Both are always between -1 and 1. Multiply them by a length and you get an arrow of any size, pointing any way. Watch the red "across" part and the green "down" part as the arm goes round:'],
    ['try', `function draw() {
  cls(18);
  const a = t() * 1.5;             // the angle grows over time
  const x = 80 + cos(a) * 40;      // across: 40 pixels times cos
  const y = 72 + sin(a) * 40;      // down: 40 pixels times sin
  circ(80, 72, 40, 1);             // every place the arm can reach
  line(80, 72, x, 72, 8);          // red: the cos part
  line(x, 72, x, y, 16);           // green: the sin part
  line(80, 72, x, y, 3);           // the arm itself
  circfill(x, y, 3, 12);
  print("COS " + cos(a).toFixed(2), 2, 2, 8);
  print("SIN " + sin(a).toFixed(2), 2, 10, 16);
}`],
    ['p', 'That\'s also how to move in any direction at a fixed speed: <code>vx = cos(angle) * speed</code> and <code>vy = sin(angle) * speed</code>. A ship that turns, bullets fired in a ring, an enemy orbiting a boss: all the same two lines.'],

    ['h2', 'sin on its own: smooth waves'],
    ['p', 'Feed <code>sin</code> a number that keeps growing, like the time, and it glides smoothly from 0 up to 1, down to -1 and back, forever. That\'s a perfect <b>wave</b>: for things that bob, pulse, sway or breathe.'],
    ['try', `function draw() {
  cls(1);
  const bob = sin(t() * 4) * 6;                      // -6 to 6 and back, about once a second
  rectfill(30, 50 + bob, 8, 8, 12);                  // a coin bobbing
  circfill(110, 54, 6 + sin(t() * 6) * 2, 8);        // a heart beating
  for (let x = 0; x < 160; x++) {
    pset(x, 110 + sin(x / 10 + t() * 3) * 8, 20);   // a wave rolling across
  }
}`],
    ['p', 'Two numbers change the feel: the one multiplying <code>t()</code> is the <b>speed</b>, and the one multiplying <code>sin</code> is the <b>size</b>.'],

    ['h2', 'atan2: "which way is it from me?"'],
    ['p', '<code>atan2</code> is the opposite question. Give it how far across and how far down something is (from you), and it gives back the angle that points at it. Note the order: <b>down first</b>, then across.'],
    ['try', `let tx = 130, ty = 30;   // the target: move it with the arrows

function update() {
  if (btn("left")) tx -= 1;
  if (btn("right")) tx += 1;
  if (btn("up")) ty -= 1;
  if (btn("down")) ty += 1;
}

function draw() {
  cls(1);
  const a = atan2(ty - 72, tx - 80);                        // which way is the target from the turret?
  line(80, 72, 80 + cos(a) * 16, 72 + sin(a) * 16, 12);    // a barrel 16 pixels long, pointing that way
  circfill(80, 72, 5, 3);
  circfill(tx, ty, 3, 8);
  print("ANGLE " + round(a * 180 / PI) + " DEGREES", 2, 2, 5);
}`],
    ['p', 'Put the three together and you have aiming: <code>atan2</code> finds the angle to the player, then <code>cos</code> and <code>sin</code> turn it into a bullet\'s speed across and down.'],

    ['h2', 'See it in the games'],
    ['ul', [
      '<b>Star Lance</b>: enemy bullets aimed at the player.',
      '<b>Wisp Warden</b>: weapons that orbit the hero and fire in rings.',
      '<b>Gloomhold</b>: the whole 3D view is one <code>cos</code> and <code>sin</code> per column of the screen.',
    ]],
  ]),

  // -------------------------------------------------------------------
  lesson('m-vectors', 'Distance and direction', 'How far apart, which way, and why diagonal movement is too fast.', [
    ['h1', 'Distance and direction'],
    ['p', 'Two questions come up in almost every game: <b>how far apart</b> are these two things, and <b>which way</b> is one from the other? Both start with the same two numbers.'],

    ['h2', 'dx and dy'],
    ['p', 'Subtract positions to get the gap between two things, across and down:'],
    ['code', `const dx = player.x - enemy.x;   // positive: the player is to the right
const dy = player.y - enemy.y;   // positive: the player is below`],
    ['p', 'The pair <code>(dx, dy)</code> is called a <b>vector</b>: an arrow from one thing to the other. It holds a direction and a length at the same time.'],

    ['h2', 'Distance: the triangle trick'],
    ['p', 'The arrow, its across part and its down part make a right-angled triangle. Pythagoras worked out 2,500 years ago that the long side of such a triangle is <code>sqrt(dx * dx + dy * dy)</code>. That\'s the distance:'],
    ['code', `const dist = sqrt(dx * dx + dy * dy);   // 3 across and 4 down is 5 apart`],
    ['p', 'This gives you <b>circle collisions</b>: two circles touch when the distance between their middles is less than their two radiuses added together.'],
    ['try', `let x = 30, y = 72;
const R1 = 10, BX = 100, BY = 72, R2 = 20;

function update() {
  if (btn("left")) x -= 1;
  if (btn("right")) x += 1;
  if (btn("up")) y -= 1;
  if (btn("down")) y += 1;
}

function draw() {
  cls(1);
  const dx = x - BX, dy = y - BY;
  const dist = sqrt(dx * dx + dy * dy);
  const touching = dist < R1 + R2;
  circfill(BX, BY, R2, touching ? 8 : 19);
  circfill(x, y, R1, 12);
  line(x, y, BX, BY, 5);
  print("DISTANCE " + flr(dist) + (touching ? "  TOUCHING!" : ""), 2, 2, 5);
}`],
    ['tip', 'Only comparing? Skip the square root: <code>dx * dx + dy * dy &lt; r * r</code> gives the same answer, faster. Handy when hundreds of things check each other every frame.'],

    ['h2', 'The diagonal problem'],
    ['p', 'Here\'s a bug in many first games. Holding right moves you 1 pixel. Holding right and down moves you 1 across and 1 down, and by the triangle trick that\'s <code>sqrt(1 + 1)</code>: about <b>1.41 pixels</b>. Moving diagonally is 41% faster! Hold right and down below and watch red pull ahead:'],
    ['try', `let a = { x: 10, y: 10 }, b = { x: 10, y: 34 };

function update() {
  let dx = 0, dy = 0;
  if (btn("left")) dx -= 1;
  if (btn("right")) dx += 1;
  if (btn("up")) dy -= 1;
  if (btn("down")) dy += 1;

  // RED: just add the buttons. Diagonals are too fast.
  a.x += dx; a.y += dy;

  // GREEN: divide by the length, so every direction is exactly 1 pixel
  const len = sqrt(dx * dx + dy * dy);
  if (len > 0) { b.x += dx / len; b.y += dy / len; }

  if (btnp("a")) { a = { x: 10, y: 10 }; b = { x: 10, y: 34 }; }   // Z starts again
}

function draw() {
  cls(1);
  rectfill(a.x, a.y, 6, 6, 8);
  rectfill(b.x, b.y, 6, 6, 16);
  print("HOLD RIGHT + DOWN.  {A}: RESET", 2, 136, 5);
}`],
    ['p', 'The fix is to <b>normalize</b>: divide the arrow by its own length, so it always has length 1 and only says which way. Then multiply by the speed you want. This turns up everywhere:'],
    ['code', `// an enemy that walks straight at the player, at exactly SPEED
const dx = player.x - e.x, dy = player.y - e.y;
const len = sqrt(dx * dx + dy * dy);
if (len > 0) {
  e.x += dx / len * SPEED;
  e.y += dy / len * SPEED;
}`],
    ['p', 'This does the same job as <code>atan2</code> then <code>cos</code> and <code>sin</code> (from the angles lesson), just without the angle in the middle. Use whichever reads better to you.'],

    ['h2', 'Just left or right? Use sgn'],
    ['p', 'Sometimes you only need the direction on one line: is the player left or right of me? <code>sgn(dx)</code> gives -1 or 1. <code>e.x += sgn(player.x - e.x) * 0.5</code> is a whole "walk towards the player" in one line.'],
  ]),

  // -------------------------------------------------------------------
  lesson('m-physics', 'Physics, one frame at a time', 'How games fake physics: steps, gravity curves, friction, bounces, and objects passing through walls.', [
    ['h1', 'Physics, one frame at a time'],
    ['p', 'Real physics is continuous: a falling ball speeds up smoothly every instant. A game can\'t do "every instant". It moves things in small jumps, once per frame, and hopes nobody notices. Most physics bugs come from those jumps. This lesson is about the jumps and the math that hides them.'],

    ['h2', 'Speeds are "per frame"'],
    ['p', '<code>update()</code> runs exactly 60 times a second, so every speed in your game is in <b>pixels per frame</b>. A speed of 2 is 120 pixels a second: across the whole screen in about 1.3 seconds. When something feels too fast or slow, this is the number to think about.'],
    ['p', 'Why "exactly" 60? Monitors refresh at different rates: 60, 120, 144 times a second. If <code>update()</code> ran once per refresh, your game would run more than twice as fast on a 144 Hz monitor. So the console keeps its own clock and runs <code>update()</code> 60 times a second, whatever the screen does. This is called a <b>fixed timestep</b>, and it\'s why your game plays the same everywhere.'],

    ['h2', 'The two-line physics engine'],
    ['p', 'Every game physics engine, from Mario to the biggest 3D games, is built on these two lines, run every frame:'],
    ['code', `vy += GRAVITY;   // forces change the velocity...
y += vy;         // ...and velocity changes the position`],
    ['p', 'This is called <b>Euler integration</b> (say "oiler"). Gravity adds the same amount to the falling speed every frame, so the speed grows steadily, and the position follows a smooth curve (a <i>parabola</i>), just like a thrown ball. The trail below shows that curve:'],
    ['try', `const GRAVITY = 0.2, BOUNCE = 0.7, AIR = 0.995;
let x, y, vx, vy, trail;
function throwBall() { x = 10; y = 30; vx = 1.6; vy = -2; trail = []; }
throwBall();

function update() {
  if (btnp("a")) throwBall();               // Z throws it again
  vy += GRAVITY;                            // gravity pulls the speed down
  vx *= AIR;                                // air slows it a tiny bit
  x += vx;
  y += vy;
  if (y > 132) { y = 132; vy = -vy * BOUNCE; }                       // floor: flip, lose some energy
  if (x > 156 || x < 4) { x = clamp(x, 4, 156); vx = -vx * BOUNCE; } // walls too
  trail.push({ x, y });
  if (trail.length > 90) trail.shift();
}

function draw() {
  cls(18);
  rectfill(0, 136, 160, 8, 15);
  for (const p of trail) pset(p.x, p.y, 20);
  circfill(x, y, 4, 12);
  print("{A}: THROW AGAIN", 2, 2, 5);
}`],
    ['p', 'Try <code>BOUNCE = 1</code> (bounces forever), <code>0.3</code> (a heavy ball) or <code>GRAVITY = 0.05</code> (the moon).'],

    ['h2', 'Bouncing: flip and shrink'],
    ['p', 'A bounce is just <code>vy = -vy</code>: the same speed, the other way. Real things lose some energy in each bounce, so multiply by a number less than 1: <code>vy = -vy * 0.7</code> keeps 70% of the speed. Also move the ball back out of the floor (<code>y = 132</code>), or next frame it will still be inside and bounce again, getting stuck.'],

    ['h2', 'Friction: multiply, don\'t subtract'],
    ['p', 'To slow something down smoothly, <b>multiply</b> its speed by a number a little under 1 each frame. <code>vx *= 0.9</code> takes 10, 9, 8.1, 7.3... fast things slow quickly and slow things gently, like sliding on a floor. Subtracting instead (<code>vx -= 0.1</code>) overshoots: the speed goes past 0 and the thing starts sliding backwards.'],
    ['p', 'One catch: multiplying never quite reaches 0, so a thing can creep along at 0.0001 forever. Snap it to a stop: <code>if (abs(vx) &lt; 0.05) vx = 0;</code>'],

    ['h2', 'A speed limit: min and max'],
    ['p', 'Gravity keeps adding speed, so a long fall gets faster and faster. Real things stop speeding up when air pushes back (<b>terminal velocity</b>). In code it\'s one line: <code>vy = min(vy + GRAVITY, 4)</code>. The same trick caps running speed: <code>vx = clamp(vx, -MAX, MAX)</code>. Capping speed also prevents the next problem.'],

    ['h2', 'Passing through walls'],
    ['p', 'Because things move in jumps, a fast thing can skip over a thin wall completely. A bullet moving 12 pixels a frame is at x 96, then at x 108. A wall from x 100 to 107 was never touched, so no collision is ever found. This is called <b>tunnelling</b>.'],
    ['p', 'Two fixes:'],
    ['ul', [
      '<b>Keep speeds smaller than your walls.</b> If nothing moves more than 7 pixels a frame, it can\'t skip an 8-pixel tile. That\'s what the speed limit above is for.',
      '<b>Take smaller steps.</b> Split one big move into several small ones and check after each. <b>Bricklight</b> does this so its fast ball never slips through a brick:',
    ]],
    ['code', `const STEPS = 4;
for (let i = 0; i < STEPS; i++) {
  ball.x += ball.vx / STEPS;    // a quarter of the move...
  ball.y += ball.vy / STEPS;
  if (hitsBrick(ball)) { bounce(ball); break; }   // ...then check
}`],

    ['h2', 'One direction at a time'],
    ['p', 'When something hits a wall, you need to know <b>which way</b> it hit so you can stop that direction only. If you move across and down together and then find yourself inside a wall, you can\'t tell if you hit its side or its top. The fix: move across, fix any overlap, <b>then</b> move down and fix again. That\'s what <code>move(obj, dx, dy)</code> does for you, and why you can slide along a wall when moving diagonally into it.'],
    ['code', `x += vx;
if (solid(x, y)) { x -= vx; vx = 0; }   // hit a wall on the side: undo the move across only
y += vy;
if (solid(x, y)) { y -= vy; vy = 0; }   // hit a floor or ceiling: undo the move down only`],
  ]),

  // -------------------------------------------------------------------
  lesson('m-smooth', 'Smooth motion: lerp and easing', 'Why things look robotic, and how lerp, ease and clamp make them glide.', [
    ['h1', 'Smooth motion: lerp and easing'],
    ['p', 'In real life, nothing starts or stops instantly: a ball rolls to a stop, a door swings shut and settles. Things that move at a perfectly steady speed and then stop dead look <b>robotic</b>. Smoothing that out is a big part of why some games feel good.'],

    ['h2', 'lerp: part of the way'],
    ['p', '<code>lerp(a, b, k)</code> gives a point part of the way from <code>a</code> to <code>b</code>. <code>k</code> is how far: 0 is <code>a</code>, 1 is <code>b</code>, 0.5 is halfway. Under the hood it\'s a single line, <code>a + (b - a) * k</code>: take the gap, use part of it. (The name is short for "linear interpolation".)'],
    ['p', 'It can be used in two quite different ways:'],
    ['ul', [
      '<b>With a timer</b>: <code>k</code> goes from 0 to 1 over a set time. The thing moves at a steady speed and arrives exactly on time.',
      '<b>Every frame, towards a target</b>: <code>x = lerp(x, target, 0.1)</code>. Each frame it covers a tenth of the gap that\'s left. When the gap is big, a tenth is a lot; when it\'s small, a tenth is tiny. So it moves fast at first, then glides gently in. This is the classic <b>smooth camera</b>.',
    ]],

    ['h2', 'ease: the shape of the move'],
    ['p', 'With a timer, <code>k</code> rises in a straight line: steady and a bit dull. An <b>easing curve</b> bends that line. <code>ease(k, "out")</code> starts fast and slows down at the end; <code>"back"</code> goes a bit too far and comes back; <code>"bounce"</code> lands like a dropped ball; <code>"elastic"</code> wobbles like a spring. You still give it 0 to 1, and you get back (roughly) 0 to 1, so it slots straight into a <code>lerp</code>. Compare all three:'],
    ['try', `let from = 20, to = 132, timer = 0, chase = 20;

function update() {
  timer++;
  if (timer > 90) { const old = from; from = to; to = old; timer = 0; }   // swap ends every 1.5 seconds
  chase = lerp(chase, to, 0.1);                 // B: a tenth of the gap, every frame
}

function draw() {
  cls(1);
  const k = clamp(timer / 60, 0, 1);            // 0 to 1 over one second, then stays at 1
  rectfill(lerp(from, to, k), 30, 8, 8, 8);                    // A: lerp with a timer
  rectfill(chase, 70, 8, 8, 12);                               // B: lerp every frame
  rectfill(lerp(from, to, ease(k, "bounce")), 110, 8, 8, 16);  // C: an ease curve
  print("A: STEADY (TIMER)", 2, 20, 8);
  print("B: LERP EVERY FRAME", 2, 60, 12);
  print("C: EASE \\"BOUNCE\\"", 2, 100, 16);
}`],
    ['p', 'Change <code>"bounce"</code> to <code>"out"</code>, <code>"back"</code> or <code>"elastic"</code>, and B\'s <code>0.1</code> to <code>0.03</code> or <code>0.3</code>.'],
    ['p', 'See the <code>clamp</code> on <code>k</code>? Without it, <code>timer / 60</code> keeps growing past 1 and the box flies off past its target. Whenever a number must stay in a range, <code>clamp</code> is the fix.'],
    ['tip', '<code>tween(obj, { x: 100 }, 30, "back")</code> does all of this for you: it runs the timer, the easing and the lerp, then stops. Use <code>tween</code> for one-off moves (a menu sliding in), and <code>lerp</code> every frame for things that keep following (a camera).'],

    ['h2', 'Waves for things that never stop'],
    ['p', 'For movement that loops forever (bobbing, pulsing, swaying), use <code>sin(t() * speed) * size</code> from the angles lesson. It already eases at both ends: it slows down as it turns around at the top and the bottom.'],
  ]),

  // -------------------------------------------------------------------
  lesson('m-toolbox', 'Which math fixes what', 'A cheat sheet: common game problems and the one function that solves each.', [
    ['h1', 'Which math fixes what'],
    ['p', 'You don\'t need to know math to make games. You need to recognise a problem and know which tool fixes it. Here are the ones that come up again and again.'],
    ['table', [
      ['The problem', 'The fix', 'Example'],
      ['The game leaves trails behind things', 'Clear the screen first', '<code>cls(1)</code> at the start of <code>draw()</code>'],
      ['Something goes off the edge', '<code>clamp</code>', '<code>x = clamp(x, 0, W - 8)</code>'],
      ['Health goes below 0 or over the max', '<code>max</code> / <code>min</code>', '<code>hp = min(hp + 1, MAX_HP)</code>'],
      ['Which tile am I on?', 'Divide and round down', '<code>mget(flr(x / 8), flr(y / 8))</code>'],
      ['Slow things never move', 'Keep the decimals, don\'t round', '<code>x += 0.25</code>, not <code>x = round(x + 0.25)</code>'],
      ['Leave one side, come back on the other', '<code>%</code> (remainder)', '<code>x = (x + 160) % 160</code>'],
      ['Something should blink', '<code>%</code> on the frame count', '<code>if (frame() % 30 &lt; 15) print("PRESS Z", ...)</code>'],
      ['How far apart are two things?', 'The triangle trick', '<code>sqrt(dx * dx + dy * dy)</code>'],
      ['Do two circles touch?', 'Distance vs radiuses', '<code>dist &lt; r1 + r2</code>'],
      ['Diagonals are too fast', 'Divide by the length', '<code>x += dx / len * SPEED</code>'],
      ['Walk towards the player', 'Normalize the gap', 'see <i>Distance and direction</i>'],
      ['Aim at something', '<code>atan2</code>, then <code>cos</code> / <code>sin</code>', '<code>const a = atan2(dy, dx); vx = cos(a) * 2;</code>'],
      ['Move in a circle', '<code>cos</code> and <code>sin</code>', '<code>x = cx + cos(t()) * 30</code>'],
      ['Bob, pulse or sway', '<code>sin</code> of the time', '<code>y = 60 + sin(t() * 4) * 3</code>'],
      ['Is it left or right of me?', '<code>sgn</code>', '<code>x += sgn(px - x)</code>'],
      ['Starting and stopping feel stiff', 'Acceleration and friction', '<code>vx += 0.2</code>, then <code>vx *= 0.85</code>'],
      ['Jumps don\'t curve', 'Gravity changes the velocity', '<code>vy += 0.25; y += vy;</code>'],
      ['Falling faster and faster forever', 'A speed limit', '<code>vy = min(vy + G, 4)</code>'],
      ['Fast things go through walls', 'Smaller steps or a speed limit', 'see <i>Physics, one frame at a time</i>'],
      ['Stuck inside walls, can\'t slide along them', 'Move one direction at a time', '<code>move(player, vx, vy)</code>'],
      ['The camera jerks', '<code>lerp</code> every frame', '<code>camX = lerp(camX, p.x - 76, 0.1)</code>'],
      ['Movement looks robotic', 'An easing curve', '<code>tween(box, { y: 40 }, 30, "back")</code>'],
      ['Random, but fair', '<code>rndi</code>', '<code>rndi(6) + 1</code> is a dice roll'],
    ]],
    ['p', 'Every function here is in the cheat sheet next to the code editor, with an example. In the CODE tab, hover over a name to see its guide.'],
  ]),
];
