// =====================================================================
//  Mr. Hat's Great Adventure: creatures of the underground, city and sky
// ---------------------------------------------------------------------
//  Five little villains, drawn "evil but cute": big heads, big eyes,
//  cross eyebrows or a cheeky grin, round chunky shapes and a dark
//  outline. Every frame is 16x16 (four 8x8 sprites) and faces RIGHT;
//  the game mirrors them with flipX when they turn round.
//
//    cat     sits still, crouches when Mr. Hat comes near, then pounces
//    worker  stomps back and forth in his hard hat. A normal stomp just
//            bonks off the hat (it's hard!), so only a ground pound beats him
//    bird    flaps along a wavy line
//    cloud   drifts along, turns dark and grumpy, and drops raindrops
//    star    twinkles, then streaks across the screen (you can't stomp a star)
//
//  WHERE THEY LIVE
//  Each world has its own sprite SHEET, and bank() swaps a sheet's
//  sprites 64-255 in when a level starts. A creature that lives in two
//  worlds is painted onto both sheets at the SAME sprite numbers, so the
//  game can always say "the cat's sit frame is 160", whatever the world.
//
//    sheet 3 underground: cat, worker
//    sheet 5 city:        cat, worker, bird
//    sheet 4 sky:         bird, cloud, star
//
//  The cat and worker use 160-173 and the cloud and star reuse the same
//  numbers on the sky sheet (where there is no cat or worker). The bird
//  sits at 192-197 because it shares sheets with both groups.
//  Sprites 204-207 and 220-223 belong to the hero, so nothing goes there.
//
//  COLOURS: THE HARD PART
//  Each 8x8 sprite can use ONE palette of 4 slots, and slot 0 is
//  see-through, so every quarter of a creature gets just 3 colours.
//  There are only 8 palettes for the whole console, and each world
//  repaints palettes 0, 4, 6 and 7 for its ground and scenery. So a
//  creature that visits two worlds must use palettes that look right in
//  BOTH. These four never change, so they are the safe ones:
//
//    palette 1  #fbf7f3 white, #d6d4de light grey, #9a97a8 grey   (clouds)
//    palette 2  #2c1a4a outline, #f7c23a yellow, #ffd8b0 skin     (hero's hat)
//    palette 3  #fff2a0 pale yellow, #f7c23a gold, #7a3a10 brown  (coins)
//    palette 5  #2c1a4a outline, #e8484d red, #ffd8b0 skin        (hero's clothes)
//
//  Palette 0 is borrowed once, for the star's sparkly tail: in the sky
//  world it holds white, pink and lilac. Mixing palettes inside one
//  creature is allowed because every 8x8 quarter picks its own: the
//  worker wears a palette 3 hard hat over a palette 2 face and vest, and
//  the grumpy cloud has a fluffy palette 1 top over a dark palette 5 belly.
//
//  LETTERS
//  Each letter is a palette slot. Which colour it shows depends on the
//  palette of the quarter it sits in (see `pals` on each picture):
//
//    slot 1:  Y pale yellow (3)   o outline (2, 5)   W white (0, 1)
//    slot 2:  G gold (3)          y yellow (2)       r red (5)
//             L light grey (1)    P pink (0)
//    slot 3:  D brown (3)         s skin (2, 5)      M grey (1)   V lilac (0)
//
//  paintCreaturesB() checks that every letter belongs to its quarter's
//  palette, so a red pixel can't sneak into a yellow quarter by mistake.
// =====================================================================

import { useSheet } from '../../cart.js';

const SLOT = { '.': 0, Y: 1, o: 1, W: 1, G: 2, y: 2, r: 2, L: 2, P: 2, D: 3, s: 3, M: 3, V: 3 };

// Which letters make sense in each palette (anything else is a drawing mistake).
const ALLOWED = { 0: 'WPV', 1: 'WLM', 2: 'oys', 3: 'YGD', 5: 'ors' };

// The sprite numbers the game uses. Each frame names its top-left sprite.
export const CREATURES_B = {
  cat:    { w: 2, h: 2, frames: { sit: 160, crouch: 162, leap: 164, stomped: 166 }, sheets: [3, 5] },
  worker: { w: 2, h: 2, frames: { move: [168, 170], stomped: 172 }, sheets: [3, 5] },
  bird:   { w: 2, h: 2, frames: { move: [192, 194], stomped: 196 }, sheets: [4, 5] },
  cloud:  { w: 2, h: 2, frames: { move: [160, 162], drop: 166, stomped: 164 }, sheets: [4] },
  star:   { w: 2, h: 2, frames: { move: [168, 170], streak: 172, streakW: 3 }, sheets: [4] },
};

