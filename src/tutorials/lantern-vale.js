// =====================================================================
//  Tutorial: LANTERN VALE (a showcase of detailed retro art)
//  How far can 8x8 tiles, 4-color palettes and 32 colors go?
//  Multi-palette characters, layered sprites, a dithered sky, parallax
//  drawn in code, real lighting with pget/pset, palette cycling and
//  two map layers you walk through.
// =====================================================================

import { makeCart, spriteBlock, flags, pattern, song, seq, rep, sfxList } from './util.js';
import { MAP_W } from '../console/specs.js';

const CODE = `// =============================================
//  LANTERN VALE
// =============================================
// Dusk is falling on the vale. Carry your lantern to the old
// shrine at the end of the valley, and bring 5 embers to light it.
//
// Controls: arrows run, Z jumps (hold it to jump higher).
// Land on a mire blob to pop it. Moths and thorns hurt.
// Lantern posts light up as you pass: they're where you come back.
//
// This cart shows how far the console's art can go:
//   * characters built from several palettes (head and body differ)
//   * layered sprites (the lantern is its own sprite, swinging)
//   * a sunset sky, mountains and pines drawn in code with all 32
//     colors, scrolling at different speeds (parallax)
//   * LIGHT: the glow reads each pixel with pget() and draws a lighter
//     color back with pset()
//   * palette cycling: the water shimmers by changing one palette color
//   * two map layers: grass and moss on the TOP layer, in front of you
//
// Open the LEARN tab ("Lantern Vale") for the full walkthrough.

// ---------- tuning ----------
const LEVEL_W = 100, LEVEL_H = 18;   // the level's size in tiles
const RUN = 1.3, ACCEL = 0.12, FRICTION = 0.8;
const GRAVITY = 0.22, JUMP = -4.1, MAX_FALL = 4;
const HEARTS = 3, EMBERS_NEEDED = 5;

// ---------- sprite numbers (see the SPRITES tab) ----------
const HEAD = 32;                      // the hero's head: 2 tiles wide
const BODY = { idle: 34, run: [36, 38, 40, 42], jump: 44, fall: 46 };
const LANTERN = 64, EMBER = 65, HEART = 66, POST_HEAD = 67, POST_POLE = 83, POST_FOOT = 99;
const MOTH = [72, 74], BLOB = [76, 78];
const SHRINE = 128;                   // 4 x 4 tiles

// ---------- light ----------
// For every color, a lighter one and a darker one. Glows swap each pixel
// for its LIGHT color; night swaps them for their DARK color.
const LIGHT = [1, 2, 3, 4, 5, 5, 7, 8, 9, 13, 11, 12, 13, 5, 15, 16, 17, 13,
               19, 20, 21, 5, 23, 24, 25, 5, 27, 28, 29, 13, 15, 17];
const DARK = [0, 0, 1, 2, 3, 4, 22, 6, 7, 8, 26, 10, 11, 12, 0, 14, 15, 16,
              22, 18, 19, 20, 0, 22, 23, 24, 0, 26, 27, 28, 0, 30];
// A 4x4 "Bayer" pattern: thresholds that turn a 0..1 amount into a dither.
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const dith = (x, y, amount) => BAYER[(y & 3) * 4 + (x & 3)] < amount * 16;

// ---------- the world ----------
let p, embers, moths, blobs, posts, shrine, titlePosts, startX = 0, startY = 0;
let viewCX = 0;
let hearts, got, camX, checkpoint, hurtTime, clock, leaves, flies, finished;
let spots = null;    // where everything starts (read from the map once)

function init() {
  // Turn marker tiles into lists, once, and erase them from the map.
  spots = { embers: [], moths: [], blobs: [], posts: [], shrine: null };
  for (let y = 0; y < LEVEL_H; y++) {
    for (let x = 0; x < LEVEL_W; x++) {
      const t = mget(x, y), at = { x: x * 8, y: y * 8 };
      if (fget(t, 1)) spots.embers.push(at);
      if (fget(t, 2)) spots.moths.push(at);
      if (fget(t, 3)) spots.blobs.push(at);
      if (fget(t, 4)) spots.posts.push(at);
      if (fget(t, 5)) { startX = at.x; startY = at.y; }
      if (fget(t, 6)) spots.shrine = at;
      if (fget(t) & 0b1111110) mset(x, y, 0);   // flags 1-6 mean "marker": erase it
    }
  }
  titlePosts = spots.posts.map((s, i) => ({ ...s, lit: i === 0 }));
  scene(title);
}

function newGame() {
  embers = spots.embers.map((e) => ({ ...e, got: false }));
  moths = spots.moths.map((m, i) => ({ x0: m.x, y0: m.y, x: m.x, y: m.y, w: 12, h: 10, phase: i * 2 }));
  blobs = spots.blobs.map((b) => ({ x: b.x, y: b.y + 2, w: 14, h: 6, vx: 0.3, vy: 0, dead: false, squash: 0 }));
  posts = spots.posts.map((s, i) => ({ x: s.x, y: s.y, lit: i === 0 }));
  shrine = { ...spots.shrine, lit: false };
  checkpoint = posts[0];
  got = 0;
  clock = 0;
  finished = false;
  leaves = [];
  flies = [];
  for (let i = 0; i < 26; i++) flies.push({ x: rnd(LEVEL_W * 8), y: 40 + rnd(70), phase: rnd(6) });
  respawn();
  hearts = HEARTS;
}

function respawn() {
  const at = checkpoint ?? { x: startX, y: startY };
  p = { x: at.x + 2, y: at.y - 8, w: 8, h: 14, vx: 0, vy: 0, face: 1, ground: false, coyote: 0, buffer: 0, step: 0 };
  hurtTime = 60;
  camX = clamp(p.x - 76, 0, LEVEL_W * 8 - 160);
}

// =============================================
//  TITLE
// =============================================
const title = {
  init() { music(0); this.cam = 0; },
  update() {
    this.cam = (this.cam + 0.4) % (LEVEL_W * 8 - 160);
    if (btnp("a") || btnp("start")) { newGame(); scene(playing, "fade"); }
  },
  draw() {
    drawSky(this.cam, 0);
    drawWorld(this.cam, false);
    // darken a band behind the name so it reads
    camera();
    shade(0, 30, 160, 54);
    logo("LANTERN", 40);
    logo("VALE", 60);
    const msg = "PRESS {A} TO BEGIN";
    if (frame() % 60 < 40) outlined(msg, (160 - textw(msg)) / 2, 100, 13);
  },
};

// =============================================
//  PLAYING
// =============================================
const playing = {
  init() {
    say("Dusk is falling on the vale. The old shrine needs 5 embers to stay lit through the night.", "Lumi");
  },
  update() {
    clock++;
    moveHero();
    updateMoths();
    updateBlobs();
    for (const e of embers) {
      if (!e.got && overlap(p, { x: e.x, y: e.y, w: 8, h: 8 })) {
        e.got = true;
        got++;
        sfx(1);
        burst(e.x + 4, e.y + 4, [13, 12, 11], 16, { speed: 1.2 });
      }
    }
    for (const s of posts) {
      if (!s.lit && abs(p.x - s.x) < 8 && abs(p.y - s.y) < 24) {
        s.lit = true;
        checkpoint = s;
        sfx(4);
        burst(s.x + 4, s.y - 12, [13, 12, 11, 10], 20, { speed: 1, gravity: -0.02 });
      }
    }
    // the shrine
    if (!finished && overlap(p, { x: shrine.x, y: shrine.y - 24, w: 32, h: 32 })) {
      if (got >= EMBERS_NEEDED) {
        finished = true;
        shrine.lit = true;
        sfx(4);
        scene(ending, "fade");
      } else if (!talking() && frame() % 90 === 0) {
        say("The shrine is cold. It needs " + (EMBERS_NEEDED - got) + " more ember" + (EMBERS_NEEDED - got === 1 ? "" : "s") + ".", "Lumi");
      }
    }
    updateLeavesAndFlies();
    // the camera glides after you
    camX = lerp(camX, clamp(p.x - 76 + p.face * 16, 0, LEVEL_W * 8 - 160), 0.08);
  },
  draw() {
    const dusk = clamp((camX - 420) / 380, 0, 1) * 0.35;   // the sky darkens as you go
    drawSky(camX, dusk);
    drawWorld(camX, true);
    // for the DEBUG panel (the camera is still on the world here)
    hitbox(p.x, p.y, p.w, p.h, 12);
    for (const b of blobs) if (!b.dead) hitbox(b.x, b.y, b.w, b.h, 8);
    for (const m of moths) hitbox(m.x + 2, m.y + 3, m.w, m.h, 8);
    watch("embers", got + " / " + EMBERS_NEEDED);
    watch("hero", flr(p.x) + ", " + flr(p.y));
    if (dusk > 0) { camera(); darken(dusk, [heroLight()]); }
    drawHud();
  },
};

// =============================================
//  ENDING: the shrine is lit, night falls
// =============================================
const ending = {
  init() {
    this.time = 0;
    camX = clamp(shrine.x - 64, 0, LEVEL_W * 8 - 160);
    p.x = shrine.x - 14; p.y = shrine.y + 2; p.face = 1; p.vx = 0; p.vy = 0;
    save("best", min(load("best", 99999), clock));
  },
  update() {
    this.time++;
    updateLeavesAndFlies(true);
    if (this.time % 20 === 0) burst(shrine.x + 16, shrine.y - 22, [13, 12, 11, 7], 8, { speed: 0.8, gravity: -0.03, life: 50 });
    if (this.time > 120 && (btnp("a") || btnp("start"))) scene(title, "fade");
  },
  draw() {
    const night = min(1, this.time / 150);
    drawSky(camX, 0.35 + night * 0.65);
    drawWorld(camX, true);
    camera();
    darken(0.3 + night * 0.5, [heroLight(), { x: shrine.x + 16 - camX, y: shrine.y - 20, r: 40 }]);
    const secs = flr(clock / 60);
    outlined("THE VALE IS LIT", (160 - textw("THE VALE IS LIT", 2)) / 2, 24, 13, 2);
    outlined("TIME " + flr(secs / 60) + ":" + (secs % 60 < 10 ? "0" : "") + secs % 60, 56, 46, 12);
    if (this.time > 120 && frame() % 60 < 40) outlined("PRESS {A}", 66, 120, 5);
  },
};

// =============================================
//  THE HERO
// =============================================
function moveHero() {
  if (hurtTime > 0) hurtTime--;
  const dir = (btn("right") ? 1 : 0) - (btn("left") ? 1 : 0);
  if (dir) { p.vx = clamp(p.vx + dir * ACCEL, -RUN, RUN); p.face = dir; }
  else p.vx *= FRICTION;
  if (abs(p.vx) < 0.05) p.vx = 0;

  // jumping: a little forgiveness both ways
  p.coyote = p.ground ? 6 : p.coyote - 1;     // just ran off a ledge? you can still jump
  p.buffer = btnp("a") ? 6 : p.buffer - 1;    // pressed jump just before landing? it counts
  if (p.buffer > 0 && p.coyote > 0) {
    p.vy = JUMP; p.buffer = 0; p.coyote = 0;
    sfx(0);
  }
  if (!btn("a") && p.vy < -1.5) p.vy = -1.5;  // let go early for a short hop
  p.vy = min(p.vy + GRAVITY, MAX_FALL);

  const hit = move(p, p.vx, p.vy);
  if (hit.y) p.vy = 0;
  if (hit.x) p.vx = 0;
  if (!p.ground && hit.ground) burst(p.x + 4, p.y + 14, [28, 27], 4, { speed: 0.6, angle: -PI / 2, spread: PI });
  p.ground = hit.ground;
  p.x = clamp(p.x, 0, LEVEL_W * 8 - 8);
  p.step += abs(p.vx) * 0.12;

  // water and thorns (flag 7), or a fall out of the world
  if (fget(mget(flr((p.x + 4) / 8), flr((p.y + 12) / 8)), 7) || p.y > LEVEL_H * 8) hurt(true);
}

function hurt(fell) {
  if (hurtTime > 0 && !fell) return;
  hearts--;
  sfx(3);
  shake(4, 15);
  burst(p.x + 4, p.y + 6, [8, 7, 6], 14);
  if (hearts <= 0) { hearts = HEARTS; respawn(); return; }
  if (fell) respawn();
  else { hurtTime = 90; p.vy = -2.5; p.vx = -p.face * 1.5; }
}

function heroLight() { return { x: p.x + 4 + p.face * 11 - camX, y: p.y + 14, r: 26 }; }

function drawHero() {
  if (hurtTime > 0 && frame() % 8 < 4) return;            // blink while hurt
  const flipX = p.face < 0;
  const running = p.ground && abs(p.vx) > 0.2;
  const body = !p.ground ? (p.vy < 0 ? BODY.jump : BODY.fall)
    : running ? BODY.run[flr(p.step) % 4] : BODY.idle;
  const bob = running ? flr(p.step) % 2 : (frame() % 80 < 40 ? 0 : 1);   // breathe when still
  const sx = p.x - 4, sy = p.y - 2;
  spr(HEAD, sx, sy + bob, { w: 2, flipX });
  spr(body, sx, sy + 8, { w: 2, flipX });
  // the lantern: its own sprite, swinging from the hand
  const swing = running ? sin(p.step * 1.6) * 1.2 : sin(t() * 2) * 0.5;
  spr(LANTERN, (p.face > 0 ? sx + 11 : sx - 3) + swing, sy + 11);
}

// =============================================
//  ENEMIES
// =============================================
function updateMoths() {
  for (const m of moths) {
    m.x = m.x0 + sin(clock / 70 + m.phase) * 28;
    m.y = m.y0 + sin(clock / 23 + m.phase) * 8;
    if (overlap(p, { x: m.x + 2, y: m.y + 3, w: m.w, h: m.h })) hurt(false);
  }
}

function updateBlobs() {
  for (const b of blobs) {
    if (b.dead) continue;
    b.squash = max(0, b.squash - 0.1);
    const hit = move(b, b.vx, 1);
    // turn around at walls and at ledges
    const ahead = b.vx > 0 ? b.x + b.w + 1 : b.x - 1;
    if (hit.x || !solid(ahead, b.y + b.h + 2)) b.vx = -b.vx;
    if (overlap(p, b)) {
      if (p.vy > 0 && p.y + p.h < b.y + 6) {          // landed on top: pop!
        b.dead = true;
        p.vy = JUMP * 0.7;
        sfx(2);
        burst(b.x + 7, b.y + 3, [21, 20, 19], 18, { speed: 1.4, gravity: 0.08 });
      } else hurt(false);
    }
  }
}

// =============================================
//  LEAVES AND FIREFLIES
// =============================================
function updateLeavesAndFlies(swarm) {
  if (rnd() < 0.08) leaves.push({ x: camX + rnd(200), y: -4, vx: -0.2 - rnd(0.3), c: [11, 7, 12, 10][rndi(4)], phase: rnd(6) });
  for (const l of leaves) { l.y += 0.35; l.x += l.vx + sin(l.y / 9 + l.phase) * 0.4; }
  leaves = leaves.filter((l) => l.y < 150);
  for (const f of flies) {
    if (swarm) { f.x = lerp(f.x, shrine.x + 16 + sin(f.phase * 9 + t()) * 30, 0.01); f.y = lerp(f.y, shrine.y - 20 + cos(f.phase * 7 + t()) * 20, 0.01); }
    f.x += sin(t() * 0.8 + f.phase * 3) * 0.25;
    f.y += cos(t() * 0.6 + f.phase * 2) * 0.15;
  }
}

// =============================================
//  DRAWING
// =============================================
function drawWorld(cx, live) {
  viewCX = flr(cx);
  camera(flr(cx), 0);
  // lantern-post poles go behind everything
  for (const s of (posts ?? titlePosts)) drawPost(s);
  map(0, 0, 0, 0, LEVEL_W, LEVEL_H);
  drawRopes();
  if (live) {
    drawShrine();
    // light first, so it brightens the world behind the characters
    glow(p.x + 4 + p.face * 11, p.y + 14, 13);
    for (const s of posts) if (s.lit) glow(s.x + 4, s.y - 12, 16 + sin(t() * 9 + s.x) * 1.5);
    for (const e of embers) if (!e.got) glow(e.x + 4, e.y + 4, 9 + sin(t() * 4 + e.x) * 2);
    if (shrine.lit) glow(shrine.x + 16, shrine.y - 20, 30 + sin(t() * 6) * 2);
    for (const e of embers) if (!e.got) spr(EMBER, e.x, e.y + sin(t() * 3 + e.x) * 1.5);
    for (const b of blobs) if (!b.dead) drawBlob(b);
    for (const m of moths) spr(MOTH[flr(frame() / 6) % 2], m.x, m.y, { w: 2, h: 2 });
    drawHero();
  } else {
    drawShrine();
  }
  maptop(0, 0, 0, 0, LEVEL_W, LEVEL_H);      // grass and moss, in front
  shimmer();
  particles();
  if (leaves) for (const l of leaves) { pset(l.x, l.y, l.c); pset(l.x + 1, l.y + (frame() % 20 < 10 ? 0 : 1), l.c); }
  if (flies) for (const f of flies) {
    const on = sin(t() * 2 + f.phase * 5);
    if (on > 0.3) { pset(f.x, f.y, 13); if (on > 0.7) { pset(f.x - 1, f.y, 12); pset(f.x + 1, f.y, 12); pset(f.x, f.y - 1, 12); pset(f.x, f.y + 1, 12); } }
  }
}

function drawPost(s) {
  spr(POST_POLE, s.x, s.y - 8);
  spr(POST_FOOT, s.x, s.y);
  spr(POST_HEAD, s.x, s.y - 16, s.lit ? {} : { pal: 2 });   // unlit: drawn with the gray palette
  if (s.lit && frame() % 10 < 5) pset(s.x + 4, s.y - 12, 5); // the flame flickers
}

function drawShrine() {
  if (!shrine && !spots.shrine) return;
  const s = shrine ?? spots.shrine;
  spr(SHRINE, s.x, s.y - 24, { w: 4, h: 4 });
  if (s.lit) {
    const f = flr(frame() / 5) % 3;
    circfill(s.x + 16, s.y - 19, 3 + f % 2, 11);
    circfill(s.x + 16, s.y - 20, 2, 12);
    pset(s.x + 16, s.y - 22 - f, 13);
  }
}

function drawBlob(b) {
  const wob = flr(frame() / 14) % 2;
  spr(BLOB[wob], b.x - 1, b.y - 10, { w: 2, h: 2, flipX: b.vx < 0 });
}

// Bridge ropes: a sagging line between the posts of each bridge
function drawRopes() {
  for (const [x0, x1, y] of ROPES) {
    const ax = x0 * 8 + 4, bx = x1 * 8 + 4, ay = y * 8 + 1;
    for (let x = ax; x <= bx; x++) {
      const k = (x - ax) / (bx - ax);
      const sag = 4 * k * (1 - k) * 5;
      pset(x, ay + sag, 27);
      pset(x, ay + sag + 1, 26);
    }
  }
}
const ROPES = [[19, 28, 12], [76, 85, 13]];   // [first post, last post, row]

// Water shimmers: palette 7's brightest color swaps between two blues.
// Every tile using palette 7 changes at once: that's palette cycling.
function shimmer() {
  setpal(7, 3, frame() % 40 < 20 ? 20 : 21);
}

// ---------- the sky, mountains and pines: drawn in code ----------
const SKY = [[0, 22], [24, 23], [44, 24], [60, 9], [76, 11], [90, 12], [100, 13]];
const NIGHT = [[0, 0], [24, 22], [44, 22], [60, 23], [76, 23], [90, 24], [100, 24]];

function drawSky(cx, night) {
  viewCX = 0;
  camera();
  const bands = night > 0.6 ? NIGHT : SKY;
  // bands of color, with a dithered edge between each pair
  for (let i = 0; i < bands.length; i++) {
    const [y0, c] = bands[i], y1 = i + 1 < bands.length ? bands[i + 1][0] : 144;
    rectfill(0, y0, 160, y1 - y0, c);
    if (i + 1 < bands.length) {
      const next = bands[i + 1][1];
      for (let y = y1 - 6; y < y1; y++) for (let x = 0; x < 160; x++) if (dith(x, y, (y - (y1 - 6)) / 6)) pset(x, y, next);
    }
  }
  // stars, twinkling, high up
  for (let i = 0; i < 24; i++) {
    const sx = (i * 53 + 7) % 160, sy = (i * 29) % 34;
    if (sin(t() * 2 + i) > 0.2 - night) pset(sx, sy, i % 3 ? 25 : 5);
  }
  // the setting sun, with a soft halo
  const sunX = 44 - cx * 0.02, sunY = 92;
  if (night < 0.6) {
    glow(sunX, sunY, 26);
    circfill(sunX, sunY, 13, 13);
    circfill(sunX, sunY, 11, 5);
  } else {
    circfill(134, 12, 5, 4); circfill(136, 10, 4, bands[0][1]);   // a crescent moon
  }
  // long thin clouds
  for (let i = 0; i < 6; i++) {
    const w = 18 + (i * 13) % 30;
    const x = ((i * 61 - cx * 0.06 - t() * 2) % 220 + 220) % 220 - 40;
    const y = 30 + (i * 17) % 34;
    rectfill(x, y, w, 1, 25);
    rectfill(x + 4, y + 1, w - 2, 1, i % 2 ? 24 : 9);
  }
  // far mountains, then nearer ones: each column is one line, from its height down
  for (let x = 0; x < 160; x++) {
    const wx = x + cx * 0.12;
    const h = 80 + sin(wx / 29) * 9 + sin(wx / 13 + 2) * 5 + sin(wx / 5) * 1.5;
    const before = 80 + sin((wx - 1) / 29) * 9 + sin((wx - 1) / 13 + 2) * 5 + sin((wx - 1) / 5) * 1.5;
    line(x, h, x, 143, night > 0.6 ? 22 : 23);
    if (h < 76) line(x, h, x, h + (76 - h) * 0.6, before > h ? 5 : 4);   // snow, brighter facing the sun
    else if (before > h) pset(x, h, 24);                                  // a lit ridge
  }
  for (let x = 0; x < 160; x++) {
    const wx = x + cx * 0.28;
    const h = 97 + sin(wx / 23 + 1) * 6 + sin(wx / 9) * 3;
    const before = 97 + sin((wx - 1) / 23 + 1) * 6 + sin((wx - 1) / 9) * 3;
    line(x, h, x, 143, 22);
    if (before > h) pset(x, h, 23);
  }
  // a band of mist between the mountains and the forest
  for (let y = 100; y < 108; y++) for (let x = 0; x < 160; x++) if (dith(x, y, 0.35 - abs(y - 104) * 0.08)) pset(x, y, 24);
  // pines, closer still: they scroll at half the speed of the level
  const off = cx * 0.5;
  for (let i = -1; i < 14; i++) {
    const n = i + flr(off / 14);
    const px = n * 14 - off + ((n * 37) % 7);
    const ph = 22 + (n * 53 % 17 + 17) % 17;
    pine(px, 112, ph);
  }
  rectfill(0, 111, 160, 33, 14);
}

function pine(x, base, height) {
  for (let r = 0; r < height; r++) {
    const y = base - height + r;
    const half = flr(r * 0.28 + (r % 5) * 0.5);   // wider as it goes down, with jagged branches
    line(x - half, y, x + half, y, 14);
    pset(x - half, y, 15);                       // the sunny side
  }
}

// ---------- light and dark ----------
// glow(): every pixel near (x, y) becomes its LIGHT color. Near the middle
// all of them do; further out, a dither pattern thins the light out.
function glow(x, y, r) {
  x = flr(x); y = flr(y);
  const x0 = max(viewCX, x - r);
  const x1 = min(viewCX + 160, x + r);
  const y0 = max(0, y - r);
  const y1 = min(144, y + r);
  for (let py = y0; py <= y1; py++) {
    const dy = py - y;
    for (let px = x0; px <= x1; px++) {
      const dx = px - x;
      const d = sqrt(dx * dx + dy * dy) / r;
      if (d > 1 || !dith(x + dx, y + dy, (1 - d) * 1.15)) continue;
      pset(px, py, LIGHT[pget(px, py)]);
    }
  }
}

// darken(): the whole screen gets darker, except near the lights
function darken(amount, lights) {
  for (let y = 12; y < 144; y++) {
    for (let x = 0; x < 160; x++) {
      let a = amount;
      for (const l of lights) {
        const dx = x - l.x, dy = y - l.y, d2 = dx * dx + dy * dy;
        if (d2 < l.r * l.r) a = min(a, amount * sqrt(d2) / l.r);
      }
      if (dith(x, y, a)) pset(x, y, DARK[pget(x, y)]);
    }
  }
}

// shade(): darken a band (behind the title), fading out at its top and bottom
function shade(x0, y0, w, h) {
  for (let y = y0; y < y0 + h; y++) {
    const edge = min(y - y0, y0 + h - 1 - y) / 6;   // 0 at the edges, 1 after 6 rows
    for (let x = x0; x < x0 + w; x++) if (dith(x, y, edge)) pset(x, y, DARK[pget(x, y)]);
  }
}

// ---------- text and the HUD ----------
function outlined(s, x, y, c, scale = 1) {
  for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]]) print(s, x + dx, y + dy, 0, scale);
  print(s, x, y, c, scale);
}

function logo(s, y) {
  const x = (160 - textw(s, 2)) / 2;
  for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 2], [-1, 1], [1, 1], [-1, 2], [1, 2]]) print(s, x + dx, y + dy, 0, 2);
  print(s, x, y + 1, 11, 2);      // a darker copy 1 pixel lower...
  print(s, x, y, 12, 2);          // ...the main color...
  print(s, x, y - 0.5, 13, 2);
}

function drawHud() {
  camera();
  rectfill(0, 0, 160, 11, 0);
  line(0, 11, 159, 11, 22);
  for (let i = 0; i < EMBERS_NEEDED; i++) spr(EMBER, 3 + i * 9, 2, i < got ? {} : { pal: 2 });
  for (let i = 0; i < HEARTS; i++) spr(HEART, 130 + i * 9, 2, i < hearts ? {} : { pal: 2 });
}
`;

