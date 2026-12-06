// Starwell cart code, part 1: the game's data. Plain tables, no logic.
// (Written with String.raw so "\n" stays as typed inside the cart's code.)

export const DATA = String.raw`// =============================================================
//  PART 1: THE GAME'S DATA
//  Heroes, skills, items, gear and monsters are all plain tables.
//  Change a number here and the whole game follows.
// =============================================================

// ---------- colors for each picture ----------
// A picture's digits pick from one of these lists: "1" is the first color,
// "2" the second... One drawing can be many characters: the townsfolk all
// share a few drawings with different hair and clothes.
//            outline hairD hair skin coatD coat accent boots shine x  y
const LOOK = {
  rook:    [0, 10, 11, 29, 18, 19, 12, 26, 13, 12, 7],
  maren:   [0, 6, 7, 29, 14, 15, 28, 26, 13, 26, 27],
  hesper:  [0, 3, 4, 29, 22, 23, 7, 1, 5, 5, 7],
  abel:    [0, 26, 27, 28, 18, 19, 3, 1, 5, 5, 6],
  nell:    [0, 10, 12, 29, 15, 16, 9, 26, 5],
  wen:     [0, 3, 4, 29, 6, 7, 9, 26, 5],
  bram:    [0, 26, 27, 28, 1, 2, 12, 26, 5],
  tilda:   [0, 22, 23, 29, 6, 7, 9, 26, 5],
  odo:     [0, 1, 2, 28, 10, 11, 13, 26, 5],
  pim:     [0, 26, 27, 28, 22, 23, 12, 26, 5],
  fisher:  [0, 26, 27, 28, 14, 15, 3, 1, 5],
  fisher2: [0, 10, 11, 29, 6, 7, 3, 1, 5],
  girl:    [0, 6, 7, 29, 18, 20, 13, 26, 5],
  boy:     [0, 26, 27, 28, 10, 11, 12, 26, 5],
  lady2:   [0, 10, 11, 28, 14, 15, 13, 26, 5],
  guard:   [0, 1, 2, 29, 1, 3, 7, 1, 5],
  corwin:  [18, 19, 20, 21, 18, 19, 20, 18, 21, 5, 18],
  keeper:  [0, 12, 12, 13, 5],
};

// Faces (the portraits in the text box) use their own color lists:
//            outline hairD hair skin coatD coat accent shade eyes light mouth
const FACES = {
  rook:   [0, 10, 11, 29, 18, 19, 12, 28, 5, 12, 7],
  maren:  [0, 6, 7, 29, 14, 15, 28, 28, 5, 26, 27, 7],
  hesper: [0, 3, 4, 29, 22, 23, 7, 28, 5, 5, 7],
  abel:   [0, 26, 27, 28, 18, 19, 3, 27, 5, 5, 6],
  corwin: [18, 19, 20, 21, 18, 19, 20, 20, 5, 5, 19],
  keeper: [0, 12, 12, 13, 5],
};

// ---------- the party ----------
// Stats at level 1, and how much each one grows per level.
// hit: what kind of damage a plain FIGHT does (foes can be weak to it).
const HEROES = {
  rook: {
    name: "ROOK", job: "LAMPLIGHTER", look: "rook", walk: "rook", face: "rook",
    hp: 46, mp: 12, atk: 9, def: 7, mag: 10, spd: 9,
    grow: { hp: 8, mp: 2.4, atk: 1.6, def: 1.2, mag: 1.9, spd: 1.0 },
    hit: "blunt", weapon: "pole",
    learns: [[1, "flare"], [3, "warmth"], [5, "sweep"], [7, "kindle"]],
    about: "Apprentice lamplighter of Tallow Bay. Doesn't remember their parents. Afraid of the dark, and does it anyway.",
  },
  maren: {
    name: "MAREN", job: "CARTOGRAPHER", look: "maren", walk: "maren", face: "maren",
    hp: 38, mp: 9, atk: 10, def: 6, mag: 7, spd: 12,
    grow: { hp: 6.5, mp: 1.8, atk: 1.8, def: 1.0, mag: 1.1, spd: 1.3 },
    hit: "pierce", weapon: "bow",
    learns: [[1, "survey"], [1, "pin"], [4, "mark"], [6, "volley"]],
    about: "Once the Queen's own mapmaker. Her maps are forgetting themselves, and she means to find out why.",
  },
};
const MAX_LEVEL = 30;
// XP needed to go from level lv to lv + 1
const xpFor = (lv) => 10 + lv * lv * 7;

// ---------- skills ----------
// kind: "hit" uses ATK, "magic" uses MAG, "heal" restores HP.
// aim: "foe", "foes" (all of them), "ally", "allies", "self".
// elem: the kind of damage. A foe weak to it takes 1.5x and is KNOCKED BACK
// in the turn order. pow: how strong it is (a plain FIGHT is 10).
const SKILLS = {
  attack:  { name: "FIGHT",  kind: "hit",   aim: "foe",    pow: 10, mp: 0, fx: "strike" },
  flare:   { name: "FLARE",  kind: "magic", aim: "foe",    pow: 15, mp: 3, elem: "fire",  fx: "flare",
             text: "Fire from the lantern. Burns one foe." },
  warmth:  { name: "WARMTH", kind: "heal",  aim: "ally",   pow: 22, mp: 4, fx: "heal", field: true,
             text: "A warm glow. Heals one friend." },
  sweep:   { name: "SWEEP",  kind: "magic", aim: "foes",   pow: 11, mp: 6, elem: "light", fx: "sweep",
             text: "A wave of light hits every foe." },
  kindle:  { name: "KINDLE", kind: "revive", aim: "ally",  pow: 40, mp: 10, fx: "heal", field: true,
             text: "Relights a fallen friend." },
  survey:  { name: "SURVEY", kind: "survey", aim: "foe",   pow: 0, mp: 0, fx: "survey", quick: true,
             text: "Study a foe: see its HP and weak spots. Quick." },
  pin:     { name: "PIN SHOT", kind: "hit", aim: "foe",    pow: 13, mp: 2, elem: "pierce", fx: "arrow", delay: 0.8,
             text: "An arrow that pins a foe and pushes its turn back." },
  mark:    { name: "MARK",   kind: "status", aim: "foe",   pow: 0, mp: 3, status: "mark", chance: 1, fx: "mark",
             text: "Mark a foe: it takes more damage for a while." },
  volley:  { name: "VOLLEY", kind: "hit",   aim: "foes",   pow: 9, mp: 5, elem: "pierce", fx: "volley",
             text: "Arrows rain on every foe." },
  name:    { name: "SAY HIS NAME", kind: "name", aim: "foe", pow: 0, mp: 0, fx: "name",
             text: "Someone should remember him." },
};

// ---------- status effects ----------
// turns: how long they last. Each one is checked in the battle code by name.
const STATUS = {
  poison: { name: "POISON", tag: "P", c: 16, turns: 4,  text: "loses HP each turn" },
  sleep:  { name: "SLEEP",  tag: "Z", c: 21, turns: 2,  text: "can't act; wakes when hit" },
  fog:    { name: "FOG",    tag: "F", c: 3,  turns: 3,  text: "forgot their skills" },
  mark:   { name: "MARK",   tag: "M", c: 8,  turns: 3,  text: "takes 40% more damage" },
  guard:  { name: "GUARD",  tag: "G", c: 20, turns: 1,  text: "takes half damage" },
  shell:  { name: "SHELL",  tag: "S", c: 12, turns: 2,  text: "defense up" },
};

// ---------- items ----------
const ITEMS = {
  tonic:  { name: "TONIC",  price: 12, use: "heal",   pow: 45, aim: "ally", text: "Heals 45 HP." },
  ether:  { name: "ETHER",  price: 40, use: "mp",     pow: 15, aim: "ally", text: "Restores 15 MP." },
  remedy: { name: "REMEDY", price: 16, use: "cure",   aim: "ally", text: "Cures poison, sleep and fog." },
  ember:  { name: "EMBER",  price: 80, use: "revive", pow: 30, aim: "ally", text: "Brings a fallen friend back." },
  jar:    { name: "FIRE JAR", price: 30, use: "bomb", pow: 28, aim: "foes", elem: "fire", battleOnly: true,
            text: "Throw it: fire hits every foe for 28." },
  // key items: can't be used or sold
  letter: { name: "OLD LETTER", key: true, text: "Water-stained. To Wen, from Aldo." },
  shell:  { name: "SINGING SHELL", key: true, text: "Hold it to your ear: a lullaby." },
  map:    { name: "MAREN'S MAP", key: true, text: "It redraws itself as you walk." },
};

// ---------- gear ----------
// slot: weapon, armor or charm. who: which heroes can use it (blank = anyone).
const GEAR = {
  pole:     { name: "LAMP POLE",    slot: "weapon", who: "rook",  atk: 2, text: "A lamplighter's hooked pole." },
  hook:     { name: "IRON HOOK",    slot: "weapon", who: "rook",  atk: 6, price: 90, text: "Heavier. Hits harder." },
  glass:    { name: "SEAGLASS LAMP", slot: "weapon", who: "rook", atk: 5, mag: 5, text: "A lantern of green sea glass. Fire burns brighter." },
  bow:      { name: "SHORT BOW",    slot: "weapon", who: "maren", atk: 3, text: "Light, quick, well-worn." },
  ashbow:   { name: "ASHWOOD BOW",  slot: "weapon", who: "maren", atk: 7, spd: 1, price: 120, text: "Strong and springy." },
  coat:     { name: "WORK COAT",    slot: "armor", def: 2, text: "Patched at the elbows." },
  oilskin:  { name: "OILSKIN",      slot: "armor", def: 5, price: 70, text: "A fisher's coat. Keeps the sea out." },
  kelp:     { name: "KELP WEAVE",   slot: "armor", def: 7, mag: 2, text: "Woven from deep kelp. Oddly warm." },
  lucky:    { name: "LUCKY SHELL",  slot: "charm", spd: 2, crit: 8, text: "More critical hits." },
  bell:     { name: "WAKE BELL",    slot: "charm", ward: "sleep", text: "Its ring keeps you awake. No SLEEP." },
  thread:   { name: "RED THREAD",   slot: "charm", ward: "fog", def: 1, text: "Tied round a finger to remember. No FOG." },
};

// ---------- monsters ----------
// pic: which drawing (in PICS), look: its colors. weak/resist: kinds of damage.
// moves: what it may do, and how likely (w). The battle code picks one.
const FOE_LOOKS = {
  wisp:   [0, 18, 19, 20, 21, 0, 13],
  pale:   [0, 22, 3, 4, 5, 6, 13],
  crab:   [0, 6, 7, 8, 9, 0, 12],
  tide:   [0, 18, 19, 20, 21, 0, 12],
  skraw:  [0, 1, 2, 3, 4, 0, 11],
  dark:   [0, 22, 1, 2, 3, 0, 8],
  jelly:  [0, 23, 24, 25, 5, 22, 5],
  drown:  [0, 18, 19, 3, 4, 8, 14],
  wraith: [0, 18, 19, 20, 21, 13, 12, 4],
};
const FOES = {
  wisp:  { name: "BRINE WISP", pic: "wisp", look: "wisp", hp: 20, atk: 6, def: 3, mag: 7, spd: 10,
           xp: 6, gold: 5, weak: ["fire", "light"], drop: ["tonic", 0.12],
           moves: [["bump", 3], ["chill", 2]], about: "Lost thoughts that drift in off the sea. Cold to touch." },
  crab:  { name: "SHORE CRAB", pic: "crab", look: "crab", hp: 32, atk: 10, def: 11, mag: 2, spd: 6,
           xp: 8, gold: 7, weak: ["fire"], resist: ["pierce"], drop: ["tonic", 0.15],
           moves: [["pinch", 4], ["shellup", 1]], about: "Hard shell. Arrows bounce off it; fire doesn't." },
  skraw: { name: "SKRAW", pic: "skraw", look: "skraw", hp: 19, atk: 9, def: 4, mag: 2, spd: 15,
           xp: 7, gold: 6, weak: ["pierce"], drop: ["remedy", 0.1], flies: true,
           moves: [["peck", 4], ["snatch", 1]], about: "A gull gone mean. Fast, and it steals." },
  pale:  { name: "PALE WISP", pic: "wisp", look: "pale", hp: 28, atk: 8, def: 4, mag: 11, spd: 11,
           xp: 9, gold: 7, weak: ["fire", "light"], resist: ["blunt"], drop: ["ether", 0.1],
           moves: [["bump", 2], ["chill", 2], ["forget", 1]], about: "A wisp that has forgotten even the sea." },
  tide:  { name: "TIDE CRAB", pic: "crab", look: "tide", hp: 40, atk: 12, def: 13, mag: 2, spd: 6,
           xp: 11, gold: 9, weak: ["fire"], resist: ["pierce", "blunt"], drop: ["tonic", 0.2],
           moves: [["pinch", 4], ["shellup", 1]], about: "A crab from the deep pools. Shell like stone." },
  cskraw:{ name: "CAVE SKRAW", pic: "skraw", look: "dark", hp: 24, atk: 11, def: 5, mag: 2, spd: 16,
           xp: 9, gold: 8, weak: ["pierce", "light"], flies: true, drop: ["remedy", 0.15],
           moves: [["peck", 4], ["snatch", 1]], about: "Nests in the dark. Hates the lantern." },
  jelly: { name: "LUMEN JELLY", pic: "jelly", look: "jelly", hp: 30, atk: 7, def: 5, mag: 10, spd: 7,
           xp: 10, gold: 8, weak: ["fire"], drop: ["remedy", 0.2],
           moves: [["sting", 3], ["lull", 2]], about: "Its glow makes you sleepy. Its sting is poison." },
  drown: { name: "DROWNED HAND", pic: "drowned", look: "drown", hp: 48, atk: 13, def: 7, mag: 9, spd: 8,
           xp: 15, gold: 12, weak: ["light", "fire"], drop: ["ether", 0.15],
           moves: [["grab", 3], ["forget", 1], ["moan", 1]], about: "A sailor nobody waited for. It reaches for warmth." },
  wraith:{ name: "TIDEWRAITH", pic: "wraith", look: "wraith", hp: 330, atk: 14, def: 9, mag: 14, spd: 9,
           xp: 140, gold: 150, weak: ["light"], resist: ["blunt"], boss: true,
           moves: [["clutch", 3], ["undertow", 2], ["forget", 1]], about: "A drowned sailor, made of the sea that took him." },
};

// What monsters can do. Same fields as SKILLS; "foe" means one of the heroes
// here, since aim is always from the point of view of whoever uses it.
const MOVES = {
  bump:     { name: "BUMP",      kind: "hit",   aim: "foe", pow: 10, fx: "bump" },
  chill:    { name: "CHILL",     kind: "magic", aim: "foe", pow: 9, elem: "frost", fx: "chill" },
  pinch:    { name: "PINCH",     kind: "hit",   aim: "foe", pow: 12, fx: "bump" },
  shellup:  { name: "SHELL UP",  kind: "status", aim: "self", status: "shell", chance: 1, fx: "shell" },
  peck:     { name: "PECK",      kind: "hit",   aim: "foe", pow: 9,  fx: "bump" },
  snatch:   { name: "SNATCH",    kind: "steal", aim: "foe", pow: 6,  fx: "bump" },
  forget:   { name: "FORGET",    kind: "status", aim: "foe", status: "fog", chance: 0.8, fx: "fog" },
  lull:     { name: "LULL",      kind: "status", aim: "foe", status: "sleep", chance: 0.75, fx: "lull" },
  sting:    { name: "STING",     kind: "hit",   aim: "foe", pow: 8, status: "poison", chance: 0.5, fx: "bump" },
  grab:     { name: "GRAB",      kind: "hit",   aim: "foe", pow: 13, fx: "bump" },
  moan:     { name: "MOAN",      kind: "status", aim: "foes", status: "fog", chance: 0.35, fx: "fog" },
  clutch:   { name: "CLUTCH",    kind: "hit",   aim: "foe", pow: 17, fx: "clutch" },
  undertow: { name: "UNDERTOW",  kind: "magic", aim: "foes", pow: 12, elem: "frost", fx: "wave" },
  wail:     { name: "WAIL",      kind: "status", aim: "foes", status: "fog", chance: 0.5, fx: "fog" },
  summon:   { name: "CALL THE LOST", kind: "summon", aim: "self", fx: "summon" },
};

// Groups of foes you can meet. Areas list which groups live there.
const GROUPS = {
  wisps: ["wisp", "wisp"],
  wisp1: ["wisp"],
  crab: ["crab"],
  crabwisp: ["crab", "wisp"],
  gulls: ["skraw", "skraw"],
  gullwisp: ["skraw", "wisp"],
  crabs: ["crab", "crab"],
  cave1: ["pale", "tide"],
  cave2: ["jelly", "jelly"],
  cave3: ["jelly", "pale"],
  cave4: ["cskraw", "cskraw", "cskraw"],
  cave5: ["drown"],
  cave6: ["drown", "jelly"],
  cave7: ["tide", "pale", "pale"],
  boss1: ["wraith"],
};
`;
