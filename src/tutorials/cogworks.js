// =====================================================================
//  Demo game: COGWORKS (factory building / automation)
// =====================================================================

import { makeCart, sprites, bigSprite, sfxList } from './util.js';

const CODE = `// =============================================
//  COGWORKS: build a factory that builds cogs
// =============================================
// ARROWS move the cursor.  Z builds (hold Z and move to drag a line).
// X turns the building (or turns whatever is under the cursor).
// SELECT (Shift) picks the next tool.  START opens the menu and saves.
//
// Drills dig ore -> belts carry it -> furnaces make plates ->
// assemblers make cogs -> the HUB collects everything.
// Plates you deliver pay for new buildings.
//
// Big ideas in this cart:
//  * A SIMULATION that ticks every frame, whether you watch or not
//  * Buildings are objects in a GRID, found by their x, y
//  * PRODUCERS and CONSUMERS handing items over: give() / accept()
//  * BUFFERS (small storage) and why things back up
//  * RATIOS and BOTTLENECKS: the slowest step sets the pace
//  * Saving a whole factory as a compact list with save()

// ---------- the world ----------
const W = 40, H = 30;                       // the factory floor, in tiles
const HUB_X = 19, HUB_Y = 14;               // the hub is 2x2 tiles
const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];  // 0 right, 1 down, 2 left, 3 up

// ---------- items ----------
const IRON_ORE = 1, COPPER_ORE = 2, IRON = 3, COPPER = 4, COG = 5;
const ITEM_SPR = [0, 48, 49, 50, 51, 52];
const ITEM_NAME = ["", "IRON ORE", "COPPER ORE", "IRON PLATE", "COPPER PLATE", "COG"];

// ---------- how fast everything works (in frames: 60 = 1 second) ----------
const DRILL_TIME = 80;      // one ore every 80 frames  = 0.75 a second
const SMELT_TIME = 60;      // one plate every 60 frames = 1 a second
const CRAFT_TIME = 90;      // one cog every 90 frames   = 0.67 a second
const BELT_SPEED = 1 / 16;  // an item crosses a belt tile in 16 frames

// ---------- the tools along the bottom ----------
// cost: [iron plates, copper plates]
const TOOLS = [
  { kind: "belt",      name: "BELT",      spr: 32, cost: [1, 0] },
  { kind: "drill",     name: "DRILL",     spr: 36, cost: [4, 0] },
  { kind: "furnace",   name: "FURNACE",   spr: 38, cost: [6, 0] },
  { kind: "assembler", name: "ASSEMBLER", spr: 39, cost: [6, 4] },
  { kind: "remove",    name: "REMOVE",    spr: 53 },
];

// ---------- goals ----------
const GOALS = [
  { item: IRON_ORE, n: 10, title: "DELIVER 10 IRON ORE", reward: [10, 0],
    tip: ["PUT A DRILL ON THE GRAY ROCKS.", "{B} TURNS IT. ITS ARROW SHOWS", "WHERE THE ORE COMES OUT.", "LAY BELTS FROM THERE TO THE HUB."] },
  { item: IRON, n: 10, title: "SMELT 10 IRON PLATES", reward: [15, 5],
    tip: ["A FURNACE TURNS ORE INTO PLATES.", "PUT ONE ON THE BELT, BETWEEN", "THE DRILL AND THE HUB.", "PLATES PAY FOR NEW BUILDINGS!"] },
  { item: COPPER, n: 10, title: "SMELT 10 COPPER PLATES", reward: [10, 10],
    tip: ["COPPER ORE IS THE ORANGE ROCK.", "IT NEEDS A DRILL AND A FURNACE", "OF ITS OWN, AND A BELT TO THE HUB."] },
  { item: COG, n: 10, title: "ASSEMBLE 10 COGS", reward: [30, 15],
    tip: ["AN ASSEMBLER MAKES ONE COG FROM", "2 IRON PLATES + 1 COPPER PLATE.", "BELT BOTH KINDS OF PLATE INTO IT,", "THEN BELT ITS COGS TO THE HUB."] },
  { item: COG, n: 100, title: "MASS PRODUCE 100 COGS", reward: [50, 25],
    tip: ["ONE OF EACH IS TOO SLOW NOW.", "ADD MORE DRILLS AND FURNACES.", "FIND THE MACHINE THAT IS ALWAYS", "WAITING, AND FEED IT FASTER!"] },
];

let state, timer, menuSel, confirm, helpPage, toast, goalDone, hasSave;
let grid, builds, ore, inv, total, goal, progress, cur, camX, camY, toolIdx, dir, held, secCount, hist, saveTimer;

function init() {
  // the ground and ore never change, so we paint them into the MAP once
  ore = [];
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const o = oreKind(x, y);
      ore.push(o);
      const speck = (x * 7 + y * 13) % 5 === 0 ? 16 : (x * 3 + y * 5) % 7 === 0 ? 17 : 0;
      mset(x, y, o === IRON_ORE ? 18 : o === COPPER_ORE ? 19 : speck);
    }
  }
  state = "title";
  timer = 0;
  held = {};
  hasSave = load("factory", null) !== null;
  toast = { text: "", t: 0 };
}

// Ore patches: [center x, center y, radius, kind]. sin() makes the edges wobbly.
const PATCHES = [[9, 8, 3.6, IRON_ORE], [31, 23, 3.4, IRON_ORE], [30, 6, 3, COPPER_ORE], [9, 22, 3, COPPER_ORE]];
function oreKind(x, y) {
  for (const [px, py, r, kind] of PATCHES) {
    const wobble = sin(x * 1.7 + y * 2.3) * 0.8;
    if ((x - px) ** 2 + (y - py) ** 2 < (r + wobble) ** 2) return kind;
  }
  return 0;
}

// ---------- building the grid ----------
const at = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? null : grid[y * W + x]);

function newFactory() {
  grid = new Array(W * H).fill(null);
  builds = [];
  const hub = { kind: "hub", x: HUB_X, y: HUB_Y, dir: 0, out: [] };
  builds.push(hub);
  for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) grid[(HUB_Y + j) * W + HUB_X + i] = hub;
  inv = [0, 0, 0, 40, 15, 0];       // what the hub holds, by item number
  total = [0, 0, 0, 0, 0, 0];       // everything ever delivered
  goal = 0;
  progress = 0;
  cur = { x: HUB_X - 3, y: HUB_Y };
  camX = 0; camY = 0;
  toolIdx = 0;
  dir = 0;
  secCount = [0, 0, 0, 0, 0, 0];
  hist = [];
  saveTimer = 0;
}

function addBuilding(kind, x, y, d) {
  // every building has the same fields, even if it doesn't use them all
  const b = { kind, x, y, dir: d, item: 0, p: 0, t: 0, work: 0, cur: 0, inq: [], iron: 0, copper: 0, out: [] };
  builds.push(b);
  grid[y * W + x] = b;
  return b;
}

function removeBuilding(b) {
  grid[b.y * W + b.x] = null;
  builds = builds.filter((o) => o !== b);
  const cost = TOOLS.find((t) => t.kind === b.kind).cost;
  inv[IRON] += cost[0];   // full refund: experimenting is free!
  inv[COPPER] += cost[1];
}

// =============================================
//  THE SIMULATION: one tick per frame
// =============================================
function tick() {
  // 1. machines work, then try to push their finished item out of their front
  for (const b of builds) {
    if (b.kind === "drill") {
      if (b.out.length < 2 && ++b.t >= DRILL_TIME) { b.t = 0; b.out.push(ore[b.y * W + b.x]); }
    } else if (b.kind === "furnace") {
      if (b.work > 0) {
        if (--b.work === 0) b.out.push(b.cur + 2);   // IRON_ORE (1) -> IRON (3), COPPER_ORE (2) -> COPPER (4)
      } else if (b.inq.length && b.out.length < 4) {
        b.cur = b.inq.shift();
        b.work = SMELT_TIME;
      }
    } else if (b.kind === "assembler") {
      if (b.work > 0) {
        if (--b.work === 0) b.out.push(COG);
      } else if (b.iron >= 2 && b.copper >= 1 && b.out.length < 4) {
        b.iron -= 2;
        b.copper -= 1;
        b.work = CRAFT_TIME;
      }
    }
    if (b.out.length && give(b, b.out[0])) b.out.shift();
  }
  // 2. belts move their item along; at the end it waits until the next thing accepts it
  for (const b of builds) {
    if (b.kind !== "belt" || !b.item) continue;
    if (b.p < 1) b.p = min(1, b.p + BELT_SPEED);
    else if (give(b, b.item)) b.item = 0;
  }
}

// Try to hand an item to the tile in front of building b.
function give(b, item) {
  const [dx, dy] = DIRS[b.dir];
  return accept(at(b.x + dx, b.y + dy), item, b.x, b.y);
}

// Does building t take this item, coming from tile (fx, fy)? Returns true if it did.
function accept(t, item, fx, fy) {
  if (!t) return false;
  if (t.kind === "belt") {
    if (t.item) return false;                          // one item per belt tile
    const [dx, dy] = DIRS[t.dir];
    if (t.x + dx === fx && t.y + dy === fy) return false;   // no pushing into a belt's front
    t.item = item;
    t.p = 0;
    return true;
  }
  if (t.kind === "furnace") {
    if ((item === IRON_ORE || item === COPPER_ORE) && t.inq.length < 4) { t.inq.push(item); return true; }
    return false;
  }
  if (t.kind === "assembler") {
    if (item === IRON && t.iron < 4) { t.iron++; return true; }
    if (item === COPPER && t.copper < 4) { t.copper++; return true; }
    return false;
  }
  if (t.kind === "hub") { deliver(item); return true; }  // the hub takes anything
  return false;                                         // drills don't take items
}

function deliver(item) {
  inv[item]++;
  total[item]++;
  secCount[item]++;
  const g = GOALS[goal];
  if (g && item === g.item && ++progress >= g.n) completeGoal();
}

function completeGoal() {
  const g = GOALS[goal];
  inv[IRON] += g.reward[0];
  inv[COPPER] += g.reward[1];
  goal++;
  progress = 0;
  sfx(6);
  saveFactory();
  showGoal(true);
}

// =============================================
//  UPDATE
// =============================================
function update() {
  timer++;
  if (toast.t > 0) toast.t--;
  if (state === "title") return updateTitle();
  if (state === "goal") { tick(); if (timer > 20 && (btnp("a") || btnp("start"))) state = "play"; return; }
  if (state === "menu") return updateMenu();
  if (state === "help") { if (btnp("a") || btnp("start")) { helpPage++; if (helpPage > 1) state = "menu"; } if (btnp("b")) state = "menu"; return; }

  tick();
  playerInput();
  // count deliveries per second, and keep the last 60 seconds
  if (timer % 60 === 0) {
    hist.push(secCount);
    secCount = [0, 0, 0, 0, 0, 0];
    if (hist.length > 60) hist.shift();
  }
  if (++saveTimer >= 1800) { saveTimer = 0; saveFactory(); }   // autosave every 30 seconds
  watch("buildings", builds.length);
  watch("cogs/min", perMinute(COG));
  watch("belt items", builds.filter((b) => b.kind === "belt" && b.item).length);
}

const perMinute = (item) => hist.reduce((sum, s) => sum + s[item], 0);

function updateTitle() {
  if (timer > 10 && (btnp("a") || btnp("start"))) {
    newFactory();
    if (loadFactory()) { state = "play"; say("WELCOME BACK!"); }
    else showGoal(false);
    sfx(0);
  }
}

// Arrow keys: one step per press, then repeat quickly while held.
function pressed(b) {
  if (btnp(b)) { held[b] = 0; return true; }
  if (btn(b)) { held[b] = (held[b] || 0) + 1; return held[b] > 12 && held[b] % 3 === 0; }
  return false;
}

function playerInput() {
  const ox = cur.x, oy = cur.y;
  if (pressed("left")) cur.x--;
  if (pressed("right")) cur.x++;
  if (pressed("up")) cur.y--;
  if (pressed("down")) cur.y++;
  cur.x = clamp(cur.x, 0, W - 1);
  cur.y = clamp(cur.y, 0, H - 1);
  const moved = cur.x !== ox || cur.y !== oy;
  if (moved) sfx(1);

  if (btnp("select")) { toolIdx = (toolIdx + 1) % TOOLS.length; sfx(1); }
  if (btnp("b")) {
    const here = at(cur.x, cur.y);
    if (here && here.kind !== "hub") { here.dir = (here.dir + 1) % 4; dir = here.dir; }  // turn what's here
    else dir = (dir + 1) % 4;                                                           // or the next one
    sfx(5);
  }
  if (btnp("a")) build(cur.x, cur.y);
  else if (btn("a") && moved) {
    // dragging: belts point the way you're moving, and the one you left bends to follow
    if (TOOLS[toolIdx].kind === "belt") {
      dir = DIRS.findIndex(([dx, dy]) => dx === cur.x - ox && dy === cur.y - oy);
      if (dir < 0) dir = 0;
      const prev = at(ox, oy);
      if (prev && prev.kind === "belt") prev.dir = dir;
    }
    build(cur.x, cur.y);
  }
  if (btnp("start")) { saveFactory(); say("FACTORY SAVED"); state = "menu"; menuSel = 0; confirm = false; }

  // the camera glides after the cursor
  camX = lerp(camX, clamp(cur.x * 8 + 4 - 80, 0, W * 8 - 160), 0.2);
  camY = lerp(camY, clamp(cur.y * 8 + 4 - 57, 0, H * 8 - 114), 0.2);
}

function build(x, y) {
  const tool = TOOLS[toolIdx];
  const here = at(x, y);
  if (tool.kind === "remove") {
    if (here && here.kind !== "hub") { removeBuilding(here); sfx(3); }
    return;
  }
  if (here) {
    if (here.kind === tool.kind && here.dir !== dir) { here.dir = dir; sfx(5); }   // same kind: just turn it
    return;
  }
  if (tool.kind === "drill" && !ore[y * W + x]) return say("DRILLS GO ON ORE (THE ROCKS)");
  const [fe, cu] = tool.cost;
  if (inv[IRON] < fe || inv[COPPER] < cu) {
    return say("NEED " + fe + " IRON" + (cu ? " + " + cu + " COPPER" : "") + " PLATES");
  }
  inv[IRON] -= fe;
  inv[COPPER] -= cu;
  addBuilding(tool.kind, x, y, dir);
  sfx(2);
}

function say(text) {
  toast = { text, t: 120 };
  if (!text.startsWith("FACTORY") && !text.startsWith("WELCOME")) sfx(4);
}

function showGoal(done) {
  state = "goal";
  timer = 0;
  goalDone = done;   // true: "GOAL COMPLETE!", false: just showing the goal
}

// ---------- the START menu ----------
const MENU = ["RESUME", "HOW TO PLAY", "NEW FACTORY"];
function updateMenu() {
  if (btnp("up")) { menuSel = (menuSel + MENU.length - 1) % MENU.length; confirm = false; sfx(1); }
  if (btnp("down")) { menuSel = (menuSel + 1) % MENU.length; confirm = false; sfx(1); }
  if (btnp("start") || btnp("b")) state = "play";
  if (!btnp("a")) return;
  if (menuSel === 0) state = "play";
  if (menuSel === 1) { state = "help"; helpPage = 0; }
  if (menuSel === 2) {
    if (!confirm) { confirm = true; sfx(4); return; }   // ask twice: this throws the factory away
    save("factory", null);
    newFactory();
    showGoal(false);
  }
}

// ---------- saving: the whole factory as small lists of numbers ----------
function saveFactory() {
  const list = [];
  for (const b of builds) {
    if (b.kind !== "hub") list.push([TOOLS.findIndex((t) => t.kind === b.kind), b.x, b.y, b.dir]);
  }
  save("factory", { builds: list, inv, total, goal, progress });
}

function loadFactory() {
  const data = load("factory", null);
  if (!data) return false;
  for (const [k, x, y, d] of data.builds) addBuilding(TOOLS[k].kind, x, y, d);
  inv = data.inv;
  total = data.total;
  goal = data.goal;
  progress = data.progress;
  return true;
}

// =============================================
//  DRAW
// =============================================
const center = (text, y, c, scale = 1) => print(text, 80 - flr(textw(text, scale) / 2), y, c, scale);

function draw() {
  if (state === "title") return drawTitle();
  cls(26);
  const cx = flr(camX), cy = flr(camY);
  camera(cx, cy - 14);          // the world starts 14 pixels down, under the top bar
  map(0, 0, 0, 0, W, H);        // the ground and ore
  rect(-1, -1, W * 8 + 2, H * 8 + 2, 1);
  for (const b of builds) {
    if (b.x * 8 < cx - 16 || b.x * 8 > cx + 160 || b.y * 8 < cy - 16 || b.y * 8 > cy + 120) continue;
    drawBuilding(b);
  }
  for (const b of builds) {
    if (b.kind !== "belt" || !b.item) continue;
    const [dx, dy] = DIRS[b.dir];
    spr(ITEM_SPR[b.item], b.x * 8 + dx * (b.p - 0.5) * 8, b.y * 8 + dy * (b.p - 0.5) * 8);
  }
  if (state === "play") drawCursor();
  camera(0, 0);
  drawTop();
  drawBar();
  if (toast.t > 0 && state === "play") {
    const w = textw(toast.text) + 6;
    rectfill(80 - w / 2, 108, w, 9, 0);
    center(toast.text, 110, 12);
  }
  if (state === "goal") drawGoalPanel();
  if (state === "menu") drawMenu();
  if (state === "help") drawHelp();
}

function arrowMark(x, y, d, c) {
  const [dx, dy] = DIRS[d];
  rectfill(x * 8 + 3 + dx * 3, y * 8 + 3 + dy * 3, 2, 2, c);
}

function drawBuilding(b) {
  const x = b.x * 8, y = b.y * 8;
  if (b.kind === "hub") {
    spr(40, x, y, { w: 2, h: 2 });
    return;
  }
  if (b.kind === "belt") {
    const anim = flr(frame() / 4) % 2;   // two frames of moving stripes
    const vertical = b.dir % 2 === 1;
    spr((vertical ? 34 : 32) + anim, x, y, { flipX: b.dir === 2, flipY: b.dir === 3 });
    return;
  }
  if (b.kind === "drill") {
    const busy = b.out.length < 2;     // a full drill stops digging
    spr(36, x + (busy && frame() % 6 < 3 ? 1 : 0), y);
  }
  if (b.kind === "furnace") {
    spr(38, x, y);
    if (b.work > 0) rectfill(x + 3, y + 3, 2, 2, frame() % 8 < 5 ? 12 : 13);   // the fire is lit
  }
  if (b.kind === "assembler") spr(39, x, y, { flipX: b.work > 0 && frame() % 16 < 8 });
  arrowMark(b.x, b.y, b.dir, 13);
}

function drawCursor() {
  const tool = TOOLS[toolIdx];
  const x = cur.x * 8, y = cur.y * 8;
  if (!at(cur.x, cur.y) && tool.kind !== "remove" && frame() % 30 < 20) {
    // a preview of what Z would build here
    if (tool.kind === "belt") spr(dir % 2 ? 34 : 32, x, y, { flipX: dir === 2, flipY: dir === 3 });
    else spr(tool.spr, x, y);
    if (tool.kind !== "belt") arrowMark(cur.x, cur.y, dir, 13);
  }
  rect(x - 1, y - 1, 10, 10, tool.kind === "remove" ? 8 : frame() % 30 < 15 ? 13 : 5);
}

function drawTop() {
  rectfill(0, 0, 160, 14, 0);
  let x = print("IRON " + inv[IRON], 2, 1, 4) + 6;
  x = print("COPPER " + inv[COPPER], x, 1, 11) + 6;
  print("COGS " + inv[COG], x, 1, 12);
  const g = GOALS[goal];
  if (g) print("GOAL: " + g.title + "  " + progress + "/" + g.n, 2, 8, 16);
  else print("FACTORY COMPLETE!  " + perMinute(COG) + " COGS/MIN", 2, 8, 12);
}

// What is under the cursor? Great for finding out where things are stuck.
function describeHere() {
  const b = at(cur.x, cur.y);
  if (!b) {
    const o = ore[cur.y * W + cur.x];
    return o ? ITEM_NAME[o] + ": DRILL HERE" : "{A} BUILD  {B} TURN";
  }
  if (b.kind === "hub") return "HUB: BRING ITEMS HERE";
  if (b.kind === "belt") return "BELT: " + (b.item ? ITEM_NAME[b.item] : "EMPTY");
  if (b.kind === "drill") return "DRILL: " + (b.out.length >= 2 ? "BLOCKED" : "DIGGING");
  if (b.kind === "furnace") return "FURNACE: IN " + b.inq.length + " OUT " + b.out.length + (b.work ? " HOT" : "");
  return "ASM: FE " + b.iron + " CU " + b.copper + " OUT " + b.out.length;
}

function drawBar() {
  rectfill(0, 128, 160, 16, 0);
  TOOLS.forEach((t, i) => {
    const x = 2 + i * 11;
    spr(t.spr, x, 132);
    if (i === toolIdx) rect(x - 1, 131, 10, 10, 12);
  });
  const t = TOOLS[toolIdx];
  print(t.name + (t.cost ? "  " + t.cost[0] + " FE" + (t.cost[1] ? " " + t.cost[1] + " CU" : "") : ""), 60, 130, 5);
  print(describeHere(), 60, 137, 3);
}

function panel(x, y, w, h, c) {
  rectfill(x, y, w, h, 0);
  rect(x, y, w, h, c);
}

function drawGoalPanel() {
  const g = GOALS[goal];
  panel(6, 22, 148, 98, 12);
  if (goalDone) center(g ? "GOAL COMPLETE!" : "FACTORY COMPLETE!", 27, 12 + (timer % 20 < 10 ? 1 : 0));
  else center("YOUR GOAL", 27, 12);
  if (g) {
    center((goalDone ? "NEXT: " : "") + g.title, 39, 5);
    g.tip.forEach((line, i) => center(line, 52 + i * 8, 4));
    center("REWARD: " + g.reward[0] + " IRON + " + g.reward[1] + " COPPER", 92, 16);
  } else {
    center("YOU BUILT A WORKING FACTORY.", 44, 5);
    center("KEEP GROWING IT AS LONG AS", 58, 4);
    center("YOU LIKE. HOW MANY COGS A", 66, 4);
    center("MINUTE CAN YOU MAKE?", 74, 4);
  }
  if (timer > 20) center("{A}: OK", 108, 3);
}

function drawMenu() {
  panel(30, 34, 100, 70, 5);
  center("FACTORY", 39, 12);
  MENU.forEach((m, i) => {
    const text = i === 2 && confirm ? "SURE? {A} AGAIN" : m;
    center(text, 53 + i * 10, i === menuSel ? 12 : 4);
    if (i === menuSel) print(">", 38, 53 + i * 10, 12);
  });
  center("COGS/MIN " + perMinute(COG) + "  PLATES/MIN " + (perMinute(IRON) + perMinute(COPPER)), 92, 3);
}

const HELP = [
  ["CONTROLS", "{DPAD}|MOVE THE CURSOR", "{A}|BUILD", "|(HOLD {A} + MOVE TO DRAG)", "{B}|TURN", "{SELECT}|NEXT TOOL", "{START}|MENU + SAVE"],
  ["HOW THINGS FLOW", "DRILLS PUSH ORE OUT OF THEIR ARROW.", "BELTS CARRY ONE ITEM PER TILE.", "FURNACES: ORE -> PLATE", "ASSEMBLERS:", "  2 IRON + 1 COPPER -> COG", "THE HUB TAKES ANYTHING."],
];
function drawHelp() {
  const page = HELP[helpPage];
  panel(4, 20, 152, 104, 5);
  center(page[0], 25, 12);
  page.slice(1).forEach((line, i) => {
    const [left, right] = line.split("|");   // "button|what it does": two columns
    print(left, 10, 38 + i * 10, 4);
    if (right !== undefined) print(right, 42, 38 + i * 10, 4);
  });
  center(helpPage === 0 ? "{A}: NEXT" : "{A}: DONE", 116, 3);
}

function drawTitle() {
  cls(26);
  // a little conveyor with cogs riding along it
  for (let x = 0; x < 20; x++) spr(32 + flr(timer / 4) % 2, x * 8, 96);
  for (let i = 0; i < 6; i++) spr(52, (i * 30 + timer / 2) % 180 - 10, 96);
  spr(36, 16 + (timer % 6 < 3 ? 1 : 0), 80);
  spr(38, 72, 80);
  rectfill(75, 83, 2, 2, timer % 8 < 5 ? 12 : 13);
  spr(39, 128, 80, { flipX: timer % 16 < 8 });
  center("COGWORKS", 22, 10, 3);
  center("COGWORKS", 20, 12, 3);
  center("BUILD A FACTORY THAT RUNS ITSELF", 48, 13);
  if (timer % 40 < 28) center("PRESS {A} TO START", 120, 5);
  if (hasSave) center("YOUR FACTORY IS WAITING", 62, 16);
}
`;

