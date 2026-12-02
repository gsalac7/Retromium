// =====================================================================
//  main.js: wires the console hardware and the editors into the page
// =====================================================================

import { Gfx } from './console/gfx.js';
import { Input, isEditable } from './console/input.js';
import { Sound } from './console/sound.js';
import { Runtime } from './console/runtime.js';
import { BootScreen } from './console/boot-screen.js';
import { MASTER_PALETTE } from './console/specs.js';
import { loadLocal, toJSON, fromJSON, emptyCart } from './cart.js';
import { demoCart } from './demo-cart.js';
import { CartStore } from './store.js';
import { CodeEditor } from './editors/code-editor.js';
import { SpriteEditor } from './editors/sprite-editor.js';
import { MapEditor } from './editors/map-editor.js';
import { LearnPanel } from './editors/learn.js';
import { MusicEditor } from './editors/music-editor.js';
import { SfxEditor } from './editors/sfx-editor.js';
import { publishCart } from './publish.js';
import { dialog, toast, insertCartAnimation } from './ui.js';
import { cartToPng, extractCart } from './cart-png.js';
import { PixelSurface, paintSprite } from './editors/shared.js';
import { loadSettings, saveSettings, applySettings, settingsForm } from './settings.js';

const $ = (sel) => document.querySelector(sel);

// ---------- the console ----------
const store = new CartStore(loadLocal() ?? demoCart());
const gfx = new Gfx($('#screen'));
const input = new Input();
input.attach(window);
const sound = new Sound();
const bootScreen = new BootScreen(gfx);

// ---------- the editors ----------
const codeEditor = new CodeEditor(store, {
  parent: $('#code-editor'),
  onRun: () => run(),
  onSave: () => store.saveNow(),
});
const spriteEditor = new SpriteEditor(store, {
  edit: $('#spr-canvas'), sheet: $('#sheet-canvas'), num: $('#spr-num'), colors: $('#spr-colors'),
  palettes: $('#palettes'), master: $('#master'), flags: $('#spr-flags'), tools: $('#spr-tools'),
});
const mapEditor = new MapEditor(store, {
  map: $('#map-canvas'), sheet: $('#map-sheet'), status: $('#map-status'), tileNum: $('#map-tile'), tools: $('#map-tools'),
});
const learnPanel = new LearnPanel({
  list: $('#lesson-list'),
  article: $('#lesson'),
  onLoad: async (lesson) => {
    const ok = await dialog({
      title: 'INSERT CARTRIDGE?',
      body: `This swaps out the cart you're editing. Use FILE → Save cart first if you want to keep it.`,
      confirm: 'INSERT', cartName: lesson.title,
    });
    if (!ok) return;
    await loadCart(lesson.build());
    log(`inserted "${lesson.title}". Press RUN to play, then read along in LEARN.`, 'dim');
  },
  onTry: (code, label) => run({ ...store.cart, code }, label),
  getCart: () => store.cart,
});
const musicEditor = new MusicEditor(store, $('#panel-music'), sound);
const sfxEditor = new SfxEditor(store, $('#panel-sfx'), sound);
const editors = { learn: learnPanel, code: codeEditor, sprites: spriteEditor, map: mapEditor, music: musicEditor, sfx: sfxEditor };
let activeTab = 'code';

function showTab(name) {
  activeTab = name;
  for (const b of document.querySelectorAll('.tabs [data-tab]')) b.classList.toggle('active', b.dataset.tab === name);
  for (const p of document.querySelectorAll('.panel')) p.hidden = p.id !== `panel-${name}`;
  editors[name].render();
}
for (const b of document.querySelectorAll('.tabs [data-tab]')) b.addEventListener('click', () => showTab(b.dataset.tab));

// ---------- console log ----------
const logEl = $('#log');
function log(text, kind = 'info', line = null) {
  const row = document.createElement('div');
  row.className = `log-row ${kind}`;
  row.textContent = text;
  if (line) {
    row.classList.add('link');
    row.title = 'Jump to this line';
    row.addEventListener('click', () => { showTab('code'); codeEditor.gotoLine(line); });
  }
  logEl.append(row);
  while (logEl.children.length > 200) logEl.firstChild.remove();
  logEl.scrollTop = logEl.scrollHeight;
}
const clearLog = () => { logEl.innerHTML = ''; };

