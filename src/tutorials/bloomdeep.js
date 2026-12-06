// =====================================================================
//  Demo game: BLOOMDEEP (a top-down action roguelike)
//  Four floors of random rooms, a sword that swings in an arc, items
//  that stack and combine into synergies (and change how the hero
//  looks), bosses, an ending, and unlocks that last between runs.
// =====================================================================

import { makeCart, spriteBlock, flags, pattern, song, seq, rep, sfxList } from './util.js';

const CODE = `// =============================================
//  BLOOMDEEP
// =============================================
// A blight is eating the roots of the old bloom tree. Pick a hero and
// go down to cut it out: four floors of rooms, a guardian on each, and
// the Blight Heart at the very bottom.
//
// Controls: arrows move, Z swings your weapon (tap it 3 times for a combo),
// X dodges, ENTER (START) pauses.
// Walk over an item to take it. Items stack, some pairs combine into
// SYNERGIES, and every item changes how your hero looks.
// Seeds are kept when you fall: spend them at the camp to make the
// next run stronger. Beating a guardian the first time unlocks a new item.
//
// Things to look at in this code:
//   * makeFloor(): a random map of rooms, made new every floor
//   * HEROES: four heroes, each a weapon, stats and colors, all plain data
//   * COMBO, swingAngle(), drawSmear(): a sword combo with smears, sweeping in arcs
//   * ITEMS and SYNERGIES: items are just data; has("ember") checks them
//   * dressHero(): items change the hero's colors with setpal()
//   * theme(): every floor reuses the same tiles with new palettes
//   * darken(): the lower floors are dark, lit by torches and you
//
// Open the LEARN tab ("Bloomdeep") for the full walkthrough.

// ---------- tuning ----------
// (each hero's speed, hearts and weapon are in HEROES, further down)
const FLOOR_NAMES = ["THE ROOTWAYS", "BONE HOLLOWS", "EMBER VEINS", "THE HEARTWOOD"];

// ---------- sprite numbers (see the SPRITES tab) ----------
const S = {
  floor: [1, 2, 3, 4], crack: 5, moss: 6, pebbles: 7, doorway: 8, lock: 9, pit: 10, pitEdge: 11, spikes: 12,
  cap: 16, cap2: 17, edgeR: 18, edgeL: 19, edgeT: 20, cornerR: 21, cornerL: 22,
  face: 23, face2: 24, faceL: 25, faceR: 26, barsV: 27, barsH: 28, flame: [13, 31],
  heart: 14, half: 15, empty: 29, seed: 30,
  arch: 32, rock: 36, pillar: 38, urn: 40, stairs: 42, pedestal: 44, sideArch: 46,
};
const HERO = { down: [64, 66], up: [68, 70], side: [72, 74], atk: [76, 96, 98, 98] };   // atk: down, up, left, right
const HAT = { horns: [100, 116], crown: [102, 118], hood: [104, 120] };                // [front, side]
const CAPE_BACK = 106, CAPE_SIDE = 108, WINGS = [109, 125];
const SWORD_H = 110, SWORD_D = 128, SWORD_V = 130, SPORE = 126, FIRE = 127, WISP = 131, ORB = 147;
const FOE_ART = { moss: [132, 134], bat: [136, 138], beetle: [140, 142], pod: [160, 162], wraith: [164, 166] };
const BOSS_ART = { mossback: 192, sentinel: 196, heart: 200, head: 204, body: 206, tail: 236 };

// ---------- palettes ----------
// P0 floor, P1 walls, P2 hero's head, P3 hero's tunic, P4 the blade,
// P5 and P6 foes, P7 warm things (hearts, fire, urns). Floors swap the
// colors of P0, P1, P5 and P6; items swap P3 and P4.
const PF = 0, PW = 1, PHEAD = 2, PTUNIC = 3, PBLADE = 4, PFOE = 5, PFOE2 = 6, PWARM = 7;
const THEMES = [
  { floor: [26, 27, 28], wall: [14, 2, 16],  foe: [14, 15, 16], foe2: [22, 23, 24], dark: 0 },
  { floor: [1, 2, 3],    wall: [0, 18, 20],  foe: [26, 27, 28], foe2: [22, 3, 5],   dark: 0.25 },
  { floor: [0, 26, 10],  wall: [0, 6, 7],    foe: [10, 11, 13], foe2: [22, 24, 25], dark: 0.2 },
  { floor: [22, 23, 24], wall: [0, 6, 7],    foe: [14, 16, 17], foe2: [6, 8, 9],    dark: 0.4 },
];

// ---------- light (the same trick as Lantern Vale) ----------
const LIGHT = [1, 2, 3, 4, 5, 5, 7, 8, 9, 13, 11, 12, 13, 5, 15, 16, 17, 13,
               19, 20, 21, 5, 23, 24, 25, 5, 27, 28, 29, 13, 15, 17];
const DARK = [0, 0, 1, 2, 3, 4, 22, 6, 7, 8, 26, 10, 11, 12, 0, 14, 15, 16,
              22, 18, 19, 20, 0, 22, 23, 24, 0, 26, 27, 28, 0, 30];
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const dith = (x, y, amount) => BAYER[(y & 3) * 4 + (x & 3)] < amount * 16;

// ---------- directions: 0 down, 1 up, 2 left, 3 right ----------
const DIRS = [[0, 1], [0, -1], [-1, 0], [1, 0]];
const OPPOSITE = [1, 0, 3, 2];

// =============================================
//  ITEMS: plain data. has("ember") asks "do I have it?"
// =============================================
const ITEMS = [
  { id: "ember",  name: "EMBER EDGE",    text: "Your blade sets foes on fire.",         icon: 168, colors: [6, 11, 13] },
  { id: "frost",  name: "FROST EDGE",    text: "Hits chill foes. They slow right down.", icon: 169, colors: [18, 20, 21] },
  { id: "long",   name: "LONG EDGE",     text: "A longer blade. More reach.",           icon: 170, colors: [1, 3, 5] },
  { id: "moon",   name: "MOON CHARM",    text: "At full health, swings fire crescents.", icon: 171, colors: [10, 12, 13] },
  { id: "horns",  name: "HORNED HELM",   text: "Hit harder. Foes fly further.",         icon: 172, colors: [26, 28, 29] },
  { id: "thorn",  name: "THORN MAIL",    text: "Foes that hurt you get hurt back.",     icon: 173, colors: [14, 15, 16] },
  { id: "cape",   name: "WIND CAPE",     text: "Dodge further, and more often.",        icon: 174, colors: [6, 7, 8] },
  { id: "boots",  name: "FEATHER BOOTS", text: "Run faster.",                           icon: 175, colors: [26, 27, 5] },
  { id: "locket", name: "HEART LOCKET",  text: "One more heart, and a full heal.",      icon: 184, colors: [10, 12, 13] },
  { id: "wisp",   name: "WISP LANTERN",  text: "A wisp circles you and burns foes.",    icon: 185, colors: [22, 24, 25], unlock: "boss1" },
  { id: "echo",   name: "ECHO RING",     text: "Every swing happens twice.",            icon: 186, colors: [18, 23, 25], unlock: "boss2" },
  { id: "storm",  name: "STORM SIGIL",   text: "Every 4th swing calls down lightning.", icon: 187, colors: [22, 12, 13], unlock: "boss3" },
  { id: "hood",   name: "CRIMSON HOOD",  text: "Every 8 foes you beat heal you.",       icon: 188, colors: [6, 7, 9], unlock: "hood" },
];
const SYNERGIES = [
  { a: "ember", b: "frost", name: "STEAMBLADE",   text: "Hits burst into scalding steam." },
  { a: "ember", b: "moon",  name: "SUNFLARE",     text: "Your crescents burn." },
  { a: "frost", b: "moon",  name: "ICE MOON",     text: "Your crescents freeze." },
  { a: "moon",  b: "echo",  name: "TRIPLE MOON",  text: "Echoes fire three crescents." },
  { a: "wisp",  b: "echo",  name: "TWIN WISPS",   text: "A second wisp joins you." },
  { a: "wisp",  b: "ember", name: "WILL-O-FIRE",  text: "Your wisp burns hot." },
  { a: "thorn", b: "cape",  name: "BRAMBLE DASH", text: "Dodging through foes hurts them." },
  { a: "cape",  b: "boots", name: "GALE",         text: "Dodge again almost at once." },
  { a: "horns", b: "long",  name: "GIANT'S EDGE", text: "Your hits stun foes." },
  { a: "storm", b: "moon",  name: "STORM MOON",   text: "Crescents call lightning." },
  { a: "hood",  b: "thorn", name: "BLOODTHORN",   text: "Thorns can heal you." },
];
const has = (id) => run.items.includes(id);
const syn = (name) => run.synergies.includes(name);
const itemById = (id) => ITEMS.find((i) => i.id === id);

// Upgrades bought with seeds at the camp. They last for every run after.
const UPGRADES = [
  { id: "sturdy", name: "STURDY HEART", text: "Start with 4 hearts.",       cost: 25, icon: 190, colors: [6, 8, 9] },
  { id: "hood",   name: "CRIMSON HOOD", text: "A new item can appear.",     cost: 30, icon: 188, colors: [6, 7, 9] },
  { id: "sharp",  name: "WHETSTONE",    text: "+1 sword damage, always.",   cost: 45, icon: 191, colors: [1, 3, 13] },
  { id: "lucky",  name: "LUCKY START",  text: "Start each run with an item.", cost: 60, icon: 189, colors: [14, 15, 16] },
];

// ---------- foes ----------
// hp grows deeper down. dmg is in half hearts.
const FOES = {
  moss:   { hp: 3, w: 12, h: 9,  dmg: 1 },
  bat:    { hp: 2, w: 10, h: 8,  dmg: 1, fly: true },
  beetle: { hp: 7, w: 12, h: 10, dmg: 2 },
  pod:    { hp: 5, w: 12, h: 10, dmg: 1 },
  wraith: { hp: 5, w: 10, h: 11, dmg: 1, fly: true },
};
const FLOOR_FOES = [
  ["moss", "moss", "bat", "pod"],
  ["moss", "bat", "beetle", "wraith"],
  ["moss", "beetle", "pod", "wraith", "bat"],
  ["moss", "bat", "beetle", "pod", "wraith"],
];
const BOSSES = [
  { kind: "mossback", name: "MOSSBACK",            hp: 46,  w: 26, h: 16 },
  { kind: "sentinel", name: "THE HOLLOW SENTINEL", hp: 62,  w: 22, h: 20, fly: true },
  { kind: "serpent",  name: "CINDER SERPENT",      hp: 78,  w: 12, h: 12, fly: true },
  { kind: "heart",    name: "THE BLIGHT HEART",    hp: 120, w: 26, h: 24, fly: true },
];

// ---------- rooms ----------
// Each room is 8 x 6 blocks of 16 x 16 pixels inside its walls.
// . floor  R rock  I pillar  O pit  ^ spikes  u urn  e a foe starts here
const LAYOUTS = [
  "........|.e....e.|..R..R..|..R..R..|.e....e.|........",
  "u......u|.OO..OO.|.Oe..eO.|.Oe..eO.|.OO..OO.|u......u",
  "........|.I.ee.I.|........|........|.I.ee.I.|........",
  "..u..u..|.R....R.|..e..e..|..e..e..|.R....R.|........",
  "........|..^^^^..|.e^..^e.|.e^..^e.|..^^^^..|........",
  "R......u|.e.RR.e.|...RR...|...RR...|.e.RR.e.|u......R",
  "........|.OOOOOO.|.e....e.|.e....e.|.OOOOOO.|........",
  "u.....eu|.I....I.|..e.....|.....e..|.I....I.|u......u",
  "........|.^.e.^..|...^....|....^...|..^.e.^.|........",
  ".e....e.|..RRRR..|..R..R..|..R..R..|..RRRR..|.e....e.",
  "OO....OO|O.e..e.O|........|........|O.e..e.O|OO....OO",
  "........|.u.II.u.|..e..e..|..e..e..|.u.II.u.|........",
  "...^^...|.e.^^.e.|^^....^^|^^....^^|.e.^^.e.|...^^...",
  "I......I|..e..e..|...OO...|...OO...|..e..e..|I......I",
];
const PLAIN = {
  start: "........|.I....I.|........|........|.I....I.|........",
  item:  "........|..I..I..|........|........|..I..I..|........",
  boss:  "I......I|........|........|........|........|I......I",
};
// The tiles a door opens in each wall (down, up, left, right)
const DOOR_TILES = [
  [[9, 14], [10, 14], [9, 15], [10, 15]],
  [[9, 0], [10, 0], [9, 1], [10, 1]],
  [[0, 7], [1, 7], [0, 8], [1, 8]],
  [[18, 7], [19, 7], [18, 8], [19, 8]],
];
// Sound effects (the SFX tab)
const SFX = { swing: 0, hit: 1, hurt: 2, seed: 3, item: 4, boom: 5, blip: 6, door: 7, wave: 8, dash: 9, pop: 10, shoot: 11, thud: 12, zap: 13,
              swing2: 14, spin: 15, thump: 16, crunch: 17, heavy: 18, clink: 19 };

// =============================================
//  HEROES: four ways to play, all plain data
// =============================================
// You pick one at the camp. Each has a weapon (a combo of three swings,
// see THE SWORD below for what the numbers mean), stats, and the colors
// of palettes P2 (head), P3 (tunic) and P4 (weapon).
//   hp: half hearts      speed: pixels per frame     dmg: damage per hit
//   reach: a longer blade knock: how far hits push  roll: time between dodges (1 = normal)
//   bolts: every swing also throws a moon bolt      unlock: what you must do to meet them
const SPIN = -1.6 + PI * 2 + 0.5;   // where a spin ends: a full turn and a bit more
const HEROES = [
  { id: "wren", name: "WREN", title: "THE WANDERER", weapon: "ROOT SWORD",
    text: "Slash, backhand, spin. Good at everything.",
    hp: 6, speed: 1.15, dmg: 2, reach: 0, knock: 1, roll: 1,
    head: [0, 11, 29], tunic: [0, 19, 20], blade: [1, 3, 5],
    combo: [
      { from: -1.7, to: 0.35,  sweep: 4, len: 12, lunge: 1.1, power: 1,   sound: SFX.swing },   // slash
      { from: 1.7,  to: -0.35, sweep: 4, len: 12, lunge: 1.1, power: 1,   sound: SFX.swing2 },  // backhand
      { from: -1.6, to: SPIN,  sweep: 9, len: 21, lunge: 0.5, power: 1.6, sound: SFX.spin },    // spin
    ] },
  { id: "bram", name: "BRAM", title: "THE WARDEN", weapon: "GREATAXE",
    text: "Slow, wide swings that hit hard and send foes flying. Tough.",
    hp: 8, speed: 0.95, dmg: 3, reach: 4, knock: 1.5, roll: 1.3,
    head: [0, 26, 28], tunic: [0, 10, 11], blade: [1, 2, 4],
    combo: [
      { from: -2.2, to: 0.7,  sweep: 7,  len: 20, lunge: 1.4, power: 1.2, sound: SFX.swing },  // a wide chop
      { from: 2.2,  to: -0.7, sweep: 7,  len: 20, lunge: 1.4, power: 1.2, sound: SFX.swing2 }, // and back
      { from: -1.6, to: SPIN, sweep: 14, len: 30, lunge: 0.3, power: 2.2, sound: SFX.spin },   // a heavy whirl
    ] },
  { id: "sable", name: "SABLE", title: "THE THORN", weapon: "TWIN DAGGERS",
    text: "Tiny, very fast stabs and a quick dodge. Only 2 hearts!",
    hp: 4, speed: 1.45, dmg: 1, reach: 0, knock: 0.6, roll: 0.55,
    head: [0, 1, 29], tunic: [0, 14, 15], blade: [22, 24, 25],
    combo: [
      { from: -0.8, to: 0.5,  sweep: 2, len: 7,  lunge: 1.3, power: 1,   sound: SFX.swing },   // flick
      { from: 0.8,  to: -0.5, sweep: 2, len: 7,  lunge: 1.3, power: 1,   sound: SFX.swing2 },  // flick
      { from: 0,    to: 0,    sweep: 3, len: 11, lunge: 3.2, power: 1.5, sound: SFX.spin },    // a lunging stab
    ] },
  { id: "moth", name: "MOTH", title: "THE LANTERN", weapon: "MOON STAFF",
    text: "A weak bonk, but every swing also throws a moon bolt.",
    hp: 6, speed: 1.05, dmg: 1, reach: 0, knock: 0.8, roll: 1, bolts: true, unlock: "boss1",
    head: [0, 5, 29], tunic: [0, 23, 24], blade: [26, 27, 13],
    combo: [
      { from: -1.2, to: 0.5,  sweep: 5,  len: 15, lunge: 0.4, power: 1,   sound: SFX.swing },
      { from: 1.2,  to: -0.5, sweep: 5,  len: 15, lunge: 0.4, power: 1,   sound: SFX.swing2 },
      { from: -1.6, to: SPIN, sweep: 10, len: 22, lunge: 0.3, power: 1.4, sound: SFX.spin },
    ] },
];
const heroById = (id) => HEROES.find((h) => h.id === id) ?? HEROES[0];
const heroOpen = (h) => !h.unlock || meta.unlocked[h.unlock];

// =============================================
//  STATE
// =============================================
let meta;                  // kept between runs: seeds, upgrades, unlocks, records
let run;                   // this run: floor, health, items...
let p;                     // the hero
let hero = HEROES[0];      // who you picked: their weapon, stats and colors (see HEROES)
let paused = false, pauseSel = 0, giveUpSure = false;   // the pause screen (START)
let rooms, room;           // the rooms of this floor (a 7 x 7 grid), and the one you're in
let foes = [], shots = [], waves = [], drops = [], pops = [], bolts = [], banners = [], petals = [];
let sparks = [];            // hit sparks and rings (drawn with lines and circles)
let freeze = 0, slide = null, flash = 0, nextId = 1, wispAngle = 0, nowPlaying = -1;

// music(n) starts a song from the beginning, so only call it when the song changes
function tune(n) { if (n !== nowPlaying) { nowPlaying = n; music(n); } }

function init() {
  meta = load("meta", null) ?? {};
  meta.seeds ??= 0; meta.bought ??= {}; meta.unlocked ??= {}; meta.seen ??= {};
  meta.runs ??= 0; meta.wins ??= 0; meta.deepest ??= 0; meta.best ??= 0;
  meta.hero ??= "wren"; meta.heroWins ??= {};
  for (let i = 0; i < 40; i++) petals.push({ x: rnd(160), y: rnd(144), s: 0.2 + rnd(0.4), ph: rnd(6) });
  theme(0);
  scene(title);
}
const saveMeta = () => save("meta", meta);

// Every floor uses the same tiles: only the palettes change.
function theme(n) {
  const th = THEMES[n];
  for (let i = 0; i < 3; i++) {
    setpal(PF, i + 1, th.floor[i]); setpal(PW, i + 1, th.wall[i]);
    setpal(PFOE, i + 1, th.foe[i]); setpal(PFOE2, i + 1, th.foe2[i]);
  }
}

// =============================================
//  A RUN, A FLOOR
// =============================================
function newRun() {
  hero = heroById(meta.hero);
  COMBO = hero.combo;                  // the sword code below swings whatever weapon this is
  paused = false;
  const hp = hero.hp + (meta.bought.sturdy ? 2 : 0);
  run = { floor: 0, hp, maxHp: hp, items: [], synergies: [], placed: [], seeds: 0, kills: 0,
          time: 0, unlocks: [], bossDeath: null, endIn: 0 };
  meta.runs++;
  saveMeta();
  p = { x: 76, y: 62, w: 8, h: 6, face: 0, step: 0, sw: null, combo: 0, comboT: 0, swings: 0, echoIn: 0, ghost: null, scarf: null,
        roll: 0, rollCD: 0, rx: 0, ry: 0, rollHit: {}, hurt: 0, kx: 0, ky: 0, trail: [], hoodKills: 0 };
  if (meta.bought.lucky) {
    const it = pickItem();
    if (it) giveItem(it, true);
  }
}

function newFloor() {
  theme(run.floor);
  rooms = makeFloor();
  const start = rooms.find((r) => r && r.kind === "start");
  enterRoom(start, -1);
  tune(1);
}

// A random map of rooms: start in the middle, then keep adding a room
// next to one we already have. A room may only touch one other room when
// it's added, so the map branches out like roots instead of a blob.
function makeFloor() {
  const want = 7 + run.floor * 2 + rndi(2);
  for (let tries = 0; tries < 200; tries++) {
    const grid = Array(49).fill(null), list = [];
    const add = (gx, gy, kind) => {
      const r = { gx, gy, kind, seed: rndi(9999), layout: LAYOUTS[rndi(LAYOUTS.length)], visited: false,
                  cleared: kind !== "fight", broken: {}, item: null, stairs: false };
      grid[gy * 7 + gx] = r; list.push(r);
      return r;
    };
    add(3, 3, "start");
    for (let guard = 0; list.length < want && guard < 600; guard++) {
      const from = list[rndi(list.length)], [dx, dy] = DIRS[rndi(4)];
      const gx = from.gx + dx, gy = from.gy + dy;
      if (gx < 0 || gy < 0 || gx > 6 || gy > 6 || grid[gy * 7 + gx]) continue;
      if (neighbours(grid, gx, gy) > 1) continue;
      add(gx, gy, "fight");
    }
    // dead ends (rooms with one door) become the guardian's room and the item room
    const ends = list.filter((r) => r.kind !== "start" && neighbours(grid, r.gx, r.gy) === 1);
    if (list.length < want || ends.length < 2) continue;
    const dist = (r) => abs(r.gx - 3) + abs(r.gy - 3);
    ends.sort((a, b) => dist(b) - dist(a));
    const boss = ends[0], treasure = ends[1 + rndi(ends.length - 1)];
    boss.kind = "boss"; boss.cleared = false;
    treasure.kind = "item"; treasure.cleared = true; treasure.item = pickItem();
    return grid;
  }
  return null;
}

function neighbours(grid, gx, gy) {
  let n = 0;
  for (const [dx, dy] of DIRS) {
    const x = gx + dx, y = gy + dy;
    if (x >= 0 && y >= 0 && x < 7 && y < 7 && grid[y * 7 + x]) n++;
  }
  return n;
}
const roomAt = (gx, gy) => (gx < 0 || gy < 0 || gx > 6 || gy > 6 ? null : rooms[gy * 7 + gx]);
const doorTo = (r, d) => roomAt(r.gx + DIRS[d][0], r.gy + DIRS[d][1]);

// An item nobody has placed or taken yet (and that you've unlocked).
function pickItem() {
  const pool = ITEMS.filter((i) => (!i.unlock || meta.unlocked[i.unlock] || meta.bought[i.unlock]) &&
    !run.items.includes(i.id) && !run.placed.includes(i.id));
  if (!pool.length) return null;
  const it = pool[rndi(pool.length)].id;
  run.placed.push(it);
  return it;
}

// =============================================
//  BUILDING A ROOM IN THE MAP
// =============================================
// The room you're in lives in the MAP at columns 0-19. While you walk
// to the next room it is built at columns 20-39, and both slide.
const hash = (x, y, s) => (((x * 73856093) ^ (y * 19349663) ^ (s * 83492791)) >>> 0);

function buildRoom(r, ox) {
  const put = (x, y, n, layer) => mset(ox + x, y, n, layer);
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 20; x++) {
      put(x, y, 0, "top");
      // floor: 16 x 16 slabs made of 4 tiles, now and then cracked or mossy
      const q = ((y - 2) & 1) * 2 + ((x - 2) & 1), h = hash(x >> 1, y >> 1, r.seed) % 19;
      let t = S.floor[q];
      if (h === 0 && q === 3) t = S.crack;
      if (h === 1 && q === 0) t = S.moss;
      if (h === 2 && q === 1) t = S.pebbles;
      put(x, y, t);
      put(x, y + 16, t);     // the bare floor, drawn first, under rocks and urns
    }
  }
  // walls: the top wall shows its face; the others are seen from above
  for (let x = 0; x < 20; x++) {
    put(x, 0, x & 1 ? S.cap2 : S.cap);
    put(x, 15, (x + 1) & 1 ? S.cap2 : S.cap);
    if (x >= 2 && x <= 17) { put(x, 1, hash(x, 1, r.seed) % 3 ? S.face : S.face2); put(x, 14, S.edgeT); }
  }
  for (let y = 1; y < 15; y++) {
    put(0, y, y & 1 ? S.cap2 : S.cap); put(19, y, y & 1 ? S.cap : S.cap2);
    if (y >= 2 && y <= 13) { put(1, y, S.edgeR); put(18, y, S.edgeL); }
  }
  put(1, 1, S.faceL); put(18, 1, S.faceR); put(1, 14, S.cornerR); put(18, 14, S.cornerL);
  // doors
  for (let d = 0; d < 4; d++) {
    if (!doorTo(r, d)) continue;
    for (const [x, y] of DOOR_TILES[d]) put(x, y, r.cleared ? S.doorway : S.lock);
  }
  // the layout, one 16 x 16 block at a time
  const plan = (PLAIN[r.kind] ?? r.layout).split("|");
  for (let by = 0; by < 6; by++) {
    for (let bx = 0; bx < 8; bx++) {
      if (keepClear(bx, by)) continue;
      const ch = plan[by][bx], x = 2 + bx * 2, y = 2 + by * 2;
      const block = (n, layer) => { put(x, y, n, layer); put(x + 1, y, n + 1, layer); put(x, y + 1, n + 16, layer); put(x + 1, y + 1, n + 17, layer); };
      if (ch === "R") block(S.rock);
      if (ch === "u" && !r.broken[bx + by * 8]) block(S.urn);
      if (ch === "^") { put(x, y, S.spikes); put(x + 1, y, S.spikes); put(x, y + 1, S.spikes); put(x + 1, y + 1, S.spikes); }
      if (ch === "I") {
        // a pillar: its base is solid, its top is on the TOP layer so you walk behind it
        put(x, y, S.pillar, "top"); put(x + 1, y, S.pillar + 1, "top");
        put(x, y + 1, S.pillar + 16); put(x + 1, y + 1, S.pillar + 17);
      }
      if (ch === "O") {
        for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) put(x + i, y + j + 16, 0);   // no floor under a pit
        const above = by > 0 && plan[by - 1][bx] === "O";
        put(x, y, above ? S.pit : S.pitEdge); put(x + 1, y, above ? S.pit : S.pitEdge);
        put(x, y + 1, S.pit); put(x + 1, y + 1, S.pit);
      }
    }
  }
}
// the blocks in front of each door are always kept clear, so you can get in and out
const keepClear = (bx, by) => ((bx === 3 || bx === 4) && (by === 0 || by === 5)) || ((by === 2 || by === 3) && (bx === 0 || bx === 7));

function setDoors(open) {
  for (let d = 0; d < 4; d++) {
    if (!doorTo(room, d)) continue;
    for (const [x, y] of DOOR_TILES[d]) mset(x, y, open ? S.doorway : S.lock);
  }
}

// =============================================
//  ENTERING A ROOM
// =============================================
// from: the direction you walked to get here (-1 = you just arrived on the floor)
function enterRoom(r, from) {
  room = r;
  r.visited = true;
  buildRoom(r, 0);
  foes = []; shots = []; waves = []; drops = []; bolts = [];
  p.trail = []; p.ghost = null; p.echoIn = 0; p.kx = 0; p.ky = 0; p.sw = null; p.scarf = null; sparks = [];
  if (from < 0) { p.x = 76; p.y = 66; }
  else {
    const side = OPPOSITE[from];   // the door you come in through
    if (side === 0) { p.x = 76; p.y = 104; }
    if (side === 1) { p.x = 76; p.y = 18; }
    if (side === 2) { p.x = 18; p.y = 61; }
    if (side === 3) { p.x = 134; p.y = 61; }
    p.face = from;
  }
  if (r.kind === "fight" && !r.cleared) spawnFoes(r);
  if (r.kind === "boss" && !r.cleared) {
    const b = BOSSES[run.floor];
    banners.push({ title: b.name, text: "Guardian of " + FLOOR_NAMES[run.floor].toLowerCase(), c: 8, t: 120 });
    spawnBoss(b);
    tune(2);
  } else if (r.kind !== "boss") tune(1);
}

function spawnFoes(r) {
  const plan = r.layout.split("|"), spots = [], free = [];
  for (let by = 0; by < 6; by++) {
    for (let bx = 0; bx < 8; bx++) {
      const c = { x: 16 + bx * 16, y: 16 + by * 16 };
      if (abs(c.x + 8 - p.x) + abs(c.y + 8 - p.y) < 56) continue;    // not right next to you
      if (plan[by][bx] === "e") spots.push(c);
      else if (plan[by][bx] === ".") free.push(c);
    }
  }
  const kinds = FLOOR_FOES[run.floor], count = 3 + run.floor + rndi(2);
  for (let i = 0; i < count; i++) {
    const list = spots.length ? spots : free;
    if (!list.length) break;
    const c = list.splice(rndi(list.length), 1)[0];
    spawnFoe(kinds[rndi(kinds.length)], c.x + 8, c.y + 8);
  }
}

function spawnFoe(kind, cx, cy) {
  const k = FOES[kind];
  const hp = round(k.hp * (1 + run.floor * 0.4));
  const f = { id: nextId++, kind, x: cx - k.w / 2, y: cy - k.h / 2, w: k.w, h: k.h, hp, maxHp: hp,
              dmg: k.dmg + (run.floor >= 2 ? 1 : 0), fly: !!k.fly, t: 0, seed: rndi(60), spawn: 30,
              kx: 0, ky: 0, flash: 0, burn: 0, chill: 0, stun: 0, wispCD: 0, vx: 0, vy: 0 };
  foes.push(f);
  burst(cx, cy, [3, 2, 1], 12, { speed: 0.8, life: 24 });
  return f;
}

function spawnBoss(b) {
  const f = { id: nextId++, kind: b.kind, name: b.name, boss: true, x: 80 - b.w / 2, y: 40, w: b.w, h: b.h,
              hp: b.hp, maxHp: b.hp, dmg: 2, fly: !!b.fly, t: 0, seed: 0, spawn: 70, kx: 0, ky: 0, flash: 0,
              burn: 0, chill: 0, stun: 0, wispCD: 0, vx: 0, vy: 0, attacks: 0, ang: PI / 2, trail: [], parts: [] };
  if (b.kind === "heart") { f.x = 67; f.y = 22; }
  foes.push(f);
  if (b.kind === "serpent") {
    for (let i = 0; i < 7; i++) {
      const s = { id: nextId++, kind: "segment", owner: f, tail: i === 6, x: f.x, y: f.y, w: 12, h: 12, dmg: 1,
                  fly: true, t: 0, spawn: 70, kx: 0, ky: 0, flash: 0, burn: 0, chill: 0, stun: 0, wispCD: 0 };
      f.parts.push(s); foes.push(s);
    }
  }
}

// =============================================
//  TITLE
// =============================================
const title = {
  init() { tune(0); theme(0); },
  update() {
    if (btnp("a") || btnp("start")) { sfx(SFX.blip); scene(camp, "fade"); }
  },
  draw() {
    drawTree(0);
    logo("BLOOMDEEP", 80);
    outlined("A BLIGHT IN THE ROOTS", 80 - textw("A BLIGHT IN THE ROOTS") / 2, 100, 24);
    if (frame() % 60 < 40) outlined("PRESS {A}", 66, 116, 13);
  },
};

// =============================================
//  THE CAMP: spend seeds, then go down
// =============================================
const camp = {
  init() { this.sel = 0; this.msg = ""; this.msgT = 0; tune(0); theme(0); },
  update() {
    const n = UPGRADES.length + 1;
    if (btnp("up")) { this.sel = (this.sel + n - 1) % n; sfx(SFX.blip); }
    if (btnp("down")) { this.sel = (this.sel + 1) % n; sfx(SFX.blip); }
    if (this.msgT > 0) this.msgT--;
    if (btnp("a") || btnp("start")) {
      if (this.sel === 0) { scene(pick, "fade"); return; }   // choose a hero first
      const u = UPGRADES[this.sel - 1];
      if (meta.bought[u.id]) { this.msg = "YOU ALREADY HAVE IT"; }
      else if (meta.seeds < u.cost) { this.msg = "NOT ENOUGH SEEDS"; sfx(SFX.hurt); }
      else {
        meta.seeds -= u.cost; meta.bought[u.id] = true; saveMeta();
        this.msg = u.name + "!"; sfx(SFX.item);
        burst(80, 70, [13, 12, 11], 30, { speed: 1.5 });
      }
      this.msgT = 90;
    }
  },
  draw() {
    dressAs(heroById(meta.hero));    // your last hero rests by the fire
    drawCamp();
    const X = 72, W = 84;
    shadeBox(X, 4, W, 136);
    outlined("THE CAMP", X + 4, 8, 13);
    spr(S.seed, X + W - 26, 6);
    print("" + meta.seeds, X + W - 16, 8, 12);
    const rows = [{ name: "DESCEND", text: meta.runs ? "The roots are waiting. Try again." : "Go down into the roots." }].concat(UPGRADES);
    rows.forEach((r, i) => {
      const y = 20 + i * 12, on = i === this.sel;
      if (on) rectfill(X + 2, y - 2, W - 4, 11, 22);
      if (r.icon) {
        drawIcon(r, X + 4, y);
        if (meta.bought[r.id]) print("OK", X + W - 12, y + 1, 16);
        else print("" + r.cost, X + W - 12, y + 1, meta.seeds >= r.cost ? 12 : 2);
      } else if (on && frame() % 30 < 20) print(">", X + 5, y + 1, 13);
      print(r.name, X + 14, y + 1, on ? 13 : 4);
    });
    const msg = this.msgT > 0 ? this.msg : rows[this.sel].text;
    wrap(msg, 19).forEach((l, i) => print(l, X + 4, 82 + i * 7, this.msgT > 0 ? 12 : 3));
    // the items you've unlocked (dark ones are still locked)
    ITEMS.forEach((it, i) => {
      const x = X + 6 + (i % 7) * 10, y = 101 + flr(i / 7) * 10;
      drawIcon(it, x, y);
      const open = !it.unlock || meta.unlocked[it.unlock] || meta.bought[it.unlock];
      if (!open) silhouette(x, y);
      else if (!meta.seen[it.id]) pset(x + 7, y, 12);
    });
    print("RUNS " + meta.runs + "  WINS " + meta.wins, X + 4, 124, 2);
    print("DEEPEST FLOOR " + meta.deepest, X + 4, 131, 2);
  },
};

// =============================================
//  CHOOSE A HERO
// =============================================
// Left and right pick a card. The cards and the details below are all
// drawn from the HEROES data, so a new hero only needs a new entry there.
const pick = {
  init() { this.sel = max(0, HEROES.findIndex((h) => h.id === meta.hero)); },
  update() {
    const n = HEROES.length;
    if (btnp("left")) { this.sel = (this.sel + n - 1) % n; sfx(SFX.blip); }
    if (btnp("right")) { this.sel = (this.sel + 1) % n; sfx(SFX.blip); }
    if (btnp("b")) { sfx(SFX.blip); scene(camp, "fade"); return; }
    if (btnp("a") || btnp("start")) {
      const h = HEROES[this.sel];
      if (!heroOpen(h)) { sfx(SFX.hurt); shake(2, 8); return; }
      meta.hero = h.id;
      saveMeta();
      sfx(SFX.item);
      newRun();
      scene(floorIntro, "fade");
    }
  },
  draw() {
    dressAs(HEROES[this.sel]);
    drawCamp();
    camera();
    rectfill(4, 4, 152, 136, 0);     // a solid panel: the camp only shows round the edges
    rect(4, 4, 152, 136, 22);
    outlined("CHOOSE YOUR HERO", 80 - textw("CHOOSE YOUR HERO") / 2, 9, 13);
    // the cards
    HEROES.forEach((h, i) => {
      const x = 8 + i * 37, y = 18, on = i === this.sel, open = heroOpen(h);
      rectfill(x, y, 33, 36, on ? 22 : 0);
      rect(x, y, 33, 36, on ? (frame() % 30 < 20 ? 13 : 12) : 1);
      dressAs(open ? h : { head: [0, 1, 1], tunic: [0, 1, 1], blade: [0, 1, 1] });   // locked: a shadow
      const step = on && open ? flr(frame() / 12) % 2 : 0;
      spr(HERO.down[step], x + 8, y + 4, { w: 2, h: 2 });
      const name = open ? h.name : "???";
      print(name, x + 17 - textw(name) / 2, y + 26, on ? 13 : 3);
      if (meta.heroWins[h.id]) print("*", x + 27, y + 3, 12);    // this hero has won a run
    });
    // details of the one picked
    const h = HEROES[this.sel], X = 12;
    if (!heroOpen(h)) {
      outlined("LOCKED", 80 - textw("LOCKED") / 2, 66, 8);
      wrap("Beat the guardian of the first floor to meet this hero.", 34).forEach((l, i) => print(l, X, 80 + i * 8, 4));
    } else {
      outlined(h.name + ", " + h.title, X, 60, 13);
      print("WEAPON: " + h.weapon, X, 70, 12);
      wrap(h.text, 34).forEach((l, i) => print(l, X, 79 + i * 7, 4));
      // stats as pips: worked out from the numbers in HEROES
      const stats = [["SPEED", round((h.speed - 0.7) * 6)], ["POWER", round(h.dmg * 1.5)], ["DODGE", round(3 / h.roll)]];
      print("HEARTS", X, 96, 3);
      for (let i = 0; i < h.hp / 2; i++) spr(S.heart, X + 34 + i * 8, 94);
      stats.forEach(([label, n], j) => {
        const y = 105 + j * 8;
        print(label, X, y, 3);
        for (let i = 0; i < 5; i++) rectfill(X + 35 + i * 8, y, 6, 4, i < clamp(n, 1, 5) ? 12 : 1);
      });
    }
    const keys = "{DPAD} CHOOSE   {A} GO   {B} BACK";
    print(keys, 80 - textw(keys) / 2, 131, 3);
  },
};

// =============================================
//  FLOOR INTRO
// =============================================
const floorIntro = {
  init() { this.t = 0; newFloor(); tune(-1); },
  update() {
    this.t++;
    if (this.t > 110 || (this.t > 20 && btnp("a"))) { scene(playing, "fade"); tune(1); }
  },
  draw() {
    cls(0);
    // roots growing down the screen
    for (let i = 0; i < 9; i++) {
      let x = 10 + i * 18;
      for (let y = 0; y < min(144, this.t * 3); y += 2) {
        x += sin(y / 13 + i) * 0.6;
        pset(x, y, getpal(PW, 1)); pset(x + 1, y, getpal(PW, 2));
      }
    }
    const f = "FLOOR " + (run.floor + 1);
    logo(f, 50);
    outlined(FLOOR_NAMES[run.floor], (160 - textw(FLOOR_NAMES[run.floor])) / 2, 76, getpal(PW, 3));
  },
};

// =============================================
//  PLAYING
// =============================================
const playing = {
  update() {
    if (paused) { updatePause(); return; }       // the world holds still while paused
    if (btnp("start") && run.hp > 0 && !run.bossDeath && !slide && run.endIn === 0) {
      paused = true; pauseSel = 0; giveUpSure = false;
      sfx(SFX.blip);
      return;
    }
    run.time++;
    if (banners.length && --banners[0].t <= 0) banners.shift();
    for (const n of pops) { n.t--; n.y -= 0.35; }
    pops = pops.filter((n) => n.t > 0);
    if (flash > 0) flash--;
    if (freeze > 0) { freeze--; return; }           // hit-stop: the world holds still for a moment
    if (slide) { stepSlide(); return; }
    if (run.bossDeath) { bossDying(); return; }
    if (run.endIn > 0 && --run.endIn === 0) { scene(ending, "fade"); return; }
    for (const k of sparks) k.t--;
    sparks = sparks.filter((k) => k.t > 0);
    moveHero();
    updateScarf();
    updateSword();
    updateFoes();
    updateShots();
    updateWaves();
    updateWisps();
    updateDrops();
    updateRoom();
    for (const b of bolts) b.t--;
    bolts = bolts.filter((b) => b.t > 0);
  },
  draw() {
    dressHero();
    cls(0);
    if (slide) drawSlide();
    else drawRoom();
    drawHud();
    if (paused) drawPause();
    else drawBanner();
    // for the DEBUG panel
    camera(0, -16);
    hitbox(p.x, p.y, p.w, p.h, 12);
    for (const f of foes) if (!f.dead) hitbox(f.x, f.y, f.w, f.h, 8);
    if (p.sw) { const b = reach(blade(swingAngle(p.sw, p.sw.t))); hitbox(b.x, b.y, b.w, b.h, 13); }
    camera();
    watch("floor", run.floor + 1);
    watch("room", room.gx + "," + room.gy + " " + room.kind);
    watch("foes", foes.filter((f) => !f.dead).length);
    watch("items", run.items.join(" "));
  },
};

// =============================================
//  THE PAUSE SCREEN
// =============================================
// START (or B) carries on. GIVE UP ends the run, but you keep your seeds.
// It asks twice, so a slip of the thumb can't throw a good run away.
function updatePause() {
  if (btnp("start") || btnp("b")) { paused = false; sfx(SFX.blip); return; }
  if (btnp("up") || btnp("down")) { pauseSel = 1 - pauseSel; giveUpSure = false; sfx(SFX.blip); }
  if (btnp("a")) {
    if (pauseSel === 0) { paused = false; sfx(SFX.blip); }
    else if (!giveUpSure) { giveUpSure = true; sfx(SFX.hurt); }
    else { paused = false; run.gaveUp = true; fall(); }
  }
}

function drawPause() {
  camera();
  shadeBox(10, 20, 140, 112);
  shadeBox(10, 20, 140, 112);      // twice: dark enough to read over, but you can still see the room
  logo("PAUSED", 25);
  outlined(hero.name + ", " + hero.title, 80 - textw(hero.name + ", " + hero.title) / 2, 44, 13);
  print("WEAPON  " + hero.weapon, 16, 54, 4);
  print("FLOOR " + (run.floor + 1) + "  " + FLOOR_NAMES[run.floor], 16, 61, 4);
  print("TIME " + clock(run.time) + "  FOES " + run.kills + "  SEEDS " + run.seeds, 16, 68, 4);
  // items, and the synergies they've made
  if (!run.items.length) print("NO ITEMS YET", 16, 78, 2);
  run.items.forEach((id, i) => drawIcon(itemById(id), 16 + (i % 12) * 10, 77 + flr(i / 12) * 10));
  wrap(run.synergies.join(", "), 30).slice(0, 2).forEach((l, i) => print(l, 16, 90 + i * 7, 25));
  // the menu
  ["RESUME", giveUpSure ? "GIVE UP? PRESS {A} AGAIN" : "GIVE UP (KEEP YOUR SEEDS)"].forEach((label, i) => {
    const y = 108 + i * 9, on = i === pauseSel;
    if (on) rectfill(14, y - 2, 132, 9, 22);
    if (on && frame() % 30 < 20) print(">", 17, y, 13);
    print(label, 24, y, on ? (i === 1 && giveUpSure ? 8 : 13) : 3);
  });
}

// frames as minutes:seconds
function clock(frames) {
  const secs = flr(frames / 60);
  return flr(secs / 60) + ":" + (secs % 60 < 10 ? "0" : "") + secs % 60;
}

// =============================================
//  THE HERO
// =============================================
function heroSpeed() { return hero.speed * (has("boots") ? 1.3 : 1); }

function moveHero() {
  if (p.hurt > 0) p.hurt--;
  if (p.rollCD > 0) p.rollCD--;
  for (const g of p.trail) g.t--;
  p.trail = p.trail.filter((g) => g.t > 0);
  // pushed back after being hit
  if (abs(p.kx) + abs(p.ky) > 0.1) { move(p, p.kx, p.ky); p.kx *= 0.8; p.ky *= 0.8; }
  const mx = (btn("right") ? 1 : 0) - (btn("left") ? 1 : 0);
  const my = (btn("down") ? 1 : 0) - (btn("up") ? 1 : 0);

  // dodging: fast, and nothing can hurt you
  if (p.roll > 0) {
    p.roll--;
    move(p, p.rx, p.ry);
    if (p.roll % 2 === 0) p.trail.push({ x: p.x, y: p.y, face: p.face, t: 10 });
    if (has("cape") && p.roll % 3 === 0) burst(p.x + 4, p.y + 4, [21, 20], 2, { speed: 0.4, life: 14 });
    return;
  }
  if (!p.sw && (mx || my)) {
    // face the way you push (when pushing diagonally, keep facing if it's one of the two)
    const keep = (p.face === 0 && my > 0) || (p.face === 1 && my < 0) || (p.face === 2 && mx < 0) || (p.face === 3 && mx > 0);
    if (!(mx && my && keep)) p.face = mx ? (mx < 0 ? 2 : 3) : (my > 0 ? 0 : 1);
  }
  const sp = heroSpeed() * (mx && my ? 0.71 : 1) * (p.sw ? 0.35 : 1);
  if (mx || my) { move(p, mx * sp, my * sp); p.step += 0.11 * sp; }
  if (has("echo") && frame() % 5 === 0 && (mx || my)) p.trail.push({ x: p.x, y: p.y, face: p.face, t: 8 });

  if (btnp("a") && !p.sw) startSwing(p.comboT > 0 ? p.combo : 0);
  if (btnp("b") && p.rollCD === 0) {
    const [dx, dy] = mx || my ? [mx, my] : DIRS[p.face];
    const n = dx && dy ? 0.71 : 1, speed = has("cape") ? 3.1 : 2.5;
    p.rx = dx * n * speed; p.ry = dy * n * speed;
    p.roll = has("cape") ? 14 : 11;
    p.rollCD = ceil((syn("GALE") ? 14 : has("cape") ? 28 : 42) * hero.roll);   // Sable's dodge comes back quicker
    p.rollHit = {};
    sfx(SFX.dash);
    burst(p.x + 4, p.y + 5, [3, 2], 5, { speed: 0.6, life: 16 });
  }
  // spikes (flag 7 in the SPRITES tab)
  if (fget(mget(flr((p.x + 4) / 8), flr((p.y + 3) / 8)), 7)) hurtHero(1, p.x + 4, p.y - 4);
}

function hurtHero(halves, fx, fy, from) {
  if (p.hurt > 0 || p.roll > 0 || run.hp <= 0) return;
  run.hp -= halves;
  p.hurt = 70;
  const a = atan2(p.y + 3 - fy, p.x + 4 - fx);
  p.kx = cos(a) * 2.6; p.ky = sin(a) * 2.6;
  shake(4, 12);
  freeze = 6;
  sfx(SFX.hurt);
  sfx(SFX.heavy);
  burst(p.x + 4, p.y, [9, 8, 7], 14, { speed: 1.3 });
  if (from && has("thorn") && !from.dead) {
    strike(from, 3, p.x + 4, p.y + 3, "thorn");
    burst(p.x + 4, p.y, [16, 15, 14], 10, { speed: 1.6 });
    if (syn("BLOODTHORN") && rnd() < 0.5) heal(1);
  }
  if (run.hp <= 0) fall();
}

function heal(halves) {
  run.hp = min(run.maxHp, run.hp + halves);
  burst(p.x + 4, p.y - 4, [9, 8], 8, { speed: 0.8, gravity: -0.03 });
}

// =============================================
//  THE SWORD
// =============================================
// Press Z up to three times in a row for a combo: a slash, a backhand,
// then a spin. Each swing sweeps the blade between two angles (radians,
// added to the way you face: 0 = straight ahead). It winds up for 2 frames,
// sweeps fast, then holds for a moment: the "follow-through".
//   from, to: where the blade starts and stops     sweep: frames the sweep takes
//   len: frames until you can swing again          lunge: a step forward
// The blade is put away 5 frames after the sweep: holding it out longer
// looks stiff.
// Every hero's weapon is three of these (see HEROES). Wren's sword:
//   { from: -1.7, to: 0.35,  sweep: 4, len: 12, lunge: 1.1, power: 1 }     slash
//   { from: 1.7,  to: -0.35, sweep: 4, len: 12, lunge: 1.1, power: 1 }     backhand
//   { from: -1.6, to: SPIN,  sweep: 9, len: 21, lunge: 0.5, power: 1.6 }   spin
let COMBO = HEROES[0].combo;        // newRun() sets it to the hero you picked
const FACE_ANGLE = [PI / 2, -PI / 2, PI, 0];    // down, up, left, right (y grows downward)

// Where the blade points at frame t of swing s
function swingAngle(s, t) {
  const k = COMBO[s.kind], side = s.face === 2 ? -1 : 1;     // facing left: mirror it
  let u = t < 2 ? -0.08 * t : min(1, (t - 1) / k.sweep);       // pull back a little, then sweep
  if (u > 0) u = 1 - (1 - u) * (1 - u);                         // fast at first, slowing at the end
  return FACE_ANGLE[s.face] + side * (k.from + (k.to - k.from) * u);
}

// The blade sprite for an angle: snapped to the nearest of 8 directions.
// Three sprites (flat, diagonal, upright) and flipping cover all 8.
function blade(a) {
  const cx = p.x + 4, cy = p.y - 2;           // the middle of the hero
  const d = round(a / (PI / 4));
  const vx = round(cos(d * PI / 4)), vy = round(sin(d * PI / 4));
  let b;
  if (vy === 0) b = { n: SWORD_H, w: 16, h: 8, x: vx > 0 ? cx + 2 : cx - 18, y: cy - 2, flipX: vx < 0 };
  else if (vx === 0) b = { n: SWORD_V, w: 8, h: 16, x: cx - 4, y: vy > 0 ? cy + 3 : cy - 19, flipY: vy < 0 };
  else b = { n: SWORD_D, w: 16, h: 16, x: vx > 0 ? cx : cx - 16, y: vy > 0 ? cy : cy - 16, flipX: vx < 0, flipY: vy < 0 };
  b.vx = vx; b.vy = vy;
  b.long = (has("long") ? 6 : 0) + hero.reach;   // Bram's axe reaches further
  return b;
}
// The box the blade can hit (bigger with the Long Edge)
function reach(b) {
  const r = { x: b.x, y: b.y, w: b.w, h: b.h }, L = b.long;
  if (b.vx > 0) r.w += L;
  if (b.vx < 0) { r.x -= L; r.w += L; }
  if (b.vy > 0) r.h += L;
  if (b.vy < 0) { r.y -= L; r.h += L; }
  return r;
}

function startSwing(kind) {
  const k = COMBO[kind];
  p.sw = { kind, face: p.face, t: 0, id: nextId++, queued: false };
  p.swings++;
  sfx(k.sound);
  if (has("echo")) p.echoIn = 9;
  if (hero.bolts) crescent(p.face, false);                          // Moth's staff: a bolt every swing
  if (has("moon") && run.hp >= run.maxHp) crescent(p.face, hero.bolts);   // with the staff, the charm adds two more
  if (has("storm") && p.swings % 4 === 0) {
    const f = nearestFoe(110);
    if (f) lightning(f);
  }
}

function updateSword() {
  if (p.comboT > 0) p.comboT--;
  const s = p.sw;
  if (s) {
    const k = COMBO[s.kind];
    if (s.t === 2) { const [dx, dy] = DIRS[s.face]; p.kx += dx * k.lunge; p.ky += dy * k.lunge; }  // step into it
    if (s.t >= 1 && s.t <= k.sweep + 2) sweep(s);
    s.t++;
    if (btnp("a") && s.t > 3) s.queued = true;            // pressed early? remember it
    if (s.queued && s.kind < 2 && s.t >= k.sweep + 5) startSwing(s.kind + 1);   // chain the next swing
    else if (s.t >= k.len) {
      p.sw = null;
      p.combo = s.kind < 2 ? s.kind + 1 : 0;             // what the next swing will be...
      p.comboT = s.kind < 2 ? 12 : 0;                      // ...if you press Z soon enough
    }
  }
  // the Echo Ring: a ghost of the same swing, a moment later
  if (p.echoIn > 0 && --p.echoIn === 0 && p.sw) {
    p.ghost = { kind: p.sw.kind, face: p.sw.face, t: 0, id: nextId++ };
    if (syn("TRIPLE MOON") && run.hp >= run.maxHp) crescent(p.face, true);
  }
  const g = p.ghost;
  if (g) {
    if (g.t >= 1 && g.t <= COMBO[g.kind].sweep + 2) sweep(g);
    if (++g.t >= COMBO[g.kind].len) p.ghost = null;
  }
}

// A fast blade can jump past a foe between two frames. So check every
// direction it passed through since last frame, not just where it is now.
function sweep(s) {
  const a1 = swingAngle(s, s.t), a0 = swingAngle(s, max(0, s.t - 1));
  const n = max(1, ceil(abs(a1 - a0) / (PI / 8)));
  for (let i = 0; i <= n; i++) swordHits(reach(blade(a0 + (a1 - a0) * i / n)), s);
}

function swordHits(box, s) {
  const power = COMBO[s.kind].power;
  for (const f of foes) {
    if (f.dead || f.hitBy === s.id || !hittable(f) || !overlap(box, f)) continue;
    f.hitBy = s.id;
    strike(f, swordDamage() + (power > 1 ? 1 : 0), p.x + 4, p.y + 2, "sword", power);
  }
  // the blade knocks spores and fireballs out of the air
  for (const sh of shots) {
    if (!sh.dead && sh.n !== ORB && overlap(box, { x: sh.x - 2, y: sh.y - 2, w: 4, h: 4 })) {
      sh.dead = true;
      sparks.push({ x: sh.x, y: sh.y, a: rnd(PI), t: 4, size: 0.6 });
      sfx(SFX.clink);
    }
  }
  // urns break (flag 2 in the SPRITES tab)
  for (const [x, y] of [[box.x + 2, box.y + 2], [box.x + box.w - 3, box.y + box.h - 3], [box.x + box.w / 2, box.y + box.h / 2]]) {
    if (fget(mget(flr(x / 8), flr(y / 8)), 2)) breakUrn(flr(x / 8), flr(y / 8));
  }
}

function swordDamage() { return hero.dmg + (has("horns") ? 1 : 0) + (meta.bought.sharp ? 1 : 0); }

function breakUrn(tx, ty) {
  const bx = (tx - 2) >> 1, by = (ty - 2) >> 1, x = 2 + bx * 2, y = 2 + by * 2;
  room.broken[bx + by * 8] = true;
  for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) {
    const q = j * 2 + i;
    mset(x + i, y + j, S.floor[q]);
  }
  const cx = x * 8 + 8, cy = y * 8 + 8;
  burst(cx, cy, [11, 8, 6], 16, { speed: 1.4, gravity: 0.08 });
  sfx(SFX.crunch);
  const r = rnd();
  if (r < 0.55) drop("seed", cx, cy);
  else if (r < 0.7) drop("heart", cx, cy);
}

// Hit something. how: "sword", "wave", "wisp", "bolt", "thorn", "dash", "steam", "burn"
// power: 1 for a normal hit, more for the spin at the end of a combo
function strike(f, dmg, fx, fy, how, power = 1) {
  const target = f.owner ?? f;
  if (target.dead) return;
  target.hp -= dmg;
  target.flash = 6; f.flash = 6;
  pops.push({ x: f.x + f.w / 2, y: f.y - 4, text: "" + dmg, t: 26, c: power > 1 ? 12 : null });
  const cx = f.x + f.w / 2, cy = f.y + f.h / 2, a = atan2(cy - fy, cx - fx);
  if (!target.boss) {
    const k = (has("horns") ? 3.4 : 2.2) * power * hero.knock;
    f.kx = cos(a) * k; f.ky = sin(a) * k;
  }
  const bySword = how === "sword";
  if (has("ember") && (bySword || (how === "wave" && syn("SUNFLARE")) || (how === "wisp" && syn("WILL-O-FIRE")))) target.burn = 150;
  if (has("frost") && (bySword || (how === "wave" && syn("ICE MOON")))) target.chill = 150;
  if (bySword && syn("STEAMBLADE")) steam(f.x + f.w / 2, f.y + f.h / 2, f);
  if (bySword && syn("GIANT'S EDGE") && !target.boss) f.stun = 40;
  if (how !== "burn") {
    // the feel of a hit: the world pauses (hit-stop), a spark, a crack and a thump
    freeze = max(freeze, power > 1 ? 7 : target.boss ? 3 : 4);
    sfx(SFX.hit);
    sfx(power > 1 ? SFX.heavy : SFX.thump);
    if (bySword) {
      shake(power > 1 ? 3 : 1.5, power > 1 ? 10 : 6);
      // the spark sits on the foe's edge, on the side the blade came from
      sparks.push({ x: cx - cos(a) * f.w / 3, y: cy - sin(a) * f.h / 3, a: a + PI / 2, t: 6, size: power });
    }
    burst(cx, cy, [5, 13, 12], power > 1 ? 12 : 7, { speed: 1.5 * power, life: 14 });
  }
  if (target.hp <= 0) kill(target);
}

function steam(x, y, except) {
  burst(x, y, [5, 21, 3], 18, { speed: 1.2, life: 26 });
  for (const f of foes) {
    if (f === except || f.dead || !hittable(f)) continue;
    if (abs(f.x + f.w / 2 - x) + abs(f.y + f.h / 2 - y) < 30) strike(f, 1, x, y, "steam");
  }
}

function kill(f) {
  f.dead = true;
  run.kills++;
  const cx = f.x + f.w / 2, cy = f.y + f.h / 2;
  if (f.boss) { bossDown(f); return; }
  burst(cx, cy, [getpal(f.kind === "bat" || f.kind === "wraith" ? PFOE2 : PFOE, 3), 5, 2], 22, { speed: 1.9 });
  sparks.push({ x: cx, y: cy, ring: true, t: 10 });
  freeze = max(freeze, 6);
  sfx(SFX.pop);
  sfx(SFX.crunch);
  const r = rnd();
  if (r < 0.5) drop("seed", cx, cy);
  else if (r < 0.58) drop("heart", cx, cy);
  if (has("hood") && ++p.hoodKills % 8 === 0) heal(1);
}

function hittable(f) { return !f.spawn && !f.phased; }

function nearestFoe(range) {
  let best = null, bd = range;
  for (const f of foes) {
    if (f.dead || !hittable(f)) continue;
    const d = abs(f.x + f.w / 2 - p.x - 4) + abs(f.y + f.h / 2 - p.y);
    if (d < bd) { bd = d; best = f; }
  }
  return best;
}

// ---------- crescents, lightning, wisps ----------
function crescent(face, echo) {
  const [dx, dy] = DIRS[face];
  const fire = (a) => waves.push({ x: p.x + 4 + dx * 8, y: p.y - 2 + dy * 8, vx: cos(a) * 2.6, vy: sin(a) * 2.6, a, life: 50, hit: {}, zapped: false });
  const a = atan2(dy, dx);
  if (echo) { fire(a - 0.45); fire(a + 0.45); } else fire(a);
  sfx(SFX.wave);
}

function updateWaves() {
  for (const w of waves) {
    w.x += w.vx; w.y += w.vy; w.life--;
    if (solid(w.x, w.y) || w.life <= 0) { w.dead = true; burst(w.x, w.y, waveColors(), 6, { speed: 0.8 }); continue; }
    for (const f of foes) {
      if (f.dead || w.hit[f.id] || !hittable(f)) continue;
      if (overlap({ x: w.x - 5, y: w.y - 5, w: 10, h: 10 }, f)) {
        w.hit[f.id] = true;
        strike(f, swordDamage() + (hero.bolts ? 1 : 0), w.x - w.vx * 4, w.y - w.vy * 4, "wave");
        if (syn("STORM MOON") && !w.zapped && !f.dead) { w.zapped = true; lightning(f); }
      }
    }
  }
  waves = waves.filter((w) => !w.dead);
}
function waveColors() {
  if (syn("SUNFLARE")) return [13, 12, 11];
  if (syn("ICE MOON")) return [5, 21, 20];
  return [5, 13, 21];
}

function lightning(f) {
  const x = f.x + f.w / 2, y = f.y + f.h / 2, pts = [];
  let lx = x + rnd(30) - 15;
  for (let yy = -16; yy < y; yy += 8) { pts.push([lx, yy]); lx += (x - lx) * 0.3 + rnd(10) - 5; }
  pts.push([x, y]);
  bolts.push({ pts, t: 10 });
  flash = 3;
  sfx(SFX.zap);
  strike(f, 4, x, y - 10, "bolt");
}

function updateWisps() {
  const n = has("wisp") ? (syn("TWIN WISPS") ? 2 : 1) : 0;
  wispAngle += 0.07;
  for (let i = 0; i < n; i++) {
    const w = wispPos(i, n);
    for (const f of foes) {
      if (f.dead || f.wispCD > 0 || !hittable(f)) continue;
      if (overlap({ x: w.x - 4, y: w.y - 4, w: 8, h: 8 }, f)) { f.wispCD = 20; strike(f, syn("WILL-O-FIRE") ? 2 : 1, w.x, w.y, "wisp"); }
    }
    // wisps also block shots
    for (const s of shots) if (!s.dead && abs(s.x - w.x) < 5 && abs(s.y - w.y) < 5) { s.dead = true; burst(s.x, s.y, [13, 12], 5); }
  }
}
const wispPos = (i, n) => ({ x: p.x + 4 + cos(wispAngle + i * 2 * PI / n) * 19, y: p.y - 2 + sin(wispAngle + i * 2 * PI / n) * 15 });

// =============================================
//  FOES
// =============================================
function aim(f) { return atan2(p.y + 3 - (f.y + f.h / 2), p.x + 4 - (f.x + f.w / 2)); }
function inRoom(f) { f.x = clamp(f.x, 16, 144 - f.w); f.y = clamp(f.y, 14, 112 - f.h); }
function shoot(x, y, a, speed, n) {
  shots.push({ x, y, vx: cos(a) * speed, vy: sin(a) * speed, n, life: 400 });
}

function updateFoes() {
  for (const f of foes) {
    if (f.dead) continue;
    if (f.spawn > 0) { f.spawn--; continue; }
    f.t++;
    if (f.flash > 0) f.flash--;
    if (f.wispCD > 0) f.wispCD--;
    // burning: lose 1 hp every half second
    if (f.burn > 0) {
      f.burn--;
      if (f.burn % 30 === 0) strike(f, 1, f.x + f.w / 2, f.y, "burn");
      if (f.burn % 4 === 0) burst(f.x + rnd(f.w), f.y + rnd(f.h), [13, 12, 11], 1, { speed: 0.4, angle: -PI / 2, spread: 0.6, life: 16 });
      if (f.dead) continue;
    }
    const slow = f.chill > 0 ? 0.45 : 1;
    if (f.chill > 0) { f.chill--; if (f.chill % 6 === 0) burst(f.x + rnd(f.w), f.y + rnd(f.h), [5, 21], 1, { speed: 0.2, life: 18 }); }
    // knocked back
    if (abs(f.kx) + abs(f.ky) > 0.1) {
      if (f.fly) { f.x += f.kx; f.y += f.ky; inRoom(f); } else move(f, f.kx, f.ky);
      f.kx *= 0.78; f.ky *= 0.78;
    }
    if (f.stun > 0) f.stun--;
    else AI[f.kind](f, slow);
    if (f.dead) continue;
    if (!f.phased && overlap(f, p)) {
      if (p.roll > 0 && syn("BRAMBLE DASH") && !p.rollHit[f.id]) { p.rollHit[f.id] = true; strike(f, 2, p.x + 4, p.y + 3, "dash"); }
      else hurtHero(f.dmg, f.x + f.w / 2, f.y + f.h / 2, f);
    }
  }
  foes = foes.filter((f) => !f.dead || f.boss);
}

const AI = {
  // crouch, then hop at you
  moss(f, slow) {
    const cyc = (f.t + f.seed) % 70;
    f.squash = cyc > 52;
    if (cyc === 0) { const a = aim(f); f.vx = cos(a) * 1.5; f.vy = sin(a) * 1.5; f.air = 16; }
    if (f.air > 0) { f.air--; move(f, f.vx * slow, f.vy * slow); }
  },
  // flutter toward you on a wobbly path
  bat(f, slow) {
    const a = aim(f) + sin(f.t / 9 + f.seed) * 1.3;
    f.x += cos(a) * 0.8 * slow; f.y += sin(a) * 0.8 * slow;
    inRoom(f);
  },
  // wander; when you line up with it, it charges in a straight line
  beetle(f, slow) {
    if (f.charge) {
      const hit = move(f, f.vx, f.vy);
      if (f.t % 3 === 0) burst(f.x + f.w / 2, f.y + f.h, [3, 2], 1, { speed: 0.3, life: 12 });
      if (hit.x || hit.y) { f.charge = false; f.stun = 50; shake(2, 8); sfx(SFX.thud); burst(f.x + f.w / 2, f.y + f.h / 2, [5, 3], 8); }
      return;
    }
    if (f.wind > 0) { if (--f.wind === 0) f.charge = true; return; }
    if (f.t % 80 === 1 || f.bump) { const [dx, dy] = DIRS[rndi(4)]; f.vx = dx * 0.45; f.vy = dy * 0.45; f.bump = false; }
    const hit = move(f, f.vx * slow, f.vy * slow);
    if (hit.x || hit.y) f.bump = true;
    const dx = p.x + 4 - (f.x + f.w / 2), dy = p.y + 3 - (f.y + f.h / 2);
    if (f.t > 50 && (abs(dx) < 6 || abs(dy) < 6) && abs(dx) + abs(dy) < 110) {
      const sp = 2.8 * slow;
      if (abs(dx) < 6) { f.vx = 0; f.vy = sgn(dy) * sp; } else { f.vx = sgn(dx) * sp; f.vy = 0; }
      f.wind = 22; f.t = 0;
    }
  },
  // stays put; opens up and fires spores in a ring
  pod(f) {
    const cyc = (f.t + f.seed * 2) % 120;
    f.open = cyc > 92;
    if (cyc === 104) {
      const n = run.floor >= 2 ? 8 : 4, off = (f.volley = (f.volley ?? 0) + 1) % 2 ? PI / n : 0;
      for (let i = 0; i < n; i++) shoot(f.x + f.w / 2, f.y + f.h / 2, off + i * 2 * PI / n, 1.1, SPORE);
      sfx(SFX.shoot);
    }
  },
  // drifts through walls; sometimes fades out (and can't be hit)
  wraith(f, slow) {
    const cyc = (f.t + f.seed * 3) % 200;
    f.phased = cyc > 140;
    const sp = (f.phased ? 1.1 : 0.42) * slow, a = aim(f);
    f.x += cos(a) * sp; f.y += sin(a) * sp;
    inRoom(f);
  },
  segment() {},

  // ---------- guardians ----------
  mossback(f, slow) {
    if (f.charge) {
      const hit = move(f, f.vx, f.vy);
      if (f.t % 2 === 0) burst(f.x + f.w / 2, f.y + f.h, [getpal(PF, 3), getpal(PF, 2)], 2, { speed: 0.6, life: 16 });
      if (hit.x || hit.y || f.t > 90) {
        f.charge = false; f.stun = 70; shake(6, 20); sfx(SFX.boom);
        burst(f.x + f.w / 2, f.y + f.h / 2, [5, 3, 2], 20, { speed: 2 });
        // the crash shakes mosslings loose from the ceiling
        if (foes.filter((x) => !x.dead && !x.boss).length < 3) spawnFoe("moss", 30 + rnd(100), 30 + rnd(60));
      }
      return;
    }
    if (f.wind > 0) { if (--f.wind === 0) { const a = aim(f), sp = f.hp < f.maxHp / 2 ? 3.4 : 2.8; f.vx = cos(a) * sp; f.vy = sin(a) * sp; f.charge = true; f.t = 0; } return; }
    const a = aim(f);
    move(f, cos(a) * 0.5 * slow, sin(a) * 0.5 * slow);
    if (f.t % 130 === 90) { f.wind = 40; sfx(SFX.thud); }
  },
  sentinel(f) {
    if (f.fade > 0) {
      f.fade--;
      f.phased = true;
      if (f.fade === 30) { f.x = 24 + rnd(92); f.y = 20 + rnd(50); }
      if (f.fade === 0) f.phased = false;
      return;
    }
    f.x += cos(f.t / 50) * 0.4; f.y += sin(f.t / 37) * 0.3;
    inRoom(f);
    const hard = f.hp < f.maxHp / 2, cyc = f.t % (hard ? 85 : 110), cx = f.x + f.w / 2, cy = f.y + f.h / 2;
    if (cyc === 50) {
      f.attacks++;
      if (f.attacks % 3 === 0) { f.fade = 60; sfx(SFX.wave); }
      else if (f.attacks % 3 === 1) { const n = hard ? 16 : 12; for (let i = 0; i < n; i++) shoot(cx, cy, i * 2 * PI / n + f.t, 0.9, ORB); sfx(SFX.shoot); }
      else { const a = aim(f), n = hard ? 5 : 3; for (let i = 0; i < n; i++) shoot(cx, cy, a + (i - (n - 1) / 2) * 0.28, 1.4, ORB); sfx(SFX.shoot); }
    }
  },
  serpent(f) {
    const sp = f.hp < f.maxHp / 2 ? 1.75 : 1.3;
    let d = aim(f) - f.ang;
    while (d > PI) d -= 2 * PI;
    while (d < -PI) d += 2 * PI;
    f.ang += clamp(d, -0.035, 0.035) + sin(f.t / 17) * 0.025;
    f.x += cos(f.ang) * sp; f.y += sin(f.ang) * sp;
    if (f.x < 18 || f.x > 130) { f.ang = PI - f.ang; f.x = clamp(f.x, 18, 130); }
    if (f.y < 16 || f.y > 98) { f.ang = -f.ang; f.y = clamp(f.y, 16, 98); }
    // the body follows the path the head took
    f.trail.unshift({ x: f.x, y: f.y });
    if (f.trail.length > 64) f.trail.pop();
    f.parts.forEach((s, i) => { const at = f.trail[min(f.trail.length - 1, (i + 1) * 8)]; s.x = at.x; s.y = at.y; });
    if (f.t % (f.hp < f.maxHp / 2 ? 45 : 65) === 0) {
      const s = f.parts[rndi(f.parts.length)];
      shoot(s.x + 6, s.y + 6, aim(s), 1.2, FIRE);
      sfx(SFX.shoot);
    }
  },
  heart(f) {
    const hard = f.hp < f.maxHp / 2, cx = f.x + 13, cy = f.y + 12;
    f.ang += hard ? 0.085 : 0.06;
    const cyc = f.t % 300;
    if (cyc < 150 && f.t % (hard ? 6 : 8) === 0) {
      for (let arm = 0; arm < (hard ? 3 : 2); arm++) {
        const a = f.ang + arm * 2 * PI / (hard ? 3 : 2);
        shoot(cx + cos(a) * 14, cy + sin(a) * 12, a, 0.85, ORB);
      }
    }
    if (cyc === 170 && foes.filter((x) => !x.dead && !x.boss).length < 3) { spawnFoe("moss", 40, 70); spawnFoe("moss", 120, 70); }
    // roots slam down across the room (after a warning)
    if (hard && cyc === 200) f.slam = { across: rnd() < 0.5, at: 0, t: 0 };
    if (f.slam) {
      const s = f.slam;
      if (s.t === 0) s.at = s.across ? clamp(p.y + 3, 24, 104) : clamp(p.x + 4, 24, 136);
      s.t++;
      if (s.t === 50) { shake(5, 14); sfx(SFX.boom); }
      if (s.t >= 50 && s.t < 60) {
        const inside = s.across ? abs(p.y + 3 - s.at) < 10 : abs(p.x + 4 - s.at) < 10;
        if (inside) hurtHero(2, s.across ? p.x + 4 : s.at, s.across ? s.at : p.y);
      }
      if (s.t > 66) f.slam = null;
    }
  },
};

function updateShots() {
  for (const s of shots) {
    s.x += s.vx; s.y += s.vy; s.life--;
    if (s.life <= 0 || s.x < 10 || s.x > 150 || s.y < 8 || s.y > 120 || (s.n !== ORB && solid(s.x, s.y))) { s.dead = true; continue; }
    if (abs(s.x - p.x - 4) < 5 && abs(s.y - p.y - 2) < 5) { hurtHero(1, s.x, s.y); s.dead = true; }
  }
  shots = shots.filter((s) => !s.dead);
}

// =============================================
//  GUARDIANS: defeat, rewards, the next floor
// =============================================
function bossDown(f) {
  for (const o of foes) o.dead = true;
  shots = [];
  run.bossDeath = { t: 0, x: f.x + f.w / 2, y: f.y + f.h / 2 };
  tune(-1);
}

function bossDying() {
  const d = run.bossDeath;
  d.t++;
  if (d.t % 7 === 0) {
    burst(d.x + rnd(30) - 15, d.y + rnd(24) - 12, [5, 13, 12, 11, 8], 16, { speed: 1.8 });
    sfx(SFX.boom);
    shake(3, 6);
  }
  if (d.t < 100) return;
  flash = 10;
  run.bossDeath = null;
  room.cleared = true;
  setDoors(true);
  const n = run.floor + 1;
  // the first time you beat a guardian, a new item joins the pool for every run after
  if (!meta.unlocked["boss" + n]) {
    meta.unlocked["boss" + n] = true;
    const it = ITEMS.find((i) => i.unlock === "boss" + n);
    if (it) { run.unlocks.push(it.name); banners.push({ title: "UNLOCKED: " + it.name, text: "It can show up from now on.", c: 25, t: 170 }); }
    saveMeta();
  }
  if (run.floor === 3) { run.endIn = 150; return; }
  room.stairs = true;
  room.item = pickItem();
  drop("heart", 60, 80); drop("heart", 100, 80);
  tune(1);
}

// =============================================
//  THE ROOM: doors, items, stairs, leaving
// =============================================
function updateRoom() {
  // all foes gone? the doors open
  if (!room.cleared && room.kind === "fight" && foes.every((f) => f.dead)) {
    room.cleared = true;
    setDoors(true);
    sfx(SFX.door);
    shake(2, 8);
    if (rnd() < 0.35) drop(rnd() < 0.5 ? "heart" : "seed", 80, 64);
  }
  // an item on its pedestal
  const py = room.kind === "boss" ? 34 : 52;
  if (room.item && overlap(p, { x: 70, y: py - 4, w: 20, h: 22 })) {
    giveItem(room.item, false);
    room.item = null;
  }
  // the stairs down
  if (room.stairs && overlap(p, { x: 73, y: 68, w: 14, h: 12 })) {
    run.floor++;
    sfx(SFX.door);
    scene(floorIntro, "fade");
    return;
  }
  // walking out through an open door
  if (!room.cleared) return;
  let d = -1;
  if (p.y + p.h < 13) d = 1;
  else if (p.y > 112) d = 0;
  else if (p.x < 6) d = 2;
  else if (p.x + p.w > 154) d = 3;
  if (d >= 0 && doorTo(room, d)) {
    const next = doorTo(room, d);
    buildRoom(next, 20);
    slide = { d, next, t: 0, len: d < 2 ? 128 : 160, fromX: p.x, fromY: p.y };
  }
}

function stepSlide() {
  slide.t += slide.len === 160 ? 5 : 4;
  if (slide.t >= slide.len) { const s = slide; slide = null; enterRoom(s.next, s.d); }
}

function giveItem(id, quiet) {
  const it = itemById(id);
  run.items.push(id);
  meta.seen[id] = true;
  if (id === "locket") { run.maxHp += 2; run.hp = run.maxHp; }
  if (!quiet) {
    banners.push({ title: it.name, text: it.text, c: 12, t: 150 });
    sfx(SFX.item);
    shake(2, 10);
    burst(p.x + 4, p.y - 2, [13, 12, 5, 25], 30, { speed: 1.8 });
  }
  for (const s of SYNERGIES) {
    if (!run.synergies.includes(s.name) && has(s.a) && has(s.b)) {
      run.synergies.push(s.name);
      if (!quiet) banners.push({ title: "SYNERGY! " + s.name, text: s.text, c: 25, t: 170 });
    }
  }
}

function drop(kind, x, y) {
  drops.push({ kind, x, y, z: 0, vz: 2, vx: rnd(1.6) - 0.8, vy: rnd(1.6) - 0.8, t: 0 });
}

function updateDrops() {
  for (const d of drops) {
    d.t++;
    d.z += d.vz; d.vz -= 0.2;
    if (d.z <= 0) { d.z = 0; d.vz = abs(d.vz) > 0.6 ? -d.vz * 0.4 : 0; }
    if (d.t < 20) { d.x = clamp(d.x + d.vx, 20, 140); d.y = clamp(d.y + d.vy, 20, 108); }
    const dx = p.x + 4 - d.x, dy = p.y + 3 - d.y, dist = abs(dx) + abs(dy);
    if (d.t > 25 && dist < 30) { d.x += dx * 0.12; d.y += dy * 0.12; }    // pulled toward you
    if (d.t > 25 && dist < 7) {
      d.dead = true;
      if (d.kind === "seed") { run.seeds++; sfx(SFX.seed); }
      else { heal(2); sfx(SFX.seed); }
    }
  }
  drops = drops.filter((d) => !d.dead);
}

// =============================================
//  FALLING, WINNING
// =============================================
function bank() {
  meta.seeds += run.seeds;
  meta.deepest = max(meta.deepest, run.floor + 1);
  saveMeta();
}
function fall() {
  bank();
  scene(fallen, "fade");
}

const fallen = {
  init() { this.t = 0; tune(-1); },
  update() { this.t++; if (this.t > 60 && (btnp("a") || btnp("start"))) scene(camp, "fade"); },
  draw() {
    drawTree(0);
    camera();
    shadeBox(14, 14, 132, 116);
    logo(hero.name + (run.gaveUp ? " TURNS BACK" : " FELL"), 24);
    outlined("ON FLOOR " + (run.floor + 1) + ": " + FLOOR_NAMES[run.floor], 80 - textw("ON FLOOR " + (run.floor + 1) + ": " + FLOOR_NAMES[run.floor]) / 2, 46, 3);
    summary(62);
    if (this.t > 60 && frame() % 60 < 40) outlined("PRESS {A}", 66, 130, 13);
  },
};

const ending = {
  init() {
    this.t = 0;
    bank();
    meta.wins++;
    if (!meta.best || run.time < meta.best) meta.best = run.time;
    if (!meta.unlocked.crown) { meta.unlocked.crown = true; run.unlocks.push("THE BLOOM CROWN"); }
    meta.heroWins[hero.id] = true;     // a star on this hero's card
    saveMeta();
    tune(3);
    theme(0);
  },
  update() { this.t++; if (this.t > 240 && (btnp("a") || btnp("start"))) scene(camp, "fade"); },
  draw() {
    drawTree(2);
    camera();
    const lines = ["THE BLIGHT IS GONE.", "THE OLD TREE BLOOMS AGAIN."];
    lines.forEach((l, i) => { if (this.t > 30 + i * 40) outlined(l, 80 - textw(l) / 2, 70 + i * 9, 13); });
    if (this.t > 120) summary(90);
    if (this.t > 240 && frame() % 60 < 40) outlined("PRESS {A}", 66, 137, 5);
  },
};

// time, foes, seeds and items: shown when a run ends
function summary(y) {
  const secs = flr(run.time / 60);
  const rows = [["TIME", flr(secs / 60) + ":" + (secs % 60 < 10 ? "0" : "") + secs % 60], ["FOES", "" + run.kills], ["SEEDS", "+" + run.seeds]];
  rows.forEach(([a, b], i) => { outlined(a, 40, y + i * 8, 3); outlined(b, 120 - textw(b), y + i * 8, 13); });
  run.items.forEach((id, i) => drawIcon(itemById(id), 80 - run.items.length * 5 + i * 10, y + 26));
  run.unlocks.forEach((u, i) => outlined("UNLOCKED: " + u, 80 - textw("UNLOCKED: " + u) / 2, y + 36 + i * 8, 25));
}

// =============================================
//  HOW THE HERO LOOKS
// =============================================
// Items change palettes 3 (tunic) and 4 (blade) every frame. Every sprite
// that uses them changes too: that's how one hero sprite can look so many ways.
function dressHero() {
  let tunic = hero.tunic;                          // each hero starts in their own colors
  if (has("thorn")) tunic = syn("BLOODTHORN") ? [6, 15, 16] : [0, 15, 16];
  let blade = hero.blade;
  if (has("moon")) blade = [2, 21, 5];
  if (has("ember")) blade = [6, 11, 13];
  if (has("frost")) blade = [18, 20, 21];
  if (syn("STEAMBLADE")) blade = frame() % 40 < 20 ? [6, 11, 13] : [18, 20, 21];   // palette cycling
  dressAs({ head: hero.head, tunic, blade });
}

// Set the hero palettes: P2 head, P3 tunic, P4 weapon
function dressAs(h) {
  for (let i = 0; i < 3; i++) { setpal(PHEAD, i + 1, h.head[i]); setpal(PTUNIC, i + 1, h.tunic[i]); setpal(PBLADE, i + 1, h.blade[i]); }
}

function drawHero(x, y, face, step, attacking, pal) {
  const sx = flr(x) - 4, sy = flr(y) - 10;
  const flipX = face === 2;
  const frames = face === 0 ? HERO.down : face === 1 ? HERO.up : HERO.side;
  const n = attacking ? HERO.atk[face] : frames[flr(step) % 2];
  const back = face === 1;
  const opt = (o) => (pal === undefined ? o : { ...o, pal });
  // the cape: behind you, unless you face away from us
  if (has("cape") && !back) {
    const flap = flr(frame() / 8) % 2;
    if (face >= 2) spr(CAPE_SIDE, face === 2 ? sx + 10 : sx - 2, sy + 7 + flap, opt({ h: 2, flipX }));
    else spr(CAPE_BACK, sx, sy + 9, opt({ w: 2, flipY: false }));
  }
  spr(n, sx, sy, opt({ w: 2, h: 2, flipX }));
  if (has("cape") && back) spr(CAPE_BACK, sx, sy + 7 + (flr(frame() / 8) % 2), opt({ w: 2, h: 2 }));
  // a hat: horns, hood or crown (the crown is unlocked by winning)
  const hat = has("horns") ? HAT.horns : has("hood") ? HAT.hood : meta.unlocked.crown ? HAT.crown : null;
  if (hat) {
    if (face >= 2) spr(hat[1], sx, sy - 4, opt({ w: 2, flipX }));
    else spr(hat[0], sx, sy - 4, opt({ w: 2 }));
  }
  // winged boots
  if (has("boots")) {
    const w = WINGS[flr(frame() / 6) % 2];
    spr(w, sx - 3, sy + 11, opt({}));
    spr(w, sx + 11, sy + 11, opt({ flipX: true }));
  }
  // the scarf where it wraps round your neck
  if (pal === undefined && !has("cape")) {
    const w = face >= 2 ? 3 : 4;
    line(sx + 8 - w, sy + 8, sx + 7 + w, sy + 8, 8);
    line(sx + 9 - w, sy + 9, sx + 6 + w, sy + 9, 7);
  }
  // the heart locket shines on your chest
  if (has("locket") && !back && pal === undefined) { pset(sx + 7, sy + 10, 8); pset(sx + 8, sy + 10, 8); pset(sx + 7, sy + 9, 9); }
}

function drawBlade(b, t, pal) {
  spr(b.n, b.x, b.y, { w: b.w / 8, h: b.h / 8, flipX: b.flipX, flipY: b.flipY, pal });
  if (b.long) {
    // the Long Edge: the blade carries on past the sprite
    const tx = b.vx > 0 ? b.x + b.w - 1 : b.vx < 0 ? b.x : b.x + 3.5;
    const ty = b.vy > 0 ? b.y + b.h - 1 : b.vy < 0 ? b.y : b.y + 3.5;
    const c = getpal(pal ?? PBLADE, 2), c2 = getpal(pal ?? PBLADE, 3);
    for (let i = 1; i <= b.long; i++) {
      const x = tx + b.vx * i, y = ty + b.vy * i;
      pset(x, y, c2); pset(x + abs(b.vy), y + abs(b.vx), c);
    }
  }
  if (has("moon") && t % 3 === 0) burst(b.x + b.w / 2 + b.vx * 6, b.y + b.h / 2 + b.vy * 6, [5, 21], 1, { speed: 0.3, life: 10 });
  if (has("ember") && t % 2 === 0) burst(b.x + b.w / 2 + b.vx * 5, b.y + b.h / 2 + b.vy * 5, [13, 12, 11], 1, { speed: 0.5, angle: -PI / 2, spread: 1, life: 14 });
}

// =============================================
//  DRAWING THE ROOM
// =============================================
function drawShell(r, mx, ox, oy) {
  map(mx, 16, ox, oy, 20, 16);          // the bare floor
  // the walls cast a soft shadow on the floor
  for (let y = 16; y < 21; y++) for (let x = 16; x < 144; x++) if (dith(x, y, (21 - y) / 6)) pset(ox + x, oy + y, DARK[pget(ox + x, oy + y)]);
  for (let x = 16; x < 20; x++) for (let y = 21; y < 112; y++) if (dith(x, y, (20 - x) / 6)) pset(ox + x, oy + y, DARK[pget(ox + x, oy + y)]);
  map(mx, 0, ox, oy, 20, 16);           // walls, rocks, urns...
  // doors: an arch in the wall, with bars while they're locked
  for (let d = 0; d < 4; d++) {
    const to = doorTo(r, d);
    if (!to) continue;
    const pal = to.kind === "boss" || r.kind === "boss" ? PWARM : to.kind === "item" || r.kind === "item" ? PFOE2 : undefined;
    const shut = r === room && !r.cleared;
    if (d === 1) { spr(S.arch, ox + 64, oy, { w: 4, h: 2, pal }); if (shut) { spr(S.barsV, ox + 72, oy + 6); spr(S.barsV, ox + 80, oy + 6); } }
    if (d === 0) { spr(S.arch, ox + 64, oy + 112, { w: 4, h: 2, flipY: true, pal }); if (shut) { spr(S.barsV, ox + 72, oy + 114); spr(S.barsV, ox + 80, oy + 114); } }
    if (d === 2) { spr(S.sideArch, ox, oy + 48, { w: 2, h: 4, pal }); if (shut) { spr(S.barsH, ox + 6, oy + 56); spr(S.barsH, ox + 6, oy + 64); } }
    if (d === 3) { spr(S.sideArch, ox + 144, oy + 48, { w: 2, h: 4, flipX: true, pal }); if (shut) { spr(S.barsH, ox + 146, oy + 56); spr(S.barsH, ox + 146, oy + 64); } }
  }
  // torches on the top wall
  for (const tx of [36, 116]) {
    rectfill(ox + tx + 3, oy + 9, 2, 4, 26);
    spr(S.flame[flr(frame() / 7 + tx) % 2], ox + tx, oy + 2);
  }
}

function drawRoom() {
  camera(0, -16);
  drawShell(room, 0, 0, 0);
  // stairs and pedestals
  if (room.stairs) spr(S.stairs, 72, 66, { w: 2, h: 2 });
  if (room.kind === "item" || (room.kind === "boss" && room.stairs)) {
    const py = room.kind === "boss" ? 34 : 52;
    spr(S.pedestal, 72, py, { w: 2, h: 2 });
    if (room.item) {
      const it = itemById(room.item), bob = sin(t() * 3) * 2;
      glow(80, py - 2 + bob, 12);
      drawIcon(it, 76, py - 6 + bob);
    }
  }
  // drops
  for (const d of drops) {
    shadow(d.x, d.y + 3, 3);
    spr(d.kind === "seed" ? S.seed : S.heart, d.x - 4, d.y - 4 - d.z);
  }
  // everything that stands, sorted by its feet: lower on screen = in front
  const actors = foes.filter((f) => !f.dead && f.kind !== "heart").map((f) => ({ y: f.y + f.h, f }));
  actors.push({ y: p.y + p.h, hero: true });
  actors.sort((a, b) => a.y - b.y);
  for (const f of foes) if (!f.dead && f.kind === "heart") drawFoe(f);
  for (const a of actors) {
    if (a.hero) drawHeroAll();
    else drawFoe(a.f);
  }
  // projectiles
  for (const s of shots) spr(s.n, s.x - 4, s.y - 4);
  for (const w of waves) drawWave(w);
  maptop(0, 0, 0, 0, 20, 16);         // pillar tops: in front of you
  // wisps
  const n = has("wisp") ? (syn("TWIN WISPS") ? 2 : 1) : 0;
  for (let i = 0; i < n; i++) {
    const w = wispPos(i, n);
    glow(w.x, w.y, syn("WILL-O-FIRE") ? 11 : 8);
    spr(WISP, w.x - 4, w.y - 4, { pal: syn("WILL-O-FIRE") ? PWARM : PFOE2 });
  }
  particles();
  drawSparks();
  for (const b of bolts) for (let i = 1; i < b.pts.length; i++) {
    line(b.pts[i - 1][0], b.pts[i - 1][1], b.pts[i][0], b.pts[i][1], b.t > 5 ? 5 : 21);
    line(b.pts[i - 1][0] + 1, b.pts[i - 1][1], b.pts[i][0] + 1, b.pts[i][1], 13);
  }
  // the Blight Heart's root slam warning
  const heartBoss = foes.find((f) => f.kind === "heart" && !f.dead);
  if (heartBoss?.slam) drawSlam(heartBoss.slam);
  for (const n of pops) outlined(n.text, n.x - 2, n.y, n.c ?? (n.t > 18 ? 13 : 12));
  camera();
  // the lower floors are dark: only torches, fire and you give light
  const dark = THEMES[run.floor].dark;
  if (dark > 0 && flash === 0) {
    const lights = [{ x: p.x + 4, y: p.y + 14, r: has("wisp") ? 52 : 42 }, { x: 40, y: 22, r: 30 }, { x: 120, y: 22, r: 30 }];
    for (const s of shots) if (s.n === FIRE) lights.push({ x: s.x, y: s.y + 16, r: 14 });
    for (const f of foes) if (!f.dead && (f.burn > 0 || f.kind === "heart")) lights.push({ x: f.x + f.w / 2, y: f.y + 16 + f.h / 2, r: f.boss ? 40 : 16 });
    if (room.item) lights.push({ x: 80, y: 66, r: 26 });
    darken(dark, lights);
  }
  if (flash > 0) for (let y = 16; y < 144; y++) for (let x = 0; x < 160; x++) if (dith(x, y, flash / 12)) pset(x, y, 5);
}

function drawHeroAll() {
  // afterimages (dodges, the Echo Ring)
  for (const g of p.trail) if (g.t % 2 === 0) drawHero(g.x, g.y, g.face, 0, false, has("echo") ? PFOE2 : PW);
  shadow(p.x + 4, p.y + 6, 5);
  if (p.hurt > 0 && frame() % 6 < 3) return;
  const s = p.sw && p.sw.t <= COMBO[p.sw.kind].sweep + 5 ? p.sw : null, a = s ? swingAngle(s, s.t) : 0;
  // during the spin you turn with the blade
  const face = !s ? p.face : s.kind === 2 ? faceOf(a) : s.face;
  const behind = s && sin(a) < -0.3;           // the blade goes behind you when it points up
  if (p.ghost && p.ghost.t <= COMBO[p.ghost.kind].sweep + 5) drawSword(p.ghost, PFOE2);
  if (p.face >= 2) drawScarf();                // facing us, your body hides it
  if (behind) drawSword(s);
  drawHero(p.x, p.y, face, p.step, !!s || p.roll > 0);
  if (p.face === 1) drawScarf();
  if (s && !behind) drawSword(s);
}

// Which way (down, up, left, right) an angle points
function faceOf(a) {
  const c = cos(a), sn = sin(a);
  return abs(c) > abs(sn) ? (c < 0 ? 2 : 3) : (sn > 0 ? 0 : 1);
}

function drawSword(s, pal) {
  drawSmear(s, pal);
  drawBlade(blade(swingAngle(s, s.t)), s.t, pal);
}

// The smear: a bright crescent where the blade has just been. Animators
// draw these on fast swings, and your eye reads them as speed. It's thin
// and faded at the old end, thick and bright next to the blade.
function drawSmear(s, pal) {
  const t = s.t, k = COMBO[s.kind];
  if (t < 2 || t > k.sweep + 3) return;
  const a1 = swingAngle(s, t), a0 = swingAngle(s, max(1, t - 3));
  if (abs(a1 - a0) < 0.15) return;
  const cx = p.x + 4, cy = p.y - 2, R = 17 + (has("long") ? 6 : 0) + hero.reach;
  const light = getpal(pal ?? PBLADE, 3), mid = getpal(pal ?? PBLADE, 2);
  const steps = ceil(abs(a1 - a0) * R);
  for (let i = 0; i <= steps; i++) {
    const u = i / steps, a = a0 + (a1 - a0) * u;   // u: 0 at the old end, 1 at the blade
    for (let r = R - 2 - u * 7; r <= R; r++) {
      const x = flr(cx + cos(a) * r), y = flr(cy + sin(a) * r);
      if (dith(x, y, 0.25 + u * 0.75)) pset(x, y, r > R - 2 ? light : mid);
    }
  }
}

// Sparks where a hit lands (a star and a slash), and rings where foes pop
function drawSparks() {
  for (const k of sparks) {
    if (k.ring) {
      const r = (10 - k.t) * 1.6 + 2;
      if (k.t > 8) circfill(k.x, k.y, 7, 5);       // one bright frame...
      circ(k.x, k.y, r, k.t > 5 ? 5 : 13);          // ...then a ring that spreads out
      if (k.t > 4) circ(k.x, k.y, r - 2, 12);
      continue;
    }
    const L = (k.t + 1) * 1.3 * k.size, c = k.t > 3 ? 5 : 13;
    line(k.x - L, k.y, k.x + L, k.y, c);
    line(k.x, k.y - L, k.x, k.y + L, c);
    const d = L * 0.45;
    line(k.x - d, k.y - d, k.x + d, k.y + d, 12);
    line(k.x - d, k.y + d, k.x + d, k.y - d, 12);
    if (k.t > 2) {                                   // the slash across the foe
      const sx = cos(k.a) * 7 * k.size, sy = sin(k.a) * 7 * k.size;
      line(k.x - sx, k.y - sy, k.x + sx, k.y + sy, 5);
      line(k.x - sx + 1, k.y - sy, k.x + sx + 1, k.y + sy, 13);
    }
  }
}

// ---------- the scarf ----------
// 6 points. The first is tied to your neck. Each of the others is pulled
// down a little (gravity) and sideways by a breeze, then put back 2 pixels
// from the point before it. When you move, the chain trails behind.
function neck() {
  const sx = flr(p.x) - 4, sy = flr(p.y) - 10;
  return p.face === 3 ? [sx + 5, sy + 9] : p.face === 2 ? [sx + 10, sy + 9] : [sx + 8, sy + 9];
}
function updateScarf() {
  const [nx, ny] = neck();
  if (!p.scarf) p.scarf = Array.from({ length: 6 }, (_, i) => ({ x: nx, y: ny + i }));
  const sc = p.scarf, back = p.face === 2 ? 0.5 : p.face === 3 ? -0.5 : 0;
  sc[0].x = nx; sc[0].y = ny;
  for (let i = 1; i < sc.length; i++) {
    const a = sc[i - 1], b = sc[i];
    b.x += back + sin(frame() * 0.15 + i) * 0.3;
    b.y += 0.3;
    const dx = b.x - a.x, dy = b.y - a.y, d = sqrt(dx * dx + dy * dy) || 1;
    b.x = a.x + dx / d * 2; b.y = a.y + dy / d * 2;
  }
}
function drawScarf() {
  if (!p.scarf || has("cape")) return;
  const sc = p.scarf;
  for (let i = 1; i < sc.length; i++) {
    const a = sc[i - 1], b = sc[i];
    line(a.x, a.y + 1, b.x, b.y + 1, 6);         // the dark underside
    line(a.x, a.y, b.x, b.y, i < 4 ? 8 : 7);      // the top, darker toward the end
    if (i < 4) line(a.x + 1, a.y, b.x + 1, b.y, 7);   // wider near the knot
  }
}

// A foe that was just hit is drawn white for a few frames
function drawFoe(f) {
  if ((f.owner ?? f).flash > 0) withPal(PBLADE, [4, 5, 5], () => drawFoeArt(f));
  else drawFoeArt(f);
}

function drawFoeArt(f) {
  const cx = f.x + f.w / 2, by = f.y + f.h;
  if (f.spawn > 0) { if (f.spawn % 4 < 2) circ(cx, by - 6, 8 - f.spawn / 5, 3); return; }
  const pal = f.flash > 0 ? PBLADE : f.chill > 0 ? (frame() % 20 < 10 ? PFOE2 : undefined) : undefined;
  const sh = f.wind > 0 ? (frame() % 4 < 2 ? 1 : -1) : 0;
  if (!f.fly || f.kind === "bat" || f.kind === "wraith") shadow(cx, by, f.boss ? 14 : 6);
  if (f.boss) { drawBoss(f, pal, sh); return; }
  if (f.kind === "segment") {
    spr(f.tail ? BOSS_ART.tail : BOSS_ART.body, f.x - 2, f.y - 2, { w: 2, h: 2, pal: f.owner.flash > 0 ? PBLADE : pal });
    return;
  }
  const art = FOE_ART[f.kind];
  let n = art[flr(f.t / 8) % 2], lift = 0;
  if (f.kind === "moss") { n = f.squash ? art[1] : art[0]; lift = f.air > 0 ? sin(f.air / 16 * PI) * 6 : 0; }
  if (f.kind === "pod") n = f.open ? art[1] : art[0];
  if (f.kind === "beetle") n = f.charge ? art[flr(f.t / 3) % 2] : art[flr(f.t / 10) % 2];
  if (f.kind === "bat") lift = 6 + sin(f.t / 10) * 2;
  if (f.kind === "wraith") { lift = 4 + sin(f.t / 14) * 2; if (f.phased && frame() % 3) return; }
  const flipX = p.x < f.x && f.kind !== "pod";
  spr(n, cx - 8 + sh, by - 15 - lift, { w: 2, h: 2, pal, flipX });
}

function drawBoss(f, pal, sh) {
  const cx = f.x + f.w / 2, by = f.y + f.h;
  if (f.kind === "mossback") spr(BOSS_ART.mossback, cx - 16 + sh, by - 28 + (f.charge ? (f.t % 6 < 3 ? -1 : 0) : 0), { w: 4, h: 4, pal, flipX: p.x < f.x });
  if (f.kind === "sentinel") {
    if (f.phased && frame() % 3) return;
    spr(BOSS_ART.sentinel, cx - 16, by - 30 + sin(f.t / 20) * 2, { w: 4, h: 4, pal });
  }
  if (f.kind === "serpent") spr(BOSS_ART.head, f.x - 2, f.y - 2, { w: 2, h: 2, pal, flipX: cos(f.ang) < 0 });
  if (f.kind === "heart") {
    // roots reach from the heart to the corners, swaying
    for (const [ex, ey, ph] of [[16, 100, 0], [144, 100, 2], [20, 20, 4], [140, 20, 1]]) {
      let x = cx, y = f.y + 12;
      for (let i = 1; i <= 12; i++) {
        const k = i / 12, nx = lerp(cx, ex, k) + sin(t() * 2 + ph + i / 2) * 4 * (1 - k), ny = lerp(f.y + 12, ey, k);
        line(x, y, nx, ny, getpal(PFOE2, 1)); line(x + 1, y, nx + 1, ny, getpal(PFOE2, 2));
        x = nx; y = ny;
      }
    }
    const beat = f.t % 50 < 6 ? 1 : 0;
    spr(BOSS_ART.heart, f.x - 3 - beat, f.y - 6 - beat, { w: 4, h: 4, pal });
    glow(cx, f.y + 12, 10 + beat * 4);
  }
}

function drawSlam(s) {
  const warn = s.t < 50;
  for (let i = -9; i <= 9; i++) {
    for (let j = 16; j < 144; j += 1) {
      const x = s.across ? j : s.at + i, y = s.across ? s.at + i : j - 16;
      if (x < 16 || x > 143 || y < 16 || y > 111) continue;
      if (warn ? (dith(x, y, 0.25) && frame() % 8 < 5) : dith(x, y, 0.85)) pset(x, y, warn ? 8 : getpal(PFOE2, 1 + (abs(i) < 4 ? 1 : 0)));
    }
  }
}

function drawWave(w) {
  const [c1, c2] = waveColors();
  for (let k = -5; k <= 5; k++) {
    const a = w.a + PI / 2 + k * 0.22, r = 6 - abs(k) * 0.25;
    pset(w.x + cos(a) * r, w.y + sin(a) * r, c1);
    pset(w.x + cos(a) * (r - 1) - cos(w.a), w.y + sin(a) * (r - 1) - sin(w.a), c2);
  }
}

function drawSlide() {
  const s = slide, [dx, dy] = DIRS[s.d], o = s.t, L = s.len;
  camera(0, -16);
  drawShell(room, 0, -dx * o, -dy * o);
  drawShell(s.next, 20, dx * (L - o), dy * (L - o));
  maptop(0, 0, -dx * o, -dy * o, 20, 16);
  maptop(20, 0, dx * (L - o), dy * (L - o), 20, 16);
  // the hero walks along with the screen
  const k = o / L, side = OPPOSITE[s.d];
  const ex = side === 2 ? 18 : side === 3 ? 134 : 76, ey = side === 0 ? 104 : side === 1 ? 18 : 61;
  const hx = lerp(s.fromX - dx * 0, ex + dx * L, k) - dx * o, hy = lerp(s.fromY, ey + dy * L, k) - dy * o;
  drawHero(hx, hy, s.d, frame() / 6, false);
  camera();
}

// =============================================
//  HUD AND BANNERS
// =============================================
function drawHud() {
  camera();
  rectfill(0, 0, 160, 16, 0);
  for (let i = 0; i < run.maxHp / 2; i++) {
    const left = run.hp - i * 2;
    spr(left >= 2 ? S.heart : left === 1 ? S.half : S.empty, 1 + i * 8, 0);
  }
  spr(S.seed, 1, 8);
  print("" + run.seeds, 10, 10, 13);
  run.items.forEach((id, i) => drawIcon(itemById(id), 56 + (i % 7) * 9, i < 7 ? 0 : 8));
  print("F" + (run.floor + 1), 119, 5, 3);
  // the map: rooms you've seen, and the doors next to them
  for (const r of rooms) {
    if (!r) continue;
    const seen = r.visited || DIRS.some(([dx, dy]) => roomAt(r.gx + dx, r.gy + dy)?.visited);
    if (!seen) continue;
    let c = r.visited ? 3 : 1;
    if (r.kind === "boss") c = 8;
    if (r.kind === "item") c = 12;
    if (r === room && frame() % 30 < 15) c = 5;
    rectfill(131 + r.gx * 4, 1 + r.gy * 2, 3, 1, c);
  }
  // a guardian's health
  const b = foes.find((f) => f.boss && !f.dead && !f.spawn);
  if (b) {
    rectfill(30, 137, 100, 4, 0);
    rectfill(30, 137, 100 * max(0, b.hp) / b.maxHp, 4, 8);
    rect(29, 136, 102, 6, 26);
  }
}

function drawBanner() {
  const b = banners[0];
  if (!b) return;
  camera();
  const y = 20, w = max(textw(b.title), textw(b.text)) + 12;
  shadeBox(80 - w / 2, y, w, 22);
  outlined(b.title, 80 - textw(b.title) / 2, y + 4, b.c);
  print(b.text, 80 - textw(b.text) / 2, y + 13, 4);
}

// =============================================
//  ART DRAWN IN CODE
// =============================================
// glow(): pixels near (x, y) become their LIGHT color (see Lantern Vale)
function glow(x, y, r) {
  x = flr(x); y = flr(y);
  for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
    const d = sqrt(dx * dx + dy * dy) / r;
    if (d > 1 || !dith(x + dx, y + dy, (1 - d) * 1.1)) continue;
    pset(x + dx, y + dy, LIGHT[pget(x + dx, y + dy)]);
  }
}
// darken(): the room gets darker, except near the lights
function darken(amount, lights, top = 16) {
  for (let y = top; y < 144; y++) {
    for (let x = 0; x < 160; x++) {
      let a = amount;
      for (const l of lights) {
        const dx = x - l.x, dy = y - l.y, d2 = dx * dx + dy * dy;
        if (d2 < l.r * l.r) a = min(a, amount * sqrt(d2) / l.r);
      }
      if (a > 0 && dith(x, y, a)) pset(x, y, DARK[pget(x, y)]);
    }
  }
}
// a soft shadow under something: darken an oval of pixels
function shadow(cx, cy, r) {
  for (let dy = -1; dy <= 1; dy++) for (let dx = -r; dx <= r; dx++) {
    if (dx * dx / (r * r) + dy * dy > 1) continue;
    pset(cx + dx, cy + dy, DARK[pget(cx + dx, cy + dy)]);
  }
}
// Icons use palette 4, set to each item's own colors just before drawing it.
// That works because a palette is read at the moment something is drawn.
function drawIcon(it, x, y) {
  withPal(PBLADE, it.colors, () => spr(it.icon, x, y));
}
// Draw with a palette changed for a moment (palettes are read when you draw)
function withPal(pal, colors, draw) {
  const keep = [getpal(pal, 1), getpal(pal, 2), getpal(pal, 3)];
  for (let i = 0; i < 3; i++) setpal(pal, i + 1, colors[i]);
  draw();
  for (let i = 0; i < 3; i++) setpal(pal, i + 1, keep[i]);
}
function silhouette(x, y) {
  for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) pset(x + i, y + j, DARK[DARK[DARK[pget(x + i, y + j)]]]);
}
function shadeBox(x0, y0, w, h) {
  for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) pset(x, y, DARK[DARK[pget(x, y)]]);
  rect(x0, y0, w, h, 22);
}
function outlined(s, x, y, c, scale = 1) {
  for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]]) print(s, x + dx, y + dy, 0, scale);
  print(s, x, y, c, scale);
}
function logo(s, y) {
  const x = (160 - textw(s, 2)) / 2;
  for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 2], [-1, 1], [1, 1], [-1, 2], [1, 2]]) print(s, x + dx, y + dy, 0, 2);
  print(s, x, y + 1, 7, 2);
  print(s, x, y, 9, 2);
  print(s, x, y - 0.5, 25, 2);
}

function wrap(text, n) {
  const out = [];
  let line = "";
  for (const w of text.split(" ")) {
    if ((line + " " + w).trim().length > n) { out.push(line); line = w; }
    else line = (line + " " + w).trim();
  }
  if (line) out.push(line);
  return out;
}

// colored bands with dithered edges between them: [[top row, color], ...]
function bands(list, bottom) {
  for (let i = 0; i < list.length; i++) {
    const [y0, c] = list[i], y1 = i + 1 < list.length ? list[i + 1][0] : bottom;
    rectfill(0, y0, 160, y1 - y0, c);
    if (i + 1 < list.length) for (let y = y1 - 5; y < y1; y++) for (let x = 0; x < 160; x++) if (dith(x, y, (y - y1 + 5) / 5)) pset(x, y, list[i + 1][1]);
  }
}

// The old bloom tree, cut open so you can see its roots: sky above, earth below.
// mood 0: night, the blight glowing far down. mood 2: sunrise, in full bloom.
const GROUND = 62;
let canopy = null;
// Work out the canopy once: round clusters of leaves, each lit from the top-left.
// A cluster lower down sits in front, so a dark line shows where it overlaps
// the one behind; the outside edge gets a dark outline too.
// Each pixel is [x, y, k]: 0 dark, 1 leaves, 2 half-lit (dithered), 3 lit.
function makeCanopy() {
  const blobs = [[80, 20, 18], [62, 14, 12], [98, 14, 12], [52, 30, 13], [108, 30, 13], [36, 38, 9], [124, 38, 9], [68, 36, 12], [92, 36, 12], [80, 40, 10]];
  const owner = (x, y) => { let o = -1; blobs.forEach(([bx, by, r], i) => { if ((x - bx) ** 2 + (y - by) ** 2 <= r * r) o = i; }); return o; };
  const out = [];
  for (let y = 0; y < 52; y++) for (let x = 20; x < 140; x++) {
    const o = owner(x, y);
    if (o < 0) continue;
    const [bx, by, r] = blobs[o], lit = (-(x - bx) * 0.6 - (y - by)) / r;
    const edge = owner(x - 1, y) < 0 || owner(x + 1, y) < 0 || owner(x, y - 1) < 0 || owner(x, y + 1) < 0;
    const behind = owner(x, y + 1) > o && lit < 0.3;
    out.push([x, y, edge || behind ? 0 : lit > 0.45 ? 3 : lit > 0.15 ? 2 : lit < -0.6 ? 0 : 1]);
  }
  return out;
}
function drawTree(mood) {
  camera();
  const night = mood !== 2;
  bands(night ? [[0, 0], [22, 22], [44, 23]] : [[0, 23], [16, 24], [32, 9], [46, 12]], GROUND);
  if (night) {
    for (let i = 0; i < 30; i++) if (sin(t() * 2 + i) > -0.2) pset((i * 53 + 7) % 160, (i * 29) % 44, i % 3 ? 4 : 25);
  } else {
    glow(130, GROUND - 4, 22); circfill(130, GROUND - 2, 9, 13); circfill(130, GROUND - 2, 7, 5);
  }
  // far hills
  for (let x = 0; x < 160; x++) line(x, GROUND - 7 + sin(x / 19) * 3 + sin(x / 7) * 1.5, x, GROUND, night ? 22 : 15);
  // the earth gets darker the deeper you go
  bands([[GROUND, 27], [GROUND + 6, 26], [GROUND + 40, night ? 22 : 26], [GROUND + 66, night ? 0 : 10]], 144);
  for (const [x, y, r] of [[18, 88, 6], [134, 82, 7], [36, 124, 8], [122, 120, 6], [100, 98, 3], [60, 92, 3]]) {
    circfill(x, y, r, 0); circfill(x, y, r - 1, 1); circfill(x - r * 0.3, y - r * 0.3, r * 0.45, 2);
  }
  // deep down: the blight (or, once it's gone, a warm light)
  const pulse = sin(t() * 3) * 2;
  if (night) {
    glow(80, 140, 26 + pulse);
    circfill(80, 141, 9, 6); circfill(80, 141, 7, 7); circfill(78, 139, 3, 8);
  } else glow(80, 140, 34);
  // the roots
  for (let i = 0; i < 7; i++) {
    let x = 80 + (i - 3) * 3, dir = (i - 3) * 0.55;
    for (let k = 0; k < 40; k++) {
      const y = GROUND + k * 2, w = max(1, 5 - k / 6);
      rectfill(x - w / 2, y, w, 2, 27); pset(x - w / 2, y, 28); pset(x + w / 2, y, 0);
      x += dir + sin(k / 3 + i * 1.7) * 0.7; dir *= 0.96;
      if (night && k > 30 && i % 2) { pset(x, y, 24); }   // the blight creeping up
    }
  }
  // grass along the surface
  for (let x = 0; x < 160; x++) { pset(x, GROUND, 15); pset(x, GROUND - 1, x % 3 ? 15 : 16); if (hash(x, 1, 3) % 5 === 0) pset(x, GROUND - 2, 16); }
  // the trunk, lit from the left
  for (let y = 26; y < GROUND; y++) {
    const half = 7 + max(0, y - GROUND + 10) * 0.9;
    line(80 - half, y, 80 + half, y, 26);
    line(80 - half + 1, y, 80 - half * 0.1, y, 27);
    pset(80 - half + 1, y, 28);
    if (y % 7 < 2) pset(80 + (y % 5) - 2, y, 26);
  }
  // the canopy (pink in bloom, gray-purple while blighted)
  const col = night ? [22, 23, 2] : [7, 24, 25];
  canopy ??= makeCanopy();
  for (const [x, y, k] of canopy) pset(x, y, k === 2 ? (dith(x, y, 0.5) ? col[2] : col[1]) : col[k === 3 ? 2 : k === 1 ? 1 : 0]);
  if (!night) for (let i = 0; i < 26; i++) pset(50 + (i * 37) % 62, 6 + (i * 23) % 34, 5);   // blossoms
  // petals drift down
  for (const pt of petals) {
    pt.y += pt.s * 0.5; pt.x += sin(t() + pt.ph) * 0.3;
    if (pt.y > GROUND) { pt.y = 10; pt.x = 30 + rnd(100); }
    pset(pt.x, pt.y, night ? 2 : 25);
  }
  if (!night) spr(HERO.down[0], 52, GROUND - 15, { w: 2, h: 2 });
}

// The camp: a little cave lit by a campfire
function drawCamp() {
  camera();
  cls(26);
  for (const [x, y, r] of [[10, 14, 14], [40, 4, 12], [68, 18, 10], [20, 50, 12], [56, 66, 9], [8, 88, 10], [60, 40, 8]]) {
    circfill(x, y, r, 0); circfill(x, y, r - 1, 26); circfill(x - r * 0.35, y - r * 0.35, r * 0.5, 27);
  }
  // roots hang from the ceiling
  for (let i = 0; i < 5; i++) {
    let x = 8 + i * 14;
    for (let y = 0; y < 16 + (i * 37) % 30; y++) { x += sin(y / 6 + i) * 0.5; pset(x, y, 28); pset(x + 1, y, 27); }
  }
  // the floor
  rectfill(0, 112, 160, 32, 27);
  for (let x = 0; x < 160; x += 1) { pset(x, 112, 28); if (hash(x, 2, 9) % 6 === 0) pset(x, 114 + hash(x, 3, 9) % 20, 26); }
  // a bedroll, the fire, and your hero resting
  rectfill(8, 116, 22, 5, 7); rectfill(8, 116, 22, 1, 8); rectfill(26, 115, 5, 6, 3);
  rectfill(30, 118, 20, 3, 26); line(31, 120, 49, 116, 27); line(31, 116, 49, 120, 26);
  if (frame() % 3 === 0) burst(40, 112, [13, 12, 11, 7], 1, { speed: 0.5, angle: -PI / 2, spread: 0.6, life: 28, gravity: -0.015 });
  const flick = sin(t() * 9) * 1.5 + sin(t() * 23) * 0.8;
  circfill(40, 113, 5 + flick * 0.3, 11); circfill(40, 112, 3, 12); circfill(40, 113, 1, 13);
  spr(HERO.side[0], 50, 100, { w: 2, h: 2, flipX: true });
  particles();
  // the fire is the only light
  darken(0.85, [{ x: 40, y: 110, r: 62 + flick }], 0);
  glow(40, 110, 22 + flick);
}
`;

