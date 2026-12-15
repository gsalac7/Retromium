// Checks the code-file boundaries, live values, selection guide and play links.
import assert from 'node:assert/strict';
import { EditorState, javascriptLanguage } from '../vendor/codemirror.js';
import { emptyCart, toJSON, fromJSON } from '../src/cart.js';
import { joinFiles, splitFiles, locate } from '../src/code-files.js';
import { playLink, shareLink, linkedCartText, decodeCart } from '../src/share.js';
import { explainBlock } from '../src/help/line-guide.js';
import { topLevel } from '../src/hot-reload.js';
import { valuesFor } from '../src/editors/inspect.js';
import { Harness } from '../src/help/checker.js';
import { CartStore } from '../src/store.js';
import { History } from '../src/history.js';

const cart = emptyCart('Light');
const files = [
  { name: 'main.js', text: 'let x = 0;\nfunction update() { moveHero(); }' },
  { name: 'hero.js', text: '// ⭐\nfunction moveHero() {\n  x += 2;\n}' },
  { name: 'art.js', text: 'function draw() { cls(0); }' },
];
assert.equal(splitFiles(cart).length, 1);
const store = new CartStore(cart);
const history = new History(store);
joinFiles(cart, files);
store.changed('code');
history.checkpoint();
assert.deepEqual(splitFiles(fromJSON(toJSON(cart))), files);
assert.deepEqual(locate(files, 6), { index: 1, line: 3 });
assert.deepEqual(locate(files, 9), { index: 2, line: 1 });
assert.equal(splitFiles({ ...cart, code: cart.code + ' ' }).length, 1);
history.undo();
assert.equal(splitFiles(cart).length, 1);
history.redo();
clearTimeout(store.saveTimer);
assert.deepEqual(splitFiles(cart), files);

const link = playLink(await shareLink(cart, { protocol: 'https:', hostname: 'example.org', origin: 'https://example.org', pathname: '/studio/index.html' }));
assert.equal(new URL(link).pathname, '/studio/src/play.html');
const game = await decodeCart(linkedCartText(new URL(link)));
assert.deepEqual(splitFiles(game), files);
globalThis.cancelAnimationFrame = () => {};
globalThis.requestAnimationFrame = () => 0;
const h = new Harness(game, game.code);
h.boot();
h.frames(5);
assert.equal(h.peek('x'), 10);
h.dispose?.();

const doc = EditorState.create({ doc: cart.code }).doc;
const block = explainBlock(javascriptLanguage.parser.parse(cart.code), doc, { from: doc.line(5).from, to: doc.line(7).to });
assert.deepEqual(block.steps.map(s => s.line), [5, 6]);
assert.equal(block.steps[1].text, 'Add 2 to x.');
const values = valuesFor({
  declarations: topLevel('let player; const speed = 2; function draw() {}'),
  watches: new Map([['score', 5]]),
  fns: { __peek: name => name === 'speed' ? 2 : { x: 3, get y() { throw Error('getter ran'); } } },
});
assert.deepEqual([...values], [['score', 5], ['player.x', 3], ['speed', 2]]);
console.log('✓ Multi-file history, play link, game execution, selection explanations and variable inspection');
