// =====================================================================
//  BUILD ALONG: make a whole game in small, checked steps.
// ---------------------------------------------------------------------
//  A build-along lesson has one ['build', project] block. The learner's
//  code carries over from step to step (it's one editor), and each step
//  is graded like a challenge: check(h) plays the game invisibly and
//  returns true, or a kind message saying what's still missing.
//  `code` is the whole game after the step: the SHOW ANSWER button,
//  and the tests (every answer must pass its own step).
// =====================================================================

const NAVY = 18, GREEN = 15, ORANGE = 11, YELLOW = 12, WHITE = 5, GRAY = 2;

// ---------- the game after each step ----------
const S0 = `// STAR CATCHER
// Step by step, this becomes a whole game.

function init() {
}

function update() {
}

function draw() {
  // paint the sky and the ground here
}`;

const S1 = `// STAR CATCHER
// Step by step, this becomes a whole game.

function init() {
}

function update() {
}

function draw() {
  cls(18);                          // the night sky
  rectfill(0, 120, 160, 24, 15);    // the grass
}`;

const S2 = `// STAR CATCHER
// Step by step, this becomes a whole game.

let px;   // the basket's x position

function init() {
  px = 74;
}

function update() {
}

function draw() {
  cls(18);                          // the night sky
  rectfill(0, 120, 160, 24, 15);    // the grass
  rectfill(px, 114, 12, 6, 11);     // the basket
}`;

const S3 = `// STAR CATCHER
// Step by step, this becomes a whole game.

let px;   // the basket's x position

function init() {
  px = 74;
}

function update() {
  if (btn("left")) px -= 2;
  if (btn("right")) px += 2;
  px = clamp(px, 0, W - 12);        // stay on the screen
}

function draw() {
  cls(18);                          // the night sky
  rectfill(0, 120, 160, 24, 15);    // the grass
  rectfill(px, 114, 12, 6, 11);     // the basket
}`;

const S4 = `// STAR CATCHER
// Step by step, this becomes a whole game.

let px;       // the basket's x position
let sx, sy;   // the star's position

function init() {
  px = 74;
  sx = 80;
  sy = 0;
}

function update() {
  if (btn("left")) px -= 2;
  if (btn("right")) px += 2;
  px = clamp(px, 0, W - 12);        // stay on the screen

  sy += 1.5;                        // the star falls
  if (sy > H) {                     // off the bottom? back to the top
    sy = -6;
    sx = rnd(W - 6);
  }
}

function draw() {
  cls(18);                          // the night sky
  rectfill(0, 120, 160, 24, 15);    // the grass
  circfill(sx + 3, sy + 3, 3, 12);  // the star
  rectfill(px, 114, 12, 6, 11);     // the basket
}`;

const S5 = `// STAR CATCHER
// Step by step, this becomes a whole game.

let px;       // the basket's x position
let sx, sy;   // the star's position
let score;

function init() {
  px = 74;
  sx = 80;
  sy = 0;
  score = 0;
}

function update() {
  if (btn("left")) px -= 2;
  if (btn("right")) px += 2;
  px = clamp(px, 0, W - 12);        // stay on the screen

  sy += 1.5;                        // the star falls
  // caught? the star is at the basket's height and overlaps it
  if (sy > 108 && sy < 120 && sx + 6 > px && sx < px + 12) {
    score += 1;
    sy = -6;
    sx = rnd(W - 6);
  }
  if (sy > H) {                     // off the bottom? back to the top
    sy = -6;
    sx = rnd(W - 6);
  }
}

function draw() {
  cls(18);                          // the night sky
  rectfill(0, 120, 160, 24, 15);    // the grass
  circfill(sx + 3, sy + 3, 3, 12);  // the star
  rectfill(px, 114, 12, 6, 11);     // the basket
  print("SCORE " + score, 4, 4, 5);
}`;

