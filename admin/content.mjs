import { anchors, pages, projectPath, projectSpec, read } from './schema.mjs';

// Nunca se deriva una ruta de escritura de una URL o de un título sin validar.
const reserved = new Set([
  'admin', 'editorial', 'api', 'assets', 'contenido', 'docum', 'img', 'videos', 'css', 'js', 'index',
  '404', 'sitemap', 'project-index', 'hero', 'coleccion', 'contacto', 'ubicaciones',
  'manifesto', 'proyectos', 'constructor', 'prototype', 'reserva-90', 'oporto-tower',
  'itaca', 'marduk', 'readme', 'nombre', 'telefono', 'email', 'interes', 'proyecto', 'mensaje',
  'collection-title', 'hero-sound-toggle', 'hero-video-bg', 'lead-form', 'progress-bar',
  'lux-modal-close-btn', 'lux-modal-desc', 'lux-modal-tag', 'lux-project-galleries-data',
  'modal-counter', 'modal-imagen', 'modal-proyecto', 'modal-titulo', 'private-compare-contact',
  'private-compare-message', 'private-compare-options', 'private-compare-results', 'private-compare-title',
  'private-purpose', 'private-search', 'private-whatsapp', 'signature-empty', 'signature-filter-count',
  'signature-pause', 'signature-preview-message', 'signature-saved-count', 'signature-saved-filter', 'signature-title'
]);

export function slugify(name) {
  return name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

export function projectSlug(path) {
  const id = /^editorial\/proyectos\/([a-z0-9]+(?:-[a-z0-9]+)*)\.md$/.exec(path)?.[1];
  if (!id || id.length > 70 || reserved.has(id)) return '';
  return id === 'oporto' ? 'oporto-tower' : id;
}

export function fileSpec(path) {
  return projectSlug(path) ? projectSpec : pages.find(page => page.path === path);
}

export function parseEntry(source, yaml) {
  const doc = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)([\s\S]*)$/.exec(source);
  if (!doc || source.length > 250000) throw new Error('Archivo de contenido inválido.');
  const value = yaml.load(doc[1], { schema: yaml.JSON_SCHEMA });
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Contenido inválido.');
  if (doc[2].trim()) value.body = doc[2].trim();
  return value;
}

export function serializeEntry({ body, ...data }, yaml) {
  return '---\n' + yaml.dump(data, { lineWidth: 108, noRefs: true }) + '---\n' +
    (body?.trim() ? '\n' + body.trim() + '\n' : '');
}

export const mediaTypes = {
  image: ['jpg', 'jpeg', 'png', 'webp', 'avif'],
  video: ['mp4', 'webm'],
  pdf: ['pdf']
};

export function mediaKind(path) {
  const ext = path.split('.').pop().toLowerCase();
  return Object.keys(mediaTypes).find(key => mediaTypes[key].includes(ext));
}

