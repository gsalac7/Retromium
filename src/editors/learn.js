// =====================================================================
//  learn.js: the LEARN tab: tutorial lessons with their carts
// ---------------------------------------------------------------------
//  Lessons are plain data (see src/tutorials/). Each doc is a list of
//  [type, content] blocks that we turn into HTML here.
//
//  Two block types are interactive:
//    ['try', code]           an editable example with a ▶ RUN button
//    ['challenge', {...}]    a task with ✓ CHECK (see src/help/checker.js)
// =====================================================================

import { LESSONS, SECTIONS } from '../tutorials/index.js';
import { gradeChallenge } from '../help/checker.js';
import { MASTER_PALETTE } from '../console/specs.js';

const escape = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// ---------- progress: which challenges are solved, and the code typed for each ----------
const PROGRESS_KEY = 'retromium.progress';
const CODE_KEY = (id) => `retromium.challenge.${id}`;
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
const challengesOf = (lesson) => lesson.doc.filter(([t]) => t === 'challenge').map(([, c]) => c);

function codeArea(code) {
  const rows = Math.max(3, code.split('\n').length);
  return `<textarea class="try-code" spellcheck="false" rows="${rows}">${escape(code)}</textarea>`;
}

function renderBlock([type, content], index) {
  switch (type) {
    case 'h1': return `<h1>${content}</h1>`;
    case 'h2': return `<h2>${content}</h2>`;
    case 'p': return `<p>${content}</p>`;
    case 'tip': return `<div class="tip">${content}</div>`;
    case 'ul': return `<ul>${content.map((li) => `<li>${li}</li>`).join('')}</ul>`;
    case 'code': return `<pre><code>${escape(content)}</code></pre>`;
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
      return `<div class="try-block" data-block="${index}">${codeArea(content)}
        <div class="try-bar">
          <button class="pixel-btn small run" data-act="run" title="Run this example on the console (Ctrl/Cmd+Enter)">▶ RUN</button>
          <button class="pixel-btn small" data-act="reset" title="Put the example back the way it was">↺ RESET</button>
          <span class="try-note">editable example · your cart is not changed</span>
        </div></div>`;
    case 'challenge': {
      const c = content;
      const code = store.get(CODE_KEY(c.id)) ?? c.starter;
      return `<div class="challenge${loadProgress()[c.id] ? ' solved' : ''}" data-block="${index}">
        <div class="ch-head"><span>★ CHALLENGE: ${c.title.toUpperCase()}</span><span class="ch-badge">✓ SOLVED</span></div>
        <p>${c.task}</p>${codeArea(code)}
        <div class="try-bar">
          <button class="pixel-btn small run" data-act="run" title="Run your code on the console (Ctrl/Cmd+Enter)">▶ RUN</button>
          <button class="pixel-btn small check" data-act="check" title="Test your code to see if the challenge is solved">✓ CHECK</button>
          <button class="pixel-btn small" data-act="hint">💡 HINT</button>
          <button class="pixel-btn small" data-act="reset" title="Throw away your changes and start over">↺ RESET</button>
        </div>
        <div class="ch-hint" hidden>💡 ${c.hint}</div>
        <div class="ch-result" hidden></div></div>`;
    }
    default: return '';
  }
}

export class LearnPanel {
  /**
   * onLoad(lesson): insert a lesson's cart.
   * onTry(code, label): run some code on the console without touching the cart.
   * getCart(): the cart being edited (challenges borrow its sprites and sounds).
   */
  constructor({ list, article, onLoad, onTry = () => {}, getCart = () => null }) {
    this.list = list;
    this.article = article;
    this.onLoad = onLoad;
    this.onTry = onTry;
    this.getCart = getCart;
    this.current = LESSONS[0].id;

    for (const section of SECTIONS) {
      const h = document.createElement('div');
      h.className = 'lesson-section';
      h.textContent = section.title;
      list.append(h);
      section.lessons.forEach((lesson, i) => {
        const b = document.createElement('button');
        b.className = 'lesson-card' + (lesson.build ? '' : ' reading');
        b.dataset.id = lesson.id;
        const num = lesson.id === 'start' ? '★' : section.lessons[0].id === 'start' ? i : i + 1;
        b.innerHTML = `<span class="lesson-num">${num}</span>`
          + `<span class="lesson-title">${lesson.title}</span>`
          + `<span class="lesson-genre">${lesson.build ? `${lesson.genre} · ${lesson.level}` : 'Reading · no cart'}<span class="lesson-stars"></span></span>`
          + `<span class="lesson-summary">${lesson.summary}</span>`;
        b.addEventListener('click', () => this.show(lesson.id));
        list.append(b);
      });
    }
    this.refreshProgress();
  }

