# Retromium

A retro fantasy console that runs in the browser. Code, sprites, map and (soon) music live in one place. You make games for it the way people did on 80s and 90s hardware: a tiny screen, a fixed set of colors and a 4-channel sound chip.

## Run it

You need a local web server because the code uses ES modules, which browsers won't load from `file://`. Nothing to install:

```sh
npm run dev          # or: python3 -m http.server 8080
```

Then open <http://localhost:8080> in Chrome (or any modern browser).

Run the headless engine tests with `npm test`.

## The hardware

| Part       | Spec |
|------------|------|
| Screen     | 160 × 144 pixels, 60 frames per second |
| Colors     | 32-color master palette; 8 palettes of 4 colors each (color 0 = transparent) |
| Sprites    | 256 sprites, 8 × 8 pixels, 2 bits per pixel (values 0-3) |
| Sprite flags | 8 on/off flags per sprite (e.g. "solid", "coin") |
| Map        | 128 × 64 tiles |
| Sound      | 4 channels: 2 pulse, 1 wave, 1 noise |
| Input      | D-pad, A, B, Start, Select (keyboard, on-screen buttons or a gamepad) |

All of these live in [src/console/specs.js](src/console/specs.js). Change them and you've built a different console.

## Making a game

A cart is JavaScript with three special functions:

```js
function init()   { /* once at start */ }
function update() { /* 60× a second: move things, check buttons */ }
function draw()   { /* after each update: put pixels on screen */ }
```

The full API is in the cheat sheet next to the code editor. Click **DEMO** to load *Coin Hop*, a small platformer that uses sprites, flags, the map, the camera and sound. Then read its code.

Your cart autosaves in the browser. **EXPORT** downloads it as a `.rcart.json` file, and **IMPORT** loads one back.

## How it works (the learning part)

```
src/
  console/            the "hardware"
    specs.js          resolution, palette, limits
    font.js           3×5 bitmap font
    gfx.js            framebuffer + drawing (lines, circles, sprites, map)
    input.js          joypad: keyboard / touch / gamepad, btn & btnp
    sound.js          4-channel sound chip on top of Web Audio
    runtime.js        loads a cart, runs the fixed-timestep game loop
    boot-screen.js    the power-on animation
  editors/            the tools
    code-editor.js    textarea editor: line numbers, auto-indent, error markers
    sprite-editor.js  pixel editor, palettes, flags
    map-editor.js     tile painter
  cart.js             cart format (save/load/export)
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

## Roadmap

- [ ] Music tracker: patterns of notes per channel, song arrangement
- [ ] SFX editor: draw pitch/volume envelopes
- [ ] Syntax highlighting in the code editor
- [ ] Export a game as a single standalone HTML file to share
- [ ] Carts as PNG "cartridge labels" with the data hidden inside
- [ ] Bigger sprite selections (2×2, 4×4) in the sprite editor
- [ ] Map layers / per-tile palette override
