// =====================================================================
//  elyria/art.js: every picture in Elyria, drawn as rows of letters
// ---------------------------------------------------------------------
//  Retromium's hardware lets one 8x8 sprite use only the 3 colors of ONE
//  palette (slot 0 is see-through). That's not many for a heroine with
//  copper hair, skin, a blue tunic, a gold belt and brown boots.
//
//  The trick here is LAYERS. Each character is drawn as one picture with
//  up to 9 colors, written with letters. build() splits that picture into
//  three see-through layers, one per palette, and the game draws all
//  three on the same spot, one on top of the other:
//
//      layer 1  palette 2  hair:  o outline, h hair shadow, H hair
//      layer 2  palette 3  skin:  p blush,   s skin shadow, S skin
//      layer 3  palette 4  cloth: c navy,    C blue,        g gold
//
//  On screen you see one sprite with 9 colors. Old consoles did the same:
//  many heroes were really two or three sprites stacked up.
//
//  Shared colors tie the art together: the boots use the hair shadow (h),
//  and the eyes and leggings use the cloth navy (c). Light comes from the
//  top left everywhere, so every sprite and tile is lit the same way.
//
//  The goblin uses the same trick with two layers:
//
//      layer 1  palette 6  goblin: k outline, n skin shadow, N skin
//      layer 2  palette 7  gear:   b leather, r red eyes,   y bone
//
//  Everything else (grass, path, bushes, the sword) is one palette and is
//  written with the digits 1-3, the way the other Retromium games are.
//
//  Master colors (see MASTER_PALETTE in src/console/specs.js):
//    grass  14 #0f3a2a  15 #2c7a3c  16 #6cc04a
//    earth  26 #4a2c1c  27 #8a5a34  28 #d8a070
//    hair    6 #4a1424  10 #7a3a10  11 #d9761c
//    skin    9 #ff9a8a  28 #d8a070  29 #ffd8b0
//    cloth  18 #123a5a  19 #1f6fb0  12 #f7c23a
//    steel   1 #2e2a3a   4 #d6d4de  12 #f7c23a
//    goblin 30 #0f380f  15 #2c7a3c  31 #9bbc0f
//    gear   26 #4a2c1c   8 #e8484d  13 #fff2a0
// =====================================================================

// [slot 0, slot 1, slot 2, slot 3] for each of the 8 palettes.
export const PALETTES = [
  [0, 14, 15, 16],  // P0 grass and bushes
  [0, 26, 27, 28],  // P1 earth: the path, rocks, the goblin's club
  [0, 6, 10, 11],   // P2 heroine layer 1: wine outline, hair shadow, copper hair
  [0, 9, 28, 29],   // P3 heroine layer 2: blush, skin shadow, skin
  [0, 18, 19, 12],  // P4 heroine layer 3: navy, blue tunic, gold
  [0, 1, 4, 12],    // P5 steel: the sword and its swing
  [0, 30, 15, 31],  // P6 goblin skin: dark outline, shadow, olive
  [0, 26, 8, 13],   // P7 goblin gear, flowers and hearts: leather, red, bone
];

// Which layer and slot each letter means: [layer, slot].
export const HERO_LETTERS = {
  o: [0, 1], h: [0, 2], H: [0, 3],
  p: [1, 1], s: [1, 2], S: [1, 3],
  c: [2, 1], C: [2, 2], g: [2, 3],
};
export const HERO_LAYER_PALS = [2, 3, 4];

export const GOBLIN_LETTERS = {
  k: [0, 1], n: [0, 2], N: [0, 3],
  b: [1, 1], r: [1, 2], y: [1, 3],
};
export const GOBLIN_LAYER_PALS = [6, 7];

// ---------------------------------------------------------------------
//  Where everything sits on the sprite sheet (16 sprites across).
//  Sprite 0 stays empty: on the map it means "nothing here".
//
//    row 0      1-15    grass, path and edge tiles (8x8)
//    rows 1-2   16-47   hearts, rock, bush, sword, the swing, a spark
//    rows 3-4   48-79   the goblin: 3 poses x 2 layers, and its club
//    rows 5-14  80-239  the heroine: 10 poses x 3 layers
// ---------------------------------------------------------------------
export const T = {
  GRASS: [1, 2, 3, 4], GRASS_WALL: 5, TALL: 6, CLOVER: 7,
  POPPY: 8, DAISY: 9, PATH: 10, PATH_STONES: 11,
  EDGE_N: 12, EDGE_S: 13, EDGE_W: 14, EDGE_E: 15,
  HEART: 16, HEART_EMPTY: 17, ROCK: 18, BUSH: 20,
  SWORD_UP: 22, SWORD_SIDE: 23, SWING_DOWN: 25, SWING_SIDE: 27, SPARK: 29,
  GOBLIN: { walk0: 48, walk1: 52, hurt: 56 }, CLUB: 60,
};