  /** Show ★ solved/total on each lesson card that has challenges. */
  refreshProgress() {
    const progress = loadProgress();
    for (const lesson of LESSONS) {
      const list = challengesOf(lesson);
      if (!list.length) continue;
      const done = list.filter((c) => progress[c.id]).length;
      const card = this.list.querySelector(`[data-id="${lesson.id}"]`);
      card.classList.toggle('done', done === list.length);
      card.querySelector('.lesson-stars').textContent = done === list.length ? ' · ✓ DONE' : ` · ★ ${done}/${list.length}`;
    }
  }

  show(id) {
    this.current = id;
    const lesson = LESSONS.find((l) => l.id === id);
    for (const b of this.list.children) b.classList.toggle('active', b.dataset.id === id);
    const i = LESSONS.indexOf(lesson), next = LESSONS[i + 1];
    this.article.innerHTML = `<div class="lesson-bar">
        <span>${lesson.genre.toUpperCase()} · ${lesson.level.toUpperCase()}</span>
        ${lesson.build ? `<button class="pixel-btn run" id="lesson-load">LOAD "${lesson.title.toUpperCase()}" CART</button>` : ''}
      </div>` + lesson.doc.map(renderBlock).join('')
      + (next ? `<div class="lesson-next"><button class="pixel-btn" id="lesson-next">NEXT: ${next.title.toUpperCase()} →</button></div>` : '');
    this.article.querySelector('#lesson-load')?.addEventListener('click', () => this.onLoad(lesson));
    this.article.querySelector('#lesson-next')?.addEventListener('click', () => this.show(next.id));
    for (const el of this.article.querySelectorAll('[data-block]')) this.wire(el, lesson.doc[+el.dataset.block]);
    this.article.scrollTop = 0;
  }

  // Hook up the buttons of a try block or a challenge.
  wire(el, [type, content]) {
    const area = el.querySelector('textarea');
    const challenge = type === 'challenge' ? content : null;
    const original = challenge ? challenge.starter : content;
    const fit = () => { area.rows = Math.max(3, area.value.split('\n').length); };
    const run = () => this.onTry(area.value, challenge ? `challenge "${challenge.title}"` : 'example');

    area.addEventListener('input', () => {
      fit();
      if (challenge) store.set(CODE_KEY(challenge.id), area.value);
    });
    area.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        e.stopPropagation(); // don't run the cart: run this
        run();
      } else if (e.key === 'Tab' && !e.shiftKey) {
        e.preventDefault();  // Tab indents instead of jumping to the next button
        area.setRangeText('  ', area.selectionStart, area.selectionEnd, 'end');
        area.dispatchEvent(new Event('input'));
      }
    });

    el.querySelector('[data-act="run"]').addEventListener('click', run);
    el.querySelector('[data-act="reset"]').addEventListener('click', () => {
      area.value = original;
      fit();
      if (challenge) store.remove(CODE_KEY(challenge.id));
    });
    if (!challenge) return;

    const result = el.querySelector('.ch-result');
    el.querySelector('[data-act="hint"]').addEventListener('click', () => { el.querySelector('.ch-hint').hidden ^= true; });
    el.querySelector('[data-act="check"]').addEventListener('click', () => {
      const cart = this.getCart();
      const r = gradeChallenge(challenge, area.value, cart);
      result.hidden = false;
      result.className = `ch-result ${r.pass ? 'pass' : 'fail'}`;
      result.textContent = (r.pass ? '✓ ' : '✗ ') + r.message;
      if (r.pass) {
        markSolved(challenge.id);
        el.classList.add('solved');
        this.refreshProgress();
      }
    });
  }

  render() {
    if (!this.article.innerHTML) this.show(this.current);
  }
}
