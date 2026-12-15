// =====================================================================
//  settings.js: color themes for the app and the code editor, and fonts
// ---------------------------------------------------------------------
//  Everything in the UI is colored with CSS variables (see style.css).
//  A theme is just a set of values for those variables. The editor
//  scheme sets only the code-related variables, on the editor itself.
// =====================================================================

const CODE_KEYS = ['code-bg', 'code-ink', 'gutter-ink', 'gutter-line', 'active-line', 'selection', 'error-line', 'search-match',
  'syn-keyword', 'syn-string', 'syn-number', 'syn-comment', 'syn-function', 'syn-def', 'syn-property', 'syn-punct'];

export const THEMES = {
  midnight: {
    label: 'Midnight', base: 'dark',
    bg: '#15121f', panel: '#221d33', 'panel-2': '#2c2642', 'panel-3': '#3a3358', ink: '#e8e3f5', dim: '#aba4c5', line: '#0d0b14',
    accent: '#f7c23a', 'accent-2': '#4fb0e8', dots: 'rgba(255,255,255,0.04)',
    'code-bg': '#0f0d17', 'code-ink': '#d4f2c4', 'gutter-ink': '#827b9e', 'gutter-line': '#1d1a2b', 'active-line': 'rgba(255,255,255,0.04)',
    selection: '#3a3358', 'error-line': 'rgba(232,72,77,0.28)', 'search-match': 'rgba(247,194,58,0.3)',
    'syn-keyword': '#ff9a8a', 'syn-string': '#c4f08a', 'syn-number': '#f7c23a', 'syn-comment': '#a099bd',
    'syn-function': '#4fb0e8', 'syn-def': '#fff2a0', 'syn-property': '#a8e4f8', 'syn-punct': '#9a97a8',
  },
  paper: {
    label: 'Paper', base: 'light',
    bg: '#ece5d6', panel: '#fbf7ef', 'panel-2': '#e4dccb', 'panel-3': '#d3c9b4', ink: '#2a2438', dim: '#675e78', line: '#3b3450',
    accent: '#c9861a', 'accent-2': '#1f6fb0', dots: 'rgba(59,52,80,0.06)',
    'code-bg': '#fffdf8', 'code-ink': '#2a2438', 'gutter-ink': '#80778f', 'gutter-line': '#ece5d6', 'active-line': 'rgba(59,52,80,0.05)',
    selection: '#f3dca8', 'error-line': 'rgba(232,72,77,0.18)', 'search-match': 'rgba(201,134,26,0.3)',
    'syn-keyword': '#a3283a', 'syn-string': '#2c7a3c', 'syn-number': '#b05a10', 'syn-comment': '#716583',
    'syn-function': '#1f6fb0', 'syn-def': '#6a3a9a', 'syn-property': '#123a5a', 'syn-punct': '#5d5a6e',
  },
  phosphor: {
    label: 'Phosphor', base: 'dark',
    bg: '#050d07', panel: '#0b1a0f', 'panel-2': '#10261a', 'panel-3': '#1a3a26', ink: '#b6f5a8', dim: '#4f8a5a', line: '#020503',
    accent: '#7dff6a', 'accent-2': '#4fe0c0', dots: 'rgba(125,255,106,0.05)',
    'code-bg': '#030a05', 'code-ink': '#a6f0a0', 'gutter-ink': '#2f5a38', 'gutter-line': '#0d1f12', 'active-line': 'rgba(125,255,106,0.05)',
    selection: '#1f4a2a', 'error-line': 'rgba(255,90,90,0.25)', 'search-match': 'rgba(125,255,106,0.25)',
    'syn-keyword': '#e0ff8a', 'syn-string': '#7dff6a', 'syn-number': '#c8ff5a', 'syn-comment': '#3f6e48',
    'syn-function': '#6affd0', 'syn-def': '#f0ffb0', 'syn-property': '#9af0d0', 'syn-punct': '#5fa070',
  },
  amber: {
    label: 'Amber', base: 'dark',
    bg: '#120a02', panel: '#1e1205', 'panel-2': '#2a1a08', 'panel-3': '#3c260c', ink: '#ffcf80', dim: '#a0703a', line: '#080400',
    accent: '#ffb000', 'accent-2': '#ff8a3d', dots: 'rgba(255,176,0,0.05)',
    'code-bg': '#0d0701', 'code-ink': '#ffc46b', 'gutter-ink': '#6a4820', 'gutter-line': '#1e1205', 'active-line': 'rgba(255,176,0,0.05)',
    selection: '#4a2e0c', 'error-line': 'rgba(255,80,60,0.25)', 'search-match': 'rgba(255,176,0,0.25)',
    'syn-keyword': '#ffe0a0', 'syn-string': '#ffb000', 'syn-number': '#ff9a3d', 'syn-comment': '#7a5228',
    'syn-function': '#ffd27a', 'syn-def': '#fff0c8', 'syn-property': '#ffbf70', 'syn-punct': '#b07a40',
  },
  synthwave: {
    label: 'Synthwave', base: 'dark',
    bg: '#1a0b2e', panel: '#261447', 'panel-2': '#2f1a5a', 'panel-3': '#45237a', ink: '#f6e7ff', dim: '#9a7cc8', line: '#0c0418',
    accent: '#ff4fd8', 'accent-2': '#36f9f6', dots: 'rgba(255,79,216,0.06)',
    'code-bg': '#12062a', 'code-ink': '#f6e7ff', 'gutter-ink': '#5a4488', 'gutter-line': '#261447', 'active-line': 'rgba(255,79,216,0.06)',
    selection: '#4a2580', 'error-line': 'rgba(249,126,114,0.3)', 'search-match': 'rgba(54,249,246,0.25)',
    'syn-keyword': '#ff4fd8', 'syn-string': '#ffe66d', 'syn-number': '#f97e72', 'syn-comment': '#6d5a99',
    'syn-function': '#36f9f6', 'syn-def': '#fede5d', 'syn-property': '#72f1b8', 'syn-punct': '#b893ce',
  },
  ocean: {
    label: 'Ocean', base: 'dark',
    bg: '#0b1622', panel: '#102233', 'panel-2': '#163049', 'panel-3': '#1f4363', ink: '#dff1ff', dim: '#7aa0c0', line: '#050b12',
    accent: '#5fd3ff', 'accent-2': '#ffcf5f', dots: 'rgba(95,211,255,0.05)',
    'code-bg': '#08121c', 'code-ink': '#d6ecff', 'gutter-ink': '#3a5a78', 'gutter-line': '#102233', 'active-line': 'rgba(95,211,255,0.05)',
    selection: '#1f4363', 'error-line': 'rgba(255,107,107,0.25)', 'search-match': 'rgba(255,207,95,0.25)',
    'syn-keyword': '#ff8fa3', 'syn-string': '#a5e86e', 'syn-number': '#ffcf5f', 'syn-comment': '#4f7090',
    'syn-function': '#5fd3ff', 'syn-def': '#ffe7a3', 'syn-property': '#9fd8ff', 'syn-punct': '#8aa8c0',
  },
};

