// Checks the newer console features: sound effects in the cart format,
// save()/load(), the debugger hooks, screen filters and cartridge PNGs.
// Run with: npm test
import assert from 'node:assert/strict';
import { emptyCart, toJSON, fromJSON, sheetOf, useSheet, CART_VERSION } from '../src/cart.js';
import { addChunk, findChunk, crc32, embedCart, extractCart } from '../src/cart-png.js';
import { presetSfx, SFX_PRESETS } from '../src/editors/sfx-editor.js';
import { Gfx } from '../src/console/gfx.js';
import { Input } from '../src/console/input.js';
import { Runtime } from '../src/console/runtime.js';
import { SFX_COUNT, BANK_COUNT } from '../src/console/specs.js';
import { encodeCart, decodeCart, shareLink, linkedCartText, isPublicPage, PUBLIC_URL } from '../src/share.js';
import { LESSONS as SHARE_LESSONS } from '../src/tutorials/index.js';
import { Harness } from '../src/help/checker.js';
import { build as buildThicket } from '../src/tutorials/thicket.js';
import { TEMPLATES } from '../src/templates.js';
import { Shelf, newShelfId, ago } from '../src/shelf.js';
import { planSwap } from '../src/hot-reload.js';
import { BASICS } from '../src/tutorials/basics.js';
import { CartStore } from '../src/store.js';
import { exampleShelves } from '../src/shelf-ui.js';
import { SECTIONS } from '../src/tutorials/index.js';
import { History } from '../src/history.js';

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

// ---------- map layers, effects (burst / tween / shake) and scenes ----------
{
  const quietSound = { sound() {}, play() {}, quiet() {}, wave() {} };
  const boot = (code, setup) => {
    const cart = emptyCart('fx test');
    setup?.(cart);
    cart.code = code;
    const errors = [];
    const rt = new Runtime({ gfx: new Gfx(), input: new Input(), sound: quietSound, onError: (e) => errors.push(e) });
    assert.ok(rt.boot(cart), JSON.stringify(errors));
    return { rt, errors, run: (n) => { for (let i = 0; i < n; i++) assert.ok(rt.step(), JSON.stringify(errors)); } };
  };

  // the TOP layer survives save/open, and old carts without it still open
  const cart = emptyCart('layers');
  cart.mapTop[5] = 7;
  const back = fromJSON(JSON.parse(JSON.stringify(toJSON(cart))));
  assert.equal(back.mapTop[5], 7);
  assert.equal(fromJSON(toJSON(emptyCart('plain'))).mapTop.length, cart.map.length);
  assert.ok(!('mapTop' in toJSON(emptyCart('plain'))), 'an empty top layer adds nothing to the file');

  // maptop() draws over sprites; mget/mset reach either layer
  {
    const { rt, run } = boot(`
      let seen;
      function update() { mset(1, 0, 3, "top"); watch("seen", [mget(0, 0), mget(0, 0, "top"), mget(1, 0, "top"), mget(1, 0)].join()); }
      function draw() { cls(0); map(); rectfill(0, 0, 16, 8, 9); maptop(); }`, (c) => {
      c.sprites.fill(1, 64, 64 * 4);      // sprites 1-3: every pixel is color slot 1
      c.map[0] = 1;
      c.mapTop[0] = 2;
    });
    run(1);
    assert.equal(rt.watches.get('seen'), '1,2,3,0');
    const g = rt.gfx;
    assert.notEqual(g.pget(2, 2), 9, 'the TOP tile covers the box drawn before it');
    assert.equal(rt.ram.mapTop[1], 3);
    assert.equal(rt.ram.map[1], 0, 'mset on "top" leaves the ground alone');
  }

  // burst particles move and disappear; tween slides with an ease and calls then()
  {
    const { rt, run } = boot(`
      var box = { x: 0, y: 10 }, done = 0, h;
      function init() { burst(80, 70, [12, 5], 20, { life: 10 }); h = tween(box, { x: 100 }, 20, { ease: "linear", then: () => done++ }); }
      function draw() { cls(0); watch("x", box.x); watch("done", done); watch("hd", h.done); }`);
    assert.equal(rt.juice.parts.length, 20);
    run(10);
    assert.equal(rt.watches.get('x'), 50, 'halfway through a linear tween');
    run(11);
    assert.equal(rt.watches.get('x'), 100);
    assert.equal(rt.watches.get('done'), 1, 'then() ran once');
    assert.equal(rt.watches.get('hd'), true);
    assert.equal(rt.juice.parts.length, 0, 'particles die after their life');
    assert.equal(rt.juice.ease(1, 'bounce'), 1);
    assert.throws(() => rt.juice.tween({}, { x: 1 }, 10, 'wobbly'), /unknown ease/);
  }

  // shake moves the picture, then calms down
  {
    const { rt, run } = boot(`
      function init() { shake(4, 6); }
      function draw() { cls(0); }`);
    assert.equal(rt.juice.shakeFrames, 6);
    run(7);
    assert.equal(rt.juice.shakeFrames, 0);
    assert.deepEqual(rt.juice.shakeOffset(), [0, 0]);
    assert.equal(rt.gfx.shakeX, 0, 'shake is reset after each draw');
  }

  // scenes: each has its own init/update/draw; "fade" switches halfway through a dark fade
  {
    const { rt, run } = boot(`
      const order = [];
      const title = { init() { order.push("title"); }, update() { if (frame() === 3) scene(playing, "fade"); }, draw() { cls(1); } };
      const playing = { init() { this.n = 0; order.push("play"); }, update() { this.n++; }, draw() { cls(2); } };
      function init() { scene(title); }
      function update() { watch("log", order.join(",")); watch("n", playing.n); }`);
    run(5);
    assert.equal(rt.watches.get('log'), 'title');
    run(15);
    assert.equal(rt.watches.get('log'), 'title,play', 'the new scene starts halfway through the fade');
    assert.ok(rt.fade, 'still fading back in');
    run(20);
    assert.equal(rt.fade, null);
    assert.ok(rt.watches.get('n') > 0, 'the new scene runs after the fade');
    assert.equal(rt.gfx.pget(1, 1), 2, 'and draws');
  }
  {
    const cart = emptyCart('bad scene');
    cart.code = 'function init() { scene(5); }';
    const errors = [];
    const rt = new Runtime({ gfx: new Gfx(), input: new Input(), sound: quietSound, onError: (e) => errors.push(e) });
    assert.equal(rt.boot(cart), false);
    assert.match(errors[0].message, /scene: give it an object/);
  }
  console.log('✓ map layers, burst/tween/shake and scenes work');
}