const S6 = `// STAR CATCHER
// Step by step, this becomes a whole game.

let px;       // the basket's x position
let stars;    // every falling star: a list of { x, y }
let timer;    // frames until the next star drops
let score;

function init() {
  px = 74;
  stars = [];
  timer = 0;
  score = 0;
}

// Is a falling thing (6x6, at x, y) touching the basket?
function inBasket(x, y) {
  return y > 108 && y < 120 && x + 6 > px && x < px + 12;
}

function update() {
  if (btn("left")) px -= 2;
  if (btn("right")) px += 2;
  px = clamp(px, 0, W - 12);        // stay on the screen

  // drop a new star every 40 frames
  timer -= 1;
  if (timer <= 0) {
    timer = 40;
    stars.push({ x: rnd(W - 6), y: -6 });
  }

  // move every star (backwards, so removing one doesn't skip the next)
  for (let i = stars.length - 1; i >= 0; i--) {
    const s = stars[i];
    s.y += 1.5;
    if (inBasket(s.x, s.y)) {
      score += 1;
      stars.splice(i, 1);
    } else if (s.y > H) {
      stars.splice(i, 1);
    }
  }
}

function draw() {
  cls(18);                          // the night sky
  rectfill(0, 120, 160, 24, 15);    // the grass
  for (const s of stars) circfill(s.x + 3, s.y + 3, 3, 12);
  rectfill(px, 114, 12, 6, 11);     // the basket
  print("SCORE " + score, 4, 4, 5);
}`;

const S7 = `// STAR CATCHER
// Step by step, this becomes a whole game.

let px;       // the basket's x position
let stars;    // every falling star: a list of { x, y }
let rocks;    // every falling rock
let timer;    // frames until the next thing drops
let score;
let lives;

function init() {
  px = 74;
  stars = [];
  rocks = [];
  timer = 0;
  score = 0;
  lives = 3;
}

// Is a falling thing (6x6, at x, y) touching the basket?
function inBasket(x, y) {
  return y > 108 && y < 120 && x + 6 > px && x < px + 12;
}

function update() {
  if (btn("left")) px -= 2;
  if (btn("right")) px += 2;
  px = clamp(px, 0, W - 12);        // stay on the screen

  // drop something every 40 frames: usually a star, sometimes a rock
  timer -= 1;
  if (timer <= 0) {
    timer = 40;
    if (rnd(1) < 0.25) rocks.push({ x: rnd(W - 6), y: -6 });
    else stars.push({ x: rnd(W - 6), y: -6 });
  }

  // move every star (backwards, so removing one doesn't skip the next)
  for (let i = stars.length - 1; i >= 0; i--) {
    const s = stars[i];
    s.y += 1.5;
    if (inBasket(s.x, s.y)) {
      score += 1;
      stars.splice(i, 1);
    } else if (s.y > H) {
      stars.splice(i, 1);
    }
  }

  // rocks fall faster, and cost a life
  for (let i = rocks.length - 1; i >= 0; i--) {
    const r = rocks[i];
    r.y += 2;
    if (inBasket(r.x, r.y)) {
      lives -= 1;
      rocks.splice(i, 1);
    } else if (r.y > H) {
      rocks.splice(i, 1);
    }
  }
}

function draw() {
  cls(18);                          // the night sky
  rectfill(0, 120, 160, 24, 15);    // the grass
  for (const s of stars) circfill(s.x + 3, s.y + 3, 3, 12);
  for (const r of rocks) rectfill(r.x, r.y, 6, 6, 2);
  rectfill(px, 114, 12, 6, 11);     // the basket
  print("SCORE " + score, 4, 4, 5);
  print("LIVES " + lives, 112, 4, 8);
}`;

// step 8: game over and play again
const S8 = S7
  .replace('let lives;', 'let lives;\nlet state;   // "play" or "over"')
  .replace('  lives = 3;\n}', '  lives = 3;\n  state = "play";\n}')
  .replace(`function update() {
  if (btn("left"))`, `function update() {
  if (state === "over") {
    if (btnp("a")) init();          // press Z to play again
    return;                         // nothing else moves
  }

  if (btn("left"))`)
  .replace('      lives -= 1;\n      rocks.splice(i, 1);', '      lives -= 1;\n      rocks.splice(i, 1);\n      if (lives <= 0) state = "over";')
  .replace('  print("LIVES " + lives, 112, 4, 8);\n}', `  print("LIVES " + lives, 112, 4, 8);

  if (state === "over") {
    rectfill(20, 50, 120, 36, 0);
    print("GAME OVER", 44, 56, 8, 2);
    print("PRESS {A} TO PLAY AGAIN", 38, 74, 5);
  }
}`);

