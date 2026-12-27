import { assetPath, mediaKind, mediaTypes, slugify } from './content.mjs';
import { $, el, icon, link, dialog, closeDialog, sizeOf, titleOf, button } from './ui.mjs';

const names = { image: 'Fotos', video: 'Videos', pdf: 'Catálogos' };

export async function checkFile(file, kind) {
  if (!file.size || file.size > 25 * 1024 * 1024) throw new Error('El archivo debe ocupar entre 1 byte y 25 MB.');
  const ext = file.name.split('.').pop().toLowerCase();
  if (!mediaTypes[kind]?.includes(ext)) throw new Error('Elige un archivo de tipo ' + mediaTypes[kind].join(', ') + '.');
  const bytes = new Uint8Array(await file.slice(0, 48).arrayBuffer());
  const chars = String.fromCharCode(...bytes);
  const signatures = {
    jpg: () => chars.startsWith('\xff\xd8\xff'),
    jpeg: () => chars.startsWith('\xff\xd8\xff'),
    webp: () => chars.startsWith('RIFF') && chars.slice(8, 12) === 'WEBP',
    png: () => chars.startsWith('\x89PNG\r\n\x1a\n'),
    avif: () => chars.slice(4, 8) === 'ftyp' && chars.includes('avif'),
    webm: () => chars.startsWith('\x1a\x45\xdf\xa3') && chars.includes('webm'),
    mp4: () => chars.slice(4, 8) === 'ftyp' && !chars.includes('avif'),
    pdf: () => chars.startsWith('%PDF-')
  };
  if (!signatures[ext]()) throw new Error('El contenido del archivo no coincide con su extensión.');
  if (kind === 'image') {
    try {
      const bitmap = await createImageBitmap(file);
      bitmap.close();
    } catch { throw new Error('La imagen no se puede abrir. Prueba con otra foto.'); }
  }
  return '/img/uploads/' + (slugify(file.name.slice(0, -ext.length - 1)).slice(0, 50) || 'archivo') +
    '-' + crypto.randomUUID() + '.' + ext;
}

export function thumbnail(drafts, url, className = 'thumb') {
  const box = el('span', className);
  const source = drafts.url(url);
  if (!source && !drafts.exists(url)) {
    box.append(icon('medios'));
    return box;
  }
  const kind = mediaKind(url);
  if (kind === 'image' || url === '/favicon.ico') {
    const img = el('img');
    img.alt = '';
    img.loading = 'lazy';
    img.src = source;
    box.append(img);
  } else {
    box.append(icon(kind === 'pdf' ? 'paginas' : 'video'), kind === 'pdf' ? 'PDF' : 'Video');
  }
  return box;
}

export function library(root, drafts, kind, pick) {
  const filter = el('div', 'library-tools');
  const search = el('input');
  search.type = 'search';
  search.placeholder = 'Buscar por nombre de archivo';
  search.setAttribute('aria-label', 'Buscar archivos');
  const select = el('select');
  select.setAttribute('aria-label', 'Tipo de archivo');
  select.add(new Option('Todos los formatos', ''));
  for (const [value, label] of Object.entries(names)) select.add(new Option(label, value));
  if (kind) select.value = kind;
  filter.append(search);
  if (!kind) filter.append(select);
  const grid = el('div', 'library-grid');
  const count = el('p', 'muted');
  const render = () => {
    const all = new Map([...drafts.uploads, ...drafts.snapshot.media]);
    const term = search.value.toLowerCase().trim();
    grid.replaceChildren();
    for (const [url, file] of all) {
      const format = mediaKind(url);
      if (!assetPath(url, format) || (select.value && select.value !== format) || !decodeURIComponent(url).toLowerCase().includes(term)) continue;
      const href = drafts.url(url);
      const tile = pick ? button('', () => pick(url), 'asset') : href ? link('', href, 'asset') : el('div', 'asset');
      const label = titleOf(url);
      tile.title = label;
      tile.append(thumbnail(drafts, url, 'asset-preview'), el('strong', '', label),
        el('span', 'muted', (drafts.uploads.has(url) ? 'Borrador · ' : !href ? 'Solo referencia · ' : '') + sizeOf(file.size)));
      grid.append(tile);
    }
    count.textContent = grid.children.length === 1 ? '1 archivo' : grid.children.length + ' archivos';
    if (!grid.children.length) grid.append(el('p', 'muted', 'No hay resultados para esta búsqueda.'));
  };
  search.addEventListener('input', render);
  select.addEventListener('change', render);
  root.append(filter, count, grid);
  render();
}

export function chooseFile(drafts, type, select) {
  const kind = type === 'icon' ? 'image' : type;
  const input = el('input');
  input.type = 'file';
  input.hidden = true;
  input.accept = mediaTypes[kind].map(ext => '.' + ext).join(',');
  const upload = button('Añadir archivo', () => input.click(), 'primary', 'upload');
  const body = dialog('Elegir archivo', upload);
  $('dialog').className = 'wide';
  const message = el('p', 'muted', drafts.snapshot.local ? 'Hasta 25 MB por archivo. Se guardará en este navegador.' :
    'Hasta 25 MB por archivo. Se subirá a GitHub al publicar el contenido.');
  body.append(input, message);
  const choose = url => {
    closeDialog();
    select(url);
  };
  library(body, drafts, kind, choose);
  input.onchange = async () => {
    const file = input.files[0];
    if (!file) return;
    upload.disabled = true;
    $('dialog-close').disabled = true;
    $('dialog').oncancel = event => event.preventDefault();
    body.inert = true;
    message.textContent = 'Comprobando el archivo…';
    try {
      const url = await checkFile(file, kind);
      await drafts.attach(url, file);
      choose(url);
    } catch (error) {
      message.className = 'error';
      message.textContent = error.name === 'QuotaExceededError' ? 'No hay espacio para guardar este archivo en el navegador.' : error.message;
      input.value = '';
      body.scrollTop = 0;
    } finally {
      body.inert = false;
      upload.disabled = false;
      $('dialog-close').disabled = false;
      $('dialog').oncancel = null;
    }
  };
}