// The heroine's 10 poses, two per pair of sheet rows. Each pose is 6 sprites
// wide: its three 2x2 layers side by side (hair at n, skin at n+2, cloth at n+4).
const HERO_SLOTS = [80, 86, 112, 118, 144, 150, 176, 182, 208, 214];
export const POSE_NAMES = ['down', 'downStep', 'up', 'upStep', 'side', 'sideStep', 'sideStep2', 'slashDown', 'slashUp', 'slashSide'];
export const HERO = Object.fromEntries(POSE_NAMES.map((name, i) => [name, HERO_SLOTS[i]]));

// =====================================================================
//  GROUND TILES (palette 0 grass, palette 1 earth). Digits are slots.
//  Grass tiles share one rule: no blade or patch touches the same spot on
//  two opposite edges, so when they repeat you can't see the grid.
// =====================================================================
export const TILES = {
  1: [0, [ // grass
    '22222222',
    '22232222',
    '22212222',
    '22222232',
    '23222212',
    '21222222',
    '22222322',
    '22222122']],
  2: [0, [ // grass with blades
    '22222222',
    '23222222',
    '21322232',
    '22122212',
    '22222222',
    '22232222',
    '22313222',
    '22212222']],
  3: [0, [ // grass with a sunny patch
    '22222222',
    '22223322',
    '22333332',
    '23333222',
    '22332222',
    '22222212',
    '21222222',
    '22222232']],
  4: [0, [ // grass with a shadow patch
    '22222222',
    '22222322',
    '22111222',
    '21112222',
    '22111122',
    '22221222',
    '32222222',
    '22222212']],
  5: [0, [ // grass you can't walk through: the same picture as tile 1, with flag 0 on (goes under bushes and rocks)
    '22222222',
    '22232222',
    '22212222',
    '22222232',
    '23222212',
    '21222222',
    '22222322',
    '22222122']],
  6: [0, [ // tall grass
    '32223123',
    '13213132',
    '21321313',
    '13132131',
    '31313213',
    '13231321',
    '21313132',
    '12121313']],
  7: [0, [ // clover
    '22222222',
    '22322222',
    '23132222',
    '22312232',
    '22212313',
    '22222232',
    '23222212',
    '22222222']],
  10: [1, [ // path
    '22222222',
    '22232222',
    '22222212',
    '32222222',
    '22222222',
    '22212222',
    '22222232',
    '22222222']],
  11: [1, [ // path with pebbles
    '22222222',
    '23322222',
    '21132222',
    '22112232',
    '22222212',
    '22223222',
    '32231222',
    '22222222']],
};

// TOP-layer tiles: drawn over the ground, see-through where they're 0.
export const TOP_TILES = {
  8: [7, [ // poppies
    '00000000',
    '02200000',
    '22320000',
    '02200220',
    '00102232',
    '00000220',
    '00000010',
    '00000000']],
  9: [7, [ // daisies
    '00000000',
    '00003000',
    '00032300',
    '03003000',
    '32300000',
    '03000300',
    '00003230',
    '00000300']],
  // Grass hanging over the edge of the path, one for each side. Only one
  // side of each tile is grass; the rest lets the path show through.
  12: [0, [ // grass above the path
    '22222222',
    '21222122',
    '12112211',
    '01001100',
    '00000010',
    '00000000',
    '00000000',
    '00000000']],
  13: [0, [ // grass below the path
    '00000000',
    '00000000',
    '00000000',
    '00100000',
    '01300130',
    '13231323',
    '22322232',
    '22222222']],
  14: [0, [ // grass left of the path
    '22210000',
    '22100000',
    '23210000',
    '22300000',
    '22100000',
    '22210000',
    '22300000',
    '22100000']],
  15: [0, [ // grass right of the path
    '00000132',
    '00001322',
    '00000132',
    '00000322',
    '00000132',
    '00001232',
    '00000122',
    '00000132']],
};

