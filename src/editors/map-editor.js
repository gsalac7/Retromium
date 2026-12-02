// =====================================================================
//  map-editor.js: paint levels with tiles from the sprite sheet
// ---------------------------------------------------------------------
//  The map is a 128x64 grid of sprite numbers. In your game, map() draws
//  it, mget(x, y) reads a tile and mset(x, y, n) changes one. Combine it
//  with sprite flags (e.g. flag 0 = solid) for collisions.
// =====================================================================

import { MAP_W, MAP_H, SCREEN_W, SCREEN_H, TILE } from '../console/specs.js';
import {
  PixelSurface, paintSprite, renderSheet, sheetIndexFromEvent, drawSheetSelection, pad3, EMPTY_RGB,
} from './shared.js';

const VIEW_W = 40;   // tiles visible horizontally
const VIEW_H = 24;   // tiles visible vertically
const SCALE = 2;     // zoom
const SHEET_SCALE = 2;
const SCREEN_TILES_X = SCREEN_W / TILE; // 20
const SCREEN_TILES_Y = SCREEN_H / TILE; // 18

export class MapEditor {
  constructor(store, els) {
    this.store = store;
    this.els = els;
    this.vx = 0;               // view scroll, in tiles
    this.vy = 0;
    this.tile = 1;             // tile we paint with
    this.hover = null;
    this.paintTile = null;     // set while the mouse button is held
    this.undoStack = [];
    this.wheel = { x: 0, y: 0 };

    this.mctx = els.map.getContext('2d');
    this.sctx = els.sheet.getContext('2d');
    this.surf = new PixelSurface(VIEW_W * TILE, VIEW_H * TILE);
    this.sheetSurf = new PixelSurface(128, 128);

    this.bindEvents();
    store.on((kind) => {
      if (kind === 'load') { this.undoStack = []; this.vx = 0; this.vy = 0; }
    });
  }

  get cart() { return this.store.cart; }

