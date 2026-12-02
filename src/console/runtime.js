// =====================================================================
//  runtime.js: the "CPU": loads a cart and runs the game loop
// ---------------------------------------------------------------------
//  1. Copy the cart's data (sprites, map, palettes) into RAM. The game
//     can change RAM (e.g. mset to remove a coin) without touching the
//     cart you're editing. Like a ROM cartridge vs the console's memory.
//  2. Compile the cart's code, handing it the console API (cls, spr, btn...).
//  3. Run a FIXED-TIMESTEP loop: update() exactly 60 times per second
//     no matter how fast the monitor refreshes, then draw() and present.
// =====================================================================

import { SCREEN_W, SCREEN_H, FPS } from './specs.js';

const STEP_MS = 1000 / FPS;

// Lines our wrapper adds before the cart's code, so error line numbers can be mapped back.
// (The browser adds 2 lines for the "function anonymous(...) {" header, plus our 3 below.)
const HEADER_LINES = 5;

const GFX_FUNCS = ['cls', 'camera', 'pset', 'pget', 'line', 'rect', 'rectfill', 'circ', 'circfill',
  'print', 'textw', 'spr', 'map', 'mget', 'mset', 'fget', 'fset', 'setpal', 'getpal', 'sget'];
const SOUND_FUNCS = ['sound', 'play', 'quiet', 'wave'];

export function cartToRam(cart) {
  return {
    sprites: cart.sprites.slice(),
    flags: cart.flags.slice(),
    spritePal: cart.spritePal.slice(),
    palettes: cart.palettes.slice(),
    map: cart.map.slice(),
    patterns: cart.patterns ? cart.patterns.slice() : new Uint8Array(0),
    songs: cart.songs ? cart.songs.map((s) => ({ ...s, order: s.order.slice() })) : [],
    waveform: cart.waveform ? cart.waveform.slice() : null,
  };
}

export class Runtime {
  constructor({ gfx, input, sound, onError = () => {}, onLog = () => {}, onState = () => {} }) {
    Object.assign(this, { gfx, input, sound, onError, onLog, onState });
    this.running = false;
    this.frame = 0;
    this._tick = this._tick.bind(this);
  }

  /** Insert the cartridge and power on. Returns false if the cart crashed on start. */
  boot(cart) {
    this.stop();
    this.ram = cartToRam(cart);
    this.gfx.ram = this.ram;
    this.gfx.camera(0, 0);
    this.gfx.cls(0);
    this.frame = 0;
    this.input.reset();
    if (this.ram.waveform) this.sound.wave(this.ram.waveform);

    const api = this._api();
    const names = Object.keys(api);
    // The cart's code runs inside a block, so it may reuse API names (e.g. `let t`) without errors.
    const body = '"use strict";\n'
      + `const { ${names.join(', ')} } = __api;\n`
      + '{\n'
      + cart.code
      + '\n;return { init: typeof init === "function" ? init : null,'
      + ' update: typeof update === "function" ? update : null,'
      + ' draw: typeof draw === "function" ? draw : null };\n}';
    try {
      // eslint-disable-next-line no-new-func
      this.fns = new Function('__api', body)(api);
    } catch (e) {
      this._fail(e);
      return false;
    }
    this.running = true;
    this.onState(true);
    if (!this._call('init')) return false;
    this.last = performance.now();
    this.acc = 0;
    this.raf = requestAnimationFrame(this._tick);
    return true;
  }

  stop() {
    const was = this.running;
    this.running = false;
    cancelAnimationFrame(this.raf);
    this.sound.quiet();
    this.input.reset();
    if (was) this.onState(false);
  }

  /** Advance exactly one tick (input -> update -> draw). Handy for tests and debugging. */
  step() {
    this.input.update();
    if (!this._call('update')) return false;
    this.frame++;
    if (!this._call('draw')) return false;
    this.gfx.present();
    return true;
  }

