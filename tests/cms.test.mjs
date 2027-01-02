import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import * as yaml from 'js-yaml';
import { assetPath, parseEntry, projectSlug, serializeEntry, slugify, validTour, validate } from '../admin/content.mjs';
import { pages, projectPath, blankProject } from '../admin/schema.mjs';
import { checkFile } from '../admin/media.mjs';
import { buildSite, loadEntries, loadSite } from '../lib/site.mjs';
import { verifyMedia } from '../lib/verify-media.mjs';
import configure from '../lib/editorial.cjs';

const entries = () => loadEntries(process.cwd());
const vita = projectPath + 'vita-tower.md';
const filesExist = url => fs.existsSync(decodeURIComponent(url.slice(1)));

test('el panel y Eleventy leen los mismos documentos sin perder campos o acentos', () => {
  const original = entries();
  assert.equal(pages.filter(page => !page.settings).length, 9);
  assert.equal(pages.filter(page => page.settings).length, 4);
  assert.deepEqual(validate(original, filesExist), []);
  for (const [name, data] of original) {
    assert.deepEqual(parseEntry(serializeEntry(data, yaml), yaml), data, name);
  }
  const site = loadSite();
  assert.equal(site.projects.length, 5);
  assert.equal(site.images, 32);
  assert.equal(site.zones.length, 4);
  assert.equal(site.es.signature_title, site.hero.titulo);
  assert.equal(site.en.signature_title, site.hero.en.titulo);
  assert.equal(site.projects.find(p => p.slug === 'oporto-tower').inquiry, 'oporto');
  assert.equal(site.projects.find(p => p.slug === 'reserva-90-neo').inquiry, 'reserva-90');
});

test('las rutas de proyecto son estables, únicas y separadas del panel', () => {
  assert.equal(slugify('  Ítaca & Álamos · 2 '), 'itaca-alamos-2');
  assert.equal(projectSlug(projectPath + 'oporto.md'), 'oporto-tower');
  assert.equal(projectSlug(projectPath + 'ejemplo-2.md'), 'ejemplo-2');
  for (const file of ['oporto-tower', 'admin', 'img', 'reserva-90', 'constructor', 'index', '..', 'a--b', '/a', 'aa.md/aa', 'A', 'a'.repeat(71)]) {
    assert.equal(projectSlug(projectPath + file + '.md'), '', file);
  }
  const data = entries();
  data.set('admin/index.html', {});
  assert.throws(() => buildSite(data, filesExist), /Ruta de contenido inválida/);
});

test('el catálogo, los sectores y los idiomas se recalculan con altas y bajas', () => {
  const data = entries();
  data.get(vita).visible = false;
  const project = {
    ...blankProject('Álamos', 1), sector: 'Centro · Avenida 1', descripcion: 'Única',
    gallery: [data.get(vita).gallery[0]], cover: data.get(vita).cover,
    mostrar_comercial: true, precio: '$10', estado: 'En venta', habitaciones: 1
  };
  data.set(projectPath + 'alamos.md', project);
  const site = buildSite(data, filesExist);
  assert.equal(site.projects[0].slug, 'alamos');
  assert.equal(site.projects[0].zone, 'centro');
  assert.deepEqual(site.projects[0].facts, ['1 alcoba', 'Desde $10', 'En venta']);
  assert.equal(site.en.signature_desc_alamos, 'Única');
  assert.ok(!site.projects.some(p => p.slug === 'vita-tower'));
  assert.ok(!site.zones.some(z => z.name === 'Torices'));
  assert.equal(site.images, 23);
  for (const [key, entry] of data) if (projectSlug(key)) entry.visible = false;
  assert.throws(() => buildSite(data, filesExist), /al menos un proyecto/);
});

test('se rechazan borradores incompletos, galerías inválidas y enlaces incorrectos', () => {
  const data = entries();
  data.delete(pages[0].path);
  data.get(vita).gallery[0].caption = ' ';
  data.get(vita).orden = -2;
  data.get(vita).recorrido = 'https://example.org/iframe/123';
  data.get(vita).cover = '/img/no-existe.jpg';
  data.get('editorial/pagina/contacto.md').whatsapp = '+57#';
  data.get('editorial/pagina/ubicaciones.md').mapa_embed = 'https://example.org/maps/embed?pb=1';
  data.get('editorial/configuracion/sitio.md').redes.instagram = 'https://www.instagram.com.example.org/';
  data.get('editorial/pagina/formulario.md').en.form_name_ph = '';
  const issues = validate(data, filesExist);
  assert.ok(issues.some(i => i.path === pages[0].path));
  for (const key of ['gallery', 'orden', 'recorrido', 'cover', 'whatsapp', 'mapa_embed', 'redes.instagram', 'en.form_name_ph']) {
    assert.ok(issues.some(i => i.key === key), key);
  }
});

