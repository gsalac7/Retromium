// Helpers for building tutorial carts from readable text art.

import { emptyCart } from '../cart.js';
import { MAP_W, PATTERN_ROWS, NOTE_OFF, cellIndex } from '../console/specs.js';
import { noteToMidi } from '../console/sound.js';
import { presetSfx } from '../editors/sfx-editor.js';

/** A fresh cart with code and (optionally) custom palettes: [[s0,s1,s2,s3], ...8]. */
export function makeCart(name, code, palettes) {
  const cart = emptyCart(name);
  cart.code = code;
  if (palettes) {
    if (palettes.length !== 8) throw new Error(`${name}: need 8 palettes`);
    cart.palettes = Uint8Array.from(palettes.flat());
  }
  return cart;
}

/**
 * Draw an 8x8 sprite from 8 strings of digits 0-3.
 * sprite(), bigSprite() and flags() work on any sheet: pass useSheet(cart, 2)
 * (from cart.js) instead of cart to draw on sheet 2, for games that use bank().
 */
export function sprite(cart, n, pal, rows) {
  if (rows.length !== 8 || rows.some((r) => r.length !== 8)) throw new Error(`sprite ${n}: art must be 8x8`);
  cart.spritePal[n] = pal;
  rows.forEach((row, y) => [...row].forEach((ch, x) => { cart.sprites[n * 64 + y * 8 + x] = +ch; }));
}

/** Draw a 16x16 sprite (4 sprites: n, n+1, n+16, n+17) from 16 strings of 16 digits. */
export function bigSprite(cart, n, pal, rows) {
  if (rows.length !== 16 || rows.some((r) => r.length !== 16)) throw new Error(`big sprite ${n}: art must be 16x16`);
  for (let q = 0; q < 4; q++) {
    const qx = (q % 2) * 8, qy = Math.floor(q / 2) * 8;
    sprite(cart, n + (q % 2) + Math.floor(q / 2) * 16, pal, rows.slice(qy, qy + 8).map((r) => r.slice(qx, qx + 8)));
  }
}

/** Set flags: { spriteNumber: bitmask }. */
export function flags(cart, table) {
  for (const [n, f] of Object.entries(table)) cart.flags[n] = f;
}

/** Paint the map from text rows, using a legend { char: spriteNumber }. */
export function asciiMap(cart, rows, legend, ox = 0, oy = 0) {
  const w = rows[0].length;
  rows.forEach((row, y) => {
    if (row.length !== w) throw new Error(`map row ${y} is ${row.length} wide, expected ${w}: "${row}"`);
    [...row].forEach((ch, x) => {
      if (!(ch in legend)) throw new Error(`map row ${y}: unknown tile "${ch}"`);
      cart.map[(oy + y) * MAP_W + ox + x] = legend[ch];
    });
  });
}

/**
 * Write one channel of a music pattern from 32 space-separated tokens:
 * a note ("C4", "F#3"), "." for empty, or "off" to stop the previous note.
 */
export function pattern(cart, p, ch, rows, { duty = 2, vol = 12, fx = 0 } = {}) {
  const tokens = rows.trim().split(/\s+/);
  if (tokens.length !== PATTERN_ROWS) throw new Error(`pattern ${p} ch ${ch}: need ${PATTERN_ROWS} steps, got ${tokens.length}`);
  tokens.forEach((t, r) => {
    const i = cellIndex(p, ch, r);
    if (t === '.') return;
    if (t === 'off') { cart.patterns[i] = NOTE_OFF; return; }
    cart.patterns[i] = noteToMidi(t);
    cart.patterns[i + 1] = duty;
    cart.patterns[i + 2] = vol;
    cart.patterns[i + 3] = fx;
  });
}

/** Set up a song: song(cart, 0, { bpm: 140, order: [0, 1] }). */
export function song(cart, n, { bpm = 120, loop = true, order = [0] }) {
  cart.songs[n] = { bpm, loop, order };
}

/**
 * Shorthand for pattern rows: "E5/4 G5/2 -/2 _/8" becomes 16 tokens.
 *   NOTE/n  play the note, then let it ring for n rows in total
 *   -/n     note off (silence) for n rows
 *   _/n     n empty rows (whatever was playing keeps playing)
 * A token with no /n lasts one row.
 */
export function seq(text) {
  const out = [];
  for (const tok of text.trim().split(/\s+/)) {
    const [what, n = '1'] = tok.split('/');
    const len = +n;
    if (!(len >= 1)) throw new Error(`seq: bad length in "${tok}"`);
    if (what === '_') out.push(...Array(len).fill('.'));
    else out.push(what === '-' ? 'off' : what, ...Array(len - 1).fill('.'));
  }
  return out.join(' ');
}

/** Repeat a seq() chunk: rep("C2/2 C6/2", 8). */
export const rep = (text, n) => Array(n).fill(text).join(' ');

/**
 * Put sound effects in a cart. Each entry is a preset name ("LASER", "COIN"...)
 * or { inst, speed, pitch: [...], vol: [...] } with one pitch/volume per step.
 * Pitch 0 = C2, 12 = C3, 24 = C4 (middle C), 36 = C5. Volume 0-15.
 */
export function sfxList(cart, list) {
  list.forEach((def, n) => {
    if (typeof def === 'string') { cart.sfx[n] = presetSfx(def); return; }
    const f = cart.sfx[n];
    f.inst = def.inst ?? 2;
    f.speed = def.speed ?? 3;
    f.len = def.pitch.length;
    def.pitch.forEach((p, i) => { f.pitch[i] = p; });
    def.vol.forEach((v, i) => { f.vol[i] = v; });
  });
}

/** Build several 8x8 sprites at once: { n: [pal, rows] }. */
export function sprites(cart, table) {
  for (const [n, [pal, rows]] of Object.entries(table)) sprite(cart, +n, pal, rows);
}

/** Draw a sprite of any size (a multiple of 8 both ways) from rows of digits, starting at sprite n. */
export function spriteBlock(cart, n, pal, rows) {
  const w = rows[0].length / 8, h = rows.length / 8;
  if (!Number.isInteger(w) || !Number.isInteger(h) || rows.some((r) => r.length !== rows[0].length)) {
    throw new Error(`sprite block ${n}: rows must all be the same length, a multiple of 8 (got ${rows.map((r) => r.length)})`);
  }
  for (let ty = 0; ty < h; ty++) {
    for (let tx = 0; tx < w; tx++) {
      sprite(cart, n + ty * 16 + tx, pal, rows.slice(ty * 8, ty * 8 + 8).map((r) => r.slice(tx * 8, tx * 8 + 8)));
    }
  }
}
