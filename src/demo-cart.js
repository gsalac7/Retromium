// =====================================================================
//  demo-cart.js: "COIN HOP", the built-in example game
// ---------------------------------------------------------------------
//  Shows off sprites, palettes, flags, the tile map, camera scrolling,
//  collisions and sound. Load it from the DEMO button and read the code!
// =====================================================================

import { emptyCart } from './cart.js';
import { MAP_W, PATTERN_ROWS, cellIndex } from './console/specs.js';
import { noteToMidi } from './console/sound.js';
import { pattern, song, seq } from './tutorials/util.js';
import { addWorlds } from './demo-worlds.js';

// Sprite art: each string is one row, each digit a palette slot (0 = transparent).
const ART = {
  3: { pal: 3, rows: ['00333300', '03222230', '32212223', '32212223', '32212223', '32212223', '03222230', '00333300'] }, // coin
  4: { pal: 0, rows: ['11111111', '12111211', '22222222', '22322232', '22222222', '23222322', '22222222', '32223222'] }, // grass
  5: { pal: 4, rows: ['11111113', '12222223', '12222223', '33333333', '11131111', '22232222', '22232222', '33333333'] }, // brick
};

// The hero: 16x16 pictures, each a 2x2 block of sprites (n, n+1 on top, n+16, n+17 below).
// Letters stand for palette slots: . see-through, o outline, r red cap, b blue clothes, s skin.
// Every 8x8 sprite has its own palette, so the top half uses palette 2 (outline, red, skin)
// and the bottom half palette 5 (outline, blue, skin). Outline and skin sit in the same
// slots in both, so the head can bob across the line between the halves.
const HERO = {
  32: [ // standing still
    '................',
    '.....ooooo......',
    '....orrrrro.....',
    '...orsrrrrro....',
    '...orrrrrrrrrro.',
    '...oosssssoooo..',
    '...ossssososo...',
    '...osssssssso...',
    '....osssssso....',
    '...obbbbbbbo....',
    '..obobbbbbobo...',
    '..osobbbbboso...',
    '...ooooosooo....',
    '...obbo.obbo....',
    '...obbo.obbo....',
    '...oooo.ooooo...',
  ],
  34: [ // blinking
    '................',
    '.....ooooo......',
    '....orrrrro.....',
    '...orsrrrrro....',
    '...orrrrrrrrrro.',
    '...oosssssoooo..',
    '...osssssssso...',
    '...osssssssso...',
    '....osssssso....',
    '...obbbbbbbo....',
    '..obobbbbbobo...',
    '..osobbbbboso...',
    '...ooooosooo....',
    '...obbo.obbo....',
    '...obbo.obbo....',
    '...oooo.ooooo...',
  ],
  36: [ // run: stride
    '................',
    '......ooooo.....',
    '.....orrrrro....',
    '....orsrrrrro...',
    '....orrrrrrrrrro',
    '....oosssssoooo.',
    '....ossssososo..',
    '....osssssssso..',
    '.....osssssso...',
    '...obbbbbbbooo..',
    '...obbbbbbbbbso.',
    '..oobbbbbbbooo..',
    '.osoooooosooo...',
    '..obbo...obbo...',
    '.obbo.....obbo..',
    '.ooo......oooo..',
  ],
  38: [ // run: legs passing, body 1 pixel up
    '......ooooo.....',
    '.....orrrrro....',
    '....orsrrrrro...',
    '....orrrrrrrrrro',
    '....oosssssoooo.',
    '....ossssososo..',
    '....osssssssso..',
    '.....osssssso...',
    '...obbbbbbbo....',
    '...obbbbbobbo...',
    '...obbbbboso....',
    '...ooooosooo....',
    '....obbbbbo.....',
    '...obboobbo.....',
    '...ooo..obbo....',
    '........oooo....',
  ],
  40: [ // run: stride, other arm forward
    '................',
    '......ooooo.....',
    '.....orrrrro....',
    '....orsrrrrro...',
    '....orrrrrrrrrro',
    '....oosssssoooo.',
    '....ossssososo..',
    '....osssssssso..',
    '.....osssssso...',
    '...obbbbbbbo....',
    '...obbbbbobbo...',
    '...obbbbboso....',
    '...ooooosooo....',
    '..obbo...obbo...',
    '.obbo.....obbo..',
    '.ooo......oooo..',
  ],
  42: [ // run: passing again
    '......ooooo.....',
    '.....orrrrro....',
    '....orsrrrrro...',
    '....orrrrrrrrrro',
    '....oosssssoooo.',
    '....ossssososo..',
    '....osssssssso..',
    '.....osssssso...',
    '...obbbbbbbooo..',
    '...obbbbbbbbbso.',
    '..oobbbbbbbooo..',
    '.osoooooosooo...',
    '....obbbbbo.....',
    '...obboobbo.....',
    '...ooo..obbo....',
    '........oooo....',
  ],
  44: [ // jump: going up
    '......ooooo.....',
    '.....orrrrro....',
    '....orsrrrrro...',
    '....orrrrrrrrrro',
    '....oosssssoooo.',
    '....ossssosososo',
    '....ossssssssoso',
    '.....ossssssoso.',
    '...obbbbbbbbo...',
    '..obbbbbbbbo....',
    '.osobbbbbbbo....',
    '...ooooosooo....',
    '...obbobbbo.....',
    '..obbo.ooo......',
    '..ooo...........',
    '................',
  ],
  46: [ // fall: coming down
    '................',
    '.....ooooo......',
    '....orrrrro.....',
    '...orsrrrrro....',
    '...orrrrrrrrrro.',
    '.o.oosssssoooo..',
    'osoossssosososo.',
    'osoossssssssoso.',
    '.osoossssssoso..',
    '..oobbbbbbboo...',
    '..obbbbbbbbbo...',
    '...obbbbbbbo....',
    '...ooooosooo....',
    '...obbo.obbo....',
    '..obbo...obbo...',
    '..ooo....oooo...',
  ],
};
// The hero's moves (same letters and palettes as above). The first five are on the top two rows of the sheet.
const MOVES = {
  6: [ // double jump: a somersault, picture 1 (tucked, head up)
    '................',
    '................',
    '.ss.............',
    's....ooooo......',
    's...orrrrro.....',
    '...orsrrrrro....',
    '...orrrrrrrrrro.',
    '...oosssssoooo..',
    '..oossssososooo.',
    '.obossssssssobbo',
    '.obbossssssobbbo',
    '.obbbbbbbbbossso',
    '.obbbbbbbbbobbo.',
    '..obbbbbbbooooo.',
    '...obbbbbo......',
    '....ooooo.......',
  ],
  8: [ // double jump: picture 2 (rolled forward)
    '................',
    '................',
    '................',
    '......ooooo.....',
    '.....orrrrro....',
    '....orrrrrrso...',
    '...orrrrrrrrro..',
    '..oorrrrrrrrro..',
    '.obbooooooooooo.',
    '.obbbbosssssoo..',
    '.obbbbossososo..',
    '.obbbbossssso..s',
    '.obbbbsoooooo..s',
    '..obbbbbbbo...s.',
    '...obbbbbbo.ss..',
    '....oooooo......',
  ],
  10: [ // ground pound: curled up, falling fast
    '..s....s.....s..',
    '..s....s.....s..',
    '..s..........s..',
    '.....ooooo......',
    '....orrrrro.....',
    '...orsrrrrro....',
    '.ooorrrrrrrrrro.',
    'ossoosssssooooo.',
    'ossossssosososso',
    'osoossssssssosso',
    'oso.osssssso.oso',
    'ooobbbbbbbbbooso',
    '...ooooooooo..oo',
    '..obbbbbbbbbo...',
    '..obboooobbo....',
    '..ooo...ooo.....',
  ],
  12: [ // landing from a ground pound: squashed flat
    '................',
    '................',
    '................',
    '................',
    '................',
    '.....ooooooo....',
    '...oorsrrrrroo..',
    '..orrrrrrrrrrrro',
    '..oosssssssoooo.',
    '..ossssssososo..',
    '..ooosssssssoo..',
    '.obbbooooooobbo.',
    'osobbbbbbbbbboso',
    '.oobbbbbbbbbboo.',
    '.obbbo....obbbo.',
    'ooooo......ooooo',
  ],
  14: [ // a bounce: stretched out, flying up
    '.oo..........oo.',
    'osso.ooooo..osso',
    'oso.orrrrro..oso',
    'osoorsrrrrro.oso',
    'osoorrrrrrrrrroo',
    '.osoosssssooooo.',
    '.osossssosososo.',
    '.osossssssssoso.',
    '..oossssssssoso.',
    '..osossssssooso.',
    '...oobbbbbo.oo..',
    '....obbbbbo.....',
    '....obbbbbo.....',
    '....obbobbo.....',
    '....obbobbo.....',
    '....ooooooo.....',
  ],
  // the rest sit at 204-238: no world's sheet uses those, so each world keeps a copy (see demo-worlds.js)
  204: [ // an ordinary landing: a little crouch
    '................',
    '................',
    '.....ooooo......',
    '....orrrrro.....',
    '...orsrrrrro....',
    '...orrrrrrrrrro.',
    '...oosssssoooo..',
    '...ossssososo...',
    '...osssssssso...',
    '....osssssso....',
    '...obbbbbbbo....',
    '..obbbbbbbbbo...',
    '.osoooooooooso..',
    '..obbbo.obbbo...',
    '..obbo...obbo...',
    '..oooo...ooooo..',
  ],
  230: [ // double jump: picture 3 (seen from behind, face hidden)
    '................',
    '................',
    '................',
    '......oooo......',
    '....oorrrroo....',
    '...orrrrrrrro...',
    '..orsrrrrrrrro..',
    '..orrrrsorrrro..',
    '..ooossssssooo..',
    '.osobbbbbbbbboso',
    '.oobbbbbbbbbbbo.',
    '.obbbbbbbbbbbbo.',
    's.obbbbbbbbbbo..',
    's..obbbbbbbbo...',
    '.s..oooooooo....',
    '..ss............',
  ],
  232: [ // double jump: picture 4 (opening out of the roll)
    '................',
    '......ooooo.....',
    '.....orrrrro....',
    's...orsrrrrro...',
    's...orrrrrrrrrro',
    's...oosssssoooo.',
    '....ossssososo..',
    '....osssssssso..',
    '.....osssssso...',
    '.oo.obbbbbbbo.oo',
    'osoobbbbbbbbooso',
    '.oo.obbbbbbbo.o.',
    '....obbobbbo....',
    '...obbo.ooo.....',
    '..obbo..........',
    '..ooo...........',
  ],
  234: [ // ground pound: the speed lines moved, so the slam flickers
    '.s...s....s...s.',
    '.s...s....s...s.',
    '.s........s...s.',
    '.s...ooooo....s.',
    '....orrrrro.....',
    '...orsrrrrro....',
    '.ooorrrrrrrrrro.',
    'ossoosssssooooo.',
    'ossossssosososso',
    'osoossssssssosso',
    'oso.osssssso.oso',
    'ooobbbbbbbbbooso',
    '...ooooooooo..oo',
    '..obbbbbbbbbo...',
    '..obboooobbo....',
    '..ooo...ooo.....',
  ],
  236: [ // after a ground pound: rising back up, knees still bent
    '................',
    '................',
    '................',
    '.....ooooo......',
    '....orrrrro.....',
    '...orsrrrrro....',
    '...orrrrrrrrrro.',
    '...oosssssoooo..',
    '...ossssososo...',
    '...osssssssso...',
    '....osssssso....',
    '..obbbbbbbbo....',
    '.osoooooooooso..',
    '..obbbo.obbbo...',
    '.obbo.....obbo..',
    '.oooo.....oooo..',
  ],
  238: [ // a bounce: arms up, sparks under the feet
    '................',
    '.oo..........oo.',
    'osso.ooooo..osso',
    'oso.orrrrro..oso',
    'osoorsrrrrro.oso',
    '.osorrrrrrrrrro.',
    '.osoosssssooooo.',
    '.osossssosososo.',
    '..oossssssssoso.',
    '..osossssssooso.',
    '...oobbbbbo.oo..',
    '....obbbbbo.....',
    '....obbobbo.....',
    '....obbobbo.....',
    '..s.ooooooos....',
    '...s..s..s......',
  ],
};

