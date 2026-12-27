import { $, el, button, closeDialog, dialog, notice } from '../../admin/ui.mjs';
import { Drafts } from '../../admin/drafts.mjs';
import { openPanel } from '../../admin/panel.mjs';
import { mediaKind, validate } from '../../admin/content.mjs';
import { buildSite } from '../../lib/model.mjs';

const initial = JSON.parse($('source').textContent);
$('source').textContent = '';
const blank = '<!doctype html>\n' + document.documentElement.outerHTML;
const styles = JSON.parse($('styles').textContent);
const env = new window.nunjucks.Environment([], { autoescape: false });
window.localFilters(env);

function decode(url, item) {
  const ext = url.split('.').at(-1).toLowerCase();
  const type = ({ jpg: 'image/jpeg', ico: 'image/x-icon', pdf: 'application/pdf' })[ext] || item.kind + '/' + ext;
  const bytes = Uint8Array.from(atob(item.data), ch => ch.charCodeAt(0));
  return URL.createObjectURL(new Blob([bytes], { type }));
}

function snapshot() {
  const media = new Map(initial.media.map(([url, item]) => {
    const copy = { kind: item.kind, size: item.size };
    if (item.data) copy.url = decode(url, item);
    return [url, copy];
  }));
  return {
    local: true, user: { id: 'offline-' + initial.id }, entries: new Map(initial.entries),
    files: new Map(initial.entries.map(([path]) => [path, initial.id])), media
  };
}

// Algunos navegadores restringen el almacenamiento al abrir archivos locales.
// En esos casos se puede seguir editando y descargar la copia antes de cerrar.
class TemporaryDrafts extends Drafts {
  changedElsewhere() { return false; }
  persist() {}
  async attach(url, file) { this.uploads.set(url, file); }
  async removeUnused() {}
}

function fileContent(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result.split(',')[1]);
    reader.onerror = () => reject(new Error('No se ha podido leer ' + file.name));
    reader.readAsDataURL(file);
  });
}

async function download(drafts, uploads, inform) {
  inform('Preparando la copia del panel…');
  const media = [...initial.media];
  for (const [path, file] of uploads) {
    media.push([path, { kind: mediaKind(path), size: file.size, data: await fileContent(file) }]);
  }
  const next = { id: crypto.randomUUID(), entries: [...drafts.entries], media };
  const encoded = JSON.stringify(next).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026');
  const marker = '<script type="application/json" id="source">';
  if (!blank.includes(marker + '</script>')) throw new Error('No se ha podido preparar la copia local.');
  const html = blank.replace(marker, () => marker + encoded);
  const url = URL.createObjectURL(new Blob([html], { type: 'text/html;charset=utf-8' }));
  const link = el('a');
  link.href = url;
  link.download = 'Mariauxi-borrador-' + new Date().toISOString().slice(0, 10) + '.html';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  notice('Copia preparada. El HTML descargado permite continuar la edición sin conexión.');
}

function guide() {
  const body = dialog('Tu copia privada', button('Entendido', closeDialog, 'primary'));
  for (const [title, text] of [
    ['Editar', 'En Personalizar puedes ajustar el diseño, mover secciones, editar los textos de las fichas y configurar el formulario. Las páginas y los proyectos se editan en sus propios apartados.'],
    ['Comprobar', 'Abre Vista local para revisar la portada y las fichas con los cambios. Puedes elegir el formato móvil y consultar la portada en inglés. Se usan las fuentes disponibles en tu dispositivo.'],
    ['Guardar una versión', 'Revisar cambios muestra las diferencias. Descargar borrador genera otro HTML completo para abrirlo después, incluidas las nuevas fotos y archivos. Guárdalo en un lugar privado. Descartar cambios restaura la versión del archivo abierto.'],
    ['Sin conexión', 'Esta copia no publica, inicia sesión ni envía consultas. Incluye las fotos. Los videos y catálogos originales figuran como referencias. Para mapas y recorridos se muestran marcadores o portadas.']
  ]) body.append(el('h3', '', title), el('p', 'intro', text));
}

