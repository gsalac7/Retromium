// =====================================================================
//  share.js: put a whole cart inside a link
// ---------------------------------------------------------------------
//  FILE → Share link squeezes the cart (code, sprites, map, sounds) with
//  the browser's built-in compression and writes it after the # of a
//  web address:  https://.../Retromium/#cart=K1RNz...
//  Text after # never goes to a server: the cart only lives in the link.
//  Opening the link offers to load the cart and play it.
// =====================================================================

import { toJSON, fromJSON } from './cart.js';

// Where shared links point when Retromium is running somewhere others can't reach
// (your own computer, or the desktop app). This is the public web version.
export const PUBLIC_URL = 'https://gsalac7.github.io/Retromium/';
const PREFIX = '#cart=';

async function pipe(bytes, stream) {
  const out = new Blob([bytes]).stream().pipeThrough(stream);
  return new Uint8Array(await new Response(out).arrayBuffer());
}

const toBase64Url = (bytes) => {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const fromBase64Url = (text) => {
  const bin = atob(text.replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
};

/** cart → short text for a link */
export async function encodeCart(cart) {
  const json = new TextEncoder().encode(JSON.stringify(toJSON(cart)));
  return toBase64Url(await pipe(json, new CompressionStream('deflate-raw')));
}

/** text from a link → cart (throws if the link is broken or cut short) */
export async function decodeCart(text) {
  const json = await pipe(fromBase64Url(text), new DecompressionStream('deflate-raw'));
  return fromJSON(JSON.parse(new TextDecoder().decode(json)));
}

/** Is this page somewhere other people can open? (not a file, not localhost) */
export function isPublicPage(loc = globalThis.location) {
  return /^https?:$/.test(loc?.protocol ?? '') && !/^(localhost|127\.|0\.0\.0\.0|\[::1\])/.test(loc.hostname);
}

/** The full link for a cart. */
export async function shareLink(cart, loc = globalThis.location) {
  const base = isPublicPage(loc) ? loc.origin + loc.pathname : PUBLIC_URL;
  return base + PREFIX + await encodeCart(cart);
}

/** The cart text in this page's address, if it was opened from a shared link. */
export function linkedCartText(loc = globalThis.location) {
  return loc?.hash?.startsWith(PREFIX) ? loc.hash.slice(PREFIX.length) : null;
}

/** Open the same snapshot in the dedicated player. Older #cart links remain editable. */
export function playLink(editorLink) {
  const url = new URL(editorLink);
  return new URL('src/play.html' + url.hash, url).href;
}
