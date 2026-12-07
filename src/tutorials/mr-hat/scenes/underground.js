// =====================================================================
//  mr-hat/scenes/underground.js: the Deep Caves world, painted (PART 14 of the cart)
// ---------------------------------------------------------------------
//  Deep under the hills: a dark cave that fades from black at the top to
//  deep blue below, three layers of rock spikes (stalactites hanging down,
//  stalagmites growing up), crystals in the far walls that softly pulse,
//  and a thin waterfall. The level itself is dimmed with a dither, except
//  for a warm pool of light around Mr. Hat and the glow of the mushrooms.
//  Motes of light float up in front, and water drips from the ceiling.
//  Uses the painting kit in ../scenery.js. This is code in a template
//  string: it runs inside the cart.
// =====================================================================

export default `
// ---------- Deep Caves: light in the dark ----------
// A cave has no sky, so depth comes from layers of rock instead: the far
// ones are dim and hazy and scroll slowly, the near ones are black and
// scroll faster. Light comes from the hero and from glowing things.
const CAVES = {
  back(cx) {
    // black at the top, deep purple, then a faint blue glow far below
    bands([[10, 0], [24, 22], [84, 18], [116, 19]], 14);
    // far wall: crystals first, then the farthest spikes in front of them
    cavesCrystals(cx, 0.08);
    // (these are hazy: purple with a dither of lighter purple, so they look far away)
    cavesSpikes(cx, 0.1, true, 26, 20, 7, 22, 23, 0, 0.35);
    cavesSpikes(cx, 0.1, false, 108, 26, 7, 22, 23, 7, 0.35);
    mist(108, 7, 20, 0.18);                                 // haze in the far hollows
    cavesFall(cx, 0.2);
    // middle layer, darker and bigger
    cavesSpikes(cx, 0.25, true, 16, 30, 11, 1, 2, 3);
    cavesSpikes(cx, 0.25, false, 114, 30, 11, 1, 2, 11);
    mist(118, 4, 23, 0.2);
    // near layer: almost black, only the tips catch a little light
    cavesSpikes(cx, 0.45, true, 10, 22, 16, 0, 1, 5);
    cavesSpikes(cx, 0.45, false, 124, 34, 16, 0, 1, 13);
  },
  light(cx) {
    groundDepth();
    // Where the light comes from: Mr. Hat (a big, generous circle, so a pit or a
    // creature never hides in the dark near him) and the glowing mushrooms.
    const lights = [{ x: p.x + 8, y: p.y + 8, r: 46 }];
    const shrooms = [];
    for (let rep = 0; rep < lw * 8; rep += 512) {
      for (const tr of TREES) {
        if (tr.n === 100) continue;                          // the rock columns don't glow
        const x = tr.x + rep;
        if (x + tr.w * 8 < camX - 20 || x > camX + 180) continue;
        let ok = true;                                       // the same test drawLevel uses
        for (let i = 0; i < tr.w; i++) if (!fget(tile(flr(x / 8) + i, 15), 0)) ok = false;
        if (!ok) continue;
        const s = { x: x + tr.w * 4, y: 120 - tr.h * 8 + 4, r: 10 + tr.h * 4 };
        shrooms.push(s);
        lights.push(s);
      }
    }
    // Dim everything a little: a dither, not a blackout, so the shapes still show.
    darken(0.4, lights);
    // Then light it back up: a warm halo round the hero, a cool one round each mushroom.
    glow(p.x + 8, p.y + 8, 16, 0.55);
    for (const s of shrooms) glow(s.x, s.y, s.r * 0.6 + sin(t() * 2 + s.x) * 1.5, 0.7);
  },
  front(cx) {
    // motes of light floating up, wobbling: worked out from the time and their
    // number, like the forest's leaves, so there's no list to keep
    for (let i = 0; i < 12; i++) {
      const rise = (frame() * (0.12 + hash(i) * 0.12) + hash(i + 5) * 134) % 134;
      const x = ((hash(i + 9) * 220 + sin(rise / 11 + i) * 6 - cx * 0.6) % 180 + 180) % 180 - 10;
      const y = 143 - rise;
      // each one fades in and out: bright, dim, then gone for a moment
      const blink = (frame() + flr(hash(i + 2) * 90)) % 90;
      if (blink > 70) continue;
      pset(x, y, blink < 50 ? [25, 21, 13][i % 3] : [24, 20, 12][i % 3]);
    }
    // drips: each one falls from the underside of the ceiling, if there is one
    for (let i = 0; i < 5; i++) {
      const wx = flr(cx / 40) * 40 + i * 40 + flr(hash(i + flr(cx / 40)) * 30);
      const tx = flr(wx / 8);
      let ty = 0;
      while (ty < 8 && fget(tile(tx, ty), 0)) ty++;
      if (ty === 0 || ty === 8) continue;                   // no ceiling here
      const top = ty * 8;
      const fall = (frame() * 1.5 + hash(tx) * 200) % 200;
      const x = wx - cx;
      if (fall < 40) pset(x, top, 20);                      // a drop swelling on the rock
      else if (top + (fall - 40) < 144) {
        const y = top + (fall - 40);
        if (fget(tile(tx, flr(y / 8)), 0)) continue;        // it has landed
        pset(x, y, 21);
        pset(x, y - 1, 19);
      }
    }
  },
  cycle() {
    // the mushrooms (palette 6) pulse: now and then their lightest color turns white
    setpal(6, 1, sin(t() * 1.5) > 0.7 ? 5 : 21);
  },
};

// A row of rock spikes, hanging from the top (hang = true) or growing up from
// the bottom. Each spike is a triangle: longest in its middle, a point at each
// side. base: the row the rock starts from. long: how long a spike can be.
// wide: how wide a spike is. rate: how fast it scrolls (far things slower).
// c: the rock. edge: the side the light catches. haze: how much of a lighter
// color to dither over the rock, for the far layers (0: none).
function cavesSpikes(cx, rate, hang, base, long, wide, c, edge, seed, haze = 0) {
  const off = cx * rate;
  for (let x = 0; x < 160; x++) {
    const wx = flr(x + off);
    const n = flr(wx / wide);                               // which spike this column is in
    const f = (wx - n * wide) / wide;                       // where in it, 0 to 1
    // most spikes are short, a few are long: squaring the random number does that
    const r = hash(n * 7 + seed);
    const len = (0.15 + r * r * 0.85) * long * (1 - abs(f * 2 - 1));
    const wob = sin(wx / 23 + seed) * 3;                    // the rock wall itself is bumpy
    const y = flr(hang ? base + wob + len : base + wob - len);
    const y0 = hang ? 10 : y, y1 = hang ? y : 143;
    line(x, y0, x, y1, c);
    if (haze > 0) for (let yy = y0; yy <= y1; yy++) if (dith(x, yy, haze)) pset(x, yy, LIGHT[c]);
    // the left side of each spike catches the light: just its outline, so it stays subtle
    if (f < 0.5 && len > 2) line(x, y, x, hang ? y - 1 : y + 1, edge);
  }
}

// Crystals set in the far wall: small diamonds that softly pulse.
// One every 70 pixels or so, at a "random" height that's always the same.
function cavesCrystals(cx, rate) {
  const off = cx * rate;
  for (let n = flr(off / 70) - 1; n < flr(off / 70) + 4; n++) {
    const x = flr(n * 70 + hash(n + 40) * 50 - off);
    const y = flr(40 + hash(n + 41) * 50);
    const pink = hash(n + 42) < 0.5;
    const pulse = sin(t() * 1.2 + n * 2);                   // each crystal breathes on its own beat
    glow(x, y, 9 + pulse * 2, 0.8);
    for (let k = 0; k < 3; k++) {                           // a cluster of three
      const dx = k * 4 - 4, h = [3, 5, 2][k];
      for (let r = 0; r <= h; r++) {
        const w = r < h / 2 ? r : h - r;                    // diamond: wide in the middle
        line(x + dx - w / 2, y - h + r, x + dx + w / 2, y - h + r, pink ? 24 : 20);
      }
      pset(x + dx, y - h + 1, pulse > 0.3 ? 5 : (pink ? 25 : 21)); // a glint
    }
  }
}

// A thin waterfall far away: a column of dither that moves down, so it seems
// to flow, with a splash of mist where it lands.
function cavesFall(cx, rate) {
  const off = cx * rate;
  for (let n = flr(off / 240); n < flr(off / 240) + 2; n++) {
    const x = flr(n * 240 + 120 + hash(n + 60) * 60 - off);
    if (x < -4 || x > 164) continue;
    const top = 20 + flr(hash(n + 61) * 20);
    for (let y = top; y < 112; y++) {
      for (let px = x; px < x + 3; px++) {
        if (px >= 0 && px < 160 && dith(px, y - frame(), 0.5)) pset(px, y, px === x ? 21 : 20);
      }
    }
    for (let k = 0; k < 6; k++) {                           // the splash
      const sx = x + 1 + sin(frame() / 5 + k * 2) * (2 + k);
      pset(sx, 111 - (k % 3), 21);
    }
  }
}
`;
