// =====================================================================
//  main.js: wires the console hardware and the editors into the page
// =====================================================================

import { setupInspector } from './editors/inspect.js';
import { firstGame } from './first-game.js';
import { backupReminder } from './backup-reminder.js';
import { setupWorkspace } from './workspace.js';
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
import { exportFolder } from './folder-export.js';
import { dialog, copyText, toast, insertCartAnimation } from './ui.js';
import { cartToPng, extractCart } from './cart-png.js';
import { Achievements, ACHIEVEMENTS } from './achievements.js';
import { ALL_CHALLENGES } from './tutorials/challenges.js';
import { SECTIONS } from './tutorials/index.js';
import { loadProgress } from './editors/learn.js';
import { playLink, shareLink, linkedCartText, decodeCart } from './share.js';
import { PixelSurface, paintSprite } from './editors/shared.js';
import { loadSettings, saveSettings, applySettings, settingsForm } from './settings.js';
import { Shelf, newShelfId } from './shelf.js';
import { showShelf, pickTemplate, showShare } from './shelf-ui.js';
import { splitter } from './splitters.js';
import { planSwap } from './hot-reload.js';
import { History } from './history.js';
import { showHistory } from './history-ui.js';

const $ = (sel) => document.querySelector(sel);

// ---------- the console ----------
const savedCart = loadLocal();
const store = new CartStore(savedCart ?? demoCart());
store.history = new History(store);   // one undo history for every tab (HISTORY button)
const gfx = new Gfx($('#screen'));
const input = new Input();
input.attach(window);
const sound = new Sound();
const bootScreen = new BootScreen(gfx);

// ---------- achievements: badges for learning milestones ----------
const awards = new Achievements((a) => {
  toast(`${a.icon}  ACHIEVEMENT: ${a.title.toUpperCase()}`, 'award');
  if (sound.init()) { sound.sound(1, 'C6', 0.08, 0.35, { duty: 1 }); setTimeout(() => sound.sound(1, 'G6', 0.16, 0.35, { duty: 1 }), 90); }
  updateAwards();
});
function updateAwards() { $('#awards-count').textContent = `${awards.count}/${ACHIEVEMENTS.length}`; }
updateAwards();
$('#btn-awards').addEventListener('click', () => dialog({
  title: `ACHIEVEMENTS ${awards.count}/${ACHIEVEMENTS.length}`,
  body: `Badges for trying things out. Each one is a hint about something worth learning next.${awards.listHtml()}`,
  confirm: 'CLOSE', cancel: null,
}));
let codeEdited = false, crashed = false;

// ---------- MY GAMES: every game you make is kept on the shelf by itself ----------
// A cart goes on the shelf once it's really yours: made from FILE → New cart,
// opened from a file or a link, or changed in any editor. (Just loading a
// tutorial to play it doesn't fill the shelf up.)
const shelf = new Shelf();
const firstShelfVisit = !shelf.currentId;
let shelfId = shelf.currentId ?? newShelfId();
let onShelf = firstShelfVisit && !!savedCart;   // work from before the shelf existed is the player's own
let shelfThumb = null;                          // the picture on its shelf card
let shelfTimer;
let working = null;
let runNumber = 0;
const reminders = backupReminder(() => fileActions.save());
reminders.open(shelfId);
shelf.currentId = shelfId;
let saveVersion = 0;
let saveState = 'checking';
function markSave(state) {
  saveState = state;
  const status = $('#save-status');
  status.dataset.state = state;
  status.textContent = { starter: 'Starter game', pending: 'Saving…', saved: '✓ In My Games', error: 'Backup needed' }[state];
  status.title = state === 'error' ? 'Use File → Download backup to keep your work' :
    state === 'starter' ? 'Edit this game or choose File → Save to My Games' : 'Saved in this browser only';
}
const shelfReady = shelf.get(shelfId).then((game) => {
  if (saveVersion) return;
  if (game) {
    // A browser can clear the last-open editor separately from My Games.
    // Never overwrite the saved game with an unrelated or older editor snapshot.
    if (!savedCart || JSON.stringify(toJSON(savedCart)) !== JSON.stringify(game.cart)) {
      shelfId = newShelfId();
      shelf.currentId = shelfId;
      reminders.open(shelfId);
      if (savedCart) {
        onShelf = true;
        toast('Two versions found. Keeping this one separately in My Games.');
        return saveToShelf();
      }
      markSave('starter');
      return;
    }
    onShelf = true;
    shelfThumb = game.thumb;
    working = game.working ?? null;
    markSave('saved');
  } else if (onShelf) return saveToShelf();
  else markSave('starter');
}).catch(() => markSave('error'));

