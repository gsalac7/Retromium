// =====================================================================
//  Mr. Hat's Great Adventure: the hero's pictures
// ---------------------------------------------------------------------
//  Mr. Hat is a chibi: a big head under a big floppy yellow hat, a small
//  round body and stubby arms and legs. Every frame is 16x16, drawn
//  facing right; the game mirrors him with flipX to face left.
//
//  A 16x16 frame is four 8x8 sprites: n, n+1 (top) and n+16, n+17
//  (bottom). Each sprite stores 2 bits per pixel, so it can only use the
//  4 slots of ONE palette, and slot 0 is see-through. That leaves three
//  colours per 8x8 quarter, which is why the hero is split in two:
//
//    letter  slot  top half (palette 2)   bottom half (palette 5)
//      .      0    see-through             see-through
//      o      1    outline  #2c1a4a        outline  #2c1a4a
//      r      2    hat      #f7c23a        (not allowed)
//      b      2    (not allowed)           clothes  #e8484d
//      s      3    skin     #ffd8b0        skin     #ffd8b0
//
//  Outline and skin are the same in both palettes, so the face can cross
//  the line between the halves without a seam. Slot 2 is the trick: the
//  same slot is "hat" on top and "clothes" below. His rosy cheeks sit in
//  the bottom half, so they are drawn with b (the red of his clothes).
//  The hat must stay in rows 0-7, even when he somersaults: that is why
//  the spin frames keep his hat on top and roll the body under it.
//
//  Other art in the cart borrows these palettes: the goal flag uses
//  palette 2 (yellow flag, cream pole) and a checkpoint is drawn in
//  palette 5 (red) until you reach it, then palette 2 (yellow).
//
//  Frame table (sprite number of the top-left quarter):
//     32  idle     standing still
//     34  blink    idle with eyes shut, shown for a few frames now and then
//     36  run1     run: stride, head bobs down 1px
//     38  run2     run: hop, both feet tucked, body up
//     40  run3     run: stride, arms the other way
//     42  run4     run: hop
//     44  jump     rising: fist up, knees tucked
//     46  fall     falling: arms up, legs dangling
//      6  spin1    double jump somersault 1: tucked ball, swoosh top-left
//      8  spin2    somersault 2: hat tipped forward, face turned down
//    230  spin3    somersault 3: seen from behind, just hat and back
//    232  spin4    somersault 4: opening out, arms wide
//     10  pound    ground pound slam: both hands holding the hat on
//    234  pound2   slam, speed lines moved (alternate every 3 frames)
//     12  squash   pound landing 1: very flat and wide
//    236  stretch  pound landing 2: tall and springy, narrow hat
//     14  bounce   super bounce: arms straight up, stretched
//    238  bounce2  super bounce: a bit less stretched, sparks under the feet
//    204  land     small crouch after a landing
//    206  dead     oops: X eyes, arms up, hat popping off
//    138  dash1    dash jump: leaning flat out, arms back, speed puffs behind
//    140  dash2    dash jump: legs kicked the other way, puffs moved (alternate)
//     19  lives icon (one 8x8 sprite, palette 2): Mr. Hat's face for the HUD
//    160  title portrait, 32x32 (sprites 160-163, 176-179, 192-195, 208-211)
//
//  138 and 140 (dash) and the frames from 204 up sit in the banked range
//  64-255, so HERO_COPY lists them for copying onto every world sheet.
//
//  Collision box: x 4-11, y 3-15. Feet sit on row 15 whenever he is on
//  the ground (idle, run, land, squash, stretch, pound landing...).
// =====================================================================

// Master colour numbers for slots 1-3 (see MASTER_PALETTE in src/console/specs.js).
//   22 #2c1a4a dark purple outline, 12 #f7c23a yellow, 8 #e8484d red, 29 #ffd8b0 skin
export const HERO_PALETTES = {
  2: [22, 12, 29],   // top half: outline, hat, skin
  5: [22, 8, 29],    // bottom half: outline, clothes (and cheeks), skin
};

