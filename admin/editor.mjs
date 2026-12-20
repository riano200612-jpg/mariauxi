import { anchors, projectSpec, read, write } from './schema.mjs';
import { fileSpec, mediaKind, projectSlug } from './content.mjs';
import { chooseFile, thumbnail } from './media.mjs';
import { button, el, heading, icon, iconButton, link, titleOf } from './ui.mjs';

function mediaField(field, value, drafts, update) {
  const row = el('div', 'media-field');
  function paint() {
    const current = el('div', 'file-current');
    const actions = el('div', 'buttons');
    const pick = button(value ? 'Cambiar' : 'Elegir archivo', () => chooseFile(drafts, field.type, set));
    pick.setAttribute('aria-label', (value ? 'Cambiar ' : 'Elegir archivo para ') + field.label);
    if (value) {
      const url = drafts.url(value);
      current.append(thumbnail(drafts, value), url ? link(titleOf(value), url) : el('span', 'error', 'Vuelve a elegir el archivo'));
    }
    actions.append(pick);
    if (field.optional && value) actions.append(iconButton('Quitar ' + field.label, 'trash', () => set('')));
    row.replaceChildren(current, actions);
  }
  function set(next) {
    value = next;
    update(next);
    paint();
  }
  paint();
  return row;
}

function galleryField(photos, drafts, update) {
  const box = el('div', 'gallery-box');
  const paint = focus => {
    box.replaceChildren();
    photos.forEach((photo, index) => {
      const row = el('div', 'photo-row');
      const change = button('', () => chooseFile(drafts, 'image', url => {
        photo.path = url;
        save(index);
      }), 'pick-image');
      change.setAttribute('aria-label', 'Cambiar foto ' + (index + 1));
      change.append(thumbnail(drafts, photo.path));
      const text = el('input');
      text.setAttribute('aria-label', 'Pie de foto ' + (index + 1));
      text.placeholder = 'Describe esta fotografía';
      text.maxLength = 180;
      text.value = photo.caption;
      text.oninput = () => { photo.caption = text.value; update(photos); };
      const move = delta => {
        photos.splice(index + delta, 0, ...photos.splice(index, 1));
        save(index + delta);
      };
      const up = iconButton('Subir foto ' + (index + 1), 'up', () => move(-1));
      const down = iconButton('Bajar foto ' + (index + 1), 'down', () => move(1));
      up.disabled = index === 0;
      down.disabled = index === photos.length - 1;
      const remove = iconButton('Quitar foto ' + (index + 1), 'trash', () => {
        photos.splice(index, 1);
        save(Math.min(index, photos.length - 1));
      });
      const actions = el('div', 'buttons');
      actions.append(up, down, remove);
      row.append(change, text, actions);
      box.append(row);
    });
    if (photos.length < 60) box.append(button('Añadir fotografía', () => chooseFile(drafts, 'image', url => {
      photos.push({ path: url, caption: '' });
      save(photos.length - 1);
    }), 'secondary', 'plus'));
    if (focus >= 0) box.children[focus]?.querySelector('input')?.focus();
  };
  function save(index) {
    update(photos);
    paint(index);
  }
  paint();
  return box;
}

