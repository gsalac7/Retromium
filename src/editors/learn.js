// =====================================================================
//  learn.js: the LEARN tab: tutorial lessons with their carts
// ---------------------------------------------------------------------
//  Lessons are plain data (see src/tutorials/). Each doc is a list of
//  [type, content] blocks that we turn into HTML here.
//
//  Two block types are interactive:
//    ['try', code]           an editable example with a ▶ RUN button
//    ['challenge', {...}]    a task with ✓ CHECK (see src/help/checker.js)
//    ['build', project]      a build-along: a whole game in checked steps,
//                            the code carrying over from step to step
// =====================================================================

import { LESSONS, SECTIONS } from '../tutorials/index.js';
import { gradeChallenge } from '../help/checker.js';
import { MASTER_PALETTE } from '../console/specs.js';
import { codeBox } from './code-editor.js';

const escape = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// ---------- progress: which challenges are solved, and the code typed for each ----------
const PROGRESS_KEY = 'retromium.progress';
const CODE_KEY = (id) => `retromium.challenge.${id}`;
const BUILD_KEY = (id, what) => `retromium.build.${id}.${what}`; // a build-along's code, step and progress
const store = {
  get(k) { try { return globalThis.localStorage?.getItem(k) ?? null; } catch { return null; } },
  set(k, v) { try { globalThis.localStorage?.setItem(k, v); } catch { /* private mode: progress isn't kept */ } },
  remove(k) { try { globalThis.localStorage?.removeItem(k); } catch { /* ignore */ } },
};
export function loadProgress() {
  try { return JSON.parse(store.get(PROGRESS_KEY) || '{}'); } catch { return {}; }
}
function markSolved(id) {
  const p = loadProgress();
  p[id] = true;
  store.set(PROGRESS_KEY, JSON.stringify(p));
}
function codeArea(code) {
  const rows = Math.max(3, code.split('\n').length);
  return `<textarea class="try-code" spellcheck="false" rows="${rows}">${escape(code)}</textarea>`;
}