// ---------- running games ----------
const runtime = new Runtime({
  gfx, input, sound,
  onLog: (text) => log(text),
  onError: ({ message, line, hint }) => {
    // a crash in a LEARN example has nothing to do with the cart's code, so no jump-to-line links
    const cartLine = runningExample ? null : line;
    log(message + (line ? `  (line ${line})` : ''), 'error', cartLine);
    if (hint) log('💡 ' + hint, 'hint', cartLine);
    if (cartLine) codeEditor.markError(cartLine);
  },
  onState: (running) => {
    document.body.classList.toggle('running', running);
    document.body.classList.remove('paused');
    const pb = document.querySelector('#dbg-pause');
    if (pb) pb.textContent = '⏸ PAUSE';
    input.enabled = running;
  },
});

// What's in the console: the cart, or an example from the LEARN tab?
let runningExample = false;

/** Run the cart (or, from the LEARN tab, some example code with the cart's sprites and sounds). */
function run(cart = store.cart, example = null) {
  runningExample = !!example;
  sound.init();
  sound.setVolume(+$('#volume').value);
  codeEditor.clearError();
  clearLog();
  bootScreen.stop();
  document.activeElement?.blur?.(); // so arrow keys go to the game, not the editor
  if (example) log(`▶ running the ${example} (your cart is unchanged: press RUN to play it)`, 'dim');
  if (runtime.boot(cart) && !example) log(`▶ running "${cart.name}"`, 'dim');
}

function stop() {
  runtime.stop();
  bootScreen.start();
}

$('#btn-run').addEventListener('click', () => run());
$('#btn-stop').addEventListener('click', stop);
$('#volume').addEventListener('input', (e) => sound.setVolume(+e.target.value));

// On-screen joypad buttons
for (const el of document.querySelectorAll('[data-btn]')) {
  const b = el.dataset.btn;
  const up = () => input.release(b);
  el.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    el.setPointerCapture?.(e.pointerId);
    input.press(b);
  });
  el.addEventListener('pointerup', up);
  el.addEventListener('pointercancel', up);
  el.addEventListener('lostpointercapture', up);
}
// Light up the on-screen buttons for whatever is held (keyboard, mouse or gamepad).
const padEls = [...document.querySelectorAll('[data-btn]')];
(function syncPad() {
  for (const el of padEls) el.classList.toggle('pressed', runtime.running && input.isDown(el.dataset.btn));
  requestAnimationFrame(syncPad);
})();

// ---------- the debugger ----------
// Pause the game, run it one frame at a time, and see what's inside it.
const debugPanel = $('#debug-panel');
function setPaused(on) {
  if (!runtime.running) return;
  runtime.setPaused(on);
  document.body.classList.toggle('paused', runtime.paused);
  $('#dbg-pause').textContent = runtime.paused ? '▶ RESUME' : '⏸ PAUSE';
}
function stepFrame() {
  if (!runtime.running) return;
  if (!runtime.paused) setPaused(true);
  runtime.step();
  renderDebug();
}
$('#btn-debug').addEventListener('click', () => {
  debugPanel.hidden = !debugPanel.hidden;
  $('#btn-debug').classList.toggle('active', !debugPanel.hidden);
  renderDebug();
});
$('#dbg-pause').addEventListener('click', () => setPaused(!runtime.paused));
$('#dbg-step').addEventListener('click', stepFrame);
$('#dbg-hitbox').addEventListener('change', (e) => { runtime.showHitboxes = e.target.checked; });

const fmt = (v) => {
  if (typeof v === 'number') return Number.isInteger(v) ? String(v) : v.toFixed(2);
  if (typeof v === 'string') return JSON.stringify(v);
  try { return JSON.stringify(v, (k, x) => (typeof x === 'number' && !Number.isInteger(x) ? +x.toFixed(2) : x)); } catch { return String(v); }
};
function renderDebug() {
  if (debugPanel.hidden) return;
  const st = runtime.stats;
  const budget = 1000 / 60;
  const ms = (v) => `<span class="${v > budget * 0.5 ? 'slow' : ''}">${v.toFixed(2)}ms</span>`;
  $('#dbg-stats').innerHTML = runtime.running
    ? `FPS ${runtime.paused ? '--' : st.fps} · FRAME ${runtime.frame}<br>UPDATE ${ms(st.updateMs)} · DRAW ${ms(st.drawMs)}`
    : 'NOT RUNNING: press RUN';
  const rows = [...runtime.watches].map(([k, v]) => `<tr><td>${escapeHtml(k)}</td><td>${escapeHtml(fmt(v))}</td></tr>`);
  $('#dbg-watch').innerHTML = rows.join('');
}
const escapeHtml = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
setInterval(renderDebug, 200);