// ---------------------------------------------------------------------
//  The art. Every 8x8 tile picks one of 8 palettes, so each tile has
//  3 colors (+ see-through). A character made of several tiles can use
//  a different palette in each one: that's how the hero gets a blue
//  hood, skin and a red cloak.
// ---------------------------------------------------------------------
const PALETTES = [
  [0, 14, 15, 16],  // P0 grass and moss: dark, mid, light green
  [0, 26, 27, 28],  // P1 earth and wood: dark, mid, light brown
  [0, 1, 2, 3],     // P2 stone (and anything "unlit"): grays
  [0, 18, 19, 29],  // P3 hero's face: dark blue outline, blue hood, skin
  [0, 6, 7, 8],     // P4 hero's cloak: dark wine outline (and legs), red, light red
  [0, 10, 12, 13],  // P5 light: brass, gold, glow
  [0, 6, 7, 11],    // P6 autumn: deep red, red, orange (leaves, moths, flowers, hearts)
  [0, 18, 19, 20],  // P7 water, mire blobs and the back of the hero's hood: dark, mid, light blue
];

// sprite number → [palette, rows]. Rows are any multiple of 8 wide and tall.
const ART = {
  // ---------- terrain (8x8) ----------
  1: [1, [ // dirt
    '22212222',
    '22222132',
    '21222222',
    '22223212',
    '12222222',
    '22212223',
    '23222122',
    '22222222']],
  2: [1, [ // dirt with a pebble
    '22122222',
    '22222212',
    '22213322',
    '22133332',
    '21333312',
    '22111122',
    '12222221',
    '22212222']],
  3: [1, [ // dirt with a root
    '22222122',
    '21222222',
    '22222211',
    '22221132',
    '11111322',
    '23222222',
    '22212222',
    '22222212']],
  4: [1, [ // deep dirt (darker, lower down)
    '21212221',
    '12222212',
    '22121222',
    '21222121',
    '12212222',
    '22221212',
    '21222122',
    '12122212']],
  5: [0, [ // grass cap (TOP layer, over the top dirt tile)
    '33233333',
    '22322232',
    '22222222',
    '12221212',
    '01120101',
    '00010000',
    '00000000',
    '00000000']],
  6: [0, [ // grass cap B
    '33332333',
    '23222322',
    '22222222',
    '21212221',
    '10101210',
    '00000100',
    '00000000',
    '00000000']],
  7: [0, [ // grass tuft (TOP layer, in the air above the ground: you walk through it)
    '00000000',
    '00000000',
    '00000000',
    '00000000',
    '00000300',
    '03000320',
    '03203232',
    '32323232']],
  8: [0, [ // grass tuft B
    '00000000',
    '00000000',
    '00000000',
    '00300000',
    '00320003',
    '30230032',
    '23232323',
    '32222232']],
  9: [2, [ // stone brick
    '33331333',
    '32221322',
    '22221222',
    '11111111',
    '13333333',
    '13222222',
    '12222122',
    '11111111']],
  10: [2, [ // stone brick, worn
    '33331333',
    '32221232',
    '22121222',
    '11111111',
    '13333233',
    '12322222',
    '12222212',
    '11111111']],
  11: [0, [ // moss (TOP layer, over the top brick)
    '33232333',
    '22122212',
    '10010120',
    '00010010',
    '00000000',
    '00000000',
    '00000000',
    '00000000']],
  12: [1, [ // bridge plank
    '33333333',
    '22122222',
    '22222212',
    '11111111',
    '00000000',
    '00000000',
    '00000000',
    '00000000']],
  13: [1, [ // bridge post (in the air above the plank)
    '00011000',
    '00133100',
    '00123100',
    '00122100',
    '00123100',
    '00122100',
    '00123100',
    '00122100']],
  14: [7, [ // water surface
    '00000000',
    '00000000',
    '33000033',
    '23322332',
    '22222222',
    '22212222',
    '21222212',
    '22222222']],
  15: [7, [ // water
    '22122222',
    '22222212',
    '12222222',
    '22221222',
    '21222122',
    '22122221',
    '12221212',
    '21212122']],
  16: [6, [ // thorns
    '00100010',
    '01210121',
    '12321232',
    '01231210',
    '00121100',
    '01232110',
    '12212321',
    '21121212']],
  17: [6, [ // poppies (in the air above the ground; a tuft on the TOP layer covers their stems)
    '00000000',
    '00000000',
    '00220000',
    '02332000',
    '02112022',
    '00220233',
    '00000211',
    '00000022']],
  18: [1, [ // dirt, left edge
    '12222222',
    '12221322',
    '12222222',
    '11222212',
    '12222222',
    '12212223',
    '11222122',
    '12222222']],
  19: [1, [ // dirt, right edge
    '22222221',
    '22213221',
    '22222221',
    '21222211',
    '22222221',
    '32212221',
    '22122211',
    '22222221']],
  20: [0, [ // grass cap, left end
    '03233333',
    '22322232',
    '12222222',
    '01221212',
    '00120101',
    '00010000',
    '00000000',
    '00000000']],
  21: [0, [ // grass cap, right end
    '33332330',
    '23222322',
    '22222221',
    '21212210',
    '10101200',
    '00000100',
    '00000000',
    '00000000']],

  // ---------- the hero: a head strip and body strips (16x8 each) ----------
  32: [7, [ // head. Two tiles, two palettes! Left tile (P7): 1 dark blue, 2 blue, 3 sunlit blue.
           //        Right tile (P3, set in build()): 1 dark blue, 2 blue, 3 skin.
    '0000001111000000',
    '0000113322110000',
    '0011333222221000',
    '0133322222222100',
    '1333222222333310',
    '0112222223313310',
    '0001122223313310',
    '0000012222333100']],
  34: [4, [ // body: idle (outline 1, cloak 2, light edge 3)
    '0000122222221000',
    '0001322222222100',
    '0013322222222210',
    '0133222222222111',
    '0132222222222100',
    '0111111111111000',
    '0000011011000000',
    '0000111011100000']],
  36: [4, [ // run 1: stride
    '0000122222221000',
    '0001322222222100',
    '0013322222222210',
    '1133222222222111',
    '1322222222222100',
    '1111111111111000',
    '0000110000110000',
    '0001110000011100']],
  38: [4, [ // run 2: passing
    '0000122222221000',
    '0001322222222100',
    '0013322222222210',
    '0133222222222111',
    '1332222222222100',
    '1111111111111000',
    '0000001101000000',
    '0000011101100000']],
  40: [4, [ // run 3: the other stride
    '0000122222221000',
    '0001322222222100',
    '0013322222222210',
    '1133222222222111',
    '1322222222222100',
    '1111111111111000',
    '0000011000110000',
    '0001110000111000']],
  42: [4, [ // run 4: passing
    '0000122222221000',
    '0001322222222100',
    '0013322222222210',
    '0133222222222111',
    '1332222222222100',
    '1111111111111000',
    '0000011011000000',
    '0000011001110000']],
  44: [4, [ // jump: legs tucked, cloak flying
    '0000122222221000',
    '0011322222222100',
    '0133322222222210',
    '1332222222222111',
    '1322222222222100',
    '1111111111111000',
    '0000111111000000',
    '0000000000000000']],
  46: [4, [ // fall: cloak billows up
    '1100122222221000',
    '1331322222222100',
    '1333322222222210',
    '0133222222222111',
    '0012222222222100',
    '0001111111111000',
    '0000110001100000',
    '0000110001100000']],

  // ---------- small things (8x8) ----------
  64: [5, [ // the lantern the hero carries
    '00011000',
    '00100100',
    '01111110',
    '01233210',
    '01233210',
    '01222210',
    '01111110',
    '00011000']],
  65: [5, [ // ember
    '00010000',
    '00121000',
    '01232100',
    '12333210',
    '12333210',
    '01232100',
    '00121000',
    '00010000']],
  66: [6, [ // heart
    '01100110',
    '13311221',
    '13222221',
    '12222221',
    '01222210',
    '00122100',
    '00011000',
    '00000000']],
  67: [5, [ // lantern-post head
    '00111100',
    '01222210',
    '11111111',
    '01333310',
    '01323310',
    '01333310',
    '01111110',
    '00122100']],
  83: [1, [ // lantern-post pole
    '00012000',
    '00012000',
    '00013000',
    '00012000',
    '00012000',
    '00013000',
    '00012000',
    '00012000']],
  99: [1, [ // lantern-post foot
    '00012000',
    '00012000',
    '00013000',
    '00012000',
    '00112100',
    '01222210',
    '12322221',
    '11111111']],

  // ---------- enemies (16x16) ----------
  72: [6, [ // moth, wings up
    '0000010000100000',
    '0000001001000000',
    '0110000110000110',
    '1231000110001321',
    '1233101111013321',
    '1223311111133221',
    '0122331111332210',
    '0012231111322100',
    '0001221111221000',
    '0012231111322100',
    '0122310110132210',
    '0123100110013210',
    '0011000000001100',
    '0000000000000000',
    '0000000000000000',
    '0000000000000000']],
  74: [6, [ // moth, wings down
    '0000000000000000',
    '0000010000100000',
    '0000001001000000',
    '0000000110000000',
    '0000001111000000',
    '0111111111111110',
    '1233221111223321',
    '1223322112233221',
    '0122332112332210',
    '0012231111322100',
    '0001221111221000',
    '0000110110110000',
    '0000000110000000',
    '0000000000000000',
    '0000000000000000',
    '0000000000000000']],
  76: [7, [ // mire blob
    '0000000000000000',
    '0000000000000000',
    '0000000000000000',
    '0000000000000000',
    '0000000000000000',
    '0000001111000000',
    '0000112222110000',
    '0001223322221000',
    '0012233222222100',
    '0012332222222100',
    '0122222122122210',
    '0122222122122210',
    '1222222222222221',
    '1222222222222221',
    '1222222222222221',
    '0111111111111110']],
  78: [7, [ // mire blob, squashed
    '0000000000000000',
    '0000000000000000',
    '0000000000000000',
    '0000000000000000',
    '0000000000000000',
    '0000000000000000',
    '0000000000000000',
    '0000011111100000',
    '0001122222211000',
    '0012233222222100',
    '0123322222222210',
    '1222222122122221',
    '1222222122122221',
    '1222222222222221',
    '1222222222222221',
    '0111111111111110']],

  // ---------- the shrine (32x32) ----------
  128: [2, [
    '00000000000011111111000000000000',
    '00000000000133333333100000000000',
    '00000000013333333333331000000000',
    '00000001333333333333333310000000',
    '00000111111111111111111111100000',
    '00000012222222222222222221000000',
    '00000001111111111111111110000000',
    '00000000012222222222221000000000',
    '00000000013211111111231000000000',
    '00000000013210000001231000000000',
    '00000000013210000001231000000000',
    '00000000013210000001231000000000',
    '00000000013211111111231000000000',
    '00000000012222222222221000000000',
    '00000000111111111111111100000000',
    '00000000132222222222223100000000',
    '00000000012222222222221000000000',
    '00000000012321233212321000000000',
    '00000000012222222222221000000000',
    '00000000012212212212221000000000',
    '00000000012222222222221000000000',
    '00000000012321233212321000000000',
    '00000000012222222222221000000000',
    '00000000111111111111111100000000',
    '00000001333333333333333310000000',
    '00000001222222222222222210000000',
    '00000011111111111111111111000000',
    '00000133333333333333333333100000',
    '00000122222222222222222222100000',
    '00001222222222222222222222210000',
    '00012222222222222222222222221000',
    '00111111111111111111111111111100']],

  // ---------- an autumn tree: the trunk (16x16 on P1); the canopy is built from leaf clusters in build() ----------
  157: [1, [
    '0000011223100000',
    '0000012223100000',
    '0000012232100000',
    '0000012232100000',
    '0000012223100000',
    '0000012222100000',
    '0000122223100000',
    '0000122232100000',
    '0000122223100000',
    '0000122232110000',
    '0001222223310000',
    '0012222222321000',
    '0122212222232100',
    '1221100122221210',
    '1210000012210121',
    '0100000001100010']],
};

