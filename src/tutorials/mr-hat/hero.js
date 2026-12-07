// =====================================================================
//  Mr. Hat's Great Adventure: the hero's pictures
// ---------------------------------------------------------------------
//  Mr. Hat is a cartoon kid: a yellow propeller beanie, big round eyes,
//  a toothy grin, rosy cheeks and a red knit sweater with a zigzag. He's
//  16 pixels wide and 24 tall, drawn facing right; the game mirrors him
//  with flipX to face left.
//
//  He's built like a paper doll, from parts drawn on top of each other:
//
//      propeller   8x8, spins on its own (three pictures)
//      head        16x16: the beanie on top, the face below
//      face layer  8x8 in palette 1: the whites of his eyes and his teeth
//      body        16x8 (or 16x16 when he stretches): sweater, arms, legs
//
//  Why parts? One sprite can only use the 4 colors of ONE palette, and
//  slot 0 is see-through. A face needs outline, skin, cheek red AND white
//  for the eyes: that's four colors, one too many. So the white is
//  drawn by a second sprite on top, in a palette that has white. Old
//  consoles did the same: some heroes had their face drawn as a separate
//  sprite over the body. Parts also save room: six heads and fifteen
//  bodies make twenty-three poses, so one head can go on many bodies.
//
//    letter  slot  beanie (palette 2)   face, body (palette 5)   layer (palette 1)
//      .      0    see-through          see-through              see-through
//      o      1    outline  #2c1a4a     outline  #2c1a4a         (not allowed)
//      y      2    beanie   #f7c23a     (not allowed)            (not allowed)
//      r      2    (not allowed)        sweater  #e8484d         (not allowed)
//      s      3    skin     #ffd8b0     skin     #ffd8b0         (not allowed)
//      w      1    (not allowed)        (not allowed)            white #fbf7f3
//      g      2    (not allowed)        (not allowed)            light grey
//
//  Palettes 2 and 5 share the outline and the skin, so a head joins its
//  body without a seam. Palette 1 (white, light grey, grey) is the one
//  the clouds use; the layer borrows it as it is. Other art borrows the
//  hero's palettes too: the goal flag uses palette 2 (yellow flag, cream
//  pole) and a checkpoint is drawn in palette 5 (red) until you reach it.
//
//  Where the parts live. Sprites 0-63 are the same on every sheet, so
//  everything the world map and the how-to-play pages need goes there.
//  The rest sits above 63, which bank() swaps, so HERO_COPY lists those
//  for copying onto every world sheet:
//
//      6-15, 22-31   heads (idle, blink, joy, effort, back)
//      19            lives icon        20, 21   eyes layer, teeth layer
//      32, 33, 48    propeller         34-62    bodies (16x8)
//      138           squash body       229-236, 245-252  tall bodies, dead head
//      160-211       title portrait (sheet 0 only), 73-90 its eyes layer
//
//  Collision box (in the game): x 4-11, y 3-15 of the old 16x16 box, the
//  same as before, so every level plays exactly as it did. The head sits
//  above that box; under a low ceiling he ducks (the "duck" pose).
// =====================================================================

// Master colour numbers for slots 1-3 (see MASTER_PALETTE in src/console/specs.js).
//   22 #2c1a4a dark purple outline, 12 #f7c23a yellow, 8 #e8484d red, 29 #ffd8b0 skin
export const HERO_PALETTES = {
  2: [22, 12, 29],   // the beanie: outline, yellow, skin
  5: [22, 8, 29],    // face and body: outline, red, skin
};

