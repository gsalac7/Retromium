// =====================================================================
//  elyria/code.js: the code that runs inside the Elyria cart
// ---------------------------------------------------------------------
//  A starter for a top-down sword adventure: walk around a meadow, swing
//  the sword at goblins, lose a heart if one catches you. It's small on
//  purpose, so it's easy to read and to grow into a whole game.
//  Everything below is a template string: it runs inside the cart.
// =====================================================================

export const CODE = `// =============================================
//  ELYRIA: a top-down sword adventure (starter)
//  Arrows walk, Z swings the sword.
// =============================================

// ---------- numbers to play with ----------
const SPEED = 1;          // how fast she walks, in pixels per frame
const SWING = 16;         // how long a sword swing lasts, in frames
const HEARTS = 3;         // hearts at the start
const GOBLIN_SPEED = 0.45; // how fast a goblin chases you
const GOBLIN_SIGHT = 56;  // how close you must be before a goblin notices you
const WORLD_W = 48, WORLD_H = 36;   // the meadow's size in tiles

// ---------- where the pictures are on the sprite sheet ----------
// Each heroine pose is 3 layers side by side: hair at n, skin at n + 2,
// cloth at n + 4. Each layer is 16x16 and has its own palette (2, 3, 4).
const HERO = { down: 80, downStep: 86, up: 112, upStep: 118,
  side: 144, sideStep: 150, sideStep2: 176,
  slashDown: 182, slashUp: 208, slashSide: 214 };
const GOBLIN = { walk0: 48, walk1: 52, hurt: 56 };   // 2 layers: skin at n, gear at n + 2
const SWORD_UP = 22, SWORD_SIDE = 23, SWING_DOWN = 25, SWING_SIDE = 27, SPARK = 29;
const CLUB = 60, HEART = 16, HEART_EMPTY = 17;

let p, goblins, camX, camY, respawnTimer;
let beaten = 0, best = 0;   // goblins beaten this time, and the most ever (saved)

function init() {
  best = load("best", 0);
  newGame();
}

function newGame() {
  // x, y, w, h is a small box around her FEET. In a top-down game the feet
  // are what bump into bushes, so her head can overlap things behind her.
  p = { x: 188, y: 150, w: 8, h: 6, face: "down", step: 0, swing: 0,
        hearts: HEARTS, hurt: 0, kx: 0, ky: 0 };
  goblins = [goblin(120, 90), goblin(290, 120), goblin(250, 230)];
  respawnTimer = 0;
  beaten = 0;
}

function goblin(x, y) {
  return { x, y, w: 8, h: 6, hp: 3, hurt: 0, kx: 0, ky: 0,
           dx: 0, dy: 0, think: 0, step: 0 };
}

// =============================================
//  UPDATE
// =============================================
function update() {
  updateHero();
  for (const g of goblins) updateGoblin(g);
  goblins = goblins.filter((g) => g.hp > 0);

  // a test enemy that never runs out: when they're all gone, more arrive
  if (goblins.length === 0 && ++respawnTimer > 120) {
    goblins = [goblin(60, 60), goblin(330, 60), goblin(200, 250)];
    respawnTimer = 0;
  }

  // the camera follows her, but never shows past the edge of the meadow
  camX = clamp(p.x + 4 - 80, 0, WORLD_W * 8 - 160);
  camY = clamp(p.y - 72, 0, WORLD_H * 8 - 144);

  // for the DEBUG panel under the console
  watch("hearts", p.hearts);
  watch("goblins", goblins.length);
}

function updateHero() {
  if (p.hurt > 0) p.hurt--;

  // knockback: pushed away from what hit her, slowing down each frame
  if (abs(p.kx) + abs(p.ky) > 0.1) {
    move(p, p.kx, p.ky);
    p.kx *= 0.8; p.ky *= 0.8;
  }

  // while she swings she stands still: the swing is a commitment
  if (p.swing > 0) {
    p.swing--;
    if (p.swing === SWING - 5) hitGoblins();   // the blade lands on the 5th frame
    return;
  }

  let dx = 0, dy = 0;
  if (btn("left")) dx -= 1;
  if (btn("right")) dx += 1;
  if (btn("up")) dy -= 1;
  if (btn("down")) dy += 1;

  // face the way she's walking. Up and down win a tie, so walking
  // diagonally she looks up or down, not sideways.
  if (dx < 0) p.face = "left";
  if (dx > 0) p.face = "right";
  if (dy < 0) p.face = "up";
  if (dy > 0) p.face = "down";

  // walking diagonally would be faster (1.41 pixels a frame), so slow it down
  const s = dx !== 0 && dy !== 0 ? SPEED * 0.71 : SPEED;
  move(p, dx * s, dy * s);
  p.step = dx || dy ? p.step + 1 : 0;

  if (btnp("a")) {
    p.swing = SWING;
    sfx(0);
  }
}

// The box the blade covers, in front of whichever way she faces.
function bladeBox() {
  if (p.face === "down") return { x: p.x - 4, y: p.y + 2, w: 16, h: 14 };
  if (p.face === "up") return { x: p.x - 4, y: p.y - 24, w: 16, h: 16 };
  if (p.face === "right") return { x: p.x + 6, y: p.y - 12, w: 14, h: 18 };
  return { x: p.x - 12, y: p.y - 12, w: 14, h: 18 };
}

function hitGoblins() {
  const blade = bladeBox();
  for (const g of goblins) {
    // the goblin's whole body counts, not just its feet
    if (g.hurt > 0 || !overlap(blade, { x: g.x - 2, y: g.y - 10, w: 12, h: 16 })) continue;
    g.hp--;
    g.hurt = 20;
    const [ax, ay] = away(p, g);
    g.kx = ax * 3; g.ky = ay * 3;
    shake(1.5, 6);
    burst(g.x + 4, g.y - 2, [5, 4, 31], 8, { speed: 1.2, life: 14 });
    sfx(g.hp > 0 ? 1 : 2);
    if (g.hp <= 0) {
      burst(g.x + 4, g.y - 2, [31, 15, 30], 20, { speed: 1.5, life: 24 });
      beaten++;
      if (beaten > best) { best = beaten; save("best", best); }
    }
  }
}

// A step of length 1 pointing from a to b.
function away(a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const d = max(1, sqrt(dx * dx + dy * dy));
  return [dx / d, dy / d];
}

function updateGoblin(g) {
  if (g.hurt > 0) g.hurt--;
  if (abs(g.kx) + abs(g.ky) > 0.1) {
    move(g, g.kx, g.ky);
    g.kx *= 0.8; g.ky *= 0.8;
    return;
  }

  // close enough to see her? chase. Otherwise wander, picking a new
  // direction every second or two.
  const [ax, ay] = away(g, p);
  const near = abs(p.x - g.x) + abs(p.y - g.y) < GOBLIN_SIGHT;
  if (near) {
    g.dx = ax * GOBLIN_SPEED; g.dy = ay * GOBLIN_SPEED;
  } else if (--g.think <= 0) {
    const a = rnd(1) * 6.28;
    const idle = rnd(1) < 0.4;
    g.dx = idle ? 0 : cos(a) * 0.3;
    g.dy = idle ? 0 : sin(a) * 0.3;
    g.think = 60 + rndi(60);
  }
  move(g, g.dx, g.dy);
  if (g.dx || g.dy) g.step++;

  // touching her? she loses a heart and is pushed back
  if (p.hurt === 0 && overlap(p, g)) {
    p.hearts--;
    p.hurt = 60;
    p.kx = ax * 3; p.ky = ay * 3;
    shake(2, 8);
    sfx(3);
    if (p.hearts <= 0) newGame();
  }
}

// =============================================
//  DRAW
// =============================================
function draw() {
  // the map: the ground, then the TOP layer (flowers, bushes, the grass
  // along the path). Both go under the characters.
  camera(camX, camY);
  const tx = flr(camX / 8), ty = flr(camY / 8);
  map(tx, ty, tx * 8, ty * 8, 21, 19);
  maptop(tx, ty, tx * 8, ty * 8, 21, 19);

  // Characters lower on the screen are closer to you, so draw them last:
  // sort everyone by the y of their feet.
  const actors = [...goblins, p].sort((a, b) => a.y - b.y);
  for (const a of actors) {
    shadow(a);
    hitbox(a.x, a.y, a.w, a.h);       // switch on HITBOXES in DEBUG to see the feet boxes
    if (a === p) drawHero(); else drawGoblin(a);
  }

  camera();
  drawHud();
}

// A soft oval shadow under the feet: dither the ground a step darker.
function shadow(a) {
  for (let y = 0; y < 3; y++) {
    for (let x = -1; x < 10; x++) {
      const px = flr(a.x) + x, py = flr(a.y) + 4 + y;
      if ((px + py) % 2 === 0 && (y === 1 || (x > 0 && x < 8))) pset(px, py, 14);
    }
  }
}

// Draw a character made of layers: the same spot, one layer per palette.
function layered(n, count, x, y, flipX) {
  for (let i = 0; i < count; i++) spr(n + i * 2, x, y, { w: 2, h: 2, flipX });
}

function drawHero() {
  if (p.hurt > 0 && frame() % 6 < 3) return;   // blink while hurt
  const sx = flr(p.x) - 4, sy = flr(p.y) - 10;  // the 16x16 picture around her feet
  const side = p.face === "left" || p.face === "right";
  const flipX = p.face === "left";

  if (p.swing > 0) { drawSwing(sx, sy, side, flipX); return; }

  // walking: 4 pictures, a new one every 8 frames
  const f = flr(p.step / 8) % 4;
  let pose, flip = flipX;
  if (side) pose = [HERO.sideStep, HERO.side, HERO.sideStep2, HERO.side][f];
  else {
    const base = p.face === "up" ? "up" : "down";
    pose = f % 2 === 0 ? HERO[base] : HERO[base + "Step"];
    if (f === 3) flip = true;         // the other foot: the same picture, mirrored
  }
  if (p.step === 0) pose = side ? HERO.side : HERO[p.face === "up" ? "up" : "down"];
  const bob = p.step > 0 && f % 2 === 1 ? -1 : 0;   // a little lift on each step

  // the sword in her hand: behind her when she faces away
  if (p.face === "up") spr(SWORD_UP, sx + 11, sy - 3 + bob, { h: 2 });
  if (side) spr(SWORD_UP, flipX ? sx + 9 : sx - 1, sy - 3 + bob, { h: 2 });
  layered(pose, 3, sx, sy + bob, flip);
  if (p.face === "down") spr(SWORD_UP, sx - 3, sy - 2 + bob, { h: 2 });
}

// A swing has three parts: a short wind-up, the strike (with a bright arc),
// and the follow-through. Holding the strike longer than the wind-up is
// what makes it feel heavy.
function drawSwing(sx, sy, side, flipX) {
  const t = SWING - p.swing;          // frames since the swing started
  const strike = t >= 3 && t < 10;
  if (p.face === "down") {
    layered(HERO.slashDown, 3, sx, sy, false);
    if (t < 3) spr(SWORD_UP, sx + 4, sy - 6, { h: 2 });
    else spr(SWORD_UP, sx + 4, sy + 11, { h: 2, flipY: true });
    if (strike) spr(SWING_DOWN, sx, sy + 6, { w: 2, h: 2 });
  } else if (p.face === "up") {
    if (t < 3) spr(SWORD_UP, sx + 4, sy + 6, { h: 2, flipY: true });
    else spr(SWORD_UP, sx + 4, sy - 13, { h: 2 });
    if (strike) spr(SWING_DOWN, sx, sy - 16, { w: 2, h: 2, flipY: true });
    layered(HERO.slashUp, 3, sx, sy, false);
  } else {
    const ahead = flipX ? -1 : 1;
    layered(HERO.slashSide, 3, sx, sy, flipX);
    if (t < 3) spr(SWORD_UP, flipX ? sx + 9 : sx - 1, sy - 6, { h: 2 });
    else spr(SWORD_SIDE, sx + ahead * 13, sy + 6, { w: 2, flipX });
    if (strike) spr(SWING_SIDE, sx + ahead * 9, sy - 2, { w: 2, h: 2, flipX });
  }
}

function drawGoblin(g) {
  const sx = flr(g.x) - 4, sy = flr(g.y) - 10;
  const flipX = p.x < g.x;                            // look at her
  if (g.hurt > 0) {
    if (frame() % 4 < 2) layered(GOBLIN.hurt, 2, sx, sy, flipX);
    return;
  }
  const pose = flr(g.step / 10) % 2 ? GOBLIN.walk1 : GOBLIN.walk0;
  const bob = flr(g.step / 10) % 2;
  spr(CLUB, flipX ? sx - 3 : sx + 11, sy + 1 + bob, { h: 2, flipX });
  layered(pose, 2, sx, sy, flipX);
}

function drawHud() {
  for (let i = 0; i < HEARTS; i++) spr(i < p.hearts ? HEART : HEART_EMPTY, 3 + i * 9, 3);
  const text = beaten + " BEST " + best;
  print(text, 157 - text.length * 4, 4, 1);   // a dark shadow first...
  print(text, 156 - text.length * 4, 3, 5);   // ...then the white text on top
}
`;