// The pictures. `pals` lists the palette of each row of quarters, top to
// bottom; a row can also be a list, one palette per quarter, left to right.
const ART = {
  cat: [
    { n: 160, pals: [3], rows: [ // sit: upright, tail curled round, waiting
      '.....D......D...',
      '....DGD....DGD..',
      '....DYGDDDDGYD..',
      '...DGGGGGGGGGGD.',
      '...DGDDGGGGDDGD.',
      '...DGYYDGGDYYGD.',
      '...DGYYDGGYYDGD.',
      '...DGYYDGGYYDGD.',
      '.D.DGGGGDDGGGGD.',
      'DGDDGGDGGGGDGGD.',
      'DGD.DGGDDDDGGD..',
      'DGD.DDDGGYGDD...',
      '.DGDGGGYYYYGGD..',
      '..DGGGGYYYYGGD..',
      '...DGGYYYYYYGD..',
      '....DGDYYYDGD...',
    ] },
    { n: 162, pals: [3], rows: [ // crouch: squashed low, ears back, tail up and wiggling
      '................',
      '.D..............',
      'DGD.............',
      'DGD.............',
      '.DGDDD........DD',
      '.DGDDYDDDDDDDDYD',
      '..DGDGGGGGGGGGGD',
      '..DGDGDDGGGGDDGD',
      '...DDGYYDGGDYYGD',
      '..DDDGYYDGGYYDGD',
      '.DGGDGYYDGGYYDGD',
      'DGGGDGGGGDDGGGGD',
      'DGGGDGGDGGGGDGGD',
      'DGGGGDGGDDDDGGD.',
      'DGGGGGDDGGYGDD..',
      '.DGGDDYYDDDYYDDD',
    ] },
    { n: 164, pals: [3], rows: [ // leap: stretched out long, paws reaching forward
      '......D......D..',
      '.....DGD....DGD.',
      '.....DYGDDDDGYD.',
      '....DGGGGGGGGGGD',
      'D...DGDDGGGGDDGD',
      'GD..DGYYDGGDYYGD',
      'GGD.DGYYDGGYYDGD',
      'DGDDDGYYDGGYYDGD',
      '.DDGDGGGGDDGGGGD',
      'DGGGDGGDGGGGDGGD',
      'DGGGGDGGDDDDGGD.',
      'DGGGGGGGGD..DDD.',
      'DGGGGGGGGD.DGYYD',
      'DGDGGGGDD...DDD.',
      'DGDDDDD.........',
      '.D..............',
    ] },
    { n: 166, pals: [3], rows: [ // stomped: squashed flat, X eyes, seeing stars
      '................',
      '................',
      '................',
      '............Y...',
      '...Y.......YGY..',
      '..YGY.......Y...',
      '...Y............',
      '................',
      '..D..........D..',
      '.DGD........DGD.',
      '.DGGDDDDDDDDGGD.',
      '..DDGDGGGDGDDD..',
      '.DGGDGGGGGDGGGD.',
      'DGGDGDGGGDGDGGGD',
      '.DGGGGDYDGGGGGD.',
      '..DDGGGGGGGGDD..',
    ] },
  ],
  worker: [
    { n: 168, pals: [3, 2], rows: [ // walk 1: hard hat on, feet apart
      '......DDDD......',
      '....DDYYGGDD....',
      '...DYYGGGDGGD...',
      '..DYGGGGGDGGGD..',
      '..DGGGGGGDGGGD..',
      '.DDGGGGGGDGGGDDD',
      'DYGGGGGGGGGGGGGD',
      '.DDDDDDDDDDDDDD.',
      '..osssssssssso..',
      '..ossossssosso..',
      '..ossoossoosso..',
      '..osssssssssso..',
      '..osooooooooso..',
      '.ooyyoyyyyoyyoo.',
      '.osyysssssyyyso.',
      '..ooo.....ooo...',
    ] },
    { n: 170, pals: [3, 2], rows: [ // walk 2: bobs down a pixel, feet together
      '................',
      '......DDDD......',
      '...DYYGGGDGGD...',
      '..DYGGGGGDGGGD..',
      '..DGGGGGGDGGGD..',
      '.DDGGGGGGDGGGDDD',
      'DYGGGGGGGGGGGGGD',
      '.DDDDDDDDDDDDDD.',
      '..osssssssssso..',
      '..ossossssosso..',
      '..ossoossoosso..',
      '..osssssssssso..',
      '..osooooooooso..',
      '.ooyyoyyyyoyyoo.',
      '.osyysssssyyyso.',
      '...oooo.oooo....',
    ] },
    { n: 172, pals: [3, 2], rows: [ // stomped: flattened, hard hat knocked crooked
      '.........DDD....',
      '.......DDYGGD...',
      '.....DDYYGGGGD..',
      '....DYGGGGGGGGD.',
      '...DGGGGGGGGGDD.',
      '.DDGGGGGGGDDD...',
      'DGGGDDDDDD......',
      'DD..............',
      '................',
      '................',
      '...oooooooooo...',
      '..oosossssosoo..',
      '.ossossssssosso.',
      '.ososoooooososo.',
      '.oossssssssssoo.',
      'oyyyyyyyyyyyyyyo',
    ] },
  ],
  bird: [
    { n: 192, pals: [5], rows: [ // flap 1: wings up
      '................',
      '.o..............',
      'oro....o........',
      'orro..oro.......',
      'orrrooorroo.....',
      'orrrrrrrrrro....',
      '.oooorrroorro...',
      '.oorrrrrssooro..',
      'ororrrrrssooroo.',
      '.orrrrrrsssrrsso',
      '..orrrrrrrrrrso.',
      '..orrrrrrrrrro..',
      '...orrrssssro...',
      '....orrsssso....',
      '.....oooooo.....',
      '......o..o......',
    ] },
    { n: 194, pals: [5], rows: [ // flap 2: wings down
      '................',
      '................',
      '................',
      '.......o........',
      '......oro.......',
      '.....oorroo.....',
      '....orrrrrro....',
      '...orrrroorro...',
      '.oorrrrrssooro..',
      'ororrrrrssooroo.',
      '.oooorrrsssrrsso',
      '.orrrorrrrrrrso.',
      '.orrrorrrrrrro..',
      '..ororrssssro...',
      '...oorrsssso....',
      '.....oooooo.....',
    ] },
    { n: 196, pals: [5], rows: [ // stomped: flattened, X eyes, a feather floating off
      '................',
      '................',
      '..........oo....',
      '.........orro...',
      '..........oo....',
      '................',
      '.....o..........',
      '......o.........',
      '................',
      '................',
      '...oooooooooo...',
      '..orororrororoo.',
      '.orrrorrrrorrrso',
      'orrrororrororrso',
      '.orrrsssssssrro.',
      '..oorrrrrrrroo..',
    ] },
  ],
  cloud: [
    { n: 160, pals: [1], rows: [ // calm: fluffy and sleepy
      '................',
      '................',
      '......MMM.......',
      '..MMM.MWWM......',
      '.MWWWMWWWWMMM...',
      '.MWWWWWWWWWWWM..',
      'MWWWWWWWWWWWWWM.',
      'MWWWWWWWWWWWWWWM',
      'MWWWMMWWWMMWWWWM',
      'MWWMWWMWMWWMWWWM',
      'MLWWWWWWWWWWWWLM',
      'MLLWWWMMMWWWWLLM',
      '.MLLLLLLLLLLLLM.',
      '..MMMLLMMLLLMM..',
      '....MM..MMM.....',
      '................',
    ] },
    { n: 162, pals: [1, 5], rows: [ // grumpy: a dark storm belly, angry eyes and a frown
      '................',
      '......MMM.......',
      '..MMMMWWWM......',
      '.MWWWMWWWWMMM...',
      '.MWWWWWWWWWWWM..',
      'MLWWWWWWWWWWWWM.',
      'MLLWWWWWWWWWWWLM',
      'MMLLLLLLLLLLLLLM',
      'oooooooooooooooo',
      'oooosooooooosooo',
      'oooosssooosssooo',
      'ooooossooossoooo',
      'ooooooorrroooooo',
      '.ooooorooorooooo',
      '.oooo.ooooo.ooo.',
      '..oo...ooo...o..',
    ] },
    { n: 164, pals: [1], rows: [ // stomped: squished flat, dizzy
      '................',
      '................',
      '................',
      '................',
      '................',
      '................',
      '................',
      '................',
      '....MMM..MMM....',
      '..MMWWWMMWWWMM..',
      '.MWWWWWWWWWWWWM.',
      'MWWMWMWWWWMWMWWM',
      'MWWWMWWMMWWMWWWM',
      'MLWMWMWWWWMWMWLM',
      '.MLLLLLLLLLLLLM.',
      '..MMMMMMMMMMMM..',
    ] },
    { n: 166, pals: [1], rows: [ // raindrop (one 8x8 sprite)
      '...MM...',
      '..MWWM..',
      '..MWLM..',
      '.MWWLLM.',
      '.MWLLLM.',
      '.MLLLLM.',
      '..MMMM..',
      '........',
    ] },
  ],
  star: [
    { n: 168, pals: [3], rows: [ // twinkle 1: a cheeky grin
      '.......DD.......',
      '......DYGD......',
      '......DYGD......',
      '.....DYYGGD.....',
      'DDDDDDYGGGGDDDDD',
      'DYYYYYGGGGGGGGGD',
      '.DGGGGGGGGGGGGD.',
      '..DGDDGGGGDDGD..',
      '...DGYDGGDYGD...',
      '...DGDDGGDDGD...',
      '...DGDGGGGDGD...',
      '..DGGGDDDDGGGD..',
      '..DGGGGDDGGGGD..',
      '.DGGGDD..DDGGGD.',
      '.DGDD......DDGD.',
      '.DD..........DD.',
    ] },
    { n: 170, pals: [3], rows: [ // twinkle 2: squashed wider, sparkles at the tips
      'Y......DD......Y',
      '......DYGD......',
      '.....DYYGGD.....',
      'DDDDDDYGGGGDDDDD',
      'DYYYYYGGGGGGGGGD',
      '.DGGGGGGGGGGGGD.',
      '..DGDDGGGGDDGD..',
      '..DGYDDGGDDYGD..',
      '..DGDDGGGGDDGD..',
      '..DGGGDDDDGGGD..',
      '..DGGGGGGGGGGD..',
      '.DGGGGDDDDGGGGD.',
      '.DGGDD....DDGGD.',
      'DGDD........DDGD',
      'DD............DD',
      'Y..............Y',
    ] },
    { n: 172, pals: [[0, 3, 3]], rows: [ // streak: head at the front, a sparkly tail behind
      'WP.............DD.......',
      'WWPV..........DYGD......',
      '.WWPPV..YY....DYGD......',
      '..WWWPPVYYYYYDYYGGD.....',
      '....WWPPDDDDDDYGGGGDDDDD',
      '......WWDYYYYYGGGGGGGGGD',
      '.........DGGGGGGGGGGGGD.',
      '..........DGDDGGGGDDGD..',
      '...........DGYDGGDYGD...',
      '...........DGDDGGDDGD...',
      '...........DGDGGGGDGD...',
      '..........DGGGDDDDGGGD..',
      '..........DGGGGDDGGGGD..',
      '.........DGGGDD..DDGGGD.',
      '.........DGDD......DDGD.',
      '.........DD..........DD.',
    ] },
  ],
};

