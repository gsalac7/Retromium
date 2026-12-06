// =====================================================================
//  Tutorial: GLOOMHOLD (a first-person 3D maze drawn with raycasting)
// =====================================================================

import { makeCart, sprite, bigSprite, asciiMap, pattern, song, seq } from './util.js';

const CODE = `// =============================================
//  GLOOMHOLD: a first-person maze, raycasted
// =============================================
// Open the LEARN tab for the full walkthrough!
//
// up / down       walk forwards / backwards
// left / right    turn
// hold X (B)      strafe: left / right step sideways
// Z (A)           fire your spark wand
// ENTER (START)   show the map
//
// Find the gold key, open the locked door, and get out
// through the green EXIT. Walk into doors to open them.
//
// This console has no 3D at all. The whole view is drawn
// one column at a time: for each of the 160 columns we
// "cast a ray" through the tile map, find the wall it hits,
// and draw a vertical stripe that is taller when the wall
// is closer. That's it. That's the trick.

// =============================================
//  1. SETTINGS AND DATA
// =============================================

const VIEW_W = 160, VIEW_H = 128;  // the 3D view (the status bar sits below it)
const HALF = VIEW_H / 2;           // the horizon line
const FOV = 0.66;                  // camera plane length: 0.66 = about 66 degrees of view
const MOVE_SPEED = 0.055;          // tiles per frame
const TURN_SPEED = 0.045;          // radians per frame
const RADIUS = 0.2;                // how fat the player is, in tiles
const LEVEL_W = 24, LEVEL_H = 16;  // the level: top-left corner of the MAP tab

// Wall tiles. Each wall's texture is a 16x16 picture on the sprite
// sheet: 4 sprites (n, n+1, n+16, n+17). Its top-left pixel on the
// 128x128 sheet is ((n % 16) * 8, floor(n / 16) * 8).
// pal = palette to color it with, map = color on the automap.
const WALLS = {
  64: { pal: 0, map: 3,  kind: "wall" },    // stone
  66: { pal: 1, map: 8,  kind: "wall" },    // brick
  68: { pal: 2, map: 20, kind: "wall" },    // metal
  70: { pal: 3, map: 28, kind: "door" },    // opens when you walk into it
  72: { pal: 3, map: 12, kind: "locked" },  // needs the key
  74: { pal: 4, map: 16, kind: "exit" },    // the way out
};

// Things are placed in the MAP tab with small marker tiles. When the
// level starts, every marker becomes an object and its tile is
// cleared. tex = the 16x16 picture to draw, scale = size compared
// to a wall, lift = how far it floats above the floor.
const THINGS = {
  5: { kind: "ghoul",  tex: 96,  pal: 4, scale: 0.9,  lift: 0,    hp: 3, enemy: true },
  6: { kind: "eye",    tex: 98,  pal: 5, scale: 0.6,  lift: 0.25, hp: 2, enemy: true },
  4: { kind: "key",    tex: 100, pal: 6, scale: 0.45, lift: 0 },
  2: { kind: "medkit", tex: 102, pal: 6, scale: 0.45, lift: 0 },
  3: { kind: "ammo",   tex: 104, pal: 6, scale: 0.45, lift: 0 },
};
const ORB = { kind: "orb", tex: 106, pal: 5, scale: 0.4, lift: 0.3 };
const START = 1;   // the marker where the player starts

// Each color's darker neighbour in the master palette. Darkening a
// color = looking it up here once for every step of darkness.
const SHADE = [0, 0, 1, 2, 3, 4,  0, 6, 7, 8,  6, 10, 11, 12,  0, 14, 15, 16,
               0, 18, 19, 20,  0, 22, 23, 24,  0, 26, 27, 28,  0, 30];

// How many steps darker something is at distance d (in tiles).
function fog(d) {
  return (d > 2.5 ? 1 : 0) + (d > 5 ? 1 : 0) + (d > 8 ? 1 : 0);
}

// =============================================
//  2. STATE
// =============================================

let px, py;              // player position, in tiles (2.5 = the middle of tile 2)
let angle;               // which way the player faces, in radians
let dirX, dirY;          // the facing direction as a vector of length 1
let planeX, planeY;      // the "camera plane": points to the right edge of the view
let hp, ammo, hasKey, kills, total, frames;
let things;              // enemies, items and flying orbs
let zbuf;                // for each screen column: how far away its wall is
let level;               // a copy of the original map, to reset it on restart
let scene;               // "title" | "play" | "dead" | "won"
let msg, msgTime, hurtTime, shotTime, bob, showMap;

// =============================================
//  3. MAIN LOOP
// =============================================

function init() {
  // The first time, save the level. On every restart, put it back:
  // opening doors and removing markers changed the map in memory.
  if (!level) {
    level = [];
    for (let y = 0; y < LEVEL_H; y++) for (let x = 0; x < LEVEL_W; x++) level.push(mget(x, y));
  }
  things = [];
  for (let y = 0; y < LEVEL_H; y++) {
    for (let x = 0; x < LEVEL_W; x++) {
      const tile = level[y * LEVEL_W + x];
      mset(x, y, tile);
      if (tile === START) { px = x + 0.5; py = y + 0.5; mset(x, y, 0); }
      else if (THINGS[tile]) { spawn(THINGS[tile], x + 0.5, y + 0.5); mset(x, y, 0); }
    }
  }
  total = things.filter((o) => o.enemy).length;
  setAngle(0);
  hp = 100;
  ammo = 20;
  hasKey = false;
  kills = 0;
  frames = 0;
  zbuf = new Array(VIEW_W).fill(99);
  msg = "";
  msgTime = 0;
  hurtTime = 0;
  shotTime = 0;
  bob = 0;
  showMap = false;
  scene = "title";
  music(0);
}

function spawn(type, x, y) {
  const o = { ...type, x, y, flash: 0, cool: 60 + rndi(60), awake: false, dead: 0 };
  things.push(o);
  return o;
}

function update() {
  if (scene === "title") {
    setAngle(angle + 0.005);                // slowly look around behind the title
    if (btnp("start") || btnp("a")) { scene = "play"; setAngle(0); say("FIND THE GOLD KEY"); }
    return;
  }
  if (scene !== "play") { if (btnp("start")) init(); return; }

  frames++;
  if (msgTime > 0) msgTime--;
  if (hurtTime > 0) hurtTime--;
  if (shotTime > 0) shotTime--;
  if (btnp("start")) showMap = !showMap;
  movePlayer();
  if (btnp("a")) shoot();
  updateThings();
  if (hp <= 0) {
    scene = "dead";
    music();
    play(0, "E4 D#4 D4 C#4 C4 - - -", { bpm: 140, vol: 0.4, duty: 3 });
  }
}

function draw() {
  drawView();
  if (scene === "title") { drawTitle(); return; }
  drawWeapon();
  drawHud();
  if (hurtTime > 0) { rect(0, 0, VIEW_W, VIEW_H, 8); rect(1, 1, VIEW_W - 2, VIEW_H - 2, 7); }
  if (msgTime > 0) { rectfill(0, 2, 160, 9, 0); center(msg, 4, 12); }
  if (showMap) drawAutomap();
  if (scene === "dead") banner("YOU HAVE FALLEN", "PRESS {START} TO TRY AGAIN", 8);
  if (scene === "won") banner("YOU ESCAPED!", kills + "/" + total + " DEFEATED IN " + flr(frames / 60) + "S", 16);
}

// =============================================
//  4. THE PLAYER
// =============================================

// Store the angle, and work out the direction and camera plane from it.
// The camera plane is the direction turned 90 degrees, made shorter
// or longer to give a narrower or wider field of view.
function setAngle(a) {
  angle = a;
  dirX = cos(a);
  dirY = sin(a);
  planeX = -dirY * FOV;
  planeY = dirX * FOV;
}

function movePlayer() {
  let mx = 0, my = 0;
  if (btn("up")) { mx += dirX; my += dirY; }
  if (btn("down")) { mx -= dirX; my -= dirY; }
  if (btn("b")) {                        // strafe: step along the camera plane
    if (btn("left")) { mx += dirY; my -= dirX; }
    if (btn("right")) { mx -= dirY; my += dirX; }
  } else {
    if (btn("left")) setAngle(angle - TURN_SPEED);
    if (btn("right")) setAngle(angle + TURN_SPEED);
  }
  if (!mx && !my) return;
  const len = sqrt(mx * mx + my * my);   // so diagonal moves aren't faster
  tryMove(mx / len * MOVE_SPEED, my / len * MOVE_SPEED);
  bob += 0.25;
}

function solid(x, y) {
  return !!WALLS[mget(flr(x), flr(y))];
}

// Would a player-sized square centered on (x, y) touch a wall?
function hits(x, y) {
  return solid(x - RADIUS, y - RADIUS) || solid(x + RADIUS, y - RADIUS) ||
         solid(x - RADIUS, y + RADIUS) || solid(x + RADIUS, y + RADIUS);
}

// Move on X and Y separately: blocked on one axis, you still slide
// along the other. That's why you glide along walls instead of sticking.
function tryMove(dx, dy) {
  if (dx) { if (!hits(px + dx, py)) px += dx; else touch(px + sgn(dx) * (RADIUS + 0.1), py); }
  if (dy) { if (!hits(px, py + dy)) py += dy; else touch(px, py + sgn(dy) * (RADIUS + 0.1)); }
}

// Walked into a wall tile: doors open, locked doors check for the key.
function touch(x, y) {
  const tx = flr(x), ty = flr(y);
  const w = WALLS[mget(tx, ty)];
  if (!w) return;
  if (w.kind === "door") openDoor(tx, ty);
  else if (w.kind === "locked") {
    if (hasKey) { openDoor(tx, ty); say("THE KEY TURNS..."); }
    else if (msgTime < 60) say("LOCKED. FIND THE GOLD KEY.");
  }
  else if (w.kind === "exit") {
    scene = "won";
    music();
    play(0, "C5 E5 G5 C6 - G5 C6 - - -", { bpm: 260, vol: 0.4, duty: 1 });
  }
}

function openDoor(tx, ty) {
  mset(tx, ty, 0);   // a door is just a wall tile that disappears
  sound(3, "C3", 0.35, 0.4, { slide: 12 });
}

function hurt(n) {
  hp = max(0, hp - n);
  hurtTime = 12;
  sound(3, "C3", 0.2, 0.6, { slide: -12 });
}

function say(text) {
  msg = text;
  msgTime = 120;
}

// =============================================
//  5. SHOOTING
// =============================================
// "Hitscan": the shot is instant. We hit the nearest enemy that
// covers the middle of the screen and is in front of the wall there.

function shoot() {
  if (ammo <= 0) { say("OUT OF SPARKS!"); sound(0, "C3", 0.05, 0.3, { duty: 3 }); return; }
  ammo--;
  shotTime = 8;
  sound(3, "C6", 0.15, 0.5, { slide: -24 });
  let best = null, bestDepth = zbuf[VIEW_W / 2];
  for (const o of things) {
    if (!o.enemy || o.hp <= 0) continue;
    const p = project(o);
    if (!p || p.depth >= bestDepth) continue;
    if (abs(p.screenX - VIEW_W / 2) < max(3, p.size * 0.3)) { best = o; bestDepth = p.depth; }
  }
  if (!best) return;
  best.hp--;
  best.flash = 8;
  best.awake = true;
  if (best.hp <= 0) {
    kills++;
    best.dead = 1;
    sound(2, "C3", 0.4, 0.5, { slide: -12 });
  }
}

// Where on screen is a thing? The same camera math the walls use,
// run backwards: position in the world -> column on the screen.
function project(o) {
  const sx = o.x - px, sy = o.y - py;              // relative to the player
  const inv = 1 / (planeX * dirY - dirX * planeY);   // (inverse of the camera matrix)
  const side = inv * (dirY * sx - dirX * sy);       // how far left/right of the view
  const depth = inv * (-planeY * sx + planeX * sy); // how far straight ahead
  if (depth < 0.15) return null;                    // behind us
  return { screenX: VIEW_W / 2 * (1 + side / depth), depth, size: VIEW_H / depth * o.scale };
}

// =============================================
//  6. ENEMIES, ITEMS AND ORBS
// =============================================

function updateThings() {
  for (let i = things.length - 1; i >= 0; i--) {
    const o = things[i];
    if (o.flash > 0) o.flash--;
    if (o.cool > 0) o.cool--;
    if (o.dead) {                       // sink into the floor, then vanish
      if (++o.dead > 30) things.splice(i, 1);
      continue;
    }
    const dx = px - o.x, dy = py - o.y, d = sqrt(dx * dx + dy * dy);
    if (o.enemy) updateEnemy(o, dx, dy, d);
    else if (o.kind === "orb") {
      o.x += o.vx;
      o.y += o.vy;
      if (solid(o.x, o.y)) things.splice(i, 1);
      else if (d < 0.35) { hurt(12); things.splice(i, 1); }
    }
    else if (d < 0.6 && pickUp(o)) things.splice(i, 1);
  }
}

function updateEnemy(o, dx, dy, d) {
  if (!o.awake) {
    // asleep until they see you
    if (d < 8 && canSee(o)) {
      o.awake = true;
      sound(2, o.kind === "ghoul" ? "C3" : "G4", 0.3, 0.4, { slide: o.kind === "ghoul" ? -5 : 7 });
    }
    return;
  }
  if (o.kind === "ghoul") {             // walks straight at you and claws
    if (d > 0.7) moveThing(o, dx / d * 0.028, dy / d * 0.028);
    else if (o.cool <= 0) { hurt(10); o.cool = 50; }
  } else {                              // the eye keeps its distance and shoots
    if (d > 4.5) moveThing(o, dx / d * 0.02, dy / d * 0.02);
    else if (d < 2.5) moveThing(o, -dx / d * 0.02, -dy / d * 0.02);
    if (o.cool <= 0 && canSee(o)) {
      const orb = spawn(ORB, o.x, o.y);
      orb.vx = dx / d * 0.07;
      orb.vy = dy / d * 0.07;
      o.cool = 90 + rndi(40);
      sound(1, "E5", 0.25, 0.3, { duty: 0, slide: -12 });
    }
  }
}

function moveThing(o, mx, my) {
  if (!solid(o.x + mx + sgn(mx) * 0.25, o.y)) o.x += mx;
  if (!solid(o.x, o.y + my + sgn(my) * 0.25)) o.y += my;
}

// Line of sight: walk from the thing to the player in small steps.
// If any step is inside a wall, the view is blocked.
function canSee(o) {
  const dx = px - o.x, dy = py - o.y, d = sqrt(dx * dx + dy * dy);
  for (let s = 0; s < d; s += 0.2) {
    if (solid(o.x + dx / d * s, o.y + dy / d * s)) return false;
  }
  return true;
}

function pickUp(o) {
  if (o.kind === "key") { hasKey = true; say("GOT THE GOLD KEY!"); }
  else if (o.kind === "medkit") {
    if (hp >= 100) return false;        // leave it for later
    hp = min(100, hp + 30);
    say("+30 HEALTH");
  }
  else if (o.kind === "ammo") { ammo += 10; say("+10 SPARKS"); }
  play(1, "C5 E5 G5 C6", { bpm: 900, duty: 1, vol: 0.35 });
  return true;
}

// =============================================
//  7. THE RAYCASTER
// =============================================

function drawView() {
  // ceiling and floor: bands that get darker towards the horizon
  rectfill(0, 0, VIEW_W, 24, 22);
  rectfill(0, 24, VIEW_W, 22, 1);
  rectfill(0, 46, VIEW_W, 18, 0);
  rectfill(0, 64, VIEW_W, 16, 0);
  rectfill(0, 80, VIEW_W, 20, 26);
  rectfill(0, 100, VIEW_W, 28, 27);

  for (let x = 0; x < VIEW_W; x++) castColumn(x);
  drawThings();
}

function castColumn(x) {
  // 1. The ray's direction: from the left edge of the camera plane
  //    (cam = -1) through the middle (0) to the right edge (+1).
  const cam = 2 * x / VIEW_W - 1;
  const rx = dirX + planeX * cam, ry = dirY + planeY * cam;

  // 2. DDA ("digital differential analyzer"): hop from one grid line
  //    to the next. ddx = how far along the ray it is between two
  //    vertical grid lines, ddy = between two horizontal ones.
  let mx = flr(px), my = flr(py);
  const ddx = rx === 0 ? 1e9 : abs(1 / rx);
  const ddy = ry === 0 ? 1e9 : abs(1 / ry);
  const stepX = rx < 0 ? -1 : 1, stepY = ry < 0 ? -1 : 1;
  let sdx = (rx < 0 ? px - mx : mx + 1 - px) * ddx;   // distance to the first vertical line
  let sdy = (ry < 0 ? py - my : my + 1 - py) * ddy;   // ...and to the first horizontal one
  let side = 0, tile = 0;
  for (let i = 0; i < 64; i++) {
    // always step to whichever grid line is closer
    if (sdx < sdy) { sdx += ddx; mx += stepX; side = 0; }
    else { sdy += ddy; my += stepY; side = 1; }
    tile = mget(mx, my);
    if (WALLS[tile]) break;
  }

  // 3. Distance to the wall, measured straight ahead (not along the
  //    ray). Using the ray's own length would bend walls: "fisheye".
  const dist = max(0.05, side === 0 ? sdx - ddx : sdy - ddy);
  zbuf[x] = dist;

  // 4. Closer walls are taller. A wall 1 tile away fills the view.
  const lineH = VIEW_H / dist;
  const top = HALF - lineH / 2;

  // 5. Which column of the texture? wallX = where along the wall
  //    (0 to 1) the ray hit.
  let wallX = side === 0 ? py + dist * ry : px + dist * rx;
  wallX -= flr(wallX);
  let u = flr(wallX * 16);
  if ((side === 0 && rx > 0) || (side === 1 && ry < 0)) u = 15 - u;  // don't mirror textures

  // 6. Draw the stripe, one pixel at a time, reading the texture
  //    with sget(). Walls facing north/south are one shade darker:
  //    a cheap trick that makes corners pop.
  const w = WALLS[tile];
  if (!w) return;
  const tx = (tile % 16) * 8 + u, ty = flr(tile / 16) * 8;
  const dark = side + fog(dist);
  const y0 = max(0, ceil(top)), y1 = min(VIEW_H - 1, flr(top + lineH));
  for (let y = y0; y <= y1; y++) {
    const v = min(15, flr((y - top) / lineH * 16));
    let c = getpal(w.pal, sget(tx, ty + v));
    for (let s = 0; s < dark; s++) c = SHADE[c];
    pset(x, y, c);
  }
}

// Sprites in the world ("billboards"): always facing the camera,
// drawn far-to-near, and hidden behind walls using zbuf.
function drawThings() {
  const view = [];
  for (const o of things) {
    const p = project(o);
    if (p) view.push({ o, ...p });
  }
  view.sort((a, b) => b.depth - a.depth);   // far things first, near things on top

  for (const { o, screenX, depth, size } of view) {
    const sinking = o.dead ? o.dead / 30 : 0;
    const floorY = HALF + VIEW_H / depth / 2;               // where the floor is at that distance
    const top = floorY - size - o.lift * VIEW_H / depth + sinking * size
      + (o.kind === "eye" ? sin(frames / 15 + o.x) * 4 / depth : 0);   // eyes bob up and down
    const left = screenX - size / 2;
    const sx = (o.tex % 16) * 8, sy = flr(o.tex / 16) * 8;
    const dark = fog(depth);
    const x0 = max(0, ceil(left)), x1 = min(VIEW_W - 1, flr(left + size));
    const y0 = max(0, ceil(top)), y1 = min(VIEW_H - 1, flr(top + size), flr(floorY));
    for (let x = x0; x <= x1; x++) {
      if (depth >= zbuf[x]) continue;      // a wall is in front of this column
      const u = min(15, flr((x - left) / size * 16));
      for (let y = y0; y <= y1; y++) {
        const slot = sget(sx + u, sy + min(15, flr((y - top) / size * 16)));
        if (!slot) continue;               // slot 0 is see-through
        let c = o.flash > 0 ? 5 : getpal(o.pal, slot);
        for (let s = 0; s < dark; s++) c = SHADE[c];
        pset(x, y, c);
      }
    }
  }
}

// =============================================
//  8. EVERYTHING ELSE ON SCREEN
// =============================================

function center(text, y, color, scale) {
  print(text, flr((160 - textw(text, scale)) / 2), y, color, scale);
}

// Draw a 16x16 texture from the sprite sheet, scaled up.
function blit(tex, x, y, scale, pal) {
  const sx = (tex % 16) * 8, sy = flr(tex / 16) * 8;
  for (let v = 0; v < 16; v++) {
    for (let u = 0; u < 16; u++) {
      const slot = sget(sx + u, sy + v);
      if (slot) rectfill(x + u * scale, y + v * scale, scale, scale, getpal(pal, slot));
    }
  }
}

function drawWeapon() {
  const swayX = flr(sin(bob * 0.5) * 3), swayY = flr(abs(cos(bob * 0.5)) * 3);
  const kick = shotTime > 4 ? 6 : 0;
  const x = 56 + swayX, y = VIEW_H - 40 + swayY + kick;
  if (shotTime > 4) {                  // muzzle flash
    circfill(x + 24, y - 4, 7, 12);
    circfill(x + 24, y - 4, 4, 13);
  }
  blit(108, x, y, 3, 7);
}

function drawHud() {
  rectfill(0, VIEW_H, 160, 16, 1);
  line(0, VIEW_H, 159, VIEW_H, 3);
  spr(2, 4, VIEW_H + 4);
  rectfill(14, VIEW_H + 6, 42, 4, 0);
  rectfill(14, VIEW_H + 6, flr(42 * hp / 100), 4, hp > 30 ? 16 : 8);
  print(hp, 60, VIEW_H + 6, hp > 30 ? 5 : 8);
  spr(3, 80, VIEW_H + 4);
  print(ammo, 90, VIEW_H + 6, ammo > 0 ? 5 : 8);
  if (hasKey) spr(4, 108, VIEW_H + 4);
  print(kills + "/" + total, 136, VIEW_H + 6, 3);
}

function drawAutomap() {
  const S = 4, ox = (160 - LEVEL_W * S) / 2, oy = 22;
  rectfill(ox - 4, oy - 12, LEVEL_W * S + 8, LEVEL_H * S + 16, 0);
  rect(ox - 4, oy - 12, LEVEL_W * S + 8, LEVEL_H * S + 16, 3);
  print("MAP", ox, oy - 8, 12);
  for (let y = 0; y < LEVEL_H; y++) {
    for (let x = 0; x < LEVEL_W; x++) {
      const w = WALLS[mget(x, y)];
      if (w) rectfill(ox + x * S, oy + y * S, S, S, w.map);
    }
  }
  for (const o of things) if (o.kind === "key") rectfill(ox + o.x * S - 1, oy + o.y * S - 1, 2, 2, 12);
  const cx = ox + px * S, cy = oy + py * S;
  line(cx, cy, cx + dirX * 6, cy + dirY * 6, 13);
  rectfill(cx - 1, cy - 1, 3, 3, 9);
}

function banner(title, sub, color) {
  rectfill(0, 44, 160, 40, 0);
  rect(0, 44, 160, 40, color);
  center(title, 52, color, 2);
  center(sub, 70, 5);
}

function drawTitle() {
  rectfill(0, 22, 160, 30, 0);
  center("GLOOMHOLD", 26, 7, 2);
  center("GLOOMHOLD", 25, 9, 2);
  center("A RAYCASTING TUTORIAL", 42, 3);
  rectfill(0, 104, 160, 40, 0);
  if (frame() % 60 < 40) center("PRESS {START}", 112, 5);
  center("{DPAD} MOVE  {A} FIRES  {B} STRAFES", 126, 3);
}
`;

