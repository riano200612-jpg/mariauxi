import { anchors, projectSpec, read, write } from './schema.mjs';
import { fileSpec, mediaKind, projectSlug } from './content.mjs';
import { chooseFile, thumbnail } from './media.mjs';
import { colorField, highlightPalette, optionPreview, palette, partsField, related, sampleLabels } from './customize.mjs';
import { configPath, projectText } from './options.mjs';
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
      const unavailable = drafts.exists(value) ? el('span', 'muted', titleOf(value) + ' · Solo referencia') : el('span', 'error', 'Vuelve a elegir el archivo');
      current.append(thumbnail(drafts, value), url ? link(titleOf(value), url) : unavailable);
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
  if (field.type === 'parts') {
    input = partsField(field, value, drafts, update, mediaField);
  } else if (field.type === 'select') {
    input = el('select');
    for (const [option, name] of Object.entries(field.choices)) input.add(new Option(name, option));
    input.value = value;
    input.onchange = () => update(input.value);
  } else if (field.type === 'color') {
    input = colorField(field, value, update);
  } else if (field.type === 'gallery') {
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
      if (field.type === 'subject') input.maxLength = 120;
      if (field.type === 'formId') {
        input.maxLength = 24;
        input.autocomplete = 'off';
        input.spellcheck = false;
        input.autocapitalize = 'none';
      }
      if (key.startsWith('textos.')) input.placeholder = drafts.get(configPath('fichas'))[key.slice(7)];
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
  if (page.settings) return optionPreview(box, page, entry, drafts, formatted);
  const copy = lang === 'en' ? entry.en : entry;
  const card = el('div', 'preview-card');
  if (entry.cover || entry.poster || entry.seo?.image) {
    card.append(thumbnail(drafts, entry.cover || entry.poster || entry.seo.image, 'preview-photo'));
  }
  const content = el('div', 'preview-content');
  if (page === projectSpec) {
    content.append(el('p', 'eyebrow', [entry.sector, entry.ciudad].filter(Boolean).join(' · ')),
      el('h3', '', entry.title), formatted('p', entry.descripcion));
    const common = drafts.get(configPath('fichas'));
    const label = key => projectText(common, entry, key);
    const facts = [entry.area];
    for (const [count, key] of [[entry.habitaciones, 'alcoba'], [entry.banos, 'bano'], [entry.parqueaderos, 'parqueadero']]) {
      if (count) facts.push(count + ' ' + label(key + (count === 1 ? '' : 's')));
    }
    if (entry.mostrar_comercial) facts.push(entry.precio && label('desde') + ' ' + entry.precio, entry.estado);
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
    if (entry.textos) sampleLabels(content, common, entry, formatted);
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

export function editor({ root, path, drafts, save, discard, previewLocal, lang = 'es' }) {
  const spec = fileSpec(path);
  const project = spec === projectSpec;
  const entry = structuredClone(drafts.get(path));
  const back = link(project ? 'Proyectos' : spec.settings ? 'Personalizar' : 'Páginas',
    project ? '#proyectos' : spec.settings ? '#personalizar' : '#paginas', 'back');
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
    if (spec.id === 'apariencia') highlightPalette(form, entry);
    reset.disabled = !drafts.changes.has(path);
    paint();
  }
  const target = project ? '/' + projectSlug(path) + '/' : '/#' + spec.anchor;
  const controls = [];
  if (previewLocal) {
    controls.push(button('Vista local', () => previewLocal(drafts, project ? projectSlug(path) : ''), 'secondary'));
  } else if (!spec.settings && drafts.snapshot.entries.has(path) && drafts.snapshot.entries.get(path).visible !== false) {
    controls.push(link('Ver en la web ↗', target, 'secondary'));
  }
  controls.push(reset);
  root.append(back, heading(project ? 'Proyecto' : spec.settings ? 'Personalizar' : 'Página', project ? entry.title : spec.label, ...controls));
  if (project) form.append(el('p', 'muted', 'Dirección permanente · mariauxi.com' + target));
  if (spec.settings) form.append(el('p', 'muted', spec.note));
  if (spec.id === 'envios') {
    form.append(related('formulario', 'Editar los textos del formulario →'),
      el('p', 'hint', 'El correo receptor se configura y verifica en Formspree. La dirección de contacto del pie de página es independiente.'));
  }
  if (spec.id === 'formulario') form.append(related('envios', 'Configurar destino, campos y consentimiento →'));
  if (spec.id === 'destacado') form.append(related('estructura', 'Mostrar u ocultar este bloque →'));
  if (spec.id === 'estructura') form.append(el('p', 'hint', 'Marca lo que quieres mostrar y usa las flechas para cambiar el orden. Al ocultar Contacto, los botones de asesoría se dirigen a WhatsApp.'));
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
  const groups = spec.headings || (project ? {
    title: 'Datos principales', cover: 'Imágenes', pdf: 'Catálogo, recorrido y video',
    area: 'Características', 'seo.title': 'Buscadores'
  } : { [spec.fields[0]?.key]: spec.id === 'sitio' ? 'Identidad' : 'Configuración para ambos idiomas',
    'seo.title': 'Buscadores', 'redes.linkedin': 'Redes sociales' });
  const fields = el('div', 'field-list');
  const grouped = new Map();
  for (const field of spec.fields) {
    if (field.group) {
      if (!grouped.size) {
        if (project) {
          fields.append(el('h2', 'field-heading', 'Textos propios de esta ficha'),
            el('p', 'hint', 'Deja cada campo vacío para heredar el texto común. Solo se sustituirán los que rellenes.'),
            related('fichas', 'Editar los textos de todas las fichas →'));
        }
        fields.append(el('p', 'hint', 'Puedes usar {proyecto}, {ciudad} y {sector}. En la descripción de las fotos, {foto} añade el pie de cada imagen.'));
      }
      if (!grouped.has(field.group)) {
        const details = el('details', 'copy-group');
        const group = el('div', 'field-list');
        details.open = !project && !grouped.size;
        details.append(el('summary', '', field.group), group);
        fields.append(details);
        grouped.set(field.group, group);
      }
      grouped.get(field.group).append(formField(field, field.key, entry, drafts, changed));
      continue;
    }
    if (groups[field.key]) fields.append(el('h2', 'field-heading', groups[field.key]));
    if (field.key === 'fondo') fields.append(palette(entry, form));
    if (field.key === 'campos') fields.append(el('p', 'hint', 'Pide al menos un medio de respuesta obligatorio, correo o WhatsApp.'));
    fields.append(formField(field, field.key, entry, drafts, changed));
  }
  if (spec.fields.length) form.append(fields);
  form.append(el('p', 'muted', previewLocal ? 'Borrador privado en este navegador. Usa «Revisar cambios» para descargar una copia.' :
    'Los cambios se guardan en este navegador. Usa «Revisar cambios» para publicarlos.'));
  area.append(form, panel);
  root.append(area);
  paint();
}
