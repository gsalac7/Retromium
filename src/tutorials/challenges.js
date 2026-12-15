// =====================================================================
//  CHALLENGES: small exercises at the end of the Basics lessons.
// ---------------------------------------------------------------------
//  Each challenge gives starter code and a task. ✓ CHECK runs the
//  learner's code invisibly (see src/help/checker.js) and check(h)
//  plays it like a robot: holds buttons, looks at pixels, reads
//  variables. It returns true when solved, or a string saying what's
//  still missing. Keep the messages kind and specific!
// =====================================================================

const RED = 8, YELLOW = 12, GREEN = 16;

export const CHALLENGES = {
  'b-what': [{
    id: 'move-left',
    title: 'Move both ways',
    task: 'The square only moves right. Make it move <b>left</b> too when you hold the left arrow.',
    starter: `let x = 76;

function update() {
  if (btn("right")) x += 1;
  // add a line here for "left"
}

function draw() {
  cls(0);
  rectfill(x, 60, 8, 8, 8);
}`,
    hint: 'Put a new line below the right arrow instruction. Subtracting one from x moves the square one pixel left.',
    solution: `if (btn("left")) x -= 1;`,
    check(h) {
      h.frames(1);
      const start = h.box(RED);
      if (!start) return 'I can\'t see the red square. Keep the rectfill(..., 8) line in draw().';
      h.frames(20, ['left']);
      const left = h.box(RED);
      if (!left || left.x >= start.x) return 'I held left for 20 frames, but the square didn\'t move left.';
      h.frames(20, ['right']);
      const right = h.box(RED);
      if (!right || right.x <= left.x) return 'Left works now, but right stopped working!';
      return true;
    },
  }],

  'b-pixels': [{
    id: 'sun',
    title: 'Draw a sun',
    task: 'Draw a <b>yellow</b> (color 12) filled circle in the <b>top-right</b> part of the sky, at least 4 pixels wide.',
    starter: `function draw() {
  cls(18);                         // a dark blue sky
  rectfill(0, 120, 160, 24, 15);   // the ground
  // draw the sun here
}`,
    hint: 'Replace the comment below the ground. A large x moves right and a small y stays near the top. Use 12 for yellow.',
    solution: `circfill(130, 25, 10, 12);`,
    check(h) {
      h.frames(2);
      const sun = h.box(YELLOW);
      if (!sun) return 'I can\'t find any yellow (color 12) on the screen yet.';
      if (sun.w < 4) return 'There\'s yellow, but it\'s tiny. Make the radius bigger.';
      if (sun.cx < 80 || sun.cy > 72) return `The sun's center is at about (${sun.cx | 0}, ${sun.cy | 0}). Move it to the top-right: x over 80, y under 72.`;
      if (h.count(YELLOW) < sun.w * sun.h * 0.6) return 'Is it filled? Use circfill (filled), not circ (outline).';
      return true;
    },
  }],

  'b-js': [{
    id: 'five-boxes',
    title: 'A row of boxes',
    task: 'Use a <b>for loop</b> to draw <b>5 green</b> (color 16) boxes in a row, with gaps between them.',
    starter: `function draw() {
  cls(0);
  for (let i = 0; i < 1; i++) {
    rectfill(10 + i * 20, 60, 12, 12, 16);
  }
}`,
    hint: 'Change just the 1 in the loop. A counter starting at zero needs the values 0, 1, 2, 3 and 4 to draw five boxes.',
    solution: `for (let i = 0; i < 5; i++) {`,
    check(h) {
      h.frames(2);
      const n = h.blobs(GREEN).length;
      if (n === 0) return 'I can\'t see any green boxes.';
      if (n !== 5) return `I count ${n} separate green box${n === 1 ? '' : 'es'}. I want exactly 5 (with gaps, so they don't merge).`;
      if (!h.uses('for')) return 'Five boxes! Now try drawing them with a for loop instead of five lines.';
      return true;
    },
  }],

  'b-move': [{
    id: 'gravity',
    title: 'Falling with style',
    task: 'Make the red block <b>fall</b> with gravity (getting faster as it falls) and <b>stop on the ground</b> at <code>y = GROUND</code>.',
    starter: `let y = 20, vy = 0;
const GROUND = 112;

function update() {
  // 1. gravity: add a little to vy (try 0.2)
  // 2. move: add vy to y
  // 3. landed? if y is past GROUND, set y back to GROUND and vy to 0
}

function draw() {
  cls(18);
  rectfill(0, GROUND + 8, 160, 24, 15);
  rectfill(76, y, 8, 8, 8);
}`,
    hint: 'Replace the three comments inside update(). Build up speed first, move second and stop at the floor last.',
    solution: `vy += 0.2;
y += vy;
if (y >= GROUND) {
  y = GROUND;
  vy = 0;
}`,
    check(h) {
      h.frames(1);
      const y0 = h.box(RED)?.y;
      if (y0 === undefined) return 'I can\'t see the red block.';
      h.frames(8);
      const y1 = h.box(RED)?.y ?? 999;
      h.frames(8);
      const y2 = h.box(RED)?.y ?? 999;
      if (y1 <= y0) return 'The block isn\'t moving down yet.';
      if (y2 - y1 <= y1 - y0) return 'It moves down, but at a steady speed. Gravity should make it speed up: change vy, then add vy to y.';
      h.frames(240);
      const land = h.box(RED);
      if (!land || land.y > 113) return 'It falls right through the ground! Stop it when y goes past GROUND.';
      if (land.y < 111) return `It stopped at y = ${land.y}, but the ground is at y = 112.`;
      h.frames(30);
      if (h.box(RED)?.y !== land.y) return 'It landed but keeps moving. Set vy = 0 when it lands.';
      return true;
    },
  }],

  'b-collide': [{
    id: 'coin',
    title: 'Grab the coin',
    task: 'When the player touches the coin, add 1 to <code>score</code> and move the coin somewhere new.',
    starter: `let p = { x: 20, y: 60, w: 8, h: 8 };
let coin = { x: 110, y: 60, w: 6, h: 6 };
let score = 0;

function overlap(a, b) {
  return a.x < b.x + b.w && b.x < a.x + a.w &&
         a.y < b.y + b.h && b.y < a.y + a.h;
}

function update() {
  if (btn("left")) p.x -= 1.5;
  if (btn("right")) p.x += 1.5;
  if (btn("up")) p.y -= 1.5;
  if (btn("down")) p.y += 1.5;
  // if the player overlaps the coin: score goes up, coin moves
}

function draw() {
  cls(0);
  rectfill(coin.x, coin.y, coin.w, coin.h, 12);
  rectfill(p.x, p.y, p.w, p.h, 20);
  print("SCORE " + score, 2, 2, 5);
}`,
    hint: 'Inside update(), check for contact after moving the player. The coin starts at x = 110. Subtract its position from 130 to alternate between 20 and 110. That keeps it away from the player after each catch.',
    solution: `if (overlap(p, coin)) {
  score++;
  coin.x = 130 - coin.x;
}`,
    check(h) {
      h.frames(2);
      if (h.peek('score') !== 0) return 'score should start at 0.';
      // teleport the player onto the coin, like a very fast player would
      const before = h.peek('({ x: coin.x, y: coin.y })');
      if (!before) return 'I can\'t find the coin object. Keep "let coin = {...}".';
      h.peek('p.x = coin.x; p.y = coin.y');
      h.frames(2);
      const s = h.peek('score');
      if (s === 0) return 'I put the player right on the coin, but score is still 0.';
      h.frames(10);
      const s2 = h.peek('score');
      if (s2 > s) return 'The score keeps going up while you stand there. Move the coin away when it\'s collected.';
      const after = h.peek('({ x: coin.x, y: coin.y })');
      if (after.x === before.x && after.y === before.y) return 'The score went up, but the coin stayed in the same spot.';
      return true;
    },
  }],

  'b-states': [{
    id: 'title',
    title: 'Press Z to start',
    task: 'The game starts on a title screen. Make pressing <b>Z</b> (button <code>"a"</code>) switch <code>state</code> to <code>"play"</code>. And in <code>"play"</code>, pressing <b>X</b> (button <code>"b"</code>) goes back to <code>"title"</code>.',
    starter: `let state = "title";

function update() {
  if (state === "title") {
    // press "a" to play
  } else if (state === "play") {
    // press "b" to go back to the title
  }
}

function draw() {
  cls(0);
  if (state === "title") print("PRESS {A} TO START", 48, 70, 5);
  if (state === "play") print("PLAYING!", 64, 70, 16);
}`,
    hint: 'Replace each comment with one line. The first button changes the title to play. The other brings the title back.',
    solution: `if (btnp("a")) state = "play";

// In the second block:
if (btnp("b")) state = "title";`,
    check(h) {
      h.frames(5);
      if (h.peek('state') !== 'title') return 'The game should start with state = "title".';
      h.frames(5, ['b']);
      if (h.peek('state') !== 'title') return 'Pressing X on the title screen shouldn\'t change anything.';
      h.tap('a');
      if (h.peek('state') !== 'play') return 'I pressed Z on the title screen, but state didn\'t become "play".';
      h.frames(10);
      if (h.peek('state') !== 'play') return 'It switched to "play" but then changed again on its own.';
      h.tap('b');
      if (h.peek('state') !== 'title') return 'In "play", pressing X should go back to "title".';
      return true;
    },
  }],

  'b-save': [{
    id: 'counter',
    title: 'How many times?',
    task: 'Count how many times the game has been started, even after closing it. In <code>init()</code>: load <code>"starts"</code> (or 0), add 1, and save it again.',
    starter: `let starts = 0;

function init() {
  // 1. starts = load(...)
  // 2. add 1
  // 3. save(...)
}

function draw() {
  cls(0);
  print("STARTED " + starts + " TIMES", 32, 70, 5);
}`,
    hint: 'Replace the comments inside init(). Read the old count before adding one or every run will start from zero.',
    solution: `starts = load("starts", 0);
starts += 1;
save("starts", starts);`,
    check(h) {
      if (h.peek('starts') !== 1) return `After the first start, starts should be 1 (it's ${JSON.stringify(h.peek('starts'))}).`;
      h.reboot();
      if (h.peek('starts') !== 2) return 'I turned it off and on again, but it forgot. starts should be 2 now: did you save it?';
      h.reboot();
      if (h.peek('starts') !== 3) return 'Second reboot: starts should be 3.';
      return true;
    },
  }],
};

/** Every challenge, with the lesson it belongs to. */
export const ALL_CHALLENGES = Object.entries(CHALLENGES).flatMap(([lesson, list]) => list.map((c) => ({ ...c, lesson })));
