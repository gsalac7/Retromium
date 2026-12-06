// =====================================================================
//  folder-format.js: a cart written out as readable files, and read back
// ---------------------------------------------------------------------
//  EXPORT AS WEB FOLDER (see folder-export.js) splits a cart into files
//  you can open and change in any text editor or paint program:
//
//     game.js            the code
//     sprites/*.png      the sprite sheets, in their real colours
//     data/sprites.js    which palette each sprite uses, its flags, and a
//                        text copy of the pixels (see "which copy wins")
//     data/palettes.js   the 8 palettes
//     data/map.js        the map, one line per row of tiles
//     data/music.js      songs and patterns, written like a tracker
//     data/sfx.js        the sound effects
//
//  Why .js files and not .json? A page opened straight from disk
//  (file://) isn't allowed to fetch() other files, and ES modules won't
//  load there either. A plain <script src="..."> still works, so every
//  data file is a tiny script that fills in one part of a global GAME
//  object: `GAME.map = [ ... ];`. The page then turns GAME into a cart.
//
//  Which copy wins: every part of the cart lives in exactly one file,
//  except sprite pixels. Browsers refuse to let a page read the pixels
//  of an image opened from disk (it's a privacy rule), so the pixels are
//  also kept as text in data/sprites.js. The PNG wins whenever the
//  browser lets us read it (any web server, itch.io, GitHub Pages);
//  the text copy is only used when it doesn't.
//
//  This file is shipped inside the exported engine, so the reading half
//  may only use names from console/specs.js.
// =====================================================================

import {
  SPRITE_COUNT, SHEET_COLS, TILE, BANK_COUNT, MAP_W, MAP_H, MASTER_PALETTE, PALETTE_COUNT, PALETTE_SIZE,
  PATTERN_COUNT, PATTERN_ROWS, CHANNELS, CELL_BYTES, SONG_COUNT, NOTE_OFF, FX_NAMES, DEFAULT_WAVE,
  SFX_COUNT, SFX_STEPS, SFX_PITCHES, SFX_INSTRUMENTS, newSfx, cellIndex,
} from './console/specs.js';

// A sheet picture is 16 x 16 sprites of 8 x 8 pixels = 128 x 128 pixels.
export const SHEET_PX = SHEET_COLS * TILE;

const NOTE_NAMES = ['C-', 'C#', 'D-', 'D#', 'E-', 'F-', 'F#', 'G-', 'G#', 'A-', 'A#', 'B-'];

/** A MIDI note as a tracker name: 60 → "C-4". Empty is "...", note off is "OFF". */
export function noteName(n) {
  if (n === 0) return '...';
  if (n === NOTE_OFF) return 'OFF';
  const octave = Math.floor(n / 12) - 1;
  // notes outside octaves 0-9 are rare; they're written as plain numbers
  return octave >= 0 && octave <= 9 ? NOTE_NAMES[n % 12] + octave : String(n).padStart(3, '0');
}

/** The opposite of noteName: "C-4" → 60. Anything unreadable becomes an empty cell. */
export function noteFromName(s) {
  s = s.trim().toUpperCase();
  if (s === 'OFF') return NOTE_OFF;
  if (/^\d+$/.test(s)) return Math.min(127, +s);
  const i = NOTE_NAMES.indexOf(s.slice(0, 2));
  const octave = parseInt(s.slice(2), 10);
  return i >= 0 && octave >= 0 ? Math.min(127, (octave + 1) * 12 + i) : 0;
}

const hex2 = (b) => b.toString(16).padStart(2, '0');
const sheetInUse = (s) => !!s && (s.sprites.some((v) => v) || s.flags.some((v) => v) || s.spritePal.some((v) => v));

// ---------------------------------------------------------------------
//  WRITING: cart → text files
// ---------------------------------------------------------------------

/** Rows of a big array as strings: `width` items per row, each written by `cell`. */
function rows(arr, width, cell, sep = '') {
  const out = [];
  for (let i = 0; i < arr.length; i += width) out.push(Array.from(arr.slice(i, i + width), cell).join(sep));
  return out;
}

/** Sprite pixels as 128 lines of 128 digits (0-3), laid out like the sheet picture. */
export function pixelRows(sprites) {
  const out = [];
  for (let y = 0; y < SHEET_PX; y++) {
    let line = '';
    for (let x = 0; x < SHEET_PX; x++) {
      const n = Math.floor(y / TILE) * SHEET_COLS + Math.floor(x / TILE);
      line += sprites[n * 64 + (y % TILE) * TILE + (x % TILE)];
    }
    out.push(line);
  }
  return out;
}