// =====================================================================
//  THINGS (any size, one palette each)
// =====================================================================
export const THINGS = {
  16: [7, [ // heart
    '01101100',
    '13212210',
    '12222210',
    '12222210',
    '01222100',
    '00121000',
    '00010000',
    '00000000']],
  17: [7, [ // empty heart
    '01101100',
    '10010010',
    '10000010',
    '10000010',
    '01000100',
    '00101000',
    '00010000',
    '00000000']],
  18: [1, [ // rock (2x2)
    '0000011111100000',
    '0001133333311000',
    '0013333333332100',
    '0133333333322210',
    '0133333332222210',
    '1333333322222221',
    '1333332222222221',
    '1233322222222121',
    '1222222222221121',
    '1222222222211221',
    '1122222222112221',
    '0112222221122210',
    '0011122211222100',
    '0001111111111000',
    '0000011111100000',
    '0000000000000000']],
  20: [0, [ // bush (2x2)
    '0000011101110000',
    '0001133113331000',
    '0013333132333100',
    '0133232333232210',
    '1333323332322321',
    '1323333232223221',
    '1332323322232221',
    '0132333222322210',
    '1322232232222321',
    '1232322222232221',
    '1222222322222121',
    '0122232222212210',
    '0112222221122110',
    '0011121111211100',
    '0000111001110000',
    '0000000000000000']],
  22: [5, [ // sword pointing up (1x2): silver blade, gold guard
    '00010000',
    '00121000',
    '00121000',
    '00121000',
    '00121000',
    '00121000',
    '00121000',
    '00121000',
    '00121000',
    '00121000',
    '01313100',
    '13333310',
    '01111100',
    '00131000',
    '00131000',
    '00010000']],
  23: [5, [ // sword pointing right (2x1)
    '0000000000000000',
    '0000110000000000',
    '0001310000000000',
    '0113311111111100',
    '1333312222222221',
    '0113311111111100',
    '0001310000000000',
    '0000110000000000']],
  25: [5, [ // the swing, downward (2x2): a bright arc that fades behind the blade
    '0000000000000000',
    '0000000000000000',
    '1000000000000001',
    '2100000000000012',
    '2210000000000122',
    '0221000000001220',
    '0222100000012220',
    '0022221000122200',
    '0002222212222000',
    '0000222222220000',
    '0000012222100000',
    '0000000110000000',
    '0000000000000000',
    '0000000000000000',
    '0000000000000000',
    '0000000000000000']],
  27: [5, [ // the swing, to the right (2x2)
    '0000000000000000',
    '0000001100000000',
    '0000000221000000',
    '0000000022210000',
    '0000000002222000',
    '0000000000222100',
    '0000000000022200',
    '0000000000022210',
    '0000000000022210',
    '0000000000022200',
    '0000000000222100',
    '0000000002222000',
    '0000000022210000',
    '0000000221000000',
    '0000001100000000',
    '0000000000000000']],
  29: [5, [ // a spark where the sword hits
    '00010000',
    '00121000',
    '01232100',
    '12333210',
    '01232100',
    '00121000',
    '00010000',
    '00000000']],
  60: [1, [ // the goblin's club (1x2)
    '00111000',
    '01333100',
    '13332310',
    '13323210',
    '12232210',
    '01222100',
    '00121000',
    '00121000',
    '00121000',
    '00121000',
    '00111000',
    '00121000',
    '00121000',
    '00121000',
    '00111000',
    '00000000']],
};