export const HEADS = {
  // idle: big round eyes (their whites come from the EYES layer), a grin
  idle: { n: 6, rows: [
    '.......oo.......',
    '.......oo.......',
    '.....oooooo.....',
    '...ooyyyyyyoo...',
    '..oyysyyyyyyyo..',
    '.oyysyyyyyyyyyo.',
    '.oyyyyyyyyyyyyo.',
    '.oooooooooooooo.',
    '.ooossssssssooo.',
    '.oossssssssssoo.',
    '.osssoosssoosso.',
    '.osssoosssoosso.',
    '.osssssssssssso.',
    '.orrsossssosrro.',
    '..osssorrossso..',
    '...oossssssoo...',
  ] },
  // blink: eyes shut, a closed smile
  blink: { n: 8, rows: [
    '.......oo.......',
    '.......oo.......',
    '.....oooooo.....',
    '...ooyyyyyyoo...',
    '..oyysyyyyyyyo..',
    '.oyysyyyyyyyyyo.',
    '.oyyyyyyyyyyyyo.',
    '.oooooooooooooo.',
    '.ooossssssssooo.',
    '.oossssssssssoo.',
    '.osssssssssssso.',
    '.ossooossooosso.',
    '.osssssssssssso.',
    '.orrsossssosrro.',
    '..osssoooossso..',
    '...oossssssoo...',
  ] },
  // joy: happy eyes squeezed into arcs, mouth wide open (TEETH layer)
  joy: { n: 10, rows: [
    '.......oo.......',
    '.......oo.......',
    '.....oooooo.....',
    '...ooyyyyyyoo...',
    '..oyysyyyyyyyo..',
    '.oyysyyyyyyyyyo.',
    '.oyyyyyyyyyyyyo.',
    '.oooooooooooooo.',
    '.ooossssssssooo.',
    '.oossssssssssoo.',
    '.osssossssossso.',
    '.ossosossososso.',
    '.orrssssssssrro.',
    '.osssossssossso.',
    '..ossorrrrosso..',
    '...oosoooosoo...',
  ] },
  // effort: eyes screwed shut, teeth gritted (TEETH layer): the ground pound
  effort: { n: 12, rows: [
    '.......oo.......',
    '.......oo.......',
    '.....oooooo.....',
    '...ooyyyyyyoo...',
    '..oyysyyyyyyyo..',
    '.oyysyyyyyyyyyo.',
    '.oyyyyyyyyyyyyo.',
    '.oooooooooooooo.',
    '.ooossssssssooo.',
    '.oossssssssssoo.',
    '.ossossssssosso.',
    '.osssossssossso.',
    '.ossossssssosso.',
    '.orrsossssosrro.',
    '..ossoooooosso..',
    '...oossssssoo...',
  ] },
  // back: the back of his head, for the twirl
  back: { n: 14, rows: [
    '.......oo.......',
    '.......oo.......',
    '.....oooooo.....',
    '...ooyyyyyyoo...',
    '..oyysyyyyyyyo..',
    '.oyysyyyyyyyyyo.',
    '.oyyyyyyyyyyyyo.',
    '.oooooooooooooo.',
    '..oooooooooooo..',
    '.oooooooooooooo.',
    'soooooooooooooos',
    'soooooooooooooos',
    '.oooooooooooooo.',
    '.oooooooooooooo.',
    '..oooooooooooo..',
    '...oossssssoo...',
  ] },
  // dead: X eyes and an O mouth
  dead: { n: 235, rows: [
    '.......oo.......',
    '.......oo.......',
    '.....oooooo.....',
    '...ooyyyyyyoo...',
    '..oyysyyyyyyyo..',
    '.oyysyyyyyyyyyo.',
    '.oyyyyyyyyyyyyo.',
    '.oooooooooooooo.',
    '.ooossssssssooo.',
    '..ososossososo..',
    '.osssossssossso.',
    '.ossosossososso.',
    '.osssssssssssso.',
    '.orrsssoosssrro.',
    '..osssorrossso..',
    '...oossssssoo...',
  ] },
};

