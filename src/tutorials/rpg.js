// =====================================================================
//  Tutorial: EMBERFALL (a small overworld RPG with turn-based battles)
// =====================================================================

import { makeCart, sprite, bigSprite, spriteBlock, flags, asciiMap, pattern, song, seq, rep } from './util.js';

const CODE = `// =============================================
//  EMBERFALL: a tiny overworld RPG
// =============================================
// Open the LEARN tab for the full walkthrough!
//
// ON THE MAP   arrows walk, hold X (B) to run,
//              Z (A) talks, reads signs, opens chests,
//              ENTER (START) shows your party.
// IN BATTLE    up/down choose, Z confirms, X goes back.
//
// A wyrm has woken in the Ember Cave and the valley is
// drying up. Explore, win random battles to grow stronger,
// rest at the inn, buy potions... then go into the cave.
//
// The code is split into sections:
//   1. DATA        tables that describe the whole game
//   2. STATE       the variables that change while playing
//   3. MAIN LOOP   init / update / draw, one branch per scene
//   4. TRANSITIONS fades and the battle "swirl"
//   5. DIALOG      text boxes and YES / NO questions
//   6. OVERWORLD   walking, warps, people, chests, encounters
//   7. BATTLE      the turn-based battle system
//   8. DRAWING     windows, the map, the battle screen

// =============================================
//  1. DATA
// =============================================

// ---------- the world ----------
// Each area is a rectangle of the tile map, measured in tiles.
// Open the MAP tab: the overworld is on the left, then the
// town, then the cave.
const AREAS = {
  world: { x: 0,  y: 0, w: 40, h: 32, song: 0, name: "THE EMBER VALE" },
  town:  { x: 40, y: 0, w: 20, h: 18, song: 1, name: "BRAMBLEWICK" },
  cave:  { x: 60, y: 0, w: 40, h: 18, song: 4, name: "EMBER CAVE" },
};

// Step onto tile (x, y) and you appear at (tx, ty) in another area.
const WARPS = [
  { x: 7,  y: 5,  to: "town",  tx: 49, ty: 16 },  // the town on the overworld
  { x: 49, y: 17, to: "world", tx: 7,  ty: 6 },   // the town gate (2 tiles wide)
  { x: 50, y: 17, to: "world", tx: 7,  ty: 6 },
  { x: 32, y: 10, to: "cave",  tx: 61, ty: 9 },   // the cave mouth
  { x: 60, y: 9,  to: "world", tx: 32, ty: 11 },  // the way out of the cave
];

const INN_SPOT = { area: "town", x: 43, y: 5 };  // where you wake up after losing
const INN_COST = 8;
const POTION_COST = 12;

// People. kind "talk" just talks, "inn" and "shop" ask a
// question, "boss" starts the final battle. pal is optional.
const PEOPLE = [
  { x: 43, y: 4, spr: 6, kind: "inn" },
  { x: 56, y: 4, spr: 7, kind: "shop" },
  { x: 49, y: 8, spr: 5, kind: "talk", text: [
    "ELDER: SO YOU'RE THE ONES WHO ANSWERED OUR CALL. A WYRM HAS WOKEN IN THE EMBER CAVE, EAST ACROSS THE RIVER.",
    "ITS FIRE IS DRYING UP OUR FIELDS. YOU'RE NOT STRONG ENOUGH TO FACE IT YET. FIGHT IN THE FIELDS AND THE FOREST FIRST, AND REST AT THE INN WHEN YOU'RE HURT.",
  ] },
  { x: 54, y: 12, spr: 8, kind: "talk", text: [
    "THE OLD FOREST SOUTH OF HERE IS FULL OF BATS. THEY SAY A TRAVELER DROPPED A CHEST SOMEWHERE IN THERE.",
  ] },
  { x: 44, y: 12, spr: 8, pal: 0, kind: "talk", text: [
    "HUNTER: STAY ON THE ROADS IF YOU WANT TO AVOID MONSTERS. THEY ONLY JUMP OUT OF THE GRASS.",
    "AND HOLD {B} TO RUN. YOUR BOOTS WILL THANK YOU.",
  ] },
  { x: 96, y: 8, spr: 36, pal: 5, big: true, kind: "boss" },
];

// Signs: "x,y" -> what they say.
const SIGNS = {
  "8,15":  "NORTH: BRAMBLEWICK. EAST: THE EMBER CAVE. SOUTH: THE OLD FOREST.",
  "31,12": "DANGER! EMBER CAVE. NOBODY WHO WENT IN HAS COME BACK OUT.",
  "48,15": "WELCOME TO BRAMBLEWICK! INN TO THE NORTH-WEST, SHOP TO THE NORTH-EAST.",
};

const CHESTS = [
  { x: 4,  y: 27, potions: 2, gold: 0 },   // deep in the forest
  { x: 72, y: 14, potions: 1, gold: 50 },  // a side tunnel in the cave
];

// ---------- random battles ----------
// The ground tile's sprite flags pick the table:
// flag 1 = fields, flag 2 = forest, flag 3 = cave. Roads have none.
const ENCOUNTERS = {
  1: [["SLIME"], ["SLIME", "SLIME"], ["BAT"], ["SLIME", "BAT"]],
  2: [["BAT", "BAT"], ["SLIME", "BAT", "SLIME"], ["BAT", "BAT", "BAT"]],
  3: [["MAGMA"], ["MAGMA", "BAT"], ["MAGMA", "MAGMA"], ["BAT", "MAGMA", "BAT"]],
};
const SAFE_STEPS = 6;          // no battle for this many steps after the last one
const ENCOUNTER_RATE = 1 / 14; // after that, this chance on every step

// battle background colors for each zone (4 = the wyrm's lair)
const BACKDROPS = {
  1: { sky: 20, ground: 15, edge: 16 },
  2: { sky: 14, ground: 30, edge: 15 },
  3: { sky: 1,  ground: 26, edge: 27 },
  4: { sky: 6,  ground: 10, edge: 11 },
};

// ---------- battle ----------
const SPELLS = {
  FIRE: { cost: 4,  power: 16, target: "enemy", color: 8 },
  BOLT: { cost: 7,  power: 10, target: "all",   color: 12 },
  CURE: { cost: 5,  power: 24, target: "ally",  color: 16 },
  AURA: { cost: 10, power: 16, target: "party", color: 16 },
};

// In battle, every fighter is drawn with palette 7, recolored just for them:
// colors are [outline, main color, light color]. That's how MAGMA can be
// the slime's drawing in fire colors, and why the heroes can have more
// colors in battle than on the map.
// frames = [idle, idle 2, attack]: the first sprite of each picture.
// size = 2 for 16x16 pictures, 4 for 32x32.
const MONSTERS = {
  SLIME: { frames: [76, 78, 108],   size: 2, colors: [14, 16, 17], hp: 20,  atk: 9,  def: 2, spd: 3, exp: 6,  gold: 3 },
  BAT:   { frames: [110, 140, 142], size: 2, colors: [22, 23, 25], hp: 16,  atk: 10, def: 1, spd: 9, exp: 7,  gold: 4 },
  MAGMA: { frames: [76, 78, 108],   size: 2, colors: [6, 11, 13],  hp: 42,  atk: 15, def: 5, spd: 4, exp: 16, gold: 9 },  // the slime, recolored!
  WYRM:  { frames: [160, 160, 164], size: 4, colors: [0, 11, 13],  hp: 320, atk: 22, def: 9, spd: 6, exp: 0,  gold: 0, boss: true },
};
const FLASH = [5, 5, 5];   // everyone turns white for a moment when hit

// Heroes: starting stats, how much they grow each level,
// and spells they learn at certain levels. spr is their 8x8 map sprite;
// battle is the first of their six 16x16 battle frames (see POSE).
const HEROES = [
  { name: "KNIGHT", spr: 1, battle: 64,  colors: [18, 4, 19],  hp: 60, mp: 0,  atk: 13, def: 7, mag: 2,  spd: 5, spells: [],
    grow: { hp: 10, mp: 0, atk: 3, def: 2, mag: 0 }, learn: {} },
  { name: "MAGE",   spr: 2, battle: 96,  colors: [22, 23, 29], hp: 32, mp: 24, atk: 5,  def: 3, mag: 13, spd: 8, spells: ["FIRE"],
    grow: { hp: 5, mp: 4, atk: 1, def: 1, mag: 3 }, learn: { 3: "BOLT" } },
  { name: "CLERIC", spr: 3, battle: 128, colors: [26, 5, 29],  hp: 42, mp: 20, atk: 7,  def: 5, mag: 9,  spd: 6, spells: ["CURE"],
    grow: { hp: 7, mp: 4, atk: 2, def: 1, mag: 2 }, learn: { 4: "AURA" } },
];

// Total EXP needed to reach the next level: 12, 36, 72, 120, 180...
const expFor = (level) => 6 * level * (level + 1);

// A hero's battle frames, in order on the sprite sheet (2 sprites apart)
const POSE = { idle: 0, breathe: 1, windup: 2, strike: 3, cheer: 4, down: 5 };

// where monsters stand, by how many there are (the boss stands alone)
const FOE_SPOTS = [[], [[30, 44]], [[16, 34], [44, 58]], [[12, 28], [46, 46], [14, 68]]];
const BOSS_SPOT = [14, 36];
const MAIN_MENU = ["FIGHT", "MAGIC", "ITEM", "DEFEND", "RUN"];

// =============================================
//  2. STATE
// =============================================

let scene;        // "title" | "map" | "battle" | "end"
let party, gold, potions;
let opened;       // chests already opened: { "x,y": true }

// the overworld
let area;         // the AREAS entry we're in
let player;       // { tx, ty, px, py, dx, dy, moving, speed, flip }
let steps;        // steps since the last battle
let banner;       // frames left to show the area's name
let showParty;    // is the START window open?

// overlays that sit on top of any scene
let talk;         // the open text box (see DIALOG)
let fade;         // the running transition (see TRANSITIONS)

// the battle
let foes, zone, state, timer, heroIndex, mode, cursor, targets, choice;
let actions, queue, message, popups, report, escaped;
let act;          // the action being acted out right now (see "acting it out")
let shine;        // frames of white screen flash left (lightning!)

// =============================================
//  3. MAIN LOOP
// =============================================

function init() {
  party = HEROES.map((h, i) => ({
    ...h, maxHp: h.hp, maxMp: h.mp, spells: [...h.spells],
    level: 1, exp: 0, defending: false, flash: 0, hero: true,
    x: 126, y: 30 + i * 22,   // where they stand in battle
  }));
  gold = 30;
  potions = 2;
  opened = {};
  popups = [];
  foes = [];
  act = null;
  shine = 0;
  steps = 0;
  banner = 0;
  talk = null;
  fade = null;
  showParty = false;
  area = AREAS.town;
  player = { tx: 0, ty: 0, px: 0, py: 0, dx: 0, dy: 1, moving: 0, speed: 1, flip: false };
  scene = "title";
  music(0);
}

function update() {
  tickEffects();
  if (fade) { updateFade(); return; }   // the game freezes while the screen changes
  if (talk) { updateTalk(); return; }   // ...and while someone is talking
  if (scene === "title") { if (btnp("start") || btnp("a")) startGame(); }
  else if (scene === "map") updateMap();
  else if (scene === "battle") updateBattle();
  else if (scene === "end") { if (btnp("start")) init(); }
}

function draw() {
  camera();
  if (scene === "title") drawTitle();
  else if (scene === "map") drawWorld();
  else if (scene === "battle") drawBattle();
  else drawEnd();
  camera();
  if (talk) drawTalk();
  if (fade) drawFade();
}

function startGame() {
  sound(1, "C5", 0.3, 0.4, { duty: 1, slide: 12 });
  transition("fade", () => {
    scene = "map";
    enterArea("town", 49, 10);
    player.dy = -1;
    say([
      "YOUR PARTY ARRIVES IN BRAMBLEWICK. SMOKE RISES FROM THE MOUNTAINS IN THE EAST...",
      "TALK TO THE ELDER BY THE POND. (FACE SOMEONE AND PRESS {A}.)",
    ]);
  }, 60);
}

// Little animations that keep running whatever else is happening.
function tickEffects() {
  for (let i = popups.length - 1; i >= 0; i--) {
    popups[i].y -= 0.4;
    if (--popups[i].life <= 0) popups.splice(i, 1);
  }
  for (const f of [...party, ...foes]) {
    if (f.flash > 0) f.flash--;
    if (f.dying > 0) f.dying--;
  }
  if (shine > 0) shine--;
  if (banner > 0) banner--;
}

// =============================================
//  4. TRANSITIONS
// =============================================
// transition(kind, middle, frames): cover the screen, call
// middle() when it is completely covered (swap scenes there,
// so the player never sees the switch), then uncover it.

function transition(kind, middle, frames = 40) {
  fade = { kind, middle, t: 0, frames };
}

function updateFade() {
  fade.t++;
  if (fade.t === fade.frames / 2) fade.middle();
  if (fade.t >= fade.frames) fade = null;
}

// The order in which the pixels of each 4x4 block go dark. Filling
// them in this order looks like a smooth fade using only solid
// colors: "ordered dithering", used all over 8-bit games.
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

function dither(amount, color) {
  const level = flr(amount * 16);
  if (level <= 0) return;
  if (level >= 16) { rectfill(0, 0, 160, 144, color); return; }
  for (let y = 0; y < 144; y++)
    for (let x = 0; x < 160; x++)
      if (BAYER[(y % 4) * 4 + (x % 4)] < level) pset(x, y, color);
}

function drawFade() {
  const half = fade.frames / 2;
  if (fade.kind === "battle" && fade.t < half) {
    // the classic battle intro: the screen flashes, then black bars slam shut
    const flashes = half / 2;
    if (fade.t < flashes) { if (fade.t % 8 < 4) dither(0.5, 5); return; }
    const w = ceil((fade.t - flashes) / (half - flashes) * 160);
    for (let i = 0; i < 18; i++) {
      if (i % 2) rectfill(0, i * 8, w, 8, 0);
      else rectfill(160 - w, i * 8, w, 8, 0);
    }
    return;
  }
  // 0 -> 1 in the first half (fade out), 1 -> 0 in the second (fade in)
  const amount = fade.t < half ? fade.t / half : (fade.frames - fade.t) / half;
  dither(amount, 0);
}

// =============================================
//  5. DIALOG
// =============================================
// say(text, done): open a text box. text is a string or a list of
// strings. Long text is word-wrapped and split into pages of 3
// lines. done() runs when the box closes.
// ask(text, done): the same, but the last page has a YES / NO
// choice, and done(answer) gets true or false.

const LINE_CHARS = 37;   // 148 pixels / 4 pixels per letter

function wrapText(text) {
  const out = [];
  let line = "";
  for (const word of text.split(" ")) {
    if (line && (line + " " + word).length > LINE_CHARS) { out.push(line); line = word; }
    else line = line ? line + " " + word : word;
  }
  if (line) out.push(line);
  return out;
}

function say(text, done, asking = false) {
  const pages = [];
  for (const para of [].concat(text)) {
    const rows = wrapText(para);
    for (let i = 0; i < rows.length; i += 3) pages.push(rows.slice(i, i + 3));
  }
  talk = { pages, page: 0, shown: 0, done, asking, yes: true };
}

function ask(text, done) { say(text, done, true); }

function updateTalk() {
  const total = talk.pages[talk.page].join("").length;
  if (talk.shown < total) {
    // the typewriter: one more letter each frame. Z shows the whole page at once.
    if (btnp("a") || btnp("b")) talk.shown = total;
    else talk.shown++;
    if (frame() % 4 === 0) sound(1, "A5", 0.02, 0.1, { duty: 0 });
    return;
  }
  const last = talk.page === talk.pages.length - 1;
  if (last && talk.asking) {
    if (btnp("up") || btnp("down") || btnp("left") || btnp("right")) { talk.yes = !talk.yes; beep(); }
    if (btnp("b")) talk.yes = false;    // B always means NO
  }
  if (!btnp("a") && !btnp("b")) return;
  beep();
  if (!last) { talk.page++; talk.shown = 0; return; }
  const finished = talk;
  talk = null;                          // close first: done() may open a new box
  if (finished.done) finished.done(finished.asking ? finished.yes : undefined);
}

// =============================================
//  6. OVERWORLD
// =============================================
// Movement is tile by tile, like most classic RPGs: a press starts
// a step to the next tile, and the hero slides there over a few
// frames. Warps and encounters are checked when a step ends.

function enterArea(name, tx, ty) {
  area = AREAS[name];
  player.tx = tx;
  player.ty = ty;
  player.px = tx * 8;
  player.py = ty * 8;
  player.moving = 0;
  banner = 90;
  music(area.song);
}

function updateMap() {
  if (showParty) {
    if (btnp("start") || btnp("a") || btnp("b")) { showParty = false; beep(); }
    return;
  }
  if (player.moving > 0) { slide(); return; }
  if (btnp("start")) { showParty = true; beep(); return; }
  if (btnp("a")) { interact(); return; }

  let dx = 0, dy = 0;
  if (btn("left")) dx = -1;
  else if (btn("right")) dx = 1;
  else if (btn("up")) dy = -1;
  else if (btn("down")) dy = 1;
  if (!dx && !dy) return;

  player.dx = dx;                       // always turn to face the way you pressed
  player.dy = dy;
  if (dx) player.flip = dx < 0;
  const nx = player.tx + dx, ny = player.ty + dy;
  const who = personAt(nx, ny);
  if (who && who.kind === "boss") { meetBoss(); return; }
  if (blocked(nx, ny)) return;

  player.tx = nx;
  player.ty = ny;
  player.speed = btn("b") ? 2 : 1;      // hold B to run
  player.moving = 8 / player.speed;     // frames until we reach the tile
}

function slide() {
  player.px += player.dx * player.speed;
  player.py += player.dy * player.speed;
  player.moving--;
  if (player.moving === 0) arrive();
}

// Called once each time the hero lands on a new tile.
function arrive() {
  // 1. warps
  const warp = WARPS.find((w) => w.x === player.tx && w.y === player.ty);
  if (warp) {
    sound(3, "C5", 0.25, 0.3, { slide: -12 });
    transition("fade", () => enterArea(warp.to, warp.tx, warp.ty));
    return;
  }
  // 2. random battles. Which table? Ask the ground tile's flags.
  const ground = mget(player.tx, player.ty);
  const z = [1, 2, 3].find((f) => fget(ground, f));
  if (!z) return;                       // roads, bridges and towns are safe
  steps++;
  if (steps > SAFE_STEPS && rnd(1) < ENCOUNTER_RATE) {
    steps = 0;
    startEncounter(pick(ENCOUNTERS[z]), z);
  }
}

function blocked(x, y) {
  const inside = x >= area.x && y >= area.y && x < area.x + area.w && y < area.y + area.h;
  return !inside || fget(mget(x, y), 0) || !!personAt(x, y) || !!chestAt(x, y);
}

function personAt(x, y) {
  return PEOPLE.find((p) => {
    const size = p.big ? 2 : 1;
    return x >= p.x && x < p.x + size && y >= p.y && y < p.y + size;
  });
}

function chestAt(x, y) {
  return CHESTS.find((c) => c.x === x && c.y === y);
}

// Z (A) does something with whatever is right in front of the hero.
function interact() {
  const x = player.tx + player.dx, y = player.ty + player.dy;
  const who = personAt(x, y);
  if (who) return talkTo(who);
  const chest = chestAt(x, y);
  if (chest) return openChest(chest);
  const sign = SIGNS[x + "," + y];
  if (sign) say(sign);
}

function talkTo(p) {
  if (p.kind === "talk") say(p.text);
  else if (p.kind === "inn") {
    ask(["INNKEEPER: WELCOME, TRAVELERS!", "A ROOM FOR THE NIGHT IS " + INN_COST + "G. WOULD YOU LIKE TO REST?"], (yes) => {
      if (!yes) return say("COME BACK ANY TIME!");
      if (gold < INN_COST) return say("OH DEAR... YOU DON'T HAVE ENOUGH GOLD.");
      gold -= INN_COST;
      rest();
    });
  }
  else if (p.kind === "shop") {
    ask("MERCHANT: POTIONS, " + POTION_COST + "G EACH! YOU HAVE " + gold + "G AND " + potions + " POTIONS. BUY ONE?", (yes) => {
      if (!yes) return say("SUIT YOURSELF!");
      if (gold < POTION_COST) return say("NO GOLD, NO POTION. THAT'S BUSINESS!");
      gold -= POTION_COST;
      potions++;
      sound(1, "E6", 0.1, 0.3, { duty: 1 });
      say("THANK YOU KINDLY! YOU NOW HAVE " + potions + " POTIONS.");
    });
  }
  else if (p.kind === "boss") meetBoss();
}

// Fade to black, heal everyone, fade back in: a night at the inn.
function rest() {
  music();
  transition("fade", () => {
    for (const h of party) { h.hp = h.maxHp; h.mp = h.maxMp; }
    play(0, "C5 E5 G5 C6 - - G5 C6 - - - .", { bpm: 220, vol: 0.4 });
    say("GOOD MORNING! EVERYONE IS FULLY RESTED.", () => music(area.song));
  }, 90);
}

function openChest(c) {
  const key = c.x + "," + c.y;
  if (opened[key]) return say("THE CHEST IS EMPTY.");
  opened[key] = true;
  potions += c.potions;
  gold += c.gold;
  play(1, "C5 E5 G5 C6 E6", { bpm: 600, duty: 1, vol: 0.4 });
  const found = [];
  if (c.potions) found.push(c.potions + (c.potions > 1 ? " POTIONS" : " POTION"));
  if (c.gold) found.push(c.gold + " GOLD");
  say("YOU FOUND " + found.join(" AND ") + "!");
}

function meetBoss() {
  music();
  say([
    "THE GROUND IS HOT. TWO HUGE EYES OPEN IN THE DARK...",
    "WYRM: TINY THINGS. YOU WOKE ME. NOW YOU BURN.",
  ], () => startEncounter(["WYRM"], 4));
}

function startEncounter(list, z) {
  music();
  sound(3, "C6", 0.5, 0.5, { slide: -36 });
  transition("battle", () => startBattle(list, z), 60);
}

// =============================================
//  7. BATTLE
// =============================================
// A battle is its own little state machine, in the variable state:
//   intro -> command -> resolve -> command -> ... -> victory / gameover

const alive = (list) => list.filter((f) => f.hp > 0);
const pick = (list) => list[rndi(list.length)];
function hero() { return party[heroIndex]; }
function beep() { sound(0, "C6", 0.03, 0.2, { duty: 0 }); }
function buzz() { sound(0, "C3", 0.12, 0.3, { duty: 3 }); }

function startBattle(list, z) {
  scene = "battle";
  zone = z;
  foes = list.map((type, i) => {
    const m = MONSTERS[type];
    const [x, y] = m.boss ? BOSS_SPOT : FOE_SPOTS[list.length][i];
    return { ...m, name: type, maxHp: m.hp, x, y, flash: 0, dying: 0 };
  });
  act = null;
  for (const h of party) h.defending = false;
  escaped = false;
  message = foes[0].boss ? "THE WYRM ATTACKS!" : list.length > 1 ? "MONSTERS APPEAR!" : "A " + list[0] + " APPEARS!";
  state = "intro";
  timer = 70;
  music(foes[0].boss ? 3 : 2);
}

function updateBattle() {
  if (state === "intro") { if (--timer <= 0) startCommands(); }
  else if (state === "command") updateCommand();
  else if (state === "resolve") updateResolve();
  else if (state === "victory" && btnp("a")) {
    if (foes.some((f) => f.boss)) transition("fade", () => { scene = "end"; music(1); }, 120);
    else leaveBattle();
  }
  else if (state === "gameover" && btnp("a")) wakeAtInn();
}

function leaveBattle() {
  transition("fade", () => {
    scene = "map";
    foes = [];
    music(area.song);
  });
}

// Losing isn't the end: you wake up at the inn, a bit poorer.
function wakeAtInn() {
  transition("fade", () => {
    scene = "map";
    foes = [];
    for (const h of party) { h.hp = h.maxHp; h.mp = h.maxMp; }
    gold = flr(gold / 2);
    enterArea(INN_SPOT.area, INN_SPOT.x, INN_SPOT.y);
    player.dx = 0;
    player.dy = -1;
    say("YOU WAKE UP AT THE INN. THE INNKEEPER CARRIED YOU BACK... AND KEPT HALF YOUR GOLD FOR THE TROUBLE.");
  }, 90);
}

// the middle of a fighter (heroes and most monsters are 16x16, the boss 32x32)
const midX = (o) => o.x + (o.size ?? 2) * 4;
const midY = (o) => o.y + (o.size ?? 2) * 4;

function popup(target, text, color) {
  popups.push({ x: midX(target) - 4, y: target.y - 4, text: "" + text, color, life: 40 });
}

function damage(target, amount, color) {
  target.hp = max(0, target.hp - amount);
  target.flash = 16;
  popup(target, amount, color ?? 5);
  if (target.boss) shake(2, 10);
  if (target.hp <= 0 && !target.hero) {
    target.dying = 24;                         // blink away, then burst into sparks
    burst(midX(target), midY(target), target.colors, target.boss ? 40 : 16, { speed: 1.4, life: 30 });
  }
}

function heal(target, amount) {
  target.hp = min(target.maxHp, target.hp + amount);
  popup(target, "+" + amount, 16);
}

// The classic formula: attack, plus a bit of luck, minus defense.
function physical(attacker, target) {
  let d = attacker.atk + rndi(flr(attacker.atk / 2) + 1) - target.def;
  if (target.defending) d = flr(d / 2);
  return max(1, d);
}

// ---------- choosing commands ----------

function startCommands() {
  state = "command";
  actions = [];
  heroIndex = -1;
  message = "";
  nextHero();
}

// move on to the next hero who is still standing
function nextHero() {
  do heroIndex++; while (heroIndex < party.length && party[heroIndex].hp <= 0);
  if (heroIndex >= party.length) { startResolve(); return; }
  mode = "main";
  cursor = 0;
}

function prevHero() {
  let i = heroIndex - 1;
  while (i >= 0 && party[i].hp <= 0) i--;
  if (i < 0) return;             // already at the first hero
  heroIndex = i;
  actions[i] = null;
  mode = "main";
  cursor = 0;
}

function menuItems() {
  if (mode === "main") return MAIN_MENU;
  if (mode === "spell") return hero().spells;
  return targets;
}

function updateCommand() {
  const items = menuItems();
  const n = items.length;
  if (btnp("up") || (mode === "target" && btnp("left"))) { cursor = (cursor + n - 1) % n; beep(); }
  if (btnp("down") || (mode === "target" && btnp("right"))) { cursor = (cursor + 1) % n; beep(); }
  if (btnp("b")) {
    if (mode !== "main") { mode = "main"; cursor = 0; }
    else prevHero();
    beep();
    return;
  }
  if (!btnp("a")) return;

  if (mode === "main") {
    const cmd = items[cursor];
    if (cmd === "FIGHT") { choice = { kind: "fight" }; chooseTarget(alive(foes)); }
    else if (cmd === "MAGIC") {
      if (hero().spells.length === 0) return buzz();
      mode = "spell";
      cursor = 0;
      beep();
    }
    else if (cmd === "ITEM") {
      if (potions <= 0) return buzz();
      choice = { kind: "item" };
      chooseTarget(alive(party));
    }
    else if (cmd === "DEFEND") commit({ kind: "defend" });
    else commit({ kind: "run" });
  } else if (mode === "spell") {
    const name = items[cursor];
    const spell = SPELLS[name];
    if (hero().mp < spell.cost) return buzz();
    choice = { kind: "spell", spell: name };
    if (spell.target === "all" || spell.target === "party") commit(choice);
    else chooseTarget(spell.target === "enemy" ? alive(foes) : alive(party));
  } else {
    choice.target = targets[cursor];
    commit(choice);
  }
}

function chooseTarget(list) {
  targets = list;
  mode = "target";
  cursor = 0;
  beep();
}

function commit(action) {
  action.actor = hero();
  actions[heroIndex] = action;
  sound(0, "G5", 0.06, 0.25, { duty: 1 });
  nextHero();
}

// ---------- acting out the round ----------

function startResolve() {
  queue = actions.filter((a) => a);
  for (const a of queue) if (a.kind === "defend") a.actor.defending = true;
  // the monsters decide what to do
  for (const f of alive(foes)) {
    queue.push({ kind: "fight", actor: f });
    if (f.boss) queue.push({ kind: rnd(1) < 0.5 ? "breath" : "fight", actor: f });  // bosses act twice!
  }
  // faster fighters act first (with a little luck mixed in)
  for (const a of queue) a.speed = a.actor.spd + rnd(4);
  queue.sort((a, b) => b.speed - a.speed);
  state = "resolve";
  timer = 0;
}

function updateResolve() {
  if (act) { updateAct(); return; }        // an action is still playing out
  if (timer > 0) { timer--; return; }
  if (escaped) { leaveBattle(); return; }
  // after every action: is the battle over?
  if (alive(foes).length === 0) return victory();
  if (alive(party).length === 0) return gameOver();

  const a = queue.shift();
  if (!a) {                                // the round is finished
    for (const h of party) h.defending = false;
    startCommands();
    return;
  }
  if (a.actor.hp <= 0) return;             // knocked out before their turn came
  startAct(a);
}

// ---------- acting it out ----------
// Each action plays like a tiny cutscene. act.t counts its frames: the
// fighter steps out and winds up, at act.hit the blow lands (perform()
// does the real work), and at act.end the next action can start.
// TIMING: [hit, end] in frames, for each kind of action.
const TIMING = { fight: [18, 38], spell: [34, 56], item: [16, 36], defend: [4, 24], run: [6, 30], breath: [44, 70] };

function startAct(a) {
  aim(a);
  const [hit, end] = TIMING[a.kind];
  act = { a, t: 0, hit, end };
  const who = a.actor.name;
  message = a.kind === "fight" ? who + " ATTACKS!"
    : a.kind === "spell" ? who + " CASTS " + a.spell + "!"
    : a.kind === "item" ? who + " USES A POTION!"
    : a.kind === "defend" ? who + " DEFENDS."
    : a.kind === "breath" ? who + " BREATHES FIRE!"
    : who + " TRIES TO RUN...";
}

function updateAct() {
  const { a, t } = act;
  act.t++;
  if (act.t === act.hit) perform(a);
  // particles that belong to the moment (the hit itself makes its own in perform)
  if (a.kind === "spell" && t < act.hit && t % 2 === 0) {
    const c = SPELLS[a.spell].color;
    burst(a.actor.x + 2, a.actor.y + 2, [c, 5], 1, { speed: 0.6, life: 16 });   // sparks round the caster
  }
  if (a.kind === "spell" && a.spell === "FIRE" && t > 14 && t < act.hit) {
    const [x, y] = fireball(t);
    burst(x, y, [12, 11, 8], 2, { speed: 0.4, life: 12 });                      // the fireball's trail
  }
  if (a.kind === "breath" && t > 14 && t < act.hit + 12) {
    // a stream of fire from the wyrm's mouth towards the party
    const f = a.actor, mx = f.x + 30, my = f.y + 14;
    burst(mx, my, [13, 12, 11, 8], 4, { angle: atan2(52 - my, 120 - mx), spread: 0.35, speed: 3.2, life: 26 });
  }
  if ((a.kind === "item" || healing(a)) && t > 8 && t < act.hit + 10 && t % 3 === 0) {
    for (const h of healTargets(a)) burst(midX(h) + rnd(12) - 6, h.y + 14, [16, 17, 5], 1, { angle: -PI / 2, spread: 0.3, speed: 0.6, life: 22 });
  }
  if (act.t >= act.end) { act = null; timer = 10; }
}

// Decide targets when the action starts, so the animation knows where to go.
// Monsters pick a random hero. Heroes re-target if their target already fell.
function aim(a) {
  const actor = a.actor;
  if (a.kind === "fight") {
    let target = actor.hero ? a.target : pick(alive(party));
    if (!target || target.hp <= 0) target = pick(actor.hero ? alive(foes) : alive(party));
    a.target = target;
  } else if (a.kind === "spell") {
    const spell = SPELLS[a.spell];
    if (spell.target === "enemy" && (!a.target || a.target.hp <= 0)) a.target = pick(alive(foes));
    if (spell.target === "ally" && (!a.target || a.target.hp <= 0)) a.target = alive(party).sort((x, y) => x.hp - y.hp)[0];  // lowest hp
  } else if (a.kind === "item" && (!a.target || a.target.hp <= 0)) a.target = actor;
}
const healing = (a) => a.kind === "spell" && (SPELLS[a.spell].target === "ally" || SPELLS[a.spell].target === "party");
const healTargets = (a) => (a.kind === "spell" && SPELLS[a.spell].target === "party" ? alive(party) : [a.target]);

// where the fireball is at frame t: it flies from the caster to the target
function fireball(t) {
  const { a, hit } = act, k = clamp((t - 14) / (hit - 14), 0, 1);
  return [lerp(a.actor.x - 2, midX(a.target), k), lerp(a.actor.y + 2, midY(a.target), k) - sin(k * PI) * 10];
}

function perform(a) {
  const actor = a.actor;

  if (a.kind === "fight") {
    const target = a.target;
    damage(target, physical(actor, target));
    burst(midX(target), midY(target), [5, 13, 12], 6, { speed: 1.2, life: 12 });
    sound(3, "C4", 0.12, 0.5, { slide: -12 });
  }

  else if (a.kind === "spell") {
    const spell = SPELLS[a.spell];
    if (actor.mp < spell.cost) { message = actor.name + " IS OUT OF MP!"; return; }
    actor.mp -= spell.cost;
    sound(1, "C5", 0.3, 0.4, { duty: 0, slide: healing(a) ? 12 : -12 });
    if (healing(a)) {
      for (const h of healTargets(a)) heal(h, spell.power + actor.mag + rndi(6));
    } else {
      const list = spell.target === "all" ? alive(foes) : [a.target];
      if (a.spell === "BOLT") shine = 2;          // lightning lights up the screen, for one frame
      for (const target of list) {
        damage(target, max(1, spell.power + flr(actor.mag / 2) + rndi(6) - flr(target.def / 2)), spell.color);
        burst(midX(target), midY(target), a.spell === "FIRE" ? [13, 12, 11, 8] : [13, 12, 5], 18, { speed: 1.6, life: 22 });
      }
    }
  }

  else if (a.kind === "item") {
    if (potions <= 0) { message = "NO POTIONS LEFT!"; return; }
    potions--;
    heal(a.target, 40);
    sound(1, "E5", 0.2, 0.35, { slide: 7 });
  }

  else if (a.kind === "run") {
    if (foes.some((f) => f.boss)) message = "THERE'S NO ESCAPE!";
    else if (rnd(1) < 0.6) {
      message = "THE PARTY RUNS AWAY!";
      escaped = true;
      sound(3, "C6", 0.3, 0.3, { slide: 12 });
    }
    else message = actor.name + " COULDN'T GET AWAY!";
  }

  else if (a.kind === "breath") {   // the boss's special attack: hits everyone
    shake(3, 20);
    for (const h of alive(party)) {
      let d = 14 + rndi(8);
      if (h.defending) d = flr(d / 2);
      damage(h, d, 11);
    }
    sound(3, "G2", 0.6, 0.6, { slide: -12 });
  }
}

function victory() {
  state = "victory";
  message = "";
  music();
  play(0, "C5 C5 C5 - G4 - A4 - C5 - A4 C5 - - -", { bpm: 300, vol: 0.4 });
  const exp = foes.reduce((sum, f) => sum + f.exp, 0);
  const loot = foes.reduce((sum, f) => sum + f.gold, 0);
  gold += loot;
  report = ["VICTORY!", foes.some((f) => f.boss) ? "THE WYRM IS DEFEATED!" : exp + " EXP AND " + loot + " GOLD"];
  for (const h of party) {
    if (h.hp <= 0) { h.hp = 1; continue; }   // fallen heroes get up, but earn nothing
    h.exp += exp;
    while (h.exp >= expFor(h.level)) levelUp(h);
  }
  report.push("", "PRESS {A}");
}

function levelUp(h) {
  const g = h.grow;
  h.level++;
  h.maxHp += g.hp; h.hp += g.hp;
  h.maxMp += g.mp; h.mp += g.mp;
  h.atk += g.atk; h.def += g.def; h.mag += g.mag;
  report.push(h.name + " REACHED LEVEL " + h.level + "!");
  const spell = h.learn[h.level];
  if (spell) {
    h.spells.push(spell);
    report.push(h.name + " LEARNED " + spell + "!");
  }
}

function gameOver() {
  state = "gameover";
  music();
  play(0, "E4 D4 C4 - B3 - - -", { bpm: 160, vol: 0.4 });
}

// =============================================
//  8. DRAWING
// =============================================

// The classic blue window with a white border.
function box(x, y, w, h) {
  rectfill(x, y, w, h, 18);
  rect(x, y, w, h, 5);
  rect(x + 1, y + 1, w - 2, h - 2, 19);
}

function center(text, y, color, scale) {
  print(text, flr((160 - textw(text, scale)) / 2), y, color, scale);
}

// Embers drifting up. Each one's position is worked out from the
// frame number, so there's no list of particles to keep updated.
function embers(count) {
  for (let i = 0; i < count; i++) {
    const x = (i * 53 + sin(frame() / 50 + i) * 6 + 160) % 160;
    const y = 144 - ((frame() * (0.4 + (i % 5) * 0.2) + i * 37) % 160);
    pset(x, y, [6, 7, 11, 12][i % 4]);
  }
}

function drawTitle() {
  cls(0);
  embers(40);
  center("EMBERFALL", 31, 6, 2);
  center("EMBERFALL", 30, 12, 2);
  party.forEach((h, i) => spr(h.spr, 64 + i * 12, 56 + (frame() % 40 < 20 && i === 1 ? 1 : 0)));
  center("A TINY RPG FOR RETROMIUM", 76, 3);
  if (frame() % 60 < 40) center("PRESS {START}", 104, 5);
}

function drawEnd() {
  cls(0);
  embers(12);
  center("EMBERFALL", 24, 12, 2);
  center("THE WYRM IS DEFEATED.", 48, 5);
  center("FOR THE FIRST TIME IN A YEAR,", 58, 5);
  center("RAIN FALLS ON THE EMBER VALE.", 66, 5);
  party.forEach((h, i) => {
    spr(h.spr, 54 + i * 22, 84);
    print("LV" + h.level, 52 + i * 22, 94, 3);
  });
  center("THANKS FOR PLAYING!", 112, 12);
  if (frame() % 60 < 40) center("PRESS {START}", 126, 3);
}

// ---------- the overworld ----------

function drawWorld() {
  cls(0);
  // the camera follows the hero, but stops at the edges of the area
  const camX = clamp(player.px - 76, area.x * 8, (area.x + area.w) * 8 - 160);
  const camY = clamp(player.py - 68, area.y * 8, (area.y + area.h) * 8 - 144);
  camera(camX, camY);

  // palette cycling: swap two of the water's colors to make it shimmer
  const shimmer = frame() % 40 < 20;
  setpal(6, 1, shimmer ? 21 : 20);
  setpal(6, 2, shimmer ? 20 : 21);

  // the map is drawn "opaque": tiles use all 4 palette colors
  map(area.x, area.y, area.x * 8, area.y * 8, area.w, area.h, { opaque: true });

  for (const c of CHESTS) spr(opened[c.x + "," + c.y] ? 10 : 9, c.x * 8, c.y * 8);
  for (const p of PEOPLE) {
    if (p.big) spr(p.spr, p.x * 8, p.y * 8 + (frame() % 60 < 30 ? 0 : 1), { w: 2, h: 2, pal: p.pal });
    else spr(p.spr, p.x * 8, p.y * 8, { pal: p.pal, flipX: frame() % 120 < 60 });
  }
  const walking = player.moving > 0 && (player.px + player.py) % 8 < 4;
  spr(walking ? 4 : 1, player.px, player.py, { flipX: player.flip });

  camera();
  if (banner > 0) {
    const w = textw(area.name) + 12;
    box(flr((160 - w) / 2), 6, w, 13);
    center(area.name, 10, 12);
  }
  if (showParty) drawPartyStatus();
}

function drawPartyStatus() {
  box(8, 18, 144, 80);
  print("PARTY", 14, 24, 12);
  print("GOLD " + gold + "G  POTIONS " + potions, 56, 24, 5);
  party.forEach((h, i) => {
    const y = 36 + i * 18;
    spr(h.spr, 14, y);
    print(h.name + "  LV " + h.level, 26, y, 5);
    print("NEXT " + (expFor(h.level) - h.exp), 108, y, 3);
    print("HP " + h.hp + "/" + h.maxHp + (h.maxMp ? "  MP " + h.mp + "/" + h.maxMp : ""), 26, y + 7, h.hp <= 0 ? 8 : 3);
  });
  center("PRESS {A} TO CLOSE", 88, 3);
}

function drawTalk() {
  box(0, 104, 160, 40);
  let left = talk.shown;
  talk.pages[talk.page].forEach((line, i) => {
    print(line.slice(0, max(0, left)), 6, 110 + i * 9, 5);
    left -= line.length;
  });
  const typed = talk.shown >= talk.pages[talk.page].join("").length;
  const last = talk.page === talk.pages.length - 1;
  if (typed && last && talk.asking) {
    box(118, 78, 42, 26);
    print("YES", 130, 84, 5);
    print("NO", 130, 94, 5);
    print(">", 123, talk.yes ? 84 : 94, 12);
  } else if (typed && frame() % 30 < 18) {
    // the little "there's more" arrow
    rectfill(150, 136, 5, 1, 12);
    rectfill(151, 137, 3, 1, 12);
    pset(152, 138, 12);
  }
}

// ---------- the battle ----------

function drawBattle() {
  const bd = BACKDROPS[zone];
  cls(bd.sky);
  drawScenery();
  rectfill(0, 26, 160, 70, bd.ground);   // everyone stands on the ground below the horizon
  rectfill(0, 26, 160, 2, bd.edge);

  // Palette 7 gets borrowed for every fighter; remember its colors to put them back.
  const keep = [getpal(7, 1), getpal(7, 2), getpal(7, 3)];
  // At the start, monsters slide in from the left and heroes from the right.
  const slide = state === "intro" ? max(0, timer - 40) * 3 : 0;
  for (const f of foes) drawFoe(f, slide);
  party.forEach((h, i) => drawHero(h, i, slide));
  for (let i = 0; i < 3; i++) setpal(7, i + 1, keep[i]);
  drawEffects();

  // target cursor
  if (state === "command" && mode === "target" && frame() % 20 < 14) {
    const target = targets[cursor];
    if (target.hero) print(">", target.x - 10, target.y + 5, 12);
    else print(">", target.x - 7, midY(target) - 2, 12);
  }

  // damage numbers, with a shadow so they read on any background
  for (const p of popups) { print(p.text, p.x + 1, p.y + 1, 0); print(p.text, p.x, p.y, p.color); }
  if (shine === 2) rectfill(0, 0, 160, 96, 5);   // the lightning flash (just one frame: gentle on the eyes)

  if (message) { box(0, 0, 160, 11); print(message, 4, 3, 5); }

  drawPartyWindow();
  drawCommandWindow();

  if (state === "victory") {
    // on the left, so you can see the heroes cheering on the right
    box(2, 14, 114, 78);
    report.forEach((l, i) => print(l, 59 - textw(l) / 2, 20 + i * 8, i === 0 ? 12 : 5));
  }
  if (state === "gameover") {
    box(30, 40, 100, 30);
    center("THE PARTY HAS FALLEN", 47, 8);
    center("PRESS {A}", 59, 5);
  }
}

// Draw a battle picture with palette 7 recolored: [outline, main, light]
function fighter(n, x, y, size, colors, flipX) {
  for (let i = 0; i < 3; i++) setpal(7, i + 1, colors[i]);
  spr(n, x, y, { w: size, h: size, pal: 7, flipX });
}

function drawHero(h, i, slide) {
  let x = h.x + slide, y = h.y;
  // idle: breathing in and out, the three heroes out of step with each other
  let pose = (frame() + i * 20) % 60 < 30 ? "idle" : "breathe";
  if (h.hp <= 0) pose = "down";
  else if (state === "victory") { pose = "cheer"; y -= abs(sin(frame() / 8 + i)) * 3; }
  else if (state === "command" && i === heroIndex) x -= 6;   // the hero choosing steps forward
  if (act && act.a.actor === h) {
    const { a, t } = act;
    if (a.kind === "fight") {
      // walk out, wind up, swing, walk back
      x -= min(t, 10, max(0, act.end - t)) * 1.6;
      pose = t < 10 || t > act.hit + 8 ? (t % 8 < 4 ? "idle" : "breathe") : t < act.hit - 2 ? "windup" : "strike";
    } else if (a.kind === "spell" || a.kind === "item") { x -= 6; if (t < act.hit + 8) pose = "cheer"; }
    else if (a.kind === "run" && escaped) x += t * 4;        // off the edge of the screen
  }
  if (escaped && state === "resolve") x += act ? 0 : 200;
  // hit: a white flash and a little knock backwards
  let colors = h.colors;
  if (h.flash > 0 && h.hp > 0) { x += h.flash > 8 ? 2 : 0; if (h.flash % 6 < 3) colors = FLASH; }
  fighter(h.battle + POSE[pose] * 2, x, y, 2, colors);
  if (h.defending && h.hp > 0) circ(x + 8, y + 8, 10 + (frame() % 20 < 10 ? 1 : 0), 21);   // a shield of light
}

function drawFoe(f, slide) {
  if (f.hp <= 0 && f.dying <= 0) return;           // gone
  if (f.dying > 0 && f.dying % 4 < 2) return;      // blinking away
  let x = f.x - slide, y = f.y;
  let n = f.frames[(frame() + f.x) % 40 < 20 ? 0 : 1];  // a slow idle: the slime squishes...
  if (f.name === "BAT") { n = f.frames[flr(frame() / 6) % 2]; y += sin(frame() / 12 + f.x) * 2; }   // ...the bat flaps
  if (f.boss) y += sin(frame() / 25) * 2;           // the wyrm breathes slowly
  if (act && act.a.actor === f) {
    const { a, t } = act;
    if (a.kind === "fight" && t > 6 && t < act.hit + 6) { n = f.frames[2]; x += min(t - 6, act.hit + 6 - t, 8) * 2.5; }   // lunge at a hero
    if (a.kind === "breath" && t > 8) n = f.frames[2];   // jaws open
  }
  let colors = f.colors;
  if (f.flash > 0) { x -= f.flash > 8 ? 2 : 0; if (f.flash % 6 < 3) colors = FLASH; }
  fighter(n, x, y, f.size, colors);
}

// Shapes drawn on top of the fighters: slashes, claws, the fireball, lightning, rings.
function drawEffects() {
  if (!act) return;
  const { a, t, hit } = act, target = a.target;
  if (a.kind === "fight" && target) {
    const cx = midX(target), cy = midY(target);
    if (a.actor.hero && t >= hit - 2 && t < hit + 5) {
      // a sword slash: a bright line that grows across the foe
      const k = (t - hit + 3) / 7;
      line(cx + 10, cy - 10, cx + 10 - 20 * k, cy - 10 + 20 * k, 5);
      line(cx + 11, cy - 9, cx + 11 - 20 * k, cy - 9 + 20 * k, 13);
    } else if (!a.actor.hero && t >= hit - 1 && t < hit + 6) {
      // claws: three short scratches
      for (let i = -1; i <= 1; i++) line(cx - 6 + i * 4, cy - 6, cx - 2 + i * 4, cy + 6, t % 2 ? 5 : 8);
    }
  }
  if (a.kind === "spell" && a.spell === "FIRE" && t > 14 && t < hit) {
    const [x, y] = fireball(t);
    circfill(x, y, 4, 8); circfill(x, y, 3, 11); circfill(x, y, 1, 13);
  }
  if (a.kind === "spell" && a.spell === "BOLT" && t >= hit - 3 && t < hit + 4) {
    // lightning: a jagged line from the sky to every foe
    for (const f of foes) {
      if (f.hp <= 0 && f.dying <= 0) continue;
      let x = midX(f), y = 0;
      while (y < midY(f)) {
        const nx = midX(f) + rnd(10) - 5, ny = min(midY(f), y + 6 + rnd(6));
        line(x, y, nx, ny, 12); line(x + 1, y, nx + 1, ny, 13);
        x = nx; y = ny;
      }
    }
  }
  if (healing(a) && t >= hit && t < hit + 12) {
    for (const h of healTargets(a)) circ(midX(h), midY(h), (t - hit) * 2 + 2, 16);   // a ring of light
  }
  if (a.kind === "defend" && t < 16) circ(midX(a.actor), midY(a.actor), 16 - t, 21);
}

// A few cheap details make each zone feel like a different place.
function drawScenery() {
  if (zone === 1) {          // fields: drifting clouds
    for (let i = 0; i < 3; i++) {
      const x = (i * 61 + frame() / 8) % 200 - 20, y = 12 + (i % 2) * 6;
      circfill(x, y, 3, 5);
      circfill(x + 5, y - 2, 4, 5);
      circfill(x + 10, y, 3, 5);
    }
  } else if (zone === 2) {   // forest: tree trunks and leaves
    for (let i = 0; i < 6; i++) {
      rectfill(i * 28 + 8, 0, 6, 26, 26);
      circfill(i * 28 + 11, 4, 11, 30);
    }
  } else if (zone === 3) {   // cave: stalactites
    for (let i = 0; i < 10; i++) {
      const x = i * 17 + 6, len = 8 + (i * 7) % 14;
      for (let j = 0; j < len; j++) rectfill(x - flr((len - j) / 4), j, flr((len - j) / 2) + 1, 1, 2);
    }
  } else embers(30);         // the wyrm's lair
}

function drawPartyWindow() {
  box(62, 96, 98, 48);
  print("HP      MP", 106, 100, 3);
  party.forEach((h, i) => {
    const y = 110 + i * 10;
    const active = state === "command" && i === heroIndex;
    print(h.name, 66, y, h.hp <= 0 ? 8 : active ? 12 : 5);
    print(h.hp + "/" + h.maxHp, 98, y, h.hp < h.maxHp / 4 ? 8 : 5);
    print(h.maxMp ? h.mp : "-", 138, y, 21);
  });
}

function drawCommandWindow() {
  box(0, 96, 62, 48);
  if (state !== "command" || mode === "target") {
    // list the monsters still standing
    alive(foes).forEach((f, i) => print(f.name, 6, 102 + i * 10, 5));
    if (state === "command") print("CHOOSE TARGET", 6, 134, 3);
    return;
  }
  // the command menu
  menuItems().forEach((item, i) => {
    let label = item, color = 5;
    if (mode === "spell") {
      label = item + " " + SPELLS[item].cost;
      if (hero().mp < SPELLS[item].cost) color = 2;
    }
    if (item === "MAGIC" && hero().spells.length === 0) color = 2;
    if (item === "ITEM") label = "ITEM X" + potions;
    const y = 101 + i * 9;
    if (i === cursor && frame() % 30 < 22) print(">", 4, y, 12);
    print(label, 10, y, color);
  });
}
`;

