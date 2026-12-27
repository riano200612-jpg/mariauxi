import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as yaml from 'js-yaml';
import { configPath, defaults, maxExtra, options, presets, ratio } from '../admin/options.mjs';
import { mediaReferences, parseEntry, projectSlug, serializeEntry, validate } from '../admin/content.mjs';
import { projectPath, write } from '../admin/schema.mjs';
import { buildSite, loadEntries } from '../lib/site.mjs';

const oporto = projectPath + 'oporto.md';
const exists = url => fs.existsSync(decodeURIComponent(url.slice(1)));
const load = () => loadEntries(process.cwd());
const config = (entries, id) => entries.get(configPath(id));
const find = (parts, id) => parts.find(p => p.id === id);
const extra = {
  id: 'extra-aabbccddeeff', visible: true, titulo: 'Un *lugar*', texto: 'Prueba',
  titulo_en: 'A place', texto_en: 'Test', imagen: '/img/poster-mari.webp'
};

test('los cuatro ajustes iniciales conservan la web y no emiten estilos adicionales', () => {
  const data = load();
  for (const page of options) assert.deepEqual(data.get(page.path), defaults(page));
  const site = buildSite(data, exists);
  assert.equal(site.style, '');
  assert.equal(site.inicio.length, 11);
  assert.equal(site.partesFicha.length, 4);
  assert.equal(site.contactLink, '#contacto');
  assert.ok(site.projects.every(p => !p.customTour));
  for (const p of presets) {
    for (const key of ['tinta', 'acento', 'texto']) assert.ok(ratio(p[key], p.fondo) >= 4.5);
  }
});

test('el diseño acepta solo colores legibles y opciones cerradas', () => {
  const data = load();
  const appearance = config(data, 'apariencia');
  Object.assign(appearance, { fondo: '#ffffff', texto: '#EEEEEE', tinta: 'url(/)', acento: 'red',
    cuerpo: 'constructor', columnas: '9', esquinas: '</style>', fotos: 'unset', primera: 1 });
  const keys = validate(data, exists).map(i => i.key);
  for (const key of ['texto', 'tinta', 'acento', 'cuerpo', 'columnas', 'esquinas', 'fotos', 'primera']) {
    assert.ok(keys.includes(key), key);
  }
  assert.throws(() => buildSite(data, exists), /contraste/);
  assert.equal(ratio('incorrecto', '#ffffff'), 0);
});

