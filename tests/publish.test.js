// Checks that PUBLISH's tiny bundler produces a working engine.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { bundleEngine, playerHtml, ENGINE_FILES } from '../src/publish.js';
import { LESSONS } from '../src/tutorials/index.js';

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
console.log(`publish ok: standalone game is ${(html.length / 1024).toFixed(0)} KB`);
