// =====================================================================
//  ui.js: in-app dialogs, toasts, and the cartridge-insert animation
// =====================================================================

/**
 * A pixel-styled confirm dialog. Resolves true (confirm) or false (cancel).
 * onConfirm(box) runs during the click itself, before the dialog closes: browsers only allow
 * some things (like copying to the clipboard) while the click is still happening.
 */
export function dialog({ title, body = '', confirm = 'OK', cancel = 'CANCEL', cartName = null, onConfirm = null }) {
  return new Promise((resolve) => {
    const wrap = document.createElement('div');
    wrap.className = 'dialog-backdrop';
    wrap.innerHTML = `
      <div class="dialog" role="dialog" aria-modal="true">
        ${cartName ? cartHtml(cartName, 'dialog-cart') : ''}
        <h2>${title}</h2>
        ${body ? `<p>${body}</p>` : ''}
        <div class="dialog-actions">
          ${cancel ? `<button class="pixel-btn" data-r="0">${cancel}</button>` : ''}
          <button class="pixel-btn run" data-r="1">${confirm}</button>
        </div>
      </div>`;
    const close = (value) => {
      if (value) onConfirm?.(wrap.querySelector('.dialog'));
      document.removeEventListener('keydown', onKey, true);
      wrap.classList.add('closing');
      setTimeout(() => wrap.remove(), 150);
      resolve(value);
    };
    const onKey = (e) => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(false); }
      if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); close(e.target.dataset.r !== '0'); }
    };
    wrap.addEventListener('click', (e) => {
      const r = e.target.closest('[data-r]')?.dataset.r;
      if (r !== undefined) close(r === '1');
      else if (e.target === wrap) close(false);
    });
    document.addEventListener('keydown', onKey, true);
    document.body.append(wrap);
    wrap.querySelector('[data-r="1"]').focus();
  });
}

/**
 * Copy text to the clipboard. Call it from inside a click. `field` (an <input> showing the
 * text) is a backup: it gets selected and copied the old way if the newer clipboard API says no.
 * Resolves true if the text was copied.
 */
export async function copyText(text, field = null) {
  if (field) {
    field.focus();
    field.select();
    try { if (document.execCommand('copy')) return true; } catch { /* try the other way */ }
  }
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/**
 * A bigger window for lists (MY GAMES, the template picker).
 * Returns { el, close }: el is the window's box, close() removes it.
 * Escape or a click outside closes it too; onClose runs either way.
 */
export function panel({ className = '', html = '', onClose = () => {} }) {
  const wrap = document.createElement('div');
  wrap.className = 'dialog-backdrop';
  wrap.innerHTML = `<div class="dialog wide ${className}" role="dialog" aria-modal="true">${html}</div>`;
  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    document.removeEventListener('keydown', onKey, true);
    wrap.classList.add('closing');
    setTimeout(() => wrap.remove(), 150);
    onClose();
  };
  // Escape closes this window, unless a dialog opened on top of it
  const onKey = (e) => {
    if (e.key !== 'Escape' || [...document.querySelectorAll('.dialog-backdrop')].pop() !== wrap) return;
    e.preventDefault(); e.stopPropagation(); close();
  };
  wrap.addEventListener('click', (e) => { if (e.target === wrap || e.target.closest('[data-close]')) close(); });
  document.addEventListener('keydown', onKey, true);
  document.body.append(wrap);
  return { el: wrap.querySelector('.dialog'), close };
}

/** A small message that pops up at the bottom of the screen for a moment. */
export function toast(text, kind = 'info') {
  let host = document.querySelector('.toasts');
  if (!host) {
    host = document.createElement('div');
    host.className = 'toasts';
    host.setAttribute('role', 'status');
    document.body.append(host);
  }
  const el = document.createElement('div');
  el.className = `toast ${kind}`;
  el.textContent = text;
  host.append(el);
  setTimeout(() => el.classList.add('out'), 2600);
  setTimeout(() => el.remove(), 3000);
}

// A stable label color for each cart name.
function hue(name) {
  let h = 0;
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) % 360;
  return h;
}

function cartHtml(name, cls) {
  const safe = name.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  return `<div class="cartridge ${cls}" style="--label-hue:${hue(name)}">
    <div class="cart-ridges"></div>
    <div class="cart-label"><span class="cart-brand">RETROMIUM</span><span class="cart-name">${safe.toUpperCase()}</span></div>
    <div class="cart-arrow">▼</div>
  </div>`;
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Slide a cartridge into the slot on top of the handheld.
 * onClunk runs at the moment it seats (swap the cart in then).
 */
export async function insertCartAnimation(device, name, onClunk) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { onClunk(); return; }
  const r = device.getBoundingClientRect();
  const holder = document.createElement('div');
  holder.className = 'cart-insert';
  holder.innerHTML = cartHtml(name, '');
  const cart = holder.firstElementChild;
  const w = 168, h = 150;
  Object.assign(holder.style, {
    left: `${r.left + r.width / 2 - w / 2}px`,
    top: `${r.top - h + 18}px`,
    width: `${w}px`,
    height: `${h}px`,
  });
  // a shadowy slot opening on top of the device
  const slot = document.createElement('div');
  slot.className = 'cart-slot';
  device.append(slot);
  device.classList.add('inserting');
  document.body.append(holder);

  await wait(30);
  cart.classList.add('hover');      // float in above the slot
  await wait(520);
  cart.classList.add('push');       // slide down, behind the shell
  await wait(430);
  device.classList.add('clunk');    // it seats with a thunk
  onClunk();
  await wait(260);
  device.classList.remove('clunk');
  holder.classList.add('gone');
  await wait(300);
  holder.remove();
  slot.remove();
  device.classList.remove('inserting');
}
