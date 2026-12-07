// =====================================================================
//  Demo game: MR. HAT'S GREAT ADVENTURE (a platformer with a world map)
//  Coin Hop grown up: the same hero physics plus running and a dash
//  jump, 30 levels in six worlds, a world map to walk across, lives,
//  a pause menu, a title screen and a how-to-play guide.
//
//  The cart is built from Coin Hop (src/demo-cart.js) and then changed:
//    hero.js         Mr. Hat, built from parts: heads, bodies, eyes, propeller, portrait
//    enemies-a.js    the forest, desert and ice creatures
//    enemies-b.js    the underground, city and sky creatures
//    overworld.js    the world map's tiles, layout and level spots
//    music.js        a theme per world, the map and title tunes, and jingles
//    levels/*.js     five levels per world, as rows of letters
//    code-main.js    the game code: screens, moves, creatures, drawing
//    scenery.js      the painting kit: dithered skies, hills, mist, light and dark
//    scenes/*.js     each world's painted backdrop, light and weather
//
//  The cart's code is a header, then PART 1 (data written out from these
//  files, so the game can read it), then code-main.js, then the painting
//  kit (PART 13) and the six scenes (PART 14).
// =====================================================================

import { demoCart } from '../../demo-cart.js';
import { useSheet } from '../../cart.js';
import { paintHero, HERO_COPY, poseCode } from './hero.js';
import { CREATURES_A, paintCreaturesA } from './enemies-a.js';
import { CREATURES_B, paintCreaturesB } from './enemies-b.js';
import {
  paintOverworld, OVERWORLD_PALS, OVERWORLD_BG, OVERWORLD_ROWS, SPOTS,
  SPOT_OPEN, SPOT_DONE, SPOT_LOCKED, PATH_TILES,
} from './overworld.js';
import { addMusic, JINGLES, WORLD_SONGS, OVERWORLD_SONG, TITLE_SONG } from './music.js';
import { MAIN } from './code-main.js';
import { SCENERY_KIT, SCENES_LIST } from './scenery.js';
import FOREST_SCENE from './scenes/forest.js';
import DESERT_SCENE from './scenes/desert.js';
import ICE_SCENE from './scenes/ice.js';
import UNDERGROUND_SCENE from './scenes/underground.js';
import CITY_SCENE from './scenes/city.js';
import SKY_SCENE from './scenes/sky.js';
import forest from './levels/forest.js';
import desert from './levels/desert.js';
import ice from './levels/ice.js';
import underground from './levels/underground.js';
import city from './levels/city.js';
import sky from './levels/sky.js';

// The worlds in the order you play them: their names, their levels, and the sprite
// sheet each one's pictures are on. These, and LETTERS below, are written into PART 1
// of the cart's code, so this is the one place to change them.
const WORLD_NAMES = ['forest', 'desert', 'ice', 'underground', 'city', 'sky'];
const WORLD_LEVELS = [forest, desert, ice, underground, city, sky];
const WORLD_SHEETS = [6, 2, 1, 3, 5, 4];
const MAP_TOP = 18;   // the world map's first row in the MAP (rows 0-17 hold the level being played)

const CREATURES = { ...CREATURES_A, ...CREATURES_B };
// The letter each creature has in a level.
const LETTERS = {
  g: 'dog', f: 'flower', t: 'turtle', k: 'cactus', s: 'scorpion', p: 'spider',
  i: 'icecream', b: 'bear', n: 'snowman', m: 'cat', w: 'worker', r: 'bird', l: 'cloud', z: 'star',
};
const TILE_LETTERS = '.=#oGC';

