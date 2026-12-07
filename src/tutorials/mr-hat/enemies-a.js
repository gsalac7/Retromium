// =====================================================================
//  Mr. Hat's Great Adventure: creatures of the forest, desert and ice
// ---------------------------------------------------------------------
//  Nine little troublemakers, drawn to look "evil but cute": big heads,
//  big eyes, tiny angry eyebrows, round chunky bodies and a dark outline
//  all the way round so they read against any sky.
//
//    world    sheet  creatures
//    forest     6    dog, flower, turtle
//    desert     2    cactus, scorpion, spider
//    ice        1    ice cream, bear, snowman
//
//  Every frame is 16x16: four 8x8 sprites, n and n+1 on top, n+16 and
//  n+17 below. All of them face RIGHT; the game mirrors them with flipX.
//
//  ---- Why each creature is split into quarters of colour ----
//  A sprite is 2 bits per pixel, so each 8x8 quarter can only use the 4
//  slots of ONE palette, and slot 0 is see-through. That leaves three
//  colours per quarter. To get more, a creature mixes palettes by quarter:
//  the snowman's head is palette 6 (white, pink, dark purple) and his body
//  palette 0 (white, pale blue, navy). Both have a dark colour, so the
//  outline stays dark across the line between them.
//
//  The 8 palettes are shared by the whole console, and each world repaints
//  0, 4, 6 and 7 with setpal() when it starts. So a creature shows whatever
//  its palettes hold IN ITS WORLD. That is why every creature lists its
//  colours by world below, and why each one only lives on its world's sheet.
//
//  ---- Squash and stretch ----
//  Hoppers (cactus, ice cream) have three poses: standing, squashed flat
//  as they land, and stretched tall as they spring up. Keep the area about
//  the same between them and the body feels soft and bouncy. Walkers bob
//  their head one pixel down on the second step. Every creature also has a
//  "stomped" frame: flattened, with dizzy X eyes, shown for a moment when
//  Mr. Hat lands on it.
//
//  ---- Sprite numbers (the same on every sheet a creature is on) ----
//  Sprites 160-203 and 208-219 belong to the creatures. 204-207 and
//  220-223 are Mr. Hat's own pictures, so nothing here touches them.
//    forest:  dog 160 162 164, flower 166 168 170, turtle 172 174 192
//    desert:  cactus 160-166, scorpion 168 170 172, spider 174 192 194
//    ice:     ice cream 160-166, bear 168 170 172, snowman 174 192 194
// =====================================================================

import { useSheet } from '../../cart.js';

// ---------------------------------------------------------------------
// The letters. Each letter is a palette SLOT (0 is see-through); which
// colour that is depends on the palette of the quarter it sits in.
//
// Forest (sheet 6), with Coin Hop's forest colours:
//   palette 4  T tan, B brown, K dark brown           (dog, turtle shell)
//   palette 5  D dark purple, R red, F skin           (flower head)
//   palette 6  G dark green, M green, L light green   (flower stem, turtle body)
// Desert (sheet 2):
//   palette 6  L pale green, M green, G dark green    (cactus)
//   palette 7  A gold, R red, K dark brown            (scorpion)
//   palette 5  D dark purple, R red, F skin           (spider)
// Ice (sheet 1):
//   palette 6  W white, P pink, D dark purple         (ice cream scoop, snowman head)
//   palette 7  T tan, R brown, D dark purple          (cone)
//   palette 0  W white, B pale blue, N navy           (bear, snowman body)
// ---------------------------------------------------------------------

