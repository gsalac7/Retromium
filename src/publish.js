// =====================================================================
//  publish.js: turn a cart into ONE standalone .html game file
// ---------------------------------------------------------------------
//  The published file contains the console "hardware" (the same engine
//  files the editor uses), the cart's data and a tiny player page. No
//  editors, no server, no internet needed: double-click it and play.
//
//  (EXPORT AS WEB FOLDER, in folder-export.js, writes the same game as
//  separate files you can edit instead.)
//
//  How it works: we fetch our own engine source files and glue them
//  together into one <script>. ES module imports/exports don't work in
//  a single inline script, so we strip them. That's a tiny "bundler".
// =====================================================================

import { SCREEN_W, SCREEN_H } from './console/specs.js';
import { sheetInUse } from './cart.js';

// Order matters: each file only uses names from the files before it.
// (Paths are relative to src/. errors.js gives crashed games their friendly hints.)
export const ENGINE_FILES = ['console/specs.js', 'console/font.js', 'console/gfx.js', 'console/input.js',
  'console/sound.js', 'help/errors.js', 'console/juice.js', 'console/collide.js', 'console/dialog.js',
  'console/runtime.js'];

/** Strip ES module syntax so several files can share one script scope. */
export function stripModule(src) {
  return src
    // `import { A, B as C } from './x.js';` → keep only renames, as `const C = B;`
    .replace(/import\s*\{([\s\S]*?)\}\s*from\s*['"][^'"]+['"];?/g, (_, names) => names
      .split(',').map((s) => s.trim()).filter((s) => /\sas\s/.test(s))
      .map((s) => { const [from, to] = s.split(/\s+as\s+/); return `const ${to} = ${from};`; })
      .join('\n'))
    // `export const x` → `const x`
    .replace(/^export\s+(?=(const|let|function|class|async)\b)/gm, '');
}

/** Build the engine as one plain script from its source files. */
export function bundleEngine(sources) {
  return ENGINE_FILES.map((f, i) => `// ----- ${f} -----\n${stripModule(sources[i])}`).join('\n\n');
}

export async function fetchEngineSources() {
  return Promise.all(ENGINE_FILES.map(async (f) => {
    const res = await fetch(new URL(`./${f}`, import.meta.url));
    if (!res.ok) throw new Error(`Couldn't read engine file ${f}`);
    return res.text();
  }));
}

// Safe to put inside a <script> tag.
export const scriptSafe = (s) => s.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--');
export const htmlSafe = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

export function playerHtml(cart, engineSource, shared = false) {
  const data = {
    name: cart.name,
    code: cart.code,
    sprites: Array.from(cart.sprites),
    flags: Array.from(cart.flags),
    spritePal: Array.from(cart.spritePal),
    palettes: Array.from(cart.palettes),
    map: Array.from(cart.map),
    mapTop: cart.mapTop?.some((t) => t) ? Array.from(cart.mapTop) : null,
    patterns: Array.from(cart.patterns || []),
    songs: cart.songs || [],
    waveform: cart.waveform || null,
    sfx: cart.sfx || [],
    // extra sprite sheets for bank(n); unused ones stay null so the file stays small
    banks: (cart.banks || []).map((b) => (sheetInUse(b)
      ? { sprites: Array.from(b.sprites), flags: Array.from(b.flags), spritePal: Array.from(b.spritePal) } : null)),
  };
  return playerPage(cart.name, `<script>
(() => {
"use strict";
${scriptSafe(engineSource)}

// ----- the cart -----
const DATA = ${scriptSafe(JSON.stringify(data))};
const loadCart = async () => ({
  name: DATA.name, code: DATA.code,
  sprites: Uint8Array.from(DATA.sprites), flags: Uint8Array.from(DATA.flags),
  spritePal: Uint8Array.from(DATA.spritePal), palettes: Uint8Array.from(DATA.palettes),
  map: Uint8Array.from(DATA.map), mapTop: DATA.mapTop ? Uint8Array.from(DATA.mapTop) : null,
  patterns: Uint8Array.from(DATA.patterns), songs: DATA.songs, waveform: DATA.waveform,
  sfx: DATA.sfx,
  banks: DATA.banks.map((b) => b && {
    sprites: Uint8Array.from(b.sprites), flags: Uint8Array.from(b.flags), spritePal: Uint8Array.from(b.spritePal),
  }),
});
${PLAYER_SCRIPT}
})();
</script>`, shared);
}

/**
 * The player page around a game: the screen, a "click to start" cover and
 * whatever <script> tags load and boot the game. The scripts must define
 * Gfx, Input, Sound, Runtime and loadCart() (an async function returning the
 * cart), then include PLAYER_SCRIPT. Shared by PUBLISH and the web folder export.
 */