// A tree canopy made of round leaf clusters, each shaded as if lit from the top-left
// (where the sun is). Clusters drawn later sit in front, so the edges between them
// show: that's what makes it look like bunches of leaves instead of one blob.
// Returns rows of digits: 1 = shadow and outline, 2 = leaves, 3 = sunlit leaves.
function canopy(w, h, clusters) {
  const g = Array.from({ length: h }, () => Array(w).fill(0));
  const owner = Array.from({ length: h }, () => Array(w).fill(-1));
  clusters.forEach(([cx, cy, r], i) => {
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const dx = x - cx, dy = y - cy;
      if (dx * dx + dy * dy > r * r) continue;
      const light = (-dx * 0.5 - dy) / r;         // +1 at the top (a bit to the left), -1 at the bottom
      g[y][x] = light > 0.45 ? 3 : light > 0.3 ? ((x + y) % 2 ? 3 : 2) : light < -0.6 ? 1 : 2;
      owner[y][x] = i;
    }
  });
  // outline: a leaf pixel next to empty space, or next to a cluster drawn in front of it (lower down)
  const out = g.map((row) => row.slice());
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!g[y][x]) continue;
    const edge = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => !(g[y + dy]?.[x + dx]));
    const behind = owner[y + 1]?.[x] > owner[y][x] && owner[y + 1][x] >= 0 && g[y][x] !== 3;
    if (edge || behind) out[y][x] = 1;
  }
  return out.map((row) => row.join(''));
}

