import {
  configPath, extraFields, extraPart, fonts, hex, maxExtra, presets, projectText,
  ratio, requirements, sectionLabel
} from './options.mjs';
import { pages } from './schema.mjs';
import { projectSlug } from './content.mjs';
import { thumbnail } from './media.mjs';
import { button, cancel, closeDialog, dialog, el, icon, iconButton, link } from './ui.mjs';

const pagePath = id => pages.find(page => page.id === id).path;
export const related = (id, label) => link(label, '#editar/' + pagePath(id), 'text-button related');
const shortName = (key, item) => sectionLabel(key, item).replaceAll('*', '');

export function colorField(field, value, update) {
  const box = el('div', 'color-field');
  const color = el('input');
  color.type = 'color';
  color.setAttribute('aria-label', 'Elegir color de ' + field.label.toLowerCase());
  color.value = hex.test(value) ? value : field.initial;
  const text = el('input');
  text.value = value;
  text.placeholder = field.initial;
  text.maxLength = 7;
  text.spellcheck = false;
  text.setAttribute('aria-label', field.label);
  color.oninput = () => { text.value = color.value; update(color.value); };
  text.oninput = () => {
    if (hex.test(text.value)) color.value = text.value;
    update(text.value);
  };
  box.append(color, text);
  return box;
}

export function palette(entry, root) {
  const list = el('div', 'palettes');
  for (const { label, ...colors } of presets) {
    const select = button(label, () => {
      for (const [key, value] of Object.entries(colors)) {
        const input = root.querySelector('#field-' + key + ' input[type=color]');
        input.value = value;
        input.oninput();
      }
    }, 'preset');
    const dots = el('span', 'color-dots');
    for (const value of Object.values(colors)) {
      const dot = el('span');
      dot.style.backgroundColor = value;
      dots.append(dot);
    }
    select.prepend(dots);
    select.setAttribute('aria-pressed', String(Object.keys(colors).every(key => colors[key] === entry[key])));
    list.append(select);
  }
  return list;
}

export function highlightPalette(form, entry) {
  form.querySelectorAll('.preset').forEach((button, index) => {
    const { label, ...colors } = presets[index];
    button.setAttribute('aria-pressed', String(Object.keys(colors).every(key => colors[key] === entry[key])));
  });
}

function extraEditor(item, index, update, drafts, mediaField, changeLabel) {
  const box = el('details', 'extra-fields');
  box.open = !item.titulo;
  box.append(el('summary', '', 'Editar sección en español e inglés'));
  const fields = el('div', 'field-list');
  for (const field of extraFields) {
    const label = el('label', '', field.label);
    const input = el(field.key.startsWith('texto') ? 'textarea' : 'input');
    input.maxLength = field.max;
    input.id = item.id + '-' + field.key;
    input.value = item[field.key];
    input.required = true;
    label.htmlFor = input.id;
    input.oninput = () => {
      item[field.key] = input.value;
      if (field.key === 'titulo') changeLabel();
      update();
    };
    const row = el('div', 'field');
    row.append(label, input);
    fields.append(row);
  }
  fields.append(el('small', 'hint', 'Usa *asteriscos* para cursiva. La imagen es opcional.'),
    mediaField({ type: 'image', label: 'imagen de la sección ' + (index + 1), optional: true }, item.imagen,
      drafts, url => { item.imagen = url; update(); }));
  box.append(fields);
  return box;
}

