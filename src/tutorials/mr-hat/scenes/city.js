// =====================================================================
//  mr-hat/scenes/city.js: Big City, painted (PART 14 of the cart)
// ---------------------------------------------------------------------
//  Dusk turning into night: a sky that goes from deep blue at the top to
//  a warm sunset glow at the bottom, stars and a full moon, three rows of
//  skyscrapers (pale and hazy far away, almost black up close) with
//  windows switching on and off, smog where the city meets the glow, a
//  red light blinking on a radio mast, and warm pools of light under the
//  street lamps. Uses the painting kit in ../scenery.js. This is code in
//  a template string: it runs inside the cart.
// =====================================================================

export default `
// ---------- Big City: dusk turning into night ----------
// Every building is a rectangle. What makes it a city is the details:
// different heights, a few rooftop things (masts, water tanks, steps), and
// tiny windows. Far buildings are pale and purple, because there is a lot
// of hazy air between you and them; near ones are nearly black.
const CITY = {
  back(cx) {
    // night at the top, sunset at the bottom
    bands([[10, 18], [28, 22], [48, 23], [66, 24], [82, 9], [96, 11]], 8);
    cityStars();
    // a full moon with a soft halo; a couple of gray "seas" on its face
    glow(130, 26, 15, 0.8);
    circfill(130, 26, 5, 4);
    pset(128, 25, 3); pset(129, 25, 3); pset(131, 28, 3); pset(132, 24, 3);
    pset(126, 26, 5); pset(127, 24, 5);
    // long thin clouds, lit from below by the setting sun
    for (let i = 0; i < 4; i++) {
      const w = 22 + flr(hash(i + 40) * 26);
      const x = ((i * 67 - cx * 0.05 - frame() / 40) % 230 + 230) % 230 - 50;
      const y = 50 + i * 9;
      rectfill(x, y, w, 1, i < 2 ? 22 : 23);
      rectfill(x + 5, y + 1, w - 4, 1, i < 2 ? 23 : 25);
    }
    // three rows of buildings: far, middle, near. Each scrolls a bit faster.
    cityRow(cx, 0.08, 9, 7, 100, 22, 23, 25, 1);
    mist(102, 5, 9, 0.5);                      // smog, lit pink by the sunset
    cityRow(cx, 0.2, 13, 10, 108, 22, 22, 24, 2);
    mist(112, 4, 23, 0.3);
    cityRow(cx, 0.4, 17, 14, 116, 24, 0, 27, 3);
  },
  light(cx) {
    groundDepth();
    // street lamps: the same loop drawLevel() uses to place them (sprite 104)
    for (let rep = 0; rep < lw * 8; rep += 512) {
      for (const tr of TREES) {
        if (tr.n !== 104) continue;
        const x = tr.x + rep;
        if (x + 16 < camX - 24 || x > camX + 184) continue;
        if (!fget(tile(flr(x / 8), 15), 0) || !fget(tile(flr(x / 8) + 1, 15), 0)) continue;
        glow(x + 4, 90, 7, 1.2);                // the bulb
        glow(x + 4, 120, 16, 0.8);              // its pool of light on the pavement
      }
    }
  },
  front(cx) {
    // now and then a plane crosses high up: just a white light and a red one,
    // blinking. Its place comes from the time, so there's nothing to keep track of.
    const f = frame() % 1500;
    if (f < 400) {
      const x = 170 - f * 0.45, y = 22 + f * 0.02;
      if (f % 40 < 20) pset(x, y, 5);
      if ((f + 20) % 40 < 6) pset(x + 2, y, 8);
    }
  },
};

// Stars only in the dark top of the sky. Each one twinkles at its own speed:
// sin() of the time plus its own number, so they don't all blink together.
function cityStars() {
  for (let i = 0; i < 26; i++) {
    const sx = flr(hash(i) * 160), sy = 11 + flr(hash(i + 100) * 34);
    const tw = sin(frame() / (40 + hash(i + 200) * 60) + i);
    if (tw < -0.3) continue;
    pset(sx, sy, sy < 28 ? (tw > 0.7 ? 5 : 21) : 25);
  }
}

// One row of buildings. Like the forest's pines, the row is cut into "slots"
// a fixed width apart; each slot's building gets its own width, height and
// rooftop from hash(slot number), so it is the same every frame.
//   rate: how fast the row scrolls   gap: slot width   minW: narrowest building
//   base: the lowest roof line       tall: the most it can rise above that
//   c: the walls   lit: the windows  seed: so each row has different buildings
function cityRow(cx, rate, gap, minW, base, tall, c, lit, seed) {
  const off = cx * rate;
  const first = flr(off / gap) - 2;
  for (let n = first; n < first + flr(160 / gap) + 4; n++) {
    const id = n * 7 + seed * 1000;
    const w = minW + flr(hash(id) * 9);
    const x = flr(n * gap - off + hash(id + 1) * 4);
    const top = base - flr(hash(id + 2) * tall);
    rectfill(x, top, w, 144 - top, c);
    // the near row's roofs catch a little of the purple sky: a 1-pixel rim
    // light that keeps the dark buildings from melting into one blob
    if (seed === 3) line(x, top, x + w - 1, top, 22);
    // rooftops: a narrower step on top, a mast, or a water tank on legs
    const roof = hash(id + 3);
    if (roof < 0.25) rectfill(x + 2, top - 3, w - 4, 3, c);
    else if (roof < 0.45) {
      const mh = 5 + flr(hash(id + 4) * 9);
      line(x + 2, top - 1, x + 2, top - mh, c);
      // the tallest masts of the near row get a red light for aircraft, blinking
      if (seed === 3 && mh > 9 && (frame() + n * 17) % 70 < 35) pset(x + 2, top - mh - 1, 8);
    } else if (roof < 0.6 && w > 9) {
      rectfill(x + w - 6, top - 5, 4, 3, c);
      pset(x + w - 6, top - 2, c); pset(x + w - 3, top - 2, c);
    }
    cityWindows(x, top + 3, w, id, lit, seed);
  }
}

// Windows: one pixel each, on a grid (every 2nd column, every 3rd row), so
// they read as windows and not as coins. Most are dark. A few switch on and
// off every few seconds: hash() of the window and the time, cut into steps
// of 200 frames, so each window decides again every 200 frames.
function cityWindows(x, y0, w, id, lit, seed) {
  const share = [0, 0.2, 0.25, 0.2][seed];     // how many windows are lit
  for (let wy = y0; wy < 141; wy += 3) {
    if (seed === 1 && wy > 100) break;           // the far row disappears into the smog
    for (let wx = x + 2; wx < x + w - 1; wx += 2) {
      // the window's number comes from its place on its own building, not on the
      // screen, so windows don't flicker as the camera scrolls
      const k = id * 31 + (wx - x) * 7 + wy * 13;
      const step = flr((frame() + hash(k) * 200) / 200);
      if (hash(k + step * 977) < share) pset(wx, wy, lit);
    }
  }
}
`;