// The goal flag at the end of each level: 2x2 sprites (1, 2, 17, 18), all in palette 2.
const FLAG = [
    '...ooo..........',
    '..ossso.........',
    '..ossso.........',
    '...oso.ooooo....',
    '...osoorrrrroooo',
    '...osorrssrrrrro',
    '...osorssssrrrro',
    '...osorssssrrro.',
    '...osorrssrrrrro',
    '...osoorrrrrrrro',
    '...oso.oooooooo.',
    '...oso..........',
    '...oso..........',
    '..ooooo.........',
    '.osssssso.......',
    '.oooooooo.......',
];

// Scenery: clouds, a far mountain and trees, drawn behind the level.
//   clouds and mountain use palette 1: w white, g light grey, G grey
//   trees use palette 6 for leaves (d dark green, m green, l light green)
//   and palette 7 for the trunk (d dark green, k dark brown, t brown).
//   Dark green is slot 1 in both, so the leaves' shadow can fall on the trunk.
const SCENERY = {
  64: { pals: [1], rows: [ // big cloud, 4x2 sprites
    '................................',
    '...........wwwwww...wwww........',
    '..........wwwwwwwwwwwwwwww......',
    '.........wwwwwwwwwwwwwwwwww.....',
    '........wwwwwwwwwwwwwwwwwww.....',
    '.......wwwwwwwwwwwwwwwwwwwww....',
    '.....wwwwwwwwwwwwwwwwwwwwwwg....',
    '...wwwwwwwwwwwwwwwwwwwwwwwwwww..',
    '...wwwwwwwwwwwwwwwwwwwwwwwwwwww.',
    '..wwwwwwwwwwwwwwwwwwwwwwwwwwwww.',
    '..wwwwwwwwwwwwwwwwwwwwwwwwwwwww.',
    '..gwwwwwwwwwwwwwwwwwwwwwwwwwwwg.',
    '..gwwwwwwwwwwwwwwwwwwgggwwwwggg.',
    '...gggggggggggggggggggGGggggggG.',
    '...gggggggggGGGGGGGGGG..GGGGGG..',
    '................................',
  ] },
  68: { pals: [1], rows: [ // puffy cloud, 2x2
    '................',
    '................',
    '......wwwww.....',
    '.....wwwwwww....',
    '....wwwwwwwww...',
    '...wwwwwwwwwww..',
    '...wwwwwwwwwww..',
    '...wwwwwwwwwww..',
    '.wwwwwwwwwwwwww.',
    '.wwwwwwwwwwwwwww',
    '.wwwwwwwwwwwwwww',
    '.wwwwwwggwwwwwgg',
    '.ggwwwggGgwwwggG',
    '.gggggGG.GggggG.',
    '...ggg....GGGG..',
    '................',
  ] },
  70: { pals: [1], rows: [ // thin cloud, 2x1
    '......www.......',
    '....wwwwwww.....',
    '...wwwwwwwwwww..',
    '.wwwwwwwwwwwwww.',
    '.wwwwwwwwwwwwww.',
    'gggggggggggggggG',
    '.gggggGGGGGGGGG.',
    '................',
  ] },
  72: { pals: [1], rows: [ // little puff, 1x1
    '........',
    '...wwww.',
    '..wwwwww',
    '.wwwwwww',
    'gwwwwwwg',
    'gggggggG',
    '.ggGGGG.',
    '........',
  ] },
  96: { pals: [1], rows: [ // far mountain, 4x4
    '................................',
    '................................',
    '..............w.................',
    '..............ww................',
    '.............www................',
    '............wwwww...............',
    '............wwwwgg..............',
    '...........wwwwggg..............',
    '...........wwwwwggg.............',
    '..........wwwwwggggg............',
    '.........gwwwwgggggg............',
    '.........gwwgwwgggGgg...........',
    '........gggwgggGGgGGgG..........',
    '.......ggggggGGGGGGGgGG.........',
    '.......ggggggGGGGGGGGGG.........',
    '......gggggggGGGGGGGGGGG........',
    '......gggggggGGGGGGGGGGGG.......',
    '.....ggggggggGGGGGGGGGGGG.......',
    '....gggggggGGGGGGGGGGGGGGG......',
    '....ggggggggGGGGGGGGGGGGGGG.....',
    '...ggggggggGGGGGGGGGGGGGGGG.....',
    '..ggggggggGGGGGGGGGGGGGGGGGG....',
    '..gggggggggGGGGGGGGGGGGGGGGGG...',
    '.ggggggggggGGGGGGGGGGGGGGGGGG...',
    '.gggggggggGGGGGGGGGGGGGGGGGGGG..',
    'gggggggggGGGGGGGGGGGGGGGGGGGGGG.',
    'gggggggggGGGGGGGGGGGGGGGGGGGGGG.',
    'gggggggggGGGGGGGGGGGGGGGGGGGGGGG',
    'ggggggggGGGGGGGGGGGGGGGGGGGGGGGG',
    'gggggggggGGGGGGGGGGGGGGGGGGGGGGG',
    'ggggggggGGGGGGGGGGGGGGGGGGGGGGGG',
    'gggggggGGGGGGGGGGGGGGGGGGGGGGGGG',
  ] },
  100: { pals: [6,  6,  6,  7], rows: [ // big tree, 4x4: leaves in palette 6, trunk row in palette 7
    '............ddlllldd............',
    '...........dlllllmmmd...........',
    '........dddlllllmmmmmdddd.......',
    '......ddllllllmmmmmmmmllmdd.....',
    '.....dlllllllmmmmmmmmdlmmmd.....',
    '.....dlllllmmmmmmmmmddmmmmmd....',
    '....dlllmmdmmmmmmmmdddmmmmmd....',
    '....dllmmmmdmmmmmddddmmmmmmd....',
    '....dmmmmmmdmmmmdddddmmmmmdd....',
    '....dmmmmmmmddddddddmmmmmddd....',
    '...dldmmmmmdddddddmmmmmmddddd...',
    '..dlldmmmmdddddmmdmmmmdddddmmd..',
    '..dlllddddllllmmmllllllddddmmd..',
    '.dlllmmmllllllllllllllmmmmmmmmd.',
    '.dlllllllllllmmllllllmmmmlllmmd.',
    '.dllllllllllmmlllllmmmmmmmllmmd.',
    '.dllllllllmmmmllllmmmmmmmmmmmmd.',
    '.dlllmlllmmmmmlllmmmmmmmmmmmmmd.',
    '.dlmmmlmmmmmmmlmmmmmmmmmddmmmmd.',
    '.dmmmmdmmmmmmmdmmmmmmmmdddmmmdd.',
    '.dmmmmmdmmmmmddmmmmmmmddddmmddd.',
    '..dmmmddmmmmddddmmmmdddddmdddd..',
    '..ddmddddddddddddmmddddddddddd..',
    '....dddd..dddd...dddddd.dddd....',
    '.............kddddk.............',
    '.............kddddk.............',
    '.............kttkkk.............',
    '.............ktkkkk.............',
    '.............kttkkk.............',
    '............kttktkkk............',
    '...........kttttttkkk...........',
    '..........kttttttttkkk..........',
  ] },
  104: { pals: [6,  6,  6,  7], rows: [ // pine tree, 2x4
    '.......d........',
    '.......dd.......',
    '.......dd.......',
    '......dmmd......',
    '......dmmd......',
    '.....dmdddd.....',
    '.....dmdddd.....',
    '....dmdmmddd....',
    '....dddmmddd....',
    '.....dmmmdd.....',
    '....dlmddddd....',
    '....dlmddddd....',
    '...dlldmmdddd...',
    '...dmdmmmdddd...',
    '..dddlmmmddddd..',
    '....dlmddddd....',
    '...dlldmmdddd...',
    '..dllldmmddddd..',
    '..dmmdmmmddddd..',
    '.ddddlmmmdddddd.',
    '...dllmmmdddd...',
    '..dlllmmmddddd..',
    '..dlllmmmddddd..',
    '.dmmmmmmddddddd.',
    'dddddddddddddddd',
    '......tddk......',
    '......ttkk......',
    '......ttkk......',
    '......ttkk......',
    '......ttkk......',
    '......ttkk......',
    '.....kttkkk.....',
  ] },
  106: { pals: [6], rows: [ // bush, 2x2
    '................',
    '................',
    '................',
    '................',
    '.....dddddd.....',
    '....dllllmmd....',
    '....dllmmmmd....',
    '...dllmmmmmmd...',
    '...dmmmmmmmdd...',
    '.ddldmmmmdddmdd.',
    '.dllllmmdlllmmd.',
    '.dlllmmmlllmmmd.',
    '.dlmmmmmlmmmmmd.',
    '.dmmmmmdmmmmmdd.',
    '.dddddddddddddd.',
    '................',
  ] },
  108: { pals: [6], rows: [ // grass tuft, 1x1
    '........',
    '........',
    '........',
    '..d...d.',
    '.dl..dl.',
    '.dl.dld.',
    'dlmddmld',
    'dmmdmmmd',
  ] },
};

