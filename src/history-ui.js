// =====================================================================
//  history-ui.js: the HISTORY window
// ---------------------------------------------------------------------
//  Lists every step in history.js, newest first. Click a step to make
//  the cart look like it did right after it; click "When you opened
//  this game" to go all the way back. Steps you went back over stay in
//  the list, faded, so you can click forward again.
// =====================================================================

import { panel } from './ui.js';
import { ago } from './shelf.js';
import { KIND_INFO } from './history.js';

const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/** history: the History. openTab(name): switch to an editor tab (to show a step you went back to). */
export function showHistory({ history, openTab, restore }) {
  history.checkpoint();   // whatever you just did goes in the list too

  const row = (s, current) => {
    const k = KIND_INFO[s.kind];
    return `<button class="history-row${s.done ? '' : ' undone'}${current ? ' current' : ''}" data-id="${s.id}"
        title="${s.done ? 'Go back to right after this change' : 'You went back before this. Click to bring it back.'}">
      <span class="history-tag kind-${s.kind}">${k.icon} ${k.tab}</span>
      <span class="history-label">${esc(s.label)}</span>
      <span class="history-time">${current ? '<em>NOW</em>' : s.done ? ago(s.time) : 'undone'}</span>
    </button>`;
  };

  const { el, close } = panel({
    className: 'history-dialog',
    html: `<h2>HISTORY</h2>
      <p>Every change you've made to this game, in every tab, newest first. <b>Click one</b> to go back to right after it.
      Nothing is lost: steps you go back over stay here (faded) so you can click forward again, until you change something new in that tab.</p>
      <section class="working-copy">
        <strong>Last working version</strong>
        <p>${restore.available() ? 'Open a separate copy from the last successful run. Your current edits stay in My Games.' : 'Run this game for a second without errors to create a restore point.'}</p>
        ${restore.available() ? '<button class="pixel-btn" data-restore>Restore working copy</button>' : ''}
      </section>
      <div class="history-bar">
        <button class="pixel-btn small" data-undo title="Undo the newest change, whichever tab it was in">↶ UNDO</button>
        <button class="pixel-btn small" data-redo title="Bring back the change you undid last">↷ REDO</button>
        <label class="history-follow"><input type="checkbox" data-follow checked> show the tab that changed</label>
      </div>
      <div class="history-list" role="list"></div>
      <p class="dim history-note">In a tab, <b>Ctrl+Z</b> undoes that tab's last change and <b>Ctrl+Shift+Z</b> redoes it. History starts fresh when you open another game.</p>
      <div class="dialog-actions"><button class="pixel-btn" data-close>CLOSE</button></div>`,
    onClose: () => { history.onUpdate = before; },
  });
  const list = el.querySelector('.history-list');
  const follow = el.querySelector('[data-follow]');

  const render = () => {
    const steps = history.steps;
    // the step you're at now: the newest one that's still done
    const current = steps.findLast((s) => s.done);
    const rows = steps.slice().reverse().map((s) => row(s, s === current));
    rows.push(`<button class="history-row start${current ? '' : ' current'}" data-id="start" title="Go back to how the game was when you opened it">
      <span class="history-tag">★ START</span><span class="history-label">When you opened this game</span>
      <span class="history-time">${current ? '' : '<em>NOW</em>'}</span></button>`);
    list.innerHTML = steps.length ? rows.join('') : '<p class="history-empty">No changes yet. Draw a sprite, paint the map or edit the code, and each change shows up here.</p>';
    el.querySelector('[data-undo]').disabled = !history.canUndo();
    el.querySelector('[data-redo]').disabled = !history.canRedo();
  };

  const show = (step) => { if (step && follow.checked) openTab(KIND_INFO[step.kind].tab.toLowerCase()); };

  el.addEventListener('click', (e) => {
    if (e.target.closest('[data-restore]')) { close(); restore.open(); return; }
    if (e.target.closest('[data-undo]')) { show(history.undo()); return; }
    if (e.target.closest('[data-redo]')) { show(history.redo()); return; }
    const r = e.target.closest('.history-row');
    if (!r) return;
    if (r.dataset.id === 'start') { history.goTo(null); return; }
    const step = history.steps.find((s) => s.id === +r.dataset.id);
    history.goTo(step.id);
    show(step);
  });

  const before = history.onUpdate;
  history.onUpdate = () => { before?.(); render(); };
  render();
  return { close };
}
