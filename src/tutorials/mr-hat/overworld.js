// =====================================================================
//  mr-hat/overworld.js: the world map of "Mr. Hat's Great Adventure"
// ---------------------------------------------------------------------
//  Between levels Mr. Hat walks along a golden road that winds through
//  six lands, one for each world: LEAFY WOODS, SUNNY SANDS, FROSTY PEAKS,
//  DEEP CAVES, BIG CITY and the CLOUD KINGDOM. Each land has five level spots
//  on the road, and its last one has a landmark beside it (a lookout
//  tower, a pyramid, an igloo, a cave mouth, a clock tower and, at the
//  very end, a golden temple on a cloud).
//
//  The map lives in rows 18-35 of the MAP (one screen tall), and the
//  camera scrolls sideways along it. The spots themselves are sprites
//  that the game draws on top, so they can change when a level is beaten.
//
//  ---- Colors: four palettes doing the work of six lands ----
//  A tile can only use the 3 colors of one palette, and there are only 8
//  palettes. So the lands share them, and the game repaints palettes
//  0, 4, 6 and 7 with setpal() when the map shows:
//    palette 0  woods:      G green, D dark green, B dark brown (trees, tower)
//    palette 4  desert:     S pale sand, T tan, C cactus green
//    palette 6  snow & sky: W white, P pale blue, U blue
//                           (snow, frosty pines and the igloo, and also the
//                           clouds: white with a blue belly is both!)
//    palette 7  stone:      R grey, K dark, Y gold
//                           (the dark cave floor, rocks and gold crystals,
//                           and the city's buildings with lit windows)
//    palette 1  (as it is)  w white, l light grey, m grey: city pavement
//    palette 3  (as it is)  y pale yellow, o gold, r rust: the road and the temple
//  The background color (cls) is sky blue, so the sky land needs no
//  tiles at all: anything see-through shows sky.
//
//  ---- Tiles (sprite numbers on sheet 0; map letter in brackets) ----
//    164 [-] road, left-right      180 [|] road, up-down
//    165 [1] road, down+right      181 [2] road, down+left
//    166 [3] road, up+right        182 [4] road, up+left
//    167 168 / 183 184 [Tt/Yy] a round tree, 2x2
//    169 / 185 [F/f] the woods' lookout tower, 1x2
//    170 171 / 186 187 [Pp/Bb] a pyramid, 2x2
//    172 / 188 [K/k] a cactus, 1x2
//    173 [g] grass   189 [s] sand   174 [~] sand ripples   190 [n] a dune
//    175 [w] snow    191 [,] a snow drift
//    196 / 212 [I/i] a snowy pine, 1x2
//    197 198 / 213 214 [Mm/Ee] the cave mouth, 2x2
//    199 [L] the clock tower's spire   215 [l] the clock face
//    200 201 / 216 217 [{}/[]] the golden sky temple, 2x2
//    202 [O] 218 [o] an igloo (left half, right half)
//    203 [x] cave floor   219 [R] a boulder   224 [*] gold crystals
//    240 [=] pavement   225 [^] a roof   241 [H] 226 [h] two building floors
//    242 [(] 227 [)] a cloud (left half, right half)
//    243 SPOT_OPEN   228 SPOT_DONE   244 SPOT_LOCKED (sprites, not map tiles)
// =====================================================================

// The colors of the palettes the game repaints (master colors, slots 1-3)
export const OVERWORLD_PALS = {
  0: [16, 15, 26], // woods: green, dark green, dark brown
  4: [13, 28, 15], // desert: pale sand, tan, cactus green
  6: [5, 21, 19],  // snow and sky: white, pale blue, blue
  7: [3, 1, 12],   // stone: grey, dark, gold
};
export const OVERWORLD_BG = 20; // sky blue, shown wherever a tile is see-through

// Letters in the tile pictures: the palette slot each one uses ('.' = see-through).
export const OVERWORLD_LETTERS = {
  '.': 0,
  G: 1, D: 2, B: 3, // palette 0
  S: 1, T: 2, C: 3, // palette 4
  W: 1, P: 2, U: 3, // palette 6
  R: 1, K: 2, Y: 3, // palette 7
  w: 1, l: 2, m: 3, // palette 1
  y: 1, o: 2, r: 3, // palette 3
};
// Which letters belong to which palette, so a typo can't sneak in a wrong color.
const PAL_LETTERS = { 0: 'GDB', 4: 'STC', 6: 'WPU', 7: 'RKY', 1: 'wlm', 3: 'yor' };