// Belts are drawn pointing right; the down-pointing belt is the same picture turned on its side.
const BELT_A = ['11111111', '22222222', '23222322', '22322232', '22322232', '23222322', '22222222', '11111111'];
const BELT_B = ['11111111', '22222222', '22232223', '32223222', '32223222', '22232223', '22222222', '11111111'];
const turn = (rows) => rows.map((_, i) => rows.map((r) => r[i]).join(''));

export function build() {
  const cart = makeCart('cogworks', CODE, [
    [0, 5, 4, 3],       // P0 ui
    [0, 27, 1, 28],     // P1 ground specks
    [0, 1, 3, 4],       // P2 iron: grays
    [0, 10, 11, 29],    // P3 copper: oranges
    [0, 1, 3, 12],      // P4 belts and assemblers: dark, gray, yellow
    [0, 1, 7, 10],      // P5 furnace: dark, brick red, embers
    [0, 1, 19, 20],     // P6 hub: blues
    [0, 10, 12, 13],    // P7 cogs: gold
  ]);
  sprites(cart, {
    16: [1, ['00000000', '00000100', '00000000', '01000000', '00000000', '00000010', '00100000', '00000000']],
    17: [1, ['00000000', '00000000', '00020000', '00000000', '00000001', '00000000', '01000000', '00000000']],
    18: [2, ['00000000', '01100000', '12310110', '12211231', '01101221', '00110110', '01231000', '00110000']], // iron ore
    19: [3, ['00000000', '01100000', '12310110', '12211231', '01101221', '00110110', '01231000', '00110000']], // copper ore
    32: [4, BELT_A], 33: [4, BELT_B], 34: [4, turn(BELT_A)], 35: [4, turn(BELT_B)],
    36: [0, ['33333333', '32222223', '31111113', '03111130', '00311300', '00311300', '00033000', '00000000']], // drill
    38: [5, ['01111110', '12221221', '11111111', '12133121', '12133121', '11111111', '12212221', '11111111']], // furnace
    39: [4, ['11111111', '12322321', '12333321', '13311331', '13311331', '12333321', '12322321', '11111111']], // assembler
    48: [2, ['00000000', '00000000', '00011000', '00122100', '00123100', '00011000', '00000000', '00000000']], // iron ore
    49: [3, ['00000000', '00000000', '00011000', '00122100', '00123100', '00011000', '00000000', '00000000']], // copper ore
    50: [2, ['00000000', '00000000', '00000000', '01333310', '01222210', '01111110', '00000000', '00000000']], // iron plate
    51: [3, ['00000000', '00000000', '00000000', '01333310', '01222210', '01111110', '00000000', '00000000']], // copper plate
    52: [7, ['00000000', '00030300', '00333330', '00031300', '00333330', '00030300', '00000000', '00000000']], // cog
    53: [2, ['00000000', '03000030', '00300300', '00033000', '00033000', '00300300', '03000030', '00000000']], // remove
  });
  bigSprite(cart, 40, 6, [   // the hub
    '1111111111111111', '1222222222222221', '1233333333333321', '1232222222222321',
    '1232222112222321', '1232221331222321', '1232213333122321', '1232133333312321',
    '1232133333312321', '1232213333122321', '1232221331222321', '1232222112222321',
    '1232222222222321', '1233333333333321', '1222222222222221', '1111111111111111']);
  sfxList(cart, [
    { inst: 2, speed: 3, pitch: [24, 31, 36], vol: [9, 10, 12] },                 // 0 start
    { inst: 1, speed: 1, pitch: [36], vol: [3] },                                 // 1 cursor
    { inst: 5, speed: 1, pitch: [20, 28, 24], vol: [8, 6, 4] },                    // 2 build (clunk)
    { inst: 5, speed: 2, pitch: [30, 20, 12], vol: [7, 5, 3] },                    // 3 remove
    { inst: 0, speed: 3, pitch: [14, 10], vol: [8, 6] },                          // 4 can't do that
    { inst: 1, speed: 1, pitch: [40, 45], vol: [5, 5] },                          // 5 turn
    { inst: 2, speed: 4, pitch: [24, 28, 31, 36, 31, 36, 40, 43, 48], vol: [10, 10, 10, 12, 9, 10, 11, 12, 13] }, // 6 goal complete
  ]);
  return cart;
}

