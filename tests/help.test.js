// Checks the learning helpers: friendly error messages, and (below) the
// challenge checker that grades lesson exercises.
// Run with: npm test
import assert from 'node:assert/strict';
import { explainError, closestName, bracketReport, editDistance } from '../src/help/errors.js';
import { emptyCart } from '../src/cart.js';
import { Gfx } from '../src/console/gfx.js';
import { Input } from '../src/console/input.js';
import { Runtime } from '../src/console/runtime.js';
import { gradeChallenge } from '../src/help/checker.js';
import { ALL_CHALLENGES } from '../src/tutorials/challenges.js';
import { LESSONS } from '../src/tutorials/index.js';
import { BASICS } from '../src/tutorials/basics.js';
import { ART_SOUND } from '../src/tutorials/art-sound.js';
import { UNDER_THE_HOOD } from '../src/tutorials/under-the-hood.js';
import { TIPS } from '../src/tutorials/tips.js';
import { API_DOCS } from '../src/help/api-docs.js';
import { STAR_CATCHER } from '../src/tutorials/build-along.js';

globalThis.requestAnimationFrame = () => 0;
globalThis.cancelAnimationFrame = () => {};

// ---------- the building blocks ----------
assert.equal(editDistance('playr', 'player'), 1);
assert.equal(editDistance('Score', 'score'), 0);
assert.equal(closestName('playr', ['enemy', 'player', 'cls']), 'player');
assert.equal(closestName('zzz', ['player']), null);
assert.match(bracketReport('function update() {\n  if (x) {\n}'), /line 1 is never closed/);
assert.match(bracketReport('let a = [1, 2);'), /closed with "\)"/);
assert.match(bracketReport('cls(0))'), /extra "\)"/);
assert.equal(bracketReport('let s = "(";  // ) ignored'), null);
console.log('✓ edit distance, name suggestions and bracket matching');

// ---------- real crashes get real hints ----------
// Boot small broken carts and check the runtime hands a sensible hint to onError.
const sound = { sound() {}, play() {}, quiet() {}, wave() {} };
function crash(code) {
  const errors = [];
  const rt = new Runtime({ gfx: new Gfx(), input: new Input(), sound, onError: (e) => errors.push(e) });
  const cart = emptyCart('crash test');
  cart.code = code;
  if (rt.boot(cart)) for (let i = 0; i < 3 && rt.running; i++) rt.step();
  rt.stop();
  assert.ok(errors.length, `expected a crash from: ${code}`);
  return errors[0];
}