export function playerPage(name, scripts, shared = false) {
  const title = htmlSafe(name.toUpperCase());
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
${shared ? `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">` : ''}
<title>${title}</title>
<style>
  html, body { margin: 0; height: 100%; background: #0d0b14; overflow: hidden; }
  body { display: flex; align-items: center; justify-content: center; font-family: monospace; color: #9a97a8; }
  canvas { image-rendering: pixelated; display: block; }
  #start {
    position: fixed; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center;
    gap: 14px; background: rgba(13, 11, 20, 0.86); color: #fbf7f3; cursor: pointer; text-align: center;
    font: bold 18px monospace; letter-spacing: 2px;
  }
  #start small { font-size: 12px; color: #9a97a8; letter-spacing: 1px; line-height: 1.6; }
  #start b { color: #f7c23a; font-size: 28px; }
  #start .note { color: #f7c23a; max-width: 34em; }
  #start .note:empty { display: none; }
  #start { z-index: 1; padding: 16px; overflow-wrap: anywhere; }
  #pad { display: none; }
  @media (pointer: coarse), (max-width: 620px) {
    body:has(#pad) { padding-bottom: 150px; box-sizing: border-box; }
    #pad { position: fixed; bottom: 8px; width: min(94%, 480px); height: 132px; display: grid;
      grid-template-columns: repeat(3, 44px) 1fr auto auto; grid-template-rows: repeat(3, 44px); gap: 2px; }
    #pad button { border: none; background: #382f4c; border-radius: 10px; color: #fff; touch-action: none; user-select: none; font-weight: bold; }
    #pad button:active { background: #74638e; }
    #pad button:nth-child(5), #pad button:nth-child(6) { width: 48px; border-radius: 50%; background: #ab325c; }
    #pad button:nth-child(n+7) { align-self: end; padding: 7px; font-size: 11px; }
  }
</style>
</head>
<body>
<canvas id="screen"></canvas>
${shared ? `<div id="pad">
  <button data-key="left" style="grid-area:2/1">◀</button><button data-key="right" style="grid-area:2/3">▶</button>
  <button data-key="up" style="grid-area:1/2">▲</button><button data-key="down" style="grid-area:3/2">▼</button>
  <button data-key="b" style="grid-area:2/5">B</button><button data-key="a" style="grid-area:1/6">A</button>
  <button data-key="select" style="grid-area:3/5">Select</button><button data-key="start" style="grid-area:3/6">Start</button>
</div>` : ''}
<div id="start">
  <b>${title}</b>
  <span>${shared ? 'Tap to play' : 'CLICK OR PRESS ANY KEY TO START'}</span>
  <small>ARROWS MOVE · Z = A · X = B · ENTER = START · SHIFT = SELECT<br>F = FULLSCREEN · GAMEPADS WORK TOO<br>MADE WITH RETROMIUM</small>
  <small class="note"></small>
</div>
${scripts}
</body>
</html>
`;
}

// Boots the game once the player clicks. Expects Gfx, Input, Sound, Runtime and loadCart().
export const PLAYER_SCRIPT = `
// ----- the player -----
const canvas = document.getElementById('screen');
const gfx = new Gfx(canvas);
const input = new Input();
input.attach(window);
const pad = document.getElementById('pad');
if (pad) for (const button of pad.querySelectorAll('button')) {
  button.onpointerdown = e => {
    e.preventDefault();
    button.setPointerCapture(e.pointerId);
    input.press(button.dataset.key);
  };
  button.onlostpointercapture = () => input.release(button.dataset.key);
}
const sound = new Sound();
const runtime = new Runtime({
  gfx, input, sound,
  onError: (e) => console.error(e.message, e.line ? 'line ' + e.line : ''),
  onLog: (t) => console.log(t),
  onState: (running) => { input.enabled = running; },
});

// Scale the screen by the biggest whole number that fits: crisp pixels.
function fit() {
  const s = Math.max(1, Math.floor(Math.min(innerWidth / ${SCREEN_W}, (innerHeight - (pad?.offsetHeight ? 150 : 0)) / ${SCREEN_H})));
  canvas.style.width = (${SCREEN_W} * s) + 'px';
  canvas.style.height = (${SCREEN_H} * s) + 'px';
}
addEventListener('resize', fit);
fit();

const overlay = document.getElementById('start');
// Start reading the cart right away, so it's ready by the time the player clicks.
const cartReady = loadCart();
cartReady.catch((err) => {
  console.error(err);
  overlay.querySelector('span').textContent = "THE GAME COULDN'T LOAD";
  overlay.querySelector('.note').textContent = err.message;
});
let started = false;
async function start() {
  if (started) return;
  started = true;
  sound.init();       // browsers only allow sound after a click or key press
  const cart = await cartReady;
  overlay.remove();
  runtime.boot(cart);
}
overlay.addEventListener('click', start);
addEventListener('keydown', (e) => {
  if (!started) { e.preventDefault(); start(); return; }
  if (e.code === 'KeyF') {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen?.();
  }
});`;

/** Build the standalone game and download it. */
export async function publishCart(cart) {
  const html = playerHtml(cart, bundleEngine(await fetchEngineSources()));
  const blob = new Blob([html], { type: 'text/html' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${cart.name.replace(/[^a-z0-9_-]+/gi, '-') || 'game'}.html`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  return a.download;
}