function formField(field, key, entry, drafts, save) {
  const value = read(entry, key);
  const row = el('div', 'field field-' + field.type);
  row.dataset.field = key;
  const update = next => { write(entry, key, next); save(); };
  const label = el('label', '', field.label);
  if (field.optional) label.append(el('small', '', ' Opcional'));
  let input;
  if (field.type === 'gallery') {
    input = galleryField(value, drafts, update);
  } else if (['video', 'image', 'pdf', 'icon'].includes(field.type)) {
    input = mediaField(field, value, drafts, update);
  } else if (field.type === 'anchor') {
    const names = ['Colección', 'Contacto', 'Comparador', 'Historia', 'Ubicaciones'];
    input = el('select');
    anchors.forEach((anchor, i) => input.add(new Option(names[i], anchor)));
    input.value = value;
    input.onchange = () => update(input.value);
  } else if (field.type === 'boolean') {
    input = el('input');
    input.type = 'checkbox';
    input.checked = value;
    input.onchange = () => update(input.checked);
  } else {
    const long = field.type === 'textarea' || field.type === 'headline';
    input = el(long ? 'textarea' : 'input');
    if (long) input.rows = field.type === 'headline' ? 2 : 4;
    if (field.type === 'number') {
      input.type = 'number';
      input.min = '0';
      input.max = '9999';
    } else {
      input.maxLength = field.type === 'textarea' ? 8000 : field.type === 'map' ? 3000 : 500;
      if (field.type === 'phone') input.inputMode = 'tel';
      if (field.type === 'email') input.type = 'email';
      if (['social', 'map', 'tour'].includes(field.type)) input.type = 'url';
    }
    input.value = value ?? '';
    input.oninput = () => update(field.type === 'number' && input.value !== '' ? input.valueAsNumber : input.value);
  }
  input.id = 'field-' + key.replaceAll('.', '-');
  if (input.tagName === 'DIV') {
    label.id = input.id + '-label';
    input.setAttribute('role', 'group');
    input.setAttribute('aria-labelledby', label.id);
  } else {
    label.htmlFor = input.id;
    if (!field.optional && field.type !== 'boolean') input.required = true;
  }
  if (field.type === 'boolean') row.append(input, label);
  else row.append(label, input);
  const help = field.type === 'headline' ? 'Usa *asteriscos* para cursiva y Enter para cambiar de línea.' : field.hint;
  if (help) {
    const hint = el('small', 'hint', help);
    hint.id = input.id + '-hint';
    input.setAttribute('aria-describedby', hint.id);
    row.append(hint);
  }
  return row;
}

function formatted(tag, text) {
  const node = el(tag);
  for (const part of (text || '').split(/(\n|\*[^*\n]+\*)/g)) {
    if (part === '\n') node.append(el('br'));
    else if (part.length > 2 && part.startsWith('*') && part.endsWith('*')) node.append(el('em', '', part.slice(1, -1)));
    else node.append(part);
  }
  return node;
}

function preview(box, path, entry, drafts, lang) {
  const page = fileSpec(path);
  const copy = lang === 'en' ? entry.en : entry;
  const card = el('div', 'preview-card');
  if (entry.cover || entry.poster || entry.seo?.image) {
    card.append(thumbnail(drafts, entry.cover || entry.poster || entry.seo.image, 'preview-photo'));
  }
  const content = el('div', 'preview-content');
  if (page === projectSpec) {
    content.append(el('p', 'eyebrow', [entry.sector, entry.ciudad].filter(Boolean).join(' · ')),
      el('h3', '', entry.title), formatted('p', entry.descripcion));
    const facts = [entry.area, entry.habitaciones && entry.habitaciones + ' alcobas', entry.banos && entry.banos + ' baños'];
    if (entry.mostrar_comercial) facts.push(entry.precio, entry.estado);
    content.append(el('p', 'muted', facts.filter(Boolean).join(' · ')));
    if (entry.mostrar_detalle) content.append(formatted('p', entry.body));
    const strip = el('div', 'preview-strip');
    for (const photo of entry.gallery) {
      const thumb = thumbnail(drafts, photo.path);
      thumb.title = photo.caption;
      strip.append(thumb);
    }
    content.append(strip);
    if (!entry.visible) content.append(el('p', 'badge', 'Oculto en la web'));
  } else if (page.id === 'sitio') {
    content.append(el('p', 'eyebrow', entry.nombre_marca), el('h3', '', entry.seo.title), el('p', '', entry.seo.description));
  } else {
    for (const field of page.copy) {
      const title = field.key === 'titulo' || field.type === 'headline';
      content.append(formatted(title ? 'h3' : 'p', copy[field.key]));
    }
    if (entry.email) content.append(el('p', '', entry.email + ' · +' + entry.telefono));
    if (entry.visible === false) content.append(el('p', 'badge', 'Oculto en la web'));
  }
  card.append(content);
  const previousVideo = box.querySelector('video');
  box.replaceChildren(el('p', 'eyebrow', 'Vista previa'), card);
  if (entry.video && mediaKind(entry.video) === 'video' && drafts.url(entry.video)) {
    const url = drafts.url(entry.video);
    const video = previousVideo?.getAttribute('src') === url ? previousVideo : el('video');
    video.controls = true;
    video.playsInline = true;
    video.preload = 'none';
    if (video !== previousVideo) video.src = url;
    if (entry.poster || entry.poster_video || entry.cover) video.poster = drafts.url(entry.poster || entry.poster_video || entry.cover);
    box.append(video);
  }
  if (entry.pdf && drafts.url(entry.pdf)) box.append(link('Abrir catálogo ↗', drafts.url(entry.pdf), 'text-button'));
}