// ---------------------------------------------------------------------
//  The art. Every tile picks one of 8 palettes (3 colors + see-through).
//  Floors and walls use P0 and P1, which change on every floor; the hero's
//  head (P2) and tunic (P3) are separate tiles of the same sprite.
// ---------------------------------------------------------------------
const PALETTES = [
  [0, 26, 27, 28],  // P0 floor (changes per floor)
  [0, 14, 15, 16],  // P1 walls, rocks, pillars (changes per floor)
  [0, 0, 11, 29],   // P2 the hero's head: outline, hair, skin
  [0, 0, 19, 20],   // P3 the hero's tunic (items change it)
  [0, 1, 3, 5],     // P4 the blade (items change it), and item icons
  [0, 14, 15, 16],  // P5 foes (changes per floor)
  [0, 22, 23, 24],  // P6 more foes (changes per floor)
  [0, 6, 8, 12],    // P7 warm: hearts, fire, urns, the crown, the cape
];
const [PF, PW, PHEAD, PTUNIC, PBLADE, PFOE, PFOE2, PWARM] = [0, 1, 2, 3, 4, 5, 6, 7];

// ---------- art helpers ----------
const blank = (w, h) => Array.from({ length: h }, () => Array(w).fill(0));
const rowsOf = (g) => g.map((r) => r.join(''));
// put rows of digits on a grid ('.' leaves a pixel as it was)
function paint(g, x0, y0, rows) {
  rows.forEach((row, y) => [...row].forEach((ch, x) => { if (ch !== '.') g[y0 + y][x0 + x] = +ch; }));
  return g;
}
// Round shapes lit from the top-left: each ellipse [cx, cy, rx, ry] is shaded
// on its own, later ones sit in front, and everything gets an outline.
// 1 = outline and shadow, 2 = the main color, 3 = the light side.
function shaded(w, h, shapes) {
  const g = blank(w, h), owner = blank(w, h).map((r) => r.map(() => -1));
  shapes.forEach(([cx, cy, rx, ry], i) => {
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry;
      if (dx * dx + dy * dy > 1) continue;
      const lit = -dx * 0.55 - dy * 0.85;
      g[y][x] = lit > 0.5 ? 3 : lit > 0.28 ? ((x + y) % 2 ? 3 : 2) : lit < -0.62 ? 1 : 2;
      owner[y][x] = i;
    }
  });
  const out = g.map((r) => r.slice());
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!g[y][x]) continue;
    const edge = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => !g[y + dy]?.[x + dx]);
    const behind = (owner[y + 1]?.[x] ?? -1) > owner[y][x] && g[y][x] !== 3;
    if (edge || behind) out[y][x] = 1;
  }
  return out;
}
// The 4 quarters of a 16x16 picture, as 4 separate 8x8 tiles anywhere on the sheet.
function quarters(cart, ns, pal, rows) {
  ns.forEach((n, q) => {
    const qx = (q % 2) * 8, qy = (q >> 1) * 8;
    spriteBlock(cart, n, pal, rows.slice(qy, qy + 8).map((r) => r.slice(qx, qx + 8)));
  });
}
const transpose = (rows) => [...rows[0]].map((_, x) => rows.map((r) => r[x]).join(''));