// Check every level, so a mistake shows up when the cart is built, not halfway through playing.
function checkLevel(level, w, k) {
  const where = `${WORLD_NAMES[w]} level ${k + 1}`;
  const { rows } = level;
  if (rows.length !== 18) throw new Error(`${where} has ${rows.length} rows, not 18`);
  const width = rows[0].length;
  if (width < 20 || width > 128) throw new Error(`${where} is ${width} tiles wide: it must be 20 to 128 tiles wide`);
  let goals = 0, checkpoints = 0;
  rows.forEach((row, y) => {
    if (row.length !== width) throw new Error(`${where}: row ${y} is ${row.length} wide, not ${width}`);
    for (const ch of row) {
      if (ch === 'G') goals++;
      if (ch === 'C') checkpoints++;
      if (TILE_LETTERS.includes(ch)) continue;
      const kind = LETTERS[ch];
      if (!kind) throw new Error(`${where}: unknown letter "${ch}" in row ${y}`);
      if (!CREATURES[kind].sheets.includes(WORLD_SHEETS[w])) throw new Error(`${where}: no ${kind} pictures in this world`);
    }
  });
  if (goals !== 1) throw new Error(`${where} needs exactly one goal flag G (it has ${goals})`);
  if (checkpoints !== 1) throw new Error(`${where} needs exactly one checkpoint C (it has ${checkpoints})`);
}

// PART 1 of the cart's code: the data the game reads, written out as JavaScript.
function dataCode() {
  const levels = [];
  WORLD_LEVELS.forEach((list, w) => list.forEach((level, k) => {
    checkLevel(level, w, k);
    levels.push(`  { world: ${w}, num: ${k + 1}, last: ${k === list.length - 1}, name: ${JSON.stringify(level.name)}, rows: [\n` +
      level.rows.map((r) => `    "${r}",`).join('\n') + '\n  ] },');
  }));
  if (levels.length !== SPOTS.length) console.warn(`Mr. Hat: ${levels.length} levels but ${SPOTS.length} spots on the map`);
  const width = OVERWORLD_ROWS[0].length;
  const json = (v) => JSON.stringify(v);
  // One line per creature letter, saying which worlds it can appear in
  // (the worlds whose sheet has its pictures).
  const letterLines = Object.entries(LETTERS).map(([ch, kind]) => {
    const worlds = WORLD_SHEETS.flatMap((sheet, w) => CREATURES[kind].sheets.includes(sheet) ? [WORLD_NAMES[w]] : []);
    return `  ${ch}: ${json(kind)},`.padEnd(18) + `// ${worlds.join(', ')}`;
  });
  return `
// =============================================================
//  PART 1: THE GAME'S DATA
// =============================================================
// The levels. Each is 18 rows of letters (see PART 9 for what they mean).
// Change a letter, press RUN, and the level changes.
const LEVELS = [
${levels.slice(0, SPOTS.length).join('\n')}
];

// Which letter in a level stands for which creature. A creature can only go in the
// worlds listed next to it: those are the worlds whose sprite sheet has its pictures.
const LETTERS = {
${letterLines.join('\n')}
};

// The creatures' pictures: how many sprites wide and tall, and which sprite each pose starts at.
const CREATURES = ${json(Object.fromEntries(Object.entries(CREATURES).map(([k, { w, h, frames }]) => [k, { w, h, frames }])))};

// The sprite sheet each world's pictures are on, in the same order as WORLDS (PART 4).
// The forest uses sheet 6, a copy of sheet 0 with the forest creatures painted in,
// because on sheet 0 those sprites hold the title picture and the world map's tiles.
const WORLD_SHEETS = [${WORLD_SHEETS.join(', ')}];

// The world map: where each level's spot is (in tiles, from the map's top row),
// which tiles are road, the spot pictures, and the map's colors.
const SPOTS = ${json(SPOTS.slice(0, levels.length).map(([x, y]) => [x, y - MAP_TOP]))};
const ROAD_TILES = ${json(PATH_TILES)};
const SPOT_OPEN = ${SPOT_OPEN}, SPOT_DONE = ${SPOT_DONE}, SPOT_LOCKED = ${SPOT_LOCKED};
const WORLD_MAP_W = ${width};       // the world map's width, in tiles
const MAP_BG = ${OVERWORLD_BG};
const MAP_PALS = ${json(OVERWORLD_PALS)};

${poseCode()}
// Music: which song plays where (open the MUSIC tab to see them), and the
// short jingles, played on single channels with play().
const WORLD_SONGS = ${json(WORLD_SONGS)};
const OVERWORLD_SONG = ${OVERWORLD_SONG}, TITLE_SONG = ${TITLE_SONG};
const JINGLES = ${json(JINGLES)};
`;
}