async function saveToShelf() {
  clearTimeout(shelfTimer);
  shelfTimer = null;
  if (!onShelf) return;
  const version = ++saveVersion;
  const id = shelfId;
  try {
    if (shelf.memory) throw new Error('Browser storage unavailable');
    if (runtime.running && !runningExample) shelfThumb = pictureUrl($('#screen'));
    await shelf.put({ id, working, name: store.cart.name, cart: toJSON(store.cart), thumb: shelfThumb ?? pictureUrl(labelPicture()), updated: Date.now() });
    if (version === saveVersion) markSave('saved');
    if (!awards.has('five-carts') && awards.remember('saved-games', id) >= 5) awards.unlock('five-carts');
  } catch (err) {
    if (version === saveVersion) markSave('error');
    console.warn('Could not keep the game in MY GAMES:', err);
  }
}

function queueShelfSave() {
  ++saveVersion;
  if (saveState !== 'pending') markSave('pending');
  clearTimeout(shelfTimer);
  shelfTimer = setTimeout(saveToShelf, 1000);
}

async function flushShelf() {
  await shelfReady;
  if (onShelf && saveState !== 'saved') await saveToShelf();
}

async function keepGame() {
  onShelf = true;
  store.saveNow();
  markSave('pending');
  await saveToShelf();
  if (saveState === 'saved') toast('Saved in My Games in this browser.');
  if (saveState === 'error') toast('Could not save here. Choose File → Download backup.', 'error');
}

// A canvas as a small 160×144 picture.
function pictureUrl(source) {
  const c = document.createElement('canvas');
  c.width = 160;
  c.height = 144;
  const ctx = c.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(source, 0, 0, 160, 144);
  return c.toDataURL('image/png');
}

// Insert a built-in game's cart (from its LEARN lesson, or from MY GAMES → BUILT-IN GAMES).
async function insertLesson(lesson) {
  const ok = await dialog({
    title: 'INSERT CARTRIDGE?',
    body: `This swaps out the cart you're editing. Don't worry: your own games stay safe in MY GAMES.`,
    confirm: 'INSERT', cartName: lesson.title,
  });
  if (!ok) return;
  let cart;
  try { cart = lesson.build(); }
  catch (err) {             // a mistake in the game's own data: say so instead of doing nothing
    log(`couldn't build "${lesson.title}": ${err.message}`, 'error');
    return;
  }
  if (await loadCart(cart) === false) return;
  log(`inserted "${lesson.title}". Press RUN to play, then read along in LEARN.`, 'dim');
  awards.unlock('tutorial-cart');
}

async function openShelf() {
  await flushShelf();
  showShelf({
    shelf, saveState,
    current: { id: shelfId, name: store.cart.name, thumb: shelfThumb ?? pictureUrl(labelPicture()), cart: toJSON(store.cart) },
    onKeep: async () => { await keepGame(); openShelf(); },
    onImport: () => fileActions.open(),
    onBackup: (game) => backup(game.cart, game.name, game.id),
    onShare: (game) => shareGame(fromJSON(game.cart)),
    onNew: () => fileActions.new(),
    // every game in LEARN that has a cart, grouped like LEARN's sections
    builtIn: SECTIONS.map((s) => ({ title: s.title, lessons: s.lessons.filter((l) => l.build) })).filter((s) => s.lessons.length),
    onBuiltIn: (lesson) => insertLesson(lesson),
    onOpen: async (game) => {
      const cart = fromJSON(game.cart);
      cart.name = game.name;
      // a COPY has no id yet: it becomes a new game on the shelf
      if (await loadCart(cart, game.id ? { id: game.id, thumb: game.thumb, checkpoint: game.working } : { keep: true, thumb: game.thumb }) === false) return;
      log(`opened "${cart.name}" from MY GAMES`, 'dim');
    },
  });
}
$('#btn-shelf').addEventListener('click', openShelf);
$('#btn-history').addEventListener('click', () => showHistory({ history: store.history, restore: codeEditor.restore, openTab: (name) => showTab(name) }));

