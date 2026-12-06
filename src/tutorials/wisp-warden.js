// =====================================================================
//  Demo game: WISP WARDEN (survive-the-night action / "bullet heaven")
// =====================================================================

import { makeCart, sprites, bigSprite, sfxList, pattern, song, seq, rep } from './util.js';

const CODE = `// =============================================
//  WISP WARDEN: survive the night
// =============================================
// Move with the arrows. That's it: your weapons fire on their own!
// Foes drop glowing seeds. Collect them to level up, then pick
// an upgrade with UP/DOWN and Z. Survive until dawn (5:00).
// START pauses and shows your gear.
//
// Big ideas in this cart:
//  * Hundreds of objects: lists you add to and filter every frame
//  * A SPATIAL GRID so "who is near me?" stays fast
//  * Weapons as DATA: one table of numbers per level
//  * Difficulty that ramps up over TIME
//  * The upgrade loop: seeds -> XP -> level -> choice -> stronger

const DAWN = 300 * 60;    // frames until dawn: 5 minutes at 60 frames a second
const MAX_FOES = 150;     // more than this at once and we stop spawning
const CELL = 16;          // size of one square in the spatial grid

// ---------- foes ----------
// hp: health, speed: pixels per frame, dmg: damage on touch,
// r: radius for collisions, xp: seed value, spr/pal: how it looks
const FOES = {
  bat:     { hp: 4,   speed: 0.7,  dmg: 1, r: 3, xp: 1,  spr: 5, pal: 2, flaps: true },
  shade:   { hp: 10,  speed: 0.45, dmg: 2, r: 4, xp: 2,  spr: 7, pal: 3 },
  spitter: { hp: 14,  speed: 0.3,  dmg: 1, r: 4, xp: 3,  spr: 8, pal: 4, shoots: true },
  brute:   { hp: 60,  speed: 0.3,  dmg: 3, r: 7, xp: 8,  spr: 9, pal: 3, big: true },
  elite:   { hp: 200, speed: 0.4,  dmg: 3, r: 7, xp: 20, spr: 9, pal: 5, big: true, chest: true },
};

// ---------- weapons: everything about them is in these tables ----------
// lv[0] is level 1, lv[4] is level 5. desc[n] describes the step to level n+1.
const WEAPONS = {
  bolt: { name: "WISP BOLT", icon: 19,
    desc: ["Shoots the nearest foe", "+1 bolt", "+50% damage", "+1 bolt, pierces 2", "Faster, +1 bolt"],
    lv: [{ cd: 36, dmg: 6, n: 1, pierce: 1 }, { cd: 36, dmg: 6, n: 2, pierce: 1 }, { cd: 36, dmg: 9, n: 2, pierce: 1 },
         { cd: 36, dmg: 9, n: 3, pierce: 2 }, { cd: 26, dmg: 10, n: 4, pierce: 2 }] },
  moths: { name: "MOTH RING", icon: 17,
    desc: ["Moths circle around you", "+1 moth", "+1 moth, more damage", "+1 moth, wider circle", "+1 moth, faster"],
    lv: [{ n: 1, r: 22, dmg: 4, spin: 0.05 }, { n: 2, r: 22, dmg: 4, spin: 0.05 }, { n: 3, r: 22, dmg: 6, spin: 0.05 },
         { n: 4, r: 28, dmg: 6, spin: 0.06 }, { n: 5, r: 28, dmg: 8, spin: 0.08 }] },
  aura: { name: "LANTERN GLOW", icon: 20,
    desc: ["Burns foes close to you", "Bigger glow", "More damage", "Bigger glow", "Bigger, hotter, faster"],
    lv: [{ r: 18, dmg: 3, cd: 30 }, { r: 24, dmg: 3, cd: 30 }, { r: 24, dmg: 5, cd: 30 },
         { r: 30, dmg: 5, cd: 30 }, { r: 34, dmg: 7, cd: 24 }] },
  thorns: { name: "THORN BURST", icon: 21,
    desc: ["Thorns burst out all around", "+4 thorns", "More damage", "+4 thorns", "Faster, more damage"],
    lv: [{ cd: 100, n: 8, dmg: 7 }, { cd: 100, n: 12, dmg: 7 }, { cd: 100, n: 12, dmg: 11 },
         { cd: 100, n: 16, dmg: 11 }, { cd: 70, n: 16, dmg: 15 }] },
  stars: { name: "FALLING STAR", icon: 22,
    desc: ["Stars strike random foes", "+1 star", "Bigger blasts", "+1 star", "+2 stars, more damage"],
    lv: [{ cd: 120, n: 1, r: 12, dmg: 20 }, { cd: 120, n: 2, r: 12, dmg: 20 }, { cd: 120, n: 2, r: 16, dmg: 24 },
         { cd: 120, n: 3, r: 16, dmg: 24 }, { cd: 100, n: 5, r: 18, dmg: 32 }] },
};
// passives change your stats instead of attacking (5 levels each)
const PASSIVES = {
  boots:  { name: "SWIFT BOOTS", icon: 23, desc: "+10% move speed" },
  heart:  { name: "OAK HEART",   icon: 12, desc: "+2 max HP, heal 2" },
  magnet: { name: "MOON MAGNET", icon: 13, desc: "Pull seeds from further" },
  sand:   { name: "HOURGLASS",   icon: 27, desc: "Weapons recharge 8% faster" },
  might:  { name: "WILD MIGHT",  icon: 28, desc: "+15% damage" },
};

let state, timer, menuSel, best, bestKills, newBest;
let p, foes, bolts, orbs, gems, items, strikes, parts, grid, banner;
let clock, kills, level, xp, xpNeed, pendingLevels, choices, spawnAcc;
let owned, passive, cool, mothAngle, auraFlash, shake, sndCool, nextId;

function init() {
  best = load("best", 0);        // the longest night survived, in frames
  bestKills = load("kills", 0);
  state = "title";
  timer = 0;
  parts = [];
  shake = 0;
}

function newGame() {
  p = { x: 0, y: 0, hp: 10, maxHp: 10, inv: 0, face: 1, walk: 0, moving: false };
  foes = []; bolts = []; orbs = []; gems = []; items = []; strikes = []; parts = [];
  clock = 0; kills = 0; level = 1; xp = 0; xpNeed = 4; pendingLevels = 0; spawnAcc = 0;
  owned = { bolt: 1 };   // weapon -> level. Everyone starts with a wisp bolt.
  passive = {};          // passive -> level
  cool = {};             // weapon -> frames until it fires again
  mothAngle = 0; auraFlash = 0; sndCool = 0; nextId = 0; newBest = false;
  banner = { text: "SURVIVE UNTIL DAWN", t: 150 };
  state = "play";
  music(0);
}

// ---------- stats: base values changed by passives ----------
const wlv = (k) => WEAPONS[k].lv[owned[k] - 1];   // this weapon's numbers right now
const plv = (k) => passive[k] || 0;
const moveSpeed = () => 1 + 0.1 * plv("boots");
const might = () => 1 + 0.15 * plv("might");
const haste = () => 1 - 0.08 * plv("sand");
const reach = () => 20 + 10 * plv("magnet");
const secs = () => clock / 60;
const dist2 = (a) => (a.x - p.x) ** 2 + (a.y - p.y) ** 2;

// =============================================
//  UPDATE
// =============================================
function update() {
  timer++;
  if (state === "title") {
    if (btnp("a") || btnp("start")) { newGame(); sfx(0); }
    return;
  }
  if (state === "levelup") return updateLevelUp();
  if (state === "paused") { if (btnp("start")) state = "play"; return; }
  if (state === "over" || state === "dawn") {
    updateParts();
    if (timer > 90 && (btnp("a") || btnp("start"))) { state = "title"; timer = 0; }
    return;
  }

  // ----- playing -----
  if (btnp("start")) { state = "paused"; return; }
  clock++;
  movePlayer();
  spawnFoes();
  buildGrid();
  moveFoes();
  fireWeapons();
  moveShots();
  foes = foes.filter((f) => f.hp > 0);   // remove the defeated
  collect();
  updateParts();
  if (sndCool > 0) sndCool--;
  if (shake > 0) shake--;
  if (auraFlash > 0) auraFlash--;
  if (banner.t > 0) banner.t--;
  watch("foes", foes.length);
  watch("shots", bolts.length + orbs.length);

  if (p.hp <= 0) gameOver();
  else if (clock >= DAWN) reachDawn();
  else if (pendingLevels > 0) openLevelUp();
}

function movePlayer() {
  let dx = 0, dy = 0;
  if (btn("left")) dx--;
  if (btn("right")) dx++;
  if (btn("up")) dy--;
  if (btn("down")) dy++;
  p.moving = dx !== 0 || dy !== 0;
  if (p.moving) {
    const len = sqrt(dx * dx + dy * dy);   // divide by the length so diagonals aren't faster
    p.x += dx / len * moveSpeed();
    p.y += dy / len * moveSpeed();
    if (dx) p.face = dx;
    p.walk++;
  }
  if (p.inv > 0) p.inv--;
}

// ---------- spawning: the night gets harder over time ----------
function spawnFoes() {
  const s = secs();
  // foes per second grows from 0.5 at the start to about 10 at the end
  spawnAcc += (0.5 + s / 30) / 60;
  while (spawnAcc >= 1) {
    spawnAcc--;
    if (foes.length < MAX_FOES) spawn(pickFoe(s));
  }
  // every minute: a swarm of bats closes in from all sides, with an elite
  if (clock % 3600 === 0) {
    const n = 12 + flr(s / 60) * 4;
    for (let i = 0; i < n; i++) {
      const a = i / n * PI * 2;
      spawn("bat", p.x + cos(a) * 100, p.y + sin(a) * 100);
    }
    spawn("elite");
    banner = { text: "A SWARM GATHERS!", t: 120 };
    sfx(11);
  }
  if (clock === 30 * 60) banner = { text: "SHADES DRIFT IN...", t: 120 };
  if (clock === 90 * 60) banner = { text: "SPITTERS TAKE ROOT", t: 120 };
  if (clock === 120 * 60) banner = { text: "BRUTES AWAKEN", t: 120 };
  if (clock === 270 * 60) banner = { text: "DAWN IS NEAR. HOLD ON!", t: 150 };
}

// Which kind of foe? New kinds unlock as time passes.
function pickFoe(s) {
  const r = rnd(1);
  if (s >= 120 && r < 0.08) return "brute";
  if (s >= 90 && r < 0.22) return "spitter";
  if (s >= 30 && r < 0.5) return "shade";
  return "bat";
}

function spawn(kind, x, y) {
  const f = FOES[kind];
  if (x === undefined) {
    // somewhere on a ring just outside the screen
    const a = rnd(PI * 2), d = 110 + rnd(20);
    x = p.x + cos(a) * d;
    y = p.y + sin(a) * d;
  }
  const hp = flr(f.hp * (1 + secs() / 150));   // foes get tougher as the night goes on
  foes.push({ ...f, id: nextId++, kind, x, y, hp, kx: 0, ky: 0, flash: 0, cd: 60 + rndi(90), mothCd: 0 });
}

// ---------- the spatial grid ----------
// Checking every bolt against every foe would be bolts x foes checks.
// Instead we sort foes into 16x16 squares, and only look in nearby squares.
function buildGrid() {
  grid = new Map();
  for (const f of foes) {
    const k = flr(f.x / CELL) + "," + flr(f.y / CELL);
    if (!grid.has(k)) grid.set(k, []);
    grid.get(k).push(f);
  }
}

// Call fn(foe) for every living foe touching the circle (x, y, r).
function near(x, y, r, fn) {
  const x0 = flr((x - r - 8) / CELL), x1 = flr((x + r + 8) / CELL);
  const y0 = flr((y - r - 8) / CELL), y1 = flr((y + r + 8) / CELL);
  for (let cy = y0; cy <= y1; cy++) {
    for (let cx = x0; cx <= x1; cx++) {
      const list = grid.get(cx + "," + cy);
      if (!list) continue;
      for (const f of list) {
        if (f.hp > 0 && (f.x - x) ** 2 + (f.y - y) ** 2 < (r + f.r) ** 2) fn(f);
      }
    }
  }
}

function moveFoes() {
  for (const f of foes) {
    const dx = p.x - f.x, dy = p.y - f.y, d = sqrt(dx * dx + dy * dy) || 1;
    // left far behind? bring it back around somewhere near the player
    if (d > 200) {
      const a = rnd(PI * 2);
      f.x = p.x + cos(a) * 120;
      f.y = p.y + sin(a) * 120;
      continue;
    }
    // walk toward the player, plus any knockback from being hit
    f.x += dx / d * f.speed + f.kx;
    f.y += dy / d * f.speed + f.ky;
    f.kx *= 0.8;
    f.ky *= 0.8;
    if (f.flash > 0) f.flash--;
    if (f.mothCd > 0) f.mothCd--;
    // don't all pile onto one spot: push apart from neighbours in the same grid square
    const list = grid.get(flr(f.x / CELL) + "," + flr(f.y / CELL));
    if (list) {
      for (const o of list) {
        if (o === f) continue;
        const ox = f.x - o.x, oy = f.y - o.y, dd = ox * ox + oy * oy, gap = f.r + o.r;
        if (dd < gap * gap && dd > 0.01) {
          const push = 0.4 / sqrt(dd);
          f.x += ox * push;
          f.y += oy * push;
        }
      }
    }
    // touching the player hurts
    if (d < f.r + 3 && p.inv === 0) hurtPlayer(f.dmg);
    // spitters lob slow seeds at you
    if (f.shoots && --f.cd <= 0 && d < 110) {
      f.cd = 150;
      orbs.push({ x: f.x, y: f.y, vx: dx / d * 0.9, vy: dy / d * 0.9, life: 240 });
    }
  }
}

function hurtPlayer(n) {
  p.hp -= n;
  p.inv = 45;           // a moment of invincibility, so one hit isn't three
  shake = 8;
  sfx(3);
  burst(p.x, p.y, 8, 8);
}

// ---------- weapons ----------
function fireWeapons() {
  for (const k in owned) {
    if (k === "moths") continue;           // moths never stop spinning
    cool[k] = (cool[k] || 0) - 1;
    if (cool[k] > 0) continue;
    const w = wlv(k);
    cool[k] = flr(w.cd * haste());
    if (k === "bolt") fireBolts(w);
    if (k === "aura") { near(p.x, p.y, w.r, (f) => hit(f, w.dmg)); auraFlash = 6; }
    if (k === "thorns") fireThorns(w);
    if (k === "stars") dropStars(w);
  }
  if (owned.moths) spinMoths(wlv("moths"));
}

function fireBolts(w) {
  // the closest foes on screen, nearest first
  const targets = foes.filter((f) => f.hp > 0 && abs(f.x - p.x) < 84 && abs(f.y - p.y) < 76)
    .sort((a, b) => dist2(a) - dist2(b))
    .slice(0, w.n);
  if (!targets.length) { cool.bolt = 10; return; }   // nobody around: check again soon
  for (const t of targets) {
    const a = atan2(t.y - p.y, t.x - p.x);
    bolts.push({ x: p.x, y: p.y, vx: cos(a) * 3, vy: sin(a) * 3, dmg: w.dmg, pierce: w.pierce, life: 50, kind: "bolt", hit: [] });
  }
  if (sndCool === 0) { sfx(1); sndCool = 3; }
}

function fireThorns(w) {
  for (let i = 0; i < w.n; i++) {
    const a = i / w.n * PI * 2 + clock * 0.01;
    bolts.push({ x: p.x, y: p.y, vx: cos(a) * 2.2, vy: sin(a) * 2.2, dmg: w.dmg, pierce: 1, life: 45, kind: "thorn", hit: [] });
  }
}

function dropStars(w) {
  const onScreen = foes.filter((f) => f.hp > 0 && abs(f.x - p.x) < 80 && abs(f.y - p.y) < 72);
  for (let i = 0; i < w.n && onScreen.length; i++) {
    const t = onScreen.splice(rndi(onScreen.length), 1)[0];
    strikes.push({ x: t.x, y: t.y, r: w.r, dmg: w.dmg, t: 16 });   // lands in 16 frames
  }
}

function spinMoths(w) {
  mothAngle += w.spin;
  for (let i = 0; i < w.n; i++) {
    const a = mothAngle + i / w.n * PI * 2;
    const mx = p.x + cos(a) * w.r, my = p.y + sin(a) * w.r;
    // each foe can only be hit by moths every 20 frames
    near(mx, my, 4, (f) => { if (f.mothCd === 0) { f.mothCd = 20; hit(f, w.dmg, mx, my); } });
  }
}

// Damage a foe, knocking it away from (sx, sy).
function hit(f, dmg, sx = p.x, sy = p.y) {
  if (f.hp <= 0) return;
  f.hp -= dmg * might();
  f.flash = 4;
  const dx = f.x - sx, dy = f.y - sy, d = sqrt(dx * dx + dy * dy) || 1;
  const kb = f.big ? 0.4 : 1.2;
  f.kx += dx / d * kb;
  f.ky += dy / d * kb;
  if (f.hp <= 0) defeat(f);
}

function defeat(f) {
  kills++;
  burst(f.x, f.y, f.big ? 14 : 5, f.big ? 24 : 23);
  gems.push({ x: f.x, y: f.y, v: f.xp, pull: false });
  if (f.chest) items.push({ x: f.x, y: f.y, kind: "chest" });
  else if (rnd(1) < 0.008) items.push({ x: f.x, y: f.y, kind: rnd(1) < 0.6 ? "heart" : "magnet" });
  if (sndCool === 0) { sfx(2); sndCool = 4; }
}

function moveShots() {
  for (const b of bolts) {
    b.x += b.vx;
    b.y += b.vy;
    b.life--;
    near(b.x, b.y, 2, (f) => {
      // pierce = how many foes it can go through. hit[] stops it hitting one foe twice.
      if (b.pierce > 0 && !b.hit.includes(f.id)) {
        b.hit.push(f.id);
        b.pierce--;
        hit(f, b.dmg, b.x - b.vx * 4, b.y - b.vy * 4);
      }
    });
  }
  bolts = bolts.filter((b) => b.life > 0 && b.pierce > 0);

  for (const s of strikes) {
    if (--s.t > 0) continue;
    near(s.x, s.y, s.r, (f) => hit(f, s.dmg, s.x, s.y));
    burst(s.x, s.y, 12, 12);
    shake = max(shake, 3);
    sfx(4);
  }
  strikes = strikes.filter((s) => s.t > 0);

  for (const o of orbs) {
    o.x += o.vx;
    o.y += o.vy;
    o.life--;
    if (p.inv === 0 && dist2(o) < 16) { hurtPlayer(1); o.life = 0; }
  }
  orbs = orbs.filter((o) => o.life > 0);
}

// ---------- seeds (XP) and pickups ----------
function collect() {
  const r = reach();
  for (const g of gems) {
    const dx = p.x - g.x, dy = p.y - g.y, d = sqrt(dx * dx + dy * dy);
    if (d < 5) { g.taken = true; gainXp(g.v); continue; }
    if (d < r) g.pull = true;              // once it starts flying to you, it keeps going
    if (g.pull) { g.x += dx / d * 2.5; g.y += dy / d * 2.5; }
  }
  gems = gems.filter((g) => !g.taken);
  // too many seeds lying around? fold the oldest into one (keeps things fast)
  if (gems.length > 250) {
    const old = gems.splice(0, gems.length - 249);
    gems.push({ x: old[0].x, y: old[0].y, v: old.reduce((sum, g) => sum + g.v, 0), pull: false });
  }

  for (const it of items) {
    if (dist2(it) > 64) continue;
    it.taken = true;
    if (it.kind === "heart") { p.hp = min(p.maxHp, p.hp + 4); sfx(8); }
    if (it.kind === "magnet") { for (const g of gems) g.pull = true; sfx(8); }
    if (it.kind === "chest") { pendingLevels++; banner = { text: "TREASURE! A FREE UPGRADE", t: 90 }; }
  }
  items = items.filter((it) => !it.taken);
}

function gainXp(v) {
  xp += v;
  while (xp >= xpNeed) {
    xp -= xpNeed;
    level++;
    xpNeed = 4 + (level - 1) * 5;   // each level needs a bit more
    pendingLevels++;
  }
  if (sndCool === 0) { sfx(5); sndCool = 2; }
}

// ---------- levelling up: pick 1 of 3 ----------
function openLevelUp() {
  choices = makeChoices();
  menuSel = 0;
  timer = 0;
  state = "levelup";
  sfx(6);
}

function makeChoices() {
  // everything that can still be improved goes in a pool...
  const pool = [];
  for (const k in WEAPONS) if ((owned[k] || 0) < 5) pool.push({ type: "weapon", k });
  for (const k in PASSIVES) if (plv(k) < 5) pool.push({ type: "passive", k });
  // ...and we draw 3 different ones at random
  const out = [];
  while (out.length < 3 && pool.length) out.push(pool.splice(rndi(pool.length), 1)[0]);
  while (out.length < 3) out.push({ type: "heal" });   // everything maxed out
  return out;
}

function describe(c) {
  if (c.type === "heal") return { name: "LANTERN OIL", tag: "", text: "Heal 4 HP", icon: 12 };
  if (c.type === "weapon") {
    const n = owned[c.k] || 0, w = WEAPONS[c.k];
    return { name: w.name, tag: n ? "LV " + (n + 1) : "NEW!", text: w.desc[n], icon: w.icon };
  }
  const n = plv(c.k), q = PASSIVES[c.k];
  return { name: q.name, tag: n ? "LV " + (n + 1) : "NEW!", text: q.desc, icon: q.icon };
}

function updateLevelUp() {
  if (btnp("up")) { menuSel = (menuSel + 2) % 3; sfx(7); }
  if (btnp("down")) { menuSel = (menuSel + 1) % 3; sfx(7); }
  // a short wait first, so a Z held down during the fight doesn't pick by accident
  if (timer > 20 && btnp("a")) {
    const c = choices[menuSel];
    if (c.type === "weapon") { owned[c.k] = (owned[c.k] || 0) + 1; cool[c.k] = 0; }
    if (c.type === "passive") {
      passive[c.k] = plv(c.k) + 1;
      if (c.k === "heart") { p.maxHp += 2; p.hp = min(p.maxHp, p.hp + 2); }
    }
    if (c.type === "heal") p.hp = min(p.maxHp, p.hp + 4);
    pendingLevels--;
    state = "play";
    sfx(8);
  }
}

// ---------- the end of the night ----------
function gameOver() {
  state = "over";
  timer = 0;
  music();
  sfx(9);
  burst(p.x, p.y, 30, 12);
  saveRecords();
}

function reachDawn() {
  state = "dawn";
  timer = 0;
  music();
  sfx(10);
  for (const f of foes) burst(f.x, f.y, 3, 13);   // the light melts every foe away
  foes = []; orbs = []; bolts = [];
  saveRecords();
}

function saveRecords() {
  if (clock > best) { best = clock; save("best", best); newBest = true; }
  if (kills > bestKills) { bestKills = kills; save("kills", kills); }
}

// ---------- particles ----------
function burst(x, y, n, c) {
  for (let i = 0; i < n; i++) {
    const a = rnd(PI * 2), s = rnd(1.6);
    parts.push({ x, y, vx: cos(a) * s, vy: sin(a) * s, life: 10 + rndi(15), c });
  }
  if (parts.length > 300) parts.splice(0, parts.length - 300);
}

function updateParts() {
  for (const q of parts) { q.x += q.vx; q.y += q.vy; q.vx *= 0.92; q.vy *= 0.92; q.life--; }
  parts = parts.filter((q) => q.life > 0);
}

// =============================================
//  DRAW
// =============================================
const mmss = (frames) => {
  const s = flr(frames / 60);
  return flr(s / 60) + ":" + (s % 60 < 10 ? "0" : "") + (s % 60);
};
const center = (text, y, c, scale = 1) => print(text, 80 - flr(textw(text, scale) / 2), y, c, scale);

function draw() {
  if (state === "title") return drawTitle();
  const sx = shake > 0 ? rndi(3) - 1 : 0, sy = shake > 0 ? rndi(3) - 1 : 0;
  const cx = flr(p.x) - 80 + sx, cy = flr(p.y) - 72 + sy;
  camera(cx, cy);
  drawGround(cx, cy);
  drawWorld();
  camera(0, 0);
  drawHud();
  if (state === "levelup") drawLevelUp();
  if (state === "paused") drawPause();
  if (state === "over") drawEnd("THE NIGHT TOOK YOU", 8);
  if (state === "dawn") drawEnd("DAWN BREAKS!", 12);
}

// The ground goes on forever, so we don't store it: each 16x16 square
// "rolls a dice" from its own coordinates to decide whether it has a tuft.
function drawGround(cx, cy) {
  cls(state === "dawn" ? 15 : 14);
  for (let gy = flr(cy / 16); gy <= flr((cy + 144) / 16); gy++) {
    for (let gx = flr(cx / 16); gx <= flr((cx + 160) / 16); gx++) {
      const h = ((gx * 73856093) ^ (gy * 19349663)) & 255;   // the same square always gets the same number
      if (h > 60) continue;
      const x = gx * 16 + (h % 12), y = gy * 16 + (h >> 4);
      if (h < 6) { pset(x, y, 24); pset(x + 1, y - 1, 25); }  // a flower
      else { pset(x, y, 15); pset(x + 2, y - 1, 15); pset(x + 1, y, 16); }
    }
  }
}

function drawWorld() {
  // lantern glow ring
  if (owned.aura) {
    const r = wlv("aura").r;
    circ(p.x, p.y, r, auraFlash ? 12 : 10);
    if (auraFlash) circ(p.x, p.y, r - 2, 11);
  }
  for (const g of gems) spr(11, g.x - 4, g.y - 4, { pal: g.v >= 5 ? 5 : 6 });
  for (const it of items) spr(it.kind === "chest" ? 14 : it.kind === "heart" ? 12 : 13, it.x - 4, it.y - 4);
  for (const s of strikes) {
    // a star falling onto its target, with a warning circle
    circ(s.x, s.y, s.r, frame() % 4 < 2 ? 12 : 11);
    line(s.x + s.t * 3, s.y - s.t * 6, s.x + s.t * 3 + 3, s.y - s.t * 6 - 6, 13);
  }
  for (const f of foes) {
    if (abs(f.x - p.x) > 90 || abs(f.y - p.y) > 84) continue;   // off screen: skip it
    const pal = f.flash ? 7 : f.pal;
    if (f.big) spr(f.spr, f.x - 8, f.y - 8, { w: 2, h: 2, pal, flipX: f.x > p.x });
    else spr(f.spr + (f.flaps && (frame() + f.id * 3) % 16 < 8 ? 1 : 0), f.x - 4, f.y - 4, { pal, flipX: f.x > p.x });
  }
  for (const o of orbs) { circfill(o.x, o.y, 2, 24); pset(o.x, o.y, 25); }
  for (const b of bolts) {
    if (b.kind === "bolt") { circfill(b.x, b.y, 1, 21); pset(b.x - b.vx, b.y - b.vy, 20); }
    else line(b.x, b.y, b.x - b.vx * 2, b.y - b.vy * 2, 16);
  }
  if (owned.moths) {
    const w = wlv("moths");
    for (let i = 0; i < w.n; i++) {
      const a = mothAngle + i / w.n * PI * 2;
      spr(17, p.x + cos(a) * w.r - 4, p.y + sin(a) * w.r - 4, { flipX: frame() % 8 < 4 });
    }
  }
  if (state !== "over" && (p.inv === 0 || p.inv % 6 < 3)) {
    spr(1 + (p.moving && p.walk % 16 < 8 ? 1 : 0), p.x - 4, p.y - 4, { flipX: p.face < 0 });
    rectfill(p.x - 5, p.y + 6, 10, 2, 6);
    rectfill(p.x - 5, p.y + 6, max(0, ceil(10 * p.hp / p.maxHp)), 2, 8);
  }
  for (const q of parts) pset(q.x, q.y, q.life < 6 ? q.c - 1 : q.c);
}

function drawHud() {
  rectfill(0, 0, 160, 8, 0);
  rectfill(0, 8, 160, 2, 18);
  rectfill(0, 8, flr(160 * xp / xpNeed), 2, 20);
  print("LV " + level, 2, 2, 12);
  center(mmss(clock) + " / 5:00", 2, clock > 270 * 60 ? 12 : 5);
  const k = kills + " FOES";
  print(k, 158 - textw(k), 2, 4);
  if (banner.t > 0 && state === "play" && banner.t % 30 > 6) center(banner.text, 16, 13);
}

function drawCard(c, y, selected) {
  const d = describe(c);
  rectfill(12, y, 136, 26, selected ? 23 : 22);
  rect(12, y, 136, 26, selected ? 12 : 1);
  spr(d.icon, 17, y + 9);
  print(d.name, 30, y + 5, 5);
  print(d.tag, 144 - textw(d.tag), y + 5, d.tag === "NEW!" ? 12 : 21);
  print(d.text, 30, y + 15, 4);
}

function drawLevelUp() {
  rectfill(6, 18, 148, 116, 0);
  rect(6, 18, 148, 116, 12);
  center("LEVEL UP!", 23, 12 + (timer % 20 < 10 ? 1 : 0));
  for (let i = 0; i < 3; i++) drawCard(choices[i], 33 + i * 29, i === menuSel);
  center("UP/DOWN TO CHOOSE, {A} TO TAKE", 124, 3);
}

function drawPause() {
  rectfill(16, 24, 128, 100, 0);
  rect(16, 24, 128, 100, 5);
  center("PAUSED", 30, 5);
  let y = 42;
  for (const k in owned) { spr(WEAPONS[k].icon, 24, y - 2); print(WEAPONS[k].name + "  LV " + owned[k], 36, y, 4); y += 10; }
  for (const k in passive) { spr(PASSIVES[k].icon, 24, y - 2); print(PASSIVES[k].name + "  LV " + passive[k], 36, y, 3); y += 10; }
  center("START TO RESUME", 114, 12);
}

function drawEnd(title, c) {
  rectfill(14, 30, 132, 84, 0);
  rect(14, 30, 132, 84, c);
  center(title, 38, c);
  if (state === "dawn") center("YOU SURVIVED THE NIGHT", 48, 13);
  print("SURVIVED", 30, 60, 4); print(mmss(clock), 100, 60, 5);
  print("FOES", 30, 70, 4); print(kills, 100, 70, 5);
  print("LEVEL", 30, 80, 4); print(level, 100, 80, 5);
  if (newBest) center("NEW RECORD!", 92, 12 + (timer % 20 < 10 ? 1 : 0));
  else print("BEST", 30, 92, 3), print(mmss(best), 100, 92, 3);
  if (timer > 90) center("{A}: BACK TO TITLE", 104, 5);
}

function drawTitle() {
  const scroll = flr(timer * 0.3);   // the grass drifts slowly by
  camera(0, scroll);
  drawGround(0, scroll);
  camera(0, 0);
  // the warden and some moths circling the lantern
  spr(1, 76, 84);
  for (let i = 0; i < 3; i++) {
    const a = timer * 0.04 + i * 2.1;
    spr(17, 76 + cos(a) * 20, 84 + sin(a) * 12, { flipX: timer % 8 < 4 });
  }
  for (let i = 0; i < 5; i++) spr(5 + (timer + i * 5) % 16 / 8, (i * 37 + timer * 0.4) % 180 - 10, 112 + (i % 2) * 10, { pal: 2 });
  center("WISP WARDEN", 22, 1, 2);
  center("WISP WARDEN", 20, 12, 2);
  center("SURVIVE UNTIL DAWN", 36, 13);
  center("MOVE WITH {DPAD}.", 52, 5);
  center("YOUR WEAPONS FIRE ON THEIR OWN.", 59, 5);
  if (timer % 40 < 28) center("PRESS {A} TO START", 104, 12);
  if (best > 0) center("BEST " + mmss(best) + "   " + bestKills + " FOES", 134, 4);
}
`;