export const BODIES = {
  // idle: standing, hands at his sides
  idle: { n: 34, rows: [
    '...oorrrrrroo...',
    '..orrrrrrrrrro..',
    '.ororsrrsrrsoro.',
    '.orosrssrssroro.',
    '.osorrrrrrrroso.',
    '...oooooooooo...',
    '....oso..oso....',
    '...oooo..oooo...',
  ] },
  // run1: stride, front hand forward
  run1: { n: 36, rows: [
    '...oorrrrrroo...',
    '..orrrrrrrrrro..',
    '.ororsrrsrrsoro.',
    '..oosrssrssrorso',
    '.osorrrrrrrroooo',
    '...oooooooooo...',
    '..oso......oso..',
    '.oooo......oooo.',
  ] },
  // run2: legs passing under him (also the 4th run picture)
  run2: { n: 38, rows: [
    '...oorrrrrroo...',
    '..orrrrrrrrrro..',
    '.ororsrrsrrsoro.',
    '.orosrssrssroro.',
    '.osorrrrrrrroso.',
    '...oooooooooo...',
    '.....osooso.....',
    '....ooooooo.....',
  ] },
  // run3: stride, the other hand forward
  run3: { n: 40, rows: [
    '...oorrrrrroo...',
    '..orrrrrrrrrro..',
    '.ororsrrsrrsoro.',
    'osrosrssrssroo..',
    '.ooorrrrrrrroso.',
    '...oooooooooo...',
    '..oso......oso..',
    '.oooo......oooo.',
  ] },
  // rise: jumping: fist up, knees tucked
  rise: { n: 44, rows: [
    '...oorrrrrrooos.',
    '..orrrrrrrrrroro',
    '.ororsrrsrrso...',
    '.orosrssrssro...',
    '.osorrrrrrrro...',
    '...oooooooooo...',
    '....ossosso.....',
    '...oooooooo.....',
  ] },
  // fall: falling: both arms up, legs dangling
  fall: { n: 46, rows: [
    'os.oorrrrrroo.so',
    'ororrrrrrrrrroro',
    '..orrsrrsrrsro..',
    '..orsrssrssrro..',
    '..orrrrrrrrrro..',
    '...oooooooooo...',
    '...oso....oso...',
    '...ooo....ooo...',
  ] },
  // land: a little crouch
  land: { n: 50, rows: [
    '...oorrrrrroo...',
    '.ororsrrsrrsoro.',
    '.orosrssrssroro.',
    '.osorrrrrrrroso.',
    '...oooooooooo...',
    '..oso......oso..',
    '.ooooo....ooooo.',
  ] },
  // pound: ground pound: curled up, hands up
  pound: { n: 52, rows: [
    'os.oorrrrrroo.so',
    'ororrrrrrrrrroro',
    '..orrsrrsrrsro..',
    '..orsrssrssrro..',
    '..orrrrrrrrrro..',
    '...oooooooooo...',
    '....ossosso.....',
    '...oooooooo.....',
  ] },
  // pound2: ground pound, legs swapped (they flicker)
  pound2: { n: 54, rows: [
    'os.oorrrrrroo.so',
    'ororrrrrrrrrroro',
    '..orrsrrsrrsro..',
    '..orsrssrssrro..',
    '..orrrrrrrrrro..',
    '...oooooooooo...',
    '.....ososso.....',
    '....ooooooo.....',
  ] },
  // twirlF: double jump twirl, facing us: arms out
  twirlF: { n: 56, rows: [
    '...oorrrrrroo...',
    '..orrrrrrrrrro..',
    'orrrrsrrsrrsrrro',
    'sooosrssrssrooos',
    '...orrrrrrrro...',
    '...oooooooooo...',
    '....oso..oso....',
    '...oooo..oooo...',
  ] },
  // twirlB: double jump twirl, back turned
  twirlB: { n: 58, rows: [
    '...oorrrrrroo...',
    '..orrrrrrrrrro..',
    'orrrrrrrrrrrrrro',
    'sooorrrrrrrrooos',
    '...orrrrrrrro...',
    '...oooooooooo...',
    '....oso..oso....',
    '...oooo..oooo...',
  ] },
  // dash1: dash jump: arms back, legs kicked out
  dash1: { n: 60, rows: [
    '...oorrrrrroo...',
    '..orrrrrrrrrro..',
    'osoorsrrsrrsoro.',
    '.oorsrssrssroro.',
    '...orrrrrrrroso.',
    '...oooooooooo...',
    'oosso...oso.....',
    '...oo.....oooo..',
  ] },
  // dash2: dash jump, legs the other way
  dash2: { n: 62, rows: [
    '...oorrrrrroo...',
    '..orrrrrrrrrro..',
    'osoorsrrsrrsoro.',
    '.oorsrssrssroro.',
    '...orrrrrrrroso.',
    '...oooooooooo...',
    '.ossoo....oso...',
    'oo........oooo..',
  ] },
  // squash: a ground pound lands: squashed flat
  squash: { n: 138, rows: [
    '..oorrrrrrrroo..',
    'osorsrrsrrsrroso',
    '.oosrssrssrrroo.',
    '.oooooooooooooo.',
    '..oso......oso..',
    '.oooo......oooo.',
    '................',
    '................',
  ] },
};