export function assetPath(path, kind) {
  if (typeof path !== 'string') return '';
  if (kind === 'icon' && path === '/favicon.ico') return path;
  const type = kind === 'icon' ? 'image' : kind;
  const dir = { image: /^\/img\//, pdf: /^\/(?:docum|img\/uploads)\//, video: /^\/(?:videos|img\/uploads)\// };
  if (!dir[type]?.test(path) || mediaKind(path) !== type) return '';
  // Los recursos heredados de Reserva 90 contienen un espacio en la carpeta.
  const segments = path.replaceAll('%20', ' ').slice(1).split('/');
  if (segments.some(part => !/^[a-z0-9_-][a-z0-9_. -]*$/i.test(part) || part.endsWith(' '))) return '';
  return '/' + segments.map(encodeURIComponent).join('/');
}

export function validTour(value) {
  return /^https:\/\/tour\.panoee\.(net|com)\/(iframe\/)?[\w-]+\/?$/.test(value);
}

function validUrl(value, type, key) {
  if (!/^https:\/\/[^\s\\]+$/.test(value)) return false;
  try {
    const url = new URL(value);
    if (url.username || url.password || url.port) return false;
    if (type === 'map') return url.hostname === 'www.google.com' && url.pathname === '/maps/embed' && url.searchParams.has('pb');
    const domain = key.split('.')[1] + '.com';
    return url.hostname === domain || url.hostname === 'www.' + domain;
  } catch { return false; }
}

function fieldError(field, value, exists) {
  const { key, type, optional } = field;
  if (value === '' || value == null) return optional ? '' : 'Completa este campo.';
  if (type === 'boolean') return typeof value === 'boolean' ? '' : 'Elige sí o no.';
  if (type === 'number') return Number.isInteger(value) && value >= 0 && value <= 9999 ? '' : 'Escribe un número entero entre 0 y 9999.';
  if (type === 'gallery') {
    if (!Array.isArray(value) || !value.length || value.length > 60) return 'Añade de 1 a 60 fotografías.';
    for (const [i, item] of value.entries()) {
      const path = assetPath(item?.path, 'image');
      if (!path || !exists(path)) return 'Selecciona una imagen válida para la foto ' + (i + 1) + '.';
      if (typeof item.caption !== 'string' || !item.caption.trim() || item.caption.length > 180) return 'Añade un pie de foto de hasta 180 caracteres a la foto ' + (i + 1) + '.';
    }
    return '';
  }
  if (typeof value !== 'string' || !value.trim() || value.length > (type === 'textarea' ? 8000 : type === 'map' ? 3000 : 500)) {
    return 'Revisa el contenido y su longitud.';
  }
  if (type in mediaTypes || type === 'icon') {
    const path = assetPath(value, type);
    if (!path || !exists(path)) return 'Selecciona un archivo válido de la biblioteca.';
  }
  if (key === 'sector' && !slugify(value.split('·')[0])) return 'Escribe un nombre de sector con letras o números.';
  if (type === 'anchor' && !anchors.includes(value)) return 'Selecciona una sección de la web.';
  if (type === 'phone' && !/^[1-9]\d{7,14}$/.test(value)) return 'Usa entre 8 y 15 dígitos con código de país, sin espacios.';
  if (type === 'email' && !/^[\w.+-]+@[\w.-]+\.[a-z]{2,}$/i.test(value)) return 'Escribe un correo válido.';
  if (type === 'tour' && !validTour(value)) return 'Usa una URL de tour.panoee.net o tour.panoee.com.';
  if ((type === 'social' || type === 'map') && !validUrl(value, type, key)) return 'Revisa la dirección HTTPS del servicio.';
  return '';
}

// La validación se usa tanto en el navegador como en la compilación de Pages.
export function validate(entries, exists) {
  const issues = [];
  for (const page of pages) {
    if (!entries.has(page.path)) issues.push({ path: page.path, message: 'Falta la sección ' + page.label + '.' });
  }
  let visible = 0;
  for (const [path, entry] of entries) {
    const spec = fileSpec(path);
    if (!spec) {
      issues.push({ path, message: 'Ruta de contenido inválida.' });
      continue;
    }
    if (spec === projectSpec && entry.visible) visible++;
    const check = (field, key) => {
      const message = fieldError(field, read(entry, key), exists);
      if (message) issues.push({ path, key, message: field.label + (key.startsWith('en.') ? ' (EN)' : '') + '. ' + message });
    };
    for (const field of spec.fields) check(field, field.key);
    for (const field of spec.copy) {
      check(field, field.key);
      check(field, 'en.' + field.key);
    }
  }
  if (!visible) issues.push({ path: projectPath, message: 'Mantén al menos un proyecto visible en la colección.' });
  return issues;
}

export function mediaReferences(path, entry) {
  const paths = new Set();
  for (const field of fileSpec(path).fields) {
    if (field.type === 'gallery') {
      for (const item of entry.gallery) paths.add(item.path);
    } else if (field.type in mediaTypes || field.type === 'icon') {
      const value = read(entry, field.key);
      if (value) paths.add(value);
    }
  }
  return paths;
}
