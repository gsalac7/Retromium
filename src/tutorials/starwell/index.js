// =====================================================================
//  Demo game: STARWELL (a story RPG, Chapter 1: "The Dimming")
//  A long-form JRPG built against docs/starwell-design.md. Areas are
//  text written into the map with mset(), people and monsters are
//  drawn by code from text pictures, cutscenes are generator scripts,
//  and battles use a speed-based turn order you can see.
//
//  The cart's code is put together from these files, in this order:
//    code-data.js    heroes, skills, items, gear, monsters (tables)
//    pics.js         every person, face and monster, as text
//    tiles.js        the 16x16 world tiles (into SPRITES) and their table
//    maps.js         every area, as text
//    code-engine.js  pictures, saving, areas, walking, scripts, text box, menus
//    code-battle.js  the battle system and its drawing
//    code-main.js    init/update/draw, the title screen, drawing the world
//    code-story.js   Chapter 1: areas, people and cutscenes
// =====================================================================

import { makeCart, pattern, song, seq, rep, sfxList } from '../util.js';
import { DATA } from './code-data.js';
import { PICS } from './pics.js';
import { TILES, PALETTES, tileArt, tileTable } from './tiles.js';
import { MAPS } from './maps.js';
import { ENGINE } from './code-engine.js';
import { BATTLE } from './code-battle.js';
import { MAIN } from './code-main.js';
import { STORY } from './code-story.js';

const HEADER = `// =============================================================
//  STARWELL  -  Chapter 1: The Dimming
// =============================================================
// Long ago, stars fell on the land of Vael and became STARWELLS:
// pools of light that keep the lamps lit, the seasons turning, and
// people's memories where they belong. This spring the Keeper who
// relights them never came, and the wells are going dark.
//
// Controls: arrows walk (hold X to run), Z talks, reads and picks,
// X goes back, ENTER (START) opens the menu.
//
// This is a big cart. Don't read it top to bottom: use the LEARN
// page ("Starwell") as a map. The parts are:
//   PART 1   the game's data: heroes, skills, items, gear, monsters
//   PART 2   pictures from text: PICS and drawPic()
//   PART 3   the saved game: G, and save("game", G)
//   PART 4   areas: text maps written into the map with mset()
//   PART 5   people and walking on a grid
//   PART 6   scripts: cutscenes written as generator functions
//   PART 7   the text box
//   PART 8   menus
//   PART 9   battles: turn order, damage, status effects, bosses
//   PART 10  drawing a battle
//   PART 11-13  the main loop, the title, drawing the world
//   PART 14  the story: Chapter 1's places, people and scenes
`;

// Text pictures, one row per line, so they read like pixel art in the editor.
function picsCode() {
  const out = ['// =============================================================',
    '//  PICTURES: every person, face and monster, as text. Each',
    '//  character is a pixel: "." is see-through, 1-9 and a-z pick',
    '//  a color from the list the picture is drawn with (see LOOK).',
    '// =============================================================',
    'const PICS = {'];
  for (const [k, rows] of Object.entries(PICS)) {
    out.push(`  ${k}: [`);
    for (const r of rows) out.push(`    "${r}",`);
    out.push('  ],');
  }
  out.push('};');
  return out.join('\n');
}
function mapsCode() {
  const out = ['// =============================================================',
    '//  MAPS: every area, one character per 16x16 metatile (see TILES).',
    '// =============================================================',
    'const MAPS = {'];
  for (const [k, rows] of Object.entries(MAPS)) {
    out.push(`  ${k}: [`);
    for (const r of rows) out.push(`    "${r}",`);
    out.push('  ],');
  }
  out.push('};');
  return out.join('\n');
}
function tilesCode() {
  return ['// =============================================================',
    '//  TILES: what each map character is. n is its first sprite',
    '//  (each metatile is 4 sprites: n, n+1, n+16, n+17). kind "g" is',
    '//  ground, "o" is an object on the top layer. solid: can\'t walk',
    '//  there. wild: wild battles can start there. base: a floor that',
    '//  objects can stand on.',
    '// =============================================================',
    tileTable(),
    '// The palettes as they are in the cart; areas recolor them (THEMES).',
    `const BASE_PALETTES = ${JSON.stringify(PALETTES)};`].join('\n');
}

