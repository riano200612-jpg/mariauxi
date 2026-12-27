import { Drafts } from './drafts.mjs';
import { blankProject, pages, projectPath } from './schema.mjs';
import { options } from './options.mjs';
import { fileSpec, projectSlug, slugify } from './content.mjs';
import { library, thumbnail } from './media.mjs';
import { editor } from './editor.mjs';
import { review } from './review.mjs';
import { $, button, cancel, closeDialog, dialog, el, heading, icon, link, notice } from './ui.mjs';

// El espacio de edición recibe una sesión ya preparada. Solo el cliente de
// GitHub puede proporcionar las operaciones de publicación.
let session, drafts, busy = false, failedSave = false, locked = false;
const root = $('content');
const sections = [['inicio', 'Resumen'], ['proyectos', 'Proyectos'], ['paginas', 'Páginas'], ['personalizar', 'Personalizar'], ['medios', 'Biblioteca'], ['sitio', 'Marca y SEO']];
const settings = pages.find(page => page.id === 'sitio');
const editUrl = path => '#editar/' + path;
const projects = () => [...drafts.entries].filter(([path]) => projectSlug(path)).sort((a, b) => a[1].orden - b[1].orden || a[0].localeCompare(b[0]));
const route = () => location.hash.slice(1) || 'inicio';

function status() {
  const count = drafts.changes.size;
  $('review').disabled = !count || busy || locked;
  $('review').textContent = count ? 'Revisar cambios (' + count + ')' : 'Revisar cambios';
  $('save-info').textContent = failedSave ? 'Sin guardar' : count ? 'Borrador local' : 'Sin cambios pendientes';
  for (const tile of root.querySelectorAll('[data-draft]')) tile.hidden = !drafts.changes.has(tile.dataset.draft);
}

function save(path, entry) {
  try {
    drafts.save(path, entry);
    if (failedSave) notice('');
    failedSave = false;
  } catch {
    if (drafts.changedElsewhere()) return lockDraft();
    failedSave = true;
    notice('No hay espacio para guardar el borrador. Mantén esta pestaña abierta y revisa tus cambios.', true);
  }
  status();
}

function navigate(path, key) {
  const hash = fileSpec(path) && drafts.get(path) ? editUrl(path) : '#proyectos';
  history.pushState(null, '', hash);
  render(key);
}

function discard(path) {
  const confirm = button('Descartar borrador', async () => {
    save(path, null);
    closeDialog();
    if (drafts.get(path)) render();
    else location.hash = '#proyectos';
    await drafts.removeUnused().catch(() => {});
  }, 'primary');
  dialog('Descartar cambios', cancel(), confirm).append(el('p', '', 'Se eliminará el borrador de esta sección en el navegador. El contenido publicado se conservará.'));
}

function newProject() {
  const name = el('input');
  name.id = 'new-title';
  name.maxLength = 100;
  name.placeholder = 'Nombre del proyecto';
  const label = el('label', '', 'Nombre del proyecto');
  label.htmlFor = name.id;
  const hint = el('p', 'hint');
  const create = button('Crear borrador', () => {
    const path = projectPath + slugify(name.value) + '.md';
    if (!projectSlug(path) || drafts.entries.has(path)) return;
    const max = Math.max(...projects().map(([, entry]) => entry.orden), 0);
    save(path, blankProject(name.value.trim(), Math.min(max + 10, 9999)));
    closeDialog();
    navigate(path);
  }, 'primary');
  create.disabled = true;
  name.oninput = () => {
    const path = projectPath + slugify(name.value) + '.md';
    const slug = projectSlug(path);
    create.disabled = !slug || drafts.entries.has(path);
    hint.className = create.disabled ? 'error' : 'hint';
    hint.textContent = create.disabled ? 'Usa un nombre único con una dirección de hasta 70 caracteres.' : 'Dirección permanente · mariauxi.com/' + slug + '/';
  };
  name.onkeydown = event => { if (event.key === 'Enter') create.click(); };
  const body = dialog('Nuevo proyecto', cancel(), create);
  body.append(label, name, hint);
  name.focus();
}

function badge(path) {
  const node = el('span', 'badge', 'Borrador');
  node.dataset.draft = path;
  return node;
}