// ---------- the editors ----------
const codeEditor = new CodeEditor(store, {
  parent: $('#code-editor'),
  onRun: () => run(),
  onSave: keepGame,
});
codeEditor.restore = {
  available: () => !!working,
  async open() {
    if (!working) return;
    const cart = fromJSON(working);
    cart.name = cart.name.slice(0, 15) + ' restored';
    if (await loadCart(cart, { keep: true })) {
      showTab('code');
      toast('Opened the last working version as a separate copy.');
    }
  },
};
const spriteEditor = new SpriteEditor(store, {
  sample: $('#spr-sample'), call: $('#spr-call'), tip: $('#spr-tip'), paletteTip: $('#palette-tip'),
  edit: $('#spr-canvas'), sheet: $('#sheet-canvas'), num: $('#spr-num'), colors: $('#spr-colors'),
  palettes: $('#palettes'), master: $('#master'), flags: $('#spr-flags'), tools: $('#spr-tools'), anim: $('#spr-anim'),
  sheets: $('#spr-sheets'), sheetNum: $('#spr-sheet-num'),
});
const mapEditor = new MapEditor(store, {
  sample: $('#brush-sample'), tip: $('#map-tip'),
  map: $('#map-canvas'), sheet: $('#map-sheet'), status: $('#map-status'), tileNum: $('#map-tile'), tools: $('#map-tools'),
  preview: $('#map-preview'), previewInfo: $('#map-preview-info'),
  layers: $('#map-layers'), layerHint: $('#map-layer-hint'), sheetNote: $('#map-sheet-note'),
});
const learnPanel = new LearnPanel({
  list: $('#lesson-list'),
  article: $('#lesson'),
  onLoad: (lesson) => insertLesson(lesson),
  // Lesson save() calls get their own namespace, even if the learner's
  // cart also stores a high score called "best".
  onTry: (code, label) => run({ ...store.cart, name: `learn.${learnPanel.current}.${label}`, code }, label),
  getCart: () => store.cart,
  onSolved: () => {
    awards.unlock('first-challenge');
    const progress = loadProgress();
    if (ALL_CHALLENGES.every((c) => progress[c.id])) awards.unlock('all-challenges');
  },
  onAward: (id) => awards.unlock(id),
  // a finished build-along becomes a cart of its own
  onKeepCode: async (code, title) => {
    const ok = await dialog({
      title: 'PUT IT IN A NEW CART?',
      body: 'Your game goes into a fresh cart, ready to change and add sprites, music and more. It also goes in MY GAMES, next to your other games.',
      confirm: 'INSERT', cartName: title,
    });
    if (!ok) return;
    if (await loadCart({ ...emptyCart(title.toLowerCase()), code }, { keep: true }) === false) return;
    showTab('code');
    log(`"${title}" is in your cart now. Press RUN to play it, and make it your own!`, 'dim');
  },
});
const musicEditor = new MusicEditor(store, $('#panel-music'), sound);
const sfxEditor = new SfxEditor(store, $('#panel-sfx'), sound);
const editors = { learn: learnPanel, code: codeEditor, sprites: spriteEditor, map: mapEditor, music: musicEditor, sfx: sfxEditor };
let activeTab = 'code';
const workspace = setupWorkspace();

function showTab(name) {
  activeTab = name;
  $('#btn-run').textContent = name === 'learn' ? '▶ My game' : '▶ RUN';
  $('#btn-run').title = name === 'learn' ? 'Run your own cart. Use Run inside the lesson to try its code.' : 'Run (Ctrl/Cmd+Enter)';
  for (const b of document.querySelectorAll('.tabs [data-tab]')) {
    const selected = b.dataset.tab === name;
    b.classList.toggle('active', selected);
    b.setAttribute('aria-pressed', selected);
  }
  for (const p of document.querySelectorAll('.panel')) p.hidden = p.id !== `panel-${name}`;
  workspace.edit();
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
    row.addEventListener('click', () => { showTab('code'); codeEditor.gotoLine(codeEditor.locateLine(line)); });
  }
  logEl.append(row);
  while (logEl.children.length > 200) logEl.firstChild.remove();
  logEl.scrollTop = logEl.scrollHeight;
}
const clearLog = () => { logEl.innerHTML = ''; };

