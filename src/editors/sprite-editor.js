// =====================================================================
//  sprite-editor.js: draw sprites, pick palettes, set flags
// ---------------------------------------------------------------------
//  A sprite stores numbers 0-3, not colors. Its palette decides what
//  those numbers look like. Change a palette and every sprite using it
//  changes color: that's how old games made red/blue/green enemies
//  from one drawing.
//
//  Every sprite is 8x8, but bigger characters are just neighbors on the
//  sheet. The SIZE buttons let you edit a 2x2 (16x16) or 4x4 (32x32)
//  block of sprites as one picture. Draw it with spr(n, x, y, {w: 2, h: 2}).
// =====================================================================

import { MASTER_PALETTE, PALETTE_COUNT, SPRITE_COUNT, SHEET_COLS, BANK_COUNT } from '../console/specs.js';
import { sheetOf, sheetInUse } from '../cart.js';
import {
  PixelSurface, paintSprite, renderSheet, sheetIndexFromEvent, drawSheetSelection, pad3, EMPTY_CSS, EMPTY_CSS_ALT, FLAG_COLORS,
} from './shared.js';

const CANVAS = 256;        // the editing canvas is always 256x256 screen pixels
const SHEET_SCALE = 3;     // sprite sheet zoom

export class SpriteEditor {
  constructor(store, els) {
    this.store = store;
    this.els = els;
    this.cur = 1;            // selected sprite (top-left of the block)
    this.size = 1;           // block size in sprites: 1, 2 or 4
    this.color = 1;          // palette slot we draw with (0-3)
    this.tool = 'pen';
    this.clipboard = null;
    this.stroke = null;      // set while the mouse button is held

    this.ectx = els.edit.getContext('2d');
    this.sctx = els.sheet.getContext('2d');
    this.sheetSurf = new PixelSurface(128, 128);

    // animation preview: frames are the open block and the next ones on the sheet
    this.anim = { frames: 2, speed: 8, playing: true, onion: false, tick: 0 };

    this.buildDom();
    this.bindEvents();
    this.bindAnim();

    store.on((kind, info) => {
      if (kind === 'load') { this.cur = 1; this.clampBlock(); }
      if (kind === 'bank') this.render();
      if (kind === 'restore' && info.kind === 'sprites') {   // UNDO / REDO / HISTORY: show what changed
        if (info.focus.bank !== undefined) this.store.setBank(info.focus.bank);
        if (info.focus.sprite !== undefined && !this.blockSprites().includes(info.focus.sprite)) { this.cur = info.focus.sprite; this.size = 1; }
        this.render();
      }
    });
  }

  // The sheet that's open (see store.sheet): shaped like a cart, so everything below
  // reads and writes sprites, flags and palettes the same way on any of the 8 sheets.
  get cart() { return this.store.sheet; }
  get pal() { return this.cart.spritePal[this.cur]; }
  get span() { return this.size * 8; }          // block width/height in pixels
  slotColor(p, s) { return MASTER_PALETTE[this.cart.palettes[p * 4 + s]]; }

  // The sprites in the current block, row by row.
  blockSprites() {
    const out = [];
    for (let r = 0; r < this.size; r++) for (let c = 0; c < this.size; c++) out.push(this.cur + r * SHEET_COLS + c);
    return out;
  }

