// The lessons shown in the LEARN tab, in order.

import { demoCart } from '../demo-cart.js';
import { lesson as shmup } from './shmup.js';
import { lesson as platformer } from './platformer.js';
import { lesson as thicket } from './thicket.js';
import { lesson as adventure } from './adventure.js';
import { lesson as rpg } from './rpg.js';
import { lesson as raycaster } from './raycaster.js';
import { lesson as bricklight } from './bricklight.js';
import { lesson as tetrabyte } from './tetrabyte.js';
import { lesson as pipes } from './pipe-dreamer.js';
import { lesson as runner } from './neon-runner.js';
import { lesson as burrow } from './burrow.js';
import { lesson as starforge } from './starforge.js';
import { lesson as kart } from './kart-kid.js';
import { lesson as rhythm } from './rhythm-ranger.js';
import { lesson as wisp } from './wisp-warden.js';
import { lesson as cogworks } from './cogworks.js';
import { lesson as lanternVale } from './lantern-vale.js';
import { lesson as bloomdeep } from './bloomdeep.js';
import { lesson as starwell } from './starwell/index.js';
import { lesson as mrHat } from './mr-hat/index.js';
import { BASICS } from './basics.js';
import { ART_SOUND } from './art-sound.js';
import { TIPS } from './tips.js';
import { UNDER_THE_HOOD } from './under-the-hood.js';
import { BUILD_ALONG } from './build-along.js';

