// =====================================================================
//  mr-hat/scenes/desert.js: Sunny Sands, painted (PART 14 of the cart)
// ---------------------------------------------------------------------
//  A blazing late afternoon: a sky that turns pale and warm near the
//  ground, a white-hot sun with a soft halo, thin streaky clouds,
//  flat-topped mesas far away, heat haze that makes them wobble, two
//  rows of sand dunes with a sunny side and a shadow side, a tumbleweed
//  rolling along the ground and dust blowing past in front.
//  Uses the painting kit in ../scenery.js. This is code in a template
//  string: it runs inside the cart.
// =====================================================================

export default `
// ---------- Sunny Sands: a blazing late afternoon ----------
// The sun is low on the left, so everything facing left is lit and
// everything facing right is in shadow. Far things are paler (hot, dusty
// air between you and them); near things have stronger colors.
const DESERT = {
  back(cx) {
    // blue high up, melting into a pale peach glare near the ground
    bands([[10, 20], [34, 21], [58, 29], [80, 13]], 8);
    // the sun: a wide soft halo first, then the white-hot disc on top
    glow(30, 44, 34, 1.0);
    circfill(30, 44, 9, 13);
    circfill(30, 44, 7, 5);
    desertStreaks(cx);
    // mesas: flat-topped hills of red rock, two rows. A thick haze between
    // them makes the far row paler, so it looks further away.
    desertMesas(cx, 0.05, 92, 9, 9, 0, 0.7, 3);
    mist(84, 9, 29, 0.55);
    desertMesas(cx, 0.1, 98, 9, 25, 7, 1, 0);
    // heat haze: the air near the hot ground bends light, so far things wobble
    desertHaze(86, 100);
    mist(98, 4, 13, 0.4);
    // two rows of dunes, the far one paler and slower than the near one
    desertDunes(cx, 0.22, 110, [[8, 30, 0], [3, 12, 1]], 29, 28);
    mist(108, 3, 13, 0.3);
    desertDunes(cx, 0.45, 122, [[13, 37, 2], [4, 14, 0]], 28, 27);
  },
  light(cx) {
    groundDepth(0.2, 0.45);
    desertTumbleweed();
  },
  front(cx) {
    // dust blowing past low down: short streaks that fly left faster than
    // the level scrolls, so they feel closer than everything else
    for (let i = 0; i < 6; i++) {
      const y = 96 + flr(hash(i) * 30);
      const len = 4 + flr(hash(i + 20) * 8);
      const x = ((hash(i + 40) * 240 - frame() * (1.2 + hash(i + 60)) - cx * 1.2) % 240 + 240) % 240 - 40;
      for (let k = 0; k < len; k++) if (dith(x + k, y, 0.5)) pset(x + k, y + (k > len / 2 ? 1 : 0), 29);
    }
  },
};

// Long thin clouds, the kind you see on a hot still day: two lines each,
// a bright top and a warmer underside lit by the low sun.
function desertStreaks(cx) {
  for (let i = 0; i < 5; i++) {
    const w = 20 + flr(hash(i) * 30);
    const x = ((hash(i + 9) * 220 - cx * 0.05 - frame() / 40) % 220 + 220) % 220 - 50;
    const y = 18 + flr(hash(i + 5) * 40);
    line(x, y, x + w, y, 5);
    line(x + 5, y + 1, x + w - 3, y + 1, 29);
  }
}

// Mesas: flat tops with steep cliff sides, in two steps: a wide base and a
// narrower tower on top, like the rocks in old western films. The world is
// cut into slots 56 pixels wide; hash() decides how wide and tall the mesa in
// each slot is, so the same slot always gets the same mesa. Each column is
// one line, like ridge().
// lit: the sunny left cliffs and the top edges. shade: a color dithered over
// the shady right cliffs (0 for none). size: 1 for full size, less for smaller
// ones. seed: a different number for each row of mesas, so they don't line up.
function desertMesas(cx, rate, base, c, lit, shade, size, seed) {
  for (let x = 0; x < 160; x++) {
    const wx = x + cx * rate + seed * 17;
    const slot = flr(wx / 56), at = wx - slot * 56, n = slot + seed * 1000;
    const left = 3 + hash(n) * 14, w = 14 + hash(n + 50) * 26, tall = (10 + hash(n + 90) * 20) * size;
    // how far inside the mesa this column is, from the nearest side
    const inside = min(at - left, left + w - at);
    if (inside < 0) continue;
    const step = w * (0.15 + hash(n + 70) * 0.2);   // how wide the lower step is
    const top = flr(base - (inside < step ? tall * 0.55 : tall));
    line(x, top, x, base + 8, c);
    // a column is on a cliff if its neighbour is lower: then it gets lit or shaded
    const sunny = at < left + w / 2;
    const cliff = inside < 1 || (inside >= step && inside < step + 1);
    if (!cliff) pset(x, top, lit);                                       // a lit flat top
    else if (sunny) line(x, top, x, base, lit);                          // a sunny left cliff
    else if (shade) for (let y = top; y < base + 8; y++) if (dith(x, y, 0.5)) pset(x, y, shade);
  }
}

// Heat haze: each row of the band is slid left or right by a pixel, by an
// amount that changes over time. pget() reads the row, pset() writes it back
// moved. Each row has its own timing, so the band ripples.
function desertHaze(y0, y1) {
  const row = [];
  for (let y = y0; y < y1; y++) {
    const shift = Math.round(sin(frame() / 9 + y * 0.9) * 0.8);
    if (shift === 0) continue;
    for (let x = 0; x < 160; x++) row[x] = pget(x, y);
    for (let x = 0; x < 160; x++) pset(x, y, row[min(159, max(0, x - shift))]);
  }
}

// Sand dunes: sharp crests with a sunny side and a shadow side. 1 - |sin| has
// a pointed top, like the crest of a dune. The sun is low on the left, so its
// light comes in at a slant: we follow a "shadow line" that starts at each
// crest and slopes down to the right. Sand below that line is in shadow,
// drawn with a dither of the darker color so it looks soft.
function desertDunes(cx, rate, base, waves, c, dark) {
  const height = (wx) => {
    let h = base;
    for (const [tall, long, start] of waves) h -= (1 - abs(sin(wx / long + start))) * tall;
    return h;
  };
  let shadow = 999;
  for (let x = -40; x < 160; x++) {
    const wx = x + cx * rate;
    const h = flr(height(wx));
    shadow = min(shadow + 0.6, h);                 // the shadow line sinks 0.6 rows per column
    if (x < 0) continue;
    line(x, h, x, 143, c);
    if (h > shadow + 0.5) {
      // in shadow: a dither that is thick at the surface and thins out below
      for (let y = h; y < h + 10; y++) if (dith(x, y, 0.7 - (y - h) * 0.06)) pset(x, y, dark);
    } else if (flr(height(wx - 1)) > h) {
      pset(x, h, LIGHT[c]);                        // the sunny slope's bright edge
    }
  }
}

// A tumbleweed rolling along the ground, blown by the wind. It lives in
// level space (light() runs with the camera on), so it can find the real
// ground: it looks down its column for the first solid tile. Over a pit,
// there is no ground, so it falls in.
function desertTumbleweed() {
  const s = frame() % 900;                        // it comes by every 15 seconds
  const x = camX + 190 - s * 0.9;
  if (x < camX - 10) return;
  const tx = flr((x + 4) / 8);
  let ground = 160;
  for (let ty = 0; ty < LEVEL_H; ty++) if (fget(tile(tx, ty), 0)) { ground = ty * 8; break; }
  const y = ground - 4 - abs(sin(s / 9)) * 7;     // hops, like a ball
  const spin = -s / 6;
  circ(x, y, 3, 27);
  for (let k = 0; k < 3; k++) {
    const a = spin + k * 1.05;
    line(x - cos(a) * 3, y - sin(a) * 3, x + cos(a) * 3, y + sin(a) * 3, 26);
  }
}
`;