// ---------- Thicket: a scripted round (title → play → bitten → every acorn → won) ----------
{
  const cart = buildThicket();
  assert.ok(cart.mapTop.some((t) => t), 'Thicket has a TOP layer');
  const h = new Harness(cart, cart.code);
  assert.ok(h.boot(), JSON.stringify(h.error));
  assert.equal(h.peek('scene() === title'), true);
  assert.equal(h.peek('acornSpots.length'), 9);
  h.tap('a');
  h.frames(40);
  assert.equal(h.peek('scene() === playing'), true, 'Z on the title fades into the game');
  // the hut roof hides the acorn inside it
  assert.equal(h.peek('acorns.filter((a) => topAt(a.x + 4, a.y + 4)).length >= 7'), true, 'most acorns hide under the TOP layer');
  // a beetle bite: lose a heart, the screen shakes
  h.peek('beetles[0].x = p.x, beetles[0].y = p.y');
  h.frames(1);
  assert.equal(h.peek('hearts'), 2);
  assert.ok(h.rt.juice.shakeFrames > 0);
  // collect every acorn
  for (let i = 0; i < 9; i++) {
    h.peek('p.x = acorns[0].x, p.y = acorns[0].y, beetles.length = 0');
    h.frames(2);
  }
  assert.equal(h.peek('acorns.length'), 0);
  h.frames(40);
  assert.equal(h.peek('scene() === won'), true, 'finding every acorn wins');
  assert.ok(h.peek('best') > 0, 'the best time is saved');
  assert.ok(!h.error, JSON.stringify(h.error));
  h.dispose();
  console.log('✓ Thicket: title, layers, a bite, every acorn and the win screen');
}

// ---------- FILE → New game: every template is a working game ----------
{
  for (const t of TEMPLATES) {
    const cart = t.build();
    const h = new Harness(cart, cart.code);
    assert.ok(h.boot(), `${t.id}: ${JSON.stringify(h.error)}`);
    for (let f = 0; f < 600; f++) h.frames(1, f % 40 < 30 ? ['right', ...(f % 9 === 0 ? ['a'] : [])] : ['left', 'up']);
    assert.ok(!h.error, `${t.id} crashed: ${JSON.stringify(h.error)}`);
    assert.ok(t.id === 'blank' || /CHANGE THESE|Step by step|STAR CATCHER/.test(cart.code), `${t.id}: says what to change`);
    h.dispose();
  }
  // the platformer: standing on a coin collects it
  const plat = TEMPLATES.find((t) => t.id === 'platformer').build();
  const h = new Harness(plat, plat.code);
  h.boot();
  assert.equal(h.peek('total'), 20);
  h.peek('p.x = 4 * 8, p.y = 14 * 8');
  h.frames(2);
  assert.equal(h.peek('coins'), 1);
  h.peek('p.x = 80, p.y = 150');                  // fall in a hole
  h.frames(1);
  assert.equal(h.peek('coins'), 1, 'falling keeps your coins');
  assert.equal(h.peek('total'), 20, 'and the coin count');
  // the shooter: a shot hits a saucer
  const shoot = TEMPLATES.find((t) => t.id === 'shooter').build();
  const s2 = new Harness(shoot, shoot.code);
  s2.boot();
  s2.peek('enemies.push({ x: 76, y: 60, t: 0 }), shots.push({ x: 79, y: 70, w: 2, h: 4 })');
  s2.frames(3);
  assert.equal(s2.peek('score'), 1);
  console.log(`✓ ${TEMPLATES.length} New game templates run, and their games work`);
}

// ---------- MY GAMES shelf ----------
{
  const shelf = new Shelf({ storage: 'memory' });
  const a = newShelfId(), b = newShelfId();
  assert.notEqual(a, b);
  await shelf.put({ id: a, name: 'first', cart: toJSON(emptyCart('first')), updated: 1000 });
  await shelf.put({ id: b, name: 'second', cart: toJSON(emptyCart('second')), updated: 2000 });
  assert.deepEqual((await shelf.list()).map((g) => g.name), ['second', 'first'], 'newest first');
  await shelf.put({ id: a, name: 'first, renamed', cart: toJSON(emptyCart('x')), updated: 3000 });
  assert.equal((await shelf.list())[0].name, 'first, renamed');
  assert.equal(fromJSON((await shelf.get(a)).cart).name, 'x');
  await shelf.remove(b);
  assert.equal((await shelf.list()).length, 1);
  assert.equal(ago(0, 30 * 1000), 'just now');
  assert.equal(ago(0, 5 * 60 * 1000), '5 min ago');
  assert.equal(ago(0, 26 * 3600 * 1000), 'yesterday');
  console.log('✓ the MY GAMES shelf keeps, updates, sorts and deletes games');
}