// ---------- the floor: a 16x16 slab, lit from the top-left ----------
const SLAB = [
  '3333333333333332',
  '3222222222222221',
  '3222222212222221',
  '3222222222222221',
  '3222122222222221',
  '3222222222232221',
  '3222222222222221',
  '3222222222222221',
  '3222222222222221',
  '3222222322222221',
  '3222222222221221',
  '3212222222222221',
  '3222222222222221',
  '3222223222222221',
  '3222222222222211',
  '2111111111111111',
];
const CRACK = [   // bottom-right quarter, cracked
  '22222221',
  '22212221',
  '22221221',
  '21122121',
  '22212221',
  '22221121',
  '22222111',
  '11111111',
];
const WORN = [    // top-left quarter, with a shiny fleck
  '33333333',
  '32222222',
  '32223222',
  '32232322',
  '32223222',
  '32222222',
  '32222212',
  '32222222',
];
const PEBBLES = [ // top-right quarter, with pebbles
  '33333332',
  '22222221',
  '22132221',
  '22111221',
  '22222221',
  '22223121',
  '22221121',
  '22222221',
];

// sprite number → [palette, rows]
const ART = {
  8: [PW, ['11111111', '10101010', '01010101', '00100010', '00000000', '00000000', '00000000', '00000000']],   // doorway
  9: [PW, ['11111111', '10101010', '01010101', '00100010', '00000000', '00000000', '00000000', '00000000']],   // locked doorway
  10: [PF, ['00000000', '00000000', '00000000', '00000000', '00000000', '00000000', '00000000', '00000000']],  // pit
  11: [PF, ['33333333', '22222222', '11111111', '11111111', '10101010', '01000100', '00000000', '00000000']], // pit's top edge
  12: [PF, [ // spikes
    '22232222',
    '22313222',
    '21333122',
    '13222312',
    '22232222',
    '22313222',
    '21333122',
    '11111111']],
  13: [PWARM, ['00020000', '00022000', '00232200', '02233200', '02333320', '23333322', '02333320', '00211200']],  // flame
  31: [PWARM, ['00000000', '00200000', '00220200', '02322200', '02333220', '02333320', '02333320', '00211200']],  // flame 2
  14: [PWARM, ['01100110', '13211221', '12222221', '12222221', '01222210', '00122100', '00011000', '00000000']],  // heart
  15: [PWARM, ['01100110', '13210001', '12220001', '12220001', '01220010', '00120100', '00011000', '00000000']],  // half heart
  29: [PWARM, ['01100110', '10011001', '10000001', '10000001', '01000010', '00100100', '00011000', '00000000']],  // empty heart
  30: [PWARM, ['00000100', '00001300', '00011000', '00133100', '01332210', '01322210', '00122100', '00011000']],  // seed
  // ---------- walls (P1) ----------
  16: [PW, ['33333333', '32222222', '32222222', '32222122', '32222222', '22222222', '21111111', '11111111']],   // wall top: left half of a stone
  17: [PW, ['33333331', '22222221', '22222221', '22122221', '22222221', '22222221', '11111111', '11111111']],   // ...and its right half
  18: [PW, ['33333331', '32222231', '32222231', '32222231', '32222231', '32222231', '32222231', '11111131']],   // inner edge, facing right
  19: [PW, ['13333333', '13222223', '13222223', '13222223', '13222223', '13222223', '13222223', '13111111']],   // inner edge, facing left
  20: [PW, ['11111111', '33333333', '32222221', '32222221', '32222221', '32222221', '32222221', '11111111']],   // bottom wall's edge
  21: [PW, ['11111111', '33333331', '32222231', '32222231', '32222231', '32222231', '32222231', '11111131']],   // corner
  22: [PW, ['11111111', '13333333', '13222223', '13222223', '13222223', '13222223', '13222223', '13111111']],   // corner
  23: [PW, ['33333333', '21222122', '21222122', '11111111', '22122212', '22122212', '11111111', '10101010']],   // wall face: bricks
  24: [PW, ['33333333', '21222122', '21212122', '11111111', '22122212', '22132212', '11111111', '10101010']],   // ...cracked
  25: [PW, ['13333333', '11222122', '11222122', '11111111', '11122212', '11122212', '11111111', '11101010']],   // face end
  26: [PW, ['33333331', '21222111', '21222111', '11111111', '22122111', '22122111', '11111111', '10101011']],   // face end
  27: [PBLADE, ['11111111', '13101310', '13101310', '13101310', '13101310', '13101310', '13101310', '11111111']], // bars
  28: [PBLADE, ['11111111', '33333333', '11111111', '00000000', '11111111', '33333333', '11111111', '00000000']], // bars
  // ---------- doors ----------
  32: [PW, [ // an arch in the top wall: a stone frame round a dark opening
    '01333333333333333333333333333310',
    '13222222222222222222222222222231',
    '13221222222211111111222222212231',
    '13222222211133333333111222222231',
    '13222221133200000000233112222231',
    '13111113320000000000002331111131',
    '13222213200000000000000231222231',
    '13222213200000000000000231222231',
    '13222213200000000000000231222231',
    '13111113200000000000000231111131',
    '13222213200000000000000231222231',
    '13212213200000000000000231221231',
    '13222213200000000000000231222231',
    '13111113200000000000000231111131',
    '13222213200000000000000231222231',
    '11111111100000000000000111111111']],
  46: [PW, [ // an arch in a side wall
    '0111111111111110',
    '1333333333333331',
    '1322222122222231',
    '1322222122222231',
    '1111111111111131',
    '1322122222222231',
    '1111111111111331',
    '0000000000013321',
    '0000000000003221',
    '0000000000000321',
    '0000000000000321',
    '0000000000000321',
    '0000000000000321',
    '0000000000000321',
    '0000000000000321',
    '0000000000000321',
    '0000000000000321',
    '0000000000000321',
    '0000000000000321',
    '0000000000000321',
    '0000000000000321',
    '0000000000000321',
    '0000000000000321',
    '0000000000003221',
    '0000000000013321',
    '1111111111111331',
    '1322122222222231',
    '1111111111111131',
    '1322222122222231',
    '1322222122222231',
    '1333333333333331',
    '0111111111111110']],
  // ---------- things in rooms ----------
  38: [PW, [ // a pillar: the top half goes on the TOP layer
    '0111111111111110',
    '1333333333333331',
    '0122222222222210',
    '0011111111111100',
    '0001322222221000',
    '0001322222221000',
    '0001322212221000',
    '0001322222221000',
    '0001322222221000',
    '0001322222121000',
    '0001322222221000',
    '0013222222222100',
    '0133333333333310',
    '1322222222222231',
    '1222222222222221',
    '0111111111111110']],
  40: [PWARM, [ // an urn: break it with your sword
    '0000000000000000',
    '0000011111100000',
    '0000133333310000',
    '0000011111100000',
    '0000012222100000',
    '0001122222211000',
    '0012232222222100',
    '0122322222222210',
    '0123222222222210',
    '0123222222222210',
    '0122222222222210',
    '0111111111111110',
    '0012222222222100',
    '0001222222221000',
    '0000111111110000',
    '0000000000000000']],
  42: [PW, [ // stairs down
    '1111111111111111',
    '1333333333333331',
    '1222222222222221',
    '1111111111111111',
    '0133333333333310',
    '0122222222222210',
    '0111111111111110',
    '0013333333333100',
    '0012222222222100',
    '0011111111111100',
    '0001333333331000',
    '0001222222221000',
    '0001111111111000',
    '0000133333310000',
    '0000111111110000',
    '0000000000000000']],
  44: [PW, [ // an item's pedestal
    '0000000000000000',
    '0000000000000000',
    '0001111111111000',
    '0013333333333100',
    '0122222222222210',
    '0111111111111110',
    '0001322222231000',
    '0001322222221000',
    '0001322212221000',
    '0001322222221000',
    '0001322222221000',
    '0013222222222100',
    '0133333333333310',
    '1322222222222221',
    '1111111111111111',
    '0000000000000000']],
  // ---------- small things ----------
  126: [PFOE, ['00000000', '00111000', '01332100', '01322100', '01222100', '00111000', '00000000', '00000000']],   // spore
  127: [PWARM, ['00011000', '00133100', '01333210', '01332210', '01322210', '00122100', '00011000', '00000000']],  // fireball
  147: [PFOE2, ['00000000', '00111100', '01333210', '01332210', '01322210', '01222210', '00111100', '00000000']],  // orb
  131: [PFOE2, ['00030000', '00333000', '03332300', '03322300', '03222300', '00323000', '00030000', '00000000']],  // wisp
  109: [PBLADE, ['00000000', '00000000', '31000000', '33100000', '13310000', '01331000', '00111000', '00000000']], // wing
  125: [PBLADE, ['30000000', '33000000', '13300000', '01331000', '00131000', '00011000', '00000000', '00000000']], // wing, flapping
  110: [PBLADE, [ // the blade, pointing right (flipped for left)
    '0000010000000000',
    '0000131111111100',
    '1111133333333310',
    '1222132222222231',
    '1111131111111110',
    '0000010000000000',
    '0000000000000000',
    '0000000000000000']],
};

