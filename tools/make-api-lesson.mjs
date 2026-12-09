// =====================================================================
//  make-api-lesson.mjs: turns docs/api.md into the LEARN tab's
//  "API reference" lesson (src/tutorials/api-reference.js).
// ---------------------------------------------------------------------
//  The reference is written once, in Markdown, so it reads well on
//  GitHub. The app has no build step and can't read Markdown, so this
//  script turns it into the same [type, content] blocks every other
//  lesson uses and saves them as a plain JS file.
//
//  Run it after editing docs/api.md:   npm run api-lesson
//  npm test fails if you forget (it checks the two still match).
// =====================================================================

import { readFileSync, writeFileSync } from 'node:fs';
import { MASTER_PALETTE } from '../src/console/specs.js';

const OUT = new URL('../src/tutorials/api-reference.js', import.meta.url);
const SRC = new URL('../docs/api.md', import.meta.url);

const escape = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// `code`, **bold** and [links](url). Code spans are cut out first so a * inside one stays a *.
function inline(text) {
  return text.split(/(`[^`]*`)/).map((part, i) => {
    if (i % 2) return `<code>${escape(part.slice(1, -1))}</code>`;
    return escape(part)
      .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
      .replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, label, url) => (/^https?:/.test(url)
        ? `<a href="${url}" target="_blank" rel="noopener">${label}</a>`
        : label)); // links to other files or headings mean nothing inside the app
  }).join('');
}

// A little square of the real color next to each number in the color table.
const swatch = (n) => `<span style="display:inline-block;width:10px;height:10px;margin-right:6px;vertical-align:middle;border:1px solid #0008;background:${MASTER_PALETTE[n]}"></span>${n}`;

export function lessonDoc(md) {
  const blocks = [];
  const lines = md.split('\n');
  let para = [];
  const flush = () => { if (para.length) blocks.push(['p', inline(para.join(' '))]); para = []; };
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line.startsWith('**Contents**')) {               // the page's own table of contents: LEARN makes one
      while (i < lines.length && lines[i] !== '---') i++;
      continue;
    }
    if (line.startsWith('```')) {
      flush();
      const code = [];
      while (++i < lines.length && !lines[i].startsWith('```')) code.push(lines[i]);
      blocks.push(['code', code.join('\n')]);
    } else if (line.startsWith('|')) {
      flush();
      const rows = [];
      for (; i < lines.length && lines[i].startsWith('|'); i++) {
        const cells = lines[i].slice(1, -1).split('|').map((c) => c.trim());
        if (!cells.every((c) => /^-+$/.test(c))) rows.push(cells);
      }
      i--;
      const colors = rows[0][0] === '#';
      blocks.push(['table', rows.map((r, k) => r.map((c, j) =>
        (colors && k > 0 && j % 2 === 0 ? swatch(+c) : inline(c))))]);
    } else if (line.startsWith('- ')) {
      flush();
      const items = [];
      for (; i < lines.length && lines[i].startsWith('- '); i++) items.push(inline(lines[i].slice(2)));
      i--;
      blocks.push(['ul', items]);
    } else if (line.startsWith('### ')) { flush(); blocks.push(['h3', inline(line.slice(4))]); }
    else if (line.startsWith('## ')) { flush(); blocks.push(['h2', inline(line.slice(3).replace(/^\d+\.\s*/, ''))]); }
    else if (line.startsWith('# ')) { flush(); blocks.push(['h1', inline(line.slice(2))]); }
    else if (line.trim() === '' || line === '---') flush();
    else para.push(line.trim());
  }
  flush();
  return blocks;
}

export function lessonFile(md = readFileSync(SRC, 'utf8')) {
  return `// =====================================================================
//  api-reference.js: the LEARN tab's "API reference" lesson.
// ---------------------------------------------------------------------
//  MADE BY A SCRIPT from docs/api.md: don't edit it here. Edit
//  docs/api.md, then run  npm run api-lesson  to rebuild this file.
// =====================================================================

export const API_REFERENCE = {
  id: 'api',
  title: 'API reference',
  genre: 'Basics',
  level: 'Look it up',
  summary: 'Every built-in function and value, with an example: drawing, sprites, the map, buttons, sound, time, math, saving.',
  doc: ${JSON.stringify(lessonDoc(md), null, 2).replace(/\n/g, '\n  ')},
};
`;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  writeFileSync(OUT, lessonFile());
  console.log('wrote src/tutorials/api-reference.js');
}