// The two dash jump frames (top-left sprite of each 2x2 block).
export const DASH = [138, 140];

// Sprites 64-255 are swapped out by bank(), so every sheet the hero can be
// drawn on (sheet 0, world sheets 1-5, the forest's sheet 6) needs its own copy
// of the hero frames that live up there. These are the [first, last + 1] ranges
// to copy from sheet 0; frames below 64 are never banked and need no copy.
// (The portrait at 160-211 is only used on the title screen, on sheet 0.)
export const HERO_COPY = [
  [138, 142], [154, 158],   // dash1, dash2
  [204, 208], [220, 224],   // land, dead
  [230, 240], [246, 256],   // spin3, spin4, pound2, stretch, bounce2
];

export const HERO_FRAMES = {
  // idle: standing still
  32: [
    '......oooo......',
    '....oorrrroo....',
    '...orsrrrrrro...',
    '..orrsrrrrrrro..',
    '..orrrrrrrrrrro.',
    '.orrrrrrrrrrrrro',
    'orroossssssoorro',
    'oo.osssossosoo..',
    '...osbsossosbo..',
    '....ossssosso...',
    '.....obbbbbo....',
    '...osbbbbbbbso..',
    '....obbbbbbo....',
    '....obbbbbbo....',
    '...obbo.obbo....',
    '...oooo.oooo....',
  ],
  // blink: idle with eyes shut, shown for a few frames now and then
  34: [
    '......oooo......',
    '....oorrrroo....',
    '...orsrrrrrro...',
    '..orrsrrrrrrro..',
    '..orrrrrrrrrrro.',
    '.orrrrrrrrrrrrro',
    'orroossssssoorro',
    'oo.ossssssssoo..',
    '...osboossoobo..',
    '....ossssosso...',
    '.....obbbbbo....',
    '...osbbbbbbbso..',
    '....obbbbbbo....',
    '....obbbbbbo....',
    '...obbo.obbo....',
    '...oooo.oooo....',
  ],
  // run1: run: stride, head bobs down 1px
  36: [
    '................',
    '......oooo......',
    '....oorrrroo....',
    '...orsrrrrrro...',
    '..orrsrrrrrrro..',
    '..orrrrrrrrrrro.',
    '.orrrrrrrrrrrrro',
    'orroossssssoorro',
    'oo.osssossosoo..',
    '...osbsossosbo..',
    '....ossssosso...',
    '....obbbbbbbos..',
    '..osobbbbbbo....',
    '...obbbbbbbo....',
    '..obbo...obbo...',
    '..ooo....oooo...',
  ],
  // run2: run: hop, both feet tucked, body up
  38: [
    '......oooo......',
    '....oorrrroo....',
    '...orsrrrrrro...',
    '..orrsrrrrrrro..',
    '..orrrrrrrrrrro.',
    '.orrrrrrrrrrrrro',
    'orroossssssoorro',
    'oo.osssossosoo..',
    '...osbsossosbo..',
    '....ossssosso...',
    '....obbbbbbbo...',
    '....obsbbbbo....',
    '...obbbbbbo.....',
    '..oooo.obbo.....',
    '.......oooo.....',
    '................',
  ],
  // run3: run: stride, arms the other way
  40: [
    '................',
    '......oooo......',
    '....oorrrroo....',
    '...orsrrrrrro...',
    '..orrsrrrrrrro..',
    '..orrrrrrrrrrro.',
    '.orrrrrrrrrrrrro',
    'orroossssssoorro',
    'oo.osssossosoo..',
    '...osbsossosbo..',
    '....ossssosso...',
    '....obbbbbbbo...',
    '....obsbbbbo....',
    '...obbbbbbbo....',
    '..obbo...obbo...',
    '..ooo....oooo...',
  ],
  // run4: run: hop
  42: [
    '......oooo......',
    '....oorrrroo....',
    '...orsrrrrrro...',
    '..orrsrrrrrrro..',
    '..orrrrrrrrrrro.',
    '.orrrrrrrrrrrrro',
    'orroossssssoorro',
    'oo.osssossosoo..',
    '...osbsossosbo..',
    '....ossssosso...',
    '....obbbbbbbos..',
    '..osobbbbbbo....',
    '...obbbbbbo.....',
    '..oooo.obbo.....',
    '.......oooo.....',
    '................',
  ],
  // jump: rising: fist up, knees tucked
  44: [
    '......oooo......',
    '....oorrrroo....',
    '...orsrrrrrro...',
    '..orrsrrrrrrro..',
    '..orrrrrrrrrrro.',
    '.orrrrrrrrrrrrro',
    'orroossssssoorro',
    'oo.osssossosooo.',
    '...osbsossosboso',
    '....ossssossooso',
    '.....obbbbbooso.',
    '..oobbbbbbbo....',
    '.osoobbbbbbo....',
    '...obbbbbbbo....',
    '..obbo.oooo.....',
    '..ooo...........',
  ],
  // fall: falling: arms up, legs dangling
  46: [
    '......oooo......',
    '....oorrrroo....',
    '...orsrrrrrro...',
    '..orrsrrrrrrro..',
    '..orrrrrrrrrrro.',
    '.orrrrrrrrrrrrro',
    'orroossssssoorro',
    'oo.osssossosooo.',
    'osoosbsossosboso',
    'oso.ossssossooso',
    '.oso.obbbbbooso.',
    '..ooobbbbbbooo..',
    '....obbbbbbo....',
    '...obbo..obbo...',
    '...obo....obo...',
    '...ooo....ooo...',
  ],
  // spin1: double jump somersault 1: tucked ball, swoosh top-left
  6: [
    '................',
    '.ss...oooo......',
    's...oorrrroo....',
    's..orsrrrrrro...',
    '..orrsrrrrrrro..',
    '..orrrrrrrrrrro.',
    '.orrrrrrrrrrrrro',
    'orroossssssoorro',
    'oo.osssossosoo..',
    '...osbsossosbooo',
    '...oossssossobbo',
    '..obbbbbbbbossso',
    '..obbbbbbbbobbo.',
    '..obbbbbbbboooo.',
    '...obbbbbbo.....',
    '....oooooo......',
  ],
  // spin2: somersault 2: hat tipped forward, face turned down
  8: [
    '................',
    '................',
    '.....oooooo.....',
    '...oorrrrrroo...',
    '..orrrrrrrsrro..',
    '.orrrrrrrrrsrro.',
    '.orrrrrrrrrrrrro',
    '..oorrrrrrrrrrro',
    '.obbooooooooooo.',
    '.obbbbossossoo..',
    '.obbbbobssobo...',
    '.obbbbsoooooo..s',
    '.obbbbbbbbo....s',
    '..obbbbbbbo...s.',
    '...obbbbbo..ss..',
    '....ooooo.......',
  ],
  // spin3: somersault 3: seen from behind, just hat and back
  230: [
    '................',
    '................',
    '.....oooooo.....',
    '...oorrrrrroo...',
    '..orsrrrrrrrro..',
    '.orrsrrrrrrrrro.',
    '.orrrrrrrrrrrro.',
    'orrrrrrrrrrrrrro',
    'oooooooooooooooo',
    '..osbbbbbbbbso..',
    '.obbbbbbbbbbbbo.',
    '.obbbbbbbbbbbbo.',
    's.obbbbbbbbbbo..',
    's..obbbbbbbbo...',
    '.s..oooooooo....',
    '..ss............',
  ],
  // spin4: somersault 4: opening out, arms wide
  232: [
    '......oooo......',
    '....oorrrroo....',
    's..orsrrrrrro...',
    's.orrsrrrrrrro..',
    's.orrrrrrrrrrro.',
    '.orrrrrrrrrrrrro',
    'orroossssssoorro',
    'oo.osssossosoo..',
    '...osbsossosbo..',
    '....ossssosso...',
    '.oo..obbbbbo..oo',
    'osoobbbbbbbbooso',
    '.oo.obbbbbbo.oo.',
    '...obbbobbo.....',
    '..obbo..obbo....',
    '..ooo....ooo....',
  ],
  // pound: ground pound slam: both hands holding the hat on
  10: [
    '.s............s.',
    '.s....oooo....s.',
    '.s..oorrrroo..s.',
    '...orsrrrrrro...',
    '..orrsrrrrrrro..',
    '..orrrrrrrrrrro.',
    '.orrrrrrrrrrrrro',
    'osroossssssoorso',
    'osoosssssssssoso',
    'osoosbsossosboso',
    'oso.ossssossooso',
    '.oo.obbbbbbo.oo.',
    '....obbbbbbo....',
    '...obbbbbbbo....',
    '...obbo.obbo....',
    '...oooo.oooo....',
  ],
  // pound2: slam, speed lines moved (alternate every 3 frames)
  234: [
    's.s..........s.s',
    's.s...oooo...s.s',
    's...oorrrroo...s',
    's..orsrrrrrro..s',
    '..orrsrrrrrrro..',
    '..orrrrrrrrrrro.',
    '.orrrrrrrrrrrrro',
    'osroossssssoorso',
    'osoosssssssssoso',
    'osoosbsossosboso',
    'oso.ossssossooso',
    '.oo.obbbbbbo.oo.',
    '....obbbbbbo....',
    '...obbbbbbbo....',
    '...obbo.obbo....',
    '...oooo.oooo....',
  ],
  // squash: pound landing 1: very flat and wide
  12: [
    '................',
    '................',
    '................',
    '................',
    '.....oooooo.....',
    '..oorrsrrrrroo..',
    '.orrrrrrrrrrrro.',
    'orrrrrrrrrrrrrro',
    'oooossssssssoooo',
    '...osboossoobo..',
    '...ossssossssso.',
    '.osoobbbbbbbooso',
    '.obbbbbbbbbbbbo.',
    '..obbbbbbbbbbo..',
    '.oobbo....obboo.',
    'ooooo......ooooo',
  ],
  // stretch: pound landing 2: tall and springy, narrow hat
  236: [
    '......oooo......',
    '.....orrrro.....',
    '....orsrrrro....',
    '....orsrrrro....',
    '....orrrrrro....',
    '...orrrrrrrro...',
    '..orrrrrrrrrro..',
    '..ooossossosoo..',
    '....obsossobo...',
    '....ossssosso...',
    '.....obbbbbo....',
    '....osbbbbbso...',
    '.....obbbbbo....',
    '.....obbbbbo....',
    '.....obbobbo....',
    '....oooooooo....',
  ],
  // bounce: super bounce: arms straight up, stretched
  14: [
    '......oooo......',
    '.....orrrro.....',
    '.oo.orsrrrro.oo.',
    'ossoorsrrrroosso',
    'oso.orrrrrro.oso',
    'osoorrrrrrrrooso',
    'osorrrrrrrrrroso',
    'osooossossosooso',
    '.osoobsossoboso.',
    '.osoossssossoso.',
    '..osoobbbbbooso.',
    '.....obbbbbo....',
    '.....obbbbbo....',
    '.....obbbbbo....',
    '.....obbobbo....',
    '....oooooooo....',
  ],
  // bounce2: super bounce: a bit less stretched, sparks under the feet
  238: [
    '................',
    '......oooo......',
    '.....orrrro.....',
    '....orsrrrro....',
    '.oo.orsrrrro.oo.',
    'ossoorrrrrroosso',
    'osoorrrrrrrrooso',
    'osorrrrrrrrrroso',
    'osooossossosooso',
    '.osoobsossoboso.',
    '.osoossssossoso.',
    '..osoobbbbbooso.',
    '.....obbbbbo....',
    '.....obbobbo....',
    '..s..oooooos....',
    '...s..s..s......',
  ],
  // land: small crouch after a landing
  204: [
    '................',
    '......oooo......',
    '....oorrrroo....',
    '...orsrrrrrro...',
    '..orrsrrrrrrro..',
    '..orrrrrrrrrrro.',
    '.orrrrrrrrrrrrro',
    'orroossssssoorro',
    'oo.osssossosoo..',
    '...osbsossosbo..',
    '....ossssosso...',
    '...osbbbbbbbso..',
    '....obbbbbbbo...',
    '...obbbobbbo....',
    '..obbo...obbo...',
    '..oooo...oooo...',
  ],
  // dead: oops: X eyes, arms up, hat popping off
  206: [
    '.....oooooo.....',
    '...oorsrrrrroo..',
    '.oorrsrrrrrrrroo',
    '.oooooooooooooo.',
    '................',
    '.o............o.',
    'oso...oooo...oso',
    'oso.oossssoo.oso',
    '.osoosossosoooso',
    '.ososossssosooso',
    '..ooosossosoooo.',
    '....obsoosbo....',
    '....obbbbbbo....',
    '....obbbbbbo....',
    '...obbo..obbo...',
    '...oooo..oooo...',
  ],
  // dash1: dash jump: leaning flat out, arms back, speed puffs behind
  138: [
    '................',
    '........oooo....',
    'ss....oorrrroo..',
    '....oorsrrrrrro.',
    'sss.orsrrrrrrrro',
    '...orrrrrrrrrrro',
    '.sorrrrrrrrrrrro',
    '..oooossssssssoo',
    '....ossssossoso.',
    '.obbossbsossobo.',
    'obbbbbossssso...',
    'osobbbbbbbo.....',
    '.oobbbbbbbo.....',
    'obbbooooo.......',
    'ooo..ss.........',
    '...ss...........',
  ],
  // dash2: dash jump: legs kicked the other way, puffs moved (alternate)
  140: [
    '................',
    '........oooo....',
    '.sss..oorrrroo..',
    '....oorsrrrrrro.',
    's...orsrrrrrrrro',
    'ss.orrrrrrrrrrro',
    '..orrrrrrrrrrrro',
    '..oooossssssssoo',
    '....ossssossoso.',
    '.obbossbsossobo.',
    'obbbbbossssso...',
    'osobbbbbbbo.....',
    '..obbbbbbbo.....',
    '.obboooobbo.....',
    '.oo....ooo......',
    '.s..ss..........',
  ],
};