// step 9: sounds
const S9 = S8
  .replace('      score += 1;\n      stars.splice(i, 1);', '      score += 1;\n      sound(0, "C6", 0.08, 0.4, { slide: 12 });   // a bright "ting!"\n      stars.splice(i, 1);')
  .replace('      lives -= 1;\n      rocks.splice(i, 1);', '      lives -= 1;\n      sound(3, "C3", 0.25, 0.6, { decay: true });  // a crunch\n      rocks.splice(i, 1);');

// step 10: a high score that's saved
const S10 = S9
  .replace('let state;   // "play" or "over"', 'let state;   // "play" or "over"\nlet best;    // the high score, saved between games')
  .replace('  state = "play";\n}', '  state = "play";\n  best = load("best", 0);\n}')
  .replace('      if (lives <= 0) state = "over";', `      if (lives <= 0) {
        state = "over";
        if (score > best) {         // a new record? keep it
          best = score;
          save("best", best);
        }
      }`)
  .replace('  print("LIVES " + lives, 112, 4, 8);\n', '  print("LIVES " + lives, 112, 4, 8);\n  print("BEST " + best, 60, 4, 13);\n');

// step 11: juice: sparks and a screen shake
const S11 = S10
  .replace('      sound(0, "C6", 0.08, 0.4, { slide: 12 });   // a bright "ting!"', '      sound(0, "C6", 0.08, 0.4, { slide: 12 });   // a bright "ting!"\n      burst(s.x + 3, s.y + 3, [12, 5], 12);        // 12 sparks: yellow, fading to white')
  .replace('      sound(3, "C3", 0.25, 0.6, { decay: true });  // a crunch', '      sound(3, "C3", 0.25, 0.6, { decay: true });  // a crunch\n      shake(3);                                    // rattle the screen\n      burst(r.x + 3, r.y + 3, 2, 8);               // and some gray dust');

// ---------- the steps ----------
const step = (title, text, code, check, hint) => ({ title, text, code, check, hint });

// put a falling thing right above the basket, then let it land
const dropOnBasket = (h, list) => { h.peek(`${list}.push({ x: px + 3, y: 110 })`); h.frames(2); };

