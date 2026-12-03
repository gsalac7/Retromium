// =====================================================================
//  store.js: holds the cart being edited and tells editors when it changes
// ---------------------------------------------------------------------
//  Every edit calls changed(), which notifies listeners and autosaves to
//  the browser's localStorage half a second later.
// =====================================================================

import { saveLocal } from './cart.js';

export class CartStore {
  constructor(cart) {
    this.cart = cart;
    this.listeners = new Set();
    this.saveTimer = null;
    this.onSaved = null;
  }

  on(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  emit(kind, info) {
    for (const fn of this.listeners) fn(kind, info);
  }

  /** Something in the cart was edited (kind: 'code' | 'sprites' | 'map' | 'sfx' | 'music' | 'meta'). */
  changed(kind) {
    this.emit(kind);
    clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => this.saveNow(), 500);
  }

  /** Swap in a whole new cart (new / demo / imported). */
  replace(cart) {
    this.cart = cart;
    this.emit('load');
    this.saveNow();
  }

  saveNow() {
    clearTimeout(this.saveTimer);
    try {
      saveLocal(this.cart);
      this.onSaved?.();
    } catch (e) {
      console.warn('Autosave failed:', e);
    }
  }
}