// ---------- the hero: 16x16, the head tiles use P2 and the body tiles P3 ----------
const HEAD = {
  down: [
    '0000100100010000',
    '0001210121121000',
    '0012231222222100',
    '0122332222222210',
    '0122232222322210',
    '0123333233333210',
    '0123313333133210',
    '0012313333132100'],
  up: [
    '0000100100010000',
    '0001210121121000',
    '0012231222222100',
    '0122332222222210',
    '0122322222222210',
    '0122222222222210',
    '0012222222222100',
    '0001223333221000'],
  side: [
    '0000001001000000',
    '0000012112100000',
    '0001122231211000',
    '0112223322222100',
    '1222222222332100',
    '0122222223313100',
    '0012222223333100',
    '0001122233331000'],
};
const BODY = {
  down: [
    '0001123333211000',
    '0012212332122100',
    '0121122332211210',
    '0121111111111210',
    '0011122222211100',
    '0001222112221000'],
  up: [
    '0001122222211000',
    '0012212222122100',
    '0121122222211210',
    '0121111111111210',
    '0011122222211100',
    '0001222112221000'],
  side: [
    '0000012333100000',
    '0000122233210000',
    '0000121223210000',
    '0000111111110000',
    '0000122222100000',
    '0000122112100000'],
  downAtk: [
    '0001123333211000',
    '0012222332222100',
    '0122222332222210',
    '0121111111111210',
    '0011122112211100',
    '0001222112221000'],
  upAtk: [
    '0011122222211100',
    '0122222222222210',
    '0121122222211210',
    '0001111111111000',
    '0001122222211000',
    '0001222112221000'],
  sideAtk: [
    '0000012333100000',
    '0000122233211110',
    '0000122222222221',
    '0000111111111110',
    '0000122222100000',
    '0000122112100000'],
};
const LEGS = {
  a: ['0001221001221000', '0001110000000000'],
  b: ['0001221001221000', '0000000000111000'],
  sideA: ['0001221000122100', '0001110000011100'],
  sideB: ['0000012212210000', '0000011101110000'],
  wide: ['0012210000122100', '0011100000011100'],
};
function hero(cart, n, head, body, legs) {
  spriteBlock(cart, n, PHEAD, head);
  spriteBlock(cart, n + 16, PTUNIC, body.concat(legs));
}