const SCENES_HEADER = `
// =============================================================
//  PART 14: EACH WORLD'S SCENE
// =============================================================
// One object per world, in the order of WORLDS: back(), light(), front()
// and cycle() (see PART 13). Change a color in bands() or a number in
// ridge(), press RUN, and that world's sky or hills change.
`;

const HEADER = `// =============================================================
//  MR. HAT'S GREAT ADVENTURE
// =============================================================
// Mr. Hat sets off across six worlds: woods, sands, snowy peaks,
// deep caves, a big city and a kingdom in the clouds.
//
// Controls: arrows walk, hold X to run, Z jumps, ENTER pauses.
//   Z in the air        a double jump
//   X in the air        a dash jump: shoot forward
//   DOWN in the air     a ground pound
//   Z as you land       a bounce (after a ground pound: much higher!)
//
// This cart is big. Use the LEARN page ("Mr. Hat's Great Adventure")
// as a map. The parts are:
//   PART 1   data: the levels, creature letters and pictures, map spots, world sheets, jingles
//   PART 2   tuning numbers to play with
//   PART 3-4 pictures, worlds and creatures
//   PART 5   the game's state, init(), update() and draw()
//   PART 6-8 the title screen, how to play, the world map
//   PART 9   levels: copying letters into the MAP with mset()
//   PART 10  Mr. Hat's moves, and the creatures' moves
//   PART 11  pause, ouch, game over and level clear
//   PART 12  drawing a level
//   PART 13  painting the worlds: dithered skies, hills, light and dark
//   PART 14  each world's scene: its sky, hills, weather and light
`;

// Coin Hop's sheets came with pictures this game never draws: Coin Hop's far
// mountains and trees (sprite 96 and up), cartoon clouds on world sheets whose
// painted skies don't use them, and a few spare pieces. Clearing them leaves
// those sprites empty, ready for your own art, and the SPRITES tab easier to read.
// For each sheet: [first, last + 1] ranges of sprites to clear.
// (Found by playing every screen and level and noting every sprite drawn.)
const UNUSED_SPRITES = {
  0: [[42, 44], [49, 50], [97, 99], [100, 109], [112, 115], [116, 124], [128, 138], [144, 148],
      [149, 151], [152, 154], [204, 206], [220, 222], [237, 240], [253, 256]],
  1: [[64, 73], [80, 86], [97, 99], [112, 115], [128, 132], [144, 148], [204, 206], [220, 222], [237, 240], [253, 256]],
  2: [[64, 73], [80, 86], [112, 116], [128, 132], [144, 148], [204, 206], [220, 222], [237, 240], [253, 256]],
  3: [[64, 65], [66, 73], [81, 86], [96, 100], [112, 116], [128, 132], [144, 148], [204, 206], [220, 222], [237, 240], [253, 256]],
  4: [[64, 73], [80, 86], [204, 206], [220, 222], [237, 240], [253, 256]],
  5: [[64, 73], [80, 86], [96, 100], [112, 116], [128, 132], [144, 148], [204, 206], [220, 222], [237, 240], [253, 256]],
  6: [[73, 75], [89, 91], [97, 99], [112, 115], [128, 132], [144, 148], [204, 206], [220, 222], [224, 229], [237, 245], [253, 256]],
};

function clearUnused(cart) {
  for (const [n, list] of Object.entries(UNUSED_SPRITES)) {
    const sheet = useSheet(cart, +n);
    for (const [first, end] of list) {
      sheet.sprites.fill(0, first * 64, end * 64);
      sheet.spritePal.fill(0, first, end);
      sheet.flags.fill(0, first, end);
    }
  }
}

