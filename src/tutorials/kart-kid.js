// =====================================================================
//  Demo game: KART KID (pseudo-3D racer)
// =====================================================================

import { makeCart, spriteBlock, sfxList } from './util.js';

const CODE = `// =============================================
//  KART KID: a pseudo-3D kart race
// =============================================
// Controls: Z accelerates, X brakes, left/right steer.
// 3 laps against 5 rivals. Stay on the road: grass is slow!
//
// Big ideas in this cart:
//  * PERSPECTIVE: things twice as far away look half as big.
//    One division (scale = DEPTH / distance) makes the whole 3D look.
//  * The road is a list of short SEGMENTS, each with a curve and a height.
//  * Curves are faked by shifting each segment a little more sideways.
//  * Drawing back-to-front, and hiding what's behind hills.

// ---------- tuning knobs ----------
const MAX_SPEED = 40;        // world units per frame (one segment per frame)
const ACCEL = MAX_SPEED / 180;
const BRAKE = MAX_SPEED / 50;
const COAST = MAX_SPEED / 400;
const OFFROAD_MAX = MAX_SPEED / 3;
const STEER = 0.035;         // how fast you move sideways at full speed
const CENTRIFUGAL = 0.2;     // how hard curves push you outwards
const LAPS = 3;

// ---------- the 3D camera ----------
const SEG = 40;              // length of one road segment
const ROAD_W = 600;          // half the road's width
const CAM_H = 500;           // how high the camera is
const DEPTH = 0.84;          // 1 / tan(half the field of view)
const DRAW_DIST = 60;        // how many segments ahead we draw
const HORIZON = 60;          // screen y of the horizon on flat ground
const PLAYER_Z = CAM_H * DEPTH;   // the kart is this far in front of the camera

// The track: [length, curve, hill]. Curve: + bends right, - bends left.
// Hill: + goes up, - goes down. Every piece eases in and out smoothly.
const TRACK = [
  [40, 0, 0], [60, 3, 0], [40, 0, 10], [60, -4, -10], [50, 0, 0],
  [80, 2, 20], [40, 0, -20], [60, -3, 0], [40, 5, 0], [60, 0, 15],
  [60, -2, -15], [50, 4, 10], [50, 0, -10], [80, -3, 0], [40, 0, 0],
];

let segs, trackLen, state, timer, best, newBest;
let pos, speed, playerX, lap, lapTime, raceTime, dist, rivals, skyOffset, count, bump, finishPlace;

function init() {
  best = load("best", 0);   // best race time in frames (0 = none yet)
  buildTrack();
  state = "title";
  timer = 0;
  resetRace();
}

// ---------- building the road ----------
const ease = (a, b, k) => a + (b - a) * ((1 - cos(k * PI)) / 2);   // smooth start and stop

function buildTrack() {
  segs = [];
  let y = 0;
  for (const [len, curve, hill] of TRACK) {
    const enter = flr(len / 4), hold = flr(len / 2), leave = len - enter - hold;
    const y0 = y, y1 = y + hill * SEG;
    for (let i = 0; i < len; i++) {
      const c = i < enter ? ease(0, curve, i / enter) : i < enter + hold ? curve : ease(curve, 0, (i - enter - hold) / leave);
      addSeg(c, ease(y0, y1, (i + 1) / len));
    }
    y = y1;
  }
  // bring the road back down to where it started, so the lap joins up
  for (let i = 0; i < 40; i++) addSeg(0, ease(y, 0, (i + 1) / 40));
  trackLen = segs.length * SEG;

  // scenery: trees along both sides, warning signs before curves
  segs.forEach((s, i) => {
    if (i % 6 === 0) s.sprites.push({ kind: "tree", off: (i % 12 ? -1 : 1) * (1.4 + (i * 7 % 5) / 4) });
    const ahead = segs[i + 10];
    if (i % 20 === 0 && ahead && abs(ahead.curve) > 2) s.sprites.push({ kind: "sign", off: ahead.curve > 0 ? -1.3 : 1.3, flip: ahead.curve > 0 });
  });
}

function addSeg(curve, y2) {
  const prev = segs[segs.length - 1];
  segs.push({ i: segs.length, curve, y1: prev ? prev.y2 : 0, y2, sprites: [], clip: 144 });
}

const segAt = (z) => segs[flr(((z % trackLen) + trackLen) % trackLen / SEG)];

function resetRace() {
  pos = 0;
  speed = 0;
  playerX = 0;
  lap = 1;
  lapTime = 0;
  raceTime = 0;
  dist = 0;
  skyOffset = 0;
  bump = 0;
  // the rivals start in a grid ahead of you
  rivals = [];
  for (let i = 0; i < 5; i++) {
    rivals.push({ dist: PLAYER_Z + 120 + i * 160, off: i % 2 ? -0.5 : 0.5, speed: MAX_SPEED * (0.78 + i * 0.035), pal: 3 + i });
  }
}

// =============================================
//  UPDATE
// =============================================
function update() {
  timer++;
  if (state === "title" || state === "done") {
    if (timer > 40 && btnp("a")) {
      resetRace();
      state = "count";
      count = 180;
      newBest = false;
    }
    return;
  }
  if (state === "count") {
    if (count % 60 === 0) sfx(count === 0 ? 1 : 0);
    if (--count < 0) state = "race";
    return;
  }

  raceTime++;
  lapTime++;
  const seg = segAt(pos + PLAYER_Z);
  const pct = speed / MAX_SPEED;

  // speed
  if (btn("a")) speed += ACCEL;
  else if (btn("b") || btn("down")) speed -= BRAKE;
  else speed -= COAST;
  const offroad = abs(playerX) > 1;
  if (offroad && speed > OFFROAD_MAX) {
    speed -= ACCEL * 2.5;
    if (frame() % 8 === 0) sfx(3);
  }
  speed = clamp(speed, 0, MAX_SPEED);

  // steering, and curves pushing you outwards
  if (btn("left")) playerX -= STEER * pct;
  if (btn("right")) playerX += STEER * pct;
  playerX -= STEER * pct * seg.curve * CENTRIFUGAL;
  playerX = clamp(playerX, -2.2, 2.2);
  skyOffset += seg.curve * pct * 0.6;

  // move forward; crossing the end of the track starts a new lap
  pos += speed;
  dist += speed;
  if (pos >= trackLen) {
    pos -= trackLen;
    if (++lap > LAPS) return finish();
    lapTime = 0;
    sfx(2);
  }

  updateRivals();
  engine(pct);

  watch("speed", flr(speed));
  watch("segment", seg.i + "/" + segs.length);
  watch("curve", seg.curve);
  watch("playerX", playerX);
  watch("place", place());
  hitbox(64, 126, 32, 16, offroad ? 8 : 12);
}

// A buzzing engine note whose pitch follows the speed.
function engine(pct) {
  if (frame() % 6 === 0 && pct > 0.02) sound(0, 26 + flr(pct * 22), 0.11, 0.12, { duty: 0 });
}

function updateRivals() {
  for (const r of rivals) {
    r.dist += r.speed;
    // steer around the car just ahead of it
    for (const o of rivals) {
      if (o !== r && o.dist > r.dist && o.dist - r.dist < SEG * 6 && abs(o.off - r.off) < 0.4) r.off += r.off > o.off ? 0.02 : -0.02;
    }
    r.off = clamp(r.off, -0.8, 0.8);
    // bumping into the player
    const gap = r.dist - (dist + PLAYER_Z);
    if (abs(gap) < SEG * 0.8 && abs(r.off - playerX) < 0.35 && bump === 0) {
      if (gap > 0 && speed > r.speed) speed = r.speed * 0.8;
      playerX += playerX < r.off ? -0.15 : 0.15;
      bump = 20;
      sfx(4);
    }
  }
  if (bump > 0) bump--;
}

// Your position: 1 + how many rivals have gone further than you.
function place() {
  return 1 + rivals.filter((r) => r.dist > dist + PLAYER_Z).length;
}

function finish() {
  state = "done";
  timer = 0;
  finishPlace = place();
  sfx(5);
  if (finishPlace === 1 && (best === 0 || raceTime < best)) {
    best = raceTime;
    newBest = true;
    save("best", best);
  }
}

// =============================================
//  DRAW: projecting the road
// =============================================
// Turn a point in the world into a point on the screen.
// The farther away (dz), the smaller "scale" gets, and everything
// shrinks towards the middle of the screen. That's perspective.
function project(wx, wy, wz, camX, camY, camZ) {
  const dz = wz - camZ;
  const scale = dz > 0.5 ? DEPTH / dz : -1;   // -1 = behind the camera: don't draw
  return {
    x: 80 + scale * (wx - camX) * 80,
    y: HORIZON - scale * (wy - camY) * 72,
    w: scale * ROAD_W * 80,
    scale,
  };
}

// A four-sided shape with flat top and bottom: one line at a time.
function trap(x1, y1, w1, x2, y2, w2, c) {
  const top = max(0, ceil(y2)), bottom = min(143, flr(y1));
  for (let y = top; y <= bottom; y++) {
    const k = (y - y2) / (y1 - y2);
    const x = x2 + (x1 - x2) * k, w = w2 + (w1 - w2) * k;
    rectfill(flr(x - w), y, ceil(w * 2), 1, c);
  }
}

function draw() {
  drawSky();
  const base = segAt(pos);
  const basePct = (pos % SEG) / SEG;
  const pSeg = segAt(pos + PLAYER_Z);
  const pPct = ((pos + PLAYER_Z) % SEG) / SEG;
  const camY = CAM_H + pSeg.y1 + (pSeg.y2 - pSeg.y1) * pPct;   // the camera rides over hills

  // near to far. maxy = the highest screen row drawn so far:
  // a segment that would be drawn below it is hidden behind a hill.
  let maxy = 144;
  let x = 0, dx = -base.curve * basePct;
  for (let n = 0; n < DRAW_DIST; n++) {
    const s = segs[(base.i + n) % segs.length];
    const looped = s.i < base.i;
    const camZ = pos - (looped ? trackLen : 0);
    const camX = playerX * ROAD_W;
    // each segment is shifted sideways by the curves before it: that bends the road
    s.p1 = project(-x, s.y1, s.i * SEG, camX, camY, camZ);
    s.p2 = project(-x - dx, s.y2, (s.i + 1) * SEG, camX, camY, camZ);
    x += dx;
    dx += s.curve;
    s.clip = maxy;
    if (s.p1.scale <= 0 || s.p2.scale <= 0 || s.p2.y >= s.p1.y || s.p2.y >= maxy) continue;
    drawSegment(s);
    maxy = s.p2.y;
  }

  // scenery and rivals, far to near, so near things cover far ones
  for (let n = DRAW_DIST - 1; n > 0; n--) {
    const s = segs[(base.i + n) % segs.length];
    if (!s.p1 || s.p1.scale <= 0) continue;
    for (const sp of s.sprites) {
      const sx = s.p1.x + s.p1.w * sp.off;
      if (sp.kind === "tree") scaled(5, 2, 3, 1, sx, s.p1.y, s.p1.scale * CAM_H * 2.5, s.clip, false);
      else scaled(7, 2, 2, 7, sx, s.p1.y, s.p1.scale * CAM_H * 1.6, s.clip, sp.flip);
    }
    for (const r of rivals) {
      const z = ((r.dist % trackLen) + trackLen) % trackLen;
      if (flr(z / SEG) !== s.i) continue;
      scaled(1, 4, 2, r.pal, s.p1.x + s.p1.w * r.off, s.p1.y, s.p1.scale * CAM_H, s.clip, false);
    }
  }

  // the player's kart: fixed at the bottom, bouncing on grass
  const bounce = abs(playerX) > 1 && speed > 1 ? rndi(2) : (frame() % 8 < 4 && speed > 1 ? 1 : 0);
  spr(1, 64, 126 - bounce, { w: 4, h: 2 });

  drawHud();
}

function drawSegment(s) {
  const p1 = s.p1, p2 = s.p2;
  const alt = flr(s.i / 3) % 2;           // stripes every 3 segments
  rectfill(0, ceil(p2.y), 160, flr(p1.y) - ceil(p2.y) + 1, alt ? 16 : 15);   // grass
  trap(p1.x, p1.y, p1.w * 1.15, p2.x, p2.y, p2.w * 1.15, alt ? 5 : 8);   // red/white kerb
  const start = s.i < 3;                  // the start line is checkered
  trap(p1.x, p1.y, p1.w, p2.x, p2.y, p2.w, start ? (s.i % 2 ? 5 : 1) : alt ? 2 : 3);
  if (alt && !start) trap(p1.x, p1.y, p1.w * 0.04, p2.x, p2.y, p2.w * 0.04, 5);   // middle line
}

// Draw a sprite at any size: read each pixel of the sprite sheet with sget()
// and copy it to the screen, stretched. (spr() can only draw at normal size.)
//   n: top-left sprite, w/h: size in sprites, pal: palette, (cx, by): bottom middle,
//   size: 1 = normal, 2 = double... (scale * CAM_H is exactly 1 where your kart is)
function scaled(n, w, h, pal, cx, by, size, clipY, flip) {
  const sw = w * 8, sh = h * 8;
  const dw = min(240, sw * size), dh = dw * sh / sw;   // size 1 = normal size
  if (dw < 1) return;
  const cols = [0, getpal(pal, 1), getpal(pal, 2), getpal(pal, 3)];
  const x0 = flr(cx - dw / 2), y0 = flr(by - dh);
  const sx0 = (n % 16) * 8, sy0 = flr(n / 16) * 8;
  for (let j = 0; j < dh; j++) {
    const y = y0 + j;
    if (y < 0 || y >= clipY || y > 143) continue;
    const sy = sy0 + flr(j * sh / dh);
    for (let i = 0; i < dw; i++) {
      const x = x0 + i;
      if (x < 0 || x > 159) continue;
      const u = flr(i * sw / dw);
      const c = sget(sx0 + (flip ? sw - 1 - u : u), sy);
      if (c) pset(x, y, cols[c]);
    }
  }
}

function drawSky() {
  cls(21);
  rectfill(0, 30, 160, 20, 20);
  // two rows of hills that slide when the road bends: parallax
  for (let i = 0; i < 2; i++) {
    const off = skyOffset * (i ? 1 : 0.5);
    for (let x = 0; x < 160; x++) {
      const h = (i ? 10 : 16) + sin((x + off) * (i ? 0.07 : 0.035)) * 5 + sin((x + off) * 0.013) * 4;
      line(x, HORIZON - h, x, HORIZON + 30, i ? 15 : 14);
    }
  }
}

function fmt(frames) {
  const s = frames / 60;
  return flr(s / 60) + ":" + String(flr(s % 60)).padStart(2, "0") + "." + flr((s % 1) * 10);
}

function center(s, y, c, scale = 1) {
  print(s, flr(80 - textw(s) * scale / 2), y, c, scale);
}

function drawHud() {
  if (state === "title") {
    rectfill(0, 14, 160, 50, 0);
    center("KART KID", 20, 12, 3);
    center(best ? "BEST WIN " + fmt(best) : "WIN A RACE!", 42, 5);
    if (frame() % 50 < 34) center("PRESS {A} TO RACE", 52, 5);
    return;
  }
  rectfill(0, 0, 160, 9, 0);
  print("LAP " + min(lap, LAPS) + "/" + LAPS, 2, 2, 5);
  print("POS " + (state === "done" ? finishPlace : place()) + "/6", 50, 2, 12);
  print(fmt(raceTime), 96, 2, 5);
  // speed bar
  rectfill(130, 2, 28, 5, 1);
  rectfill(130, 2, flr(28 * speed / MAX_SPEED), 5, speed > MAX_SPEED * 0.9 ? 8 : 16);

  if (state === "count") {
    const n = ceil(count / 60);
    center(n > 0 ? "" + n : "GO!", 40, n > 0 ? 12 : 16, 4);
  }
  if (state === "race" && lap > 1 && lapTime < 90) center("LAP " + lap, 40, 5, 2);
  if (state === "done") {
    rectfill(24, 36, 112, 50, 0);
    rect(24, 36, 112, 50, 12);
    center(["", "1ST!", "2ND", "3RD", "4TH", "5TH", "6TH"][finishPlace], 42, finishPlace === 1 ? 12 : 5, 2);
    center("TIME " + fmt(raceTime), 60, 5);
    center(newBest ? "NEW RECORD!" : finishPlace === 1 ? "" : "WIN TO SET A RECORD", 68, 12);
    if (timer > 40 && frame() % 40 < 26) center("PRESS {A}", 77, 5);
  }
}
`;

