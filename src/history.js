// =====================================================================
//  history.js: one undo history for the whole cart
// ---------------------------------------------------------------------
//  Every change you make (code, sprites, map, sound effects, music) is
//  written down as a step: what that part of the cart looked like
//  before, and after. Then you can:
//
//    Ctrl+Z / Ctrl+Shift+Z in a tab   undo / redo that tab's last step
//    the HISTORY window               see every step, newest first, and
//                                     click one to go back to it
//
//  Each tab owns a separate part of the cart, so undoing a sprite never
//  touches your code. Going back isn't permanent either: the steps you
//  went back over stay in the list (faded) until you make a new change
//  in that tab, so you can click forward again.
//
//  Small changes made close together become one step: one brush stroke,
//  one dragged note, one burst of typing.
// =====================================================================

import { SPRITE_COUNT, PATTERN_COUNT, MAP_W } from './console/specs.js';
import { emptySheet, sheetInUse } from './cart.js';

/** The parts of the cart that each kind of change touches. */
export const PARTS = {
  code: ['code', 'files'],
  sprites: ['sprites', 'flags', 'spritePal', 'palettes', 'banks'],   // banks: sheets 1-7
  map: ['map', 'mapTop'],
  sfx: ['sfx'],
  music: ['patterns', 'songs', 'waveform'],
};

/** How each kind is shown in the HISTORY window. */
export const KIND_INFO = {
  code: { tab: 'CODE', icon: '✎' },
  sprites: { tab: 'SPRITES', icon: '▦' },
  map: { tab: 'MAP', icon: '▤' },
  sfx: { tab: 'SFX', icon: '♪' },
  music: { tab: 'MUSIC', icon: '♫' },
};

const MAX_STEPS = 300;
const QUIET_MS = { code: 1200, other: 600 };   // how long a pause ends a step

const isTyped = (v) => ArrayBuffer.isView(v);
const copy = (v) => (v == null ? null : isTyped(v) ? v.slice() : typeof v === 'object' ? structuredClone(v) : v);
function same(a, b) {
  if (a === b) return true;
  if (a == null || b == null) return false;
  if (isTyped(a) && isTyped(b)) {
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
    return true;
  }
  if (isSheet(a) && isSheet(b)) return same(a.sprites, b.sprites) && same(a.flags, b.flags) && same(a.spritePal, b.spritePal);
  // lists of sheets (banks): compare sheet by sheet instead of turning ~120 KB into text
  if (Array.isArray(a) && Array.isArray(b) && [...a, ...b].some(isSheet)) return a.length === b.length && a.every((v, i) => same(v, b[i]));
  return JSON.stringify(a) === JSON.stringify(b);
}
const isSheet = (v) => !!v && isTyped(v.sprites);

// Put sheets 1-7 back in place: arrays that exist are refilled rather than replaced,
// so an editor showing that sheet keeps working. (null in a snapshot = blank sheet.)
function restoreBanks(cart, banks = []) {
  if (!cart.banks) cart.banks = [];
  banks.forEach((saved, i) => {
    const live = cart.banks[i];
    if (!live) { cart.banks[i] = saved ? copy(saved) : null; return; }
    for (const k of ['sprites', 'flags', 'spritePal']) {
      if (saved) live[k].set(saved[k]);
      else live[k].fill(0);
    }
  });
}

/** A copy of one kind's parts of the cart: { sprites: Uint8Array, flags: ..., ... } */
export function take(cart, kind) {
  const out = {};
  for (const k of PARTS[kind]) {
    // A blank sheet counts as no sheet: just opening sheet 3 in the editor (which
    // makes an empty one) isn't a change worth an undo step.
    if (k === 'banks') out[k] = (cart.banks || []).map((b) => (sheetInUse(b) ? copy(b) : null));
    else out[k] = copy(cart[k]);
  }
  return out;
}

// Sheet n of a snapshot (0 = the cart's own sprites), blank if it doesn't exist.
const snapSheet = (snap, n) => (n === 0 ? snap : snap.banks?.[n - 1]) ?? BLANK;
const BLANK = emptySheet();
const sameState = (a, b, kind) => PARTS[kind].every((k) => same(a[k], b[k]));

// "1, 4, 9" or "3-18" or "18 sprites"
function listNumbers(nums, noun) {
  if (nums.length === 1) return `${noun} ${nums[0]}`;
  if (nums.length <= 3) return `${noun}s ${nums.join(', ')}`;
  return `${nums.length} ${noun.toLowerCase()}s`;
}

