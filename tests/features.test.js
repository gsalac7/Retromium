// Checks the newer console features: sound effects in the cart format,
// save()/load(), the debugger hooks, screen filters and cartridge PNGs.
// Run with: npm test
import assert from 'node:assert/strict';
import { emptyCart, toJSON, fromJSON } from '../src/cart.js';
import { addChunk, findChunk, crc32, embedCart, extractCart } from '../src/cart-png.js';
import { presetSfx, SFX_PRESETS } from '../src/editors/sfx-editor.js';
import { Gfx } from '../src/console/gfx.js';
import { Input } from '../src/console/input.js';
import { Runtime } from '../src/console/runtime.js';
import { SFX_COUNT } from '../src/console/specs.js';
import { encodeCart, decodeCart, shareLink, linkedCartText, isPublicPage, PUBLIC_URL } from '../src/share.js';
import { LESSONS as SHARE_LESSONS } from '../src/tutorials/index.js';

globalThis.requestAnimationFrame = () => 0;
globalThis.cancelAnimationFrame = () => {};

// ---------- sound effects survive save/open ----------
{
  const cart = emptyCart('sfx test');
  cart.sfx[3] = presetSfx('LASER');
  cart.sfx[31] = presetSfx('BOOM');
  const back = fromJSON(JSON.parse(JSON.stringify(toJSON(cart))));
  assert.equal(back.sfx.length, SFX_COUNT);
  assert.deepEqual(back.sfx[3], cart.sfx[3]);
  assert.deepEqual(back.sfx[31], cart.sfx[31]);
  // old carts without sfx still open
  const old = toJSON(cart);
  delete old.sfx;
  assert.equal(fromJSON(old).sfx.length, SFX_COUNT);
  for (const name of Object.keys(SFX_PRESETS)) {
    const f = presetSfx(name);
    assert.ok(f.vol.slice(0, f.len).some((v) => v > 0), `preset ${name} is silent`);
  }
  console.log('✓ sound effects round-trip through the cart format');
}

// ---------- the runtime: sfx(), save/load, watch, hitbox, pause/step ----------
{
  const played = [];
  const sound = { sound() {}, play() {}, quiet() {}, wave() {}, playSfx: (fx) => played.push(fx) };
  const cart = emptyCart('save test');
  cart.sfx[2] = presetSfx('COIN');
  cart.code = `
    let n = 0, best;
    function init() { best = load("best", 7); save("seen", { times: 1, list: [1, 2] }); }
    function update() { n++; watch("n", n); hitbox(10, 20, 8, 8); if (n === 3) { sfx(2); save("best", 99); } }
    function draw() { cls(0); }`;
  const errors = [];
  const rt = new Runtime({ gfx: new Gfx(), input: new Input(), sound, onError: (e) => errors.push(e) });
  assert.ok(rt.boot(cart), JSON.stringify(errors));
  rt.showHitboxes = true;
  for (let i = 0; i < 3; i++) assert.ok(rt.step(), JSON.stringify(errors));
  assert.equal(played.length, 1);
  assert.equal(played[0].inst, cart.sfx[2].inst);
  assert.equal(rt.watches.get('n'), 3);
  assert.equal(rt.hitboxes.length, 1);
  // a hitbox outline is drawn in color 8 at (10, 20)
  assert.equal(rt.gfx.pget(10, 20), 8);

  // save data outlives the run: boot again and read it back
  cart.code = 'let v; function init() { v = load("best", 0); watch("v", v); watch("seen", load("seen")); watch("none", load("nope", "x")); }';
  assert.ok(rt.boot(cart));
  assert.equal(rt.watches.get('v'), 99);
  assert.deepEqual(rt.watches.get('seen'), { times: 1, list: [1, 2] });
  assert.equal(rt.watches.get('none'), 'x');

  // sfx with a bad number gives a helpful error
  cart.code = 'function init() { sfx(99) }';
  const errs = [];
  rt.onError = (e) => errs.push(e);
  assert.equal(rt.boot(cart), false);
  assert.match(errs[0].message, /only 32 sound effects/);

  // pausing stops _tick from running frames; step() still advances exactly one
  cart.code = 'let n = 0; function update() { n++; watch("n", n) }';
  assert.ok(rt.boot(cart));
  rt.setPaused(true);
  rt._tick(1000); rt._tick(2000);
  assert.equal(rt.frame, 0);
  rt.step();
  assert.equal(rt.frame, 1);
  console.log('✓ sfx(), save/load, watch, hitbox, pause and step work');
}

