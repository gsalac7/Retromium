// Checks that PUBLISH's tiny bundler produces a working engine.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { bundleEngine, playerHtml, ENGINE_FILES } from '../src/publish.js';
import { LESSONS } from '../src/tutorials/index.js';
import { emptyCart, useSheet } from '../src/cart.js';

globalThis.requestAnimationFrame = () => 0;
globalThis.cancelAnimationFrame = () => {};

const sources = ENGINE_FILES.map((f) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8'));
const engine = bundleEngine(sources);
assert.ok(!/^\s*(import|export)\s/m.test(engine), 'bundle should contain no import/export statements');

// Evaluate the bundle and play a tutorial cart with it.
const { Gfx, Input, Runtime } = new Function(`"use strict";\n${engine}\nreturn { Gfx, Input, Runtime };`)();
const cart = LESSONS.find((l) => l.id === 'platformer').build();
const errors = [];
const rt = new Runtime({ gfx: new Gfx(), input: new Input(), sound: { sound() {}, play() {}, quiet() {}, wave() {} }, onError: (e) => errors.push(e) });
assert.ok(rt.boot(cart), JSON.stringify(errors));
for (let i = 0; i < 300; i++) assert.ok(rt.step(), JSON.stringify(errors));

// a crash in a published game still gets its friendly hint
const crashErrors = [];
const crashRt = new Runtime({ gfx: new Gfx(), input: new Input(), sound: { sound() {}, play() {}, quiet() {}, wave() {} }, onError: (e) => crashErrors.push(e) });
assert.equal(crashRt.boot({ ...cart, code: 'let player = 1;\nfunction init() { playr++ }' }), false);
assert.match(crashErrors[0].hint, /Did you mean "player"/);

const html = playerHtml(cart, engine);
assert.ok(html.startsWith('<!DOCTYPE html>'));
assert.equal((html.match(/<\/script>/g) || []).length, 1, 'only the closing tag of the one script');

// extra sprite sheets travel into the published game, and bank() works there
const banked = emptyCart('banked');
banked.code = 'function draw() { cls(0); }';
useSheet(banked, 2).sprites[0] = 3;
const data = JSON.parse(playerHtml(banked, engine).match(/const DATA = (.*);\n/)[1]);
assert.deepEqual(data.banks.map((b) => !!b), [false, true, false, false, false, false, false], 'only the used sheet is published');
const bankedCart = { ...banked, banks: data.banks.map((b) => b && { sprites: Uint8Array.from(b.sprites), flags: Uint8Array.from(b.flags), spritePal: Uint8Array.from(b.spritePal) }) };
const bankedRt = new Runtime({ gfx: new Gfx(), input: new Input(), sound: { sound() {}, play() {}, quiet() {}, wave() {} } });
assert.ok(bankedRt.boot(bankedCart));
bankedRt._api().bank(2);
assert.equal(bankedRt._api().sget(0, 0), 3, 'bank() loads the published sheet');

console.log(`publish ok: standalone game is ${(html.length / 1024).toFixed(0)} KB`);
