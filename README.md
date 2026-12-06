# Retromium

A retro fantasy console for learning to make games. Code, sprites, the map and music live in one place. You make games for it the way people did on 80s and 90s hardware: a tiny screen, a fixed set of colors and a 4-channel sound chip. Lessons, a step-by-step build-along project and 18 example games teach you as you go.

![Retromium: the code editor with a hint for spr(), and the Coin Hop demo running on the handheld](docs/screenshots/code.png)

| | |
|---|---|
| ![The LEARN tab with the Star Catcher build-along project](docs/screenshots/learn.png) | ![Wisp Warden, a survivor-style demo game, choosing a level-up upgrade](docs/screenshots/wisp-warden.png) |
| **LEARN**: lessons, tips, challenges and a build-along project | **Wisp Warden**, one of 18 games to play and read |
| ![The sprite editor with the animation preview](docs/screenshots/sprites.png) | ![The map editor with the screen preview](docs/screenshots/map.png) |
| **SPRITES**: pixel editor, palettes, animation preview | **MAP**: tile painter with a real-size screen preview |
| ![The DAW-style music editor with a piano roll](docs/screenshots/music.png) | ![Cogworks, a factory automation demo game](docs/screenshots/cogworks.png) |
| **MUSIC**: arrangement, piano roll, instruments and drums | **Cogworks**, a factory that runs itself |

## Get it