// Each creature: which sheet, the palette of each quarter [[top-left, top-right],
// [bottom-left, bottom-right]], what its letters mean, and its frames.
const ART = {
  // ---- FOREST ----------------------------------------------------------
  // A grumpy brown pup: big round head, one dark floppy ear, a tan snout
  // and a cheeky grin. Its stubby tail wags up and down as it trots.
  dog: {
    sheet: 6, pals: [[4, 4], [4, 4]], key: { T: 1, B: 2, K: 3 },
    frames: {
      walk1: { n: 160, rows: [
        '................',
        '......KKKKKKK...',
        '....KKBBBBBBBKK.',
        '...KBBBBBBBBBBBK',
        '..KKKBBBKBBBBKBK',
        '.KKKKBBBTKBBTKBK',
        '.KKKKBBBKKBBKKBK',
        '.KKKKBBBBBBTTTKK',
        '.KKKKBBBBBTTTTTK',
        '..KKKBBBBTTKKKK.',
        'K..KKKBBBBBTTK..',
        'BK.KBBKKKKKKK...',
        'KBKBBBBTTTTBK...',
        '.KBBBBBTTTTBK...',
        'KBKKKKKKKKKBBK..',
        'KK.........KKK..',
      ] },
      walk2: { n: 162, rows: [
        '................',
        '................',
        '......KKKKKKK...',
        '....KKBBBBBBBKK.',
        '...KBBBBBBBBBBBK',
        '..KKKBBBKBBBBKBK',
        '.KKKKBBBTKBBTKBK',
        '.KKKKBBBKKBBKKBK',
        '.KKKKBBBBBBTTTKK',
        '.KKKKBBBBBTTTTTK',
        '..KKKBBBBTTKKKK.',
        '...KKKBBBBBTTK..',
        'KKKBBKKKKKKKK...',
        'KBBBBBBTTTTBK...',
        '.KKBBKKKKKKBK...',
        '...KKK...KKK....',
      ] },
      stomped: { n: 164, rows: [
        '................',
        '................',
        '................',
        '................',
        '................',
        '................',
        '......KKKKKKK...',
        '....KKBBBBBBBKK.',
        '..KKKBBKBKBBKBKK',
        '.KKKKBBBKBBBBKBK',
        '.KKKKBBKBKBBKBKK',
        '.KKKKBBBBBBTTTTK',
        '..KKKKBBBBTKKKK.',
        'KK.KBBBBTTTTBBK.',
        'KBKBBBBBBBBBBBBK',
        '.KKKKKKKKKKKKKK.',
      ] },
    },
  },
  // A red daisy with a temper. Its head is palette 5 (red petals, skin face)
  // and its stem palette 6, so the head stays in the top row of sprites
  // (rows 0-7). It snaps its mouth open and shut and its leaves flap.
  flower: {
    sheet: 6, pals: [[5, 5], [6, 6]], key: { D: 1, R: 2, F: 3, G: 1, M: 2, L: 3 },
    frames: {
      open: { n: 166, rows: [
        '.DD.DDDDDDDD.DD.',
        'DRRDRRRRRRRRDRRD',
        'DRDFFFFFFFFFFDRD',
        'DRDFDFFFFFFDFDRD',
        '.DDFFDFFFFDFFDD.',
        'DRDFFDDFFDDFFDRD',
        'DRDFDDDDDDDDFDRD',
        '.DRDDFRRRRFDDRD.',
        '..GGGGGGGGGGGG..',
        '......GMMG......',
        'GGG...GMMG...GGG',
        'GLLGG.GMMG.GGLLG',
        '.GLMMGGMMGGMMLG.',
        '..GGMMGMMGMMGG..',
        '....GGGMMGGG....',
        '..GGMMMMMMMMGG..',
      ] },
      closed: { n: 168, rows: [
        '.DD.DDDDDDDD.DD.',
        'DRRDRRRRRRRRDRRD',
        'DRDFFFFFFFFFFDRD',
        'DRDFDFFFFFFDFDRD',
        '.DDFFDFFFFDFFDD.',
        'DRDFFDDFFDDFFDRD',
        'DRDFDFFFFFFDFDRD',
        '.DRDFDDDDDDFDRD.',
        '..GGGGGGGGGGGG..',
        '......GMMG......',
        '......GMMG......',
        '.GGG..GMMG..GGG.',
        'GLLMGGGMMGGGMLLG',
        '.GGMMMGMMGMMMGG.',
        '....GGGMMGGG....',
        '..GGMMMMMMMMGG..',
      ] },
      stomped: { n: 170, rows: [
        '................',
        '................',
        '................',
        '.DD.DDDDDDDD.DD.',
        'DRDFDFDFFDFDFDRD',
        'DRDFFDFFFFDFFDRD',
        'DRDFDFDFFDFDFDRD',
        '.DDDDDDDDDDDDDD.',
        '..GGGGGGGGGGGG..',
        '.GG...GMMG...GG.',
        'GLLG..GMMG..GLLG',
        'GLLMGGGMMGGGMLLG',
        '.GGGMMGMMGMMGGG.',
        '....GGGMMGGG....',
        '..GGMMMMMMMMGG..',
        '................',
      ] },
    },
  },
  // A slow, sulky turtle: brown shell (palette 4) on a green body (palette 6).
  // Its head stays below row 7 so it is all one green; only the dark top
  // edge of the head sits in the shell's quarter.
  turtle: {
    sheet: 6, pals: [[4, 4], [6, 6]], key: { T: 1, B: 2, K: 3, G: 1, M: 2, L: 3 },
    frames: {
      walk1: { n: 172, rows: [
        '................',
        '................',
        '..KKKKKK........',
        '.KBBTTBBK.......',
        'KBTBBBBTBK......',
        'KBTBBBBTBK......',
        'KTTTTTTTTTK.....',
        'KBBTBBBTBBK.KKK.',
        'GLLLLLLLLLGGLLLG',
        '.GMMMMMMMMGGLLLG',
        '..GLLG.GLLGLGLLG',
        '..GLLG.GLLGLGGLG',
        '.GLLG..GLLGLLLGG',
        '.GGG...GGGGGGGG.',
        '................',
        '................',
      ] },
      walk2: { n: 174, rows: [
        '................',
        '................',
        '................',
        '..KKKKKK........',
        '.KBBTTBBK.......',
        'KBTBBBBTBK......',
        'KBTBBBBTBK......',
        'KTTTTTTTTTK.KKK.',
        'GLLLLLLLLLGGLLLG',
        '.GMMMMMMMMGGLLLG',
        '...GLLGGLLGLGLLG',
        '...GLLGGLLGLGGLG',
        '...GLLGGLLGLLLGG',
        '...GGGGGGGGGGGG.',
        '................',
        '................',
      ] },
      stomped: { n: 192, rows: [
        '................',
        '................',
        '................',
        '................',
        '................',
        '..KKKKKK........',
        '.KBBTTBBK.......',
        'KTTTTTTTTTK.KKK.',
        'GLLLLLLLLLGGLLLG',
        'GMMMMMMMMMGGLGLG',
        '.GLLGGLLGGLLGLLG',
        '.GGGGGGGGGGGLGLG',
        '..........GGGGG.',
        '................',
        '................',
        '................',
      ] },
    },
  },

  // ---- DESERT ----------------------------------------------------------
  // A bouncy round cactus with stubby arms. It shares palette 6 with the
  // desert's big cacti, but the dark outline and angry face set it apart.
  cactus: {
    sheet: 2, pals: [[6, 6], [6, 6]], key: { L: 1, M: 2, G: 3 },
    frames: {
      stand: { n: 160, rows: [
        '......GGGG......',
        '.....GLMMMG.....',
        '....GLMMLMMG....',
        '...GLMMMMMMMG...',
        '...GMMMMMMMMG...',
        '.G.GMGMMMMGMG.G.',
        'GLGGMGGMMGGMGGLG',
        'GLMGMGGMMGGMGMMG',
        'GMMGMMMMMMMMGMMG',
        '.GMMMMMGGMMMMMG.',
        '..GGMLMMMMMMGG..',
        '...GMMMMLMMMG...',
        '...GMLMMMMMMG...',
        '...GMMMMMLMMG...',
        '....GMMMMMMG....',
        '.....GGGGGG.....',
      ] },
      squash: { n: 162, rows: [
        '................',
        '................',
        '................',
        '................',
        '.....GGGGGG.....',
        '...GGLMMLMMGG...',
        '..GLMMMMMMMMMG..',
        '.GMMGMMMMMGMMMG.',
        'G.GMGGMMMMGGMG.G',
        'GLGMGGMMMMGGMGLG',
        'GMGMMMMGGMMMMGMG',
        '.GMMMMMMMMMMMMG.',
        '.GMLMMMLMMMMLMG.',
        '.GMMMMMMMMLMMMG.',
        '..GMMMMMMMMMMG..',
        '...GGGGGGGGGG...',
      ] },
      stretch: { n: 164, rows: [
        '.......GG.......',
        '......GLMG......',
        '.....GLMLMG.....',
        '..G..GMMMMG..G..',
        '.GLG.GMMMMG.GLG.',
        '.GMG.GGMMGG.GMG.',
        '.GMGGGGMMGGGGMG.',
        '..GMMGGMMGGMMG..',
        '...GMMMMMMMMG...',
        '....GMMGGMMG....',
        '....GMLMMMMG....',
        '....GMMMMLMG....',
        '....GMLMMMMG....',
        '....GMMMMMMG....',
        '.....GMMMMG.....',
        '......GGGG......',
      ] },
      stomped: { n: 166, rows: [
        '................',
        '................',
        '................',
        '................',
        '................',
        '................',
        '................',
        '................',
        '.....GGGGGG.....',
        '...GGMMLMMMGG...',
        '.GGMGMGMMGMGMGG.',
        'GLGMMGMMMMGMMGLG',
        'GMGMGMGMMGMGMGMG',
        '.GMMMMMGGMMMMMG.',
        '.GMLMMMMMMMLMMG.',
        '..GGGGGGGGGGGG..',
      ] },
    },
  },
  // A red scorpion with a gold belly, a curly tail over its back and one
  // pincer raised to shake at Mr. Hat.
  scorpion: {
    sheet: 2, pals: [[7, 7], [7, 7]], key: { A: 1, R: 2, K: 3 },
    frames: {
      walk1: { n: 168, rows: [
        '...KKKK.........',
        '..KRRAAK....KKK.',
        '.KRKKKRAK..KRAAK',
        '.KRK..KAK..KRKKK',
        'KRRK...K...KRAAK',
        'KRRK........KRK.',
        '.KRRK..KKKKKKRK.',
        '.KRRKKKRRRRRRRK.',
        '..KRRRRRRRKRRRK.',
        '..KRRRRRRRAKRRK.',
        '.KRRRRRRRRKKRRK.',
        '.KRAAAAAAAAARKK.',
        '..KKKKKKKKKKKK..',
        '..KRK.KRK.KRK...',
        '.KRK.KRK.KRK....',
        '.KK..KK..KK.....',
      ] },
      walk2: { n: 170, rows: [
        '................',
        '...KKKK.........',
        '..KRRAAK...KKK..',
        '.KRKKKRAK.KRAAK.',
        '.KRK..KAK.KRKKK.',
        'KRRK...K..KRAAK.',
        'KRRK.....KKKRK..',
        '.KRRKKKKKRRRRRK.',
        '..KRRRRRRRKRRRK.',
        '..KRRRRRRRAKRRK.',
        '.KRRRRRRRRKKRRK.',
        '.KRAAAAAAAAARKK.',
        '..KKKKKKKKKKKK..',
        '...KRKKRKKRK....',
        '...KRKKRKKRK....',
        '...KK.KK.KK.....',
      ] },
      stomped: { n: 172, rows: [
        '................',
        '................',
        '................',
        '................',
        '................',
        '................',
        '................',
        '............KK..',
        '.KKKK......KRAK.',
        'KRRAAK..KKKKRKK.',
        'KRKKRKKKRRRRRRK.',
        '.K..KRRRRRKRKRK.',
        '.KKKKRRRRRRKRRK.',
        'KRAAAAAAAAAAAKK.',
        '.KKKKKKKKKKKKK..',
        '................',
      ] },
    },
  },
  // A fuzzy red spider with a big skin-coloured face, dangling on its thread.
  // It faces you, so the game never needs to flip it. Rows 0-1 are the end
  // of its thread; the game draws the rest of the thread above it.
  spider: {
    sheet: 2, pals: [[5, 5], [5, 5]], key: { D: 1, R: 2, F: 3 },
    frames: {
      legsUp: { n: 174, rows: [
        '.......DD.......',
        '.......DD.......',
        '.....DDDDDD.....',
        '...DDRRRRRRDD...',
        'D.DRRRRRRRRRRD.D',
        '.DRRRRRRRRRRRRD.',
        'DDRFFFFRRFFFFRDD',
        '.DRFDFFRRFFDFRD.',
        'DDRFDDFRRFDDFRDD',
        'D.DRFFFFFFFFRD.D',
        '.D.DRFDDDDFRD.D.',
        '.D..DDFDDFDD..D.',
        'D..D.DD..DD.D..D',
        '...D........D...',
        '..D..........D..',
        '................',
      ] },
      legsDown: { n: 192, rows: [
        '.......DD.......',
        '.......DD.......',
        '.......DD.......',
        '.....DDDDDD.....',
        '...DDRRRRRRDD...',
        '..DRRRRRRRRRRD..',
        '.DRRRRRRRRRRRRD.',
        'DDRFFFFRRFFFFRDD',
        '.DRFDFFRRFFDFRD.',
        'DDRFDDFRRFDDFRDD',
        '..DRFFFFFFFFRD..',
        '.DDDRFDDDDFRDDD.',
        'D..DDDFDDFDDD..D',
        '...D.D....D.D...',
        '..D..D....D..D..',
        '................',
      ] },
      stomped: { n: 194, rows: [
        '.......DD.......',
        '.......DD.......',
        '.......DD.......',
        '.......DD.......',
        '.......DD.......',
        '.....DDDDDD.....',
        '..DDDRRRRRRDDD..',
        '.D.DRRRRRRRRD.D.',
        'D.DRFDFRRFDFRD.D',
        '..DRFFDRRDFFRD..',
        '.DDRFDFRRFDFRDD.',
        'D..DRFFFFFFRD..D',
        '...DDRFDDFRDD...',
        '..D..DDDDDD..D..',
        '.D............D.',
        '................',
      ] },
    },
  },

  // ---- ICE -------------------------------------------------------------
  // A pink scoop of trouble on a waffle cone: scoop palette 6, cone palette 7.
  // The scoop squashes wide when it lands and stretches tall as it springs.
  icecream: {
    sheet: 1, pals: [[6, 6], [7, 7]], key: { W: 1, P: 2, D: 3, T: 1, R: 2 },
    frames: {
      stand: { n: 160, rows: [
        '......DDDD......',
        '....DDWWPPDD....',
        '...DWWPPPPPPD...',
        '..DWPPPPPPPPPD..',
        '..DPPDPPPPDPPD..',
        '.DPPPWDPPWDPPPD.',
        '.DPPPDDPPDDPPPD.',
        'DPDPPPPDDPPPPDPD',
        'DDTRTTRTTRTTRTDD',
        '.DTTRTTRTTRTTRD.',
        '..DTTRTTRTTRTD..',
        '..DRTTRTTRTTRD..',
        '...DTTRTTRTTD...',
        '....DRTTRTTD....',
        '.....DTTRTD.....',
        '......DDDD......',
      ] },
      squash: { n: 162, rows: [
        '................',
        '................',
        '................',
        '.....DDDDDD.....',
        '...DDWWPPPPDD...',
        '.DDWWPPPPPPPPDD.',
        'DPPPPDPPPPDPPPPD',
        'DPPPPDDPPDDPPPPD',
        'DDTRTTRTTRTTRTDD',
        '.DTTRTTRTTRTTRD.',
        '..DTTRTTRTTRTD..',
        '..DRTTRTTRTTRD..',
        '...DTTRTTRTTD...',
        '....DRTTRTTD....',
        '.....DTTRTD.....',
        '......DDDD......',
      ] },
      stretch: { n: 164, rows: [
        '......DDDD......',
        '.....DWWPPD.....',
        '....DWPPPPPD....',
        '....DPPPPPPD....',
        '...DPDPPPPDPD...',
        '...DPWDPPWDPD...',
        '...DPDDPPDDPD...',
        '...DPPPDDPPPD...',
        '...DDTRTTRTDD...',
        '....DTRTTRTD....',
        '....DRTTRTTD....',
        '....DTTRTTRD....',
        '.....DTRTTD.....',
        '.....DRTTRD.....',
        '......DTRD......',
        '.......DD.......',
      ] },
      stomped: { n: 166, rows: [
        '................',
        '................',
        '................',
        '................',
        '................',
        '................',
        '...DDDDDDDDDD...',
        '.DDWWPPPPPPPPDD.',
        'DPPDPDPPPPDPDPPD',
        'DDTRDTRTTRDTRTDD',
        '.DTTRTTRTTRTTRD.',
        '..DTTRTTRTTRTD..',
        '...DRTTRTTRTD...',
        '....DTTRTTRD....',
        '.....DDDDDD.....',
        '................',
      ] },
    },
  },
  // A chubby polar bear cub with round ears and a frown, all in palette 0.
  bear: {
    sheet: 1, pals: [[0, 0], [0, 0]], key: { W: 1, B: 2, N: 3 },
    frames: {
      walk1: { n: 168, rows: [
        '.......NNN..NNN.',
        '......NWBWNNWBWN',
        '......NWWWWWWWWN',
        '.....NWWWWWWWWWN',
        '.....NWWNWWWNWWN',
        '..NNNNWWNNWNNWWN',
        '.NWWWWWWWWWBBNNN',
        'NWWWWWWWWWBBBNBN',
        'NWWWWWWWWWNBBBN.',
        'NWWWWWWWWWWNNN..',
        'NWWWWWWWWWWWWN..',
        'NBWWWWWWWWWWBN..',
        '.NBBBBBBBBBBBN..',
        '.NWWN.NNN.NWWN..',
        'NWWN.......NWWN.',
        'NNNN.......NNNN.',
      ] },
      walk2: { n: 170, rows: [
        '................',
        '.......NNN..NNN.',
        '......NWBWNNWBWN',
        '......NWWWWWWWWN',
        '.....NWWWWWWWWWN',
        '..NNNNWWNWWWNWWN',
        '.NWWWNWWNNWNNWWN',
        'NWWWWWWWWWWBBNNN',
        'NWWWWWWWWWBBBNBN',
        'NWWWWWWWWWNBBBN.',
        'NBWWWWWWWWWNNN..',
        'NBBWWWWWWWWWBN..',
        '.NBBBBBBBBBBBN..',
        '..NWWNNNNNWWN...',
        '..NWWN...NWWN...',
        '..NNNN...NNNN...',
      ] },
      stomped: { n: 172, rows: [
        '................',
        '................',
        '................',
        '................',
        '................',
        '................',
        '.......NNN..NNN.',
        '......NWBWNNWBWN',
        '..NNNNWWWWWWWWWN',
        '.NWWWNWNWNWNWNWN',
        'NWWWWWWWNWWWNWWN',
        'NWWWWWWNWNWNWNBN',
        'NWWWWWWWWWWBBBNN',
        'NBBWWWWWWWWWBBN.',
        '.NBBBBBBBBBBBBN.',
        '..NNNNNNNNNNNN..',
      ] },
    },
  },
  // A sliding snowman in a top hat and pink scarf. His head (hat, face and
  // scarf) is palette 6 and his round body palette 0: both white with a dark
  // outline, so he looks like one piece. The scarf's end flaps behind him.
  snowman: {
    sheet: 1, pals: [[6, 6], [0, 0]], key: { W: 1, P: 2, D: 3, B: 2, N: 3 },
    frames: {
      slide1: { n: 174, rows: [
        '.....DDDDDD.....',
        '.....DPPPPD.....',
        '...DDDDDDDDDD...',
        '...DWWWWWWWWD...',
        '..DWWDWWWWDWWD..',
        '..DWWDDWWDDWWD..',
        'D.DWPWWDDWWPWD..',
        'DPDPPPPPPPPPPD..',
        '.NNWWWWWWWWWWBN.',
        '.NWWWWWWWWWWWBN.',
        'NWWWWWWNWWWWWWBN',
        'NWWWWWWWWWWWWWBN',
        'NWWWWWWNWWWWWWBN',
        'NBWWWWWWWWWWWBBN',
        '.NBBWWWWWWWWBBN.',
        '..NNNNNNNNNNNN..',
      ] },
      slide2: { n: 192, rows: [
        '................',
        '......DDDDDD....',
        '......DPPPPD....',
        '....DDDDDDDDDD..',
        '....DWWWWWWWWD..',
        '...DWWDWWWWDWWD.',
        '...DWWDDWWDDWWD.',
        'DDPDPPPPPPPPPPD.',
        '.NNWWWDWWWWWWBN.',
        '.NWWWWWWWWWWWBN.',
        'NWWWWWWNWWWWWWBN',
        'NWWWWWWWWWWWWWBN',
        'NWWWWWWNWWWWWWBN',
        'NBWWWWWWWWWWWBBN',
        '.NBBWWWWWWWWBBN.',
        '..NNNNNNNNNNNN..',
      ] },
      stomped: { n: 194, rows: [
        '................',
        '................',
        '................',
        '................',
        '................',
        '.....DDDDDD.....',
        '..DDDDDDDDDDDD..',
        '..DWDWDWWDWDWD..',
        '.NWWNWNPPNWNWBN.',
        'NWWWWWWWWWWWWWBN',
        'NWWWWWWNWWWWWWBN',
        'NWWWWWWWWWWWWWBN',
        'NBWWWWWNWWWWWBBN',
        '.NBBWWWWWWWWBBN.',
        '..NNNNNNNNNNNN..',
        '................',
      ] },
    },
  },
};