export const CODE = [HEADER, DATA, picsCode(), tilesCode(), mapsCode(), ENGINE, BATTLE, MAIN, STORY].join('\n');

function music(cart) {
  const songs = [
    // 0 title: the Starwell theme, slow and wistful
    { bpm: 84, mel: 7, arp: 4, pats: [
      ['F#5/4 A5/4 D6/6 C#6/2 B5/4 A5/4 F#5/8', rep('D4/2 A4/2 F#4/2 A4/2', 2) + ' ' + rep('B3/2 F#4/2 D4/2 F#4/2', 2), 'D3/16 B2/16'],
      ['G5/4 F#5/4 E5/4 D5/4 E5/6 F#5/2 A5/8', rep('G3/2 D4/2 B3/2 D4/2', 2) + ' ' + rep('A3/2 E4/2 C#4/2 E4/2', 2), 'G2/16 A2/16'],
    ] },
    // 1 town: Tallow Bay, cheerful
    { bpm: 112, mel: 7, arp: 3, drums: 'C6/2 _/6', pats: [
      ['C5/2 E5/2 G5/4 E5/2 G5/2 A5/4 G5/2 E5/2 D5/2 E5/2 C5/8', rep('C4 E4 G4 E4', 4) + ' ' + rep('A3 C4 E4 C4', 4), 'C3/4 G2/4 C3/4 G2/4 A2/4 E2/4 A2/4 E2/4'],
      ['F5/2 A5/2 C6/4 A5/2 G5/2 F5/4 E5/2 G5/2 C5/4 D5/4 C5/4', rep('F3 A3 C4 A3', 4) + ' ' + rep('G3 B3 D4 B3', 4), 'F2/4 C3/4 F2/4 C3/4 G2/4 D3/4 G2/4 B2/4'],
    ] },
    // 2 road: the Bay Road, a walking adventure
    { bpm: 132, mel: 8, arp: 4, drums: 'C6/2 _/2 C3/2 _/2', pats: [
      ['D5/4 A4/2 D5/2 E5/4 F#5/4 G5/2 F#5/2 E5/4 D5/4 A5/4', rep('D4/2 F#4/2 A4/2 F#4/2', 2) + ' ' + rep('C4/2 E4/2 G4/2 E4/2', 2), rep('D2/2 D3/2', 4) + ' ' + rep('C2/2 C3/2', 4)],
      ['B4/4 D5/2 G5/2 F#5/4 E5/4 D5/2 E5/2 F#5/4 A5/4 D6/4', rep('G3/2 B3/2 D4/2 B3/2', 2) + ' ' + rep('A3/2 C#4/2 E4/2 C#4/2', 2), rep('G2/2 G3/2', 4) + ' ' + rep('A2/2 A3/2', 4)],
    ] },
    // 3 cave: dripping and strange
    { bpm: 76, mel: 6, arp: 3, pats: [
      ['A4/6 C5/2 E5/8 D5/4 C5/2 B4/2 A4/8', rep('A3/4 E4/4', 4), 'A2/16 F2/16'],
      ['G4/6 B4/2 D5/8 E5/4 D5/2 B4/2 E4/8', rep('G3/4 D4/4', 2) + ' ' + rep('E3/4 B3/4', 2), 'G2/16 E2/16'],
    ] },
    // 4 battle
    { bpm: 150, mel: 8, arp: 4, drums: 'C6/2 C3/2 C6/2 C3/2', pats: [
      ['E5/2 E5/2 G5/2 A5/2 B5/4 A5/2 G5/2 E5/4 D5/2 E5/2 G5/4 E5/4', rep('E4 G4 B4 G4', 8), rep('E2/2 E3/2', 8)],
      ['C6/4 B5/2 A5/2 G5/4 A5/2 B5/2 A5/4 G5/2 F#5/2 E5/4 F#5/4', rep('C4 E4 G4 E4', 4) + ' ' + rep('D4 F#4 A4 F#4', 4), rep('C2/2 C3/2', 4) + ' ' + rep('D2/2 D3/2', 4)],
    ] },
    // 5 boss
    { bpm: 160, mel: 9, arp: 5, drums: 'C6 C3 C6 C6', pats: [
      ['D5/2 F5/2 A5/2 D6/2 C#6/4 A5/4 A#5/2 A5/2 G5/2 F5/2 E5/4 C#5/4', rep('D4 F4 A4 F4', 4) + ' ' + rep('C#4 E4 A4 E4', 4), rep('D2 D2 D3 D2', 4) + ' ' + rep('A1 A1 A2 A1', 4)],
      ['A#5/4 A5/4 G5/2 F5/2 E5/4 F5/2 G5/2 A5/4 E5/4 D5/4', rep('A#3 D4 F4 D4', 4) + ' ' + rep('A3 C#4 E4 C#4', 4), rep('A#1 A#1 A#2 A#1', 4) + ' ' + rep('A1 A1 A2 A1', 4)],
    ] },
    // 6 sad: the Dimming
    { bpm: 70, mel: 6, arp: 3, pats: [
      ['E5/6 D5/2 C5/4 B4/4 A4/8 _/8', rep('A3/2 C4/2 E4/2 C4/2', 2) + ' ' + rep('F3/2 A3/2 C4/2 A3/2', 2), 'A2/16 F2/16'],
      ['C5/6 B4/2 A4/4 G#4/4 A4/12 -/4', rep('D3/2 F3/2 A3/2 F3/2', 2) + ' ' + rep('E3/2 G#3/2 B3/2 G#3/2', 2), 'D2/16 E2/16'],
    ] },
    // 7 victory fanfare (plays once)
    { bpm: 140, mel: 9, arp: 5, loop: false, pats: [
      ['C5/2 E5/2 G5/2 C6/6 G5/2 C6/10 -/8', 'E4/2 G4/2 C5/2 E5/6 C5/2 E5/10 -/8', 'C3/2 C3/2 C3/2 C3/6 G2/2 C3/10 -/8'],
    ] },
  ];
  let p = 0;
  songs.forEach((s, n) => {
    const order = [];
    for (const [mel, arp, bass] of s.pats) {
      pattern(cart, p, 0, seq(mel), { duty: 2, vol: s.mel });
      pattern(cart, p, 1, seq(arp), { duty: 1, vol: s.arp });
      pattern(cart, p, 2, seq(bass), { vol: 10 });
      if (s.drums) pattern(cart, p, 3, seq(rep(s.drums, 32 / seq(s.drums).split(' ').length)), { vol: 4 });
      order.push(p++);
    }
    song(cart, n, { bpm: s.bpm, loop: s.loop !== false, order });
  });
}

