// =====================================================================
//  runtime.js: the "CPU": loads a cart and runs the game loop
// ---------------------------------------------------------------------
//  1. Copy the cart's data (sprites, map, palettes) into RAM. The game
//     can change RAM (e.g. mset to remove a coin) without touching the
//     cart you're editing. Like a ROM cartridge vs the console's memory.
//  2. Compile the cart's code, handing it the console API (cls, spr, btn...).
//  3. Run a FIXED-TIMESTEP loop: update() exactly 60 times per second
//     no matter how fast the monitor refreshes, then draw() and present.
//  4. Scenes: scene(title) hands the loop to an object with its own
//     init/update/draw (a title screen, a level, a game over screen).
//     Your global update/draw (if you have them) still run first.
// =====================================================================

import { explainError } from '../help/errors.js';
import { SCREEN_W, SCREEN_H, FPS, SPRITE_COUNT, BANK_COUNT } from './specs.js';
import { Juice } from './juice.js';
import { collisionApi } from './collide.js';
import { Dialog } from './dialog.js';

const STEP_MS = 1000 / FPS;

// Lines our wrapper adds before the cart's code, so error line numbers can be mapped back.
// (The browser adds 2 lines for the "function anonymous(...) {" header, plus our 3 below.)
const HEADER_LINES = 5;

const GFX_FUNCS = ['cls', 'camera', 'pset', 'pget', 'line', 'rect', 'rectfill', 'circ', 'circfill',
  'print', 'textw', 'spr', 'map', 'maptop', 'mget', 'mset', 'fget', 'fset', 'setpal', 'getpal', 'sget'];
const SOUND_FUNCS = ['sound', 'play', 'quiet', 'wave'];
const JUICE_FUNCS = ['burst', 'particles', 'tween', 'ease', 'shake'];
const FADE_FRAMES = 30;   // a scene fade: 15 frames to black, 15 back
// 4×4 ordered dither: which pixels go dark first, for a retro-looking fade
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

export function cartToRam(cart) {
  return {
    sprites: cart.sprites.slice(),
    flags: cart.flags.slice(),
    spritePal: cart.spritePal.slice(),
    palettes: cart.palettes.slice(),
    map: cart.map.slice(),
    mapTop: cart.mapTop ? cart.mapTop.slice() : new Uint8Array(cart.map.length),
    patterns: cart.patterns ? cart.patterns.slice() : new Uint8Array(0),
    songs: cart.songs ? cart.songs.map((s) => ({ ...s, order: s.order.slice() })) : [],
    waveform: cart.waveform ? cart.waveform.slice() : null,
    sfx: cart.sfx ? cart.sfx.map((f) => ({ ...f, pitch: f.pitch.slice(), vol: f.vol.slice() })) : [],
    name: cart.name || 'untitled',
  };
}

// The cart's extra sheets (1-7) as they were at power-on. They stay on the
// "cartridge": bank(n) copies one into the live sheet, the way old consoles
// copied tiles from ROM into video memory. (This file can't import cart.js:
// published games bundle only the console files.)
function copyBanks(cart) {
  return Array.from({ length: BANK_COUNT - 1 }, (_, i) => {
    const b = cart.banks?.[i];
    return b ? { sprites: b.sprites.slice(), flags: b.flags.slice(), spritePal: b.spritePal.slice() } : null;
  });
}

// save() / load() keep data between play sessions. In a browser that's
// localStorage (one slot per cart name); anywhere else, plain memory.
const memoryStore = new Map();
function browserStorage() {
  try { return globalThis.localStorage; } catch { return null; }
}
const storage = {
  get: (k) => (browserStorage() ? browserStorage().getItem(k) : memoryStore.get(k) ?? null),
  set: (k, v) => (browserStorage() ? browserStorage().setItem(k, v) : memoryStore.set(k, v)),
  remove: (k) => (browserStorage() ? browserStorage().removeItem(k) : memoryStore.delete(k)),
};

