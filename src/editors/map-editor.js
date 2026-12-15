// =====================================================================
//  map-editor.js: paint levels with tiles from the sprite sheet
// ---------------------------------------------------------------------
//  The map is a 128x64 grid of sprite numbers. In your game, map() draws
//  it, mget(x, y) reads a tile and mset(x, y, n) changes one. Combine it
//  with sprite flags (e.g. flag 0 = solid) for collisions.
//
//  The BRUSH can be one tile or a block of tiles (a "stamp"): drag
//  across the sheet, or SELECT part of the map and copy it.
//  Tools: PEN paints the brush, RECT fills a rectangle with it, FILL
//  floods a connected area, SWAP changes every copy of one tile on the
//  whole map, SELECT picks a region to copy/cut/delete.
//  RANDOM: with a brush of several tiles, each cell gets one of them at
//  random (grass, flowers and stones mixed), so big areas look natural.
//  The SCREEN PREVIEW shows the 20×18 tiles around the mouse at the real
//  console size: exactly what fits on the player's screen.
// =====================================================================

import { MAP_W, MAP_H, SCREEN_W, SCREEN_H, TILE, SHEET_COLS } from '../console/specs.js';
import {
  PixelSurface, paintSprite, renderSheet, sheetIndexFromEvent, drawSheetSelection, pad3, EMPTY_RGB, FLAG_COLORS, RGB,
} from './shared.js';

const VIEW_W = 40;   // tiles visible horizontally
const VIEW_H = 24;   // tiles visible vertically
const SCALE = 2;     // zoom
const SHEET_SCALE = 2;
const SCREEN_TILES_X = SCREEN_W / TILE; // 20
const SCREEN_TILES_Y = SCREEN_H / TILE; // 18
const TOOL_KEYS = { p: 'pen', r: 'rect', f: 'fill', w: 'swap', s: 'select' };

// Draw tile n over what's already on the surface: empty pixels (slot 0) let it show through.
// alpha < 1 makes it see-through (used to fade the layer you aren't editing).
function paintTileOver(surf, cart, n, ox, oy, alpha = 1) {
  const d = surf.img.data, W = surf.w;
  const base = n * 64, pb = cart.spritePal[n] * 4;
  for (let py = 0; py < 8; py++) {
    for (let px = 0; px < 8; px++) {
      const idx = cart.sprites[base + py * 8 + px];
      if (!idx) continue;
      const rgb = RGB[cart.palettes[pb + idx]];
      const o = ((oy + py) * W + ox + px) * 4;
      for (let c = 0; c < 3; c++) d[o + c] = Math.round(d[o + c] * (1 - alpha) + rgb[c] * alpha);
    }
  }
}

// Darken one 8×8 cell (the ground, while you paint the top layer).
function shade(surf, ox, oy, amount) {
  const d = surf.img.data, W = surf.w;
  for (let py = 0; py < 8; py++) {
    for (let px = 0; px < 8; px++) {
      const o = ((oy + py) * W + ox + px) * 4;
      for (let c = 0; c < 3; c++) d[o + c] = Math.round(d[o + c] * (1 - amount));
    }
  }
}

const norm = (a, b) => ({ x0: Math.min(a.x, b.x), y0: Math.min(a.y, b.y), x1: Math.max(a.x, b.x), y1: Math.max(a.y, b.y) });

