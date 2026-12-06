// =====================================================================
//  publish.js: turn a cart into ONE standalone .html game file
// ---------------------------------------------------------------------
//  The published file contains the console "hardware" (the same engine
//  files the editor uses), the cart's data and a tiny player page. No
//  editors, no server, no internet needed: double-click it and play.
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
const scriptSafe = (s) => s.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--');
const htmlSafe = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

export function playerHtml(cart, engineSource) {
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
  const title = htmlSafe(cart.name.toUpperCase());
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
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
</style>
</head>
<body>
<canvas id="screen"></canvas>
<div id="start">
  <b>${title}</b>
  <span>CLICK OR PRESS ANY KEY TO START</span>
  <small>ARROWS MOVE · Z = A · X = B · ENTER = START · SHIFT = SELECT<br>F = FULLSCREEN · GAMEPADS WORK TOO<br>MADE WITH RETROMIUM</small>
</div>
<script>
(() => {
"use strict";
${scriptSafe(engineSource)}

// ----- the player -----
const DATA = ${scriptSafe(JSON.stringify(data))};
const cart = {
  name: DATA.name, code: DATA.code,
  sprites: Uint8Array.from(DATA.sprites), flags: Uint8Array.from(DATA.flags),
  spritePal: Uint8Array.from(DATA.spritePal), palettes: Uint8Array.from(DATA.palettes),
  map: Uint8Array.from(DATA.map), mapTop: DATA.mapTop ? Uint8Array.from(DATA.mapTop) : null,
  patterns: Uint8Array.from(DATA.patterns), songs: DATA.songs, waveform: DATA.waveform,
  sfx: DATA.sfx,
  banks: DATA.banks.map((b) => b && {
    sprites: Uint8Array.from(b.sprites), flags: Uint8Array.from(b.flags), spritePal: Uint8Array.from(b.spritePal),
  }),
};
const canvas = document.getElementById('screen');
const gfx = new Gfx(canvas);
const input = new Input();
input.attach(window);
const sound = new Sound();
const runtime = new Runtime({
  gfx, input, sound,
  onError: (e) => console.error(e.message, e.line ? 'line ' + e.line : ''),
  onLog: (t) => console.log(t),
  onState: (running) => { input.enabled = running; },
});

// Scale the screen by the biggest whole number that fits: crisp pixels.
function fit() {
  const s = Math.max(1, Math.floor(Math.min(innerWidth / ${SCREEN_W}, innerHeight / ${SCREEN_H})));
  canvas.style.width = (${SCREEN_W} * s) + 'px';
  canvas.style.height = (${SCREEN_H} * s) + 'px';
}
addEventListener('resize', fit);
fit();

const overlay = document.getElementById('start');
let started = false;
function start() {
  if (started) return;
  started = true;
  overlay.remove();
  sound.init();       // browsers only allow sound after a click or key press
  runtime.boot(cart);
}
overlay.addEventListener('click', start);
addEventListener('keydown', (e) => {
  if (!started) { e.preventDefault(); start(); return; }
  if (e.code === 'KeyF') {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen?.();
  }
});
})();
</script>
</body>
</html>
`;
}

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