export class Runtime {
  constructor({ gfx, input, sound, onError = () => {}, onLog = () => {}, onState = () => {} }) {
    Object.assign(this, { gfx, input, sound, onError, onLog, onState });
    this.running = false;
    this.frame = 0;
    this._tick = this._tick.bind(this);
    // the debugger
    this.paused = false;
    this.showHitboxes = false;
    this.watches = new Map();  // watch(name, value) from the game
    this.hitboxes = [];        // hitbox(x, y, w, h) from the game, in screen pixels
    this.stats = { fps: 0, updateMs: 0, drawMs: 0 };
    this._fpsCount = 0;
    this._fpsTime = 0;
    this.juice = new Juice(gfx);
    this.dialog = new Dialog(gfx, sound);
    this.current = null;       // the scene object, if the game uses scene()
    this.fade = null;          // a fade between scenes in progress
  }

  /** Insert the cartridge and power on. Returns false if the cart crashed on start. */
  boot(cart) {
    this.stop();
    this.ram = cartToRam(cart);
    this.rom = cartToRam(cart);   // the cart as it was at power-on: live edits are compared with this
    this.rom.banks = copyBanks(cart);
    this.bankNow = 0;
    // which sheet each live sprite was copied from, so live edits reach the right ones
    this.liveSheet = new Uint8Array(SPRITE_COUNT);
    this.musicNow = -1;
    this.code = cart.code;
    this.gfx.ram = this.ram;
    this.gfx.lastMap = null;
    this.gfx.camera(0, 0);
    this.gfx.shakeX = this.gfx.shakeY = 0;
    this.gfx.cls(0);
    this.juice.reset();
    this.dialog.reset();
    this.current = null;
    this.fade = null;
    this.frame = 0;
    this.paused = false;
    this.watches.clear();
    this.hitboxes = [];
    this.input.reset();
    if (this.ram.waveform) this.sound.wave(this.ram.waveform);

    try {
      this.fns = this._compile(cart.code);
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

  // Turn the cart's code into its init/update/draw functions.
  // __peek and __poke read and write the cart's own variables (used by live editing).
  _compile(code) {
    const api = this._api();
    const names = Object.keys(api);
    // The cart's code runs inside a block, so it may reuse API names (e.g. `let t`) without errors.
    const body = '"use strict";\n'
      + `const { ${names.join(', ')} } = __api;\n`
      + '{\n'
      + code
      + '\n;return { init: typeof init === "function" ? init : null,'
      + ' update: typeof update === "function" ? update : null,'
      + ' draw: typeof draw === "function" ? draw : null,'
      + ' __peek: (__s) => eval(__s), __poke: (__n, __v) => eval(__n + " = __v") };\n}';
    // eslint-disable-next-line no-new-func
    return new Function('__api', body)(api);
  }

  /**
   * Live editing: swap in new code while the game keeps running.
   * keep: variables whose current values carry over (everything else starts fresh from the new code).
   * names: every top-level name, so a scene object that was replaced can be found again.
   * init() is NOT run again. Returns { ok: true } or { ok: false, error } (the old code keeps running).
   */
  hotSwap(code, { keep = [], names = [] } = {}) {
    if (!this.running || !this.fns) return { ok: false, error: 'not running' };
    let fns;
    try {
      fns = this._compile(code);
    } catch (e) {
      return { ok: false, error: `${e?.name || 'Error'}: ${e?.message ?? e}` };
    }
    const old = this.fns;
    const peek = (f, n) => { try { return f.__peek(n); } catch { return undefined; } };
    for (const n of keep) {
      const v = peek(old, n);
      try { fns.__poke(n, v); } catch { /* it isn't a variable any more */ }
    }
    // a scene (or the scene being faded to) that is now a new object with the same name
    for (const n of names) {
      const before = peek(old, n);
      if (before === undefined || before === null || typeof before !== 'object') continue;
      if (this.current === before) this.current = peek(fns, n);
      if (this.fade?.next === before) this.fade.next = peek(fns, n);
    }
    this.fns = fns;
    this.code = code;
    return { ok: true };
  }

  /**
   * Live editing: copy what changed in the editors (sprites, map, sounds...) into the running game.
   * Only the cells you actually changed are copied, so a coin the game removed with mset stays gone.
   */
  syncAssets(cart) {
    if (!this.running || !this.rom) return;
    const fresh = cartToRam(cart);
    for (const k of ['palettes', 'map', 'mapTop']) {
      const src = fresh[k], rom = this.rom[k], ram = this.ram[k];
      if (!src || !rom || !ram || src.length !== rom.length) continue;
      for (let i = 0; i < src.length; i++) {
        if (src[i] !== rom[i]) { ram[i] = src[i]; rom[i] = src[i]; }
      }
    }
    // Sprites: every sheet's stored copy is kept up to date (so a later bank(n) gets
    // your newest art), but only sprites copied from that sheet change on screen now.
    const freshBanks = copyBanks(cart);
    for (let s = 0; s < BANK_COUNT; s++) {
      const src = s === 0 ? fresh : freshBanks[s - 1];
      if (!src) continue;
      if (s > 0 && !this.rom.banks[s - 1]) { this.rom.banks[s - 1] = src; continue; } // a sheet started while playing
      const rom = s === 0 ? this.rom : this.rom.banks[s - 1];
      for (const k of ['sprites', 'flags', 'spritePal']) {
        const shift = k === 'sprites' ? 6 : 0;   // 64 pixels per sprite, one flag/palette byte per sprite
        for (let i = 0; i < src[k].length; i++) {
          if (src[k][i] === rom[k][i]) continue;
          rom[k][i] = src[k][i];
          if (this.liveSheet[i >> shift] === s) this.ram[k][i] = src[k][i];
        }
      }
    }
    this.ram.sfx = fresh.sfx;
    if (fresh.waveform && !sameNumbers(fresh.waveform, this.rom.waveform)) this.sound.wave(fresh.waveform);
    this.rom.waveform = fresh.waveform;
    const musicChanged = !sameNumbers(fresh.patterns, this.rom.patterns) || JSON.stringify(fresh.songs) !== JSON.stringify(this.rom.songs);
    this.ram.patterns = fresh.patterns;
    this.ram.songs = fresh.songs;
    this.rom.patterns = fresh.patterns.slice();
    this.rom.songs = fresh.songs;
    // the song that's playing restarts with the new notes
    if (musicChanged && this.musicNow >= 0 && this.ram.songs[this.musicNow]) this.sound.playMusic?.(this.ram.songs[this.musicNow], this.ram.patterns);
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
    this.gfx.pad = this.input.device === 'pad';   // show gamepad icons for {A}, {B}...
    if (!this._update()) return false;
    if (!this._draw()) return false;
    this.gfx.present();
    return true;
  }

  /** Pause or resume the game (the debugger's PAUSE button). */
  setPaused(on) {
    this.paused = !!on;
    if (!on) this.last = performance.now();
    if (on) this.sound.quiet();
  }

  _update() {
    this.hitboxes = [];
    const t0 = performance.now();
    // a say() box is open: the game waits while the player reads
    const ok = this.dialog.open
      ? (this.dialog.step(this.input), this._juiceStep())
      : this._call('update') && this._sceneUpdate() && this._juiceStep();
    this.stats.updateMs = performance.now() - t0;
    if (ok) this.frame++;
    return ok;
  }

  _draw() {
    const t0 = performance.now();
    const g = this.gfx;
    [g.shakeX, g.shakeY] = this.juice.shakeOffset();
    this.juice.drewParticles = false;
    const ok = this._call('draw') && this._run(this.current?.draw, this.current);
    if (ok && !this.juice.drewParticles) this.juice.particles();
    g.shakeX = g.shakeY = 0;
    if (!ok) return false;
    this.dialog.draw();
    if (this.fade) this._drawFade();
    this.stats.drawMs = performance.now() - t0;
    if (this.showHitboxes) {
      const g = this.gfx, cx = g.camX, cy = g.camY;
      g.camera(0, 0);
      for (const h of this.hitboxes) g.rect(h.x, h.y, h.w, h.h, h.c);
      g.camera(cx, cy);
    }
    return true;
  }

  _tick(now) {
    if (!this.running) return;
    this.raf = requestAnimationFrame(this._tick);
    if (this.paused) { this.last = now; this.acc = 0; return; }
    this.acc += Math.min(now - this.last, 100); // if the tab was hidden, don't try to catch up forever
    this.last = now;
    let steps = 0;
    while (this.acc >= STEP_MS && steps < 4) {
      this.acc -= STEP_MS;
      steps++;
      this.input.update();
      this.gfx.pad = this.input.device === 'pad';   // show gamepad icons for {A}, {B}...
      if (!this._update()) return;
    }
    if (steps > 0) {
      if (!this._draw()) return;
      this.gfx.present();
      // frames actually drawn per second
      this._fpsCount++;
      if (now - this._fpsTime >= 1000) {
        this.stats.fps = Math.round(this._fpsCount * 1000 / (now - this._fpsTime));
        this._fpsCount = 0;
        this._fpsTime = now;
      }
    }
  }

  _call(name) {
    return this._run(this.fns && this.fns[name]);
  }

  // Run one of the cart's functions; a crash stops the game and shows the error.
  _run(fn, self) {
    if (typeof fn !== 'function') return true;
    try {
      fn.call(self);
      return true;
    } catch (e) {
      this._fail(e);
      return false;
    }
  }

  // ---- scenes ----

  /** scene(obj): switch to obj now. scene(obj, "fade"): fade to black, switch, fade back in. */
  _scene(obj, how) {
    if (obj === undefined) return this.current;
    if (obj !== null && typeof obj !== 'object') {
      throw new Error('scene: give it an object with update() and draw() in it, like scene(titleScreen)');
    }
    if (how === 'fade') {
      if (this.fade?.next === obj) return obj;     // already fading there
      this.fade = { next: obj, t: 0, switched: false };
      return obj;
    }
    if (how !== undefined) throw new Error(`scene: the 2nd thing can only be "fade" (you gave ${JSON.stringify(how)})`);
    this.fade = null;
    this.current = obj;
    obj?.init?.();
    return obj;
  }

  _sceneUpdate() {
    const f = this.fade;
    if (!f) return this._run(this.current?.update, this.current);
    // While fading, the scenes stand still. Halfway (screen fully dark) the new one starts.
    f.t++;
    if (!f.switched && f.t >= FADE_FRAMES / 2) {
      f.switched = true;
      this.current = f.next;
      if (!this._run(f.next?.init, f.next)) return false;
    }
    if (f.t >= FADE_FRAMES) this.fade = null;
    return true;
  }

  _drawFade() {
    const half = FADE_FRAMES / 2, t = this.fade.t;
    const dark = Math.round((t < half ? t / half : (FADE_FRAMES - t) / half) * 16);
    if (dark <= 0) return;
    const g = this.gfx, cx = g.camX, cy = g.camY;
    g.camera(0, 0);
    for (let y = 0; y < SCREEN_H; y++) {
      for (let x = 0; x < SCREEN_W; x++) if (BAYER[(y & 3) * 4 + (x & 3)] < dark) g.pset(x, y, 0);
    }
    g.camera(cx, cy);
  }

  // ---- sprite banks ----

  /**
   * bank(n): copy sheet n from the cart into the live sheet. bank(n, first, last)
   * copies only sprites first..last, so the hero can stay put while the scenery
   * changes. bank() says which sheet was loaded last.
   * Flags the game changed with fset() go back to the cart's values, just like
   * reloading tiles from a real cartridge.
   */
  _bank(n, first = 0, last = SPRITE_COUNT - 1) {
    if (n === undefined) return this.bankNow;
    if (!Number.isInteger(n) || n < 0 || n >= BANK_COUNT) {
      throw new Error(`bank(${n}): there are only ${BANK_COUNT} sheets, numbered 0-${BANK_COUNT - 1}`);
    }
    const src = n === 0 ? this.rom : this.rom.banks[n - 1];
    if (!src) throw new Error(`bank(${n}): sheet ${n} is empty. Draw on it in the SPRITES tab first.`);
    first = Math.max(0, Math.floor(first));
    last = Math.min(SPRITE_COUNT - 1, Math.floor(last));
    if (first > last) throw new Error(`bank(${n}, ${first}, ${last}): the first sprite must come before the last one`);
    // Three quick block copies (about 17 KB in all): cheap enough for any scene change.
    this.ram.sprites.set(src.sprites.subarray(first * 64, (last + 1) * 64), first * 64);
    this.ram.flags.set(src.flags.subarray(first, last + 1), first);
    this.ram.spritePal.set(src.spritePal.subarray(first, last + 1), first);
    this.liveSheet.fill(n, first, last + 1);
    this.bankNow = n;
  }

  // Particles, tweens and shake move on by one frame; then() callbacks of finished tweens run.
  _juiceStep() {
    for (const then of this.juice.step()) if (!this._run(then)) return false;
    return true;
  }

  _fail(e) {
    this.stop();
    const message = `${e?.name || 'Error'}: ${e?.message ?? e}`;
    const line = errorLine(e);
    // a plain-English explanation, e.g. "Did you mean player?"
    const hint = explainError(message, this.code, Object.keys(this._api()));
    this.onError({ message, line, hint });
    this._drawError(message, line, hint);
  }

  _drawError(message, line, hint) {
    const g = this.gfx;
    g.shakeX = g.shakeY = 0;
    g.camera(0, 0);
    g.cls(22);
    g.rectfill(0, 0, SCREEN_W, 11, 7);
    g.print('GAME STOPPED' + (line ? `  LINE ${line}` : ''), 4, 3, 5);
    const msg = wrap(message, 38).slice(0, 6);
    msg.forEach((l, i) => g.print(l, 4, 18 + i * 7, 25));
    if (hint) wrap(hint, 38).slice(0, 13 - msg.length).forEach((l, i) => g.print(l, 4, 25 + (msg.length + i) * 7, 12));
    g.print('FIX THE CODE, THEN PRESS RUN', 4, SCREEN_H - 10, 24);
    g.present();
  }

  // Everything a cart's code can call. This is the console's whole "API".
  _api() {
    const g = this.gfx, snd = this.sound, inp = this.input;
    const api = {};
    for (const f of GFX_FUNCS) api[f] = g[f].bind(g);
    for (const f of SOUND_FUNCS) api[f] = snd[f].bind(snd);
    for (const f of JUICE_FUNCS) api[f] = this.juice[f].bind(this.juice);
    api.scene = (obj, how) => this._scene(obj, how);
    api.bank = (n, first, last) => this._bank(n, first, last);
    Object.assign(api, {
      // music(n) plays song n from the MUSIC tab; music() or music(-1) stops it
      music: (n = -1) => {
        this.musicNow = n < 0 || !this.ram.songs[n] ? -1 : n;
        if (this.musicNow < 0) return snd.stopMusic?.();
        snd.playMusic?.(this.ram.songs[n], this.ram.patterns);
      },
      // sfx(n) plays sound effect n from the SFX tab (on its usual channel, or on ch)
      sfx: (n, ch) => {
        const fx = this.ram.sfx[n | 0];
        if (!fx) throw new Error(`sfx(${n}): there are only ${this.ram.sfx.length} sound effects (0-${this.ram.sfx.length - 1})`);
        snd.playSfx?.(fx, ch);
      },
      // save(key, value) keeps a value (number, text, list or object) even after the game is closed.
      // load(key, fallback) gets it back, or fallback if nothing was saved yet. save(key, null) forgets it.
      save: (key, value) => {
        const k = `retromium.save.${this.ram.name}`;
        const all = JSON.parse(storage.get(k) || '{}');
        if (value === null || value === undefined) delete all[key];
        else all[key] = value;
        storage.set(k, JSON.stringify(all));
      },
      load: (key, fallback = null) => {
        const all = JSON.parse(storage.get(`retromium.save.${this.ram.name}`) || '{}');
        return key in all ? all[key] : fallback;
      },
      // debugging helpers: shown in the DEBUG panel under the console
      watch: (name, value) => { this.watches.set(String(name), value); },
      hitbox: (x, y, w, h, c = 8) => {
        if (this.showHitboxes) this.hitboxes.push({ x: Math.floor(x - this.gfx.camX), y: Math.floor(y - this.gfx.camY), w, h, c });
      },
      btn: (b, player) => inp.btn(b, player),
      btnp: (b, player) => inp.btnp(b, player),
      ...collisionApi(g),
      // say("Hi!") opens a text box; talking() is true while one is showing
      say: (text, opts) => this.dialog.say(text, opts),
      talking: () => this.dialog.open,
      // anim([1, 2, 3, 2], 8): which sprite of a looping animation to show right now
      anim: (frames, speed = 8, start = 0) => {
        if (!Array.isArray(frames) || !frames.length) throw new Error('anim: give it a list of sprite numbers, like anim([1, 2, 3, 2])');
        const i = Math.floor(Math.max(0, this.frame - start) / Math.max(1, speed));
        return frames[i % frames.length];
      },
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

function sameNumbers(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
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
