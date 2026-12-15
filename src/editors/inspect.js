// Live values come from the running game. Only read declared names, never
// evaluate user-entered expressions or call getters to inspect objects.
import { topLevel } from '../hot-reload.js';

export function valuesFor(runtime) {
  const rows = new Map(runtime.watches);
  for (const [key, value] of runtime.declarations) {
    if (value.kind === 'function' || rows.has(key)) continue;
    let current;
    try { current = runtime.fns.__peek(key); } catch { continue; }
    if (current !== null && typeof current === 'object') {
      for (const field of Object.keys(current).slice(0, 24)) {
        const descriptor = Object.getOwnPropertyDescriptor(current, field);
        if (descriptor && 'value' in descriptor && typeof descriptor.value !== 'object') {
          rows.set(key + '.' + field, descriptor.value);
        }
      }
    } else rows.set(key, current);
  }
  return rows;
}

export function setupInspector(runtime, run, pause, step) {
  const root = document.querySelector('#variables');
  const toggle = document.querySelector('#inspect-toggle');
  const search = root.querySelector('input');
  const list = root.querySelector('.value-list');
  const control = root.querySelector('[data-pause]');
  const past = new Map();
  let source, declarations, game;
  toggle.onclick = () => {
    root.hidden = !root.hidden;
    toggle.setAttribute('aria-expanded', String(!root.hidden));
    render();
  };
  control.onclick = () => {
    if (runtime.running) pause(!runtime.paused);
    else run();
    render();
  };
  root.querySelector('[data-step]').onclick = () => { step(); render(); };
  function render() {
    if (root.hidden || !root.getClientRects().length) return;
    control.textContent = runtime.running ? runtime.paused ? 'Resume' : 'Pause' : '▶ Run';
    root.querySelector('[data-step]').disabled = !runtime.running;
    if (!runtime.running) {
      list.textContent = 'Run your game to see values change. Pause to study one moment.';
      past.clear();
      return;
    }
    if (runtime.code !== source || game !== runtime.fns) {
      game = runtime.fns;
      source = runtime.code;
      declarations = topLevel(source);
      past.clear();
    }
    const filter = search.value.trim().toLowerCase();
    const rows = valuesFor({ declarations, fns: runtime.fns, watches: runtime.watches });
    const cells = [];
    for (const [key, value] of rows) {
      if (!key.toLowerCase().includes(filter)) continue;
      const cell = document.createElement('div');
      const label = document.createElement('span');
      label.textContent = key;
      const output = document.createElement('b');
      const numeric = typeof value === 'number' && Number.isFinite(value);
      output.textContent = numeric ? String(+value.toFixed(3)) : value === undefined ? 'unset' :
        typeof value === 'object' && value !== null ? 'object' : String(value).slice(0, 70);
      cell.append(label, output);
      const trail = past.get(key) ?? [];
      if (numeric) {
        if (!runtime.paused || trail.at(-1) !== value) trail.push(value);
        if (trail.length > 36) trail.shift();
        past.set(key, trail);
        const min = Math.min(...trail), range = Math.max(...trail) - min;
        if (range) {
          const graph = document.createElement('canvas');
          graph.width = 72;
          graph.height = 22;
          const ctx = graph.getContext('2d');
          ctx.strokeStyle = getComputedStyle(root).getPropertyValue('--accent-2').trim();
          ctx.lineWidth = 2;
          trail.forEach((v, i) => ctx.lineTo(2 * (36 - trail.length + i), 20 - 18 * (v - min) / range));
          ctx.stroke();
          graph.title = 'Recent values from ' + min.toFixed(2) + ' to ' + (min + range).toFixed(2);
          cell.append(graph);
        }
      }
      cells.push(cell);
    }
    list.replaceChildren(...cells);
    if (!cells.length) list.textContent = filter ? 'No matching values. Try a shorter name.' :
      'Declare a variable outside a function, like let score = 0, or use watch("score", score) inside update().';
  }
  search.oninput = render;
  setInterval(render, 200);
}
