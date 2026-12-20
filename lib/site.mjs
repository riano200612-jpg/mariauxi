import fs from 'node:fs';
import path from 'node:path';
import * as yaml from 'js-yaml';
import { assetPath, parseEntry, projectSlug, slugify, validate } from '../admin/content.mjs';
import { pages, projectPath } from '../admin/schema.mjs';

function prepareProject(file, entry) {
  const slug = projectSlug(file);
  const [first, ...rest] = entry.title.split(' ');
  const group = entry.sector.split('·')[0].trim() || entry.sector;
  const zone = new Map([['La Providencia', 'providencia'], ['Vía 90A', 'via90'], ['all', 'sector-all']]).get(group) || slugify(group);
  const facts = [];
  if (entry.area) facts.push(entry.area);
  for (const [count, unit] of [[entry.habitaciones, 'alcoba'], [entry.banos, 'baño'], [entry.parqueaderos, 'parqueadero']]) {
    if (count) facts.push(count + ' ' + unit + (count === 1 ? '' : 's'));
  }
  if (entry.mostrar_comercial) {
    if (entry.precio) facts.push('Desde ' + entry.precio);
    if (entry.estado) facts.push(entry.estado);
  }
  const cover = assetPath(entry.cover, 'image');
  const oporto = slug === 'oporto-tower' && entry.title === 'Oporto Tower';
  const filmSettings = {
    '/videos/vita-tower-presentacion.mp4': { seconds: 56 },
    '/videos/reserva-90-nuo.mp4': { seconds: 45, poster: '/img/carrusel/reserva-90-neo/01-exterior-atardecer.jpg' }
  }[entry.video];
  return {
    ...entry, slug, first, menuTitle: oporto ? 'Oporto Apartamentos' : entry.title,
    optionTitle: oporto ? 'Oporto' : entry.title, rest: rest.join(' '), group, zone, facts, cover,
    cardFacts: facts.map(x => x.replace(' construidos', '')),
    inquiry: ({ 'oporto-tower': 'oporto', 'reserva-90-neo': 'reserva-90' })[slug] || slug,
    descriptionKey: 'signature_desc_' + slug.replaceAll('-', '_'),
    pdf: assetPath(entry.pdf, 'pdf'),
    photos: entry.gallery.map(photo => assetPath(photo.path, 'image')),
    captions: entry.gallery.map(photo => photo.caption),
    visit: entry.recorrido && {
      source: entry.recorrido, poster: assetPath(entry.poster_recorrido, 'image') || cover,
      posterLabel: entry.poster_recorrido === '/img/carrusel/vita-tower/08-sala-balcon.webp' ? 'Sala con balcón' : entry.gallery.find(photo => photo.path === entry.poster_recorrido)?.caption || 'Recorrido virtual'
    },
    film: entry.video && {
      id: ({ 'vita-tower': 'video-vita', 'reserva-90-neo': 'video-reserva' })[slug] || 'video-proyecto',
      src: assetPath(entry.video, 'video'), poster: assetPath(entry.poster_video, 'image') || filmSettings?.poster || cover, portrait: entry.vertical,
      seconds: filmSettings?.seconds
    }
  };
}

export function loadEntries(root) {
  const projectFiles = fs.readdirSync(path.join(root, projectPath)).filter(file => file.endsWith('.md')).sort();
  const paths = [...pages.map(p => p.path), ...projectFiles.map(name => projectPath + name)];
  return new Map(paths.map(file => {
    try { return [file, parseEntry(fs.readFileSync(path.join(root, file), 'utf8'), yaml)]; }
    catch (error) { throw new Error(file + ' — ' + error.message); }
  }));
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
  const projects = Array.from(entries)
    .filter(([file, entry]) => projectSlug(file) && entry.visible)
    .map(([file, entry]) => prepareProject(file, entry))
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
  return {
    ...data, projects, galleries, translations, es: translations.es, en: translations.en, images, zones,
    zonesByCount: [...zones].sort((a, b) => b.count - a.count), phone: phoneNumber(telefono), waPhone: phoneNumber(whatsapp), networks,
    wa: 'https://wa.me/' + whatsapp + '?text=' + encodeURIComponent(whatsapp_mensaje),
    catalog, catalogNames
  };
}

export function loadSite(root = process.cwd()) {
  return buildSite(loadEntries(root), url => {
    const file = path.join(root, decodeURIComponent(url.slice(1)));
    return fs.existsSync(file) && fs.statSync(file).isFile() && fs.statSync(file).size > 0;
  });
}
