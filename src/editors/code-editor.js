// =====================================================================
//  code-editor.js: the code editor (CodeMirror 6 + optional Vim mode)
// ---------------------------------------------------------------------
//  CodeMirror is loaded from vendor/codemirror.js, a single pre-built
//  file (see tools/codemirror-entry.js and `npm run vendor`).
//  Colors come from CSS variables, so the editor follows the
//  dark/light theme automatically.
// =====================================================================

import {
  EditorView, EditorState, Compartment, StateEffect, StateField, Decoration, Prec, keymap,
  basicSetup, indentWithTab, javascript, HighlightStyle, syntaxHighlighting, indentUnit, tags as t,
  vim, Vim,
} from '../../vendor/codemirror.js';
import { CodeGuide } from './code-guide.js';
import { codeHints } from './code-hints.js';

const VIM_KEY = 'retromium.vim';

// ---------- syntax colors (CSS variables, defined per theme in style.css) ----------
const highlight = HighlightStyle.define([
  { tag: [t.keyword, t.controlKeyword, t.moduleKeyword, t.operatorKeyword], color: 'var(--syn-keyword)' },
  { tag: [t.string, t.special(t.string), t.regexp], color: 'var(--syn-string)' },
  { tag: [t.number, t.bool, t.null], color: 'var(--syn-number)' },
  { tag: [t.lineComment, t.blockComment], color: 'var(--syn-comment)', fontStyle: 'italic' },
  { tag: [t.function(t.variableName), t.function(t.propertyName)], color: 'var(--syn-function)' },
  { tag: [t.definition(t.variableName), t.definition(t.function(t.variableName))], color: 'var(--syn-def)' },
  { tag: t.propertyName, color: 'var(--syn-property)' },
  { tag: [t.operator, t.punctuation, t.bracket, t.separator], color: 'var(--syn-punct)' },
]);

const theme = EditorView.theme({
  '&': { height: '100%', color: 'var(--code-ink)', backgroundColor: 'var(--code-bg)', fontSize: 'var(--editor-size)' },
  '&.cm-focused': { outline: 'none' },
  '.cm-scroller': { fontFamily: 'var(--editor-font)', lineHeight: 'var(--editor-line)' },
  '.cm-content': { caretColor: 'var(--accent)', padding: '10px 0' },
  '.cm-cursor, .cm-dropCursor': { borderLeftColor: 'var(--accent)', borderLeftWidth: '2px' },
  '.cm-fat-cursor': { background: 'var(--accent) !important', color: 'var(--code-bg) !important' },
  '&:not(.cm-focused) .cm-fat-cursor': { background: 'none !important', outline: '1px solid var(--accent)' },
  '.cm-gutters': { backgroundColor: 'var(--code-bg)', color: 'var(--gutter-ink)', borderRight: '2px solid var(--gutter-line)' },
  '.cm-activeLine': { backgroundColor: 'var(--active-line)' },
  '.cm-activeLineGutter': { backgroundColor: 'var(--active-line)', color: 'var(--ink)' },
  '&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground, .cm-selectionBackground, ::selection':
    { backgroundColor: 'var(--selection) !important' },
  '.cm-matchingBracket': { backgroundColor: 'var(--selection)', outline: '1px solid var(--accent)' },
  '.cm-error-line': { backgroundColor: 'var(--error-line)' },
  '.cm-panels': { backgroundColor: 'var(--panel)', color: 'var(--ink)', fontFamily: 'var(--mono)' },
  '.cm-panels-bottom': { borderTop: '2px solid var(--line)' },
  '.cm-vim-panel input': { color: 'var(--ink)', fontFamily: 'var(--mono)' },
  '.cm-tooltip': { backgroundColor: 'var(--panel)', color: 'var(--ink)', border: '2px solid var(--line)' },
  '.cm-tooltip-autocomplete > ul > li[aria-selected]': { backgroundColor: 'var(--accent)', color: 'var(--line)' },
  '.cm-tooltip-autocomplete > ul': { fontFamily: 'var(--editor-font)' },
  '.cm-completionDetail': { color: 'var(--dim)', fontStyle: 'normal', marginLeft: '6px' },
  '.cm-tooltip.cm-completionInfo, .cm-tooltip-hover': { padding: '0' },
  '.cm-api-guide': { maxWidth: '420px', padding: '8px 10px', fontFamily: 'var(--editor-font)', fontSize: 'calc(var(--editor-size) * 0.95)', lineHeight: '1.4', whiteSpace: 'normal' },
  '.cm-api-guide .sig': { color: 'var(--syn-punct)', marginBottom: '4px' },
  '.cm-api-guide .fn, .cm-arg-helper .fn': { color: 'var(--syn-function)' },
  '.cm-api-guide .cur': { color: 'var(--accent)' },
  '.cm-api-guide .doc': { color: 'var(--ink)' },
  '.cm-api-guide .ex': { marginTop: '6px', color: 'var(--code-ink)', backgroundColor: 'var(--code-bg)', padding: '3px 6px', fontFamily: 'var(--editor-font)' },
  '.cm-api-guide .ex span': { color: 'var(--dim)' },
  '.cm-arg-helper': { padding: '2px 8px', fontFamily: 'var(--editor-font)', fontSize: 'var(--editor-size)', color: 'var(--syn-punct)' },
  '.cm-arg-helper b': { color: 'var(--accent)', textDecoration: 'underline' },
  '.cm-searchMatch': { backgroundColor: 'var(--search-match)' },
  '.cm-foldPlaceholder': { backgroundColor: 'var(--panel-2)', color: 'var(--dim)', border: 'none' },
});

