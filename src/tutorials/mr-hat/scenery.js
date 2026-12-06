// =====================================================================
//  mr-hat/scenery.js: PART 13 of the cart, painting the worlds
// ---------------------------------------------------------------------
//  The tricks from Lantern Vale, shared by every world: skies made of
//  bands of color that melt into each other with dithering, hills drawn
//  one column at a time from sine waves, mist, light and dark made by
//  reading the screen with pget() and writing a lighter or darker color
//  with pset(), and ground that gets darker the deeper it goes.
//
//  Each world's own scene (its sky, hills, weather and light) lives in
//  scenes/<world>.js. index.js joins this kit and the six scenes onto the
//  end of the cart's code, then adds SCENES, the list drawLevel() uses.
//
//  Everything here is code in a template string: it runs inside the cart.
// =====================================================================

export const SCENERY_KIT = `
// =============================================================
//  PART 13: PAINTING THE WORLDS
// =============================================================
// The sprites are the actors; the world behind them is painted in code,
// with the same tricks as Lantern Vale (see its LEARN lesson):
//   * a sky of color bands, melting into each other with a dither
//   * hills drawn one column at a time from sine waves, lit on one side
//   * mist and light rays: a dither that only covers some pixels
//   * light and dark: read a pixel with pget(), write a lighter or
//     darker color with pset()
// Each world has a scene (PART 14) with up to four parts:
//   back(cx)   the sky and far scenery, before anything else (screen space)
//   light(cx)  glows and shadows, after the map, before the characters
//              (level space: x is a position in the level, like the map's)
//   front(cx)  weather and sparkles, in front of everything (screen space)
//   cycle()    palette cycling: setpal() on a timer
// cx is the camera's x, so far things can scroll slower (parallax).

// For every color, a lighter one and a darker one (the same tables as Lantern Vale).
const LIGHT = [1, 2, 3, 4, 5, 5, 7, 8, 9, 13, 11, 12, 13, 5, 15, 16, 17, 13,
               19, 20, 21, 5, 23, 24, 25, 5, 27, 28, 29, 13, 15, 17];
const DARK = [0, 0, 1, 2, 3, 4, 22, 6, 7, 8, 26, 10, 11, 12, 0, 14, 15, 16,
              22, 18, 19, 20, 0, 22, 23, 24, 0, 26, 27, 28, 0, 30];

// A 4x4 "Bayer" pattern: thresholds that turn an amount from 0 to 1 into a
// dither. dith(x, y, 0.5) is true for half the pixels, spread out evenly.
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const dith = (x, y, amount) => BAYER[(y & 3) * 4 + (x & 3)] < amount * 16;

// Where the screen starts, in the same units pset() and pget() are using
// right now: 0 in screen space, the camera's x in the level.
let viewX = 0;

// A sky: bands of color from the top of the screen down, [first row, color],
// each melting into the next over "soft" rows of dither.
function bands(list, soft = 6) {
  for (let i = 0; i < list.length; i++) {
    const [y0, c] = list[i];
    const y1 = i + 1 < list.length ? list[i + 1][0] : 144;
    rectfill(0, y0, 160, y1 - y0, c);
    if (i + 1 < list.length) {
      const next = list[i + 1][1];
      for (let y = y1 - soft; y < y1; y++) {
        for (let x = 0; x < 160; x++) if (dith(x, y, (y - (y1 - soft)) / soft)) pset(x, y, next);
      }
    }
  }
}

// How high a hill line is at world position wx: a base row plus a few sine
// waves, each [how tall, how long, where it starts].
function hillY(base, waves, wx) {
  let h = base;
  for (const [tall, long, start] of waves) h += sin(wx / long + start) * tall;
  return h;
}

// A range of hills, drawn in screen space. Each column is one line from the
// hill's top down to "bottom". rate: how fast it scrolls with the camera
// (0.1 far away, 0.5 close). edge: a color for the side facing the sun (the
// sun is on the left, so a column higher than the one before it is lit).
// cap and capY: a snow (or sand, or light) color for every column above capY.
function ridge(base, waves, c, cx, rate, edge, cap, capY, bottom = 144) {
  for (let x = 0; x < 160; x++) {
    const wx = x + cx * rate;
    const h = flr(hillY(base, waves, wx));
    const before = flr(hillY(base, waves, wx - 1));
    line(x, h, x, bottom, c);
    if (cap !== undefined && h < capY) line(x, h, x, h + (capY - h) * 0.6, before > h ? cap : DARK[cap]);
    else if (edge !== undefined && before > h) pset(x, h, edge);
  }
}

// A see-through band of one color: thickest in the middle row, fading out
// above and below. Good for mist, haze and the glow of a far city.
function mist(y, half, c, amount) {
  for (let yy = y - half; yy <= y + half; yy++) {
    const a = amount * (1 - abs(yy - y) / (half + 1));
    for (let x = 0; x < 160; x++) if (dith(x, yy, a)) pset(x, yy, c);
  }
}

// A sunbeam: a slanted stripe that lightens everything under it.
// x is where it starts at the top, lean how far it moves right per row.
function beam(x, y0, y1, width, lean, amount) {
  for (let y = y0; y < y1; y++) {
    const a = amount * (1 - (y - y0) / (y1 - y0));           // fades out as it goes down
    const left = flr(x + (y - y0) * lean);
    for (let px = left; px < left + width; px++) {
      if (px >= 0 && px < 160 && dith(px, y, a)) pset(px, y, LIGHT[pget(px, y)]);
    }
  }
}

// glow(): every pixel near (x, y) becomes its LIGHT color. Near the middle
// all of them do; further out, the dither thins the light out. Because it
// lightens whatever is already there, grass glows green and stone glows gray.
function glow(x, y, r, strength = 1.15) {
  x = flr(x); y = flr(y);
  const x0 = max(viewX, x - r), x1 = min(viewX + 159, x + r);
  const y0 = max(10, y - r), y1 = min(143, y + r);
  for (let py = y0; py <= y1; py++) {
    for (let px = x0; px <= x1; px++) {
      const d = sqrt((px - x) ** 2 + (py - y) ** 2) / r;
      if (d <= 1 && dith(px, py, (1 - d) * strength)) pset(px, py, LIGHT[pget(px, py)]);
    }
  }
}

// darken(): the whole level gets darker, except near the lights.
// lights: [{ x, y, r }] in the same units as pset() right now.
function darken(amount, lights) {
  for (let y = 10; y < 144; y++) {
    for (let sx = 0; sx < 160; sx++) {
      const x = sx + viewX;
      let a = amount;
      for (const l of lights) {
        const dx = x - l.x, dy = y - l.y, d2 = dx * dx + dy * dy;
        if (d2 < l.r * l.r) a = min(a, amount * sqrt(d2) / l.r);
      }
      if (a > 0 && dith(x, y, a)) pset(x, y, DARK[pget(x, y)]);
    }
  }
}

// Ground gets darker the deeper it goes: the tile right under the surface
// stays as it is, the next is a little darker (a dither), and deeper still
// darker again. It's what makes the ground look solid instead of flat.
// Runs in level space, after map(), for the tiles on screen.
function groundDepth(dark1 = 0.25, dark2 = 0.5) {
  const tx0 = flr(camX / 8);
  for (let tx = tx0; tx <= tx0 + 20; tx++) {
    for (let ty = 1; ty < LEVEL_H; ty++) {
      if (!fget(tile(tx, ty), 0) || !fget(tile(tx, ty - 1), 0)) continue;
      const deep = fget(tile(tx, ty - 2), 0) ? dark2 : dark1;
      for (let y = ty * 8; y < ty * 8 + 8; y++) {
        for (let x = tx * 8; x < tx * 8 + 8; x++) if (dith(x, y, deep)) pset(x, y, DARK[pget(x, y)]);
      }
    }
  }
}

// The cartoon clouds from Coin Hop: sprites, a third of the camera's speed,
// drifting left on their own. y moves them all up or down.
function drawClouds(cx, drift = 1, y = 0, opts = {}) {
  const d = frame() / 30 * drift;
  for (const c of CLOUDS) {
    let x = (c.x - cx / 3 - d) % 320;
    if (x < -32) x += 320;
    spr(c.n, x, c.y + y, { w: c.w, h: c.h, ...opts });
  }
}

// Each world's sheet has its own far scenery at sprite 96 (4 x 4 tiles): mountains,
// mesas, columns, a skyline, islands. This draws a row of them at a quarter of the
// camera's speed, the way Coin Hop does, standing on a strip of color from row 120 down.
function drawFar(cx, y = 88, strip = WORLDS[LEVELS[current].world].far, opts = {}) {
  camera(cx / 4, 0);
  for (let i = 0; i < 12; i++) spr(96, i * 30 - 10, y + (i % 3) * 5, { w: 4, h: 4, ...opts });
  camera();
  if (strip !== null) rectfill(0, 120, 160, 24, strip);
}

// A cheap repeatable "random" number between 0 and 1 from a whole number:
// the same n always gives the same answer, so scenery made from it doesn't flicker.
function hash(n) {
  n = (n * 374761393) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}
`;

// The list of scenes, in the order of WORLDS (PART 4). Each scenes/*.js
// file defines one of these names.
export const SCENES_LIST = `
// The scenes, in the same order as WORLDS (PART 4).
const SCENES = [FOREST, DESERT, ICE, CAVES, CITY, SKY];
`;
