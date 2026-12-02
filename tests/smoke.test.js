// Headless smoke test: boots the demo cart without a browser and plays it for a few seconds.
// Run with: npm test
import assert from 'node:assert/strict';
import { Gfx } from '../src/console/gfx.js';
import { Input } from '../src/console/input.js';
import { Runtime } from '../src/console/runtime.js';
import { demoCart } from '../src/demo-cart.js';
import { toJSON, fromJSON, emptyCart } from '../src/cart.js';

globalThis.requestAnimationFrame = () => 0;
globalThis.cancelAnimationFrame = () => {};

const fakeSound = { sound() {}, play() {}, quiet() {}, wave() {} };
const errors = [];

function makeRuntime() {
  const gfx = new Gfx();
  const input = new Input();
  const rt = new Runtime({ gfx, input, sound: fakeSound, onError: (e) => errors.push(e) });
  return { gfx, input, rt };
}

// 1. The demo boots and survives 10 seconds of play, walking right and jumping.
{
  const { gfx, input, rt } = makeRuntime();
  assert.equal(rt.boot(demoCart()), true, 'demo should boot');
  input.press('right');
  for (let i = 0; i < 600; i++) {
    if (i % 40 === 0) input.press('a'); else if (i % 40 === 5) input.release('a');
    assert.ok(rt.step(), `step ${i} failed: ${JSON.stringify(errors)}`);
  }
  const colors = new Set(gfx.fb);
  assert.ok(colors.size > 4, 'screen should have many colors after drawing');
  console.log('demo ran 600 frames, colors on screen:', colors.size, 'frame', rt.frame);
}

// 2. Cart save/load round-trips.
{
  const a = demoCart();
  const b = fromJSON(JSON.parse(JSON.stringify(toJSON(a))));
  assert.deepEqual(b.sprites, a.sprites);
  assert.deepEqual(b.map, a.map);
  assert.deepEqual(b.flags, a.flags);
  assert.equal(b.code, a.code);
  console.log('cart round-trip ok, json size', JSON.stringify(toJSON(a)).length, 'bytes');
}

// 3. Runtime errors report the right line number in the cart's code.
{
  const { rt } = makeRuntime();
  const cart = emptyCart();
  cart.code = 'let a = 1;\nfunction update() {\n  missing();\n}\n';
  errors.length = 0;
  rt.boot(cart);
  rt.step();
  assert.equal(errors.length, 1);
  assert.equal(errors[0].line, 3, `expected line 3, got ${errors[0].line}`);
  console.log('error line mapping ok:', errors[0].message, 'line', errors[0].line);
}

// 4. Carts may reuse API names as variables without crashing.
{
  const { rt } = makeRuntime();
  const cart = emptyCart();
  cart.code = 'let t = 0;\nfunction update() { t++; }\nfunction draw() { cls(t % 32); }';
  errors.length = 0;
  assert.equal(rt.boot(cart), true, JSON.stringify(errors));
  assert.ok(rt.step());
  console.log('shadowing api names ok');
}

console.log('\nall smoke tests passed');
