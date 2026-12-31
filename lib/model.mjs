import { assetPath, projectSlug, slugify, validate } from '../admin/content.mjs';
import { pages } from '../admin/schema.mjs';
import { extraPart, projectText, defaults, options } from '../admin/options.mjs';
import { appearance } from './appearance.mjs';

const standardText = defaults(options.find(page => page.id === 'fichas'));

function prepareProject(file, entry, common, detailShown) {
  const label = (key, photo) => projectText(common, entry, key, photo);
  const labels = Object.fromEntries(Object.keys(standardText).map(key => [key, label(key)]));
  const customTour = ['espera', 'nombre_360'].some(key => labels[key] !== projectText(standardText, { title: entry.title }, key));
  const slug = projectSlug(file);
  const [first, ...rest] = entry.title.split(' ');
  const group = entry.sector.split('·')[0].trim() || entry.sector;
  const zone = new Map([['La Providencia', 'providencia'], ['Vía 90A', 'via90'], ['all', 'sector-all']]).get(group) || slugify(group);
  const facts = [];
  if (entry.area) facts.push(entry.area);
  for (const [count, unit] of [[entry.habitaciones, 'alcoba'], [entry.banos, 'bano'], [entry.parqueaderos, 'parqueadero']]) {
    if (count) facts.push(count + ' ' + labels[unit + (count === 1 ? '' : 's')]);
  }
  if (entry.mostrar_comercial) {
    if (entry.precio) facts.push(labels.desde + ' ' + entry.precio);
    if (entry.estado) facts.push(entry.estado);
  }
  const cover = assetPath(entry.cover, 'image');
  const oporto = slug === 'oporto-tower' && entry.title === 'Oporto Tower';
  const filmSettings = {
    '/videos/vita-tower-presentacion.mp4': { seconds: 20 },
    '/videos/reserva-90-nuo.mp4': { seconds: 45, poster: '/img/carrusel/reserva-90-neo/01-exterior-atardecer.jpg' }
  }[entry.video];
  return {
    ...entry, slug, first, labels, customTour, menuTitle: entry.menu || (oporto ? 'Oporto Apartamentos' : entry.title),
    optionTitle: entry.opcion || (oporto ? 'Oporto' : entry.title), rest: rest.join(' '), group, zone, facts, cover,
    cardFacts: facts.map(x => x.replace(' construidos', '')),
    inquiry: ({ 'oporto-tower': 'oporto', 'reserva-90-neo': 'reserva-90' })[slug] || slug,
    descriptionKey: 'signature_desc_' + slug.replaceAll('-', '_'),
    pdf: assetPath(entry.pdf, 'pdf'),
    photos: entry.gallery.map(photo => assetPath(photo.path, 'image')),
    captions: entry.gallery.map(photo => photo.caption),
    alternative: entry.gallery.map(photo => label('alt', photo.caption)),
    visit: detailShown.recorrido && entry.recorrido && {
      source: entry.recorrido, poster: assetPath(entry.poster_recorrido, 'image') || cover,
      alternative: label('alt', entry.descripcion_poster || (entry.poster_recorrido === '/img/carrusel/vita-tower/08-sala-balcon.webp' ?
        'Sala con balcón' : entry.gallery.find(photo => photo.path === entry.poster_recorrido)?.caption || 'Recorrido virtual'))
    },
    film: detailShown.video && entry.video && {
      id: ({ 'vita-tower': 'video-vita', 'reserva-90-neo': 'video-reserva' })[slug] || 'video-proyecto',
      src: assetPath(entry.video, 'video'), poster: assetPath(entry.poster_video, 'image') || filmSettings?.poster || cover, portrait: entry.vertical,
      seconds: filmSettings?.seconds
    }
  };
}