export const FONTS = {
  vt323: { label: 'VT323 (pixel terminal)', css: "'VT323', monospace", size: 20 },
  plex: { label: 'IBM Plex Mono', css: "'IBM Plex Mono', monospace", size: 15 },
  jetbrains: { label: 'JetBrains Mono', css: "'JetBrains Mono', monospace", size: 15 },
  fira: { label: 'Fira Code', css: "'Fira Code', monospace", size: 15 },
  space: { label: 'Space Mono', css: "'Space Mono', monospace", size: 15 },
  pixel: { label: 'Press Start 2P (chunky!)', css: "'Press Start 2P', monospace", size: 11 },
  system: { label: 'System monospace', css: 'ui-monospace, Menlo, Consolas, monospace', size: 15 },
};

const KEY = 'retromium.settings';
const DEFAULTS = { theme: 'midnight', editorScheme: 'match', font: 'jetbrains', fontSize: 14, uiFont: false, filter: 'none' };

// Screen filters: how the handheld's screen looks (see gfx.js setFilter and the CSS).
export const FILTERS = {
  none: { label: 'Sharp pixels' },
  crt: { label: 'CRT TV (scanlines)' },
  lcd: { label: 'Handheld LCD (ghosting)' },
  dmg: { label: 'Pea-green 4-color' },
};

export function loadSettings() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || '{}');
    // carry over the old dark/light toggle
    if (!saved.theme && localStorage.getItem('retromium.theme') === 'light') saved.theme = 'paper';
    return { ...DEFAULTS, ...saved };
  } catch {
    return { ...DEFAULTS };
  }
}

export function saveSettings(s) {
  localStorage.setItem(KEY, JSON.stringify(s));
}

