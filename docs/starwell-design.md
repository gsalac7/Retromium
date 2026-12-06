# STARWELL: story and design outline

A ~5-hour story RPG for Retromium's DEMO GAMES. This file is the plan every
chapter is built against. Emberfall stays the small tutorial RPG.

**Status:** the engine and Chapter 1 are built (`src/tutorials/starwell/`).
Chapters 2-8 are still to come.

## The premise

Long ago, stars fell on the land of Vael and sank into the ground as
**starwells**: pools of light that keep the seasons turning, the lamps lit and,
it turns out, people's **memories** in place. Every spring a **Keeper** walks the
wells and relights them.

This spring the Keeper never came. One by one the wells are dimming. Where a
well goes dark, people start to forget: first small things (a recipe, a street
name), then big ones (a friend's face, a whole village's songs). Lighthouses
gutter. Ghosts made of forgotten things, the **Unremembered**, drift out of the
dark.

**Themes:** memory and grief. Is it kinder to forget what hurts? What do we owe
the people who remember us?

## The party (joins in this order)

| Who | Role in battle | Their story |
|---|---|---|
| **Rook**, lamplighter's apprentice | Lamplighter: lantern strikes, light and fire skills, the only one who can relight wells | Grew up in Tallow Bay with no memory of their parents. Earnest, stubborn, scared of the dark. **Secret:** Rook *is* a memory. The Keeper's last act was to give a memory a body, so that someone would remember how to light the wells. |
| **Maren Halloway**, ex-royal cartographer | Ranger: bow, traps, "Survey" shows enemy weaknesses | Sharp, funny, burned out. Her maps redraw themselves as the land forgets, and she's terrified her own work is lying to her. Joins in Ch1. |
| **Tobble**, a moss-and-stone garden guardian | Guardian: tank, taunts, "Root" shields the party | Asleep for 200 years under the Sunken Garden. Remembers Vael before the wells were tamed. Slow, kind, takes everything literally. Joins in Ch2. |
| **Sister Vey**, healer of the Order of the Quiet Bell | Healer: bell songs heal, cure and silence foes | Losing her faith. Learns that her Order caused the first Dimming 300 years ago and hid it. Joins in Ch3. |
| **Kestrel**, thief for the Ashen Court | Rogue: steals, poisons, acts twice when fast | A rival who steals well-shards in Ch3 and Ch4. Joins in Ch5 after the party saves her little brother, who has already forgotten her. |

Four fight at once; the fifth waits in reserve and can be swapped in.

## The antagonist

**Archivist Solenne**, keeper of the Royal Archive in the capital. Respected,
gentle, brilliant. Her daughter Ilsa died of a fever; Solenne could not stop
remembering. She has decided that grief is the real sickness, and plans to
drain every starwell into one **Perfect Memory** that she alone will hold, so
that nobody else ever has to remember loss. She isn't cruel: she truly believes
she's saving everyone. She also knew the Keeper. They were partners, once.

## Chapters (about 35-40 minutes each)

### 1. The Dimming (Tallow Bay, the Seacliff Caves)
- Rook lights the harbor lamps; the lighthouse well flickers. Fishermen forget the way home.
- Maren arrives, chasing a map that is erasing itself.
- Dungeon: the Seacliff Caves (tide pools, a pushable-rock puzzle).
- **Boss: the Tidewraith**, a drowned sailor nobody remembers. Defeated, it whispers a name: "Keeper."
- Rook relights their first well, and has a flash of someone else's memory.

### 2. Roots That Remember (Greenmarsh, the Sunken Garden)
- A marsh village where everyone has forgotten how to grow food.
- Wake Tobble; he remembers the Keeper "had a lantern like yours."
- Dungeon: the Sunken Garden (water-level switches, vine bridges).
- **Boss: the Rotbloom**, a giant flower feeding on forgotten seasons.

### 3. The Quiet Bell (Bellreach Abbey, the Cliff Stair)
- An abbey where the bells ring to keep memories in. Sister Vey joins.
- Kestrel steals a well-shard in the night. First chase.
- Hidden archive: the Order's secret. They once silenced a well to hide a crime, and the first Dimming followed.
- **Boss: the Bell Colossus**, the abbey's guardian, woken by Kestrel.