export class MapEditor {
  constructor(store, els) {
    this.store = store;
    this.els = els;
    this.vx = 0;               // view scroll, in tiles
    this.vy = 0;
    this.brush = { w: 1, h: 1, tiles: [1] }; // what we paint with
    this.tool = 'pen';
    this.hover = null;
    this.drag = null;          // set while the mouse button is held
    this.sel = null;           // selected region {x0,y0,x1,y1}
    this.showFlags = false;
    this.showScreens = true;
    this.layer = 'ground';     // which layer we paint on: 'ground' (map()) or 'top' (maptop())
    this.random = false;       // RANDOM: each cell gets a random tile from the brush
    this.seed = 1;             // new for every stroke, so a dragged rectangle doesn't flicker
    this.wheel = { x: 0, y: 0 };

    this.mctx = els.map.getContext('2d');
    this.sctx = els.sheet.getContext('2d');
    this.surf = new PixelSurface(VIEW_W * TILE, VIEW_H * TILE);
    this.sheetSurf = new PixelSurface(128, 128);
    if (els.preview) {
      this.pctx = els.preview.getContext('2d');
      this.previewSurf = new PixelSurface(SCREEN_W, SCREEN_H);
    }

    this.bindEvents();
    store.on((kind, info) => {
      if (kind === 'load') { this.vx = 0; this.vy = 0; this.sel = null; }
      if (kind === 'bank') this.render();
      if (kind === 'restore' && info.kind === 'map') {   // UNDO / REDO / HISTORY: scroll to what changed
        const { x, y, top } = info.focus;
        if (x !== undefined && (x < this.vx || x >= this.vx + VIEW_W || y < this.vy || y >= this.vy + VIEW_H)) {
          this.vx = Math.max(0, Math.min(MAP_W - VIEW_W, x - (VIEW_W >> 1)));
          this.vy = Math.max(0, Math.min(MAP_H - VIEW_H, y - (VIEW_H >> 1)));
        }
        if (top !== undefined && (top ? 'top' : 'ground') !== this.layer) this.setLayer(top ? 'top' : 'ground');
        this.render();
      }
    });
    // "BACK TO SHEET 0": shown while another sheet is open, so a map that suddenly
    // looks empty (because sheet 3 is blank) is one click from normal again
    this.els.sheetNote?.querySelector('[data-act=sheet0]')?.addEventListener('click', () => this.store.setBank(0));
  }

  get cart() { return this.store.cart; }
  // What the tiles look like: the sprite sheet open in the SPRITES tab. The map only
  // stores tile numbers 0-255; in a game they show whichever sheet bank() loaded.
  get tiles() { return this.store.sheet; }
  /** The tiles of the layer we're painting on. */
  get grid() { return this.layer === 'top' ? (this.cart.mapTop ??= new Uint8Array(MAP_W * MAP_H)) : this.cart.map; }

  setLayer(layer) {
    this.layer = layer === 'top' ? 'top' : 'ground';
    this.sel = null;
    this.render();
  }
  get tile() { return this.brush.tiles[0]; }

  setTile(n) { this.brush = { w: 1, h: 1, tiles: [n] }; }

