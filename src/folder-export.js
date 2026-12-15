// =====================================================================
//  folder-export.js: EXPORT AS WEB FOLDER
// ---------------------------------------------------------------------
//  PUBLISH packs a whole game into one .html file: easy to share, but
//  hard to change. This export writes the game as a folder of separate
//  files instead, so you can keep working on it with other tools:
//
//     my-game/
//       index.html          open it to play
//       game.js             the code
//       sprites/sheet-0.png the sprite sheet (plus one per extra sheet)
//       data/*.js           palettes, sprite flags, map, music, sound effects
//       engine/retromium.js the console itself
//       README.txt          what each file is
//
//  Change any file, reload index.html, and the game picks it up. The file
//  formats are explained in folder-format.js and inside each file.
//
//  A browser can't save a folder, so we pack it into a .zip (the format
//  itch.io and most game sites ask for). Unzipping gives the folder.
//  The PNG and ZIP writers below are small and dependency-free.
// =====================================================================

import { ENGINE_FILES, bundleEngine, stripModule, playerPage, PLAYER_SCRIPT, scriptSafe } from './publish.js';
import { cartTextFiles, sheetToRgba, SHEET_PX } from './folder-format.js';
import { crc32 } from './cart-png.js';
import { BANK_COUNT } from './console/specs.js';

const sheetInUse = (s) => !!s && (s.sprites.some((v) => v) || s.flags.some((v) => v) || s.spritePal.some((v) => v));

// ---------- PNG writer ----------
//  A PNG is a signature, then chunks: IHDR (size and colour type), IDAT
//  (the pixel rows, zlib-compressed) and IEND. Each row starts with a
//  "filter" byte; 0 means "stored as is".

async function zlib(bytes) {
  const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

function chunk(type, data) {
  const out = new Uint8Array(12 + data.length);
  const dv = new DataView(out.buffer);
  dv.setUint32(0, data.length);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  dv.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)));
  return out;
}

/** Encode RGBA bytes as a PNG file. */
export async function encodePng(rgba, width, height) {
  const ihdr = new Uint8Array(13);
  const dv = new DataView(ihdr.buffer);
  dv.setUint32(0, width);
  dv.setUint32(4, height);
  ihdr.set([8, 6, 0, 0, 0], 8);  // 8 bits per channel, colour type 6 = RGBA
  const raw = new Uint8Array((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) raw.set(rgba.subarray(y * width * 4, (y + 1) * width * 4), y * (width * 4 + 1) + 1);
  return concat([
    new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr), chunk('IDAT', await zlib(raw)), chunk('IEND', new Uint8Array(0)),
  ]);
}

function concat(parts) {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}

// ---------- ZIP writer ----------
//  A zip is each file (a small header + its bytes) followed by a
//  "central directory" listing them all. We "store" files without
//  compressing them: simpler, and every unzip tool understands it.