// ---------- the music editor's piano roll: notes <-> tracker cells ----------
{
  const { readNotes, writeNotes } = await import('../src/editors/music-editor.js');
  const { cellIndex, NOTE_OFF } = await import('../src/console/specs.js');
  const cart = emptyCart('roll');
  const pat = cart.patterns;
  writeNotes(pat, 3, 1, [
    { row: 0, len: 4, midi: 60, duty: 1, vol: 15, fx: 0 },
    { row: 4, len: 2, midi: 64, duty: 2, vol: 8, fx: 4 },     // starts right where the first ends: no note-off between
    { row: 10, len: 30, midi: 67, duty: 0, vol: 12, fx: 0 },  // too long: rings to the end of the pattern
  ]);
  assert.equal(pat[cellIndex(3, 1, 0)], 60);
  assert.equal(pat[cellIndex(3, 1, 4)], 64);
  assert.equal(pat[cellIndex(3, 1, 6)], NOTE_OFF);           // the second note ends at step 6
  assert.equal(pat[cellIndex(3, 1, 31)], 0);                 // no note-off past the end
  assert.deepEqual(readNotes(pat, 3, 1).map((n) => [n.row, n.len, n.midi, n.vol, n.fx]), [[0, 4, 60, 15, 0], [4, 2, 64, 8, 4], [10, 22, 67, 12, 0]]);
  // overlapping notes: one note at a time per track, the later one cuts the earlier short
  writeNotes(pat, 3, 1, [{ row: 0, len: 16, midi: 50 }, { row: 8, len: 4, midi: 52 }, { row: 8, len: 2, midi: 55 }]);
  assert.deepEqual(readNotes(pat, 3, 1).map((n) => [n.row, n.len, n.midi]), [[0, 8, 50], [8, 2, 55]]);
  assert.equal(readNotes(pat, 3, 0).length, 0, 'other tracks are untouched');
  // a note-off that silences the previous pattern's note is kept when the track is edited
  pat.fill(0, cellIndex(5, 2, 0), cellIndex(5, 2, 31) + 4);
  pat[cellIndex(5, 2, 0)] = NOTE_OFF;
  writeNotes(pat, 5, 2, [{ row: 8, len: 4, midi: 45 }]);
  assert.equal(pat[cellIndex(5, 2, 0)], NOTE_OFF);
  assert.equal(pat[cellIndex(5, 2, 8)], 45);
  // every demo song survives a read -> write round trip unchanged
  for (const lesson of (await import('../src/tutorials/index.js')).LESSONS.filter((l) => l.build)) {
    const c = lesson.build();
    for (let p = 0; p < 32; p++) {
      for (let ch = 0; ch < 4; ch++) {
        const before = c.patterns.slice(cellIndex(p, ch, 0), cellIndex(p, ch, 31) + 4);
        writeNotes(c.patterns, p, ch, readNotes(c.patterns, p, ch));
        const after = c.patterns.slice(cellIndex(p, ch, 0), cellIndex(p, ch, 31) + 4);
        // note-offs that do nothing (nothing playing) may disappear; everything that sounds stays the same
        const sounding = (arr) => { const out = []; let on = true;   /* a note may ring in from the pattern before */ for (let r = 0; r < 32; r++) { const n = arr[r * 4]; if (n > NOTE_OFF) { on = true; out.push([r, ...arr.slice(r * 4, r * 4 + 4)]); } else if (n === NOTE_OFF && on) { on = false; out.push([r, 'off']); } } return JSON.stringify(out); };
        assert.equal(sounding(after), sounding(before), `${lesson.id} pattern ${p} track ${ch} changed`);
      }
    }
  }
  console.log('✓ piano roll notes round-trip through pattern cells (and every demo song survives editing)');
}

// ---------- screen filters ----------
{
  const gfx = new Gfx();
  gfx.cls(12);                     // a light color
  gfx.setFilter('dmg');
  gfx.present();
  gfx.setFilter('lcd');
  gfx.present(); gfx.present();
  gfx.setFilter('none');
  gfx.present();
  console.log('✓ screen filters run');
}

// ---------- cartridge PNGs ----------
{
  // a tiny but valid-looking PNG: signature, IHDR, IEND
  const chunk = (type, data) => {
    const out = new Uint8Array(12 + data.length);
    const dv = new DataView(out.buffer);
    dv.setUint32(0, data.length);
    for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
    out.set(data, 8);
    dv.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)));
    return out;
  };
  const sig = Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = chunk('IHDR', new Uint8Array(13));
  const iend = chunk('IEND', new Uint8Array(0));
  const png = new Uint8Array([...sig, ...ihdr, ...iend]);

  // the well-known CRC of "IEND" with no data
  assert.equal(crc32(new TextEncoder().encode('IEND')), 0xae426082);

  const withData = addChunk(png, 'teSt', Uint8Array.from([1, 2, 3]));
  assert.deepEqual([...findChunk(withData, 'teSt')], [1, 2, 3]);
  assert.equal(String.fromCharCode(...withData.subarray(withData.length - 8, withData.length - 4)), 'IEND');

  const cart = emptyCart('png cart');
  cart.code = 'function draw() { cls(3) } // ✓ unicode survives';
  cart.map[5] = 42;
  cart.sfx[0] = presetSfx('JUMP');
  const packed = await embedCart(png, cart);
  const back = await extractCart(packed);
  assert.equal(back.name, 'png cart');
  assert.equal(back.code, cart.code);
  assert.equal(back.map[5], 42);
  assert.deepEqual(back.sfx[0], cart.sfx[0]);
  await assert.rejects(extractCart(png), /no Retromium cart/);
  console.log(`✓ carts hide inside PNGs and come back out (${packed.length - png.length} bytes added)`);
}