export const lesson = {
  id: 'cogworks',
  title: 'Cogworks',
  genre: 'Factory automation',
  level: 'Intermediate',
  summary: 'A simulation that runs itself: drills, belts, furnaces and assemblers, buffers, bottlenecks and ratios.',
  build,
  doc: [
    ['h1', 'Cogworks: a factory that runs itself'],
    ['p', 'In most games, things happen because <i>you</i> press a button. In an <b>automation game</b> you build machines, connect them, and then step back and watch the factory work on its own. Your job is design: what goes where, and how to keep everything flowing.'],
    ['p', 'Drills dig ore. Belts carry it. Furnaces turn ore into plates. Assemblers turn plates into cogs. Everything ends up at the <b>hub</b> in the middle, and the plates you deliver pay for more buildings. Follow the goals at the top of the screen; they teach the game one step at a time.'],
    ['table', [
      ['Key', 'Does'],
      ['Arrows', 'move the cursor (hold to move fast)'],
      ['Z', 'build the selected tool. <b>Hold Z and move</b> to drag a line of belts'],
      ['X', 'turn the next building, or the building under the cursor'],
      ['SELECT (Shift)', 'next tool: belt, drill, furnace, assembler, remove'],
      ['START (Enter)', 'menu: saves the factory, help, start a new factory'],
    ]],
    ['tip', 'The line at the very bottom describes whatever is under the cursor: "DRILL: BLOCKED" or "FURNACE: IN 0 OUT 0". That\'s your main tool for finding out why something isn\'t working. Removing a building refunds everything, so experiment freely.'],

    ['h2', 'What you\'ll learn'],
    ['ul', [
      'A <b>simulation</b>: rules that run every frame, whether or not the player does anything',
      'Storing buildings in a <b>grid</b> so neighbours are easy to find',
      'Directions as numbers 0-3 and a <code>DIRS</code> table',
      'Producers and consumers passing items with <code>give()</code> and <code>accept()</code>',
      'Buffers, back-pressure, ratios and bottlenecks',
      'Saving a complicated world in a few numbers',
    ]],

    ['h2', '1. The simulation tick'],
    ['p', 'Everything that makes the factory work lives in one function, <code>tick()</code>, called once per frame from <code>update()</code>. It has two passes:'],
    ['ul', [
      '<b>Machines</b>: drills count up to <code>DRILL_TIME</code> and make ore; furnaces and assemblers count down <code>work</code> and finish an item. Then each machine tries to push its oldest finished item out of its front.',
      '<b>Belts</b>: each belt moves its item a little (<code>p</code> goes from 0 to 1). When it reaches the end, the belt tries to hand it to whatever is in front.',
    ]],
    ['p', 'Notice that <code>tick()</code> also runs while the goal message is on screen. The factory doesn\'t stop because you\'re reading! Only the START menu pauses it.'],
    ['tip', 'Every speed is a constant at the top: <code>DRILL_TIME</code>, <code>SMELT_TIME</code>, <code>CRAFT_TIME</code>, <code>BELT_SPEED</code>. Halve them all and the factory runs twice as fast. A simulation is only its rules plus its numbers.'],

    ['h2', '2. Buildings in a grid'],
    ['p', 'Each building is an object like <code>{ kind: "furnace", x: 12, y: 8, dir: 0, ... }</code>. They live in two places at once:'],
    ['ul', [
      '<code>builds</code>: a list, for "do something to every building" (the tick, drawing).',
      '<code>grid</code>: one long array with a slot for every tile, for "what is at (x, y)?". Tile (x, y) is slot <code>y * W + x</code>.',
    ]],
    ['p', 'The helper <code>at(x, y)</code> returns the building on a tile, or <code>null</code> for empty ground or outside the map. The 2×2 hub fills four grid slots that all point to the same object, so a belt touching any of its tiles finds it.'],
    ['p', 'The ground and ore never change, so they aren\'t buildings at all: <code>init()</code> paints them into the cart\'s MAP with <code>mset()</code>, and <code>draw()</code> shows them with one <code>map()</code> call. Hover the mouse over the console screen to see which map tile is under it.'],

    ['h2', '3. Directions are numbers'],
    ['code', `const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];   // 0 right, 1 down, 2 left, 3 up

const [dx, dy] = DIRS[b.dir];
const front = at(b.x + dx, b.y + dy);              // the tile this building faces`],
    ['p', 'Storing a direction as 0-3 makes turning easy: <code>dir = (dir + 1) % 4</code> turns clockwise, and <code>%</code> wraps 4 back round to 0. The table turns a direction into "how far to step in x and y". You\'ll find this trick in almost every grid game.'],

    ['h2', '4. give() and accept(): passing items along'],
    ['p', 'Machines and belts never reach into each other\'s insides. They follow a simple rule, like passing a parcel:'],
    ['code', `function give(b, item) {                 // "here, take this"
  const [dx, dy] = DIRS[b.dir];
  return accept(at(b.x + dx, b.y + dy), item, b.x, b.y);
}

function accept(t, item, fx, fy) {       // "will you take it?" true = yes
  if (t.kind === "belt") { if (t.item) return false; ... t.item = item; return true; }
  if (t.kind === "furnace") { if (ore and room) { t.inq.push(item); return true; } }
  ...
}`],
    ['p', 'The giver only removes the item from itself when <code>accept()</code> says yes. If the answer is no, it keeps the item and tries again next frame. That one rule is what makes a whole chain of belts and machines behave sensibly.'],
    ['p', 'Each building decides for itself what it accepts. A furnace takes ore but not plates; an assembler takes iron and copper plates; a belt takes anything as long as it\'s empty and you aren\'t pushing into its front. The hub takes everything. Adding a new machine means writing one new <code>accept</code> rule and one new <code>tick</code> rule.'],

    ['h2', '5. Buffers and back-pressure'],
    ['p', 'Machines have small storage spaces called <b>buffers</b>: a furnace holds up to 4 ore waiting to be smelted (<code>inq</code>) and 4 finished plates (<code>out</code>). A drill holds 2 ore.'],
    ['p', 'What happens when the hub end of a belt is blocked? The last belt can\'t hand its item over, so it keeps it. The belt behind it fills up, then the next... until the drill\'s buffer is full and it stops digging ("DRILL: BLOCKED"). This chain reaction is called <b>back-pressure</b>. It needs no special code: it falls out of the give/accept rule.'],

    ['h2', '6. Ratios and bottlenecks'],
    ['p', 'Here are the speeds of everything, per second:'],
    ['table', [
      ['Machine', 'Takes', 'Makes'],
      ['Drill', 'nothing', '0.75 ore'],
      ['Furnace', '1 ore', '1 plate (max)'],
      ['Assembler', '2 iron + 1 copper plate', '0.67 cogs (max)'],
      ['Belt', '', 'carries up to 3.75 items'],
    ]],
    ['p', 'A furnace fed by one drill only gets 0.75 ore a second, so it\'s idle a quarter of the time. An assembler at full speed eats 1.33 iron plates and 0.67 copper plates a second. That needs <b>2 iron drills</b> (1.5 ore) going into 2 furnaces (or 1 furnace being fed fast enough), and <b>1 copper drill</b> (0.75 ore) for copper.'],
    ['p', 'The slowest step in a chain decides how fast the whole chain goes: that\'s the <b>bottleneck</b>. Speeding up anything else does nothing. Finding it is the whole game in factory games, and in real factories and computer programs too. Look for the machine that\'s always waiting (FE 0, IN 0) or the drill that\'s always BLOCKED.'],
    ['tip', 'Open DEBUG while you play: <code>watch("cogs/min", ...)</code> shows your real output. The START menu shows cogs and plates per minute too. Change one thing, wait a minute, and see if the number went up. That\'s how engineers work!'],

    ['h2', '7. Saving a whole factory'],
    ['p', 'The factory might have hundreds of buildings, but saving it is short. Each building becomes four numbers: tool number, x, y and direction.'],
    ['code', `save("factory", { builds: [[0, 12, 8, 1], [1, 9, 8, 0], ...], inv, total, goal, progress });`],
    ['p', 'Loading does the reverse: <code>addBuilding()</code> for each entry. Items on belts and in machines aren\'t saved; they\'re rebuilt within seconds of loading anyway. Saving only what you can\'t easily rebuild keeps save data small and simple. The game saves when you press START and every 30 seconds.'],

    ['h2', 'Try this'],
    ['ul', [
      'Add a <b>splitter</b>: a belt-like building that sends items left and right alternately. (Hint: store which side is next, and use a different <code>give</code>.)',
      'Add a third ore and a new item made from it. You\'ll need a new ore patch, item sprite and recipe.',
      'Show a tiny bar over furnaces for how full their buffers are.',
      'Make drills on the edge of an ore patch slower, or let patches run out after 500 ore.',
      'Add a speed button that runs <code>tick()</code> 4 times per frame. Does anything break?',
    ]],
  ],
};