// ---------------------------------------------------------------------
//  Art
// ---------------------------------------------------------------------

const SLIME = [
  '0000000000000000',
  '0000000000000000',
  '0000000000000000',
  '0000000110000000',
  '0000001221000000',
  '0000012222100000',
  '0000122222210000',
  '0001222222221000',
  '0012232222322100',
  '0012233223322100',
  '0122222222222210',
  '0122222222222210',
  '0122222333222210',
  '0012222222222100',
  '0001111111111000',
  '0000000000000000',
];

const BAT = [
  '0000000000000000',
  '0000000000000000',
  '1000000000000001',
  '1100000000000011',
  '1210000110000121',
  '1221001221001221',
  '1222112222112221',
  '1222222222222221',
  '0122223223222210',
  '0012222222222100',
  '0001221111221000',
  '0000110000110000',
  '0000000000000000',
  '0000000000000000',
  '0000000000000000',
  '0000000000000000',
];

const WYRM = [
  '0000033000000000',
  '0000332300000000',
  '0003322230000000',
  '0033222223000000',
  '0332223122300000',
  '0322222222230000',
  '0032222222223330',
  '0003322222232223',
  '0000322222322230',
  '0003222222222300',
  '0032212222222300',
  '0322112222223000',
  '0321113222230000',
  '0033133332300000',
  '0000300030030000',
  '0000000000000000',
];