### 4. City of Lanterns (Vaelmont, the capital)
- The biggest town: shops, side quests, the Festival of Lights.
- Solenne welcomes the party, shows them the Keeper's half-burned journal, and seems an ally.
- Kestrel again; a rooftop chase. Then the frame-up: the party is arrested for stealing the city's well.
- Prison escape (a stealth section: guards with line of sight).
- **Boss: the Warden Engine.**
- Twist at the end: Solenne carries the stolen light out of the city.

### 5. Ashfall (the Glass Desert, the Oasis of Kites)
- A desert where a star fell wrong and turned the sand to glass.
- Kestrel's brother Pip, lost in the desert, no longer remembers her. The party helps her save him; she joins.
- In the starglass, Rook has **no reflection**. Nobody says anything. Yet.
- **Boss: the Glass Serpent.**

### 6. What the Sea Forgot (the Diving Bell, sunken Old Vael)
- A city drowned in the first Dimming. Its people still live their last day, over and over.
- The Keeper's fate: they gave their light to make Rook, and faded.
- Rook learns what they are. The party argues: if Rook relights the last well, will Rook still exist?
- Vey forgives her Order, or doesn't (a dialog choice that changes one line in the ending).
- **Boss: the Drowned Choir.**

### 7. The Hollow Crown (the Sky Archive)
- Solenne's floating archive, built from every book in Vael. Rooms are memories: walk through Ilsa's last birthday.
- Solenne drains the wells; the world goes gray.
- Tobble holds the archive's falling bridge so the party can cross. He survives, but forgets them, and must be re-befriended in the epilogue.
- **Boss: Solenne** (first form).

### 8. Starwell (the Heart of Vael)
- The first well, under the world. The final dungeon has one floor for each party member's memory.
- **Final boss: the Perfect Memory**, Solenne fused with every drained well. In the second phase she shows the party their worst memories.
- **Endings** (the player chooses):
  - **Light**: Rook becomes the new Keeper and the wells burn bright. Rook can't leave the well, but everyone remembers Rook.
  - **Dawn**: Rook breaks the wells so that memory is carried by people, not by magic. Rook fades, then appears in the epilogue as an ordinary person with no past, starting over in Tallow Bay. Maren draws a new map with Rook on it.
  - Either way, Solenne keeps one memory: Ilsa laughing. She chooses to keep it.

## Systems

- **Battles:** turn-based like Emberfall, with up to 4 heroes and up to 4 foes. Skills cost MP. Status effects: poison, sleep, silence, burn, guard. Weaknesses (fire, frost, light, storm). Bosses have phases.
- **Growth:** levels to about 30, skills learned by level, gear (weapon, armor, charm) from shops and chests.
- **Items:** tonic (HP), ether (MP), remedy (status), ember (revives).
- **World:** towns, dungeons, an overworld; a boat in Ch5 and the diving bell in Ch6 open new areas.
- **Dungeon puzzles:** pushable rocks, switches and water levels, dark rooms lit by Rook's lantern, the stealth prison.
- **Story:** a cutscene script system (move, face, say, wait, fade, set a flag), and story flags that change what NPCs say as the world forgets and remembers.
- **Saving:** save points and an inn save, in one save slot with `save()`.
- **Side content:** about 15 side quests (lost memories to return), optional bosses, a bestiary.

## Fitting it on the console

- **Maps:** the console's map (128×64) only holds a few areas at once, so each area is stored as text in the cart's code and written into the map with `mset()` when you enter it. There's no limit on how many areas there can be.
- **Sprites (256):** used for map tiles (recolored per region with palettes, as in Bloomdeep) and the 8×8 walking sprites.
- **Battle art:** heroes and monsters are 16×16 to 32×32 pictures stored as text in the code and drawn with `pset()`, so they don't use sprites at all. Monster families share drawings with different colors (about 14 drawings, about 40 monsters).
- **Music:** about 10 songs: town, overworld, dungeon, battle, boss, sad, final, ending.

## Build order (one chapter per session)

1. Engine: area loading, cutscene scripts, the battle system with 4 heroes and status effects, saving, and the code-drawn battle art. Plus Chapter 1.
2. Chapters 2 and 3.
3. Chapter 4 (the capital and the stealth prison).
4. Chapters 5 and 6.
5. Chapters 7 and 8, the endings and the epilogue.
6. Balance pass, side quests, the lesson walkthrough.