const gettingStarted = {
  id: 'start',
  title: 'Coin Hop',
  genre: 'Getting started',
  level: 'First steps',
  summary: 'How a Retromium game works: init, update, draw, sprites, map, sound.',
  build: demoCart,
  doc: [
    ['h1', 'Welcome to Retromium'],
    ['p', 'Retromium is a <b>fantasy console</b>: a pretend handheld from the early 90s, with strict limits just like the real ones. A 160×144 screen, 32 colors, 8×8 sprites and a 4-channel sound chip. The limits are the point: they keep games small enough to finish and give them a recognisable look.'],
    ['p', 'Everything a game needs lives in one <b>cart</b>: its code, sprites, map and palettes. Your cart saves itself as you work, and every game you make is kept in <b>MY GAMES</b>. <b>FILE → New game</b> starts a new one from a small working template. Use <b>FILE → Save cart</b> to keep a copy somewhere else, and <b>PUBLISH</b> to turn it into a game anyone can play.'],

    ['h2', 'The three special functions'],
    ['code', `function init()   { /* runs once when the cart starts */ }
function update() { /* runs 60 times a second: game logic */ }
function draw()   { /* runs after update: draw the screen */ }`],
    ['p', 'This is the <b>game loop</b>. Every game you\'ve ever played does this: read input, update the world a tiny bit, draw it, repeat. Retromium calls <code>update()</code> exactly 60 times per second on every computer, so your game always runs at the same speed.'],

    ['h2', 'Drawing'],
    ['p', 'The screen is 160 pixels wide and 144 tall. <code>(0, 0)</code> is the top-left corner; x grows to the right, <b>y grows downward</b>. Colors are numbers 0-31 (see the COLORS chart in the cheat sheet).'],
    ['code', `cls(0);                    // clear to black
rectfill(10, 10, 40, 20, 8); // a red box
circfill(80, 72, 12, 12);    // a yellow circle
print("HELLO", 60, 100, 5);  // white text`],
    ['p', 'Things drawn later appear <b>on top</b>, so draw the background first and the HUD last.'],

    ['h2', 'Sprites and palettes'],
    ['p', 'Open the SPRITES tab. A sprite is an 8×8 grid of numbers 0-3. Color 0 is see-through, and 1-3 come from the sprite\'s <b>palette</b>. There are 8 palettes, each 4 colors picked from the 32. Change a palette and every sprite using it changes color.'],
    ['p', 'Draw sprite number <code>n</code> with <code>spr(n, x, y)</code>. Flip it with <code>spr(n, x, y, { flipX: true })</code>.'],
    ['p', 'Bigger things are made of several sprites side by side. Coin Hop\'s hero is 16×16: four sprites in a 2×2 block, drawn in one go with <code>spr(32, x, y, { w: 2, h: 2 })</code>. Its run, jump and fall pictures sit in a row on the sheet, and <code>anim()</code> flips through the run ones.'],

    ['h2', 'The map and flags'],
    ['p', 'The MAP tab is a 128×64 grid of sprite numbers, which is perfect for levels. <code>map()</code> draws it, <code>mget(x, y)</code> reads a tile and <code>mset(x, y, n)</code> changes one. Each sprite also has 8 <b>flags</b> (the colored buttons under the sprite editor). Coin Hop uses flag 0 for "solid" and flag 1 for "coin", and checks them with <code>fget(n, flag)</code>.'],

    ['h2', 'Moves, and levels that teach them'],
    ['p', 'Coin Hop\'s hero has four moves: a <b>jump</b>, a <b>double jump</b> (press Z again in the air), a <b>ground pound</b> (press DOWN in the air) and a <b>bounce</b> (press Z just as you land, and you fly higher than a jump; after a ground pound, much higher). Each move is a few lines in <code>update()</code> and a number at the top of the code, like <code>DOUBLE_JUMP</code> or <code>POUND_BOUNCE</code>.'],
    ['p', 'Each move has its own animation: a four-picture somersault, a flip into the ground pound with flickering speed lines, a squash when it lands, and sparks under a bounce. <code>anim()</code> runs on a clock that never stops, so it suits loops like running. A move that must start at its first picture keeps its own timer instead, like <code>SPIN[flr(p.spinT / 4)]</code>: a new picture every 4 frames, counted from the moment you pressed the button.'],
    ['p', 'How high does a jump go? Gravity takes <code>GRAVITY</code> off the speed every frame, so a jump that starts at speed <code>v</code> rises about <code>v × v ÷ (2 × GRAVITY)</code> pixels: 3.8 × 3.8 ÷ 0.4 ≈ 36, about 4 tiles. Knowing that, a level designer can place a ledge that a jump just can\'t reach, but a bounce can.'],
    ['p', 'The six levels get harder one step at a time, and each one shows a new move somewhere safe before it asks for it over a pit. Coins often trace the path of the jump you need. That\'s how many great games teach without a single word of instructions.'],
    ['p', 'Halfway through each level stands a blue <b>checkpoint</b> flag. Touch it and it turns red; after that a fall sends you back to it instead of the start. In the MAP it\'s tile 2: the code finds it in <code>startLevel()</code>, removes it from the map and draws it as a sprite with <code>{ pal: 5 }</code> (blue) or <code>{ pal: 2 }</code> (red). Same picture, different palette.'],
    ['p', 'All six levels live in the one MAP: two side by side, three rows down, each 64×18 tiles. <code>tile(x, y)</code> in the code adds the level\'s place in the map before calling <code>mget()</code>, and <code>map(mx, my, 0, 0, 64, 18)</code> draws just that level.'],

    ['h2', 'Input and sound'],
    ['p', '<code>btn("left")</code> is true while a button is held; <code>btnp("a")</code> is true only on the frame it was pressed. Keyboard: arrows, Z = A, X = B, Enter = Start, Shift = Select. Gamepads work too.'],
    ['code', `sound(0, "C5", 0.1);                 // channel, note, seconds
play(2, "C3 . E3 . G3 -", { loop: true }); // a little tune`],

    ['h2', 'Your first changes'],
    ['ul', [
      'Load this cart, press RUN, and play.',
      'In the code, change <code>JUMP = 3.8</code> to <code>5</code> and run again. Moon jump!',
      'Try it <b>while the game is running</b>: with <b>⚡ LIVE</b> switched on (next to RUN), code, sprite, map and sound changes show up in the game straight away, without starting over.',
      'In SPRITES, recolor palette P2 to make the hero wear green.',
      'In MAP, paint some extra bricks (sprite #5) and coins (#3), then run.',
      'Find <code>const START = 0</code> and change it to a later level (up to <b>5</b>, the sky) to jump straight there. Each world is its own sprite sheet, swapped in with <code>bank()</code>.',
      'Change <code>BOUNCE_WINDOW = 6</code> to <code>20</code> and bounces become easy to time. Change it to <code>2</code> and they need a sharp thumb.',
      'Then pick a tutorial: <b>Star Lance</b> is the gentlest start.',
    ]],

    ['h2', 'Music'],
    ['p', 'Open the MUSIC tab. Coin Hop\'s song is there: four columns (two pulse channels, the wave channel and noise) and 32 rows per <b>pattern</b>. A <b>song</b> is a list of patterns played in order. Click a cell and type notes on your keyboard like a piano (Z to M is the lower octave, Q to I the upper). Press Space to hear the pattern, or Enter for the whole song.'],
    ['p', 'Listen to how the song is built so it doesn\'t get boring: the main tune (A), then a <b>bridge</b> (B) in a darker key with slower notes and a half-time beat, then the tune again (A\') with a bouncier bass and busier drums. Keeping the melody but changing what\'s under it makes the return feel like coming home.'],
    ['p', 'In code, <code>music(0)</code> starts song 0 and <code>music()</code> stops it. Sound effects still work while music plays. The effect borrows its channel for a moment, and the music on that channel comes back when it ends.'],

    ['h2', 'Build your first game from scratch'],
    ['p', 'Ready to write your own? Use <b>FILE → New game</b> and pick <b>BLANK</b>, then build this tiny game one step at a time. Press RUN after each step to see what changed.'],
    ['p', '<b>Step 1: a square that moves.</b>'],
    ['code', `let x = 76, y = 68;

function update() {
  if (btn("left")) x -= 1;
  if (btn("right")) x += 1;
  if (btn("up")) y -= 1;
  if (btn("down")) y += 1;
}

function draw() {
  cls(1);
  rectfill(x, y, 8, 8, 12);
}`],
    ['p', '<b>Step 2: stay on screen.</b> Add this at the end of <code>update()</code>. <code>clamp</code> keeps a number between a minimum and a maximum:'],
    ['code', `x = clamp(x, 0, 152);
y = clamp(y, 0, 136);`],
    ['p', '<b>Step 3: something to collect.</b> Add these to the top, the end of <code>update()</code>, and <code>draw()</code>:'],
    ['code', `let coinX = 40, coinY = 40, score = 0;

// in update():
if (abs(x - coinX) < 8 && abs(y - coinY) < 8) {
  score++;
  coinX = rndi(150);
  coinY = 10 + rndi(124);
  sound(0, "E6", 0.1, 0.3);
}

// in draw(), after rectfill:
circfill(coinX + 4, coinY + 4, 3, 13);
print("SCORE " + score, 2, 2, 5);`],
    ['p', '<b>Step 4: a deadline.</b> Add <code>let timeLeft = 20 * 60;</code> at the top. In <code>update()</code>, do <code>if (timeLeft > 0) timeLeft--; else return;</code> before the movement. In <code>draw()</code>, show <code>ceil(timeLeft / 60)</code>. You now have a complete game: a goal, a challenge and a score.'],
    ['p', '<b>Step 5: make it yours.</b> Draw a sprite for the player and use <code>spr(1, x, y)</code> instead of the square. Speed up as the score grows. Add an enemy that chases you. Each small change teaches something new.'],

    ['h2', 'Sharing your game'],
    ['ul', [
      '<b>FILE → Save cart</b> downloads a <code>.json</code> file: your whole cart, ready to load again with <b>FILE → Open</b>.',
      '<b>PUBLISH</b> downloads a single <code>.html</code> file containing the console and your game. Anyone can double-click it to play, offline, with no install. Keyboard and gamepads work, and <b>F</b> toggles fullscreen.',
    ]],

    ['h2', 'Make it comfortable'],
    ['ul', [
      '<b>⚙ SETTINGS</b> changes the app theme, the code editor\'s colors, the font and the font size.',
      'The colored dots under the handheld change the <b>shell color</b>. <b>⛶ FULL</b> makes the screen fullscreen.',
      'Plug in a <b>gamepad</b> and press a button: the indicator under the console lights up, and it works in every game. Press <b>START</b> on it to run your game, just like the RUN button.',
    ]],

    ['h2', 'Where to go next'],
    ['p', 'New to making games? Read the <b>BASICS</b> lessons at the top of the list first: they explain the ideas behind everything here in plain words. Then pick any game below. The demo games are each small enough to read in one sitting.'],
    ['table', [['Lesson', 'You\'ll learn'],
      ['Star Lance', 'lists of objects, collisions, juice: the core of all action games'],
      ['Mossy Peaks', 'tile physics and game feel'],
      ['Thicket', 'map layers to hide under, scenes with fades, sparks and screen shake'],
      ['Hollow Grove', 'a world of rooms, combat, items'],
      ['Emberfall', 'scenes, transitions, dialog, data-driven RPG systems'],
      ['Gloomhold', 'raycasting: 3D from a 2D map'],
      ['Bricklight', 'velocity, bouncing, levels from text, saving a high score'],
      ['Tetrabyte', 'grids, rotation, timers'],
      ['Pipe Dreamer', 'bitmasks and following paths'],
      ['Neon Runner', 'scrolling worlds and procedural generation'],
      ['Burrow', 'A* pathfinding and enemy moods'],
      ['Starforge', 'turn-based phases, flood fill, utility AI'],
      ['Kart Kid', 'perspective projection: pseudo-3D roads'],
      ['Rhythm Ranger', 'timing, music in code, charts as data']]],
    ['h2', 'Editor tips'],
    ['ul', [
      '<b>Ctrl/Cmd+Enter</b> runs, <b>Esc</b> stops (when the editor isn\'t focused).',
      'The code editor has <b>Vim keybindings</b> (toggle with the VIM button). <code>:w</code> saves, <code>:run</code> runs.',
      'When a game crashes, the error appears under the console. Click it to jump to the line.',
      '<code>log(value)</code> prints anything to that same panel: the easiest way to debug.',
    ]],
  ],
};

// The LEARN tab's list, in sections. Within each section, lessons go from
// easiest to hardest: Beginner, Beginner+, Intermediate, then Advanced.
export const SECTIONS = [
  { title: 'BASICS: START HERE', lessons: BASICS },
  { title: 'BUILD ALONG', lessons: BUILD_ALONG },
  { title: 'TIPS AND TRICKS', lessons: TIPS },
  { title: 'ART AND SOUND: SPRITES, SFX, MUSIC', lessons: ART_SOUND },
  { title: 'UNDER THE HOOD: MATH, GRAPHICS, PHYSICS', lessons: UNDER_THE_HOOD },
  { title: 'TUTORIAL GAMES', about: 'Small games, each with a step-by-step lesson in LEARN.', lessons: [gettingStarted, shmup, thicket, platformer, adventure, rpg, raycaster] },
  { title: 'DEMO GAMES', about: 'Bigger, finished games to play and pull apart.', lessons: [bricklight, tetrabyte, pipes, runner, burrow, starforge, rhythm, wisp, cogworks, lanternVale, kart, bloomdeep, starwell, mrHat] },
];

// Every lesson, in order. Lessons without build() are reading only.
export const LESSONS = SECTIONS.flatMap((s) => s.lessons);
