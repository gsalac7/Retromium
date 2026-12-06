// =====================================================================
//  shelf-ui.js: the MY GAMES window and the New cart template picker
// =====================================================================

import { dialog, panel } from './ui.js';
import { TEMPLATES } from './templates.js';
import { Harness } from './help/checker.js';
import { MASTER_PALETTE } from './console/specs.js';
import { hexToRGB } from './console/gfx.js';
import { ago } from './shelf.js';

const RGB = MASTER_PALETTE.map(hexToRGB);
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/** Play a cart for a moment, out of sight, and return a picture of its screen (a 160×144 canvas). */
export function previewPicture(cart, frames = 90) {
  const h = new Harness(cart, cart.code);
  h.boot();
  h.frames(frames);
  const canvas = document.createElement('canvas');
  canvas.width = 160;
  canvas.height = 144;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(160, 144);
  h.gfx.fb.forEach((c, i) => { const [r, g, b] = RGB[c] ?? [0, 0, 0]; img.data.set([r, g, b, 255], i * 4); });
  ctx.putImageData(img, 0, 0);
  h.dispose();
  return canvas;
}

/**
 * FILE → New cart: pick a starter game.
 * Resolves { cart, thumb } for the chosen template, or null if the window was closed.
 */
export function pickTemplate() {
  return new Promise((resolve) => {
    let picked = null;
    const shots = TEMPLATES.map((t) => {
      const cart = t.build();
      let pic = null;
      try { pic = previewPicture(cart); } catch { /* no picture: still pickable */ }
      return { t, cart, pic };
    });
    const { el, close } = panel({
      className: 'shelf-dialog',
      onClose: () => resolve(picked),
      html: `<h2>START A NEW GAME</h2>
        <p>Pick a starting point. Each one is a small game that already works: press RUN to play it, then change it.
        Your current game stays safe in MY GAMES.</p>
        <div class="shelf-grid">${shots.map(({ t }, i) => `
          <button class="shelf-card" data-i="${i}">
            <span class="shelf-thumb" data-pic="${i}"></span>
            <b>${t.title}</b><span class="shelf-about">${t.about}</span>
          </button>`).join('')}
        </div>
        <div class="dialog-actions"><button class="pixel-btn" data-close>CANCEL</button></div>`,
    });
    shots.forEach(({ pic }, i) => { if (pic) el.querySelector(`[data-pic="${i}"]`).append(pic); });
    el.addEventListener('click', (e) => {
      const i = e.target.closest('[data-i]')?.dataset.i;
      if (i === undefined) return;
      const { cart, pic } = shots[+i];
      picked = { cart, thumb: pic?.toDataURL('image/png') ?? null, title: shots[+i].t.title };
      close();
    });
  });
}

/**
 * The MY GAMES window.
 * onOpen(entry): open a game from the shelf. onNew(): start a new one.
 */
//   builtIn: [{ title, lessons }]: the games that come with Retromium, by LEARN section.
//   Clicking one calls onBuiltIn(lesson), which inserts its cart like LEARN's LOAD button.
export async function showShelf({ shelf, currentId, onOpen, onNew, builtIn = [], onBuiltIn = () => {} }) {
  const games = await shelf.list();
  const card = (g) => {
    const now = g.id === currentId;
    return `<div class="shelf-card${now ? ' current' : ''}" data-id="${esc(g.id)}" role="button" tabindex="0" title="${now ? 'This game is open now' : 'Open this game'}">
      <span class="shelf-thumb">${g.thumb ? `<img src="${g.thumb}" alt="">` : '<i>no picture yet</i>'}</span>
      <b>${esc(g.name)}</b>
      <span class="shelf-about">${now ? '<em>OPEN NOW</em>' : `edited ${ago(g.updated)}`}</span>
      <span class="shelf-actions">
        <button class="pixel-btn small" data-copy title="Make a copy to try something without changing this one">COPY</button>
        ${now ? '' : '<button class="pixel-btn small danger" data-del title="Delete this game">DELETE</button>'}
      </span>
    </div>`;
  };
  const { el, close } = panel({
    className: 'shelf-dialog',
    html: `<h2>MY GAMES</h2>
      <p>Every game you make is kept here by itself: no saving needed. Click one to open it.</p>
      <div class="shelf-grid">
        <button class="shelf-card new" data-new><span class="shelf-thumb"><span class="shelf-plus">+</span></span><b>NEW GAME</b><span class="shelf-about">start from a template</span></button>
        ${games.map(card).join('')}
      </div>
      <details class="fold shelf-builtin">
        <summary>BUILT-IN GAMES <span class="fold-note">(${builtIn.reduce((n, s) => n + s.lessons.length, 0)} to play and pull apart)</span></summary>
        ${builtIn.map((s) => `<h3>${esc(s.title)}</h3>
          <div class="shelf-list">${s.lessons.map((l) => `<button class="pixel-btn small" data-lesson="${esc(l.id)}" title="${esc(l.summary || '')}">${esc(l.title.toUpperCase())}${l.genre ? `<span>${esc(l.genre)}</span>` : ''}</button>`).join('')}</div>`).join('')}
      </details>
      <p class="dim shelf-note">Games here live in this browser${globalThis.navigator?.userAgent?.includes('Electron') ? ' (this app)' : ''}. To keep a copy somewhere else, use FILE → Save cart.</p>
      <div class="dialog-actions"><button class="pixel-btn" data-close>CLOSE</button></div>`,
  });
  el.addEventListener('click', async (e) => {
    if (e.target.closest('[data-new]')) { close(); onNew(); return; }
    const lessonBtn = e.target.closest('[data-lesson]');
    if (lessonBtn) {
      close();
      onBuiltIn(builtIn.flatMap((s) => s.lessons).find((l) => l.id === lessonBtn.dataset.lesson));
      return;
    }
    const box = e.target.closest('[data-id]');
    if (!box) return;
    const game = games.find((g) => g.id === box.dataset.id);
    if (e.target.closest('[data-copy]')) {
      close();
      onOpen({ ...game, id: null, name: `${game.name} copy` });
      return;
    }
    if (e.target.closest('[data-del]')) {
      close();
      const ok = await dialog({
        title: 'DELETE THIS GAME?',
        body: `<b>${esc(game.name)}</b> will be gone for good. Use FILE → Save cart first if you might want it back.`,
        confirm: 'DELETE', cartName: game.name,
      });
      if (ok) await shelf.remove(game.id);
      showShelf({ shelf, currentId, onOpen, onNew });
      return;
    }
    close();
    if (game.id !== currentId) onOpen(game);
  });
  el.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.matches('.shelf-card[data-id]')) e.target.click(); });
}
