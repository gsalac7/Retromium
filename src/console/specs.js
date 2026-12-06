// =====================================================================
//  specs.js: the "hardware" of the Retromium fantasy console
// ---------------------------------------------------------------------
//  Real 80s/90s consoles had fixed, tiny limits. Those limits are what
//  give retro games their look. Every number here is a design choice:
//  change them and you've built a different console.
// =====================================================================

// The screen: same resolution as classic color handhelds.
export const SCREEN_W = 160;
export const SCREEN_H = 144;

// The game loop runs update() this many times per second.
export const FPS = 60;

// Sprites ("tiles") are 8x8 pixels. Each pixel is a number 0-3 that
// picks one of the 4 colors in a palette (2 bits per pixel, or "2bpp").
export const TILE = 8;
export const SPRITE_COUNT = 256;
export const SHEET_COLS = 16; // the sprite sheet is a 16x16 grid of sprites

// Sprite banks: a cart can hold several sheets, but only ONE is "live" at a time.
// Real handhelds worked like this. Video memory held a few hundred tiles; the
// cartridge held many more, and the game copied in a new set for each town or
// dungeon. bank(n) does the same: sheet n is copied into the live sheet.
// Sheet 0 is the one every game starts with.
export const BANK_COUNT = 8;

// Palettes: 8 palettes of 4 colors each. A palette slot doesn't hold a
// color directly. It holds an index into the MASTER_PALETTE below.
// Slot 0 is transparent when drawing sprites and map tiles.
export const PALETTE_COUNT = 8;
export const PALETTE_SIZE = 4;

// The tile map: a big grid of sprite numbers used for levels.
// 128x64 tiles = 6.4 x 3.5 screens of level data.
export const MAP_W = 128;
export const MAP_H = 64;

// Sound chip: 2 pulse channels, 1 wave channel, 1 noise channel.
export const CHANNELS = 4;

// The 32 colors the hardware can display. Everything on screen is one of these.
// Grouped in ramps (dark to light) so it's easy to shade things.
export const MASTER_PALETTE = [
  // 0-5: grays
  '#0d0b14', '#2e2a3a', '#5d5a6e', '#9a97a8', '#d6d4de', '#fbf7f3',
  // 6-9: reds
  '#4a1424', '#a3283a', '#e8484d', '#ff9a8a',
  // 10-13: oranges and yellows
  '#7a3a10', '#d9761c', '#f7c23a', '#fff2a0',
  // 14-17: greens
  '#0f3a2a', '#2c7a3c', '#6cc04a', '#c4f08a',
  // 18-21: blues
  '#123a5a', '#1f6fb0', '#4fb0e8', '#a8e4f8',
  // 22-25: purples
  '#2c1a4a', '#6a3a9a', '#b070d8', '#f0b8f0',
  // 26-29: browns and skin
  '#4a2c1c', '#8a5a34', '#d8a070', '#ffd8b0',
  // 30-31: classic handheld greens
  '#0f380f', '#9bbc0f',
];

// Starting palettes for new carts: [slot0, slot1, slot2, slot3] as master color indices.
export const DEFAULT_PALETTES = [
  [31, 16, 15, 30], // P0 handheld green
  [0, 5, 4, 3],     // P1 white / grays
  [21, 29, 8, 0],   // P2 hero: skin, red, black
  [21, 13, 12, 10], // P3 gold
  [21, 28, 27, 26], // P4 brick
  [5, 21, 20, 18],  // P5 water
  [5, 25, 24, 22],  // P6 purple
  [5, 13, 11, 6],   // P7 fire
];

// Music: songs are built from PATTERNS. A pattern is 32 rows x 4 channels;
// each cell is 4 bytes: note (0 = empty, 1 = note off, else MIDI note),
// duty (pulse shape 0-3), volume (0-15) and effect (see FX below).
export const PATTERN_COUNT = 32;
export const PATTERN_ROWS = 32;
export const CELL_BYTES = 4;
export const SONG_COUNT = 8;
export const ROWS_PER_BEAT = 4; // each row is a 16th note
export const NOTE_OFF = 1;
// Effects: 0 none, 1 slide up an octave, 2 slide down an octave, 3 fade out, 4 short (staccato)
export const FX_NAMES = ['-', 'U', 'D', 'F', 'S'];

/** Byte offset of one cell in a cart's `patterns` array. */
export const cellIndex = (pattern, ch, row) => ((pattern * CHANNELS + ch) * PATTERN_ROWS + row) * CELL_BYTES;

// The wave channel's default shape: a triangle (32 steps, 0-15).
export const DEFAULT_WAVE = Array.from({ length: 32 }, (_, i) => (i < 16 ? i : 31 - i));

// Sound effects: 32 effects, each a little "piano roll" of up to 32 steps.
// Every step has a pitch (0-63, counted in semitones from C2) and a volume (0-15).
// speed = frames per step (1 = fastest). inst picks the sound:
export const SFX_COUNT = 32;
export const SFX_STEPS = 32;
export const SFX_BASE_NOTE = 36;   // pitch 0 = C2 (MIDI 36)
export const SFX_PITCHES = 64;
export const SFX_INSTRUMENTS = ['PULSE 12%', 'PULSE 25%', 'PULSE 50%', 'PULSE 75%', 'WAVE', 'NOISE'];
export const newSfx = () => ({
  speed: 4, inst: 2, len: 16,
  pitch: new Array(SFX_STEPS).fill(24), vol: new Array(SFX_STEPS).fill(0),
});