// ---------- running games ----------
const runtime = new Runtime({
  gfx, input, sound,
  onLog: (text) => { log(text); if (!runningExample) awards.unlock('used-watch'); },
  onError: ({ message, line, hint }) => {
    // a crash in a LEARN example has nothing to do with the cart's code, so no jump-to-line links
    const cartLine = runningExample ? null : line;
    if (runningExample) learnPanel.showError(message, line, hint);
    log(message + (line ? `  (line ${line})` : ''), 'error', cartLine);
    if (hint) log('💡 ' + hint, 'hint', cartLine);
    if (!runningExample) {
      crashed = true;
      if (runtime.code === store.cart.code) {
        showTab('code');
        setGameFocus(false);
        codeEditor.guide.report({ message, line, hint });
      } else {
        toast('An older version stopped. Press Run to check your latest edits.');
      }
    }
    if (lastLiveSwap && performance.now() - lastLiveSwap < 5000) log('This happened just after your code changed while the game ran. Fix it, then press RUN to start the game fresh.', 'dim');
  },
  onState: (running) => {
    document.body.classList.toggle('running', running);
    $('#btn-stop').disabled = !running;
    document.body.classList.remove('paused');
    const pb = document.querySelector('#dbg-pause');
    if (pb) pb.textContent = '⏸ PAUSE';
    input.enabled = running && gameFocus;
  },
});

// Keys go to whatever you clicked last: the game (the handheld) or an editor.
// So you can paint the map with its W/S shortcuts while the game keeps running.
let gameFocus = true;
function setGameFocus(on) {
  gameFocus = on;
  input.enabled = runtime.running && on;
  if (!on) input.keys.clear();
  document.body.classList.toggle('game-focus', on);
}
document.addEventListener('pointerdown', (e) => {
  if (!e.target.closest('.dialog-backdrop')) setGameFocus(!!e.target.closest('.device-area, #inspect-toggle, #variables button'));
}, true);
document.body.classList.add('game-focus');

// What's in the console: the cart, or an example from the LEARN tab?
let runningExample = false;

// ---------- LIVE: edits reach the running game without restarting it ----------
// Sprites, map, sounds and music are copied in as you draw. Code is swapped in
// a moment after you stop typing, and the game keeps its variables (see hot-reload.js).
let live = localStorage.getItem('retromium.live') !== 'off';
let liveTimer = null, liveAssetsQueued = false, lastLiveError = '', lastLiveSwap = 0;
const warnedNew = new Set();
const liveBtn = $('#btn-live');
const showLive = () => {
  liveBtn.classList.toggle('active', live);
  liveBtn.setAttribute('aria-pressed', live);
};
showLive();
liveBtn.addEventListener('click', () => {
  live = !live;
  localStorage.setItem('retromium.live', live ? 'on' : 'off');
  showLive();
  toast(live ? 'LIVE is on: your changes show up in the running game.' : 'LIVE is off: changes show up the next time you press RUN.');
});
const liveTarget = () => live && runtime.running && !runningExample;

function liveCode() {
  if (!liveTarget()) return;
  if (runtime.code === store.cart.code) {
    if (lastLiveError) codeEditor.guide.clear();
    lastLiveError = '';
    return;
  }
  const plan = planSwap(runtime.code, store.cart.code);
  const result = runtime.hotSwap(store.cart.code, plan);
  if (!result.ok) {
    // half-typed code: the game keeps running the old version until it's fixed
    if (result.error !== lastLiveError) log(`⚡ the game keeps its old code until this is fixed: ${result.error}`, 'dim');
    codeEditor.guide.report({ message: result.error }, true);
    lastLiveError = result.error;
    return;
  }
  lastLiveError = '';
  lastLiveSwap = performance.now();
  codeEditor.guide.clear();
  flashLive();
  for (const name of plan.added) {
    if (warnedNew.has(name)) continue;
    warnedNew.add(name);
    log(`⚡ "${name}" is new, so it has no value yet. If init() sets it up, press RUN to start the game fresh.`, 'dim');
  }
}

