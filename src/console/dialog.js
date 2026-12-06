// =====================================================================
//  dialog.js: say("Hello!"), the RPG-style text box
// ---------------------------------------------------------------------
//  say(text) puts a box at the bottom of the screen and types the text
//  out letter by letter. Z (the A button) shows it all at once, then
//  moves on. Several say() calls wait in line, one after another.
//
//  While a box is open the game holds still: the console doesn't call
//  update() until the player has read everything. draw() keeps running,
//  so the world stays on screen behind the box.
// =====================================================================

const LINE_CHARS = 36;   // letters per line (each letter is 4 pixels wide)
const LINES = 3;         // lines per box

// The letters of a line, as the typewriter sees them. A button tag like
// {A} counts as ONE letter, so the box never shows half of it ("{A").
const LETTER = /\{(?:A|B|DPAD|START|SELECT)\}|[^]/giu;
const letters = (line) => line.match(LETTER) ?? [];

/** Split text into pages of up to 3 lines of 36 letters, breaking between words. */
export function pages(text) {
  const lines = [];
  for (const para of String(text).split('\n')) {
    let line = '';
    for (const word of para.split(' ')) {
      if (line && (line + ' ' + word).length > LINE_CHARS) { lines.push(line); line = word; }
      else line = line ? line + ' ' + word : word;
      while (line.length > LINE_CHARS) { lines.push(line.slice(0, LINE_CHARS)); line = line.slice(LINE_CHARS); }
    }
    lines.push(line);
  }
  const out = [];
  for (let i = 0; i < lines.length; i += LINES) out.push(lines.slice(i, i + LINES));
  return out;
}

export class Dialog {
  constructor(gfx, sound) {
    this.gfx = gfx;
    this.sound = sound;
    this.reset();
  }

  reset() {
    this.queue = [];      // pages waiting: { lines, who, top, speed, blip }
    this.shown = 0;       // letters of the current page typed so far
    this.age = 0;
  }

  get open() { return this.queue.length > 0; }

  /** say(text, { who, top, speed, sound }) */
  say(text, opts = {}) {
    if (text === undefined || text === null) throw new Error('say: give it something to say, like say("Hello!")');
    const o = typeof opts === 'string' ? { who: opts } : (opts ?? {});
    for (const lines of pages(text)) {
      this.queue.push({ lines, who: o.who ? String(o.who) : '', top: !!o.top, speed: o.speed ?? 1, blip: o.sound !== false });
    }
  }

  /** One frame: type more letters; the A button shows everything, then moves to the next page. */
  step(input) {
    const page = this.queue[0];
    if (!page) return;
    this.age++;
    const total = letters(page.lines.join('')).length;
    if (input.btnp('a') || input.btnp('b')) {
      if (this.shown < total) this.shown = total;
      else { this.queue.shift(); this.shown = 0; this.age = 0; }
      return;
    }
    if (this.shown < total) {
      const before = Math.floor(this.shown);
      this.shown = Math.min(total, this.shown + page.speed);
      if (page.blip && Math.floor(this.shown) !== before && before % 3 === 0) this.sound.sound?.(1, 'C6', 0.02, 0.12);
    }
  }

  draw() {
    const page = this.queue[0];
    if (!page) return;
    const g = this.gfx, cx = g.camX, cy = g.camY, sx = g.shakeX, sy = g.shakeY;
    g.camera(0, 0);
    g.shakeX = g.shakeY = 0;
    const h = LINES * 8 + 8, y = page.top ? 4 : 144 - h - 4;
    g.rectfill(4, y, 152, h, 0);
    g.rect(4, y, 152, h, 5);
    g.rect(5, y + 1, 150, h - 2, 2);
    if (page.who) {                                  // the speaker's name on a little tab
      const w = page.who.length * 4 + 7;
      g.rectfill(8, y - 7, w, 8, 0);
      g.rect(8, y - 7, w, 8, 5);
      g.print(page.who.toUpperCase(), 12, y - 5, 12);
    }
    let left = Math.floor(this.shown);
    page.lines.forEach((line, i) => {
      const chars = letters(line);
      g.print(chars.slice(0, Math.max(0, left)).join(''), 9, y + 5 + i * 8, 5);
      left -= chars.length;
    });
    // all typed: a blinking arrow says "press A"
    if (this.shown >= letters(page.lines.join('')).length && this.age % 40 < 24) {
      const ax = 148, ay = y + h - 7;
      g.rectfill(ax - 2, ay, 5, 1, 12);
      g.rectfill(ax - 1, ay + 1, 3, 1, 12);
      g.pset(ax, ay + 2, 12);
    }
    g.camera(cx, cy);
    g.shakeX = sx;
    g.shakeY = sy;
  }
}
