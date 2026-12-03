// =====================================================================
//  shelf.js: "MY GAMES", every cart you've made, kept in the browser
// ---------------------------------------------------------------------
//  Each game on the shelf is { id, name, updated, thumb, cart }:
//  thumb is a small picture (a data: URL) and cart is the cart's JSON.
//  They live in IndexedDB, the browser's built-in database, which has
//  room for far more games than localStorage. (Without IndexedDB, for
//  example in tests, the shelf is kept in memory.)
//
//  You never "save" to the shelf: the cart you're editing is copied to
//  it automatically. Switching games never loses anything.
// =====================================================================

const DB_NAME = 'retromium';
const STORE = 'shelf';
const CURRENT_KEY = 'retromium.shelf.current';   // which shelf game is open in the editor

function openDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'id' });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

// A tiny wrapper: run one request in a transaction and get its result.
async function request(mode, fn) {
  const db = await (Shelf.dbPromise ??= openDb());
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const req = fn(tx.objectStore(STORE));
    tx.oncomplete = () => resolve(req.result);
    tx.onerror = () => reject(tx.error);
  });
}

export class Shelf {
  static dbPromise = null;

  constructor({ storage = globalThis.indexedDB ? 'idb' : 'memory' } = {}) {
    this.memory = storage === 'memory' ? new Map() : null;
  }

  /** Every game, most recently edited first. */
  async list() {
    const all = this.memory ? [...this.memory.values()] : await request('readonly', (s) => s.getAll());
    return all.sort((a, b) => b.updated - a.updated);
  }

  async get(id) {
    return this.memory ? this.memory.get(id) ?? null : (await request('readonly', (s) => s.get(id))) ?? null;
  }

  /** Add or update a game. */
  async put(entry) {
    const e = { ...entry, updated: entry.updated ?? Date.now() };
    if (this.memory) this.memory.set(e.id, e);
    else await request('readwrite', (s) => s.put(e));
    return e;
  }

  async remove(id) {
    if (this.memory) this.memory.delete(id);
    else await request('readwrite', (s) => s.delete(id));
  }

  /** The id of the game open in the editor (kept between visits). */
  get currentId() { try { return globalThis.localStorage?.getItem(CURRENT_KEY) ?? null; } catch { return null; } }
  set currentId(id) { try { globalThis.localStorage?.setItem(CURRENT_KEY, id); } catch { /* not kept */ } }
}

export const newShelfId = () => `g${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

/** "just now", "5 min ago", "yesterday", "3 days ago"... */
export function ago(time, now = Date.now()) {
  const s = Math.max(0, (now - time) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  const d = Math.floor(s / 86400);
  return d === 1 ? 'yesterday' : `${d} days ago`;
}
