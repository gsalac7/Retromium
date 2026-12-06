// Starwell cart code, part 2: the engine. Pictures, the saved game, areas,
// walking, cutscene scripts, the text box and the menus.

export const ENGINE = String.raw`
// =============================================================
//  PART 2: PICTURES FROM TEXT
//  PICS (above) are rows of characters. decodePics() turns each into
//  a list of numbers once, at the start, and drawPic() plots them.
// =============================================================
const ART = {};
function decodePics() {
  for (const name in PICS) {
    const rows = PICS[name], w = rows[0].length, h = rows.length, px = [];
    for (const r of rows) for (const ch of r) px.push(ch === "." ? 0 : parseInt(ch, 36));
    ART[name] = { w, h, px };
  }
}

// Draw a picture. look is its list of colors. Options (all optional):
//   flip: mirror it   flash: draw every pixel in one color (a hit flash)
//   cut: 0-1, how much has dissolved away   lie: lying down (turned 90 degrees)
//   lean: slant the top this many pixels (leaning forward or back)
//   from/to: only draw these rows   scale: draw each pixel as a square
function drawPic(name, x, y, look, o) {
  const a = ART[name];
  if (!a) return;
  o = o || {};
  const r0 = o.from || 0, r1 = o.to === undefined ? a.h : o.to, s = o.scale || 1;
  x = Math.round(x); y = Math.round(y);
  for (let j = r0; j < r1; j++) {
    const lean = o.lean ? Math.round(o.lean * (a.h - j) / a.h) : 0;
    for (let i = 0; i < a.w; i++) {
      const v = a.px[j * a.w + i];
      if (!v) continue;
      // dissolving: each pixel has its own "when do I vanish" number
      if (o.cut && ((i * 37 + j * 91) % 97) / 97 < o.cut) continue;
      const c = o.flash !== undefined ? o.flash : look[v - 1];
      const ii = o.flip ? a.w - 1 - i : i;
      if (o.lie) pset(x + (a.h - 1 - j), y + ii, c);
      else if (s > 1) rectfill(x + ii * s, y + (j - r0) * s, s, s, c);
      else pset(x + ii + lean, y + j - r0, c);
    }
  }
}

// Directions are numbers: 0 down, 1 up, 2 left, 3 right.
const DIRS = [[0, 1], [0, -1], [-1, 0], [1, 0]];
const BACK = [1, 0, 3, 2];
const SIDE = ["down", "up", "side", "side"];

// A walking person: body from walk + "_down/_up/_side", legs from legs_down / legs_side.
// step 0 is standing; 1 and 2 are the two walking frames.
function drawPerson(walk, look, x, y, dir, step, o) {
  o = o || {};
  const side = dir >= 2, body = walk + "_" + SIDE[dir];
  const bob = step ? 1 : 0;
  const legRow = side ? (step ? 2 : 0) : step * 2;
  drawPic(body, x, y - bob, look, { flip: dir === 2, flash: o.flash, cut: o.cut, to: 14 });
  drawPic(side ? "legs_side" : "legs_down", x, y + 14, look, { flip: dir === 2, flash: o.flash, cut: o.cut, from: legRow, to: legRow + 2 });
}

// A darker version of each of the 32 colors: for shadows and dark caves.
const DARKER = [0, 0, 1, 2, 3, 4, 0, 6, 7, 8, 26, 10, 11, 12, 30, 14, 15, 16,
                0, 18, 19, 20, 0, 22, 23, 24, 0, 26, 27, 28, 0, 30];
const shade = (x, y) => pset(x, y, DARKER[pget(x, y)]);
// A soft oval shadow under someone's feet.
function shadow(x, y, w) {
  for (let i = 1; i < w - 1; i++) shade(x + i, y);
  for (let i = 3; i < w - 3; i++) shade(x + i, y + 1);
}

// 4x4 ordered dithering: a pattern that mixes two colors without blending.
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const dith = (x, y, amount) => BAYER[(y & 3) * 4 + (x & 3)] < amount * 16;

// Text with a dark outline, so it reads on any background.
function printo(text, x, y, c, oc) {
  oc = oc === undefined ? 0 : oc;
  print(text, x - 1, y, oc); print(text, x + 1, y, oc);
  print(text, x, y - 1, oc); print(text, x, y + 1, oc);
  print(text, x, y, c);
}
const center = (text, y, c) => print(text, 80 - textw(text) / 2, y, c);

// A menu window: black edge, white line, deep blue inside.
function panel(x, y, w, h, bg) {
  rectfill(x, y, w, h, 0);
  rect(x + 1, y + 1, w - 2, h - 2, 4);
  rectfill(x + 2, y + 2, w - 4, h - 4, bg === undefined ? 18 : bg);
  pset(x + 1, y + 1, 0); pset(x + w - 2, y + 1, 0); pset(x + 1, y + h - 2, 0); pset(x + w - 2, y + h - 2, 0);
}
// A bar, like an HP bar: value out of most, w pixels wide.
function bar(x, y, w, value, most, c, back) {
  rectfill(x, y, w, 2, back === undefined ? 1 : back);
  const n = Math.max(0, Math.round(w * value / Math.max(1, most)));
  if (n) rectfill(x, y, n, 2, c);
}
// The little arrow that points at what you're choosing.
function pointer(x, y) {
  const b = (frame() >> 3) & 1;
  for (let i = 0; i < 3; i++) line(x + i + b, y + i, x + i + b, y + 6 - i, 12);
}

// =============================================================
//  PART 3: THE SAVED GAME
//  Everything that should survive a save is in G, and only in G.
//  save("game", G) writes it all; load("game") brings it back.
// =============================================================
let G = null;

function newGame() {
  G = {
    party: [], heroes: {}, items: { tonic: 3 }, gear: {}, gold: 30,
    flags: {}, area: "loft", x: 4, y: 3, dir: 0, time: 0, seen: {}, chapter: 1,
  };
  addHero("rook");
}
function addHero(id) {
  const h = HEROES[id];
  G.heroes[id] = { lv: 1, xp: 0, hp: 1, mp: 0, gear: { weapon: h.weapon, armor: "coat", charm: null } };
  const s = stats(id);
  G.heroes[id].hp = s.hp;
  G.heroes[id].mp = s.mp;
  if (!G.party.includes(id)) G.party.push(id);
}

// A hero's numbers right now: level growth plus everything they wear.
function stats(id) {
  const base = HEROES[id], me = G.heroes[id], s = { crit: 4, ward: [] };
  for (const k of ["hp", "mp", "atk", "def", "mag", "spd"]) s[k] = Math.floor(base[k] + base.grow[k] * (me.lv - 1));
  for (const slot of ["weapon", "armor", "charm"]) {
    const g = GEAR[me.gear[slot]];
    if (!g) continue;
    for (const k of ["hp", "mp", "atk", "def", "mag", "spd", "crit"]) if (g[k]) s[k] += g[k];
    if (g.ward) s.ward.push(g.ward);
  }
  return s;
}
const skillsOf = (id) => HEROES[id].learns.filter((l) => G.heroes[id].lv >= l[0]).map((l) => l[1]);
const flag = (k) => !!G.flags[k];
const setFlag = (k, v) => { G.flags[k] = v === undefined ? true : v; };
const give = (k, n) => { G.items[k] = (G.items[k] || 0) + (n || 1); };
const take = (k, n) => { G.items[k] = Math.max(0, (G.items[k] || 0) - (n || 1)); if (!G.items[k]) delete G.items[k]; };
const has = (k) => (G.items[k] || 0) > 0;
const giveGear = (k) => { G.gear[k] = (G.gear[k] || 0) + 1; };
function healAll() {
  for (const id of G.party) { const s = stats(id); G.heroes[id].hp = s.hp; G.heroes[id].mp = s.mp; }
}
function saveGame() {
  G.area = area.id; G.x = me.x; G.y = me.y; G.dir = me.dir;
  save("game", G);
}

// =============================================================
//  PART 4: AREAS
//  Each area is text, one character per 16x16 metatile (see TILES).
//  loadArea() writes it into the console's map with mset(). The map
//  only holds one area at a time, so there's no limit on areas.
// =============================================================
let area = null;          // the area you're in, from AREAS
let actors = [];          // everyone standing in it, party included
let me = null;            // the party leader: the one you move
let solid = [];           // one true/false per metatile
let things = [];          // chests, signs, lamps, rocks...
let camX = 0, camY = 0, camFocus = null;
let wildSteps = 20;       // steps until the next wild battle
let banner = null;        // the area's name, shown for a moment
let nowSong = -1;

function song(n) {
  if (n === nowSong) return;
  nowSong = n;
  music(n === undefined ? -1 : n);
}

// put one metatile (4 sprites) on the map
function put4(tx, ty, n, layer) {
  mset(tx * 2, ty * 2, n, layer); mset(tx * 2 + 1, ty * 2, n + 1, layer);
  mset(tx * 2, ty * 2 + 1, n + 16, layer); mset(tx * 2 + 1, ty * 2 + 1, n + 17, layer);
}
const tileAt = (x, y) => (area.map[y] || "")[x] || "#";

function loadArea(id, x, y, dir) {
  area = AREAS[id];
  area.id = id;
  area.h = area.map.length;
  area.w = area.map[0].length;
  for (let j = 0; j < 64; j++) for (let i = 0; i < 128; i++) { mset(i, j, 0); mset(i, j, 0, "top"); }
  solid = [];
  for (let ty = 0; ty < area.h; ty++) {
    // an object (a tree, a barrel) stands on whatever floor is to its left
    let under = area.floor || ".";
    for (let tx = 0; tx < area.w; tx++) {
      const ch = area.map[ty][tx], t = TILES[ch];
      if (!t) throw new Error("Area " + id + " row " + ty + ": no tile called '" + ch + "'");
      if (t.base) under = ch;
      put4(tx, ty, t.kind === "g" ? t.n : TILES[under].n);
      if (t.kind === "o" && t.n) put4(tx, ty, t.n, "top");
      solid.push(!!t.solid);
    }
  }
  theme(typeof area.theme === "function" ? area.theme() : area.theme);
  // people who belong here right now (when() lets the story move them around)
  actors = [];
  for (const p of area.people || []) {
    if (p.when && !p.when()) continue;
    actors.push(makeActor(Object.assign({}, p, { home: [p.x, p.y] })));
  }
  things = (area.things || []).filter((t) => !t.when || t.when()).map((t) => Object.assign({}, t, { px: t.x * 16, py: t.y * 16 }));
  things.sort((a, b) => (a.kind === "plate") - (b.kind === "plate"));   // plates last, so a stone on one is found first
  placeParty(x, y, dir);
  area.setup?.();
  G.area = id;
  if (area.song !== undefined) song(typeof area.song === "function" ? area.song() : area.song);
  if (area.name) banner = { text: area.name, t: 150 };
  wildSteps = 14 + rndi(14);
  camFocus = null;
  moveCamera(true);
}

function placeParty(x, y, dir) {
  actors = actors.filter((a) => !a.party);
  // followers line up behind the leader, if there's room
  const bx = x - DIRS[dir || 0][0], by = y - DIRS[dir || 0][1];
  const room = bx >= 0 && by >= 0 && bx < area.w && by < area.h && !solid[by * area.w + bx];
  G.party.forEach((id, i) => {
    const h = HEROES[id];
    const a = makeActor({ id, walk: h.walk, look: LOOK[h.look], x: i && room ? bx : x, y: i && room ? by : y, dir, party: true, ghost: i > 0, name: h.name });
    actors.push(a);
    if (i === 0) me = a;
  });
}
const followers = () => actors.filter((a) => a.party && a !== me);

// Palettes per area: a cave is the same tiles as the cliffs, recolored.
function theme(name) {
  const t = THEMES[name] || {};
  for (let p = 0; p < 8; p++) {
    const cols = t[p] || BASE_PALETTES[p];
    for (let i = 0; i < 4; i++) setpal(p, i, cols[i]);
  }
  area.water = (t[2] || BASE_PALETTES[2]).slice();
}

// =============================================================
//  PART 5: PEOPLE AND WALKING
//  The world is a grid. Moving means picking the next tile, claiming
//  it at once (so nobody else steps there), then sliding 16 pixels.
// =============================================================
function makeActor(o) {
  const a = Object.assign({ x: 0, y: 0, dir: 0, speed: 2, anim: 0, show: true, moving: false }, o);
  a.px = a.x * 16; a.py = a.y * 16;
  return a;
}
const actor = (id) => actors.find((a) => a.id === id);
const actorAt = (x, y) => actors.find((a) => a.show && !a.ghost && a.x === x && a.y === y);
const thingAt = (x, y) => things.find((t) => t.x === x && t.y === y && !t.gone);

function blocked(x, y, self) {
  if (x < 0 || y < 0 || x >= area.w || y >= area.h) return true;
  if (solid[y * area.w + x]) return true;
  if (things.some((t) => t.x === x && t.y === y && t.solid !== false && !(t.kind === "gate" && t.open()))) return true;
  const a = actorAt(x, y);
  return !!a && a !== self;
}

// Start sliding a to the tile (x, y). Followers use this too.
function slideTo(a, x, y, speed) {
  if (x !== a.x) a.dir = x < a.x ? 2 : 3;
  else if (y !== a.y) a.dir = y < a.y ? 1 : 0;
  a.x = x; a.y = y;
  if (speed) a.speed = speed;
  a.moving = true;
}
// The leader takes a step; each follower steps to where the one ahead just was.
function leaderStep(dir, speed) {
  let prevX = me.x, prevY = me.y;
  me.dir = dir;
  slideTo(me, me.x + DIRS[dir][0], me.y + DIRS[dir][1], speed);
  for (const f of followers()) {
    const fx = f.x, fy = f.y;
    if (fx !== prevX || fy !== prevY) slideTo(f, prevX, prevY, speed);
    prevX = fx; prevY = fy;
  }
}
function stepActor(a) {
  const tx = a.x * 16, ty = a.y * 16;
  if (a.px === tx && a.py === ty) { a.moving = false; return; }
  a.moving = true;
  a.anim++;
  a.px += clamp(tx - a.px, -a.speed, a.speed);
  a.py += clamp(ty - a.py, -a.speed, a.speed);
  if (a.px === tx && a.py === ty) { a.moving = false; a.arrived = true; }
}
// Which walking frame to show: 0 stand, 1 and 2 step.
function stepFrame(a) {
  if (!a.moving) return 0;
  const k = (a.anim >> 2) & 3;
  return a.dir >= 2 ? (k & 1 ? 0 : 1) : [1, 0, 2, 0][k];
}
// Turn to look at someone.
function lookAt(a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  a.dir = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 2 : 3) : (dy < 0 ? 1 : 0);
}

// Townsfolk with wander: true take a step now and then, near home.
function wander(a) {
  if (!a.wander || a.moving || rnd() > 0.012) return;
  const d = rndi(4), nx = a.x + DIRS[d][0], ny = a.y + DIRS[d][1];
  a.dir = d;
  if (Math.abs(nx - a.home[0]) + Math.abs(ny - a.home[1]) > 2 || blocked(nx, ny, a)) return;
  if (Math.abs(nx - me.x) + Math.abs(ny - me.y) < 1) return;
  slideTo(a, nx, ny, 1);
}

function playerControl() {
  if (me.moving) return;
  if (me.arrived) { me.arrived = false; if (arrive()) return; }
  if (btnp("start")) { sfx(SFX.open); openUI(mainMenu()); return; }
  if (btnp("a")) { interact(); return; }
  const dir = btn("down") ? 0 : btn("up") ? 1 : btn("left") ? 2 : btn("right") ? 3 : -1;
  if (dir < 0) return;
  me.dir = dir;
  const nx = me.x + DIRS[dir][0], ny = me.y + DIRS[dir][1];
  if (blocked(nx, ny, me)) { push(nx, ny, dir); return; }
  G.steps = (G.steps || 0) + 1;
  leaderStep(dir, btn("b") ? 4 : 2);
}

// Pushing a rock: it moves if the tile behind it is free.
function push(x, y, dir) {
  const r = thingAt(x, y);
  if (!r || r.kind !== "rock") return;
  r.push = (r.push || 0) + 1;
  if (r.push < 8) return;           // lean on it for a moment first
  r.push = 0;
  const nx = x + DIRS[dir][0], ny = y + DIRS[dir][1];
  if (blocked(nx, ny) || "~W#".includes(tileAt(nx, ny))) { sfx(SFX.bump); return; }
  r.x = nx; r.y = ny;
  sfx(SFX.push);
  shake(1, 4);
  area.pushed?.(r);
}

// Arriving on a tile: doors, story triggers, wild battles.
function arrive() {
  // story triggers come first, so one can stop you at a door
  for (const t of area.triggers || []) {
    if (me.x >= t.x && me.x < t.x + (t.w || 1) && me.y >= t.y && me.y < t.y + (t.h || 1) && (!t.when || t.when())) {
      run(t.run()); return true;
    }
  }
  const w = (area.warps || []).find((w) => w.x === me.x && w.y === me.y);
  if (w) { run(goTo(w.to, w.tx, w.ty, w.dir === undefined ? me.dir : w.dir)); return true; }
  const wild = area.wild;
  if (wild && !flag("nowild") && (wild.all || (TILES[tileAt(me.x, me.y)] || {}).wild)) {
    if (--wildSteps <= 0) {
      wildSteps = 14 + rndi(16);
      run(wildBattle(wild.groups[rndi(wild.groups.length)]));
      return true;
    }
  }
  return false;
}
function* wildBattle(group) {
  yield* battle(group, { bg: area.bg });
}

// Pressing A: talk to whoever is in front, or use the thing there.
function interact() {
  const dx = DIRS[me.dir][0], dy = DIRS[me.dir][1];
  let fx = me.x + dx, fy = me.y + dy;
  let who = actorAt(fx, fy);
  if (!who && tileAt(fx, fy) === "v") { fx += dx; fy += dy; who = actorAt(fx, fy); }   // talk across a counter
  if (who && who.talk) { run(talkTo(who)); return; }
  const t = thingAt(fx, fy);
  if (t) run(useThing(t));
}
function* talkTo(a) {
  const was = a.dir;
  if (!a.still) lookAt(a, me);
  if (typeof a.talk === "function") yield* a.talk(a);
  else yield* say(a.name, ...a.talk);
  if (a.wander) a.dir = was;
}
function* useThing(t) {
  if (t.kind === "chest") {
    if (flag(t.id)) return yield* say(null, "It's empty.");
    setFlag(t.id);
    sfx(SFX.chest);
    if (t.gear) { giveGear(t.gear); return yield* say(null, "Found " + GEAR[t.gear].name + "!", GEAR[t.gear].text + " (Wear it from the GEAR menu.)"); }
    if (t.gold) { G.gold += t.gold; return yield* say(null, "Found " + t.gold + " GOLD!"); }
    give(t.item, t.n || 1);
    return yield* say(null, "Found " + ITEMS[t.item].name + (t.n > 1 ? " x" + t.n : "") + "!");
  }
  if (t.kind === "sign") return yield* say(null, ...t.text);
  if (t.kind === "save") {
    sfx(SFX.save);
    healAll();
    yield* glow(t);
    saveGame();
    return yield* say(null, "The crystal hums. Your wounds close, and your story is SAVED.");
  }
  if (t.use) return yield* t.use(t);
}
function* glow(t) { t.glow = 30; yield* wait(30); }

// =============================================================
//  PART 6: SCRIPTS (cutscenes)
//  A script is a generator function: function* () { ... }. Each
//  "yield" means "wait one frame, then carry on from here". So a
//  script reads top to bottom like a play:
//     yield* say("maren", "Hello!");     // waits until the box closes
//     yield* walk("maren", "LLU");       // waits until she's there
//  Only one script runs at a time; while it runs, you can't move.
// =============================================================
let script = null;
function run(gen) { if (!script) script = gen; }
function stepScript() {
  const r = script.next();
  if (r.done) script = null;
}

function* wait(n) { for (let i = 0; i < n; i++) yield; }
function* say(who, ...pages) {
  for (const p of pages) { openBox(who, p); while (box.open) yield; }
}
function* ask(who, text, choices) {
  openBox(who, text, choices);
  while (box.open) yield;
  return box.answer;
}
// walk("maren", "LLUU"): one letter per tile. "player" or "me" is the leader.
function* walk(id, path, speed) {
  const a = id === "me" ? me : actor(id);
  for (const ch of path) {
    const d = "DULR".indexOf(ch);
    if (a === me) leaderStep(d, speed || 2);
    else { a.dir = d; slideTo(a, a.x + DIRS[d][0], a.y + DIRS[d][1], speed || 1); }
    while (a.moving || a.px !== a.x * 16 || a.py !== a.y * 16) yield;
  }
  if (a === me) me.arrived = false;
}
function* face(id, dir) { const a = id === "me" ? me : actor(id); a.dir = "DULR".indexOf(dir); yield; }
function* emote(id, text, n) {
  const a = id === "me" ? me : actor(id);
  a.emote = { text, t: n || 50 };
  if (text === "!") sfx(SFX.alert);
  yield* wait(n || 50);
}
let fadeLevel = 0, flashT = 0, curtain = null;
function* fadeOut() { while (fadeLevel < 16) { fadeLevel += 2; yield; } }
function* fadeIn() { while (fadeLevel > 0) { fadeLevel -= 2; yield; } }
function* flash(n) { flashT = n || 8; yield* wait(n || 8); }
function* goTo(id, x, y, dir) {
  sfx(SFX.door);
  yield* fadeOut();
  loadArea(id, x, y, dir);
  yield* fadeIn();
  if (area.enter) yield* area.enter();
}
function* pan(x, y) {   // slide the camera to look at tile (x, y)
  camFocus = { x: x * 16 + 8, y: y * 16 + 8 };
  for (let i = 0; i < 40; i++) yield;
}
function* panBack() { camFocus = null; for (let i = 0; i < 30; i++) yield; }
// A new friend joins: the person in the scene becomes a follower.
function* join(id) {
  const p = actor(id);
  const x = p ? p.x : me.x, y = p ? p.y : me.y;
  if (p) actors.splice(actors.indexOf(p), 1);
  addHero(id);
  const h = HEROES[id];
  actors.push(makeActor({ id, walk: h.walk, look: LOOK[h.look], x, y, dir: me.dir, party: true, ghost: true, name: h.name }));
  sfx(SFX.join);
  yield* say(null, h.name + " joined the party!");
}
// Black screen with lines of text: the prologue and chapter cards.
function* card(lines, n) {
  curtain = { lines, t: 0 };
  yield* fadeIn();
  for (let i = 0; i < (n || 200); i++) { curtain.t++; if (i > 30 && btnp("a")) break; yield; }
  yield* fadeOut();
  curtain = null;
}

// =============================================================
//  PART 7: THE TEXT BOX
//  Text appears a letter at a time. A shows the rest, then turns
//  the page. Long text is wrapped and split into pages by itself.
// =============================================================
const box = { open: false };
function wrapText(text, width) {
  const out = [];
  for (const para of String(text).split("\n")) {
    let line = "";
    for (const word of para.split(" ")) {
      if ((line + " " + word).trim().length > width) { out.push(line); line = word; }
      else line = (line + " " + word).trim();
    }
    out.push(line);
  }
  return out;
}
function openBox(who, text, choices) {
  const sp = SPEAKERS[who];
  box.open = true;
  box.name = sp ? sp.name : who || "";
  box.face = sp && sp.face;
  box.look = sp && FACES[sp.look];
  box.all = wrapText(text, box.face ? 29 : 36);   // every line; shown 4 at a time
  box.page = 0;
  box.choices = choices || null;
  showPage();
  box.pick = 0;
  box.answer = 0;
  box.wait = 4;
}
function showPage() {
  box.lines = box.all.slice(box.page * 4, box.page * 4 + 4);
  box.full = box.lines.join("").length;
  box.shown = 0;
}
const lastPage = () => (box.page + 1) * 4 >= box.all.length;
function updateBox() {
  if (box.wait > 0) { box.wait--; return; }
  if (box.shown < box.full) {
    box.shown = Math.min(box.full, box.shown + (btn("b") ? 4 : 1));
    if ((box.shown & 3) === 1 && box.name) sfx(SFX.talk);
    if (btnp("a")) box.shown = box.full;
    return;
  }
  if (!lastPage()) {   // more lines to come: A turns the page
    if (btnp("a") || (btn("b") && box.wait < -6)) { box.page++; showPage(); box.wait = 2; sfx(SFX.ok); }
    if (btn("b")) box.wait--;
    return;
  }
  if (box.choices) {
    if (btnp("up")) { box.pick = (box.pick + box.choices.length - 1) % box.choices.length; sfx(SFX.move); }
    if (btnp("down")) { box.pick = (box.pick + 1) % box.choices.length; sfx(SFX.move); }
  }
  if (btnp("a") || (btn("b") && !box.choices && box.wait < -6)) {
    box.answer = box.pick;
    box.open = false;
    sfx(SFX.ok);
  }
  if (btn("b")) box.wait--;
}
function drawBox() {
  const y = 100, tx = box.face ? 32 : 6;
  panel(0, y, 160, 44);
  if (box.face) {
    rectfill(4, y + 7, 26, 26, 0);
    drawPic("face_" + box.face, 5, y + 8, box.look || FACES.rook);
  }
  if (box.name) {
    const w = textw(box.name) + 8;
    panel(2, y - 9, w, 11, 22);
    print(box.name, 6, y - 6, 12);
  }
  let left = box.shown;
  box.lines.forEach((l, i) => {
    const part = l.slice(0, Math.max(0, left));
    left -= l.length;
    print(part, tx, y + 7 + i * 8, 5);
  });
  if (box.shown >= box.full && !box.choices && (frame() >> 4) & 1) {
    line(152, y + 37, 156, y + 37, 12); line(153, y + 38, 155, y + 38, 12); pset(154, y + 39, 12);
  }
  if (box.choices && box.shown >= box.full && lastPage()) {
    const n = box.choices.length, w = Math.max(...box.choices.map((c) => textw(c))) + 16;
    panel(156 - w, y - 4 - n * 9 - 6, w, n * 9 + 6);
    box.choices.forEach((c, i) => {
      print(c, 156 - w + 11, y - 4 - n * 9 + i * 9, i === box.pick ? 12 : 5);
      if (i === box.pick) pointer(156 - w + 4, y - 5 - n * 9 + i * 9);
    });
  }
}

// =============================================================
//  PART 8: MENUS
//  A menu screen is an object with update() and draw(). Screens
//  stack up: ITEMS opens on top of the main menu, a target picker
//  on top of ITEMS. B always goes back one.
// =============================================================
const stack = [];
const openUI = (s) => stack.push(s);
const closeUI = () => stack.pop();

// A list you move through with up and down. items() gives
// [{ label, right, dim }]. pick(i) runs on A.
function chooser(o) {
  return Object.assign({ sel: 0, top: 0, rows: 6, w: 80, title: "" }, o, {
    update() {
      const list = this.items();
      if (btnp("b")) { sfx(SFX.back); return this.back ? this.back() : closeUI(); }
      if (!list.length) return;
      if (btnp("up")) { this.sel = (this.sel + list.length - 1) % list.length; sfx(SFX.move); }
      if (btnp("down")) { this.sel = (this.sel + 1) % list.length; sfx(SFX.move); }
      if (this.sel >= list.length) this.sel = list.length - 1;
      if (this.sel < this.top) this.top = this.sel;
      if (this.sel >= this.top + this.rows) this.top = this.sel - this.rows + 1;
      if (btnp("a")) this.pick(this.sel, list[this.sel]);
    },
    draw() {
      const list = this.items(), h = this.rows * 9 + (this.title ? 16 : 8);
      panel(this.x, this.y, this.w, h);
      let y = this.y + 6;
      if (this.title) { print(this.title, this.x + 6, y, 3); y += 9; }
      if (!list.length) print(this.empty || "(NOTHING)", this.x + 10, y, 2);
      list.slice(this.top, this.top + this.rows).forEach((it, k) => {
        const i = k + this.top, yy = y + k * 9;
        print(it.label, this.x + 10, yy, it.dim ? 2 : i === this.sel ? 12 : 5);
        if (it.right !== undefined) print(String(it.right), this.x + this.w - 6 - textw(String(it.right)), yy, it.dim ? 2 : 3);
        if (i === this.sel && stack[stack.length - 1] === this) pointer(this.x + 4, yy - 1);
      });
      if (this.top > 0) print("+", this.x + this.w - 8, this.y + 3, 3);
      if (this.top + this.rows < list.length) print("+", this.x + this.w - 8, this.y + h - 8, 3);
      this.extra?.();
    },
  });
}
// A one-line note at the bottom ("SAVED."), gone when you press a button.
function note(text) {
  openUI({
    t: 0,
    update() { if (++this.t > 8 && (btnp("a") || btnp("b"))) closeUI(); },
    draw() { panel(4, 120, 152, 20); center(text, 127, 5); },
  });
}

// The party, with HP and MP, used by the main menu and pickers.
function drawPartyCard(x, y, id, active) {
  const h = G.heroes[id], s = stats(id);
  print(HEROES[id].name, x, y, active ? 12 : 5);
  print("LV " + h.lv, x + 36, y, 3);
  print("HP", x, y + 7, 3); print(h.hp + "/" + s.hp, x + 10, y + 7, h.hp ? 5 : 8);
  bar(x, y + 13, 40, h.hp, s.hp, 16);
  print("MP", x + 44, y + 7, 3); print(h.mp + "/" + s.mp, x + 54, y + 7, 21);
  bar(x + 44, y + 13, 24, h.mp, s.mp, 20);
}

function mainMenu() {
  const labels = ["ITEMS", "SKILLS", "GEAR", "PARTY", "JOURNAL", "SAVE"];
  return chooser({
    x: 104, y: 4, w: 54, rows: 6,
    items: () => labels.map((l) => ({ label: l })),
    pick(i) {
      sfx(SFX.ok);
      if (i === 0) openUI(itemsMenu());
      if (i === 1) openUI(pickHero("WHOSE SKILLS?", (id) => openUI(skillsMenu(id))));
      if (i === 2) openUI(pickHero("WHO?", (id) => openUI(gearMenu(id))));
      if (i === 3) openUI(partyScreen());
      if (i === 4) openUI(journal());
      if (i === 5) { saveGame(); sfx(SFX.save); note("SAVED. You can turn off safely."); }
    },
    extra() {
      panel(2, 4, 100, 18 + G.party.length * 22);
      G.party.forEach((id, i) => {
        drawPic("face_" + HEROES[id].face, 6, 9 + i * 22, FACES[HEROES[id].look], { to: 20 });
        drawPartyCard(32, 9 + i * 22, id);
      });
      panel(104, 66, 54, 30);
      print("GOLD", 110, 72, 3); print(String(G.gold), 152 - textw(String(G.gold)), 72, 12);
      const m = Math.floor(G.time / 3600), hh = Math.floor(m / 60);
      const clock = hh + ":" + String(m % 60).padStart(2, "0");
      print("TIME", 110, 82, 3); print(clock, 152 - textw(clock), 82, 5);
      panel(2, 124, 156, 18);
      print(area.name || "", 8, 130, 5);
    },
  });
}

function pickHero(title, then, filter) {
  return chooser({
    x: 30, y: 30, w: 100, rows: G.party.length, title,
    items: () => G.party.map((id) => {
      const h = G.heroes[id], s = stats(id);
      return { label: HEROES[id].name, right: "HP " + h.hp + "/" + s.hp, dim: filter && !filter(id) };
    }),
    pick(i) { if (filter && !filter(G.party[i])) return sfx(SFX.no); then(G.party[i]); },
  });
}

// Using items and skills outside battle.
function useOn(id, use, pow) {
  const h = G.heroes[id], s = stats(id);
  if (use === "heal") { if (!h.hp || h.hp >= s.hp) return false; h.hp = Math.min(s.hp, h.hp + pow); return true; }
  if (use === "mp") { if (!h.hp || h.mp >= s.mp) return false; h.mp = Math.min(s.mp, h.mp + pow); return true; }
  if (use === "revive") { if (h.hp) return false; h.hp = Math.max(1, Math.floor(s.hp * pow / 100)); return true; }
  if (use === "cure") return false;   // outside battle, nothing lasts long enough to cure
  return false;
}
function itemsMenu() {
  const keys = () => Object.keys(G.items).filter((k) => G.items[k] > 0);
  const m = chooser({
    x: 4, y: 4, w: 152, rows: 8, title: "ITEMS",
    items: () => keys().map((k) => ({ label: ITEMS[k].name, right: ITEMS[k].key ? "" : "x" + G.items[k], dim: ITEMS[k].key || ITEMS[k].battleOnly })),
    pick(i) {
      const k = keys()[i], it = ITEMS[k];
      if (it.key || it.battleOnly) return sfx(SFX.no);
      openUI(pickHero("USE " + it.name + " ON?", (id) => {
        if (!useOn(id, it.use, it.pow)) return sfx(SFX.no);
        take(k); sfx(SFX.heal);
        if (!has(k)) closeUI();
      }));
    },
    extra() {
      const k = keys()[this.sel];
      panel(4, 104, 152, 36);
      if (k) wrapText(ITEMS[k].text, 36).forEach((l, i) => print(l, 10, 110 + i * 8, 5));
    },
  });
  return m;
}
function skillsMenu(id) {
  const list = () => skillsOf(id);
  return chooser({
    x: 4, y: 4, w: 152, rows: 7, title: HEROES[id].name + "'S SKILLS",
    items: () => list().map((k) => ({ label: SKILLS[k].name, right: SKILLS[k].mp ? SKILLS[k].mp + " MP" : "", dim: !SKILLS[k].field })),
    pick(i) {
      const k = list()[i], sk = SKILLS[k], me2 = G.heroes[id];
      if (!sk.field) return sfx(SFX.no);
      openUI(pickHero(sk.name + " ON?", (to) => {
        if (me2.mp < sk.mp || !me2.hp) return sfx(SFX.no);
        const s = stats(id);
        const ok = sk.kind === "revive" ? useOn(to, "revive", sk.pow) : useOn(to, "heal", sk.pow + s.mag);
        if (!ok) return sfx(SFX.no);
        me2.mp -= sk.mp; sfx(SFX.heal);
      }));
    },
    extra() {
      const k = list()[this.sel];
      panel(4, 104, 152, 36);
      if (k) wrapText(SKILLS[k].text || "", 36).forEach((l, i) => print(l, 10, 110 + i * 8, 5));
    },
  });
}

function gearMenu(id) {
  const slots = ["weapon", "armor", "charm"];
  return chooser({
    x: 4, y: 4, w: 152, rows: 3, title: HEROES[id].name + "'S GEAR",
    items: () => slots.map((sl) => ({ label: sl.toUpperCase(), right: (GEAR[G.heroes[id].gear[sl]] || { name: "-" }).name })),
    pick(i) { openUI(gearPick(id, slots[i])); },
    extra() { drawStats(id, 8, 54); },
  });
}
function gearPick(id, slot) {
  const choices = () => [null].concat(Object.keys(G.gear).filter((k) => G.gear[k] > 0 && GEAR[k].slot === slot && (!GEAR[k].who || GEAR[k].who === id)));
  return chooser({
    x: 60, y: 30, w: 96, rows: 5, title: slot.toUpperCase(),
    items: () => choices().map((k) => ({ label: k ? GEAR[k].name : "(NONE)", right: k ? "x" + G.gear[k] : "" })),
    pick(i) {
      const k = choices()[i], h = G.heroes[id], old = h.gear[slot];
      if (old) giveGear(old);
      if (k) G.gear[k]--;
      h.gear[slot] = k;
      const s = stats(id); h.hp = Math.min(h.hp, s.hp); h.mp = Math.min(h.mp, s.mp);
      sfx(SFX.equip); closeUI();
    },
    extra() {
      const k = choices()[this.sel];
      panel(4, 112, 152, 28);
      if (k) wrapText(GEAR[k].text, 36).forEach((l, i) => print(l, 10, 118 + i * 8, 5));
    },
  });
}
function drawStats(id, x, y) {
  const s = stats(id);
  panel(x - 4, y - 4, 152, 46);
  [["ATK", s.atk], ["DEF", s.def], ["MAG", s.mag], ["SPD", s.spd]].forEach(([k, v], i) => {
    print(k, x + (i % 2) * 70, y + 4 + (i >> 1) * 10, 3);
    print(String(v), x + 24 + (i % 2) * 70, y + 4 + (i >> 1) * 10, 5);
  });
  if (s.ward.length) print("WARDS: " + s.ward.join(", ").toUpperCase(), x, y + 26, 21);
}

function partyScreen() {
  return {
    i: 0,
    update() {
      if (btnp("b")) { sfx(SFX.back); closeUI(); }
      if (btnp("right")) { this.i = (this.i + 1) % G.party.length; sfx(SFX.move); }
      if (btnp("left")) { this.i = (this.i + G.party.length - 1) % G.party.length; sfx(SFX.move); }
    },
    draw() {
      const id = G.party[this.i], H2 = HEROES[id], h = G.heroes[id], s = stats(id);
      panel(0, 0, 160, 144);
      rectfill(6, 6, 26, 26, 0);
      drawPic("face_" + H2.face, 7, 7, FACES[H2.look]);
      print(H2.name, 38, 8, 12); print(H2.job, 38, 16, 3);
      print("LV " + h.lv, 120, 8, 5);
      print("NEXT " + (xpFor(h.lv) - h.xp), 104, 16, 3);
      print("HP " + h.hp + "/" + s.hp, 38, 26, 5); print("MP " + h.mp + "/" + s.mp, 96, 26, 21);
      drawStats(id, 10, 44);
      print("SKILLS", 8, 92, 3);
      skillsOf(id).forEach((k, j) => print(SKILLS[k].name, 8 + (j % 2) * 72, 101 + (j >> 1) * 8, 5));
      wrapText(H2.about, 37).slice(0, 2).forEach((l, j) => print(l, 6, 124 + j * 8, 2));
      if (G.party.length > 1) print("{DPAD}", 140, 92, 3);
    },
  };
}

function journal() {
  return {
    update() { if (btnp("b") || btnp("a")) { sfx(SFX.back); closeUI(); } },
    draw() {
      panel(0, 0, 160, 144);
      print("JOURNAL  CHAPTER " + G.chapter, 6, 6, 12);
      print("NOW", 6, 18, 3);
      wrapText(goal(), 36).forEach((l, i) => print(l, 6, 27 + i * 8, 5));
      print("FAVORS", 6, 64, 3);
      QUESTS.forEach((q, i) => {
        const st = q.done() ? "DONE" : q.open() ? "OPEN" : "";
        print(st ? q.name : "?????", 6, 73 + i * 8, st === "DONE" ? 16 : st ? 5 : 2);
        if (st) print(st, 154 - textw(st), 73 + i * 8, st === "DONE" ? 16 : 12);
      });
      print("FOES SEEN " + Object.keys(G.seen).length + "/" + Object.keys(FOES).length, 6, 132, 3);
    },
  };
}

function shop(name, stock) {
  return chooser({
    x: 4, y: 20, w: 152, rows: 6, title: name,
    items: () => stock.map((k) => {
      const it = ITEMS[k] || GEAR[k];
      const own = ITEMS[k] ? G.items[k] || 0 : G.gear[k] || 0;
      return { label: it.name + (own ? " (" + own + ")" : ""), right: it.price, dim: it.price > G.gold };
    }),
    pick(i) {
      const k = stock[i], it = ITEMS[k] || GEAR[k];
      if (it.price > G.gold) return sfx(SFX.no);
      G.gold -= it.price;
      if (ITEMS[k]) give(k); else giveGear(k);
      sfx(SFX.buy);
    },
    extra() {
      panel(4, 2, 152, 18);
      print("GOLD " + G.gold, 10, 8, 12);
      print("{B} LEAVE", 150 - textw("{B} LEAVE"), 8, 3);
      const k = stock[this.sel], it = ITEMS[k] || GEAR[k];
      panel(4, 108, 152, 34);
      if (!it) return;
      wrapText(it.text, 36).forEach((l, i) => print(l, 10, 114 + i * 8, 5));
      if (GEAR[k] && GEAR[k].who) print("FOR " + HEROES[GEAR[k].who].name + " ONLY", 10, 132, 3);
    },
  });
}
function* shopping(name, stock) {
  openUI(shop(name, stock));
  while (stack.length) yield;
}
`;
