// =====================================================================
//  font.js: a tiny 3x5 pixel font
// ---------------------------------------------------------------------
//  Old consoles had no fonts. Text was drawn from little bitmaps just
//  like sprites. Each glyph below is 5 rows of 3 pixels (1 = ink).
//  Lowercase letters are drawn with the uppercase glyphs.
// =====================================================================

export const GLYPH_W = 3;
export const GLYPH_H = 5;
export const CHAR_ADVANCE = 4; // glyph width + 1 pixel of spacing
export const LINE_HEIGHT = 6;

const SOURCE = {
  ' ': '000 000 000 000 000',
  '!': '010 010 010 000 010',
  '"': '101 101 000 000 000',
  '#': '101 111 101 111 101',
  '$': '011 110 010 011 110',
  '%': '101 001 010 100 101',
  '&': '010 101 010 101 011',
  "'": '010 010 000 000 000',
  '(': '001 010 010 010 001',
  ')': '100 010 010 010 100',
  '*': '000 101 010 101 000',
  '+': '000 010 111 010 000',
  ',': '000 000 000 010 100',
  '-': '000 000 111 000 000',
  '.': '000 000 000 000 010',
  '/': '001 001 010 100 100',
  '0': '111 101 101 101 111',
  '1': '010 110 010 010 111',
  '2': '111 001 111 100 111',
  '3': '111 001 011 001 111',
  '4': '101 101 111 001 001',
  '5': '111 100 111 001 111',
  '6': '111 100 111 101 111',
  '7': '111 001 001 010 010',
  '8': '111 101 111 101 111',
  '9': '111 101 111 001 111',
  ':': '000 010 000 010 000',
  ';': '000 010 000 010 100',
  '<': '001 010 100 010 001',
  '=': '000 111 000 111 000',
  '>': '100 010 001 010 100',
  '?': '111 001 011 000 010',
  '@': '010 101 111 100 011',
  'A': '010 101 111 101 101',
  'B': '110 101 110 101 110',
  'C': '011 100 100 100 011',
  'D': '110 101 101 101 110',
  'E': '111 100 110 100 111',
  'F': '111 100 110 100 100',
  'G': '011 100 101 101 011',
  'H': '101 101 111 101 101',
  'I': '111 010 010 010 111',
  'J': '001 001 001 101 010',
  'K': '101 101 110 101 101',
  'L': '100 100 100 100 111',
  'M': '101 111 111 101 101',
  'N': '110 101 101 101 101',
  'O': '010 101 101 101 010',
  'P': '110 101 110 100 100',
  'Q': '010 101 101 110 011',
  'R': '110 101 110 101 101',
  'S': '011 100 010 001 110',
  'T': '111 010 010 010 010',
  'U': '101 101 101 101 111',
  'V': '101 101 101 010 010',
  'W': '101 101 111 111 101',
  'X': '101 101 010 101 101',
  'Y': '101 101 010 010 010',
  'Z': '111 001 010 100 111',
  '[': '110 100 100 100 110',
  '\\': '100 100 010 001 001',
  ']': '011 001 001 001 011',
  '^': '010 101 000 000 000',
  '_': '000 000 000 000 111',
  '`': '100 010 000 000 000',
  "'": '010 010 000 000 000',
  '{': '011 010 110 010 011',
  '|': '010 010 010 010 010',
  '}': '110 010 011 010 110',
  '~': '000 001 111 100 000',
};

// Gamepad button icons. They are wider than letters, and the A and B
// buttons are drawn "inverted": a filled pill with the letter cut out,
// so the background shows through it like a real button's label.
// They live on unused character codes (the Unicode "private use" area).
const ICON_A = '\uE000', ICON_B = '\uE001', ICON_DPAD = '\uE002';
SOURCE[ICON_A] = '0110110 1101011 1100011 1101011 0101010';
SOURCE[ICON_B] = '0100110 1101011 1100111 1101011 0100110';
SOURCE[ICON_DPAD] = '00100 00100 11011 00100 00100';

// Convert the readable strings above into arrays of 0/1, once, at startup.
// A glyph's width is the length of its first row (3 for letters).
const GLYPHS = new Map();
for (const [ch, bits] of Object.entries(SOURCE)) {
  const rows = bits.split(' ');
  const pixels = Uint8Array.from(rows.join(''), (b) => (b === '1' ? 1 : 0));
  pixels.w = rows[0].length;
  GLYPHS.set(ch, pixels);
}

/** Returns the pixels (row by row) for a character; unknown characters become '?'. Its width is .w */
export function glyph(ch) {
  return GLYPHS.get(ch) || GLYPHS.get(ch.toUpperCase()) || GLYPHS.get('?');
}

// ---------------------------------------------------------------------
//  Button words: print("PRESS {A}") shows "PRESS Z" to someone playing
//  on the keyboard, and a picture of the A button to someone holding a
//  gamepad (or tapping the on-screen buttons). The console remembers
//  which one the player touched last.
// ---------------------------------------------------------------------
const BUTTON_WORDS = {
  A: { keys: 'Z', pad: ICON_A },
  B: { keys: 'X', pad: ICON_B },
  DPAD: { keys: 'ARROWS', pad: ICON_DPAD },
  START: { keys: 'ENTER', pad: 'START' },
  SELECT: { keys: 'SHIFT', pad: 'SELECT' },
};

// One button tag, like {A} or {start}. Built from BUTTON_WORDS, so a new
// button only needs a line up there.
const TAG = `\\{(${Object.keys(BUTTON_WORDS).join('|')})\\}`;
const TAG_RE = new RegExp(TAG, 'gi');
const LETTER_RE = new RegExp(`${TAG}|[^]`, 'giu');   // a tag, or any one character

/** Swap {A}, {B}, {DPAD}, {START} and {SELECT} for keyboard keys or gamepad icons. */
export function buttonWords(text, pad = false) {
  if (!text.includes('{')) return text;
  return text.replace(TAG_RE, (_, w) => BUTTON_WORDS[w.toUpperCase()][pad ? 'pad' : 'keys']);
}

/** Split text into letters, with a button tag like {A} counting as ONE letter.
 *  Text that types itself out (say()) uses it, so it never shows half a tag ("{A"). */
export function letters(text) {
  return text.match(LETTER_RE) ?? [];
}