  _tick(now) {
    if (!this.running) return;
    this.raf = requestAnimationFrame(this._tick);
    this.acc += Math.min(now - this.last, 100); // if the tab was hidden, don't try to catch up forever
    this.last = now;
    let steps = 0;
    while (this.acc >= STEP_MS && steps < 4) {
      this.acc -= STEP_MS;
      steps++;
      this.input.update();
      if (!this._call('update')) return;
      this.frame++;
    }
    if (steps > 0) {
      if (!this._call('draw')) return;
      this.gfx.present();
    }
  }

  _call(name) {
    const fn = this.fns && this.fns[name];
    if (!fn) return true;
    try {
      fn();
      return true;
    } catch (e) {
      this._fail(e);
      return false;
    }
  }

  _fail(e) {
    this.stop();
    const message = `${e?.name || 'Error'}: ${e?.message ?? e}`;
    const line = errorLine(e);
    this.onError({ message, line });
    this._drawError(message, line);
  }

  _drawError(message, line) {
    const g = this.gfx;
    g.camera(0, 0);
    g.cls(22);
    g.rectfill(0, 0, SCREEN_W, 11, 7);
    g.print('CART CRASHED' + (line ? `  LINE ${line}` : ''), 4, 3, 5);
    wrap(message, 38).slice(0, 15).forEach((l, i) => g.print(l, 4, 18 + i * 7, 25));
    g.print('FIX THE CODE, THEN PRESS RUN', 4, SCREEN_H - 10, 24);
    g.present();
  }

  // Everything a cart's code can call. This is the console's whole "API".
  _api() {
    const g = this.gfx, snd = this.sound, inp = this.input;
    const api = {};
    for (const f of GFX_FUNCS) api[f] = g[f].bind(g);
    for (const f of SOUND_FUNCS) api[f] = snd[f].bind(snd);
    Object.assign(api, {
      // music(n) plays song n from the MUSIC tab; music() or music(-1) stops it
      music: (n = -1) => {
        if (n < 0 || !this.ram.songs[n]) return snd.stopMusic?.();
        snd.playMusic?.(this.ram.songs[n], this.ram.patterns);
      },
      btn: (b) => inp.btn(b),
      btnp: (b) => inp.btnp(b),
      t: () => this.frame / FPS,
      frame: () => this.frame,
      rnd: (n = 1) => Math.random() * n,
      rndi: (n) => Math.floor(Math.random() * n),
      flr: Math.floor, ceil: Math.ceil, round: Math.round, abs: Math.abs,
      min: Math.min, max: Math.max, sqrt: Math.sqrt,
      sin: Math.sin, cos: Math.cos, atan2: Math.atan2, PI: Math.PI,
      sgn: (v) => (v < 0 ? -1 : 1),
      clamp: (v, lo, hi) => Math.min(hi, Math.max(lo, v)),
      lerp: (a, b, k) => a + (b - a) * k,
      log: (...args) => this.onLog(args.map((a) => (typeof a === 'object' ? JSON.stringify(a) : String(a))).join(' ')),
      W: SCREEN_W,
      H: SCREEN_H,
    });
    return api;
  }
}

// Find the cart line where an error happened, from the browser's stack trace.
function errorLine(e) {
  const m = /<anonymous>:(\d+):\d+/.exec(e?.stack || '');
  if (!m) return null;
  const line = parseInt(m[1], 10) - HEADER_LINES;
  return line > 0 ? line : null;
}

function wrap(text, width) {
  const out = [];
  for (const para of String(text).split('\n')) {
    let line = '';
    for (const word of para.split(' ')) {
      if ((line + ' ' + word).trim().length > width) { if (line) out.push(line); line = word; }
      else line = (line + ' ' + word).trim();
      while (line.length > width) { out.push(line.slice(0, width)); line = line.slice(width); }
    }
    out.push(line);
  }
  return out;
}
