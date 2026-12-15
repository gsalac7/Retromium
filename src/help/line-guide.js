import { API_DOCS } from './api-docs.js';

const stages = {
  init: ['Set up the game', 'Runs once when you press Run. Set the starting score, position and lives here.'],
  update: ['Move and check', 'Runs 60 times a second. Read the buttons, move things and check what they touch.'],
  draw: ['Draw the screen', 'Runs after each update. Draw the background first, then characters and text on top.'],
};

// Use the editor's JavaScript parser so quoted examples and comments aren't jump targets.
export function landmarks(tree, code) {
  const points = {};
  for (let n = tree.topNode.firstChild; n; n = n.nextSibling) {
    if (n.name === 'FunctionDeclaration') {
      const id = n.getChild('VariableDefinition');
      const key = id && code.slice(id.from, id.to);
      if (Object.hasOwn(stages, key)) points[key] = n.from;
    }
    if (n.name === 'VariableDeclaration' && /^const JUMP\s*=/.test(code.slice(n.from, n.to))) {
      const number = n.getChild('Number');
      if (number && code.includes('COIN HOP')) points.jump = { anchor: number.from, head: number.to };
    }
  }
  return points;
}

const labels = { x: 'across', y: 'down', c: 'color', w: 'width', h: 'height', r: 'radius' };
function explainCall(node, doc) {
  const fn = node.firstChild;
  if (fn?.name !== 'VariableName') return;
  const name = doc.sliceString(fn.from, fn.to);
  if (!Object.hasOwn(API_DOCS, name)) return;
  const { args, doc: description } = API_DOCS[name];
  const values = [];
  for (let arg = node.getChild('ArgList')?.firstChild; arg; arg = arg.nextSibling) {
    if (arg.type.isError || ['(', ')', ',', 'LineComment', 'BlockComment'].includes(arg.name)) continue;
    const key = args[values.length]?.replace('?', '');
    if (!key) break;
    const label = name === 'spr' && key === 'n' ? 'sprite' : labels[key] ?? key;
    const value = doc.sliceString(arg.from, Math.min(arg.to, arg.from + 24));
    values.push(`${label} = ${value}${arg.to - arg.from > 24 ? '…' : ''}`);
  }
  return [name + '()', description, values.join('   ·   ')];
}

// Prefer the expression under the cursor, then the first expression on this line.
export function explainLine(tree, doc, pos, points) {
  const line = doc.lineAt(pos);
  const text = line.text.trim();
  const first = line.from + line.text.search(/\S|$/);
  if (!doc.length) return ['Your first drawing', 'Type function draw() { cls(1); } and press Run. The game will paint the screen with color 1.'];
  if (!text) return ['Room for a new instruction', 'Empty lines help separate ideas. They don’t change what the game does.'];
  if (points.jump?.anchor >= line.from && points.jump.anchor <= line.to) {
    const value = doc.sliceString(points.jump.anchor, points.jump.head);
    return ['Jump strength', `JUMP stores the starting speed of a jump. ${value === '3.8' ? 'Change 3.8 to 4.5' : 'Try 3.8 for the original jump'}, press Run, then Z to compare. A bigger number sends the hero higher.`];
  }
  if (first === 0 && points.jump) return ['Read the code', 'Click a line to see what it does. Select several lines to explain them together, or choose ★ Jump speed to try an edit.'];
  if (first === 0 && text.startsWith('//')) return ['Read the code', 'Lines starting with // are notes. Click an instruction to explore what it does, or choose Run to try the game.'];
  if (text === '}') return ['End of a block', 'This closes the instructions that began at the matching { above. Click next to the brace to see its partner.'];
  for (const at of [Math.max(first, pos), first]) {
    for (let n = tree.resolveInner(at, at === first ? 1 : -1); n; n = n.parent) {
      if (n.name === 'LineComment' || n.name === 'BlockComment') return ['A note for people', 'The game skips comments. Use // to leave yourself a note about what the next lines do.'];
      if (n.name === 'CallExpression') {
        const result = explainCall(n, doc);
        if (result) return result;
      }
      if (n.from < line.from) break;
      if (n.name === 'FunctionDeclaration') {
        const id = n.getChild('VariableDefinition');
        if (!id) break;
        const name = doc.sliceString(id.from, id.to);
        return Object.hasOwn(stages, name) ? stages[name] : [name + '()', 'This names a group of instructions. Calling the function runs the code between its braces.'];
      }
      if (n.name === 'VariableDeclaration') {
        const id = n.getChild('VariableDefinition');
        if (!id) break;
        const name = doc.sliceString(id.from, id.to);
        const note = line.text.slice(n.to - line.from).trim();
        return [`Remember ${name}`, (text.startsWith('const ') ? 'const gives a value a name. You can edit its starting value here, but the game can’t replace it while it runs.' :
          'This creates a variable. Think of it as a named place to keep a value that can change as you play.') + (note.startsWith('//') ? ' ' + note.slice(2).trim() : '')];
      }
      if (n.name === 'IfStatement') return ['Make a decision', 'If the test inside ( ) is true, the game follows the next instruction or block. Otherwise it skips it or uses else.'];
      if (/^(For|While|ForOf|ForIn)Statement$/.test(n.name)) return ['Repeat instructions', 'This loop runs a group of instructions repeatedly. Check what changes each time and what makes it stop.'];
      if (n.name === 'ReturnStatement') return ['Leave this function', 'Stop here and send the result, if any, back to the code that called this function.'];
      if (n.name === 'AssignmentExpression') {
        const target = n.firstChild;
        const name = doc.sliceString(target.from, target.to);
        const op = target.nextSibling?.name;
        const symbol = op === 'UpdateOp' && doc.sliceString(target.nextSibling.from, target.nextSibling.to);
        if (symbol === '+=' || symbol === '-=') return ['Change ' + name, `${symbol} ${symbol === '+=' ? 'adds the amount on the right to' : 'takes the amount on the right away from'} ${name} and stores the result there.`];
        return ['Change ' + name, `Calculate the expression on the right and store the result in ${name}. A single = assigns a value. Use === to compare two values.`];
      }
    }
  }
  return ['Explore this line', 'Click a game command for its meaning and inputs. Open Reference to look up drawing, buttons, sound and more.'];
}

