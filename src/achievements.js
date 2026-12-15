// =====================================================================
//  achievements.js: little badges for learning milestones
// ---------------------------------------------------------------------
//  They're earned by doing things (drawing a first sprite, fixing a
//  crash, finishing a game), not by being good at games. Each one
//  nudges toward the next thing worth learning. Progress is kept in
//  localStorage; the ★ button in the top bar shows them all.
// =====================================================================

const KEY = 'retromium.achievements';

// Grouped in the order a beginner usually meets them.
export const ACHIEVEMENTS = [
  // getting started
  { id: 'first-run', icon: '▶', title: 'Power on', how: 'Run a cart.' },
  { id: 'first-edit', icon: '✎', title: 'Hello, code', how: 'Change some code in the CODE tab and run it.' },
  { id: 'first-example', icon: '⌨', title: 'Tinkerer', how: 'Run an example from a LEARN lesson.' },
  { id: 'first-challenge', icon: '★', title: 'Challenge accepted', how: 'Solve a challenge in LEARN.' },
  { id: 'all-challenges', icon: '✪', title: 'Star student', how: 'Solve all seven practice challenges.' },
  { id: 'build-along', icon: '⚒', title: 'Built it myself', how: 'Finish a BUILD ALONG project.' },
  // debugging
  { id: 'bug-fixed', icon: '🐞', title: 'Bug squasher', how: 'Fix a crash: run a cart again after it crashed, and have it work.' },
  { id: 'used-watch', icon: '👁', title: 'Detective', how: 'Use watch() or log() in a running game.' },
  // art and sound
  { id: 'first-sprite', icon: '▦', title: 'Pixel pusher', how: 'Draw on a sprite in the SPRITES tab.' },
  { id: 'first-map', icon: '▤', title: 'Level designer', how: 'Paint tiles in the MAP tab.' },
  { id: 'first-sfx', icon: '♪', title: 'Sound maker', how: 'Change a sound effect in the SFX tab.' },
  { id: 'first-song', icon: '♫', title: 'Composer', how: 'Add notes to a song in the MUSIC tab.' },
  // games
  { id: 'tutorial-cart', icon: '⎙', title: 'Cart collector', how: 'Load Coin Hop from Learn or My Games.' },
  { id: 'five-carts', icon: '⧉', title: 'Game library', how: 'Save five different projects in My Games.' },
  { id: 'saved-progress', icon: '💾', title: 'Save point', how: 'Run a game that uses save() to remember something.' },
  // sharing
  { id: 'saved-cart', icon: '⬇', title: 'Backed up', how: 'Choose File → Download backup to keep an editable file.' },
  { id: 'shared', icon: '🔗', title: 'Show and tell', how: 'Choose File → Share game and copy the link.' },
  { id: 'published', icon: '🚀', title: 'Shipped it', how: 'PUBLISH a game as its own web page.' },
];

const store = {
  get() { try { return JSON.parse(globalThis.localStorage?.getItem(KEY) || '{}'); } catch { return {}; } },
  set(v) { try { globalThis.localStorage?.setItem(KEY, JSON.stringify(v)); } catch { /* not kept */ } },
};

export class Achievements {
  /** onUnlock(achievement) runs once, the moment one is earned. */
  constructor(onUnlock = () => {}) {
    this.onUnlock = onUnlock;
    this.data = store.get();          // { got: { id: date }, counts: { name: [..] } }
    this.data.got ??= {};
    this.data.seen ??= {};
  }

  has(id) { return !!this.data.got[id]; }
  get count() { return ACHIEVEMENTS.filter((a) => this.has(a.id)).length; }

  unlock(id) {
    const a = ACHIEVEMENTS.find((x) => x.id === id);
    if (!a || this.has(id)) return false;
    this.data.got[id] = new Date().toISOString().slice(0, 10);
    store.set(this.data);
    this.onUnlock(a);
    return true;
  }

  /** Remember distinct things (e.g. which carts were loaded); returns how many so far. */
  remember(list, value) {
    const seen = new Set(this.data.seen[list] ?? []);
    seen.add(value);
    this.data.seen[list] = [...seen];
    store.set(this.data);
    return seen.size;
  }

  /** HTML for the achievements dialog. */
  listHtml() {
    return `<div class="awards">${ACHIEVEMENTS.map((a) => {
      const got = this.data.got[a.id];
      return `<div class="award${got ? ' got' : ''}"><span class="award-icon">${got ? a.icon : '?'}</span>`
        + `<span class="award-text"><b>${a.title}</b><span>${a.how}${got ? ` <i>· ${got}</i>` : ''}</span></span></div>`;
    }).join('')}</div>`;
  }
}