/** One pattern as 32 tracker rows: 4 cells "NOTE duty+volume+effect", e.g. "C-4 2F-". */
export function patternRows(patterns, p) {
  const out = [];
  for (let row = 0; row < PATTERN_ROWS; row++) {
    const cells = [];
    for (let ch = 0; ch < CHANNELS; ch++) {
      const i = cellIndex(p, ch, row);
      cells.push(`${noteName(patterns[i])} ${patterns[i + 1] & 3}${(patterns[i + 2] & 15).toString(16).toUpperCase()}${FX_NAMES[patterns[i + 3]] ?? '-'}`);
    }
    out.push(cells.join(' | '));
  }
  return out;
}

// Arrays written one item per line, so files stay readable and changes are easy to spot.
const list = (items, indent = '  ') => `[\n${items.map((s) => indent + s).join(',\n')},\n${indent.slice(2)}]`;
const str = (s) => JSON.stringify(s);

/** The text files of a cart (everything except the PNGs and the engine). Returns { path: text }. */
export function cartTextFiles(cart) {
  const files = {};

  files['game.js'] = `GAME.code = function () { // ${cart.name.replace(/[\r\n]/g, ' ')}: edit this code, save, then reload index.html
${cart.code}
};

// ------------------------------------------------------------------
// That's the whole game. It sits inside "function () { }" so the page
// can load it straight from disk with a plain <script> tag; Retromium
// runs the code inside it exactly as the editor did. Line numbers in
// crash messages match the line numbers of this file.
GAME.name = ${str(cart.name)};
`;

  const colours = MASTER_PALETTE.map((c, i) => `${String(i).padStart(2)}=${c}`);
  files['data/palettes.js'] = `// The 8 palettes. Each has 4 slots holding a colour number 0-31 from the
// console's 32 master colours. Slot 0 is see-through for sprites and map tiles.
${rows(colours, 6, (s) => s, '  ').map((r) => `//   ${r}`).join('\n')}
GAME.palettes = ${list(rows(cart.palettes, PALETTE_SIZE, String, ', ').map((r) => `[${r}]`))};
`;

  const sheets = [];
  for (let n = 0; n < BANK_COUNT; n++) {
    const s = n === 0 ? cart : cart.banks?.[n - 1];
    if (n > 0 && !sheetInUse(s)) { sheets.push(`null, // sheet ${n}: not used`); continue; }
    sheets.push(`{ // sheet ${n}: sprites/sheet-${n}.png
    // which palette (0-7) each sprite uses: 16 rows of 16 sprites, like the picture
    palette: ${list(rows(s.spritePal, SHEET_COLS, String).map(str), '      ')},
    // each sprite's 8 flag bits, as hex (01 = flag 0, 02 = flag 1, 80 = flag 7)
    flags: ${list(rows(s.flags, SHEET_COLS, hex2, ' ').map(str), '      ')},
    // the pixels (0-3 = palette slot), only used when the PNG can't be read
    pixels: ${list(pixelRows(s.sprites).map(str), '      ')},
    // which palette each sprite had when the PNG was made (see GAME.pictureColours)
    picturePalette: ${list(rows(s.spritePal, SHEET_COLS, String).map(str), '      ')},
  },`);
  }
  files['data/sprites.js'] = `// The sprite sheets. Sheet 0 is the one every game starts with;
// bank(n) swaps in sheet n. Sheets nobody uses are null.
//
// Draw your sprites in sprites/sheet-N.png. Paint with the colours of
// the sprite's palette; see-through pixels are palette slot 0.
// The PNG wins whenever the browser lets this page read it: on a web
// server, itch.io or GitHub Pages. Opened straight from disk, browsers
// block that, and the "pixels" text below is used instead.
GAME.sheets = [
${sheets.map((s) => `  ${s}`).join('\n')}
];

// The palettes as they were when the PNGs were made. Leave these and
// "picturePalette" alone: they tell the page which palette slot each
// colour in a PNG stands for. That way you can change colours in
// data/palettes.js, or a sprite's "palette" above, and the sprites get
// the new colours instead of getting mixed up.
GAME.pictureColours = ${list(rows(cart.palettes, PALETTE_SIZE, String, ', ').map((r) => `[${r}]`))};
`;

  const top = cart.mapTop?.some((t) => t);
  files['data/map.js'] = `// The map: ${MAP_H} rows of ${MAP_W} tiles. Each tile is a sprite number in
// hex, two characters each (00 = empty, 01 = sprite 1, ff = sprite 255).
GAME.map = ${list(rows(cart.map, MAP_W, hex2).map(str))};

// The TOP layer, drawn in front of the player by maptop(). null = not used.
GAME.mapTop = ${top ? list(rows(cart.mapTop, MAP_W, hex2).map(str)) : 'null'};
`;

  const used = [];
  const patternBytes = CHANNELS * PATTERN_ROWS * CELL_BYTES;
  for (let p = 0; p < PATTERN_COUNT; p++) {
    if (cart.patterns.slice(p * patternBytes, (p + 1) * patternBytes).some((v) => v)) {
      used.push(`  ${p}: ${list(patternRows(cart.patterns, p).map(str), '    ')},`);
    }
  }
  files['data/music.js'] = `// The music, written like a tracker.
//
// A song plays its patterns in "order". A pattern is 32 rows (each a
// 16th note) for the 4 channels: pulse 1 | pulse 2 | wave | noise.
// Each cell is "NOTE dve":
//   NOTE  C-4, F#5 ... or ... (keep playing) or OFF (stop)
//   d     pulse shape 0-3 (12%, 25%, 50%, 75%)
//   v     volume 0-F
//   e     effect: - none, U slide up, D slide down, F fade out, S short
GAME.songs = ${list(cart.songs.map((s) => `{ bpm: ${s.bpm}, loop: ${s.loop !== false}, order: [${s.order.join(', ')}] }`))};

// The wave channel's shape: 32 steps, each 0-15.
GAME.waveform = [${(cart.waveform || DEFAULT_WAVE).join(', ')}];

// Patterns that hold notes, by number (0-${PATTERN_COUNT - 1}).
GAME.patterns = {
${used.join('\n')}
};
`;

  const blank = JSON.stringify(newSfx());
  const effects = [];
  cart.sfx.forEach((f, i) => {
    if (JSON.stringify({ speed: f.speed, inst: f.inst, len: f.len, pitch: f.pitch, vol: f.vol }) === blank) return;
    effects.push(`  ${i}: { speed: ${f.speed}, sound: ${str(SFX_INSTRUMENTS[f.inst])}, length: ${f.len},
    pitch: [${f.pitch.join(', ')}],
    volume: [${f.vol.join(', ')}] },`);
  });
  files['data/sfx.js'] = `// Sound effects, by number (0-${SFX_COUNT - 1}), played with sfx(n).
// Each has ${SFX_STEPS} steps; "length" of them play, one every "speed" frames.
//   pitch   0-${SFX_PITCHES - 1}, in semitones up from C2
//   volume  0-15
//   sound   ${SFX_INSTRUMENTS.join(', ')}
GAME.sfx = {
${effects.join('\n')}
};
`;
  return files;
}