// Level markers (drawn in the MAP tab, turned into objects by init()).
// Their sprites carry flags 1-6, so the code can find them with fget().
const MARK = { ember: 65, moth: 72, blob: 76, post: 67, start: 112, shrine: 128 };

// Build the level with a few small helpers, so it reads like a plan.
function buildLevel(cart) {
  const H = 18, W = 100;
  const g = Array.from({ length: H }, () => Array(W).fill('.'));   // '.' air, '#' dirt, 'B' brick...
  const fill = (x0, x1, y0, y1, ch) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) g[y][x] = ch; };
  const ground = (x0, x1, top) => fill(x0, x1, top, H - 1, '#');

  // ---- the walk, left to right ----
  ground(0, 19, 14);                 // the start
  ground(12, 17, 12);                //   a little hill
  fill(19, 19, 14, 17, '#'); fill(28, 28, 14, 17, '#');
  fill(20, 27, 15, 15, '~'); fill(20, 27, 16, 17, 'w');   // a pond...
  fill(19, 28, 14, 14, '=');         //   ...with a bridge over it
  ground(29, 45, 14);                // the ruins
  fill(30, 31, 10, 13, 'B');         //   a pillar
  fill(34, 38, 9, 9, 'B');           //   a ledge
  fill(41, 42, 7, 13, 'B');          //   a tall pillar
  fill(46, 51, 16, 17, '^');         // a thorny pit...
  fill(48, 49, 12, 12, 'B');         //   ...with a stepping stone
  ground(52, 75, 14);                // the hill
  ground(56, 70, 12);
  ground(60, 66, 10);
  fill(76, 85, 16, 17, '^');         // a ravine
  fill(76, 79, 14, 14, '='); fill(82, 85, 14, 14, '=');    //   a broken bridge
  ground(86, 99, 14);                // the shrine's hill
  ground(90, 99, 12);

  // ---- things to find ----
  const put = (x, y, ch) => { g[y][x] = ch; };
  put(2, 13, 'P');
  put(3, 13, 'L'); put(53, 13, 'L'); put(88, 13, 'L');
  put(14, 9, 'e'); put(41, 4, 'e'); put(48, 9, 'e'); put(63, 6, 'e'); put(80, 10, 'e');
  put(34, 5, 'm'); put(55, 7, 'm'); put(80, 7, 'm');
  put(36, 13, 'b'); put(62, 9, 'b'); put(71, 11, 'b'); put(89, 13, 'b');
  put(94, 11, 'S');

  const legend = { '.': 0, '#': 1, 'B': 9, '=': 12, '~': 14, 'w': 15, '^': 16,
    'P': MARK.start, 'L': MARK.post, 'e': MARK.ember, 'm': MARK.moth, 'b': MARK.blob, 'S': MARK.shrine };
  const top = cart.mapTop, map = cart.map;
  const at = (x, y) => (x < 0 || x >= W || y < 0 || y >= H ? '.' : g[y][x]);
  const hash = (x, y) => ((x * 73856093) ^ (y * 19349663)) >>> 0;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const ch = g[y][x];
      let t = legend[ch];
      if (ch === '#') {
        const surface = at(x, y - 1) !== '#';
        const left = at(x - 1, y) !== '#' && at(x - 1, y) !== '=', right = at(x + 1, y) !== '#' && at(x + 1, y) !== '=';
        let depth = 0;
        while (at(x, y - depth - 1) === '#') depth++;
        t = depth >= 2 ? 4 : [1, 1, 2, 3, 1][hash(x, y) % 5];
        if (left && !surface) t = 18;
        if (right && !surface) t = 19;
        if (surface) {
          top[y * MAP_W + x] = left ? 20 : right ? 21 : (hash(x, y) % 2 ? 5 : 6);
          // tufts and poppies in the air above
          const h = hash(x, y) % 7;
          if (at(x, y - 1) === '.' && y > 0) {
            if (h < 3) top[(y - 1) * MAP_W + x] = h === 0 ? 8 : 7;
            if (h === 3) { map[(y - 1) * MAP_W + x] = 17; top[(y - 1) * MAP_W + x] = 7; }
          }
        }
      }
      if (ch === 'B') {
        t = hash(x, y) % 3 ? 9 : 10;
        if (at(x, y - 1) !== 'B') top[y * MAP_W + x] = 11;
      }
      if (ch === '=' && (at(x - 1, y) !== '=' || at(x + 1, y) !== '=') && at(x, y - 1) === '.') map[(y - 1) * MAP_W + x] = 13;
      if (t !== undefined && t !== 0) map[y * MAP_W + x] = t;
    }
  }
  // autumn trees, behind everything (the ground layer, not solid)
  for (const [tx, ty] of [[7, 13], [44, 13], [67, 9]]) {
    for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) map[(ty - 4 + r) * MAP_W + tx - 1 + c] = 104 + r * 16 + c;
    for (let r = 0; r < 2; r++) for (let c = 0; c < 2; c++) map[(ty - 1 + r) * MAP_W + tx + c] = 157 + r * 16 + c;
  }
}