// ---------- LIVE editing: code and assets change while the game runs ----------
{
  const quiet = { sound() {}, play() {}, quiet() {}, wave() {}, playSfx() {}, playMusic() {}, stopMusic() {} };
  const cart = emptyCart('live');
  cart.code = `
    const SPEED = 1;
    let x = 10, score = 0;
    let p;
    const title = { update() { watch("scene", "title-v1"); } };
    function init() { p = { hp: 3 }; scene(title); }
    function update() { x += SPEED; watch("x", x); watch("hp", p.hp); }
    function draw() { cls(0); map(); }`;
  cart.map[0] = 1;
  const errors = [];
  const rt = new Runtime({ gfx: new Gfx(), input: new Input(), sound: quiet, onError: (e) => errors.push(e) });
  assert.ok(rt.boot(cart));
  rt.stop(); rt.running = true;                     // step frames by hand
  for (let i = 0; i < 5; i++) rt.step();
  assert.equal(rt.watches.get('x'), 15);

  // the game changed the map itself (a coin was collected)
  rt.ram.map[0] = 0;

  // new code: SPEED changes, x and p carry over, the scene object is replaced
  const code2 = cart.code.replace('const SPEED = 1;', 'const SPEED = 5;').replace('title-v1', 'title-v2');
  const plan = planSwap(cart.code, code2);
  assert.deepEqual(plan.keep.sort(), ['p', 'score', 'x']);
  assert.ok(rt.hotSwap(code2, plan).ok);
  rt.step();
  assert.equal(rt.watches.get('x'), 20, 'x kept its value and the new SPEED is used');
  assert.equal(rt.watches.get('hp'), 3, 'init() was not run again, p is still the same');
  assert.equal(rt.watches.get('scene'), 'title-v2', 'the running scene uses its new code');

  // changing a variable's "= ..." means you want the new value
  const code3 = code2.replace('let x = 10', 'let x = 100');
  assert.ok(rt.hotSwap(code3, planSwap(code2, code3)).ok);
  rt.step();
  assert.equal(rt.watches.get('x'), 105);

  // half-typed code doesn't stop the game
  const bad = rt.hotSwap(code3 + '\nfunction oops( {', planSwap(code3, code3));
  assert.equal(bad.ok, false);
  assert.match(bad.error, /SyntaxError/);
  rt.step();
  assert.equal(rt.watches.get('x'), 110, 'the old code keeps running');

  // assets: a painted tile and a redrawn sprite arrive; the coin the game removed stays removed
  cart.map[5] = 7;
  cart.sprites[64] = 3;
  rt.syncAssets(cart);
  assert.equal(rt.ram.map[5], 7);
  assert.equal(rt.ram.sprites[64], 3);
  assert.equal(rt.ram.map[0], 0, 'tiles the game changed with mset are left alone');
  assert.deepEqual(errors, []);
  console.log('✓ LIVE editing: code swaps keep the game state, assets sync, broken code waits');
}

// ---------- shortcuts: solid / overlap / move, anim, say, two players ----------
{
  const quiet = { sound() {}, play() {}, quiet() {}, wave() {}, playSfx() {}, playMusic() {}, stopMusic() {} };
  const cart = emptyCart('helpers');
  cart.flags[1] = 1;                       // sprite 1 is a wall
  for (let x = 0; x < 20; x++) cart.map[10 * 128 + x] = 1;   // a floor along row 10 (y = 80)
  cart.map[9 * 128 + 12] = 1;              // and a wall block at tile (12, 9)
  const h = new Harness(cart, `
    let p = { x: 16, y: 40 };
    function init() {}
    function update() {}
    function draw() { cls(0); }`);
  assert.ok(h.boot());
  // solid
  assert.equal(h.peek('solid(5, 85)'), true);
  assert.equal(h.peek('solid(5, 70)'), false);
  // move: falls onto the floor and stops exactly on it
  assert.equal(h.peek('JSON.stringify(move(p, 0, 100))'), JSON.stringify({ x: false, y: true, ground: true }));
  assert.equal(h.peek('p.y'), 72);
  // slides right until the wall block at x = 96
  assert.equal(h.peek('move(p, 200, 0).x'), true);
  assert.equal(h.peek('p.x'), 88);
  // fractional moves add up
  h.peek('p.x = 40'); h.peek('move(p, 0.5, 0); move(p, 0.5, 0)');
  assert.equal(h.peek('p.x'), 41);
  // a bigger object (16 wide) can't squeeze where an 8-wide one fits
  h.peek('p = { x: 70, y: 72, w: 16, h: 8 }');
  assert.equal(h.peek('move(p, 20, 0).x'), true);
  assert.equal(h.peek('p.x'), 80);
  // overlap
  assert.equal(h.peek('overlap({ x: 0, y: 0 }, { x: 7, y: 7 })'), true);
  assert.equal(h.peek('overlap({ x: 0, y: 0 }, { x: 8, y: 0 })'), false);
  assert.equal(h.peek('overlap({ x: 0, y: 0, w: 20, h: 4 }, { x: 18, y: 3, w: 2, h: 2 })'), true);
  // anim
  assert.equal(h.peek('anim([1, 2, 3])'), 1);
  h.frames(8);
  assert.equal(h.peek('anim([1, 2, 3])'), 2);
  assert.equal(h.peek('anim([1, 2, 3], 4)'), 3);
  assert.equal(h.peek('anim([5, 6], 8, frame())'), 5, 'start: count from a given frame');
  // player 2
  h.input.press('2:left');
  h.frames(1);
  assert.equal(h.peek('btn("left", 2)'), true);
  assert.equal(h.peek('btn("left")'), false, 'player 2 is separate from player 1');
  h.input.release('2:left');
  h.dispose();

  // say: the game holds still while the box is open; Z finishes the text, then closes it
  const talk = emptyCart('talk');
  talk.code = `
    let n = 0;
    function init() { say("Hello there! This is a long message that needs more than one line to show.", { who: "Elder" }); say("Bye!"); }
    function update() { n++; watch("n", n); watch("talking", talking()); }
    function draw() { cls(1); }`;
  const t = new Harness(talk, talk.code);
  assert.ok(t.boot());
  t.frames(5);
  assert.equal(t.rt.watches.get('n'), undefined, 'update() waits while someone is talking');
  assert.ok(t.count(5) > 0, 'the text is being typed');
  t.tap('a');                    // show all of the first message
  t.tap('a');                    // next message
  assert.equal(t.rt.dialog.queue.length, 1);
  t.frames(10);
  t.tap('a');                    // close
  t.frames(2);
  assert.ok(t.rt.watches.get('n') >= 1, 'the game carries on');
  assert.equal(t.rt.watches.get('talking'), false);
  t.dispose();
  console.log('✓ shortcuts: solid, move, overlap, anim, player 2 and say()');
}

