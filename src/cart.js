// =====================================================================
//  cart.js: the cartridge format
// ---------------------------------------------------------------------
//  A cart is everything a game needs: code + sprites + flags + palettes + map.
//  In memory, the data lives in typed arrays (compact, fast). On disk it's
//  JSON with the arrays packed into strings, so a whole game fits in ~50KB.
// =====================================================================

import {
  SPRITE_COUNT, BANK_COUNT, MAP_W, MAP_H, DEFAULT_PALETTES, PATTERN_COUNT, PATTERN_ROWS, CELL_BYTES, CHANNELS, SONG_COUNT, DEFAULT_WAVE,
  SFX_COUNT, SFX_STEPS, SFX_PITCHES, SFX_INSTRUMENTS, newSfx,
} from './console/specs.js';

const PATTERN_BYTES = PATTERN_COUNT * CHANNELS * PATTERN_ROWS * CELL_BYTES;
export const newSong = () => ({ bpm: 120, loop: true, order: [0] });

export const CART_FORMAT = 'retromium-cart';
// Version 2 added sprite banks (extra sheets). Version 1 carts still open: they just have none.
export const CART_VERSION = 2;
const STORAGE_KEY = 'retromium.cart';

export const STARTER_CODE = `// My new Retromium game!
// init() runs once, update() 60x per second, draw() after every update.

let x, y;

function init() {
  x = 80;
  y = 80;
}

function update() {
  if (btn("left")) x -= 1;
  if (btn("right")) x += 1;
  if (btn("up")) y -= 1;
  if (btn("down")) y += 1;
  if (btnp("a")) sound(0, "C5", 0.1);
}

function draw() {
  cls(0);
  print("HELLO, RETROMIUM!", 46, 30, 12);
  circfill(x, y, 6, 8);
}
`;

export function emptyCart(name = 'untitled') {
  return {
    name,
    code: STARTER_CODE,
    sprites: new Uint8Array(SPRITE_COUNT * 64), // pixel values 0-3
    flags: new Uint8Array(SPRITE_COUNT),        // 8 flag bits per sprite
    spritePal: new Uint8Array(SPRITE_COUNT),    // which palette (0-7) each sprite uses
    palettes: Uint8Array.from(DEFAULT_PALETTES.flat()), // 8 x 4 master color indices
    map: new Uint8Array(MAP_W * MAP_H),         // sprite number per tile (0 = empty): the GROUND layer
    mapTop: new Uint8Array(MAP_W * MAP_H),      // the TOP layer: drawn in front of the player with maptop()
    patterns: new Uint8Array(PATTERN_BYTES),     // music patterns (see specs.js)
    songs: Array.from({ length: SONG_COUNT }, newSong),
    waveform: DEFAULT_WAVE.slice(),              // the wave channel's shape
    sfx: Array.from({ length: SFX_COUNT }, newSfx), // sound effects (see specs.js)
    // Sheets 1-7 for bank(n) (sheet 0 is sprites/flags/spritePal above). null = not used yet.
    banks: new Array(BANK_COUNT - 1).fill(null),
  };
}

// ---------- sprite banks ----------
// A "sheet" is one bank's worth of tile data: pixels, flags and each sprite's palette.
// Sheet 0 lives directly on the cart (so carts from before banks need no changes);
// sheets 1-7 live in cart.banks. Each sheet is stored exactly once: sheetOf() is
// the one place that knows where to find it.

/** A blank sheet of 256 sprites. */
export const emptySheet = () => ({
  sprites: new Uint8Array(SPRITE_COUNT * 64),
  flags: new Uint8Array(SPRITE_COUNT),
  spritePal: new Uint8Array(SPRITE_COUNT),
});

/** Sheet n of a cart ({ sprites, flags, spritePal }), or null if it isn't used yet. */
export function sheetOf(cart, n) {
  if (n === 0) return cart;
  return cart.banks?.[n - 1] ?? null;
}

/** Sheet n of a cart, created blank if it didn't exist yet (for editors and demo carts). */
export function useSheet(cart, n) {
  if (!(n >= 0 && n < BANK_COUNT)) throw new Error(`There are only ${BANK_COUNT} sheets (0-${BANK_COUNT - 1}), not ${n}.`);
  if (n === 0) return cart;
  if (!cart.banks) cart.banks = new Array(BANK_COUNT - 1).fill(null);
  return (cart.banks[n - 1] ??= emptySheet());
}

/** Does a sheet hold anything at all? Blank sheets aren't saved. */
export const sheetInUse = (sheet) => !!sheet && (sheet.sprites.some((v) => v) || sheet.flags.some((v) => v) || sheet.spritePal.some((v) => v));

// ---------- packing helpers ----------
const digits = (arr) => Array.from(arr).join('');
const hex = (arr) => Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('');

function unpackDigits(str, size) {
  const out = new Uint8Array(size);
  for (let i = 0; i < size && i < str.length; i++) out[i] = parseInt(str[i], 10) || 0;
  return out;
}