export const TALL_BODIES = {
  // stretch: springing back up after a ground pound: long and thin
  stretch: { n: 229, rows: [
    '....oorrrroo....',
    '...orrrrrrrro...',
    '..ororsrrsroro..',
    '..orosrssrsoro..',
    '..osorrrrrroso..',
    '....oooooooo....',
    '.....oooooo.....',
    '....oso..oso....',
    '....oso..oso....',
    '....oso..oso....',
    '....oso..oso....',
    '....oso..oso....',
    '....oso..oso....',
    '....oso..oso....',
    '...oooo..oooo...',
    '................',
  ] },
  // bounce: a big bounce: arms up, legs long
  bounce: { n: 231, rows: [
    'os.oorrrrrroo.so',
    'ororrrrrrrrrroro',
    '..orrsrrsrrsro..',
    '..orsrssrssrro..',
    '..orrrrrrrrrro..',
    '...oooooooooo...',
    '....oso..oso....',
    '....oso..oso....',
    '....oso..oso....',
    '....oso..oso....',
    '....oso..oso....',
    '....oso..oso....',
    '....oso..oso....',
    '....oso..oso....',
    '...oooo..oooo...',
    '................',
  ] },
  // bounce2: the bounce, legs apart (they flicker)
  bounce2: { n: 233, rows: [
    'os.oorrrrrroo.so',
    'ororrrrrrrrrroro',
    '..orrsrrsrrsro..',
    '..orsrssrssrro..',
    '..orrrrrrrrrro..',
    '...oooooooooo...',
    '....oso..oso....',
    '....oso..oso....',
    '....oso..oso....',
    '....oso..oso....',
    '....oso..oso....',
    '....oso..oso....',
    '...oso....oso...',
    '..oooo....oooo..',
    '................',
    '................',
  ] },
};

// The second layer (palette 1: white, light grey, grey): eye whites and teeth.
export const EYES = { n: 20, rows: [
  'www..www',
  'w....w..',
  'w....w..',
  'www..www',
  '..wwww..',
  '........',
  '........',
  '........',
] };
export const TEETH = { n: 21, rows: [
  '........',
  '........',
  '........',
  '........',
  '..wwww..',
  '........',
  '........',
  '........',
] };

// The propeller, three ways round: flat out, turning, edge on.
export const PROPELLER = [
  { n: 32, rows: [
    '........',
    '........',
    '........',
    '........',
    '........',
    'oooooooo',
    'rrroorrr',
    '........',
  ] },
  { n: 33, rows: [
    '........',
    '........',
    '........',
    '........',
    '........',
    '..oooo..',
    '.rroorr.',
    '........',
  ] },
  { n: 48, rows: [
    '........',
    '........',
    '........',
    '........',
    '........',
    '...oo...',
    '...oo...',
    '........',
  ] },
];