// ---------------------------------------------------------------------
//  Battle art: 16x16 heroes and monsters, and a 32x32 wyrm.
//  Each hero is drawn ONCE, below. Their other frames are made from that
//  drawing by code, when the cart is built: the weapon painted somewhere
//  else (wind-up, strike, cheer), the top half sunk by a pixel (breathing),
//  or the whole picture turned on its side (knocked out). Monsters lean
//  forward to attack the same way. '.' is see-through; 1, 2 and 3 are the
//  three colors, which the cart code picks for each fighter (see colors:).
// ---------------------------------------------------------------------

// A 16x16 picture as a grid of characters. A row of the wrong width is a
// typo in the drawing, so say so instead of quietly cutting or padding it.
function grid(rows) {
  rows.forEach((r, y) => {
    if (r.length !== 16) throw new Error(`battle art: row ${y} is ${r.length} pixels wide, not 16: '${r}'`);
  });
  return rows.map((r) => [...r]);
}
const text = (g) => g.map((r) => r.join(''));
const copy = (g) => g.map((r) => [...r]);

function clearBox(g, x0, y0, x1, y1) {
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) g[y][x] = '.';
}
// a 1-pixel-wide blade (fill) with an outline (edge) round it
function stroke(g, pts, fill = '2', edge = '1') {
  for (const [x, y] of pts) {
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const X = x + dx, Y = y + dy;
      if (X >= 0 && X < 16 && Y >= 0 && Y < 16 && g[Y][X] === '.') g[Y][X] = edge;
    }
  }
  for (const [x, y] of pts) g[y][x] = fill;
}
function put(g, x, y, s) { [...s].forEach((ch, i) => { if (ch !== ' ') g[y][x + i] = ch; }); }
// a thin pole (wood or iron), drawn only where nothing else is
function pole(g, pts) { for (const [x, y] of pts) if (g[y][x] === '.') g[y][x] = '1'; }
// a round glowing ball (3) with an outline
function orb(g, x, y) {
  for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
    const X = x + dx, Y = y + dy;
    if (X >= 0 && X < 16 && Y >= 0 && Y < 16 && g[Y][X] === '.' && Math.abs(dx) + Math.abs(dy) <= 3) g[Y][X] = '1';
  }
  for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) g[y + dy][x + dx] = '3';
}
// a mace head: a cross of 2 with dark corners
function maceHead(g, x, y) {
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) g[y + dy][x + dx] = dx === 0 || dy === 0 ? '2' : '1';
}