const STAR_CATCHER = {
  id: 'star-catcher',
  title: 'Star Catcher',
  start: S0,
  steps: [
    step('Paint the sky',
      'Every game starts with an empty screen. In <code>draw()</code>, clear the screen to <b>color 18</b> (a night-sky blue) with <code>cls(18)</code>, then draw the grass: a <b>color 15</b> box across the bottom with <code>rectfill(0, 120, 160, 24, 15)</code>.',
      S1,
      (h) => {
        h.frames(1);
        if (h.count(NAVY) < 10000) return 'The sky isn\'t blue yet. Put cls(18) at the start of draw().';
        const g = h.box(GREEN);
        if (!g) return 'I can\'t see the grass (color 15) yet.';
        if (g.y < 100 || g.w < 150) return 'The grass should be a strip across the whole bottom of the screen: rectfill(0, 120, 160, 24, 15).';
        return true;
      },
      'Inside draw() { ... }: <code>cls(18);</code> on one line, <code>rectfill(0, 120, 160, 24, 15);</code> on the next.'),

    step('Add the basket',
      'The player is a basket at the bottom. Make a <b>variable</b> for its x position at the top of the code: <code>let px;</code>. Set it in <code>init()</code> with <code>px = 74;</code> (about the middle). In <code>draw()</code>, after the grass, draw it: <code>rectfill(px, 114, 12, 6, 11)</code>, an orange box 12 wide and 6 tall.',
      S2,
      (h) => {
        h.frames(1);
        const b = h.box(ORANGE);
        if (!b) return 'I can\'t see an orange (color 11) basket.';
        if (b.y < 100 || b.y > 118) return `The basket is at y = ${b.y}. Put it just above the grass, at y = 114.`;
        if (b.w < 8 || b.w > 20) return `The basket is ${b.w} pixels wide. Make it 12.`;
        if (h.peek('px') === undefined) return 'Use a variable called px for the basket\'s x, so we can move it next.';
        return true;
      },
      'Three places: <code>let px;</code> at the very top, <code>px = 74;</code> inside init(), and <code>rectfill(px, 114, 12, 6, 11);</code> at the end of draw().'),

    step('Move it',
      'In <code>update()</code>, change <code>px</code> when the arrows are held: <code>if (btn("left")) px -= 2;</code> and the same for right with <code>+=</code>. Then keep the basket on the screen with <code>px = clamp(px, 0, W - 12);</code>. <code>W</code> is the screen width (160), and the basket is 12 wide.',
      S3,
      (h) => {
        h.frames(1);
        const a = h.box(ORANGE);
        if (!a) return 'The basket disappeared!';
        h.frames(15, ['left']);
        const l = h.box(ORANGE);
        if (!l || l.x >= a.x) return 'I held left, but the basket didn\'t move left.';
        h.frames(15, ['right']);
        const r = h.box(ORANGE);
        if (!r || r.x <= l.x) return 'I held right, but the basket didn\'t move right.';
        h.frames(150, ['left']);
        if (h.peek('px') < 0) return 'I held left for a long time and the basket went off the screen. Add the clamp line.';
        h.frames(250, ['right']);
        if (h.peek('px') > 148) return 'I held right for a long time and the basket went off the screen. Use clamp(px, 0, W - 12).';
        return true;
      },
      'In update(): <code>if (btn("right")) px += 2;</code> and after both arrow lines, <code>px = clamp(px, 0, W - 12);</code>'),

    step('A falling star',
      'Now something to catch. Make two variables for a star\'s position, <code>let sx, sy;</code>, and in <code>init()</code> start it at <code>sx = 80; sy = 0;</code>. In <code>update()</code>, make it fall: <code>sy += 1.5;</code>. When it falls off the bottom (<code>if (sy > H)</code>), send it back to the top at a random x: <code>sy = -6; sx = rnd(W - 6);</code>. In <code>draw()</code>: <code>circfill(sx + 3, sy + 3, 3, 12)</code>, a yellow circle.',
      S4,
      (h) => {
        h.frames(2);
        const a = h.box(YELLOW);
        if (!a) return 'I can\'t see a yellow (color 12) star.';
        h.frames(20);
        const b = h.box(YELLOW);
        if (!b || b.y <= a.y + 10) return 'The star isn\'t falling. Add sy += 1.5; to update().';
        let wrapped = false, low = b.y;
        for (let i = 0; i < 200 && !wrapped; i++) {
          h.frames(1);
          const c = h.box(YELLOW);
          if (c && c.y < low - 40) wrapped = true;
          if (c) low = Math.max(low, c.y);
        }
        if (!wrapped) return 'The star fell off the bottom and never came back. When sy > H, set sy = -6 and pick a new sx.';
        return true;
      },
      'update() gets: <code>sy += 1.5;</code> and <code>if (sy > H) { sy = -6; sx = rnd(W - 6); }</code>'),

    step('Catch it!',
      'When the star reaches the basket, the player scores. Add <code>let score;</code> and set it to 0 in <code>init()</code>. In <code>update()</code>, check if the star overlaps the basket: <code>if (sy > 108 && sy < 120 && sx + 6 > px && sx < px + 12)</code>. If so, add 1 to <code>score</code> and send the star back to the top. Show it in <code>draw()</code>: <code>print("SCORE " + score, 4, 4, 5)</code>.',
      S5,
      (h) => {
        h.frames(1);
        if (h.peek('score') !== 0) return 'Make a variable called score, and set it to 0 in init().';
        h.peek('sx = px + 3, sy = 110');
        h.frames(1);
        if (h.peek('score') !== 1) return 'I put the star right on the basket, but score didn\'t go up. Check the if (...) that tests the overlap.';
        if (!h.count(WHITE)) return 'The score works! Now show it: print("SCORE " + score, 4, 4, 5) in draw().';
        return true;
      },
      'The whole check: <code>if (sy > 108 && sy < 120 && sx + 6 > px && sx < px + 12) { score += 1; sy = -6; sx = rnd(W - 6); }</code>'),

    step('Lots of stars',
      'One star at a time is easy. Let\'s make it rain! Replace <code>sx, sy</code> with a <b>list</b>: <code>let stars;</code> and <code>stars = [];</code> in init. Every 40 frames, <code>stars.push({ x: rnd(W - 6), y: -6 })</code> adds a new one (use a <code>timer</code> variable that counts down). Then loop over the list to move, catch and remove stars. The answer also adds a little helper, <code>inBasket(x, y)</code>, because rocks will need the same test soon. Press <b>SHOW ANSWER</b> if this step feels big: reading it is a fine way to learn.',
      S6,
      (h) => {
        h.frames(1);
        if (h.peek('Array.isArray(stars)') !== true) return 'Make a list called stars: let stars; at the top, and stars = []; in init().';
        h.frames(300);
        if ((h.peek('stars.length') ?? 0) < 2) return 'After 5 seconds there should be a few stars falling. Push a new one every 40 frames.';
        if (h.blobs(YELLOW).length < 2) return 'There are stars in the list, but I only see one on the screen. Draw them all: for (const s of stars) circfill(s.x + 3, s.y + 3, 3, 12);';
        const before = h.peek('score');
        dropOnBasket(h, 'stars');
        if (!(h.peek('score') > before)) return 'I dropped a star into the basket, but the score didn\'t go up.';
        return true;
      },
      'Look at the <b>"One object per thing, one list per kind"</b> tip in TIPS AND TRICKS → Programming tips: it\'s the same loop.'),

    step('Watch out for rocks',
      'A game needs danger. Add a second list, <code>rocks</code>, and <code>let lives;</code> starting at 3. When the timer drops something, make it a rock one time in four: <code>if (rnd(1) < 0.25) rocks.push(...)</code>, otherwise a star. Rocks fall a bit faster (<code>r.y += 2</code>), and catching one does <code>lives -= 1</code>. Draw them as gray (color 2) squares, and show the lives in the corner.',
      S7,
      (h) => {
        h.frames(1);
        if (h.peek('lives') !== 3) return 'Make a variable called lives, and set it to 3 in init().';
        if (h.peek('Array.isArray(rocks)') !== true) return 'Make a list called rocks, like the stars list.';
        dropOnBasket(h, 'rocks');
        if (h.peek('lives') !== 2) return 'I dropped a rock into the basket, but lives didn\'t go down.';
        let seen = false;
        for (let i = 0; i < 2000 && !seen; i++) { h.frames(1); seen = h.count(GRAY) > 0; }
        if (!seen) return 'I waited a long time and never saw a gray (color 2) rock. Do rocks get pushed and drawn?';
        return true;
      },
      'Copy the whole stars loop, rename <code>stars</code> to <code>rocks</code> and <code>s</code> to <code>r</code>, then change what happens on a catch: <code>lives -= 1;</code> instead of <code>score += 1;</code>.'),

    step('Game over',
      'Right now lives go below zero and nothing happens. Add <code>let state;</code> with <code>state = "play";</code> in init. When lives run out, set <code>state = "over"</code>. At the top of <code>update()</code>: if the state is "over", only check <code>btnp("a")</code> to start again by calling <code>init()</code>, then <code>return</code> so nothing else moves. In <code>draw()</code>, show "GAME OVER" when the state is "over".',
      S8,
      (h) => {
        h.frames(1);
        if (h.peek('state') !== 'play') return 'Make a variable called state, and set it to "play" in init().';
        h.peek('lives = 1');
        dropOnBasket(h, 'rocks');
        if (h.peek('state') !== 'over') return 'I lost my last life, but state didn\'t become "over".';
        const px = h.peek('px');
        h.frames(20, ['left']);
        if (h.peek('px') !== px) return 'It\'s game over, but the basket still moves. Return from update() early when state is "over".';
        h.tap('a');
        if (h.peek('state') !== 'play' || h.peek('lives') !== 3 || h.peek('score') !== 0) return 'I pressed Z on the game over screen, but the game didn\'t start again. Call init() when btnp("a").';
        return true;
      },
      'In the rocks loop, after <code>lives -= 1;</code>: <code>if (lives <= 0) state = "over";</code>. First lines of update(): <code>if (state === "over") { if (btnp("a")) init(); return; }</code>'),

    step('Make some noise',
      'Games feel much better with sound. When a star is caught, play a bright note that slides up: <code>sound(0, "C6", 0.08, 0.4, { slide: 12 })</code>. When a rock hits, play a crunch on the noise channel: <code>sound(3, "C3", 0.25, 0.6, { decay: true })</code>. Try other notes and lengths until it sounds right to you!',
      S9,
      (h) => {
        h.frames(1);
        if (!h.uses('sound(') && !h.uses('sfx(') && !h.uses('play(')) return 'I can\'t find any sound yet. Add sound(...) where a star is caught and where a rock hits.';
        const calls = (h.cart.code.replace(/\/\/.*$/gm, '').match(/\b(sound|sfx|play)\s*\(/g) || []).length;
        if (calls < 2) return 'There\'s one sound. Give the other event (catching a star, or a rock hitting) a sound too.';
        return true;
      },
      'Put each <code>sound(...)</code> line right next to <code>score += 1;</code> and <code>lives -= 1;</code>.'),

    step('Beat your best',
      'Last step: a high score that\'s kept even when the game is closed. Add <code>let best;</code>, and in init load it: <code>best = load("best", 0);</code> (0 if there\'s nothing saved yet). When the game ends, <code>if (score > best)</code> then set <code>best = score</code> and keep it with <code>save("best", best)</code>. Show it at the top of the screen.',
      S10,
      (h) => {
        h.frames(1);
        if (h.peek('best') === undefined) return 'Make a variable called best, and load it in init(): best = load("best", 0);';
        h.peek('score = 7, lives = 1');
        dropOnBasket(h, 'rocks');
        if ((h.peek('best') ?? 0) < 7) return 'I scored 7 and lost, but best didn\'t become 7. When the game ends, check if (score > best).';
        h.reboot();
        h.frames(1);
        if ((h.peek('best') ?? 0) < 7) return 'best was 7, but after turning the game off and on it was forgotten. Use save("best", best), and load("best", 0) in init().';
        return true;
      },
      'Where the game ends: <code>if (score > best) { best = score; save("best", best); }</code>'),

    step('Make it feel good',
      'The game works. Now for <b>juice</b>: little effects that make every catch feel great. Next to the star\'s sound, throw out sparks with <code>burst(s.x + 3, s.y + 3, [12, 5], 12)</code>: 12 particles that start yellow (12) and fade to white (5). When a rock hits, rattle the screen with <code>shake(3)</code>, and add some gray dust: <code>burst(r.x + 3, r.y + 3, 2, 8)</code>. The particles move and disappear by themselves.',
      S11,
      (h) => {
        h.frames(1);
        const parts = () => h.rt.juice.parts.length;
        const before = parts();
        dropOnBasket(h, 'stars');
        if (!(parts() > before)) return 'I caught a star, but no sparks came out. Add burst(s.x + 3, s.y + 3, [12, 5], 12) where score goes up.';
        h.peek('lives = 3');
        dropOnBasket(h, 'rocks');
        if (!(h.rt.juice.shakeFrames > 0)) return 'Sparks work! Now a rock hit should shake the screen: add shake(3) where lives go down.';
        return true;
      },
      'Put <code>burst(...)</code> right after <code>score += 1;</code>, and <code>shake(3);</code> right after <code>lives -= 1;</code>. Learn more in BASICS → Animation and game feel.'),
  ],
  finish: 'You made a whole game: a player, things to catch, danger, a game over screen, sound, a saved high score and some juice. Put it in your cart to keep it, then make it yours. Ideas: make it speed up as the score grows, add a golden star worth 5, draw the basket as a sprite, or add music.',
};

export const BUILD_ALONG = [{
  id: 'build-stars',
  title: 'Build: Star Catcher',
  genre: 'Build along',
  level: '11 steps',
  summary: 'Make a whole game yourself, one checked step at a time: move, catch, dodge, game over, sound, a high score and juice.',
  doc: [
    ['h1', 'Build along: Star Catcher'],
    ['p', 'In this project you write a complete game yourself, in <b>11 small steps</b>. Each step explains one idea and what to add. Type it into the editor below, press <b>▶ RUN</b> to try it, then <b>✓ CHECK</b>. When a step passes, <b>NEXT STEP</b> opens the next one, and your code carries on from where you left it.'],
    ['tip', 'Stuck? <b>💡 HINT</b> gives a clue, and <b>SHOW ANSWER</b> fills in that step\'s code (you can always read it and carry on). Your code is kept, so you can stop and come back later.'],
    ['build', STAR_CATCHER],
  ],
}];

export { STAR_CATCHER };

/** The finished game (all steps done): FILE → New game offers it as the CATCH template. */
export const FINAL_CODE = S11;