// ---------- demo games: play past the parts random mashing never reaches ----------
{
  const { build: cogworks } = await import('../src/tutorials/cogworks.js');
  const { build: wisp } = await import('../src/tutorials/wisp-warden.js');
  const quiet = { sound() {}, play() {}, quiet() {}, wave() {}, playSfx() {}, playMusic() {}, stopMusic() {} };
  const boot = (cart) => {
    cart.code += '\n;globalThis.__game = (s) => eval(s);';
    const input = new Input();
    const errors = [];
    const rt = new Runtime({ gfx: new Gfx(), input, sound: quiet, onError: (e) => errors.push(e) });
    assert.ok(rt.boot(cart), JSON.stringify(errors));
    const run = (n) => { for (let i = 0; i < n; i++) assert.ok(rt.step(), JSON.stringify(errors)); };
    const tap = (b) => { input.press(b); run(1); input.release(b); run(1); };
    return { rt, run, tap, X: (s) => globalThis.__game(s) };
  };

  // Cogworks: build a real factory in stages and see every goal complete
  const g = boot(cogworks());
  g.run(15); g.tap('a'); g.run(25); g.tap('a');
  assert.equal(g.X('state'), 'play');
  const put = (k, x, y, d) => g.X(`(() => { const o = at(${x}, ${y}); if (o) removeBuilding(o);
    toolIdx = TOOLS.findIndex((t) => t.kind === "${k}"); dir = ${d}; build(${x}, ${y}); return at(${x}, ${y}).kind; })()`);
  const until = (n) => {
    for (let f = 0; g.X('goal') < n; f += 30) {
      assert.ok(f < 60 * 60 * 10, `goal ${n} never completed`);
      if (g.X('state') === 'goal') { g.run(25); g.tap('a'); }
      g.run(30);
    }
  };
  put('drill', 9, 7, 1); put('drill', 9, 9, 3);                 // iron ore straight to the hub
  for (let x = 9; x <= 18; x++) put('belt', x, 8, 0);
  for (let y = 8; y <= 13; y++) put('belt', 19, y, 1);
  until(1);
  put('furnace', 12, 8, 0); until(2);                           // smelt it
  put('drill', 30, 5, 1); put('drill', 30, 7, 3);               // a copper line
  for (let x = 30; x >= 21; x--) put('belt', x, 6, 2);
  put('furnace', 25, 6, 2);
  for (let y = 6; y <= 13; y++) put('belt', 20, y, 1);
  until(3);
  put('assembler', 19, 11, 1); put('belt', 20, 11, 2);          // both plates into an assembler
  until(5);
  assert.ok(g.X('total[COG]') >= 110);
  g.X('saveFactory()');
  const count = g.X('builds.length');
  const g2 = boot(cogworks());                                  // a fresh boot loads the save
  g2.run(15); g2.tap('a');
  assert.equal(g2.X('builds.length'), count);
  assert.equal(g2.X('goal'), 5);
  console.log('✓ Cogworks: a staged factory completes all 5 goals, and the save loads back');

  // Wisp Warden: a night can be survived, and the record is saved
  const w = boot(wisp());
  w.run(2); w.tap('a');
  w.X('clock = DAWN - 60; owned.moths = 5; owned.aura = 5');
  w.run(120);
  assert.equal(w.X('state'), 'dawn');
  assert.equal(w.X('load("best", 0)'), w.X('DAWN'));
  console.log('✓ Wisp Warden: reaching 5:00 brings the dawn and saves the record');
}

// ---------- share links: a whole cart squeezed into a URL ----------
{
  let longest = 0;
  for (const lesson of SHARE_LESSONS.filter((l) => l.build)) {
    const cart = lesson.build();
    const text = await encodeCart(cart);
    assert.match(text, /^[A-Za-z0-9_-]+$/, 'link text is URL-safe');
    assert.deepEqual(toJSON(await decodeCart(text)), toJSON(cart), `${lesson.id} survives a share link`);
    longest = Math.max(longest, text.length);
  }
  const local = { protocol: 'http:', hostname: 'localhost', origin: 'http://localhost:8080', pathname: '/', hash: '' };
  const pub = { protocol: 'https:', hostname: 'example.org', origin: 'https://example.org', pathname: '/retro/', hash: '' };
  assert.equal(isPublicPage(local), false);
  assert.equal(isPublicPage({ protocol: 'file:', hostname: '' }), false);
  assert.equal(isPublicPage(pub), true);
  const cart = emptyCart('linky');
  assert.ok((await shareLink(cart, local)).startsWith(PUBLIC_URL + '#cart='), 'local copies link to the public site');
  const link = await shareLink(cart, pub);
  assert.ok(link.startsWith('https://example.org/retro/#cart='));
  const back = await decodeCart(linkedCartText({ hash: link.slice(link.indexOf('#')) }));
  assert.equal(back.name, 'linky');
  await assert.rejects(decodeCart('not-a-real-cart'));
  console.log(`✓ every tutorial cart survives a share link (longest ${(longest / 1024).toFixed(1)} KB)`);
}

console.log('\nall feature tests passed');
