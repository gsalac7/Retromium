// A game still runs as a single script. Store just the tab boundaries next to
// that script, so older players and exports can use the same code unchanged.
const separator = '\n;\n';
export function splitFiles(cart) {
  const single = [{ name: 'main.js', text: cart.code }];
  if (!Array.isArray(cart.files) || cart.files.length < 2) return single;
  const files = [];
  const names = new Set();
  let from = 0;
  for (const entry of cart.files) {
    if (!entry || !/^[a-zA-Z0-9_-]{1,28}\.js$/.test(entry.name) || typeof entry.name !== 'string'
        || names.has(entry.name.toLowerCase()) || !Number.isSafeInteger(entry.length) || entry.length < 0) return single;
    const end = from + entry.length;
    if (end > cart.code.length || (files.length && cart.code.slice(from - separator.length, from) !== separator)) return single;
    files.push({ name: entry.name, text: cart.code.slice(from, end) });
    names.add(entry.name.toLowerCase());
    from = end + separator.length;
  }
  return from === cart.code.length + separator.length && files[0].name === 'main.js' ? files : single;
}

export function joinFiles(cart, files) {
  cart.code = files.map(f => f.text).join(separator);
  if (files.length === 1) delete cart.files;
  else cart.files = files.map(f => ({ name: f.name, length: f.text.length }));
}

export function locate(files, line) {
  let offset = 0;
  for (let i = 0; i < files.length; i++) {
    const count = files[i].text.split('\n').length;
    if (line <= offset + count + 1 || i === files.length - 1) {
      return { index: i, line: Math.max(1, Math.min(count, line - offset)) };
    }
    offset += count + 1;
  }
}