// HUD lives icon: one 8x8 sprite in palette 2.
export const LIVES_ICON = { n: 19, rows: [
  '...oo...',
  '.oyyyyo.',
  'oyysyyyo',
  'oooooooo',
  'osossoso',
  'osssssso',
  '.osooso.',
  '..oooo..',
] };
// Every pose: which body and head, where the head sits, which layer goes
// on the face and how fast the propeller turns.
//   hx, hy  move the head (pixels) from where it normally sits on the body
//   face    "eyes", "teeth" or none
//   spin    frames per propeller picture: 1 is a blur, 10 a lazy turn, 0 none
//   flip    face the other way (the twirl turns him round)
export const POSES = {
  idle:    { body: 'idle', head: 'idle', face: 'eyes', spin: 10 },
  blink:   { body: 'idle', head: 'blink', spin: 10 },
  run1:    { body: 'run1', head: 'idle', face: 'eyes', hy: 1, spin: 3 },     // head bobs down on a stride
  run2:    { body: 'run2', head: 'idle', face: 'eyes', spin: 3 },
  run3:    { body: 'run3', head: 'idle', face: 'eyes', hy: 1, spin: 3 },
  run4:    { body: 'run2', head: 'idle', face: 'eyes', spin: 3 },
  rise:    { body: 'rise', head: 'joy', face: 'teeth', spin: 2 },
  fall:    { body: 'fall', head: 'idle', face: 'eyes', spin: 2 },
  land:    { body: 'land', head: 'idle', face: 'eyes', hy: 2, spin: 6 },
  duck:    { body: 'land', head: 'idle', face: 'eyes', hy: 8 },             // head pulled right down
  pound:   { body: 'pound', head: 'effort', face: 'teeth', hy: 2, spin: 1 },
  pound2:  { body: 'pound2', head: 'effort', face: 'teeth', hy: 2, spin: 1 },
  squash:  { body: 'squash', head: 'effort', face: 'teeth', hy: 5, spin: 1 },
  stretch: { body: 'stretch', head: 'joy', face: 'teeth', spin: 1 },
  bounce:  { body: 'bounce', head: 'joy', face: 'teeth', spin: 1 },
  bounce2: { body: 'bounce2', head: 'joy', face: 'teeth', spin: 1 },
  twirl1:  { body: 'twirlF', head: 'idle', face: 'eyes', spin: 1 },
  twirl2:  { body: 'twirlB', head: 'back', spin: 1 },
  twirl3:  { body: 'twirlF', head: 'idle', face: 'eyes', spin: 1, flip: true },
  twirl4:  { body: 'twirlB', head: 'back', spin: 1, flip: true },
  dash1:   { body: 'dash1', head: 'idle', face: 'eyes', hx: 3, hy: 2, spin: 1 },  // head leans forward
  dash2:   { body: 'dash2', head: 'idle', face: 'eyes', hx: 3, hy: 2, spin: 1 },
  dead:    { body: 'fall', head: 'dead' },                                  // the propeller flies off
};

// The propeller's pictures in turning order: flat out, turning, edge on, turning.
export const PROPELLER_TURN = [0, 1, 2, 1];

// Sprites 64-255 are swapped out by bank(), so every world sheet needs its own
// copy of the parts that live up there: [first, last + 1] ranges to copy from sheet 0.
export const HERO_COPY = [
  [138, 140],   // squash body
  [229, 237],   // tall bodies and the dead head, top half
  [245, 253],   // ...and bottom half
];

// The title portrait: the idle head at double size, so 4x4 sprites. Its eye
// whites are a 2x2 layer drawn on top, like the small one.
export const PORTRAIT = { n: 160, eyes: 73 };

// The cart's code needs the poses as sprite numbers. This writes them out
// as one line per pose, for PART 1.
export function poseCode() {
  const layer = { eyes: EYES.n, teeth: TEETH.n };
  const lines = Object.entries(POSES).map(([name, p]) => {
    const tall = p.body in TALL_BODIES;
    const body = tall ? TALL_BODIES[p.body].n : BODIES[p.body].n;
    return `  ${(name + ':').padEnd(9)}{ body: ${body}, tall: ${tall}, head: ${HEADS[p.head].n}, hx: ${p.hx || 0}, hy: ${p.hy || 0}, face: ${layer[p.face] || 0}, spin: ${p.spin || 0}, flip: ${!!p.flip} },`;
  });
  return `// Mr. Hat's poses, built from parts (see drawMrHat in PART 12): a body, a head
// (moved by hx, hy), the eyes or teeth layer, and how fast the propeller turns.
const POSES = {
${lines.join('\n')}
};
const PROPELLER = [${PROPELLER_TURN.map((i) => PROPELLER[i].n).join(', ')}];   // turning pictures, in order
`;
}