test('solo los formatos y carpetas previstos se aceptan como recursos', () => {
  for (const url of ['//example.com/img/a.webp', 'data:image/svg+xml', '/img/%2e%2e/x.jpg', '/img/../x.jpg', '/img/a.svg', '/videos/a.jpg', '/img//a.jpg', '/img/a.jpg?x=1', '/img/a%2Fb.jpg']) {
    assert.equal(assetPath(url, 'image'), '', url);
  }
  assert.equal(assetPath('/img/con espacio/a.JPG', 'image'), '/img/con%20espacio/a.JPG');
  assert.equal(assetPath('/img/con%20espacio/a.JPG', 'image'), '/img/con%20espacio/a.JPG');
  assert.equal(assetPath('/docum/catalogo.pdf', 'pdf'), '/docum/catalogo.pdf');
  assert.equal(assetPath('/img/uploads/pelicula.webm', 'video'), '/img/uploads/pelicula.webm');
  assert.equal(validTour('https://tour.panoee.net/iframe/tour-1'), true);
  assert.equal(validTour('https://tour.panoee.com/abc?otro=1'), false);
  assert.equal(validTour('https://tour.panoee.com.example.org/abc'), false);
});

test('las cargas verifican tamaño, firma y extensión antes de subirlas', async () => {
  for (const [filename, contents, type] of [
    ['presentación.mp4', '0000ftypmp42', 'video'], ['Guía.pdf', '%PDF-1.7', 'pdf'],
    ['clip.webm', '\x1a\x45\xdf\xa3webm', 'video']
  ]) {
    const url = await checkFile(new File([Buffer.from(contents, 'latin1')], filename), type);
    assert.match(url, /^\/img\/uploads\/[a-z-]+-[a-f0-9-]{36}\.(mp4|webm|pdf)$/);
  }
  await assert.rejects(checkFile(new File(['otro'], 'foto.jpg'), 'image'), /no coincide/);
  await assert.rejects(checkFile(new File(['%PDF-1.6'], 'foto.png'), 'pdf'), /tipo/);
  await assert.rejects(checkFile({ size: 25 * 1024 * 1024 + 1 }, 'video'), /25 MB/);
  await assert.rejects(checkFile(new File([], 'vacio.pdf'), 'pdf'), /25 MB/);
});

test('el contenido de texto y los datos estructurados no se interpretan como código', () => {
  const filters = {};
  configure({
    ignores: { add() {} }, addWatchTarget() {}, addPassthroughCopy() {}, on() {},
    addFilter(key, fn) { filters[key] = fn; }
  });
  const value = "Ñ ' \\' \" \\\\ </script><i> & \u2028 \u2029";
  assert.equal(filters.htmlText('Título\n*énfasis* <b> &'), 'Título<br><em>énfasis</em> &lt;b&gt; &amp;');
  for (const quote of ["'", '"']) {
    const js = filters.jsText(value, quote);
    assert.ok(!js.includes('</script>'));
    assert.equal(vm.runInNewContext(js), value);
  }
  const json = filters.jsonScript([value]);
  assert.ok(!json.includes('<'));
  assert.deepEqual(JSON.parse(json), [value]);
  assert.throws(() => parseEntry('sin cabecera', yaml));
  assert.throws(() => parseEntry('---\ntitle: 1\ntitle: 2\n---\n', yaml));
});

test('la verificación de medios rechaza una portada ausente, vacía o sustituida por HTML', () => {
  const output = fs.mkdtempSync(path.join(os.tmpdir(), 'mariauxi-medios-'));
  try {
    const poster = path.join(output, 'img', 'portada.jpg');
    fs.mkdirSync(path.dirname(poster));
    fs.writeFileSync(path.join(output, 'index.html'), '<video poster="img/portada.jpg"></video>');
    assert.throws(() => verifyMedia(output, []), /Falta el archivo.*portada\.jpg/);
    for (const bad of ['', '<!DOCTYPE html><html lang="es"><body>Inicio</body></html>']) {
      fs.writeFileSync(poster, bad);
      assert.throws(() => verifyMedia(output, []), /Contenido vacío o HTML.*portada\.jpg/);
    }
    fs.copyFileSync('img/carrusel/reserva neo-tower/01-exterior-atardecer.jpg', poster);
    assert.deepEqual(verifyMedia(output, []), { pages: 1, files: 1 });
  } finally {
    fs.rmSync(output, { recursive: true, force: true });
  }
});