export function build() {
  const cart = makeCart('wisp warden', CODE, [
    [0, 5, 4, 3],       // P0 ui, magnet
    [0, 1, 19, 12],     // P1 the warden: dark face, blue cloak, lantern
    [0, 1, 23, 8],      // P2 bats and hearts: dark, purple, red
    [0, 22, 23, 24],    // P3 shades and brutes: purples
    [0, 26, 28, 16],    // P4 spitters and thorns: bark and leaf
    [0, 10, 11, 12],    // P5 elites, moths, chests, big seeds: gold
    [0, 18, 20, 21],    // P6 seeds: blues
    [0, 5, 5, 5],       // P7 hit flash: all white
  ]);
  sprites(cart, {
    1: [1, ['00022000', '00222200', '00211200', '00222203', '02222233', '02222203', '00222200', '00200200']], // warden
    2: [1, ['00022000', '00222200', '00211200', '00222203', '02222233', '02222203', '00222200', '02000020']], // walking
    5: [2, ['20000002', '22000022', '22222222', '02232322', '00222200', '00011000', '00000000', '00000000']], // bat up
    6: [2, ['00000000', '00000000', '00222200', '02232320', '22222222', '22011022', '20000002', '00000000']], // bat down
    7: [3, ['00111100', '01222210', '12322321', '12222221', '12222221', '12222221', '12122121', '01011010']], // shade
    8: [4, ['00033000', '00333300', '03311330', '03111130', '00333300', '00022000', '02022020', '00222200']], // spitter
    11: [6, ['00000000', '00011000', '00133100', '01322310', '01222210', '00122100', '00011000', '00000000']], // seed
    12: [2, ['00000000', '01101100', '13313310', '13333310', '13333310', '01333100', '00131000', '00010000']], // heart
    13: [2, ['00000000', '03300330', '03300330', '03300330', '03300330', '03333330', '00333300', '00000000']], // magnet
    14: [5, ['00000000', '01111110', '12222221', '11113111', '12223221', '12222221', '11111111', '00000000']], // chest
    17: [5, ['00000000', '33000033', '33311333', '03322330', '00322300', '03311330', '33000033', '00000000']], // moth
    19: [6, ['00000000', '00000330', '00003330', '00033300', '00333000', '03330000', '03300000', '00000000']], // bolt icon
    20: [5, ['00111100', '01000010', '10033001', '10333301', '10333301', '10033001', '01000010', '00111100']], // glow icon
    21: [4, ['00030000', '30030030', '03030300', '00333000', '33333330', '00333000', '03030300', '30030030']], // thorns icon
    22: [5, ['00030000', '00030000', '00333000', '33333330', '03333300', '00333000', '03303300', '03000300']], // star icon
    23: [1, ['00000000', '00222000', '00222000', '00222000', '00222220', '02222222', '01111111', '00000000']], // boots
    27: [5, ['01111110', '01333310', '00133100', '00013000', '00012000', '00122100', '01222210', '01111110']], // hourglass
    28: [2, ['00030000', '00033000', '00333300', '03323300', '03322330', '33222233', '32211223', '03211230']], // might
  });
  bigSprite(cart, 9, 3, [  // brute (and elite, in gold)
    '0000001111000000', '0000112222110000', '0001222222221000', '0012232222322100',
    '0012333223332100', '0122222222222210', '0122211111122210', '1222213333122221',
    '1222221111222221', '1222222222222221', '1122222222222211', '0112222222222110',
    '0011222222221100', '0001122222211000', '0012210000122100', '0011100000011100']);
  sfxList(cart, [
    { inst: 2, speed: 3, pitch: [24, 28, 31, 36], vol: [10, 10, 10, 12] },        // 0 start
    { inst: 1, speed: 1, pitch: [43, 38], vol: [4, 2] },                          // 1 bolt
    { inst: 5, speed: 1, pitch: [30, 24], vol: [6, 3] },                          // 2 foe defeated
    'HURT',                                                                       // 3 hurt
    'BOOM',                                                                       // 4 star strike
    { inst: 0, speed: 1, pitch: [48, 55], vol: [5, 4] },                          // 5 seed
    { inst: 2, speed: 2, pitch: [36, 40, 43, 48, 43, 48, 52, 55], vol: [9, 9, 9, 11, 8, 9, 10, 12] }, // 6 level up
    { inst: 1, speed: 1, pitch: [40], vol: [5] },                                 // 7 menu move
    'POWERUP',                                                                    // 8 choose / pickup
    { inst: 2, speed: 6, pitch: [31, 30, 28, 26, 24, 19, 12], vol: [10, 10, 9, 8, 7, 6, 5] }, // 9 defeat
    { inst: 2, speed: 5, pitch: [24, 28, 31, 36, 31, 36, 40, 43, 48], vol: [10, 10, 10, 12, 9, 10, 11, 12, 13] }, // 10 dawn
    { inst: 0, speed: 6, pitch: [14, 0, 14, 0, 14], vol: [10, 0, 10, 0, 10] },    // 11 swarm warning
  ]);
  // a moody loop in A minor for the night
  pattern(cart, 0, 1, seq(`${rep('A4 C5 E5 C5', 4)} ${rep('F4 A4 C5 A4', 2)} G4 B4 D5 B4 E4 G#4 B4 G#4`), { duty: 1, vol: 5 });
  pattern(cart, 0, 2, seq('A2/2 -/2 A2/2 -/2 C3/2 -/2 E2/2 -/2 F2/2 -/2 F2/2 -/2 G2/2 -/2 E2/2 -/2'), { vol: 10 });
  pattern(cart, 0, 3, seq(rep('C6/2 _/2 C3/2 _/2', 4)), { vol: 4 });
  pattern(cart, 1, 1, seq(`${rep('D5 F5 A5 F5', 2)} ${rep('C5 E5 A5 E5', 2)} ${rep('B4 D5 F5 D5', 2)} ${rep('E5 G#5 B5 G#5', 2)}`), { duty: 1, vol: 5 });
  pattern(cart, 1, 2, seq('D3/2 -/2 D3/2 -/2 A2/2 -/2 A2/2 -/2 B2/2 -/2 B2/2 -/2 E2/2 -/2 E3/2 -/2'), { vol: 10 });
  pattern(cart, 1, 3, seq(rep('C6/2 _/2 C3/2 C6/2', 4)), { vol: 4 });
  song(cart, 0, { bpm: 140, order: [0, 0, 1, 1] });
  return cart;
}