// ---------- the Shortcuts lesson: every example runs and does what the lesson says ----------
{
  const tries = BASICS.find((l) => l.id === 'b-shortcuts').doc.filter(([t]) => t === 'try').map(([, c]) => c);
  assert.equal(tries.length, 6);
  const run = (code) => { const h = new Harness(emptyCart(), code); assert.ok(h.boot(), String(h.error)); return h; };

  let h = run(tries[0]);                         // move(): land, stop at the wall, jump over it
  h.frames(60);
  assert.equal(Math.floor(h.peek('p.y')), 120, 'the hero lands on the floor');
  h.frames(120, ['right']);
  assert.ok(h.peek('p.x') < 88 + 1 && h.peek('p.x') > 80, 'the wall stops the hero');
  h.tap('a'); h.frames(80, ['right']);
  assert.ok(h.peek('p.x') > 104 && h.peek('p.x') <= 144, 'the hero jumps the wall and stops at the side');

  h = run(tries[1]);                             // overlap(): collect coins
  h.frames(34, ['up']); h.frames(40, ['left']); h.frames(80, ['right']);
  assert.ok(h.peek('score') >= 3, 'coins are collected');

  h = run(tries[2]);                             // anim()
  assert.ok(h.frames(100));

  h = run(tries[3]);                             // say(): talk to the owl, read both pages
  h.frames(100, ['right']); h.tap('a');
  assert.equal(h.peek('talking()'), true);
  h.frames(80); h.tap('a'); h.frames(80); h.tap('a');
  assert.equal(h.peek('talking()'), false, 'two presses read both pages');
  assert.ok(h.frames(10));

  run(tries[4]);                                 // {A} in text: the prompts example runs
  h = run(tries[5]);                             // two players: red and blue meet
  h.frames(60, ['right', '2:left']);
  assert.ok(h.peek('tags') >= 1, 'player 2 moves with W A S D');
  assert.ok(!h.error);
  console.log('✓ the Shortcuts lesson examples all work');
}

// ---------- button words: "PRESS {A}" shows Z on the keyboard, an A button on a gamepad ----------
{
  const { buttonWords } = await import('../src/console/font.js');
  assert.equal(buttonWords('PRESS {A}, {b} OR {DPAD}'), 'PRESS Z, X OR ARROWS');
  assert.equal(buttonWords('{START} {SELECT}'), 'ENTER SHIFT');
  assert.equal(buttonWords('{START} {SELECT}', true), 'START SELECT');
  assert.equal(buttonWords('{NOPE} 50%'), '{NOPE} 50%', 'other brackets are left alone');

  const g = new Gfx();
  assert.equal(g.textw('PRESS {A}'), g.textw('PRESS Z'));
  g.pad = true;
  assert.equal(g.textw('{A}'), 7, 'the A button icon is 7 pixels wide');
  assert.equal(g.textw('PRESS {A}'), g.textw('PRESS ') + 1 + 7);
  g.print('{A}', 0, 0, 5);
  assert.equal(g.pget(0, 0), 0, 'the icon has rounded corners');
  assert.equal(g.pget(1, 0), 5, 'and is drawn in the text color');
  assert.equal(g.pget(3, 0), 0, 'with the letter cut out');

  // the console follows whichever the player touched last
  const inp = new Input();
  assert.equal(inp.device, 'keys');
  inp.press('a');
  assert.equal(inp.device, 'pad', 'on-screen buttons count as a gamepad');
  const cart = emptyCart();
  cart.code = 'function draw() { cls(0); }';
  const rt = new Runtime({ gfx: new Gfx(), input: inp, sound: { sound() {}, play() {}, quiet() {}, wave() {}, playSfx() {} } });
  assert.ok(rt.boot(cart));
  inp.press('a');                                // boot() resets the buttons, not the device
  assert.ok(rt.step());
  assert.equal(rt.gfx.pad, true, 'the runtime tells drawing to show gamepad icons');
  console.log('✓ button words: keyboard keys or gamepad icons, measured right');

  // START on a gamepad runs the game: the game mustn't see that same press
  const i2 = new Input();
  i2.press('start');
  i2.ignoreUntilReleased('start');
  i2.update();
  assert.equal(i2.btnp('start'), false, 'the press that ran the game is ignored');
  i2.release('start'); i2.update();
  i2.press('start'); i2.update();
  assert.equal(i2.btnp('start'), true, 'the next press counts');
  console.log('✓ the START press that runs a game is not seen by the game');
}