test('compilación principal preserva el panel y aplica cabeceras públicas sin bloquear las fichas', async () => {
  const output = fs.mkdtempSync(path.join(os.tmpdir(), 'mariauxi-production-'));
  try {
    process.env.CF_PAGES_BRANCH = 'main';
    process.env.CF_PAGES_COMMIT_SHA = '1'.repeat(40);
    const { default: Eleventy } = await import('@11ty/eleventy');
    const build = new Eleventy(undefined, output, { source: 'cli', quietMode: true });
    await build.init();
    assert.equal(path.resolve(build.outputDir), output);
    await build.write();
    const read = file => fs.readFileSync(path.join(output, file), 'utf8');
    const poster = 'img/carrusel/reserva-90-neo/01-exterior-atardecer.jpg';
    assert.ok(fs.readFileSync(path.join(output, poster)).equals(
      fs.readFileSync('img/carrusel/reserva neo-tower/01-exterior-atardecer.jpg')));
    const data = entries();
    const reserva = data.get(projectPath + 'reserva-90-neo.md');
    const film = () => buildSite(data, filesExist).projects.find(p => p.slug === 'reserva-90-neo').film;
    assert.ok(read('reserva-90-neo/index.html').includes('poster="' + film().poster + '"'));
    reserva.poster_video = reserva.gallery[1].path;
    assert.equal(film().poster, reserva.poster_video);
    reserva.poster_video = '';
    assert.equal(film().poster, '/' + poster);
    const login = read('admin/index.html');
    assert.match(login, /src="\/admin\/studio\.mjs"/);
    assert.doesNotMatch(login, /<script[^>]*src="https?:/);
    assert.match(read('admin/studio.mjs'), /yaml\.mjs/);
    assert.ok(read('admin/yaml.mjs').length > 1000);
    assert.equal(JSON.parse(read('admin/version.json')).commit, process.env.CF_PAGES_COMMIT_SHA);
    const headers = read('_headers');
    assert.equal(headers, fs.readFileSync('lib/admin-headers', 'utf8'));
    const routes = ['/', '/vita-tower/', '/oporto-tower/', '/reserva-90-neo/', '/itaca-tower/', '/marduk-tower/'];
    const editorial = ['/README', '/README/*', '/contenido', '/contenido/*'];
    const blocks = new Map(headers.trimEnd().split(/\n\s*\n/).map(block => {
      const [route, ...lines] = block.split('\n');
      return [route, lines.map(line => line.trim())];
    }));
    assert.deepEqual([...blocks.keys()], ['/admin/*', ...routes, ...editorial]);
    const admin = blocks.get('/admin/*').join('\n');
    assert.match(admin, /frame-ancestors 'none'/);
    assert.match(admin, /frame-src 'none'/);
    assert.match(admin, /X-Frame-Options: DENY/);
    assert.match(admin, /X-Robots-Tag: noindex, nofollow/);
    assert.match(admin, /Cache-Control: no-store/);
    assert.match(admin, /Referrer-Policy: no-referrer/);
    for (const route of routes) {
      const pub = blocks.get(route).join('\n');
      assert.doesNotMatch(pub, /X-Robots-Tag|Strict-Transport-Security|doubleclick\.net/);
      assert.match(pub, /frame-src [^;]*https:\/\/tour\.panoee\.net [^;]*https:\/\/tour\.panoee\.com/);
      assert.match(pub, /object-src 'none'/);
      assert.match(pub, /Permissions-Policy: camera=\(\), geolocation=\(\), microphone=\(\)/);
    }
    for (const route of editorial) assert.deepEqual(blocks.get(route), ['X-Robots-Tag: noindex, nofollow']);
    assert.match(read('index.html'), /id="lead-form" action="https:\/\/formspree.io\/f\/xgoqdogn"/);
    assert.equal(fs.existsSync(path.join(output, 'editorial')), false);
    assert.equal(fs.existsSync(path.join(output, 'admin/config.yml')), false);
    for (const [, text] of read('index.html').matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) JSON.parse(text);
  } finally {
    fs.rmSync(output, { recursive: true, force: true });
  }
});
