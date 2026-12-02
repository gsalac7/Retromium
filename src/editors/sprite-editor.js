// =====================================================================
//  sprite-editor.js: draw 8x8 sprites, pick palettes, set flags
// ---------------------------------------------------------------------
//  A sprite stores numbers 0-3, not colors. Its palette decides what
//  those numbers look like. Change a palette and every sprite using it
//  changes color: that's how old games made red/blue/green enemies
//  from one drawing.
// =====================================================================

import { MASTER_PALETTE, PALETTE_COUNT, SPRITE_COUNT } from '../console/specs.js';
import {
  PixelSurface, renderSheet, sheetIndexFromEvent, drawSheetSelection, pad3, EMPTY_CSS, EMPTY_CSS_ALT,
} from './shared.js';

const CELL = 32;           // size of one sprite pixel in the big editing grid
const SHEET_SCALE = 3;     // sprite sheet zoom
const FLAG_COLORS = ['#e8484d', '#f7c23a', '#6cc04a', '#4fb0e8', '#b070d8', '#ff9a8a', '#d8a070', '#fbf7f3'];

export class SpriteEditor {
  constructor(store, els) {
    this.store = store;
    this.els = els;
    this.cur = 1;            // selected sprite
    this.color = 1;          // palette slot we draw with (0-3)
    this.tool = 'pen';
    this.clipboard = null;
    this.undoStack = [];
    this.strokeColor = null; // set while the mouse button is held

    this.ectx = els.edit.getContext('2d');
    this.sctx = els.sheet.getContext('2d');
    this.sheetSurf = new PixelSurface(128, 128);

    this.buildDom();
    this.bindEvents();

    store.on((kind) => {
      if (kind === 'load') { this.undoStack = []; this.cur = 1; }
    });
  }

  get cart() { return this.store.cart; }
  get pal() { return this.cart.spritePal[this.cur]; }
  get pixels() { return this.cart.sprites.subarray(this.cur * 64, this.cur * 64 + 64); }
  slotColor(p, s) { return MASTER_PALETTE[this.cart.palettes[p * 4 + s]]; }

  // ---------- building the UI ----------

  buildDom() {
    const { colors, palettes, master, flags } = this.els;

    this.colorEls = [0, 1, 2, 3].map((s) => {
      const b = document.createElement('button');
      b.className = 'color-slot';
      b.title = s === 0 ? 'Color 0: transparent' : `Color ${s} (key ${s + 1})`;
      b.innerHTML = `<span>${s}</span>`;
      b.addEventListener('click', () => { this.color = s; this.render(); });
      colors.append(b);
      return b;
    });

    this.palRows = [];
    for (let p = 0; p < PALETTE_COUNT; p++) {
      const row = document.createElement('div');
      row.className = 'pal-row';
      row.title = `Use palette ${p} for this sprite`;
      row.innerHTML = `<span class="pal-label">P${p}</span>`;
      const swatches = [0, 1, 2, 3].map((s) => {
        const b = document.createElement('button');
        b.className = 'pal-swatch';
        b.title = `Palette ${p}, color ${s}. Then click a master color to change it`;
        b.addEventListener('click', (e) => {
          e.stopPropagation();
          this.setPalette(p);
          this.color = s;
          this.render();
        });
        row.append(b);
        return b;
      });
      row.addEventListener('click', () => this.setPalette(p));
      palettes.append(row);
      this.palRows.push({ row, swatches });
    }

    this.masterEls = MASTER_PALETTE.map((hex, i) => {
      const b = document.createElement('button');
      b.className = 'master-swatch';
      b.style.background = hex;
      b.title = `Master color ${i}`;
      b.addEventListener('click', () => this.recolor(i));
      master.append(b);
      return b;
    });

    this.flagEls = FLAG_COLORS.map((c, bit) => {
      const b = document.createElement('button');
      b.className = 'flag';
      b.style.setProperty('--flag', c);
      b.textContent = bit;
      b.title = `Flag ${bit}: read it in code with fget(n, ${bit})`;
      b.addEventListener('click', () => {
        this.snapshot();
        this.cart.flags[this.cur] ^= 1 << bit;
        this.commit();
      });
      flags.append(b);
      return b;
    });
  }