function showProjects(home) {
  const items = projects();
  const create = button('Nuevo proyecto', newProject, 'primary', 'plus');
  if (home) {
    root.append(heading('María Auxi · Panel editorial', 'Resumen', create));
    const hero = drafts.get(pages[0].path);
    const featured = link('', editUrl(pages[0].path), 'cover-panel');
    const copy = el('div');
    const cta = el('span', 'cover-cta', 'Editar portada');
    cta.append(icon('arrow'));
    copy.append(el('span', 'eyebrow', 'Página principal'), el('h2', '', hero.titulo.replaceAll('*', '')), cta);
    featured.append(thumbnail(drafts, hero.poster, 'cover-art'), copy);
    const shortcuts = el('div', 'shortcuts');
    for (const page of pages.filter(p => ['destacado','historia','contacto'].includes(p.id))) {
      const item = link('', editUrl(page.path), 'shortcut');
      item.append(el('span', '', page.label), badge(page.path), icon('arrow'));
      shortcuts.append(item);
    }
    const top = el('div', 'dashboard');
    top.append(featured, shortcuts);
    const head = el('div', 'section-heading');
    head.append(el('h2', '', 'Proyectos'), link('Ver todos →', '#proyectos', 'text-button'));
    root.append(top, head);
  } else {
    root.append(heading('Colección', 'Proyectos', create));
    const search = el('input', 'project-search');
    search.type = 'search';
    search.placeholder = 'Buscar por nombre o sector';
    search.setAttribute('aria-label', search.placeholder);
    search.oninput = () => {
      let found = 0;
      for (const item of grid.children) {
        item.hidden = !slugify(item.textContent).includes(slugify(search.value));
        if (!item.hidden) found++;
      }
      empty.hidden = !!found;
    };
    root.append(search);
  }
  const grid = el('div', 'projects-grid');
  const empty = el('p', 'muted', 'No hay proyectos que coincidan con la búsqueda.');
  empty.hidden = true;
  for (const [path, project] of items) {
    const tile = link('', editUrl(path), 'project-tile');
    const info = el('div', 'tile-text');
    info.append(el('h3', '', project.title), el('p', 'muted', project.sector || 'Sin sector'));
    const detail = el('div', 'tile-info');
    detail.append(info, icon('edit'));
    tile.append(thumbnail(drafts, project.cover, 'tile-photo'), detail, badge(path));
    if (!project.visible) tile.append(el('span', 'badge hidden-label', 'Oculto'));
    grid.append(tile);
  }
  root.append(grid, empty);
}

function showPages() {
  root.append(heading('Contenido', 'Páginas'));
  const list = el('div', 'page-list');
  for (const [index, page] of pages.entries()) {
    if (page === settings || page.settings) continue;
    const item = link('', editUrl(page.path), 'page-item');
    item.append(el('span', 'number', String(index + 1).padStart(2, '0')), el('h3', '', page.label),
      badge(page.path), el('span', 'muted', 'ES · EN'), icon('arrow'));
    list.append(item);
  }
  root.append(list);
}

function showOptions() {
  root.append(heading('Configuración', 'Personalizar'));
  const grid = el('div', 'options-grid');
  for (const page of options) {
    const item = link('', editUrl(page.path), 'option-card');
    const header = el('div', 'option-icons');
    header.append(icon(page.icon), badge(page.path), icon('arrow'));
    item.append(header, el('h2', '', page.label), el('p', 'muted', page.note));
    grid.append(item);
  }
  root.append(grid, el('p', 'muted', session.preview ?
    'Usa «Vista local» para ver cómo quedaría la web con tu borrador. Puedes descargar tu copia desde «Revisar cambios».' :
    'Cada ajuste se guarda como borrador en este navegador. Revisa los cambios antes de publicarlos.'));
}

function menu(open) {
  $('shade').hidden = !open;
  $('sidebar').classList.toggle('open', open);
  document.querySelector('.workspace').inert = open;
  $('open-menu').setAttribute('aria-expanded', String(open));
  if (open) $('close-menu').focus();
}

function showGuide() {
  menu(false);
  if (session.guide) return session.guide();
  const body = dialog('Guía del panel', button('Entendido', closeDialog, 'primary'));
  for (const [label, text] of [
    ['1. Elige lo que quieres cambiar', 'En Proyectos puedes editar una ficha o crear otra. Desactiva «Mostrar en la web» para retirar una ficha sin borrar su contenido. En Páginas encontrarás la portada, el contacto y los textos en español e inglés.'],
    ['2. Añade fotos y documentos', 'Usa «Elegir archivo» o «Cambiar» dentro de la ficha. Selecciona un archivo de la biblioteca o añade uno de hasta 25 MB. Las flechas de la galería permiten cambiar el orden.'],
    ['Personaliza la web', 'En «Personalizar» puedes cambiar la paleta y los espacios, ordenar las secciones y preparar los textos comunes de las fichas. Dentro de cada proyecto puedes sustituir cualquiera de esos textos. Para volver al texto común, vacía el campo.'],
    ['Configura las consultas', 'En «Páginas» se editan los textos del formulario. «Personalizar» permite activar el envío, ordenar los campos y elegir su obligatoriedad. El correo receptor se verifica en Formspree. Introduce aquí únicamente el identificador público del formulario.'],
    ['3. Revisa el borrador', 'El borrador se guarda en este navegador y se recupera al entrar con la misma cuenta. Usa «Descartar cambios» en la sección si quieres recuperar lo publicado.'],
    ['4. Publica cuando esté listo', 'En «Revisar cambios» verás todas las secciones modificadas. «Publicar en la web» guarda el conjunto en GitHub. Espera el aviso de confirmación de mariauxi.com antes de comprobar la web.'],
    ['Privacidad', 'El repositorio es público, incluidas las fichas ocultas y las versiones anteriores. Evita subir datos privados. Si usas un equipo compartido, descarta los borradores y cierra también la sesión de GitHub.']
  ]) body.append(el('h3', '', label), el('p', 'intro', text));
}

