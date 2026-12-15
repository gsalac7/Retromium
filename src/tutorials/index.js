// The beginner course. Keep lesson IDs stable so returning learners retain
// their challenge solutions and their place in the build-along.
import { CHALLENGES } from './challenges.js';
import { BUILD_ALONG } from './build-along.js';
import { demoCart } from '../demo-cart.js';

function practice(id, title, summary, doc) {
  return {
    id, title, summary, genre: 'Practice',
    doc: [['h1', title], ['p', summary], ...doc, ['h2', 'Your turn'],
      ...CHALLENGES[id].map(challenge => ['challenge', challenge])],
  };
}

const loop = practice('b-what', 'Move your first square',
  'Press <b>Run example</b> below, then hold the <b>right arrow</b> on your keyboard or the handheld. The red square moves right.', [
    ['try', `let x = 10;

function update() {
  if (btn("right")) x += 1;
}

function draw() {
  cls(0);
  rectfill(x, 60, 8, 8, 8);
}`],
    ['p', 'Now try a change. Click in the example. Find <code>x += 1</code> and replace <b>1</b> with <b>2</b>. Run again. Does the square move faster?'],
    ['h2', 'How the game loop works'],
    ['p', 'A <b>function</b> is a named set of instructions. The curly braces <code>{ }</code> show which lines belong together. Retromium calls two functions for you, <code>update()</code> and <code>draw()</code>.'],
    ['p', 'A pixel is one tiny dot on the screen. <code>x</code> counts pixels from the left edge. Adding two instead of one doubles the distance the square moves each time.'],
    ['pixels', { scale: 6, items: [10, 11, 12].map((x, i) => ({
      caption: `Frame ${i + 1} · x = ${x}`, bg: '#100e1b', pal: [null, 8],
      rows: Array.from({ length: 12 }, (_, y) =>
        y < 2 || y > 9 ? '0'.repeat(23) : '0'.repeat(x) + '11111111' + '0'.repeat(15 - x)),
    })) }],
    ['p', 'Retromium repeats these steps 60 times a second. Each trip through the loop makes one picture, called a <b>frame</b>.'],
    ['ul', [
      '<b>Read input.</b> <code>btn("right")</code> checks if you are holding Right. You can also press the right side of the handheld’s direction pad.',
      '<b>Update.</b> <code>let x = 10</code> gives the square a starting position. In <code>update()</code>, <code>x += 1</code> adds one pixel to that position while you hold Right.',
      '<b>Draw.</b> <code>draw()</code> clears the last frame with <code>cls(0)</code> and draws the square at its new position.',
    ]],
    ['tip', 'A line starting with <code>//</code> is a note for you. The computer ignores it. If the square disappears off the edge, run again to bring it back. Subtracting with <code>-=</code> moves it left.'],
  ]);

const pixels = practice('b-pixels', 'Draw a scene',
  'Place a circle in the sky. Change <code>32</code> to <code>100</code> in the line starting with <code>circfill</code>. Run again. The circle moves right.', [
    ['try', `function draw() {
  cls(18);
  rectfill(0, 120, 160, 24, 15);
  circfill(32, 40, 10, 12);
}`],
    ['h2', 'Find a pixel'],
    ['p', 'Each little dot on the screen is a pixel. The screen is 160 pixels wide and 144 tall. The top left is <code>(0, 0)</code>. Increase <b>x</b> to move right. Increase <b>y</b> to move down.'],
    ['p', 'In <code>circfill(x, y, radius, color)</code>, the first two numbers place the center. The radius controls size. Color 12 is yellow.'],
    ['p', '<code>rectfill(x, y, width, height, color)</code> draws a rectangle from its top left. The green ground starts at y = 120.'],
    ['tip', 'Draw the background first. A shape drawn later covers anything underneath it.'],
  ]);

const loops = practice('b-js', 'Repeat with a loop',
  'Draw several boxes with one instruction. Change the 3 in the loop to 4 and count the boxes.', [
    ['try', `function draw() {
  cls(0);
  for (let i = 0; i < 3; i++) {
    rectfill(10 + i * 20, 60, 12, 12, 16);
  }
}`],
    ['h2', 'Read the three parts'],
    ['pixels', { scale: 6, items: [1, 2, 3].map(n => ({
      caption: `After pass ${n}`, bg: '#100e1b', pal: [null, 16],
      rows: Array.from({ length: 8 }, (_, y) =>
        y < 2 || y > 5 ? '0'.repeat(20) : '00' + '111100'.repeat(n) + '000000'.repeat(3 - n)),
    })) }],
    ['ul', ['<code>let i = 0</code> starts a counter at zero.', '<code>i &lt; 3</code> repeats the drawing while the counter is less than three.', '<code>i++</code> adds one after each box.']],
    ['p', 'The counter takes the values 0, 1 and 2. Multiplying each by 20 and adding 10 puts the boxes at x = 10, 30 and 50.'],
    ['tip', 'The for loop draws all the boxes in a single frame. The game loop draws that whole frame again and again.'],
  ]);

const gravity = practice('b-move', 'Make a block fall',
  'Click Run example. The block falls at a steady speed. Your job is to make it speed up as it falls.', [
    ['try', `let y = 20, vy = 1;
const GROUND = 112;

function update() {
  y += vy;
  if (y >= GROUND) {
    y = GROUND;
    vy = 0;
  }
}

function draw() {
  cls(18);
  rectfill(0, 120, 160, 24, 15);
  rectfill(76, y, 8, 8, 8);
}`],
    ['h2', 'Position and speed'],
    ['p', '<code>y</code> is the top of the block. <code>vy</code> is its vertical speed in pixels per frame. The block is eight pixels tall, so its top must stop at 112 for its bottom to meet the floor at 120.'],
    ['p', 'Add <code>vy += 0.2</code> before <code>y += vy</code>. Each frame adds a little speed. The <code>if</code> checks whether the block reached the ground and stops it there.'],
  ]);

