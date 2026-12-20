import * as yaml from './yaml.mjs';
import { canSignIn, signIn } from './github.mjs';
import { Drafts } from './drafts.mjs';
import { blankProject, pages, projectPath } from './schema.mjs';
import { fileSpec, projectSlug, slugify } from './content.mjs';
import { library, thumbnail } from './media.mjs';
import { editor } from './editor.mjs';
import { review } from './review.mjs';
import { $, button, cancel, closeDialog, dialog, el, heading, icon, link, notice } from './ui.mjs';

let api, drafts, busy = false, failedSave = false, locked = false;
const root = $('content');
const sections = [['inicio', 'Resumen'], ['proyectos', 'Proyectos'], ['paginas', 'Páginas'], ['medios', 'Biblioteca'], ['sitio', 'Marca y SEO']];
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
    if (page === settings) continue;
    const item = link('', editUrl(page.path), 'page-item');
    item.append(el('span', 'number', String(index + 1).padStart(2, '0')), el('h3', '', page.label),
      badge(page.path), el('span', 'muted', 'ES · EN'), icon('arrow'));
    list.append(item);
  }
  root.append(list);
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
  const body = dialog('Guía del panel', button('Entendido', closeDialog, 'primary'));
  for (const [label, text] of [
    ['1. Elige lo que quieres cambiar', 'En Proyectos puedes editar una ficha o crear otra. Desactiva «Mostrar en la web» para retirar una ficha sin borrar su contenido. En Páginas encontrarás la portada, el contacto y los textos en español e inglés.'],
    ['2. Añade fotos y documentos', 'Usa «Elegir archivo» o «Cambiar» dentro de la ficha. Selecciona un archivo de la biblioteca o añade uno de hasta 25 MB. Las flechas de la galería permiten cambiar el orden.'],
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
  const current = path ? projectSlug(path) ? 'proyectos' : path === settings.path ? 'sitio' : 'paginas' : hash;
  for (const item of $('navigation').children) {
    if (item.hash === '#' + current) item.setAttribute('aria-current', 'page');
    else item.removeAttribute('aria-current');
  }
  root.replaceChildren();
  if (fileSpec(path) && drafts.get(path)) {
    editor({ root, path, drafts, save, discard, lang: key?.startsWith('en.') ? 'en' : 'es' });
  } else if (hash === 'paginas') showPages();
  else if (hash === 'medios') {
    root.append(heading('Contenido', 'Biblioteca'), el('p', 'muted', 'Selecciona un archivo para abrirlo. Para añadir fotos, videos o catálogos, entra en la página o proyecto correspondiente.'));
    library(root, drafts);
  } else showProjects(hash !== 'proyectos');
  status();
  root.focus({ preventScroll: true });
  window.scrollTo(0, 0);
  if (key) {
    const row = [...root.querySelectorAll('[data-field]')].find(node => node.dataset.field === key);
    row?.querySelector('input, textarea, select, button')?.focus();
    row?.scrollIntoView({ block: 'center' });
  }
}

let poll;
async function followDeployment(sha, attempt = 0) {
  clearTimeout(poll);
  try {
    const response = await fetch('/admin/version.json?v=' + Date.now(), { cache: 'no-store' });
    if (response.ok && (await response.json()).commit === sha) {
      notice('Publicación confirmada en mariauxi.com · ' + sha.slice(0, 7));
      return;
    }
  } catch { /* Un despliegue puede interrumpir la lectura. */ }
  if (attempt < 36) poll = setTimeout(() => followDeployment(sha, attempt + 1), 5000);
  else notice('Versión ' + sha.slice(0, 7) + ' guardada en GitHub. Aún no se confirma en la web. Revisa la compilación de Cloudflare Pages.', true);
}

async function publish(uploads, progress) {
  if (busy || locked || drafts.conflicts.size || drafts.changedElsewhere()) {
    throw new Error('El borrador ha cambiado. Vuelve a entrar y revisa la versión más reciente.');
  }
  busy = true;
  status();
  let sha;
  try {
    sha = await api.publish(drafts.snapshot, drafts.changes, uploads, yaml, progress);
  } catch (error) {
    busy = false;
    status();
    throw error;
  }
  progress('Cambios guardados. Actualizando el panel…');
  try {
    await drafts.clearPublished();
    drafts = new Drafts(await api.load(yaml));
    busy = false;
    closeDialog();
    render();
    notice('Versión ' + sha.slice(0, 7) + ' guardada en GitHub. Esperando la actualización de la web…');
    followDeployment(sha);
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
$('help').onclick = showGuide;
matchMedia('(max-width: 970px)').addEventListener('change', () => menu(false));
$('dialog-close').onclick = closeDialog;
$('review').onclick = () => review(drafts, { edit: navigate, publish, refresh: render });
window.addEventListener('hashchange', () => render());
window.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !$('shade').hidden) $('close-menu').click();
});
window.addEventListener('beforeunload', event => {
  if (busy || failedSave) { event.preventDefault(); event.returnValue = true; }
});
function lockDraft() {
  root.inert = true;
  locked = true;
  clearTimeout(poll);
  if (!busy) closeDialog();
  status();
  notice('El borrador cambió en otra pestaña. Vuelve a entrar para trabajar con la copia más reciente.', true);
}
window.addEventListener('storage', event => {
  if (drafts && (event.key === drafts.prefix || event.key === null) && drafts.changedElsewhere()) lockDraft();
});

if (canSignIn()) {
  $('login-status').textContent = 'Usa una cuenta con acceso de edición a Mariauxi.';
  $('login').disabled = false;
} else {
  $('login-status').textContent = 'El acceso está disponible únicamente en mariauxi.com/admin/.';
}
$('login').onclick = async () => {
  $('login').disabled = true;
  $('login-status').textContent = 'Completa el acceso en la ventana de GitHub…';
  try {
    api = await signIn();
    $('login-status').textContent = 'Cargando proyectos y páginas…';
    const snapshot = await api.load(yaml);
    drafts = new Drafts(snapshot);
    await drafts.restore();
    $('account').textContent = '@' + snapshot.user.login;
    $('access').hidden = true;
    $('studio').hidden = false;
    if (drafts.changes.size) notice('Se recuperó tu borrador de este navegador. Revisa los cambios antes de publicar.');
    render();
  } catch (error) {
    api = drafts = null;
    $('login-status').textContent = error.message;
    $('login').disabled = false;
    $('access').hidden = false;
    $('studio').hidden = true;
  }
};