const cases = [
  ['let player = { x: 0 };\nfunction update() { playr.x++ }', /Did you mean "player"/],
  ['function draw() { CLS(0) }', /Did you mean "cls"/],
  ['function draw() { sprr(1, 0, 0) }', /Did you mean "spr"/],
  ['function update() { enemies[3].x = 1 }\nlet enemies = [];', /before the line that creates it|of something that is undefined/],
  ['let enemies = [];\nfunction update() { enemies[3].x++ }', /undefined/],
  ['const lives = 3;\nfunction update() { lives = lives - 1 }', /Use "let" instead of "const"/],
  ['let score = 0;\nlet score = 1;', /created twice/],
  ['function update() {\n  if (btn(0)) {\n    x++\n}', /never closed/],
  ['let s = "hello;\n', /closing quote/],
  ['let score = 0;\nfunction update() { score() }', /isn't a function/],
  ['function f() { f() }\nfunction init() { f() }', /calling itself forever/],
  ['function init() { sfx(40) }', /numbered 0-31/],
];
for (const [code, want] of cases) {
  const { message, hint } = crash(code);
  assert.ok(hint, `no hint for "${message}"`);
  assert.match(hint, want, `for "${message}" got hint: ${hint}`);
}
assert.equal(explainError('SomethingWeird: who knows'), null);
console.log(`✓ ${cases.length} kinds of crash get a friendly hint`);

// ---------- challenges: the starter code fails, a correct answer passes ----------
// One worked answer per challenge (these double as a reference for the hints).
const SOLUTIONS = {
  'move-left': (s) => s.replace('// add a line here for "left"', 'if (btn("left")) x -= 1;'),
  sun: (s) => s.replace('// draw the sun here', 'circfill(130, 25, 10, 12);'),
  'five-boxes': (s) => s.replace('i < 1', 'i < 5'),
  gravity: (s) => s.replace('// 1. gravity: add a little to vy (try 0.2)', 'vy += 0.2;')
    .replace('// 2. move: add vy to y', 'y += vy;')
    .replace('// 3. landed? if y is past GROUND, set y back to GROUND and vy to 0', 'if (y > GROUND) { y = GROUND; vy = 0; }'),
  coin: (s) => s.replace('// if the player overlaps the coin: score goes up, coin moves',
    'if (overlap(p, coin)) { score += 1; coin.x = 10 + rnd(140); coin.y = 10 + rnd(120); }'),
  title: (s) => s.replace('// press "a" to play', 'if (btnp("a")) state = "play";')
    .replace('// press "b" to go back to the title', 'if (btnp("b")) state = "title";'),
  counter: (s) => s.replace('// 1. starts = load(...)', 'starts = load("starts", 0);')
    .replace('// 2. add 1', 'starts += 1;').replace('// 3. save(...)', 'save("starts", starts);'),
};
assert.deepEqual(LESSONS.filter(l => l.build).map(l => l.id), ['start']);
assert.equal(LESSONS.at(-1).id, 'build-stars');
assert.deepEqual(LESSONS.flatMap(l => l.doc.filter(([type]) => type === 'challenge').map(([, task]) => task.id)),
  ALL_CHALLENGES.map(c => c.id));
const ids = new Set();
for (const c of ALL_CHALLENGES) {
  assert.ok(!ids.has(c.id), `duplicate challenge id ${c.id}`);
  ids.add(c.id);
  assert.ok(LESSONS.find((l) => l.id === c.lesson), `challenge ${c.id} belongs to a missing lesson`);
  // Check the actual worked lines a learner can reveal under Hint.
  const lines = c.solution.split('\n').filter(line => line && !line.startsWith('//'));
  const worked = c.id === 'five-boxes'
    ? c.starter.replace(/for \(.*\) \{/, c.solution)
    : c.id === 'title'
      ? c.starter.replace(/\/\/ press [^\n]+/g, () => lines.shift())
      : c.starter.replace(/\/\/[^\n]+(?:\n *\/\/[^\n]+)*/, c.solution);
  const checked = gradeChallenge(c, worked);
  assert.ok(checked.pass, `${c.id} hint: ${checked.message}`);
  const starter = gradeChallenge(c, c.starter);
  assert.equal(starter.pass, false, `starter code already solves "${c.id}"`);
  assert.ok(!starter.error, `starter code for "${c.id}" crashes: ${starter.message}`);
  const fix = SOLUTIONS[c.id];
  assert.ok(fix, `no test solution for challenge "${c.id}"`);
  const answer = fix(c.starter);
  assert.notEqual(answer, c.starter, `test solution for "${c.id}" didn't change anything`);
  const solved = gradeChallenge(c, answer);
  assert.equal(solved.pass, true, `"${c.id}" solution failed: ${solved.message}`);
  console.log(`  ${c.id.padEnd(11)} starter: ${starter.message}`);
}
// a crash is reported kindly, with the hint
const crashy = gradeChallenge(ALL_CHALLENGES[0], 'function update() { playr.x = 1 }');
assert.equal(crashy.pass, false);
assert.match(crashy.message, /crashed on line 1/);
console.log(`✓ ${ALL_CHALLENGES.length} challenges: starters fail, answers pass`);

// every lesson picture is a proper grid, and every runnable example at least compiles
let figs = 0, tries = 0;
for (const lesson of [...LESSONS, ...BASICS, ...ART_SOUND, ...TIPS, ...UNDER_THE_HOOD]) {
  for (const [type, content] of lesson.doc) {
    if (type === 'pixels') {
      for (const it of content.items) {
        figs++;
        const w = it.rows[0].length;
        for (const row of it.rows) {
          assert.equal(row.length, w, `${lesson.id}: a picture has rows of different lengths`);
          for (const d of row) assert.ok(+d in it.pal, `${lesson.id}: digit ${d} has no color in pal`);
        }
      }
    }
    if (type === 'try') {
      tries++;
      assert.doesNotThrow(() => new Function(content), `${lesson.id}: a try example doesn't compile`);
    }
  }
}
console.log(`✓ ${figs} lesson pictures are well-formed and ${tries} runnable examples compile`);

// every function a cart can call has a guide for the editor's hints (and no guide is for a name that doesn't exist)
{
  const rt = new Runtime({ gfx: new Gfx(), input: new Input(), sound });
  const names = Object.keys(rt._api());
  for (const n of names) assert.ok(API_DOCS[n], `api-docs.js has no entry for ${n}()`);
  for (const [n, d] of Object.entries(API_DOCS)) if (d.kind !== 'yours') assert.ok(names.includes(n), `api-docs.js describes ${n}, which isn't in the API`);
  console.log(`✓ all ${names.length} API names have code hints`);
}

// the build-along: each step's answer passes, and the code from the step before doesn't (so every step needs work)
{
  let prev = STAR_CATCHER.start;
  for (const [i, st] of STAR_CATCHER.steps.entries()) {
    assert.notEqual(st.code, prev, `build step ${i + 1} changes the code`);
    assert.equal(gradeChallenge(st, prev).pass, false, `build step ${i + 1} isn't already solved by the step before`);
    const r = gradeChallenge(st, st.code);
    assert.ok(r.pass, `build step ${i + 1} (${st.title}) answer passes: ${r.message}`);
    prev = st.code;
  }
  console.log(`✓ build along: all ${STAR_CATCHER.steps.length} Star Catcher steps check out`);
}



// Exercise the same parser and line positions used by CodeMirror in the browser.
import { EditorState, javascriptLanguage } from '../vendor/codemirror.js';
import { landmarks, explainLine, diagnose } from '../src/help/line-guide.js';
{
  const code = '// function init() {}\nfunction draw() {\n  spr(1, 20, 40);\n  prnit("hello");\n}';
  const tree = javascriptLanguage.parser.parse(code);
  const { doc } = EditorState.create({ doc: code });
  const points = landmarks(tree, code);
  assert.deepEqual(points, { draw: doc.line(2).from });
  assert.equal(explainLine(tree, doc, doc.line(2).from, points)[0], 'Draw the screen');
  assert.match(explainLine(tree, doc, doc.line(3).from, points)[2], /sprite = 1.*across = 20.*down = 40/);
  const message = 'ReferenceError: prnit is not defined';
  const issue = diagnose(tree, doc, message, 4, explainError(message, code, ['print']));
  assert.equal(issue.fix.insert, 'print');
  assert.equal(code.slice(issue.fix.from, issue.fix.to), 'prnit');
  assert.equal(diagnose(tree, doc, message, 2, issue.tip).fix, null);
  assert.match(bracketReport('/* two\nlines */\nfunction init() {'), /line 3/);
  const bad = 'function draw() {\n  cls(1);';
  const error = 'SyntaxError: Unexpected end of input';
  assert.equal(diagnose(javascriptLanguage.parser.parse(bad), EditorState.create({doc: bad}).doc,
    error, null, explainError(error, bad)).line, 1);
  console.log('✓ Code guide, jump targets and error locations');
}
console.log('\nall help tests passed');