export const SPOT_OPEN = 243;   // a level you can play now
export const SPOT_DONE = 228;   // a level you've beaten
export const SPOT_LOCKED = 244; // a level further along the road
export const PATH_TILES = [164, 165, 166, 180, 181, 182];
export const WORLD_NAMES = ['LEAFY WOODS', 'SUNNY SANDS', 'FROSTY PEAKS', 'DEEP CAVES', 'BIG CITY', 'CLOUD KINGDOM'];

// Pictures bigger than one tile are drawn whole here, then cut into 8x8 tiles.
// at: the sprite numbers of the pieces, row by row.
const BIG = [
  { at: [[167, 168], [183, 184]], pal: 0, rows: [ // a round tree
    'GGGGGBBBBBBGGGGG',
    'GGGBBGGGDDDBBGGG',
    'GGBGGGDDDDDDDBGG',
    'GBGGDDDDDDDDDDBG',
    'GBGDDDDDDDDDDDBG',
    'BDGDDDDDDDDDDDDB',
    'BDDDDDDDDDDDDDDB',
    'BDDDDDDDDDDDDBDB',
    'BDDDDDDDDDDDBDDB',
    'GBDDDDDDDDBDDBBG',
    'GBBDDDDDDDDDBBGG',
    'GGGBBBDDDBBBBGGG',
    'GGGGGGBBBBGGGGGG',
    'GGGGGGBBBBGGGGGG',
    'GGGGDDBBBBBDGGGG',
    'GGGGGDDDDDDGGGGG',
  ] },
  { at: [[169], [185]], pal: 0, rows: [ // the lookout tower, with a pennant
    'GGGBDDDG',
    'GGGBDDGG',
    'GGGBDGGG',
    'GBBBBBBG',
    'BBDDDDBB',
    'GBDBBDBG',
    'GBBBBBBG',
    'GGBGGBGG',
    'GGBGGBGG',
    'GGBBBBGG',
    'GGBGGBGG',
    'GGBBBBGG',
    'GGBGGBGG',
    'GBBGGBBG',
    'GDDDDDDG',
    'GGGGGGGG',
  ] },
  { at: [[170, 171], [186, 187]], pal: 4, rows: [ // a pyramid: sunny left face, shady right face
    'SSSSSSSSSSSSSSSS',
    'SSSSSSSTTSSSSSSS',
    'SSSSSSTSTTSSSSSS',
    'SSSSSSTSTTSSSSSS',
    'SSSSSTSSTTTSSSSS',
    'SSSSSTTTTTTSSSSS',
    'SSSSTSSSTTTTSSSS',
    'SSSTSSSSTTTTTSSS',
    'SSSTSSSSTTTTTSSS',
    'SSTTTTTTTTTTTTSS',
    'STSSSSSSTTTTTTTS',
    'STSSSSSSTTTTTTTS',
    'TSSSSSSSTTTTTTTT',
    'TTTTTTTTTTTTTTTT',
    'SSSSSSSSSTTTTTTT',
    'SSSSSSSSSSSSSSSS',
  ] },
  { at: [[172], [188]], pal: 4, rows: [ // a cactus
    'SSSCCSSS',
    'SSCCCCSS',
    'SSCCCCSS',
    'CSCCCCSS',
    'CSCCCCSC',
    'CCCCCCSC',
    'SCCCCCCC',
    'SSCCCCSS',
    'SSCCCCSS',
    'SSCCCCSS',
    'SSCCCCSS',
    'SSCCCCSS',
    'STCCCCTS',
    'SSTTTTSS',
    'SSSSSSSS',
    'SSSSSSSS',
  ] },
  { at: [[196], [212]], pal: 6, rows: [ // a snowy pine
    'WWWUWWWW',
    'WWUPUWWW',
    'WUPUUUWW',
    'WWWUUWWW',
    'WWUPUUWW',
    'WUPUUUUW',
    'UPPUUUUU',
    'WWWUUUWW',
    'WWUPUUUW',
    'WUPUUUUU',
    'UPUUUUUU',
    'WWWPPWWW',
    'WWWPPWWW',
    'WWPPPPWW',
    'WWWWWWWW',
    'WWWWWWWW',
  ] },
  { at: [[202, 218]], pal: 6, rows: [ // an igloo
    'WWWWWWWWWWWWWWWW',
    'WWWWWUUUUUUWWWWW',
    'WWWUUWWPWWWUUWWW',
    'WWUWPPPPPPPWPUWW',
    'WUWWWPWWWPWWWPUW',
    'WUPPPPUUUPPPPPUW',
    'UWWWPUUUUUWWPWWU',
    'UPPPPUUUUUPPPPPU',
  ] },
  { at: [[197, 198], [213, 214]], pal: 7, rows: [ // the cave mouth: a rocky hill, two torches, and eyes in the dark
    'KKKKKRRRRRRKKKKK',
    'KKKRRRRRKRRRRKKK',
    'KKRRRKRRRRRRRRKK',
    'KRRRRRRRRRRKRRRK',
    'KRRKRRKKKKRRRRRK',
    'RRRRRKKKKKKRRKRR',
    'RRRRKKKKKKKKRRRR',
    'RKRRKKKKKKKKRRKR',
    'RYRKKKKKKKKKKRYR',
    'RRRKKKKKKKKKKRRR',
    'RKRKKKYKKYKKKRKR',
    'RRRKKKKKKKKKKRRR',
    'RRKKKKKKKKKKKKRR',
    'RRKKKKKKKKKKKKRK',
    'KRKKKKKKKKKKKKRK',
    'KKKKKKKKKKKKKKKK',
  ] },
  { at: [[200, 201], [216, 217]], pal: 3, rows: [ // the golden sky temple
    '.......rr.......',
    '......ryor......',
    '.....ryyoor.....',
    '....ryyyooor....',
    '...ryyyyoooor...',
    '..rrrrrrrrrrrr..',
    '..ryyyyyyyyyor..',
    '..rrrrrrrrrrrr..',
    '..yo.yo..yo.yo..',
    '..yo.yo..yo.yo..',
    '..yo.yo..yo.yo..',
    '..yo.yo..yo.yo..',
    '.rrrrrrrrrrrrrr.',
    '.yyyyyyyyyyyyyy.',
    'rrrrrrrrrrrrrrrr',
    'oooooooooooooooo',
  ] },
  { at: [[242, 227]], pal: 6, rows: [ // a cloud
    '................',
    '...WWW..........',
    '..WWWWW.WWW.....',
    '.WWWWWWWWWWWW...',
    'WWWWWWWWWWWWWWW.',
    'WWWWWWWWWWWWWWWW',
    'PWWWWWWWWWWWWWWP',
    '.PPPPPPPPPPPPPP.',
  ] },
];

