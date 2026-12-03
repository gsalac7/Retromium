// =====================================================================
//  splitters.js: drag handles that resize parts of the page
// ---------------------------------------------------------------------
//  A splitter is a thin bar between two areas. Drag it to give one side
//  more room; double-click it to go back to the normal size. With the
//  keyboard: focus it (Tab) and press the left/right arrows.
//  Sizes are remembered between visits.
// =====================================================================

const KEY = 'retromium.layout';
const loadAll = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { return {}; } };
const saveOne = (name, value) => {
  const all = loadAll();
  if (value === null) delete all[name]; else all[name] = Math.round(value);
  try { localStorage.setItem(KEY, JSON.stringify(all)); } catch { /* not kept */ }
};

/**
 * handle: the bar element. name: what to remember it as.
 * get(): the current size in pixels. set(px): apply a size. reset(): back to normal.
 * min / max: limits in pixels (max can be a function, for limits that depend on the window).
 * sign: +1 if dragging right makes the size bigger, -1 if dragging left does.
 */
export function splitter(handle, { name, get, set, reset, min, max, sign = 1 }) {
  const limit = (v) => Math.max(min, Math.min(typeof max === 'function' ? max() : max, v));
  let custom = loadAll()[name] ?? null;
  if (custom !== null) set(limit(custom));

  const finish = () => {
    custom = get();
    saveOne(name, custom);
    window.dispatchEvent(new Event('resize'));   // editors that measure themselves can re-fit
  };

  handle.tabIndex = 0;
  handle.setAttribute('role', 'separator');
  handle.setAttribute('aria-orientation', 'vertical');
  handle.title ||= 'Drag to resize · double-click to reset';

  handle.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    handle.setPointerCapture(e.pointerId);
    const x0 = e.clientX, v0 = get();
    document.body.classList.add('resizing');
    handle.classList.add('active');
    const move = (ev) => set(limit(v0 + (ev.clientX - x0) * sign));
    const up = () => {
      handle.removeEventListener('pointermove', move);
      handle.removeEventListener('pointerup', up);
      handle.removeEventListener('pointercancel', up);
      document.body.classList.remove('resizing');
      handle.classList.remove('active');
      finish();
    };
    handle.addEventListener('pointermove', move);
    handle.addEventListener('pointerup', up);
    handle.addEventListener('pointercancel', up);
  });

  handle.addEventListener('dblclick', () => {
    custom = null;
    saveOne(name, null);
    reset();
    window.dispatchEvent(new Event('resize'));
  });

  handle.addEventListener('keydown', (e) => {
    const step = (e.shiftKey ? 64 : 16) * sign;
    if (e.key === 'ArrowLeft') set(limit(get() - step));
    else if (e.key === 'ArrowRight') set(limit(get() + step));
    else return;
    e.preventDefault();
    finish();
  });

  // the window got smaller: keep a remembered size inside the new limits
  // (a bar on a hidden tab measures 0 wide, so it waits until it's shown)
  window.addEventListener('resize', () => { if (custom !== null && handle.offsetParent) set(limit(get())); });
}