// ---------- Bloomdeep: pick each hero, play, pause, give up ----------
{
  const { lesson: bloomdeep } = await import('../src/tutorials/bloomdeep.js');
  const cart = bloomdeep.build();
  const tap = (h, b) => { h.frames(1, [b]); h.frames(40); };
  const stats = {};
  for (const [i, id] of ['wren', 'bram', 'sable', 'moth'].entries()) {
    const h = new Harness(cart, cart.code);
    assert.ok(h.boot(), String(h.error));
    if (id === 'moth') h.peek('meta.unlocked.boss1 = true');     // Moth is met by beating the first guardian
    tap(h, 'a'); tap(h, 'a');                                     // title, then DESCEND at the camp
    for (let k = 0; k < i; k++) tap(h, 'right');
    tap(h, 'a');
    h.frames(200);
    assert.equal(h.peek('hero.id'), id, `picked ${id}`);
    stats[id] = { hp: h.peek('run.maxHp'), len: h.peek('COMBO[0].len') };
    h.peek('run.maxHp = run.hp = 999');                          // the floor is random: don't let a stray foe end the run mid-test
    for (let k = 0; k < 300; k++) h.frames(1, [['a', 'left', 'up', 'right', 'down', 'b'][k % 6]]);
    assert.ok(!h.error, `${id}: ${h.error}`);
    tap(h, 'start');
    assert.equal(h.peek('paused'), true, 'START pauses');
    const time = h.peek('run.time');
    h.frames(30);
    assert.equal(h.peek('run.time'), time, 'nothing moves while paused');
    tap(h, 'down'); tap(h, 'a');
    assert.equal(h.peek('paused'), true, 'GIVE UP asks again first');
    tap(h, 'a');
    assert.equal(h.peek('run.gaveUp'), true);
    assert.ok(!h.error, `${id}: ${h.error}`);
  }
  assert.ok(stats.bram.hp > stats.wren.hp && stats.sable.hp < stats.wren.hp, 'heroes have different hearts');
  assert.ok(stats.bram.len > stats.wren.len && stats.sable.len < stats.wren.len, 'and different weapons');
  // a locked hero can't be picked
  const h = new Harness(cart, cart.code);
  h.boot();
  tap(h, 'a'); tap(h, 'a'); tap(h, 'left'); tap(h, 'a');
  assert.notEqual(h.peek('hero.id'), 'moth', 'Moth stays locked');
  console.log('✓ Bloomdeep: four heroes with their own weapons, pause and give up');
}