// Runtime errors usually have a line. Syntax errors in dynamically compiled games often don't.
export function diagnose(tree, doc, message, line, hint) {
  const missing = /([\w$]+) is not defined/.exec(message)?.[1];
  const suggested = /Did you mean "([\w$]+)"/.exec(hint)?.[1];
  let at = line || Number(/on line (\d+)/.exec(hint)?.[1]);
  const duplicate = /Identifier '([\w$]+)' has already been declared/.exec(message)?.[1];
  let seen = false;
  const matches = [];
  if (!at || missing) {
    tree.iterate({ enter(n) {
      if (duplicate && n.name === 'VariableDefinition' && doc.sliceString(n.from, n.to) === duplicate) {
        if (seen && !at) at = doc.lineAt(n.from).number;
        seen = true;
      }
      if (!at && n.type.isError) at = doc.lineAt(n.from).number;
      if (missing && n.name === 'VariableName' && doc.sliceString(n.from, n.to) === missing) {
        if (!line || doc.lineAt(n.from).number === line) matches.push({ from: n.from, to: n.to });
      }
    } });
  }
  if (!at && matches.length === 1) at = doc.lineAt(matches[0].from).number;
  const title = missing ? `Unknown name “${missing}”` : message.startsWith('SyntaxError') ? 'Check the spelling and punctuation'
    : message.includes('constant variable') ? 'This value is fixed' : 'Check this instruction';
  return {
    title, message, line: at > 0 && at <= doc.lines ? at : null,
    tip: hint || 'Look at the last change you made. Try undoing it and running again to narrow down the problem.',
    fix: suggested && matches.length === 1 ? { ...matches[0], insert: suggested } : null,
  };
}

// Walk selected statements in source order. Keep the line references next to
// the explanation so a reader can connect each step with the actual code.
export function explainBlock(tree, doc, range) {
  const first = doc.lineAt(range.from).number;
  const last = doc.lineAt(Math.max(range.from, range.to - 1)).number;
  const steps = [];
  tree.iterate({ from: range.from, to: range.to, enter(node) {
    if (node.to <= range.from || node.from >= range.to || node.from < range.from) return;
    const source = doc.sliceString(node.from, node.to);
    const line = doc.lineAt(node.from).number;
    const add = text => steps.push({ line, text });
    if (node.name === 'FunctionDeclaration') {
      const id = node.node.getChild('VariableDefinition');
      if (!id) return;
      const name = doc.sliceString(id.from, id.to);
      add(Object.hasOwn(stages, name) ? name + '() • ' + stages[name][1] : `Define ${name}(). Its instructions run when you call it.`);
    } else if (node.name === 'VariableDeclaration') {
      add(`Remember ${source.replace(/^(let|const|var)\s+/, '').replace(/;$/, '').replace(/ = /g, ' with the starting value ')}.`);
    } else if (node.name === 'IfStatement' || node.name === 'WhileStatement') {
      const test = node.node.getChild('ParenthesizedExpression');
      if (test) add(`${node.name === 'IfStatement' ? 'Run the next block if' : 'Repeat while'} ${doc.sliceString(test.from + 1, test.to - 1)} is true.`);
    } else if (node.name === 'else') add('If the test failed, take this path instead.');
    else if (/^For.*Statement$/.test(node.name)) add('Repeat the next block using the loop rules inside the parentheses.');
    else if (node.name === 'AssignmentExpression') {
      const lhs = node.node.firstChild, op = lhs?.nextSibling;
      if (op) {
        const dest = doc.sliceString(lhs.from, lhs.to);
        const rhs = doc.sliceString(op.to, node.to).trim();
        const symbol = doc.sliceString(op.from, op.to);
        add(symbol === '+=' ? `Add ${rhs} to ${dest}.` : symbol === '-=' ? `Subtract ${rhs} from ${dest}.` :
          symbol === '=' ? `Set ${dest} to ${rhs}.` : `Update ${dest} using ${symbol} and ${rhs}.`);
      }
    } else if (node.name === 'CallExpression') {
      const help = explainCall(node.node, doc);
      const button = /^btn(p?)\(["'](left|right|up|down|a|b|start|select)["']\)$/.exec(source);
      if (button) add(`Check if ${button[2]} is ${button[1] ? 'newly pressed' : 'held down'}.`);
      else add(help ? help.filter(Boolean).join('  ') : `Call ${source.split('(')[0]} with the values inside the parentheses.`);
    } else if (node.name === 'ReturnStatement') add(`Leave the function. ${source.length > 7 ? 'Send back ' + source.slice(6).trim() : ''}`);
    else if (node.name === 'PostfixExpression') add(`Change ${source.slice(0, -2)} by ${source.endsWith('++') ? '+1' : '−1'}.`);
    else if (node.type.isError) add('This part looks unfinished. Check the punctuation, then press Run.');
  } });
  return { first, last, steps };
}