// ---------- hats, the cape (16 wide, drawn over the hero) ----------
const OVERLAYS = {
  100: [PHEAD, [ // horns (bone colored: the head's palette)
    '1000000000000001',
    '3100000000000013',
    '3310000000000133',
    '1331000000001331',
    '0133100000013310',
    '0013310000133100',
    '0001331001331000',
    '0000110000110000']],
  116: [PHEAD, [
    '0000000000000000',
    '0000000000000110',
    '0000000000001331',
    '0000000000013310',
    '0000000000133100',
    '0000000001331000',
    '0000000013310000',
    '0000000011100000']],
  102: [PWARM, [ // crown
    '0000000000000000',
    '0001000110001000',
    '0013101331013100',
    '0013313333133100',
    '0012323323232100',
    '0011111111111100',
    '0000000000000000',
    '0000000000000000']],
  118: [PWARM, [
    '0000000000000000',
    '0000100110010000',
    '0001310331310000',
    '0001331333310000',
    '0001232322310000',
    '0001111111110000',
    '0000000000000000',
    '0000000000000000']],
  104: [PWARM, [ // crimson hood
    '0000000110000000',
    '0000001221000000',
    '0000012222100000',
    '0000122222210000',
    '0001222322221000',
    '0012223222222100',
    '0122232222222210',
    '0122222222222210']],
  120: [PWARM, [
    '0000000000000000',
    '0000111000000000',
    '0001222110000000',
    '0001222222100000',
    '0012223222210000',
    '0122232222100000',
    '0122322222100000',
    '0122222222100000']],
  106: [PWARM, [ // the cape, from behind
    '0001111111111000',
    '0012222222222100',
    '0122322222222210',
    '0122322222222210',
    '0123222222222210',
    '0123222222222210',
    '0122222222222210',
    '0122222222222210',
    '0122222222222210',
    '0112121212121110',
    '0010101010101000',
    '0000000000000000',
    '0000000000000000',
    '0000000000000000',
    '0000000000000000',
    '0000000000000000']],
  108: [PWARM, ['00000110', '00001221', '00012221', '00122321', '01222321', '12223221', '12222221', '12222221',
    '01222221', '01222221', '00122221', '00012121', '00001010', '00000000', '00000000', '00000000']],
};

