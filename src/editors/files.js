// Optional file tabs. Each file has its own CodeMirror cursor and undo stack.
import { joinFiles, splitFiles, locate } from '../code-files.js';
import { dialog, panel } from '../ui.js';

export class Files {
  constructor(editor) {
    this.editor = editor;
    this.store = editor.store;
    this.tabs = document.querySelector('#file-tabs');
    this.reset();
    document.querySelector('#manage-files').onclick = () => this.manage();
  }

  reset(line = 1) {
    this.list = splitFiles(this.store.cart);
    this.states = new Map();
    const place = locate(this.list, line);
    this.open(place.index, false);
    if (line > 1) this.editor.gotoLine(place.line);
  }

  update(text) {
    this.list[this.active].text = text;
    joinFiles(this.store.cart, this.list);
    this.store.changed('code');
  }

  open(index, remember = true) {
    const { view, guide, makeState } = this.editor;
    if (remember) {
      this.editor.clearError();
      this.states.set(this.list[this.active], view.state);
    }
    this.active = index;
    const file = this.list[index];
    view.setState(this.states.get(file) ?? makeState(file.text));
    guide.reset();
    this.tabs.hidden = this.list.length === 1;
    this.tabs.replaceChildren();
    this.list.forEach((item, i) => {
      const button = document.createElement('button');
      button.textContent = item.name;
      button.setAttribute('aria-pressed', i === index);
      button.onclick = () => { if (i !== index) this.open(i); view.focus(); };
      this.tabs.append(button);
      if (i === index) this.tabs.scrollLeft = button.offsetLeft;
    });
  }

  // Give a file change its own History step, separate from nearby typing.
  change(fn) {
    this.store.history.checkpoint();
    const index = fn();
    this.open(index, false);
    this.update(this.list[index].text);
    this.store.history.checkpoint();
    this.editor.view.focus();
  }

  manage() {
    const { el, close } = panel({ className: 'library file-dialog', html: `
      <header><h2>Code files</h2><button data-close aria-label="Close">×</button></header>
      <p>One file is enough for most games. Add a file to group related code, like player movement. All files run together from top to bottom and save in one backup.</p>
      <div class="file-list"></div>
      <form><label for="file-name">New file name</label>
        <div class="link-row"><input id="file-name" maxlength="31" placeholder="player" required><button class="primary">Add file</button></div>
        <small role="alert"></small>
      </form>
      <p>Use a name only once across the whole game. You can call a function in another file without importing it.</p>` });
    const input = el.querySelector('input');
    const error = el.querySelector('small');
    let editing = -1;
    this.list.forEach((file, i) => {
      const row = document.createElement('div');
      const action = (title, fn) => {
        const button = document.createElement('button');
        button.textContent = title;
        button.onclick = fn;
        row.append(button);
      };
      action(file.name, () => { close(); this.open(i); });
      if (i) {
        action('Rename', () => {
          editing = i;
          input.value = file.name.slice(0, -3);
          input.select();
          el.querySelector('label').textContent = 'Rename ' + file.name;
          el.querySelector('.primary').textContent = 'Rename';
        });
        action('Remove', async () => {
          close();
          if (!await dialog({ title: 'Remove file?', body: 'Remove ' + file.name + ' and its code? You can undo this in History.', confirm: 'Remove' })) return;
          this.change(() => { this.list.splice(i, 1); this.states.clear(); return 0; });
        });
      }
      el.querySelector('.file-list').append(row);
    });
    el.querySelector('form').onsubmit = e => {
      e.preventDefault();
      const base = input.value.trim().replace(/\.js$/i, '');
      const name = base + '.js';
      if (!/^[a-zA-Z0-9_-]{1,28}$/.test(base)) {
        error.textContent = 'Use 1–28 letters, numbers, dashes or underscores.';
        return;
      }
      if (this.list.some((f, i) => i !== editing && f.name.toLowerCase() === name.toLowerCase())) {
        error.textContent = 'That file already exists. Try another name.';
        return;
      }
      close();
      this.change(() => {
        this.states.set(this.list[this.active], this.editor.view.state);
        if (editing === -1) return this.list.push({ name, text: '' }) - 1;
        this.list[editing].name = name;
        return editing;
      });
    };
    input.focus();
  }
}