// What each letter means: the palette slot it uses (0 is see-through).
const SLOT = { '.': 0, o: 1, r: 2, b: 2, s: 3, w: 1, g: 2, G: 3, d: 1, m: 2, l: 3, k: 2, t: 3 };

// Copy a picture made of letters onto the sheet, starting at sprite n.
// Pictures can be bigger than 8x8: the sprite right of n is n+1, the one below is n+16.
// pals gives the palette of each row of sprites, top to bottom (the last one repeats).
function paint(cart, n, rows, pals) {
  rows.forEach((row, y) => [...row].forEach((ch, x) => {
    const sprite = n + (y >> 3) * 16 + (x >> 3);
    cart.sprites[sprite * 64 + (y & 7) * 8 + (x & 7)] = SLOT[ch];
    cart.spritePal[sprite] = pals[Math.min(y >> 3, pals.length - 1)];
  }));
}

const COIN = 3, GRASS = 4, BRICK = 5;

const DEMO_CODE = `// ============================================
//  COIN HOP: a tiny Retromium demo cart
// ============================================
// Every Retromium game has 3 special functions:
//   init()   runs once when the cart starts
//   update() runs 60 times a second (game logic)
//   draw()   runs after update (puts pixels on screen)
//
// Controls: arrows to move, Z to jump.
//   Z in the air        a second jump (a double jump)
//   DOWN in the air     a ground pound: stop, then slam down
//   Z as you land       a bounce, higher than a jump (after a ground pound: much higher!)
// Reach the flag at the end of each level to go on to the next world.
// Touch the blue flag halfway: it turns red, and a fall sends you back there, not to the start.
// Try changing the numbers below, then press RUN again!

// Speeds are in pixels per frame, and there are 60 frames a second.
// A jump that starts at speed v, slowed by gravity g each frame, rises about v*v / (2*g) pixels.
const GRAVITY = 0.2;       // added to the fall speed every frame
const MAX_FALL = 4;        // falls never get faster than this
const JUMP = 3.8;          // a jump: about 4 tiles high
const DOUBLE_JUMP = 3.2;   // the second jump, in the air: about 3 tiles more
const BOUNCE = 4.6;        // jump just as you land: about 6 tiles high
const POUND_BOUNCE = 5.4;  // jump just as a ground pound lands: about 9 tiles high
const BOUNCE_WINDOW = 6;   // frames after landing when a jump becomes a bounce (6 = a tenth of a second)
const POUND_HANG = 12;     // frames the hero stops in the air before a ground pound
const POUND_SPEED = 5;     // how fast a ground pound falls
const COYOTE = 5;          // frames after running off a ledge when you can still jump
const SPEED = 1.2;
const LEVEL_W = 64;        // level width in tiles
const LEVEL_H = 18;        // level height in tiles (one screen)

let p;      // the player: x, y is the top-left of its 16x16 picture
let camX;   // how far the camera has scrolled
let score, total;

// The hero's new pictures, for the moves (16x16 each, on the SPRITES sheet's top two rows)
// (some sit at 204-238, which every world's sheet keeps a copy of; see demo-worlds.js)
const SPIN = [6, 8, 230, 232];   // double jump: a somersault in 4 pictures
const POUND = [10, 234];         // ground pound: curled up, speed lines flickering as it falls
const SQUASH = [12, 236];        // a ground pound lands: squashed flat, then rising back up
const LAUNCH = [14, 238];        // a bounce: stretched out, sparkling as it flies up
const LAND = 204;                // an ordinary landing: a little crouch
const FLAG = 1;            // the goal flag (2x2 sprites); in the MAP, tile 1 marks where it stands
const CHECKPOINT = 2;      // in the MAP, tile 2 marks a checkpoint (drawn as the flag, in blue)

// ---- Worlds ----
// Each world is its own sprite sheet: bank() swaps in its ground, scenery and
// creatures, and setpal() repaints the palettes they use (all sheets share them).
const WORLDS = [
  { name: "forest", sky: 21, far: 3 },
  { name: "ice", sky: 20, far: 3,
    pals: { 0: [5, 21, 18], 4: [5, 20, 19], 6: [5, 25, 22], 7: [28, 27, 22] } },
  { name: "desert", sky: 21, far: 10,
    pals: { 0: [13, 28, 26], 4: [29, 11, 10], 6: [17, 15, 14], 7: [12, 7, 26] } },
  // These three have no creatures. ledges: floating blocks become platforms (see buildLedges).
  // drift: how fast the clouds (in the cave: glowing spores) float by.
  { name: "underground", sky: 22, far: 0, drift: 0.3, ledges: true,
    pals: { 0: [2, 1, 0], 4: [23, 22, 0], 6: [21, 20, 19], 7: [12, 27, 26] } },
  { name: "sky", sky: 19, far: 19, ledges: true,
    pals: { 0: [5, 25, 24], 4: [13, 12, 11], 6: [17, 16, 15], 7: [28, 27, 26] } },
  { name: "city", sky: 18, far: 1, ledges: true,
    pals: { 0: [4, 3, 1], 4: [13, 2, 1], 6: [9, 7, 6], 7: [13, 15, 14] } },
];

// ---- Levels ----
// The levels, easiest first. They all live in the one big MAP, side by side:
// level 1 at the top left, level 2 to its right, levels 3 and 4 below them, and so on.
// world: which world (sheet) it's in. critters: [kind, x, y] (y is optional: 104 is the ground).
// Change START to try a later level straight away (0 is the first).
const START = 0;
const LEVELS = [
  { world: 0, critters: [] },                                                   // 1 forest
  { world: 2, critters: [["cactus", 96], ["scorpion", 280], ["spider", 464]] }, // 2 desert
  { world: 1, critters: [["cream", 96], ["bear", 328], ["cream", 448, 40]] },   // 3 ice (the last cream is on the cliff)
  { world: 3, critters: [] },                                                   // 4 underground
  { world: 5, critters: [] },                                                   // 5 city
  { world: 4, critters: [] },                                                   // 6 sky
];
let level;   // which level we're on (0 = the first)
let mx, my;  // where that level starts in the MAP, in tiles
let goal;    // where the flag stands, in pixels
let check;   // the checkpoint: where it stands, and whether the hero has touched it
let clear;   // counts down while "LEVEL CLEAR!" shows

// How each creature looks and moves. Their pictures are on the world's sheet.
const KINDS = {
  cream:    { frames: [160, 162, 164], w: 2, move: "hop" },          // standing, squashed, stretched
  cactus:   { frames: [160, 162, 164], w: 2, move: "hop" },
  bear:     { frames: [192, 195, 198, 201], w: 3, move: "walk", speed: 0.3 },
  scorpion: { frames: [192, 195], w: 3, move: "walk", speed: 0.5 },
  spider:   { frames: [168, 170], w: 2, move: "dangle" },
};
let critters;   // the creatures in this level

// Scenery, drawn behind the level. Each entry: sprite number, x, y, and size in sprites.
const CLOUDS = [
  { n: 64, x: 10, y: 14, w: 4, h: 2 }, { n: 70, x: 70, y: 30, w: 2, h: 1 },
  { n: 68, x: 110, y: 8, w: 2, h: 2 }, { n: 72, x: 150, y: 40, w: 1, h: 1 },
  { n: 64, x: 190, y: 26, w: 4, h: 2 }, { n: 70, x: 250, y: 12, w: 2, h: 1 },
  { n: 68, x: 280, y: 36, w: 2, h: 2 },
];
// Trees and bushes stand on the ground (y 120), so only x is needed.
// Any that would stand over a pit are skipped when they're drawn.
const TREES = [
  { n: 100, x: 36, w: 4, h: 4 }, { n: 108, x: 74, w: 1, h: 1 }, { n: 104, x: 104, w: 2, h: 4 },
  { n: 106, x: 126, w: 2, h: 2 }, { n: 104, x: 196, w: 2, h: 4 }, { n: 100, x: 216, w: 4, h: 4 },
  { n: 108, x: 262, w: 1, h: 1 }, { n: 106, x: 290, w: 2, h: 2 }, { n: 104, x: 352, w: 2, h: 4 },
  { n: 104, x: 366, w: 2, h: 4 }, { n: 100, x: 396, w: 4, h: 4 }, { n: 108, x: 438, w: 1, h: 1 },
  { n: 106, x: 456, w: 2, h: 2 }, { n: 100, x: 470, w: 4, h: 4 },
];

// The level's tiles. These add the level's place in the MAP to (tx, ty),
// and treat everything outside the level as empty.
function tile(tx, ty) {
  if (tx < 0 || tx >= LEVEL_W || ty < 0 || ty >= LEVEL_H) return 0;
  return mget(mx + tx, my + ty);
}
function setTile(tx, ty, n) {
  mset(mx + tx, my + ty, n);
}

function init() {
  // remember the forest's colors before any world repaints them
  WORLDS[0].pals = {};
  for (const pal of [0, 4, 6, 7]) WORLDS[0].pals[pal] = [1, 2, 3].map((slot) => getpal(pal, slot));
  level = START;
  startLevel();
  music(0);   // start song 0 (open the MUSIC tab to see and edit it!)
}

function startLevel() {
  const L = LEVELS[level];
  mx = (level % 2) * LEVEL_W;
  my = flr(level / 2) * LEVEL_H;
  p = { x: 16, y: 96, vx: 0, vy: 0, onGround: false, flip: false,
        air: 0, doubleUsed: false, pound: 0, poundT: 0, landed: 0, poundLanded: false,
        squash: 0, spin: false, spinT: 0, launch: false, buffer: 0 };
  camX = 0;
  clear = 0;

  // load the world: its sheet of pictures and its colors
  const world = WORLDS[L.world];
  bank(L.world, 4, 5);       // the ground and blocks
  bank(L.world, 64, 255);    // scenery and creatures (sprites 0-63, the hero and coins, stay)
  for (const pal in world.pals) world.pals[pal].forEach((c, i) => setpal(+pal, i + 1, c));
  if (world.ledges) buildLedges();

  critters = L.critters.map(([kind, x, y = 104]) =>
    ({ kind, x, home: x, y, floor: y, vx: KINDS[kind].speed ?? 0.4, vy: 0, wait: 20, squash: 0, alive: true }));

  // find the flag and count the coins (tiles whose sprite has flag 1 set)
  score = 0;
  total = 0;
  goal = null;
  check = null;
  for (let y = 0; y < LEVEL_H; y++)
    for (let x = 0; x < LEVEL_W; x++) {
      if (fget(tile(x, y), 1)) total++;
      if (tile(x, y) === FLAG) {
        goal = { x: x * 8, y: y * 8 - 8 };   // the flag is 16x16: its pole stands on this tile
        setTile(x, y, 0);                    // it's drawn as a sprite, not as part of the map
      }
      if (tile(x, y) === CHECKPOINT) {
        check = { x: x * 8, y: y * 8 - 8, reached: false };
        setTile(x, y, 0);
      }
    }
}

// Turn each row of floating blocks (tile 5) into a ledge: a left end (224),
// middle pieces (225) and a right end (226), or one block (227) if it's alone.
// A support (228 on top, then 244) holds up the middle of each ledge.
// setTile() only changes the map while the game runs; the MAP tab keeps tile 5.
function buildLedges() {
  for (let y = 0; y < 15; y++) {
    for (let x = 0; x < LEVEL_W; x++) {
      if (tile(x, y) !== 5 || tile(x - 1, y) === 5) continue;   // find where a row of blocks starts
      let end = x;
      while (tile(end + 1, y) === 5) end++;
      if (end === x) setTile(x, y, 227);
      else for (let i = x; i <= end; i++) setTile(i, y, i === x ? 224 : i === end ? 226 : 225);
      // the support, from under the ledge down to the ground (only through empty space)
      const mid = flr((x + end) / 2);
      let sy = y + 1;
      while (sy < LEVEL_H && tile(mid, sy) === 0) sy++;
      if (sy < LEVEL_H && fget(tile(mid, sy), 0))           // only if there's ground to stand on
        for (let i = y + 1; i < sy; i++) setTile(mid, i, i === y + 1 ? 228 : 244);
      x = end;
    }
  }
}

// Ouch! Send the hero back to the start of the level, or to the checkpoint once it's reached.
function backToStart() {
  sound(3, "C4", 0.4, 0.6, { slide: -24 });
  if (check && check.reached) { p.x = check.x - 4; p.y = check.y; }   // stand by its pole
  else { p.x = 16; p.y = 96; }
  p.vx = 0; p.vy = 0;
  p.pound = 0; p.squash = 0; p.spin = false; p.launch = false;
}

// Move one creature, then check whether it touches the hero.
function moveCritter(c) {
  const k = KINDS[c.kind];
  if (k.move === "walk") {
    c.x += c.vx;
    if (abs(c.x - c.home) > 24) c.vx = -c.vx;      // turn round at the ends of its patch
  } else if (k.move === "hop") {
    c.vy += 0.2;
    c.y += c.vy;
    if (c.y >= c.floor) {                           // on the ground
      if (c.vy > 1) c.squash = 8;                   // it just landed: squash for 8 frames
      c.y = c.floor; c.vy = 0;
      if (--c.wait <= 0) {                          // time for the next hop
        c.vy = -2.6; c.wait = 30;
        if (abs(c.x - c.home) > 16) c.vx = -c.vx;
      }
    } else c.x += c.vx;                             // it only moves sideways in the air
    if (c.squash > 0) c.squash--;
  } else if (k.move === "dangle") {
    c.y = c.floor - 48 + sin(t() * 1.5 + c.home) * 32;   // bob up and down on its thread
  }

  // Bodies only, not the empty corners of the pictures.
  const hero = { x: p.x + 4, y: p.y + 3, w: 8, h: 13 };
  const body = { x: c.x + 3, y: c.y + 4, w: k.w * 8 - 6, h: 12 };
  if (!overlap(hero, body)) return;
  if (p.pound > 0 || (p.vy > 0 && p.y + 15 < c.y + 10)) {   // falling onto it, or pounding: stomp!
    c.alive = false;
    if (p.pound === 0) { p.vy = -2.5; p.doubleUsed = false; }   // a little bounce, and a fresh double jump
    burst(c.x + k.w * 4, c.y + 8, [5, 12], 12);
    sound(3, "C3", 0.2, 0.5, { slide: -12 });
  } else {
    shake(3, 12);
    backToStart();
  }
}

// Is the map tile under pixel (px, py) solid? Solid sprites have flag 0 set.
function solid(px, py) {
  return fget(tile(flr(px / 8), flr(py / 8)), 0);
}

// The hero is drawn 16x16, but only its body bumps into things:
// a box 8 pixels wide (x+4 to x+11) and 13 tall (y+3 to y+15).
// The box is taller than a tile, so we check its middle as well as its corners.
function hits(x, y) {
  return solid(x + 4, y + 3) || solid(x + 11, y + 3) ||
         solid(x + 4, y + 9) || solid(x + 11, y + 9) ||
         solid(x + 4, y + 15) || solid(x + 11, y + 15);
}

// Jump from the ground. Jumping just after landing turns it into a bounce.
function jump() {
  let speed = JUMP;
  if (p.landed > 0) speed = p.poundLanded ? POUND_BOUNCE : BOUNCE;
  p.vy = -speed;
  p.launch = speed > JUMP;                 // show the stretched "flying up" picture
  p.air = COYOTE; p.landed = 0; p.squash = 0; p.buffer = 0;
  if (speed > JUMP) {
    sound(1, "C5", 0.3, 0.6, { duty: 2, slide: 24 });   // a bigger sound for a bigger jump
    burst(p.x + 8, p.y + 16, [5, 12, 13], 8, { speed: 1, life: 18 });
  } else sound(1, "C5", 0.15, 0.5, { duty: 1, slide: 12 });
}

// The hero just touched the ground, falling at this speed.
function land(speed) {
  const wasPound = p.pound > 0;
  p.pound = 0; p.doubleUsed = false; p.spin = false; p.launch = false;
  p.poundLanded = wasPound;
  p.landed = speed > 2 || wasPound ? BOUNCE_WINDOW : 0;   // only a real fall can turn into a bounce
  if (wasPound) {
    p.squash = 14;
    shake(2, 8);
    burst(p.x + 8, p.y + 16, [5, 4, 3], 10, { speed: 1.2, life: 20 });
    sound(3, "C2", 0.25, 0.8, { slide: -12 });
  } else if (speed > 2) {
    p.squash = 4;
    burst(p.x + 8, p.y + 16, [4, 3], 4, { speed: 0.6, life: 16 });
  }
  if (p.buffer > 0) jump();   // Z was pressed just before touching down: bounce anyway
}

function update() {
  if (clear > 0) {            // "LEVEL CLEAR!": wait, then go on to the next level
    if (level < LEVELS.length - 1 && --clear === 0) { level++; startLevel(); }
    return;                   // (after the last level, "YOU WIN!" stays up)
  }

  // --- walk (not while pounding, or while a pound's landing squashes you) ---
  const stuck = p.pound > 0 || (p.poundLanded && p.squash > 0);
  if (stuck) p.vx = 0;
  else if (btn("left")) { p.vx = -SPEED; p.flip = true; }
  else if (btn("right")) { p.vx = SPEED; p.flip = false; }
  else p.vx *= 0.7; // friction

  // --- jump, double jump ---
  if (btnp("a") && p.pound === 0) {
    if (p.onGround || p.air < COYOTE) jump();            // coyote time: just off a ledge still counts
    else if (!p.doubleUsed) {                           // a second jump in mid-air
      p.vy = -DOUBLE_JUMP; p.doubleUsed = true; p.spin = true; p.spinT = 0; p.launch = false;
      sound(1, "G5", 0.15, 0.5, { duty: 2, slide: 12 });
    } else p.buffer = 4;                                // too early: remember it for 4 frames
  }
  if (p.buffer > 0) p.buffer--;

  // --- ground pound: stop in the air, then slam down ---
  if (btnp("down") && !p.onGround && p.pound === 0) {
    p.pound = 1; p.poundT = POUND_HANG; p.spin = false; p.launch = false;
    sound(0, "C6", 0.15, 0.4, { slide: -12 });
  }
  if (p.pound === 1) {
    p.vy = 0;
    if (--p.poundT === 0) { p.pound = 2; p.vy = POUND_SPEED; }
  } else if (p.pound === 2) p.vy = POUND_SPEED;
  else p.vy = min(p.vy + GRAVITY, MAX_FALL);   // --- gravity ---

  // --- move on X, then on Y ---
  // Handling one axis at a time keeps collisions simple.
  p.x += p.vx;
  if (hits(p.x, p.y)) { p.x -= p.vx; p.vx = 0; }
  p.x = clamp(p.x, -4, LEVEL_W * 8 - 12);

  const wasInAir = !p.onGround, fallSpeed = p.vy;
  p.y += p.vy;
  if (hits(p.x, p.y)) {
    if (p.vy > 0) p.y = flr((p.y + 15) / 8) * 8 - 16;   // landed: feet on top of the tile
    else p.y = flr((p.y + 3) / 8) * 8 + 5;             // bonked our head on the tile above
    p.vy = 0;
  }
  p.onGround = hits(p.x, p.y + 1); // is there ground 1 pixel below us?
  if (p.onGround) p.air = 0; else p.air++;
  if (p.landed > 0) p.landed--;
  if (p.squash > 0) p.squash--;
  p.spinT++;   // frames since the double jump started (picks the somersault picture)
  if (wasInAir && p.onGround && fallSpeed > 0) land(fallSpeed);   // just touched down

  // --- fell in a pit? ---
  if (p.y > 150) backToStart();

  // --- creatures ---
  for (const c of critters) if (c.alive) moveCritter(c);

  // --- collect coins (sprite flag 1): check the hero's chest and feet ---
  for (const cy of [p.y + 6, p.y + 13]) {
    const tx = flr((p.x + 8) / 8), ty = flr(cy / 8);
    if (fget(tile(tx, ty), 1)) {
      setTile(tx, ty, 0); // remove it from the map
      score++;
      play(1, "B5 E6 -", { bpm: 480, duty: 1, vol: 0.4 });
    }
  }

  // --- touched the checkpoint? ---
  const body = { x: p.x + 4, y: p.y + 3, w: 8, h: 13 };
  if (check && !check.reached && overlap(body, { x: check.x + 2, y: check.y, w: 6, h: 16 })) {
    check.reached = true;
    play(1, "E5 G5 C6 -", { bpm: 480, duty: 1, vol: 0.4 });
    burst(check.x + 8, check.y + 4, [8, 12, 5], 12);
  }

  // --- reached the flag? ---
  if (goal && overlap(body, { x: goal.x + 2, y: goal.y, w: 6, h: 16 })) {
    clear = 120;   // 2 seconds
    play(0, "C5 E5 G5 C6 - - G5 C6 - -", { bpm: 300, vol: 0.4 });
  }

  // --- camera follows the player ---
  camX = clamp(p.x + 8 - 80, 0, LEVEL_W * 8 - 160);
}

function draw() {
  const world = WORLDS[LEVELS[level].world];
  cls(world.sky); // the sky (a color number from the master palette)

  // Scenery is drawn back to front, and far things scroll slower than near ones.
  // That's called parallax, and it makes a flat screen feel deep.

  // far mountains: a quarter of the camera's speed
  camera(camX / 4, 0);
  for (let i = 0; i < 8; i++) spr(96, i * 30 - 10, 88 + (i % 3) * 5, { w: 4, h: 4 });
  camera();
  rectfill(0, 120, 160, 24, world.far);   // the mountains' feet, seen down the pits

  // clouds: a third of the camera's speed, and they drift left on their own
  const drift = frame() / 30 * (world.drift ?? 1);
  for (const c of CLOUDS) {
    let x = (c.x - camX / 3 - drift) % 320;   // % wraps them round a loop 320 pixels wide
    if (x < -32) x += 320;
    spr(c.n, x, c.y, { w: c.w, h: c.h });
  }

  // trees stand in the level, so they scroll with it (they're not solid: just pictures)
  camera(camX, 0);
  for (const t of TREES) {
    let onGround = true;   // skip a tree if any part of it would stand over a pit
    for (let i = 0; i < t.w; i++) if (!fget(tile(flr(t.x / 8) + i, 15), 0)) onGround = false;
    if (onGround) spr(t.n, t.x, 120 - t.h * 8, { w: t.w, h: t.h });
  }

  // the level and the player scroll with the camera
  map(mx, my, 0, 0, LEVEL_W, LEVEL_H);
  if (goal) spr(FLAG, goal.x, goal.y, { w: 2, h: 2 });
  // the checkpoint is the same picture: palette 5 makes it blue, and once touched it's red like the goal
  if (check) spr(FLAG, check.x, check.y, { w: 2, h: 2, pal: check.reached ? 2 : 5 });

  // creatures: hoppers squash when they land and stretch as they rise; the rest just animate
  for (const c of critters) {
    if (!c.alive) continue;
    const k = KINDS[c.kind];
    let n;
    if (k.move === "hop") n = c.squash > 0 ? k.frames[1] : c.vy < 0 ? k.frames[2] : k.frames[0];
    else n = anim(k.frames, k.move === "walk" ? 8 : 12);
    if (k.move === "dangle") line(c.x + 7, 10, c.x + 7, c.y, 4);   // the spider's thread
    spr(n, c.x, c.y, { w: k.w, h: 2, flipX: c.vx < 0 });
  }

  // The hero's pictures are 16x16 blocks on the SPRITES sheet:
  //   32 idle, 34 blink, 36-42 run, 44 jump, 46 fall (rows 2-3)
  //   and the moves: SPIN, POUND, SQUASH, LAUNCH and LAND (see the top of the code)
  // Some moves pick their picture from a timer, so the animation starts at
  // its first picture every time, instead of anim()'s clock that never stops.
  let sprite;
  if (p.pound === 1) {                                  // ground pound, in the air: a quick flip...
    const t = POUND_HANG - p.poundT;                    // frames since DOWN was pressed
    sprite = t < 8 ? SPIN[flr(t / 2)] : POUND[0];       // ...4 spin pictures, 2 frames each, then curl up
  }
  else if (p.pound === 2) sprite = anim(POUND, 3);      // slamming down: the speed lines flicker
  else if (p.squash > 0) {
    if (p.poundLanded) sprite = p.squash > 6 ? SQUASH[0] : SQUASH[1];   // flat, then rising back up
    else sprite = LAND;                                 // an ordinary landing: a little crouch
  }
  else if (!p.onGround) {
    if (p.spin && p.spinT < 16) sprite = SPIN[flr(p.spinT / 4)];   // double jump: one somersault, 4 frames a picture
    else if (p.launch && p.vy < -1.5) sprite = anim(LAUNCH, 4);    // a bounce: stretched out and sparkling
    else sprite = p.vy < 0 ? 44 : 46;                   // going up: jump, coming down: fall
  }
  else if (abs(p.vx) > 0.3) sprite = anim([36, 38, 40, 42], 6);   // run cycle, 10 pictures a second
  else sprite = anim([32, 32, 32, 32, 32, 32, 32, 32, 32, 34], 12); // stand still, blink now and then
  spr(sprite, p.x, p.y, { flipX: p.flip, w: 2, h: 2 });

  // the HUD is drawn in screen space (camera reset)
  camera();
  rectfill(0, 0, 160, 10, 0);
  spr(3, 2, 1);
  print(score + "/" + total, 13, 3, 13);
  print("LEVEL " + (level + 1), 118, 3, 3);

  if (clear > 0) {
    const msg = level < LEVELS.length - 1 ? "LEVEL CLEAR!" : "YOU WIN!";
    print(msg, (160 - textw(msg, 2)) / 2, 50, frame() % 20 < 10 ? 12 : 5, 2);
    if (score === total) print("ALL COINS!", (160 - textw("ALL COINS!")) / 2, 70, 13);
  }
}
`;