// HUD lives icon ("hat x 5"): one 8x8 sprite in palette 2, letters o r s.
// Bottom half of the icon is still palette 2, so his cheeks use r here.
export const LIVES_ICON = [
  '..oooo..',
  '.orsrro.',
  'orsrrrro',
  'oooooooo',
  '.osssso.',
  'oososoo.',
  '.rsssr..',
  '..ooo...',
];

// Title portrait letters. Each 8x8 tile picks its own palette, so a letter
// only means a colour once you know the tile's palette.
export const PORTRAIT_LETTERS = { o: 1, r: 2, b: 2, s: 3 };
// Letters that only make sense in one palette: hat yellow lives in 2, clothes red in 5.
const LETTER_PAL = { r: 2, b: 5 };

// Mr. Hat tipping his hat and waving, 32x32 (4x4 tiles).
// Tile palettes: the top two rows of tiles (hat, eyes, the hand on the brim)
// use palette 2; the bottom two rows (cheeks, smile, body) use palette 5.
export const PORTRAIT = {
  n: 160,
  pals: [
    [2, 2, 2, 2],   // sprites 160-163
    [2, 2, 2, 2],   // sprites 176-179
    [5, 5, 5, 5],   // sprites 192-195
    [5, 5, 5, 5],   // sprites 208-211
  ],
  rows: [
    '................................',
    '............oooooooo............',
    '..........oorrrrrrrroo..........',
    '.........orrrrrrrrrrrro.........',
    '........orrssrrrrrrrrrro........',
    '........orsrrrrrrrrrrrro........',
    '.......orrsrrrrrrrrrrrrro.......',
    '.......orsrrrrrrrrrrrrrro.......',
    '......oorrrrrrrrrrrrrrrroo......',
    '...oorrrrooooooooooooooorrrooo..',
    '.orrrrrrrrrrrrrrrrrrrrrrrrossso.',
    '.orrrrrrrrrrrrrrrrrrrrrrrrossso.',
    '...oorrrrrrrrrrrrrrrrrrrrrossso.',
    '......ooooooooooooooooooooooooo.',
    '......ossssssssssssssssssoosso..',
    '......osssssoossssssoosssoosso..',
    '......ossssososssssososssoosso..',
    '.....osssssooosssssooossssosso..',
    '......ossssooosssssooosssoosso..',
    '......osbbsssssssssssssbbossso..',
    '......osbbssssoooosssssbbboso...',
    '.......ossssssobbosssoobbbboo...',
    '........oosssssoosssoobbbboo....',
    '......oobooossssssssobbbbo......',
    '...oooobbbboooooooooobboo.......',
    '..oossoobboobbbbsbbboooo........',
    '..ossssooobbbbbbbbbbbbo.........',
    '..oossoo.obbbbbbsbbbbbo.........',
    '...oooo.ooobbbbbbbbbbooo........',
    '........obbooobbbbooobbo........',
    '........oobbbboooobbbboo........',
    '.........oooooo..oooooo.........',
  ],
};

