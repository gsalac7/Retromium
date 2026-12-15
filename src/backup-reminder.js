// Save the due date per game. No prompts during a run or on pristine tutorials.
const minute = 60000;
export function backupReminder(download) {
  const banner = document.querySelector('#backup-reminder');
  let id, due, dirty;
  const read = key => {
    try { return Number(localStorage.getItem('retromium.remind.' + key)); } catch { return 0; }
  };
  function write(key, time) {
    try { localStorage.setItem('retromium.remind.' + key, time); } catch { /* use this session */ }
    if (id === key) due = time;
  }
  function render() {
    banner.hidden = !dirty || Date.now() < due || document.body.classList.contains('running');
  }
  banner.querySelector('button').onclick = download;
  banner.querySelector('[data-later]').onclick = () => { write(id, Date.now() + 60 * minute); render(); };
  setInterval(render, 15000);
  return {
    open(key) {
      id = key;
      due = read(id);
      dirty = !!due && due > 0;
      render();
    },
    change() {
      if (!dirty) write(id, Math.max(-due, Date.now() + 10 * minute));
      dirty = true;
      render();
    },
    downloaded(key) {
      // Negative time means no edits since the download was requested.
      write(key, -(Date.now() + 24 * 60 * minute));
      if (key === id) { dirty = false; render(); }
    },
  };
}