// ---------- error line highlight ----------
const setErrorLine = StateEffect.define();
const errorLineField = StateField.define({
  create: () => Decoration.none,
  update(deco, tr) {
    if (tr.docChanged) deco = Decoration.none;
    for (const e of tr.effects) {
      if (!e.is(setErrorLine)) continue;
      if (e.value == null || e.value > tr.state.doc.lines) deco = Decoration.none;
      else deco = Decoration.set([Decoration.line({ class: 'cm-error-line' }).range(tr.state.doc.line(e.value).from)]);
    }
    return deco;
  },
  provide: (f) => EditorView.decorations.from(f),
});

// ---------- small code boxes (the examples in LEARN) ----------
// The same colors, hints and VIM setting as the CODE tab, sized to fit their code.
const boxTheme = EditorView.theme({
  '&': { height: 'auto' },
  '.cm-scroller': { minHeight: '0' },
  '.cm-gutters': { display: 'none' },
  '.cm-content': { padding: '8px 0' },
  '&:not(.cm-focused) .cm-activeLine': { backgroundColor: 'transparent' },
});
const boxes = new Set();   // open editable boxes, so the VIM button can switch them all
const vimOn = () => globalThis.localStorage?.getItem(VIM_KEY) === 'on';

/**
 * Turn a <textarea> (or a <pre>) into a colored code box.
 * readOnly: just for reading (lesson code blocks). onRun: what Ctrl+Enter does.
 * Returns { value, onInput(fn), focus() }: value can be read and set like a textarea's.
 */
export function codeBox(el, { readOnly = false, onRun = null } = {}) {
  const doc = el.tagName === 'TEXTAREA' ? el.value : el.textContent.replace(/\n$/, '');
  const listeners = [];
  const vimPart = new Compartment();
  let quiet = false;
  const view = new EditorView({
    state: EditorState.create({
      doc,
      extensions: [
        readOnly ? [] : vimPart.of(vimOn() ? vim() : []),
        EditorView.domEventHandlers({
          keydown(e) {
            if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && onRun) {
              e.preventDefault(); e.stopPropagation();   // run this example, not the cart
              onRun();
              return true;
            }
            return false;
          },
        }),
        basicSetup,
        readOnly ? [EditorState.readOnly.of(true), EditorView.editable.of(false)] : [keymap.of([indentWithTab]), codeHints()],
        indentUnit.of('  '),
        EditorState.tabSize.of(2),
        javascript(),
        syntaxHighlighting(highlight),
        theme,
        EditorView.lineWrapping,
        Prec.highest(boxTheme),   // beats the CODE tab's "fill the panel" height: a box is as tall as its code
        EditorView.editorAttributes.of({ class: `code-box ${readOnly ? 'code-box-read' : 'code-box-edit'}` }),
        EditorView.updateListener.of((u) => { if (u.docChanged && !quiet) for (const fn of listeners) fn(); }),
      ],
    }),
  });
  el.replaceWith(view.dom);
  const box = {
    view, vimPart,
    destroy() { boxes.delete(box); view.destroy(); },
    get value() { return view.state.doc.toString(); },
    set value(v) {
      quiet = true;   // like a textarea: setting value isn't an "input"
      view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: v } });
      quiet = false;
    },
    onInput(fn) { listeners.push(fn); },
    focus() { view.focus(); },
  };
  if (!readOnly) boxes.add(box);
  return box;
}