// One-tile pictures.
export const OVERWORLD_TILES = {
  // ---- the road (palette 3). Each piece has a rust edge on its open sides
  //      and a pale stripe on its top or left, so turns join up neatly. ----
  164: { pal: 3, rows: ['rrrrrrrr', 'yyyyyyyy', 'oooooooo', 'oooooroo', 'oooooooo', 'oooooooo', 'oooooooo', 'rrrrrrrr'] },
  180: { pal: 3, rows: ['ryooooor', 'ryooooor', 'ryooooor', 'ryoooror', 'ryooooor', 'ryooooor', 'ryooooor', 'ryooooor'] },
  165: { pal: 3, rows: ['rrrrrrrr', 'ryyyyyyy', 'ryoooooo', 'ryoooooo', 'ryoooooo', 'ryoooooo', 'ryoooooo', 'ryooooor'] },
  181: { pal: 3, rows: ['rrrrrrrr', 'yyyyyyyr', 'oyooooor', 'oyooooor', 'oyooooor', 'oyooooor', 'oyooooor', 'ryooooor'] },
  166: { pal: 3, rows: ['ryooooor', 'ryyyyyyy', 'ryoooooo', 'ryoooooo', 'ryoooooo', 'ryoooooo', 'ryoooooo', 'rrrrrrrr'] },
  182: { pal: 3, rows: ['ryooooor', 'yyyyyyyr', 'oyooooor', 'oyooooor', 'oyooooor', 'oyooooor', 'oyooooor', 'rrrrrrrr'] },

  // ---- ground and small things ----
  173: { pal: 0, rows: ['GGGGGGGG', 'GGGGGGGG', 'GGGGGGDG', 'GGGGGGGG', 'GGGGGGGG', 'GDGGGGGG', 'GGGGGGGG', 'GGGGGGGG'] }, // grass
  189: { pal: 4, rows: ['SSSSSSSS', 'SSSSSSSS', 'SSSSSSTS', 'SSSSSSSS', 'SSSSSSSS', 'STSSSSSS', 'SSSSSSSS', 'SSSSSSSS'] }, // sand
  174: { pal: 4, rows: ['SSSSSSSS', 'SSSSSSSS', 'SSSSSSSS', 'STTSSSSS', 'SSSTTTSS', 'SSSSSSTS', 'SSSSSSSS', 'SSSSSSSS'] }, // sand ripples
  190: { pal: 4, rows: ['SSSSSSSS', 'SSSSSSSS', 'SSSSSTSS', 'SSSSTTTS', 'SSSTSTTT', 'SSTSSTTT', 'TTSSSSTT', 'SSSSSSSS'] }, // a dune
  175: { pal: 6, rows: ['WWWWWWWW', 'WWWWWWWW', 'WWWWWWPW', 'WWWWWWWW', 'WWWWWWWW', 'WPWWWWWW', 'WWWWWWWW', 'WWWWWWWW'] }, // snow
  191: { pal: 6, rows: ['WWWWWWWW', 'WWWWWWWW', 'WWWWWWWW', 'WWWPPPWW', 'WWPWWWPP', 'PPWWWWWW', 'WWWWWWWW', 'WWWWWWWW'] }, // a snow drift
  203: { pal: 7, rows: ['KKKKKKKK', 'KKKKKKKK', 'KKKKKRKK', 'KKKKKKKK', 'KKKKKKKK', 'KRKKKKKK', 'KKKKKKKK', 'KKKKKKKK'] }, // cave floor
  219: { pal: 7, rows: ['KKKKKKKK', 'KKRRRKKK', 'KRRRRRKK', 'RRRRRRRK', 'RRRRRKRK', 'RRRRKRKK', 'KRKRKKKK', 'KKKKKKKK'] }, // a boulder
  224: { pal: 7, rows: ['KKKKKKKK', 'KKKKYKKK', 'KKKYYKKK', 'KYKYYKKK', 'KYYYYKYK', 'KYYYYYYK', 'KRRRRRRK', 'KKKKKKKK'] }, // gold crystals
  240: { pal: 1, rows: ['llllllll', 'llllllll', 'lllllwml', 'llllllll', 'llllllll', 'lwmlllll', 'llllllll', 'llllllll'] }, // pavement
  225: { pal: 7, rows: ['KKKKKKKK', 'KRRRRRRK', 'KKKKKKKK', 'KRRRRRRK', 'KYYRYYRK', 'KYYRYYRK', 'KRRRRRRK', 'KRRRRRRK'] }, // a roof
  241: { pal: 7, rows: ['KRRRRRRK', 'KYYRKKRK', 'KYYRKKRK', 'KRRRRRRK', 'KKKRYYRK', 'KKKRYYRK', 'KRRRRRRK', 'KRRRRRRK'] }, // a floor of a building
  226: { pal: 7, rows: ['KRRRRRRK', 'KKKRYYRK', 'KKKRYYRK', 'KRRRRRRK', 'KYYRYYRK', 'KYYRYYRK', 'KRRRRRRK', 'KRRRRRRK'] }, // another floor
  199: { pal: 1, rows: ['lllwllll', 'lllwmlll', 'llwwmmll', 'llwwmmll', 'lwwwmmml', 'lwwwmmml', 'wwwwmmmm', 'mmmmmmmm'] }, // the clock tower's spire
  215: { pal: 7, rows: ['KKKKKKKK', 'KRYYYYRK', 'KYYKYYYK', 'KYYKYYYK', 'KYYKKKYK', 'KYYYYYYK', 'KRYYYYRK', 'KRRRRRRK'] }, // the clock face

  // ---- the level spots (sprites the game draws over the road) ----
  243: { pal: 6, rows: ['..UUUU..', '.UPPPPU.', 'UPWWPPPU', 'UPWPPPPU', 'UPPPPPPU', 'UPPPPPPU', '.UPPPPU.', '..UUUU..'] }, // open: a bright blue stone
  228: { pal: 7, rows: ['...KK...', '..KYYK..', 'KKKYYKKK', 'KYYYYYRK', '.KYYYRK.', '.KYRKYK.', 'KYRK.KRK', 'KKK...KK'] }, // beaten: a gold star
  244: { pal: 7, rows: ['..KKKK..', '.KRRRRK.', 'KRRRRRRK', 'KRRKKRRK', 'KRRKKRRK', 'KRRRRRRK', '.KRRRRK.', '..KKKK..'] }, // locked: a grey stud
};