  bindEvents() {
    const { map, sheet, tools } = this.els;
    map.addEventListener('contextmenu', (e) => e.preventDefault());
    map.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      const p = this.tileFromEvent(e);
      if (e.altKey) { // eyedropper
        const t = this.get(p.x, p.y);
        if (t) this.setTile(t);
        this.render();
        return;
      }
      map.setPointerCapture(e.pointerId);
      // Pan in tile units without touching the layer or its undo history.
      if (this.tool === 'pan') {
        this.hover = null;
        this.panStart = { x: e.clientX, y: e.clientY, vx: this.vx, vy: this.vy };
        return;
      }
      const erase = e.button === 2;
      if (this.tool === 'select') {
        this.drag = { start: p, erase };
        this.sel = norm(p, p);
        this.renderMap();
        return;
      }
      this.snapshot();
      this.seed = (this.seed + 1) % 100000;
      this.drag = { start: p, erase, before: this.grid.slice() };
      if (this.tool === 'fill') { this.flood(p.x, p.y, erase); this.finish(); return; }
      if (this.tool === 'swap') { this.swapAll(p.x, p.y, erase); this.finish(); return; }
      this.applyDrag(p);
    });
    map.addEventListener('pointermove', (e) => {
      if (this.panStart) {
        const start = this.panStart, rect = map.getBoundingClientRect();
        this.pan(start.vx - this.vx + Math.round((start.x - e.clientX) * VIEW_W / rect.width),
          start.vy - this.vy + Math.round((start.y - e.clientY) * VIEW_H / rect.height));
        return;
      }
      const p = this.tileFromEvent(e);
      const moved = !this.hover || p.x !== this.hover.x || p.y !== this.hover.y;
      this.hover = p;
      if (this.drag && moved) this.applyDrag(p);
      else if (moved) this.renderMap();
      this.renderStatus();
    });
    map.addEventListener('pointerup', () => this.finish());
    map.addEventListener('pointercancel', () => this.finish());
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

    // On the sheet: click picks a tile, drag picks a block of tiles as a stamp.
    let sheetStart = null;
    const sheetPick = (e) => {
      const n = sheetIndexFromEvent(e, sheet);
      if (n < 0 || sheetStart === null) return;
      const a = { x: sheetStart % SHEET_COLS, y: Math.floor(sheetStart / SHEET_COLS) };
      const b = { x: n % SHEET_COLS, y: Math.floor(n / SHEET_COLS) };
      const r = norm(a, b);
      const w = r.x1 - r.x0 + 1, h = r.y1 - r.y0 + 1, tiles = [];
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) tiles.push((r.y0 + y) * SHEET_COLS + r.x0 + x);
      this.brush = { w, h, tiles, fromSheet: true };
      this.render();
    };
    sheet.addEventListener('pointerdown', (e) => {
      sheetStart = sheetIndexFromEvent(e, sheet);
      if (sheetStart < 0) { sheetStart = null; return; }
      sheet.setPointerCapture(e.pointerId);
      this.sel = null;
      if (this.tool === 'select' || this.tool === 'pan') this.tool = 'pen';
      sheetPick(e);
    });
    sheet.addEventListener('pointermove', (e) => { if (sheetStart !== null) sheetPick(e); });
    sheet.addEventListener('lostpointercapture', () => { sheetStart = null; });

    tools?.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.tool) { this.tool = b.dataset.tool; if (this.tool !== 'select') this.sel = null; this.render(); }
      if (b.dataset.act) this.action(b.dataset.act);
    });
    this.els.layers?.addEventListener('click', (e) => {
      const b = e.target.closest('[data-layer]');
      if (b) this.setLayer(b.dataset.layer);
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
    return this.grid[y * MAP_W + x];
  }

  put(x, y, n) {
    if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) return;
    this.grid[y * MAP_W + x] = n;
  }

  // Which brush tile belongs at map cell (x, y), when the pattern starts at (ox, oy).
  brushAt(x, y, ox, oy) {
    const { w, h, tiles } = this.brush;
    if (this.random && tiles.length > 1) return tiles[this.pick(x, y) % tiles.length];
    const i = ((x - ox) % w + w) % w, j = ((y - oy) % h + h) % h;
    return tiles[j * w + i];
  }

  // A random-looking number for a map cell that stays the same for the whole stroke.
  pick(x, y) {
    let n = (x * 374761393 + y * 668265263 + this.seed * 2246822519) | 0;
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return (n ^ (n >>> 16)) >>> 0;
  }

  stamp(x, y, erase) {
    if (this.random && this.brush.tiles.length > 1) { this.put(x, y, erase ? 0 : this.brushAt(x, y, 0, 0)); return; }
    const { w, h, tiles } = this.brush;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.put(x + i, y + j, erase ? 0 : tiles[j * w + i]);
  }

  // Called on every mouse move while the button is held.
  applyDrag(p) {
    const d = this.drag;
    if (this.tool === 'select') {
      this.sel = norm(d.start, p);
    } else if (this.tool === 'pen') {
      this.stamp(p.x, p.y, d.erase);
    } else if (this.tool === 'rect') {
      this.grid.set(d.before);            // redraw the rectangle from scratch each move
      const r = norm(d.start, p);
      for (let y = r.y0; y <= r.y1; y++) for (let x = r.x0; x <= r.x1; x++) this.put(x, y, d.erase ? 0 : this.brushAt(x, y, r.x0, r.y0));
    }
    this.renderMap();
  }

  finish() {
    this.panStart = null;
    if (!this.drag) return;
    const wasSelect = this.tool === 'select';
    this.drag = null;
    if (wasSelect) { this.render(); return; }
    this.store.changed('map');
    this.renderMap();
    this.renderStatus();
  }

  // Flood fill: every connected tile matching the one clicked becomes the brush pattern.
  flood(sx, sy, erase) {
    const target = this.get(sx, sy);
    const seen = new Uint8Array(MAP_W * MAP_H);
    const stack = [[sx, sy]];
    while (stack.length) {
      const [x, y] = stack.pop();
      if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) continue;
      const k = y * MAP_W + x;
      if (seen[k] || this.grid[k] !== target) continue;
      seen[k] = 1;
      stack.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
    }
    for (let k = 0; k < seen.length; k++) {
      if (seen[k]) this.grid[k] = erase ? 0 : this.brushAt(k % MAP_W, Math.floor(k / MAP_W), sx, sy);
    }
  }

  // Swap: every tile on the map matching the one clicked becomes the brush (or empty).
  swapAll(sx, sy, erase) {
    const target = this.get(sx, sy);
    for (let k = 0; k < MAP_W * MAP_H; k++) {
      if (this.grid[k] === target) this.grid[k] = erase ? 0 : this.brushAt(k % MAP_W, Math.floor(k / MAP_W), sx, sy);
    }
  }

  // ---------- selection ----------

  copySelection() {
    const r = this.sel;
    if (!r) return false;
    const w = r.x1 - r.x0 + 1, h = r.y1 - r.y0 + 1, tiles = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) tiles.push(this.get(r.x0 + x, r.y0 + y));
    this.brush = { w, h, tiles };
    return true;
  }

  clearSelection() {
    const r = this.sel;
    if (!r) return;
    this.snapshot();
    for (let y = r.y0; y <= r.y1; y++) for (let x = r.x0; x <= r.x1; x++) this.put(x, y, 0);
    this.store.changed('map');
  }

  action(act) {
    if (act === 'copy' || act === 'cut') {
      if (!this.copySelection()) return;
      if (act === 'cut') this.clearSelection();
      this.sel = null;
      this.tool = 'pen';             // now paint copies of it
    } else if (act === 'delete') {
      this.clearSelection();
    } else if (act === 'flags') {
      this.showFlags = !this.showFlags;
    } else if (act === 'screens') {
      this.showScreens = !this.showScreens;
    } else if (act === 'random') {
      this.random = !this.random;
    } else if (act === 'undo' || act === 'redo') {
      this[act]();
      return;
    }
    this.render();
  }

  // An edit is about to start: what came before becomes its own step in the HISTORY.
  snapshot() { this.store.history?.checkpoint(); }

  pan(dx, dy) {
    this.vx = Math.max(0, Math.min(MAP_W - VIEW_W, this.vx + dx));
    this.vy = Math.max(0, Math.min(MAP_H - VIEW_H, this.vy + dy));
    this.renderMap();
    this.renderStatus();
  }

  undo() { this.store.history?.undo('map'); }
  redo() { this.store.history?.redo('map'); }

  onKey(e) {
    const mod = e.ctrlKey || e.metaKey;
    const step = e.shiftKey ? 10 : 1;
    const k = e.key.toLowerCase();
    if (mod && k === 'z') { e.preventDefault(); if (e.shiftKey) this.redo(); else this.undo(); }
    else if (mod && k === 'y') { e.preventDefault(); this.redo(); }
    else if (mod && k === 'c') { e.preventDefault(); this.action('copy'); }
    else if (mod && k === 'x') { e.preventDefault(); this.action('cut'); }
    else if (mod) return;
    else if (e.key === 'ArrowLeft') { e.preventDefault(); this.pan(-step, 0); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); this.pan(step, 0); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); this.pan(0, -step); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); this.pan(0, step); }
    else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); this.action('delete'); }
    else if (e.key === 'Escape') { this.sel = null; this.setTile(this.tile); this.render(); }
    else if (e.key === '[') { this.setTile((this.tile + 255) % 256); this.render(); }
    else if (e.key === ']') { this.setTile((this.tile + 1) % 256); this.render(); }
    else if (TOOL_KEYS[k]) { this.tool = TOOL_KEYS[k]; if (this.tool !== 'select') this.sel = null; this.render(); }
    else if (k === 'g') this.action('flags');
    else if (k === 'm') this.action('random');
    else if (k === 'l') this.setLayer(this.layer === 'top' ? 'ground' : 'top');
  }

  // ---------- drawing ----------

  render() {
    this.renderMap();
    renderSheet(this.sheetSurf, this.tiles);
    this.sheetSurf.blitTo(this.sctx, 0, 0, SHEET_SCALE);
    const b = this.brush;
    // Sample the sheet before drawing its yellow selection border.
    const sample = this.els.sample.getContext('2d');
    sample.imageSmoothingEnabled = false;
    sample.clearRect(0, 0, 48, 48);
    const side = 48 / Math.max(b.w, b.h);
    const tileSize = TILE * SHEET_SCALE;
    b.tiles.forEach((tile, i) => {
      if (!tile) return;
      sample.drawImage(this.els.sheet, tile % SHEET_COLS * tileSize, Math.floor(tile / SHEET_COLS) * tileSize,
        tileSize, tileSize, (i % b.w) * side, Math.floor(i / b.w) * side, side, side);
    });
    if (b.fromSheet || (b.w === 1 && b.h === 1)) drawSheetSelection(this.sctx, b.tiles[0], SHEET_SCALE, b.w, b.h);
    const bank = this.store.bank;
    this.els.tileNum.textContent = (b.w * b.h > 1 ? `${b.w}×${b.h} STAMP` : pad3(this.tile)) + (bank ? ` · SHEET ${bank}` : '');
    this.els.tileNum.title = bank ? `Showing sheet ${bank}. Change sheets in the SPRITES tab, under MORE SHEETS.` : '';
    const note = this.els.sheetNote;
    if (note) {
      note.hidden = !bank;
      note.querySelector('[data-out=bank]').textContent = bank;
      note.querySelector('[data-out=call]').textContent = `bank(${bank})`;
    }
    const hints = {
      pan: 'Drag to move around the map. Choose Pen to paint again.',
      pen: 'Drag to paint. Right-drag to erase.',
      rect: 'Drag to fill a rectangle with the brush.',
      fill: 'Click to fill connected tiles of the same kind.',
      swap: 'Replaces every matching tile on this layer.',
      select: this.sel ? 'Copy or cut, then click the map to stamp.' : 'Drag across the map to select tiles.',
    };
    this.els.tip.textContent = hints[this.tool] + (this.random && this.tool !== 'select' && this.tool !== 'pan'
      ? b.tiles.length > 1 ? ' Tiles vary at random.' : ' Drag across the sheet to pick random tiles.' : '');
    const tools = this.els.tools;
    if (tools) {
      for (const el of tools.querySelectorAll('[data-tool]')) el.classList.toggle('active', el.dataset.tool === this.tool);
      tools.querySelector('[data-act=flags]')?.classList.toggle('active', this.showFlags);
      tools.querySelector('[data-act=screens]')?.classList.toggle('active', this.showScreens);
      tools.querySelector('[data-act=random]')?.classList.toggle('active', this.random);
      for (const name of ['copy', 'cut', 'delete']) tools.querySelector(`[data-act=${name}]`).disabled = !this.sel;
      for (const button of tools.querySelectorAll('[data-tool], [data-act=flags], [data-act=screens], [data-act=random]')) {
        button.setAttribute('aria-pressed', button.classList.contains('active'));
      }
    }
    for (const el of this.els.layers?.querySelectorAll('[data-layer]') ?? []) el.setAttribute('aria-pressed', el.classList.toggle('active', el.dataset.layer === this.layer));
    if (this.els.layerHint) {
      this.els.layerHint.textContent = this.layer === 'top'
        ? 'In front of the player · maptop()'
        : 'Behind the player · map()';
    }
    this.renderStatus();
  }

  renderMap() {
    this.renderPreview();
    const { surf, mctx: ctx } = this;
    this.paintLayers(surf, this.vx, this.vy, VIEW_W, VIEW_H, EMPTY_RGB, true);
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

    // flag overlay: a colored stripe per flag along the top of each tile
    if (this.showFlags) {
      for (let j = 0; j < VIEW_H; j++) {
        for (let i = 0; i < VIEW_W; i++) {
          const t = this.get(this.vx + i, this.vy + j);
          const f = t ? this.tiles.flags[t] : 0;
          if (!f) continue;
          ctx.fillStyle = 'rgba(0,0,0,0.45)';
          ctx.fillRect(i * cell, j * cell, cell, 4);
          for (let bit = 0; bit < 8; bit++) {
            if (!((f >> bit) & 1)) continue;
            ctx.fillStyle = FLAG_COLORS[bit];
            ctx.fillRect(i * cell + bit * 2, j * cell, 2, 3);
          }
        }
      }
    }

    // dashed lines every screen (20x18 tiles) so you can see what fits on screen, with screen numbers
    if (this.showScreens) {
      ctx.strokeStyle = 'rgba(247,194,58,0.55)';
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      for (let i = 0; i <= VIEW_W; i++) if ((this.vx + i) % SCREEN_TILES_X === 0) { ctx.moveTo(i * cell + 0.5, 0); ctx.lineTo(i * cell + 0.5, h); }
      for (let j = 0; j <= VIEW_H; j++) if ((this.vy + j) % SCREEN_TILES_Y === 0) { ctx.moveTo(0, j * cell + 0.5); ctx.lineTo(w, j * cell + 0.5); }
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.font = '8px "Press Start 2P", monospace';
      ctx.fillStyle = 'rgba(247,194,58,0.8)';
      for (let i = 0; i < VIEW_W; i++) {
        for (let j = 0; j < VIEW_H; j++) {
          const mx = this.vx + i, my = this.vy + j;
          if (mx % SCREEN_TILES_X === 0 && my % SCREEN_TILES_Y === 0) ctx.fillText(`${mx / SCREEN_TILES_X},${my / SCREEN_TILES_Y}`, i * cell + 3, j * cell + 11);
        }
      }
    }

    // the selection rectangle
    if (this.sel) {
      const r = this.sel;
      const x = (r.x0 - this.vx) * cell, y = (r.y0 - this.vy) * cell;
      const sw = (r.x1 - r.x0 + 1) * cell, sh = (r.y1 - r.y0 + 1) * cell;
      ctx.fillStyle = 'rgba(79,176,232,0.18)';
      ctx.fillRect(x, y, sw, sh);
      ctx.strokeStyle = '#4fb0e8';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]);
      ctx.strokeRect(x + 1, y + 1, sw - 2, sh - 2);
      ctx.setLineDash([]);
      ctx.lineWidth = 1;
    }

    // hover: ghost of the brush we'd paint
    if (this.hover && !this.drag && this.tool !== 'select' && this.tool !== 'pan') {
      const b = this.brush;
      const hx = (this.hover.x - this.vx) * cell, hy = (this.hover.y - this.vy) * cell;
      const gw = this.tool === 'pen' ? b.w : 1, gh = this.tool === 'pen' ? b.h : 1;
      ctx.globalAlpha = 0.6;
      ctx.imageSmoothingEnabled = false;
      for (let j = 0; j < gh; j++) {
        for (let i = 0; i < gw; i++) {
          const t = b.tiles[j * b.w + i];
          ctx.drawImage(this.sheetSurf.canvas, (t % 16) * 8, Math.floor(t / 16) * 8, 8, 8, hx + i * cell, hy + j * cell, cell, cell);
        }
      }
      ctx.globalAlpha = 1;
      ctx.strokeStyle = '#fbf7f3';
      ctx.strokeRect(hx + 0.5, hy + 0.5, gw * cell - 1, gh * cell - 1);
    }
  }

  /**
   * Paint w×h tiles from map tile (x0, y0): the ground, then the top layer over it.
   * dimOther: fade the layer we are NOT painting on, so it's clear which one we're editing.
   */
  paintLayers(surf, x0, y0, w, h, emptyRGB, dimOther) {
    const top = this.cart.mapTop;
    const tiles = this.tiles;
    const editingTop = this.layer === 'top';
    for (let j = 0; j < h; j++) {
      for (let i = 0; i < w; i++) {
        const k = (y0 + j) * MAP_W + x0 + i;
        const g = this.cart.map[k];
        if (g) paintSprite(surf, tiles, g, i * TILE, j * TILE);
        else surf.fillRect(i * TILE, j * TILE, TILE, TILE, emptyRGB);
        if (dimOther && editingTop) shade(surf, i * TILE, j * TILE, 0.55);
        const t = top?.[k];
        if (t) paintTileOver(surf, tiles, t, i * TILE, j * TILE, dimOther && !editingTop ? 0.35 : 1);
      }
    }
  }

  // The screen-sized area around the mouse (or the view's top-left), at the real console size.
  renderPreview() {
    if (!this.pctx) return;
    const h = this.hover ?? { x: this.vx + SCREEN_TILES_X / 2, y: this.vy + SCREEN_TILES_Y / 2 };
    const x0 = Math.max(0, Math.min(MAP_W - SCREEN_TILES_X, h.x - SCREEN_TILES_X / 2));
    const y0 = Math.max(0, Math.min(MAP_H - SCREEN_TILES_Y, h.y - Math.floor(SCREEN_TILES_Y / 2)));
    const surf = this.previewSurf;
    this.paintLayers(surf, x0, y0, SCREEN_TILES_X, SCREEN_TILES_Y, [0, 0, 0], false);
    surf.commit();
    surf.blitTo(this.pctx, 0, 0, 1);
    if (this.els.previewInfo) this.els.previewInfo.textContent = `tiles ${x0}-${x0 + SCREEN_TILES_X - 1}, ${y0}-${y0 + SCREEN_TILES_Y - 1} · camera(${x0 * TILE}, ${y0 * TILE})`;
  }

  renderStatus() {
    const h = this.tool === 'pan' ? null : this.hover, r = this.sel;
    let at = h ? `X ${h.x} Y ${h.y}  TILE ${pad3(this.get(h.x, h.y))}` : `VIEW ${this.vx},${this.vy}`;
    if (r) at += `  SEL ${r.x1 - r.x0 + 1}×${r.y1 - r.y0 + 1}`;
    this.els.status.textContent = at;
  }
}