// ---------- foes: 16x16, two frames each ----------
const FOE_PICS = {
  132: [PFOE, [ // mossling
    '0000000000000000',
    '0000000001100000',
    '0000000013310000',
    '0000000133100000',
    '0000011111110000',
    '0001133333311000',
    '0012333222222100',
    '0123322222222210',
    '0133222222222210',
    '0132212222122210',
    '0132212222122210',
    '0122222222222210',
    '0122222112222210',
    '0112222222222110',
    '0011111111111100',
    '0000000000000000']],
  134: [PFOE, [ // mossling, crouching to hop
    '0000000000000000',
    '0000000000000000',
    '0000000000000000',
    '0000000001100000',
    '0000000013310000',
    '0000000133100000',
    '0000111111111000',
    '0011333333333100',
    '0123332222222210',
    '1233222222222221',
    '1322122222212221',
    '1322122222212221',
    '1222222111222221',
    '1122222222222211',
    '0111111111111110',
    '0000000000000000']],
  136: [PFOE2, [ // gloom bat
    '0000000000000000',
    '0100000000000010',
    '0110000000000110',
    '0121001001001210',
    '0122112112112210',
    '0122212222122210',
    '0122222222222210',
    '0012223223222100',
    '0001222222221000',
    '0000122222210000',
    '0000013113100000',
    '0000001001000000',
    '0000000000000000',
    '0000000000000000',
    '0000000000000000',
    '0000000000000000']],
  138: [PFOE2, [
    '0000000000000000',
    '0000000000000000',
    '0000000000000000',
    '0000001001000000',
    '0000112112110000',
    '0001212222121000',
    '0012222222222100',
    '0122223223222210',
    '1222222222222221',
    '1221122222211221',
    '1210013113100121',
    '1100001001000011',
    '1000000000000001',
    '0000000000000000',
    '0000000000000000',
    '0000000000000000']],
  140: [PWARM, [ // ember beetle (faces right)
    '0000000000000000',
    '0000000000000000',
    '0000100100100000',
    '0000011111110000',
    '0000133333321000',
    '0001332332222100',
    '0013322322222111',
    '0013222222222131',
    '0013223222322131',
    '0012222222222111',
    '0001222222221100',
    '0000122222210000',
    '0000011111100000',
    '0000100100100000',
    '0001000100010000',
    '0000000000000000']],
  142: [PWARM, [
    '0000000000000000',
    '0001000100010000',
    '0000100100100000',
    '0000011111110000',
    '0000133333321000',
    '0001332332222100',
    '0013322322222111',
    '0013222222222131',
    '0013223222322131',
    '0012222222222111',
    '0001222222221100',
    '0000122222210000',
    '0000011111100000',
    '0001001001000000',
    '0000000000000000',
    '0000000000000000']],
  160: [PFOE, [ // spore pod, closed
    '0000000000000000',
    '0000000000000000',
    '0000000110000000',
    '0000001331000000',
    '0000013331100000',
    '0000133222210000',
    '0001332222221000',
    '0001322121221000',
    '0013222121222100',
    '0013222121222100',
    '0012222121222100',
    '0001222121221000',
    '0110122222210110',
    '1331011111101331',
    '0133111111111310',
    '0011100000011100']],
  162: [PFOE, [ // spore pod, open
    '0000000000000000',
    '0000000000000000',
    '0000000000000000',
    '0011000000001100',
    '0133100000013310',
    '0132310000132310',
    '0013231111323100',
    '0001321111123100',
    '0001211333112100',
    '0012213333122100',
    '0012211333112100',
    '0001221111221000',
    '0110122222210110',
    '1331011111101331',
    '0133111111111310',
    '0011100000011100']],
  164: [PFOE2, [ // wraith
    '0000011111100000',
    '0001122222211000',
    '0012222222222100',
    '0122211221122210',
    '0122131221312210',
    '0122211221122210',
    '0122222222222210',
    '0122222112222210',
    '0122222222222210',
    '0012222222222100',
    '0012222222222100',
    '0001222222221000',
    '0001212222121000',
    '0000101222101000',
    '0000000121000000',
    '0000000010000000']],
  166: [PFOE2, [
    '0000011111100000',
    '0001122222211000',
    '0012222222222100',
    '0122211221122210',
    '0122131221312210',
    '0122211221122210',
    '0122222222222210',
    '0122222112222210',
    '0122222222222210',
    '0012222222222100',
    '0012222222222100',
    '0001222222221000',
    '0001221222121000',
    '0001012221010000',
    '0000001210000000',
    '0000000100000000']],
};