// Which letters each palette can show, and which slot each letter is.
const CAN = { 1: '.wg', 2: '.oys', 5: '.ors' };
const SLOT = { '.': 0, o: 1, w: 1, y: 2, r: 2, g: 2, s: 3 };

// Copy a picture of letters onto the sheet at sprite n. palOf(tx, ty) gives
// the palette of the 8x8 tile at column tx, row ty of the picture. Throws if
// the rows are uneven or a letter is in a tile whose palette can't show it.
function paint(cart, n, rows, palOf, name) {
  const w = rows[0].length;
  rows.forEach((row, y) => {
    if (row.length !== w) throw new Error(`${name} row ${y}: ${row.length} wide, want ${w}`);
    [...row].forEach((ch, x) => {
      const pal = palOf(x >> 3, y >> 3);
      if (!(ch in SLOT)) throw new Error(`${name} row ${y}: unknown letter "${ch}"`);
      if (!CAN[pal].includes(ch)) throw new Error(`${name} row ${y}: "${ch}" can't be drawn in palette ${pal}`);
      const sprite = n + (y >> 3) * 16 + (x >> 3);
      cart.sprites[sprite * 64 + (y & 7) * 8 + (x & 7)] = SLOT[ch];
      cart.spritePal[sprite] = pal;
    });
  });
}

// Every pixel of a picture drawn twice as wide and twice as tall.
const double = (rows) => rows.flatMap((r) => { const d = [...r].map((c) => c + c).join(''); return [d, d]; });

// The portrait: the idle head with the propeller laid flat on top, doubled.
// Its top row of sprites holds the propeller and the beanie's crown, so the
// crown is painted red there: a sprite can't show the red blades and the
// yellow beanie at once.
function portraitRows() {
  const rows = HEADS.idle.rows.slice();
  rows[0] = rows[0].slice(0, 4) + PROPELLER[0].rows[6] + rows[0].slice(12);
  rows[3] = rows[3].replace(/y/g, 'r');
  return double(rows);
}
function portraitEyes() {
  const rows = Array.from({ length: 16 }, () => '.'.repeat(16));
  double(EYES.rows.slice(0, 5)).forEach((r, y) => { rows[y + 2] = r; });
  return rows;
}

// Put Mr. Hat into a cart: his palettes and every part, on sheet 0.
export function paintHero(cart) {
  for (const [p, colors] of Object.entries(HERO_PALETTES)) {
    colors.forEach((c, i) => { cart.palettes[p * 4 + 1 + i] = c; });   // slot 0 stays as it is
  }
  for (const [name, { n, rows }] of Object.entries(HEADS)) paint(cart, n, rows, (tx, ty) => (ty === 0 ? 2 : 5), `head ${name}`);
  for (const [name, { n, rows }] of Object.entries(BODIES)) paint(cart, n, rows, () => 5, `body ${name}`);
  for (const [name, { n, rows }] of Object.entries(TALL_BODIES)) paint(cart, n, rows, () => 5, `body ${name}`);
  paint(cart, EYES.n, EYES.rows, () => 1, 'eyes layer');
  paint(cart, TEETH.n, TEETH.rows, () => 1, 'teeth layer');
  PROPELLER.forEach(({ n, rows }, i) => paint(cart, n, rows, () => 5, `propeller ${i}`));
  paint(cart, LIVES_ICON.n, LIVES_ICON.rows, () => 2, 'lives icon');
  paint(cart, PORTRAIT.n, portraitRows(), (tx, ty) => (ty === 1 ? 2 : 5), 'portrait');
  paint(cart, PORTRAIT.eyes, portraitEyes(), () => 1, 'portrait eyes');
}