// Cut the big pictures into tiles and add them to the table.
for (const { at, pal, rows } of BIG) {
  at.forEach((line, ty) => line.forEach((n, tx) => {
    OVERWORLD_TILES[n] = { pal, rows: rows.slice(ty * 8, ty * 8 + 8).map((r) => r.slice(tx * 8, tx * 8 + 8)) };
  }));
}

// Map letters: which tile each character in OVERWORLD_ROWS stands for.
export const OVERWORLD_LEGEND = {
  '.': 0,
  '-': 164, '|': 180, 1: 165, 2: 181, 3: 166, 4: 182,
  g: 173, T: 167, t: 168, Y: 183, y: 184, F: 169, f: 185,
  s: 189, '~': 174, n: 190, K: 172, k: 188, P: 170, p: 171, B: 186, b: 187,
  w: 175, ',': 191, I: 196, i: 212, O: 202, o: 218,
  x: 203, R: 219, '*': 224, M: 197, m: 198, E: 213, e: 214,
  '=': 240, '^': 225, H: 241, h: 226, L: 199, l: 215,
  '(': 242, ')': 227, '{': 200, '}': 201, '[': 216, ']': 217,
};

// ---- The map: rows 18-35 of the MAP, 124 tiles wide ----
// Every road piece joins the one before it, so Mr. Hat can follow the road
// from START through each spot in turn. Only the road ('-', '|', 1-4) is walkable.
export const OVERWORLD_ROWS = [
  'gTtggTtTtggTtTtggggggsnnns~nKssssnsKsKnnswI,wwIIwww,,wwI,wIIwwxRxxxxxxRx*xRx*xxx==^=^===^=^^^=^^^=^===().........()()....().',
  'gYyTtYyYyTtYyYygTtgTt~snsK~sksssss~kskssIwiwIwiiwwIIwwwi,wiiIwxxxRx*RxxRRxxxxxxx=^h=H===H=HHH=hHH=H^=^()..........()....()..',
  'gggYyTtggYygTtTtYygYygKssks~KKKnsKssssssiwIIiw,I,wiiIwwwIwIwi*Rx*xxx*x*x*x*xRxxxxHH^^^=^=^====H^^=Lh^H().................().',
  'TtgTtYyggTtgYyYygTtgggkssssskkk~skKsnnss~wiiIwwi,wwwiwwwiIiIwxxxxxxxRRxxxxxxxxxxx=^hHH^h=H==^^=hh=lHH().()....().()..().....',
  'YygYyggggYyggggggYygggssssssnn~ssnk~snPpswIwiIww,wwwwwI,wiwiRxx*xxxxxxxxxxxxxxMmx=HHh^HH====hH^HH=H^()......................',
  'TtTtTtgggggggggggTtggsnsss1---2snsssssBbsKiwwiw,ww1--2iwwIwIxxRxRx1---2xxRxxxxEexx===H======H=h^===H().........()().........',
  'YyYyYygggggg1--2gYygs~sssn|Kns|sssn~ssssKkwwwwwwwI|ww|wwIiIixxRRxx|xxx|xxxRxxxx*xx=^^h==^=1--2HH=====()...1---2.()...{}.....',
  'TtgTt1------4gg|gTtgnssss~|kss3--2sssssskwwwwwwwwi|Iw|wIiIiwwxxxxx|xxx3--2RxxxxxxR=HH===H^|==|===1-----2..|...|......[].....',
  'YygYy|ggggggggg|gYyggnssss|~K~sns|~ss1-----2Iw1---4iw|wiwiwwwRxxxx|xxxxRx|xxx1-----2=====H|^=|==^|=^^=.|..|...|......()...()',
  'ggggg|gggTtgTtg|gggFgss1--4Kkss~s|sn~|ssIIw|i,|wwwIww3---2Oowxx1--4xxxxxx|xRx|xx=^=|==1---4H=|==H|^Hh=.|..|...3--2...|...().',
  'ggggg|gTtYygYyg3--2fTts|sssks~sss|sss|~siiw|ww|IwIiIIwIww|www,x|xxRxxxx*x|xxx|*x=h=|==|=^==^=3---4h=H..3--4......|...|......',
  'gg---4gYyggggTtggg|gYys|~ssKsssss3---4snwIw|ww|iwi,ii,iIw|wwwwx|xRxxRxxRx3---4xRxH=|==|=H^=H^==^^^H^=()..........|...|......',
  'gggTtggTtggggYyggg|ggs~|Kssknss~sKssssnssiw3--4IwwwwI,wiw3-----4xx*xRxxx*x*Rxxx*x==3--4==H==h==HHH^H().....()....3---4......',
  'TtgYyTtYyggggTtTtg3----4ksns~ss~sksKssssswwIww,iIwwIi,I,wIIwwxRxxxxRR*xxRRRx*xRxxx=====^==^^H^=h==h^()......................',
  'YygggYygTtgggYyYyTtg~~s~s~ssnsnssnnksnnsswwiwIwwiwwiwwiwwiiwxxxxRxRxxx*xRxxxx*RRxR====^H^^HH=h====HH()..()..................',
  'gTtggTtgYygggggggYygsssss~ssssssn~s~K~~nsswwIiwIwwwIwwwwIwwwxRx*xxRRxRRxxxxxxx*Rx^=^==h=HHh==H=^^=^^=().....................',
  'gYyTtYygggTtTtTtgggg~sss~KKnssssnsssk~s~nswwiwwiIwwiwwIwiIwwwxxxRxxxxxxRxxRRxxRRxh=H^=H===^===^hH=HH=()................()...',
  'gggYygggggYyYyYyggggg~ssskkssssss~ssnssssswwww,wiww,wwi,wiww,xRRRxxxxxxRxxxR*xRx=H==H=====H===HH=====().()..............()..',
];