// ---------------------------------------------------------------------
//  Art: 16x16 textures (walls and things) and 8x8 icons/markers
// ---------------------------------------------------------------------

const TEXTURES = {
  64: [0, [ // stone
    '2222222022222220',
    '2111111021111110',
    '2111111021113110',
    '2113111021111110',
    '2111111021111110',
    '2111131021311110',
    '1111111011111110',
    '0000000000000000',
    '2220222222202222',
    '1110211111102111',
    '1110211131102111',
    '1110211111102111',
    '1310211111102131',
    '1110211113102111',
    '1110111111101111',
    '0000000000000000',
  ]],
  66: [1, [ // brick
    '2222222322222223',
    '2111111321111113',
    '1111110311111103',
    '3333333333333333',
    '2223222222232222',
    '1113211111132111',
    '1103111111031111',
    '3333333333333333',
    '2222222322222223',
    '2111111321111113',
    '1111110311111103',
    '3333333333333333',
    '2223222222232222',
    '1113211111132111',
    '1103111111031111',
    '3333333333333333',
  ]],
  68: [2, [ // metal
    '2222222222222222',
    '2311111111111132',
    '2111111111111112',
    '2111111111111112',
    '2111100000011112',
    '2111111111111112',
    '2111100000011112',
    '2111111111111112',
    '2111100000011112',
    '2111111111111112',
    '2111111111111112',
    '2111111111111112',
    '2111111111111112',
    '2311111111111132',
    '2000000000000002',
    '0000000000000000',
  ]],
  70: [3, [ // door
    '0000000000000000',
    '0122101221012210',
    '0122101221012210',
    '0122101221012210',
    '0122101221012210',
    '0122101221012210',
    '0122101221012210',
    '0122101221013310',
    '0122101221013310',
    '0122101221012210',
    '0122101221012210',
    '0122101221012210',
    '0122101221012210',
    '0122101221012210',
    '0122101221012210',
    '0000000000000000',
  ]],
  72: [3, [ // locked door
    '0000000000000000',
    '0333333333333330',
    '0122101221012210',
    '0122101221012210',
    '0122101221012210',
    '0122133333312210',
    '0122133003312210',
    '0122133003312210',
    '0122133303312210',
    '0122133333312210',
    '0122101221012210',
    '0122101221012210',
    '0122101221012210',
    '0333333333333330',
    '0122101221012210',
    '0000000000000000',
  ]],
  74: [4, [ // exit
    '1111111111111111',
    '1000000000000001',
    '1022222222222201',
    '1023333003333201',
    '1023330000333201',
    '1023300000033201',
    '1023000000003201',
    '1023333003333201',
    '1023333003333201',
    '1023333003333201',
    '1023333003333201',
    '1023333333333201',
    '1022222222222201',
    '1000000000000001',
    '1111111111111111',
    '1111111111111111',
  ]],
  96: [4, [ // ghoul
    '0000001111000000',
    '0000012222100000',
    '0000122222210000',
    '0000123223210000',
    '0000122222210000',
    '0000121111210000',
    '0000012112100000',
    '0001112222111000',
    '0012222222222100',
    '0122122222212210',
    '0120122222210210',
    '0120122222210210',
    '0010012222100100',
    '0000012112100000',
    '0000122012210000',
    '0001110001110000',
  ]],
  98: [5, [ // eye
    '0000000000000000',
    '0000033333300000',
    '0003311111133000',
    '0031111111111300',
    '0311111222111130',
    '0311112222211130',
    '3111122002221113',
    '3111122002221113',
    '3111112222211113',
    '0311111222111130',
    '0311111111111130',
    '0031111111111300',
    '0003311111133000',
    '0000333333330000',
    '0003003003003000',
    '0030030030030300',
  ]],
  100: [6, [ // key
    '0000000000000000',
    '0000000000000000',
    '0000000000000000',
    '0000000000000000',
    '0000000000000000',
    '0000000000000000',
    '0000000000000000',
    '0000000000000000',
    '0000000000000000',
    '0001110000000000',
    '0010001000000000',
    '0103101111111110',
    '0010001000101010',
    '0001110000101010',
    '0000000000000000',
    '0000000000000000',
  ]],
  102: [6, [ // medkit
    '0000000000000000',
    '0000000000000000',
    '0000000000000000',
    '0000000000000000',
    '0000000000000000',
    '0000000000000000',
    '0033333333333300',
    '0333333223333330',
    '0333333223333330',
    '0333222222223330',
    '0333222222223330',
    '0333333223333330',
    '0333333223333330',
    '0333333333333330',
    '0033333333333300',
    '0000000000000000',
  ]],
  104: [6, [ // ammo (spark cells)
    '0000000000000000',
    '0000000000000000',
    '0000000000000000',
    '0000000000000000',
    '0000000000000000',
    '0000000000000000',
    '0000000000000000',
    '0222202222022220',
    '0111101111011110',
    '0131101311013110',
    '0131101311013110',
    '0111101111011110',
    '0111101111011110',
    '0111101111011110',
    '0222202222022220',
    '0000000000000000',
  ]],
  106: [5, [ // orb
    '0000000000000000',
    '0000000000000000',
    '0000000000000000',
    '0000000000000000',
    '0000002222000000',
    '0000222222220000',
    '0002221112222000',
    '0002211111222000',
    '0002211111222000',
    '0002221112222000',
    '0000222222220000',
    '0000002222000000',
    '0000000000000000',
    '0000000000000000',
    '0000000000000000',
    '0000000000000000',
  ]],
  108: [7, [ // the spark wand, held in a hand
    '0000000220000000',
    '0000002442000000',
    '0000002442000000',
    '0000002112000000',
    '0000002112000000',
    '0000021111200000',
    '0000021441200000',
    '0000021111200000',
    '0000211111120000',
    '0000211441120000',
    '0002211111122000',
    '0033311111133300',
    '0333331111333330',
    '3333333333333333',
    '3333333333333333',
    '3333333333333333',
  ]],
};