/**
 * Apply settings to the page. `editorSelector` (CSS) picks what gets the editor color scheme.
 * It's a style rule, not a style on each element, so code boxes made later (the
 * examples in LEARN) get the same colors as the CODE tab too.
 */
export function applySettings(s, editorSelector) {
  const theme = THEMES[s.theme] || THEMES.midnight;
  const root = document.documentElement;
  root.dataset.theme = theme.base;
  for (const [k, v] of Object.entries(theme)) if (k !== 'label' && k !== 'base') root.style.setProperty(`--${k}`, v);

  const scheme = s.editorScheme === 'match' ? null : THEMES[s.editorScheme];
  let rule = document.getElementById('editor-scheme');
  if (!rule) {
    rule = document.createElement('style');
    rule.id = 'editor-scheme';
    document.head.append(rule);
  }
  rule.textContent = scheme ? `${editorSelector} { ${CODE_KEYS.map((k) => `--${k}: ${scheme[k]};`).join(' ')} }` : '';
  const font = FONTS[s.font] || FONTS.vt323;
  root.style.setProperty('--editor-font', font.css);
  root.style.setProperty('--editor-size', `${s.fontSize}px`);
  root.style.setProperty('--editor-line', `${Math.round(s.fontSize * 1.35)}px`);

  // "Use it everywhere": menus, buttons and lessons switch to the same font, for easier reading.
  // The UI was sized for two pixel fonts (tiny Press Start 2P and small-looking VT323), so
  // font-size-adjust (see style.css) scales the new font to a comparable, readable size.
  const everywhere = s.uiFont && s.font !== 'vt323';
  const set = (k, v) => (everywhere ? root.style.setProperty(k, v) : root.style.removeProperty(k));
  set('--pixel', font.css);
  set('--mono', font.css);
  set('--pixel-adjust', '0.85');
  set('--mono-adjust', '0.42');
  root.classList.toggle('ui-font', everywhere);
}

/** Build the settings form inside a container. onChange(newSettings) fires on every change. */
export function settingsForm(s, onChange) {
  const el = document.createElement('div');
  el.className = 'settings-form';
  const opt = (obj, cur, extra = '') => extra + Object.entries(obj)
    .map(([k, v]) => `<option value="${k}"${k === cur ? ' selected' : ''}>${v.label}</option>`).join('');
  el.innerHTML = `
    <label>APP THEME<select data-k="theme">${opt(THEMES, s.theme)}</select></label>
    <label>EDITOR COLORS<select data-k="editorScheme">${opt(THEMES, s.editorScheme, `<option value="match"${s.editorScheme === 'match' ? ' selected' : ''}>Match app theme</option>`)}</select></label>
    <label>FONT<select data-k="font">${opt(FONTS, s.font)}</select></label>
    <label class="check"><input type="checkbox" data-k="uiFont"${s.uiFont ? ' checked' : ''}> USE THIS FONT EVERYWHERE (menus, buttons, lessons), not just in the code editor. Easier to read!</label>
    <label>FONT SIZE <span data-out="size">${s.fontSize}px</span><input type="range" min="10" max="30" data-k="fontSize" value="${s.fontSize}"></label>
    <label>SCREEN FILTER<select data-k="filter">${opt(FILTERS, s.filter)}</select></label>
    <div class="theme-swatches">${Object.entries(THEMES).map(([k, t]) => `<button class="theme-swatch" data-theme-pick="${k}" title="${t.label}" style="background:${t.bg};border-color:${t.accent}"><span style="background:${t.accent}"></span><span style="background:${t['accent-2']}"></span><span style="background:${t['syn-keyword']}"></span></button>`).join('')}</div>`;
  const update = (k, v) => {
    s = { ...s, [k]: v };
    if (k === 'font') { s.fontSize = FONTS[v].size; el.querySelector('[data-k=fontSize]').value = s.fontSize; }
    el.querySelector('[data-out=size]').textContent = `${s.fontSize}px`;
    onChange(s);
  };
  el.addEventListener('input', (e) => {
    const k = e.target.dataset.k;
    if (k) update(k, k === 'fontSize' ? +e.target.value : e.target.type === 'checkbox' ? e.target.checked : e.target.value);
  });
  el.addEventListener('click', (e) => {
    const pick = e.target.closest('[data-theme-pick]')?.dataset.themePick;
    if (pick) { el.querySelector('[data-k=theme]').value = pick; update('theme', pick); }
  });
  return el;
}
