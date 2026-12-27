const paths = {
  menu: 'M3 6h18M3 12h18M3 18h18',
  inicio: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  proyectos: 'M2 21h20m-17 0V3h10v18m0-13h5v13M8 7h1m2 0h1M8 11h1m2 0h1M8 15h1m2 0h1',
  paginas: 'M5 3h10l4 4v14H5zM14 3v5h5M9 12h6m-6 4h6',
  personalizar: 'M3 4h18v16H3zM3 9h18M10 9v11M6 6.5h.2M9 6.5h.2',
  diseno: 'M12 3a9 9 0 1 0 0 18c1.9 0 3-1.8 2.2-3.2-.7-1.4.1-2.8 1.8-2.8h2a3 3 0 0 0 3-3 9 9 0 0 0-9-9ZM7 12h.6M9 8h.6m4-.8h.6M17 10h.6',
  orden: 'M3 5h12v5H3zM3 14h12v5H3zM20 4v16m-2-14 2-2 2 2m-4 12 2 2 2-2',
  ficha: 'M3 3h18v18H3zM7 7h10M7 11h10M7 15h5',
  correo: 'M3 5h18v14H3zM3 6l9 7 9-7',
  medios: 'M3 4h18v16H3zM3 17l6-6 4 4 3-3 5 5M16 8a1 1 0 1 1-2 0 1 1 0 1 1 2 0',
  sitio: 'M3 7h5m4 0h9M3 17h9m4 0h5M8 5h4v4H8zm4 10h4v4h-4z',
  plus: 'M12 4v16M4 12h16',
  arrow: 'M4 12h16m-6-6 6 6-6 6',
  back: 'M20 12H4m6-6-6 6 6 6',
  edit: 'M4 16 16 4l4 4L8 20H4zM13 7l4 4M12 20h8',
  upload: 'M12 16V3M6 9l6-6 6 6M4 14v6h16v-6',
  down: 'M12 4v16m-6-6 6 6 6-6',
  up: 'M12 20V4M6 10l6-6 6 6',
  trash: 'M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
  video: 'M3 5h13v14H3zM16 10l5-3v10l-5-3',
  ok: 'M4 12l5 5L20 6',
  link: 'M13 4h7v7m0-7L9 15m1-10H4v15h15v-6',
  search: 'M16 16l5 5M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0'
};

export const $ = id => document.getElementById(id);
export function el(tag, className = '', text = '') {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== '') node.textContent = text;
  return node;
}
export function icon(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const path = document.createElementNS(svg.namespaceURI, 'path');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.classList.add('icon');
  path.setAttribute('d', paths[name]);
  svg.append(path);
  return svg;
}
export function button(label, run, className = 'secondary', symbol = '') {
  const node = el('button', className, label);
  node.type = 'button';
  if (symbol) node.prepend(icon(symbol));
  node.addEventListener('click', run);
  return node;
}
export function iconButton(label, symbol, run) {
  const node = button('', run, 'icon-button', symbol);
  node.title = label;
  node.setAttribute('aria-label', label);
  return node;
}
export function link(label, href, className = '') {
  const node = el('a', className, label.replace(/ ↗$/, ''));
  if (label.endsWith(' ↗')) node.append(icon('link'));
  node.href = href;
  if (!href.startsWith('#')) {
    node.target = '_blank';
    node.rel = 'noopener noreferrer';
  }
  return node;
}
export function dialog(title, ...actions) {
  $('dialog-title').textContent = title;
  $('dialog-content').replaceChildren();
  $('dialog-actions').replaceChildren(...actions);
  $('dialog').className = '';
  $('dialog-close').disabled = false;
  $('dialog').oncancel = null;
  if (!$('dialog').open) $('dialog').showModal();
  $('dialog-content').scrollTop = 0;
  return $('dialog-content');
}
export const closeDialog = () => $('dialog').close();
export const cancel = () => button('Cancelar', closeDialog);
export function notice(text, bad = false) {
  $('notice').hidden = !text;
  $('notice').className = bad ? 'warning' : '';
  $('notice').textContent = text;
}
export function heading(section, title, ...actions) {
  const row = el('div', 'page-head');
  const col = el('div');
  const controls = el('div', 'buttons');
  col.append(el('p', 'eyebrow', section), el('h1', '', title));
  controls.append(...actions);
  row.append(col, controls);
  return row;
}
export const titleOf = path => decodeURIComponent(path.split('/').at(-1));
export const sizeOf = bytes => bytes > 1024 * 1024 ? (bytes / (1024 * 1024)).toFixed(1) + ' MB' : Math.ceil(bytes / 1024) + ' KB';
