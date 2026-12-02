// =====================================================================
//  code-editor.js: a small code editor built on a plain <textarea>
// ---------------------------------------------------------------------
//  Line numbers, Tab indents, auto-indent on Enter, error-line markers.
//  We use document.execCommand('insertText') so the browser's own
//  undo (Ctrl/Cmd+Z) keeps working after our edits.
// =====================================================================

const INDENT = '  ';

export class CodeEditor {
  constructor(store, { textarea, gutter }) {
    this.store = store;
    this.ta = textarea;
    this.gutter = gutter;
    this.errorLine = null;
    this.lineCount = 0;

    this.ta.value = store.cart.code;
    this.updateGutter();

    this.ta.addEventListener('input', () => {
      this.store.cart.code = this.ta.value;
      this.store.changed('code');
      this.updateGutter();
    });
    this.ta.addEventListener('scroll', () => { this.gutter.scrollTop = this.ta.scrollTop; });
    this.ta.addEventListener('keydown', (e) => this.onKeyDown(e));

    store.on((kind) => {
      if (kind !== 'load') return;
      this.ta.value = store.cart.code;
      this.clearError();
      this.ta.scrollTop = 0;
    });
  }

  render() {}

  insert(text) {
    this.ta.focus();
    if (!document.execCommand('insertText', false, text)) {
      this.ta.setRangeText(text, this.ta.selectionStart, this.ta.selectionEnd, 'end');
      this.ta.dispatchEvent(new Event('input'));
    }
  }

  onKeyDown(e) {
    const ta = this.ta;
    const { selectionStart: start, value } = ta;
    const lineStart = value.lastIndexOf('\n', start - 1) + 1;
    const before = value.slice(lineStart, start);

    if (e.key === 'Tab' && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      if (e.shiftKey) {
        // un-indent the current line
        const n = value.slice(lineStart, lineStart + INDENT.length).match(/^ */)[0].length;
        if (n) {
          ta.setSelectionRange(lineStart, lineStart + n);
          document.execCommand('delete');
          ta.setSelectionRange(Math.max(lineStart, start - n), Math.max(lineStart, start - n));
        }
      } else {
        this.insert(INDENT);
      }
    } else if (e.key === 'Enter' && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey) {
      // keep the current indentation, and indent one more level after { ( [
      e.preventDefault();
      let indent = before.match(/^\s*/)[0];
      if (/[{([]\s*$/.test(before)) indent += INDENT;
      this.insert('\n' + indent);
    } else if (e.key === '}' && /^\s+$/.test(before) && before.length >= INDENT.length) {
      // typing } on an indented empty line: step back one level
      e.preventDefault();
      ta.setSelectionRange(start - INDENT.length, start);
      this.insert('}');
    }
  }

  updateGutter() {
    const count = this.ta.value.split('\n').length;
    let html = '';
    for (let i = 1; i <= count; i++) html += i === this.errorLine ? `<span class="err">${i}</span>` : `<span>${i}</span>`;
    this.gutter.innerHTML = html + '<span>&nbsp;</span>';
    this.gutter.scrollTop = this.ta.scrollTop;
  }

  markError(line) {
    this.errorLine = line;
    this.updateGutter();
  }

  clearError() {
    this.errorLine = null;
    this.updateGutter();
  }

  gotoLine(line) {
    const lines = this.ta.value.split('\n');
    let pos = 0;
    for (let i = 0; i < line - 1 && i < lines.length; i++) pos += lines[i].length + 1;
    this.ta.focus();
    this.ta.setSelectionRange(pos, pos + (lines[line - 1]?.length ?? 0));
    const lh = parseFloat(getComputedStyle(this.ta).lineHeight) || 22;
    this.ta.scrollTop = Math.max(0, (line - 6) * lh);
  }
}
