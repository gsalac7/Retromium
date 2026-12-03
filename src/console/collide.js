// =====================================================================
//  collide.js: collision helpers for carts
// ---------------------------------------------------------------------
//  Almost every game needs the same three things, and they're fiddly
//  to get right, so the console has them built in:
//
//    solid(x, y)         is there a wall tile at this pixel?
//    overlap(a, b)       are these two things touching?
//    move(obj, dx, dy)   move something, stopping right at walls
//
//  "Things" are objects with x and y (their top-left corner) and,
//  if they aren't 8×8, w and h. A wall is any map tile (on the GROUND
//  layer) whose sprite has flag 0 switched on in the SPRITES tab.
// =====================================================================

export function collisionApi(gfx) {
  const size = (o) => [o.w ?? 8, o.h ?? 8];

  /** Is the GROUND tile under pixel (x, y) solid? (its sprite has flag 0) */
  function solid(x, y) {
    return gfx.fget(gfx.mget(Math.floor(x / 8), Math.floor(y / 8)), 0);
  }

  // Would a w×h box with its corner at (x, y) touch a solid tile?
  // We test points along its edges no more than 8 pixels apart, so no tile slips between them.
  function boxHitsWall(x, y, w, h) {
    const right = x + w - 1, bottom = y + h - 1;
    for (let px = x; ; px = Math.min(px + 8, right)) {
      for (let py = y; ; py = Math.min(py + 8, bottom)) {
        if (solid(px, py)) return true;
        if (py >= bottom) break;
      }
      if (px >= right) break;
    }
    return false;
  }

  /** Do two boxes overlap? Each has x, y and (optionally) w, h. */
  function overlap(a, b) {
    if (!a || !b) return false;
    const [aw, ah] = size(a), [bw, bh] = size(b);
    return a.x < b.x + bw && b.x < a.x + aw && a.y < b.y + bh && b.y < a.y + ah;
  }

  /**
   * Move obj by (dx, dy), one pixel at a time, stopping just before solid tiles.
   * Left/right first, then up/down, so things slide along walls instead of sticking.
   * Returns what happened: { x: bumped left/right?, y: bumped up/down?, ground: standing on something? }
   */
  function move(obj, dx = 0, dy = 0) {
    if (!obj || typeof obj !== 'object') throw new Error('move: the first thing must be an object with x and y, like move(player, 1, 0)');
    const [w, h] = size(obj);
    const hit = { x: false, y: false, ground: false };
    const axis = (key, amount) => {
      let left = amount;
      while (Math.abs(left) > 1e-9) {
        const step = Math.sign(left) * Math.min(1, Math.abs(left));
        const nx = key === 'x' ? obj.x + step : obj.x, ny = key === 'y' ? obj.y + step : obj.y;
        if (boxHitsWall(Math.floor(nx), Math.floor(ny), w, h)) { hit[key] = true; break; }
        obj[key] += step;
        left -= step;
      }
    };
    axis('x', dx);
    axis('y', dy);
    hit.ground = boxHitsWall(Math.floor(obj.x), Math.floor(obj.y) + 1, w, h);
    return hit;
  }

  return { solid, overlap, move };
}