function unpackHex(str, size) {
  const out = new Uint8Array(size);
  for (let i = 0; i < size && i * 2 < str.length; i++) out[i] = parseInt(str.substr(i * 2, 2), 16) || 0;
  return out;
}

export function toJSON(cart) {
  return {
    format: CART_FORMAT,
    version: CART_VERSION,
    name: cart.name,
    code: cart.code,
    ...(cart.files ? { files: cart.files } : {}),
    sprites: digits(cart.sprites),
    flags: hex(cart.flags),
    spritePal: digits(cart.spritePal),
    palettes: Array.from(cart.palettes),
    map: hex(cart.map),
    // the TOP map layer came later; carts that don't use it leave it out (smaller files)
    ...(cart.mapTop?.some((t) => t) ? { mapTop: hex(cart.mapTop) } : {}),
    patterns: hex(cart.patterns),
    songs: cart.songs,
    waveform: cart.waveform,
    // each effect: speed, instrument, length, then pitches and volumes as hex strings
    sfx: cart.sfx.map((f) => [f.speed, f.inst, f.len, hex(f.pitch), hex(f.vol)]),
    // extra sheets, packed like sheet 0; left out entirely when a cart has none (smaller files)
    ...(cart.banks?.some(sheetInUse) ? {
      banks: cart.banks.map((b) => (sheetInUse(b) ? { sprites: digits(b.sprites), flags: hex(b.flags), spritePal: digits(b.spritePal) } : null)),
    } : {}),
  };
}

const clampInt = (v, lo, hi, def) => (Number.isFinite(+v) ? Math.min(hi, Math.max(lo, Math.round(+v))) : def);

function sfxFromJSON(raw) {
  const f = newSfx();
  if (!Array.isArray(raw)) return f;
  const [speed, inst, len, pitch, vol] = raw;
  f.speed = clampInt(speed, 1, 60, 4);
  f.inst = clampInt(inst, 0, SFX_INSTRUMENTS.length - 1, 2);
  f.len = clampInt(len, 1, SFX_STEPS, 16);
  f.pitch = Array.from(unpackHex(pitch || '', SFX_STEPS), (v) => Math.min(SFX_PITCHES - 1, v));
  f.vol = Array.from(unpackHex(vol || '', SFX_STEPS), (v) => Math.min(15, v));
  return f;
}

export function fromJSON(obj) {
  if (!obj || obj.format !== CART_FORMAT) throw new Error('This file is not a Retromium cart.');
  if (obj.version > CART_VERSION) throw new Error('This cart was made by a newer version of Retromium.');
  const cart = emptyCart(obj.name || 'untitled');
  cart.code = String(obj.code ?? '');
  if (Array.isArray(obj.files)) cart.files = obj.files;
  cart.sprites = unpackDigits(obj.sprites || '', SPRITE_COUNT * 64);
  cart.flags = unpackHex(obj.flags || '', SPRITE_COUNT);
  cart.spritePal = unpackDigits(obj.spritePal || '', SPRITE_COUNT);
  if (Array.isArray(obj.palettes) && obj.palettes.length === 32) cart.palettes = Uint8Array.from(obj.palettes, (c) => c & 31);
  cart.map = unpackHex(obj.map || '', MAP_W * MAP_H);
  cart.mapTop = unpackHex(obj.mapTop || '', MAP_W * MAP_H);
  // music arrived in a later version, so older carts simply have none
  cart.patterns = unpackHex(obj.patterns || '', PATTERN_BYTES);
  if (Array.isArray(obj.songs)) {
    cart.songs = cart.songs.map((def, i) => {
      const s = obj.songs[i];
      if (!s || !Array.isArray(s.order) || !s.order.length) return def;
      return { bpm: Math.min(300, Math.max(40, +s.bpm || 120)), loop: s.loop !== false, order: s.order.map((n) => Math.min(PATTERN_COUNT - 1, Math.max(0, n | 0))) };
    });
  }
  if (Array.isArray(obj.sfx)) cart.sfx = cart.sfx.map((def, i) => (obj.sfx[i] ? sfxFromJSON(obj.sfx[i]) : def));
  if (Array.isArray(obj.waveform) && obj.waveform.length === 32) cart.waveform = obj.waveform.map((v) => Math.min(15, Math.max(0, v | 0)));
  // sprite banks arrived in version 2; older carts have only sheet 0
  if (Array.isArray(obj.banks)) {
    cart.banks = cart.banks.map((_, i) => {
      const b = obj.banks[i];
      if (!b) return null;
      return {
        sprites: unpackDigits(b.sprites || '', SPRITE_COUNT * 64),
        flags: unpackHex(b.flags || '', SPRITE_COUNT),
        spritePal: unpackDigits(b.spritePal || '', SPRITE_COUNT),
      };
    });
  }
  return cart;
}

export function saveLocal(cart) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(toJSON(cart)));
}

export function loadLocal() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? fromJSON(JSON.parse(raw)) : null;
  } catch (e) {
    console.warn('Could not load saved cart:', e);
    return null;
  }
}