// The level spots in play order: [x, y] in MAP tiles (y is the real map row).
// Five per world: 1-5 woods, 6-10 sands, 11-15 snow, 16-20 caves, 21-25 city, 26-30 sky.
export const SPOTS = [
  [5, 29], [8, 25], [12, 24], [15, 28], [18, 31],
  [23, 27], [26, 23], [30, 25], [33, 29], [37, 26],
  [43, 30], [46, 26], [50, 23], [53, 27], [57, 30],
  [63, 27], [66, 23], [70, 25], [73, 29], [77, 26],
  [83, 30], [86, 27], [90, 24], [93, 28], [97, 25],
  [103, 28], [106, 24], [110, 27], [113, 30], [117, 27],
];
export const START = [2, 29]; // where Mr. Hat stands before level 1

/** Paint the overworld's tiles into sheet 0 and its map into MAP rows 18-35. */
export function paintOverworld(cart) {
  for (const [n, { pal, rows }] of Object.entries(OVERWORLD_TILES)) {
    if (!PAL_LETTERS[pal]) throw new Error(`overworld tile ${n}: palette ${pal} isn't one the overworld uses`);
    if (rows.length !== 8 || rows.some((r) => r.length !== 8)) throw new Error(`overworld tile ${n} must be 8x8`);
    cart.spritePal[n] = pal;
    rows.forEach((row, y) => [...row].forEach((ch, x) => {
      if (ch !== '.' && !PAL_LETTERS[pal].includes(ch)) throw new Error(`overworld tile ${n} has "${ch}", which palette ${pal} doesn't have`);
      cart.sprites[n * 64 + y * 8 + x] = OVERWORLD_LETTERS[ch];
    }));
  }
  const w = OVERWORLD_ROWS[0].length;
  if (OVERWORLD_ROWS.length !== 18 || w > 128 || OVERWORLD_ROWS.some((r) => r.length !== w)) {
    throw new Error('the overworld must be 18 rows, all the same width (at most 128)');
  }
  OVERWORLD_ROWS.forEach((row, y) => [...row].forEach((ch, x) => {
    if (!(ch in OVERWORLD_LEGEND)) throw new Error(`overworld row ${y + 18} has an unknown letter "${ch}"`);
    cart.map[(y + 18) * 128 + x] = OVERWORLD_LEGEND[ch];
  }));
}
