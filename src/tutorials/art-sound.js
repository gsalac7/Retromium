// =====================================================================
//  ART AND SOUND: reading lessons on the SPRITES, SFX and MUSIC tabs,
//  pixel art at tiny sizes, and writing melodies for a 4-channel chip.
//
//  ['pixels', { items: [{ rows, pal, caption }] }] draws a little picture:
//  each digit in rows picks a color from pal (master color numbers,
//  null = see-through). ['try', code] examples can be run and edited.
// =====================================================================

const lesson = (id, title, summary, doc) => ({ id, title, genre: 'Art & sound', level: 'Read me', summary, doc });

// Master colors used in the pictures (see the COLORS chart in the cheat sheet)
const K = 0, DGRAY = 1, WHITE = 5, DRED = 7, RED = 8, PINK = 9, BROWN = 10, ORANGE = 11, YELLOW = 12,
  DGREEN = 14, GREEN = 15, LGREEN = 16, NAVY = 18, BLUE = 19, SKY = 20, SKIN = 29, TAN = 28, DBROWN = 26, MBROWN = 27;

// A small knight, used in a few pictures
const KNIGHT = ['00111100', '01222210', '01232310', '01222210', '00111100', '01333310', '01333310', '01100110'];

export const ART_SOUND = [
  // -------------------------------------------------------------------
  lesson('a-sprites', 'The sprite editor', 'A tour of the SPRITES tab: tools, sizes, palettes, flags and the sheet.', [
    ['h1', 'The sprite editor'],
    ['p', 'Everything you see in a Retromium game (heroes, enemies, coins, walls, letters on a sign) is made of <b>sprites</b>: little 8×8 pictures stored on a <b>sheet</b> of 256 of them. The SPRITES tab is where you draw them. Here is what each part does.'],
    ['table', [
      ['Part', 'What it does'],
      ['<b>Big canvas</b>', 'The sprite you\'re drawing, zoomed in. Left-click draws with the chosen color, <b>right-click erases</b> (draws color 0).'],
      ['<b>SPRITE number</b>', 'Which sprite is open. This is the number you use in code: <code>spr(5, x, y)</code>.'],
      ['<b>SIZE 8 / 16 / 32</b>', 'Edit one sprite, a 2×2 block (16×16 pixels) or a 4×4 block (32×32) as one picture.'],
      ['<b>DRAW</b>', 'PEN (one pixel at a time), LINE, BOX and FILL (pour paint into an area of one color).'],
      ['<b>CHANGE</b>', 'MIRROR (swap left and right), UPSIDE DOWN, and TURN (a quarter turn).'],
      ['<b>MOVE</b>', 'The arrows nudge the whole picture by one pixel.'],
      ['<b>EDIT</b>', 'UNDO, COPY, PASTE and CLEAR. Cleared something by mistake? UNDO brings it back.'],
      ['<b>SHEET</b>', 'All 256 sprites. Click one to open it.'],
      ['<b>PALETTES</b>', '8 palettes of 4 colors each. Click a palette row to give the sprite that palette; click a swatch to draw with that color.'],
      ['<b>ALL COLORS</b>', 'The console\'s 32 colors. Click a color in a palette row, then click one here to change it.'],
      ['<b>FLAGS</b> (click to unfold)', '8 on/off switches per sprite, for your code to read, e.g. "this tile is solid".'],
      ['<b>ANIMATION PREVIEW</b> (click to unfold)', 'Plays the open sprite and the next ones on the sheet in a loop, so you can check a walk cycle. ONION shows the previous frame faintly while you draw.'],
      ['<b>MORE SHEETS</b> (click to unfold)', 'For big games: 8 sheets of 256 sprites, with one on screen at a time. See the lesson <i>More than 256 sprites</i>.'],
    ]],

    ['h2', 'Four colors per sprite'],
    ['p', 'A sprite doesn\'t store colors. It stores the numbers <b>0, 1, 2 and 3</b>, and the sprite\'s <b>palette</b> says what color each number is. Number 0 is always see-through, so every sprite really has 3 colors plus "nothing".'],
    ['pixels', { items: [
      { rows: KNIGHT, pal: [null, DGRAY, SKY, YELLOW], caption: 'palette: dark, blue, yellow' },
      { rows: KNIGHT, pal: [null, DGRAY, RED, YELLOW], caption: 'same drawing, a red palette' },
      { rows: KNIGHT, pal: [null, DGRAY, GREEN, PINK], caption: 'and a green one' },
    ] }],
    ['p', 'That\'s the oldest trick in console games: draw an enemy once, then make the stronger version a different color with a different palette. In code you can do this without touching the sprite: <code>spr(1, x, y, { pal: 3 })</code> draws sprite 1 with palette 3.'],
    ['tip', 'Because changing a palette recolors every sprite that uses it, plan your palettes: one for the hero, one for enemies, one for the ground, and so on. The tutorial carts list their palettes at the bottom of each file; have a look.'],

    ['h2', 'Big sprites are neighbours on the sheet'],
    ['p', 'Every sprite is 8×8, but a 16×16 character is just 4 sprites next to each other on the sheet. With SIZE set to 16, the canvas shows the block as one picture, and the tools work across all four. Draw it with:'],
    ['code', `spr(32, x, y, { w: 2, h: 2 });   // sprites 32, 33, 48 and 49 as one 16x16 picture`],
    ['p', 'The sheet is 16 sprites wide, so the sprite below number <code>n</code> is <code>n + 16</code>. Keep a big sprite\'s blocks together and nothing else in its square.'],

    ['h2', 'Flags: telling the code what a tile means'],
    ['p', 'Click the colored flag buttons 0-7 to switch flags on for the open sprite. Flags do nothing by themselves; your code reads them with <code>fget(n, flag)</code>. Most games use flag 0 for "solid":'],
    ['code', `const tile = mget(flr(x / 8), flr(y / 8));   // which sprite is on the map here?
if (fget(tile, 0)) { /* it's a wall: don't walk through it */ }`],
    ['p', 'In the MAP tab, turn on the flags overlay to see which tiles have which flags.'],

    ['h2', 'Shortcuts'],
    ['table', [
      ['Key', 'Does'],
      ['<b>1 2 3 4</b>', 'pick color slot 0-3'],
      ['<b>P L R F</b>', 'pen, line, box, fill'],
      ['<b>H / V</b>', 'mirror / upside down'],
      ['<b>[ ]</b>', 'previous / next sprite'],
      ['<b>Ctrl+C / V / Z</b>', 'copy, paste, undo (Ctrl+Shift+Z redoes)'],
      ['<b>Right-click</b>', 'erase'],
    ]],

    ['h2', 'Organising your sheet'],
    ['ul', [
      'Leave <b>sprite 0 empty</b>: map tile 0 means "nothing here".',
      'Put <b>animation frames side by side</b> (walk 1, walk 2, walk 3). Then the code can count: <code>spr(16 + frame, x, y)</code>.',
      'Group things: characters in one row, map tiles in another, items and UI in another. Future you will thank you.',
      'Use COPY and PASTE to start a new frame from the last one, then change just a few pixels.',
    ]],
    ['p', 'Ready to draw something good? The next lesson is all about pixel art at this tiny size.'],
  ]),

  // -------------------------------------------------------------------
  lesson('a-pixelart', 'Pixel art for tiny sprites', 'How to make 8×8 and 16×16 pictures that read well: silhouettes, light, outlines, tiles and animation.', [
    ['h1', 'Pixel art for tiny sprites'],
    ['p', 'An 8×8 sprite has 64 pixels. That\'s fewer than the letters in this paragraph! At this size every single pixel matters, and the usual drawing instincts (lots of detail, smooth shading) work against you. These are the habits pixel artists use instead.'],

    ['h2', '1. Silhouette first'],
    ['p', 'Before any detail, fill in the <b>shape</b> with one color. If you can tell what it is from the silhouette alone, you\'re most of the way there. If you can\'t, no amount of shading will save it.'],
    ['pixels', { items: [
      { rows: ['00111100', '01111110', '11111111', '11111111', '00011000', '00011000', '00111100', '00000000'], pal: [null, DGRAY], caption: 'silhouette: clearly a mushroom' },
      { rows: ['00222200', '02233220', '22222332', '11111111', '00033000', '00033000', '00333300', '00000000'], pal: [null, DRED, RED, WHITE], caption: 'then color: cap, spots, stem' },
    ] }],
    ['tip', 'Exaggerate! Make the important features too big: huge eyes, a chunky sword, a big hat. Real proportions look like mush at 8 pixels.'],

    ['h2', '2. Pick one light direction'],
    ['p', 'Decide where the light comes from (top-left is the classic choice) and stick to it in every sprite. Use your three colors as <b>dark, middle and light</b>: light on the sides facing the light, dark on the sides facing away.'],
    ['pixels', { items: [
      { rows: ['00111100', '01222210', '12233221', '12333321', '12333321', '12233221', '01222210', '00111100'], pal: [null, NAVY, BLUE, SKY], caption: '"pillow shading": dark rim all round. Looks flat.' },
      { rows: ['00222200', '02333320', '23332221', '23322221', '23222211', '22222111', '02211110', '00111100'], pal: [null, NAVY, BLUE, SKY], caption: 'light from the top-left: looks round' },
    ] }],

    ['h2', '3. Outlines help sprites stand out'],
    ['p', 'A dark outline separates a character from any background. On small sprites, use your darkest color (slot 1 is a good habit) for the outline. You can leave the outline off on the side facing the light for a softer look.'],
    ['pixels', { items: [
      { rows: ['00222200', '02333320', '02323320', '02333320', '00222200', '02222220', '02222220', '02200220'], pal: [null, DGRAY, LGREEN, SKIN], bg: GREEN, caption: 'no outline: melts into the grass' },
      { rows: KNIGHT, pal: [null, DGRAY, LGREEN, SKIN], bg: GREEN, caption: 'outlined: easy to see' },
    ] }],

    ['h2', '4. Contrast with the background'],
    ['p', 'Things the player must notice (the hero, enemies, coins, bullets) should be <b>brighter or more colorful</b> than the background. Backgrounds should be darker and calmer. A quick test: squint at your screen. Whatever stands out is what the player will notice first.'],
    ['pixels', { items: [
      { rows: ['00033000', '00333300', '03333330', '33322333', '03333330', '00333300', '00033000', '00000000'], pal: [null, null, ORANGE, YELLOW], bg: DGREEN, caption: 'a bright coin on a dark ground' },
      { rows: ['00033000', '00333300', '03333330', '33322333', '03333330', '00333300', '00033000', '00000000'], pal: [null, null, GREEN, LGREEN], bg: GREEN, caption: 'a green coin on green: lost' },
    ] }],

    ['h2', '5. Faces and details: one pixel at a time'],
    ['p', 'Eyes are usually just one or two pixels. A single pixel moved up or down changes the whole expression. Try it: draw a face, then move one eye pixel and see how the mood changes. Leave out anything that doesn\'t read; suggest it instead (one bright pixel on a sword reads as "shiny").'],
    ['pixels', { items: [
      { rows: ['00111100', '01222210', '12322321', '12222221', '12322321', '12233221', '01222210', '00111100'], pal: [null, DBROWN, YELLOW, DGRAY], caption: 'happy' },
      { rows: ['00111100', '01222210', '12222221', '12322321', '12222221', '12233221', '01222210', '00111100'], pal: [null, DBROWN, YELLOW, DGRAY], caption: 'unsure: same face, mouth moved' },
      { rows: ['00111100', '01222210', '13222231', '12322321', '12222221', '12333321', '01222210', '00111100'], pal: [null, DBROWN, YELLOW, DGRAY], caption: 'angry: eyebrows' },
    ] }],

    ['h2', '6. Avoid stray pixels and jaggies'],
    ['ul', [
      '<b>Orphan pixels</b>: single pixels floating on their own look like noise. Remove them or connect them.',
      '<b>Jaggies</b>: curves look smoothest when the steps follow a pattern, like 3-2-1 or 2-2-2. Uneven steps (3-1-2) look bumpy.',
      '<b>Doubles</b>: lines should be one pixel thick. Where a line turns a corner, avoid "L" clumps of extra pixels.',
    ]],
    ['pixels', { items: [
      { rows: ['00000000', '11100000', '00011000', '00000110', '00000001', '00000001', '00000000', '00000000'], pal: [null, WHITE], bg: NAVY, caption: 'even steps 3-2-2-1: smooth' },
      { rows: ['00000000', '11000000', '00111100', '00000010', '00000011', '00000001', '00000000', '00000000'], pal: [null, WHITE], bg: NAVY, caption: 'uneven steps: bumpy' },
    ] }],

    ['h2', '7. Tiles that repeat'],
    ['p', 'Map tiles sit side by side, so the left edge must match the right edge and the top must match the bottom. Avoid one eye-catching detail per tile: repeated 100 times, it makes an obvious grid pattern. Make two or three versions of common tiles (plain grass, grass with a flower) and mix them. The MAP tab\'s <b>RANDOM</b> button does the mixing for you: drag across the versions on the sheet, switch RANDOM on, and paint.'],
    ['p', 'Draw things that should hide the player (treetops, roofs, the top of an arch) as separate tiles and paint them on the map\'s <b>TOP</b> layer. In code, draw <code>map()</code>, then your sprites, then <code>maptop()</code>, and the hero walks behind them.'],
    ['pixels', { scale: 6, items: [
      { rows: Array(16).fill(0).map((_, y) => ['22212222', '22222212', '21222222', '22222122', '22122222', '22222221', '22221222', '12222222'][y % 8].repeat(2)), pal: [null, DGREEN, GREEN], caption: 'grass: 4 copies of one tile, no seams' },
      { rows: Array(16).fill(0).map((_, y) => ['11111111', '12222212', '12222212', '33333333', '22121111', '22122222', '22122222', '33333333'][y % 8].repeat(2)), pal: [null, MBROWN, TAN, DBROWN], caption: 'bricks: rows offset by half a brick' },
    ] }],

    ['h2', '8. Dithering: mixing two colors'],
    ['p', 'With only a few colors, a checkerboard of two colors looks like a third color in between. Use it for gradients like a sunset sky, or for texture. Use it sparingly: too much dithering looks noisy, especially when things move.'],
    ['pixels', { scale: 6, items: [
      { rows: ['1111111111111111', '1111111111111111', '1212121212121212', '2121212121212121', '2222222222222222', '2222222222222222', '2323232323232323', '3232323232323232', '3333333333333333', '3333333333333333'], pal: [null, NAVY, DRED, ORANGE], caption: 'a sunset, from 3 colors' },
    ] }],

    ['h2', '9. Animation: few frames, big changes'],
    ['p', 'Two frames are enough for a walk, as long as the difference is clear. Move whole parts (legs apart, then together) rather than nudging single pixels. A tiny <b>bob</b> (the body one pixel lower in the second frame) adds a lot of life.'],
    ['pixels', { items: [
      { rows: KNIGHT, pal: [null, DGRAY, SKY, YELLOW], caption: 'frame 1' },
      { rows: ['00000000', '00111100', '01222210', '01232310', '01222210', '00111100', '01333310', '00111100'], pal: [null, DGRAY, SKY, YELLOW], caption: 'frame 2: down a pixel, legs together' },
    ] }],
    ['code', `// switch frames every 8 frames while walking
const f = moving ? flr(frame() / 8) % 2 : 0;
spr(16 + f, x, y, { flipX: facingLeft });`],
    ['tip', 'Flip instead of drawing twice: draw a character facing right, and use <code>{ flipX: true }</code> when it walks left.'],

    ['h2', 'A practice plan'],
    ['ul', [
      'Draw 5 items at 8×8: a key, a heart, a potion, a coin, a sword. Silhouette first each time.',
      'Draw one character at 16×16 with a 2-frame walk.',
      'Make a grass tile and a wall tile and paint a room with them in the MAP tab. Do they repeat nicely?',
      'Recolor your character with two other palettes for enemies.',
      'Look at the tutorial carts\' sprites in the SPRITES tab and copy one pixel by pixel. Copying is how everyone learns.',
    ]],
  ]),

  // -------------------------------------------------------------------
  lesson('a-sheets', 'More than 256 sprites: sheets and bank()', 'Big games need more tiles than one sheet holds. Swap in a new sheet for each area, the way real handhelds did.', [
    ['h1', 'More than 256 sprites'],
    ['p', 'One sheet holds 256 sprites. That\'s plenty for a small game, but a bigger one with a town, a forest, a cave and a castle soon runs out. Retromium gives every cart <b>8 sheets</b> (0 to 7). Only <b>one is on screen at a time</b>, and your game swaps in another with <code>bank()</code>.'],

    ['h2', 'How real handhelds did it'],
    ['p', 'Old handhelds had two kinds of memory for pictures:'],
    ['table', [
      ['Memory', 'On a real handheld', 'In Retromium'],
      ['<b>Video memory</b>', 'A tiny chip the screen draws from. It held a few hundred tiles, no more.', 'The sheet on screen: 256 sprites. <code>spr()</code>, <code>map()</code> and <code>fget()</code> all use it.'],
      ['<b>The cartridge</b>', 'Much bigger. It held every tile in the game, but the screen couldn\'t draw from it directly.', 'All 8 sheets, saved in your cart.'],
    ]],
    ['p', 'When the hero walked into a cave, the game copied the cave tiles from the cartridge into video memory. That\'s why the screen often went dark for a moment between areas: the game was loading the new tiles. <code>bank(n)</code> does the same thing: it copies sheet <code>n</code> onto the screen\'s sheet.'],

    ['h2', 'Drawing on another sheet'],
    ['ul', [
      'In the SPRITES tab, unfold <b>MORE SHEETS</b> under the sheet. Faded buttons are empty sheets.',
      'Click a sheet number. The SHEET title shows which one you\'re on, and everything you draw goes on that sheet.',
      'The <b>MAP tab shows the open sheet too</b>, so you can paint your cave with cave tiles. Its tile label says <b>SHEET 2</b> while sheet 2 is open.',
    ]],
    ['tip', 'The map only stores tile <b>numbers</b>. Tile 40 might be grass on sheet 0 and a rock wall on sheet 2. Which one you see depends on the sheet that\'s loaded. So give each area its own part of the map, and remember which sheet it uses.'],

    ['h2', 'Swapping sheets in code'],
    ['p', 'Every game starts on sheet 0. Call <code>bank(n)</code> when the player enters a new area. A fade hides the swap, just like on the real thing:'],
    ['code', `const cave = {
  init() {
    bank(2);              // load the cave tiles (sheet 2)
  },
  draw() {
    cls(0);
    map(64, 0, 0, 0);     // the cave is in the right half of the map
    spr(1, hero.x, hero.y);
  },
};

// when the hero steps on the cave door:
scene(cave, "fade");`],
    ['p', '<code>bank()</code> with nothing in the brackets says which sheet was loaded last, if you need to check.'],

    ['h2', 'Keep your hero on every sheet'],
    ['p', 'If <code>bank(2)</code> swapped all 256 sprites, you\'d need a copy of your hero, coins and hearts on every sheet. Instead, give it a range: <code>bank(2, 64, 255)</code> swaps <b>only sprites 64 to 255</b> and leaves 0 to 63 alone. A good plan for a big game:'],
    ['table', [
      ['Sprites', 'What goes there', 'Which sheet'],
      ['<b>0-63</b>', 'The hero, items, hearts, letters: things every area needs', 'Sheet 0 only'],
      ['<b>64-255</b>', 'The tiles and enemies of one area', 'A different sheet for each area'],
    ]],
    ['code', `bank(0);            // the town: everything from sheet 0
bank(2, 64, 255);   // the cave: same hero, cave scenery
bank(3, 64, 255);   // the castle: same hero, castle scenery`],
    ['p', 'Real games did this too. The hero\'s tiles stayed in video memory the whole game while the scenery around them changed.'],

    ['h2', 'Good to know'],
    ['ul', [
      '<b>Flags come with the sheet.</b> A tile can be solid on one sheet and not on another. If your game changed a flag with <code>fset()</code>, loading the sheet again puts back the flags you set in the SPRITES tab.',
      '<b>Palettes are shared.</b> All 8 sheets use the same 8 palettes, so <code>setpal()</code> changes colors on every sheet.',
      '<b>Swapping is fast</b> (about 17,000 numbers copied), but it belongs at a door or a scene change, not in the middle of drawing.',
      '<b>Empty sheets can\'t be loaded.</b> <code>bank(5)</code> on a sheet you never drew on stops the game with a message saying so.',
      '<b>Small games don\'t need this at all.</b> If your game fits on one sheet, never call <code>bank()</code> and nothing changes.',
    ]],
  ]),

  // -------------------------------------------------------------------
  lesson('a-sfx', 'Making sound effects', 'The SFX tab step by step, and recipes for jumps, coins, lasers, explosions and more.', [
    ['h1', 'Making sound effects'],
    ['p', 'A sound effect in Retromium is a tiny piece of music: up to <b>32 steps</b>, each with its own <b>pitch</b> and <b>volume</b>, played one after another very quickly on one <b>instrument</b>. You draw the pitch and volume as two graphs in the SFX tab, and play it in your game with <code>sfx(n)</code>.'],

    ['h2', 'The parts of the SFX tab'],
    ['table', [
      ['Part', 'What it does'],
      ['<b>Slot list</b> (left)', '32 effects, numbered 0-31. The number is what <code>sfx(n)</code> plays.'],
      ['<b>SOUND</b>', 'The instrument: PULSE 12% / 25% / 50% / 75% (buzzy to hollow), WAVE (the shape from the MUSIC tab) or NOISE (hiss and crunch).'],
      ['<b>PITCH graph</b>', 'Drag to draw how high each step is. Higher on the graph is a higher note.'],
      ['<b>VOLUME graph</b>', 'Drag to draw how loud each step is. Right-drag to silence steps.'],
      ['<b>SPEED</b>', 'How many frames each step lasts. 1 is very fast; 6 is slow. Total time = steps × speed ÷ 60 seconds.'],
      ['<b>LENGTH</b>', 'How many steps play. Steps past the length are grayed out.'],
      ['<b>PRESETS</b>', 'Ready-made effects to start from: LASER, JUMP, COIN, HIT, BOOM, POWERUP, BLIP, HURT.'],
    ]],
    ['p', 'Press <b>Space</b> (or ▶ PLAY) to hear it, and <b>[ ]</b> to move between slots.'],

    ['h2', 'How sounds "feel"'],
    ['ul', [
      '<b>Pitch going up</b> feels positive: jumping, collecting, powering up. <b>Going down</b> feels negative or final: falling, getting hurt, a laser fading away.',
      '<b>The volume shape matters most.</b> A sudden start and quick fade sounds like a hit or a pluck. A slow fade sounds like an echo or explosion.',
      '<b>Short is better.</b> Most game sounds are under a quarter of a second. You\'ll hear them hundreds of times!',
      '<b>Noise</b> is for anything without a clear note: hits, explosions, footsteps, doors.',
    ]],

    ['h2', 'Recipes'],
    ['p', 'Pick an empty slot, then follow a recipe. Afterwards, change things and listen: these are starting points, not rules.'],
    ['table', [
      ['Sound', 'Instrument', 'Speed / length', 'Pitch', 'Volume'],
      ['<b>Jump</b>', 'PULSE 50%', '2 / 10', 'a straight line rising from low-middle', 'start loud, fade to nothing'],
      ['<b>Coin</b>', 'PULSE 25%', '3 / 8', 'two flat notes: 2 steps at one height, then the rest 5 higher', 'fairly loud, fading'],
      ['<b>Laser</b>', 'PULSE 25%', '2 / 12', 'starts high, falls fast in a straight line', 'loud, fading'],
      ['<b>Explosion</b>', 'NOISE', '3 / 24', 'starts middle, sinks slowly', 'loud at once, long slow fade'],
      ['<b>Hit / punch</b>', 'NOISE', '2 / 6', 'flat, middle-high', 'loud, fast fade'],
      ['<b>Power-up</b>', 'PULSE 50%', '2 / 24', 'a staircase that climbs: up, up, up, then repeat a bit higher', 'steady'],
      ['<b>Menu blip</b>', 'PULSE 50%', '2 / 3', 'flat, middle', 'quick fade'],
      ['<b>Hurt</b>', 'PULSE 12%', '2 / 10', 'falling, zig-zagging up and down', 'loud, fading'],
      ['<b>Footstep</b>', 'NOISE', '1 / 3', 'low', 'soft, quick fade'],
      ['<b>Door / thud</b>', 'NOISE', '3 / 8', 'low and falling', 'loud, fast fade'],
      ['<b>Alarm</b>', 'PULSE 50%', '6 / 8', 'high, low, high, low', 'steady'],
    ]],
    ['tip', 'The PRESETS are made exactly like these recipes. Click one, look at its two graphs, then change it a bit. Studying them is the fastest way to learn.'],

    ['h2', 'Using effects in your game'],
    ['code', `if (btnp("a") && onGround) { vy = -4; sfx(0); }   // jump sound
if (gotCoin) sfx(1);
sfx(2, 3);   // play effect 2 on channel 3 instead of its usual one`],
    ['p', 'Effects play on a channel of the sound chip: noise effects on channel 3, wave effects on channel 2, pulse effects on channel 1 (PULSE 2). While an effect plays, music on that channel goes quiet, and it comes back afterwards. That\'s how old consoles did it, and why it\'s smart to put your <b>melody on PULSE 1</b>: your effects won\'t interrupt it.'],

    ['h2', 'Tips'],
    ['ul', [
      'Make important sounds <b>distinct</b>: the player should know what happened with their eyes closed.',
      'Sounds that happen constantly (shooting, footsteps) should be <b>quiet and short</b>. Save loud for big moments.',
      'Make 2-3 versions of a common sound (slots 4, 5, 6) and pick one at random: <code>sfx(4 + rndi(3))</code>. It stops sounding repetitive.',
      'Always test sounds <b>in the game</b>. A sound that seems great alone can be annoying the 50th time.',
    ]],
  ]),

  // -------------------------------------------------------------------
  lesson('a-music', 'Your first song', 'The MUSIC tab step by step: drums, bass, melody and harmony, regions and repeats.', [
    ['h1', 'Your first song in the MUSIC tab'],
    ['p', 'The MUSIC tab is laid out like the music programs professionals use, called <b>DAWs</b> (digital audio workstations). If you\'ve never made music before, don\'t worry: we\'ll build a song one layer at a time.'],

    ['h2', 'The parts of the screen'],
    ['table', [
      ['Part', 'What it does'],
      ['<b>Transport</b> (top)', '⏮ go to the start, ▶ play, ■ stop, ⟳ cycle (loop the selected region while you work). The green display shows <b>bar . beat . step</b>, the tempo (BPM) and the song number.'],
      ['<b>Tracks</b>', 'The 4 channels of the sound chip: PULSE 1, PULSE 2, WAVE and NOISE. <b>M</b> mutes a track and <b>S</b> solos it (hear only that one) while you listen. The bar under each name lights up when it plays.'],
      ['<b>Arrangement</b>', 'Regions laid out in time, left to right. The song plays them in order. Drag a region to move it. Click <b>+ NEW REGION</b> at the end to add one.'],
      ['<b>Piano roll</b>', 'The notes of the selected region and track. Pitch goes up the side (the piano keys), time goes across.'],
      ['<b>Velocity</b>', 'Under the piano roll: how loud each note is. Drag the bars up and down.'],
      ['<b>Inspector</b> (right)', 'Settings for the region, the track (duty, wave shape) and the selected note (volume, effect).'],
    ]],

    ['h2', 'Time: steps, beats and bars'],
    ['p', 'Each column in the piano roll is a <b>step</b> (a 16th note). 4 steps make a <b>beat</b> (what you tap your foot to), and 4 beats make a <b>bar</b>. A region is 32 steps: <b>2 bars</b>. The BPM is how many beats per minute: 120 is a relaxed walk, 160 is energetic.'],
    ['code', `| beat 1  | beat 2  | beat 3  | beat 4  | beat 1  | ...
 1 2 3 4   5 6 7 8   9 . . .  13 . . .   17 ...       <- steps
|<---------------- bar 1 -------------->|<--- bar 2 ...`],

    ['h2', 'Step 1: a drum beat (NOISE)'],
    ['p', 'Start with rhythm. Click the NOISE lane in the first region, then in the piano roll:'],
    ['ul', [
      '<b>Kick</b> (a low thump): a short low note (around C2) on steps 1 and 9: the first and third beats.',
      '<b>Snare</b> (a crack): a short middle note (around C4) on steps 5 and 13: beats 2 and 4.',
      '<b>Hi-hat</b> (a tick): very short high notes (C6 or higher) on every other step in between.',
      'Set NEW NOTES to <b>1/16</b> so the drums are short. Copy the bar pattern into the second bar too.',
    ]],
    ['p', 'Press ▶. You have a beat! Turn on ⟳ cycle to loop it while you work.'],

    ['h2', 'Step 2: a bass line (WAVE)'],
    ['p', 'The bass is the low foundation. Click the WAVE lane. Use low notes (octave 2 or 3) and keep it simple: one note per beat, or longer notes that change every bar. Try A2 for bar 1 and F2 for bar 2. Bass that lands on the same steps as the kick drum sounds tight and punchy.'],
    ['tip', 'The WAVE track plays the shape drawn in the inspector. TRI (triangle) is a soft, round bass; SAW is buzzy and bright; SQR is hollow. Draw your own shape and listen to how it changes.'],

    ['h2', 'Step 3: a melody (PULSE 1)'],
    ['p', 'Now the tune people will hum. Click PULSE 1 and use octaves 4 and 5. If you don\'t know what notes to use, start with only the <b>white keys</b> from A to A (the A minor scale): it\'s almost impossible to sound wrong. The next lesson has lots of tricks for writing melodies.'],
    ['p', 'You can also <b>type</b> notes: with the piano roll open, the keys <b>Z S X D C V G B H N J M</b> play a piano octave (Z = C, S = C#, X = D ...). Each note is written at the ▼ marker, which then moves forward. Change the octave with <b>[ ]</b>.'],

    ['h2', 'Step 4: harmony or echo (PULSE 2)'],
    ['p', 'The fourth track adds richness. Two easy options:'],
    ['ul', [
      '<b>Echo</b>: copy the melody, move every note 2-3 steps later, and turn the velocity down. It sounds like it\'s bouncing off walls.',
      '<b>Harmony</b>: play notes 3 or 4 white keys below the melody, at the same times.',
    ]],
    ['p', 'Remember that sound effects often borrow PULSE 2, so keep the important parts on the other tracks.'],

    ['h2', 'Step 5: arrange the song'],
    ['p', 'One region is only 2 bars. Build a longer song from it:'],
    ['ul', [
      '<b>REPEAT</b> adds the same region again, <b>linked</b>: it\'s the same pattern (the regions show ∞), so changing one changes both. Perfect for a chorus.',
      '<b>COPY</b> adds a new pattern that starts as a copy. Change it for a variation, like a different ending.',
      '<b>+ NEW</b> adds an empty region for a new section.',
      'Drag regions in the arrangement to reorder them.',
    ]],
    ['p', 'A common shape is <b>A A B A</b>: a main part twice, something different, then the main part again. Two regions can already be a whole loop for a game level.'],

    ['h2', 'Step 6: play it in your game'],
    ['code', `function init() {
  music(0);       // play song 0 (the number in the transport display)
}
// music() with no number stops the music`],
    ['p', 'Tick <b>LOOP IN GAME</b> so the song starts again when it ends. Most game music loops forever, so make the end lead smoothly back into the beginning.'],

    ['h2', 'Shortcuts'],
    ['table', [
      ['Key / mouse', 'Does'],
      ['<b>Click</b> the grid', 'add a note (drag right to make it longer)'],
      ['<b>Drag</b> a note / its right edge', 'move it / change its length'],
      ['<b>Right-click</b> or Alt-click', 'delete a note'],
      ['<b>↑ ↓</b> (Shift: an octave)', 'move the selected note up or down'],
      ['<b>← →</b>', 'move the selected note in time (or move the ▼ marker)'],
      ['<b>Space</b> / <b>Enter</b>', 'play or stop / back to the start'],
      ['<b>Shift+C</b>', 'cycle on/off'],
      ['<b>Tab</b>', 'next track'],
      ['<b>Ctrl+C / V / Z</b>', 'copy / paste a whole region, undo (Ctrl+Shift+Z redoes)'],
    ]],
    ['p', 'Prefer the classic grid where time runs down the page? Switch to <b>TRACKER</b>. Both views edit the same notes.'],
  ]),

  // -------------------------------------------------------------------
  lesson('a-melody', 'Writing melodies', 'Tips and tricks for catchy tunes on a 4-channel chip: scales, rhythm, repetition, chords and chip tricks.', [
    ['h1', 'Writing melodies: tips and tricks'],
    ['p', 'You don\'t need to know music theory to write a good game tune. A few simple rules get you most of the way. Each example below plays on the console; press <b>▶ RUN</b> and listen. They use <code>play(channel, notes, options)</code>, which plays a list of notes from code: a note name plays, <code>-</code> holds the last note a step longer, <code>.</code> is a rest. Each step is an 8th note.'],

    ['h2', '1. Use a scale: the "safe" notes'],
    ['p', 'A <b>scale</b> is a set of notes that sound good together. The easiest one is <b>C major</b>, which is just the white keys: C D E F G A B. Stay on the white keys and nothing will clash.'],
    ['try', `play(0, "C4 D4 E4 F4 G4 A4 B4 C5 - - .", { bpm: 140 });

function draw() {
  cls(1);
  print("C MAJOR: THE WHITE KEYS", 30, 68, 5);
}`],
    ['p', 'Even safer is the <b>pentatonic scale</b>: just 5 notes, C D E G A. Every combination of these sounds pleasant. Run this a few times: it makes a <i>random</i> melody each time, and they all sound fine!'],
    ['try', `const SAFE = ["C4", "D4", "E4", "G4", "A4", "C5"];   // the C pentatonic scale
const notes = [];
for (let i = 0; i < 16; i++) notes.push(rnd(1) < 0.2 ? "-" : SAFE[rndi(SAFE.length)]);
play(0, notes.join(" "), { bpm: 150, loop: true });

function draw() {
  cls(1);
  print("A RANDOM PENTATONIC TUNE", 28, 60, 5);
  print("RUN AGAIN FOR ANOTHER ONE", 26, 72, 3);
}`],
    ['tip', 'Want something sadder or more mysterious? Use <b>A minor</b>: the same white keys, but start and end on A instead of C. The A minor pentatonic is A C D E G.'],

    ['h2', '2. Rhythm first'],
    ['p', 'Clap or tap the rhythm before you choose notes. A melody with an interesting rhythm on one note is catchier than a boring rhythm with great notes. Mix long and short notes, and leave <b>rests</b> (silence): they give the tune room to breathe.'],
    ['try', `// the same two notes, with a rhythm: already a hook
play(0, "E4 . E4 E4 . C4 E4 - G4 - - - G3 - - -", { bpm: 150 });`],

    ['h2', '3. Repeat, then change'],
    ['p', 'Our brains love repetition, but too much is boring. The classic trick is <b>call and response</b>: play an idea (the call), play it again with a different ending (the response). It\'s like a question and its answer.'],
    ['try', `const call = "C4 E4 G4 E4 F4 - D4 -";      // the question: ends up in the air
const answer = "C4 E4 G4 E4 D4 - C4 -";    // the answer: comes home to C
play(0, call + " " + answer, { bpm: 140 });`],
    ['ul', [
      '<b>End on the "home" note</b> (C in C major, A in A minor) to sound finished. End anywhere else to sound like it continues.',
      'Use the <b>A A B A</b> shape across regions: idea, idea, something new, idea.',
      'Repeat a phrase a few notes higher for a lift (a <b>sequence</b>).',
    ]],

    ['h2', '4. Mostly steps, a few leaps'],
    ['p', 'Melodies that move to the <b>next</b> note of the scale (a step) are smooth and singable. Big jumps (leaps) are exciting, but too many sound random. A nice habit: after a big leap, step back the other way.'],
    ['try', `// steps, one leap up to C5, then stepping back down
play(0, "C4 D4 E4 D4 C4 - G4 - C5 - B4 A4 G4 - - .", { bpm: 140 });`],

    ['h2', '5. Chords on a chip: arpeggios'],
    ['p', 'Each track can only play one note at a time, so how do chiptunes play chords? They play the notes of the chord one after another, <b>very fast</b>. This is an <b>arpeggio</b>, and it\'s the signature chiptune sound. The three notes of a chord are every other white key: C E G (C major), A C E (A minor), F A C (F major), G B D (G major).'],
    ['try', `// four chords, each as a fast arpeggio: C, A minor, F, G
const arp = (a, b, c) => [a, b, c, b, a, b, c, b].join(" ");   // the chord's notes, twice
play(1, [arp("C4", "E4", "G4"), arp("A3", "C4", "E4"), arp("F3", "A3", "C4"), arp("G3", "B3", "D4")].join(" "), { bpm: 360, loop: true, vol: 0.3 });

function draw() { cls(1); print("C - AM - F - G", 52, 68, 5); }`],
    ['p', 'C, A minor, F, G is one of the most-used chord loops in pop music. Write a melody over it using notes from each chord while it plays.'],

    ['h2', '6. Bass and melody together'],
    ['p', 'A bass line playing the first note of each chord, under a melody, already sounds like a song. Notice how the melody often lands on a note from the chord at the start of each bar.'],
    ['try', `play(2, "C3 - - - C3 - - - A2 - - - A2 - - - F2 - - - F2 - - - G2 - - - G2 - - -", { bpm: 150, loop: true, vol: 0.6 });
play(0, "E4 - G4 - C5 - B4 G4 A4 - - E4 C4 - - - F4 - A4 - C5 - A4 - G4 - B4 - D5 - - -", { bpm: 150, loop: true, vol: 0.4 });
play(3, "C2 . C7 . C4 . C7 . C2 . C7 C2 C4 . C7 .", { bpm: 150, loop: true, vol: 0.3, decay: true });

function draw() { cls(1); print("BASS + MELODY + DRUMS", 36, 68, 5); }`],

    ['h2', '7. Chip tricks'],
    ['table', [
      ['Trick', 'How to do it in the MUSIC tab'],
      ['<b>Echo</b>', 'copy the melody to PULSE 2, two or three steps later, with lower velocity'],
      ['<b>Fatter lead</b>', 'the same melody on both pulse tracks, one with duty 12% and one with 50%'],
      ['<b>Octave bass</b>', 'alternate a bass note with the same note an octave higher: A2 A3 A2 A3. Instant energy'],
      ['<b>Staccato</b>', 'set a note\'s EFFECT to "short" for bouncy, clipped notes'],
      ['<b>Slides</b>', '"slide up" / "slide down" bend a note by an octave: great for drum fills, swoops and lasers'],
      ['<b>Fade</b>', '"fade out" makes a note die away like a plucked string or a bell'],
      ['<b>Duty changes</b>', 'use 50% for the verse and 12% or 25% for the chorus: a new "instrument" for free'],
      ['<b>Drum fill</b>', 'on the last beat of a section, put snare notes on every step, rising in pitch'],
    ]],

    ['h2', '8. Fitting the game'],
    ['ul', [
      '<b>Tempo sets the mood</b>: 80-100 BPM feels calm or sad, 120-140 adventurous, 150+ urgent.',
      '<b>Minor</b> (A C D E G) sounds dark or serious; <b>major</b> (C D E G A) sounds bright and happy.',
      'Menu and town music: calm, loops without getting tiring. Action music: drums, fast bass, short loops.',
      'Leave room for sound effects: keep the melody on PULSE 1, and don\'t make the music so busy that effects get lost.',
      'Make the <b>end of the loop flow into the start</b>: end on a note that leads back to the first one.',
    ]],

    ['h2', 'Practice'],
    ['ul', [
      'Write 4 notes using only the pentatonic scale. Repeat them, changing the last note.',
      'Put the C - Am - F - G arpeggio on PULSE 2 and write a melody over it on PULSE 1.',
      'Take a melody you know (a nursery rhyme, a birthday song) and work out its notes in the piano roll by ear. This is how many musicians learned.',
      'Open the tutorial carts that have music (Neon Runner, Emberfall, Wisp Warden) and look at their songs in the MUSIC tab.',
    ]],
  ]),
];