// ---------- item icons (8x8). Drawn with each item's own colors ----------
const ICONS = {
  168: ['00000300', '00003230', '00032320', '10323200', '01232000', '00120000', '01010000', '10000000'], // ember edge
  169: ['00010000', '00132000', '01332100', '13332210', '01322100', '00121000', '00010000', '00000000'], // frost edge
  170: ['00000013', '00000132', '00001320', '00013200', '00132000', '10320000', '01100000', '10100000'], // long edge
  171: ['00011100', '00133210', '01331000', '01310000', '01310000', '01331000', '00133210', '00011100'], // moon charm
  172: ['10000001', '31000013', '03111130', '01333310', '13222231', '12111121', '12000021', '01000010'], // horned helm
  173: ['01000010', '12111121', '01233210', '12322321', '01222210', '12233221', '01222210', '00111100'], // thorn mail
  174: ['01111110', '12322221', '12322221', '12322221', '12222221', '12222221', '11212121', '01010101'], // wind cape
  175: ['30000000', '33010000', '03121000', '00121000', '00122100', '01222210', '01111110', '00000000'], // feather boots
  184: ['01000010', '00100100', '01111110', '12321221', '12222221', '01222210', '00122100', '00011000'], // heart locket
  185: ['00010000', '00131000', '01333100', '13323310', '13222310', '01232100', '00111000', '00000000'], // wisp lantern
  186: ['00111100', '01333310', '13100231', '13000031', '13000021', '12100221', '01222210', '00111100'], // echo ring
  187: ['00001110', '00013310', '00133100', '01333310', '00133100', '00131000', '00110000', '01000000'], // storm sigil
  188: ['00011000', '00122100', '01222210', '12211221', '12100121', '12100121', '12322321', '11100111'], // crimson hood
  189: ['01100110', '13211321', '12211221', '01111110', '12211221', '13211321', '01101110', '00010000'], // lucky start
  190: ['01100110', '13211221', '12222221', '12222221', '01222210', '00122100', '00011000', '00000000'], // sturdy heart
  191: ['00000300', '00003030', '00000300', '01111100', '13333210', '12222221', '01111110', '00000000'], // whetstone
};

// The blade, pointing down-right (flipped for the other diagonals)
function diagonalBlade() {
  const g = blank(16, 16);
  const set = (x, y, c) => { if (x >= 0 && y >= 0 && x < 16 && y < 16) g[y][x] = c; };
  for (let k = 5; k < 15; k++) { set(k + 1, k - 1, 1); set(k - 1, k + 1, 1); }
  for (let k = 4; k < 14; k++) { set(k, k, 3); set(k + 1, k, 3); set(k, k + 1, 2); }
  set(14, 14, 3); set(15, 15, 1); set(15, 14, 1); set(14, 15, 1);
  for (const [x, y] of [[1, 7], [2, 6], [3, 5], [5, 3], [6, 2], [7, 1]]) set(x, y, 3);   // the crossguard
  for (const [x, y] of [[0, 7], [1, 8], [8, 0], [7, 0]]) set(x, y, 1);
  for (let k = 0; k < 4; k++) { set(k, k, 2); set(k + 1, k, 1); set(k, k + 1, 1); }       // the grip
  set(4, 4, 3);
  return rowsOf(g);
}

// ---------- guardians (32x32) and the serpent's parts ----------
function guardians(cart) {
  // MOSSBACK: a huge beetle with a mossy shell
  const moss = shaded(32, 32, [[4, 23, 4, 4], [28, 23, 4, 4], [7, 28, 4, 3], [25, 28, 4, 3], [16, 14, 15, 11], [16, 24, 8, 6]]);
  paint(moss, 11, 22, ['21112', '13331', '13131', '21112']);           // left eye
  paint(moss, 17, 22, ['21112', '13331', '13131', '21112']);           // right eye
  paint(moss, 8, 6, ['..3...3....3..', '.333.333..333.', '..3...3....3..']);   // moss tufts catching the light
  paint(moss, 14, 28, ['1.1.1']);
  spriteBlock(cart, 192, PFOE, rowsOf(moss));

  // THE HOLLOW SENTINEL: a floating stone mask
  const mask = shaded(32, 32, [[16, 17, 13, 14], [16, 5, 6, 4]]);
  paint(mask, 8, 12, ['1111111', '1000001', '1033301', '1000001', '1111111']);      // eyes: hollow, with a glow
  paint(mask, 18, 12, ['1111111', '1000001', '1033301', '1000001', '1111111']);
  paint(mask, 11, 23, ['1111111111', '1010101011', '0111111110']);                  // mouth
  paint(mask, 6, 9, ['1', '.1', '..1', '..1', '.1']);                                // cracks
  paint(mask, 24, 20, ['1', '1', '.1', '..1']);
  paint(mask, 13, 0, ['..1..', '.131.', '13331']);
  spriteBlock(cart, 196, PFOE2, rowsOf(mask));

  // THE BLIGHT HEART
  const heart = shaded(32, 32, [[16, 26, 5, 5], [16, 18, 12, 10], [10, 11, 8, 8], [22, 11, 8, 8]]);
  paint(heart, 11, 12, ['..111111..', '.13333331.', '1332112331', '1321001231', '1321001231', '1332112331', '.13333331.', '..111111..']);   // the eye
  paint(heart, 4, 8, ['1', '.1', '..1', '..11']);    // veins
  paint(heart, 26, 9, ['..1', '.1', '1', '1']);
  paint(heart, 7, 21, ['1..', '.1.', '..11']);
  spriteBlock(cart, 200, PFOE2, rowsOf(heart));

  // CINDER SERPENT: head, body and tail (16x16 each)
  const head = shaded(16, 16, [[6, 8, 6, 6], [11, 9, 5, 4]]);
  paint(head, 8, 4, ['131', '111']);                 // eye
  paint(head, 2, 0, ['11', '131', '.11']);           // horn
  paint(head, 11, 11, ['1.1.1']);                    // teeth
  spriteBlock(cart, 204, PWARM, rowsOf(head));
  const body = shaded(16, 16, [[8, 8, 6.5, 6.5]]);
  paint(body, 5, 4, ['1111', '1331']);
  paint(body, 4, 9, ['111111']);
  spriteBlock(cart, 206, PWARM, rowsOf(body));
  const tail = shaded(16, 16, [[8, 9, 4.5, 4.5], [8, 4, 2, 3]]);
  spriteBlock(cart, 236, PWARM, rowsOf(tail));
}

function sprites(cart) {
  quarters(cart, [1, 2, 3, 4], PF, SLAB);
  spriteBlock(cart, 5, PF, CRACK);
  spriteBlock(cart, 6, PF, WORN);
  spriteBlock(cart, 7, PF, PEBBLES);
  for (const [n, [pal, rows]] of Object.entries(ART)) spriteBlock(cart, +n, pal, rows);
  // a rock: one shaded round shape, with a crack
  const rock = shaded(16, 16, [[8, 9.5, 7.5, 6.5], [6, 6, 4, 3]]);
  paint(rock, 9, 7, ['1', '1', '.1']);
  spriteBlock(cart, 36, PW, rowsOf(rock));
  // the hero
  hero(cart, 64, HEAD.down, BODY.down, LEGS.a);
  hero(cart, 66, HEAD.down, BODY.down, LEGS.b);
  hero(cart, 68, HEAD.up, BODY.up, LEGS.a);
  hero(cart, 70, HEAD.up, BODY.up, LEGS.b);
  hero(cart, 72, HEAD.side, BODY.side, LEGS.sideA);
  hero(cart, 74, HEAD.side, BODY.side, LEGS.sideB);
  hero(cart, 76, HEAD.down, BODY.downAtk, LEGS.wide);
  hero(cart, 96, HEAD.up, BODY.upAtk, LEGS.wide);
  hero(cart, 98, HEAD.side, BODY.sideAtk, LEGS.sideA);
  for (const [n, [pal, rows]] of Object.entries(OVERLAYS)) spriteBlock(cart, +n, pal, rows);
  // the blade: pointing down is the right-pointing one turned on its side
  const flat = ART[110][1];
  spriteBlock(cart, 130, PBLADE, transpose(flat));
  spriteBlock(cart, 128, PBLADE, diagonalBlade());
  for (const [n, [pal, rows]] of Object.entries(FOE_PICS)) spriteBlock(cart, +n, pal, rows);
  for (const [n, rows] of Object.entries(ICONS)) spriteBlock(cart, +n, PBLADE, rows);
  guardians(cart);
}

const FLAGS = {
  // flag 0: solid. flag 2: breaks when hit. flag 7: hurts.
  16: 1, 17: 1, 18: 1, 19: 1, 20: 1, 21: 1, 22: 1, 23: 1, 24: 1, 25: 1, 26: 1,
  9: 1, 10: 1, 11: 1,
  36: 1, 37: 1, 52: 1, 53: 1,                       // rock
  54: 1, 55: 1,                                     // pillar base
  40: 0b101, 41: 0b101, 56: 0b101, 57: 0b101,       // urn: solid, and breaks
  12: 0b10000000,                                   // spikes
};

export function build() {
  const cart = makeCart('bloomdeep', CODE, PALETTES);
  sprites(cart);
  flags(cart, FLAGS);
  music(cart);
  // Satisfying hits are two sounds at once on different channels: a sharp
  // NOISE crack and a low WAVE thump that drops in pitch, like a kick drum.
  sfxList(cart, [
    { inst: 5, speed: 1, pitch: [22, 30, 38, 45, 49, 47, 42, 36, 30], vol: [2, 6, 10, 13, 12, 9, 6, 3, 1] },       // 0 swing: a whoosh
    { inst: 5, speed: 1, pitch: [62, 58, 52, 46, 41, 37, 34, 32], vol: [15, 15, 13, 10, 7, 5, 3, 1] },              // 1 hit: the crack
    'HURT',                                                                                                       // 2
    'COIN',                                                                                                       // 3 seed
    'POWERUP',                                                                                                    // 4 item
    'BOOM',                                                                                                       // 5
    'BLIP',                                                                                                       // 6
    { inst: 2, speed: 3, pitch: [12, 10, 8, 10, 13, 17], vol: [10, 10, 9, 8, 6, 3] },                               // 7 door
    'LASER',                                                                                                      // 8 crescent
    { inst: 5, speed: 1, pitch: [20, 24, 28, 32, 36, 40], vol: [4, 7, 8, 6, 4, 2] },                                // 9 dodge
    { inst: 1, speed: 1, pitch: [38, 45, 50, 45, 40, 35, 31, 28], vol: [14, 14, 12, 10, 8, 6, 3, 1] },              // 10 pop: a foe bursts
    { inst: 1, speed: 2, pitch: [40, 36, 32, 30], vol: [7, 7, 5, 3] },                                              // 11 shoot
    { inst: 5, speed: 3, pitch: [10, 8, 6, 5], vol: [15, 12, 8, 4] },                                               // 12 thud
    { inst: 5, speed: 1, pitch: [60, 20, 55, 15, 50, 10, 40], vol: [15, 15, 13, 12, 9, 6, 3] },                     // 13 zap
    { inst: 5, speed: 1, pitch: [26, 34, 42, 49, 53, 51, 46, 40, 34], vol: [2, 6, 10, 13, 12, 9, 6, 3, 1] },       // 14 swing 2: a little higher
    { inst: 5, speed: 1, pitch: [20, 30, 40, 34, 44, 38, 48, 42, 52, 46, 54, 48, 52, 46, 42, 36, 30, 26],
      vol: [3, 6, 9, 9, 11, 11, 13, 13, 14, 14, 15, 13, 11, 9, 7, 5, 3, 1] },                                     // 15 spin: whoosh-whoosh-whoosh
    { inst: 4, speed: 1, pitch: [30, 23, 18, 14, 11, 9, 7, 6], vol: [15, 15, 14, 12, 10, 7, 4, 2] },                // 16 thump
    { inst: 5, speed: 1, pitch: [52, 46, 40, 44, 36, 32, 28, 26, 24, 22], vol: [15, 15, 14, 12, 10, 8, 6, 4, 2, 1] }, // 17 crunch
    { inst: 4, speed: 1, pitch: [28, 20, 14, 10, 7, 5, 4, 3, 2, 1, 0, 0], vol: [15, 15, 15, 14, 13, 12, 10, 8, 6, 4, 2, 1] }, // 18 heavy thump
    { inst: 0, speed: 1, pitch: [60, 63, 58, 62, 56, 60], vol: [12, 11, 9, 7, 4, 2] },                              // 19 clink
  ]);
  return cart;
}

