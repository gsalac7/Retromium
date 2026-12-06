// =====================================================================
//  store.js: holds the cart being edited and tells editors when it changes
// ---------------------------------------------------------------------
//  Every edit calls changed(), which notifies listeners and autosaves to
//  the browser's localStorage half a second later.
// =====================================================================

import { saveLocal, useSheet } from './cart.js';

export class CartStore {
  constructor(cart) {
    this.cart = cart;
    this.listeners = new Set();
    this.saveTimer = null;
    this.onSaved = null;
    // Which sprite sheet (0-7) the SPRITES and MAP tabs show. Editor-only: it isn't
    // saved in the cart, and games always start on sheet 0 whatever is open here.
    this.bank = 0;
    // The open sheet, shaped like a cart ({ sprites, flags, spritePal, palettes }),
    // so editors can draw from it exactly as they draw from cart. The getters look the
    // arrays up each time, so it never holds a stale copy (after undo or opening a game).
    const store = this;
    this.sheet = {
      get sprites() { return useSheet(store.cart, store.bank).sprites; },
      get flags() { return useSheet(store.cart, store.bank).flags; },
      get spritePal() { return useSheet(store.cart, store.bank).spritePal; },
      get palettes() { return store.cart.palettes; },   // palettes are shared by every sheet
    };
  }

  /** Open sheet n (0-7) in the SPRITES and MAP tabs. */
  setBank(n) {
    if (n === this.bank) return;
    this.bank = n;
    this.emit('bank');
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
    this.bank = 0;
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
