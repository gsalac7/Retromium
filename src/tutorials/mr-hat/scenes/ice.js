// =====================================================================
//  mr-hat/scenes/ice.js: Frosty Peaks, painted (PART 14 of the cart)
// ---------------------------------------------------------------------
//  A clear, cold evening: a deep blue sky that pales toward the
//  mountains, stars twinkling at the top, the northern lights waving
//  high up, sharp snowy peaks in two rows, a frozen lake with a
//  glint, snowy pines, snow falling in front, and the ice ground
//  sparkling here and there.
//  Uses the painting kit in ../scenery.js. This is code in a template
//  string: it runs inside the cart.
// =====================================================================

export default `
// ---------- Frosty Peaks: a clear, cold evening ----------
// Cold scenes use blues, and keep the warm colors (red, yellow) for the
// hero and the coins, so they jump out of the picture.
const ICE = {
  back(cx) {
    bands([[10, 18], [36, 19], [64, 20], [92, 21]], 8);   // night blue at the top, pale at the horizon
    // stars: only in the dark band at the top, each blinking on its own beat
    for (let i = 0; i < 18; i++) {
      const sx = flr(hash(i) * 160), sy = 11 + flr(hash(i + 40) * 22);
      const on = sin(t() * (1 + hash(i + 80)) + i * 2);
      if (on > -0.3) pset(sx, sy, on > 0.7 ? 5 : 3);
    }
    iceAurora(cx);
    // far peaks: nearly the color of the sky, because there's a lot of cold air in between
    icePeaks(88, 38, 1, cx, 0.06, 21, 19, 5, 21, 66);
    mist(90, 6, 21, 0.35);
    // nearer peaks: gray rock and white snow, scrolling a little faster
    icePeaks(106, 24, 7, cx, 0.16, 3, 2, 5, 4, 94);
    mist(108, 4, 21, 0.4);
    iceLake(cx);
    // a band of snowy pines, nearer still
    const off = cx * 0.42;
    for (let i = -1; i < 14; i++) {
      const n = i + flr(off / 12);
      const px = n * 12 - off + flr(hash(n + 5) * 5);
      icePine(px, 121, 12 + flr(hash(n + 61) * 12));
    }
  },
  light(cx) {
    groundDepth(0.2, 0.45);
    iceSparkles();
  },
  front(cx) {
    // falling snow in two depths. Like the forest's leaves, each flake's place comes
    // from the time and its number, so there's no list of flakes to keep.
    // Far flakes: tiny, slow, and they barely move when the camera does.
    for (let i = 0; i < 26; i++) {
      const fall = (frame() * (0.18 + hash(i) * 0.12) + hash(i + 9) * 144) % 140;
      const x = ((hash(i + 3) * 180 + sin(fall / 18 + i) * 5 - cx * 0.3) % 170 + 170) % 170 - 5;
      pset(x, 10 + fall, 4);
    }
    // Near flakes: bigger, faster, and they rush past as the camera moves
    for (let i = 0; i < 7; i++) {
      const fall = (frame() * (0.5 + hash(i + 20) * 0.3) + hash(i + 29) * 144) % 140;
      const x = ((hash(i + 23) * 190 + sin(fall / 12 + i) * 9 - cx * 1.1) % 190 + 190) % 190 - 15;
      const y = 10 + fall;
      pset(x, y, 5); pset(x + 1, y, 5); pset(x, y + 1, 5); pset(x + 1, y + 1, 21);
    }
  },
};

// Sharp mountains: each peak is a triangle (it rises in a straight line, then falls),
// with a height picked by hash() so every peak is different. Two rows of triangles,
// a wide one and a narrow one, are mixed with max() to make a jagged range.
// The sun has gone down on the left, so the left slopes are lit and the right ones in shade.
function icePeakY(base, size, seed, wx) {
  let h = 0;
  for (const [w, tall, shift] of [[size, 1, 0], [size * 0.43, 0.55, 17]]) {
    const at = (wx + shift) / w;
    const n = flr(at), f = at - n;                         // which peak, and how far across it
    const top = (0.3 + hash(n * 7 + seed + shift) * 0.7) * size * tall;
    h = max(h, top * (1 - abs(f * 2 - 1)));              // up, then down: a triangle
  }
  return base - h + sin(wx / 3) * 0.7;                    // a little roughness on the rock
}

function icePeaks(base, size, seed, cx, rate, lit, shade, snow, snowShade, snowY) {
  let before = icePeakY(base, size, seed, cx * rate - 1);
  for (let x = 0; x < 160; x++) {
    const h = icePeakY(base, size, seed, x + cx * rate);
    const sunny = h <= before;                            // going up from left to right faces the sun
    line(x, h, x, 144, sunny ? lit : shade);
    if (h < snowY) line(x, h, x, h + (snowY - h) * 0.7, sunny ? snow : snowShade);   // the snow cap
    before = h;
  }
}

// The northern lights: see-through curtains whose height waves with sin().
// A curtain is brightest along its bottom edge and fades out going up (a dither
// that gets thinner row by row), and some columns reach higher than others,
// so it looks like folds of light hanging in the sky.
function iceAurora(cx) {
  const time = t() * 0.4;
  //   [bottom row, how tall, edge color, curtain color, how bright]
  for (const [base, tall, edge, c, amount] of [[34, 14, 16, 15, 0.7], [22, 9, 21, 20, 0.45]]) {
    for (let x = 0; x < 160; x++) {
      const wx = x + cx * 0.03;                                         // so far away it hardly scrolls
      const y0 = flr(base + sin(wx / 37 + time) * 6 + sin(wx / 13 - time * 1.7) * 2);
      const glowing = amount * (0.55 + sin(wx / 23 + time * 2) * 0.45);   // brighter in places
      const high = tall + flr(sin(wx / 6 + time * 3) * 3);              // the folds
      if (dith(x, y0, glowing * 1.5)) pset(x, y0, edge);
      if (dith(x, y0 - 1, glowing)) pset(x, y0 - 1, edge);
      for (let k = 2; k < high; k++) if (dith(x, y0 - k, glowing * (1 - k / high))) pset(x, y0 - k, c);
    }
  }
}

// A frozen lake at the feet of the mountains: pale ice with thin lines of light
// that slide slowly by, like the sky reflected in it.
function iceLake(cx) {
  rectfill(0, 112, 160, 10, 20);
  for (let i = 0; i < 6; i++) {
    const w = 6 + flr(hash(i + 70) * 16);
    const x = ((hash(i + 50) * 200 - cx * 0.35) % 200 + 200) % 200 - 30;
    const y = 113 + flr(hash(i + 90) * 7);
    line(x, y, x + w, y, 21);
  }
  if (frame() % 90 < 6) pset(flr(((60 - cx * 0.35) % 160 + 160) % 160), 115, 5);   // a glint
}

// A snowy pine: a cold blue cone (blue, not green: it's far off in the evening air) with snow resting on the end of every branch.
function icePine(x, base, height) {
  for (let r = 0; r < height; r++) {
    const y = base - height + r;
    const half = flr(r * 0.3 + (r % 4) * 0.5);
    line(x - half, y, x + half, y, 19);
    if (r % 4 === 3) { pset(x - half, y - 1, 21); pset(x + half, y - 1, 20); }   // snow on the branches
  }
  pset(x, base - height, 21);
}

// Ice sparkles: a few spots on top of the ice catch the light for a moment.
// Which spots, and when, comes from hash(), so they twinkle without a list to keep.
function iceSparkles() {
  const tx0 = flr(camX / 8);
  for (let tx = tx0; tx <= tx0 + 20; tx++) {
    for (let ty = 1; ty < LEVEL_H; ty++) {
      if (!fget(tile(tx, ty), 0) || fget(tile(tx, ty - 1), 0)) continue;   // only the top of the ground
      const h = hash(tx * 31 + ty);
      if ((frame() + flr(h * 997)) % 70 > 8) continue;                     // twinkle now and then
      const x = tx * 8 + 1 + flr(h * 6), y = ty * 8 + 1 + flr(hash(tx + ty * 7) * 3);
      pset(x, y, 5);
      if ((frame() + flr(h * 997)) % 70 > 2 && (frame() + flr(h * 997)) % 70 < 6) {   // brightest moment: a little cross
        pset(x - 1, y, 21); pset(x + 1, y, 21); pset(x, y - 1, 21); pset(x, y + 1, 21);
      }
    }
  }
}
`;