function render(key) {
  if (!drafts) return;
  menu(false);
  const hash = route();
  const path = hash === 'sitio' ? settings.path : hash.startsWith('editar/') ? hash.slice(7) : '';
  const current = path ? projectSlug(path) ? 'proyectos' : path === settings.path ? 'sitio' :
    fileSpec(path)?.settings ? 'personalizar' : 'paginas' : hash;
  for (const item of $('navigation').children) {
    if (item.hash === '#' + current) item.setAttribute('aria-current', 'page');
    else item.removeAttribute('aria-current');
  }
  root.replaceChildren();
  if (fileSpec(path) && drafts.get(path)) {
    editor({ root, path, drafts, save, discard, previewLocal: session.preview, lang: key?.startsWith('en.') ? 'en' : 'es' });
  } else if (hash === 'paginas') showPages();
  else if (hash === 'personalizar') showOptions();
  else if (hash === 'medios') {
    root.append(heading('Contenido', 'Biblioteca'), el('p', 'muted', 'Selecciona un archivo para abrirlo. Para añadir fotos, videos o catálogos, entra en la página o proyecto correspondiente.'));
    library(root, drafts);
  } else showProjects(hash !== 'proyectos');
  status();
  root.focus({ preventScroll: true });
  window.scrollTo(0, 0);
  if (key) {
    const row = [...root.querySelectorAll('[data-field]')].find(node => node.dataset.field === key);
    const details = row?.closest('details');
    if (details) details.open = true;
    row?.querySelector('input, textarea, select, button')?.focus();
    row?.scrollIntoView({ block: 'center' });
  }
}

async function publish(uploads, progress) {
  if (busy || locked || drafts.conflicts.size || drafts.changedElsewhere()) {
    throw new Error('El borrador ha cambiado. Vuelve a entrar y revisa la versión más reciente.');
  }
  busy = true;
  status();
  let sha;
  try {
    sha = await session.send(drafts.snapshot, drafts.changes, uploads, progress);
  } catch (error) {
    busy = false;
    status();
    throw error;
  }
  progress('Cambios guardados. Actualizando el panel…');
  try {
    await drafts.clearPublished();
    drafts = new Drafts(await session.load());
    busy = false;
    closeDialog();
    render();
    notice('Versión ' + sha.slice(0, 7) + ' guardada en GitHub. Esperando la actualización de la web…');
    session.followDeployment(sha);
  } catch {
    busy = false;
    locked = true;
    status();
    const body = dialog('Cambios guardados', button('Volver a entrar', () => location.reload(), 'primary'));
    body.append(el('p', '', 'GitHub confirmó la versión ' + sha.slice(0, 7) + '. Vuelve a entrar para actualizar el panel. No repitas la publicación.'));
    $('dialog-close').disabled = true;
    $('dialog').oncancel = event => event.preventDefault();
  }
}

function lockDraft() {
  root.inert = true;
  locked = true;
  session.stop?.();
  if (!busy) closeDialog();
  status();
  notice('El borrador cambió en otra pestaña. Vuelve a entrar para trabajar con la copia más reciente.', true);
}

export function openPanel(initialDrafts, services) {
  drafts = initialDrafts;
  session = services;
  for (const [id, label] of sections) {
    const item = link(label, '#' + id);
    item.prepend(icon(id));
    item.onclick = () => menu(false);
    $('navigation').append(item);
  }
  $('open-menu').append(icon('menu'));
  $('site-link').append(icon('link'));
  $('open-menu').onclick = () => menu(true);
  $('close-menu').onclick = $('shade').onclick = () => { menu(false); $('open-menu').focus(); };
  $('logout').onclick = () => location.reload();
  if (session.preview) {
    for (const control of document.querySelectorAll('.site-link, .mobile-site')) {
      control.onclick = () => { menu(false); session.preview(drafts); };
    }
  }
  $('help').onclick = showGuide;
  matchMedia('(max-width: 970px)').addEventListener('change', () => menu(false));
  $('dialog-close').onclick = closeDialog;
  $('review').onclick = () => review(drafts, { edit: navigate, publish: session.send ? publish : null, refresh: render, download: session.download });
  window.addEventListener('hashchange', () => render());
  window.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !$('shade').hidden) $('close-menu').click();
  });
  window.addEventListener('beforeunload', event => {
    if (busy || failedSave) { event.preventDefault(); event.returnValue = true; }
  });
  window.addEventListener('storage', event => {
    if (drafts && (event.key === drafts.prefix || event.key === null) && drafts.changedElsewhere()) lockDraft();
  });

  render();
}