- **In your browser:** <https://gsalac7.github.io/Retromium/>. Nothing to install.
- **Desktop app** for Mac, Windows and Linux: download it from the [latest release](https://github.com/gsalac7/Retromium/releases/latest). It works offline. The app isn't code-signed, so the first time on a Mac **right-click → Open**; on Windows click **More info → Run anyway**.

## Run it from the source

**As a desktop app** (Electron):

```sh
npm install
npm run app          # opens Retromium in its own window
npm run dist         # builds installers into dist/ (for the computer you're on)
```

**In the browser**: you need a local web server because the code uses ES modules, which browsers won't load from `file://`. Nothing to install:

```sh
npm run dev          # a tiny server in tools/dev-server.mjs, no packages needed
```

Then open <http://localhost:8080> in Chrome (or any modern browser). The server tells the browser to check for changed files on every reload, so edits to the code show up straight away. (Any static server works too, for example `python3 -m http.server 8080`, but the browser may then keep using old copies of files you've edited until you do a hard reload.)

Releases are built by GitHub Actions: pushing a tag like `v1.0.1` builds the Mac, Windows and Linux apps and attaches them to a release ([release.yml](.github/workflows/release.yml)). Every push to `main` updates the website ([pages.yml](.github/workflows/pages.yml)).

Run the headless tests with `npm test`. They boot every tutorial cart and play it with thousands of frames of random button mashing, they check that PUBLISH builds a working game and that an exported web folder loads back into the same cart and picks up edits, and they test sound effects, save data, the debugger hooks, screen filters and cartridge PNGs. They also build a full Cogworks factory through every goal, check the friendly error hints against real crashes, and make sure every LEARN challenge fails with its starter code and passes with a correct answer.

## Learn by making games

The quickest way in is the **EXAMPLES** button: every game that comes with Retromium, one click to play. Then press STOP and look around the editors to see how it's made.

The **LEARN** tab starts with **BASICS**: reading lessons for people who have never made a game. They cover what a game loop is, pixels and coordinates, just enough JavaScript, movement, collisions, game states, animation and "juice", the editors, sound, randomness, debugging, saving and sharing, designing a first game, and a glossary.

Then **BUILD ALONG**: write a whole game yourself, *Star Catcher*, in 11 small steps (paint the sky, move a basket, catch falling stars, dodge rocks, game over, sound, a saved high score, sparks and screen shake). Each step explains one idea and is checked before the next one opens, and your code carries over from step to step. When you finish, put the game in a cart of its own.

Next come **TIPS AND TRICKS**, short lists of advice for programming, sprites and pixel art, sound effects and music. Then **ART AND SOUND**: longer lessons on the sprite editor, pixel art at 8×8 (with pictures), extra sprite sheets for big games (`bank()`), making sound effects (with recipes), writing your first song in the MUSIC tab, and writing melodies (with examples you can play).

**UNDER THE HOOD** explains the math behind games, without asking you to write any of it: how the screen is a list of numbers, how lines and circles become pixels (Bresenham's line and the midpoint circle), fake 3D, cameras and tiles, `sin`/`cos`/`atan2` with pictures, distance and the diagonal-speed bug, physics one frame at a time (gravity, friction, bounces, tunnelling through walls), smooth motion with `lerp` and easing, and a cheat sheet of which math fixes which problem.

Lessons are interactive. Examples with a **▶ RUN** button are editable and run on the console without touching your cart. Several lessons end with a **challenge**, such as "make the square move left" or "make the block fall with gravity". **✓ CHECK** runs your code invisibly, plays it like a robot (holding buttons, looking at pixels, reading your variables) and tells you what's still missing. Solved challenges get a ✓ on the lesson card.

The lesson list folds into sections and has a **search box** (try "jump" or "melody"). Long lessons start with an **on this page** list of jump links, and every lesson has PREV and NEXT buttons. **Achievements** (the ★ button) mark milestones like drawing a first sprite, fixing a first crash or finishing the build-along.

Then come playable carts, each with a step-by-step walkthrough:

| Lesson | Genre | You'll learn |
|--------|-------|--------------|
| Coin Hop | Getting started | init/update/draw, sprites, map, flags, sound, a 16×16 animated hero with a double jump, ground pound and bounce, parallax scenery, six levels in six worlds (forest, desert, ice, underground, city, sky) on their own sprite sheets, levels that teach the moves, checkpoints |
| Star Lance | Shoot-'em-up | lists of objects, spawning, collisions, particles, screen shake |
| Thicket | Top-down explorer | map layers to hide under (`maptop()`), scenes with fades, `burst` sparks, `shake` and `tween` pop-ups |
| Mossy Peaks | Platformer | tile collision, acceleration, coyote time, jump buffering, enemies |
| Hollow Grove | Top-down adventure | rooms and transitions, sword hitboxes, knockback, keys and doors |
| Emberfall | Overworld RPG | scenes, transitions, towns and a cave, dialog, random encounters, turn-based battles with animated 16×16 fighters and a 32×32 boss, action timelines, frames made by code, levelling, scene music |
| Gloomhold | First-person 3D | raycasting: DDA, textured walls, fog, billboard sprites, a depth buffer, hitscan |
| Bricklight | Paddle and ball | velocity, bouncing, sub-steps against tunnelling, levels from text, power-ups |
| Tetrabyte | Falling-block puzzle | 2D grids, rotation, "does it fit?", timers, key repeat, a fair random bag |
| Pipe Dreamer | Pipe puzzle | bitmasks, following a path tile by tile, a piece queue, weighted random |
| Neon Runner | Endless runner | scrolling worlds, procedural chunks, parallax, rising difficulty, music |
| Burrow | Dig and chase | A* pathfinding, smooth grid movement, enemy moods, falling rocks |
| Starforge | Grid strategy | turn phases, flood-fill movement ranges, utility AI, animation callbacks |
| Rhythm Ranger | Rhythm game | one clock for music and picture, music in code, charts as data, timing windows |
| Wisp Warden | Survivor action | hundreds of objects, a spatial grid, weapons as data tables, XP and level-up choices, difficulty over time |
| Cogworks | Factory automation | a simulation tick, buildings in a grid, give/accept between machines, buffers, ratios and bottlenecks |
| Lantern Vale | Art showcase | detailed art within the limits: characters built from several palettes, 3-color shading, dithering, lighting with `pget`/`pset`, a painted parallax sky, palette cycling |
| Kart Kid | Pseudo-3D racer | perspective projection, road segments, faked curves and hills, scaled sprites |
| Bloomdeep | Action roguelike | random floors of rooms, four heroes whose weapons and stats are data, a sweeping sword combo, a pause screen, items and synergies stored as data that change how the hero looks, guardians with attack phases, and unlocks saved between runs |
| Starwell | Story RPG | a long story told chapter by chapter (Chapter 1 so far): areas stored as text and written into the map with `mset()`, people and monsters drawn by code from text pictures, cutscenes written as generator scripts, story flags that change the town, a party that follows you, shops, an inn, gear, side quests, a stone-pushing puzzle, a dark cave lit by a lantern, battles where speed decides a visible turn order, weak spots that knock foes back, status effects, and a boss with phases |
| Mr. Hat's Great Adventure | Platformer | Coin Hop grown into a full game: a title screen and how-to-play guide, a world map you walk across (a breadth-first search finds the roads), 30 levels in six worlds stored as text and copied into the map with `mset()`, running, dash jumps, lives and game over, a pause menu, saved progress, a theme for every world plus jingles, and fourteen cute creatures that each move their own way (chasing dogs, pouncing cats, birds, rain clouds, shooting stars, workers in hard hats) |

Every demo game uses sound effects from the SFX tab, saves its high score with `save()`/`load()`, and reports values and hitboxes to the debugger.

## Sharing your game

**PUBLISH** downloads your game as a single `.html` file with the engine built in and no editors. Double-click it to play offline on Windows, Mac or Linux, send it to a friend, or upload it to a site like itch.io. **FILE → Save cart / Open cart** saves and loads the editable `.rcart.json` cart.

**FILE → Export as web folder** downloads your game as a `.zip` of separate files instead of one: `index.html` to play it, `game.js` with your code, the sprite sheets as PNG pictures, and the palettes, map, music (written like a tracker) and sound effects as small readable `.js` files, plus the console itself. Change any of them in another editor or paint program, reload `index.html`, and the game picks up the change. The data files are plain scripts, not JSON, because a page opened straight from disk may load scripts but not fetch other files. One catch: browsers won't let a page opened from disk read a picture's pixels, so there the sprites come from a text copy in `data/sprites.js`. The PNGs win as soon as the folder is served by a web server (itch.io, GitHub Pages, or `python3 -m http.server` in the folder). The folder's README.txt explains every file.

**FILE → Share link** puts the whole cart inside a web link (compressed, usually 3 to 20 KB). Anyone who opens it can play your game and see how it's made, with nothing uploaded anywhere. Links open the [web version](https://gsalac7.github.io/Retromium/), so they work even when you made the game in the desktop app.

**FILE → Save as cartridge picture** saves a PNG of a game cartridge, with your game's screen on the label. The whole cart is hidden inside the image in a private `rcRt` PNG chunk, as deflate-compressed JSON. Open it with FILE → Open cart, or drag it (or a `.json` cart) onto the page.

## Editor features

- **Code**: [CodeMirror 6](https://codemirror.net) with syntax highlighting and **Vim keybindings** (toggle with VIM; `:w` saves, `:run` runs). Ctrl/Cmd+Enter runs, Esc stops, Ctrl/Cmd+S saves.
- **Code hints**: start typing and autocomplete lists every console function with what it does and an example. Enter fills in the arguments and Tab jumps between them. Hover a function name for its guide, and while you type inside `spr(` a bar shows `spr(n, x, y, opts?)` with the current argument highlighted.
- **Sprites**: a pixel editor kept simple for first-timers. Its buttons come in plain groups (DRAW: pen, line, box, fill; CHANGE: mirror, upside down, turn; MOVE: nudge; EDIT: undo, copy, paste, clear). Edit one sprite or a 2×2 (16×16) or 4×4 (32×32) block as a single picture. Flags and the animation preview fold away until you need them. The **animation preview** loops the open sprite and the ones after it at the speed you pick, with an **onion skin** (the previous frame showing faintly) and the `spr()` code to play it. **MORE SHEETS** (folded away too) opens the cart's 8 sprite sheets for big games; a game shows one at a time and swaps with `bank(n)`.
- **Map**: two **layers**: GROUND (behind the player) and TOP (in front, like treetops and roofs, drawn by `maptop()`). A tile painter with pen, rectangle, flood fill and select tools. Drag across the sheet or copy a map region to paint multi-tile stamps. Overlays show sprite flags and screen boundaries. **RANDOM** paints a random tile from the brush in each cell, for natural-looking grass and stones. **SWAP** changes every copy of a tile at once. The **screen preview** shows the 20×18 tiles around the mouse at the console's real size. The map draws with the sprite sheet open in the SPRITES tab, with a one-click way back to sheet 0.
- **Music**: laid out like a desktop DAW. A transport with play, stop, cycle, tempo and a bar/beat display. An arrangement with one lane per track (pulse, pulse, wave, noise), mute and solo, level meters, and regions you can add, repeat (linked), copy and drag to reorder. A piano roll where you draw, drag, stretch and delete notes, with a velocity lane and musical typing from the keyboard. An inspector for duty, volume, effects and the drawable wave shape, with ready-made **instruments** (lead, pluck, soft, buzz, bell; bass, slap, pad), **drum pads** (kick, snare, hat, crash), a **BASIC BEAT** button, and **FEEL** tools (accent beats, humanize, octave up and down). The classic tracker grid is still one click away. 32 patterns, 8 songs; games play them with `music(n)`.
- **SFX**: 32 sound effects, each drawn as a pitch curve and a volume curve (up to 32 steps) on a pulse, wave or noise voice, with presets. Games play them with `sfx(n)`.
- **Debugger** (🐞 DEBUG): pause (F6), step one frame (F7), FPS and update/draw timings, live values from `watch(name, value)`, and hitbox outlines from `hitbox(x, y, w, h)`.
- **Friendly errors**: when a game crashes, the log and the crash screen explain the error in plain English, with suggestions such as `Did you mean "player"?` or `The "{" opened on line 4 is never closed`.
- **Screen inspector**: hover the mouse over the console screen to see the pixel's x, y and color, the world position, and the map tile (sprite and flags) underneath. It works while paused too.
- **Effects and scenes**: one-line "juice": `burst()` for particles, `tween()` to slide values with easing (out, back, bounce, elastic…), `shake()` for screen shake. `scene(obj, "fade")` switches between a title screen, levels and game over, each with its own init/update/draw.
- **Save data**: `save(key, value)` and `load(key, fallback)` keep high scores and progress between plays, in one slot per cart.
- **Settings** (⚙): six app themes, separate code-editor color schemes, a choice of fonts (used for the whole app by default, for easier reading, or just for the code editor), font size, and **screen filters**: CRT scanlines, LCD with ghosting, or a pea-green 4-shade mode.
- **The handheld**: pick a shell color, go fullscreen with ⛶ FULL, and plug in a gamepad (standard mapping, analog sticks work too). When no game is running, the gamepad's **START** runs it, like the RUN button.
- **Export as web folder** (FILE menu): your game as a folder of files you can keep working on with other tools: code in `game.js`, sprites as PNGs, and the map, palettes, music and sound effects as readable files. Edit one and reload `index.html` to see it. See *Sharing your game* for details.
- **Undo history across every tab**: Ctrl+Z / Ctrl+Shift+Z undo and redo in each tab (sprites, map, SFX, music; the code editor has its own too). The **HISTORY** button lists every change in every tab, newest first ("Sprite 12", "Map: 40 tiles", "Code: lines 8-10"); click one to go back to it, and click forward again if you change your mind.
- **Colored code in lessons**: every code example in LEARN uses the CODE tab's editor, with the same syntax colors, function hints and VIM keys (when VIM is on).
- **Shortcuts for less code**: `move(obj, dx, dy)` moves something and stops it at walls (tiles with flag 0), telling you if it landed; `overlap(a, b)` says whether two things touch; `solid(x, y)` checks for a wall; `anim([1, 2, 3], 8)` picks the animation frame; `say("Hi!", "Owl")` opens an RPG text box that types out and pauses the game until it's read. Each has runnable examples in LEARN → BASICS → *Shortcuts: less code*.
- **Prompts that match the controller**: write `"PRESS {A}"` and the game shows **Z** to keyboard players and an **A button** icon to gamepad (and touch) players, switching whenever they do. `{B}`, `{DPAD}`, `{START}` and `{SELECT}` work too, in `print()`, `say()` and `textw()`. Every game in LEARN uses them.
- **Two players**: `btn("left", 2)` reads player 2 (W A S D, Q, E on the keyboard, or a second gamepad). The game only takes keys after you click it ("CLICK TO PLAY"), so typing in the editor never moves anyone.
- **LIVE editing** (⚡ LIVE, on by default): change code, sprites, the map, sound effects or music while the game runs and see it right away, without restarting. The game keeps its variables (only the ones whose `= ...` you changed, and `const`s, take new values), map tiles the game changed with `mset` stay changed, and half-typed code waits until it compiles. RUN starts fresh.
- **Resizable layout**: drag the bars between areas to make the game screen bigger or smaller, the cheat sheet wider, or the LEARN list wider. Sizes are remembered; double-click a bar to reset it.
- Loading a cart plays a cartridge-insert animation, and confirmations use in-app dialogs instead of browser pop-ups.

CodeMirror is pre-bundled into `vendor/codemirror.js`, so the app still has no build step. To rebuild it after changing [tools/codemirror-entry.js](tools/codemirror-entry.js), run `npm install && npm run vendor`.

## The hardware

| Part       | Spec |
|------------|------|
| Screen     | 160 × 144 pixels, 60 frames per second |
| Colors     | 32-color master palette; 8 palettes of 4 colors each (color 0 = transparent) |
| Sprites    | 256 sprites on screen, 8 × 8 pixels, 2 bits per pixel (values 0-3) |
| Sprite sheets | 8 sheets of 256 per cart; one is loaded at a time, swapped with `bank(n)` (like copying tiles from a cartridge into video memory) |
| Sprite flags | 8 on/off flags per sprite (e.g. "solid", "coin") |
| Map        | 128 × 64 tiles, in two layers (ground and top) |
| Sound      | 4 channels: 2 pulse, 1 wave, 1 noise; music sequencer with 32 patterns and 8 songs; 32 sound effects |
| Input      | D-pad, A, B, Start, Select (keyboard, on-screen buttons or a gamepad) |

All of these live in [src/console/specs.js](src/console/specs.js). Change them and you've built a different console.

## Making a game

A cart is JavaScript with three special functions:

```js
function init()   { /* once at start */ }
function update() { /* 60× a second: move things, check buttons */ }
function draw()   { /* after each update: put pixels on screen */ }
```

The full API is in the cheat sheet next to the code editor. The first LEARN lesson, *Coin Hop*, is a small platformer that uses sprites, flags, the map, the camera, sound and music. It also walks you through writing your first game from scratch.

**FILE → New game** starts from a template: a blank cart, or a small working platformer, adventure, space shooter or catching game with the numbers worth changing at the top. Every game you make is kept in **MY GAMES** automatically, with a picture of it, so switching games never loses anything (Copy and Delete are there too). **EXAMPLES** (next to MY GAMES, or **FILE → Example games**) shows every game that comes with Retromium as a picture of it being played: click one and it loads and starts playing, with its code, sprites, map and music open in the editors. Each card's **LESSON** button opens the game's walkthrough in LEARN. **FILE → Save cart** downloads it as a `.rcart.json` file, and **FILE → Open cart** loads one back.

## How it works (the learning part)

```
src/
  console/            the "hardware"
    specs.js          resolution, palette, limits
    font.js           3×5 bitmap font
    gfx.js            framebuffer + drawing (lines, circles, sprites, map)
    input.js          joypad: keyboard / touch / gamepad, btn & btnp
    sound.js          4-channel sound chip + music sequencer on Web Audio
    runtime.js        loads a cart, runs the fixed-timestep game loop
    boot-screen.js    the power-on animation
  editors/            the tools
    code-editor.js    CodeMirror editor with Vim mode and error markers
    code-hints.js     autocomplete, hover guides and the argument helper
    learn.js          the LEARN tab: lessons, runnable examples, challenges
    sprite-editor.js  pixel editor, palettes, flags
    map-editor.js     tile painter
    music-editor.js   the MUSIC tab: arrangement, piano roll, tracker
    sfx-editor.js     sound effects: pitch and volume curves
  tutorials/          lesson docs + tutorial carts (shown in LEARN)
  help/               learning helpers
    errors.js         turns error messages into plain-English hints
    checker.js        runs challenge code invisibly and grades it
    api-docs.js       a short guide to every console function (for code hints)
  publish.js          builds the standalone .html game (a tiny bundler)
  folder-export.js    EXPORT AS WEB FOLDER: the game as editable files, zipped
  folder-format.js    how a cart is written as those files, and read back
  share.js            share links: a whole cart compressed into a URL
  achievements.js     learning badges
  cart-png.js         cartridge pictures: carts hidden in a PNG chunk
  settings.js       themes, editor color schemes and fonts
  ui.js             dialogs, toasts and the cartridge-insert animation
  cart.js             cart format (save/open)
  demo-cart.js        the Coin Hop example game
  store.js            the cart being edited + autosave
  shelf.js            MY GAMES: every game kept in IndexedDB
  shelf-ui.js         the MY GAMES and EXAMPLES windows and the New game picker
  templates.js        starter games for FILE → New game
  main.js             wires everything into the page
electron/main.cjs     the desktop app: opens the page in its own window
fonts/                the fonts, bundled so everything works offline
```

Key ideas, in the order worth reading them:

1. **Framebuffer** ([gfx.js](src/console/gfx.js)). The screen is a `Uint8Array` of 160×144 color *indices*. Drawing means writing numbers into it. Once a frame, `present()` turns the indices into real colors.
2. **Indexed color and palettes.** A sprite stores 0-3, not colors. Its palette maps those to master colors, so swapping a palette recolors every sprite that uses it.
3. **The fixed-timestep loop** ([runtime.js](src/console/runtime.js)). `update()` runs exactly 60 times a second, whatever the monitor's refresh rate, so the game plays at the same speed everywhere.
4. **ROM vs RAM.** On RUN, the cart's data is *copied* into RAM. The game can change the map (`mset`) without wrecking your level in the editor.
5. **Tile collisions** (the demo). Look up which tile is under a pixel with `mget`, then check its sprite's flag with `fget`. Move on X, resolve, then move on Y and resolve.
6. **Sound synthesis** ([sound.js](src/console/sound.js)). Pulse waves with different duty cycles, a 32-step custom waveform, and noise from a shift register. These are the same building blocks as the real chips.
7. **A lookahead music scheduler** ([sound.js](src/console/sound.js)). A timer wakes every 25 ms and books the next 0.2 s of notes on the audio clock, which is far steadier than JavaScript timers. Sound effects temporarily mute the music on their channel, the way handhelds shared their channels.

## Roadmap

- [x] Music editor: DAW-style arrangement, piano roll and tracker
- [x] SFX editor: draw pitch/volume envelopes
- [x] Syntax highlighting and Vim mode in the code editor
- [x] Publish a game as a single standalone HTML file
- [x] Export a game as a web folder of editable files (code, PNG sprites, map, music)
- [x] Tutorial carts with built-in lessons (19 games, plus Basics, Tips, Art & Sound and Under the Hood tracks)
- [x] Themes, readable app-wide fonts, gamepads, fullscreen
- [x] Carts as PNG "cartridge labels" with the data hidden inside
- [x] Bigger sprite selections (2×2, 4×4) in the sprite editor
- [x] Debugger: pause, step, watch, hitboxes
- [x] Save data, screen filters, map tools
- [x] Friendly error messages, a screen inspector, runnable examples and checked challenges in LEARN
- [x] Code hints, a build-along project, achievements, share links
- [x] Sprite animation preview, map random brush and screen preview, music instruments and drums
- [x] Desktop app (Electron) for Mac, Windows and Linux
- [x] Map layers, particles, tweens, screen shake and scenes
- [x] Starter templates and a MY GAMES shelf
- [x] An EXAMPLES window: every built-in game as a picture, one click to play
- [x] Sprite banks: 8 sheets per cart, swapped in with `bank()`
- [ ] Starwell chapters 2-8 (the plan is in [docs/starwell-design.md](docs/starwell-design.md))
- [ ] Per-tile palette override
