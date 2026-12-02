// =====================================================================
//  cart-png.js: save a cart as a picture of a cartridge
// ---------------------------------------------------------------------
//  A PNG file is a signature followed by CHUNKS. Each chunk is:
//     length (4 bytes) · type (4 letters) · data · CRC (4-byte checksum)
//  Image viewers draw the IHDR/IDAT chunks and skip any chunk type they
//  don't know. So we add our own chunk, "rcRt", holding the whole cart
//  (as compressed JSON). The picture still opens anywhere, and Retromium
//  can read the game back out of it.
//
//  (Chunk names are case-coded: a lowercase first letter means "optional,
//  safe to ignore", and a lowercase second letter means "private".)
// =====================================================================

import { toJSON, fromJSON } from './cart.js';

const SIGNATURE = [137, 80, 78, 71, 13, 10, 26, 10];
const CHUNK = 'rcRt';

// ---------- CRC-32, the checksum every PNG chunk carries ----------
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

export function crc32(bytes) {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

// ---------- reading and writing chunks ----------
const u32 = (b, o) => ((b[o] << 24) | (b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3]) >>> 0;
const typeAt = (b, o) => String.fromCharCode(b[o], b[o + 1], b[o + 2], b[o + 3]);

function isPng(b) { return SIGNATURE.every((v, i) => b[i] === v); }

/** Return a copy of the PNG with an extra chunk inserted just before IEND (the end marker). */
export function addChunk(png, type, data) {
  if (!isPng(png)) throw new Error('not a PNG file');
  let o = 8, iend = -1;
  while (o < png.length) {
    if (typeAt(png, o + 4) === 'IEND') { iend = o; break; }
    o += 12 + u32(png, o);
  }
  if (iend < 0) throw new Error('PNG has no end marker');
  const chunk = new Uint8Array(12 + data.length);
  const dv = new DataView(chunk.buffer);
  dv.setUint32(0, data.length);
  for (let i = 0; i < 4; i++) chunk[4 + i] = type.charCodeAt(i);
  chunk.set(data, 8);
  dv.setUint32(8 + data.length, crc32(chunk.subarray(4, 8 + data.length)));
  const out = new Uint8Array(png.length + chunk.length);
  out.set(png.subarray(0, iend));
  out.set(chunk, iend);
  out.set(png.subarray(iend), iend + chunk.length);
  return out;
}

/** Find a chunk's data by type, or null. */
export function findChunk(png, type) {
  if (!isPng(png)) return null;
  let o = 8;
  while (o + 12 <= png.length) {
    const len = u32(png, o);
    if (typeAt(png, o + 4) === type) return png.subarray(o + 8, o + 8 + len);
    o += 12 + len;
  }
  return null;
}

// ---------- compression (built into browsers and Node 18+) ----------
async function pipe(bytes, stream) {
  return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());
}
const deflate = (b) => pipe(b, new CompressionStream('deflate'));
const inflate = (b) => pipe(b, new DecompressionStream('deflate'));

/** Hide a cart inside PNG bytes. */
export async function embedCart(pngBytes, cart) {
  const json = new TextEncoder().encode(JSON.stringify(toJSON(cart)));
  return addChunk(pngBytes, CHUNK, await deflate(json));
}

/** Pull a cart back out of PNG bytes (throws if there isn't one). */
export async function extractCart(pngBytes) {
  const data = findChunk(pngBytes, CHUNK);
  if (!data) throw new Error('This picture has no Retromium cart inside.');
  const json = new TextDecoder().decode(await inflate(data));
  return fromJSON(JSON.parse(json));
}

// ---------- drawing the cartridge picture (browser only) ----------

/**
 * Draw the cartridge: a plastic shell with a label showing `label`
 * (a 160x144 canvas, e.g. the game's screen) and the cart's name.
 * Returns PNG bytes with the cart hidden inside.
 */
export async function cartToPng(cart, label) {
  const S = 2;                       // every "pixel" of the art is 2x2 real pixels
  const W = 200, H = 236;
  const cv = document.createElement('canvas');
  cv.width = W * S; cv.height = H * S;
  const ctx = cv.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  ctx.scale(S, S);
  const box = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); };

  // shell: outline, body, a clipped corner at the top right, grip ridges
  box(0, 0, W, H, 'rgba(0,0,0,0)');
  box(2, 0, W - 18, H, '#2c2a36');
  box(0, 2, W, H - 4, '#2c2a36');
  box(4, 2, W - 22, H - 4, '#9d9ba8');
  box(2, 4, W - 4, H - 8, '#9d9ba8');
  ctx.clearRect(W - 14, 0, 14, 14);
  box(W - 16, 14, 16, 2, '#2c2a36');
  box(W - 16, 0, 2, 16, '#2c2a36');
  box(W - 14, 16, 12, H - 20, '#9d9ba8');
  box(4, 4, W - 22, 2, '#c4c2cc');             // highlight
  for (let i = 0; i < 4; i++) box(14, 10 + i * 4, W - 46, 1, '#7d7b88');
  ctx.font = '6px "Press Start 2P", monospace';
  ctx.fillStyle = '#5d5b68';
  ctx.fillText('RETROMIUM', W - 96, 24);

  // label: a colored frame, the screenshot, the name strip
  const lx = 12, ly = 30, lw = 176, lh = 186;
  box(lx, ly, lw, lh, '#2c2a36');
  box(lx + 2, ly + 2, lw - 4, lh - 4, '#e8e2d4');
  box(lx + 6, ly + 6, 164, 148, '#1b1828');
  ctx.drawImage(label, lx + 8, ly + 8, 160, 144);
  box(lx + 6, ly + 156, 164, 2, '#c23b6e');
  box(lx + 6, ly + 159, 164, 1, '#39ad9f');
  ctx.fillStyle = '#2c2a36';
  ctx.font = '8px "Press Start 2P", monospace';
  const name = (cart.name || 'untitled').toUpperCase().slice(0, 18);
  ctx.fillText(name, lx + 8, ly + 174);

  // arrow embossed at the bottom: "insert this way"
  for (let i = 0; i < 5; i++) box(W / 2 - 5 + i, H - 12 + i, 10 - i * 2, 1, '#7d7b88');

  const blob = await new Promise((res) => cv.toBlob(res, 'image/png'));
  const png = new Uint8Array(await blob.arrayBuffer());
  return embedCart(png, cart);
}