// Breathing: everything above the feet sinks 1 pixel
function breathe(rows) {
  const g = grid(rows), top = copy(g.slice(0, 12));
  g[0] = [...'.'.repeat(16)];
  for (let i = 0; i < 12; i++) g[i + 1] = top[i];
  return text(g);
}
// Knocked out: turned a quarter turn (head to the left) and dropped to the floor
function lying(rows) {
  const g = grid(rows);
  const r = g.map((_, y) => g.map((_, x) => g[x][15 - y]));
  const used = r.filter((row) => row.some((c) => c !== '.'));
  return text([...Array(16 - used.length).fill(0).map(() => [...'.'.repeat(16)]), ...used]);
}
// Attacking: skewed towards the heroes. The top moves most, the bottom stays.
function lean(rows, amount = 3) {
  const g = grid(rows), n = g.length;
  return text(g.map((row, y) => {
    const s = Math.round((n - 1 - y) * amount / (n - 1));
    return row.map((_, x) => row[x - s] ?? '.');
  }));
}

// ---------- the knight: a sword and a shield ----------
const KNIGHT = [
  '.........33.....',
  '........3331..1.',
  '......11113..121',
  '.....1222221.121',
  '....12222221.121',
  '....11112221.121',
  '....12122221.121',
  '.....1222221.121',
  '..1111111111.121',
  '.122211333311111',
  '.12332133332122.',
  '.1233213333121..',
  '.12332122221....',
  '..1221.12.121...',
  '...11.1221.121..',
  '......111..1111.',
];
function knightFrames() {
  const body = grid(KNIGHT);
  clearBox(body, 12, 0, 15, 11);                       // the body without its sword
  const sword = (pts, [hx, hy]) => { const g = copy(body); stroke(g, pts); put(g, hx, hy, '11'); return text(g); };
  const idle = text(grid(KNIGHT));
  return [idle, breathe(idle),
    sword([[15, 0], [14, 1], [13, 2], [12, 3], [11, 4]], [10, 6]),            // wind-up: over the shoulder
    sword([[0, 7], [1, 7], [2, 7], [3, 7], [4, 7], [5, 8]], [6, 8]),          // strike: thrust over the shield
    sword([[12, 0], [12, 1], [12, 2], [12, 3], [12, 4]], [12, 6]),            // cheer: held high
    lying(text(body))];
}

