// Checks EXPORT AS WEB FOLDER: the folder's files load like a browser would
// load them (plain scripts sharing one global scope), give back the same
// cart, play, and pick up edits to game.js, the sprite PNG and the data files.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import vm from 'node:vm';
import { ENGINE_FILES } from '../src/publish.js';
import { folderFiles, makeZip, encodePng } from '../src/folder-export.js';
import { noteName, noteFromName, SHEET_PX } from '../src/folder-format.js';
import { MASTER_PALETTE } from '../src/console/specs.js';
import { LESSONS } from '../src/tutorials/index.js';
import { useSheet } from '../src/cart.js';

const src = (f) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');
const engineSources = ENGINE_FILES.map(src);
const formatSource = src('folder-format.js');

// A demo cart with music, sound effects and both map layers, plus an extra sprite sheet.
const cart = LESSONS.find((l) => l.id === 'lantern-vale').build();
const sheet3 = useSheet(cart, 3);
sheet3.sprites.set([1, 2, 3, 0, 3, 2, 1], 64 * 5);
sheet3.spritePal[5] = 6;
sheet3.flags[5] = 0x81;
// sprite 7 uses a palette whose see-through colour is also its outline colour
cart.palettes.set([0, 29, 19, 0], 2 * 4);
cart.spritePal[7] = 2;
cart.sprites.set([3, 3, 1, 2, 0, 3], 7 * 64);
assert.ok(cart.patterns.some((v) => v) && cart.mapTop.some((v) => v) && cart.sfx.some((f) => f.vol.some((v) => v)));

const files = await folderFiles(cart, engineSources, formatSource);
const file = (path) => files.find((f) => f.path === path).data;
const text = (path) => new TextDecoder().decode(file(path));
assert.deepEqual(files.map((f) => f.path).sort(), ['README.txt', 'data/map.js', 'data/music.js', 'data/palettes.js', 'data/sfx.js',
  'data/sprites.js', 'engine/retromium.js', 'game.js', 'index.html', 'sprites/sheet-0.png', 'sprites/sheet-3.png']);
assert.ok(!/^\s*(import|export)\s/m.test(text('engine/retromium.js')), 'the engine is a plain script');

