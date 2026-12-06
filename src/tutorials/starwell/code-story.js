// Starwell cart code, part 5: the story. Chapter 1, "The Dimming".

export const STORY = String.raw`
// =============================================================
//  PART 14: THE STORY
//  Everything from here down is Chapter 1. Areas list who stands
//  where, what you can open or read, and the scripts that run.
//  Story flags (flag("dimmed")) decide what people say and where
//  they stand, so the town changes as the story moves on.
// =============================================================
const SONGS = { title: 0, town: 1, road: 2, cave: 3, battle: 4, boss: 5, sad: 6, win: 7 };
const SFX = {
  talk: 0, move: 1, ok: 2, back: 3, no: 4, door: 5, chest: 6, save: 7, bump: 8, push: 9, alert: 10,
  join: 11, heal: 12, buy: 13, encounter: 14, turn: 15, swing: 16, hit: 17, hurt: 18, weak: 19,
  vanish: 20, status: 21, steal: 22, summon: 23, shell: 24, run: 25, level: 26, lose: 27, name: 28,
  lamp: 29, survey: 30, gate: 31, open: 2, equip: 13,
};

// Who can speak in the text box, and their portraits.
const SPEAKERS = {
  rook:    { name: "ROOK", face: "rook", look: "rook" },
  maren:   { name: "MAREN", face: "maren", look: "maren" },
  hesper:  { name: "HESPER", face: "hesper", look: "hesper" },
  abel:    { name: "ABEL", face: "sailor", look: "abel" },
  corwin:  { name: "???", face: "sailor", look: "corwin" },
  corwin2: { name: "CORWIN", face: "sailor", look: "corwin" },
  keeper:  { name: "???", face: "keeper", look: "keeper" },
};

// Area color sets: night is the same town with darker palettes.
const THEMES = {
  night: { 0: [14, 30, 15, 2], 1: [27, 26, 28, 1], 2: [18, 0, 19, 20], 3: [26, 0, 27, 10],
           4: [6, 0, 7, 8], 5: [1, 0, 2, 3], 6: [14, 0, 30, 15], 7: [26, 0, 11, 12] },
  cave:  { 2: [18, 0, 19, 21], 5: [22, 0, 23, 24] },
  deep:  { 2: [18, 0, 19, 20], 5: [22, 0, 1, 23] },
};

// What you're doing right now, for the JOURNAL.
function goal() {
  if (!flag("metHesper")) return "Go downstairs. Master Hesper is waiting in the workshop.";
  if (!flag("lampsDone")) return "Light the three harbor lamps: one in the square, and one at the end of each dock. (" + litCount() + " of 3 lit)";
  if (!flag("dimmed")) return "Something is wrong with the starwell on the point, east of the square. Go and look.";
  if (!flag("inCaves")) return "Find the Seacliff Caves: north out of town along the Bay Road, then east to the cliffs.";
  if (!flag("bossDone")) return "Find whatever is drinking the light, deep in the Seacliff Caves.";
  return "Chapter 1 is over. Greenmarsh lies west, past the fallen oak. Finish your favors, and save.";
}
const QUESTS = [
  { name: "WEN'S HUSBAND", open: () => flag("q_wen"), done: () => flag("q_wen_done") },
  { name: "NELL'S SONG", open: () => flag("q_nell"), done: () => flag("q_nell_done") },
];
const litCount = () => [1, 2, 3].filter((i) => flag("lamp" + i)).length;
const night = () => flag("dimmed") && !flag("bossDone");
const day = () => !flag("dimmed");

// ---------- the opening ----------
function* prologue() {
  song(SONGS.sad);
  yield* card(["Long ago, the stars fell on Vael.", "", "They sank into the ground and became", "STARWELLS: pools of light that keep", "the seasons turning and the lamps lit..."], 330);
  yield* card(["...and keep every memory", "where it belongs.", "", "Each spring, a KEEPER walked", "from well to well, relighting them."], 330);
  yield* card(["This spring,", "", "the Keeper never came."], 240);
  yield* card(["#CHAPTER 1", "", "", "THE DIMMING"], 220);
  song(SONGS.town);
  yield* fadeIn();
  yield* wait(40);
  yield* say("hesper", "(from downstairs) ROOK! Up! The sun's halfway into the sea, and the lamps won't light themselves!");
  yield* emote("me", "!", 40);
  yield* say("rook", "Coming, Master Hesper!");
}

// =============================================================
//  THE AREAS
//  map: rows of metatile characters (from MAPS)
//  warps: step on (x, y) to go to another area
//  people: who stands here. when() decides if they're here now.
//  things: chests, signs, lamps... use() runs when you press A.
//  triggers: step inside the box to run a script.
// =============================================================
const AREAS = {
  // ---------------------------------------------- Rook's room
  loft: {
    name: "THE LAMPHOUSE", map: MAPS.loft, floor: "_", song: SONGS.town,
    hint: "{DPAD} WALK  {A} TALK / LOOK  {START} MENU",
    warps: [{ x: 7, y: 2, to: "lamphouse", tx: 1, ty: 3, dir: 0 }],
    things: [
      { kind: "sign", x: 2, y: 2, text: ["Rook's shelf: STAR CHARTS FOR CHILDREN. A WICK FOR EVERY WEATHER. A chipped blue cup, full of buttons."] },
      { kind: "sign", x: 1, y: 2, text: ["Rook's bed. Hesper found you on the lighthouse steps when you were small. You've slept in this bed every night since."] },
      { kind: "sign", x: 5, y: 2, text: ["Spare wicks and a jar of lamp oil."] },
      { kind: "sign", x: 1, y: 4, text: ["A drawing you made years ago: a tall figure with a lantern, walking on the sea. You don't remember drawing it."] },
    ],
  },

  // ---------------------------------------------- Hesper's workshop
  lamphouse: {
    name: "THE LAMPHOUSE", map: MAPS.lamphouse, floor: "_", song: () => (night() ? SONGS.sad : SONGS.town),
    warps: [
      { x: 0, y: 2, to: "loft", tx: 6, ty: 2, dir: 2 },
      { x: 4, y: 7, to: "bay", tx: 3, ty: 6, dir: 0 },
    ],
    people: [
      { id: "hesper", name: "HESPER", walk: "elder", look: LOOK.hesper, x: 5, y: 4, dir: 2, when: () => !flag("dimmed") || flag("bossDone"), talk: hesperTalk },
    ],
    things: [
      { kind: "sign", x: 1, y: 2, text: ["Glass chimneys, brass wick-keys, and a ledger: every lamp in Tallow Bay, and the night it was last lit. Most nights in Hesper's hand. Lately, in yours."] },
      { kind: "sign", x: 4, y: 2, text: ["The stove. Warm, and smells of lamp oil and toast."] },
      { kind: "chest", x: 9, y: 4, id: "c_home", item: "tonic", n: 2 },
    ],
    triggers: [
      { x: 4, y: 7, when: () => !flag("metHesper"), run: function* () {
        yield* say("hesper", "Rook! Where are you off to? Come here a moment, before you go.");
        yield* walk("me", "U");
      } },
    ],
  },

  // ---------------------------------------------- the town
  bay: {
    name: "TALLOW BAY", map: MAPS.bay, floor: ".", bg: "town",
    theme: () => (night() ? "night" : null),
    song: () => (night() ? SONGS.sad : SONGS.town),
    warps: [
      { x: 3, y: 5, to: "lamphouse", tx: 4, ty: 6, dir: 1 },
      { x: 13, y: 5, to: "inn", tx: 4, ty: 5, dir: 1 },
      { x: 19, y: 5, to: "shop", tx: 4, ty: 5, dir: 1 },
      { x: 3, y: 11, to: "abel", tx: 3, ty: 4, dir: 1 },
      { x: 7, y: 0, to: "road", tx: 7, ty: 22, dir: 1 },
      { x: 8, y: 0, to: "road", tx: 8, ty: 22, dir: 1 },
    ],
    people: [
      { id: "odo", name: "ODO", walk: "folk", look: LOOK.odo, x: 12, y: 10, wander: true, talk: odoTalk },
      { id: "pim", name: "PIM", walk: "kid", look: LOOK.pim, x: 14, y: 11, wander: true, talk: pimTalk },
      { id: "wen", name: "OLD WEN", walk: "lady", look: LOOK.wen, x: 5, y: 14, dir: 3, talk: wenTalk },
      { id: "nell", name: "NELL", walk: "kid", look: LOOK.nell, x: 12, y: 15, dir: 0, talk: nellTalk },
      { id: "abel", name: "ABEL", walk: "sailor", look: LOOK.abel, x: 9, y: 15, dir: 3, when: () => !flag("lampsDone") || flag("bossDone"), talk: abelTalk },
      { id: "jory", name: "JORY", walk: "sailor", look: LOOK.fisher, x: 19, y: 13, wander: true, talk: joryTalk },
      { id: "lass", name: "MARA", walk: "lady", look: LOOK.lady2, x: 16, y: 7, wander: true, talk: maraTalk },
      { id: "hesper", name: "HESPER", walk: "elder", look: LOOK.hesper, x: 21, y: 12, dir: 1, when: () => flag("dimmed") && !flag("bossDone"), talk: hesperTalk },
    ],
    things: [
      { kind: "lamp", n: 1, x: 9, y: 8, lit: () => lampLit(1), use: lightLamp },
      { kind: "lamp", n: 2, x: 10, y: 19, lit: () => lampLit(2), use: lightLamp },
      { kind: "lamp", n: 3, x: 16, y: 19, lit: () => lampLit(3), use: lightLamp },
      { kind: "sign", x: 16, y: 8, text: ["TALLOW BAY. Est. in the year of the Long Tide. North: the Bay Road. East: the lighthouse and our starwell. Lamps lit at dusk by the Lamplighters' Guild (Hesper and Rook)."] },
      { kind: "spot", x: 22, y: 11, use: wellLook },
      { kind: "spot", x: 23, y: 11, use: wellLook },
    ],
    triggers: [
      { x: 20, y: 12, w: 5, h: 1, when: () => flag("lampsDone") && !flag("dimmed"), run: dimming },
      { x: 7, y: 1, w: 2, h: 1, when: () => !flag("dimmed"), run: function* () {
        yield* say("rook", "The Bay Road... no. Hesper said straight home after the lamps.");
        yield* walk("me", "D");
      } },
    ],
    paint() {
      // the lighthouse on the point, and the starwell below it
      drawLighthouse(23 * 16 - 8, 9 * 16 - 56, !night() && (flag("lampsDone") || flag("bossDone")), frame());
      drawStarwell(22 * 16, 10 * 16, night() ? 0.15 : flag("lampsDone") && !flag("dimmed") ? 0.6 + Math.sin(frame() / 6) * 0.4 : 1);
      drawBoat(11 * 16 + 2, 16 * 16 + 2, 0);
      if (!flag("lampsDone") || flag("bossDone")) drawBoat(8 * 16 + 4, 17 * 16 + 6, 1);
      drawBoat(17 * 16 + 4, 17 * 16 + 2, 2);
    },
  },

  // ---------------------------------------------- Tilda's inn
  inn: {
    name: "THE SALT LANTERN INN", map: MAPS.inn, floor: "_", song: () => (night() ? SONGS.sad : SONGS.town),
    warps: [{ x: 4, y: 6, to: "bay", tx: 13, ty: 6, dir: 0 }],
    people: [
      { id: "tilda", name: "TILDA", walk: "lady", look: LOOK.tilda, x: 3, y: 1, dir: 0, still: true, talk: innTalk },
      { id: "guest", name: "SAILOR", walk: "sailor", look: LOOK.fisher2, x: 7, y: 4, dir: 2, talk: guestTalk },
    ],
    things: [
      { kind: "sign", x: 7, y: 2, text: ["A neatly made bed. The pillow smells of lavender."] },
      { kind: "sign", x: 9, y: 2, text: ["A neatly made bed. Someone has left a seashell on the pillow."] },
    ],
  },

  // ---------------------------------------------- Bram's shop
  shop: {
    name: "BRAM'S GOODS", map: MAPS.shop, floor: "_", song: () => (night() ? SONGS.sad : SONGS.town),
    warps: [{ x: 4, y: 6, to: "bay", tx: 19, ty: 6, dir: 0 }],
    people: [
      { id: "bram", name: "BRAM", walk: "folk", look: LOOK.bram, x: 4, y: 1, dir: 0, still: true, talk: shopTalk },
    ],
    things: [
      { kind: "sign", x: 0, y: 2, text: ["Rope, hooks, jars of pickled herring, and a book called FIFTY KNOTS AND WHAT THEY'RE FOR."] },
    ],
  },

  // ---------------------------------------------- Abel and Nell's house
  abel: {
    name: "ABEL'S HOUSE", map: MAPS.abel, floor: "_", song: () => (night() ? SONGS.sad : SONGS.town),
    warps: [{ x: 3, y: 5, to: "bay", tx: 3, ty: 12, dir: 0 }],
    things: [
      { kind: "sign", x: 1, y: 4, text: ["A note on the table: \"Nell, love: back by moonrise. Feed the cat. -Papa\". There's no cat in sight."] },
      { kind: "sign", x: 5, y: 2, text: ["Shells, sea glass, and a little carved boat with NELL painted on the side."] },
      { kind: "chest", x: 7, y: 3, id: "c_abel", item: "remedy", n: 1 },
    ],
  },

  // ---------------------------------------------- the Bay Road (open country)
  road: {
    name: "THE BAY ROAD", map: MAPS.road, floor: ".", song: SONGS.road, bg: "road",
    warps: [
      { x: 7, y: 23, to: "bay", tx: 7, ty: 1, dir: 0 },
      { x: 8, y: 23, to: "bay", tx: 8, ty: 1, dir: 0 },
      { x: 24, y: 3, to: "cave1", tx: 9, ty: 14, dir: 1 },
    ],
    // tall grass (;) is where wild things wait
    wild: { groups: ["wisp1", "crab", "gulls", "crabwisp", "gullwisp", "wisps"] },
    hint: "Walking in tall grass can start a battle. Hold {B} to run.",
    people: [
      { id: "lune", name: "LUNE", walk: "lady", look: LOOK.girl, x: 12, y: 12, dir: 0, talk: luneTalk },
    ],
    things: [
      { kind: "chest", x: 13, y: 1, id: "c_road1", item: "tonic", n: 2 },
      { kind: "chest", x: 19, y: 12, id: "c_road2", gold: 40 },
      { kind: "chest", x: 25, y: 22, id: "c_road3", item: "jar", n: 2 },
      { kind: "chest", x: 2, y: 9, id: "c_road4", gear: "oilskin" },
      { kind: "sign", x: 3, y: 12, text: ["WEST: GREENMARSH, 2 days.  SOUTH: TALLOW BAY.  NORTH-EAST: the Seacliff Caves. (Locals keep out. Tide comes in fast.)"] },
      { kind: "sign", x: 10, y: 15, text: ["TALLOW BAY, just south. Mind the gulls: they've gone strange."] },
      { kind: "spot", x: 0, y: 13, use: logLook },
      { kind: "spot", x: 0, y: 14, use: logLook },
      { kind: "spot", x: 27, y: 17, use: graveLook },
    ],
  },

  // ---------------------------------------------- Seacliff Caves
  cave1: {
    name: "SEACLIFF CAVES", map: MAPS.cave1, floor: "%", theme: "cave", song: SONGS.cave, bg: "cave",
    warps: [
      { x: 8, y: 15, to: "road", tx: 24, ty: 4, dir: 0 },
      { x: 9, y: 15, to: "road", tx: 24, ty: 4, dir: 0 },
      { x: 10, y: 15, to: "road", tx: 24, ty: 4, dir: 0 },
      { x: 9, y: 2, to: "cave2", tx: 7, ty: 13, dir: 1 },
    ],
    wild: { all: true, groups: ["cave1", "cave2", "cave4", "wisps", "crabs", "cave3"] },
    things: [
      { kind: "save", x: 12, y: 13 },
      { kind: "chest", x: 17, y: 3, id: "c_cave1", item: "ether", n: 1 },
      { kind: "chest", x: 3, y: 10, id: "c_cave2", item: "tonic", n: 3 },
      { kind: "chest", x: 2, y: 4, id: "c_cave3", gear: "bell" },
    ],
    enter: function* () {
      if (flag("inCaves")) return;
      setFlag("inCaves");
      yield* say("maren", "Smells like a drowned library in here.");
      yield* say("rook", "It's so dark...");
      yield* say("maren", "Then stay near your lantern, lamp kid. That crystal there hums. Touch it: they say old crystals like that remember you, if you get lost.");
    },
  },
  cave2: {
    name: "SEACLIFF CAVES", map: MAPS.cave2, floor: "%", theme: "cave", song: SONGS.cave, bg: "cave",
    warps: [
      { x: 6, y: 14, to: "cave1", tx: 9, ty: 3, dir: 0 },
      { x: 7, y: 14, to: "cave1", tx: 9, ty: 3, dir: 0 },
      { x: 8, y: 14, to: "cave1", tx: 9, ty: 3, dir: 0 },
      { x: 9, y: 14, to: "cave1", tx: 9, ty: 3, dir: 0 },
      { x: 7, y: 0, to: "cave3", tx: 3, ty: 12, dir: 1 },
      { x: 8, y: 0, to: "cave3", tx: 4, ty: 12, dir: 1 },
    ],
    wild: { all: true, groups: ["cave1", "cave2", "cave3", "cave5", "cave4"] },
    hint: "Walk into a stone to push it.",
    things: [
      { kind: "plate", x: 4, y: 4, solid: false },
      { kind: "plate", x: 11, y: 4, solid: false },
      { kind: "rock", x: 4, y: 7 },
      { kind: "rock", x: 9, y: 10 },
      { kind: "gate", x: 7, y: 3, open: () => flag("gateOpen") },
      { kind: "gate", x: 8, y: 3, open: () => flag("gateOpen") },
      { kind: "sign", x: 3, y: 3, text: ["Old fishers' marks, scratched in the rock: TWO STONES ON THE SEA-GLASS, AND THE TIDE GATE OPENS.", "Under it, smaller: (stuck? walk out and back in, and the stones roll home)"] },
    ],
    setup() {   // once the gate is open, the stones stay on their plates
      if (!flag("gateOpen")) return;
      const rocks = things.filter((t) => t.kind === "rock"), plates = things.filter((t) => t.kind === "plate");
      rocks.forEach((r, i) => { r.x = plates[i].x; r.y = plates[i].y; r.px = r.x * 16; r.py = r.y * 16; });
    },
    pushed() {
      const plates = things.filter((t) => t.kind === "plate");
      if (flag("gateOpen") || !plates.every((p) => things.some((r) => r.kind === "rock" && r.x === p.x && r.y === p.y))) return;
      run(function* () {
        yield* wait(16);
        setFlag("gateOpen");
        sfx(SFX.gate);
        shake(3, 20);
        yield* say(null, "The sea-glass flares... and with a long grind, the tide gate sinks into the floor.");
        yield* say("maren", "Huh. Somebody built this. A long time ago, somebody wanted people to come down here.");
      }());
    },
  },
  cave3: {
    name: "THE DARK REACH", map: MAPS.cave3, floor: "%", theme: "deep", song: SONGS.cave, bg: "cave", dark: true,
    warps: [
      { x: 3, y: 13, to: "cave2", tx: 7, ty: 1, dir: 0 },
      { x: 4, y: 13, to: "cave2", tx: 8, ty: 1, dir: 0 },
      { x: 20, y: 1, to: "hollow", tx: 5, ty: 10, dir: 1 },
    ],
    wild: { all: true, groups: ["cave5", "cave6", "cave7", "cave2", "cave4"] },
    things: [
      { kind: "carving", x: 8, y: 3, use: carvingLook },
      { kind: "chest", x: 4, y: 9, id: "c_glass", gear: "glass" },
      { kind: "chest", x: 18, y: 10, id: "c_shell", item: "shell", n: 1 },
      { kind: "chest", x: 12, y: 5, id: "c_cave4", item: "ember", n: 1 },
      { kind: "save", x: 16, y: 2 },
    ],
    enter: function* () {
      if (flag("lantern")) return;
      yield* wait(20);
      yield* say("rook", "I can't see my own hands.");
      yield* say("maren", "Rook. You're a lamplighter. Your lantern.");
      yield* say("rook", "Right. Right!");
      setFlag("lantern");
      sfx(SFX.lamp);
      yield* flash(6);
      yield* say(null, "ROOK turns up the lantern's wick. The dark backs away a little.");
    },
  },
  hollow: {
    name: "THE DROWNED HOLLOW", map: MAPS.hollow, floor: "%", theme: "deep", bg: "boss",
    song: () => (flag("bossDone") ? SONGS.cave : -1),
    warps: [
      { x: 5, y: 11, to: "cave3", tx: 20, ty: 2, dir: 0 },
      { x: 6, y: 11, to: "cave3", tx: 20, ty: 2, dir: 0 },
    ],
    people: [
      { id: "corwin", name: "???", walk: "sailor", look: LOOK.corwin, x: 6, y: 6, dir: 0, ghostly: true, when: () => !flag("bossDone") },
    ],
    triggers: [{ x: 4, y: 9, w: 4, h: 1, when: () => !flag("bossDone"), run: bossScene }],
    paint() {
      // the root of the bay's starwell: light pouring up out of the pool
      const t = frame(), k = flag("bossDone") ? 1 : 0.35 + Math.sin(t / 9) * 0.1;
      const x = 6 * 16, y = 4 * 16 + 8;
      for (let i = 0; i < 6; i++) {
        const a = t / 30 + i, r = 10 + i * 3;
        pset(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.5, k > 0.5 ? 13 : 21);
      }
      circfill(x, y, 5 * k + 2, k > 0.5 ? 12 : 20);
      circfill(x, y, 3 * k + 1, k > 0.5 ? 13 : 21);
      if (!flag("bossDone")) for (let i = 0; i < 4; i++) {   // light being drained toward the ghost
        const p = ((t + i * 10) % 40) / 40;
        pset(lerp(x, 6 * 16 + 8, p), lerp(y, 6 * 16 + 8, p), 21);
      }
    },
  },
};

// ---------- little drawings for the town ----------
function drawStarwell(x, y, bright) {
  // a stone ring, 32x32, and the light inside it
  circfill(x + 16, y + 16, 15, 1);
  circfill(x + 16, y + 16, 14, 3);
  circfill(x + 16, y + 16, 11, 2);
  const glow = bright > 0.5;
  circfill(x + 16, y + 16, 10, glow ? 20 : 18);
  circfill(x + 16, y + 16, Math.max(1, 7 * bright), glow ? 13 : 19);
  circfill(x + 16, y + 16, Math.max(0, 4 * bright), glow ? 5 : 20);
  for (let i = 0; i < 8; i++) {
    const a = i * PI / 4;
    pset(x + 16 + Math.cos(a) * 13, y + 16 + Math.sin(a) * 13, 4);
  }
  if (bright > 0.3) for (let i = 0; i < 3; i++) {
    const p = ((frame() + i * 20) % 60) / 60;
    pset(x + 10 + i * 6, y + 14 - p * 20, p < 0.7 ? 13 : 12);
  }
}
function drawBoat(x, y, kind) {
  const b = Math.round(Math.sin(frame() / 20 + kind) * 1.5);
  y += b;
  const hull = [27, 7, 19][kind];
  for (let j = 0; j < 6; j++) line(x + j, y + 6 + j, x + 26 - j, y + 6 + j, j === 0 ? 28 : j === 5 ? 26 : hull);
  line(x - 1, y + 6, x + 27, y + 6, 0);
  line(x + 13, y - 10, x + 13, y + 6, 26);
  if (kind !== 2) for (let j = 0; j < 12; j++) line(x + 14, y - 9 + j, x + 14 + j * 0.8, y - 9 + j, 4);
  for (let i = 0; i < 3; i++) pset(x + 4 + i * 9 + ((frame() >> 4) & 1), y + 12 + b, 21);
}

// ---------- lamps ----------
function lampLit(n) { return flag("bossDone") || (flag("lamp" + n) && !flag("dimmed")); }
function* lightLamp(t) {
  if (flag("dimmed") && !flag("bossDone")) return yield* say(null, "You try to light the lamp. The flame catches, then shrinks to nothing, as if it forgot how to burn.");
  if (lampLit(t.n)) return yield* say(null, "The lamp burns warm and steady.");
  if (!flag("metHesper")) return yield* say(null, "A harbor lamp, cold and dark. Hesper will want them lit at dusk.");
  setFlag("lamp" + t.n);
  sfx(SFX.lamp);
  t.glow = 30;
  yield* say(null, "You hook the lamp's little door open and touch the wick with flame. It catches. (" + litCount() + " of 3)");
  if (litCount() < 3) return;
  setFlag("lampsDone");
  yield* say("rook", "And that's three! The whole harbor's glowing.");
  yield* pan(22, 9);
  yield* say(null, "Out on the point, the starwell flickers. Once. Twice.");
  yield* panBack();
  yield* say("rook", "Huh. It's never done that before. I'd better go and look.");
}
function* wellLook() {
  if (night()) return yield* say(null, "The starwell is a dull gray puddle. It's hard to remember what it looked like lit.");
  yield* say(null, "The bay's starwell. Its light moves like warm water, and makes you think of the first time you saw snow.");
}

// ---------- the Dimming ----------
function* dimming() {
  yield* face("me", "U");
  song(-1);
  yield* pan(22, 10);
  yield* say(null, "The starwell's light shrinks, the way a candle does in a draft.");
  yield* say("rook", "Hey... hey, no. Don't go out. Please don't go out!");
  shake(3, 30);
  yield* flash(10);
  setFlag("dimmed");
  theme("night");
  song(SONGS.sad);
  yield* wait(30);
  yield* say(null, "Every lamp in the harbor goes dark at once. Then shapes rise out of the well: cold, drifting things, with eyes like wet stones.");
  yield* panBack();
  const r = yield* battle("wisps", { bg: "town", noRun: true, intro: [
    "Two BRINE WISPS rise from the well! Wisps are lost thoughts, and lost thoughts burn.",
    "TIP: choose SKILL, then FLARE. Fire hits them where they're WEAK: it does extra damage and knocks them back in the turn order (the strip at the top).",
  ] });
  song(SONGS.sad);
  yield* say("rook", "(panting) What... what were those?");
  // Maren arrives from the west
  const m = makeActor({ id: "maren", name: "MAREN", walk: "maren", look: LOOK.maren, x: 15, y: 12, dir: 3 });
  actors.push(m);
  yield* walk("maren", "RRRR", 2);
  yield* face("me", "L");
  yield* say("maren", "You! Lamp kid! Did that well just go out?");
  yield* say("rook", "Who are you?");
  yield* say("maren", "Maren Halloway. Cartographer. ROYAL cartographer, technically. Former. It's a long story and you don't have the clearance.");
  yield* say("maren", "Look at this. My map of the coast. I drew every line of it myself, three years ago. Now watch Tallow Bay.");
  yield* say(null, "On the map, the ink of the harbor is fading. Streets go pale. The docks disappear. Then, slowly, some of it comes back. Not all.");
  yield* say("maren", "Every town I've passed where the well went dark, it starts to vanish from my maps. Then out of people's heads.");
  yield* say("rook", "Odo forgot how to bake bread this morning. And Pim couldn't remember the end of the lamplighter song...");
  yield* say("maren", "It starts small.");
  // Hesper hurries over
  const h = makeActor({ id: "hesper", name: "HESPER", walk: "elder", look: LOOK.hesper, x: 17, y: 13, dir: 3 });
  actors.push(h);
  yield* walk("hesper", "RRR", 1);
  yield* say("hesper", "Rook! Are you hurt?! ...Oh. Oh, no. Not here. Not our well.");
  yield* say("hesper", "Listen, both of you. A starwell drinks from a deep root, the way a tree drinks water. This one's root runs under the cliffs. The Seacliff Caves.");
  yield* say("hesper", "If the light is going out, something down there is drinking it.");
  yield* say("maren", "Then that's where I'm going. My map says the light is running downhill, toward those cliffs.");
  // Nell runs up
  const n = makeActor({ id: "nell2", name: "NELL", walk: "kid", look: LOOK.nell, x: 14, y: 13, dir: 3 });
  actors.push(n);
  yield* walk("nell2", "RRRRR", 2);
  yield* say("NELL", "Master Hesper! Papa's boat isn't back! The lighthouse is dark! How will he find the harbor?");
  yield* say("hesper", "(quietly) He won't, child. Not without the light.");
  yield* say("rook", "Then I'll light it again. I'll go to the caves.");
  yield* say("hesper", "Rook, you're an apprentice. You won't go down to the cellar without a candle.");
  yield* say("rook", "...I know. I'm going anyway.");
  yield* say("hesper", "Stubborn. Always have been, since the night I found you on the lighthouse steps, wrapped in a sail and holding a lit match.");
  yield* say("hesper", "...Hm. Funny. I've told that story a hundred times, and tonight I can't remember what the weather was.");
  yield* say("hesper", "Take these. And take her with you, if she'll go.");
  give("tonic", 3); give("ember", 1);
  sfx(SFX.chest);
  yield* say(null, "Got TONIC x3 and an EMBER!");
  yield* say("maren", "I go where the map goes. Fine. Try to keep up, lamp kid.");
  yield* join("maren");
  actors.splice(actors.indexOf(n), 1);
  const hh = actor("hesper");
  if (hh) { hh.talk = hesperTalk; hh.home = [hh.x, hh.y]; }
  yield* say(null, "MAREN's SURVEY shows a foe's HP and weak spots. Her PIN SHOT pushes a foe's turn back.");
  yield* say(null, "The Seacliff Caves: north out of town on the Bay Road, then east to the cliffs.");
}

// ---------- the boss ----------
function* bossScene() {
  yield* face("me", "U");
  yield* wait(20);
  song(SONGS.sad);
  yield* say(null, "A man stands at the pool. He's made of seawater and moonlight, and the starwell's light runs into him like water down a drain.");
  yield* say("corwin", "Don't. Don't come any closer. It's warm. Do you know how long it's been since I was warm?");
  yield* say("maren", "Rook, he's drinking the well!");
  yield* say("corwin", "I waited on the rocks for my Ada. Every night, a lamp in the window, so she'd find her way. And then I was in the water, and nobody came.");
  yield* say("corwin", "Nobody ever even said my name again. So let them forget. Let them ALL forget, like they forgot me.");
  yield* say("rook", "You don't have to do this!");
  yield* say("corwin", "Then come and make me STOP.");
  shake(4, 30);
  yield* flash(8);
  const r = yield* battle("boss1", { bg: "boss", noRun: true, intro: flag("knowName")
    ? ["The TIDEWRAITH rises from the pool!", "(Hold on to the name you read on the wall.)"]
    : ["The TIDEWRAITH rises from the pool!", "TIP: Light hurts it most. GUARD when you're low: it halves damage and gets some MP back."] });
  setFlag("bossDone");
  const c = actor("corwin");
  song(SONGS.sad);
  if (flag("namedCorwin")) {
    yield* say("corwin2", "Corwin. Corwin Ash. ...Somebody remembered.");
    yield* say("corwin2", "Tell... no. Ada's long gone, isn't she. Then tell the KEEPER. Tell the Keeper I kept the lamp lit, like they asked.");
  } else {
    yield* say("corwin", "Forgotten... again...");
    yield* say("corwin", "...tell the KEEPER... I kept the lamp lit... like they asked...");
  }
  for (let i = 0; i < 40; i++) { if (c) c.cut = i / 40; yield; }
  if (c) c.show = false;
  yield* say("rook", "The Keeper? He knew the Keeper?");
  yield* say("maren", "Rook. The pool. Look at the pool.");
  yield* say(null, "Light is welling up from the deep root, slow and gold. Without thinking, ROOK kneels and puts a hand in it.");
  sfx(SFX.name);
  yield* flash(20);
  song(SONGS.title);
  yield* card(["A voice, like a lamp being lit:", "", "\"Remember for me, little light.\"", "", "\"Remember for all of us.\""], 320);
  yield* fadeIn();
  yield* say("maren", "Rook? ROOK. You went white as chalk. What happened?");
  yield* say("rook", "I saw someone. Holding a lantern like mine. They knew my name... and I think I knew theirs, for a second.");
  yield* say("maren", "...Let's get you home.");
  yield* fadeOut();
  loadArea("bay", 20, 12, 1);
  yield* homecoming();
}

// ---------- home again ----------
function* homecoming() {
  song(SONGS.town);
  const h = makeActor({ id: "hesper", name: "HESPER", walk: "elder", look: LOOK.hesper, x: 21, y: 13, dir: 2, talk: hesperTalk });
  actors.push(h);
  yield* fadeIn();
  yield* say(null, "By the time they climb out of the caves, the sky over Tallow Bay is going pink.");
  yield* pan(22, 6);
  yield* say(null, "The lighthouse burns again. Out on the water, one by one, sails turn for home.");
  yield* pan(10, 16);
  yield* say("NELL", "PAPA!!");
  yield* say("abel", "Saw the light come back on, clear as day. Followed it all the way in. Who do I thank?");
  yield* panBack();
  yield* face("me", "R");
  yield* say("hesper", "You did it, Rook. You relit a starwell. Nobody but the Keeper has ever done that.");
  yield* say("hesper", "...How did you know how?");
  yield* say("rook", "I don't know. I just... remembered.");
  yield* say("maren", "My map's coming back too. Look: Tallow Bay, every street, ink as dark as the day I drew it.");
  yield* say("maren", "But look here. Greenmarsh. And Bellreach, up on the cliffs. And the capital... they're all going pale.");
  yield* say("hesper", "Then other wells are dying. And no Keeper is coming to save them.");
  yield* say("rook", "Then I'll go. Somebody has to remember how to light them.");
  yield* say("maren", "WE'll go. Somebody has to draw the map.");
  yield* fadeOut();
  yield* card(["#END OF CHAPTER 1", "", "", "TO BE CONTINUED IN", "CHAPTER 2: ROOTS THAT REMEMBER"], 360);
  setFlag("chapter1");
  healAll();
  loadArea("bay", 21, 12, 3);
  yield* fadeIn();
  const yes = yield* ask(null, "Save your game?", ["YES", "NO"]);
  if (yes === 0) { saveGame(); sfx(SFX.save); yield* say(null, "Saved. Tallow Bay is yours to explore. The fallen oak on the Bay Road will clear in Chapter 2."); }
}

// ---------- the townsfolk ----------
function* hesperTalk() {
  if (!flag("metHesper")) {
    setFlag("metHesper");
    yield* say("hesper", "There you are. Sleep well? Good. Listen: something's not right tonight.");
    yield* say("hesper", "Odo forgot how to bake bread this morning. Thirty years he's made the same loaf. And this afternoon I forgot where I keep the wick-key. I've kept it on the same hook for forty years.");
    yield* say("rook", "Maybe everybody's just tired?");
    yield* say("hesper", "Maybe. Light the three harbor lamps, there's a good lamplighter. One in the square, and one at the end of each dock.");
    yield* say("hesper", "And keep these in your pocket. Never know.");
    give("tonic", 2);
    yield* say(null, "Got TONIC x2!");
    yield* say("hesper", "Then come straight home. The bay feels... thin, tonight.");
    return;
  }
  if (flag("bossDone")) return yield* say("hesper", "The Keeper's lantern, in my apprentice's hands. I always knew you were something, Rook. I just didn't know what.");
  if (flag("dimmed")) return yield* say("hesper", "I'll keep watch over the well. Go on, and come back to me. Rest at Tilda's if you're hurt, and buy what you need at Bram's.");
  if (flag("lampsDone")) return yield* say("hesper", "All three? Good. ...Did the starwell just flicker? Go and look, would you?");
  yield* say("hesper", "The lamps, Rook! The square, and the two docks.");
}
function* odoTalk() {
  if (flag("bossDone")) {
    if (!flag("odoBread")) { setFlag("odoBread"); give("tonic", 2); yield* say("ODO", "Flour, water, salt, and a song while it rises! It all came back this morning. Here, have a warm one."); return yield* say(null, "Got TONIC x2! (It's bread. It heals just as well.)"); }
    return yield* say("ODO", "Never forgetting that recipe again. I wrote it on the wall. And the ceiling.");
  }
  if (night()) return yield* say("ODO", "Did I... have a shop? There's flour all over my hands, and I don't know why.");
  yield* say("ODO", "Flour, water, salt... and then what? Thirty years I've baked every morning, Rook, and today my hands just... stopped.");
}
function* pimTalk() {
  if (flag("bossDone")) return yield* say("PIM", "Lamplighter, lamplighter, light the lamp, find your way, the Keeper comes on a starry day! I remembered the end!");
  if (night()) return yield* say("PIM", "Lamplighter, lamplighter, la la la... What's a lamplighter?");
  yield* say("PIM", "Lamplighter, lamplighter, light the lamp, find your way... the Keeper comes... um. How does the end go?");
}
function* wenTalk() {
  if (flag("q_wen_done")) return yield* say("OLD WEN", "Aldo used to sing to the boats. Terrible voice. The fish loved it.");
  if (flag("graveRead") && flag("q_wen")) {
    yield* say("rook", "Wen... I found a stone on the cliffs. ALDO PELL. He sang to the sea.");
    yield* say("OLD WEN", "Aldo. ALDO! Oh, how could I... Forty years, and it slipped away like a fish.");
    yield* say("OLD WEN", "Thank you, dear. He'd want you to have this. He said it was lucky. He was very wrong about most things, but maybe not this.");
    giveGear("lucky");
    setFlag("q_wen_done");
    sfx(SFX.chest);
    return yield* say(null, "Got the LUCKY SHELL! (A charm: more critical hits. Wear it from the GEAR menu.)");
  }
  setFlag("q_wen");
  yield* say("OLD WEN", "Mending nets, dear. My husband taught me this knot. He was a fisherman, and he sang to the... oh.");
  yield* say("OLD WEN", "What was his name? Forty years married, and I can't... He's buried up on the cliff by the Bay Road, looking at the sea. Silly old woman.");
}
function* nellTalk() {
  if (flag("q_nell_done")) return yield* say("NELL", "La, la-la... the light comes on, the boats come home. Mama would be proud of my singing. Papa says I'm too loud.");
  if (flag("bossDone")) return yield* say("NELL", "Papa's home! He says he followed the lighthouse all the way. You did that, didn't you?");
  if (flag("dimmed")) {
    if (has("shell") && flag("q_nell")) {
      take("shell");
      yield* say(null, "You hold the SINGING SHELL to Nell's ear.");
      yield* say("NELL", "...That's it. That's Mama's song! \"The light comes on, the boats come home...\" I remember all of it now!");
      yield* say("NELL", "Here. Mama tied this round my finger so I'd remember things. I think you need it more than me.");
      giveGear("thread");
      setFlag("q_nell_done");
      sfx(SFX.chest);
      return yield* say(null, "Got the RED THREAD! (A charm: wards off FOG. Wear it from the GEAR menu.)");
    }
    setFlag("q_nell");
    return yield* say("NELL", "Mama used to sing a song to bring Papa home safe. I've been trying all night, and I can't remember it. Not one word.");
  }
  yield* say("NELL", "Papa's going out for the dusk mackerel. He says the lighthouse always brings him home.");
}
function* abelTalk() {
  if (flag("bossDone")) return yield* say("abel", "Rook! Hesper says you went into the Seacliff Caves for us. I owe you a boat ride, any time you like.");
  yield* say("abel", "Evening, Rook! Light 'em bright. I'll be back before the moon's up.");
}
function* joryTalk() {
  if (flag("bossDone")) return yield* say("JORY", "Best catch in a month this morning. And I found my house on the first try!");
  if (night()) return yield* say("JORY", "Couldn't find my own front door just now. Had to count the doors from the end of the street.");
  yield* say("JORY", "Funny thing. Walked down to the boats and forgot why I'd come. Thirty years a fisherman.");
}
function* maraTalk() {
  if (flag("bossDone")) return yield* say("MARA", "People are saying it was you who relit the well. The apprentice! Hesper's grinning like a cat.");
  if (night()) return yield* say("MARA", "It's so dark. I keep thinking I've left something on the stove, but I don't own a stove.");
  yield* say("MARA", "Evening, lamplighter. My grandmother said starwells were stars that fell asleep. Silly, isn't it? ...Isn't it?");
}
function* innTalk() {
  yield* say("TILDA", night() ? "Can't sleep either? I've got beds, at least. Nobody's forgotten how to sleep yet." : "Welcome to the Salt Lantern!");
  const a = yield* ask("TILDA", "A night's rest is 10 GOLD. Heals everyone, and I'll keep your place (it saves your game).", ["REST", "NO THANKS"]);
  if (a !== 0) return yield* say("TILDA", "Suit yourself, love.");
  if (G.gold < 10) return yield* say("TILDA", "Ah. You're a bit short, love. Come back with 10.");
  G.gold -= 10;
  yield* fadeOut();
  song(-1);
  sfx(SFX.save);
  healAll();
  yield* wait(60);
  nowSong = -1;
  song(typeof area.song === "function" ? area.song() : area.song);
  yield* fadeIn();
  saveGame();
  yield* say("TILDA", "Rested? Good. (Your game is saved.)");
}
function* guestTalk() {
  if (night()) return yield* say("SAILOR", "Was meant to sail for Bellreach at dawn. Can't remember the way. Bellreach. Bell... something.");
  yield* say("SAILOR", "Bram's got the best rope on this coast. Terrible jokes, though.");
}
function* shopTalk() {
  yield* say("BRAM", night() ? "Still open. Somebody's got to keep the shop, even if I keep forgetting the prices." : "What can I get you? Quick, now, I'm closing at moonrise.");
  yield* shopping("BRAM'S GOODS", ["tonic", "ether", "remedy", "ember", "jar", "hook", "ashbow", "oilskin"]);
  yield* say("BRAM", "Come back soon. If I forget your face, remind me.");
}
function* luneTalk() {
  yield* say("LUNE", "A peddler on the Bay Road at night? I'd be out of my mind. And yet, here we both are.");
  yield* shopping("LUNE'S PACK", ["tonic", "remedy", "jar", "ember"]);
}
function* logLook() {
  yield* say(null, "A great oak has fallen across the road west. Greenmarsh lies beyond it.");
  if (flag("bossDone")) yield* say("maren", "We'll need an axe, or a very large friend. (The way west opens in CHAPTER 2.)");
}
function* graveLook() {
  setFlag("graveRead");
  yield* say(null, "A small stone, facing the sea: ALDO PELL. HE SANG TO THE SEA, AND THE SEA SANG BACK. BELOVED OF WEN.");
  if (flag("q_wen") && !flag("q_wen_done")) yield* say("rook", "Aldo Pell. I have to tell Wen.");
}
function* carvingLook() {
  yield* say(null, "Words, scratched deep into the rock: CORWIN ASH, OF THE MERRY WREN. I WAIT FOR ADA. I KEEP THE LAMP LIT.");
  yield* say(null, "Below, newer, in a shakier hand: DOES ANYONE REMEMBER ME");
  if (!flag("knowName")) {
    setFlag("knowName");
    yield* say("rook", "Corwin Ash. ...I'll remember you.");
    yield* say("maren", "Huh. Who'd come all the way down here to wait for someone?");
  }
}
`;