export class CodeEditor {
  constructor(store, { parent, onRun, onSave }) {
    this.store = store;
    this.vimCompartment = new Compartment();
    this.vimEnabled = vimOn();
    this.loading = false;

    // :w saves, :run runs the cart (Vim command line)
    Vim.defineEx('write', 'w', () => onSave());
    Vim.defineEx('run', 'run', () => onRun());

    this.view = new EditorView({
      parent,
      state: EditorState.create({
        doc: store.cart.code,
        extensions: [
          this.vimCompartment.of(this.vimEnabled ? vim({ status: true }) : []), // must come before other keymaps
          Prec.highest(keymap.of([
            { key: 'Mod-Enter', run: () => { onRun(); return true; } },
            { key: 'Mod-s', run: () => { onSave(); return true; }, preventDefault: true },
          ])),
          basicSetup,
          EditorView.lineWrapping,
          keymap.of([indentWithTab]),
          indentUnit.of('  '),
          EditorState.tabSize.of(2),
          javascript(),
          syntaxHighlighting(highlight),
          theme,
          errorLineField,
          codeHints(),
          EditorView.updateListener.of((u) => {
            if (this.loading) return;
            if (u.docChanged || u.selectionSet) this.guide?.update(u.docChanged);
            if (!u.docChanged) return;
            this.store.cart.code = u.state.doc.toString();
            this.store.changed('code');
          }),
        ],
      }),
    });

    this.guide = new CodeGuide(this, onRun);
    store.on((kind, info) => {
      if (kind === 'load') {
        this.loading = true;
        this.view.dispatch({
          changes: { from: 0, to: this.view.state.doc.length, insert: store.cart.code },
          selection: { anchor: 0 },
          effects: setErrorLine.of(null),
        });
        this.loading = false;
        this.guide.reset();
      }
      // HISTORY went back (or forward): show that code, with the cursor on the line that changed.
      // It's one normal edit for the editor, so Ctrl+Z inside the code still works afterwards.
      if (kind === 'restore' && info.kind === 'code' && store.cart.code !== this.view.state.doc.toString()) {
        this.loading = true;
        const doc = store.cart.code;
        const lines = doc.split('\n');
        const line = Math.min(info.focus.line ?? 1, lines.length);
        const at = lines.slice(0, line - 1).reduce((n, l) => n + l.length + 1, 0);
        this.view.dispatch({
          changes: { from: 0, to: this.view.state.doc.length, insert: doc },
          selection: { anchor: at },
          scrollIntoView: true,
        });
        this.loading = false;
        this.guide.reset();
      }
    });
  }

  render() {
    this.view.requestMeasure();
  }

  setVim(on) {
    this.vimEnabled = on;
    localStorage.setItem(VIM_KEY, on ? 'on' : 'off');
    this.view.dispatch({ effects: this.vimCompartment.reconfigure(on ? vim({ status: true }) : []) });
    // the code boxes in LEARN follow the same setting
    for (const b of boxes) {
      if (!b.view.dom.isConnected) { boxes.delete(b); continue; }
      b.view.dispatch({ effects: b.vimPart.reconfigure(on ? vim() : []) });
    }
    this.view.focus();
  }

  markError(line) {
    this.view.dispatch({ effects: setErrorLine.of(line) });
  }

  clearError() {
    this.view.dispatch({ effects: setErrorLine.of(null) });
  }

  gotoLine(line) {
    const doc = this.view.state.doc;
    const l = doc.line(Math.max(1, Math.min(line, doc.lines)));
    this.view.dispatch({ selection: { anchor: l.from }, scrollIntoView: true });
    this.view.focus();
  }
}