function build() {
  const cart = demoCart();
  cart.name = "mr. hat";

  paintHero(cart);                 // Mr. Hat's poses on sheet 0, in place of Coin Hop's hero
  cart.map.fill(0);                // an empty MAP: the levels are text in the code (PART 1), copied in one at a time
  paintOverworld(cart);            // the world map: its tiles on sheet 0, its layout in MAP rows 18-35

  // Sheet 6 is the forest's sheet. It starts as a copy of sheet 0, and the forest
  // creatures are painted onto it later (paintCreaturesA). They can't go on sheet 0
  // itself, because there sprites 64-255 hold the title picture and the map's tiles.
  const forest = useSheet(cart, 6);
  forest.sprites.set(cart.sprites);
  forest.flags.set(cart.flags);
  forest.spritePal.set(cart.spritePal);

  // Every world sheet needs Mr. Hat's poses that live above sprite 63.
  for (let n = 1; n <= 5; n++) {
    const sheet = useSheet(cart, n);
    for (const [first, end] of HERO_COPY) {
      sheet.sprites.set(cart.sprites.subarray(first * 64, end * 64), first * 64);
      sheet.spritePal.set(cart.spritePal.subarray(first, end), first);
    }
  }
  paintCreaturesA(cart);
  paintCreaturesB(cart);
  addMusic(cart);                  // songs 1-7 (song 0 is Coin Hop's tune: the forest's theme)
  clearUnused(cart);               // last: wipe the Coin Hop pictures this game never shows

  cart.code = HEADER + dataCode() + MAIN + SCENERY_KIT + SCENES_HEADER +
    [FOREST_SCENE, DESERT_SCENE, ICE_SCENE, UNDERGROUND_SCENE, CITY_SCENE, SKY_SCENE].join('') + SCENES_LIST;
  return cart;
}

