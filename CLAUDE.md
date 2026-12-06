# CLAUDE.md

Retromium is a retro fantasy console for **learning to make games**: a browser app (also packaged with Electron) with code, sprite, map, SFX and music editors, LEARN lessons, and 19 demo games. The people using it have usually never made a game before.

## Commands

```sh
npm run dev      # serve at http://localhost:8080 (ES modules won't load from file://)
npm test         # headless tests: boots every tutorial cart, publish, features, help/challenges
npm run app      # desktop app (Electron)
npm run dist     # build installers into dist/
npm run vendor   # rebuild vendor/codemirror.js after changing tools/codemirror-entry.js
```

Run `npm test` after any change to the console, the editors, the tutorials or the help code.

## Ground rules

- **No build step.** Plain vanilla ES modules loaded straight by the browser. Don't add frameworks, bundlers or runtime dependencies. The only bundled code is CodeMirror in `vendor/`.
- **Readable code that teaches.** The project exists for learning, so comment the *why*, especially for retro concepts (framebuffers, palettes, sound chips, fixed timesteps). Each file starts with a header block explaining what it is.
- **Beginner-first UI.** Don't pile buttons onto the editors (the SPRITES tab especially). Prefer an API helper plus a lesson over new UI. When UI is needed, use few controls with plain-word labels and tuck advanced options away (folded sections, "MORE"). Ask: would a first-timer understand this screen?
- **Plain English everywhere**: lessons, error hints, tooltips, the README and commit messages.
- **Hardware limits are fixed** in [src/console/specs.js](src/console/specs.js): 160×144, 32 master colors, 8 palettes × 4, 256 8×8 sprites, a 128×64 map in two layers, 4 sound channels. Keep the console limits; don't quietly raise them.
- Games are written in JavaScript (no interpreter) and use `init()`, `update()` and `draw()`.

## Where things live

- `src/console/`: the "hardware" (gfx, input, sound, runtime loop, collide, juice, dialog).
- `src/editors/`: the editor tabs and LEARN ([learn.js](src/editors/learn.js)).
- `src/tutorials/`: lessons and demo carts. Register new ones in [index.js](src/tutorials/index.js).
- `src/help/`: friendly errors, the challenge checker, and [api-docs.js](src/help/api-docs.js) (feeds code hints and the cheat sheet).
- `src/main.js` wires everything into the page. The README's "How it works" section has a full file map.

## When adding things

- **New console function**: add it to the runtime, document it in `api-docs.js` (so hints and the cheat sheet know it), and mention it in a LEARN lesson.
- **New demo game**: its own file in `src/tutorials/` with a lesson walkthrough, register it in `index.js`, and add a row to the README's games table. The tutorial tests play every cart automatically.
- **Any user-facing feature**: update the README (Editor features and/or Roadmap).
- Commits use a short imperative subject ("Add …", "Fix …") and a plain-English body.