function paint(sheet, { n, pals, rows }, name) {
  const width = rows[0].length;
  if (rows.some((row) => row.length !== width)) throw new Error(`${name} ${n}: every row must be ${width} letters long`);
  rows.forEach((row, y) => [...row].forEach((ch, x) => {
    const sprite = n + (y >> 3) * 16 + (x >> 3);
    const rowPals = pals[Math.min(y >> 3, pals.length - 1)];
    const pal = Array.isArray(rowPals) ? rowPals[x >> 3] : rowPals;
    if (!(ch in SLOT)) throw new Error(`${name} ${n}: unknown letter "${ch}"`);
    if (ch !== '.' && !ALLOWED[pal].includes(ch)) throw new Error(`${name} ${n}: "${ch}" isn't a palette ${pal} letter`);
    sheet.sprites[sprite * 64 + (y & 7) * 8 + (x & 7)] = SLOT[ch];
    sheet.spritePal[sprite] = pal;
  }));
}

/** Paint the cat, worker, bird, cloud and star onto every sheet they live on. */
export function paintCreaturesB(cart) {
  for (const [name, { sheets }] of Object.entries(CREATURES_B)) {
    for (const n of sheets) {
      const sheet = useSheet(cart, n);
      for (const picture of ART[name]) paint(sheet, picture, name);
    }
  }
}