function renderBlock([type, content], index) {
  switch (type) {
    case 'h1': return `<h1>${content}</h1>`;
    case 'h2': return `<h2 id="sec-${index}">${content}</h2>`;
    case 'p': return `<p>${content}</p>`;
    case 'tip': return `<div class="tip">${content}</div>`;
    case 'ul': return `<ul>${content.map((li) => `<li>${li}</li>`).join('')}</ul>`;
    case 'code': return `<pre class="code-read"><code>${escape(content)}</code></pre>`;
    case 'table': {
      const [head, ...rows] = content;
      return `<table><thead><tr>${head.map((h) => `<th>${h}</th>`).join('')}</tr></thead>`
        + `<tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
    }
    case 'pixels': {
      // little pictures drawn from digits, e.g. { items: [{ rows: ['0110', ...], pal: [null, 1, 8, 9], caption }] }
      // pal maps each digit to a master color number; null is see-through (shown as a checkerboard).
      const scale = content.scale ?? 10;
      return `<div class="pixel-figs">${content.items.map((it) => {
        const w = it.rows[0].length, h = it.rows.length;
        const cells = it.rows.map((row) => [...row].map((d) => {
          const c = it.pal[+d];
          return `<i${c == null ? ' class="clear"' : ` style="background:${MASTER_PALETTE[c]}"`}></i>`;
        }).join('')).join('');
        const bg = it.bg != null ? ` style="--fig-bg:${MASTER_PALETTE[it.bg]}"` : '';
        return `<figure${bg}><div class="pixel-fig" style="grid-template-columns:repeat(${w},${scale}px);grid-auto-rows:${scale}px;width:${w * scale}px;height:${h * scale}px">${cells}</div>`
          + (it.caption ? `<figcaption>${it.caption}</figcaption>` : '') + '</figure>';
      }).join('')}</div>`;
    }
    case 'try':
      return `<div class="try-block" data-block="${index}">
        <div class="example-label">Example <span>Safe to edit · separate from your game</span></div>
        ${codeArea(content)}
        <div class="try-bar">
          <button class="pixel-btn small run" data-act="run" title="Run this example on the console (Ctrl/Cmd+Enter)">▶ Run</button>
          <button class="pixel-btn small" data-act="reset" title="Put the example back the way it was">Reset</button>

        </div></div>`;
    case 'challenge': {
      const c = content;
      const code = store.get(CODE_KEY(c.id)) ?? c.starter;
      return `<div class="challenge${loadProgress()[c.id] ? ' solved' : ''}" data-block="${index}">
        <div class="ch-head"><span>${c.title}</span><span class="ch-badge">✓ Completed</span></div>
        <p>${c.task}</p>
        <p class="task-guide">Edit the code below. Run it to see what happens, then choose <b>Check my code</b>.</p>${codeArea(code)}
        <div class="try-bar">
          <button class="pixel-btn small run" data-act="run" title="Run your code on the console (Ctrl/Cmd+Enter)">▶ Run</button>
          <button class="pixel-btn small check" data-act="check" title="Test your code to see if the challenge is solved">Check my code</button>
          <button class="pixel-btn small" data-act="hint">Hint</button>
          <button class="pixel-btn small" data-act="reset" title="Throw away your changes and start over">Reset</button>
        </div>
        <div class="ch-hint" hidden>${c.hint}
          <details><summary>Show the lines to change</summary><pre><code>${escape(c.solution)}</code></pre></details>
        </div>
        <div class="ch-result" role="status" hidden></div></div>`;
    }
    case 'build':
      return `<div class="build" data-block="${index}">
        <div class="build-steps"></div>
        <div class="build-card"><div class="ch-head"><span class="build-title"></span><span class="ch-badge">✓ PASSED</span></div><p class="build-text"></p></div>
        <div class="build-code-label">Your game <span>· saved as you type</span></div>
        ${codeArea('')}
        <div class="try-bar">
          <button class="pixel-btn small run" data-act="run" title="Run your game on the console (Ctrl/Cmd+Enter)">▶ Run</button>
          <button class="pixel-btn small check" data-act="check" title="Test this step">Check my code</button>
          <button class="pixel-btn small" data-act="hint">Hint</button>
          <button class="pixel-btn small" data-act="answer" title="Replace your code with this step's finished code">Show answer</button>
          <button class="pixel-btn small danger" data-act="restart" title="Start the whole project again from step 1">Start over</button>
        </div>
        <div class="ch-hint" hidden></div>
        <div class="ch-result" role="status" hidden></div>
        <div class="build-next"></div></div>`;
    default: return '';
  }
}

export class LearnPanel {
  /**
   * onLoad(lesson): insert a lesson's cart.
   * onTry(code, label): run some code on the console without touching the cart.
   * getCart(): the cart being edited (challenges borrow its sprites and sounds).
   */
  constructor({ list, article, onLoad, onTry = () => {}, getCart = () => null, onSolved = () => {}, onAward = () => {}, onKeepCode = () => {} }) {
    this.list = list;
    this.article = article;
    this.onLoad = onLoad;
    this.onTry = onTry;
    this.getCart = getCart;
    this.onSolved = onSolved;
    this.onAward = onAward;
    this.onKeepCode = onKeepCode;
    const last = store.get('retromium.learn.current');
    this.current = LESSONS.find(l => l.id === last)?.id ?? LESSONS[0].id;
    this.boxes = [];
    this.panel = list.parentElement;
    list.innerHTML = `<div class="course-head">
      <div><strong>Your lessons</strong><span role="status"></span></div>
      <progress max="${LESSONS.length}" value="0" aria-label="Lessons completed"></progress>
    </div>`;
    for (const section of SECTIONS) {
      const group = document.createElement('section');
      group.innerHTML = `<h2>${section.title}</h2>`;
      for (const lesson of section.lessons) {
        const button = document.createElement('button');
        button.className = 'course-item';
        button.dataset.id = lesson.id;
        button.innerHTML = `<span class="course-number"></span><span>${lesson.title}</span>`;
        button.onclick = () => this.show(lesson.id);
        group.append(button);
      }
      list.append(group);
    }
    this.refreshProgress();
  }

  refreshProgress() {
    const progress = loadProgress();
    let completed = 0;
    for (const [index, lesson] of LESSONS.entries()) {
      const task = lesson.doc.find(([type]) => type === 'challenge' || type === 'build')?.[1];
      const done = task?.steps ? Number(store.get(BUILD_KEY(task.id, 'passed'))) >= task.steps.length
        : !!progress[task?.id ?? lesson.id];
      const button = this.list.querySelector(`[data-id="${lesson.id}"]`);
      button.classList.toggle('done', done);
      button.setAttribute('aria-current', lesson.id === this.current ? 'step' : 'false');
      button.setAttribute('aria-label', `Lesson ${index + 1}, ${lesson.title}${done ? ', completed' : ''}`);
      button.firstElementChild.textContent = done ? '✓' : index + 1;
      if (done) completed++;
    }
    this.list.querySelector('progress').value = completed;
    this.list.querySelector('[role=status]').textContent = `${completed} of ${LESSONS.length} done`;
  }

  show(id) {
    const lesson = LESSONS.find(l => l.id === id);
    const index = LESSONS.indexOf(lesson);
    const next = LESSONS[index + 1];
    const practice = lesson.doc.some(([type]) => type === 'challenge');
    this.clearRun();
    this.current = id;
    store.set('retromium.learn.current', id);
    this.panel.classList.remove('browsing');
    for (const box of this.boxes) box.destroy();
    this.boxes = [];
    this.refreshProgress();
    this.list.querySelector('[aria-current=step]').scrollIntoView({ block: 'nearest' });
    const article = this.article;
    let content;
    if (practice) {
      // Keep all three pages mounted so switching between the explanation
      // and the exercise preserves the cursor, edits and undo history.
      const pages = [[], [], []];
      let page = 0;
      lesson.doc.forEach(([type], i) => {
        if (type === 'h1') return;
        if (type === 'h2') {
          if (lesson.doc[i + 1]?.[0] === 'challenge') { page = 2; return; }
          page = 1;
        }
        pages[page].push(renderBlock(lesson.doc[i], i));
      });
      content = `<nav class="lesson-stages" aria-label="Lesson steps">
        ${['Try it', 'How it works', 'Your turn'].map((title, n) =>
          `<button data-stage="${n}"><span>${n + 1}</span>${title}</button>`).join('')}
        </nav>` + pages.map((blocks, n) => `<section class="lesson-page" hidden>${blocks.join('')}</section>`).join('');
    } else {
      content = lesson.doc.slice(1).map((block, i) => renderBlock(block, i + 1)).join('');
    }
    article.innerHTML = `<div class="course-bar">
        <button class="course-browse" aria-controls="lesson-list">☰ Lessons</button>
        <span>Lesson ${index + 1} of ${LESSONS.length}</span>
        <div class="course-arrows">
          <button id="lesson-prev" aria-label="Previous lesson" ${index ? '' : 'disabled'}>←</button>
          <button id="lesson-next-top" aria-label="Next lesson" ${next ? '' : 'disabled'}>→</button>
        </div>
      </div>
      <div class="lesson-body">
        <h1 tabindex="-1">${lesson.doc[0][1]}</h1>
        ${lesson.build ? '<button class="pixel-btn run" id="lesson-load">Load Coin Hop</button>' : ''}
        ${content}
        <footer class="course-footer"></footer>
      </div>`;
    const q = selector => article.querySelector(selector);
    q('.course-browse').onclick = () => {
      this.panel.classList.add('browsing');
      this.list.querySelector('[aria-current=step]').focus();
    };
    q('#lesson-prev').onclick = () => this.show(LESSONS[index - 1].id);
    q('#lesson-next-top').onclick = () => this.show(next.id);
    if (lesson.build) q('#lesson-load').onclick = () => this.onLoad(lesson);
    for (const el of article.querySelectorAll('[data-block]')) this.wire(el, lesson.doc[+el.dataset.block]);
    const footer = q('.course-footer');
    if (practice) {
      const key = `retromium.learn.stage.${id}`;
      const stages = [...article.querySelectorAll('[data-stage]')];
      const pages = [...article.querySelectorAll('.lesson-page')];
      const go = n => {
        store.set(key, n);
        stages.forEach((b, i) => {
          b.setAttribute('aria-current', n === i ? 'step' : 'false');
          pages[i].hidden = n !== i;
        });
        footer.innerHTML = `${n ? '<button class="back-step">← Back</button>' : ''}
          <button class="forward-step">${n === 0 ? 'How it works' : n === 1 ? 'Try the challenge' : 'Next · ' + next.title} →</button>`;
        if (n) q('.back-step').onclick = () => go(n - 1);
        q('.forward-step').onclick = () => n < 2 ? go(n + 1) : this.show(next.id);
        article.scrollTop = 0;
      };
      stages.forEach((b, i) => { b.onclick = () => go(i); });
      const saved = Number(store.get(key));
      go(stages[saved] ? saved : 0);
    } else if (lesson.build) {
      footer.innerHTML = '<button class="forward-step">Finish and build Star Catcher →</button>';
      q('.forward-step').onclick = () => { markSolved(id); this.show(next.id); };
    } else footer.remove();
    article.scrollTop = 0;
    if (!this.panel.hidden) q('h1').focus({ preventScroll: true });
  }

  // Echo console errors next to the example, including errors after the
  // first frame. An old run must never write into another lesson's editor.
  runExample(el, code, label) {
    this.clearRun();
    this.output = el.querySelector('.lesson-output');
    this.output.classList.remove('error');
    this.output.textContent = 'Running on the handheld. Run again after each edit.';
    this.output.hidden = false;
    this.onTry(code, label);
  }

  clearRun() {
    if (this.output) this.output.hidden = true;
    this.output = null;
  }

  showError(message, line, hint) {
    if (!this.output) return;
    this.output.classList.add('error');
    this.output.textContent = [line ? `Line ${line} · ${message}` : message, hint].filter(Boolean).join(' ');
    this.output.hidden = false;
    this.output.scrollIntoView({ block: 'nearest' });
  }

  // Hook up the buttons of a try block or a challenge.
  wire(el, [type, content]) {
    const output = document.createElement('div');
    output.className = 'lesson-output';
    output.setAttribute('role', 'status');
    output.hidden = true;
    el.querySelector('.try-bar').after(output);
    if (type === 'build') { this.wireBuild(el, content); return; }
    const challenge = type === 'challenge' ? content : null;
    const original = challenge ? challenge.starter : content;
    const run = () => this.runExample(el, area.value, challenge ? `challenge "${challenge.title}"` : 'example');
    // a colored code box, like the CODE tab (Ctrl+Enter runs this example, not your cart)
    const area = codeBox(el.querySelector('textarea'), { onRun: run });

    this.boxes.push(area);
    const key = challenge ? CODE_KEY(challenge.id) : `retromium.example.${this.current}`;
    if (!challenge) area.value = store.get(key) ?? original;
    const reset = el.querySelector('[data-act=reset]');
    const edited = () => {
      reset.disabled = area.value === original;
      if (challenge) el.querySelector('.ch-result').hidden = true;
      output.hidden = true;
    };
    edited();
    area.onInput(() => {
      store.set(key, area.value);
      edited();
    });
    el.querySelector('[data-act=run]').textContent = challenge ? '▶ Run' : '▶ Run example';
    el.querySelector('[data-act=run]').onclick = run;
    reset.onclick = () => {
      if (!confirm('Restore the starting code? Your edits in this box will be lost.')) return;
      area.value = original;
      store.remove(key);
      edited();
    };
    if (!challenge) return;

    const result = el.querySelector('.ch-result');
    const hint = el.querySelector('.ch-hint');
    const toggle = el.querySelector('[data-act=hint]');
    toggle.setAttribute('aria-expanded', 'false');
    toggle.onclick = () => {
      hint.hidden = !hint.hidden;
      toggle.setAttribute('aria-expanded', !hint.hidden);
      toggle.textContent = hint.hidden ? 'Hint' : 'Hide hint';
      if (!hint.hidden) hint.scrollIntoView({ block: 'nearest' });
    };
    el.querySelector('[data-act="check"]').addEventListener('click', () => {
      const cart = this.getCart();
      const r = gradeChallenge(challenge, area.value, cart);
      result.hidden = false;
      result.className = `ch-result ${r.pass ? 'pass' : 'fail'}`;
      result.textContent = r.pass ? '✓ You did it! Continue to the next lesson when you’re ready.' : r.message;
      result.scrollIntoView({ block: 'nearest' });
      if (r.pass) {
        markSolved(challenge.id);
        el.classList.add('solved');
        this.refreshProgress();
        this.onSolved(challenge.id);
      }
    });
  }

  // A build-along: one editor whose code carries over, and a checked task per step.
  wireBuild(el, project) {
    const N = project.steps.length;
    const get = (what, fallback) => store.get(BUILD_KEY(project.id, what)) ?? fallback;
    const set = (what, v) => store.set(BUILD_KEY(project.id, what), String(v));
    let cur = Math.min(N - 1, +get('step', 0));        // the step on screen
    let passed = +get('passed', 0);                     // how many steps are done
    const area = codeBox(el.querySelector('textarea'), { onRun: () => this.runExample(el, area.value, `${project.title} (step ${cur + 1})`) });
    this.boxes.push(area);
    area.value = get('code', project.start);
    const q = (sel) => el.querySelector(sel);
    const result = q('.ch-result'), hint = q('.ch-hint');

    const draw = () => {
      this.refreshProgress();
      const st = project.steps[cur];
      q('.build-steps').innerHTML = project.steps.map((s, i) => {
        const cls = i < passed ? 'done' : '';
        const open = i <= passed;
        return `<button class="build-dot ${cls}${i === cur ? ' cur' : ''}" data-step="${i}" aria-current="${i === cur ? 'step' : 'false'}" aria-label="Step ${i + 1}, ${escape(s.title)}" ${open ? '' : 'disabled'} title="Step ${i + 1}: ${s.title}">${i < passed ? '✓' : i + 1}</button>`;
      }).join('') + `<span class="build-count">${passed}/${N} done</span>`;
      q('.build-title').textContent = `Step ${cur + 1} of ${N} · ${st.title}`;
      q('.build-text').innerHTML = st.text;
      el.classList.toggle('solved', cur < passed);
      hint.hidden = true;
      hint.innerHTML = `💡 ${st.hint}`;
      const next = q('.build-next');
      if (cur < passed && cur < N - 1) {
        next.innerHTML = `<button class="pixel-btn run" data-act="next">Next step · ${project.steps[cur + 1].title} →</button>`;
      } else if (passed === N && cur === N - 1) {
        next.innerHTML = `<div class="build-finish"><b>🎉 YOU BUILT ${project.title.toUpperCase()}!</b><p>${project.finish}</p>`
          + '<button class="pixel-btn run" data-act="keep">Save to My Games</button></div>';
      } else next.innerHTML = '';
    };

    area.onInput(() => {
      set('code', area.value);
      result.hidden = true;
      el.querySelector('.lesson-output').hidden = true;
    });
    el.addEventListener('click', async (e) => {
      const dot = e.target.closest('[data-step]');
      if (dot) { cur = +dot.dataset.step; set('step', cur); result.hidden = true; draw(); return; }
      const act = e.target.closest('[data-act]')?.dataset.act;
      if (act && act !== 'run') el.querySelector('.lesson-output').hidden = true;
      if (act === 'run') this.runExample(el, area.value, `${project.title} (step ${cur + 1})`);
      if (act === 'hint') {
        hint.hidden = !hint.hidden;
        if (!hint.hidden) hint.scrollIntoView({ block: 'nearest' });
      }
      if (act === 'answer') {
        if (!globalThis.confirm?.('Replace your code with the finished code for this step? (Your version will be gone.)')) return;
        area.value = project.steps[cur].code;
        set('code', area.value);
        result.hidden = true;
      }
      if (act === 'restart') {
        if (!globalThis.confirm?.('Start the whole project again from step 1? Your code will be cleared.')) return;
        cur = 0; passed = 0;
        area.value = project.start;
        set('code', area.value); set('step', 0); set('passed', 0);
        result.hidden = true;
        draw();
      }
      if (act === 'check') {
        const r = gradeChallenge(project.steps[cur], area.value, this.getCart());
        result.hidden = false;
        result.className = `ch-result ${r.pass ? 'pass' : 'fail'}`;
        result.textContent = (r.pass ? '✓ ' : '✗ ') + (r.pass ? (cur === N - 1 ? 'Done! The game is finished.' : 'Step done! On to the next one.') : r.message);
        if (r.pass && cur >= passed) {
          passed = cur + 1;
          set('passed', passed);
          if (passed === N) this.onAward('build-along');
        }
        draw();
        (r.pass ? q('.build-next') : result).scrollIntoView({ block: 'nearest' });
      }
      if (act === 'next') { cur += 1; set('step', cur); result.hidden = true; draw(); el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
      if (act === 'keep') this.onKeepCode(area.value, project.title);
    });
    draw();
  }

  render() {
    if (!this.article.innerHTML) this.show(this.current);
  }
}
