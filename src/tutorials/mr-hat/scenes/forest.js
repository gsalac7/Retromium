// =====================================================================
//  mr-hat/scenes/forest.js: Leafy Woods, painted (PART 14 of the cart)
// ---------------------------------------------------------------------
//  A sunny morning: a soft sky, sunbeams, blue-gray mountains far away,
//  green hills nearer, a band of pines, and leaves drifting down in front.
//  Uses the painting kit in ../scenery.js. This is code in a template
//  string: it runs inside the cart.
// =====================================================================

export default `
// ---------- Leafy Woods: a sunny morning ----------
// Far things are pale and blue (air between you and them), near things are
// darker and greener. That's called "atmospheric perspective".
const FOREST = {
  back(cx) {
    bands([[10, 19], [30, 20], [62, 21], [92, 5]]);       // deep blue at the top to pale near the hills
    glow(22, 30, 30, 0.9);                                  // the sun's halo
    circfill(22, 30, 7, 13);
    circfill(22, 30, 5, 5);
    drawClouds(cx, 1);
    // far mountains, with snow on the peaks, and a haze in front of them
    ridge(84, [[10, 31, 0], [5, 13, 2], [1.5, 5, 0]], 3, cx, 0.1, 4, 5, 76);
    mist(96, 5, 21, 0.45);
    // rolling green hills, lit on the sunny side
    ridge(102, [[6, 23, 1], [3, 9, 0]], 15, cx, 0.22, 16);
    mist(108, 3, 17, 0.25);
    // a band of pines, half the camera's speed: close, but not as close as the level
    const off = cx * 0.45;
    for (let i = -1; i < 14; i++) {
      const n = i + flr(off / 13);
      const px = n * 13 - off + flr(hash(n) * 6);
      forestPine(px, 122, 16 + flr(hash(n + 99) * 12));
    }
    // sunbeams slanting down from the top left
    for (const [bx, w] of [[34, 5], [70, 7]]) beam(bx - (cx * 0.05) % 40, 10, 118, w, 0.55, 0.2);
  },
  light(cx) {
    groundDepth();
  },
  front(cx) {
    // leaves drifting down, swaying as they go: each one's place is worked out from
    // the time and its number, so there's no list of leaves to keep
    for (let i = 0; i < 9; i++) {
      const fall = (frame() * (0.25 + hash(i) * 0.2) + hash(i + 7) * 144) % 150;
      const x = ((hash(i + 3) * 200 + sin(fall / 14 + i) * 8 - cx * 0.8) % 180 + 180) % 180 - 10;
      const y = 10 + fall;
      const c = [16, 12, 11][i % 3];
      pset(x, y, c);
      pset(x + (flr(fall / 6) % 2 ? 1 : -1), y, c);
    }
  },
};

// A pine tree: wider as it goes down, with jagged branches and a sunny left side.
function forestPine(x, base, height) {
  for (let r = 0; r < height; r++) {
    const y = base - height + r;
    const half = flr(r * 0.3 + (r % 4) * 0.5);
    line(x - half, y, x + half, y, 14);
    pset(x - half, y, 15);
  }
}
`;