// 8x8 sprites: HUD icons that double as map markers
const ICONS = [
  [1, 0, ['00010000', '00011000', '11111100', '11111110', '11111100', '00011000', '00010000', '00000000']], // player start
  [2, 6, ['00000000', '02200220', '22222222', '22222222', '02222220', '00222200', '00022000', '00000000']], // heart / medkit
  [3, 6, ['00001100', '00011000', '00110000', '01111110', '00001100', '00011000', '00110000', '00100000']], // spark / ammo
  [4, 6, ['00000000', '01110000', '10001111', '10001010', '01110010', '00000000', '00000000', '00000000']], // key
  [5, 4, ['00111100', '01222210', '12322321', '12222221', '12111121', '01222210', '01200210', '11000011']], // ghoul marker
  [6, 5, ['00333300', '03111130', '31122113', '31200213', '31200213', '31122113', '03111130', '00333300']], // eye marker
];

// The level, painted into the MAP tab (top-left corner).
const LEVEL = [
  '########################',
  '#P...#BBBBBBBBBBMMMMMMMM',
  '#....#....g.....M......M',
  '#....D..........D..e...M',
  '#....#...a......M......M',
  '##D###....BB....M..k...M',
  '#....#....BB..e.MMMMMMMM',
  '#.h..#..........#......#',
  '#....D.......g..D...a..#',
  '#....#...e......#......#',
  '#..g.#..........#..h.e.#',
  '#....#BBBBLBBBBB########',
  '#.a..#..........########',
  '#....#....g.....########',
  '#..e.#..........########',
  '##########X#############',
];
const LEGEND = { '#': 64, B: 66, M: 68, D: 70, L: 72, X: 74, '.': 0, P: 1, g: 5, e: 6, k: 4, h: 2, a: 3 };

