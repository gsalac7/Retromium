// =====================================================================
//  learn.js: the LEARN tab: tutorial lessons with their carts
// ---------------------------------------------------------------------
//  Lessons are plain data (see src/tutorials/). Each doc is a list of
//  [type, content] blocks that we turn into HTML here.
// =====================================================================

import { LESSONS, SECTIONS } from '../tutorials/index.js';

const escape = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function renderBlock([type, content]) {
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
    default: return '';
  }
}

export class LearnPanel {
  constructor({ list, article, onLoad }) {
    this.list = list;
    this.article = article;
    this.onLoad = onLoad;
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
          + `<span class="lesson-genre">${lesson.build ? `${lesson.genre} · ${lesson.level}` : 'Reading · no cart'}</span>`
          + `<span class="lesson-summary">${lesson.summary}</span>`;
        b.addEventListener('click', () => this.show(lesson.id));
        list.append(b);
      });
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
    this.article.scrollTop = 0;
  }

  render() {
    if (!this.article.innerHTML) this.show(this.current);
  }
}