// ---------------------------------------------------------------------
//  Music: one 24-bar song in three parts. Each pattern is 2 bars.
//    A  (patterns 0-3)   the main tune: a bouncy motif that climbs a chord,
//                        a calm bass on long notes, a simple beat
//    B  (patterns 4-7)   the bridge: it turns to A minor, the melody slows to
//                        long notes and reaches its highest note (E6), the bass
//                        walks in quarter notes and the beat drops to half-time
//    A' (patterns 8-11)  the tune comes home: same melody, but a bass that
//                        bounces between octaves, wider arpeggios, a busier beat
//  Channels: 0 melody (pulse 50%), 1 harmony (pulse 25%), 2 bass (wave), 3 drums (noise).
//  Notes are written with seq(): "E5/4" plays E5 for 4 steps (a quarter note),
//  "-/4" is 4 steps of silence. 16 steps make one bar.
// ---------------------------------------------------------------------

// Harmony: a broken chord, one note per step, for half a bar (8 steps).
const ARP = {
  C: 'C4 E4 G4 E4 C4 E4 G4 E4', F: 'F4 A4 C5 A4 F4 A4 C5 A4',
  G: 'G4 B4 D5 B4 G4 B4 D5 B4', Am: 'A4 C5 E5 C5 A4 C5 E5 C5',
};
// The wider version for the return: root, fifth, octave, tenth, and back down.
const ROLL = {
  C: 'C4 G4 C5 E5 C5 G4 C4 G4', F: 'F4 C5 F5 A5 F5 C5 F4 C5',
  G: 'G3 D4 G4 B4 G4 D4 G3 D4', Am: 'A3 E4 A4 C5 A4 E4 A3 E4',
};
const arps = (kind, ...chords) => ({ arp: chords.map((c) => kind[c]).join(' ') });

