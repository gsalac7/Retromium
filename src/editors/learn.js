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

const escape = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// ---------- progress: which challenges are solved, and the code typed for each ----------
const PROGRESS_KEY = 'retromium.progress';
const CODE_KEY = (id) => `retromium.challenge.${id}`;
const OPEN_KEY = 'retromium.learn.open'; // which sidebar sections are unfolded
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
const challengesOf = (lesson) => lesson.doc.filter(([t]) => t === 'challenge').map(([, c]) => c);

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
    case 'build':
      return `<div class="build" data-block="${index}">
        <div class="build-steps"></div>
        <div class="build-card"><div class="ch-head"><span class="build-title"></span><span class="ch-badge">✓ PASSED</span></div><p class="build-text"></p></div>
        <div class="build-code-label">YOUR GAME <span>· everything you've written so far</span></div>
        ${codeArea('')}
        <div class="try-bar">
          <button class="pixel-btn small run" data-act="run" title="Run your game on the console (Ctrl/Cmd+Enter)">▶ RUN</button>
          <button class="pixel-btn small check" data-act="check" title="Test this step">✓ CHECK</button>
          <button class="pixel-btn small" data-act="hint">💡 HINT</button>
          <button class="pixel-btn small" data-act="answer" title="Replace your code with this step's finished code">SHOW ANSWER</button>
          <button class="pixel-btn small danger" data-act="restart" title="Start the whole project again from step 1">START OVER</button>
        </div>
        <div class="ch-hint" hidden></div>
        <div class="ch-result" hidden></div>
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
    this.current = LESSONS[0].id;

    // search box: finds lessons by title, summary or anything written inside them
    const search = document.createElement('div');
    search.className = 'lesson-search';
    search.innerHTML = '<input type="search" placeholder="Search lessons… (e.g. jump, sprite, melody)" aria-label="Search lessons"><span class="lesson-search-count"></span>';
    list.append(search);
    this.searchInput = search.querySelector('input');
    this.searchCount = search.querySelector('.lesson-search-count');
    this.searchInput.addEventListener('input', () => this.filter(this.searchInput.value));

    // sections fold open and shut; which ones are open is remembered
    this.open = new Set(JSON.parse(store.get(OPEN_KEY) || 'null') ?? [SECTIONS[0].title]);
    this.groups = [];
    for (const section of SECTIONS) {
      const h = document.createElement('button');
      h.className = 'lesson-section';
      h.setAttribute('aria-expanded', 'false');
      h.innerHTML = `<span class="fold">▸</span><span class="name">${section.title}</span><span class="count">${section.lessons.length}</span>`;
      const group = document.createElement('div');
      group.className = 'lesson-group';
      h.addEventListener('click', () => this.toggleSection(section.title));
      list.append(h, group);
      this.groups.push({ section, head: h, group });
      section.lessons.forEach((lesson, i) => {
        const b = document.createElement('button');
        b.className = 'lesson-card' + (lesson.build ? '' : ' reading');
        b.dataset.id = lesson.id;
        const num = lesson.id === 'start' ? '★' : section.lessons[0].id === 'start' ? i : i + 1;
        b.innerHTML = `<span class="lesson-num">${num}</span>`
          + `<span class="lesson-title">${lesson.title}</span>`
          + `<span class="lesson-genre">${lesson.build || lesson.genre !== 'Basics' && lesson.genre !== 'Tips' && lesson.genre !== 'Art & sound' ? `${lesson.genre} · ${lesson.level}` : 'Reading · no cart'}<span class="lesson-stars"></span></span>`
          + `<span class="lesson-summary">${lesson.summary}</span>`;
        b.addEventListener('click', () => this.show(lesson.id));
        group.append(b);
      });
      // plain text of the whole lesson, for searching
      section.lessons.forEach((l) => { l.searchText ??= [l.title, l.summary, l.genre, ...l.doc.map(([, c]) => JSON.stringify(c))].join(' ').replace(/<[^>]+>/g, ' ').toLowerCase(); });
    }
    this.syncSections();
    this.refreshProgress();
  }

  sectionOf(id) { return SECTIONS.find((s) => s.lessons.some((l) => l.id === id)); }

  toggleSection(title, force) {
    const open = force ?? !this.open.has(title);
    if (open) this.open.add(title); else this.open.delete(title);
    store.set(OPEN_KEY, JSON.stringify([...this.open]));
    this.syncSections();
  }

  syncSections() {
    const searching = !!this.searchInput.value.trim();
    for (const { section, head, group } of this.groups) {
      const open = searching || this.open.has(section.title);
      head.setAttribute('aria-expanded', open);
      head.querySelector('.fold').textContent = open ? '▾' : '▸';
      group.hidden = !open;
    }
  }

  /** Show only lessons that mention every word typed in the search box. */
  filter(text) {
    const words = text.toLowerCase().split(/\s+/).filter(Boolean);
    let found = 0;
    for (const { section, head, group } of this.groups) {
      let shown = 0;
      for (const card of group.children) {
        const lesson = section.lessons.find((l) => l.id === card.dataset.id);
        const hit = words.every((w) => lesson.searchText.includes(w));
        card.hidden = !hit;
        shown += hit;
      }
      head.hidden = words.length > 0 && shown === 0;
      head.querySelector('.count').textContent = words.length ? `${shown}/${section.lessons.length}` : section.lessons.length;
      found += shown;
    }
    this.searchCount.textContent = words.length ? (found ? `${found} found` : 'nothing found: try another word') : '';
    this.syncSections();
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
    const section = this.sectionOf(id);
    if (!this.searchInput.value.trim()) this.toggleSection(section.title, true); // open its section in the list
    for (const b of this.list.querySelectorAll('.lesson-card')) b.classList.toggle('active', b.dataset.id === id);
    this.list.querySelector(`.lesson-card[data-id="${id}"]`)?.scrollIntoView({ block: 'nearest' });
    const i = LESSONS.indexOf(lesson), prev = LESSONS[i - 1], next = LESSONS[i + 1];
    const pos = section.lessons.indexOf(lesson) + 1;
    // "on this page": a jump list built from the lesson's h2 headings
    const toc = lesson.doc.map(([t, c], k) => (t === 'h2' ? `<a href="#sec-${k}" data-jump="sec-${k}">${c}</a>` : '')).filter(Boolean);
    this.article.innerHTML = `<div class="lesson-bar">
        <span class="crumbs">${section.title} › ${pos} of ${section.lessons.length} · ${lesson.genre.toUpperCase()} · ${lesson.level.toUpperCase()}</span>
        <span class="bar-btns">
          ${prev ? '<button class="pixel-btn small" id="lesson-prev" title="Previous lesson">← PREV</button>' : ''}
          ${next ? '<button class="pixel-btn small" id="lesson-next-top" title="Next lesson">NEXT →</button>' : ''}
          ${lesson.build ? `<button class="pixel-btn run" id="lesson-load">LOAD "${lesson.title.toUpperCase()}" CART</button>` : ''}
        </span>
      </div>`
      + lesson.doc.map((b, k) => renderBlock(b, k)
        // the jump list goes right under the lesson's title
        + (k === 0 && toc.length > 2 ? `<nav class="lesson-toc"><span>ON THIS PAGE</span>${toc.join('')}</nav>` : '')).join('')
      + `<div class="lesson-next">${prev ? `<button class="pixel-btn" id="lesson-prev-end">← ${prev.title.toUpperCase()}</button>` : '<span></span>'}`
      + `<button class="pixel-btn small" id="lesson-top">↑ TOP</button>`
      + `${next ? `<button class="pixel-btn" id="lesson-next">NEXT: ${next.title.toUpperCase()} →</button>` : '<span></span>'}</div>`;
    const on = (sel, fn) => this.article.querySelector(sel)?.addEventListener('click', fn);
    on('#lesson-prev', () => this.show(prev.id));
    on('#lesson-prev-end', () => this.show(prev.id));
    on('#lesson-next-top', () => this.show(next.id));
    on('#lesson-top', () => { this.article.scrollTop = 0; });
    for (const a of this.article.querySelectorAll('[data-jump]')) {
      a.addEventListener('click', (e) => {
        e.preventDefault();
        this.article.querySelector('#' + a.dataset.jump)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }
    this.article.querySelector('#lesson-load')?.addEventListener('click', () => this.onLoad(lesson));
    this.article.querySelector('#lesson-next')?.addEventListener('click', () => this.show(next.id));
    for (const el of this.article.querySelectorAll('[data-block]')) this.wire(el, lesson.doc[+el.dataset.block]);
    this.article.scrollTop = 0;
  }

  // Hook up the buttons of a try block or a challenge.
  wire(el, [type, content]) {
    if (type === 'build') { this.wireBuild(el, content); return; }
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
        this.onSolved(challenge.id);
      }
    });
  }

  // A build-along: one editor whose code carries over, and a checked task per step.
  wireBuild(el, project) {
    const N = project.steps.length;
    const area = el.querySelector('textarea');
    const get = (what, fallback) => store.get(BUILD_KEY(project.id, what)) ?? fallback;
    const set = (what, v) => store.set(BUILD_KEY(project.id, what), String(v));
    let cur = Math.min(N - 1, +get('step', 0));        // the step on screen
    let passed = +get('passed', 0);                     // how many steps are done
    area.value = get('code', project.start);
    const fit = () => { area.rows = Math.max(8, area.value.split('\n').length); };
    const q = (sel) => el.querySelector(sel);
    const result = q('.ch-result'), hint = q('.ch-hint');

    const draw = () => {
      const st = project.steps[cur];
      q('.build-steps').innerHTML = project.steps.map((s, i) => {
        const cls = i < passed ? 'done' : i === cur ? 'cur' : '';
        const open = i <= passed;
        return `<button class="build-dot ${cls}${i === cur ? ' cur' : ''}" data-step="${i}" ${open ? '' : 'disabled'} title="Step ${i + 1}: ${s.title}">${i < passed ? '✓' : i + 1}</button>`;
      }).join('') + `<span class="build-count">${passed}/${N} done</span>`;
      q('.build-title').textContent = `STEP ${cur + 1} OF ${N}: ${st.title.toUpperCase()}`;
      q('.build-text').innerHTML = st.text;
      el.classList.toggle('solved', cur < passed);
      hint.hidden = true;
      hint.innerHTML = `💡 ${st.hint}`;
      const next = q('.build-next');
      if (cur < passed && cur < N - 1) {
        next.innerHTML = `<button class="pixel-btn run" data-act="next">NEXT STEP: ${project.steps[cur + 1].title.toUpperCase()} →</button>`;
      } else if (passed === N && cur === N - 1) {
        next.innerHTML = `<div class="build-finish"><b>🎉 YOU BUILT ${project.title.toUpperCase()}!</b><p>${project.finish}</p>`
          + '<button class="pixel-btn run" data-act="keep">PUT IT IN A NEW CART</button></div>';
      } else next.innerHTML = '';
      fit();
    };

    area.addEventListener('input', () => { fit(); set('code', area.value); });
    area.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); this.onTry(area.value, `${project.title} (step ${cur + 1})`); }
      else if (e.key === 'Tab' && !e.shiftKey) { e.preventDefault(); area.setRangeText('  ', area.selectionStart, area.selectionEnd, 'end'); area.dispatchEvent(new Event('input')); }
    });
    el.addEventListener('click', async (e) => {
      const dot = e.target.closest('[data-step]');
      if (dot) { cur = +dot.dataset.step; set('step', cur); result.hidden = true; draw(); return; }
      const act = e.target.closest('[data-act]')?.dataset.act;
      if (act === 'run') this.onTry(area.value, `${project.title} (step ${cur + 1})`);
      if (act === 'hint') hint.hidden = !hint.hidden;
      if (act === 'answer') {
        if (!globalThis.confirm?.('Replace your code with the finished code for this step? (Your version will be gone.)')) return;
        area.value = project.steps[cur].code;
        set('code', area.value);
        result.hidden = true;
        fit();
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
