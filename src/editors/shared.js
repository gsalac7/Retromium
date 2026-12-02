// Helpers shared by the sprite and map editors.

import { MASTER_PALETTE, SHEET_COLS, SPRITE_COUNT } from '../console/specs.js';
import { hexToRGB } from '../console/gfx.js';

export const RGB = MASTER_PALETTE.map(hexToRGB);
export const EMPTY_RGB = [27, 24, 40]; // how transparent pixels look in the editors
export const EMPTY_CSS = 'rgb(27,24,40)';
export const EMPTY_CSS_ALT = 'rgb(35,31,52)';
// one color per sprite flag (0-7), used by the sprite editor and the map overlay
export const FLAG_COLORS = ['#e8484d', '#f7c23a', '#6cc04a', '#4fb0e8', '#b070d8', '#ff9a8a', '#d8a070', '#fbf7f3'];

/** An offscreen 1:1 pixel buffer you can scale up crisply onto a visible canvas. */
export class PixelSurface {
  constructor(w, h) {
    this.w = w;
    this.h = h;
    this.canvas = document.createElement('canvas');
    this.canvas.width = w;
    this.canvas.height = h;
    this.ctx = this.canvas.getContext('2d');
    this.img = this.ctx.createImageData(w, h);
  }

  commit() { this.ctx.putImageData(this.img, 0, 0); }

  blitTo(ctx, x, y, scale) {
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this.canvas, x, y, this.w * scale, this.h * scale);
  }

  fillRect(x0, y0, w, h, rgb) {
    const d = this.img.data;
    for (let y = y0; y < y0 + h; y++) {
      for (let x = x0; x < x0 + w; x++) {
        const o = (y * this.w + x) * 4;
        d[o] = rgb[0]; d[o + 1] = rgb[1]; d[o + 2] = rgb[2]; d[o + 3] = 255;
      }
    }
  }
}

/** Paint sprite n (using its own palette) into a surface at (ox, oy). */
export function paintSprite(surf, cart, n, ox, oy) {
  const d = surf.img.data, W = surf.w;
  const base = n * 64, pb = cart.spritePal[n] * 4;
  for (let py = 0; py < 8; py++) {
    for (let px = 0; px < 8; px++) {
      const idx = cart.sprites[base + py * 8 + px];
      const rgb = idx ? RGB[cart.palettes[pb + idx]] : EMPTY_RGB;
      const o = ((oy + py) * W + ox + px) * 4;
      d[o] = rgb[0]; d[o + 1] = rgb[1]; d[o + 2] = rgb[2]; d[o + 3] = 255;
    }
  }
}

/** Draw the whole 16x16 sprite sheet onto a 128x128 surface. */
export function renderSheet(surf, cart) {
  for (let n = 0; n < SPRITE_COUNT; n++) paintSprite(surf, cart, n, (n % SHEET_COLS) * 8, Math.floor(n / SHEET_COLS) * 8);
  surf.commit();
}

/** Which sprite was clicked on a sheet canvas (any display size). */
export function sheetIndexFromEvent(e, canvas) {
  const r = canvas.getBoundingClientRect();
  const col = Math.floor(((e.clientX - r.left) / r.width) * SHEET_COLS);
  const row = Math.floor(((e.clientY - r.top) / r.height) * SHEET_COLS);
  if (col < 0 || row < 0 || col >= SHEET_COLS || row >= SHEET_COLS) return -1;
  return row * SHEET_COLS + col;
}

/** Outline the selected sprite (or a block of w x h sprites) on a sheet canvas drawn at `scale`. */
export function drawSheetSelection(ctx, n, scale, w = 1, h = w) {
  const size = 8 * scale;
  const x = (n % SHEET_COLS) * size, y = Math.floor(n / SHEET_COLS) * size;
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#0d0b14';
  ctx.strokeRect(x - 1, y - 1, size * w + 2, size * h + 2);
  ctx.strokeStyle = '#f7c23a';
  ctx.strokeRect(x + 1, y + 1, size * w - 2, size * h - 2);
}

export const pad3 = (n) => '#' + String(n).padStart(3, '0');