// ---------- Starwell: every area loads, every door leads somewhere, Chapter 1 plays through ----------
{
  const { lesson: starwell } = await import('../src/tutorials/starwell/index.js');
  const cart = starwell.build();
  const h = new Harness(cart, cart.code);
  assert.ok(h.boot(), String(h.error));
  const p = (e) => h.peek(e);
  const tap = (b, n = 6) => { h.frames(1, [b]); h.frames(n); };
  // click through text and cutscenes until the game wants you to move again
  const clear = () => { for (let i = 0; i < 600 && (p('box.open') || p('!!script')) && p('mode') === 'field'; i++) tap('a'); };
  // fight: everyone uses their first damaging skill if they can, or FIGHT
  const fight = () => {
    for (let i = 0; i < 800 && p('mode') === 'battle'; i++) {
      const ph = p('B.phase');
      if (ph === 'lose') assert.fail('lost a Chapter 1 battle at these levels');
      if (ph === 'menu') {
        const who = p('B.menu.who.id');
        if (who === 'rook' && p('canName(B.menu.who)')) { p('B.menu.sel = 1'); tap('a', 2); p('B.menu.i = B.menu.list.indexOf("name")'); tap('a', 2); }
        else {
          const sk = who === 'rook' ? 'flare' : 'pin';
          if (p(`B.menu.who.mp >= SKILLS.${sk}.mp && !B.menu.who.st.fog`)) { p('B.menu.sel = 1'); tap('a', 2); p(`B.menu.i = B.menu.list.indexOf("${sk}")`); tap('a', 2); }
          else { p('B.menu.sel = 0'); tap('a', 2); }
        }
        tap('a', 4);
      } else tap('a', 8);
    }
    assert.equal(p('mode'), 'field', 'the battle ended');
  };

  // every area loads, and every door lands on a tile you can stand on
  p('newGame()');
  for (const id of JSON.parse(p('JSON.stringify(Object.keys(AREAS))'))) {
    p(`loadArea("${id}", 1, 1, 0)`);
    assert.ok(!h.error, `${id}: ${h.error}`);
    const warps = JSON.parse(p(`JSON.stringify(AREAS.${id}.warps || [])`));
    for (const w of warps) {
      p(`loadArea("${w.to}", ${w.tx}, ${w.ty}, 0)`);
      assert.equal(p(`blocked(${w.tx}, ${w.ty}, me)`), false, `${id} -> ${w.to} lands on a walkable tile (${w.tx}, ${w.ty})`);
    }
  }

  // a new game: the prologue, then Rook wakes up in the loft
  tap('a', 30);
  p('script = null; box.open = false; curtain = null; fadeLevel = 16; stack.length = 0; mode = "title"; titleSel = 0');
  tap('a', 10); clear();
  assert.equal(p('area.id'), 'loft');
  assert.equal(p('mode'), 'field');
  // talk to Hesper, then light the three lamps
  p('loadArea("lamphouse", 4, 4, 3)'); tap('a'); clear();
  assert.ok(p('flag("metHesper")'), 'Hesper gives the job');
  for (const [x, y] of [[9, 9], [10, 18], [16, 18]]) {
    p(`loadArea("bay", ${x}, ${y}, ${y === 9 ? 1 : 0})`); tap('a'); clear();
  }
  assert.ok(p('flag("lampsDone")'), 'three lamps lit');
  // walk up to the starwell: the Dimming, the first battle, and Maren joins
  p('loadArea("bay", 22, 13, 1)'); h.frames(12, ['up']); h.frames(20);
  for (let i = 0; i < 300 && p('mode') !== 'battle'; i++) tap('a');
  fight();
  clear();
  assert.ok(p('flag("dimmed")'), 'the well went dark');
  assert.equal(p('G.party.join()'), 'rook,maren', 'Maren joins');
  // the stone puzzle, solved by actually pushing the stones
  // (place() moves the party without reloading the room, which would roll the stones back)
  const place = (x, y) => p(`placeParty(${x}, ${y}, 0); me.arrived = false`);
  const push = (dir, n) => { for (let i = 0; i < n; i++) { h.frames(14, [dir]); h.frames(16); } };
  p('loadArea("cave2", 4, 8, 1)');
  push('up', 3);                      // stone 1: up onto the left plate
  place(8, 10); push('right', 2);     // stone 2: right, under the right plate...
  place(11, 11); push('up', 6);       // ...then all the way up
  assert.equal(p('things.filter(t => t.kind === "rock").map(t => t.x + "," + t.y).join(" ")'), '4,4 11,4');
  clear();
  assert.ok(p('flag("gateOpen")'), 'two stones on the plates open the tide gate');
  // read the carving, then the boss
  p('loadArea("cave3", 8, 4, 1)'); tap('a'); clear();
  assert.ok(p('flag("knowName")'));
  p('G.heroes.rook.lv = 6; G.heroes.maren.lv = 6; healAll()');
  p('loadArea("hollow", 5, 10, 1)'); h.frames(12, ['up']); h.frames(20);
  for (let i = 0; i < 300 && p('mode') !== 'battle'; i++) tap('a');
  assert.equal(p('B.foes[0].key'), 'wraith');
  fight();
  clear();
  assert.ok(p('flag("namedCorwin")'), 'Rook said his name');
  assert.ok(p('flag("chapter1")'), 'the end of Chapter 1');
  assert.ok(!h.error, String(h.error));
  // and the save brings it all back
  p('saveGame(); G = null; G = load("game")');
  assert.ok(p('G.flags.chapter1 && G.party.length === 2'));
  console.log('✓ Starwell: every area and door works, and Chapter 1 plays from new game to the end card');
}

// ---------- UNDER THE HOOD: every runnable math example plays without crashing ----------
{
  const { UNDER_THE_HOOD } = await import('../src/tutorials/under-the-hood.js');
  let n = 0;
  for (const lesson of UNDER_THE_HOOD) {
    for (const [type, code] of lesson.doc) {
      if (type !== 'try') continue;
      const h = new Harness(emptyCart(), code);
      assert.ok(h.boot(), `${lesson.id}: ${h.error}`);
      h.frames(120, ['right', 'down']);
      h.frames(120, ['a', 'left', 'up']);
      assert.ok(!h.error, `${lesson.id}: an example crashed: ${h.error}`);
      n++;
    }
  }
  console.log(`✓ ${n} UNDER THE HOOD examples run`);
}