// Bass that bounces between a low note and the one an octave up, in 8th notes.
const bounce = (note, halfBars) => {
  const up = note.replace(/\d/, (o) => +o + 1);
  return Array(halfBars * 2).fill(`${note}/2 ${up}/2`).join(' ');
};

// Drums: k kick, s snare, h hi-hat, . nothing. One letter per step.
const BEAT = {
  plain:  'k...s...k.k.s...',
  fillA:  'k...s...k.ssssss',
  half:   'k.....h.s.....h.',   // half-time: the snare waits until beat 3
  fillB:  'k...s.s.ssssssss',
  busy:   'k.h.s.hkk.h.s.hh',
};

const SONG = [
  // ---- A: the main tune ----
  { lead: 'E5/4 G5/4 C6/4 G5/4  A5/4 G5/4 E5/4 D5/4',                   // the motif climbs, then steps down
    harm: arps(ARP, 'C', 'C', 'F', 'G'), bass: 'C3/8 G2/8 F2/8 G2/8', drums: BEAT.plain + BEAT.plain },
  { lead: 'F5/4 A5/4 C6/4 A5/4  G5/4 F5/4 E5/4 D5/4',                   // same shape, one chord up
    harm: arps(ARP, 'F', 'F', 'G', 'G'), bass: 'F2/8 C3/8 G2/8 D3/8', drums: BEAT.plain + BEAT.plain },
  { lead: 'E5/3 G5/3 C6/4 D6/2 C6/2 G5/2  A5/3 C6/3 B5/2 A5/4 E5/4',    // the motif again, pushed off the beat
    harm: arps(ARP, 'C', 'C', 'Am', 'Am'), bass: 'C3/8 G2/8 A2/8 E2/8', drums: BEAT.plain + BEAT.plain },
  { lead: 'F5/2 G5/2 A5/4 B5/2 A5/2 G5/2 D5/2  C6/8 -/4 G5/1 A5/1 B5/2', // lands on C, then a pickup into the bridge
    harm: arps(ARP, 'F', 'G', 'C', 'C'), bass: 'F2/8 G2/8 C3/8 G2/4 B2/4', drums: BEAT.plain + BEAT.fillA },

  // ---- B: the bridge ----
  { lead: 'C6/6 B5/2 A5/8  A5/6 G5/2 F5/4 C5/4',
    harm: { hold: 'C5/16 A4/16' }, bass: 'A2/4 C3/4 E3/4 G2/4  F2/4 A2/4 C3/4 B2/4', drums: BEAT.half + BEAT.half },
  { lead: 'E5/6 F5/2 G5/8  D5/4 G5/4 B5/8',                             // rises and asks a question
    harm: { hold: 'G4/16 B4/16' }, bass: 'C3/4 G2/4 E2/4 F#2/4  G2/4 B2/4 D3/4 G#2/4', drums: BEAT.half + BEAT.half },
  { lead: 'C6/6 D6/2 E6/8  C6/6 B5/2 A5/8',                             // the highest note of the song
    harm: { hold: 'C5/16 A4/16' }, bass: 'A2/4 C3/4 E3/4 G2/4  F2/4 A2/4 C3/4 E2/4', drums: BEAT.half + BEAT.half },
  { lead: 'A5/4 F5/4 D5/4 F5/4  G5/8 -/4 C5/2 D5/2',                    // a drum fill, and a pickup back home
    harm: { hold: 'F4/16 B4/8 D5/8' }, bass: 'D2/4 F2/4 A2/4 F#2/4  G2/8 D2/4 F2/4', drums: BEAT.half + BEAT.fillB },

  // ---- A': the tune comes home ----
  { lead: 'E5/4 G5/4 C6/4 G5/4  A5/4 G5/4 E5/4 D5/4',
    harm: arps(ROLL, 'C', 'C', 'F', 'G'), bass: `${bounce('C2', 2)} ${bounce('F2', 1)} ${bounce('G2', 1)}`, drums: BEAT.busy + BEAT.busy },
  { lead: 'F5/4 A5/4 C6/4 A5/4  G5/4 F5/4 E5/4 D5/4',
    harm: arps(ROLL, 'F', 'F', 'G', 'G'), bass: `${bounce('F2', 2)} ${bounce('G2', 2)}`, drums: BEAT.busy + BEAT.busy },
  { lead: 'E5/3 G5/3 C6/4 D6/2 C6/2 G5/2  A5/3 C6/3 B5/2 A5/4 E5/4',
    harm: arps(ROLL, 'C', 'C', 'Am', 'Am'), bass: `${bounce('C2', 2)} ${bounce('A1', 2)}`, drums: BEAT.busy + BEAT.busy },
  { lead: 'F5/2 G5/2 A5/4 B5/2 A5/2 G5/2 D5/2  C6/8 -/4 C5/2 D5/2',     // the pickup leads back to the very first note
    harm: arps(ROLL, 'F', 'G', 'C', 'C'), bass: `${bounce('F2', 1)} ${bounce('G2', 1)} C2/8 G1/4 B1/4`, drums: BEAT.busy + BEAT.fillA },
];