// index.html loads every file with a plain <script src>: that works from file://, where fetch() and modules don't.
const html = text('index.html');
for (const s of ['engine/retromium.js', 'data/sprites.js', 'game.js']) assert.ok(html.includes(`<script src="${s}"></script>`), s);
assert.ok(!/type="module"|fetch\(/.test(html), 'nothing that fails from file://');

// ---------- load the folder the way a browser does ----------
/** Decode one of our PNGs (8-bit RGBA, filter 0) back to RGBA bytes. */
function decodePng(png) {
  const idat = [];
  for (let o = 8; o < png.length;) {
    const len = new DataView(png.buffer, png.byteOffset + o).getUint32(0);
    const type = String.fromCharCode(...png.subarray(o + 4, o + 8));
    if (type === 'IDAT') idat.push(png.subarray(o + 8, o + 8 + len));
    o += 12 + len;
  }
  const raw = inflateSync(Buffer.concat(idat));
  const rgba = new Uint8ClampedArray(SHEET_PX * SHEET_PX * 4);
  for (let y = 0; y < SHEET_PX; y++) rgba.set(raw.subarray(y * (SHEET_PX * 4 + 1) + 1, (y + 1) * (SHEET_PX * 4 + 1)), y * SHEET_PX * 4);
  return rgba;
}

/**
 * Run the folder's scripts in one shared global scope, like <script> tags,
 * and return the cart they describe. `edit` swaps in changed files;
 * readPngs: false is a page opened from disk, where the PNGs can't be read.
 */
function loadFolder(edit = {}, readPngs = true) {
  const ctx = vm.createContext({ console, performance, requestAnimationFrame: () => 0, cancelAnimationFrame() {} });
  vm.runInContext('var GAME = {};', ctx);
  for (const s of ['engine/retromium.js', 'data/palettes.js', 'data/sprites.js', 'data/map.js', 'data/music.js', 'data/sfx.js', 'game.js']) {
    vm.runInContext(edit[s] ?? text(s), ctx, { filename: s });
  }
  const R = vm.runInContext('Retromium', ctx);
  const { cart: loaded, codeText, pictures } = R.cartFromGame(vm.runInContext('GAME', ctx));
  if (readPngs) {
    for (const n of [0, 3]) R.useSheetPicture(loaded, n, decodePng(edit[`sprites/sheet-${n}.png`] ?? file(`sprites/sheet-${n}.png`)), SHEET_PX, SHEET_PX, pictures[n]);
  }
  return { R, loaded, codeText };
}

const same = (a, b, what) => assert.deepEqual(Array.from(a), Array.from(b), what);
function sameCart(loaded, codeText) {
  assert.equal(codeText, cart.code, 'code survives the trip');
  assert.equal(loaded.name, cart.name);
  for (const k of ['sprites', 'flags', 'spritePal', 'palettes', 'map', 'mapTop', 'patterns']) same(loaded[k], cart[k], k);
  assert.deepEqual(JSON.parse(JSON.stringify(loaded.songs)), cart.songs, 'songs');
  same(loaded.waveform, cart.waveform, 'waveform');
  assert.deepEqual(JSON.parse(JSON.stringify(loaded.sfx)), JSON.parse(JSON.stringify(cart.sfx)), 'sound effects');
  for (const k of ['sprites', 'flags', 'spritePal']) same(loaded.banks[2][k], sheet3[k], `sheet 3 ${k}`);
  assert.deepEqual(Array.from(loaded.banks, (b) => !!b), [false, false, true, false, false, false, false], 'only the used sheet');
}
const { R, loaded, codeText } = loadFolder();
sameCart(loaded, codeText);
// opened from disk, the text copy of the pixels gives the same sprites
const fromDisk = loadFolder({}, false);
sameCart(fromDisk.loaded, fromDisk.codeText);

// it plays
const silent = { sound() {}, play() {}, quiet() {}, wave() {} };
function play(c) {
  const errors = [];
  const rt = new R.Runtime({ gfx: new R.Gfx(), input: new R.Input(), sound: silent, onError: (e) => errors.push(e) });
  const ok = rt.boot(c) && Array.from({ length: 300 }, () => rt.step()).every(Boolean);
  return { ok, errors };
}
const run = play(loaded);
assert.ok(run.ok, JSON.stringify(run.errors));

// ---------- edits made outside Retromium show up after a reload ----------
// game.js: new code, and a crash points at the right line of game.js
const crashJs = text('game.js').replace(cart.code, () => 'let player = 1;\nfunction init() { playr++ }');
const crashed = play(loadFolder({ 'game.js': crashJs }).loaded);
assert.equal(crashed.ok, false);
assert.equal(crashed.errors[0].line, crashJs.split('\n').findIndex((l) => l.includes('playr++')) + 1, 'crash line = line in game.js');
assert.match(crashed.errors[0].hint, /Did you mean "player"/);

// the sprite PNG: paint sprite 1's first pixels in its palette's colours
const rgba = decodePng(file('sprites/sheet-0.png'));
const slot3 = parseInt(MASTER_PALETTE[cart.palettes[cart.spritePal[1] * 4 + 3]].slice(1), 16);
rgba.set([slot3 >> 16, (slot3 >> 8) & 255, slot3 & 255, 255], 8 * 4);
// a paint program's smoothing can shift a colour a little: it still finds the nearest slot
rgba.set([Math.min(255, (slot3 >> 16) + 6), (slot3 >> 8) & 255, slot3 & 255, 255], 9 * 4);
rgba.set([0, 0, 0, 0], 10 * 4);
const painted = loadFolder({ 'sprites/sheet-0.png': await encodePng(rgba, SHEET_PX, SHEET_PX) }).loaded;
assert.deepEqual(Array.from(painted.sprites.subarray(64, 67)), [3, 3, 0], 'PNG edits reach the sprite');

// change a palette's colours and a sprite's palette number: the PNG's
// pixels keep their slots (the sprites get the new colours, not new pixels)
const palJs = text('data/palettes.js').replace(/\[0, 29, 19, 0\]/, '[0, 5, 9, 12]');
const sprJs = text('data/sprites.js').replace(/palette: \[\n {6}"(\d{7})2/, (m, a) => m.slice(0, -1) + '3');
assert.notEqual(sprJs, text('data/sprites.js'), 'sprite 7 palette edited');
const recoloured = loadFolder({ 'data/palettes.js': palJs, 'data/sprites.js': sprJs }).loaded;
assert.equal(recoloured.spritePal[7], 3);
same(recoloured.palettes.subarray(8, 12), [0, 5, 9, 12], 'palette edit');
same(recoloured.sprites, cart.sprites, 'palette edits leave the PNG pixels alone');

// the map and music text files are read too
const mapJs = text('data/map.js').replace(/GAME\.map = \[\n {2}"../, 'GAME.map = [\n  "2a');
assert.equal(loadFolder({ 'data/map.js': mapJs }).loaded.map[0], 0x2a, 'map edit');
assert.equal(noteName(61), 'C#4');
for (const n of [0, 1, 5, 60, 127]) assert.equal(noteFromName(noteName(n)), n, `note ${n}`);
const songJs = text('data/music.js').replace(/bpm: \d+/, 'bpm: 99');
assert.equal(loadFolder({ 'data/music.js': songJs }).loaded.songs[0].bpm, 99, 'music edit');

// a file with a typo doesn't fill in GAME: the message names the file to fix
assert.throws(() => R.cartFromGame({ code: 'function(){}', palettes: [], sheets: [], songs: [], sfx: {} }), /data\/map\.js didn't load/);

// ---------- the zip holds exactly these files ----------
const zip = makeZip(files.map((f) => ({ path: `game/${f.path}`, data: f.data })));
const dv = new DataView(zip.buffer);
assert.equal(dv.getUint32(zip.length - 22, true), 0x06054b50, 'zip end marker');
assert.equal(dv.getUint16(zip.length - 12, true), files.length);
let o = 0;
for (const f of files) {
  assert.equal(dv.getUint32(o, true), 0x04034b50);
  const nameLen = dv.getUint16(o + 26, true), size = dv.getUint32(o + 18, true);
  assert.equal(new TextDecoder().decode(zip.subarray(o + 30, o + 30 + nameLen)), `game/${f.path}`);
  same(zip.subarray(o + 30 + nameLen, o + 30 + nameLen + size), f.data, f.path);
  o += 30 + nameLen + size;
}

console.log(`publish-folder ok: ${files.length} files, ${(zip.length / 1024).toFixed(0)} KB zipped`);