/** A sheet drawn in its real colours as RGBA bytes (128 x 128). Palette slot 0 is see-through. */
export function sheetToRgba(sheet, palettes) {
  const rgba = new Uint8ClampedArray(SHEET_PX * SHEET_PX * 4);
  for (let n = 0; n < SPRITE_COUNT; n++) {
    const sx = (n % SHEET_COLS) * TILE, sy = Math.floor(n / SHEET_COLS) * TILE;
    for (let i = 0; i < 64; i++) {
      const slot = sheet.sprites[n * 64 + i];
      if (slot === 0) continue;  // stays see-through
      const c = parseInt(MASTER_PALETTE[palettes[sheet.spritePal[n] * PALETTE_SIZE + slot]].slice(1), 16);
      const o = ((sy + (i >> 3)) * SHEET_PX + sx + (i & 7)) * 4;
      rgba[o] = c >> 16; rgba[o + 1] = (c >> 8) & 255; rgba[o + 2] = c & 255; rgba[o + 3] = 255;
    }
  }
  return rgba;
}

// ---------------------------------------------------------------------
//  READING: GAME (filled in by the files) → a cart the runtime can boot
// ---------------------------------------------------------------------

/**
 * Turn a sheet picture back into sprite pixels. Each pixel becomes the
 * palette slot whose colour is closest, using that sprite's palette, so
 * colours that are a little off (from a paint program's smoothing) still
 * work. See-through pixels are slot 0, and only they: an opaque pixel
 * never matches slot 0, even when slot 0 has the same colour (palettes
 * like [0, 29, 19, 0] use black for both see-through and outlines).
 */