// The table the game reads: how big each creature is, which sprite number
// starts each of its frames, and which sheets carry its pictures.
export const CREATURES_A = {
  dog:      { w: 2, h: 2, frames: { move: [160, 162], stomped: 164 }, sheets: [6] },
  flower:   { w: 2, h: 2, frames: { move: [166, 168], stomped: 170 }, sheets: [6] },
  turtle:   { w: 2, h: 2, frames: { move: [172, 174], stomped: 192 }, sheets: [6] },
  cactus:   { w: 2, h: 2, frames: { stand: 160, squash: 162, stretch: 164, stomped: 166 }, sheets: [2] },
  scorpion: { w: 2, h: 2, frames: { move: [168, 170], stomped: 172 }, sheets: [2] },
  spider:   { w: 2, h: 2, frames: { move: [174, 192], stomped: 194 }, sheets: [2] },
  icecream: { w: 2, h: 2, frames: { stand: 160, squash: 162, stretch: 164, stomped: 166 }, sheets: [1] },
  bear:     { w: 2, h: 2, frames: { move: [168, 170], stomped: 172 }, sheets: [1] },
  snowman:  { w: 2, h: 2, frames: { move: [174, 192], stomped: 194 }, sheets: [1] },
};

// The sprites creatures may use. 204-207 and 220-223 sit inside this block
// but hold Mr. Hat's pictures, so they are left out.
const OWNED = [[160, 204], [208, 220]];
export const CREATURE_SHEETS = [6, 2, 1];