export function build() {
  const cart = makeCart('lantern vale', CODE, PALETTES);
  for (const [n, [pal, rows]] of Object.entries(ART)) spriteBlock(cart, +n, pal, rows);
  cart.spritePal[33] = 3;   // the right half of the head (the face) uses palette 3
  // the hero's head on the left uses... the same palette, but you could give
  // each tile its own: try changing tile 32's palette in the SPRITES tab.
  // start marker
  spriteBlock(cart, MARK.start, 3, ['00000000', '00111100', '01222210', '01233210', '01233210', '01222210', '00111100', '00000000']);
  flags(cart, {
    1: 1, 2: 1, 3: 1, 4: 1, 9: 1, 10: 1, 12: 1, 18: 1, 19: 1,   // flag 0: solid
    14: 0b10000000, 15: 0b10000000, 16: 0b10000000,             // flag 7: hurts (water, thorns)
    [MARK.ember]: 0b10, [MARK.moth]: 0b100, [MARK.blob]: 0b1000,
    [MARK.post]: 0b10000, [MARK.start]: 0b100000, [MARK.shrine]: 0b1000000,
  });
  // [x, y, radius] for each cluster: back ones first, front (lower) ones last
  spriteBlock(cart, 104, 6, canopy(32, 24, [
    [15, 5, 5], [9, 7, 4], [21, 7, 4],
    [6, 11, 5], [15, 10, 5], [25, 11, 5],
    [4, 16, 4], [11, 14, 5], [20, 14, 5], [28, 16, 3],
    [8, 19, 4], [16, 18, 5], [24, 19, 4],
  ]));
  buildLevel(cart);

  sfxList(cart, ['JUMP', 'COIN', 'HIT', 'HURT', 'POWERUP', 'BLIP']);
  // a gentle tune: melody, arpeggio, bass
  const melody = [
    'A4/4 C5/4 E5/4 D5/4 C5/4 A4/4 G4/8',
    'A4/4 C5/4 E5/4 G5/4 E5/8 D5/4 C5/4',
    'F4/4 A4/4 C5/4 A4/4 G4/4 E4/4 A4/8',
    'F4/4 A4/4 C5/4 E5/4 D5/8 -/8',
  ];
  const arp = [
    rep('A3/2 C4/2 E4/2 C4/2', 4),
    rep('C4/2 E4/2 G4/2 E4/2', 4),
    rep('F3/2 A3/2 C4/2 A3/2', 4),
    rep('G3/2 B3/2 D4/2 B3/2', 2) + ' ' + rep('E3/2 G#3/2 B3/2 G#3/2', 2),
  ];
  const bass = ['A2/8 A2/8 E2/8 A2/8', 'C3/8 C3/8 G2/8 C3/8', 'F2/8 F2/8 C3/8 F2/8', 'G2/8 G2/8 E2/8 E2/8'];
  for (let i = 0; i < 4; i++) {
    pattern(cart, i, 0, seq(melody[i]), { duty: 2, vol: 9 });
    pattern(cart, i, 1, seq(arp[i]), { duty: 1, vol: 5 });
    pattern(cart, i, 2, seq(bass[i]), { vol: 10 });
  }
  song(cart, 0, { bpm: 84, order: [0, 1, 2, 3] });
  return cart;
}

