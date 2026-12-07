// =====================================================================
//  mr-hat/scenes/sky.js: Cloud Kingdom, painted (PART 14 of the cart)
// ---------------------------------------------------------------------
//  The grand finale, high above everything: a deep blue sky that pales
//  toward the horizon, a big sun with soft beams, floating islands far
//  away in the haze, and a sea of clouds far below that drifts past in
//  two layers. In front, a few wind streaks blow by.
//  The play platforms are white clouds, so everything painted here stays
//  blue and lavender, low and soft: the real clouds must stand out.
//  Uses the painting kit in ../scenery.js. This is code in a template
//  string: it runs inside the cart.
// =====================================================================

export default `
// ---------- Cloud Kingdom: above the clouds ----------
// Up here there's nothing to stand on but clouds, so the backdrop has to
// show how HIGH we are: the sky is darker overhead (thin air), and the
// only things below are the tops of other clouds, far down.
const SKY = {
  back(cx) {
    bands([[10, 18], [24, 19], [56, 20], [92, 21], [124, 25]], 8);   // deep blue overhead, pale at the horizon
    skyCirrus(cx);
    // the sun, with a wide soft halo: glow() lightens the sky around it
    glow(30, 32, 34, 0.85);
    circfill(30, 32, 9, 13);
    circfill(30, 32, 7, 5);
    skyIslands(cx);
    skyBirds(cx);
    // the sea of clouds below: a far layer that barely moves, then a nearer one
    skyCloudSea(cx, 0.08, 124, 4, 4, 21, 4, 0);
    skyCloudSea(cx, 0.2, 135, 7, 7, 21, 4, 40);
    // sunbeams fanning down from the sun, drifting a little as you run
    for (const [bx, w] of [[40, 6], [62, 9]]) beam(bx - (cx * 0.03) % 30, 26, 120, w, 0.45, 0.22);
  },
  light(cx) {
    groundDepth(0.2, 0.4);   // the thick cloud floor gets a little shadier deeper down
  },
  front(cx) {
    // wind: short streaks that blow past fast. Each one's place comes from the
    // time and its number (like the forest's leaves), so there's no list to keep.
    for (let i = 0; i < 6; i++) {
      const speed = 1.5 + hash(i) * 1.5;
      const x = 170 - ((frame() * speed + hash(i + 5) * 400 + cx * 0.6) % 400);
      const y = 16 + flr(hash(i + 11) * 90);
      const len = 6 + flr(hash(i + 17) * 10);
      // every other pixel: a dotted line looks thinner and fainter than a solid one
      for (let k = 0; k < len; k += 2) pset(x + k, y, 4);
    }
  },
};

// Long thin clouds high up (cirrus): just 1-pixel lines, pale on top and
// a darker blue under, so they look far away and don't look like platforms.
function skyCirrus(cx) {
  for (let i = 0; i < 5; i++) {
    const w = 16 + flr(hash(i + 40) * 28);
    const x = ((i * 53 - cx * 0.04 - frame() / 40) % 220 + 220) % 220 - 50;
    const y = 16 + flr(hash(i + 50) * 36);
    line(x, y, x + w, y, 20);
    line(x + 5, y + 1, x + w - 3, y + 1, 19);
  }
}

// Floating islands, two distances. The furthest are tiny ones painted in code
// (a green top over a wedge of rock). The nearer ones are the world's
// far-scenery sprite (96), high up and faded into the sky (see skyHaze).
function skyIslands(cx) {
  for (let i = 0; i < 6; i++) {
    const x = ((i * 37 + hash(i) * 20 - cx * 0.03) % 200 + 200) % 200 - 20;
    const y = 44 + flr(hash(i + 3) * 22);
    const w = 3 + flr(hash(i + 6) * 4);
    // the rock: each row a bit narrower, so it ends in a point
    for (let r = 0; r < w; r++) line(x - w + r, y + r, x + w - r, y + r, r === 0 ? 21 : 19);
  }
  const off = flr(cx / 6);
  for (let i = 0; i < 6; i++) {
    const x = i * 80 + flr(hash(i + 20) * 30) - off;
    if (x < -32 || x > 160) continue;
    const y = 30 + flr(hash(i + 30) * 26);
    spr(96, x, y, { w: 4, h: 4 });
    skyHaze(x, y, 32, 32);
  }
}

// Far away things look pale and blue, because there's a lot of air in front of
// them. skyHaze() fakes that: it reads every pixel of a box with pget() and swaps
// its color for a sky blue just as dark or light (SKY_HAZE), so the island keeps
// its shape and shading but loses its colors. The sky itself is left alone.
const SKY_HAZE = [19, 19, 20, 20, 21, 21, 19, 19, 20, 21, 19, 20, 21, 21, 19, 19,
                  20, 21, 18, 19, 20, 21, 19, 19, 20, 21, 19, 20, 20, 21, 19, 20];
function skyHaze(x0, y0, w, h) {
  for (let y = max(10, y0); y < min(144, y0 + h); y++) {
    for (let x = max(0, x0); x < min(160, x0 + w); x++) {
      const c = pget(x, y);
      if (c < 18 || c > 21) pset(x, y, SKY_HAZE[c]);
    }
  }
}

// A few far-off birds: tiny V shapes, dark blue, flapping (the V flattens).
// They're behind everything and much smaller than the birds you can bump into.
function skyBirds(cx) {
  for (let i = 0; i < 3; i++) {
    const x = ((hash(i + 60) * 160 - cx * 0.1 - frame() * 0.15) % 180 + 180) % 180 - 10;
    const y = 40 + flr(hash(i + 70) * 30) + sin(frame() / 50 + i) * 2;
    const up = flr(frame() / 10 + i) % 2;
    pset(x, y, 19);
    pset(x - 1, y - up, 19);
    pset(x + 1, y - up, 19);
  }
}

// One layer of the sea of clouds below: two rows of round puffs, the second
// a little lower and in front of the first. sqrt(abs(sin)) makes bumps that
// are round on top and pinched where they meet, like cloud puffs (abs folds
// the dips up into points; sqrt puffs the tops out). Each column is a line
// from the top down. The top is a lighter color (the sun shines on the tops)
// with a dithered rim so the edge looks soft, and the front row has a dotted
// darker line above it: the shadow where it tucks in front of the row behind.
// rate: how fast the layer scrolls with the camera. tall, wide: the size of
// the puffs (bigger when nearer).
function skyCloudSea(cx, rate, base, tall, wide, body, top, seed) {
  const drift = frame() * rate * 0.2;       // the clouds drift on their own, slowly
  for (let row = 0; row < 2; row++) {
    const y0 = base + row * (tall + 1);
    for (let x = 0; x < 160; x++) {
      const wx = x + cx * rate + drift + seed + row * wide * 1.6;
      const h = flr(y0 - sqrt(abs(sin(wx / wide))) * tall - abs(sin(wx / (wide * 3.7) + row)) * tall * 0.5);
      line(x, h + 1, x, 143, body);
      pset(x, h, top);
      if (dith(x, h - 1, 0.5)) pset(x, h - 1, top);   // a soft, see-through rim
      if (row > 0 && dith(x, h - 2, 0.5)) pset(x, h - 2, DARK[body]);
    }
  }
}
`;
