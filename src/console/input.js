// =====================================================================
//  input.js: the joypad
// ---------------------------------------------------------------------
//  8 buttons, like a classic handheld. Input is "latched" once per game
//  tick: update() takes a snapshot of what's held, and keeps the
//  previous snapshot so btnp() can tell "just pressed" from "held".
//  Keyboard, on-screen buttons and USB/Bluetooth gamepads all feed in.
//
//  Two players: btn("left", 2) reads player 2, who uses W A S D, Q (A)
//  and E (B) on the keyboard, or the second gamepad. Inside, player 2's
//  buttons are stored with a "2:" in front ("2:left").
// =====================================================================

export const BUTTONS = ['left', 'right', 'up', 'down', 'a', 'b', 'start', 'select'];

const KEYMAP = {
  ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down',
  KeyZ: 'a', KeyX: 'b', Enter: 'start', ShiftLeft: 'select', ShiftRight: 'select',
};

// Player 2 on the same keyboard
const KEYMAP2 = {
  KeyA: 'left', KeyD: 'right', KeyW: 'up', KeyS: 'down',
  KeyQ: 'a', KeyE: 'b', Digit1: 'start', Digit2: 'select',
};
const keyButton = (code) => KEYMAP[code] ?? (KEYMAP2[code] ? `2:${KEYMAP2[code]}` : null);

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
    // What the player touched last: 'keys' (keyboard) or 'pad' (a gamepad or
    // the on-screen buttons). print("{A}") uses it to show Z or an A button.
    this.device = 'keys';
    this.ignore = new Set();  // buttons to ignore until they're let go (see ignoreUntilReleased)
  }

  /** True if this key event is a game button (used to route keys away from editors). */
  handles(e) { return keyButton(e.code) !== null; }

  attach(target = window) {
    target.addEventListener('keydown', (e) => {
      const b = keyButton(e.code);
      if (!b || !this.enabled || isEditable(e.target) || e.ctrlKey || e.metaKey) return;
      e.preventDefault(); // stop arrows from scrolling the page
      this.keys.add(b);
      if (!b.startsWith('2:')) this.device = 'keys';
    });
    target.addEventListener('keyup', (e) => {
      const b = keyButton(e.code);
      if (b) this.keys.delete(b);
    });
    target.addEventListener('blur', () => this.keys.clear());
  }

  press(b) { this.virtual.add(b); this.device = 'pad'; }
  release(b) { this.virtual.delete(b); }

  reset() {
    this.keys.clear(); this.virtual.clear(); this.cur.clear(); this.prev.clear();
  }

  /** Pretend a button isn't held until the player lets go of it. When START on a
   *  gamepad starts the game, the game shouldn't also see that same press. */
  ignoreUntilReleased(b) { this.ignore.add(b); }

  /** Called once per game tick, before update(). */
  update() {
    this.prev = this.cur;
    const now = new Set([...this.keys, ...this.virtual]);
    let pads = [];
    try { pads = globalThis.navigator?.getGamepads?.() ?? []; }
    catch { /* Embedded players can have gamepads disabled. */ }
    // the first gamepad is player 1, the second is player 2
    [...pads].filter(Boolean).slice(0, 2).forEach((pad, n) => {
      const add = (name) => { now.add(n === 0 ? name : `2:${name}`); if (n === 0) this.device = 'pad'; };
      for (const [name, i] of Object.entries(PAD)) if (pad.buttons[i]?.pressed) add(name);
      if (pad.axes[0] < -0.5) add('left');
      if (pad.axes[0] > 0.5) add('right');
      if (pad.axes[1] < -0.5) add('up');
      if (pad.axes[1] > 0.5) add('down');
    });
    for (const b of this.ignore) {
      if (now.has(b)) now.delete(b);
      else this.ignore.delete(b);
    }
    this.cur = now;
  }

  btn(b, player = 1) { return this.cur.has(normalize(b, player)); }
  btnp(b, player = 1) { const n = normalize(b, player); return this.cur.has(n) && !this.prev.has(n); }
  isDown(name) { return this.cur.has(name); }
}

function normalize(b, player = 1) {
  const name = typeof b === 'number' ? BUTTONS[b] : String(b).toLowerCase();
  if (!BUTTONS.includes(name)) {
    throw new Error(`Unknown button "${b}". Use one of: ${BUTTONS.join(', ')}`);
  }
  if (player !== 1 && player !== 2) throw new Error(`btn: player can be 1 or 2 (you gave ${JSON.stringify(player)})`);
  return player === 2 ? `2:${name}` : name;
}