// Write a drum line into channel 3. Each drum is a noise note: a low one thumps
// like a kick, a high one hisses like a snare or hi-hat.
const DRUM = { k: ['C2', 12, 3], s: ['C6', 9, 3], h: ['C7', 4, 4] };   // note, loudness, effect (3 fade, 4 short)
function beat(cart, p, text) {
  if (text.length !== PATTERN_ROWS) throw new Error(`drums for pattern ${p} need ${PATTERN_ROWS} steps`);
  [...text].forEach((ch, row) => {
    if (ch === '.') return;
    const [note, vol, fx] = DRUM[ch];
    const i = cellIndex(p, 3, row);
    cart.patterns[i] = noteToMidi(note);
    cart.patterns[i + 2] = vol;
    cart.patterns[i + 3] = fx;
  });
}

// ---------------------------------------------------------------------
//  The levels, as letters (each row is 64 tiles; 18 rows make a screen's height).
//    .  empty         =  ground (tile 4)     #  block (tile 5; a ledge in some worlds)
//    o  coin (tile 3) G  the goal flag (tile 1): its pole stands on this tile
//    C  a checkpoint (tile 2): a fall after touching it restarts the hero here
//  The hero starts at the left, standing on row 15 (the main ground line, where the
//  trees stand). A column with nothing solid in it is a pit: fall in and you start
//  the level again. In the underground, city and sky, every row of # above the ground
//  becomes a thin ledge, so their walls, towers and ceilings are built from = instead.
//  Rows 0 and 1 are under the score bar. Easiest first: each level teaches one new move
//  where a mistake costs nothing, then asks for it where it counts.
// ---------------------------------------------------------------------
const TILES = { '.': 0, '=': GRASS, '#': BRICK, o: COIN, G: 1, C: 2 };