test('la hoja generada refleja cada opción de estilo sin depender de direcciones externas', () => {
  const data = load();
  Object.assign(config(data, 'apariencia'), {
    tinta: '#202420', titulos: 'sistema', cuerpo: 'georgia', escala: 'mayor', espacio: 'compacto',
    altura: 'baja', encuadre: 'cover', columnas: 'una', primera: false, esquinas: 'rectas', fotos: 'cover'
  });
  const { style } = buildSite(data, exists);
  for (const fragment of ['#202420', 'system-ui', 'Georgia', '120%', '3.2vw', '50svh', 'video {object-fit:cover}',
    'repeat(1', 'grid-column:auto', 'border-radius:0', 'img {object-fit:cover}']) assert.ok(style.includes(fragment), fragment);
  assert.doesNotMatch(style, /url\(|https?:/);
});

test('las secciones personalizadas se conservan con sus imágenes y el orden elegido', () => {
  const data = load();
  const layout = config(data, 'estructura');
  layout.inicio.unshift(extra);
  layout.proyecto.reverse();
  assert.deepEqual([...mediaReferences(configPath('estructura'), layout)], [extra.imagen]);
  assert.deepEqual(parseEntry(serializeEntry(layout, yaml), yaml), layout);
  const site = buildSite(data, exists);
  assert.equal(site.inicio[0].plantilla, 'inicio/extra.njk');
  assert.equal(site.extras[0].texto_en, 'Test');
  assert.equal(site.partesFicha[0], 'ficha/video.njk');
  assert.equal(projectSlug(projectPath + extra.id + '.md'), '');
});

test('los bloques obligatorios no pueden desaparecer, repetirse ni elegir una plantilla arbitraria', () => {
  for (const change of [
    parts => parts.pop(), parts => parts.push(parts[0]), parts => { parts[0].id = '../admin'; },
    parts => { parts[0].visible = 'no'; }, parts => parts.push(null),
    parts => parts.forEach(p => { p.visible = false; }),
    parts => parts.push({ ...extra, texto_en: ' ' }), parts => parts.push({ ...extra, imagen: '/img/falta.webp' }),
    parts => parts.push({ ...extra, imagen: 'https://example.org/foto.png' }),
    parts => parts.push({ ...extra, titulo: 'x'.repeat(181) }),
    parts => { for (let i = 0; i <= maxExtra; i++) parts.push({ ...extra, id: 'extra-' + String(i).padStart(12, '0') }); }
  ]) {
    const data = load();
    change(config(data, 'estructura').inicio);
    assert.ok(validate(data, exists).some(i => i.key === 'inicio'));
  }
  const data = load();
  config(data, 'estructura').proyecto.push(extra);
  assert.throws(() => buildSite(data, exists), /cantidad/);
});

test('los enlaces se adaptan a los bloques que permanecen visibles', () => {
  const data = load();
  const layout = config(data, 'estructura');
  find(layout.inicio, 'coleccion').visible = false;
  assert.equal(buildSite(data, exists).heroLink, '#contacto');
  find(layout.inicio, 'contacto').visible = false;
  find(layout.proyecto, 'recorrido').visible = false;
  find(layout.proyecto, 'video').visible = false;
  const site = buildSite(data, exists);
  assert.ok(!site.shown.comparador);
  assert.equal(site.heroLink, site.wa);
  assert.equal(site.contactLink, site.wa);
  assert.ok(site.projects.every(p => !p.visit && !p.film));
  assert.ok(site.inicio.every(p => !['contacto','coleccion','comparador'].includes(p.id)));
});

test('los textos comunes y los específicos respetan la herencia al quitar una excepción', () => {
  const data = load();
  const project = data.get(oporto);
  const common = config(data, 'fichas');
  common.asesoria = 'Visita {proyecto} en {sector}, {ciudad}';
  common.alt = '{proyecto} · {foto}';
  const render = () => buildSite(data, exists).projects.find(p => p.slug === 'oporto-tower');
  write(project, 'textos.asesoria', 'Cita privada con {proyecto}');
  assert.equal(render().labels.asesoria, 'Cita privada con Oporto Tower');
  assert.equal(render().alternative[0], 'Oporto Tower · Fachada principal');
  write(project, 'textos.asesoria', '');
  assert.ok(!project.textos);
  assert.equal(render().labels.asesoria, 'Visita Oporto Tower en La Providencia, Cartagena');
  write(project, 'textos.espera', 'En breve…');
  assert.equal(render().customTour, true);
  project.menu = 'Oporto · Cartagena';
  project.opcion = 'Oporto 2';
  assert.equal(render().menuTitle, project.menu);
  assert.equal(render().optionTitle, project.opcion);
});

test('las consultas exigen un identificador público, un medio de respuesta y el consentimiento en ambos idiomas', () => {
  const data = load();
  const form = config(data, 'envios');
  for (const value of ['https://example.org', '../aaaaaaa', 'x', 'nombre@empresa.com', 'contraseña!', 'abcdabcd?test']) {
    form.formspree = value;
    assert.ok(validate(data, exists).some(i => i.key === 'formspree'));
  }
  form.formspree = 'abcdefgh';
  form.asunto = 'Nuevo\nMensaje';
  form.consentimiento = true;
  find(form.campos, 'email').modo = 'oculto';
  const issues = validate(data, exists);
  for (const key of ['campos','asunto','aviso','aviso_en']) assert.ok(issues.some(i => i.key === key));
  Object.assign(form, { asunto: 'Nuevo mensaje', aviso: 'Acepto', aviso_en: 'I agree' });
  find(form.campos, 'telefono').modo = 'obligatorio';
  const site = buildSite(data, exists);
  assert.equal(site.es.form_phone_ph, 'WhatsApp');
  assert.equal(site.en.form_phone_label, 'WhatsApp');
  find(form.campos, 'mensaje').modo = 'readonly';
  assert.ok(validate(data, exists).some(i => i.key === 'campos'));
  form.campos.pop();
  assert.ok(validate(data, exists).some(i => i.key === 'campos'));
});

test('al desactivar el formulario queda una alternativa o se oculta la sección', () => {
  const data = load();
  const form = config(data, 'envios');
  form.activo = false;
  assert.deepEqual(validate(data, exists), []);
  form.whatsapp = false;
  assert.ok(validate(data, exists).some(i => i.key === 'activo'));
  find(config(data, 'estructura').inicio, 'contacto').visible = false;
  assert.deepEqual(validate(data, exists), []);
});
