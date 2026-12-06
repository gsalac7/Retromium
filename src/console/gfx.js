// =====================================================================
//  gfx.js: the graphics chip
// ---------------------------------------------------------------------
//  The screen is just an array of numbers: one byte per pixel, each a
//  color index (0-31) into the MASTER_PALETTE. This is called a
//  "framebuffer". All drawing functions write numbers into it. Once per
//  frame, present() converts those numbers to real RGB colors and pushes
//  them to the <canvas>. Retro hardware worked the same way: games
//  never touched colors directly, only indices.
// =====================================================================

import {
  SCREEN_W as W, SCREEN_H as H, MASTER_PALETTE, TILE, SHEET_COLS, SPRITE_COUNT, MAP_W, MAP_H,
} from './specs.js';
import { glyph, buttonWords, GLYPH_H, LINE_HEIGHT } from './font.js';

export function hexToRGB(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export class Gfx {
  constructor(canvas = null) {
    this.fb = new Uint8Array(W * H); // the framebuffer
    // Lookup table: color index -> 32-bit RGBA pixel (little-endian ABGR order).
    this.lut = new Uint32Array(MASTER_PALETTE.map((hex) => {
      const [r, g, b] = hexToRGB(hex);
      return ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0;
    }));
    this.camX = 0;
    this.camY = 0;
    this.shakeX = 0;   // screen shake: a small extra offset for everything drawn (see shake())
    this.shakeY = 0;
    this.ram = null; // cart memory (sprites, palettes, map), set by the runtime
    this.pad = false; // true: print() shows {A} as a gamepad button, not the Z key (set by the runtime)

    if (canvas) {
      canvas.width = W;
      canvas.height = H;
      this.ctx = canvas.getContext('2d');
      this.image = this.ctx.createImageData(W, H);
      this.out = new Uint32Array(this.image.data.buffer);
    }
  }

  /**
   * Screen filters, applied when the frame is shown:
   *   'none'  exact colors
   *   'dmg'   only 4 shades of green, like the very first handhelds
   *   'lcd'   "ghosting": pixels change color slowly, like an old LCD
   *   'crt'   (handled by CSS: scanlines and glow over the canvas)
   */
  setFilter(name) {
    this.filter = name;
    this.ghost = null;
    if (name === 'dmg' && !this.dmgLut) {
      const GREENS = ['#0f380f', '#306230', '#8bac0f', '#9bbc0f'].map(hexToRGB);
      this.dmgLut = new Uint32Array(MASTER_PALETTE.map((hex) => {
        const [r, g, b] = hexToRGB(hex);
        const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;   // brightness, 0-1
        const [R, G, B] = GREENS[Math.min(3, Math.floor(lum * 4))];
        return ((255 << 24) | (B << 16) | (G << 8) | R) >>> 0;
      }));
    }
  }

  /** Copy the framebuffer to the canvas ("vblank"). */
  present() {
    if (!this.ctx) return;
    const { fb, out } = this;
    const lut = this.filter === 'dmg' ? this.dmgLut : this.lut;
    if (this.filter === 'lcd') {
      // each pixel moves only 55% of the way to its new color per frame
      const n = fb.length;
      if (!this.ghost) { this.ghost = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const c = lut[fb[i]]; this.ghost.set([c & 255, (c >> 8) & 255, (c >> 16) & 255], i * 3); } }
      const gh = this.ghost;
      for (let i = 0, j = 0; i < n; i++, j += 3) {
        const c = lut[fb[i]];
        gh[j] += ((c & 255) - gh[j]) * 0.55;
        gh[j + 1] += (((c >> 8) & 255) - gh[j + 1]) * 0.55;
        gh[j + 2] += (((c >> 16) & 255) - gh[j + 2]) * 0.55;
        out[i] = ((255 << 24) | (gh[j + 2] << 16) | (gh[j + 1] << 8) | gh[j]) >>> 0;
      }
    } else {
      for (let i = 0; i < fb.length; i++) out[i] = lut[fb[i]];
    }
    this.ctx.putImageData(this.image, 0, 0);
  }

  // ---------- internal helpers (screen space, no camera) ----------

  _sx(x) { return Math.floor(x - this.camX + this.shakeX); }
  _sy(y) { return Math.floor(y - this.camY + this.shakeY); }

  _plot(x, y, c) {
    if (x >= 0 && y >= 0 && x < W && y < H) this.fb[y * W + x] = c;
  }

  // A horizontal run of pixels, clipped to the screen.
  _span(y, x0, x1, c) {
    if (y < 0 || y >= H) return;
    if (x0 > x1) [x0, x1] = [x1, x0];
    x0 = Math.max(0, x0);
    x1 = Math.min(W - 1, x1);
    if (x0 <= x1) this.fb.fill(c, y * W + x0, y * W + x1 + 1);
  }

  // Draw one 8x8 tile at screen position (sx, sy) using palette `pal`.
  _tile(n, sx, sy, pal, flipX, flipY, opaque) {
    if (n < 0 || n >= SPRITE_COUNT) return;
    if (sx <= -TILE || sy <= -TILE || sx >= W || sy >= H) return; // fully off-screen
    const { sprites, palettes } = this.ram;
    const base = n * 64;
    const pb = (pal & 7) * 4;
    const fb = this.fb;
    for (let py = 0; py < 8; py++) {
      const y = sy + py;
      if (y < 0 || y >= H) continue;
      const row = base + (flipY ? 7 - py : py) * 8;
      for (let px = 0; px < 8; px++) {
        const x = sx + px;
        if (x < 0 || x >= W) continue;
        const idx = sprites[row + (flipX ? 7 - px : px)];
        if (idx === 0 && !opaque) continue; // color 0 = transparent
        fb[y * W + x] = palettes[pb + idx];
      }
    }
  }

  // ---------- public drawing API (what games call) ----------

  cls(c = 0) { this.fb.fill(c & 31); }

  camera(x = 0, y = 0) {
    this.camX = Math.floor(x);
    this.camY = Math.floor(y);
  }

  pset(x, y, c = 5) { this._plot(this._sx(x), this._sy(y), c & 31); }

  pget(x, y) {
    const sx = this._sx(x), sy = this._sy(y);
    if (sx < 0 || sy < 0 || sx >= W || sy >= H) return 0;
    return this.fb[sy * W + sx];
  }

  // Bresenham's line algorithm: step along the line using only integers.
  line(x0, y0, x1, y1, c = 5) {
    x0 = this._sx(x0); y0 = this._sy(y0); x1 = this._sx(x1); y1 = this._sy(y1);
    c &= 31;
    const dx = Math.abs(x1 - x0), sx = x0 < x1 ? 1 : -1;
    const dy = -Math.abs(y1 - y0), sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    for (;;) {
      this._plot(x0, y0, c);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
    }
  }

  rect(x, y, w, h, c = 5) {
    w = Math.floor(w); h = Math.floor(h);
    if (w <= 0 || h <= 0) return;
    const x0 = this._sx(x), y0 = this._sy(y), x1 = x0 + w - 1, y1 = y0 + h - 1;
    c &= 31;
    this._span(y0, x0, x1, c);
    this._span(y1, x0, x1, c);
    for (let yy = y0 + 1; yy < y1; yy++) { this._plot(x0, yy, c); this._plot(x1, yy, c); }
  }

  rectfill(x, y, w, h, c = 5) {
    w = Math.floor(w); h = Math.floor(h);
    if (w <= 0 || h <= 0) return;
    const x0 = this._sx(x), y0 = this._sy(y);
    c &= 31;
    for (let yy = Math.max(0, y0); yy <= Math.min(H - 1, y0 + h - 1); yy++) this._span(yy, x0, x0 + w - 1, c);
  }

  // Midpoint circle algorithm: compute one eighth of the circle, mirror it 8 ways.
  circ(x, y, r, c = 5) {
    const cx = this._sx(x), cy = this._sy(y);
    r = Math.floor(r); c &= 31;
    let px = r, py = 0, err = 1 - r;
    while (px >= py) {
      this._plot(cx + px, cy + py, c); this._plot(cx - px, cy + py, c);
      this._plot(cx + px, cy - py, c); this._plot(cx - px, cy - py, c);
      this._plot(cx + py, cy + px, c); this._plot(cx - py, cy + px, c);
      this._plot(cx + py, cy - px, c); this._plot(cx - py, cy - px, c);
      py++;
      if (err < 0) err += 2 * py + 1;
      else { px--; err += 2 * (py - px) + 1; }
    }
  }

  circfill(x, y, r, c = 5) {
    const cx = this._sx(x), cy = this._sy(y);
    r = Math.floor(r); c &= 31;
    let px = r, py = 0, err = 1 - r;
    while (px >= py) {
      this._span(cy + py, cx - px, cx + px, c);
      this._span(cy - py, cx - px, cx + px, c);
      this._span(cy + px, cx - py, cx + py, c);
      this._span(cy - px, cx - py, cx + py, c);
      py++;
      if (err < 0) err += 2 * py + 1;
      else { px--; err += 2 * (py - px) + 1; }
    }
  }

  /** Draw text with the built-in 3x5 font. Returns the x position after the text. */
  print(text, x = 0, y = 0, c = 5, scale = 1) {
    text = buttonWords(String(text), this.pad);   // {A} becomes "Z" or a gamepad icon
    scale = Math.max(1, Math.floor(scale));
    c &= 31;
    const startX = this._sx(x);
    let cx = startX, cy = this._sy(y);
    for (const ch of text) {
      if (ch === '\n') { cx = startX; cy += LINE_HEIGHT * scale; continue; }
      const g = glyph(ch);
      for (let gy = 0; gy < GLYPH_H; gy++) {
        for (let gx = 0; gx < g.w; gx++) {
          if (!g[gy * g.w + gx]) continue;
          if (scale === 1) this._plot(cx + gx, cy + gy, c);
          else for (let sy = 0; sy < scale; sy++) this._span(cy + gy * scale + sy, cx + gx * scale, cx + gx * scale + scale - 1, c);
        }
      }
      cx += (g.w + 1) * scale;   // the glyph, then 1 pixel of space
    }
    return cx + this.camX;
  }

  /** Width in pixels of a piece of text (longest line). */
  textw(text, scale = 1) {
    const lineW = (l) => [...l].reduce((w, ch) => w + glyph(ch).w + 1, 0);
    const longest = Math.max(...buttonWords(String(text), this.pad).split('\n').map(lineW));
    return longest ? (longest - 1) * Math.max(1, Math.floor(scale)) : 0;
  }

  /**
   * Draw sprite n at (x, y).
   * opts: { flipX, flipY, w, h, pal, opaque }
   *   w, h:   draw a block of w x h sprites from the sheet (for big characters)
   *   pal:    override the sprite's own palette (0-7)
   *   opaque: draw color 0 instead of treating it as transparent
   */
  spr(n, x, y, opts = {}) {
    if (!this.ram) return;
    n = Math.floor(n);
    const { flipX = false, flipY = false, w = 1, h = 1, pal, opaque = false } = opts || {};
    const sx = this._sx(x), sy = this._sy(y);
    for (let ty = 0; ty < h; ty++) {
      for (let tx = 0; tx < w; tx++) {
        const idx = n + tx + ty * SHEET_COLS;
        if (idx >= SPRITE_COUNT) continue;
        const dx = flipX ? w - 1 - tx : tx;
        const dy = flipY ? h - 1 - ty : ty;
        this._tile(idx, sx + dx * TILE, sy + dy * TILE, pal ?? this.ram.spritePal[idx], flipX, flipY, opaque);
      }
    }
  }

  /**
   * Draw a region of the tile map.
   * (cx, cy) = top-left tile in the map, (sx, sy) = where on screen, (w, h) = size in tiles.
   * Tile 0 is always empty.
   * The map has two LAYERS: map() draws the GROUND layer, maptop() the TOP layer.
   * Draw the ground, then your sprites, then the top: treetops and roofs cover the player.
   */
  map(cx = 0, cy = 0, sx = 0, sy = 0, w = MAP_W, h = MAP_H, opts = {}) {
    if (!this.ram) return;
    const layer = opts?.layer === 'top' || opts?.layer === 2 ? 'top' : 'ground';
    // remembered so the screen inspector can tell which tile is under the mouse
    if (layer === 'ground') this.lastMap = { cx, cy, sx, sy, w, h, camX: this.camX, camY: this.camY };
    const ox = this._sx(sx), oy = this._sy(sy);
    // Only loop over the tiles that can actually be on screen.
    const i0 = Math.max(0, Math.floor(-ox / TILE)), i1 = Math.min(w, Math.ceil((W - ox) / TILE));
    const j0 = Math.max(0, Math.floor(-oy / TILE)), j1 = Math.min(h, Math.ceil((H - oy) / TILE));
    for (let j = j0; j < j1; j++) {
      for (let i = i0; i < i1; i++) {
        const t = this.mget(cx + i, cy + j, layer);
        if (t === 0) continue;
        this._tile(t, ox + i * TILE, oy + j * TILE, opts.pal ?? this.ram.spritePal[t], false, false, !!opts.opaque);
      }
    }
  }

  /** The TOP layer: same as map(), but tiles drawn in front of everything drawn before it. */
  maptop(cx = 0, cy = 0, sx = 0, sy = 0, w = MAP_W, h = MAP_H, opts = {}) {
    this.map(cx, cy, sx, sy, w, h, { ...opts, layer: 'top' });
  }

  // Which layer's tiles: 'top' (or 2) is the TOP layer; anything else is the GROUND.
  _layer(layer) { return (layer === 'top' || layer === 2) ? this.ram.mapTop : this.ram.map; }

  mget(x, y, layer) {
    x = Math.floor(x); y = Math.floor(y);
    if (!this.ram || x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) return 0;
    return this._layer(layer)[y * MAP_W + x] ?? 0;
  }

  mset(x, y, n, layer) {
    x = Math.floor(x); y = Math.floor(y);
    if (!this.ram || x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) return;
    this._layer(layer)[y * MAP_W + x] = n & 255;
  }

  /** Sprite flags: 8 on/off switches per sprite (e.g. flag 0 = "solid"). */
  fget(n, bit) {
    const f = this.ram ? this.ram.flags[n & 255] : 0;
    return bit === undefined ? f : ((f >> bit) & 1) === 1;
  }

  fset(n, bit, value) {
    const flags = this.ram.flags;
    n &= 255;
    if (value === undefined) flags[n] = bit & 255; // fset(n, byte)
    else flags[n] = value ? flags[n] | (1 << bit) : flags[n] & ~(1 << bit);
  }

  /**
   * The palette slot (0-3) of pixel (x, y) on the sprite sheet. The sheet is
   * 128x128 pixels: 16x16 sprites of 8x8. Use it to read sprites as textures.
   */
  sget(x, y) {
    x = Math.floor(x); y = Math.floor(y);
    if (!this.ram || x < 0 || y < 0 || x >= SHEET_COLS * TILE || y >= SHEET_COLS * TILE) return 0;
    const n = (y >> 3) * SHEET_COLS + (x >> 3);
    return this.ram.sprites[n * TILE * TILE + (y & 7) * TILE + (x & 7)];
  }

  /** Change one color of a palette at runtime (great for flashing / fading effects). */
  setpal(p, slot, c) { this.ram.palettes[(p & 7) * 4 + (slot & 3)] = c & 31; }
  getpal(p, slot) { return this.ram.palettes[(p & 7) * 4 + (slot & 3)]; }
}