export function buildSite(entries, exists) {
  const issues = validate(entries, exists);
  if (issues.length) throw new Error(issues.map(i => i.path + ' — ' + i.message).join('\n'));
  const translations = { es: {}, en: {} };
  const data = {};
  for (const page of pages) {
    const entry = entries.get(page.path);
    data[page.id] = entry;
    for (const field of page.copy) {
      translations.es[field.name] = entry[field.key];
      translations.en[field.name] = entry.en[field.key];
    }
    for (const { key, type } of page.fields) {
      if (type === 'image' || type === 'video' || type === 'icon') {
        const [field, child] = key.split('.');
        if (child) entry[field][child] = assetPath(entry[field][child], type);
        else entry[field] = assetPath(entry[field], type);
      }
    }
  }
  const { estructura, envios } = data;
  const visibility = parts => Object.fromEntries(parts.map(item => [item.id, item.visible]));
  const shown = visibility(estructura.inicio);
  // El comparador se alimenta de las tarjetas de la colección.
  shown.comparador = shown.comparador && shown.coleccion;
  const detailShown = visibility(estructura.proyecto);
  const inicio = estructura.inicio.filter(item => shown[item.id]).map(item => ({
    ...item, plantilla: 'inicio/' + (extraPart(item.id) ? 'extra' : item.id) + '.njk',
    imagen: assetPath(item.imagen, 'image')
  }));
  const extras = inicio.filter(item => extraPart(item.id));
  const partesFicha = estructura.proyecto.filter(item => item.visible).map(item => 'ficha/' + item.id + '.njk');
  const modes = Object.fromEntries(envios.campos.map(item => [item.id, item.modo]));
  if (modes.telefono === 'obligatorio') {
    for (const language of Object.values(translations)) {
      for (const key of ['form_phone_label', 'form_phone_ph']) {
        language[key] = language[key].replace(/\s*\((opcional|optional)\)\s*$/i, '');
      }
    }
  }
  const projects = Array.from(entries)
    .filter(([file, entry]) => projectSlug(file) && entry.visible)
    .map(([file, entry]) => prepareProject(file, entry, data.fichas, detailShown))
    .sort((a, b) => a.orden - b.orden || a.slug.localeCompare(b.slug));
  const groups = new Map();
  for (const project of projects) {
    translations.es[project.descriptionKey] = project.descripcion;
    translations.en[project.descriptionKey] = project.descripcion_en || project.descripcion;
    if (!groups.has(project.zone)) groups.set(project.zone, { id: project.zone, name: project.group, count: 0 });
    groups.get(project.zone).count++;
  }
  const zones = [...groups.values()];
  const galleries = {};
  const galleryOrder = ['oporto-tower', 'reserva-90-neo', 'itaca-tower', 'marduk-tower', 'vita-tower'];
  for (const p of [...projects].sort((a, b) => galleryOrder.indexOf(a.slug) - galleryOrder.indexOf(b.slug))) {
    const id = ['itaca-tower', 'marduk-tower'].includes(p.slug) ? p.inquiry.slice(0, -6) : p.inquiry;
    galleries[id] = p.slug === 'itaca-tower' && p.photos[3] === p.cover ? [...p.photos.slice(3), ...p.photos.slice(0, 3)] : p.photos;
  }
  const images = projects.reduce((n, p) => n + p.photos.length, 0);
  const { telefono, whatsapp, whatsapp_mensaje } = data.contacto;
  const phoneNumber = number => '+' + number.replace(/^(57)(\d{3})(\d{3})(\d{4})$/, '$1 $2 $3 $4');
  const catalog = projects.filter(p => p.slug !== 'vita-tower');
  if (!catalog.length) catalog.push(...projects);
  const names = catalog.map(p => p.menuTitle);
  const catalogNames = names.length === 1 ? names[0] : names.slice(0, -1).join(', ') + ' y ' + names.at(-1);
  const networks = Object.values(data.sitio.redes).filter(Boolean);
  const wa = 'https://wa.me/' + whatsapp + '?text=' + encodeURIComponent(whatsapp_mensaje);
  const contactLink = shown.contacto ? '#contacto' : wa;
  const target = data.hero.boton_link;
  const targetId = ({ '#proyectos': 'comparador', '#manifesto': 'historia' })[target] || target.slice(1);
  return {
    ...data, projects, galleries, translations, es: translations.es, en: translations.en, images, zones,
    zonesByCount: [...zones].sort((a, b) => b.count - a.count), phone: phoneNumber(telefono), waPhone: phoneNumber(whatsapp), networks,
    wa, contactLink, shown, detailShown, inicio, partesFicha, extras, modes,
    heroLink: shown[targetId] ? target : shown.coleccion ? '#coleccion' : contactLink,
    style: appearance(data.apariencia, { inicio, extras, envios, shown }),
    catalog, catalogNames
  };
}