// ---------- HISTORY: one undo history for every tab ----------
{
  const store = new CartStore(emptyCart());
  store.saveNow = () => {};                      // no autosave in the test
  const h = new History(store);
  const cart = store.cart;
  const restored = [];
  store.on((kind, info) => { if (kind === 'restore') restored.push(info); });
  const startCode = cart.code;

  cart.sprites[3 * 64 + 5] = 2; store.changed('sprites'); h.checkpoint();
  cart.code += '\n// hello'; store.changed('code'); h.checkpoint();
  cart.map[130] = 7; store.changed('map'); h.checkpoint();
  assert.deepEqual(h.steps.map((s) => s.label), ['Sprite 3', `Code: line ${startCode.split('\n').length + 1}, +1 line`, 'Map: 1 tile']);

  // Ctrl+Z in SPRITES undoes only the sprite, even though the map changed after it
  h.undo('sprites');
  assert.equal(cart.sprites[3 * 64 + 5], 0);
  assert.equal(cart.map[130], 7, 'the map is untouched');
  assert.ok(cart.code.endsWith('// hello'), 'so is the code');
  assert.deepEqual(restored.pop(), { kind: 'sprites', focus: { sprite: 3, bank: 0 } }, 'the sprite editor is told which sprite (and sheet) to show');
  h.redo('sprites');
  assert.equal(cart.sprites[3 * 64 + 5], 2);

  // undo with no tab: the newest change, wherever it was
  assert.equal(h.undo().kind, 'map');
  assert.equal(cart.map[130], 0);
  assert.deepEqual(restored.pop().focus, { x: 2, y: 1, top: false });

  // HISTORY: back to the start, then forward to the newest
  h.goTo(null);
  assert.equal(cart.code, startCode);
  assert.equal(cart.sprites[3 * 64 + 5], 0);
  assert.ok(h.steps.every((s) => !s.done));
  h.goTo(h.steps.at(-1).id);
  assert.equal(cart.map[130], 7);
  assert.ok(cart.code.endsWith('// hello'));
  h.goTo(h.steps[0].id);                         // just the sprite step
  assert.equal(cart.sprites[3 * 64 + 5], 2);
  assert.equal(cart.code, startCode);
  assert.equal(cart.map[130], 0);

  // a new sprite change keeps the code and map steps you went back over (still redo-able)…
  cart.sprites[9 * 64] = 1; store.changed('sprites'); h.checkpoint();
  assert.equal(h.steps.length, 4);
  assert.ok(h.canRedo('map') && h.canRedo('code'));
  // …but a new map change replaces the map step you'd undone
  cart.map[0] = 3; store.changed('map'); h.checkpoint();
  assert.ok(!h.canRedo('map'));
  assert.equal(h.steps.filter((s) => s.kind === 'map').length, 1);

  // a burst of edits before a checkpoint is one step; undoing in-place keeps the same array
  const spritesArray = cart.sprites;
  for (let i = 0; i < 10; i++) { cart.sprites[20 * 64 + i] = 1; store.changed('sprites'); }
  h.checkpoint();
  assert.equal(h.steps.at(-1).label, 'Sprite 20');
  h.undo('sprites');
  assert.equal(cart.sprites, spritesArray, 'editors keep their reference to the sprite sheet');

  // sound and music steps get names too
  cart.sfx[4] = { ...cart.sfx[4], speed: 99 }; store.changed('sfx'); h.checkpoint();
  assert.equal(h.steps.at(-1).label, 'Sound effect 4');
  h.undo('sfx');
  assert.notEqual(cart.sfx[4].speed, 99);
  cart.patterns[0] = 5; store.changed('music'); h.checkpoint();
  assert.equal(h.steps.at(-1).label, 'Music: song 0, region 1');

  // nothing changed = no step; opening another game starts a fresh history
  store.changed('sprites'); h.checkpoint();
  assert.equal(h.steps.at(-1).label, 'Music: song 0, region 1');
  store.replace(emptyCart());
  assert.equal(h.steps.length, 0);
  assert.equal(h.undo(), null);
  console.log('✓ history: per-tab undo/redo, going back and forward, step names');

  // ---- sprite sheets in the editors: the open sheet, and undo on it ----
  const sc = store.cart;
  const sheetSteps = h.steps.length;
  store.setBank(2);
  store.changed('sprites'); h.checkpoint();
  assert.equal(h.steps.length, sheetSteps, 'just opening an empty sheet is not an undo step');
  assert.equal(toJSON(sc).banks, undefined, '...and a blank sheet is not saved');
  const view = store.sheet;
  view.sprites[7 * 64] = 3;                  // draw on sheet 2 through the open-sheet view
  view.flags[7] = 1;
  assert.equal(sc.banks[1].sprites[7 * 64], 3, 'the view writes to sheet 2');
  assert.equal(sc.sprites[7 * 64], 0, 'sheet 0 is untouched');
  assert.equal(view.palettes, sc.palettes, 'every sheet shares the palettes');
  store.changed('sprites'); h.checkpoint();
  assert.equal(h.steps.at(-1).label, 'Sheet 2: Sprite 7');
  const sheet2 = sc.banks[1].sprites;
  store.setBank(0);
  h.undo('sprites');
  assert.equal(sc.banks[1].sprites[7 * 64], 0, 'undo cleared the drawing on sheet 2');
  assert.equal(sc.banks[1].sprites, sheet2, 'in place, so an editor showing sheet 2 keeps working');
  assert.deepEqual(restored.pop().focus, { sprite: 7, bank: 2 }, 'undo says which sheet to show');
  h.redo('sprites');
  assert.equal(sc.banks[1].flags[7], 1);
  store.replace(emptyCart());
  assert.equal(store.bank, 0, 'opening another game goes back to sheet 0');
  console.log('✓ sprite sheets in the editors: the open sheet, undo labels and focus');
}

