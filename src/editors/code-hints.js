// =====================================================================
//  code-hints.js: help while you type in the code editor
// ---------------------------------------------------------------------
//  Three helpers, all built from src/help/api-docs.js:
//   1. Autocomplete: start typing "rect" and the list shows rect() and
//      rectfill() with what they do. Enter fills in the arguments;
//      Tab jumps from one argument to the next.
//   2. Hover: rest the mouse on a function name to see its guide.
//   3. Argument helper: inside spr( ... ) a bar above the line shows
//      spr(n, x, y, opts?) with the argument you're typing highlighted.
// =====================================================================

import { hoverTooltip, showTooltip, StateField, snippetCompletion, javascriptLanguage, syntaxTree } from '../../vendor/codemirror.js';
import { API_DOCS } from '../help/api-docs.js';

const escape = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const isQuiet = (name) => /String|Comment|Template|RegExp/.test(name); // no hints inside text or comments

// The guide box used by autocomplete and hover: signature, what it does, an example.
function guideBox(name, current = -1) {
  const d = API_DOCS[name];
  const el = document.createElement('div');
  el.className = 'cm-api-guide';
  const args = d.args.map((a, i) => (i === current ? `<b class="cur">${escape(a)}</b>` : escape(a))).join(', ');
  el.innerHTML = `<div class="sig"><span class="fn">${name}</span>${d.value ? '' : `(${args})`}</div>`
    + `<div class="doc">${escape(d.doc)}</div>`
    + (d.ex ? `<div class="ex"><span>e.g.</span> ${escape(d.ex)}</div>` : '');
  return el;
}

// ---------- 1. autocomplete ----------
function completionFor(name) {
  const d = API_DOCS[name];
  const base = { label: name, detail: d.value ? 'value' : `(${d.args.join(', ')})`, info: () => guideBox(name), boost: 1 };
  if (d.kind === 'yours') {
    return snippetCompletion(`function ${name}() {\n\t\${}\n}`, { ...base, label: `function ${name}()`, type: 'keyword', detail: 'game loop' });
  }
  if (d.value) return { ...base, type: 'constant' };
  // fill in the required arguments as placeholders: spr(${n}, ${x}, ${y})
  const required = d.args.filter((a) => !a.endsWith('?') && !a.startsWith('...'));
  return snippetCompletion(`${name}(${required.map((a) => `\${${a}}`).join(', ')})`, { ...base, type: 'function' });
}
const OPTIONS = Object.keys(API_DOCS).map(completionFor);

function apiCompletions(context) {
  const word = context.matchBefore(/[\w$]*/);
  if (!word || (word.from === word.to && !context.explicit)) return null;
  if (context.state.sliceDoc(word.from - 1, word.from) === '.') return null; // p.x: a property, not ours
  if (isQuiet(syntaxTree(context.state).resolveInner(context.pos, -1).name)) return null;
  return { from: word.from, options: OPTIONS, validFor: /^[\w$]*$/ };
}

// ---------- 2. hover ----------
const hover = hoverTooltip((view, pos, side) => {
  const { from, to, text } = view.state.doc.lineAt(pos);
  let a = pos - from, b = pos - from;
  while (a > 0 && /[\w$]/.test(text[a - 1])) a--;
  while (b < text.length && /[\w$]/.test(text[b])) b++;
  if ((a === pos - from && side < 0) || (b === pos - from && side > 0)) return null;
  const name = text.slice(a, b);
  if (!API_DOCS[name] || text[a - 1] === '.') return null;
  if (isQuiet(syntaxTree(view.state).resolveInner(from + a, 1).name)) return null;
  return { pos: from + a, end: from + b, above: true, create: () => ({ dom: guideBox(name) }) };
}, { hoverTime: 350 });

// ---------- 3. argument helper ----------
// Find the API call the cursor is inside, and which argument it's on.
function callAt(state, pos) {
  for (let node = syntaxTree(state).resolveInner(pos, -1); node; node = node.parent) {
    if (node.name !== 'ArgList') continue;
    const callee = node.parent?.name === 'CallExpression' ? node.parent.firstChild : null;
    const name = callee?.name === 'VariableName' ? state.sliceDoc(callee.from, callee.to) : null;
    if (!name || !API_DOCS[name] || API_DOCS[name].value) return null;
    if (pos <= node.from || (pos >= node.to && state.sliceDoc(node.to - 1, node.to) === ')')) return null;
    let arg = 0;
    for (let c = node.firstChild; c && c.to <= pos; c = c.nextSibling) if (c.name === ',') arg++;
    return { name, arg, at: node.from };
  }
  return null;
}

const argHelper = StateField.define({
  create: () => null,
  update(tip, tr) {
    if (!tr.docChanged && !tr.selection) return tip;
    const sel = tr.state.selection.main; // (a filled-in placeholder is selected: use its start)
    const call = callAt(tr.state, sel.from);
    if (!call) return null;
    const d = API_DOCS[call.name];
    const current = d.args.findIndex((a, i) => i === call.arg || (a.startsWith('...') && i <= call.arg));
    return {
      pos: call.at, above: true, strictSide: true,
      create: () => {
        const dom = document.createElement('div');
        dom.className = 'cm-arg-helper';
        const args = d.args.map((a, i) => (i === current ? `<b>${escape(a)}</b>` : escape(a))).join(', ');
        dom.innerHTML = `<span class="fn">${call.name}</span>(${args})`;
        return { dom };
      },
    };
  },
  provide: (f) => showTooltip.from(f),
});

/** All the hint helpers, ready to add to an EditorState's extensions. */
export function codeHints() {
  return [javascriptLanguage.data.of({ autocomplete: apiCompletions }), hover, argHelper];
}

export { callAt, apiCompletions }; // for tests
