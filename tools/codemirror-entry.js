// Everything the code editor needs from CodeMirror, bundled into vendor/codemirror.js
// by `npm run vendor`. The app loads that one file, so there's no build step at runtime.
export { EditorView, keymap, Decoration, lineNumbers, highlightActiveLine, highlightActiveLineGutter, drawSelection } from '@codemirror/view';
export { EditorState, Compartment, StateEffect, StateField, Prec } from '@codemirror/state';
export { basicSetup } from 'codemirror';
export { indentWithTab } from '@codemirror/commands';
export { javascript } from '@codemirror/lang-javascript';
export { HighlightStyle, syntaxHighlighting, indentUnit } from '@codemirror/language';
export { tags } from '@lezer/highlight';
export { vim, Vim, getCM } from '@replit/codemirror-vim';
// code hints: autocomplete with docs, hover tooltips, argument helper
export { hoverTooltip, showTooltip } from '@codemirror/view';
export { snippetCompletion } from '@codemirror/autocomplete';
export { javascriptLanguage } from '@codemirror/lang-javascript';
export { syntaxTree } from '@codemirror/language';
