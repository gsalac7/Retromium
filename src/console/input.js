// =====================================================================
//  input.js: the joypad
// ---------------------------------------------------------------------
//  8 buttons, like a classic handheld. Input is "latched" once per game
//  tick: update() takes a snapshot of what's held, and keeps the
//  previous snapshot so btnp() can tell "just pressed" from "held".
//  Keyboard, on-screen buttons and USB/Bluetooth gamepads all feed in.
// =====================================================================

export const BUTTONS = ['left', 'right', 'up', 'down', 'a', 'b', 'start', 'select'];

const KEYMAP = {
  ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down',
  KeyZ: 'a', KeyX: 'b', Enter: 'start', ShiftLeft: 'select', ShiftRight: 'select',
};

// Button numbers in the browser's "standard" gamepad layout.
const PAD = { a: 0, b: 1, select: 8, start: 9, up: 12, down: 13, left: 14, right: 15 };

export function isEditable(el) {
  if (!el) return false;
  if (el.isContentEditable || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT') return true;
  return el.tagName === 'INPUT' && !['range', 'checkbox', 'button', 'file'].includes(el.type);
}

export class Input {
  constructor() {
    this.keys = new Set();    // held on the keyboard
    this.virtual = new Set(); // held via on-screen buttons
    this.cur = new Set();     // snapshot for this tick
    this.prev = new Set();    // snapshot for the previous tick
    this.enabled = false;     // only capture keys while a game runs
  }

  /** True if this key event is a game button (used to route keys away from editors). */
  handles(e) { return e.code in KEYMAP; }

  attach(target = window) {
    target.addEventListener('keydown', (e) => {
      const b = KEYMAP[e.code];
      if (!b || !this.enabled || isEditable(e.target) || e.ctrlKey || e.metaKey) return;
      e.preventDefault(); // stop arrows from scrolling the page
      this.keys.add(b);
    });
    target.addEventListener('keyup', (e) => {
      const b = KEYMAP[e.code];
      if (b) this.keys.delete(b);
    });
    target.addEventListener('blur', () => this.keys.clear());
  }

  press(b) { this.virtual.add(b); }
  release(b) { this.virtual.delete(b); }

  reset() {
    this.keys.clear(); this.virtual.clear(); this.cur.clear(); this.prev.clear();
  }

  /** Called once per game tick, before update(). */
  update() {
    this.prev = this.cur;
    const now = new Set([...this.keys, ...this.virtual]);
    const pads = typeof navigator !== 'undefined' && navigator.getGamepads ? navigator.getGamepads() : [];
    for (const pad of pads) {
      if (!pad) continue;
      for (const [name, i] of Object.entries(PAD)) if (pad.buttons[i]?.pressed) now.add(name);
      if (pad.axes[0] < -0.5) now.add('left');
      if (pad.axes[0] > 0.5) now.add('right');
      if (pad.axes[1] < -0.5) now.add('up');
      if (pad.axes[1] > 0.5) now.add('down');
    }
    this.cur = now;
  }

  btn(b) { return this.cur.has(normalize(b)); }
  btnp(b) { const n = normalize(b); return this.cur.has(n) && !this.prev.has(n); }
  isDown(name) { return this.cur.has(name); }
}

function normalize(b) {
  const name = typeof b === 'number' ? BUTTONS[b] : String(b).toLowerCase();
  if (!BUTTONS.includes(name)) {
    throw new Error(`Unknown button "${b}". Use one of: ${BUTTONS.join(', ')}`);
  }
  return name;
}
