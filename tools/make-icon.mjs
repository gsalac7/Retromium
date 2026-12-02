// Draws the app icon (build/icon.png, 1024×1024) from a 16×16 pixel design:
// the little handheld from the favicon on a dark rounded tile.
// Run: node tools/make-icon.mjs
import { writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

const N = 16, SCALE = 64, S = N * SCALE;
const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16), 255];
const grid = Array.from({ length: N }, () => Array(N).fill(null));
const rect = (x, y, w, h, c) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) grid[j][i] = hex(c); };

rect(0, 0, 16, 16, '#15121f');                                       // tile
for (const [x, y] of [[0, 0], [15, 0], [0, 15], [15, 15]]) grid[y][x] = null; // rounded corners
rect(4, 1, 8, 14, '#39ad9f');                                        // the handheld
grid[1][4] = grid[1][11] = hex('#15121f');
rect(5, 2, 6, 6, '#2b2a3a');                                         // screen bezel
rect(6, 3, 4, 4, '#a8e4f8');                                         // screen
rect(7, 4, 1, 1, '#f7c23a');                                         // a pixel of something on screen
rect(5, 10, 3, 1, '#22212e'); rect(6, 9, 1, 3, '#22212e');           // d-pad
rect(9, 10, 1, 1, '#c23b6e'); rect(10, 9, 1, 1, '#c23b6e');          // A and B
rect(7, 13, 2, 1, '#2a8a7e');                                        // speaker

const raw = Buffer.alloc((S * 4 + 1) * S);
for (let y = 0; y < S; y++) {
  raw[y * (S * 4 + 1)] = 0;
  for (let x = 0; x < S; x++) {
    const c = grid[(y / SCALE) | 0][(x / SCALE) | 0] ?? [0, 0, 0, 0];
    raw.set(c, y * (S * 4 + 1) + 1 + x * 4);
  }
}
const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = (buf) => { let c = 0xffffffff; for (const b of buf) c = crcTable[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (type, data) => {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const c = Buffer.alloc(4); c.writeUInt32BE(crc(td));
  return Buffer.concat([len, td, c]);
};
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(S, 0); ihdr.writeUInt32BE(S, 4); ihdr[8] = 8; ihdr[9] = 6;
writeFileSync(new URL('../build/icon.png', import.meta.url), Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0)),
]));
console.log('wrote build/icon.png');