export function partsField(field, parts, drafts, update, mediaField) {
  const key = field.key;
  const box = el('div', 'parts-field');
  const changed = () => update(parts);
  function paint(focus = null, open = false) {
    const list = el('ol', 'parts-list');
    const collection = parts.find(item => item.id === 'coleccion');
    for (const [index, item] of parts.entries()) {
      const wrapper = el('li', 'part');
      const row = el('div', 'part-row');
      const caption = el('span', 'part-caption');
      const actions = el('div', 'part-actions');
      wrapper.dataset.part = item.id;
      const move = delta => {
        parts.splice(index + delta, 0, ...parts.splice(index, 1));
        changed();
        paint(item.id, !!wrapper.querySelector('details[open]'));
      };
      const up = iconButton('', 'up', () => move(-1));
      const down = iconButton('', 'down', () => move(1));
      up.disabled = index === 0;
      down.disabled = index === parts.length - 1;
      actions.append(up, down);
      const mode = el(key === 'campos' ? 'select' : 'input');
      mode.id = 'part-' + key + '-' + item.id;
      const label = el('label', 'part-label');
      label.htmlFor = mode.id;
      if (key === 'campos') {
        for (const [value, name] of Object.entries(requirements)) mode.add(new Option(name, value));
        mode.value = item.modo;
        mode.onchange = () => { item.modo = mode.value; changed(); };
        label.append(caption);
        row.append(label, mode, actions);
      } else {
        mode.type = 'checkbox';
        const dependent = item.id === 'comparador' && !collection?.visible;
        mode.disabled = dependent;
        mode.checked = item.visible && !dependent;
        if (dependent) label.title = 'Activa la colección para mostrar el comparador.';
        mode.onchange = () => {
          item.visible = mode.checked;
          changed();
          wrapper.classList.toggle('is-off', !item.visible);
          if (item.id === 'coleccion') paint(item.id);
        };
        wrapper.classList.toggle('is-off', !mode.checked);
        label.append(mode, caption);
        row.append(label, actions);
      }
      wrapper.append(row);
      const name = () => shortName(key, item);
      const remove = extraPart(item.id) ? iconButton('', 'trash', () => {
        const confirm = button('Quitar sección', () => {
          closeDialog();
          parts.splice(index, 1);
          changed();
          paint(parts[Math.min(index, parts.length - 1)]?.id);
        }, 'primary');
        dialog('Quitar sección', cancel(), confirm).append(el('p', '', 'Se quitarán del borrador los textos y la imagen de «' + name() + '». Para conservarlos, desmarca la casilla de visibilidad.'));
      }) : null;
      function refreshName() {
        caption.textContent = name();
        for (const [control, verb] of [[up, 'Subir'], [down, 'Bajar'], [remove, 'Quitar']]) {
          if (!control) continue;
          control.title = verb + ' ' + name();
          control.setAttribute('aria-label', control.title);
        }
      }
      if (remove) {
        actions.append(remove);
        const details = extraEditor(item, index, changed, drafts, mediaField, refreshName);
        if (focus === item.id && open) details.open = true;
        wrapper.append(details);
      }
      refreshName();
      list.append(wrapper);
    }
    box.replaceChildren(list);
    if (key === 'inicio') {
      const add = button('Añadir sección', () => {
        const id = 'extra-' + crypto.randomUUID().replaceAll('-', '').slice(0, 12);
        parts.push({ id, visible: true, titulo: '', texto: '', titulo_en: '', texto_en: '', imagen: '' });
        changed();
        paint(id, true);
        box.querySelector('[data-part="' + id + '"] .extra-fields input')?.focus();
      }, 'secondary', 'plus');
      add.disabled = parts.filter(item => extraPart(item.id)).length >= maxExtra;
      box.append(add, el('small', 'hint', 'Puedes añadir hasta ' + maxExtra + ' secciones. El comparador se oculta junto con la colección.'));
    }
    if (focus) list.querySelector('[data-part="' + focus + '"] .part-row :is(input,select)')?.focus({ preventScroll: true });
    if (focus) list.querySelector('[data-part="' + focus + '"]')?.scrollIntoView({ block: 'nearest' });
  }
  paint();
  return box;
}

function sampleTheme(card, entry, drafts, formatted) {
  const hero = drafts.get(pagePath('hero'));
  const panel = el('div', 'preview-content theme-sample');
  const shade = key => hex.test(entry[key]) ? entry[key] : presets[0][key];
  panel.style.color = shade('texto');
  panel.style.backgroundColor = shade('fondo');
  panel.style.fontFamily = fonts[entry.cuerpo];
  panel.style.fontSize = ({ normal: '1em', grande: '1.1em', mayor: '1.2em' })[entry.escala];
  panel.style.paddingBlock = ({ normal: '1.4rem', compacto: '.8rem', amplio: '2.4rem' })[entry.espacio];
  const place = el('p', 'eyebrow', hero.lugar);
  place.style.color = shade('acento');
  const headline = formatted('h3', hero.titulo);
  headline.style.fontFamily = fonts[entry.titulos];
  headline.style.color = shade('tinta');
  const cta = el('span', 'theme-cta', hero.boton_texto);
  cta.style.color = shade('fondo');
  cta.style.backgroundColor = shade('tinta');
  const corners = ({ normal: '4px', rectas: '0px', suaves: '18px' })[entry.esquinas];
  cta.style.borderRadius = corners;
  const photo = thumbnail(drafts, hero.poster, 'preview-photo theme-photo');
  photo.style.aspectRatio = ({ completa: '1.8', media: '2.5', baja: '3.5' })[entry.altura];
  if (photo.querySelector('img')) photo.querySelector('img').style.objectFit = entry.encuadre;
  panel.append(place, headline, el('p', '', hero.subtitulo), cta);
  const tiles = el('div', 'sample-grid');
  tiles.style.gridTemplateColumns = 'repeat(' + ({ una: 1, dos: 2, tres: 3 })[entry.columnas] + ',1fr)';
  const projects = [...drafts.entries].filter(([path, project]) => projectSlug(path) && project.visible)
    .sort((a, b) => a[1].orden - b[1].orden);
  for (const [, project] of projects.slice(0, 4)) {
    const tile = thumbnail(drafts, project.cover, 'preview-photo');
    if (tile.querySelector('img')) tile.querySelector('img').style.objectFit = entry.fotos;
    if (!tiles.children.length && entry.primera) tile.style.gridColumn = '1 / -1';
    tile.style.borderRadius = corners;
    tiles.append(tile);
  }
  panel.append(tiles);
  const contrast = Math.min(...['tinta', 'acento', 'texto'].map(key => ratio(entry[key], entry.fondo)));
  const note = el('p', contrast < 4.5 ? 'error' : 'muted', contrast ?
    'Contraste mínimo de ' + contrast.toFixed(2).replace('.', ',') + ' a 1.' +
    (contrast < 4.5 ? ' Ajusta los colores para llegar a 4,5.' : ' Los tres colores son legibles sobre el fondo.') :
    'Introduce colores de seis dígitos.');
  note.setAttribute('role', 'status');
  card.append(photo, panel);
  return note;
}