export function build() {
  const cart = makeCart('gloomhold', CODE, [
    [1, 2, 3, 4],     // P0 stone
    [6, 7, 8, 3],     // P1 brick (gray mortar)
    [18, 20, 21, 3],  // P2 metal
    [26, 27, 28, 12], // P3 wooden doors, gold fittings
    [0, 15, 16, 17],  // P4 exit and ghouls: greens
    [0, 5, 8, 23],    // P5 eye and orbs: white, red, purple
    [0, 12, 8, 5],    // P6 items and icons: gold, red, white
    [0, 2, 4, 29],    // P7 the wand: grays and a hand
  ]);
  for (const [n, [pal, rows]] of Object.entries(TEXTURES)) bigSprite(cart, +n, pal, rows);
  for (const [n, pal, rows] of ICONS) sprite(cart, n, pal, rows);
  asciiMap(cart, LEVEL, LEGEND);

  // song 0: a slow, uneasy dungeon loop
  const P = (p, ch, text, opts) => pattern(cart, p, ch, seq(text), opts);
  P(0, 0, 'A4/8 _/8 G4/4 F4/4 E4/8', { duty: 0, vol: 6 });
  P(0, 1, '_/16 D6/4 -/12', { duty: 1, vol: 3 });
  P(0, 2, 'D2/4 -/4 D2/4 -/4 F2/4 -/4 E2/4 -/4', { vol: 12 });
  P(0, 3, 'C2/2 C2/6 _/8 C2/2 C2/6 _/8', { vol: 6, fx: 3 });
  P(1, 0, 'F4/8 _/4 E4/4 D4/8 C#4/8', { duty: 0, vol: 6 });
  P(1, 1, '_/16 C#6/4 -/12', { duty: 1, vol: 3 });
  P(1, 2, 'Bb1/4 -/4 Bb1/4 -/4 A1/4 -/4 A1/4 -/4', { vol: 12 });
  P(1, 3, 'C2/2 C2/6 _/8 C2/2 C2/6 _/8', { vol: 6, fx: 3 });
  song(cart, 0, { bpm: 84, order: [0, 1] });
  return cart;
}