// Level 1, forest: run, jump and collect. Low blocks to hop on, a shallow trench you can
// climb out of, a shelf too high for one jump (try a double jump), then one pit that needs it.
const FOREST = [
  '................................................................',
  '................................................................',
  '................................................................',
  '................................................................',
  '................................................................',
  '................................................................',
  '................................................................',
  '................................................................',
  '..............................ooooo..............oo.............',
  '...............................####.............................',
  '.............................o.................o....o...........',
  '............oo........o..o......................................',
  '...........o..o.ooo..o....o.o................o........o.........',
  '................###.............................................',
  '.....oooo...##..###.........C...........................ooo..G..',
  '======================....====================........==========',
  '######################.oo.####################........##########',
  '##############################################........##########',
];
// Level 2, desert: stomp creatures. A cactus to land on, a wall for the double jump, a coin
// line that says "ground pound the scorpion here", then hop a pit and bounce up to a ledge.
const DESERT = [
  '................................................................',
  '................................................................',
  '................................................................',
  '................................................................',
  '................................................................',
  '................................................................',
  '................................................................',
  '....................................o...........................',
  '.............................ooo....o............oo.............',
  '.......................oo...o###....o...........o..oooo.........',
  '...........oo.........o..o...###....o..............####.........',
  '..........o......ooo.......o.###....o......oo..o................',
  '.........o.......###.........###....o.....o..o..................',
  '.................###.........###................................',
  '.....ooo.........###.......C.###.......................oo.....G.',
  '======================....=================...==================',
  '######################....#################...##################',
  '######################....#################...##################',
];
// Level 3, ice: bounce from pillar to pillar, each one higher, over a pit; stomp the bear;
// then ground pound by the cliff and bounce straight off it to reach the flag on top.
const ICE = [
  '................................................................',
  '................................................................',
  '................................................................',
  '................................................................',
  '................................................................',
  '..............................oo...................o............',
  '.............................o...C...................ooo......G.',
  '................................###o..............o.============',
  '........................oo......###.................############',
  '.......................o........###.o............o..############',
  '...........oo.............###...###.....ooooo....o..############',
  '..........o..o............###...###..............o..############',
  '..........................###...###..............o..############',
  '....................###...###...###..............o..############',
  '....ooo.............###...###...###.................############',
  '===================.###...###...###.================############',
  '###################.###...###...###.############################',
  '###################.###...###...###.############################',
];
// Level 4, underground: low ceilings keep jumps short (mind your head!), small ledges over
// a pit, a shaft you can only leave with a pound bounce, and a last tunnel lower still.
const UNDERGROUND = [
  '====================================.................===========',
  '====================================.................===========',
  '..........==========.....====......=.................===========',
  '..........==========.....====......=.................===========',
  '..........==========.....====......=.................===========',
  '..........==========.....====......=.................===========',
  '..........==========.....====......=.....ooo.........===========',
  '..........==========...............=.....===.........===========',
  '..........==========...............=..o..===.........===========',
  '..........==========......oo.......=..o..===..ooo....===========',
  '..........==========......##.......=..o..===..###....===========',
  '.....................ooo......oo...=..o..===.........===========',
  '..............oo.....###......##......o..===....................',
  '...........oo....oo...................o..===....................',
  '....ooo...........................C......===..........oo..oo.G..',
  '==============..=====...........========================..======',
  '==============..=====...........========================..======',
  '==============..=====...........========================..======',
];
// Level 5, city: rooftop to rooftop. A gap that needs a double jump, a tower nine tiles
// tall (pound bounce, then double jump at the top), and a long leap from its roof.
const CITY = [
  '................................................................',
  '................................................................',
  '................................................................',
  '...........................................oo...................',
  '...................................o......o..o..................',
  '...................................oooooo.....o.................',
  '...................................o=====......o................',
  '.................oo................o=====.......................',
  '................o..o................=====.........ooo...........',
  '.................................o..=====........=====..........',
  '......................ooo........o..=====........=====..........',
  '...........ooo.......=====.......o..=====........=====..ooo.....',
  '..........=====......=====.......o..=====........=====..###.....',
  '..........=====......=====.......o..=====........=====..........',
  '....oooo..=====......=====....C.....=====........=====.......G..',
  '===============......====================........===============',
  '===============......====================........===============',
  '===============......====================........===============',
];
// Level 6, sky: ledges over open sky, so every jump counts. Short hops, a climb, a big
// drop, a pound bounce up to the highest ledge, then down step by step to the flag.
const SKY = [
  '................................................................',
  '................................................................',
  '................................................................',
  '.....................................oo.........................',
  '.......................................ooo.o....................',
  '..........................oo...........###..o...................',
  '...............................o................................',
  '.........................o..ooo...............ooo...............',
  '...............oo...........###.o..o..........###.o.............',
  '..............o....................o............................',
  '.........oo......ooo.............o.o................oo..........',
  '........o........###...oo...........................##..........',
  '...........ooo.........##.........C.............................',
  '...........###....................###...........................',
  '.............................................................G..',
  '========.................................................=======',
  '========.................................................=======',
  '========.................................................=======',
];
const LEVEL_MAPS = [FOREST, DESERT, ICE, UNDERGROUND, CITY, SKY];