// =====================================================================
//  THE HEROINE: 16x16, three layers (see the letters at the top).
//  The head stays the same while the body changes, so the head rows are
//  shared and each pose adds its body.
// =====================================================================
const FACE_DOWN = [
  '....oooooooo....',
  '...oHHHHHHHHo...',
  '..oHHHHHHHHHho..',
  '..oHHHhggHhHho..',
  '..oHhSSSSSShho..',
  '..ohSScSScShho..',
  '..ohSSCSSCShho..',
  '.ohHpSSSSSSphho.',
  '.ohHosSsSSsohho.',
];
const BODY_DOWN = [
  '.ohhoCCggCCohho.',
  '.ohoSCCgCCCSoho.',
  '..oSsCCCCCCsSo..',
  '...ocCggggCco...',
  '...ocCCCCCCco...',
  '....occoocco....',
  '....ohhoohho....',
];
const BODY_DOWN_STEP = [
  '.ohhoCCggCCohho.',
  '.ohoSCCgCCCSoho.',
  '..oSsCCCCCCsSo..',
  '...ocCggggCco...',
  '...ocCCCCCCco...',
  '....occoohho....',
  '....ohho........',
];
const BACK = [
  '....oooooooo....',
  '...oHHHHHHHHo...',
  '..oHHHHHHHHHho..',
  '..oHHHHHHHHhho..',
  '..oHHHhHHHHhho..',
  '..oHHhHHHHhhho..',
  '..oHHhHHHhHhho..',
  '.ohHHhHHHhHhhho.',
  '.ohHhHHHhHHhhho.',
];
const BODY_UP = [
  '.oCohHHhHHhhoCo.',
  '.oSCohHhHhhoCSo.',
  '..oSCohhhhoCSo..',
  '...ocCggggCco...',
  '...ocCCCCCCco...',
  '....occoocco....',
  '....ohhoohho....',
];
const BODY_UP_STEP = [
  '.oCohHHhHHhhoCo.',
  '.oSCohHhHhhoCSo.',
  '..oSCohhhhoCSo..',
  '...ocCggggCco...',
  '...ocCCCCCCco...',
  '....occoohho....',
  '....ohho........',
];
const FACE_SIDE = [
  '.....oooooo.....',
  '....oHHHHHHo....',
  '...oHHHHHHHHo...',
  '..oHHHHHHhgHHo..',
  '..oHHHHHhSSSho..',
  '..oHHHHhSSScSo..',
  '..oHhHHhSSSCSo..',
  '.ohHHhhosSpSSo..',
  '.oHhHhho.osSo...',
];
const BODY_SIDE = [
  '.ohHhoCCCCo.....',
  '..ohoCCgSSo.....',
  '..ohoCCCSSo.....',
  '...ocgggCco.....',
  '...ocCCCCCo.....',
  '....occco.......',
  '....ohhhho......',
];
const BODY_SIDE_STEP = [
  '.ohHhoCCCCo.....',
  '..ohoCCgSSo.....',
  '..ohoCCCSSo.....',
  '...ocgggCco.....',
  '...ocCCCCCCo....',
  '..occo..occo....',
  '.ohho....ohhho..',
];
const BODY_SIDE_STEP2 = [
  '.ohHhoCCCCo.....',
  '..ohoCCgSSo.....',
  '..ohoCCCSSo.....',
  '...ocgggCco.....',
  '...ocCCCCCo.....',
  '...occocco......',
  '..ohhoohhho.....',
];
// Swinging: arms out toward the blade, feet planted wide.
const BODY_SLASH_DOWN = [
  '.ohhoCCggCCohho.',
  '.ohoCCCgCCCCoho.',
  '..ooCCSSSSCCoo..',
  '...ocCgSSgCco...',
  '...ocCCCCCCco...',
  '...occo..occo...',
  '...ohho..ohho...',
];
const BODY_SLASH_UP = [
  '.oSSohHhHhhoSSo.',
  '.oCCohHhHhhoCCo.',
  '..oCCohhhhoCCo..',
  '...ocCggggCco...',
  '...ocCCCCCCco...',
  '...occo..occo...',
  '...ohho..ohho...',
];
const BODY_SLASH_SIDE = [
  '.ohHhoCCCCoooo..',
  '..ohoCCgCCCSSSo.',
  '..ohoCCCCoooo...',
  '...ocgggCco.....',
  '...ocCCCCCCo....',
  '..occo..occo....',
  '.ohho....ohhho..',
];

export const HERO_ART = {
  down: [...FACE_DOWN, ...BODY_DOWN],
  downStep: [...FACE_DOWN, ...BODY_DOWN_STEP],
  up: [...BACK, ...BODY_UP],
  upStep: [...BACK, ...BODY_UP_STEP],
  side: [...FACE_SIDE, ...BODY_SIDE],
  sideStep: [...FACE_SIDE, ...BODY_SIDE_STEP],
  sideStep2: [...FACE_SIDE, ...BODY_SIDE_STEP2],
  slashDown: [...FACE_DOWN, ...BODY_SLASH_DOWN],
  slashUp: [...BACK, ...BODY_SLASH_UP],
  slashSide: [...FACE_SIDE, ...BODY_SLASH_SIDE],
};

// =====================================================================
//  THE GOBLIN: 16x16, two layers. Big ears, red eyes, a bone necklace.
// =====================================================================
const GOBLIN_HEAD = [
  '................',
  '......kkkk......',
  '.....kNNNNk.....',
  'kk..kNNNNNNk..kk',
  'kNkkNNNNNNNNkkNk',
  '.kNNNkrNNrkNNNk.',
  '..knNNNNNNNNnk..',
  '...knNyNNyNnk...',
  '....knnnnnnk....',
];
export const GOBLIN_ART = {
  walk0: [...GOBLIN_HEAD,
    '...kNbyyybNk....',
    '..kNkbbbbbbkNk..',
    '..knkbbbbbbknk..',
    '...kkbbbbbbkk...',
    '....knNkkNnk....',
    '....kNk..kNk....',
    '....kk....kk....'],
  walk1: [...GOBLIN_HEAD,
    '...kNbyyybNk....',
    '..kNkbbbbbbkNk..',
    '..knkbbbbbbknk..',
    '...kkbbbbbbkk...',
    '....knNkknNk....',
    '....kk...kNk....',
    '..........kk....'],
  hurt: [
    '................',
    '................',
    '......kkkk......',
    '.....kNNNNk.....',
    'kk..kNNNNNNk..kk',
    'kNkkNkNNNNkNkkNk',
    '.kNNNNkNNkNNNNk.',
    '..knNkNNNNkNnk..',
    '...knNNkkNNnk...',
    '...kNnnnnnnNk...',
    '..kNkbyyybbkNk..',
    '..knkbbbbbbknk..',
    '...kkbbbbbbkk...',
    '....knNkkNnk....',
    '....kNk..kNk....',
    '....kk....kk....'],
};
