// Workspace controls. Keep the same editor and canvas mounted when switching
// views so the cursor, undo history and running game survive a resize.
export function setupWorkspace() {
  const preview = document.querySelector('#preview-toggle');
  const compact = matchMedia('(max-width: 900px)');
  const guide = document.querySelector('#reference');
  const toggle = document.querySelector('#reference-toggle');
  const search = guide.querySelector('input');
  let previewOnly = false;
  let hidden = false;
  let autoHide = false;
  // Leave room for the tile picker and palettes on smaller laptops.
  const laptop = matchMedia('(max-width: 1399px)');
  const smallLaptop = matchMedia('(max-width: 1199px)');
  smallLaptop.onchange = () => { fitTools(); update(); };
  function fitTools() {
    const panel = document.querySelector('.panel:not([hidden])');
    const artwork = panel?.matches('#panel-map, #panel-sprites');
    const audio = panel?.matches('#panel-music, #panel-sfx');
    autoHide = !document.body.classList.contains('running')
      && ((laptop.matches && artwork) || (smallLaptop.matches && audio));
  }
  let expanded = !laptop.matches;
  laptop.onchange = () => {
    expanded = !laptop.matches;
    fitTools();
    update();
  };

  function update() {
    const visible = compact.matches ? previewOnly : !(hidden || autoHide);
    document.body.classList.toggle('preview-off', !visible);
    document.body.classList.toggle('preview-only', compact.matches && visible);
    const inspector = document.querySelector('#variables');
    const anchor = compact.matches && visible && !document.querySelector('#panel-code').hidden
      ? document.querySelector('.device') : document.querySelector('#line-guide');
    if (inspector.nextElementSibling !== anchor) anchor.before(inspector);
    const learning = !document.querySelector('#panel-learn').hidden;
    preview.textContent = compact.matches && visible ? (learning ? 'LESSON' : 'EDIT') : 'PREVIEW';
    preview.setAttribute('aria-expanded', visible);
    preview.title = visible ? 'Hide preview' : 'Show game preview';
    guide.hidden = !expanded;
    document.querySelector('#split-code').hidden = !expanded;
    toggle.setAttribute('aria-expanded', expanded);
    window.dispatchEvent(new Event('resize'));
  }

  preview.onclick = () => {
    if (compact.matches) previewOnly = !previewOnly;
    else { hidden = !(hidden || autoHide); autoHide = false; }
    update();
  };
  compact.onchange = () => {
    previewOnly = document.body.classList.contains('running');
    update();
  };
  toggle.onclick = () => {
    expanded = !expanded;
    update();
    if (expanded) search.focus();
  };
  guide.querySelector('button[aria-label="Close reference"]').onclick = () => {
    expanded = false;
    update();
    toggle.focus();
  };

  // Each heading and its example form one topic. Search opens matching
  // topics temporarily, then restores the reader's choices when cleared.
  const topics = Array.from(guide.querySelectorAll('h3'), (heading, i) => {
    const content = heading.nextElementSibling;
    const group = document.createElement('details');
    const title = document.createElement('summary');
    title.textContent = heading.textContent;
    heading.replaceWith(group);
    group.append(title, content);
    group.open = i < 3;
    return { group, text: group.textContent.toLowerCase() };
  });
  let filtering = false;
  search.oninput = () => {
    const query = search.value.trim().toLowerCase();
    for (const topic of topics) {
      if (!filtering) topic.open = topic.group.open;
      topic.group.hidden = !topic.text.includes(query);
      topic.group.open = query ? !topic.group.hidden : topic.open;
    }
    filtering = !!query;
    guide.querySelector('[role=status]').hidden = topics.some(t => !t.group.hidden);
    guide.scrollTop = 0;
  };
  update();
  return {
    edit() { previewOnly = false; fitTools(); update(); },
    play() { autoHide = false; hidden = false; previewOnly = true; update(); },
  };
}
