// =====================================================================
//  shelf-ui.js: the MY GAMES window and the New cart template picker
// =====================================================================

import { dialog, panel, copyText, toast } from './ui.js';
import { TEMPLATES } from './templates.js';
import { Harness } from './help/checker.js';
import { MASTER_PALETTE } from './console/specs.js';
import { hexToRGB } from './console/gfx.js';
import { playLink } from './share.js';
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

function libraryPanel(title, content, section = '') {
  const previous = document.activeElement;
  const view = panel({
    className: 'library ' + section,
    html: `<header><h2>${title}</h2><button data-close aria-label="Close">✕</button></header>${content}`,
    onClose: () => previous?.focus(),
  });
  view.el.setAttribute('aria-label', title);
  view.el.querySelector('[data-close]').focus();
  view.el.addEventListener('keydown', e => {
    if (e.key !== 'Tab') return;
    const items = [...view.el.querySelectorAll('button:enabled, input, summary')].filter(n => n.getClientRects().length);
    if (e.target !== (e.shiftKey ? items.at(0) : items.at(-1))) return;
    e.preventDefault();
    (e.shiftKey ? items.at(-1) : items.at(0)).focus();
  });
  return view;
}

export async function showShelf(options) {
  const { shelf, current, saveState, onOpen, onNew, onImport, onKeep, onBackup, onShare, builtIn, onBuiltIn } = options;
  const games = [current];
  let unavailable = !!shelf.memory;
  try {
    games.push(...(await shelf.list()).filter(g => g.id !== current.id));
  } catch { unavailable = true; }

  const saved = saveState === 'saved';
  const card = (g, i) => `
    <article data-id="${esc(g.id)}" aria-label="${esc(g.name)}">
      <img src="${esc(g.thumb || '')}" alt="">
      <div class="game-title">
        <small>${i ? 'Saved ' + ago(g.updated) : saved ? 'Open now · Saved here' : 'Open now'}</small>
        <strong>${esc(g.name)}</strong>
        <div><button data-copy>Make a copy</button>${i ? '<button data-del>Delete</button>' : ''}</div>
      </div>
      <div class="game-tools">
        ${i ? '<button class="primary" data-open>Open</button>' : saved
          ? '<button class="primary" data-close>Continue</button>'
          : '<button class="primary" data-keep>Save to My Games</button>'}
        <button data-backup>↓ Backup</button><button data-share>Share ↗</button>
      </div>
    </article>`;
  const { el, close } = libraryPanel('MY GAMES', `
    <div class="library-intro">
      ${unavailable || saveState === 'error'
        ? '<p role="alert">Browser storage is unavailable. Download a backup before leaving.</p>'
        : '<p><b>Edits save automatically in this browser.</b> Clearing site data can erase them.</p>'}
      <p>Choose <b>Backup</b> to download one file with your code, art and sound. Keep it somewhere safe.</p>
    </div>
    <nav><button data-new>＋ New game</button><button data-import>↑ Open backup</button>
      <span>Opens a separate copy from a JSON or cartridge PNG file.</span></nav>
    ${card(current, 0)}
    <h3>Other saved games · ${games.length - 1}</h3>
    ${games.length > 1 ? games.slice(1).map((g,i) => card(g,i+1)).join('') :
      `<p class="empty">${unavailable ? 'Could not load saved games.' : saved ? 'Your only saved game is open above.' : 'Choose Save to My Games to keep the open game here.'}</p>`}
    <details><summary>Tutorial games</summary>
      <p>Start again with a fresh copy.</p>
      ${builtIn.flatMap(s => s.lessons).map(l => `<button data-lesson="${esc(l.id)}">${esc(l.title)}</button>`).join('')}
    </details>`);
  el.addEventListener('click', async e => {
    const btn = e.target.closest('button');
    if (!btn || btn.hasAttribute('data-close')) return;
    const game = games.find(g => g.id === btn.closest('[data-id]')?.dataset.id);
    if (btn.matches('[data-backup]')) return onBackup(game);
    if (btn.matches('[data-share]')) return onShare(game);
    close();
    if (btn.matches('[data-new]')) return onNew();
    if (btn.matches('[data-import]')) return onImport();
    if (btn.matches('[data-keep]')) return onKeep();
    if (btn.matches('[data-lesson]')) return onBuiltIn(builtIn.flatMap(s => s.lessons).find(l => l.id === btn.dataset.lesson));
    if (btn.matches('[data-open]')) return onOpen(game);
    if (btn.matches('[data-copy]')) return onOpen({ ...game, id: null, name: game.name.slice(0,19) + ' copy' });
    if (btn.matches('[data-del]')) {
      const ok = await dialog({
        title: 'DELETE THIS GAME?',
        body: `This permanently removes <b>${esc(game.name)}</b> from this browser. To keep a backup first, cancel and choose Backup.`,
        confirm: 'DELETE', cartName: game.name,
      });
      if (ok) {
        try { await shelf.remove(game.id); }
        catch { toast('Could not delete this game.', 'error'); }
      }
      showShelf(options);
    }
  });
}

