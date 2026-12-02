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

console.log('\nall feature tests passed');
