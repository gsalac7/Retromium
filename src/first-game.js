// A short first project. The guide uses the real editor, Run button and shelf.
import { emptyCart } from './cart.js';

const key = 'retromium.intro';
const starter = `// Move the square to collect the light.
let x = 12;
let score = 0;
const speed = 1;

function update() {
  if (btn("right")) x += speed;
  if (btn("left")) x -= speed;
  x = max(0, x);
  if (x >= 132) {
    score += 1;
    x = 12;
  }
}

function draw() {
  cls(1);
  print("SCORE " + score, 8, 8, 5);
  print("MOVE WITH {DPAD}", 42, 104, 5);
  line(8, 78, 152, 78, 2);
  rectfill(x, 68, 8, 8, 20);
  circfill(140, 72, 5, 12);
  circfill(140, 72, 2, 13);
}`;

export function firstGame({ editor, load, run, backup, fresh, store, edit }) {
  const box = document.querySelector('#first-game');
  let stage = 0;
  const done = () => {
    stage = 0;
    box.hidden = true;
    try { localStorage.setItem(key, 'seen'); } catch { /* private browser */ }
  };
  const steps = [
    ['Make your first game', 'Move a blue square to collect a golden light. Then change its speed. Start with a new copy in My Games.', 'Start guide'],
    ['Play your game', 'Hold → or the right arrow on the handheld to reach the light. After you play, return to Code with Edit on a phone.', '▶ Run game'],
    ['Change the speed', 'Select the speed, type 3 in place of 1 and press Run. Try reaching the light again.', 'Select speed'],
    ['Keep your game', 'Download your game as one file. Use File → Open backup to bring this version back later.', 'Download backup'],
  ];
  function show(i) {
    stage = i;
    box.hidden = false;
    box.querySelector('small').textContent = i ? `Step ${i} of 3` : 'Quick start';
    box.querySelector('strong').textContent = steps[i][0];
    box.querySelector('p').textContent = steps[i][1];
    box.querySelector('button').textContent = steps[i][2];
    box.querySelector('[data-skip]').textContent = i === 3 ? 'Finish' : 'Skip';
  }
  box.querySelector('[data-skip]').onclick = done;
  box.querySelector('button').onclick = async () => {
    if (stage === 0) {
      done();
      const game = emptyCart('Catch the light');
      game.code = starter;
      if (await load(game, { keep: true })) show(1);
    } else if (stage === 1) run();
    else if (stage === 2) {
      edit();
      if (editor.files.active) editor.files.open(0);
      const code = editor.view.state.doc.toString();
      const match = /const speed\s*=\s*(\d+\.?\d*)/.exec(code);
      if (!match) { box.querySelector('p').textContent = 'Add const speed = 3; near the top and press Run.'; return; }
      const head = match.index + match[0].length;
      editor.guide.select({ anchor: head - match[1].length, head });
    } else { backup(); done(); }
  };
  store.on(kind => { if (kind === 'load' || (kind === 'code' && !stage && !box.hidden)) done(); });
  if (fresh && !location.hash && !localStorage.getItem(key)) show(0);
  return {
    start() { edit(); show(0); },
    played() {
      if (stage === 1) show(2);
      else if (stage === 2 && /const speed\s*=\s*3\b/.test(store.cart.code)) show(3);
    },
  };
}
