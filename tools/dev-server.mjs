// =====================================================================
//  dev-server.mjs: serves Retromium at http://localhost:8080 for `npm run dev`
// ---------------------------------------------------------------------
//  The browser loads Retromium's files as ES modules, which don't work
//  from file://, so they need a web server. Any static server would do,
//  but most let the browser keep using its saved copy of a file for a
//  while. Then an edit to, say, src/demo-cart.js doesn't show up even
//  after a reload. This one tells the browser "no-cache": keep a copy,
//  but ask first whether it changed (a quick 304 "not modified" if not).
//
//  No dependencies: just Node's own http, fs and path modules.
//  PORT=3000 npm run dev picks another port.
// =====================================================================

import { createServer } from 'node:http';
import { stat, readFile } from 'node:fs/promises';
import { join, normalize, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const PORT = Number(process.env.PORT) || 8080;

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.md': 'text/markdown; charset=utf-8', '.txt': 'text/plain; charset=utf-8',
  '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.gif': 'image/gif',
  '.wav': 'audio/wav', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json',
};

createServer(async (req, res) => {
  try {
    let path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    let file = normalize(join(ROOT, path));
    if (!file.startsWith(ROOT)) { res.writeHead(403).end('Forbidden'); return; }   // no ../ escapes
    let info = await stat(file);
    if (info.isDirectory()) {
      if (!path.endsWith('/')) { res.writeHead(301, { Location: path + '/' }).end(); return; }
      file = join(file, 'index.html');
      info = await stat(file);
    }
    // The ETag changes whenever the file does, so the browser can ask "still this one?"
    const etag = `"${info.size}-${Math.floor(info.mtimeMs)}"`;
    const headers = { 'Content-Type': TYPES[extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache', ETag: etag };
    if (req.headers['if-none-match'] === etag) { res.writeHead(304, headers).end(); return; }
    res.writeHead(200, headers).end(req.method === 'HEAD' ? undefined : await readFile(file));
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain' }).end('Not found');
  }
}).listen(PORT, 'localhost', () => {
  console.log(`Retromium is running at http://localhost:${PORT}`);
});