// Se reutilizan las plantillas del sitio, sin cargar sus scripts ni las integraciones externas.
// El único documento visible es un iframe con scripts, navegación y envíos desactivados.
function preview(drafts, slug = '') {
  const errors = validate(drafts.entries, drafts.exists);
  if (errors.length) {
    const body = dialog('Completa el borrador', button('Volver', closeDialog, 'primary'));
    body.append(el('p', '', 'Usa «Revisar cambios» para ir al campo que necesita atención.'));
    for (const error of errors) body.append(el('p', 'error', error.message));
    return;
  }
  const cms = buildSite(structuredClone(drafts.entries), drafts.exists);
  const page = el('select');
  page.setAttribute('aria-label', 'Página de la vista local');
  page.add(new Option('Inicio', ''));
  for (const p of cms.projects) page.add(new Option(p.title, p.slug));
  page.value = cms.projects.some(p => p.slug === slug) ? slug : '';
  const screen = el('iframe', 'local-frame');
  screen.title = 'Vista privada de la web';
  screen.setAttribute('sandbox', 'allow-same-origin');
  const language = button('English', () => {
    english = !english;
    show();
  });
  const width = button('Móvil', () => {
    const mobile = screen.classList.toggle('mobile');
    width.textContent = mobile ? 'Escritorio' : 'Móvil';
    width.setAttribute('aria-pressed', String(mobile));
  });
  const body = dialog('Vista local', button('Volver a editar', closeDialog, 'primary'));
  $('dialog').className = 'site-preview';
  const controls = el('div', 'local-controls');
  controls.append(page, language, width, el('span', 'muted', 'Sin envíos ni servicios externos'));
  body.append(controls, screen);
  let english = false;
  const url = value => {
    let path = '/' + value.replace(/^(\.\/|\/)/, '');
    if (path === '/img/carrusel/reserva-90-neo/01-exterior-atardecer.jpg') path = '/img/carrusel/reserva%20neo-tower/01-exterior-atardecer.jpg';
    return drafts.url(path);
  };
  function show(anchor = '') {
    const project = cms.projects.find(p => p.slug === page.value);
    language.hidden = !!project;
    language.textContent = english ? 'Español' : 'English';
    const data = english && !project ? {
      ...cms, es: cms.en, envios: { ...cms.envios, aviso: cms.envios.aviso_en },
      inicio: cms.inicio.map(b => b.titulo_en ? { ...b, titulo: b.titulo_en, texto: b.texto_en } : b),
      projects: cms.projects.map(p => ({ ...p, descripcion: p.descripcion_en || p.descripcion }))
    } : cms;
    const template = el('template');
    template.innerHTML = env.render(project ? 'project-gallery.njk' : 'index.njk',
      { cms: data, project, projectSlug: project?.slug, signaturePreview: true });
    const doc = template.content;
    for (const node of doc.querySelectorAll('script,noscript,link,object,embed,meta,base')) node.remove();
    for (const node of doc.querySelectorAll('iframe')) node.replaceWith(el('div', 'offline-map', node.title + ' · Sin conexión'));
    for (const img of doc.querySelectorAll('img')) {
      const src = url(img.getAttribute('src') || '');
      if (src) img.src = src;
      else img.removeAttribute('src');
    }
    for (const video of doc.querySelectorAll('video')) {
      const src = url(video.querySelector('source')?.getAttribute('src') || '');
      const poster = url(video.getAttribute('poster') || '');
      video.removeAttribute('autoplay');
      video.querySelectorAll('source').forEach(source => source.remove());
      if (poster) video.poster = poster;
      else video.removeAttribute('poster');
      if (src) { video.src = src; video.controls = true; }
      else if (poster) {
        const image = el('img', 'local-poster');
        image.alt = video.getAttribute('aria-label') || 'Portada del video';
        image.src = poster;
        video.replaceWith(image);
      } else video.remove();
    }
    for (const form of doc.querySelectorAll('form')) {
      form.removeAttribute('action');
      for (const control of form.elements) control.disabled = true;
    }
    for (const link of doc.querySelectorAll('a')) {
      const href = link.getAttribute('href') || '';
      link.removeAttribute('target');
      link.removeAttribute('href');
      if (href.startsWith('#') || /^\/(?:[\w-]+\/)?(?:\?proyecto=[\w-]+)?(?:#[\w-]+)?$/.test(href)) {
        link.dataset.route = href;
        link.setAttribute('role', 'link');
        link.tabIndex = 0;
      } else {
        link.title = 'Desactivado en la copia local';
        link.setAttribute('aria-disabled', 'true');
      }
    }
    const css = ((project ? styles.detail : styles.home) + '\n' + cms.style + '\n' + styles.local)
      .replace(/ video(?=\s*[{,:])/g, ' :is(video,.local-poster)')
      .replace('{{ cms.hero.poster | escape }}', cms.hero.poster)
      .replace(/url\(["']?([^"')]+)["']?\)/g, (_, path) => url(path) ? 'url("' + url(path) + '")' : 'none');
    // Insertar solo nodos ya revisados. La vista no navega a otra dirección
    // ni necesita interpretar un segundo documento HTML al cambiar de ficha.
    const view = screen.contentDocument;
    const sheet = view.createElement('style');
    sheet.textContent = css;
    view.head.replaceChildren(sheet);
    view.documentElement.lang = english && !project ? 'en' : 'es';
    view.documentElement.className = project ? '' : 'signature private-collection';
    view.body.replaceChildren(doc);
    screen.contentWindow.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    if (anchor) view.getElementById(anchor)?.scrollIntoView();
    const search = view.querySelector('#private-search');
    if (search) search.oninput = () => {
      const norm = value => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
      for (const card of view.querySelectorAll('.lux-project-card')) {
        card.hidden = !norm(card.textContent).includes(norm(search.value.trim()));
      }
    };
  }
  function open(target) {
    const href = target.closest('[data-route]')?.dataset.route;
    if (!href) return;
    const [path, dest] = href.split('#');
    if (href.startsWith('#')) {
      screen.contentDocument.getElementById(dest)?.scrollIntoView();
    } else {
      page.value = path.split('/')[1].split('?')[0];
      show(dest);
    }
  }
  screen.contentDocument.addEventListener('click', event => open(event.target));
  screen.contentDocument.addEventListener('keydown', event => {
    if (event.key === 'Enter') open(event.target);
  });
  page.onchange = () => show();
  show();
}

async function start() {
  const initialState = snapshot();
  let drafts = new Drafts(initialState);
  try {
    const key = drafts.prefix + ':test';
    localStorage.setItem(key, '1');
    localStorage.removeItem(key);
    await drafts.restore();
  } catch {
    drafts = new TemporaryDrafts(initialState);
    notice('El navegador restringe el almacenamiento local. Descarga el borrador antes de cerrar o recargar.', true);
  }
  $('account').textContent = 'Copia privada · Sin publicación';
  $('studio').hidden = false;
  $('loading').hidden = true;
  if (!location.hash) history.replaceState(null, '', '#personalizar');
  openPanel(drafts, { guide, download, preview });
  if (drafts.changes.size) notice('Se recuperó un borrador de este dispositivo.');
}
start().catch(error => {
  $('loading').hidden = false;
  $('loading').textContent = 'Descarga el archivo y ábrelo en un navegador con almacenamiento local disponible. ' + error.message;
});
