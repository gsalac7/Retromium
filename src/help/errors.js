// =====================================================================
//  errors.js: turn JavaScript error messages into beginner-friendly help
// ---------------------------------------------------------------------
//  The browser's messages are accurate but terse ("x is not defined").
//  explainError() adds a plain-English sentence about what usually
//  causes it, and when it can, a concrete suggestion such as
//  "Did you mean player?" (the closest name that does exist).
// =====================================================================

const KEYWORDS = new Set(('break case catch class const continue debugger default delete do else export extends false finally for '
  + 'function if import in instanceof let new null return super switch this throw true try typeof var void while with yield '
  + 'of async await undefined NaN Infinity Math JSON Array Object String Number Boolean Map Set').split(' '));

/** How many single-letter edits turn a into b (Levenshtein distance). */
export function editDistance(a, b) {
  const al = a.toLowerCase(), bl = b.toLowerCase();
  let prev = Array.from({ length: bl.length + 1 }, (_, i) => i);
  for (let i = 1; i <= al.length; i++) {
    const cur = [i];
    for (let j = 1; j <= bl.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (al[i - 1] === bl[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[bl.length];
}

/** Every name the cart's code declares (variables, functions, parameters, properties used). */
export function namesInCode(code) {
  const names = new Set();
  const src = String(code).replace(/\/\/.*$/gm, '').replace(/(["'`])(?:\\.|(?!\1)[^\\])*\1/g, '""');
  for (const m of src.matchAll(/[A-Za-z_$][\w$]*/g)) if (!KEYWORDS.has(m[0])) names.add(m[0]);
  return [...names];
}

/** The closest name to `word`, if it's close enough to be a likely typo. */
export function closestName(word, candidates) {
  let best = null, bestD = Infinity;
  for (const c of candidates) {
    if (c === word) continue;
    const d = editDistance(word, c);
    if (d < bestD) { best = c; bestD = d; }
  }
  const limit = word.length <= 3 ? 1 : word.length <= 6 ? 2 : 3;
  return bestD <= limit ? best : null;
}

/** Count brackets that were opened but never closed (ignoring strings and comments). */
export function bracketReport(code) {
  const src = String(code).replace(/\/\*[\s\S]*?\*\//g, comment => comment.replace(/[^\n]/g, ' ')).replace(/\/\/.*$/gm, '').replace(/(["'`])(?:\\.|(?!\1)[^\\\n])*\1/g, '""');
  const pairs = { '(': ')', '[': ']', '{': '}' };
  const stack = [];
  const lines = src.split('\n');
  for (let ln = 0; ln < lines.length; ln++) {
    for (const ch of lines[ln]) {
      if (pairs[ch]) stack.push({ ch, line: ln + 1 });
      else if (')]}'.includes(ch)) {
        const top = stack.pop();
        if (!top) return `There's an extra "${ch}" on line ${ln + 1} with nothing to close.`;
        if (pairs[top.ch] !== ch) return `The "${top.ch}" opened on line ${top.line} is closed with "${ch}" on line ${ln + 1}. They should match: ( ), [ ], { }.`;
      }
    }
  }
  if (stack.length) {
    const top = stack[stack.length - 1];
    return `The "${top.ch}" opened on line ${top.line} is never closed: add a "${pairs[top.ch]}" where it should end.`;
  }
  return null;
}

/**
 * Explain an error. Returns a short plain-English hint, or null.
 *   message: "ReferenceError: playr is not defined"
 *   code:    the cart's code (for suggestions)
 *   apiNames: the console's function names (cls, spr, btn...)
 */
export function explainError(message, code = '', apiNames = []) {
  const msg = String(message);
  // the cart's own names come first, so they win ties ("playr" → player, not play)
  const known = [...new Set([...namesInCode(code), ...apiNames])];
  let m;

  if ((m = /(\w[\w$]*) is not defined/.exec(msg))) {
    const name = m[1];
    const near = closestName(name, known);
    if (near) return `There's nothing called "${name}". Did you mean "${near}"? (Names must match exactly, including capital letters.)`;
    return `There's nothing called "${name}". Create it first with "let ${name} = ..." at the top of your code, or check the spelling.`;
  }
  if ((m = /Cannot access '(\w+)' before initialization/.exec(msg))) {
    return `"${m[1]}" is used before the line that creates it runs. Move the "let"/"const" line higher up, or into init().`;
  }
  if ((m = /Cannot read propert(?:y|ies) of (undefined|null)(?: \(reading '([^']+)'\))?/.exec(msg))) {
    const prop = m[2] ? `".${m[2]}"` : 'a property';
    return `You asked for ${prop} of something that is ${m[1]} (doesn't exist yet). Usually a variable that was never given a value, a typo in a name, or a list index past the end (lists start at 0).`;
  }
  if ((m = /Cannot set propert(?:y|ies) of (undefined|null)(?: \(setting '([^']+)'\))?/.exec(msg))) {
    return `You tried to change ${m[2] ? `".${m[2]}"` : 'a property'} of something that is ${m[1]}. Make sure the object exists first, e.g. "let player = { x: 0 }".`;
  }
  if ((m = /([\w.$[\]]+) is not a function/.exec(msg))) {
    const name = m[1].split('.').pop();
    const near = closestName(name, known);
    return `"${m[1]}" isn't a function, so you can't call it with ( ).` + (near ? ` Did you mean "${near}"?` : ' Check the spelling, or whether it\'s a number or list rather than a function.');
  }
  if (/Missing initializer in const declaration/.test(msg)) {
    return 'A const needs a starting value. For example, const SPEED = 2 gives SPEED the value 2.';
  }
  if (/Assignment to constant variable/.test(msg)) {
    return 'You changed a value made with "const". Use "let" instead of "const" for values that change.';
  }
  if ((m = /Identifier '(\w+)' has already been declared/.exec(msg))) {
    return `"${m[1]}" is created twice with let/const/function. Give the second one a different name. If you meant to change an existing let variable, write "${m[1]} = ..." without let.`;
  }
  if (/Unexpected end of input|missing \) after argument list|Unexpected token '?[)\]}]'?/.test(msg)) {
    return bracketReport(code) || 'A bracket ( ) [ ] { } is missing or extra. Check the line above the one shown, too.';
  }
  if (/Invalid or unexpected token|Unterminated string|unterminated string/.test(msg)) {
    return 'Something odd is in the code: often a string missing its closing quote, like "hello without the second ".';
  }
  if (/Unexpected identifier|Unexpected token/.test(msg)) {
    return (bracketReport(code) ? bracketReport(code) + ' ' : '')
      + 'JavaScript found a word where it didn\'t expect one. Common causes: a missing comma between items, a missing operator (+, =), or a typo in a keyword.';
  }
  if (/Maximum call stack size exceeded/.test(msg)) {
    return 'A function keeps calling itself forever (or two functions call each other). Check that it has a way to stop.';
  }
  if (/Invalid array length/.test(msg)) {
    return 'You tried to make a list with a negative or enormous size.';
  }
  if (/Bad note/.test(msg)) {
    return 'Notes are written like "C4", "F#3" or "Bb5": a letter A-G, an optional # or b, then an octave number.';
  }
  if (/sfx\(.*only/.test(msg)) {
    return 'Sound effects are numbered 0-31. Draw them in the SFX tab.';
  }
  return null;
}