// ---------- the mage: a pointed hat and a staff with an orb ----------
const MAGE = [
  '..........11....',
  '.........1221...',
  '........12221...',
  '.......122221...',
  '......1222221...',
  '....11111111111.',
  '.....13333331...',
  '.....13133331...',
  '......1333331...',
  '.....11222221...',
  '....1222222221..',
  '....1212222121..',
  '....1122222211..',
  '....1222222221..',
  '...12222222221..',
  '...11111111111..',
];
function mageFrames() {
  const body = grid(MAGE);
  const staff = (pts, top, [hx, hy]) => { const g = copy(body); pole(g, pts); orb(g, ...top); put(g, hx, hy, '33'); return text(g); };
  const line = (x, y0, y1) => Array.from({ length: y1 - y0 + 1 }, (_, i) => [x, y0 + i]);
  const idle = staff(line(3, 4, 15), [3, 2], [2, 11]);
  return [idle, breathe(idle),
    staff([[12, 9], [13, 8], [14, 7]], [14, 5], [11, 10]),
    staff([[2, 12], [3, 11], [4, 10]], [1, 13], [4, 11]),
    staff(line(4, 2, 10), [4, 1], [4, 9]),              // casting: staff up, orb high
    lying(text(body))];
}

// ---------- the cleric: a hood, a white robe and a mace ----------
const CLERIC = [
  '................',
  '.......1111.....',
  '......122221....',
  '.....12222221...',
  '....1222222221..',
  '....1213333221..',
  '....1313133221..',
  '....1213333221..',
  '.....11333221...',
  '....12211122221.',
  '....12221222221.',
  '....12111112221.',
  '...122221222221.',
  '...122221222221.',
  '...121111111121.',
  '...11111111111..',
];
function clericFrames() {
  const body = grid(CLERIC);
  const mace = (pts, head, [hx, hy]) => { const g = copy(body); pole(g, pts); maceHead(g, ...head); put(g, hx, hy, '33'); return text(g); };
  const idle = mace([[2, 10], [2, 11], [2, 12]], [2, 9], [2, 12]);
  return [idle, breathe(idle),
    mace([[13, 6], [13, 5], [14, 4]], [14, 3], [12, 7]),
    mace([[2, 9], [1, 10]], [1, 11], [3, 9]),
    mace([[3, 5], [3, 6], [3, 7]], [3, 4], [3, 7]),
    lying(text(body))];
}

// ---------- monsters ----------
const SLIME_IDLE = [
  '................',
  '................',
  '.......11.......',
  '......1331......',
  '.....133221.....',
  '....13322221....',
  '...1332222221...',
  '...1322222221...',
  '..132212212221..',
  '..122212212221..',
  '.12222222222221.',
  '.12222222222221.',
  '.12222111122221.',
  '.12222222222211.',
  '..111111111111..',
  '................',
];
const SLIME_SQUISH = [
  '................',
  '................',
  '................',
  '................',
  '.......11.......',
  '.....113311.....',
  '....13322221....',
  '...1332222221...',
  '..132212212221..',
  '.13222122122221.',
  '.12222222222221.',
  '1222222222222221',
  '1222221111222221',
  '1222222222222221',
  '.11111111111111.',
  '................',
];
const BAT_UP = [
  '................',
  '.1............1.',
  '.11..........11.',
  '.121........121.',
  '.1221..11..1221.',
  '.12221122112221.',
  '.12222222222221.',
  '..122213312221..',
  '...1222222221...',
  '....12311321....',
  '.....111111.....',
  '................',
  '................',
  '................',
  '................',
  '................',
];
const BAT_DOWN = [
  '................',
  '................',
  '................',
  '................',
  '.......11.......',
  '......1221......',
  '....11222211....',
  '..112213312211..',
  '.12222222222221.',
  '122221231122221.',
  '12221.1111.12221',
  '1221........1221',
  '121..........121',
  '11............11',
  '1..............1',
  '................',
];
// the wyrm, 32x32: wings, horns, a scaled belly
const WYRM_BIG = [
  '................................',
  '...................1......1.....',
  '..................131....131....',
  '.1...............1331...1331....',
  '.11..............12211111221....',
  '.111............12222222222211..',
  '.1211..........1222222222222221.',
  '.12211........12222221122222221.',
  '.122211.......12222213122222221.',
  '.1122211......12222211222221111.',
  '.12122211.....1222222222221.....',
  '.122122211....1222222222221.....',
  '.1222112211...12222222211111111.',
  '..12222122111.1222222213131311..',
  '..1222221221211222222222222221..',
  '...122222122222222221111111111..',
  '...1222222222222222221..........',
  '....12222222222222222221........',
  '....12222222222333322222211.....',
  '.....122222222222222222222221...',
  '.....122222223333333322222221...',
  '......12222222222222222222221...',
  '.....1222222233333333322222221..',
  '....12222222222222222222222221..',
  '...1222111222223333322222222221.',
  '..122211.12222222222221112222221',
  '..12221..1222211122221..1222221.',
  '.12221...12221..12221...1222221.',
  '.1221....1221...1221.....11111..',
  '.121....11111..11111............',
  '.11.............................',
  '................................',
];
// the same, roaring: the jaw drops open
const WYRM_ROAR = [
  '................................',
  '...................1......1.....',
  '..................131....131....',
  '.1...............1331...1331....',
  '.11..............12211111221....',
  '.111............12222222222211..',
  '.1211..........1222222222222221.',
  '.12211........12222221122222221.',
  '.122211.......12222213122222221.',
  '.1122211......12222211222221111.',
  '.12122211.....1222222222221.....',
  '.122122211....1222222222221.....',
  '.1222112211...12222221111111....',
  '..12222122111.122222131313131...',
  '..1222221221211222221..........1',
  '...12222212222222222213131311111',
  '...1222222222222222221111111....',
  '....12222222222222222221........',
  '....12222222222333322222211.....',
  '.....122222222222222222222221...',
  '.....122222223333333322222221...',
  '......12222222222222222222221...',
  '.....1222222233333333322222221..',
  '....12222222222222222222222221..',
  '...1222111222223333322222222221.',
  '..122211.12222222222221112222221',
  '..12221..1222211122221..1222221.',
  '.12221...12221..12221...1222221.',
  '.1221....1221...1221.....11111..',
  '.121....11111..11111............',
  '.11.............................',
  '................................',
];