export function build() {
  const cart = makeCart('starwell', CODE, PALETTES);
  tileArt(cart);
  music(cart);
  sfxList(cart, [
    { inst: 1, speed: 1, pitch: [38, 40], vol: [3, 2] },                                        // 0 talk: a soft tick per letter
    { inst: 2, speed: 1, pitch: [43, 47], vol: [6, 4] },                                        // 1 move the cursor
    { inst: 2, speed: 2, pitch: [43, 50, 55], vol: [9, 9, 6] },                                 // 2 ok
    { inst: 2, speed: 2, pitch: [47, 40], vol: [8, 5] },                                        // 3 back
    { inst: 0, speed: 3, pitch: [20, 19], vol: [10, 8] },                                       // 4 no
    { inst: 5, speed: 2, pitch: [20, 16, 12, 10], vol: [8, 10, 7, 3] },                         // 5 door
    'POWERUP',                                                                                  // 6 chest
    { inst: 4, speed: 3, pitch: [36, 40, 43, 48, 52, 55], vol: [8, 9, 10, 10, 8, 5] },          // 7 save: a rising chime
    { inst: 5, speed: 2, pitch: [10, 8], vol: [8, 4] },                                         // 8 bump
    { inst: 5, speed: 4, pitch: [8, 7, 6, 6, 5], vol: [10, 12, 12, 9, 5] },                     // 9 push a stone
    { inst: 2, speed: 2, pitch: [48, 55], vol: [10, 8] },                                       // 10 "!"
    { inst: 2, speed: 3, pitch: [36, 40, 43, 48, 43, 48], vol: [10, 10, 10, 11, 9, 6] },        // 11 someone joins
    { inst: 4, speed: 2, pitch: [40, 44, 47, 52, 56], vol: [7, 8, 9, 7, 4] },                   // 12 heal
    'COIN',                                                                                     // 13 buy, equip
    { inst: 2, speed: 1, pitch: [30, 42, 30, 42, 30, 42, 34, 46, 34, 46, 38, 50], vol: [12, 12, 12, 12, 11, 11, 10, 10, 9, 8, 6, 4] }, // 14 encounter
    { inst: 1, speed: 2, pitch: [48, 52], vol: [6, 5] },                                        // 15 your turn
    { inst: 5, speed: 1, pitch: [24, 32, 40, 46, 44, 38], vol: [3, 7, 10, 10, 6, 2] },          // 16 swing
    'HIT',                                                                                      // 17 hit a foe
    'HURT',                                                                                     // 18 a hero is hurt
    { inst: 2, speed: 1, pitch: [50, 55, 50, 58, 62], vol: [12, 12, 10, 10, 8] },               // 19 WEAK!
    { inst: 5, speed: 2, pitch: [40, 44, 48, 52, 56, 60], vol: [10, 9, 8, 6, 4, 2] },           // 20 a foe vanishes
    { inst: 1, speed: 3, pitch: [30, 27, 30, 27], vol: [9, 8, 7, 5] },                          // 21 status
    { inst: 2, speed: 1, pitch: [50, 45, 50, 45], vol: [9, 8, 6, 3] },                          // 22 steal
    { inst: 4, speed: 3, pitch: [20, 22, 25, 29, 34], vol: [6, 8, 10, 9, 6] },                  // 23 summon
    { inst: 4, speed: 2, pitch: [36, 43, 48], vol: [8, 8, 5] },                                 // 24 shell, guard
    { inst: 5, speed: 1, pitch: [30, 34, 38, 42, 46, 50], vol: [8, 7, 6, 5, 3, 2] },            // 25 run away
    { inst: 2, speed: 3, pitch: [36, 40, 43, 48, 52, 55, 60], vol: [11, 11, 11, 11, 11, 10, 7] }, // 26 level up
    { inst: 4, speed: 6, pitch: [24, 22, 20, 17, 15, 12], vol: [10, 10, 9, 8, 6, 3] },          // 27 lose
    { inst: 4, speed: 3, pitch: [36, 43, 48, 52, 55, 60, 63, 60], vol: [8, 9, 10, 11, 12, 12, 10, 6] }, // 28 a name remembered
    { inst: 5, speed: 2, pitch: [30, 40, 48, 44], vol: [6, 9, 7, 3] },                          // 29 a lamp catches
    { inst: 1, speed: 2, pitch: [52, 55, 59, 63], vol: [6, 6, 6, 4] },                          // 30 survey
    'BOOM',                                                                                     // 31 the tide gate
  ]);
  return cart;
}

