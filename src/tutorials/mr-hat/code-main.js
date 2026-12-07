// =====================================================================
//  mr-hat/code-main.js: the game code of "Mr. Hat's Great Adventure"
// ---------------------------------------------------------------------
//  This is the part of the cart's code that a learner reads most: the
//  hero's moves (from Coin Hop, plus running), the screens (title, how
//  to play, the world map, playing, pause, died, game over) and how a
//  level made of letters is copied into the MAP with mset().
//
//  index.js puts the cart's code together: a header, the data written
//  out from the other files (LEVELS, the map's spots, the jingles), then
//  this. It is a plain string, so nothing here can import anything: the
//  console's functions (spr, btn, mset...) arrive as ordinary functions.
// =====================================================================

export const MAIN = `
// =============================================================
//  PART 2: TUNING. Try changing these, then press RUN again.
// =============================================================
// Speeds are in pixels per frame, and there are 60 frames a second.
// A jump that starts at speed v, slowed by gravity g each frame, rises about v*v / (2*g) pixels.
const GRAVITY = 0.2;       // added to the fall speed every frame
const MAX_FALL = 4;        // falls never get faster than this
const JUMP = 3.8;          // a jump: about 4 tiles high
const DOUBLE_JUMP = 3.2;   // the second jump, in the air: about 3 tiles more
const BOUNCE = 4.6;        // jump just as you land: about 6 tiles high
const POUND_BOUNCE = 5.4;  // jump just as a ground pound lands: about 9 tiles high
const BOUNCE_WINDOW = 6;   // frames after landing when a jump becomes a bounce
const POUND_HANG = 12;     // frames Mr. Hat stops in the air before a ground pound
const POUND_SPEED = 5;     // how fast a ground pound falls
const COYOTE = 5;          // frames after running off a ledge when you can still jump

const WALK = 1.2;          // walking speed
const RUN = 2.0;           // running speed (hold B, the X key)
const RUN_ACCEL = 0.05;    // how quickly a run speeds up from a walk (16 frames to full speed)
const RUN_JUMP = 0.5;      // extra jump speed for every pixel/frame faster than a walk
                           // (a full-speed run jumps at 3.8 + 0.4 = 4.2: about 5 tiles high)

const DASH_SPEED = 3.0;    // the dash jump: press B (X) in the air to shoot forward this fast...
const DASH_TIME = 12;      // ...for this many frames, nearly flat. Once per jump.

const START_LIVES = 5;     // lives at the start, and again after a GAME OVER
const MAX_LIVES = 9;       // extra lives from coins stop here
const COINS_FOR_LIFE = 50; // every 50 coins gives an extra life
const LEVEL_H = 18;        // every level is one screen tall; widths differ (20 to 128 tiles)

// =============================================================
//  PART 3: PICTURES
// =============================================================
// Mr. Hat's poses are names from POSES (PART 1); drawMrHat() puts the parts together.
const RUNNING = ["run1", "run2", "run3", "run4"];
const TWIRL = ["twirl1", "twirl2", "twirl3", "twirl4"];   // double jump: he spins right round
const POUND = ["pound", "pound2"];      // ground pound: curled up, legs flickering
const BOUNCING = ["bounce", "bounce2"]; // a bounce: stretched out, legs flickering
const FLAG = 1;                  // the goal flag (2x2 sprites)
const LIVES_ICON = 19;           // Mr. Hat's head, for the lives counter (8x8)
const PORTRAIT = 160;            // the big Mr. Hat on the title screen (4x4 sprites)...
const PORTRAIT_EYES = 73;        // ...and the whites of his eyes, drawn on top (2x2)
const COIN = 3;

// =============================================================
//  PART 4: WORLDS
// =============================================================
// Each world has its own sprite sheet (WORLD_SHEETS, in PART 1): bank() swaps in
// its ground, scenery and creatures, and setpal() repaints the palettes they use.
// sky, far: colors behind the level. drift: how fast the clouds drift (1 if missing).
// pals: the world's colors (the forest has none: it keeps the colors it started with).
// ledges: rows of floating blocks become platforms (see buildLedges).
const WORLDS = [
  { name: "LEAFY WOODS", sky: 21, far: 3 },
  { name: "SUNNY SANDS", sky: 21, far: 10,
    pals: { 0: [13, 28, 26], 4: [29, 11, 10], 6: [17, 15, 14], 7: [12, 7, 26] } },
  { name: "FROSTY PEAKS", sky: 20, far: 3,
    pals: { 0: [5, 21, 18], 4: [5, 20, 19], 6: [5, 25, 22], 7: [28, 27, 22] } },
  { name: "DEEP CAVES", sky: 22, far: 0, drift: 0.3, ledges: true,
    pals: { 0: [2, 1, 0], 4: [23, 22, 0], 6: [21, 20, 19], 7: [12, 27, 26] } },
  { name: "BIG CITY", sky: 18, far: 1, ledges: true,
    pals: { 0: [4, 3, 1], 4: [13, 2, 1], 6: [9, 7, 6], 7: [13, 15, 14] } },
  { name: "CLOUD KINGDOM", sky: 19, far: 19, ledges: true,
    pals: { 0: [5, 25, 24], 4: [13, 12, 11], 6: [17, 16, 15], 7: [28, 27, 26] } },
];

// =============================================================
//  PART 4b: CREATURES
// =============================================================
// Which letter in a level stands for which creature is LETTERS, in PART 1,
// next to the creatures' pictures (CREATURES).

// How each creature moves. The moves are written in moveCritter() (PART 10b).
//   walk    back and forth, turning at walls and edges
//   chase   walks, but runs at Mr. Hat when he comes near
//   still   stays put
//   hop     bounces along
//   dangle  goes up and down on a thread
//   slide   glides on the ice, speeding up and slowing down
//   pounce  sits, crouches when Mr. Hat comes near, then leaps at him
//   fly     flaps back and forth in a wavy line
//   float   drifts, and drops rain on Mr. Hat
//   zoom    twinkles, then streaks across the sky
// tough: stomping only bounces off (only a ground pound works).
// spiky: can't be stomped at all: keep away!
const HOW = {
  dog:      { move: "chase", speed: 0.5, run: 1.1 },
  flower:   { move: "still" },
  turtle:   { move: "walk", speed: 0.25 },
  cactus:   { move: "hop" },
  scorpion: { move: "walk", speed: 0.5 },
  spider:   { move: "dangle" },
  icecream: { move: "hop" },
  bear:     { move: "walk", speed: 0.3 },
  snowman:  { move: "slide" },
  cat:      { move: "pounce" },
  worker:   { move: "walk", speed: 0.4, tough: true },
  bird:     { move: "fly" },
  cloud:    { move: "float" },
  star:     { move: "zoom", spiky: true },
};
let drops;   // raindrops falling from clouds

// Scenery behind the level. Trees repeat every 512 pixels on long levels.
const CLOUDS = [
  { n: 64, x: 10, y: 14, w: 4, h: 2 }, { n: 70, x: 70, y: 30, w: 2, h: 1 },
  { n: 68, x: 110, y: 8, w: 2, h: 2 }, { n: 72, x: 150, y: 40, w: 1, h: 1 },
  { n: 64, x: 190, y: 26, w: 4, h: 2 }, { n: 70, x: 250, y: 12, w: 2, h: 1 },
  { n: 68, x: 280, y: 36, w: 2, h: 2 },
];
const TREES = [
  { n: 100, x: 36, w: 4, h: 4 }, { n: 108, x: 74, w: 1, h: 1 }, { n: 104, x: 104, w: 2, h: 4 },
  { n: 106, x: 126, w: 2, h: 2 }, { n: 104, x: 196, w: 2, h: 4 }, { n: 100, x: 216, w: 4, h: 4 },
  { n: 108, x: 262, w: 1, h: 1 }, { n: 106, x: 290, w: 2, h: 2 }, { n: 104, x: 352, w: 2, h: 4 },
  { n: 100, x: 396, w: 4, h: 4 }, { n: 108, x: 438, w: 1, h: 1 }, { n: 106, x: 470, w: 2, h: 2 },
];

// =============================================================
//  PART 5: THE GAME'S STATE
// =============================================================
// mode says which screen we're on. update() and draw() look at it and
// hand over to that screen's own functions. One variable, one screen at a time.
//   "title" "howto" "map" "play" "pause" "died" "over" "clear"
let mode;
let timer;       // counts frames on screens that wait (died, game over, level clear)
let menu;        // which line of a menu is picked
let page;        // which page of HOW TO PLAY
let lives, coins;
let progress;    // how many levels are beaten (level n is open when n <= progress)
let at;          // which spot on the world map Mr. Hat stands on
let current;     // the level being played (0-29), an index into LEVELS
let forestPals;  // the forest's colors, saved before any world repaints them

// in a level
let p;           // the player: x, y is the top-left of the 16x16 picture
let camX;
let lw;          // this level's width, in tiles
let score, total;
let goal, check, critters;

function init() {
  forestPals = {};
  for (const pal of [0, 4, 6, 7]) forestPals[pal] = [1, 2, 3].map((slot) => getpal(pal, slot));
  findRoads();
  // load() gets back what save() kept, even after the game was closed. A save
  // from an older version, or a broken one, could hold anything, so only trust
  // it if both numbers make sense: otherwise start from the first level.
  const saved = load("mrhat", null);
  const good = saved && Number.isInteger(saved.progress) && Number.isInteger(saved.at) &&
    saved.at >= 0 && saved.at <= saved.progress && saved.progress <= LEVELS.length && saved.at < LEVELS.length;
  progress = good ? saved.progress : 0;
  at = good ? saved.at : 0;
  lives = START_LIVES;
  coins = 0;
  toTitle();
}

function update() {
  if (mode === "title") updateTitle();
  else if (mode === "howto") updateHowto();
  else if (mode === "map") updateMap();
  else if (mode === "play") updatePlay();
  else if (mode === "pause") updatePause();
  else if (mode === "died") updateDied();
  else if (mode === "over") updateOver();
  else if (mode === "clear") updateClear();
}

function draw() {
  if (mode === "title") drawTitle();
  else if (mode === "howto") drawHowto();
  else if (mode === "map" || mode === "over") drawMap();
  else drawLevel();   // play, pause, died and clear all show the level
}

// Play one of the short tunes (died, pause...). They're written as notes for play(),
// one list per channel, so the song has to stop first: music() with no number stops it.
function jingle(name) {
  music();
  for (const j of JINGLES[name]) play(j.ch, j.notes, j.opts);
}

// Sheet 0 holds the title picture and the world map's tiles, and the forest's colors.
function useHomeSheet() {
  bank(0, 64, 255);
  for (const pal in forestPals) forestPals[pal].forEach((c, i) => setpal(+pal, i + 1, c));
}

function keepProgress() {
  save("mrhat", { progress, at });
}

// =============================================================
//  PART 6: THE TITLE SCREEN
// =============================================================
function titleMenu() {
  return progress > 0 ? ["CONTINUE", "HOW TO PLAY", "NEW GAME"] : ["START", "HOW TO PLAY"];
}

function toTitle() {
  mode = "title";
  menu = 0;
  camera();
  useHomeSheet();
  music(TITLE_SONG);
}

function updateTitle() {
  const items = titleMenu();
  if (btnp("up")) menu = (menu + items.length - 1) % items.length;
  if (btnp("down")) menu = (menu + 1) % items.length;
  if (btnp("a") || btnp("start")) {
    const pick = items[menu];
    sound(1, "C6", 0.1, 0.4, { duty: 1 });
    if (pick === "HOW TO PLAY") { mode = "howto"; page = 0; }
    else {
      if (pick === "NEW GAME") { progress = 0; at = 0; keepProgress(); }
      lives = START_LIVES;
      toMap();
    }
  }
}

function drawTitle() {
  cls(21);
  // clouds drift by behind everything
  for (const c of CLOUDS) {
    let x = (c.x - frame() / 4) % 320;
    if (x < -32) x += 320;
    spr(c.n, x, c.y + 40, { w: c.w, h: c.h });
  }
  // the ground: a row of grass tiles
  for (let x = 0; x < 160; x += 8) { spr(4, x, 128); spr(4, x, 136); }

  // the name, with a dark copy one pixel down and right as a shadow
  centre("MR. HAT'S", 9, 22, 2);
  centre("MR. HAT'S", 8, 7, 2);
  centre("GREAT ADVENTURE", 23, 22, 2);
  centre("GREAT ADVENTURE", 22, 8, 2);

  // Mr. Hat himself, bobbing gently: sin() goes smoothly between -1 and 1
  const bob = round(sin(t() * 1.2) * 2);
  spr(PORTRAIT, 64, 42 + bob, { w: 4, h: 4 });
  spr(PORTRAIT_EYES, 72, 58 + bob, { w: 2, h: 2 });   // the whites of his eyes, on top

  const items = titleMenu();
  items.forEach((item, i) => {
    const y = 84 + i * 10;
    const picked = i === menu;
    centre(item, y, picked ? 5 : 1);
    if (picked) print(">", (160 - textw(item)) / 2 - 8 + (frame() % 30 < 15 ? 0 : 1), y, 12);
  });
  centre("{DPAD} PICK   {A} OK", 120, 1);
}

// Print text in the middle of the screen.
function centre(text, y, c, scale = 1) {
  print(text, (160 - textw(text, scale)) / 2, y, c, scale);
}

// =============================================================
//  PART 7: HOW TO PLAY
// =============================================================
// Each page: a title, some lines, and pictures to show the move.
// hat: [pose, x, y], Mr. Hat in a pose (a list of poses is animated by anim()).
// pics: [sprite, x, y, palette], other pictures.
const PAGES = [
  { title: "WALK AND RUN", lines: [
      "{DPAD} LEFT AND RIGHT: WALK",
      "HOLD {B} TO RUN.",
      "A RUNNING JUMP GOES",
      "HIGHER AND FARTHER!",
    ], hat: [[RUNNING, 72, 98]] },
  { title: "JUMP", lines: [
      "{A}: JUMP",
      "{A} AGAIN IN THE AIR:",
      "A DOUBLE JUMP!",
    ], hat: [["rise", 56, 98], [TWIRL, 88, 90]] },
  { title: "GROUND POUND", lines: [
      "IN THE AIR, PRESS DOWN",
      "TO SLAM INTO THE GROUND.",
      "IT STOMPS CREATURES, TOO.",
    ], hat: [[POUND, 56, 94], ["squash", 88, 102]] },
  { title: "BOUNCE", lines: [
      "PRESS {A} JUST AS YOU LAND",
      "FOR A BIG BOUNCE.",
      "AFTER A GROUND POUND",
      "IT GOES EVEN HIGHER!",
    ], hat: [[BOUNCING, 72, 98]] },
  { title: "STAY ALIVE", lines: [
      "JUMP ON CREATURES' HEADS.",
      "DON'T FALL DOWN A PIT!",
      "TOUCH A RED FLAG: IF YOU",
      "FALL, YOU START FROM THERE.",
    ], pics: [[FLAG, 56, 98, 5], [FLAG, 88, 98, 2]] },
  { title: "THE WORLD MAP", lines: [
      "WALK TO A LEVEL, PRESS {A}.",
      "REACH THE FLAG TO OPEN",
      "THE NEXT ONE. {START} PAUSES.",
      "50 COINS: ONE MORE LIFE!",
    ], pics: [[LIVES_ICON, 64, 100], [COIN, 88, 100]] },
];

function updateHowto() {
  if (btnp("right") && page < PAGES.length - 1) { page++; sound(1, "E5", 0.08, 0.3, { duty: 1 }); }
  if (btnp("left") && page > 0) { page--; sound(1, "C5", 0.08, 0.3, { duty: 1 }); }
  if (btnp("b") || btnp("start") || (btnp("a") && page === PAGES.length - 1)) toTitle();
  else if (btnp("a")) page++;
}

function drawHowto() {
  cls(18);
  rectfill(4, 4, 152, 136, 0);
  rect(4, 4, 152, 136, 20);
  const pg = PAGES[page];
  centre("HOW TO PLAY", 10, 20);
  centre(pg.title, 22, 12, 2);
  pg.lines.forEach((line, i) => centre(line, 42 + i * 9, 5));
  for (const [pose, x, y] of pg.hat || []) drawMrHat(Array.isArray(pose) ? anim(pose, 8) : pose, x, y);
  for (const [n, x, y, pal] of pg.pics || []) {
    const big = n === FLAG;   // the flag is 16x16, the rest 8x8
    spr(n, x, y, big ? { w: 2, h: 2, pal } : {});
  }
  // the page dots, and arrows when there's more to see
  for (let i = 0; i < PAGES.length; i++) circfill(80 - PAGES.length * 4 + i * 8 + 4, 124, i === page ? 2 : 1, i === page ? 12 : 2);
  if (page > 0) print("<", 12, 122, 20);
  if (page < PAGES.length - 1) print(">", 144, 122, 20);
  print("{B} BACK", 12, 130, 2);
}

// =============================================================
//  PART 8: THE WORLD MAP
// =============================================================
// The world map is drawn in the MAP tab, below the level space (rows 18-35).
// Spots are the levels; roads join them. Mr. Hat walks from spot to spot
// along the road tiles. findRoads() works out, once, which spots each road
// joins, by spreading out from each spot along road tiles until it meets
// another spot. That's a "breadth-first search": it tries every tile 1 step
// away, then every tile 2 steps away, and so on.
const MAP_TOP = 18;
let roads;       // roads[i]: the roads leaving spot i, as { to, dir, path }
let walk;        // while walking: { path, i, to }
let hx, hy;      // Mr. Hat's place on the map, in pixels
let mapCam;

function isRoad(tx, ty) {
  if (tx < 0 || ty < 0 || tx >= WORLD_MAP_W || ty >= LEVEL_H) return false;
  return ROAD_TILES.includes(mget(tx, MAP_TOP + ty)) || spotAt(tx, ty) >= 0;
}
function spotAt(tx, ty) {
  return SPOTS.findIndex(([x, y]) => x === tx && y === ty);
}

function findRoads() {
  const DIRS = [["left", -1, 0], ["right", 1, 0], ["up", 0, -1], ["down", 0, 1]];
  roads = SPOTS.map(([sx, sy], from) => {
    const found = [];
    const came = {};                          // came["x,y"]: the tile we reached it from
    const queue = [[sx, sy]];
    came[sx + "," + sy] = "start";
    while (queue.length > 0) {
      const [x, y] = queue.shift();
      for (const [, dx, dy] of DIRS) {
        const nx = x + dx, ny = y + dy, key = nx + "," + ny;
        if (came[key] || !isRoad(nx, ny)) continue;
        came[key] = [x, y];
        const to = spotAt(nx, ny);
        if (to >= 0) {                        // a spot: the road ends here
          const path = [[nx, ny]];            // walk back to where we started
          let step = came[key];
          while (step !== "start") { path.unshift(step); step = came[step[0] + "," + step[1]]; }
          const [fx, fy] = path[1];             // the first step off the spot says the direction
          const dir = DIRS.find(([, ddx, ddy]) => ddx === fx - sx && ddy === fy - sy)[0];
          found.push({ to, dir, path: path.slice(1) });
        } else queue.push([nx, ny]);          // keep spreading along the road
      }
    }
    return found;
  });
}

function toMap() {
  mode = "map";
  walk = null;
  camera();
  useHomeSheet();
  for (const pal in MAP_PALS) MAP_PALS[pal].forEach((c, i) => setpal(+pal, i + 1, c));
  music(OVERWORLD_SONG);
  hx = SPOTS[at][0] * 8;
  hy = SPOTS[at][1] * 8;
}

function updateMap() {
  if (walk) {                                 // walking along a road, 1 pixel a frame
    const [tx, ty] = walk.path[walk.i];
    hx += sgn(tx * 8 - hx) * min(1, abs(tx * 8 - hx));
    hy += sgn(ty * 8 - hy) * min(1, abs(ty * 8 - hy));
    if (hx === tx * 8 && hy === ty * 8 && ++walk.i >= walk.path.length) {
      at = walk.to;
      walk = null;
      keepProgress();
    }
    return;
  }
  for (const r of roads[at]) {
    if (btnp(r.dir) || btn(r.dir)) {
      if (r.to > progress) { if (btnp(r.dir)) sound(0, "C3", 0.1, 0.3, { duty: 1 }); }   // locked
      else { walk = { path: r.path, i: 0, to: r.to }; return; }
    }
  }
  if (btnp("a") || btnp("start")) startLevel(at);
}

function drawMap() {
  cls(MAP_BG);
  mapCam = clamp(hx + 4 - 80, 0, WORLD_MAP_W * 8 - 160);
  camera(mapCam, -10);                        // 10 pixels down, under the top bar
  map(0, MAP_TOP, 0, 0, WORLD_MAP_W, LEVEL_H);
  SPOTS.forEach(([x, y], i) => {
    const pic = i < progress ? SPOT_DONE : i === progress ? SPOT_OPEN : SPOT_LOCKED;
    spr(pic, x * 8, y * 8);
  });
  // Mr. Hat: standing still blinks, walking runs, flipping to face the way he goes
  const pose = walk ? anim(RUNNING, 6) : anim(["idle", "idle", "idle", "idle", "idle", "blink"], 15);
  const facing = walk ? walk.path[walk.i][0] * 8 < hx : false;
  drawMrHat(pose, hx - 4, hy - 12, facing);

  camera();
  rectfill(0, 0, 160, 10, 0);
  print(label(at) + " " + WORLDS[LEVELS[at].world].name, 2, 3, 5);
  drawLives(126, 1);
  if (mode === "over") {
    rectfill(30, 56, 100, 30, 0);
    rect(30, 56, 100, 30, 8);
    centre("GAME OVER", 62, 8, 2);
    centre("BACK TO " + START_LIVES + " LIVES", 76, 4);
  } else if (!walk) {                         // Mr. Hat only ever stands on a level that's open
    rectfill(0, 134, 160, 10, 0);
    centre("{A} PLAY LEVEL " + label(at), 136, 12);
  }
}

// A level's name on screen: world number, dash, level number ("2-3")
function label(n) {
  return (LEVELS[n].world + 1) + "-" + LEVELS[n].num;
}

function drawLives(x, y) {
  spr(LIVES_ICON, x, y);
  print("x" + lives, x + 10, y + 2, 5);
}

// =============================================================
//  PART 9: LEVELS, FROM LETTERS TO THE MAP
// =============================================================
// Every level is a list of 18 strings in LEVELS (PART 1). The MAP only has
// room for a few levels, so the game keeps just one level in the map at a
// time: startLevel() copies the letters into the top rows with mset().
// Letters:  . empty   = ground   # block   o coin   G goal flag
//           C checkpoint   and the creatures' letters (LETTERS, PART 1)
const TILE_OF = { ".": 0, "=": 4, "#": 5, "o": COIN };

// The level's tiles, treating everything outside it as empty.
function tile(tx, ty) {
  if (tx < 0 || tx >= lw || ty < 0 || ty >= LEVEL_H) return 0;
  return mget(tx, ty);
}

function startLevel(n) {
  current = n;
  const L = LEVELS[n];
  const world = WORLDS[L.world];
  lw = L.rows[0].length;
  critters = [];
  drops = [];
  goal = null;
  check = null;
  score = 0;
  total = 0;
  // copy the letters into the map, and pick out the things that aren't tiles
  for (let y = 0; y < LEVEL_H; y++) {
    for (let x = 0; x < 128; x++) {         // all 128 columns, so a longer level before leaves nothing behind
      const ch = x < lw ? L.rows[y][x] : ".";
      mset(x, y, TILE_OF[ch] ?? 0);
      if (ch === "o") total++;
      if (ch === "G") goal = { x: x * 8, y: y * 8 - 8 };   // the flag is 16x16: its pole stands on this tile
      if (ch === "C") check = { x: x * 8, y: y * 8 - 8, reached: false };
    }
  }
  // load the world: its sheet of pictures and its colors
  const sheet = WORLD_SHEETS[L.world];
  bank(sheet, 4, 5);              // the ground and blocks
  bank(sheet, 64, 255);           // scenery and creatures (sprites 0-63, Mr. Hat and coins, stay)
  const pals = world.pals || forestPals;
  for (const pal in pals) pals[pal].forEach((c, i) => setpal(+pal, i + 1, c));
  if (world.ledges) buildLedges();
  placeCritters();
  respawn();
  mode = "play";
  music(WORLD_SONGS[L.world]);
}

// Turn each row of floating blocks (tile 5) into a ledge: a left end (224),
// middle pieces (225) and a right end (226), or one block (227) if it's alone,
// held up by a support (228, then 244) down to the ground.
function buildLedges() {
  for (let y = 0; y < 15; y++) {
    for (let x = 0; x < lw; x++) {
      if (tile(x, y) !== 5 || tile(x - 1, y) === 5) continue;
      let end = x;
      while (tile(end + 1, y) === 5) end++;
      if (end === x) mset(x, y, 227);
      else for (let i = x; i <= end; i++) mset(i, y, i === x ? 224 : i === end ? 226 : 225);
      const mid = flr((x + end) / 2);
      let sy = y + 1;
      while (sy < LEVEL_H && tile(mid, sy) === 0) sy++;
      if (sy < LEVEL_H && fget(tile(mid, sy), 0))
        for (let i = y + 1; i < sy; i++) mset(mid, i, i === y + 1 ? 228 : 244);
      x = end;
    }
  }
}

// Put every creature at its letter. Called when a level starts, and again after
// a lost life, so beaten creatures come back (like coins, they don't: those stay collected).
function placeCritters() {
  critters = [];
  drops = [];
  LEVELS[current].rows.forEach((row, y) => [...row].forEach((ch, x) => {
    const kind = LETTERS[ch];
    if (kind) critters.push(newCritter(kind, x * 8, (y + 1) * 8 - CREATURES[kind].h * 8));
  }));
}

// Put Mr. Hat at the start of the level, or by the checkpoint once it's touched.
function respawn() {
  const fromCheck = check && check.reached;
  p = { x: fromCheck ? check.x - 4 : 16, y: fromCheck ? check.y : 96, vx: 0, vy: 0,
        onGround: false, flip: false, air: 0, doubleUsed: false, pound: 0, poundT: 0,
        landed: 0, poundLanded: false, squash: 0, spin: false, spinT: 0, launch: false, buffer: 0,
        dash: 0, dashUsed: false };
  camX = clamp(p.x + 8 - 80, 0, lw * 8 - 160);
}

// =============================================================
//  PART 10: MR. HAT'S MOVES
// =============================================================
function solidAt(px, py) {
  return fget(tile(flr(px / 8), flr(py / 8)), 0);
}

// Mr. Hat is drawn 16x16, but only his body bumps into things:
// a box 8 pixels wide (x+4 to x+11) and 13 tall (y+3 to y+15).
function hits(x, y) {
  return solidAt(x + 4, y + 3) || solidAt(x + 11, y + 3) ||
         solidAt(x + 4, y + 9) || solidAt(x + 11, y + 9) ||
         solidAt(x + 4, y + 15) || solidAt(x + 11, y + 15);
}

// Jump from the ground. Jumping just after landing turns it into a bounce,
// and running makes it a little higher (RUN_JUMP).
function jump() {
  let speed = JUMP;
  if (p.landed > 0) speed = p.poundLanded ? POUND_BOUNCE : BOUNCE;
  const extra = max(0, abs(p.vx) - WALK) * RUN_JUMP;
  p.vy = -(speed + extra);
  p.launch = speed > JUMP;
  p.air = COYOTE; p.landed = 0; p.squash = 0; p.buffer = 0;
  if (speed > JUMP) {
    sound(1, "C5", 0.3, 0.6, { duty: 2, slide: 24 });
    burst(p.x + 8, p.y + 16, [5, 12, 13], 8, { speed: 1, life: 18 });
  } else sound(1, "C5", 0.15, 0.5, { duty: 1, slide: 12 });
}

// Mr. Hat just touched the ground, falling at this speed.
function land(speed) {
  const wasPound = p.pound > 0;
  p.pound = 0; p.doubleUsed = false; p.dashUsed = false; p.dash = 0; p.spin = false; p.launch = false;
  p.poundLanded = wasPound;
  p.landed = speed > 2 || wasPound ? BOUNCE_WINDOW : 0;
  if (wasPound) {
    p.squash = 14;      // squash 5 frames, spring up 5, crouch 4 (see drawHero)
    shake(2, 8);
    burst(p.x + 8, p.y + 16, [5, 4, 3], 10, { speed: 1.2, life: 20 });
    sound(3, "C2", 0.25, 0.8, { slide: -12 });
    sound(1, "G4", 0.2, 0.4, { duty: 1, slide: 12 });   // a springy "boing" on top of the thud
  } else if (speed > 2) {
    p.squash = 4;
    burst(p.x + 8, p.y + 16, [4, 3], 4, { speed: 0.6, life: 16 });
  }
  if (p.buffer > 0) jump();
}

function updatePlay() {
  if (btnp("start")) {                        // pause
    mode = "pause";
    menu = 0;
    jingle("pause");
    return;
  }

  // --- walk and run (not while pounding, or while a pound's landing squashes you) ---
  const stuck = p.pound > 0 || (p.poundLanded && p.squash > 9);
  const dir = btn("left") ? -1 : btn("right") ? 1 : 0;
  if (stuck) p.vx = 0;
  else if (p.dash > 0) p.vx = (p.flip ? -1 : 1) * DASH_SPEED;   // dashing: full speed ahead, no steering
  else if (dir !== 0) {
    p.flip = dir < 0;
    let top = btn("b") ? RUN : WALK;
    if (!p.onGround) top = max(top, abs(p.vx));   // in the air you keep your speed
    let speed = abs(p.vx);
    if (dir * p.vx <= 0 || speed < WALK) speed = WALK;          // starting, or turning round: walk at once
    else if (speed < top) speed = min(speed + RUN_ACCEL, top);  // speeding up into a run
    else speed = max(speed - 0.1, top);                         // let go of B: slow back to a walk
    p.vx = dir * speed;
  }
  else p.vx *= 0.7;   // friction

  // --- jump, double jump ---
  // A press that comes a little too early isn't lost: p.buffer remembers it for 4 frames,
  // and land() jumps (or bounces) if it's still there when Mr. Hat touches down.
  if (btnp("a")) {
    if (p.pound > 0) p.buffer = 4;               // mid-pound: keep it for the landing (a big bounce)
    else if (p.onGround || p.air < COYOTE) jump();
    // Falling, and at this speed the feet reach the ground within those 4 frames? Then the
    // press is meant for a bounce, not a double jump. (A fall only speeds up, so in 4 frames
    // it covers at least vy * 4 pixels.)
    else if (p.vy > 0 && hits(p.x, p.y + p.vy * 4 + 1)) p.buffer = 4;
    else if (!p.doubleUsed) {
      p.vy = -DOUBLE_JUMP; p.doubleUsed = true; p.spin = true; p.spinT = 0; p.launch = false;
      p.dash = 0;                                // a double jump ends a dash, so it gets its lift
      sound(1, "G5", 0.15, 0.5, { duty: 2, slide: 12 });
    } else p.buffer = 4;                         // no jumps left: maybe the ground is close
  }

  // --- dash jump: B in the air shoots Mr. Hat forward (once per jump) ---
  if (btnp("b") && !p.onGround && !p.dashUsed && p.pound === 0) {
    p.dash = DASH_TIME; p.dashUsed = true; p.spin = false; p.launch = false;
    sound(0, "E5", 0.2, 0.5, { duty: 2, slide: 12 });
    burst(p.x + (p.flip ? 14 : 2), p.y + 8, [5, 4], 6, { speed: 0.8, life: 14 });
  }

  // --- ground pound: stop in the air, then slam down ---
  if (btnp("down") && !p.onGround && p.pound === 0) {
    p.dash = 0;
    p.pound = 1; p.poundT = POUND_HANG; p.spin = false; p.launch = false;
    sound(0, "C6", 0.15, 0.4, { slide: -12 });
  }
  if (p.pound === 1) {
    p.vy = 0;
    if (--p.poundT === 0) { p.pound = 2; p.vy = POUND_SPEED; }
  } else if (p.pound === 2) p.vy = POUND_SPEED;
  else if (p.dash > 0) {                       // a dash ignores gravity: it drifts down very slowly
    p.vy = 0.3;
    if (--p.dash === 0) p.vx = (p.flip ? -1 : 1) * RUN;   // then carry on at running speed
    if (p.dash % 3 === 0) burst(p.x + (p.flip ? 14 : 2), p.y + 10, [5, 4], 1, { speed: 0.3, life: 10 });
  }
  else p.vy = min(p.vy + GRAVITY, MAX_FALL);

  // --- move on X, then on Y ---
  p.x += p.vx;
  if (hits(p.x, p.y)) {
    p.x -= p.vx;                               // back out, then creep up to the wall
    while (!hits(p.x + sgn(p.vx) * 0.5, p.y)) p.x += sgn(p.vx) * 0.5;
    p.vx = 0;
    p.dash = 0;                                // a dash into a wall stops there
  }
  p.x = clamp(p.x, -4, lw * 8 - 12);

  const wasInAir = !p.onGround, fallSpeed = p.vy;
  p.y += p.vy;
  if (hits(p.x, p.y)) {
    if (p.vy > 0) p.y = flr((p.y + 15) / 8) * 8 - 16;
    else p.y = flr((p.y + 3) / 8) * 8 + 5;
    p.vy = 0;
  }
  p.onGround = hits(p.x, p.y + 1);
  if (p.onGround) p.air = 0; else p.air++;
  if (p.landed > 0) p.landed--;
  if (p.squash > 0) p.squash--;
  p.spinT++;
  if (wasInAir && p.onGround && fallSpeed > 0) land(fallSpeed);
  if (p.buffer > 0 && p.pound === 0) p.buffer--;   // a pound keeps its press until it hits the ground

  if (p.y > 150) { die(); return; }   // fell down a pit

  for (const c of critters) if (c.alive && moveCritter(c)) { die(); return; }
  if (moveDrops()) { die(); return; }

  // --- coins (sprite flag 1) ---
  for (const cy of [p.y + 6, p.y + 13]) {
    const tx = flr((p.x + 8) / 8), ty = flr(cy / 8);
    if (fget(tile(tx, ty), 1)) {
      mset(tx, ty, 0);
      score++;
      coins++;
      if (coins % COINS_FOR_LIFE === 0) { lives = min(lives + 1, MAX_LIVES); oneUp(); }
      else play(1, "B5 E6 -", { bpm: 480, duty: 1, vol: 0.4 });
    }
  }

  // --- checkpoint and goal ---
  const body = { x: p.x + 4, y: p.y + 3, w: 8, h: 13 };
  if (check && !check.reached && overlap(body, { x: check.x + 2, y: check.y, w: 6, h: 16 })) {
    check.reached = true;
    play(1, "E5 G5 C6 -", { bpm: 480, duty: 1, vol: 0.4 });
    burst(check.x + 8, check.y + 4, [8, 12, 5], 12);
  }
  if (goal && overlap(body, { x: goal.x + 2, y: goal.y, w: 6, h: 16 })) {
    const lastInWorld = LEVELS[current].last;
    mode = "clear";
    timer = lastInWorld ? 300 : 180;
    jingle(lastInWorld ? "worldClear" : "clear");
    burst(goal.x + 8, goal.y, [12, 13, 5, 8], 24);
  }

  camX = clamp(p.x + 8 - 80, 0, lw * 8 - 160);
}

// An extra life! The jingle is played over the song's channels 0 and 1 only,
// so the bass and drums keep going.
function oneUp() {
  for (const j of JINGLES.oneUp) play(j.ch, j.notes, j.opts);
}

// =============================================================
//  PART 10b: HOW THE CREATURES MOVE
// =============================================================
function newCritter(kind, x, y) {
  const how = HOW[kind];
  return { kind, x, y, home: x, homeY: y, floor: y, vx: how.speed ?? 0.4, vy: 0,
           wait: 20 + (x % 30), squash: 0, state: "", timer: 0, alive: true, gone: 0, angry: false };
}

// Is there a wall just ahead of this creature, or a drop with no floor? Then it turns round.
function blocked(c) {
  const art = CREATURES[c.kind];
  const ahead = c.vx > 0 ? c.x + art.w * 8 : c.x - 1;
  const feet = c.y + art.h * 8;
  return solidAt(ahead, feet - 4) || !solidAt(ahead, feet + 1);
}

// Is there a wall just ahead of this creature, at its head or its feet? (For leaps.)
function wallAhead(c) {
  const art = CREATURES[c.kind];
  const ahead = c.vx > 0 ? c.x + art.w * 8 : c.x - 1;
  return solidAt(ahead, c.y + 4) || solidAt(ahead, c.y + art.h * 8 - 4);
}

// Move one creature. Returns true if it hurt Mr. Hat.
function moveCritter(c) {
  const how = HOW[c.kind], art = CREATURES[c.kind];
  const dx = p.x - c.x, dy = p.y - c.y;         // where Mr. Hat is, from the creature
  const near = abs(dx) < 56 && abs(dy) < 32;

  if (how.move === "walk" || how.move === "chase") {
    let speed = how.speed;
    if (how.move === "chase" && near) {           // the dog spots Mr. Hat and runs at him
      speed = how.run;
      c.vx = sgn(dx) * abs(c.vx);
    }
    c.vx = sgn(c.vx) * speed;
    if (blocked(c) || abs(c.x + c.vx - c.home) > 40) c.vx = -c.vx;
    else c.x += c.vx;
  } else if (how.move === "hop") {
    c.vy += 0.2;
    c.y += c.vy;
    if (c.y >= c.floor) {
      if (c.vy > 1) c.squash = 8;                  // just landed: squash for 8 frames
      c.y = c.floor; c.vy = 0;
      if (--c.wait <= 0) {
        c.vy = -2.6; c.wait = 30;
        if (abs(c.x - c.home) > 16 || blocked(c)) c.vx = -c.vx;
      }
    } else if (!blocked(c)) c.x += c.vx;
    if (c.squash > 0) c.squash--;
  } else if (how.move === "dangle") {
    c.y = c.floor - 48 + sin(t() * 1.5 + c.home) * 32;
  } else if (how.move === "slide") {
    // On ice you can't stop at once: speed up one way, slow down, glide back.
    c.vx += c.state === "left" ? -0.04 : 0.04;
    c.vx = clamp(c.vx, -1.3, 1.3);
    if (c.x - c.home > 32 || (c.vx > 0 && blocked(c))) c.state = "left";
    if (c.home - c.x > 32 || (c.vx < 0 && blocked(c))) c.state = "right";
    if (!blocked(c)) c.x += c.vx; else c.vx = 0;
  } else if (how.move === "pounce") {
    if (c.state === "") {                          // sitting, watching
      c.vx = sgn(dx) * 0.01;                       // (only used to face Mr. Hat)
      if (c.timer > 0) c.timer--;
      else if (near) { c.state = "crouch"; c.timer = 24; }
    } else if (c.state === "crouch") {              // wiggle... wiggle...
      if (--c.timer === 0) { c.state = "leap"; c.vx = sgn(dx) * 1.4; c.vy = -3; }
    } else {                                       // in the air
      c.vy = min(c.vy + 0.2, MAX_FALL);
      // Going up, only a wall stops it. Coming down, a missing floor ahead stops it too,
      // so it drops straight down (into the pit, if it leapt over one).
      if (c.vy < 0 ? !wallAhead(c) : !blocked(c)) c.x += c.vx;
      c.y += c.vy;
      if (c.vy > 0 && solidAt(c.x + 8, c.y + art.h * 8)) {   // landed on its feet
        c.y = flr((c.y + art.h * 8) / 8) * 8 - art.h * 8;
        c.state = ""; c.timer = 60; c.vy = 0;
      }
      if (c.y > 150) { c.alive = false; return false; }      // fell down a pit
    }
  } else if (how.move === "fly") {
    c.x += c.vx * 0.6 / abs(c.vx);
    if (abs(c.x - c.home) > 40) { c.vx = -c.vx; c.x = c.home + sgn(c.x - c.home) * 40; }
    c.y = c.homeY + sin(t() * 2 + c.home) * 8;
  } else if (how.move === "float") {
    c.x = c.home + sin(t() * 0.4 + c.home) * 24;
    c.vx = cos(t() * 0.4 + c.home);              // which way it's drifting (for flipping)
    c.angry = abs(dx) < 16 && dy > 0;              // Mr. Hat is right underneath!
    if (c.timer > 0) c.timer--;
    else if (c.angry) {
      drops.push({ x: c.x + 4, y: c.y + art.h * 8 - 4 });
      c.timer = 50;
      sound(2, "A5", 0.1, 0.3, { slide: -12 });
    }
  } else if (how.move === "zoom") {
    if (c.state === "") {                          // twinkling, waiting its turn
      if (++c.timer > 120) { c.state = "zoom"; c.vx = -2.2; c.vy = 1.4; }
    } else {                                       // streaking down and to the left
      c.x += c.vx; c.y += c.vy;
      if (c.y > 150 || c.x < -32) { c.state = ""; c.timer = 0; c.x = c.home; c.y = c.homeY; c.vx = -1; }
    }
  }

  // Did it touch Mr. Hat? Bodies only, not the empty corners of the pictures.
  const hero = { x: p.x + 4, y: p.y + 3, w: 8, h: 13 };
  const body = { x: c.x + 3, y: c.y + 4, w: art.w * 8 - 6, h: art.h * 8 - 4 };
  if (!overlap(hero, body)) return false;
  const fromAbove = p.vy > 0 && p.y + 15 < c.y + 10;
  if (how.spiky) return true;                      // ouch, whichever way
  if (how.tough && p.pound === 0 && fromAbove) {   // boing! off the hard hat
    p.y = min(p.y, c.y - 12);                      // lift clear of the hat, so the next frame isn't a bump
    p.vy = -3.5; p.doubleUsed = false; p.dashUsed = false;
    sound(3, "C5", 0.1, 0.4);
    return false;
  }
  if (p.pound > 0 || (!how.tough && fromAbove)) {  // stomp!
    c.alive = false;
    c.gone = 30;                                   // show the "stomped" picture for half a second
    if (p.pound === 0) { p.vy = -2.5; p.doubleUsed = false; p.dashUsed = false; }
    burst(c.x + art.w * 4, c.y + 8, [5, 12], 12);
    sound(3, "C3", 0.2, 0.5, { slide: -12 });
    return false;
  }
  return true;
}

// Raindrops fall until they hit the ground. Returns true if one hit Mr. Hat.
function moveDrops() {
  const hero = { x: p.x + 4, y: p.y + 3, w: 8, h: 13 };
  for (const d of drops) {
    d.y += 1.5;
    if (solidAt(d.x + 4, d.y + 6) || d.y > 150) d.dead = true;
    else if (overlap(hero, { x: d.x + 2, y: d.y + 2, w: 4, h: 5 })) return true;
  }
  drops = drops.filter((d) => !d.dead);
  return false;
}

// =============================================================
//  PART 11: PAUSE, OUCH, GAME OVER, LEVEL CLEAR
// =============================================================
const PAUSE_MENU = ["RESUME", "EXIT TO MAP"];

function updatePause() {
  if (btnp("up") || btnp("down")) menu = 1 - menu;
  if (btnp("start") || btnp("b") || (btnp("a") && menu === 0)) {
    mode = "play";
    music(WORLD_SONGS[LEVELS[current].world]);   // the song starts again from the top
  } else if (btnp("a") && menu === 1) toMap();
}

function die() {
  mode = "died";
  timer = 120;
  p.vy = -3.5;          // a little hop up... then down off the screen
  shake(3, 12);
  jingle("died");
}

function updateDied() {
  p.vy = min(p.vy + 0.15, MAX_FALL);
  p.y += p.vy;
  if (--timer > 0) return;
  lives--;
  if (lives > 0) {
    placeCritters();
    respawn();
    mode = "play";
    music(WORLD_SONGS[LEVELS[current].world]);
  } else {
    toMap();
    mode = "over";        // the map, with a GAME OVER sign on top for a while
    timer = 240;
    lives = START_LIVES;
    jingle("gameOver");
  }
}

function updateOver() {
  if (--timer <= 0 || (timer < 180 && (btnp("a") || btnp("start")))) toMap();
}

function updateClear() {
  if (--timer > 0) return;
  progress = max(progress, current + 1);   // the next level opens
  keepProgress();
  toMap();
}

// =============================================================
//  PART 12: DRAWING A LEVEL
// =============================================================
function drawLevel() {
  const scene = SCENES[LEVELS[current].world];
  if (scene.cycle) scene.cycle();    // palette cycling (PART 14)

  // the painted sky and far scenery, in screen space (PART 13 and 14)
  camera();
  viewX = 0;
  scene.back(camX);

  // trees, repeated every 512 pixels, skipped over pits
  camera(camX, 0);
  viewX = flr(camX);
  for (let rep = 0; rep < lw * 8; rep += 512) {
    for (const tr of TREES) {
      const x = tr.x + rep;
      if (x + tr.w * 8 < camX || x > camX + 160) continue;
      let ok = true;
      for (let i = 0; i < tr.w; i++) if (!fget(tile(flr(x / 8) + i, 15), 0)) ok = false;
      if (ok) spr(tr.n, x, 120 - tr.h * 8, { w: tr.w, h: tr.h });
    }
  }

  map(0, 0, 0, 0, lw, LEVEL_H);
  if (scene.light) scene.light(camX);   // shading and glows: after the map, before the characters
  if (goal) spr(FLAG, goal.x, goal.y, { w: 2, h: 2 });
  if (check) spr(FLAG, check.x, check.y, { w: 2, h: 2, pal: check.reached ? 2 : 5 });

  for (const c of critters) drawCritter(c);
  for (const d of drops) spr(CREATURES.cloud.frames.drop, d.x, d.y);

  drawHero();

  // weather and sparkles, in front of everything, in screen space
  camera();
  viewX = 0;
  if (scene.front) scene.front(camX);

  // the top bar, in screen space
  rectfill(0, 0, 160, 10, 0);
  spr(COIN, 2, 1);
  print(score + "/" + total, 13, 3, 13);
  print(label(current), 70, 3, 3);
  drawLives(126, 1);

  if (mode === "pause") {
    rectfill(40, 50, 80, 44, 0);
    rect(40, 50, 80, 44, 20);
    centre("PAUSED", 56, 20, 2);
    PAUSE_MENU.forEach((item, i) => {
      centre(item, 72 + i * 10, i === menu ? 5 : 2);
      if (i === menu) print(">", 80 - textw(item) / 2 - 8, 72 + i * 10, 12);
    });
  } else if (mode === "clear") {
    const msg = current === LEVELS.length - 1 ? "YOU WIN!" : LEVELS[current].last ? "WORLD CLEAR!" : "LEVEL CLEAR!";
    centre(msg, 50, frame() % 20 < 10 ? 12 : 5, 2);
    if (score === total && total > 0) centre("ALL COINS!", 70, 13);
  }
}

// Each creature's picture depends on how it moves. Everything bobs a little, for a bouncy look.
function drawCritter(c) {
  const how = HOW[c.kind], art = CREATURES[c.kind], f = art.frames;
  let n, bob = 0, w = art.w;
  if (!c.alive) {                                  // just stomped: squashed for a moment, then gone
    if (c.gone <= 0) return;
    c.gone--;
    n = f.stomped;
  }
  else if (how.move === "hop") n = c.squash > 0 ? f.squash : c.vy < 0 ? f.stretch : f.stand;
  else if (how.move === "pounce") n = c.state === "leap" ? f.leap : c.state === "crouch" ? f.crouch : f.sit;
  else if (how.move === "float") n = c.angry ? f.move[1] : f.move[0];
  else if (how.move === "zoom" && c.state === "zoom") { n = f.streak; w = f.streakW || art.w; }
  else {
    n = anim(f.move, how.move === "chase" && abs(c.vx) > 0.6 ? 5 : 10);
    if (how.move !== "fly" && how.move !== "zoom") bob = flr(frame() / 10 + c.home) % 2;   // a little hop in each step
  }
  if (c.kind === "spider") line(c.x + 7, 10, c.x + 7, c.y, 4);   // the spider's thread
  if (c.state === "crouch") bob = frame() % 4 < 2 ? 1 : 0;        // the cat's wiggle
  spr(n, c.x, c.y - bob, { w, h: art.h, flipX: c.vx < 0 });
}

// Mr. Hat's picture depends on what he's doing. Some moves pick their picture
// from a timer, so the animation starts at its first picture every time.
function drawHero() {
  let pose, lift = 0;
  if (mode === "died") {
    // the propeller pops off and flies away, spinning, while he falls
    const up = (120 - timer) * 1.5;
    spr(PROPELLER[frame() % 4], p.x + 4, p.y - 14 - up);
    pose = "dead";
  }
  else if (p.pound === 1) {                       // a quick twirl, then curl up
    const t = POUND_HANG - p.poundT;
    pose = t < 8 ? TWIRL[flr(t / 2)] : "pound";
  }
  else if (p.pound === 2) pose = anim(POUND, 3);
  else if (p.squash > 0) {
    if (!p.poundLanded) pose = "land";
    else if (p.squash > 9) pose = "squash";                  // squashed flat...
    else if (p.squash > 4) { pose = "stretch"; lift = 2; }  // ...springing up, 2 pixels off the ground...
    else pose = "land";                                      // ...and settling down
  }
  else if (p.dash > 0) pose = anim(["dash1", "dash2"], 3);   // the dash jump: leaning forward
  else if (!p.onGround) {
    if (p.spin && p.spinT < 16) pose = TWIRL[flr(p.spinT / 4)];
    else if (p.launch && p.vy < -1.5) pose = anim(BOUNCING, 4);
    else pose = p.vy < 0 ? "rise" : "fall";
  }
  else if (abs(p.vx) > 0.3) pose = anim(RUNNING, abs(p.vx) > WALK + 0.2 ? 4 : 6);   // legs go faster when running
  else pose = anim(["idle", "idle", "idle", "idle", "idle", "idle", "idle", "idle", "idle", "blink"], 12);
  // His collision box is only 13 pixels tall, but his head goes higher.
  // Under a low ceiling he ducks, so his head never pokes into the rock.
  if (p.onGround && mode !== "died" && (solidAt(p.x + 4, p.y - 4) || solidAt(p.x + 11, p.y - 4))) pose = "duck";
  drawMrHat(pose, p.x, p.y - lift, p.flip);
}

// Draw Mr. Hat in a pose from POSES (PART 1), built from parts like a paper
// doll: body, then head, then the eye whites or teeth, then the propeller.
// x, y is the top-left of his 16x16 collision area; the head sits above it.
function drawMrHat(name, x, y, flip = false) {
  const ps = POSES[name];
  if (ps.flip) flip = !flip;
  const hx = flip ? -ps.hx : ps.hx;               // a head leaning forward leans the other way
  const headY = y - (ps.tall ? 16 : 8) + ps.hy;
  spr(ps.body, x, ps.tall ? y : y + 8, { w: 2, h: ps.tall ? 2 : 1, flipX: flip });
  spr(ps.head, x + hx, headY, { w: 2, h: 2, flipX: flip });
  if (ps.face) spr(ps.face, x + hx + 4, headY + 9, { flipX: flip });
  if (ps.spin) spr(PROPELLER[flr(frame() / ps.spin) % 4], x + hx + 4, headY - 6);
}
`;