// Where the battle frames go on the sprite sheet. A 16x16 frame is 2x2
// sprites, so frames sit 2 apart. (The cart code has the same numbers.)
const BATTLE_ART = [
  [64, knightFrames], [96, mageFrames], [128, clericFrames],
];
const MONSTER_ART = [
  [76, SLIME_IDLE], [78, SLIME_SQUISH], [108, lean(SLIME_IDLE)],
  [110, BAT_UP], [140, BAT_DOWN], [142, lean(BAT_UP)],
  [160, WYRM_BIG], [164, WYRM_ROAR],
];
const digits = (rows) => rows.map((r) => r.replace(/\./g, '0'));
function battleArt(cart) {
  // palette 7 is borrowed and recolored for each fighter when they're drawn
  for (const [n, frames] of BATTLE_ART) frames().forEach((f, i) => spriteBlock(cart, n + i * 2, 7, digits(f)));
  for (const [n, rows] of MONSTER_ART) spriteBlock(cart, n, 7, digits(rows));
}

// 8x8 sprites: [number, palette, rows]
const SPRITES = [
  // characters (palette slot 0 is see-through for sprites)
  [1, 0, ['00111100', '01111110', '01222210', '00111100', '31111113', '31111113', '00100100', '00200200']], // knight
  [2, 1, ['00020000', '00222000', '02222200', '22222220', '00121200', '02222220', '02333220', '02222220']], // mage
  [3, 2, ['00222200', '02222220', '02111120', '02111120', '02232220', '02333220', '02232220', '02222220']], // cleric
  [4, 0, ['00111100', '01111110', '01222210', '00111100', '31111113', '31111113', '01000010', '02000020']], // knight walking
  [5, 4, ['00333300', '03333330', '03111130', '00111100', '02222220', '22222222', '02222220', '03300330']], // elder
  [6, 2, ['00333300', '03333330', '03111130', '00111100', '03222230', '13222231', '03222230', '03300330']], // innkeeper
  [7, 1, ['00333300', '03333330', '33333333', '00111100', '02222220', '12222221', '02233220', '02200220']], // merchant
  [8, 2, ['00222200', '02222220', '02111120', '00111100', '03333330', '13333331', '00300300', '00300300']], // villager
  [9, 1, ['00000000', '03333330', '32222223', '33333333', '32233223', '32222223', '33333333', '00000000']], // chest
  [10, 1, ['00000000', '03333330', '30000003', '33333333', '32222223', '32222223', '33333333', '00000000']], // open chest
  // map tiles (drawn opaque, so slot 0 is a real color too)
  [11, 5, ['22222222', '22112222', '21122200', '22222002', '20022222', '22222112', '22221122', '00222222']], // lava
  [12, 2, ['11111111', '00000000', '02222220', '02333220', '02222220', '00000000', '11100111', '11100111']], // sign
  [15, 5, ['00000000', '00020000', '00000100', '00000020', '02000000', '00000000', '00102000', '00000000']], // ember floor
  [16, 3, ['33333333', '33333333', '32333333', '33233323', '33333233', '33333333', '33323333', '33233333']], // grass
  [17, 2, ['11111111', '11011111', '11111101', '11111111', '10111111', '11111011', '11111111', '11101111']], // path
  [18, 3, ['33000033', '30222203', '02212220', '02122220', '02222220', '30222003', '33300333', '33300333']], // tree
  [19, 6, ['33333333', '33221333', '32333133', '33333333', '33333333', '33331223', '31333323', '33333333']], // water
  [20, 3, ['00000000', '00300000', '00000030', '03000000', '00000300', '00000000', '00030000', '30000000']], // forest floor
  [21, 0, ['00001000', '00012000', '00112200', '01122220', '01222220', '11222222', '12222222', '22222222']], // mountain
  [22, 1, ['02200000', '22220022', '13310222', '13312222', '11111331', '00011331', '00011111', '00000000']], // town
  [23, 7, ['22222222', '22333322', '23000032', '23000032', '30000003', '30000003', '30000003', '30000003']], // cave mouth
  [24, 2, ['00000000', '11011011', '11011011', '11011011', '11011011', '11011011', '11011011', '00000000']], // bridge
  [25, 3, ['33333333', '33313333', '33121333', '33313333', '33333313', '31333121', '12133313', '31333333']], // flowers
  [26, 1, ['00000000', '11101110', '11101110', '00000000', '10333011', '10333011', '10333011', '00000000']], // house wall
  [27, 1, ['22222222', '20222022', '22222222', '22202220', '22222222', '20222022', '22222222', '00000000']], // roof
  [28, 1, ['00000000', '01111110', '01111110', '01111310', '01111110', '01111110', '01111110', '01111110']], // door
  [30, 7, ['00000000', '00300000', '00000030', '00000000', '03000000', '00000300', '00000000', '00030000']], // cave floor
  [31, 7, ['33233323', '32333233', '33330333', '23303332', '33333333', '33233303', '30333233', '33303333']], // cave wall
];

const SOLID = 0b0001, FIELD = 0b0010, FOREST = 0b0100, CAVE = 0b1000;
const FLAGS = {
  11: SOLID, 12: SOLID, 18: SOLID, 19: SOLID, 21: SOLID, 26: SOLID, 27: SOLID, 28: SOLID, 31: SOLID,
  16: FIELD, 20: FOREST, 30: CAVE,
};

// ---------------------------------------------------------------------
//  Maps (one character per tile; see the legends below)
// ---------------------------------------------------------------------

const WORLD = [
  'TTTTTTTTTTTTTTTTTTTTTT^^^^^^^^^^^^^^^^^T',
  'T..................~~.^^^^^^^^^^^^^^^^^T',
  'T..................~~.^^^^^^^^^^^^^^^^^T',
  'T..TT.......TT.....~~.^^^^^^^^^^^^^^^^^T',
  'T..T.........T.....~~.^^^^^^^^^^^^^^^^^T',
  'T......H...........~~.^^^^^^^^^^^^^^^^^T',
  'T......,...........~~.^^^^^^^^^^^^^^^^^T',
  'T......,..T........~~...^^^^^^^^^^^^^^^T',
  'T.T....,...........~~.....^^^^^^^^^^^^^T',
  'T......,.......TT..~~.......^^^^^^^^^..T',
  'T......,........T..~~.........^^C^^....T',
  'T..T...,...T.......~~...........,......T',
  'T...T..,....T......~~..........s,......T',
  'T......,...........~~...TT......,......T',
  'T......,...........~~...........,......T',
  'T......,s..........~~...........,...TT.T',
  'T......,,,,,,,,,,,,==,,,,,,,,,,,,....T.T',
  'T......,...........~~..................T',
  'Tfff...,..ff.......~~..................T',
  'Tffffff,ffTfTf.....~~......TT..........T',
  'TTfffffTffffff.....~~..T...............T',
  'TffTfTffffffff.....~~...T..............T',
  'TffTTfffTffTfTf....~~.........~~~......T',
  'TffTffffTTffffff...~~......~~~~~~~~~...T',
  'TfffffffTffffTf....~~.....~~~~~~~~~~~..T',
  'TffffffTfffffT.....~~.....~~~~~~~~~~~..T',
  'TfffTffffffTff.....~~.....~~~~~~~~~~~..T',
  'TfffffffffTfff.....~~......~~~~~~~~~...T',
  'TfffffffffffTf.....~~.........~~~......T',
  'TffffffTffffff.....~~..................T',
  'TTfffffTfffffT.....~~..................T',
  'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
];

const TOWN = [
  'TTTTTTTTTTTTTTTTTTTT',
  'TFF,,,,,,,,,,,,,,FFT',
  'T,RRRR,,FFFF,,RRRR,T',
  'T,WDWW,,F,,F,,WWDW,T',
  'T,,,,,,,,,,,,,,,,,,T',
  'T,,,,,,,,,,,,,,,,,,T',
  'TF,,,,,,,~~,,,,,,,FT',
  'TF,,,,,,,~~,,,,,,,FT',
  'T,,,,,,,,,,,,,,,,,,T',
  'T,,,,,,,,,,,,,,,,,,T',
  'T,RRRR,,,,,,,,FFFF,T',
  'T,WWDW,,,,,,,,FFFF,T',
  'T,,,,,,,,,,,,,,,,,,T',
  'TFF,,,,,,,,,,,,,,FFT',
  'TFFF,,,,,,,,,,,,FFFT',
  'TTFFF,,,s,,,,,,FFTTT',
  'TTTFF,,,,,,,,,FFTTTT',
  'TTTTTTTTT,,TTTTTTTTT',
];

const CAVE_MAP = [
  '########################################',
  '########################################',
  '########################################',
  '#######............#####################',
  '#######............#############eeLLeee#',
  '#######..########..#############eeeeeee#',
  '#######..#LLLLL##..#############eeeeeee#',
  '#######..#LLLLL##..########.....eeeeeee#',
  '#######..########..##LLLL##.....eeeeeee#',
  '.........########..##LLLL##..###eeeeeee#',
  '.........########..##LLLL##..###eeeeeee#',
  '#######..########..##LLLL##..###eeeeeee#',
  '#######..########..########..###eeeeeee#',
  '#######..########............###eeLLeee#',
  '#######.......###............###########',
  '#######.......######LLLLLL##############',
  '########################################',
  '########################################',
];

const WORLD_TILES = { '.': 16, ',': 17, T: 18, '~': 19, f: 20, '^': 21, H: 22, C: 23, '=': 24, s: 12 };
const TOWN_TILES = { T: 18, ',': 17, F: 25, R: 27, W: 26, D: 28, '~': 19, s: 12 };
const CAVE_TILES = { '#': 31, '.': 30, e: 15, L: 11 };

// ---------------------------------------------------------------------
//  Music: 5 songs written with seq() shorthand (see util.js).
//  Open the MUSIC tab to see them as patterns.
// ---------------------------------------------------------------------

const CHORDS = {
  Am: ['A4', 'C5', 'E5'], F: ['F4', 'A4', 'C5'], Dm: ['D4', 'F4', 'A4'], E: ['E4', 'G#4', 'B4'],
  G: ['G4', 'B4', 'D5'], C: ['C4', 'E4', 'G4'],
};
const arp = (c) => { const [a, b, d] = CHORDS[c]; return rep(`${a}/2 ${b}/2 ${d}/2 ${b}/2`, 2); };      // 16 rows
const slowArp = (c) => { const [a, b, d] = CHORDS[c]; return `${a}/4 ${b}/4 ${d}/4 ${b}/4`; };       // 16 rows
const bounce = (n) => `${n}2/4 ${n}3/4 ${n}2/4 ${n}3/4`;                                             // 16 rows