function sampleStructure(panel, entry, drafts, formatted) {
  for (const [key, group] of [['inicio', 'Inicio'], ['proyecto', 'Fichas']]) {
    panel.append(el('p', 'eyebrow', group));
    const list = el('ol', 'preview-order');
    const collection = entry.inicio.find(item => item.id === 'coleccion');
    for (const item of entry[key]) {
      if (!item.visible || (item.id === 'comparador' && !collection?.visible)) continue;
      const row = el('li', '', shortName(key, item));
      if (extraPart(item.id)) {
        if (item.imagen) row.append(thumbnail(drafts, item.imagen, 'preview-photo'));
        row.append(formatted('p', item.texto));
      }
      list.append(row);
    }
    panel.append(list.children.length ? list : el('p', 'muted', 'Ningún bloque visible.'));
  }
  panel.append(el('p', 'hint', 'Las fichas conservan el título y la descripción. El recorrido y el video aparecen solo si el proyecto los tiene.'));
}

function sampleForm(panel, entry, drafts) {
  const copy = drafts.get(pagePath('formulario'));
  panel.append(el('p', 'eyebrow', 'Contacto'));
  if (!drafts.get(configPath('estructura')).inicio.find(p => p.id === 'contacto')?.visible) {
    panel.append(el('p', 'error', 'La sección de contacto está oculta en Estructura.'));
  }
  if (entry.whatsapp) panel.append(el('p', 'badge', 'Consulta rápida por WhatsApp'));
  if (!entry.activo) {
    panel.append(el('p', 'muted', 'Formulario desactivado'));
    return;
  }
  const names = { nombre: 'name', email: 'email', telefono: 'phone', interes: 'interest', proyecto: 'project', mensaje: 'message' };
  for (const { id, modo } of entry.campos) {
    if (modo === 'oculto') continue;
    const required = modo === 'obligatorio';
    const label = copy['form_' + names[id] + '_label'];
    panel.append(el('div', 'sample-field', required ? label.replace(/\s*\(opcional\)$/i, '') + ' *' : label));
  }
  if (entry.consentimiento) panel.append(el('p', 'muted', '□ ' + (entry.aviso || 'Texto de aceptación')));
  panel.append(el('span', 'theme-cta', copy.form_submit), el('p', 'hint', '* Obligatorio. Esta vista no envía datos.'));
}

export function sampleLabels(panel, common, project, formatted) {
  const get = key => projectText(common, project, key);
  if (!project.title) return;
  panel.append(el('p', 'eyebrow', project.title), el('p', 'muted', '← ' + get('volver')),
    el('p', '', project.gallery.length + ' ' + get('imagenes')), el('span', 'badge', get('asesoria') + ' ↗'));
  if (project.recorrido) panel.append(formatted('h3', get('titulo_360')), formatted('p', get('texto_360')),
    el('span', 'badge', get('iniciar')));
  if (project.video) panel.append(formatted('h3', get('titulo_video')), formatted('p', get('texto_video')),
    el('p', 'muted', get('pie_video')));
}

export function optionPreview(box, spec, entry, drafts, formatted) {
  const card = el('div', 'preview-card');
  box.replaceChildren(el('p', 'eyebrow', 'Vista previa'), card);
  if (spec.id === 'apariencia') {
    const note = sampleTheme(card, entry, drafts, formatted);
    box.append(note);
    return;
  }
  const panel = el('div', 'preview-content');
  if (spec.id === 'estructura') sampleStructure(panel, entry, drafts, formatted);
  if (spec.id === 'envios') sampleForm(panel, entry, drafts);
  if (spec.id === 'fichas') {
    const projects = [...drafts.entries].filter(([path]) => projectSlug(path)).map(([, p]) => p);
    const sample = projects.find(project => project.visible && project.video && project.recorrido) || projects[0];
    if (sample) sampleLabels(panel, entry, { ...sample, textos: {} }, formatted);
  }
  card.append(panel);
}