function music(cart) {
  // 0-1: the camp (calm)
  const camp = [['A4/8 C5/4 E5/4 D5/8 C5/8', rep('A3/4 E4/4 A4/4 E4/4', 2), 'A2/16 F2/16'],
                ['G4/8 B4/4 D5/4 C5/8 A4/8', rep('G3/4 D4/4 G4/4 D4/4', 2), 'G2/16 A2/16']];
  // 2-5: the dungeon (driving)
  const dun = [['D5/4 F5/2 E5/2 D5/4 A4/4 C5/4 D5/2 E5/2 F5/4 E5/4', rep('D4/2 F4/2 A4/2 F4/2', 4), 'D2/4 D3/4 D2/4 D3/4 D2/4 D3/4 C2/4 C3/4'],
               ['D5/4 F5/2 G5/2 A5/4 G5/2 F5/2 E5/4 C5/4 D5/8', rep('D4/2 F4/2 A4/2 F4/2', 2) + ' ' + rep('C4/2 E4/2 G4/2 E4/2', 2), 'D2/4 D3/4 D2/4 D3/4 C2/4 C3/4 C2/4 C3/4'],
               ['A#4/4 D5/4 F5/4 A#4/4 C5/4 E5/4 G5/8', rep('A#3/2 D4/2 F4/2 D4/2', 2) + ' ' + rep('C4/2 E4/2 G4/2 E4/2', 2), 'A#1/4 A#2/4 A#1/4 A#2/4 C2/4 C3/4 C2/4 C3/4'],
               ['A4/4 C#5/4 E5/4 A5/4 G5/2 F5/2 E5/4 C#5/8', rep('A3/2 C#4/2 E4/2 C#4/2', 4), 'A1/4 A2/4 A1/4 A2/4 A1/4 A2/4 A1/4 A2/4']];
  // 6-7: a guardian (fast)
  const boss = [['E5/2 E5/2 G5/2 E5/2 B5/4 A5/2 G5/2 F#5/4 E5/4 D5/4 F#5/4', rep('E4 G4 B4 G4', 8), rep('E2/2 E3/2', 8)],
                ['E5/2 G5/2 B5/2 G5/2 C6/4 B5/4 A5/2 G5/2 F#5/2 A5/2 G5/4 E5/4', rep('C4 E4 G4 E4', 4) + ' ' + rep('D4 F#4 A4 F#4', 4), rep('C2/2 C3/2', 4) + ' ' + rep('D2/2 D3/2', 4)]];
  // 8-9: the ending (bright)
  const end = [['C5/4 E5/4 G5/4 C6/4 B5/4 G5/4 A5/8', rep('C4/2 E4/2 G4/2 E4/2', 4), 'C3/8 G2/8 A2/8 E2/8'],
               ['F5/4 A5/4 G5/4 E5/4 D5/4 E5/4 C5/8', rep('F3/2 A3/2 C4/2 A3/2', 2) + ' ' + rep('G3/2 B3/2 D4/2 B3/2', 2), 'F2/8 C3/8 G2/8 C3/8']];
  let n = 0;
  const write = (list, opts) => list.forEach(([mel, arp, bass]) => {
    pattern(cart, n, 0, seq(mel), { duty: 2, vol: opts.mel });
    pattern(cart, n, 1, seq(arp), { duty: 1, vol: opts.arp });
    pattern(cart, n, 2, seq(bass), { vol: 10 });
    if (opts.drums) pattern(cart, n, 3, seq(rep(opts.drums, 4)), { vol: 4 });
    n++;
  });
  write(camp, { mel: 8, arp: 4 });
  write(dun, { mel: 8, arp: 4, drums: 'C6/2 _/2 C3/2 _/2' });
  write(boss, { mel: 9, arp: 5, drums: 'C6/2 C3/2 C6/2 C3/2' });
  write(end, { mel: 9, arp: 5 });
  song(cart, 0, { bpm: 80, order: [0, 1] });
  song(cart, 1, { bpm: 118, order: [2, 3, 4, 5] });
  song(cart, 2, { bpm: 150, order: [6, 7] });
  song(cart, 3, { bpm: 90, order: [8, 9] });
}

export const lesson = {
  id: 'bloomdeep',
  title: 'Bloomdeep',
  genre: 'Action roguelike',
  level: 'Advanced',
  summary: 'Random floors of rooms, four heroes with their own weapons, items that combine and change how you look, bosses, a pause screen, and unlocks that last between runs.',
  build,
  doc: [
    ['h1', 'Bloomdeep: a roguelike with a sword'],
    ['p', 'A blight is eating the great tree\'s roots. Go down through four floors of rooms, fight what lives there, pick up items, and beat the guardian at the bottom of each floor. Pick one of four <b>heroes</b>, each with their own weapon. When you fall, you lose the run, but the <b>seeds</b> you gathered stay. Spend them at the camp, and every boss you beat adds new items to the deep for next time.'],
    ['p', 'This is the biggest demo cart, so don\'t try to read all of it at once. Play a few runs first. Then use this page as a map: each section points at one idea and the function that does it.'],
    ['table', [
      ['Key', 'Does'],
      ['Arrows', 'walk (and pick a menu line at the camp, or a hero)'],
      ['Z', 'swing your weapon. Press it again quickly for a combo (Wren: slash, backhand, spin). Also: pick at the camp'],
      ['X', 'roll: a quick dash you can\'t be hit in'],
      ['Enter (START)', 'pause: see your items and synergies, or give up the run'],
      ['Walk into a doorway', 'go to the next room, once the room is cleared'],
    ]],

    ['h2', 'What you\'ll learn'],
    ['ul', [
      'Making a <b>random map of rooms</b> that always works',
      'Keeping only <b>one room in the map</b> and sliding to the next',
      'A sword <b>combo</b> that sweeps in arcs, with a smear behind the blade',
      'Four <b>heroes</b> whose weapons and stats are just data',
      'A <b>pause screen</b> that freezes the world',
      '<b>Game feel</b>: hit-stop, flashes, sparks and sounds in layers',
      'Items and synergies stored as <b>data</b>, not as special code',
      'Changing how the hero <b>looks</b> with palettes and extra sprites',
      'Guardians with <b>attack patterns</b> and a second phase',
      '<b>Meta progression</b>: what stays saved between runs',
    ]],

    ['h2', '1. A random floor that always works'],
    ['p', 'Every floor is a 7×7 grid of possible rooms. <code>makeFloor()</code> puts the start room in the middle, then keeps picking a room it already has and adding a new one next to it. One rule makes it look like roots instead of a blob: <b>a new room may only touch one room</b>.'],
    ['code', `add(3, 3, "start");
while (list.length < want) {
  const from = list[rndi(list.length)], [dx, dy] = DIRS[rndi(4)];
  const gx = from.gx + dx, gy = from.gy + dy;
  if (outside or taken) continue;
  if (neighbours(grid, gx, gy) > 1) continue;   // only touch one room
  add(gx, gy, "fight");
}`],
    ['p', 'Then it looks for <b>dead ends</b>, rooms with one door. The one farthest from the start becomes the guardian\'s room, and another becomes the item room. If a map is too small or has too few dead ends, it\'s thrown away and the loop tries again. That\'s a common trick with random levels: <b>don\'t fix a bad map, just make another one</b>. It\'s fast, and the code stays simple.'],
    ['tip', 'Deeper floors have more rooms: <code>want = 7 + run.floor * 2 + rndi(2)</code>. Change the 2 to 4 and the deep floors become mazes.'],

    ['h2', '2. One room at a time'],
    ['p', 'The whole floor is never in the MAP. Only the room you\'re in is: <code>buildRoom()</code> writes it into columns 0-19. It\'s made from the room\'s <code>layout</code> (a little 8×6 picture of rocks, pits and pillars), its doors, and the walls. Each wall brick is picked with a pattern so the walls don\'t look like one stamp repeated.'],
    ['p', 'When you walk through a door, the next room is built at columns 20-39 and both rooms slide across the screen. When the slide ends, <code>enterRoom()</code> builds the new room at column 0 again, puts you at the right door and spawns its foes. Each room remembers whether it\'s cleared, which urns are broken and which item is still on its pedestal, so going back looks the way you left it.'],

    ['h2', '3. A sword that sweeps'],
    ['p', 'The sword doesn\'t poke straight out: it sweeps in an arc, like classic handheld adventures. Press Z up to three times in a row for a <b>combo</b>: a slash, a backhand the other way, and then a spin that hits all around you. Each one is a line in <code>COMBO</code>:'],
    ['code', `{ from: -1.7, to: 0.35, sweep: 4, len: 12, lunge: 1.1, power: 1, sound: SFX.swing },   // slash`],
    ['p', '<code>from</code> and <code>to</code> are angles in radians, added to the way you face (0 is straight ahead). <code>swingAngle()</code> works out where the blade points on each frame of a swing. It has three parts, and each one makes the swing feel stronger:'],
    ['ul', [
      '<b>Anticipation</b>: for 2 frames the blade pulls back a little, the way you\'d wind up a punch.',
      '<b>The sweep</b>: 4 fast frames. It\'s <i>eased</i>: fastest at the start, slowing at the end (<code>1 - (1 - u) * (1 - u)</code>).',
      '<b>Follow-through</b>: the blade holds for a moment, then it\'s put away.',
    ]],
    ['p', 'There are only three blade sprites: flat (110), diagonal (128) and upright (130). <code>blade()</code> snaps the angle to the nearest of 8 directions and flips one of them to fit. The snapping would look jerky by itself, so the game also draws a <b>smear</b>: a crescent of the blade\'s colors where it was a moment ago, thin and see-through at the old end. Your eye reads it as speed. Animators have drawn smears for fast motion for a long time.'],
    ['p', 'Try it with lines instead of sprites. Press Z to swing, and the arrows to turn:'],
    ['try', `let face = 0, t = 99;
const FACE = [PI / 2, -PI / 2, PI, 0];          // down, up, left, right

function angleAt(t) {
  let u = t < 2 ? -0.08 * t : min(1, (t - 1) / 4);   // wind up, then sweep
  if (u > 0) u = 1 - (1 - u) * (1 - u);              // ease out
  return FACE[face] - 1.7 + 2.05 * u;
}

function update() {
  if (btnp("down")) face = 0;
  if (btnp("up")) face = 1;
  if (btnp("left")) face = 2;
  if (btnp("right")) face = 3;
  if (btnp("a")) t = 0;
  t++;
}

function draw() {
  cls(0);
  rectfill(76, 68, 8, 8, 19);                   // the hero
  if (t < 10) {
    const a = angleAt(t);
    // the smear: where the blade was over the last 3 frames
    if (t >= 2) {
      const a0 = angleAt(max(1, t - 3));
      for (let i = 0; i <= 20; i++) {
        const b = a0 + (a - a0) * i / 20;
        line(80 + cos(b) * 10, 72 + sin(b) * 10, 80 + cos(b) * 18, 72 + sin(b) * 18, 3);
      }
    }
    line(80, 72, 80 + cos(a) * 18, 72 + sin(a) * 18, 5);   // the blade
  }
  print("{A}: SWING   {DPAD}: TURN", 30, 120, 3);
}`],
    ['p', 'One more detail: a fast blade can jump right past a small foe between two frames. So <code>sweep()</code> checks every direction the blade passed through since the last frame, not only where it is now. Each swing also has an id, so one swing can\'t hit the same foe twice.'],

    ['h2', '4. Hits that feel heavy'],
    ['p', 'The damage numbers are tiny, so the <b>feel</b> of a hit does the work. <code>strike()</code> does all of it in one place:'],
    ['ul', [
      '<b>Hit-stop</b>: <code>freeze = 4</code>. The game stops updating for 4 frames, so everything holds still for a blink. 7 for the spin, 6 when a foe pops. You notice it more than you\'d expect.',
      '<b>Flash</b>: the foe is drawn all white. <code>withPal()</code> sets a palette to white, draws the foe, and puts the colors back.',
      '<b>A spark</b>: a star and a slash mark, drawn with <code>line()</code> in <code>drawSparks()</code>. A foe that pops leaves a spreading ring.',
      '<b>Knockback</b> away from you, a small <b>shake</b>, and a damage number. The spin\'s number is yellow.',
      '<b>Sound in layers</b>: a NOISE crack and a low WAVE thump at the same time. They\'re on different channels, so both play. The thump drops fast in pitch, like a kick drum. Open the SFX tab and look at effects 1 and 16.',
    ]],
    ['p', 'Your swing also has a tiny <b>lunge</b>: the hero steps forward as the blade sweeps. Getting hit uses the same tools the other way round: a shake, a heavy thump, knockback on you, and a short time where you blink and can\'t be hurt again.'],
    ['tip', 'Try setting every <code>freeze</code> in <code>strike()</code> to 0 and play a room. Then put them back. That difference is what "game feel" means.'],

    ['h2', '5. Items are data'],
    ['p', 'Each item is one line in the <code>ITEMS</code> list: a name, a sentence, an icon and some colors.'],
    ['code', `{ id: "ember", name: "EMBER EDGE", text: "Your blade sets foes on fire.", icon: 168, colors: [6, 11, 13] },`],
    ['p', 'The item doesn\'t carry any code. Instead, the parts of the game that care ask <code>has("ember")</code>. For example, <code>strike()</code> sets a foe on fire if you have the Ember Edge, and <code>blade()</code> makes the blade longer if you have the Long Edge. Adding an item means one line in <code>ITEMS</code> and a few <code>if (has(...))</code> checks where it matters.'],

    ['h2', '6. Synergies: two items, one new effect'],
    ['p', 'A synergy is just a pair of items with a name:'],
    ['code', `{ a: "ember", b: "frost", name: "STEAMBLADE", text: "Hits burst into scalding steam." },`],
    ['p', 'When you pick up an item, <code>giveItem()</code> checks every pair. If you now have both, the synergy is added to <code>run.synergies</code> and a banner tells you. After that the game checks <code>syn("STEAMBLADE")</code> the same way it checks <code>has()</code>. Here\'s the whole idea in a few lines. Press Z to pick up the next item:'],
    ['try', `const ITEMS = ["EMBER", "FROST", "MOON", "ECHO"];
const PAIRS = [
  { a: "EMBER", b: "FROST", name: "STEAMBLADE" },
  { a: "EMBER", b: "MOON",  name: "SUNFLARE" },
  { a: "MOON",  b: "ECHO",  name: "TRIPLE MOON" },
];
let mine = [], found = [];

function update() {
  if (btnp("a") && mine.length < ITEMS.length) {
    mine.push(ITEMS[mine.length]);
    for (const s of PAIRS) {
      if (mine.includes(s.a) && mine.includes(s.b) && !found.includes(s.name)) found.push(s.name);
    }
  }
}

function draw() {
  cls(0);
  print("{A}: TAKE AN ITEM", 4, 4, 3);
  mine.forEach((m, i) => print(m, 4, 20 + i * 10, 12));
  found.forEach((n, i) => print("SYNERGY! " + n, 60, 20 + i * 10, 25));
}`],
    ['tip', 'The fun of a roguelike is in these pairs. Try adding a new one to <code>SYNERGIES</code>, like <code>{ a: "boots", b: "cape", ... }</code>, and then make one <code>if (syn(...))</code> do something with it.'],

    ['h2', '7. Four heroes, one set of code'],
    ['p', 'Wren, Bram, Sable and Moth play very differently, but there\'s no "if Bram" anywhere in the fighting code. Each hero is one entry in <code>HEROES</code>: hearts, speed, damage, reach, knockback, how soon the dodge comes back, colors, and a weapon. The weapon is three swings, written as numbers:'],
    ['code', `{ id: "bram", name: "BRAM", weapon: "GREATAXE",
  hp: 8, speed: 0.95, dmg: 3, reach: 4, knock: 1.5, roll: 1.3,
  combo: [
    { from: -2.2, to: 0.7, sweep: 7, len: 20, lunge: 1.4, power: 1.2 },   // a wide chop
    ...`],
    ['p', '<code>newRun()</code> copies the hero\'s combo into <code>COMBO</code>, and the sword code (<code>swingAngle()</code>, <code>sweep()</code>, <code>drawSmear()</code>) just swings whatever is there. A big <code>from</code>-to-<code>to</code> gap is a wide arc; a big <code>sweep</code> is a slow one; <code>from: 0, to: 0</code> with a big <code>lunge</code> is Sable\'s stab. Moth\'s <code>bolts: true</code> fires the Moon Charm\'s crescent on every swing, reusing code that was already there.'],
    ['p', 'The hero screen is built from the same data: the cards, the description and even the stat pips are worked out from those numbers. Moth has <code>unlock: "boss1"</code>, the same unlock rule the items use, so beating the first guardian brings a new hero.'],

    ['h2', '8. A pause screen'],
    ['p', 'Pausing is one line at the top of <code>playing.update()</code>: if <code>paused</code> is true, run the pause menu instead and <code>return</code>, so nothing in the world moves. <code>draw()</code> still draws the room, then darkens a box over it with <code>shadeBox()</code> and lists your items and synergies on top. GIVE UP asks twice, so a slip of the thumb can\'t end a good run.'],

    ['h2', '9. The hero changes as you go'],
    ['p', 'Your items show on the hero, and that takes two tricks.'],
    ['p', '<b>Palettes.</b> The hero\'s tunic is drawn with palette P3 and the blade with P4. <code>dressHero()</code> runs every frame and sets those palettes from your items: the Thorn Mail turns the tunic green, the Ember Edge makes the blade orange. Since palettes are read when things are drawn, every sprite that uses P3 changes at once, and you never redraw the hero. STEAMBLADE even swaps the blade between hot and cold colors every 20 frames.'],
    ['code', `let blade = [1, 3, 5];                         // steel
if (has("ember")) blade = [6, 11, 13];
if (has("frost")) blade = [18, 20, 21];
for (let i = 0; i < 3; i++) setpal(PBLADE, i + 1, blade[i]);`],
    ['p', '<b>Extra sprites.</b> Horns, a hood, a crown, a cape and wings are separate sprites drawn on top of (or behind) the hero in <code>drawHero()</code>. The cape is drawn first so the hero covers it, unless you face away from us. The wings flap with the frame count.'],
    ['p', '<b>Code-drawn details.</b> The red scarf isn\'t a sprite at all. It\'s 6 points in a chain: the first is tied to your neck, and each of the others falls a little, gets pushed by a breeze, and is then put back 2 pixels from the one before it (<code>updateScarf()</code>). That small rule is enough to make it trail behind you when you run and flutter when you stand still. <code>drawScarf()</code> joins the points with <code>line()</code>.'],

    ['h2', '10. Guardians'],
    ['p', 'Each guardian is a small loop of attacks driven by a timer, <code>f.t</code>. For example, the Mossback stops and rumbles for 40 frames to warn you, then charges. If it hits a wall it\'s stunned for a moment, and that\'s your chance. Always give a <b>warning</b> before a big attack: it\'s what makes a fight feel fair.'],
    ['p', 'The Heart, the last guardian, gets a <b>second phase</b> at half health: it starts slamming roots across the room. A flashing stripe shows where, 50 frames (almost a second) before. The Root Serpent shows another trick: its body segments all point to the head as their <code>owner</code>, and <code>strike()</code> takes health from the owner, so hitting any segment hurts the whole serpent.'],

    ['h2', '11. What stays between runs'],
    ['p', 'Everything about the current run is in <code>run</code>, and it\'s thrown away when you fall. Everything that should last is in <code>meta</code>, and it\'s saved with <code>save("meta", meta)</code> whenever it changes:'],
    ['ul', [
      '<b>seeds</b> to spend at the camp',
      '<b>bought</b>: the camp upgrades you own',
      '<b>unlocked</b>: one entry for each guardian you\'ve ever beaten',
      '<b>seen</b>: items you\'ve found, plus counts of runs, wins and records',
    ]],
    ['p', 'Unlocks matter because <code>pickItem()</code> only offers items you\'ve unlocked. Beat the first guardian once and the Wisp can show up in every run after that. Small, lasting changes like this are what make "one more run" so tempting.'],
    ['code', `const pool = ITEMS.filter((i) => (!i.unlock || meta.unlocked[i.unlock] || meta.bought[i.unlock]) &&
  !run.items.includes(i.id) && !run.placed.includes(i.id));`],
    ['p', 'When <code>load("meta")</code> finds nothing (the first time you play), the <code>??=</code> lines in <code>init()</code> fill in every field. Use the same pattern in your games, and an old save never breaks after you add a new field.'],

    ['h2', 'Things to try'],
    ['ul', [
      'Make the game easier or harder: change a hero\'s <code>hp</code> and <code>speed</code> in <code>HEROES</code>, or the foe stats in <code>FOES</code>.',
      'Invent a new weapon: change one hero\'s <code>combo</code>. Try a very wide, very slow first swing, or three stabs in a row (<code>from: 0, to: 0</code>).',
      'Add a new item: one line in <code>ITEMS</code>, an icon in SPRITES, and an <code>if (has(...))</code> somewhere.',
      'Add a fifth floor: another entry in <code>FLOOR_NAMES</code>, <code>THEMES</code> and <code>FLOOR_FOES</code>, and move the ending to <code>run.floor === 4</code>.',
      'Recolor a whole floor by changing its line in <code>THEMES</code>. All four floors use the same tiles.',
    ]],
  ],
};