export function build() {
  const cart = makeCart('kart kid', CODE, [
    [0, 5, 4, 3],      // P0
    [0, 14, 15, 27],   // P1 trees: dark green, green, trunk
    [0, 1, 8, 5],      // P2 your kart: red  (rivals use P3-P7)
    [0, 1, 20, 5],     // P3 blue rival
    [0, 1, 16, 5],     // P4 green rival
    [0, 1, 12, 5],     // P5 yellow rival
    [0, 1, 24, 5],     // P6 purple rival
    [0, 1, 8, 5],      // P7 red rival; also the sign (red with a white arrow)
  ]);
  // the kart, seen from behind: tyres (1), body (2), helmet (3)
  spriteBlock(cart, 1, 2, [
    '00000000000011111111000000000000',
    '00000000000133333333100000000000',
    '00000000001333333333310000000000',
    '00000000001333311333310000000000',
    '00000000000133333333100000000000',
    '00000000000011111111000000000000',
    '00000011111122222222111111000000',
    '00000122222222222222222222100000',
    '01111222222222222222222222211110',
    '11111211111111111111111111211111',
    '11111212222222222222222222211111',
    '11111222222233333333222222211111',
    '11111122222222222222222222111111',
    '11111101111111111111111111011111',
    '11111100000000000000000000111111',
    '01111000000000000000000000011110',
  ]);
  spriteBlock(cart, 5, 1, [   // tree (16x24)
    '0000000110000000', '0000001221000000', '0000012222100000', '0000122222210000',
    '0001222122221000', '0000122222210000', '0001222222221000', '0012222212222100',
    '0122222222222210', '0001222222221000', '0012222222222100', '0122221222222210',
    '1222222222222221', '0122222222222210', '0011222222221100', '0000111111110000',
    '0000000330000000', '0000000330000000', '0000000330000000', '0000000330000000',
    '0000000330000000', '0000000330000000', '0000000330000000', '0000000330000000',
  ]);
  spriteBlock(cart, 7, 7, [   // curve sign (16x16)
    '0000000000000000', '1111111111111111', '1222222222222221', '1222223222222221',
    '1222233222222221', '1222333333332221', '1223333333332221', '1222333333332221',
    '1222233222222221', '1222223222222221', '1222222222222221', '1111111111111111',
    '0000000110000000', '0000000110000000', '0000000110000000', '0000000110000000',
  ]);
  sfxList(cart, [
    { inst: 1, speed: 6, pitch: [36], vol: [10] },                                // 0 countdown beep
    { inst: 1, speed: 12, pitch: [48], vol: [12] },                               // 1 GO!
    { inst: 2, speed: 3, pitch: [36, 40, 43], vol: [10, 10, 10] },                // 2 new lap
    { inst: 5, speed: 2, pitch: [16, 12], vol: [4, 2] },                          // 3 grass rumble
    { inst: 5, speed: 2, pitch: [34, 28], vol: [12, 6] },                         // 4 bump
    { inst: 2, speed: 5, pitch: [24, 28, 31, 36, 31, 36, 40, 43], vol: [10, 10, 10, 12, 8, 10, 12, 12] }, // 5 finish
  ]);
  return cart;
}