export const lesson = {
  id: 'wisp-warden',
  title: 'Wisp Warden',
  genre: 'Survivor action',
  level: 'Intermediate',
  summary: 'Hundreds of foes, auto-firing weapons, XP and level-up choices, a spatial grid to keep it fast.',
  build,
  doc: [
    ['h1', 'Wisp Warden: survive until dawn'],
    ['p', 'Night falls and the creatures of the grove come for your lantern. You only <b>move</b>: your weapons fire by themselves. Foes drop glowing seeds; collect enough and you level up and choose an upgrade. Waves get bigger and nastier every minute. Last 5 minutes and dawn melts them all away.'],
    ['p', 'This style of game is often called a <b>"survivor-like"</b> or <b>"bullet heaven"</b> (the opposite of "bullet hell": here <i>you</i> fill the screen with shots). It\'s a fantastic genre to learn from, because it\'s simple to control but has lots of systems working together.'],
    ['p', '<b>How to play</b>: arrows move. When the LEVEL UP box appears, pick with <b>UP/DOWN</b> and <b>Z</b>. <b>START</b> pauses and shows your gear. Gold elites drop a chest with a free upgrade; rarely, foes drop a heart (heal) or a magnet (pulls in every seed).'],
    ['h2', 'What you\'ll learn'],
    ['ul', [
      'Keeping hundreds of objects in lists, and removing the dead ones each frame',
      'A <b>spatial grid</b>: the trick that makes "what is near me?" fast',
      'Weapons, foes and upgrades described as <b>data tables</b> instead of code',
      'Ramping difficulty over time, and scripted "events"',
      'The level-up loop: experience, choices, and a random pool',
      'An endless world that is never stored anywhere',
    ]],

    ['h2', '1. The shape of the game'],
    ['p', 'Like most games here, Wisp Warden is a state machine: <code>title</code> → <code>play</code> ⇄ <code>levelup</code> / <code>paused</code> → <code>over</code> or <code>dawn</code>. The interesting part is what one frame of <code>play</code> does, in order:'],
    ['code', `movePlayer();    // read the arrows
spawnFoes();     // maybe add new foes at the edge of the screen
buildGrid();     // sort foes into squares (see section 3)
moveFoes();      // walk toward the player, push apart, hurt on touch
fireWeapons();   // count down each weapon's cooldown, fire if ready
moveShots();     // move bolts and thorns, check what they hit
foes = foes.filter((f) => f.hp > 0);   // remove the defeated
collect();       // seeds and pickups`],
    ['tip', 'Notice that defeated foes aren\'t removed the moment they die. Removing items from a list while you\'re looping over it causes skipped items and strange bugs. Instead, mark them (hp &lt;= 0), and <code>filter</code> them out once, at a safe moment.'],

    ['h2', '2. Lots of things: lists of objects'],
    ['p', 'Every foe, bolt, seed and particle is a small object in a list. Making one is <code>push</code>, moving them is a <code>for...of</code> loop, and getting rid of old ones is <code>filter</code>. That\'s the whole pattern, repeated for every kind of thing:'],
    ['code', `bolts.push({ x: p.x, y: p.y, vx: cos(a) * 3, vy: sin(a) * 3, life: 50 });

for (const b of bolts) { b.x += b.vx; b.y += b.vy; b.life--; }

bolts = bolts.filter((b) => b.life > 0);   // keep only the ones still alive`],
    ['p', 'Every list also has a <b>limit</b>: at most 150 foes, 300 particles and 250 seeds. When there are too many seeds, the oldest ones get folded into one big gold seed worth all of them. Limits keep the game smooth no matter how long you survive.'],

    ['h2', '3. The spatial grid: "who is near me?"'],
    ['p', 'Every bolt needs to know which foe it hit. The obvious way is to check every bolt against every foe. With 40 bolts and 150 foes that\'s 6,000 distance checks every frame, and it grows quickly as the screen fills up.'],
    ['p', 'The fix is to sort the foes into a grid of 16×16 pixel squares at the start of each frame. A bolt then only looks in the few squares around it:'],
    ['code', `function buildGrid() {
  grid = new Map();
  for (const f of foes) {
    const k = flr(f.x / CELL) + "," + flr(f.y / CELL);   // e.g. "3,-2"
    if (!grid.has(k)) grid.set(k, []);
    grid.get(k).push(f);
  }
}`],
    ['p', '<code>near(x, y, r, fn)</code> visits only the squares a circle touches and calls <code>fn</code> for each foe inside it. Every weapon uses it: bolts, moths, the lantern glow and falling stars. The same grid is also used to push foes apart so they don\'t stack into one blob.'],
    ['tip', 'Open DEBUG while playing: <code>watch()</code> shows how many foes and shots exist right now. The ms/frame numbers stay low even late in the night thanks to the grid.'],

    ['h2', '4. Weapons are data'],
    ['p', 'Look at the <code>WEAPONS</code> table at the top. Each weapon has a name, an icon, a description per level and a list of numbers per level:'],
    ['code', `bolt: { name: "WISP BOLT", icon: 19,
  lv: [{ cd: 36, dmg: 6, n: 1, pierce: 1 },   // level 1
       { cd: 36, dmg: 6, n: 2, pierce: 1 },   // level 2: two bolts
       ...`],
    ['p', 'The code that fires a bolt never says "if level is 3, do 9 damage". It just reads <code>wlv("bolt").dmg</code>. That means <b>balancing the game is editing numbers</b>, not rewriting code. Want an overpowered moth ring? Change <code>n: 5</code> to <code>n: 12</code> and run it.'],
    ['table', [
      ['Weapon', 'How it finds foes'],
      ['WISP BOLT', 'sorts on-screen foes by distance and shoots the nearest'],
      ['MOTH RING', 'moths at angles around you; <code>near()</code> at each moth'],
      ['LANTERN GLOW', 'every <code>cd</code> frames, <code>near()</code> around the player'],
      ['THORN BURST', 'shots evenly spaced around a circle: angle = i / n × 2π'],
      ['FALLING STAR', 'picks random foes on screen, explodes 16 frames later'],
    ]],
    ['p', '<b>Cooldowns</b> are how auto-fire works: each weapon has a counter in <code>cool</code>. It counts down every frame and when it reaches 0 the weapon fires and the counter resets to <code>cd</code>. The HOURGLASS passive multiplies <code>cd</code> by a number below 1, so every weapon speeds up at once.'],

    ['h2', '5. Difficulty over time'],
    ['p', 'Survivor games get harder by the clock, not by levels. Three things grow as time passes:'],
    ['ul', [
      '<b>Spawn rate</b>: <code>spawnAcc += (0.5 + s / 30) / 60</code> adds a fraction of a foe every frame. When it passes 1, a foe appears. At 0 seconds that\'s half a foe a second; at 5 minutes, about 10.',
      '<b>Foe types</b>: <code>pickFoe()</code> only allows shades after 30s, spitters after 90s and brutes after 2 minutes.',
      '<b>Toughness</b>: every foe\'s health is multiplied by <code>1 + seconds / 150</code>.',
    ]],
    ['p', 'On top of the steady ramp there are <b>events</b>: every minute a ring of bats spawns all around you at once, with a gold elite. Events break up the rhythm and give the player moments of panic and relief.'],
    ['tip', 'The "fraction of a foe per frame" trick (an <b>accumulator</b>) is useful whenever you want something to happen "1.7 times per second": add a little every frame, act each time it passes 1.'],

    ['h2', '6. Experience and the level-up choice'],
    ['p', 'Seeds give XP. When <code>xp</code> reaches <code>xpNeed</code>, you level up and the next level needs 5 more XP than the last. Several level-ups can happen from one big seed, so they\'re counted in <code>pendingLevels</code> and offered one at a time.'],
    ['p', 'The three choices come from a <b>pool</b>: every weapon and passive that isn\'t at level 5 yet. Three are drawn at random without repeats (<code>splice</code> removes each pick from the pool). When everything is maxed out, the pool is empty and you get LANTERN OIL (heal) instead.'],

    ['h2', '7. A world that goes on forever'],
    ['p', 'There\'s no map: you can walk in any direction forever. The camera simply follows the player (<code>camera(p.x - 80, p.y - 72)</code>), and the grass is decided by a little formula from each square\'s coordinates:'],
    ['code', `const h = ((gx * 73856093) ^ (gy * 19349663)) & 255;  // 0-255, always the same for this square
if (h < 60) draw a tuft of grass`],
    ['p', 'That\'s a <b>hash</b>: it mixes the numbers up so the result looks random, but the same square always gives the same answer, so the grass doesn\'t flicker or move. Foes that fall more than 200 pixels behind are moved back around the player instead of being chased forever.'],

    ['h2', 'Try this'],
    ['ul', [
      'Add a sixth weapon: copy one of the WEAPONS entries, give it a new key, and handle it in <code>fireWeapons()</code>.',
      'Make a new foe in <code>FOES</code> (a fast "dasher"?) and let <code>pickFoe()</code> choose it after 60 seconds.',
      'Add a boss at 4:00 with lots of health that you must defeat before dawn.',
      'Show the damage as little numbers that float up from foes (another list of objects!).',
      'Add a character select on the title screen: each character starts with a different weapon.',
    ]],
  ],
};
