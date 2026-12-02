// =====================================================================
//  checker.js: grade a lesson challenge by running the code invisibly
// ---------------------------------------------------------------------
//  A Harness is a second, hidden Retromium: its own runtime, screen
//  and buttons, with no sound and no visible canvas. A challenge's
//  check(h) function drives it like a robot player:
//
//    h.frames(60, ['right'])  hold right for one second
//    h.tap('a')                press and release A
//    h.pixel(80, 72)           which color is at (80, 72)?
//    h.count(8)                how many red pixels are on screen?
//    h.box(8)                  the rectangle around all red pixels
//    h.peek('score')           read a variable from the player's code
//
//  check() returns true when the challenge is solved, or a string
//  telling the learner what's still missing.
// =====================================================================

import { Gfx } from '../console/gfx.js';
import { Input } from '../console/input.js';
import { Runtime } from '../console/runtime.js';
import { SCREEN_W, SCREEN_H } from '../console/specs.js';
import { emptyCart } from '../cart.js';

const silent = { sound() {}, play() {}, quiet() {}, wave() {}, playSfx() {}, playMusic() {}, stopMusic() {}, init() {} };
let nextId = 0;

export class Harness {
  /** cart: the cart to borrow sprites/map/sfx from; code: the learner's code. */
  constructor(cart, code) {
    this.peekName = `__retroPeek${nextId++}`;
    this.cart = { ...cart, name: `challenge-${cart.name}-${this.peekName}`, code: `${code}\n;globalThis.${this.peekName} = (s) => eval(s);` };
    this.logs = [];
    this.error = null;
    this.input = new Input();
    // ignore any real gamepad: only the robot's buttons count
    this.input.update = function () { this.prev = this.cur; this.cur = new Set(this.virtual); };
    this.gfx = new Gfx();
    this.rt = new Runtime({
      gfx: this.gfx, input: this.input, sound: silent,
      onLog: (t) => this.logs.push(t),
      onError: (e) => { this.error ??= e; },
    });
  }

  /** Power on. False if the code crashed straight away. */
  boot() {
    const ok = this.rt.boot(this.cart);
    this.rt.stop(); // no animation loop: we step frames by hand
    return ok && !this.error;
  }

  /** Turn it off and on again (save data survives, like a real reboot). */
  reboot() { return this.boot(); }

  /** Run n frames while holding the given buttons. False if the code crashed. */
  frames(n = 1, hold = []) {
    for (const b of hold) this.input.press(b);
    for (let i = 0; i < n && !this.error; i++) this.rt.step();
    for (const b of hold) this.input.release(b);
    return !this.error;
  }

  /** Press a button for one frame, then let go for one frame. */
  tap(button) { return this.frames(1, [button]) && this.frames(1); }

  pixel(x, y) { return this.gfx.fb[(y | 0) * SCREEN_W + (x | 0)]; }

  /** How many pixels of `color` are on screen (or inside [x, y, w, h]). */
  count(color, [rx, ry, rw, rh] = [0, 0, SCREEN_W, SCREEN_H]) {
    let n = 0;
    for (let y = Math.max(0, ry); y < Math.min(SCREEN_H, ry + rh); y++)
      for (let x = Math.max(0, rx); x < Math.min(SCREEN_W, rx + rw); x++)
        if (this.gfx.fb[y * SCREEN_W + x] === color) n++;
    return n;
  }

  /** The smallest rectangle holding every pixel of `color`, or null if there are none. */
  box(color) {
    let x0 = Infinity, y0 = Infinity, x1 = -1, y1 = -1;
    for (let y = 0; y < SCREEN_H; y++)
      for (let x = 0; x < SCREEN_W; x++)
        if (this.gfx.fb[y * SCREEN_W + x] === color) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
    return x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 };
  }

  /** Separate blobs of `color` (pixels touching side by side count as one blob). */
  blobs(color) {
    const seen = new Uint8Array(SCREEN_W * SCREEN_H), out = [];
    for (let i = 0; i < seen.length; i++) {
      if (seen[i] || this.gfx.fb[i] !== color) continue;
      let size = 0;
      const stack = [i];
      seen[i] = 1;
      while (stack.length) {
        const j = stack.pop(), x = j % SCREEN_W, y = (j / SCREEN_W) | 0;
        size++;
        for (const k of [x > 0 ? j - 1 : -1, x < SCREEN_W - 1 ? j + 1 : -1, j - SCREEN_W, j + SCREEN_W]) {
          if (k >= 0 && k < seen.length && !seen[k] && this.gfx.fb[k] === color) { seen[k] = 1; stack.push(k); }
        }
      }
      out.push(size);
    }
    return out;
  }

  /** Read a variable (or any expression) from inside the learner's code. undefined if it doesn't exist. */
  peek(expr) {
    try { return globalThis[this.peekName]?.(expr); } catch { return undefined; }
  }

  /** Does the learner's code mention this text? (Ignores comments.) */
  uses(text) { return this.cart.code.replace(/\/\/.*$/gm, '').includes(text); }

  /** Clean up: forget save data and the peek hook. */
  dispose() {
    delete globalThis[this.peekName];
    const key = `retromium.save.${this.cart.name}`;
    if (globalThis.localStorage) globalThis.localStorage.removeItem(key);
  }
}

/**
 * Grade one challenge. Returns { pass, message, error? }.
 *   challenge.check(h) returns true (solved) or a string (what's missing).
 */
export function gradeChallenge(challenge, code, cart = null) {
  const h = new Harness(cart ?? emptyCart('challenge'), code);
  try {
    if (!h.boot()) return crashed(h);
    let verdict;
    try { verdict = challenge.check(h); } catch (e) { verdict = `The checker got confused (${e.message}). Make sure your code runs first.`; }
    if (h.error) return crashed(h);
    if (verdict === true) return { pass: true, message: challenge.success || 'Solved! Nice work.' };
    return { pass: false, message: typeof verdict === 'string' ? verdict : 'Not quite yet. Run it and compare with the task.' };
  } finally {
    h.dispose();
  }
}

function crashed(h) {
  const { message, line, hint } = h.error;
  return { pass: false, error: h.error, message: `Your code crashed${line ? ` on line ${line}` : ''}: ${message}` + (hint ? `\n💡 ${hint}` : '') };
}