// ---------- screen inspector ----------
// Hover over the screen to see which pixel, color and map tile is under the mouse.
// It reads the last finished frame, so it works while the game is paused too.
const screenEl = $('#screen');
const inspectEl = document.createElement('div');
inspectEl.className = 'inspector';
inspectEl.hidden = true;
document.body.append(inspectEl);
$('#screen-wrap').addEventListener('mouseleave', () => { inspectEl.hidden = true; });
$('#screen-wrap').addEventListener('mousemove', (e) => {
  const r = screenEl.getBoundingClientRect();
  const x = Math.floor(((e.clientX - r.left) / r.width) * 160);
  const y = Math.floor(((e.clientY - r.top) / r.height) * 144);
  if (x < 0 || y < 0 || x >= 160 || y >= 144) { inspectEl.hidden = true; return; }
  const c = gfx.fb[y * 160 + x];
  const lines = [`<b>x ${x}  y ${y}</b>`, `<span class="sw" style="background:${MASTER_PALETTE[c]}"></span> color ${c}`];
  const m = runtime.running && gfx.lastMap;
  if (m) {
    const wx = x + m.camX, wy = y + m.camY;
    if (m.camX || m.camY) lines[0] += `<br>world x ${wx}  y ${wy}`;
    const i = Math.floor((wx - m.sx) / 8), j = Math.floor((wy - m.sy) / 8);
    if (i >= 0 && j >= 0 && i < m.w && j < m.h) {
      const tx = m.cx + i, ty = m.cy + j, n = gfx.mget(tx, ty), f = gfx.fget(n);
      const on = [0, 1, 2, 3, 4, 5, 6, 7].filter((b) => (f >> b) & 1);
      lines.push(`tile ${tx},${ty} → sprite ${n}` + (on.length ? `<br>flags ${on.join(' ')}` : ''));
    }
  }
  inspectEl.innerHTML = lines.join('<br>');
  inspectEl.hidden = false;
  inspectEl.style.left = `${Math.min(e.clientX + 14, window.innerWidth - inspectEl.offsetWidth - 4)}px`;
  inspectEl.style.top = `${e.clientY + 14}px`;
});

// ---------- keyboard shortcuts ----------
window.addEventListener('keydown', (e) => {
  const mod = e.ctrlKey || e.metaKey;
  if (e.key === 'F6' && runtime.running) { e.preventDefault(); setPaused(!runtime.paused); return; }
  if (e.key === 'F7' && runtime.running) { e.preventDefault(); stepFrame(); return; }
  if (mod && e.key === 'Enter') { e.preventDefault(); run(); return; }
  if (mod && e.key.toLowerCase() === 's') { e.preventDefault(); store.saveNow(); return; }
  if (isEditable(e.target)) return; // (Esc in the editor belongs to Vim)
  if (e.key === 'Escape' && runtime.running) { e.preventDefault(); stop(); return; }
  if (runtime.running && input.handles(e)) return; // the game gets these keys
  editors[activeTab].onKey?.(e);
});

// ---------- cart management ----------
const nameInput = $('#cart-name');
nameInput.value = store.cart.name;
nameInput.addEventListener('input', () => {
  store.cart.name = nameInput.value.trim() || 'untitled';
  store.changed('meta');
});

// Swap in a new cart, with the cartridge sliding into the handheld.
async function loadCart(cart) {
  runtime.stop();
  sound.init();
  await insertCartAnimation($('.device'), cart.name, () => {
    sound.sound(3, 'C2', 0.09, 0.7, { decay: true });   // clunk!
    store.replace(cart);
    const screen = $('#screen');
    screen.classList.remove('flash');
    void screen.offsetWidth;                            // restart the CSS animation
    screen.classList.add('flash');
    bootScreen.start();
  });
}