function writeMusic(cart) {
  const P = (p, ch, text, opts) => pattern(cart, p, ch, seq(text), opts);
  const MEL = { duty: 2, vol: 10 }, HARM = { duty: 1, vol: 5, fx: 4 }, BASS = { vol: 13 }, DRUM = { vol: 8, fx: 3 };

  // song 0: the overworld (patterns 0-3)
  const beat = rep('C2/4 C6/4 C2/2 C2/2 C6/4', 2);
  [
    ['E5/4 A5/4 B5/4 C6/6 B5/2 A5/4 E5/8', 'Am', 'F', 'A', 'F'],
    ['F5/4 E5/4 D5/4 C5/6 D5/2 E5/4 B4/4 E5/4', 'Dm', 'E', 'D', 'E'],
    ['A5/4 C6/4 D6/4 E6/8 D6/4 C6/4 B5/4', 'F', 'G', 'F', 'G'],
    ['C6/4 B5/4 A5/4 G#5/4 A5/12 -/4', 'E', 'Am', 'E', 'A'],
  ].forEach(([mel, c1, c2, b1, b2], p) => {
    P(p, 0, mel, MEL);
    P(p, 1, `${arp(c1)} ${arp(c2)}`, HARM);
    P(p, 2, `${bounce(b1)} ${bounce(b2)}`, BASS);
    P(p, 3, beat, DRUM);
  });
  song(cart, 0, { bpm: 100, order: [0, 1, 0, 1, 2, 3] });

  // song 1: the town (patterns 4-5), slow and gentle
  [
    ['C5/4 E5/4 G5/8 F5/4 E5/4 D5/8', 'C', 'G'],
    ['E5/4 D5/4 C5/4 A4/4 G4/8 C5/8', 'F', 'C'],
  ].forEach(([mel, c1, c2], i) => {
    const p = 4 + i;
    P(p, 0, mel, { duty: 1, vol: 9 });
    P(p, 1, `${slowArp(c1)} ${slowArp(c2)}`, { duty: 2, vol: 4 });
    P(p, 2, `${c1[0]}2/8 ${c1[0]}3/8 ${c2[0]}2/8 ${c2[0]}3/8`, BASS);
    P(p, 3, rep('_/4 C6/4', 4), { vol: 3, fx: 3 });
  });
  song(cart, 1, { bpm: 90, order: [4, 5] });

  // song 2: battle (patterns 6-7), fast and driving
  const drums = rep('C2/2 C6/2 F4/2 C6/2', 4);
  P(6, 0, 'A5/2 A5/2 G5/2 A5/2 C6/4 A5/4 E5/2 E5/2 D5/2 E5/2 G5/4 E5/4', MEL);
  P(6, 1, `${rep('C5/2 -/2', 4)} ${rep('B4/2 -/2', 4)}`, { duty: 0, vol: 6 });
  P(6, 2, `${rep('A2/2 A3/2', 4)} ${rep('E2/2 E3/2', 4)}`, BASS);
  P(6, 3, drums, DRUM);
  P(7, 0, 'F5/2 F5/2 E5/2 F5/2 A5/4 F5/4 G5/2 G5/2 F5/2 G5/2 B5/4 G#5/4', MEL);
  P(7, 1, `${rep('C5/2 -/2', 4)} ${rep('D5/2 -/2', 4)}`, { duty: 0, vol: 6 });
  P(7, 2, `${rep('F2/2 F3/2', 4)} ${rep('G2/2 G3/2', 4)}`, BASS);
  P(7, 3, drums, DRUM);
  song(cart, 2, { bpm: 150, order: [6, 7] });

  // song 3: the boss (patterns 8-9), dark and chromatic
  const boom = rep('C2/2 C2/2 F4/2 C6/2', 4);
  P(8, 0, 'C5/4 Eb5/4 D5/4 C5/2 G4/2 Ab4/8 G4/8', { duty: 3, vol: 11 });
  P(8, 1, rep('C4/2 C4/2 G3/2 C4/2', 4), { duty: 0, vol: 6 });
  P(8, 2, rep('C2/2 C3/2', 8), BASS);
  P(8, 3, boom, DRUM);
  P(9, 0, 'C5/4 Eb5/4 F5/4 Gb5/2 F5/2 Eb5/8 D5/8', { duty: 3, vol: 11 });
  P(9, 1, rep('C4/2 C4/2 Ab3/2 C4/2', 4), { duty: 0, vol: 6 });
  P(9, 2, `${rep('Ab1/2 Ab2/2', 4)} ${rep('G1/2 G2/2', 4)}`, BASS);
  P(9, 3, boom, DRUM);
  song(cart, 3, { bpm: 170, order: [8, 9] });

  // song 4: the cave (patterns 10-11), slow, echoing drips
  P(10, 0, 'E5/8 F5/8 E5/4 B4/4 C5/8', { duty: 0, vol: 7 });
  P(10, 1, 'B3/16 C4/16', { duty: 1, vol: 3 });
  P(10, 2, 'E2/16 F2/16', { vol: 10 });
  P(10, 3, '_/12 A6/4 _/10 E7/6', { vol: 3, fx: 3 });
  P(11, 0, 'D5/8 E5/8 C5/4 A4/4 B4/8', { duty: 0, vol: 7 });
  P(11, 1, 'A3/16 B3/16', { duty: 1, vol: 3 });
  P(11, 2, 'D2/16 E2/16', { vol: 10 });
  P(11, 3, '_/12 A6/4 _/10 E7/6', { vol: 3, fx: 3 });
  song(cart, 4, { bpm: 80, order: [10, 11] });
}

export function build() {
  const cart = makeCart('emberfall', CODE, [
    [1, 4, 2, 19],    // P0 knight / mountains: grays and blue
    [26, 29, 23, 12], // P1 mage / houses / chests: brown, skin, purple, gold
    [27, 29, 5, 8],   // P2 cleric / paths / signs: brown, skin, white, red
    [14, 17, 16, 15], // P3 slime / grass / trees: greens
    [22, 25, 24, 22], // P4 bat / elder: purples
    [6, 12, 11, 6],   // P5 wyrm / magma / lava: fire colors
    [18, 21, 20, 19], // P6 water: blues (cycled in code!)
    [0, 4, 3, 2],     // P7 knocked out / cave: grays
  ]);
  for (const [n, pal, rows] of SPRITES) sprite(cart, n, pal, rows);
  bigSprite(cart, 32, 3, SLIME);
  bigSprite(cart, 34, 4, BAT);
  bigSprite(cart, 36, 5, WYRM);
  battleArt(cart);
  flags(cart, FLAGS);
  asciiMap(cart, WORLD, WORLD_TILES, 0, 0);
  asciiMap(cart, TOWN, TOWN_TILES, 40, 0);
  asciiMap(cart, CAVE_MAP, CAVE_TILES, 60, 0);
  writeMusic(cart);
  return cart;
}