export const lesson = {
  id: 'mr-hat',
  title: "Mr. Hat's Great Adventure",
  genre: 'Platformer',
  level: 'Intermediate',
  summary: 'Coin Hop grown into a full adventure: a title screen, a world map, 30 levels in six worlds, lives, a pause menu, running, dash jumps and fourteen creatures with ten different ways to move.',
  build,
  doc: [
    ['h1', "Mr. Hat's Great Adventure"],
    ['p', 'This is what Coin Hop grows into when you keep going: the same hero and the same jump maths, but now with a title screen, a world map, 30 levels, lives, a pause menu and a cast of creatures. Press RUN to play, then read on to see how each part works. The code is long, so the header at the top lists its PARTS: use your editor\'s search to jump to one.'],
    ['table', [
      ['Key', 'Does'],
      ['Arrows (D-pad)', 'Walk. On the map, walk along the road'],
      ['X (B), held', 'Run: faster, and running jumps go higher and farther'],
      ['Z (A)', 'Jump. Again in the air: a double jump'],
      ['X (B) in the air', 'A dash jump: shoot forward, nearly flat'],
      ['Down in the air', 'A ground pound'],
      ['Z just as you land', 'A bounce (after a ground pound, a huge one)'],
      ['Enter (START)', 'Pause'],
    ]],

    ['h2', '1. One variable for every screen'],
    ['p', 'A game with a title, a map and levels could get tangled. This one keeps it simple: a variable called <code>mode</code> says which screen is showing ("title", "map", "play", "pause", "died"...). <code>update()</code> and <code>draw()</code> just look at <code>mode</code> and call that screen\'s own functions, like <code>updateMap()</code> and <code>drawMap()</code>. Changing screen is one line: <code>mode = "pause"</code>. This is called a <b>state machine</b>, and almost every game has one.'],
    ['code', `function update() {
  if (mode === "title") updateTitle();
  else if (mode === "map") updateMap();
  else if (mode === "play") updatePlay();
  ...
}`],

    ['h2', '2. Thirty levels in a small map'],
    ['p', 'The MAP is 128×64 tiles: only room for about six Coin Hop levels. So the levels here are written as text in the code (PART 1), one string per row. When you enter a level, <code>startLevel()</code> reads the letters and copies them into the top 18 rows of the map with <code>mset()</code>. Only one level is in the map at a time. Letters that aren\'t tiles (the goal <code>G</code>, the checkpoint <code>C</code>, creature letters) are picked out and turned into objects instead.'],
    ['tip', 'Find the first level in <code>LEVELS</code> and change some <code>.</code> into <code>o</code>, then RUN: there are coins there now. Add an <code>f</code> on the row above the ground for a flower.'],

    ['h2', '3. A map you walk across'],
    ['p', 'The world map is drawn in the MAP tab below the level space (rows 18 to 35). Spots are the levels and road tiles join them. How does the game know which spot a road leads to? <code>findRoads()</code> runs once at the start and spreads out from every spot along road tiles, one step at a time, until it bumps into another spot. That\'s a <b>breadth-first search</b>. It remembers the path and the first direction, so pressing that direction walks Mr. Hat along the road.'],
    ['p', 'Your progress is kept with <code>save("mrhat", { progress, at })</code>, and <code>load()</code> gets it back next time, even after the game is closed.'],

    ['h2', '4. Running and the dash jump'],
    ['p', 'Walking sets the speed straight to <code>WALK</code>. Holding X adds <code>RUN_ACCEL</code> each frame until it reaches <code>RUN</code>. A jump starts a little faster for every bit of extra speed (<code>RUN_JUMP</code>), so a running jump rises from about 34 to 42 pixels and travels almost twice as far.'],
    ['p', 'The dash jump turns gravity off for <code>DASH_TIME</code> frames and sets the speed to <code>DASH_SPEED</code>. A <code>dashUsed</code> flag allows one per jump; landing (or stomping a creature) gives it back.'],
    ['table', [
      ['Move', 'Height', 'Distance'],
      ['Walking jump', '34 px', '44 px'],
      ['Running jump', '42 px', '82 px'],
      ['Running jump + double jump', '64 px', '116 px'],
      ['Walking jump + dash', '34 px', '87 px'],
      ['Running jump + double + dash', '63 px', '145 px'],
    ]],

    ['h2', '5. Ten ways to move'],
    ['p', 'Fourteen creatures share one function, <code>moveCritter()</code>, and ten kinds of movement. The <code>HOW</code> table says how each one moves: "walk", "chase", "hop", "pounce", "fly", "float", "zoom"... Some kinds are shared: the turtle, the scorpion, the bear and the worker all "walk", at different speeds. Each move is a few lines, so it\'s easy to read one at a time. Walkers check <code>blocked()</code> to turn round at walls and edges instead of walking off. The cat is a tiny state machine of its own: sit, crouch, leap. The worker is <code>tough</code> (a stomp bounces off his hard hat) and the star is <code>spiky</code> (never stomp a star).'],
    ['p', 'Everything bounces a little: walkers bob a pixel every few frames, hoppers squash when they land and stretch as they rise. Tiny movements like that make a game feel alive.'],

    ['h2', '6. Lives, pause and jingles'],
    ['p', 'Losing a life is its own mode, "died": Mr. Hat hops up and falls off the screen while a sad jingle plays, then <code>lives</code> goes down by one. At zero it\'s GAME OVER: back to the map with 5 lives, keeping your progress. Every 50 coins gives a life back.'],
    ['p', 'The jingles (in <code>JINGLES</code>) are short tunes played with <code>play()</code>, one line of notes per channel. The song has to stop first, because they use the same channels: <code>music()</code> with no number stops it. Retromium can\'t pause a song, so after a pause the world\'s theme starts again from the top.'],

    ['h2', '7. A hero made of parts'],
    ['p', 'Mr. Hat is 16 pixels wide and 24 tall, built like a paper doll. <code>drawMrHat()</code> draws a body, then a head on top of it, then a small layer with the whites of his eyes and his teeth, then his propeller. Why the extra layer? An 8×8 sprite can only use the 4 colors of one palette, and one of those is see-through. A face needs outline, skin, rosy red and white: one color too many. So the white is a second sprite, in a palette that has white, laid over the face. Old consoles used the same trick.'],
    ['p', 'Parts also save sprites: six heads and fifteen bodies make 23 poses, listed in <code>POSES</code>. Each pose says which body and head to use, how far to move the head (<code>hy: 1</code> makes it bob down while he runs) and how fast the propeller turns. His collision box is still the old 8×13 one, so his head sits above it; under a low ceiling he ducks instead of poking his head into the rock.'],
    ['tip', 'In <code>POSES</code>, change <code>idle</code> to <code>head: 10</code> (the happy head) and <code>face: 21</code> (just the teeth), then RUN: Mr. Hat grins while he waits. Set every <code>spin</code> to 1 and the propeller never stops whirring.'],

    ['h2', '8. Six sheets, one hero'],
    ['p', 'Each world\'s ground, scenery and creatures live on their own sprite sheet, swapped in with <code>bank()</code>. Mr. Hat\'s parts that sit above sprite 63 are copied onto every sheet so he looks the same everywhere. The forest plays on sheet 6, a copy of sheet 0, because sheet 0 keeps the title picture and the world map\'s tiles.'],

    ['h2', '9. Painting the worlds'],
    ['p', 'The sprites are the actors; the world behind them is painted in code, with the tricks from Lantern Vale. PART 13 is a small painting kit and PART 14 has one <b>scene</b> per world. A scene has up to four parts, and <code>drawLevel()</code> calls each at the right moment: <code>back()</code> paints the sky and far hills before anything else, <code>light()</code> adds light and shadow after the map, <code>front()</code> draws weather in front of everything, and <code>cycle()</code> changes palette colors on a timer.'],
    ['table', [
      ['Trick', 'How it works'],
      ['Dithering', 'Only 32 colors, so two colors are mixed by alternating pixels. <code>dith(x, y, amount)</code> uses a 4×4 pattern: with 0.5 half the pixels are on, spread out evenly'],
      ['Sky bands', '<code>bands()</code> fills stripes of color and melts each into the next with a dither, so a sky looks like a smooth gradient'],
      ['Hills', '<code>ridge()</code> draws one line per screen column. Its height comes from adding a few sine waves. Far hills scroll slowly (rate 0.1), near ones faster: that\'s parallax'],
      ['Light and shadow', '<code>pget()</code> reads a pixel, then <code>pset()</code> writes the color from <code>LIGHT</code> or <code>DARK</code>. <code>glow()</code> lightens a circle, <code>darken()</code> dims everything except near the lights'],
      ['Deep ground', '<code>groundDepth()</code> darkens each tile under the surface a little more, so the ground looks solid instead of flat'],
      ['Palette cycling', '<code>setpal()</code> on a timer changes a color everywhere it\'s used at once: twinkling, shimmering, glowing, with no extra drawing'],
    ]],
    ['p', 'Painting every pixel each frame sounds slow, but the screen is only 160×144 = 23,040 pixels. Even the busiest scene costs well under a millisecond of the 16.7 a frame has.'],
    ['tip', 'In the forest scene, change the colors in <code>bands()</code> to <code>[[10, 22], [30, 23], [62, 9], [92, 11]]</code> and RUN: the forest at sunset.'],

    ['h2', 'Things to try'],
    ['ul', [
      'Make Mr. Hat floaty: lower <code>GRAVITY</code> to 0.15, then raise <code>JUMP</code> until the jumps feel right again.',
      'Give the dash more power: set <code>DASH_TIME</code> to 20.',
      'Make a dog lazy: in <code>HOW</code>, lower its <code>run</code> to 0.6.',
      'Start with 9 lives: change <code>START_LIVES</code>.',
      'Design a level of your own: copy a level in <code>LEVELS</code> and change the letters. Spot n on the world map plays <code>LEVELS[n]</code>, so put your level in place of one in <code>LEVELS</code> to play it from that spot.',
    ]],
  ],
};
