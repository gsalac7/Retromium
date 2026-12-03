// =====================================================================
//  hot-reload.js: which variables keep their values when code changes
// ---------------------------------------------------------------------
//  When you edit code while the game runs, Retromium swaps in the new
//  functions but keeps the game going: the player stays where they are,
//  the score stays the same. The rule for each top-level variable:
//
//    let / var you didn't touch       → keeps its current value
//    let / var whose "= ..." changed  → takes the new value (you meant it!)
//    const                            → always the new value (settings like SPEED)
//    a new variable                   → starts fresh from the new code
//
//  It reads the code with the same parser the code editor uses.
// =====================================================================

import { javascriptLanguage } from '../vendor/codemirror.js';

/** Top-level declarations: Map name → { kind: 'let' | 'var' | 'const' | 'function', init: text after "=" or null }. */
export function topLevel(code) {
  const out = new Map();
  const tree = javascriptLanguage.parser.parse(code);
  const c = tree.topNode.cursor();
  if (!c.firstChild()) return out;
  do {
    if (c.name === 'FunctionDeclaration' || c.name === 'ClassDeclaration') {
      const d = c.node.getChild('VariableDefinition');
      if (d) out.set(code.slice(d.from, d.to), { kind: 'function', init: null });
    }
    if (c.name !== 'VariableDeclaration') continue;
    // children: let, name, =, expression..., ",", name, ... ";"
    const parts = [];
    const k = c.node.cursor();
    k.firstChild();
    const kind = code.slice(k.from, k.to);
    while (k.nextSibling()) parts.push({ name: k.name, from: k.from, to: k.to });
    let cur = null;
    for (const p of parts) {
      if (p.name === 'VariableDefinition') {
        cur = { name: code.slice(p.from, p.to), kind, init: null, from: null, to: null };
        out.set(cur.name, cur);
      } else if (p.name === 'Equals' && cur) {
        cur.from = p.to;
      } else if (p.name === ',' || p.name === ';') {
        cur = null;
      } else if (cur && cur.from !== null) {
        cur.to = p.to;
        cur.init = code.slice(cur.from, cur.to).trim();
      } else {
        cur = null;   // a destructuring pattern ([a, b] = ...): those start fresh
      }
    }
    for (const v of out.values()) { delete v.from; delete v.to; }
  } while (c.nextSibling());
  return out;
}

/**
 * Compare the running code with the new code.
 * keep:  variables whose values carry over.
 * names: every top-level name in the new code (to find replaced scene objects).
 * added: new variables with no "= ..." (they'll be undefined until init() runs: worth a hint).
 */
export function planSwap(oldCode, newCode) {
  const before = topLevel(oldCode), after = topLevel(newCode);
  const keep = [], added = [];
  for (const [name, v] of after) {
    const was = before.get(name);
    const variable = v.kind === 'let' || v.kind === 'var';
    if (variable && was && (was.kind === 'let' || was.kind === 'var') && was.init === v.init) keep.push(name);
    if (variable && !was && v.init === null) added.push(name);
  }
  return { keep, added, names: [...after.keys()] };
}