export const lesson = {
  id: 'raycaster',
  title: 'Gloomhold',
  genre: 'First-person 3D',
  level: 'Advanced',
  summary: 'Raycasting: fake 3D from a 2D map. Textured walls, sprites, a depth buffer, fog.',
  build,
  doc: [
    ['h1', 'Gloomhold: 3D from a 2D map with raycasting'],
    ['p', 'In the early 90s, PCs couldn\'t draw real 3D fast enough for action games. The first-person shooters of that era used a brilliant cheat called <b>raycasting</b>. The level is a flat 2D grid, exactly like the tile maps you\'ve already used. To draw the view, the game sends out one "ray" per column of the screen, finds which wall each ray hits, and draws a vertical stripe whose height depends on the distance. Nothing is really 3D, but it looks 3D.'],
    ['p', 'Retromium has no 3D functions at all, so this cart builds everything from <code>pset()</code>, <code>mget()</code> and one new tool, <code>sget()</code>. Play it first (find the key, escape through the green door), then read on with the CODE tab open.'],
    ['tip', 'This is the most math-heavy tutorial. You don\'t need to follow every line the first time. Read the overview, play with the numbers, and come back to the details when you\'re curious.'],
    ['h2', 'What you\'ll learn'],
    ['ul', [
      'How a <b>2D tile map</b> becomes a 3D maze',
      'Directions as <b>vectors</b>, and the <b>camera plane</b>',
      'The <b>DDA</b> algorithm: walking a ray through a grid quickly',
      'Why naive raycasting gives a <b>fisheye</b> effect, and how to avoid it',
      '<b>Texture mapping</b> with <code>sget()</code>',
      '<b>Distance fog</b> using a color "ramp" lookup table',
      '<b>Billboard sprites</b> and a <b>depth buffer</b> (<code>zbuf</code>)',
      'Sliding <b>collision</b>, doors, keys, hitscan shooting and simple enemy AI',
      'Placing objects in the MAP editor with <b>marker tiles</b>',
    ]],

    ['h2', '1. The level is just a tile map'],
    ['p', 'Open the MAP tab. The top-left 24×16 tiles are the entire level, seen from above. Each wall tile is drawn with the top-left corner of its texture: stone, brick, metal, wooden doors, the locked door and the green exit. The little icons are <b>markers</b>: the arrow is where you start, and the others are ghouls, eyes, the key, medkits and ammo.'],
    ['p', 'When the game starts, <code>init()</code> scans the level. Every marker becomes an object in the <code>things</code> list, and its tile is cleared with <code>mset(x, y, 0)</code>. So you design the level in the editor, and the code brings it to life. Commercial games worked the same way.'],
    ['tip', 'Opening doors and removing markers changes the map in memory. That\'s why <code>init()</code> saves a copy of the level the first time and writes it back on every restart. Without that, the second game would have no enemies!'],

    ['h2', '2. Positions, directions and the camera'],
    ['p', 'The player\'s position (<code>px, py</code>) is in <b>tiles</b>, with decimals. <code>2.5</code> is the middle of tile 2. Facing is an angle, but the raycaster prefers <b>vectors</b>:'],
    ['code', `dirX = cos(angle);  dirY = sin(angle);     // the way we're facing, length 1
planeX = -dirY * FOV; planeY = dirX * FOV;  // 90° to the right, length FOV`],
    ['p', 'Picture standing at the player\'s position. <code>dir</code> points to the middle of the screen. The <b>camera plane</b> is a line through the tip of <code>dir</code>, running from the left edge of the view (<code>dir - plane</code>) to the right edge (<code>dir + plane</code>). The ray for screen column <code>x</code> goes from the player through a point on that line:'],
    ['code', `const cam = 2 * x / VIEW_W - 1;      // -1 at the left edge, 0 in the middle, +1 at the right
const rx = dirX + planeX * cam, ry = dirY + planeY * cam;`],
    ['p', 'With <code>FOV = 0.66</code> you see about 66°. Change it to 1.0 for a fish-eye-ish wide view, or 0.4 for a zoomed-in one.'],

    ['h2', '3. DDA: walking through the grid'],
    ['p', 'We need the first wall tile each ray touches. Moving along the ray in tiny steps would be slow and could skip corners. <b>DDA</b> jumps straight from one grid line to the next instead:'],
    ['ul', [
      '<code>ddx</code> is how far you travel along the ray to cross one whole tile in X, and <code>ddy</code> is the same for Y. If the ray is nearly horizontal, <code>ddx</code> is small (you cross vertical lines often) and <code>ddy</code> is huge.',
      '<code>sdx</code> and <code>sdy</code> are the distances along the ray to the <i>next</i> vertical and horizontal grid lines.',
      'Every step, take whichever line is closer: add <code>ddx</code> to <code>sdx</code> and move one tile in X, or the same for Y. Then check <code>mget()</code> for a wall.',
    ]],
    ['code', `if (sdx < sdy) { sdx += ddx; mx += stepX; side = 0; }
else           { sdy += ddy; my += stepY; side = 1; }
tile = mget(mx, my);
if (WALLS[tile]) break;`],
    ['p', '<code>side</code> remembers whether we hit a wall face running north-south (0) or east-west (1). It\'s used for shading and texturing.'],

    ['h2', '4. Distance, height and the fisheye trap'],
    ['p', 'The distance we want is <b>not</b> the length of the ray. It\'s the distance straight ahead, measured along <code>dir</code>. Rays at the edge of the screen are longer, so using their real length makes flat walls bulge into curves (the "fisheye" effect). DDA gives us the straight-ahead distance for free:'],
    ['code', `const dist = side === 0 ? sdx - ddx : sdy - ddy;
const lineH = VIEW_H / dist;        // 1 tile away = as tall as the view
const top = HALF - lineH / 2;       // centered on the horizon`],
    ['p', 'This works because <code>(rx, ry)</code> is not normalized: its straight-ahead part is always exactly <code>dir</code>, so distances along it are already "straight-ahead" distances.'],
    ['tip', 'Want to see the fisheye bug? Replace <code>dist</code> with <code>dist * sqrt(rx * rx + ry * ry)</code> and walk up to a flat wall.'],

    ['h2', '5. Texturing the walls'],
    ['p', 'Every wall texture is a 16×16 picture on the sprite sheet: four 8×8 sprites. The new API function <code>sget(x, y)</code> reads one pixel of the sheet and gives back its palette slot (0 to 3). <code>getpal(pal, slot)</code> turns that into a real color.'],
    ['ul', [
      '<b>Which column of the texture (u)?</b> <code>wallX</code> is exactly where along the wall the ray hit, from 0 to 1. Multiply by 16.',
      '<b>Which row (v)?</b> How far down the stripe we are: <code>(y - top) / lineH * 16</code>.',
      'Some faces would show the texture mirrored, so <code>u = 15 - u</code> flips it for those.',
    ]],
    ['code', `let c = getpal(w.pal, sget(tx, ty + v));
for (let s = 0; s < dark; s++) c = SHADE[c];
pset(x, y, c);`],
    ['p', 'Open the SPRITES tab and edit the stone texture (sprites 64, 65, 80, 81). Run the game again and your art is on every stone wall.'],

    ['h2', '6. Fog and shading with a lookup table'],
    ['p', 'We can\'t make a color "a bit darker" with math, because the console only has 32 colors. But the master palette is built from <b>ramps</b>: dark to light runs of the same hue. The <code>SHADE</code> table maps every color to the next-darker color in its ramp. Darkening is just a lookup, repeated:'],
    ['ul', [
      '<code>fog(dist)</code> gives 0 to 3 steps of darkness, depending on distance.',
      'Walls hit on <code>side 1</code> get one more step. Neighbouring faces look different, so corners stand out. This is the classic trick from the original games.',
    ]],
    ['tip', 'Make it scarier: change <code>fog()</code> to darken from distance 1.5 and up, and make the ceiling and floor colors darker too.'],

    ['h2', '7. Sprites in the world'],
    ['p', 'Enemies and items are <b>billboards</b>: flat pictures that always face you. To draw one, <code>project()</code> runs the camera math backwards. It turns the thing\'s position relative to the player into <code>side</code> (how far left or right of the view) and <code>depth</code> (how far ahead), using the inverse of the 2×2 matrix made from <code>plane</code> and <code>dir</code>. Then:'],
    ['code', `screenX = VIEW_W / 2 * (1 + side / depth);   // which column it's centered on
size    = VIEW_H / depth * o.scale;          // nearer = bigger, exactly like walls`],
    ['p', 'Two things make them sit in the world properly:'],
    ['ul', [
      '<b>Painter\'s order</b>: sort things far to near and draw them in that order, so near things cover far ones.',
      '<b>The depth buffer</b>: while casting walls, we saved each column\'s wall distance in <code>zbuf</code>. A sprite column is drawn only if the sprite is closer than the wall in that column. That\'s how a ghoul can be half hidden behind a doorway.',
    ]],
    ['p', 'Slot 0 of a sprite is see-through, so only pixels with <code>slot &gt; 0</code> are drawn. A hurt monster flashes by drawing every pixel in white (color 5) for a few frames.'],

    ['h2', '8. Moving and colliding'],
    ['p', 'The player is a small square (<code>RADIUS = 0.2</code> tiles). <code>hits(x, y)</code> checks its four corners against wall tiles. <code>tryMove()</code> tries the X movement and the Y movement <b>separately</b>. When you walk diagonally into a wall, one axis is blocked but the other still works, so you slide along the wall instead of sticking. Strafing moves along the camera plane, which is sideways.'],
    ['p', 'When a move is blocked, <code>touch()</code> looks at the tile you bumped. A door is opened with <code>mset(tx, ty, 0)</code>: a door is just a wall tile that goes away. A locked door does that only if <code>hasKey</code> is true, and the exit wins the game.'],

    ['h2', '9. Shooting and enemies'],
    ['p', '<b>Hitscan</b>: the spark is instant. <code>shoot()</code> projects every living enemy, keeps the ones that cover the center column and are closer than the wall in that column (<code>zbuf[80]</code>), and hits the nearest. No bullets fly at all.'],
    ['p', 'Each enemy is asleep until <code>canSee()</code> says there\'s a clear line to the player. It checks by stepping along the line between them, 0.2 tiles at a time, testing for walls. After that:'],
    ['table', [['Enemy', 'Behavior'], ['GHOUL', 'walks straight at you; claws for 10 damage when close (with a cooldown)'], ['EYE', 'floats; keeps about 3 tiles away; fires an orb every 1.5 to 2 seconds while it can see you']]],
    ['p', 'Orbs are just more things with a velocity (<code>vx, vy</code>). They vanish when they enter a wall or hit you.'],

    ['h2', '10. Performance'],
    ['p', 'Each frame this cart may call <code>sget</code> and <code>pset</code> around 20,000 times. That\'s fine in JavaScript, but real hardware from that era needed tricks: precomputed tables, drawing the view in a smaller window, or rendering at half resolution. Try one yourself: cast a ray for every <i>second</i> column, and draw each stripe 2 pixels wide.'],

    ['h2', 'Try this'],
    ['ul', [
      '<b>Redesign the level</b> in the MAP tab. Move markers around and add rooms. (The level must stay inside 24×16 tiles, or change <code>LEVEL_W</code> and <code>LEVEL_H</code>.)',
      'Make a <b>new wall texture</b> (say at sprite 76) and add it to <code>WALLS</code>.',
      'Add a <b>new enemy type</b>: a fast, weak one with <code>hp: 1</code> that runs at double speed.',
      '<b>Head bob</b>: add <code>sin(bob) * 2</code> to <code>HALF</code> while walking (you\'ll need to make HALF a variable).',
      '<b>Textured floors</b>: for each row below the horizon, work out the floor\'s distance (<code>HALF / (y - HALF)</code>) and sample a texture. This is how the later games did it.',
      'Add a <b>second level</b> somewhere else in the map, with an exit that loads it.',
    ]],
  ],
};
