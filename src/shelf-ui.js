// =====================================================================
//  shelf-ui.js: the MY GAMES window, the EXAMPLES window and the New
//  cart template picker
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

/** The games that come with Retromium: every LEARN section that has carts, in LEARN's order. */
export function exampleShelves(sections) {
  return sections
    .map((s) => ({ title: s.title, about: s.about ?? '', lessons: s.lessons.filter((l) => l.build) }))
    .filter((s) => s.lessons.length);
}

// Pictures of the example games, made once and kept while the page is open.
const examplePics = new Map();

/**
 * The EXAMPLES window: every game that comes with Retromium, as a picture.
 * onPlay(lesson): load its cart and play it. onLesson(lesson): read its LEARN lesson.
 */
export function showExamples({ sections, onPlay, onLesson }) {
  const shelves = exampleShelves(sections);
  const all = shelves.flatMap((s) => s.lessons);
  const card = (l) => `<div class="shelf-card example" data-play="${esc(l.id)}" role="button" tabindex="0" title="Play ${esc(l.title)}">
      <span class="shelf-thumb" data-pic="${esc(l.id)}"></span>
      <b>${esc(l.title.toUpperCase())}</b>
      <span class="shelf-about">${esc(l.genre || '')}</span>
      <span class="shelf-actions"><button class="pixel-btn small" data-lesson title="Read how ${esc(l.title)} is made, in LEARN">LESSON</button></span>
    </div>`;
  const { el, close } = panel({
    className: 'shelf-dialog examples-dialog',
    html: `<h2>EXAMPLE GAMES</h2>
      <p>The ${all.length} games that come with Retromium. Click one to play it. Its code, sprites, map and music open in the editors, so you can see how it's made. Your own games stay safe in MY GAMES.</p>
      ${shelves.map((s) => `<h3>${esc(s.title)}</h3>${s.about ? `<p class="dim">${esc(s.about)}</p>` : ''}
        <div class="shelf-grid">${s.lessons.map(card).join('')}</div>`).join('')}
      <div class="dialog-actions"><button class="pixel-btn" data-close>CLOSE</button></div>`,
  });

  // Each picture is the game after 1.5 seconds of play, usually its title
  // screen. Make one per animation frame, so the window opens straight away.
  let next = 0;
  const paint = () => {
    if (!el.isConnected || next >= all.length) return;
    const l = all[next++];
    if (!examplePics.has(l.id)) {
      let url = null;
      try { url = previewPicture(l.build()).toDataURL('image/png'); } catch { /* no picture: still playable */ }
      examplePics.set(l.id, url);
    }
    const url = examplePics.get(l.id);
    if (url) el.querySelector(`[data-pic="${l.id}"]`).innerHTML = `<img src="${url}" alt="">`;
    requestAnimationFrame(paint);
  };
  requestAnimationFrame(paint);

  el.addEventListener('click', (e) => {
    const box = e.target.closest('[data-play]');
    if (!box) return;
    const lesson = all.find((l) => l.id === box.dataset.play);
    close();
    if (e.target.closest('[data-lesson]')) onLesson(lesson);
    else onPlay(lesson);
  });
  el.addEventListener('keydown', (e) => {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('.shelf-card[data-play]')) { e.preventDefault(); e.target.click(); }
  });
}

/**
 * The MY GAMES window.
 * onOpen(entry): open a game from the shelf. onNew(): start a new one.
 * onExamples(): open the EXAMPLES window instead.
 */
export async function showShelf({ shelf, currentId, onOpen, onNew, onExamples = () => {} }) {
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
      <p class="shelf-note">Want to play the games that come with Retromium? <button class="pixel-btn small" data-examples>EXAMPLE GAMES</button></p>
      <p class="dim shelf-note">Games here live in this browser${globalThis.navigator?.userAgent?.includes('Electron') ? ' (this app)' : ''}. To keep a copy somewhere else, use FILE → Save cart.</p>
      <div class="dialog-actions"><button class="pixel-btn" data-close>CLOSE</button></div>`,
  });
  el.addEventListener('click', async (e) => {
    if (e.target.closest('[data-new]')) { close(); onNew(); return; }
    if (e.target.closest('[data-examples]')) { close(); onExamples(); return; }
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
      showShelf({ shelf, currentId, onOpen, onNew, onExamples });
      return;
    }
    close();
    if (game.id !== currentId) onOpen(game);
  });
  el.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.matches('.shelf-card[data-id]')) e.target.click(); });
}