function liveAssets() {
  liveAssetsQueued = false;
  if (liveTarget()) { runtime.syncAssets(store.cart); flashLive(); }
}

function flashLive() {
  liveBtn.classList.remove('flash');
  void liveBtn.offsetWidth;
  liveBtn.classList.add('flash');
}

store.on((kind) => {
  if (!liveTarget()) return;
  if (kind === 'code') { clearTimeout(liveTimer); liveTimer = setTimeout(liveCode, 600); }
  if (['sprites', 'map', 'sfx', 'music'].includes(kind) && !liveAssetsQueued) {
    liveAssetsQueued = true;
    requestAnimationFrame(liveAssets);
  }
});

/** Run the cart (or, from the LEARN tab, some example code with the cart's sprites and sounds). */
function run(cart = store.cart, example = null) {
  workspace.play();
  if (!example) learnPanel.clearRun();
  runningExample = !!example;
  setGameFocus(true);
  sound.init();
  sound.setVolume(+$('#volume').value);
  lastLiveSwap = 0;
  lastLiveError = '';
  const checking = !example && (codeEditor.guide.problem || codeEditor.guide.retry);
  if (!example) codeEditor.guide.clear();
  clearLog();
  bootScreen.stop();
  document.activeElement?.blur?.(); // so arrow keys go to the game, not the editor
  if (example) log(`▶ running the ${example} (your game is unchanged)`, 'dim');
  const attempt = ++runNumber;
  const id = shelfId;
  const snapshot = example ? null : structuredClone(toJSON(cart));
  const booted = runtime.boot(cart);
  if (booted && !example) log(`▶ running "${cart.name}"`, 'dim');
  if (example) { awards.unlock('first-example'); return; }
  awards.unlock('first-run');
  if (codeEdited) awards.unlock('first-edit');
  // a second later: is it still running? Then award what this run earned (fixing a crash, watch(), save())
  const wasCrashed = crashed;
  setTimeout(() => {
    if (!runtime.running || runningExample || attempt !== runNumber || id !== shelfId) return;
    if (runtime.code === snapshot.code && runtime.frame > 0) {
      working = snapshot;
      intro.played();
    }
    if (checking && !crashed && runtime.code === store.cart.code) toast('Your game is running again.');
    if (wasCrashed && !crashed) awards.unlock('bug-fixed');
    if (runtime.watches.size) awards.unlock('used-watch');
    if (onShelf) saveToShelf();     // refresh its picture in MY GAMES
    if (/\bsave\s*\(/.test(cart.code.replace(/\/\/.*$/gm, ''))) awards.unlock('saved-progress');
  }, 1000);
  if (booted) crashed = false;
}

function stop() {
  learnPanel.clearRun();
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
setupInspector(runtime, () => run(), setPaused, stepFrame);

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
  if (e.defaultPrevented || document.querySelector('.dialog-backdrop') || !fileList.hidden) return;
  const mod = e.ctrlKey || e.metaKey;
  if (e.key === 'F6' && runtime.running) { e.preventDefault(); setPaused(!runtime.paused); return; }
  if (e.key === 'F7' && runtime.running) { e.preventDefault(); stepFrame(); return; }
  if (mod && e.key === 'Enter') { e.preventDefault(); run(); return; }
  if (mod && e.key.toLowerCase() === 's') { e.preventDefault(); keepGame(); return; }
  if (isEditable(e.target)) return; // (Esc in the editor belongs to Vim)
  if (e.key === 'Escape' && runtime.running) { e.preventDefault(); stop(); return; }
  if (runtime.running && gameFocus && input.handles(e)) return; // the game gets these keys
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
// keep: put it in MY GAMES straight away. id: it's already there (opened from MY GAMES).
async function loadCart(cart, { id = null, keep = false, thumb = null, checkpoint = null } = {}) {
  await flushShelf();
  if (onShelf && saveState === 'error' && !await dialog({
    title: 'UNSAVED CHANGES', body: 'This game could not be saved. Cancel and use File → Download backup to keep it. Switching now can lose your edits.',
    confirm: 'SWITCH ANYWAY',
  })) return false;
  learnPanel.clearRun();
  runtime.stop();
  sound.init();
  await insertCartAnimation($('.device'), cart.name, () => {
    sound.sound(3, 'C2', 0.09, 0.7, { decay: true });   // clunk!
    ++saveVersion;
    shelfId = id ?? newShelfId();
    shelf.currentId = shelfId;
    onShelf = !!id || keep;
    shelfThumb = thumb;
    working = checkpoint;
    reminders.open(shelfId);
    store.replace(cart);
    markSave(id ? 'saved' : keep ? 'pending' : 'starter');
    const screen = $('#screen');
    screen.classList.remove('flash');
    void screen.offsetWidth;                            // restart the CSS animation
    screen.classList.add('flash');
    bootScreen.start();
  });
  if (keep) await saveToShelf();
  return true;
}

store.on((kind) => {
  const firsts = { sprites: 'first-sprite', map: 'first-map', sfx: 'first-sfx', music: 'first-song' };
  if (firsts[kind]) awards.unlock(firsts[kind]);
  if (kind === 'code') codeEdited = true;
  if (kind !== 'load' && kind !== 'bank' && kind !== 'restore') { reminders.change(); onShelf = true; queueShelfSave(); }   // changed it: it's yours now
  if (kind !== 'load') return;
  nameInput.value = store.cart.name;
  editors[activeTab].render();
});

// ---------- FILE menu ----------
const fileMenu = $('#file-menu');
const fileList = fileMenu.querySelector('.menu-list');
function setMenu(open) {
  fileList.hidden = !open;
  $('#btn-file').setAttribute('aria-expanded', String(open));
  if (open) {
    fileList.querySelector('[data-file=keep] small').textContent = saveState === 'saved'
      ? 'Already saved here · edits save automatically' : 'Keep this game in this browser';
    fileList.querySelector('button').focus();
  } else {
    fileList.querySelector('[data-more]').setAttribute('aria-expanded', 'false');
    fileList.querySelectorAll('[data-file=savePng], [data-file=webFolder]').forEach(b => b.hidden = true);
  }
}
$('#btn-file').addEventListener('click', () => setMenu(fileList.hidden));
document.addEventListener('click', e => { if (!fileList.hidden && !fileMenu.contains(e.target)) setMenu(false); });
fileMenu.addEventListener('focusout', e => {
  if (e.relatedTarget && !fileMenu.contains(e.relatedTarget)) setMenu(false);
});
fileList.querySelector('[data-more]').onclick = (e) => {
  const more = e.currentTarget;
  const expand = more.getAttribute('aria-expanded') !== 'true';
  more.setAttribute('aria-expanded', String(expand));
  fileList.querySelectorAll('[data-file=savePng], [data-file=webFolder]').forEach(b => b.hidden = !expand);
  if (expand) fileList.scrollTop = fileList.scrollHeight;
};
fileMenu.addEventListener('keydown', e => {
  if (fileList.hidden) return;
  const items = [...fileList.querySelectorAll('button:not([hidden])')];
  const index = items.indexOf(document.activeElement);
  const target = { ArrowDown: index + 1, ArrowUp: index - 1, Home: 0, End: items.length - 1 }[e.key];
  if (e.key !== 'Escape' && target === undefined) return;
  e.preventDefault();
  e.stopPropagation();
  if (e.key === 'Escape') { setMenu(false); $('#btn-file').focus(); }
  else items[(target + items.length) % items.length].focus();
});

const fileActions = {
  // pick a starter game; the one you were editing stays in MY GAMES
  async new() {
    const pick = await pickTemplate();
    if (!pick) return;
    if (await loadCart(pick.cart, { keep: true, thumb: pick.thumb }) === false) return;
    log(`started "${pick.cart.name}" from the ${pick.title} template. Press RUN to play it, then change the numbers at the top of the CODE tab.`, 'dim');
  },
  guide() { intro.start(); },
  shelf() { openShelf(); },
  open() { $('#file-input').click(); },
  keep: keepGame,
  save() { backup(toJSON(store.cart), store.cart.name); },
  async playLink() {
    const cart = fromJSON(toJSON(store.cart));
    try {
      const text = shareLink(cart).then(playLink);
      if (globalThis.ClipboardItem && navigator.clipboard?.write) {
        const data = text.then(url => new Blob([url], { type: 'text/plain' }));
        await navigator.clipboard.write([new ClipboardItem({ 'text/plain': data })]);
      } else if (!await copyText(await text)) {
        shareGame(cart);
        return;
      }
      awards.unlock('shared');
      toast('Play link copied. Paste it into a message to share this version.');
    } catch { shareGame(cart); }
  },
  share() { shareGame(fromJSON(toJSON(store.cart))); },
  // The game as a folder of files to keep working on outside Retromium (see folder-export.js).
  async webFolder() {
    try {
      const file = await exportFolder(store.cart);
      log(`exported ${file}: unzip it and open index.html to play. Change game.js, the PNGs in sprites/ or the files in data/, then reload the page.`, 'dim');
      toast(`Exported ${file}. Unzip it and open index.html!`);
    } catch (err) {
      toast(`Export failed: ${err.message}`, 'error');
    }
  },
  async savePng() {
    try {
      await document.fonts?.ready;
      const png = await cartToPng(store.cart, labelPicture());
      reminders.downloaded(shelfId);
      download(new Blob([png], { type: 'image/png' }), '.rcart.png');
      awards.unlock('saved-cart');
      log('saved a cartridge picture. The whole game is hidden inside it: open it with FILE → Open backup.', 'dim');
    } catch (err) {
      toast(`Couldn't make the picture: ${err.message}`, 'error');
    }
  },
};


$('#quick-play-link').onclick = fileActions.playLink;

function backup(data, name, id = shelfId) {
  reminders.downloaded(id);
  download(new Blob([JSON.stringify(data)], { type: 'application/json' }), '.rcart.json', name);
  awards.unlock('saved-cart');
  toast('Check your downloads for the .rcart.json file. Use File → Open backup to edit it again.');
}

function shareGame(cart) {
  showShare(cart.name, () => shareLink(cart), () => publishGame(cart), () => awards.unlock('shared'));
}

function download(blob, ext, name = store.cart.name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${name.replace(/[^a-z0-9_-]+/gi, '-') || 'cart'}${ext}`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

// The picture on the cartridge label: the game's screen if it's running,
// otherwise the first screen of the map (or the sprite sheet if the map is empty).
function labelPicture() {
  if (runtime.running && !runningExample) return $('#screen');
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
    if (await loadCart(cart, { keep: true }) === false) return;
    toast(saveState === 'saved' ? 'Opened a new copy in My Games. Your original is unchanged.' : 'Opened a copy. Keep your backup file.', saveState === 'saved' ? 'info' : 'error');
    log(`opened "${store.cart.name}"`, 'dim');
  } catch (err) {
    toast(`Choose a Retromium .rcart.json or cartridge PNG. Your open game is unchanged.`, 'error');
  }
}
for (const item of fileList.querySelectorAll('[data-file]')) {
  item.addEventListener('click', () => { setMenu(false); $('#btn-file').focus(); fileActions[item.dataset.file](); });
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
$('#btn-publish').addEventListener('click', () => publishGame(store.cart));
async function publishGame(cart) {
  try {
    const file = await publishCart(cart);
    log(`published ${file}: double-click it to play (works offline, on any computer).`, 'dim');
    toast(`Published ${file}. Double-click it to play!`);
    awards.unlock('published');
  } catch (err) {
    toast(`Publishing failed: ${err.message}`, 'error');
  }
}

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
const syncVimBtn = () => {
  vimBtn.classList.toggle('active', codeEditor.vimEnabled);
  vimBtn.setAttribute('aria-pressed', codeEditor.vimEnabled);
};
vimBtn.addEventListener('click', () => { codeEditor.setVim(!codeEditor.vimEnabled); syncVimBtn(); });
syncVimBtn();

// Settings: app theme, editor colors, editor font
let settings = loadSettings();
// what gets the EDITOR COLORS: the CODE tab, the music and SFX editors, and every code box in LEARN
const EDITOR_PARTS = '#code-editor, #panel-music, #panel-sfx, .code-box';
const applyAll = () => {
  applySettings(settings, EDITOR_PARTS);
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
  el.title = pads.length ? pads.map((p) => p.id).join('\n') + '\nPress START to run the game' : 'Plug in or press a button on a gamepad to connect it';
}
window.addEventListener('gamepadconnected', (e) => {
  toast(`Controller connected: ${e.gamepad.id.split('(')[0].trim()}`);
  updatePadStatus();
});
window.addEventListener('gamepaddisconnected', () => { toast('Controller disconnected'); updatePadStatus(); });

// START on the first gamepad works like the RUN button when no game is running
// (on the boot screen, after STOP, or after a crash). While a game runs, START
// belongs to the game. Any gamepad button also hands the keys back to the game
// if you'd clicked into an editor.
let padStartWasDown = false;
const PAD_START = 9;   // START in the browser's "standard" gamepad layout
(function watchPadStart() {
  requestAnimationFrame(watchPadStart);
  const pad = [...(navigator.getGamepads?.() || [])].find(Boolean);
  if (!pad) return;
  const startDown = !!pad.buttons[PAD_START]?.pressed;
  const pressed = startDown && !padStartWasDown;
  padStartWasDown = startDown;
  const dialogOpen = !!document.querySelector('.dialog-backdrop');
  if (runtime.running && !gameFocus && pad.buttons.some((b) => b.pressed)) setGameFocus(true);
  if (pressed && !runtime.running && !dialogOpen) {
    run();
    input.ignoreUntilReleased('start');   // don't let this press also skip the game's title screen
  }
})();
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

window.addEventListener('pagehide', () => { if (shelfTimer) { store.saveNow(); saveToShelf(); } });

// ---------- resizable areas: drag the bars between them ----------
{
  const root = document.documentElement, deviceArea = $('.device-area');
  // The handheld's column: its width decides how big the game screen is drawn.
  // (The device adds about 110 pixels of plastic around the 160-pixel-wide screen.)
  splitter($('#split-main'), {
    name: 'device', sign: -1, min: 300, max: () => window.innerWidth - 420,
    get: () => deviceArea.offsetWidth,
    set: (w) => {
      deviceArea.style.width = `${w}px`;
      root.style.setProperty('--scale', Math.max(1, Math.floor(((w - 110) / 160) * 4) / 4));
    },
    reset: () => { deviceArea.style.width = ''; root.style.removeProperty('--scale'); },
  });
  const cheat = $('.cheatsheet');
  splitter($('#split-code'), {
    name: 'cheatsheet', sign: -1, min: 150, max: 700,
    get: () => cheat.offsetWidth, set: (w) => { cheat.style.width = `${w}px`; }, reset: () => { cheat.style.width = ''; },
  });
  const list = $('#lesson-list');
  splitter($('#split-learn'), {
    name: 'lessons', sign: 1, min: 170, max: 600,
    get: () => list.offsetWidth, set: (w) => { list.style.width = `${w}px`; }, reset: () => { list.style.width = ''; },
  });
}

const intro = firstGame({
  editor: codeEditor, load: loadCart, run: () => run(), backup: fileActions.save,
  fresh: firstShelfVisit && !savedCart, store, edit: () => showTab('code'),
});

// ---------- power on ----------
showTab(location.hash === '#learn' ? 'learn' : 'code');
window.addEventListener('hashchange', () => {
  if (location.hash === '#learn') showTab('learn');
});
bootScreen.start();
openLinkedCart();

// Opened from a share link (…#cart=…)? Offer to load that game and play it.
async function openLinkedCart() {
  const text = linkedCartText();
  if (!text) return;
  history.replaceState(null, '', location.pathname + location.search); // so a reload doesn't ask again
  let cart;
  try { cart = await decodeCart(text); } catch {
    toast('That share link looks broken or cut short: ask for it again.', 'error');
    return;
  }
  const ok = await dialog({
    title: 'OPEN A SHARED GAME?',
    body: `Someone shared <b>${escapeHtml(cart.name)}</b> with you. It goes in MY GAMES, next to your own games.`
      + '<br><span class="dim">A game\'s code runs in your browser, so only open links from people you trust.</span>',
    confirm: 'OPEN AND PLAY', cartName: cart.name,
  });
  if (!ok) return;
  if (await loadCart(cart, { keep: true }) === false) return;
  log(`opened the shared game "${cart.name}"`, 'dim');
  run();
}