store.on((kind) => {
  if (kind !== 'load') return;
  nameInput.value = store.cart.name;
  editors[activeTab].render();
});

let savedTimer;
store.onSaved = () => {
  const el = $('#save-status');
  el.textContent = 'SAVED';
  el.classList.add('show');
  clearTimeout(savedTimer);
  savedTimer = setTimeout(() => el.classList.remove('show'), 1200);
};

// ---------- FILE menu ----------
const fileMenu = $('#file-menu');
const fileList = fileMenu.querySelector('.menu-list');
function setMenu(open) {
  fileList.hidden = !open;
  $('#btn-file').setAttribute('aria-expanded', String(open));
}
$('#btn-file').addEventListener('click', (e) => { e.stopPropagation(); setMenu(fileList.hidden); });
document.addEventListener('click', () => setMenu(false));
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') setMenu(false); });

const fileActions = {
  async new() {
    const ok = await dialog({
      title: 'START A NEW CART?',
      body: 'This swaps out the cart you\'re editing for a blank one. Use FILE → Save cart first if you want to keep it.',
      confirm: 'NEW CART', cartName: 'untitled',
    });
    if (ok) loadCart(emptyCart());
  },
  open() { $('#file-input').click(); },
  save() {
    download(new Blob([JSON.stringify(toJSON(store.cart))], { type: 'application/json' }), '.rcart.json');
  },
  async savePng() {
    try {
      await document.fonts?.ready;
      const png = await cartToPng(store.cart, labelPicture());
      download(new Blob([png], { type: 'image/png' }), '.rcart.png');
      log('saved a cartridge picture. The whole game is hidden inside it: open it with FILE → Open cart.', 'dim');
    } catch (err) {
      toast(`Couldn't make the picture: ${err.message}`, 'error');
    }
  },
};

function download(blob, ext) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${store.cart.name.replace(/[^a-z0-9_-]+/gi, '-') || 'cart'}${ext}`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

// The picture on the cartridge label: the game's screen if it's running,
// otherwise the first screen of the map (or the sprite sheet if the map is empty).
function labelPicture() {
  if (runtime.running) return $('#screen');
  const surf = new PixelSurface(160, 144);
  const cart = store.cart;
  const mapUsed = cart.map.some((t) => t);
  for (let ty = 0; ty < 18; ty++) {
    for (let tx = 0; tx < 20; tx++) {
      const n = mapUsed ? cart.map[ty * 128 + tx] : (ty < 16 && tx < 16 ? ty * 16 + tx : 0);
      if (n) paintSprite(surf, cart, n, tx * 8, ty * 8);
      else surf.fillRect(tx * 8, ty * 8, 8, 8, [27, 24, 40]);
    }
  }
  surf.commit();
  return surf.canvas;
}

// Open a cart from a .rcart.json file or a cartridge .png
async function openFile(file) {
  try {
    const isPng = file.type === 'image/png' || /\.png$/i.test(file.name);
    const cart = isPng ? await extractCart(new Uint8Array(await file.arrayBuffer())) : fromJSON(JSON.parse(await file.text()));
    await loadCart(cart);
    log(`opened "${store.cart.name}"`, 'dim');
  } catch (err) {
    toast(`Couldn't open that cart: ${err.message}`, 'error');
  }
}
for (const item of fileList.querySelectorAll('[data-file]')) {
  item.addEventListener('click', () => { setMenu(false); fileActions[item.dataset.file](); });
}
$('#file-input').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  e.target.value = '';
  if (file) openFile(file);
});

// Drag a cart file (.json or cartridge .png) anywhere onto the page to load it.
window.addEventListener('dragover', (e) => {
  if (![...e.dataTransfer.types].includes('Files')) return;
  e.preventDefault();
  document.body.classList.add('dropping');
});
window.addEventListener('dragleave', (e) => { if (!e.relatedTarget) document.body.classList.remove('dropping'); });
window.addEventListener('drop', (e) => {
  document.body.classList.remove('dropping');
  const file = e.dataTransfer.files[0];
  if (!file) return;
  e.preventDefault();
  openFile(file);
});