export async function showShare(name, makeLink, publish, onCopy) {
  const { el } = libraryPanel('SHARE GAME', `
    <p>Share a copy of <strong>${esc(name)}</strong>. Later edits stay with you until you share again.</p>
    <section><h3>Send a play link</h3>
      <p>Friends open a game page with controls. The link contains the whole game, including the code. Only share games you’re happy to give away.</p>
      <div class="link-row"><button class="primary" data-play-link disabled>Copy play link</button><a target="_blank" rel="noopener" data-preview>Preview ↗</a></div>
      <input aria-label="Play link" readonly hidden>
      <small role="status" data-play-status>Paste it into a message. If a long link gets cut off, use the playable file.</small>
    </section>
    <section><h3>Send an editable copy</h3>
      <p>Anyone with the link can play and edit their own copy in Retromium. The link contains the game, including its code. Nothing is uploaded.</p>
      <div class="link-row"><input aria-label="Share link" readonly placeholder="Making link…"><button class="primary" data-copy-link disabled>Copy link</button></div>
      <small role="status">Paste the link into a message.</small>
    </section>
    <section><h3>Send a playable file</h3>
      <p>Send the downloaded HTML file to a friend. They can double-click it to play offline without the editor.</p>
      <button data-html>↓ Download playable game</button>
    </section>`, 'share-game');
  el.querySelector('[data-html]').onclick = publish;
  const status = el.querySelector('[role=status]:not([data-play-status])');
  const field = el.querySelector('[aria-label="Share link"]');
  const play = el.querySelector('[data-play-link]');
  const playField = el.querySelector('[aria-label="Play link"]');
  const playStatus = el.querySelector('[data-play-status]');
  const button = el.querySelector('[data-copy-link]');
  try {
    field.value = await makeLink();
    playField.value = playLink(field.value);
    el.querySelector('[data-preview]').href = playField.value;
    play.disabled = false;
    play.onclick = async () => {
      if (await copyText(playField.value)) {
        playStatus.textContent = 'Play link copied. Paste it into a message.';
        onCopy();
      } else {
        playField.hidden = false;
        playField.select();
        playStatus.textContent = 'Copy the selected link with your device’s Copy command.';
      }
    };
    field.onclick = () => field.select();
    button.disabled = false;
    button.onclick = async () => {
      if (await copyText(field.value, field)) {
        status.textContent = 'Copied! Paste the link into a message.';
        onCopy();
      } else status.textContent = 'Select the link and use your device’s Copy command.';
    };
  } catch {
    play.closest('section').remove();
    field.closest('.link-row').remove();
    status.textContent = 'Could not make a link. Download the playable game below instead.';
  }
}