/** Pack [{ path, data: Uint8Array }] into a .zip file. */
export function makeZip(files, date = new Date()) {
  const time = (date.getHours() << 11) | (date.getMinutes() << 5) | (date.getSeconds() >> 1);
  const day = ((date.getFullYear() - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate();
  const enc = new TextEncoder();
  const local = [], central = [];
  let offset = 0;
  for (const f of files) {
    const name = enc.encode(f.path);
    const crc = crc32(f.data);
    const head = (size, sig) => {
      const h = new Uint8Array(size);
      const v = new DataView(h.buffer);
      v.setUint32(0, sig, true);
      return [h, v];
    };
    const [lh, lv] = head(30, 0x04034b50);
    lv.setUint16(4, 20, true);               // version needed to extract
    lv.setUint16(6, 0x0800, true);           // file names are UTF-8
    lv.setUint16(10, time, true); lv.setUint16(12, day, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, f.data.length, true); lv.setUint32(22, f.data.length, true);
    lv.setUint16(26, name.length, true);
    local.push(lh, name, f.data);

    const [ch, cv] = head(46, 0x02014b50);
    cv.setUint16(4, 20, true); cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(12, time, true); cv.setUint16(14, day, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, f.data.length, true); cv.setUint32(24, f.data.length, true);
    cv.setUint16(28, name.length, true);
    cv.setUint32(42, offset, true);
    central.push(ch, name);
    offset += 30 + name.length + f.data.length;
  }
  const dir = concat(central);
  const end = new Uint8Array(22);
  const ev = new DataView(end.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(8, files.length, true); ev.setUint16(10, files.length, true);
  ev.setUint32(12, dir.length, true); ev.setUint32(16, offset, true);
  return concat([...local, dir, end]);
}

// ---------- the folder ----------

/** The engine for the folder: the console plus the reading half of folder-format.js, as one plain script. */
export function folderEngine(engineSources, formatSource) {
  return `// =====================================================================
//  retromium.js: the Retromium console, for an exported game
// ---------------------------------------------------------------------
//  The same "hardware" the editor uses, glued into one plain script so
//  it loads from disk with a <script> tag. You don't need to change this
//  file to change your game: see game.js, sprites/ and data/.
// =====================================================================
const Retromium = (() => {
"use strict";
${bundleEngine(engineSources)}

// ----- folder-format.js: reads the game's files back into a cart -----
const FolderFormat = (() => {
${stripModule(formatSource)}
return { cartFromGame, useSheetPicture };
})();

return { Gfx, Input, Sound, Runtime, ...FolderFormat };
})();
`;
}

// Loads the sheet pictures, if the browser allows it, then boots like PUBLISH does.
const FOLDER_LOADER = `
// Read a picture's pixels. Opened straight from disk, browsers show the
// picture but won't let a page read it ("tainted"), so this can fail.
function readPicture(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const c = document.createElement('canvas');
        c.width = img.naturalWidth; c.height = img.naturalHeight;
        const ctx = c.getContext('2d');
        ctx.drawImage(img, 0, 0);
        resolve({ ok: true, data: ctx.getImageData(0, 0, c.width, c.height) });
      } catch (e) {
        resolve({ ok: false, blocked: true });
      }
    };
    img.onerror = () => resolve({ ok: false, missing: true });
    img.src = src;
  });
}

async function loadCart() {
  const { cart, pictures } = cartFromGame(GAME);
  let blocked = false;
  for (let n = 0; n < GAME.sheets.length; n++) {
    if (!GAME.sheets[n]) continue;
    const pic = await readPicture('sprites/sheet-' + n + '.png');
    if (pic.ok) useSheetPicture(cart, n, pic.data.data, pic.data.width, pic.data.height, pictures[n]);
    else if (pic.blocked) blocked = true;
    else console.warn('sprites/sheet-' + n + '.png is missing: using the pixels in data/sprites.js');
  }
  if (blocked) {
    const why = 'Opened from disk, so the browser won\\'t let this page read the sprite PNGs: '
      + 'sprites come from data/sprites.js. To play with edited PNGs, see README.txt.';
    console.info(why);
    document.querySelector('#start .note').textContent = why;
  }
  return cart;
}
`;

const README = (name) => `${name}
${'='.repeat(name.length)}

Made with Retromium. Open index.html in a web browser to play.

WHAT EACH FILE IS
  index.html           the page that loads and plays the game
  game.js              the game's code
  sprites/sheet-0.png  the sprite sheet (sheet-1.png ... if the game uses bank())
  data/sprites.js      which palette each sprite uses, sprite flags, and
                       a text copy of the sprite pixels
  data/palettes.js     the 8 colour palettes
  data/map.js          the map, one line per row of tiles
  data/music.js        the songs, written like a tracker
  data/sfx.js          the sound effects
  engine/retromium.js  the console itself (you don't need to change it)

CHANGING THE GAME
Edit any file, save it, and reload index.html. Each file explains its
own format at the top.

ABOUT THE SPRITE PICTURES
Paint in sprites/sheet-N.png with the colours already in each sprite
(its palette). See-through pixels are see-through on screen too. Keep
the picture 128 x 128 pixels: 16 x 16 sprites of 8 x 8.

Browsers have a privacy rule: a page opened straight from disk may
show a picture but not read its pixels. So when you double-click
index.html, the sprites come from the text copy in data/sprites.js,
and edits to the PNG don't show.

The PNG is used whenever the game is served by a web server: upload
the folder to itch.io or GitHub Pages, or run a small local server in
this folder, for example:
    python3 -m http.server
then open http://localhost:8000 in your browser.

SHARING
Zip this folder and upload it to itch.io as an HTML game, or put it
on any web host. Everything it needs is inside.
`;

/** Every file of the exported folder: [{ path, data: Uint8Array }]. */
export async function folderFiles(cart, engineSources, formatSource) {
  const enc = new TextEncoder();
  const text = cartTextFiles(cart);
  const scripts = ['engine/retromium.js', 'data/palettes.js', 'data/sprites.js', 'data/map.js', 'data/music.js', 'data/sfx.js', 'game.js'];
  const html = playerPage(cart.name, `<script>var GAME = {};  // the files below fill this in</script>
${scripts.map((s) => `<script src="${s}"></script>`).join('\n')}
<script>
(() => {
"use strict";
const { Gfx, Input, Sound, Runtime, cartFromGame, useSheetPicture } = Retromium;
${scriptSafe(FOLDER_LOADER)}
${PLAYER_SCRIPT}
})();
</script>`);

  const files = [
    { path: 'index.html', data: enc.encode(html) },
    { path: 'README.txt', data: enc.encode(README(cart.name)) },
    { path: 'game.js', data: enc.encode(text['game.js']) },
  ];
  for (let n = 0; n < BANK_COUNT; n++) {
    const sheet = n === 0 ? cart : cart.banks?.[n - 1];
    if (n > 0 && !sheetInUse(sheet)) continue;
    files.push({ path: `sprites/sheet-${n}.png`, data: await encodePng(sheetToRgba(sheet, cart.palettes), SHEET_PX, SHEET_PX) });
  }
  for (const p of ['data/palettes.js', 'data/sprites.js', 'data/map.js', 'data/music.js', 'data/sfx.js']) files.push({ path: p, data: enc.encode(text[p]) });
  files.push({ path: 'engine/retromium.js', data: enc.encode(folderEngine(engineSources, formatSource)) });
  return files;
}

/** A safe folder name from the cart's name. */
export const folderName = (cart) => cart.name.replace(/[^a-z0-9_-]+/gi, '-').replace(/^-+|-+$/g, '') || 'game';

/** Build the folder as a .zip and download it. Returns the file name. */
export async function exportFolder(cart) {
  const read = async (f) => {
    const res = await fetch(new URL(`./${f}`, import.meta.url));
    if (!res.ok) throw new Error(`Couldn't read engine file ${f}`);
    return res.text();
  };
  const [engineSources, formatSource] = await Promise.all([Promise.all(ENGINE_FILES.map(read)), read('folder-format.js')]);
  const name = folderName(cart);
  const files = await folderFiles(cart, engineSources, formatSource);
  // everything sits inside one folder in the zip, so unzipping gives "my-game/"
  const zip = makeZip(files.map((f) => ({ path: `${name}/${f.path}`, data: f.data })));
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([zip], { type: 'application/zip' }));
  a.download = `${name}-web.zip`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  return a.download;
}