/** Name a step in words, and say where it happened (so going back can show it). */
export function describe(kind, before, after) {
  if (kind === 'code') {
    const names = state => (state.files ?? []).map(f => f.name).join(', ');
    if (names(before) !== names(after)) return { label: 'Changed code files', focus: { line: 1 } };
    const a = String(before.code ?? '').split('\n'), b = String(after.code ?? '').split('\n');
    let top = 0;
    while (top < a.length && top < b.length && a[top] === b[top]) top++;
    let ea = a.length - 1, eb = b.length - 1;
    while (ea >= top && eb >= top && a[ea] === b[eb]) { ea--; eb--; }
    const first = top + 1, last = Math.max(first, eb + 1);
    const added = b.length - a.length;
    const what = added > 0 ? `, +${added} line${added > 1 ? 's' : ''}` : added < 0 ? `, ${added} line${added < -1 ? 's' : ''}` : '';
    return { label: (first === last ? `Code: line ${first}` : `Code: lines ${first}-${last}`) + what, focus: { line: first } };
  }
  if (kind === 'sprites') {
    // one edit only ever touches one sheet: name the first sheet that changed
    const sheets = Math.max(before.banks?.length ?? 0, after.banks?.length ?? 0) + 1;
    for (let s = 0; s < sheets; s++) {
      const a = snapSheet(before, s), b = snapSheet(after, s);
      const changed = [];
      let flagsOnly = true;
      for (let n = 0; n < SPRITE_COUNT; n++) {
        let px = false;
        for (let i = n * 64; i < n * 64 + 64 && !px; i++) if (a.sprites[i] !== b.sprites[i]) px = true;
        const other = a.flags[n] !== b.flags[n] || a.spritePal[n] !== b.spritePal[n];
        if (px || other) { changed.push(n); if (px || a.spritePal[n] !== b.spritePal[n]) flagsOnly = false; }
      }
      if (!changed.length) continue;
      const label = listNumbers(changed, 'Sprite') + (flagsOnly ? ': flags' : '');
      return { label: s ? `Sheet ${s}: ${label}` : label, focus: { sprite: changed[0], bank: s } };
    }
    return { label: 'Palette colors', focus: {} };
  }
  if (kind === 'map') {
    let count = 0, at = null, top = false;
    for (const layer of ['map', 'mapTop']) {
      const a = before[layer], b = after[layer];
      const len = Math.max(a?.length ?? 0, b?.length ?? 0);
      for (let i = 0; i < len; i++) {
        if ((a?.[i] ?? 0) === (b?.[i] ?? 0)) continue;
        count++;
        at ??= i;
        if (layer === 'mapTop') top = true;
      }
    }
    return { label: `Map: ${count} tile${count === 1 ? '' : 's'}${top ? ' (top layer)' : ''}`, focus: at === null ? {} : { x: at % MAP_W, y: Math.floor(at / MAP_W), top } };
  }
  if (kind === 'sfx') {
    const changed = [];
    after.sfx.forEach((fx, i) => { if (!same(fx, before.sfx?.[i])) changed.push(i); });
    return { label: listNumbers(changed, 'Sound effect'), focus: { sfx: changed[0] ?? 0 } };
  }
  // music
  const parts = [];
  const songs = [];
  after.songs.forEach((s, i) => { if (!same(s, before.songs?.[i])) songs.push(i); });
  if (songs.length) parts.push(listNumbers(songs, 'Song').toLowerCase());
  const size = after.patterns.length / PATTERN_COUNT, regions = [];
  for (let p = 0; p < PATTERN_COUNT; p++) {
    for (let i = p * size; i < (p + 1) * size; i++) if (before.patterns[i] !== after.patterns[i]) { regions.push(p); break; }
  }
  // the MUSIC tab shows patterns as regions in a song, counted from 1
  const where = (pat) => {
    for (const [n, song] of after.songs.entries()) {
      const at = song?.order?.indexOf(pat) ?? -1;
      if (at >= 0) return `song ${n}, region ${at + 1}`;
    }
    return 'an unused region';
  };
  if (regions.length) parts.push(where(regions[0]) + (regions.length > 1 ? ` (+${regions.length - 1} more)` : ''));
  if (!same(before.waveform, after.waveform)) parts.push('wave shape');
  return { label: `Music: ${parts.join(', ') || 'settings'}`, focus: {} };
}

