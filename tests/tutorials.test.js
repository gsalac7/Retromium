// Plays every tutorial cart headlessly with random button mashing, to catch crashes.
// Run with: npm test
import assert from 'node:assert/strict';
import { Gfx } from '../src/console/gfx.js';
import { Input, BUTTONS } from '../src/console/input.js';
import { Runtime } from '../src/console/runtime.js';
import { LESSONS } from '../src/tutorials/index.js';

globalThis.requestAnimationFrame = () => 0;
globalThis.cancelAnimationFrame = () => {};

const fakeSound = { sound() {}, play() {}, quiet() {}, wave() {}, playSfx() {}, playMusic() {}, stopMusic() {} };

// A tiny seeded random generator so failures are reproducible.
function rng(seed) {
  return () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
}

const ids = new Set();
for (const lesson of LESSONS) {
  assert.ok(!ids.has(lesson.id), `duplicate lesson id ${lesson.id}`);
  ids.add(lesson.id);
  assert.ok(Array.isArray(lesson.doc) && lesson.doc.length > (lesson.build ? 5 : 2), `${lesson.id}: needs documentation`);
  if (!lesson.build) { console.log(`✓ ${lesson.title} (reading, ${lesson.doc.length} blocks)`); continue; }
  const cart = lesson.build();
  const t0 = performance.now();
  for (let run = 0; run < 3; run++) {
    const errors = [];
    const gfx = new Gfx();
    const input = new Input();
    const rt = new Runtime({ gfx, input, sound: fakeSound, onError: (e) => errors.push(e) });
    assert.ok(rt.boot(cart), `${lesson.id}: failed to boot: ${JSON.stringify(errors)}`);
    const rand = rng(1234 + run);
    for (let f = 0; f < 4000; f++) {
      // hold a random set of buttons that changes every few frames
      if (f % 6 === 0) {
        for (const b of BUTTONS) {
          if (rand() < (b === 'a' ? 0.5 : b === 'right' ? 0.45 : 0.2)) input.press(b);
          else input.release(b);
        }
      }
      if (!rt.step()) assert.fail(`${lesson.id}: crashed on frame ${f}: ${JSON.stringify(errors)}`);
    }
  }
  const ms = (performance.now() - t0) / 12000;
  console.log(`✓ ${lesson.title} (${lesson.genre}) survived 3 × 4000 frames of button mashing (${ms.toFixed(2)} ms/frame)`);
}
console.log('\nall tutorial carts passed');