export function editor({ root, path, drafts, save, discard, lang = 'es' }) {
  const spec = fileSpec(path);
  const project = spec === projectSpec;
  const entry = structuredClone(drafts.get(path));
  const back = link(project ? 'Proyectos' : 'Páginas', project ? '#proyectos' : '#paginas', 'back');
  back.prepend(icon('back'));
  const area = el('div', 'editor-layout');
  const form = el('div', 'editor-fields');
  const panel = el('aside', 'live-preview');
  panel.setAttribute('aria-label', 'Vista previa');
  const paint = () => preview(panel, path, entry, drafts, lang);
  const reset = button('Descartar cambios', () => discard(path), 'text-button');
  reset.disabled = !drafts.changes.has(path);
  function changed() {
    save(path, entry);
    reset.disabled = !drafts.changes.has(path);
    paint();
  }
  const target = project ? '/' + projectSlug(path) + '/' : '/#' + spec.anchor;
  const controls = [];
  if (drafts.snapshot.entries.has(path) && drafts.snapshot.entries.get(path).visible !== false) {
    controls.push(link('Ver en la web ↗', target, 'secondary'));
  }
  controls.push(reset);
  root.append(back, heading(project ? 'Proyecto' : 'Página', project ? entry.title : spec.label, ...controls));
  if (project) form.append(el('p', 'muted', 'Dirección permanente · mariauxi.com' + target));
  if (drafts.conflicts.has(path)) {
    form.append(el('p', 'error', 'Este contenido cambió en GitHub. Compara las versiones en «Revisar cambios».'));
  }
  if (spec.copy.length) {
    const langButtons = el('div', 'languages');
    const copyFields = el('div', 'field-list');
    function switchLanguage(code) {
      lang = code;
      for (const btn of langButtons.children) btn.setAttribute('aria-pressed', String(btn.lang === code));
      copyFields.replaceChildren(...spec.copy.map(field => formField(field, (code === 'en' ? 'en.' : '') + field.key, entry, drafts, changed)));
      paint();
    }
    for (const [code, name] of [['es', 'Español'], ['en', 'English']]) {
      const btn = button(name, () => switchLanguage(code), '');
      btn.lang = code;
      langButtons.append(btn);
    }
    form.append(langButtons, copyFields);
    switchLanguage(lang);
  }
  const groups = project ? {
    title: 'Datos principales', cover: 'Imágenes', pdf: 'Catálogo, recorrido y video',
    area: 'Características', 'seo.title': 'Buscadores'
  } : { [spec.fields[0]?.key]: spec.id === 'sitio' ? 'Identidad' : 'Configuración para ambos idiomas',
    'seo.title': 'Buscadores', 'redes.linkedin': 'Redes sociales' };
  const fields = el('div', 'field-list');
  for (const field of spec.fields) {
    if (groups[field.key]) fields.append(el('h2', 'field-heading', groups[field.key]));
    fields.append(formField(field, field.key, entry, drafts, changed));
  }
  if (spec.fields.length) form.append(fields);
  form.append(el('p', 'muted', 'Los cambios se guardan en este navegador. Usa «Revisar cambios» para publicarlos.'));
  area.append(form, panel);
  root.append(area);
  paint();
}