export function demoCart() {
  const cart = emptyCart('coin hop');
  cart.code = DEMO_CODE;

  for (const [n, { pal, rows }] of Object.entries(ART)) {
    cart.spritePal[n] = pal;
    rows.forEach((row, y) => [...row].forEach((ch, x) => { cart.sprites[n * 64 + y * 8 + x] = +ch; }));
  }
  // hero palettes: 2 = cap half (outline, red, skin), 5 = clothes half (outline, blue, skin)
  cart.palettes.set([21, 22, 8, 29], 2 * 4);
  cart.palettes.set([5, 22, 19, 29], 5 * 4);
  for (const [n, rows] of Object.entries(HERO)) paint(cart, +n, rows, [2, 5]);
  for (const [n, rows] of Object.entries(MOVES)) paint(cart, +n, rows, [2, 5]);
  paint(cart, 1, FLAG, [2]);

  // scenery palettes: 6 = leaves (dark green, green, light green), 7 = trunk (dark green, dark brown, brown)
  cart.palettes.set([21, 14, 15, 16], 6 * 4);
  cart.palettes.set([21, 14, 26, 27], 7 * 4);
  for (const [n, { pals, rows }] of Object.entries(SCENERY)) paint(cart, +n, rows, pals);
  cart.flags[GRASS] = 0b01; // flag 0: solid
  cart.flags[BRICK] = 0b01; // flag 0: solid
  cart.flags[COIN] = 0b10;  // flag 1: collectible
  addWorlds(cart);   // sheets 1-5: ice, desert, underground, sky and city (see demo-worlds.js)

  // The six levels, side by side in the map: two across, three down (64x18 tiles each).
  LEVEL_MAPS.forEach((rows, k) => {
    const mx = (k % 2) * 64, my = Math.floor(k / 2) * 18;
    if (rows.length !== 18 || rows.some((r) => r.length !== 64)) throw new Error(`level ${k + 1} must be 64x18`);
    rows.forEach((row, y) => [...row].forEach((ch, x) => {
      if (!(ch in TILES)) throw new Error(`level ${k + 1} has an unknown letter "${ch}"`);
      cart.map[(my + y) * MAP_W + mx + x] = TILES[ch];
    }));
  });

  // song 0: the music (open the MUSIC tab to see it all laid out)
  for (const [n, { lead, harm, bass, drums }] of SONG.entries()) {
    pattern(cart, n, 0, seq(lead), { duty: 2, vol: 10 });
    if (harm.arp) pattern(cart, n, 1, harm.arp, { duty: 1, vol: 5, fx: 4 });
    else pattern(cart, n, 1, seq(harm.hold), { duty: 1, vol: 6 });
    pattern(cart, n, 2, seq(bass), { vol: 13 });
    beat(cart, n, drums);
  }
  song(cart, 0, { bpm: 140, order: SONG.map((_, n) => n) });

  return cart;
}