export class History {
  /** store: the CartStore. History listens to its changes by itself. */
  constructor(store) {
    this.store = store;
    this.onUpdate = null;      // called whenever the list changes (the HISTORY window redraws)
    this.restoring = false;
    this.nextId = 1;
    this.reset();
    store.on((kind) => {
      if (kind === 'load') { this.reset(); this.onUpdate?.(); return; }
      if (PARTS[kind] && !this.restoring) this.noteChange(kind);
    });
    // letting go of the mouse ends a step (a brush stroke, a dragged note)
    globalThis.addEventListener?.('pointerup', () => {
      if ([...this.pending].some((k) => k !== 'code')) setTimeout(() => this.checkpoint(), 0);
    }, true);
  }

  /** Forget everything: a different cart was opened. */
  reset() {
    this.steps = [];
    this.base = {};            // each kind as it was at the last step
    for (const kind of Object.keys(PARTS)) this.base[kind] = take(this.store.cart, kind);
    this.pending = new Set();
    clearTimeout(this.timer);
  }

  noteChange(kind) {
    this.pending.add(kind);
    clearTimeout(this.timer);
    const ms = [...this.pending].every((k) => k === 'code') ? QUIET_MS.code : QUIET_MS.other;
    this.timer = setTimeout(() => this.checkpoint(), ms);
  }

  /** Write down whatever changed since the last step. Editors call this right before a new edit, so separate edits stay separate. */
  checkpoint() {
    clearTimeout(this.timer);
    if (!this.pending.size) return;
    const kinds = [...this.pending];
    this.pending.clear();
    let added = false;
    for (const kind of kinds) {
      const now = take(this.store.cart, kind);
      if (sameState(now, this.base[kind], kind)) continue;
      // a new change in this tab: the steps you'd gone back over in it can't be redone any more
      this.steps = this.steps.filter((s) => s.kind !== kind || s.done);
      const { label, focus } = describe(kind, this.base[kind], now);
      this.steps.push({ id: this.nextId++, kind, label, focus, time: Date.now(), before: this.base[kind], after: now, done: true });
      this.base[kind] = now;
      added = true;
    }
    if (this.steps.length > MAX_STEPS) this.steps.splice(0, this.steps.length - MAX_STEPS);
    if (added) this.onUpdate?.();
  }

  /** Put one kind's parts of the cart back to a saved state, and tell the editors. */
  apply(kind, state, focus = {}) {
    const cart = this.store.cart;
    for (const k of PARTS[kind]) {
      const v = state[k];
      if (k === 'banks') { restoreBanks(cart, v); continue; }
      if (isTyped(v) && isTyped(cart[k]) && cart[k].length === v.length) cart[k].set(v);   // same array: editors keep working
      else if (v == null && isTyped(cart[k])) cart[k].fill(0);
      else cart[k] = copy(v);
    }
    this.base[kind] = state;
    this.restoring = true;
    try {
      this.store.changed(kind);              // autosave, LIVE update, MY GAMES
      this.store.emit('restore', { kind, focus });
    } finally {
      this.restoring = false;
    }
  }

  /** Undo the newest step (of one kind, or of any kind). Returns the step, or null if there's nothing to undo. */
  undo(kind = null) {
    this.checkpoint();
    const s = this.steps.findLast((x) => x.done && (!kind || x.kind === kind));
    if (!s) return null;
    s.done = false;
    this.apply(s.kind, s.before, s.focus);
    this.onUpdate?.();
    return s;
  }

  /** Redo the oldest undone step (of one kind, or of any kind). */
  redo(kind = null) {
    this.checkpoint();
    const s = this.steps.find((x) => !x.done && (!kind || x.kind === kind));
    if (!s) return null;
    s.done = true;
    this.apply(s.kind, s.after, s.focus);
    this.onUpdate?.();
    return s;
  }

  canUndo(kind = null) { return this.pending.size > 0 || this.steps.some((x) => x.done && (!kind || x.kind === kind)); }
  canRedo(kind = null) { return this.steps.some((x) => !x.done && (!kind || x.kind === kind)); }

  /** Make the cart look like it did right after step `id` (or, with null, before every step in the list). */
  goTo(id) {
    this.checkpoint();
    const cut = id === null ? -1 : this.steps.findIndex((s) => s.id === id);
    if (id !== null && cut < 0) return;
    for (const kind of Object.keys(PARTS)) {
      const mine = this.steps.map((s, i) => ({ s, i })).filter(({ s }) => s.kind === kind);
      if (!mine.length) continue;
      const lastDone = mine.filter(({ i }) => i <= cut).pop();
      const target = lastDone ? lastDone.s.after : mine[0].s.before;
      for (const { s, i } of mine) s.done = i <= cut;
      if (!sameState(target, this.base[kind], kind)) {
        const changed = (lastDone ?? mine[0]).s;
        this.apply(kind, target, changed.focus);
      }
    }
    this.onUpdate?.();
  }
}