// ---------- sprite banks: extra sheets in the cart, swapped in with bank() ----------
{
  // the cart format: only sheets in use are saved; old carts open with none
  const cart = emptyCart('banks');
  assert.equal(toJSON(cart).banks, undefined, 'a cart with only sheet 0 saves no banks');
  cart.sprites[0] = 1;                       // sheet 0, sprite 0: the hero
  cart.flags[40] = 1;                        // sheet 0, tile 40: a solid wall
  const cave = useSheet(cart, 3);
  cave.sprites[0] = 2;                       // sheet 3, sprite 0
  cave.sprites[40 * 64] = 3;                 // sheet 3, tile 40: rock
  cave.flags[40] = 2;
  cave.spritePal[40] = 5;
  useSheet(cart, 7).sprites[255 * 64 + 63] = 1;   // the very last pixel of the last sheet
  useSheet(cart, 5);                         // created but left blank: not saved
  const saved = toJSON(cart);
  assert.equal(saved.version, CART_VERSION);
  assert.deepEqual(saved.banks.map((b) => !!b), [false, false, true, false, false, false, true]);
  const back = fromJSON(JSON.parse(JSON.stringify(saved)));
  assert.deepEqual([...back.banks[2].sprites], [...cave.sprites]);
  assert.equal(back.banks[2].flags[40], 2);
  assert.equal(back.banks[2].spritePal[40], 5);
  assert.equal(back.banks[6].sprites[255 * 64 + 63], 1);
  assert.equal(back.banks[4], null);
  assert.equal(sheetOf(back, 0), back);
  assert.equal(sheetOf(back, 2), null);
  assert.throws(() => useSheet(back, 8), /only 8 sheets/);
  const old = { ...saved, version: 1 };
  delete old.banks;
  assert.deepEqual(fromJSON(old).banks, new Array(BANK_COUNT - 1).fill(null), 'version 1 carts open with no extra sheets');
  assert.throws(() => fromJSON({ ...saved, version: CART_VERSION + 1 }), /newer version/);
  // share links carry the banks too
  assert.equal((await decodeCart(await encodeCart(cart))).banks[2].sprites[40 * 64], 3);

  // the runtime: bank() copies a sheet into the live one
  const quiet = { sound() {}, play() {}, quiet() {}, wave() {}, playSfx() {}, playMusic() {}, stopMusic() {} };
  const errors = [];
  cart.code = 'function draw() { cls(0); }';
  const rt = new Runtime({ gfx: new Gfx(), input: new Input(), sound: quiet, onError: (e) => errors.push(e) });
  assert.ok(rt.boot(cart));
  const api = rt._api();
  assert.equal(api.bank(), 0, 'every game starts on sheet 0');
  api.fset(40, 0, false);                    // the game changes a flag on sheet 0...
  api.bank(3);
  assert.equal(api.bank(), 3);
  assert.equal(api.sget(0, 0), 2, 'sget reads the sheet that is loaded');
  assert.equal(api.fget(40, 1), true, 'flags come with the sheet');
  assert.equal(rt.ram.spritePal[40], 5, 'so do sprite palettes');
  api.bank(0);
  assert.equal(api.fget(40, 0), true, '...and loading the sheet again restores the cart\'s flags');
  api.bank(3, 1, 255);                       // keep the hero (sprite 0), swap the rest
  assert.equal(api.sget(0, 0), 1, 'sprite 0 is still the hero from sheet 0');
  assert.equal(rt.ram.sprites[40 * 64], 3, 'tile 40 is cave rock');
  assert.throws(() => api.bank(8), /only 8 sheets/);
  assert.throws(() => api.bank(-1), /only 8 sheets/);
  assert.throws(() => api.bank(2), /sheet 2 is empty/);
  assert.throws(() => api.bank(3, 10, 5), /first sprite must come before/);

  // live editing: sprites change on screen only if they came from the sheet you edited
  cart.sprites[0] = 3;                       // redraw the hero on sheet 0 (live: sprite 0 is from sheet 0)
  cart.sprites[41 * 64] = 1;                 // and tile 41 on sheet 0 (live: tile 41 is from sheet 3)
  cave.sprites[40 * 64] = 1;                 // and the rock on sheet 3 (live)
  useSheet(cart, 6).sprites[0] = 2;          // and start a new sheet while playing
  rt.syncAssets(cart);
  assert.equal(rt.ram.sprites[0], 3);
  assert.equal(rt.ram.sprites[41 * 64], 0, 'tile 41 on screen is still from sheet 3');
  assert.equal(rt.ram.sprites[40 * 64], 1);
  api.bank(0);
  assert.equal(rt.ram.sprites[41 * 64], 1, 'the edit on sheet 0 arrives when sheet 0 is loaded');
  api.bank(6);
  assert.equal(api.sget(0, 0), 2, 'a sheet started while playing can be loaded');
  assert.ok(rt.boot(cart));
  assert.equal(rt._api().bank(), 0, 'turning it off and on starts on sheet 0 again');
  assert.deepEqual(errors, []);
  console.log('✓ sprite banks: saved in the cart, bank() swaps sheets, live edits reach the right sheet');
}

// ---------- EXAMPLES: every game that comes with Retromium, one click to play ----------
{
  const shelves = exampleShelves(SECTIONS);
  const shown = shelves.flatMap((s) => s.lessons.map((l) => l.id));
  const games = SHARE_LESSONS.filter((l) => l.build).map((l) => l.id);
  assert.deepEqual(shown, games, 'every game with a cart is in the EXAMPLES window, once, in LEARN order');
  for (const s of shelves) assert.ok(s.about, `${s.title}: needs a one-line "about" for the EXAMPLES window`);
  for (const id of shown) assert.ok(SHARE_LESSONS.find((l) => l.id === id).genre, `${id}: needs a genre for its card`);
  // each card's picture is the game after 90 frames: it must get that far without crashing
  for (const l of SHARE_LESSONS.filter((x) => x.build)) {
    const cart = l.build();
    const h = new Harness(cart, cart.code);
    h.boot();
    h.frames(90);
    assert.ok(h.gfx.fb.some((c) => c !== h.gfx.fb[0]), `${l.id}: its picture would be one flat colour`);
    h.dispose?.();
  }
  console.log(`✓ examples window: ${shown.length} games in ${shelves.length} groups, each with a picture`);
}

console.log('\nall feature tests passed');