export const lesson = {
  id: 'kart',
  title: 'Kart Kid',
  genre: 'Pseudo-3D racer',
  level: 'Advanced',
  summary: 'Perspective projection, a road of segments, faked curves and hills, scaled sprites.',
  build,
  doc: [
    ['h1', 'Kart Kid: a pseudo-3D racer'],
    ['p', 'Before 3D graphics cards, racing games drew convincing roads with a clever trick: the road is a long list of short flat strips, and each strip is drawn smaller and higher up the screen the farther away it is. Hills and bends come from nudging each strip up or sideways a little. No real 3D at all, hence "pseudo-3D".'],
    ['p', '<b>Controls</b>: Z accelerates, X brakes, left/right steer. Three laps, five rivals. Grass slows you down, and bends push you towards the outside.'],
    ['h2', 'What you\'ll learn'],
    ['ul', [
      'Perspective projection: the one division behind all 3D',
      'Building a track from segments with curves and hills',
      'Faking curves by shifting each segment sideways',
      'Hiding the road behind hills with a "highest row so far" check',
      'Drawing sprites at any size with <code>sget()</code>',
      'Racing logic: laps, positions, rivals',
    ]],

    ['h2', '1. Perspective in one line'],
    ['p', 'Look down a long straight road: the far end looks tiny and sits close to the horizon. The rule is simple: <b>size on screen = real size ÷ distance</b>. Twice as far looks half as big.'],
    ['code', `const scale = DEPTH / dz;          // dz = how far in front of the camera
screenX = 80 + scale * (x - camX) * 80;
screenY = HORIZON - scale * (y - camY) * 72;
roadHalfWidth = scale * ROAD_W * 80;`],
    ['p', 'That\'s <code>project()</code>. As <code>dz</code> grows, <code>scale</code> shrinks, so points slide towards the middle of the screen and the road narrows. <code>DEPTH</code> sets the field of view: bigger means more zoomed in.'],
    ['tip', 'This same division is inside every 3D game ever made, including the raycaster in the Gloomhold lesson.'],

    ['h2', '2. The road is a list of segments'],
    ['p', 'The track is about 900 strips, each <code>SEG</code> = 40 units long. Each strip stores a <code>curve</code> (how much the road bends here) and its height at both ends (<code>y1</code>, <code>y2</code>). <code>buildTrack()</code> makes them from the short <code>TRACK</code> table, easing in and out of every bend and hill with a cosine curve so nothing changes suddenly.'],
    ['p', 'To draw a frame, we project the start and end of each of the next 60 strips and fill the shape between them with <code>trap()</code>: grass across the whole screen, then the red/white kerb, then the road, then the middle line. Alternating colors every 3 strips makes the stripes that show your speed.'],

    ['h2', '3. Curves are a trick'],
    ['p', 'The road never actually turns. Instead, while drawing strips from near to far, we keep a running sideways shift <code>x</code>, and a running change in shift <code>dx</code>:'],
    ['code', `x += dx;          // shift this strip sideways a bit more than the last
dx += s.curve;    // and bend more in a curve`],
    ['p', 'On a straight, <code>curve</code> is 0 and every strip lines up. In a bend the shifts build up, so distant strips drift sideways, which looks exactly like the road curving away. Then <code>CENTRIFUGAL</code> pushes your kart outwards so you have to steer into the bend.'],

    ['h2', '4. Hills, and hiding what\'s behind them'],
    ['p', 'Strips have heights, so going over a crest the road dips away out of sight. We draw near to far and remember <code>maxy</code>, the highest screen row drawn so far. A farther strip that would be drawn <i>below</i> that line is behind the hill, so we skip it. Each strip also saves that line as <code>clip</code>, so trees and karts behind a hill get cut off too.'],

    ['h2', '5. Sprites that grow and shrink'],
    ['p', '<code>spr()</code> draws sprites at their normal size, but a tree should grow as you approach it. <code>scaled()</code> walks over every pixel of the destination rectangle, works out which sprite pixel lands there, reads it with <code>sget()</code> (which gives 0-3) and turns that into a color with <code>getpal()</code>. Scenery and rivals are drawn <b>far to near</b>, so close things cover distant ones.'],

    ['h2', '6. The race'],
    ['p', 'Everything tracks <code>dist</code>, the total distance driven. Rivals just add their speed to theirs, steer around each other, and bump you if you\'re touching. Your place is 1 plus the number of rivals with a bigger <code>dist</code>. Crossing the end of the track array wraps <code>pos</code> to 0 and starts a new lap.'],
    ['p', 'Winning saves your race time with <code>save("best", ...)</code>. Times are counted in frames, and <code>fmt()</code> turns them into minutes, seconds and tenths.'],

    ['h2', 'Tuning table'],
    ['table', [
      ['Constant', 'Default', 'Effect'],
      ['<code>MAX_SPEED</code>', '40', 'Top speed (segments per frame × 40)'],
      ['<code>CENTRIFUGAL</code>', '0.2', 'How hard bends push you out. 0 = on rails'],
      ['<code>DEPTH</code>', '0.84', 'Field of view. 0.5 = wide angle, 1.5 = zoomed in'],
      ['<code>CAM_H</code>', '500', 'Camera height: low feels faster'],
      ['<code>TRACK</code>', '', 'Design your own circuit!'],
    ]],

    ['h2', 'Common bugs'],
    ['ul', [
      '<b>The road flickers or explodes near the camera.</b> Dividing by a distance near 0 gives huge numbers: skip anything with <code>scale <= 0</code>.',
      '<b>Seams at the end of a lap.</b> Strips at the start of the array, seen from the end of the track, need <code>trackLen</code> added to their distance: that\'s the <code>looped</code> check.',
      '<b>Trees show through hills.</b> Clip sprites to the <code>clip</code> row of their segment.',
    ]],

    ['h2', 'Try this'],
    ['ul', [
      'Edit <code>TRACK</code>: add a long hairpin (<code>[80, 6, 0]</code>) or a big jump.',
      'Add a boost pad: a few segments where speed can go over the maximum.',
      'Give rivals rubber-banding: speed up when far behind you, slow down when far ahead.',
      'Draw a tunnel: segments that also draw a dark ceiling.',
    ]],
  ],
};