export function rgbaToSprites(rgba, width, height, spritePal, palettes) {
  const sprites = new Uint8Array(SPRITE_COUNT * 64);
  const rgb = MASTER_PALETTE.map((h) => { const c = parseInt(h.slice(1), 16); return [c >> 16, (c >> 8) & 255, c & 255]; });
  for (let y = 0; y < Math.min(height, SHEET_PX); y++) {
    for (let x = 0; x < Math.min(width, SHEET_PX); x++) {
      const o = (y * width + x) * 4;
      if (rgba[o + 3] < 128) continue;
      const n = Math.floor(y / TILE) * SHEET_COLS + Math.floor(x / TILE);
      let best = 1, bestD = Infinity;
      for (let slot = 1; slot < PALETTE_SIZE; slot++) {
        const [r, g, b] = rgb[palettes[spritePal[n] * PALETTE_SIZE + slot]];
        const d = (r - rgba[o]) ** 2 + (g - rgba[o + 1]) ** 2 + (b - rgba[o + 2]) ** 2;
        if (d < bestD) { best = slot; bestD = d; }
      }
      sprites[n * 64 + (y % TILE) * TILE + (x % TILE)] = best;
    }
  }
  return sprites;
}

/** Strings of fixed-width items → bytes. Short or missing rows read as zeros. */
function unrows(lines, width, count, chars, radix) {
  const out = new Uint8Array(width * count);
  for (let r = 0; r < count; r++) {
    const line = String(lines?.[r] ?? '').replace(/\s+/g, '');
    for (let c = 0; c < width; c++) out[r * width + c] = parseInt(line.substr(c * chars, chars), radix) || 0;
  }
  return out;
}

function readSheet(raw) {
  const pix = unrows(raw.pixels, SHEET_PX, SHEET_PX, 1, 4);
  const sprites = new Uint8Array(SPRITE_COUNT * 64);
  for (let y = 0; y < SHEET_PX; y++) {
    for (let x = 0; x < SHEET_PX; x++) {
      const n = Math.floor(y / TILE) * SHEET_COLS + Math.floor(x / TILE);
      sprites[n * 64 + (y % TILE) * TILE + (x % TILE)] = pix[y * SHEET_PX + x];
    }
  }
  return {
    sprites,
    spritePal: unrows(raw.palette, SHEET_COLS, SHEET_COLS, 1, 10).map((v) => Math.min(PALETTE_COUNT - 1, v)),
    flags: unrows(raw.flags, SHEET_COLS, SHEET_COLS, 2, 16),
  };
}

function readCell(patterns, p, ch, row, text) {
  const m = String(text || '').trim().match(/^(\S+)\s*(\S?)(\S?)(\S?)/);
  if (!m) return;
  const i = cellIndex(p, ch, row);
  patterns[i] = noteFromName(m[1]);
  patterns[i + 1] = (parseInt(m[2], 10) || 0) & 3;
  patterns[i + 2] = (parseInt(m[3], 16) || 0) & 15;
  patterns[i + 3] = Math.max(0, FX_NAMES.indexOf(m[4]));
}

// Which file fills in which part of GAME, for friendly "didn't load" messages.
const SOURCES = { code: 'game.js', palettes: 'data/palettes.js', sheets: 'data/sprites.js', map: 'data/map.js', songs: 'data/music.js', sfx: 'data/sfx.js' };

/**
 * Build a cart from GAME. Returns { cart, codeText, pictures }. cart.code is the code
 * exactly as it sits between "function () {" and "}" in game.js, first-line
 * comment included, so a crash on line N points at line N of game.js.
 * codeText is the code without that first line (what the editor had).
 * pictures[n] says how sheet n's PNG was painted: pass it to useSheetPicture.
 */