  bindEvents() {
    const { edit, sheet, tools } = this.els;

    edit.addEventListener('contextmenu', (e) => e.preventDefault());
    edit.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      edit.setPointerCapture(e.pointerId);
      const { x, y } = this.cellFromEvent(e);
      const c = e.button === 2 ? 0 : this.color;
      this.snapshot();
      if (this.tool === 'fill') { this.flood(x, y, c); this.commit(); return; }
      this.strokeColor = c;
      this.paint(x, y);
    });
    edit.addEventListener('pointermove', (e) => {
      if (this.strokeColor === null) return;
      const { x, y } = this.cellFromEvent(e);
      this.paint(x, y);
    });
    const end = () => { this.strokeColor = null; };
    edit.addEventListener('pointerup', end);
    edit.addEventListener('pointercancel', end);

    sheet.addEventListener('pointerdown', (e) => {
      const n = sheetIndexFromEvent(e, sheet);
      if (n >= 0) { this.cur = n; this.render(); }
    });

    tools.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.tool) { this.tool = b.dataset.tool; this.render(); }
      if (b.dataset.act) this.action(b.dataset.act);
    });
  }

  cellFromEvent(e) {
    const r = this.els.edit.getBoundingClientRect();
    return {
      x: Math.floor(((e.clientX - r.left) / r.width) * 8),
      y: Math.floor(((e.clientY - r.top) / r.height) * 8),
    };
  }

  // ---------- editing ----------

  paint(x, y) {
    if (x < 0 || y < 0 || x > 7 || y > 7) return;
    const px = this.pixels;
    if (px[y * 8 + x] === this.strokeColor) return;
    px[y * 8 + x] = this.strokeColor;
    this.commit();
  }

  // Flood fill: replace a connected area of one color with another.
  flood(x, y, c) {
    if (x < 0 || y < 0 || x > 7 || y > 7) return;
    const px = this.pixels, target = px[y * 8 + x];
    if (target === c) return;
    const stack = [[x, y]];
    while (stack.length) {
      const [cx, cy] = stack.pop();
      if (cx < 0 || cy < 0 || cx > 7 || cy > 7 || px[cy * 8 + cx] !== target) continue;
      px[cy * 8 + cx] = c;
      stack.push([cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]);
    }
  }

  // Build a new sprite where each pixel (x, y) is read from `from(src, x, y)`.
  transform(from) {
    this.snapshot();
    const src = Array.from(this.pixels), out = new Array(64);
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) out[y * 8 + x] = from(src, x, y);
    this.pixels.set(out);
    this.commit();
  }

  action(act) {
    const T = {
      flipx: (s, x, y) => s[y * 8 + 7 - x],
      flipy: (s, x, y) => s[(7 - y) * 8 + x],
      rotate: (s, x, y) => s[(7 - x) * 8 + y],
      left: (s, x, y) => s[y * 8 + ((x + 1) & 7)],
      right: (s, x, y) => s[y * 8 + ((x + 7) & 7)],
      up: (s, x, y) => s[((y + 1) & 7) * 8 + x],
      down: (s, x, y) => s[((y + 7) & 7) * 8 + x],
      clear: () => 0,
    };
    if (T[act]) return this.transform(T[act]);
    if (act === 'copy') {
      this.clipboard = { px: this.pixels.slice(), pal: this.pal, flags: this.cart.flags[this.cur] };
    } else if (act === 'paste' && this.clipboard) {
      this.snapshot();
      this.pixels.set(this.clipboard.px);
      this.cart.spritePal[this.cur] = this.clipboard.pal;
      this.cart.flags[this.cur] = this.clipboard.flags;
      this.commit();
    } else if (act === 'undo') {
      this.undo();
    }
  }

  setPalette(p) {
    if (this.pal === p) return;
    this.snapshot();
    this.cart.spritePal[this.cur] = p;
    this.commit();
  }

  // Change one slot of the current palette to a master color.
  recolor(masterIndex) {
    this.cart.palettes[this.pal * 4 + this.color] = masterIndex;
    this.commit();
  }

  snapshot() {
    this.undoStack.push({ n: this.cur, px: this.pixels.slice(), pal: this.pal, flags: this.cart.flags[this.cur] });
    if (this.undoStack.length > 200) this.undoStack.shift();
  }

  undo() {
    const s = this.undoStack.pop();
    if (!s) return;
    this.cur = s.n;
    this.pixels.set(s.px);
    this.cart.spritePal[s.n] = s.pal;
    this.cart.flags[s.n] = s.flags;
    this.commit();
  }

  commit() {
    this.store.changed('sprites');
    this.render();
  }

  select(n) {
    this.cur = (n + SPRITE_COUNT) % SPRITE_COUNT;
    this.render();
  }

  onKey(e) {
    const mod = e.ctrlKey || e.metaKey;
    if (mod && e.key.toLowerCase() === 'z') { e.preventDefault(); this.undo(); }
    else if (mod && e.key.toLowerCase() === 'c') this.action('copy');
    else if (mod && e.key.toLowerCase() === 'v') this.action('paste');
    else if (mod) return;
    else if (['1', '2', '3', '4'].includes(e.key)) { this.color = +e.key - 1; this.render(); }
    else if (e.key === '[') this.select(this.cur - 1);
    else if (e.key === ']') this.select(this.cur + 1);
    else if (e.key === 'p') { this.tool = 'pen'; this.render(); }
    else if (e.key === 'f') { this.tool = 'fill'; this.render(); }
  }

  // ---------- drawing the UI ----------

  render() {
    this.renderEdit();
    this.renderSheet();

    const p = this.pal;
    this.els.num.textContent = pad3(this.cur) + (this.cur === 0 ? ' (empty tile in the map)' : '');
    this.colorEls.forEach((el, s) => {
      el.style.background = s === 0 ? '' : this.slotColor(p, s);
      el.classList.toggle('transparent', s === 0);
      el.classList.toggle('active', s === this.color);
    });
    this.palRows.forEach(({ row, swatches }, pi) => {
      row.classList.toggle('active', pi === p);
      swatches.forEach((sw, s) => {
        sw.style.background = this.slotColor(pi, s);
        sw.classList.toggle('selected', pi === p && s === this.color);
      });
    });
    const masterIndex = this.cart.palettes[p * 4 + this.color];
    this.masterEls.forEach((el, i) => el.classList.toggle('selected', i === masterIndex));
    const f = this.cart.flags[this.cur];
    this.flagEls.forEach((el, bit) => el.classList.toggle('on', ((f >> bit) & 1) === 1));
    for (const b of this.els.tools.querySelectorAll('[data-tool]')) b.classList.toggle('active', b.dataset.tool === this.tool);
  }

  renderEdit() {
    const ctx = this.ectx, px = this.pixels, p = this.pal, half = CELL / 2;
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 8; x++) {
        const idx = px[y * 8 + x];
        const X = x * CELL, Y = y * CELL;
        if (idx === 0) {
          // checkerboard = transparent
          ctx.fillStyle = EMPTY_CSS; ctx.fillRect(X, Y, CELL, CELL);
          ctx.fillStyle = EMPTY_CSS_ALT; ctx.fillRect(X, Y, half, half); ctx.fillRect(X + half, Y + half, half, half);
        } else {
          ctx.fillStyle = this.slotColor(p, idx);
          ctx.fillRect(X, Y, CELL, CELL);
        }
      }
    }
    ctx.lineWidth = 1;
    for (let i = 1; i < 8; i++) {
      ctx.strokeStyle = i === 4 ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.07)';
      ctx.beginPath();
      ctx.moveTo(i * CELL + 0.5, 0); ctx.lineTo(i * CELL + 0.5, 8 * CELL);
      ctx.moveTo(0, i * CELL + 0.5); ctx.lineTo(8 * CELL, i * CELL + 0.5);
      ctx.stroke();
    }
  }

  renderSheet() {
    renderSheet(this.sheetSurf, this.cart);
    this.sheetSurf.blitTo(this.sctx, 0, 0, SHEET_SCALE);
    drawSheetSelection(this.sctx, this.cur, SHEET_SCALE);
  }
}