// Draw one 16x16 frame: row y, column x lands in sprite n + (y/8)*16 + (x/8).
function paintFrame(sheet, n, rows, pals, key) {
  if (rows.length !== 16 || rows.some((r) => r.length !== 16)) throw new Error(`Creature frame ${n} must be 16 rows of 16 letters.`);
  rows.forEach((row, y) => [...row].forEach((ch, x) => {
    const sprite = n + (y >> 3) * 16 + (x >> 3);
    if (ch !== '.' && !(ch in key)) throw new Error(`Creature frame ${n}: unknown letter "${ch}".`);
    sheet.sprites[sprite * 64 + (y & 7) * 8 + (x & 7)] = key[ch] ?? 0;
    sheet.spritePal[sprite] = pals[y >> 3][x >> 3];
  }));
}

/** Paint the forest, desert and ice creatures onto sheets 6, 2 and 1. */
export function paintCreaturesA(cart) {
  for (const n of CREATURE_SHEETS) {
    // Clear the sprites these creatures use first: the sheets come from Coin Hop,
    // and its own creatures sit there, so no stray pixels of theirs are left behind.
    // Flags stay 0: creatures are pictures, not map tiles.
    const sheet = useSheet(cart, n);
    for (const [from, to] of OWNED) {
      sheet.sprites.fill(0, from * 64, to * 64);
      sheet.spritePal.fill(0, from, to);
      sheet.flags.fill(0, from, to);
    }
  }
  for (const { sheet, pals, key, frames } of Object.values(ART)) {
    for (const { n, rows } of Object.values(frames)) paintFrame(useSheet(cart, sheet), n, rows, pals, key);
  }
}