const SLOT = { '.': 0, o: 1, r: 2, b: 2, s: 3 };

// Copy a picture of letters onto the sheet at sprite n. palOf(tx, ty) gives
// the palette of the 8x8 tile at column tx, row ty of the picture.
// Throws if a row is the wrong size or a letter is in a tile whose palette can't show it.
function paint(cart, n, rows, size, palOf, name) {
  if (rows.length !== size) throw new Error(`${name}: ${rows.length} rows, want ${size}`);
  rows.forEach((row, y) => {
    if (row.length !== size) throw new Error(`${name} row ${y}: ${row.length} wide, want ${size}`);
    [...row].forEach((ch, x) => {
      if (!(ch in SLOT)) throw new Error(`${name} row ${y}: unknown letter "${ch}"`);
      const pal = palOf(x >> 3, y >> 3);
      if (LETTER_PAL[ch] && LETTER_PAL[ch] !== pal) throw new Error(`${name} row ${y}: "${ch}" can't be drawn in palette ${pal}`);
      const sprite = n + (y >> 3) * 16 + (x >> 3);
      cart.sprites[sprite * 64 + (y & 7) * 8 + (x & 7)] = SLOT[ch];
      cart.spritePal[sprite] = pal;
    });
  });
}

// Put Mr. Hat into a cart: his two palettes, every frame, the lives icon and the portrait.
export function paintHero(cart) {
  for (const [p, colors] of Object.entries(HERO_PALETTES)) {
    colors.forEach((c, i) => { cart.palettes[p * 4 + 1 + i] = c; });   // slot 0 stays as it is
  }
  for (const [n, rows] of Object.entries(HERO_FRAMES)) {
    paint(cart, +n, rows, 16, (tx, ty) => (ty === 0 ? 2 : 5), `frame ${n}`);
  }
  // the icon is all palette 2, so it may use r anywhere but never b
  paint(cart, 19, LIVES_ICON, 8, () => 2, 'lives icon');
  paint(cart, PORTRAIT.n, PORTRAIT.rows, 32, (tx, ty) => PORTRAIT.pals[ty][tx], 'portrait');
}