  bindEvents() {
    const { map, sheet } = this.els;
    map.addEventListener('contextmenu', (e) => e.preventDefault());
    map.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      const p = this.tileFromEvent(e);
      if (e.altKey) { // eyedropper
        const t = this.get(p.x, p.y);
        if (t) this.tile = t;
        this.render();
        return;
      }
      map.setPointerCapture(e.pointerId);
      this.undoStack.push(this.cart.map.slice());
      if (this.undoStack.length > 50) this.undoStack.shift();
      this.paintTile = e.button === 2 ? 0 : this.tile;
      this.set(p.x, p.y);
    });
    map.addEventListener('pointermove', (e) => {
      const p = this.tileFromEvent(e);
      this.hover = p;
      if (this.paintTile !== null) this.set(p.x, p.y);
      else this.renderMap();
      this.renderStatus();
    });
    const end = () => {
      if (this.paintTile !== null) this.store.changed('map');
      this.paintTile = null;
    };
    map.addEventListener('pointerup', end);
    map.addEventListener('pointercancel', end);
    map.addEventListener('pointerleave', () => { this.hover = null; this.renderMap(); this.renderStatus(); });
    map.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.wheel.x += e.shiftKey ? e.deltaY : e.deltaX;
      this.wheel.y += e.shiftKey ? 0 : e.deltaY;
      const dx = Math.trunc(this.wheel.x / 30), dy = Math.trunc(this.wheel.y / 30);
      this.wheel.x -= dx * 30;
      this.wheel.y -= dy * 30;
      if (dx || dy) this.pan(dx, dy);
    }, { passive: false });

    sheet.addEventListener('pointerdown', (e) => {
      const n = sheetIndexFromEvent(e, sheet);
      if (n >= 0) { this.tile = n; this.render(); }
    });
  }

  tileFromEvent(e) {
    const r = this.els.map.getBoundingClientRect();
    return {
      x: Math.floor(((e.clientX - r.left) / r.width) * VIEW_W) + this.vx,
      y: Math.floor(((e.clientY - r.top) / r.height) * VIEW_H) + this.vy,
    };
  }

  get(x, y) {
    if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) return 0;
    return this.cart.map[y * MAP_W + x];
  }

  set(x, y) {
    if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) return;
    this.cart.map[y * MAP_W + x] = this.paintTile;
    this.renderMap();
  }

  pan(dx, dy) {
    this.vx = Math.max(0, Math.min(MAP_W - VIEW_W, this.vx + dx));
    this.vy = Math.max(0, Math.min(MAP_H - VIEW_H, this.vy + dy));
    this.renderMap();
    this.renderStatus();
  }

  undo() {
    const prev = this.undoStack.pop();
    if (!prev) return;
    this.cart.map.set(prev);
    this.store.changed('map');
    this.renderMap();
  }

  onKey(e) {
    const mod = e.ctrlKey || e.metaKey;
    const step = e.shiftKey ? 10 : 1;
    if (mod && e.key.toLowerCase() === 'z') { e.preventDefault(); this.undo(); }
    else if (mod) return;
    else if (e.key === 'ArrowLeft') { e.preventDefault(); this.pan(-step, 0); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); this.pan(step, 0); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); this.pan(0, -step); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); this.pan(0, step); }
    else if (e.key === '[') { this.tile = (this.tile + 255) % 256; this.render(); }
    else if (e.key === ']') { this.tile = (this.tile + 1) % 256; this.render(); }
  }

  // ---------- drawing ----------

  render() {
    this.renderMap();
    renderSheet(this.sheetSurf, this.cart);
    this.sheetSurf.blitTo(this.sctx, 0, 0, SHEET_SCALE);
    drawSheetSelection(this.sctx, this.tile, SHEET_SCALE);
    this.els.tileNum.textContent = pad3(this.tile);
    this.renderStatus();
  }

  renderMap() {
    const { surf, mctx: ctx } = this;
    for (let j = 0; j < VIEW_H; j++) {
      for (let i = 0; i < VIEW_W; i++) {
        const t = this.get(this.vx + i, this.vy + j);
        if (t) paintSprite(surf, this.cart, t, i * TILE, j * TILE);
        else surf.fillRect(i * TILE, j * TILE, TILE, TILE, EMPTY_RGB);
      }
    }
    surf.commit();
    surf.blitTo(ctx, 0, 0, SCALE);

    const cell = TILE * SCALE;
    const w = VIEW_W * cell, h = VIEW_H * cell;
    // faint tile grid
    ctx.strokeStyle = 'rgba(255,255,255,0.04)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 1; i < VIEW_W; i++) { ctx.moveTo(i * cell + 0.5, 0); ctx.lineTo(i * cell + 0.5, h); }
    for (let j = 1; j < VIEW_H; j++) { ctx.moveTo(0, j * cell + 0.5); ctx.lineTo(w, j * cell + 0.5); }
    ctx.stroke();
    // dashed lines every screen (20x18 tiles) so you can see what fits on screen
    ctx.strokeStyle = 'rgba(247,194,58,0.55)';
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    for (let i = 0; i <= VIEW_W; i++) if ((this.vx + i) % SCREEN_TILES_X === 0) { ctx.moveTo(i * cell + 0.5, 0); ctx.lineTo(i * cell + 0.5, h); }
    for (let j = 0; j <= VIEW_H; j++) if ((this.vy + j) % SCREEN_TILES_Y === 0) { ctx.moveTo(0, j * cell + 0.5); ctx.lineTo(w, j * cell + 0.5); }
    ctx.stroke();
    ctx.setLineDash([]);

    // hover: ghost of the tile we'd paint
    if (this.hover) {
      const hx = (this.hover.x - this.vx) * cell, hy = (this.hover.y - this.vy) * cell;
      ctx.globalAlpha = 0.6;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(this.sheetSurf.canvas, (this.tile % 16) * 8, Math.floor(this.tile / 16) * 8, 8, 8, hx, hy, cell, cell);
      ctx.globalAlpha = 1;
      ctx.strokeStyle = '#fbf7f3';
      ctx.strokeRect(hx + 0.5, hy + 0.5, cell - 1, cell - 1);
    }
  }

  renderStatus() {
    const h = this.hover;
    const at = h ? `X ${h.x} Y ${h.y}  TILE ${pad3(this.get(h.x, h.y))}` : `VIEW ${this.vx},${this.vy}`;
    this.els.status.textContent = at;
  }
}