const collision = practice('b-collide', 'Collect a coin',
  'Move the square with the arrow keys. Notice the word that appears when it touches the coin.', [
    ['try', `let p = { x: 20, y: 60, w: 8, h: 8 };
let coin = { x: 90, y: 60, w: 6, h: 6 };

function update() {
  if (btn("right")) p.x += 1;
  if (btn("left")) p.x -= 1;
}

function draw() {
  cls(0);
  rectfill(p.x, p.y, p.w, p.h, 20);
  rectfill(coin.x, coin.y, coin.w, coin.h, 12);
  if (overlap(p, coin)) print("GOT IT!", 50, 30, 5);
}`],
    ['h2', 'Turn contact into points'],
    ['p', 'An <b>object</b> groups values under one name. <code>p.x</code> is the player’s horizontal position. <code>w</code> and <code>h</code> are width and height.'],
    ['p', '<code>overlap(p, coin)</code> is true when the two boxes share at least one pixel. In the challenge, the helper is written out for you. Leave it alone and work inside <code>update()</code>.'],
    ['tip', 'Use <code>score++</code> to add one point. Move the coin immediately so the player cannot score again on the next frame. If the coin is at 110, move it to 20. Next time, move it back to 110.'],
  ]);

const states = practice('b-states', 'Start and restart',
  'Press Z or tap A to leave the title screen. Add a way back so a player can start over.', [
    ['try', `let state = "title";

function update() {
  if (btnp("a")) state = "play";
}

function draw() {
  cls(0);
  if (state === "title") print("PRESS {A}", 56, 68, 5);
  if (state === "play") print("PLAYING!", 56, 68, 16);
}`],
    ['h2', 'Remember the current screen'],
    ['p', 'A <b>state</b> tells the game which rules to use. <code>state === "title"</code> asks a question. <code>state = "play"</code> changes the answer.'],
    ['p', '<code>btnp("a")</code> is true just when the button goes down. Use it for a single action. Use <code>btn()</code> for continuous actions like walking.'],
    ['tip', 'On the keyboard, Z is button A and X is button B. The same code works with the handheld buttons.'],
  ]);

const saves = practice('b-save', 'Remember a score',
  'Press Z to score a point. Run the example again. The best score stays even though the current score starts at zero.', [
    ['try', `let score = 0, best = 0;

function init() {
  best = load("best", 0);
}

function update() {
  if (btnp("a")) score++;
  if (score > best) {
    best = score;
    save("best", best);
  }
}

function draw() {
  cls(0);
  print("SCORE " + score, 50, 54, 5);
  print("BEST  " + best, 50, 70, 12);
}`],
    ['h2', 'Keep a number between runs'],
    ['p', '<code>init()</code> runs once when the game starts. <code>load("best", 0)</code> looks for a number named best and returns zero the first time. <code>save("best", best)</code> writes the new record.'],
    ['tip', 'Your code is saved by the editor. Use <code>save()</code> for things the player earns in the game.'],
  ]);

const coinHop = {
  id: 'start', title: 'Remix Coin Hop', genre: 'Platformer', level: 'Beginner', build: demoCart,
  summary: 'Change a jump and redraw a character in a working game.',
  doc: [
    ['h1', 'Remix Coin Hop'],
    ['p', 'Learn to change a working game one small piece at a time. Choose <b>Load Coin Hop</b>, confirm with <b>Insert</b>, then press <b>My game</b> above the handheld. On a phone, open Preview first. Move with the arrows and jump with Z or A.'],
    ['h2', 'Change the jump'],
    ['p', 'Open <b>Code</b>. Choose <b>Jump speed</b> to select the number in <code>const JUMP = 3.8</code>. Change 3.8 to 4.5 and run the game again. Can you reach a platform with one jump instead of two?'],
    ['tip', 'If something breaks, use Undo or History. Change just one number each time so you can tell what made the difference.'],
    ['h2', 'Redraw the hero'],
    ['p', 'In <b>Sprites</b>, choose 16×16 and select the first character in the third row of the sheet, sprite 32. Color a few pixels on the hat. Run again and stand still to see your edit.'],
    ['p', 'The game uses different pictures for running and jumping. When the player moves, the hat may change back. That is how a sequence of sprites creates animation.'],
    ['h2', 'Find a tile'],
    ['p', 'In <b>Map</b>, Alt-click a coin to pick its tile. Select Pen and place another coin just above the ground. Run and collect it. The map stores the tile number, so every copy behaves like a coin.'],
    ['h2', 'Keep your work'],
    ['p', 'A <b>cart</b> is one game with its code, pictures, map and sounds. Use just the <b>Code</b> tab for all your JavaScript. Retromium saves your edits in <b>My Games</b> in this browser.'],
    ['p', 'Choose <b>File → Download backup</b> to download an editable backup. Use <b>File → Open backup</b> to bring it back. <b>Publish</b> makes a playable page to share.'],
  ],
};

export const SECTIONS = [
  { title: 'First steps', lessons: [loop, pixels, loops] },
  { title: 'Game mechanics', lessons: [gravity, collision, states, saves] },
  { title: 'Make a game', lessons: [coinHop, ...BUILD_ALONG] },
];
export const LESSONS = SECTIONS.flatMap(section => section.lessons);