// ---------- PUBLISH: one HTML file that plays the game anywhere ----------
$('#btn-publish').addEventListener('click', async () => {
  try {
    const file = await publishCart(store.cart);
    log(`published ${file}: double-click it to play (works offline, on any computer).`, 'dim');
    toast(`Published ${file}. Double-click it to play!`);
  } catch (err) {
    toast(`Publishing failed: ${err.message}`, 'error');
  }
});

// ---------- the color reference in the cheat sheet ----------
const colorRef = $('#color-ref');
MASTER_PALETTE.forEach((hex, i) => {
  const s = document.createElement('span');
  const n = parseInt(hex.slice(1), 16);
  const lum = 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255);
  s.style.background = hex;
  s.style.color = lum > 140 ? '#0d0b14' : '#fbf7f3';
  s.textContent = i;
  s.title = hex;
  colorRef.append(s);
});

// ---------- preferences: Vim mode and dark/light theme ----------
const vimBtn = $('#btn-vim');
const syncVimBtn = () => vimBtn.classList.toggle('active', codeEditor.vimEnabled);
vimBtn.addEventListener('click', () => { codeEditor.setVim(!codeEditor.vimEnabled); syncVimBtn(); });
syncVimBtn();

// Settings: app theme, editor colors, editor font
let settings = loadSettings();
const editorEls = () => [$('#code-editor'), $('#panel-music'), $('#panel-sfx')];
const applyAll = () => {
  applySettings(settings, editorEls());
  gfx.setFilter(settings.filter);
  $('#screen-wrap').dataset.filter = settings.filter;
};
applyAll();
$('#btn-settings').addEventListener('click', async () => {
  const form = settingsForm(settings, (next) => {
    settings = next;
    saveSettings(settings);
    applyAll();
    editors[activeTab].render();
  });
  const done = dialog({ title: 'SETTINGS', confirm: 'DONE', cancel: null });
  document.querySelector('.dialog h2').after(form);
  await done;
});

// ---------- fullscreen ----------
$('#btn-fullscreen').addEventListener('click', () => {
  $('#screen-wrap').requestFullscreen?.().catch(() => toast('Fullscreen is not available here', 'error'));
});

// ---------- game controllers ----------
// The joypad code (input.js) reads gamepads every frame. Here we just show which one is connected.
function updatePadStatus() {
  const pads = [...(navigator.getGamepads?.() || [])].filter(Boolean);
  const el = $('#pad-status');
  el.textContent = pads.length ? '🎮 PAD READY' : '🎮 NO PAD';
  el.classList.toggle('on', pads.length > 0);
  el.title = pads.length ? pads.map((p) => p.id).join('\n') : 'Plug in or press a button on a gamepad to connect it';
}
window.addEventListener('gamepadconnected', (e) => {
  toast(`Controller connected: ${e.gamepad.id.split('(')[0].trim()}`);
  updatePadStatus();
});
window.addEventListener('gamepaddisconnected', () => { toast('Controller disconnected'); updatePadStatus(); });
updatePadStatus();

// ---------- shell color for the handheld ----------
const SHELLS = [
  ['lagoon', '#39ad9f'], ['cherry', '#d8424f'], ['plum', '#7a4bb0'], ['lemon', '#f7cf3a'],
  ['lime', '#8fcf3e'], ['pearl', '#ddd8cc'], ['graphite', '#3c3849'], ['ice', 'rgba(120, 95, 200, 0.5)'],
];
const device = $('.device');
const shellPicker = $('#shell-picker');
const shellEls = SHELLS.map(([name, color]) => {
  const b = document.createElement('button');
  b.className = 'shell-swatch';
  b.style.background = color;
  b.title = name[0].toUpperCase() + name.slice(1);
  b.addEventListener('click', () => setShell(name));
  shellPicker.append(b);
  return b;
});
function setShell(name) {
  device.dataset.shell = name;
  localStorage.setItem('retromium.shell', name);
  shellEls.forEach((el, i) => el.classList.toggle('active', SHELLS[i][0] === name));
}
setShell(localStorage.getItem('retromium.shell') || 'lagoon');

// ---------- power on ----------
showTab('code');
bootScreen.start();
