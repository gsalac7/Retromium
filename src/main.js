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

const $ = (sel) => document.querySelector(sel);

// ---------- the console ----------
const store = new CartStore(loadLocal() ?? demoCart());
const gfx = new Gfx($('#screen'));
const input = new Input();
input.attach(window);
const sound = new Sound();
const bootScreen = new BootScreen(gfx);

// ---------- the editors ----------
const codeEditor = new CodeEditor(store, { textarea: $('#code'), gutter: $('#gutter') });
const spriteEditor = new SpriteEditor(store, {
  edit: $('#spr-canvas'), sheet: $('#sheet-canvas'), num: $('#spr-num'), colors: $('#spr-colors'),
  palettes: $('#palettes'), master: $('#master'), flags: $('#spr-flags'), tools: $('#spr-tools'),
});
const mapEditor = new MapEditor(store, {
  map: $('#map-canvas'), sheet: $('#map-sheet'), status: $('#map-status'), tileNum: $('#map-tile'),
});
const editors = { code: codeEditor, sprites: spriteEditor, map: mapEditor };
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
  onError: ({ message, line }) => {
    log(message + (line ? `  (line ${line})` : ''), 'error', line);
    if (line) codeEditor.markError(line);
  },
  onState: (running) => {
    document.body.classList.toggle('running', running);
    input.enabled = running;
  },
});

function run() {
  sound.init();
  sound.setVolume(+$('#volume').value);
  codeEditor.clearError();
  clearLog();
  bootScreen.stop();
  document.activeElement?.blur?.(); // so arrow keys go to the game, not the editor
  if (runtime.boot(store.cart)) log(`▶ running "${store.cart.name}"`, 'dim');
}

function stop() {
  runtime.stop();
  bootScreen.start();
}

$('#btn-run').addEventListener('click', run);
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

// ---------- keyboard shortcuts ----------
window.addEventListener('keydown', (e) => {
  const mod = e.ctrlKey || e.metaKey;
  if (mod && e.key === 'Enter') { e.preventDefault(); run(); return; }
  if (mod && e.key.toLowerCase() === 's') { e.preventDefault(); store.saveNow(); return; }
  if (e.key === 'Escape' && runtime.running) { e.preventDefault(); stop(); return; }
  if (isEditable(e.target)) return;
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

function loadCart(cart) {
  stop();
  store.replace(cart);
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

$('#btn-new').addEventListener('click', () => {
  if (confirm('Start a new, empty cart?\n\nThe current cart will be replaced. Use EXPORT first if you want to keep it.')) loadCart(emptyCart());
});
$('#btn-demo').addEventListener('click', () => {
  if (confirm('Load the COIN HOP demo cart?\n\nThe current cart will be replaced. Use EXPORT first if you want to keep it.')) loadCart(demoCart());
});
$('#btn-export').addEventListener('click', () => {
  const blob = new Blob([JSON.stringify(toJSON(store.cart))], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${store.cart.name.replace(/[^a-z0-9_-]+/gi, '-') || 'cart'}.rcart.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
});
$('#btn-import').addEventListener('click', () => $('#file-input').click());
$('#file-input').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  try {
    loadCart(fromJSON(JSON.parse(await file.text())));
    log(`loaded "${store.cart.name}"`, 'dim');
  } catch (err) {
    alert(`Couldn't load that cart: ${err.message}`);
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

// ---------- power on ----------
showTab('code');
bootScreen.start();