export const lesson = {
  id: 'lantern-vale',
  title: 'Lantern Vale',
  genre: 'Art showcase',
  level: 'Intermediate',
  summary: 'How far 8x8 tiles and 4-color palettes can go: multi-palette characters, a painted sky, lighting and parallax.',
  build,
  doc: [
    ['h1', 'Lantern Vale: how far can the art go?'],
    ['p', 'Retromium\'s limits are strict: 8×8 tiles, 4 colors per palette (one of them see-through), 32 colors in total and a 160×144 screen. It\'s easy to think that means blocky, flat, "Atari-looking" games. This cart shows it doesn\'t. Every trick in it is something real handheld artists used in the 90s, and every one of them is a few lines of code or a choice in the SPRITES tab.'],
    ['p', 'Carry your lantern through the valley at dusk, collect 5 embers and bring them to the shrine at the end. Load the cart, press RUN, and play it once before reading on: look at the sky, the water, the light around you, and what happens when you finish.'],
    ['table', [
      ['Key', 'Does'],
      ['Arrows', 'run'],
      ['Z', 'jump (hold it to jump higher)'],
      ['Land on a blob', 'pops it'],
      ['Moths, thorns', 'hurt you. Lantern posts you pass are where you come back'],
    ]],

    ['h2', 'What you\'ll learn'],
    ['ul', [
      'Building a character from <b>several sprites and several palettes</b>',
      'Shading tiles with 3 colors: a light side, a dark side and an outline',
      '<b>Dithering</b>: mixing two colors with a checker pattern to fake a third',
      '<b>Lighting</b> with <code>pget()</code> and <code>pset()</code>: glows and night',
      'Painting a sky, mountains and forest in code, with <b>parallax</b>',
      '<b>Palette cycling</b>: animating water by changing one color',
      'Using both <b>map layers</b> so grass grows in front of the hero',
    ]],

    ['h2', '1. More colors per character: mix palettes'],
    ['p', 'One sprite can only use the 3 colors of its palette. But a character doesn\'t have to be one sprite! Lumi is 16×16: a 16×8 head (sprites 32 and 33) drawn on top of a 16×8 body (34 and 35, or a running frame). Open the SPRITES tab and click them: each tile has its <b>own palette</b>.'],
    ['ul', [
      'Sprite 32, the back of the hood, uses <b>P7</b> (blues).',
      'Sprite 33, the face, uses <b>P3</b> (skin and hair colors).',
      'The bodies use <b>P4</b>: a red cloak.',
      'The lantern is a separate sprite (64) on <b>P5</b>, yellows.',
    ]],
    ['p', 'That\'s four palettes, so 12 colors on one small character, with no tile breaking the rules. <code>spr()</code> uses each tile\'s own palette unless you pass <code>pal</code>, so drawing it stays simple:'],
    ['code', `spr(HEAD, sx, sy + bob, { w: 2, flipX });     // 2 tiles wide: hood + face
spr(body, sx, sy + 8, { w: 2, flipX });       // cloak and legs (idle, run, jump...)
spr(LANTERN, (p.face > 0 ? sx + 11 : sx - 3) + swing, sy + 11);`],
    ['p', 'Because the parts are separate, they can move separately. The head <b>bobs</b> one pixel while running and breathing (<code>bob</code>), and the lantern <b>swings</b> on a sine wave. A single pixel of movement makes a character feel alive.'],
    ['tip', 'In SPRITES, the palette picker under the editor sets a tile\'s palette. Try giving sprite 34-47 palette P0 instead of P4: Lumi gets a green cloak, in every frame, without redrawing anything.'],

    ['h2', '2. Three colors are enough to shade'],
    ['p', 'Look closely at the dirt, bricks and grass. Every tile uses its three colors with a job each:'],
    ['ul', [
      '<b>the darkest color</b> for outlines and cracks: it separates shapes',
      '<b>the middle color</b> for most of the surface',
      '<b>the lightest color</b> only on the side facing the light (here, the sunset on the left and above)',
    ]],
    ['p', 'Using the light color everywhere makes things flat. Keep it to small edges and highlights. Also notice there are four dirt tiles and several grass caps: <code>buildLevel()</code> picks them with a pattern, so the ground never looks like one stamp repeated.'],
    ['p', 'The autumn tree\'s canopy (sprites 104-107, 120-123 and 136-139) is made of round clusters. Each cluster is lit on its top-left, dark on its bottom-right, then the whole shape gets an outline. That\'s the same rule as the tiles, just bigger. <code>canopy()</code> in the build code generates it; you can repaint it by hand in SPRITES.'],

    ['h2', '3. Dithering: a fake extra color'],
    ['p', 'Between two colors you can draw a checkerboard of both. From far away your eye blends them into a color in between. Real handhelds used this everywhere: skies, shadows, glows. Retromium games can do it with a <b>Bayer pattern</b>, a 4×4 grid of the numbers 0-15 in a careful order:'],
    ['code', `const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const dith = (x, y, amount) => BAYER[(y & 3) * 4 + (x & 3)] < amount * 16;`],
    ['p', '<code>dith(x, y, amount)</code> answers "should this pixel be drawn?" With an <code>amount</code> of 0 the answer is always no, with 1 it\'s always yes, and with 0.5 it\'s yes for exactly half the pixels, spread out evenly. <code>x & 3</code> is a quick way to say "x counted 0, 1, 2, 3, 0, 1, ...". Try it: this fades one color into another down the screen.'],
    ['try', `const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const dith = (x, y, amount) => BAYER[(y & 3) * 4 + (x & 3)] < amount * 16;

function draw() {
  cls(22);                              // dark purple
  for (let y = 0; y < 144; y++) {
    for (let x = 0; x < 160; x++) {
      if (dith(x, y, y / 143)) pset(x, y, 11);   // more orange lower down
    }
  }
}`],
    ['p', 'The sunset sky in <code>drawSky()</code> is exactly this: a few bands of color, each with 6 dithered rows where it melts into the next.'],

    ['h2', '4. Light: read a pixel, write a brighter one'],
    ['p', 'The lantern, the embers and the sun all glow. There\'s no special lighting feature: the cart reads what\'s already on the screen with <code>pget(x, y)</code> and draws a lighter color on top with <code>pset()</code>. Two tables say what "lighter" and "darker" mean for each of the 32 colors:'],
    ['code', `const LIGHT = [1, 2, 3, 4, 5, 5, 7, 8, ...];   // LIGHT[c] = a brighter color next to c
const DARK  = [0, 0, 1, 2, 3, 4, 22, 6, ...];  // DARK[c]  = a darker one

function glow(x, y, r) {
  for (let dy = -r; dy <= r; dy++) {
    for (let dx = -r; dx <= r; dx++) {
      const d = sqrt(dx * dx + dy * dy) / r;           // 0 in the middle, 1 at the edge
      if (d > 1 || !dith(x + dx, y + dy, (1 - d) * 1.15)) continue;
      pset(x + dx, y + dy, LIGHT[pget(x + dx, y + dy)]);
    }
  }
}`],
    ['p', 'Near the middle every pixel lights up; further out the dither thins it out. Because it lightens whatever is there, grass glows green, stone glows gray and the sky glows pink, automatically. Order matters: the glows are drawn <b>after</b> the map, so they light it up, but <b>before</b> Lumi and the enemies, so the characters stay crisp on top.'],
    ['p', '<code>darken()</code> is the opposite, for nightfall at the end. Every pixel on the screen becomes its DARK color, except near the lights, where the amount fades to zero. It touches all 23,000 pixels each frame and the whole frame still takes under 2 milliseconds: the console is faster than it looks.'],
    ['tip', 'Make the lantern brighter: find <code>glow(p.x + 4 + p.face * 11, p.y + 14, 13)</code> in the code and change 13 to 24. With LIVE on you\'ll see it while you play.'],

    ['h2', '5. A painted background, in code'],
    ['p', 'The sky, the snowy mountains, the mist and the pine forest aren\'t sprites or map tiles at all. <code>drawSky()</code> draws them with <code>rectfill</code>, <code>line</code> and <code>pset</code>, which can use all 32 colors instead of a palette\'s 3.'],
    ['ul', [
      '<b>Mountains</b>: for each of the 160 columns, a height made by adding three sine waves of different sizes, then one vertical line down from it. Big wave = big shapes, small wave = rocky detail. Tall peaks get snow, and a column that\'s higher than the one on its left gets a sunlit edge.',
      '<b>Pines</b>: <code>pine()</code> draws one line per row, wider as it goes down, with a lighter pixel on the sunny side.',
      '<b>Parallax</b>: each layer scrolls at a different speed. The far mountains move at 0.12× the camera, the near ones at 0.28×, the pines at 0.5×, the level at 1×. Things far away move slowly: that\'s what makes a flat screen feel deep.',
    ]],
    ['code', `const wx = x + cx * 0.12;              // this column, seen from far away
const h = 80 + sin(wx / 29) * 9 + sin(wx / 13 + 2) * 5 + sin(wx / 5) * 1.5;
line(x, h, x, 143, 23);`],

    ['h2', '6. Palette cycling: moving water for free'],
    ['p', 'The pond under the bridge shimmers, but its tiles never change. Instead, <code>shimmer()</code> changes one color of palette 7 every 20 frames:'],
    ['code', `function shimmer() {
  setpal(7, 3, frame() % 40 < 20 ? 20 : 21);
}`],
    ['p', 'Every pixel drawn with that palette slot flickers between two light blues: water ripples, on every water tile, with one line. Palettes are read at the moment something is drawn, so you can change them between draws for all sorts of effects: flashing enemies, lights switching on, a sunset tinting everything.'],

    ['h2', '7. Two map layers: walking through the grass'],
    ['p', 'Open the MAP tab and switch between the GROUND and TOP layers. The ground, bricks and bridge are on GROUND. The grass tufts, poppies and moss are on <b>TOP</b>. <code>drawWorld()</code> draws GROUND, then the hero and enemies, then TOP. So the grass is drawn <b>over</b> Lumi\'s feet and they really seem to walk through it.'],
    ['p', 'Small things in front of the player are one of the cheapest ways to add depth. Paint a few more tufts on the TOP layer and run again.'],

    ['h2', '8. Small touches that add up'],
    ['ul', [
      'Falling <b>leaves</b> and <b>fireflies</b> drift on sine waves. At the end, the fireflies swarm to the shrine.',
      'Lantern posts light up as you pass, and become your checkpoint.',
      'The text on the title and the ending is drawn 8 times in black around itself, for an outline, and the logo has a darker copy one pixel lower, for a 3D edge.',
      'Moths flap in two frames on a path made of two sine waves. Blobs turn around at walls and at the edges of ledges.',
    ]],
    ['p', 'None of these is hard on its own. Detailed-looking games are mostly <b>many small details</b>, each a few lines long.'],

    ['h2', 'Make it yours'],
    ['ul', [
      'Make the dusk darker: in the playing scene\'s <code>draw()</code>, change the <code>0.35</code> at the end of the <code>dusk</code> line to <code>0.7</code>.',
      'Change the sunset: the <code>SKY</code> list is pairs of [row where a band starts, color]. Try greens and blues for an alien world.',
      'Redraw Lumi in SPRITES. Keep the outline dark and the light color only on top and left, and it will fit in.',
      'Add another layer of parallax, like hills at 0.4× between the mountains and the pines.',
    ]],
  ],
};
