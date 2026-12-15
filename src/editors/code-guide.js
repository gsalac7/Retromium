import { javascriptLanguage, syntaxTree, EditorView } from '../../vendor/codemirror.js';
import { panel } from '../ui.js';
import { landmarks, explainLine, diagnose, explainBlock } from '../help/line-guide.js';
import { API_DOCS } from '../help/api-docs.js';
import { explainError } from '../help/errors.js';

export class CodeGuide {
  constructor(editor, run) {
    this.editor = editor;
    this.view = editor.view;
    const find = selector => document.querySelector('#panel-code ' + selector);
    this.panel = find('#line-guide');
    this.toggle = find('#guide-toggle');
    this.nav = find('.code-jumps');
    this.toggle.onclick = () => {
      this.panel.hidden = !this.panel.hidden;
      this.toggle.setAttribute('aria-expanded', String(!this.panel.hidden));
      this.render();
    };
    this.nav.onclick = e => {
      const key = e.target.dataset.jump;
      if (!key) return;
      this.index();
      const at = this.points[key];
      if (at != null) this.select(key === 'jump' ? at : { anchor: at });
    };
    find('#code-run').onclick = run;
    this.run = run;
    this.reset();
  }

  select(selection) {
    this.view.dispatch({ selection, effects: EditorView.scrollIntoView(selection.anchor, { y: 'center' }) });
    this.view.focus();
  }

  index() {
    clearTimeout(this.delay);
    const code = this.view.state.doc.toString();
    // CodeMirror may only have parsed the visible lines. Keep the full tree
    // for jumps to functions far below the current viewport.
    this.tree = javascriptLanguage.parser.parse(code);
    this.points = landmarks(this.tree, code);
    for (const button of this.nav.querySelectorAll('[data-jump]')) {
      button.hidden = this.points[button.dataset.jump] == null;
    }
    this.nav.hidden = !Object.keys(this.points).length;
  }

  reset() {
    this.problem = null;
    this.retry = false;
    this.index();
    this.render();
  }

  update(changed) {
    if (changed) {
      if (this.problem) this.retry = true;
      this.problem = null;
      this.points = {};
      this.tree = null;
      clearTimeout(this.delay);
      this.delay = setTimeout(() => { this.index(); this.render(); }, 220);
    }
    this.render();
  }

  report({ message, line, hint }, live = false) {
    const files = this.editor.files;
    if (files.list.length > 1) {
      const all = this.editor.store.cart.code;
      const full = this.view.state.doc.constructor.of(all.split('\n'));
      const tip = hint || explainError(message, all, Object.keys(API_DOCS).filter(name => !API_DOCS[name].kind));
      const result = diagnose(javascriptLanguage.parser.parse(all), full, message, line, tip);
      line = result.line ? this.editor.locateLine(result.line) : null;
      // Keep the game's full vocabulary for spelling suggestions, but use
      // local line numbers for bracket hints inside the selected file.
      hint = tip?.includes('on line ') ? null : tip;
    }
    const { doc } = this.view.state;
    const code = doc.toString();
    const tree = javascriptLanguage.parser.parse(code);
    const tip = hint || explainError(message, code, Object.keys(API_DOCS));
    this.problem = { ...diagnose(tree, doc, message, line, tip), live };
    this.retry = false;
    this.panel.hidden = false;
    this.toggle.setAttribute('aria-expanded', 'true');
    this.editor.markError(this.problem.line);
    this.render();
    if (!live && this.problem.line) this.jumpToError();
  }

  jumpToError() {
    const { fix, line } = this.problem;
    if (fix) this.select({ anchor: fix.from, head: fix.to });
    else if (line) this.select({ anchor: this.view.state.doc.line(line).from });
  }

  clear() {
    this.problem = null;
    this.retry = false;
    this.editor.clearError();
    this.render();
  }

  render() {
    if (this.panel.hidden) return;
    const { doc, selection } = this.view.state;
    const pos = selection.main.head;
    const line = doc.lineAt(pos).number;
    const issue = this.problem;
    const [title, detail, values] = issue ? [issue.title, issue.tip] :
      explainLine(this.tree ?? syntaxTree(this.view.state), doc, pos, this.points);
    const label = issue ? (issue.live ? 'Using last working code' : 'Game stopped') :
      this.retry ? 'Edited · run to check' : 'Line ' + line;
    const range = selection.main;
    const selected = !range.empty;
    const fingerprint = JSON.stringify([selected, label, title, detail, values, issue]);
    if (fingerprint === this.last) return;
    this.last = fingerprint;
    this.panel.classList.toggle('problem', !!issue);
    this.panel.replaceChildren();
    this.panel.scrollTop = 0;
    const add = (parent, tag, text = '') => {
      const el = document.createElement(tag);
      el.textContent = text;
      parent.append(el);
      return el;
    };
    const heading = add(this.panel, 'div');
    add(heading, 'span', label);
    add(heading, 'strong', title);
    if (issue) heading.setAttribute('role', 'alert');
    add(this.panel, 'p', detail);
    if (values) add(this.panel, 'code', values);
    if (!issue && doc.length) {
      const explain = add(heading, 'button', selected ? 'Explain selection' : 'Explain block');
      explain.onclick = () => {
        const { doc, selection } = this.view.state;
        const tree = this.tree ?? javascriptLanguage.parser.parse(doc.toString());
        let range = selection.main;
        if (range.empty) {
          // A click in a function explains the whole function. At the top of a
          // file use a small group of nearby instructions.
          const line = doc.lineAt(range.head);
          let node = tree.resolveInner(range.head, 1);
          while (node && node.name !== 'FunctionDeclaration') node = node.parent;
          range = node ?? { from: line.from, to: doc.line(Math.min(line.number + 11, doc.lines)).to };
        }
        const block = explainBlock(tree, doc, range);
        const { el } = panel({ className: 'library walk-code',
          html: '<header><h2>Lines ' + block.first + '–' + block.last + '</h2><button data-close>Close</button></header>' });
        el.querySelector('button').focus();
        add(el, 'p', 'Select lines in Code to focus on a smaller section. This guide explains common instructions in the order they appear.');
        let line;
        for (const step of block.steps) {
          if (line !== step.line) {
            line = step.line;
            add(el, 'code', line + '  ' + doc.line(line).text.trim());
          }
          add(el, 'p', step.text);
        }
        if (!block.steps.length) add(el, 'p', 'No familiar instructions here. Try selecting a complete function including its opening and closing braces.');
      };
    }
    if (issue || this.retry) {
      const actions = add(this.panel, 'footer');
      if (issue?.line) add(actions, 'button', 'Go to line ' + issue.line).onclick = () => this.jumpToError();
      if (issue?.fix) {
        const change = issue.fix;
        add(actions, 'button', 'Use ' + change.insert).onclick = () => {
          this.view.dispatch({ changes: change, selection: { anchor: change.from + change.insert.length }, scrollIntoView: true });
          this.view.focus();
        };
      }
      if (this.editor.restore?.available()) add(actions, 'button', 'Restore working copy').onclick = this.editor.restore.open;
      add(actions, 'button', '▶ Run again').onclick = this.run;
      if (issue) {
        const more = add(this.panel, 'details');
        add(more, 'summary', 'Original error');
        add(more, 'code', issue.message);
      }
    }
  }
}
