# Retromium

A retro fantasy console that runs in the browser. Code, sprites, the map and music live in one place. You make games for it the way people did on 80s and 90s hardware: a tiny screen, a fixed set of colors and a 4-channel sound chip.

## Run it

You need a local web server because the code uses ES modules, which browsers won't load from `file://`. Nothing to install:

```sh
npm run dev          # or: python3 -m http.server 8080
```

Then open <http://localhost:8080> in Chrome (or any modern browser).

Run the headless tests with `npm test`. They boot every tutorial cart and play it with thousands of frames of random button mashing, and they check that PUBLISH builds a working game.

## Learn by making games

The **LEARN** tab has step-by-step lessons, each with a ready-to-run cart:

| Lesson | Genre | You'll learn |
|--------|-------|--------------|
| Coin Hop | Getting started | init/update/draw, sprites, map, flags, sound |
| Star Lance | Shoot-'em-up | lists of objects, spawning, collisions, particles, screen shake |
| Mossy Peaks | Platformer | tile collision, acceleration, coyote time, jump buffering, enemies |
| Hollow Grove | Top-down adventure | rooms and transitions, sword hitboxes, knockback, keys and doors |
| Emberfall | Overworld RPG | scenes, dithered and battle transitions, an overworld with towns and a cave, dialog, random encounters, turn-based battles, levelling, scene music |
| Gloomhold | First-person 3D | raycasting: DDA, textured walls, fog, billboard sprites, a depth buffer, hitscan |

## Sharing your game

**PUBLISH** downloads your game as a single `.html` file with the engine built in and no editors. Double-click it to play offline on Windows, Mac or Linux, send it to a friend, or upload it to a site like itch.io. **FILE → Save cart / Open cart** saves and loads the editable `.rcart.json` cart.

## Editor features

- **Code**: [CodeMirror 6](https://codemirror.net) with syntax highlighting and **Vim keybindings** (toggle with VIM; `:w` saves, `:run` runs). Ctrl/Cmd+Enter runs, Esc stops, Ctrl/Cmd+S saves.
- **Sprites** and **Map**: a pixel editor with palettes and flags, and a tile painter.
- **Music**: a 4-channel tracker. 32 patterns of 32 rows, 8 songs, a keyboard piano, per-note duty, volume and effects, and a drawable wave-channel shape. Games play songs with `music(n)`.
- **Settings** (⚙): six app themes, separate code-editor color schemes, a choice of editor fonts, and font size.
- **The handheld**: pick a shell color, go fullscreen with ⛶ FULL, and plug in a gamepad (standard mapping, analog sticks work too).
- Loading a cart plays a cartridge-insert animation, and confirmations use in-app dialogs instead of browser pop-ups.

CodeMirror is pre-bundled into `vendor/codemirror.js`, so the app still has no build step. To rebuild it after changing [tools/codemirror-entry.js](tools/codemirror-entry.js), run `npm install && npm run vendor`.

## The hardware

| Part       | Spec |
|------------|------|
| Screen     | 160 × 144 pixels, 60 frames per second |
| Colors     | 32-color master palette; 8 palettes of 4 colors each (color 0 = transparent) |
| Sprites    | 256 sprites, 8 × 8 pixels, 2 bits per pixel (values 0-3) |
| Sprite flags | 8 on/off flags per sprite (e.g. "solid", "coin") |
| Map        | 128 × 64 tiles |
| Sound      | 4 channels: 2 pulse, 1 wave, 1 noise; music sequencer with 32 patterns and 8 songs |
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

Your cart autosaves in the browser. **FILE → Save cart** downloads it as a `.rcart.json` file, and **FILE → Open cart** loads one back.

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
    learn.js          the LEARN tab
    sprite-editor.js  pixel editor, palettes, flags
    map-editor.js     tile painter
    music-editor.js   the tracker
  tutorials/          lesson docs + tutorial carts (shown in LEARN)
  publish.js          builds the standalone .html game (a tiny bundler)
  settings.js       themes, editor color schemes and fonts
  ui.js             dialogs, toasts and the cartridge-insert animation
  cart.js             cart format (save/open)
  demo-cart.js        the Coin Hop example game
  store.js            the cart being edited + autosave
  main.js             wires everything into the page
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

- [x] Music tracker: patterns of notes per channel, song arrangement
- [ ] SFX editor: draw pitch/volume envelopes
- [x] Syntax highlighting and Vim mode in the code editor
- [x] Publish a game as a single standalone HTML file
- [x] Tutorial carts with built-in lessons (6, from first steps to a raycaster)
- [x] Themes, editor fonts, gamepads, fullscreen
- [ ] Carts as PNG "cartridge labels" with the data hidden inside
- [ ] Bigger sprite selections (2×2, 4×4) in the sprite editor
- [ ] Map layers / per-tile palette override