export function cartFromGame(GAME) {
  for (const [key, file] of Object.entries(SOURCES)) {
    if (GAME[key] == null) throw new Error(`${file} didn't load. It may have a typo: open the browser's console (F12) to see where.`);
  }
  // A function's source text is exactly what was written in the file.
  const src = String(GAME.code);
  const code = src.slice(src.indexOf('{') + 1, src.lastIndexOf('}'));

  const palettes = new Uint8Array(PALETTE_COUNT * PALETTE_SIZE);
  GAME.palettes.flat().slice(0, palettes.length).forEach((c, i) => { palettes[i] = (c | 0) & 31; });

  const sheets = Array.from({ length: BANK_COUNT }, (_, n) => (GAME.sheets[n] ? readSheet(GAME.sheets[n]) : null));
  const sheet0 = sheets[0] || readSheet({});

  // The colours each PNG was painted with, so its colours read back as the
  // right slots after palettes change. Folders made before this was added
  // don't have them: then the current palettes are the best guess.
  const paintedPalettes = new Uint8Array(PALETTE_COUNT * PALETTE_SIZE);
  if (Array.isArray(GAME.pictureColours)) {
    GAME.pictureColours.flat().slice(0, paintedPalettes.length).forEach((c, i) => { paintedPalettes[i] = (c | 0) & 31; });
  } else paintedPalettes.set(palettes);
  const pictures = sheets.map((s, n) => s && {
    palettes: paintedPalettes,
    spritePal: GAME.sheets[n].picturePalette
      ? unrows(GAME.sheets[n].picturePalette, SHEET_COLS, SHEET_COLS, 1, 10).map((v) => Math.min(PALETTE_COUNT - 1, v))
      : s.spritePal,
  });

  const patterns = new Uint8Array(PATTERN_COUNT * CHANNELS * PATTERN_ROWS * CELL_BYTES);
  for (const [p, lines] of Object.entries(GAME.patterns || {})) {
    if (!(+p >= 0 && +p < PATTERN_COUNT)) continue;
    for (let row = 0; row < PATTERN_ROWS; row++) {
      String(lines[row] ?? '').split('|').slice(0, CHANNELS).forEach((cell, ch) => readCell(patterns, +p, ch, row, cell));
    }
  }

  const sfx = Array.from({ length: SFX_COUNT }, (_, i) => {
    const f = newSfx(), raw = GAME.sfx[i];
    if (!raw) return f;
    const inst = SFX_INSTRUMENTS.indexOf(String(raw.sound).toUpperCase());
    f.speed = Math.min(60, Math.max(1, raw.speed | 0 || 4));
    f.inst = inst >= 0 ? inst : 2;
    f.len = Math.min(SFX_STEPS, Math.max(1, raw.length | 0 || 16));
    for (let s = 0; s < SFX_STEPS; s++) {
      f.pitch[s] = Math.min(SFX_PITCHES - 1, Math.max(0, raw.pitch?.[s] ?? 24) | 0);
      f.vol[s] = Math.min(15, Math.max(0, raw.volume?.[s] ?? 0) | 0);
    }
    return f;
  });

  const cart = {
    name: String(GAME.name || 'game'),
    code,
    sprites: sheet0.sprites, flags: sheet0.flags, spritePal: sheet0.spritePal,
    palettes,
    map: unrows(GAME.map, MAP_W, MAP_H, 2, 16),
    mapTop: GAME.mapTop ? unrows(GAME.mapTop, MAP_W, MAP_H, 2, 16) : new Uint8Array(MAP_W * MAP_H),
    patterns,
    songs: Array.from({ length: SONG_COUNT }, (_, i) => {
      const s = GAME.songs[i];
      const order = Array.isArray(s?.order) && s.order.length ? s.order.map((n) => Math.min(PATTERN_COUNT - 1, Math.max(0, n | 0))) : [0];
      return { bpm: Math.min(300, Math.max(40, +s?.bpm || 120)), loop: s?.loop !== false, order };
    }),
    waveform: Array.isArray(GAME.waveform) && GAME.waveform.length === 32 ? GAME.waveform.map((v) => Math.min(15, Math.max(0, v | 0))) : DEFAULT_WAVE.slice(),
    sfx,
    banks: sheets.slice(1),
  };
  return { cart, codeText: code.slice(code.indexOf('\n') + 1).replace(/\n$/, ''), pictures };
}

/**
 * Use a sheet picture's pixels for sheet n of the cart: the PNG wins over
 * the text copy. `picture` (from cartFromGame) holds the palettes the PNG
 * was painted with; each colour is matched against those, so a palette
 * edit recolours the sprite instead of shuffling its pixels.
 */
export function useSheetPicture(cart, n, rgba, width, height, picture) {
  const sheet = n === 0 ? cart : cart.banks[n - 1];
  if (!sheet) return;
  sheet.sprites = rgbaToSprites(rgba, width, height, picture?.spritePal ?? sheet.spritePal, picture?.palettes ?? cart.palettes);
}