  // Read/write one pixel of the block (x, y in 0..span-1). It may belong to any sprite in it.
  spriteAt(x, y) { return this.cur + (y >> 3) * SHEET_COLS + (x >> 3); }
  getPx(x, y) { return this.cart.sprites[this.spriteAt(x, y) * 64 + (y & 7) * 8 + (x & 7)]; }
  setPx(x, y, c) {
    if (x < 0 || y < 0 || x >= this.span || y >= this.span) return;
    this.cart.sprites[this.spriteAt(x, y) * 64 + (y & 7) * 8 + (x & 7)] = c;
  }
  readBlock() {
    const S = this.span, out = new Array(S * S);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) out[y * S + x] = this.getPx(x, y);
    return out;
  }
  writeBlock(arr, S = this.span) {
    for (let y = 0; y < Math.min(S, this.span); y++) for (let x = 0; x < Math.min(S, this.span); x++) this.setPx(x, y, arr[y * S + x]);
  }

  // A block must fit on the 16x16 sheet: move the selection left/up if needed.
  clampBlock() {
    let col = this.cur % SHEET_COLS, row = Math.floor(this.cur / SHEET_COLS);
    col = Math.min(col, SHEET_COLS - this.size);
    row = Math.min(row, SHEET_COLS - this.size);
    this.cur = row * SHEET_COLS + col;
  }

  // ---------- building the UI ----------

  buildDom() {
    const { colors, palettes, master, flags, sheets } = this.els;

    // MORE SHEETS: one button per sprite sheet (bank). Most games never open this.
    this.sheetEls = Array.from({ length: BANK_COUNT }, (_, s) => {
      const b = document.createElement('button');
      b.className = 'pixel-btn small sheet-btn';
      b.textContent = s;
      b.addEventListener('click', () => this.store.setBank(s));
      sheets?.append(b);
      return b;
    });

    this.colorEls = [0, 1, 2, 3].map((s) => {
      const b = document.createElement('button');
      b.className = 'color-slot';
      b.title = s === 0 ? 'Color 0: transparent' : `Color ${s} (key ${s + 1})`;
      b.innerHTML = `<span>${s === 0 ? 'Erase' : s}</span>`;
      b.setAttribute('aria-label', s === 0 ? 'Erase (key 1)' : b.title);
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
        const on = !((this.cart.flags[this.cur] >> bit) & 1);
        for (const n of this.blockSprites()) this.cart.flags[n] = on ? this.cart.flags[n] | (1 << bit) : this.cart.flags[n] & ~(1 << bit);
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
      if (e.altKey) {
        this.color = this.getPx(x, y);
        this.render();
        return;
      }
      const c = e.button === 2 ? 0 : this.color;
      this.snapshot();
      if (this.tool === 'fill') { this.flood(x, y, c); this.commit(); return; }
      this.stroke = { c, x0: x, y0: y, lx: x, ly: y, before: this.readBlock() };
      if (this.tool === 'pen') this.setPx(x, y, c);
      this.commit();
    });
    edit.addEventListener('pointermove', (e) => {
      const s = this.stroke;
      if (!s) return;
      const { x, y } = this.cellFromEvent(e);
      if (x === s.lx && y === s.ly) return;
      if (this.tool === 'pen') {
        this.line(s.lx, s.ly, x, y, s.c);          // a line, so fast strokes have no gaps
      } else {
        this.writeBlock(s.before);                 // shape tools: redraw from the original each move
        if (this.tool === 'line') this.line(s.x0, s.y0, x, y, s.c);
        else this.rect(s.x0, s.y0, x, y, s.c);
      }
      s.lx = x; s.ly = y;
      this.commit();
    });
    const end = () => { this.stroke = null; };
    edit.addEventListener('pointerup', end);
    edit.addEventListener('pointercancel', end);

    sheet.addEventListener('pointerdown', (e) => {
      const n = sheetIndexFromEvent(e, sheet);
      if (n >= 0) { this.cur = n; this.clampBlock(); this.render(); }
    });

    tools.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.tool) { this.tool = b.dataset.tool; this.render(); }
      if (b.dataset.size) this.setSize(+b.dataset.size);
      if (b.dataset.act) this.action(b.dataset.act);
    });
  }

  cellFromEvent(e) {
    const r = this.els.edit.getBoundingClientRect();
    const S = this.span;
    return {
      x: Math.max(0, Math.min(S - 1, Math.floor(((e.clientX - r.left) / r.width) * S))),
      y: Math.max(0, Math.min(S - 1, Math.floor(((e.clientY - r.top) / r.height) * S))),
    };
  }

  setSize(n) {
    this.size = n;
    this.clampBlock();
    this.render();
  }

  // ---------- editing ----------

  // Bresenham's line: step along the longer axis, nudging the other one.
  line(x0, y0, x1, y1, c) {
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    for (;;) {
      this.setPx(x0, y0, c);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
    }
  }

  rect(x0, y0, x1, y1, c) {
    const [ax, bx] = [Math.min(x0, x1), Math.max(x0, x1)], [ay, by] = [Math.min(y0, y1), Math.max(y0, y1)];
    for (let x = ax; x <= bx; x++) { this.setPx(x, ay, c); this.setPx(x, by, c); }
    for (let y = ay; y <= by; y++) { this.setPx(ax, y, c); this.setPx(bx, y, c); }
  }

  // Flood fill: replace a connected area of one color with another (across the whole block).
  flood(x, y, c) {
    const S = this.span, target = this.getPx(x, y);
    if (target === c) return;
    const stack = [[x, y]];
    while (stack.length) {
      const [cx, cy] = stack.pop();
      if (cx < 0 || cy < 0 || cx >= S || cy >= S || this.getPx(cx, cy) !== target) continue;
      this.setPx(cx, cy, c);
      stack.push([cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]);
    }
  }

  // Rebuild the block where each pixel (x, y) is read from `from(src, x, y, S)`.
  transform(from) {
    this.snapshot();
    const S = this.span, src = this.readBlock(), out = new Array(S * S);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) out[y * S + x] = from(src, x, y, S);
    this.writeBlock(out);
    this.commit();
  }

  action(act) {
    const T = {
      flipx: (s, x, y, S) => s[y * S + S - 1 - x],
      flipy: (s, x, y, S) => s[(S - 1 - y) * S + x],
      rotate: (s, x, y, S) => s[(S - 1 - x) * S + y],
      left: (s, x, y, S) => s[y * S + (x + 1) % S],
      right: (s, x, y, S) => s[y * S + (x + S - 1) % S],
      up: (s, x, y, S) => s[((y + 1) % S) * S + x],
      down: (s, x, y, S) => s[((y + S - 1) % S) * S + x],
      clear: () => 0,
    };
    if (T[act]) return this.transform(T[act]);
    if (act === 'copy') {
      const sprites = this.blockSprites();
      this.clipboard = {
        S: this.span, px: this.readBlock(),
        pal: sprites.map((n) => this.cart.spritePal[n]), flags: sprites.map((n) => this.cart.flags[n]), size: this.size,
      };
      this.render();
    } else if (act === 'paste' && this.clipboard) {
      this.snapshot();
      const cb = this.clipboard;
      this.writeBlock(cb.px, cb.S);
      // palettes and flags follow the sprites they were copied from
      for (let r = 0; r < Math.min(cb.size, this.size); r++) {
        for (let c = 0; c < Math.min(cb.size, this.size); c++) {
          const n = this.cur + r * SHEET_COLS + c, k = r * cb.size + c;
          this.cart.spritePal[n] = cb.pal[k];
          this.cart.flags[n] = cb.flags[k];
        }
      }
      this.commit();
    } else if (act === 'undo' || act === 'redo') {
      this[act]();
    }
  }

  setPalette(p) {
    if (this.blockSprites().every((n) => this.cart.spritePal[n] === p)) return;
    this.snapshot();
    for (const n of this.blockSprites()) this.cart.spritePal[n] = p;
    this.commit();
  }

  // Change one slot of the current palette to a master color.
  recolor(masterIndex) {
    this.snapshot();
    this.cart.palettes[this.pal * 4 + this.color] = masterIndex;
    this.commit();
  }

  // An edit is about to start: what came before becomes its own step in the HISTORY.
  snapshot() { this.store.history?.checkpoint(); }

  undo() { this.store.history?.undo('sprites'); }
  redo() { this.store.history?.redo('sprites'); }

  commit() {
    this.store.changed('sprites');
    this.render();
  }

  select(n) {
    this.cur = (n + SPRITE_COUNT) % SPRITE_COUNT;
    this.clampBlock();
    this.render();
  }

  onKey(e) {
    const mod = e.ctrlKey || e.metaKey;
    if (mod && e.key.toLowerCase() === 'z') { e.preventDefault(); if (e.shiftKey) this.redo(); else this.undo(); }
    else if (mod && e.key.toLowerCase() === 'y') { e.preventDefault(); this.redo(); }
    else if (mod && e.key.toLowerCase() === 'c') this.action('copy');
    else if (mod && e.key.toLowerCase() === 'v') this.action('paste');
    else if (mod) return;
    else if (['1', '2', '3', '4'].includes(e.key)) { this.color = +e.key - 1; this.render(); }
    else if (e.key === '[') this.select(this.cur - this.size);
    else if (e.key === ']') this.select(this.cur + this.size);
    else if (e.key === 'p') { this.tool = 'pen'; this.render(); }
    else if (e.key === 'f') { this.tool = 'fill'; this.render(); }
    else if (e.key === 'l') { this.tool = 'line'; this.render(); }
    else if (e.key === 'r') { this.tool = 'rect'; this.render(); }
    else if (e.key === 'o' && this.animOpen()) { this.anim.onion = !this.anim.onion; this.render(); }
    else if (e.key === 'h') this.action('flipx');
    else if (e.key === 'v') this.action('flipy');
  }

  // ---------- drawing the UI ----------

  render() {
    this.renderEdit();
    this.renderSheet();
    this.renderAnimInfo();

    const p = this.pal;
    const S = this.size;
    this.els.num.title = S > 1 ? `Draw it with spr(${this.cur}, x, y, {w: ${S}, h: ${S}})` : '';
    this.els.num.textContent = pad3(this.cur)
      + (S > 1 ? ` · ${S * 8}×${S * 8}` : '')
      + (this.cur === 0 && S === 1 ? ' (empty tile in the map)' : '');
    const bank = this.store.bank, cart = this.store.cart;
    if (this.els.sheetNum) this.els.sheetNum.textContent = String(bank);
    const hints = {
      pen: 'Drag to paint pixels.',
      line: 'Drag between two points.',
      rect: 'Drag to outline a box.',
      fill: 'Click a patch of one color to fill it.',
    };
    this.els.tip.textContent = this.color === 0 ? 'Erase with the selected tool.' : hints[this.tool];
    this.els.paletteTip.textContent = this.color === 0
      ? 'Slot 0 is transparent in sprites.'
      : `Pick a new color for P${p}, slot ${this.color}.`;
    this.els.call.textContent = `spr(${this.cur}, x, y${S > 1 ? `, {w: ${S}, h: ${S}}` : ''})`;
    const sample = this.els.sample.getContext('2d');
    sample.clearRect(0, 0, 64, 64);
    const scale = 64 / this.span;
    for (let y = 0; y < this.span; y++) for (let x = 0; x < this.span; x++) {
      const slot = this.getPx(x, y);
      if (!slot) continue;
      sample.fillStyle = this.slotColor(this.cart.spritePal[this.spriteAt(x, y)], slot);
      sample.fillRect(x * scale, y * scale, scale, scale);
    }
    this.els.tools.querySelector('[data-act=paste]').disabled = !this.clipboard;
    this.sheetEls.forEach((el, s) => {
      el.classList.toggle('active', s === bank);
      el.classList.toggle('empty', s > 0 && !sheetInUse(sheetOf(cart, s)));
      el.title = s === 0 ? 'Sheet 0: the one every game starts with'
        : `Sheet ${s}${sheetInUse(sheetOf(cart, s)) ? '' : ' (empty)'}. Load it in your game with bank(${s})`;
    });
    this.colorEls.forEach((el, s) => {
      el.style.background = s === 0 ? '' : this.slotColor(p, s);
      el.classList.toggle('transparent', s === 0);
      el.classList.toggle('active', s === this.color);
      el.setAttribute('aria-pressed', s === this.color);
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
    for (const b of this.els.tools.querySelectorAll('[data-tool]')) b.setAttribute('aria-pressed', b.classList.toggle('active', b.dataset.tool === this.tool));
    for (const b of this.els.tools.querySelectorAll('[data-size]')) b.setAttribute('aria-pressed', b.classList.toggle('active', +b.dataset.size === this.size));
  }

  renderEdit() {
    const ctx = this.ectx, S = this.span, cell = CANVAS / S, half = cell / 2;
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        const idx = this.getPx(x, y);
        const X = x * cell, Y = y * cell;
        if (idx === 0) {
          // checkerboard = transparent
          ctx.fillStyle = EMPTY_CSS; ctx.fillRect(X, Y, cell, cell);
          ctx.fillStyle = EMPTY_CSS_ALT; ctx.fillRect(X, Y, half, half); ctx.fillRect(X + half, Y + half, half, half);
          // onion skin: the previous frame shows faintly through empty pixels
          const ghost = this.onionPx(x, y);
          if (ghost) { ctx.globalAlpha = 0.3; ctx.fillStyle = ghost; ctx.fillRect(X, Y, cell, cell); ctx.globalAlpha = 1; }
        } else {
          ctx.fillStyle = this.slotColor(this.cart.spritePal[this.spriteAt(x, y)], idx);
          ctx.fillRect(X, Y, cell, cell);
        }
      }
    }
    ctx.lineWidth = 1;
    for (let i = 1; i < S; i++) {
      const edge = i % 8 === 0;
      if (!edge && S > 16) continue;   // at 32x32 only draw the sprite edges
      ctx.strokeStyle = edge ? 'rgba(255,255,255,0.35)' : i % 4 === 0 ? 'rgba(255,255,255,0.16)' : 'rgba(255,255,255,0.07)';
      ctx.beginPath();
      ctx.moveTo(i * cell + 0.5, 0); ctx.lineTo(i * cell + 0.5, CANVAS);
      ctx.moveTo(0, i * cell + 0.5); ctx.lineTo(CANVAS, i * cell + 0.5);
      ctx.stroke();
    }
  }

  // ---------- animation preview ----------
  // Frame i starts at sprite cur + i * size, exactly what spr() draws for
  // spr(cur + i * size, x, y, {w: size, h: size}).
  bindAnim() {
    const box = this.els.anim;
    if (!box) return;
    this.animCanvas = box.querySelector('canvas');
    this.actx = this.animCanvas.getContext('2d');
    this.animSurf = new PixelSurface(32, 32);
    box.addEventListener('click', (e) => {
      const act = e.target.closest('[data-anim]')?.dataset.anim;
      if (act === 'fewer') this.anim.frames = Math.max(1, this.anim.frames - 1);
      else if (act === 'more') this.anim.frames = Math.min(8, this.anim.frames + 1);
      else if (act === 'play') this.anim.playing = !this.anim.playing;
      else if (act === 'onion') this.anim.onion = !this.anim.onion;
      else return;
      this.render();
    });
    box.closest('details')?.addEventListener('toggle', () => this.render());
    box.querySelector('[data-anim=speed]').addEventListener('input', (e) => { this.anim.speed = +e.target.value; this.renderAnimInfo(); });
    const loop = () => {
      requestAnimationFrame(loop);
      if (!this.animCanvas.offsetParent) return;   // tab hidden: do nothing
      if (this.anim.playing) this.anim.tick++;
      this.drawAnimFrame();
    };
    requestAnimationFrame(loop);
  }

  animFrame() { return this.anim.frames > 1 ? Math.floor(this.anim.tick / this.anim.speed) % this.anim.frames : 0; }

  drawAnimFrame() {
    const S = this.size, n0 = this.cur + this.animFrame() * S, surf = this.animSurf;
    surf.fillRect(0, 0, 32, 32, [27, 24, 40]);
    for (let ty = 0; ty < S; ty++) {
      for (let tx = 0; tx < S; tx++) {
        const n = n0 + ty * SHEET_COLS + tx;
        if (n < SPRITE_COUNT) paintSprite(surf, this.cart, n, tx * 8, ty * 8);
      }
    }
    surf.commit();
    const ctx = this.actx, W = this.animCanvas.width;
    ctx.fillStyle = EMPTY_CSS;
    ctx.fillRect(0, 0, W, W);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(surf.canvas, 0, 0, S * 8, S * 8, 0, 0, W, W);
  }

  // Onion skin only works while ANIMATION PREVIEW is unfolded, so it never shows up unexplained.
  animOpen() { return !!this.els.anim?.closest('details')?.open; }

  // The previous frame's color at (x, y) of the block, for the onion skin.
  onionPx(x, y) {
    if (!this.anim.onion || !this.animOpen() || this.cur - this.size < 0) return null;
    const n = this.cur - this.size + (y >> 3) * SHEET_COLS + (x >> 3);
    const idx = this.cart.sprites[n * 64 + (y & 7) * 8 + (x & 7)];
    return idx ? this.slotColor(this.cart.spritePal[n], idx) : null;
  }

  renderAnimInfo() {
    const box = this.els.anim;
    if (!box) return;
    const { frames, speed, playing, onion } = this.anim, S = this.size;
    box.querySelector('[data-out=frames]').textContent = frames;
    box.querySelector('[data-out=speed]').textContent = speed;
    box.querySelector('[data-anim=play]').textContent = playing ? '❚❚ PAUSE' : '▶ PLAY';
    box.querySelector('[data-anim=onion]').classList.toggle('active', onion);
    const step = frames > 1 ? ` + flr(frame() / ${speed}) % ${frames}${S > 1 ? ` * ${S}` : ''}` : '';
    const size = S > 1 ? `, {w: ${S}, h: ${S}}` : '';
    box.parentElement.querySelector('.anim-hint [data-out=code]').textContent = `spr(${this.cur}${step}, x, y${size})`;
  }

  renderSheet() {
    renderSheet(this.sheetSurf, this.cart);
    this.sheetSurf.blitTo(this.sctx, 0, 0, SHEET_SCALE);
    drawSheetSelection(this.sctx, this.cur, SHEET_SCALE, this.size);
  }
}