export const lesson = {
  id: 'starwell',
  title: 'Starwell',
  genre: 'Story RPG',
  level: 'Advanced',
  summary: 'A long story RPG, chapter by chapter. A town that changes as the story moves, cutscenes written as scripts, a party that follows you, and battles where speed decides the turn order.',
  build,
  doc: [
    ['h1', 'Starwell: a story RPG'],
    ['p', 'The starwells of Vael are pools of fallen starlight that keep the lamps lit and people\'s memories in place. This spring the Keeper who tends them never came. Rook, a lamplighter\'s apprentice, and Maren, a mapmaker whose maps are forgetting themselves, go down into the Seacliff Caves to find out what is drinking the light.'],
    ['p', 'This is <b>Chapter 1</b> of a longer story. The whole plan (eight chapters, five heroes, the villain and the endings) is in the project\'s <code>docs/starwell-design.md</code>. Later chapters build on the same engine.'],
    ['table', [
      ['Key', 'Does'],
      ['Arrows (D-pad)', 'Walk (hold X to run)'],
      ['Z (A)', 'Talk, read, open, choose'],
      ['X (B)', 'Go back, or skip text faster'],
      ['Enter (START)', 'Menu: items, skills, gear, party, journal, save'],
    ]],
    ['p', 'This is the biggest cart in Retromium, so don\'t read it all at once. Play the first chapter, then use this page as a map. The code is split into 14 PARTS, and each section below points at one of them.'],

    ['h2', '1. The world is text'],
    ['p', 'The console\'s map holds 128 × 64 tiles: not enough for a whole story. So every area is stored as text in <code>MAPS</code>, one character for each 16×16 block, and <code>loadArea()</code> writes it into the map with <code>mset()</code> when you walk in. The map only ever holds one area, so there\'s no limit on how many areas a game can have.'],
    ['code', `bay: [
  "TTTTTTT::TTTTTTTTTTTTTTTTT",
  "T.,....::......,.......TTT",
  "T.RRRR.::..RRRRR..RRRR...T",   // R is roof, T a tree, : the path
  ...`],
    ['p', 'Each character is a <b>metatile</b>: four 8×8 sprites drawn as one 16×16 block, like the blocks of a Game Boy RPG. <code>TILES</code> says which sprites each character uses and whether you can walk through it. Ground tiles (grass, water, floors) go on the ground layer; objects (trees, barrels, beds) go on the top layer, with see-through edges, so the same tree works on grass or sand.'],
    ['p', 'The cave is the same rock tiles as the cliffs, recolored: <code>THEMES</code> holds a few palettes per area, and <code>theme()</code> sets them with <code>setpal()</code>. When the starwell dims, Tallow Bay switches to the <code>night</code> theme, and every tile in town goes dark at once.'],

    ['h2', '2. Pictures from text'],
    ['p', 'Only the map uses SPRITES. Everyone else (the party, the townsfolk, the portraits, the monsters, the 40×48 Tidewraith) is a text picture in <code>PICS</code>, drawn pixel by pixel with <code>drawPic()</code>. That saves the 256 sprites for the world, and lets one drawing be many people: Odo, Bram and Jory are the same picture with different color lists in <code>LOOK</code>.'],
    ['code', `wisp: [
  ".......1........",
  "......141.......",
  ".....1441...1...",
  ...`],
    ['p', 'Because the code draws every pixel, it can bend the rules. <code>drawPic()</code> can flip a picture, flash it white when it\'s hit, lay it on its side when a hero falls, lean it forward when they\'re hurt, or <b>dissolve</b> it: each pixel gets its own "when do I vanish" number, and foes melt away pixel by pixel.'],

    ['h2', '3. Cutscenes are scripts'],
    ['p', 'A cutscene is a list of things that take time: say this, walk there, wait, fade out. Writing that with timers gets messy fast. Starwell uses a JavaScript feature made for it: <b>generator functions</b>. Inside <code>function*</code>, the word <code>yield</code> means "stop here for this frame, and carry on from this exact line next frame".'],
    ['code', `function* say(who, text) {
  openBox(who, text);
  while (box.open) yield;      // wait, frame after frame, until the box is closed
}

function* bossScene() {
  yield* say("corwin", "Don't come any closer.");
  yield* say("maren", "Rook, he's drinking the well!");
  const r = yield* battle("boss1", { bg: "boss" });   // waits for the whole fight
  yield* say("corwin2", "Corwin. ...Somebody remembered.");
}`],
    ['p', '<code>yield*</code> runs another script inside this one, so scripts are built out of smaller scripts: <code>say</code>, <code>walk</code>, <code>wait</code>, <code>fadeOut</code>, <code>pan</code>, <code>battle</code>, <code>join</code>. The main loop calls <code>stepScript()</code> once per frame, and the whole story reads top to bottom like a play. Look at <code>dimming()</code> for the biggest one.'],
    ['tip', 'Try writing a scene. Find <code>abelTalk()</code> and add <code>yield* emote("me", "!");</code> before his line, then <code>yield* walk("me", "LR");</code> after it.'],

    ['h2', '4. Flags change the world'],
    ['p', 'Everything the story knows is in <code>G.flags</code>: <code>flag("metHesper")</code>, <code>flag("dimmed")</code>, <code>flag("bossDone")</code>. Townsfolk check flags to decide what to say, so the same person says three different things before the Dimming, during it, and after. People and things can have a <code>when()</code> rule too: Abel stands on the dock only while his boat is home.'],
    ['code', `function* pimTalk() {
  if (flag("bossDone")) return yield* say("PIM", "...the Keeper comes on a starry day! I remembered the end!");
  if (night()) return yield* say("PIM", "Lamplighter, lamplighter, la la la... What's a lamplighter?");
  yield* say("PIM", "Lamplighter, lamplighter... um. How does the end go?");
}`],
    ['p', 'The JOURNAL\'s "NOW" line is the same idea: <code>goal()</code> checks the flags in story order and returns the first thing you haven\'t done.'],

    ['h2', '5. Walking on a grid, with friends'],
    ['p', 'You move one 16-pixel tile at a time. A step <b>claims</b> the next tile at once (so nobody else walks into it), then slides there over 8 frames. Followers use a simple rule: when the leader steps, each follower steps to where the one in front of them just was. That\'s the whole "party follows you in a line" effect, in <code>leaderStep()</code>.'],
    ['p', 'Pushing a stone is the same: walk into it for a moment, and if the tile behind it is free, it moves. The tide-gate puzzle in the caves is two stones and two plates, checked in the area\'s <code>pushed()</code>.'],

    ['h2', '6. Battles: speed decides the turn order'],
    ['p', 'There are no rounds. Every fighter has a <b>wait</b> number. Whoever has the lowest wait acts, and then waits again for <code>1000 / (speed + 4)</code>. A fast Skraw (speed 15) acts almost twice for every turn a slow Shore Crab (speed 6) gets. The strip at the top of the battle screen simulates the next 8 turns, so you can plan.'],
    ['p', 'Hitting a foe where it\'s <b>WEAK</b> does 1.5× damage <i>and</i> adds to its wait: you can see it slide back in the strip. Maren\'s PIN SHOT does the same on purpose. <code>knock()</code> only works once between a foe\'s turns, and only half as well on a boss, so nothing can be kept from acting forever. Using weaknesses to hold back a dangerous foe is the heart of the fighting.'],
    ['code', `let d = magic ? u.mag * mv.pow / 10 * 1.4 - t.def * 0.3
                : u.atk * mv.pow / 10 * 1.4 - t.def * 0.55;
if (weak) { d *= 1.5; knock(t, 0.6); }  // ...and knocked back in line
if (t.st.mark) d *= 1.4;                // MARKed
if (t.st.guard) d *= 0.5;               // GUARDing`],
    ['p', 'Status effects (POISON, SLEEP, FOG, MARK, GUARD, SHELL) are just numbers in <code>f.st</code>: how many turns are left. Each turn checks them by name. Charms like the WAKE BELL add a <b>ward</b>, so that status can\'t stick to you.'],

    ['h2', '7. Every action is a little timeline'],
    ['p', 'When someone acts, <code>startAct()</code> sets a clock. The hero steps forward, poses, and the effect plays; at the <code>hit</code> frame <code>resolve()</code> does the damage; at the <code>end</code> frame the turn is over. <code>FX</code> lists the two numbers for each kind of effect, and <code>drawFx()</code> draws each one from the clock alone: a fireball\'s position is <code>lerp(start, target, t / hit)</code>, a light wave sweeps across with <code>lerp</code> too.'],

    ['h2', '8. A boss with a story'],
    ['p', 'The Tidewraith has <b>phases</b>: <code>BOSS.wraith.moves()</code> gives different moves after its health drops, and <code>bossEvents()</code> runs once, between turns, when the rule is met: it speaks, the water rises, and it calls lost wisps. If you read the carving in the Dark Reach, Rook gets a special skill, <code>SAY HIS NAME</code>. It changes the fight and the ending of the chapter. Small choices that matter are what make a story game feel alive.'],

    ['h2', '9. Saving'],
    ['p', 'Everything that should survive is in one object, <code>G</code>: the party, levels, items, gear, gold, flags and where you are. <code>save("game", G)</code> writes all of it; <code>load("game")</code> brings it back. Nothing outside <code>G</code> is saved, which is why the townsfolk and chests are rebuilt from flags every time you enter an area.'],
    ['p', 'Losing a battle offers TRY AGAIN: before every fight the battle keeps a copy of <code>G</code> as text (<code>JSON.stringify</code>), and trying again puts that copy back. A beginner-friendly game should never punish you by throwing away twenty minutes.'],

    ['h2', 'Things to try'],
    ['ul', [
      'Make a new monster: copy a line in <code>FOES</code>, give it new colors in <code>FOE_LOOKS</code>, and add it to a group in <code>GROUPS</code>.',
      'Give Rook a new skill: add it to <code>SKILLS</code> and to <code>HEROES.rook.learns</code> with the level to learn it.',
      'Change a townsperson\'s words, or give someone a new favor with two flags, like Wen\'s and Nell\'s.',
      'Draw a new area: add rows to <code>MAPS</code>, an entry in <code>AREAS</code>, and a warp to get there.',
      'Change the battle speed rule in <code>delay()</code> and see how the turn strip changes.',
    ]],
  ],
};