export const lesson = {
  id: 'rpg',
  title: 'Emberfall',
  genre: 'Overworld RPG',
  level: 'Advanced',
  summary: 'An overworld, towns, dialog, screen transitions, random battles, levelling and a boss.',
  build,
  doc: [
    ['h1', 'Emberfall: build a classic overworld RPG'],
    ['p', 'This is the biggest tutorial cart. Walk a world map, visit a town, talk to people, open chests, fight random battles, level up, rest at the inn, buy potions, then go into a cave to fight a boss. Every one of those pieces is a small, separate system. That is the real lesson: <b>a big game is lots of small machines that hand control to each other</b>.'],
    ['p', 'Press RUN and play for a few minutes first. Then come back and read this with the CODE tab open next to it.'],
    ['h2', 'What you\'ll learn'],
    ['ul', [
      '<b>Scenes</b>: title, map, battle and ending, and how to switch between them',
      '<b>Screen transitions</b>: a dithered fade, and the flashing "battle swirl"',
      '<b>Tile-by-tile movement</b> and a camera that stops at the edge of the map',
      '<b>Areas and warps</b>: one tile map holding a world, a town and a cave',
      '<b>Random encounters</b> driven by sprite flags on the ground tiles',
      'A <b>dialog system</b> with word wrap, a typewriter effect and YES/NO questions',
      '<b>Callbacks</b>: "run this code when the player closes the box"',
      '<b>Data-driven design</b>: people, signs, chests, monsters and heroes are all tables',
      'A full <b>turn-based battle</b> with a speed-sorted turn queue',
      '<b>Battle animation</b>: every action is a little timeline, and the damage lands on the right frame',
      '<b>Six animation frames from one drawing</b>, made by code',
      '<b>Levelling up</b> with stat growth and new spells',
      '<b>Palette cycling</b> to animate water for free',
      '<b>Music</b> that changes with the scene: 5 songs from the MUSIC tab',
    ]],

    ['h2', '1. The big picture: scenes and overlays'],
    ['p', 'The variable <code>scene</code> says which "screen" the game is on. <code>update()</code> and <code>draw()</code> each have one branch per scene:'],
    ['code', `function update() {
  tickEffects();
  if (fade) { updateFade(); return; }   // the game freezes while the screen changes
  if (talk) { updateTalk(); return; }   // ...and while someone is talking
  if (scene === "title") ...
  else if (scene === "map") updateMap();
  else if (scene === "battle") updateBattle();
  ...
}`],
    ['p', 'Notice the two lines at the top. <code>fade</code> and <code>talk</code> are <b>overlays</b>: they sit on top of whatever scene is running and take over the controls while they exist. Because they return early, the map can\'t move while a text box is open, and nothing happens in the middle of a transition. That one pattern prevents a whole family of bugs, such as walking away mid-sentence or starting two battles at once.'],
    ['table', [['Scene', 'What it does', 'Song'], ['title', 'the logo and PRESS START', '0'], ['map', 'walking around (world, town or cave)', '0, 1 or 4'], ['battle', 'a turn-based fight', '2 (3 for the boss)'], ['end', 'the credits', '1']]],

    ['h2', '2. Transitions'],
    ['p', 'Switching scenes instantly feels cheap. Every scene change in Emberfall goes through one function:'],
    ['code', `transition("fade", () => enterArea("town", 49, 16));`],
    ['p', 'It stores <code>{ kind, middle, t, frames }</code> in <code>fade</code>. Each frame <code>t</code> goes up by one. Halfway through, when the screen is completely covered, it calls <code>middle()</code>. That function is where you actually swap the scene, so the player never sees the switch. The second half then uncovers the new scene.'],
    ['p', 'Passing a function as an argument like this is called a <b>callback</b>. You\'ll see it everywhere in this cart.'],
    ['h2', '2b. Dithering: fading with solid colors'],
    ['p', 'Old consoles couldn\'t make a color "50% darker". Instead, they turned a growing share of pixels black in a fixed pattern. Each 4×4 block of pixels turns black in the order given by the <b>Bayer matrix</b>:'],
    ['code', `const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
// pixel (x, y) is black when BAYER[(y % 4) * 4 + (x % 4)] < level`],
    ['p', 'At level 8, exactly half the pixels are black, spread evenly in a checkerboard. Raise the level from 0 to 16 and the screen fades smoothly to black. The battle transition is different: it flashes the screen with a half-dithered white, then slams black bars across from alternate sides.'],
    ['tip', 'Try changing the <code>40</code> in <code>transition(kind, middle, frames = 40)</code> to <code>120</code> to watch the dither pattern slowly.'],

    ['h2', '3. One map, three areas'],
    ['p', 'Open the MAP tab and scroll right. The tile map holds the overworld (40×32 tiles), the town (20×18, exactly one screen) and the cave (40×18). The <code>AREAS</code> table says where each one is:'],
    ['code', `const AREAS = {
  world: { x: 0,  y: 0, w: 40, h: 32, song: 0, name: "THE EMBER VALE" },
  town:  { x: 40, y: 0, w: 20, h: 18, song: 1, name: "BRAMBLEWICK" },
  cave:  { x: 60, y: 0, w: 40, h: 18, song: 4, name: "EMBER CAVE" },
};`],
    ['p', 'All positions in the code (the player, people, warps, chests) are in <b>map tiles</b>, counted from the top-left of the whole map. <code>blocked()</code> refuses to let you walk outside the current area, so the town really feels like a separate place even though it sits right next to the overworld.'],
    ['p', '<b>Warps</b> link the areas. When a step ends on a warp tile, a fade starts and the hero appears somewhere else:'],
    ['code', `{ x: 32, y: 10, to: "cave", tx: 61, ty: 9 },   // the cave mouth`],
    ['tip', 'Add a new area: paint a small room in an empty part of the MAP tab, add it to AREAS, and add two warps (one in and one back out).'],

    ['h2', '4. Tile-by-tile movement'],
    ['p', 'Mossy Peaks moves the player smoothly, pixel by pixel. Classic RPGs move on a grid instead. Pressing a direction does two things:'],
    ['ul', [
      'It changes the hero\'s <b>tile position</b> (<code>tx, ty</code>) right away, if that tile is free.',
      'It sets <code>moving = 8</code>. For the next 8 frames, <code>slide()</code> moves the <b>pixel position</b> (<code>px, py</code>) 1 pixel toward the new tile.',
    ]],
    ['p', 'When <code>moving</code> reaches 0, <code>arrive()</code> runs. That single moment is where warps and encounters are checked. Hold B and the hero moves 2 pixels a frame for 4 frames: running is just a different speed.'],
    ['p', 'Because the hero always stands exactly on a tile when idle, "what\'s in front of me?" is easy: the tile at <code>(tx + dx, ty + dy)</code>. That\'s all <code>interact()</code> needs to find people, chests and signs.'],
    ['h2', '4b. The camera'],
    ['code', `const camX = clamp(player.px - 76, area.x * 8, (area.x + area.w) * 8 - 160);`],
    ['p', 'This centers the hero on screen (76 ≈ half of 160, minus half a sprite), but <code>clamp</code> stops the camera at the area\'s edges so you never see past them. The town is exactly one screen wide, so its camera never moves at all.'],

    ['h2', '5. Random encounters'],
    ['p', 'How does the game know that grass is dangerous and roads are safe? It uses <b>sprite flags</b>. Open the SPRITES tab and click the grass tile (16): flag 1 is on. Forest floor (20) has flag 2, and cave floor (30) has flag 3. Roads, bridges and town tiles have none.'],
    ['code', `const ground = mget(player.tx, player.ty);
const z = [1, 2, 3].find((f) => fget(ground, f));
if (!z) return;                 // safe ground
steps++;
if (steps > SAFE_STEPS && rnd(1) < ENCOUNTER_RATE) startEncounter(pick(ENCOUNTERS[z]), z);`],
    ['p', 'The flag number picks a list of possible monster groups, and <code>pick()</code> chooses one at random. <code>SAFE_STEPS</code> guarantees a few quiet steps after every battle, because nothing feels worse than two fights in a row.'],
    ['tip', 'Want a "repel" item? Set <code>steps = -100</code> when it\'s used. Want a dangerous swamp? Paint a new tile, give it flag 4 and add <code>4: [...]</code> to ENCOUNTERS.'],

    ['h2', '6. Dialog'],
    ['p', '<code>say("ANY AMOUNT OF TEXT")</code> opens a text box. <code>wrapText()</code> breaks the text into lines of at most 37 letters (148 pixels ÷ 4 pixels per letter) without splitting words. <code>say()</code> then groups them into pages of 3 lines.'],
    ['p', 'The <b>typewriter effect</b> is one number: <code>talk.shown</code>, the count of letters revealed so far. It goes up by 1 each frame and <code>drawTalk()</code> prints only that many letters. Pressing Z while it types jumps <code>shown</code> to the end of the page, because impatient players are a fact of life.'],
    ['p', '<code>ask()</code> adds a YES/NO choice and passes the answer to a callback. Here\'s the whole inn:'],
    ['code', `ask(["INNKEEPER: WELCOME, TRAVELERS!", "A ROOM FOR THE NIGHT IS 8G. WOULD YOU LIKE TO REST?"], (yes) => {
  if (!yes) return say("COME BACK ANY TIME!");
  if (gold < INN_COST) return say("OH DEAR... YOU DON'T HAVE ENOUGH GOLD.");
  gold -= INN_COST;
  rest();     // fade out, heal everyone, fade back in
});`],
    ['p', 'Callbacks can chain: the boss\'s lines are a <code>say()</code> whose callback starts the battle transition, and the battle\'s victory callback fades to the ending. Notice that <code>updateTalk()</code> sets <code>talk = null</code> <i>before</i> calling the callback, so the callback is free to open a new box.'],

    ['h2', '7. Everything is data'],
    ['p', 'Scroll through section 1 of the code. The game\'s content is almost all tables: <code>PEOPLE</code>, <code>SIGNS</code>, <code>CHESTS</code>, <code>WARPS</code>, <code>ENCOUNTERS</code>, <code>MONSTERS</code>, <code>SPELLS</code> and <code>HEROES</code>. The code below them is the "engine" that brings the tables to life.'],
    ['p', 'This split is how real RPGs were made. Programmers wrote the engine, and designers filled in tables of monsters, items and maps. To add a villager, you add one line:'],
    ['code', `{ x: 46, y: 9, spr: 8, kind: "talk", text: ["I LOST MY CAT. HAVE YOU SEEN IT?"] },`],
    ['p', 'Chests remember being opened in the <code>opened</code> table, keyed by position: <code>opened["4,27"] = true</code>. This is how RPGs keep track of thousands of "has this happened yet?" switches.'],

    ['h2', '8. Battles'],
    ['p', 'A battle has its own state machine, in the variable <code>state</code>:'],
    ['table', [['state', 'What happens'], ['intro', '"MONSTERS APPEAR!" for a moment'], ['command', 'each living hero picks an action'], ['resolve', 'all actions play out, one at a time'], ['victory', 'EXP, gold and level-ups; Z returns to the map'], ['gameover', 'Z wakes you up at the inn with half your gold']]],
    ['p', '<b>Menus.</b> The command window has three pages, tracked by <code>mode</code>: the main menu, the spell list and choosing a target. <code>menuItems()</code> returns whatever list the current page shows, so the cursor code is the same for every page. <code>%</code> makes the cursor wrap around. B goes back a page, or back to the previous hero.'],
    ['p', '<b>The turn queue.</b> When everyone has chosen, <code>startResolve()</code> puts every action (the heroes\', plus one per monster, plus two for the boss) into one list and sorts it by speed with a little luck:'],
    ['code', `for (const a of queue) a.speed = a.actor.spd + rnd(4);
queue.sort((a, b) => b.speed - a.speed);`],
    ['p', 'Then one action plays every 50 frames so you can read it. Before each action the game checks whether one side has been wiped out. If a hero\'s target died earlier in the round, <code>perform()</code> picks a new one. Forgetting that is a classic RPG bug!'],
    ['p', '<b>Formulas.</b> Physical damage is <code>atk + luck - def</code>, halved when defending and never below 1. Spells use <code>power + mag / 2</code> against half the target\'s defense. That\'s why the MAGE\'s FIRE hits hard while a swing of the staff barely scratches anything.'],
    ['p', '<b>RUN</b> works 60% of the time, but never against the boss. When it works, it sets <code>escaped</code>, and <code>updateResolve()</code> leaves the battle once the message has been shown.'],

    ['h2', '8b. Acting it out: an action is a timeline'],
    ['p', 'A battle that just changes numbers feels flat. Here every action plays like a tiny cutscene. <code>startAct()</code> stores the action in <code>act</code> with a frame counter, <code>t</code>, and two moments from <code>TIMING</code>: <b>hit</b>, when the blow lands, and <b>end</b>, when the next action may start.'],
    ['code', `const TIMING = { fight: [18, 38], spell: [34, 56], ... };   // [hit, end] in frames

function updateAct() {
  act.t++;
  if (act.t === act.hit) perform(act.a);   // the damage happens HERE, not at the start
  if (act.t >= act.end) act = null;        // done: the next action can go
}`],
    ['p', 'Everything else just <b>looks at <code>act.t</code></b> to decide what to draw. A hero attacking walks out for 10 frames, shows the wind-up frame, then the strike frame just before <code>hit</code>, then walks back. The fireball\'s position is worked out from <code>t</code> with <code>lerp</code> (and a <code>sin</code> to make it arc). The slash, the claw marks and the lightning are drawn only for the few frames around <code>hit</code>. Nothing needs its own timer.'],
    ['p', 'The order matters for game feel: the <b>anticipation</b> (stepping out, winding up), then the <b>hit</b> (white flash, knock-back, sparks, the number popping up, a sound), then the <b>recovery</b> (walking back). Change the numbers in <code>TIMING</code> to make battles snappier or more dramatic.'],

    ['h2', '9. Levelling up'],
    ['code', `const expFor = (level) => 6 * level * (level + 1);   // 12, 36, 72, 120, 180...`],
    ['p', 'Each level needs more EXP than the last, so early levels come fast and later ones take real effort. This is called an <b>experience curve</b>. Each hero has a <code>grow</code> table (how much each stat rises per level) and a <code>learn</code> table (spells unlocked at certain levels). The MAGE learns BOLT at level 3 and the CLERIC learns AURA at level 4. <code>levelUp()</code> uses a <code>while</code> loop, so one huge battle can give several levels at once.'],
    ['tip', 'The boss is tuned for a party around level 6. If it\'s too hard, lower <code>WYRM.hp</code>. If you levelled too fast, raise the 6 in <code>expFor</code>.'],

    ['h2', '10. Graphics tricks'],
    ['ul', [
      '<b>Opaque map drawing</b>: <code>map(..., { opaque: true })</code> draws color slot 0 too, so every map tile gets all 4 colors. Sprites drawn normally treat slot 0 as see-through. Each palette below does double duty: the same palette colors a monster and a group of tiles.',
      '<b>Borrowing a palette</b>: in battle, every fighter is drawn with palette 7, recolored just before with <code>setpal()</code> to their own <code>colors</code>. The battle screen shows no map tiles, so palette 7 is free to borrow, and <code>drawBattle()</code> puts its colors back afterwards for the cave. That\'s how MAGMA is the slime\'s drawing in fire colors, and how a hit turns anyone white for a moment (<code>FLASH</code>).',
      '<b>Palette cycling</b>: <code>drawWorld()</code> swaps two colors of the water palette with <code>setpal()</code> every 20 frames. Every water tile on the map shimmers, and no tiles were redrawn. Games used this trick for waterfalls, lava and glowing signs.',
      '<b>Big sprites</b>: the 16×16 fighters are four 8×8 sprites drawn with <code>spr(n, x, y, { w: 2, h: 2 })</code>, and the 32×32 wyrm is sixteen, with <code>w: 4, h: 4</code>.',
      '<b>Stateless particles</b>: the floating embers compute their position from <code>frame()</code> alone, so no list of particles is stored at all.',
    ]],
    ['table', [['Palette', 'Used for'], ['P0', 'knight, mountains'], ['P1', 'mage, houses, chests'], ['P2', 'cleric, paths, signs, bridge'], ['P3', 'slime, grass, trees, forest'], ['P4', 'bat, elder'], ['P5', 'wyrm, magma slime, lava'], ['P6', 'water (cycled)'], ['P7', 'the cave, and borrowed for every fighter in battle']]],

    ['h2', '10b. Six frames from one drawing'],
    ['p', 'Each hero has six battle frames: idle, breathing, wind-up, strike, cheer and knocked out. Only <b>one</b> of them was drawn by hand. Look near the bottom of the file, after the code: the knight is drawn once (<code>KNIGHT</code>), and <code>knightFrames()</code> makes the rest when the cart is built:'],
    ['ul', [
      '<b>A new weapon position</b>: the sword is erased, then painted back as a line of pixels somewhere else (over the shoulder, thrust forward, held high).',
      '<b>Breathing</b>: <code>breathe()</code> sinks everything above the feet by one pixel. Swap between the two every half second and the hero is alive.',
      '<b>Knocked out</b>: <code>lying()</code> turns the picture a quarter turn and drops it to the floor.',
      '<b>Lunging</b>: <code>lean()</code> skews a monster towards the heroes, top first, for its attack frame.',
    ]],
    ['p', 'Artists on real consoles worked the same way: draw one good pose, then make the others by changing as little as possible. It saves time, and the frames match each other perfectly. Open the SPRITES tab and look from sprite 64 onwards to see them all.'],

    ['h2', '11. Music for every scene'],
    ['p', 'Open the MUSIC tab and step through songs 0 to 4: overworld, town, battle, boss and cave. The code only ever says <code>music(n)</code> to start a song and <code>music()</code> to stop it. <code>enterArea()</code> plays the area\'s song, and battles switch to song 2 or 3. Jingles such as the victory fanfare use <code>play()</code> after the music stops.'],
    ['p', 'Menu beeps play on channel 0 while the battle music is also using channel 0. The sound chip <b>mutes the music on that channel</b> for the length of the beep, then lets it continue, exactly like the old handhelds did. Listen for the melody dropping out for an instant when you move the cursor.'],

    ['h2', 'Try this'],
    ['ul', [
      'Add a <b>new villager</b> with something to say (one line in PEOPLE).',
      'Make a <b>second shop</b> that sells an ETHER that restores 20 MP. You\'ll need a new counter like <code>potions</code>, and a new ITEM choice in battle.',
      'Add a <b>poison swamp</b> tile that takes 1 HP from everyone on each step.',
      'Give monsters <b>weaknesses</b>: add <code>weak: "FIRE"</code> to SLIME and double the damage in <code>perform()</code>.',
      'Add a <b>save point</b>: copy party, gold, potions and opened into one object and keep it in a variable when you talk to a statue.',
      'Make the battle swirl different for the boss: a slower, red flash.',
      'Write your own song in the MUSIC tab (song 5) and play it in the cave instead.',
    ]],
  ],
};
