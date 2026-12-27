const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');

const filters = require('./filters.cjs');
const { jsText } = filters;

module.exports = function (config) {
  config.ignores.add('editorial/**');
  config.ignores.add('admin/**');
  config.ignores.add('lib/**');
  config.addWatchTarget('editorial/');
  config.addWatchTarget('admin/');
  // La ficha y las copias en caché usan esta dirección histórica para la portada del video.
  config.addPassthroughCopy({
    'img/carrusel/reserva neo-tower/01-exterior-atardecer.jpg': 'img/carrusel/reserva-90-neo/01-exterior-atardecer.jpg'
  });
  config.addPassthroughCopy({ 'lib/admin-headers': '_headers' });
  const production = process.env.CF_PAGES_BRANCH === 'main';
  if (production) {
    config.addPassthroughCopy('admin');
    config.addPassthroughCopy({ 'node_modules/js-yaml/dist/js-yaml.mjs': 'admin/yaml.mjs' });
    config.addPassthroughCopy({ 'node_modules/js-yaml/LICENSE': 'admin/js-yaml-LICENSE.txt' });
  } else {
    config.addPassthroughCopy({ 'lib/preview.html': 'admin/index.html' });
  }
  for (const [name, filter] of Object.entries(filters)) config.addFilter(name, filter);
  config.on('eleventy.after', async ({ dir, results }) => {
    const home = results.find(result => result.url === "/");
    const output = home?.outputPath ? path.dirname(home.outputPath) : dir.output;
    const sha = process.env.CF_PAGES_COMMIT_SHA;
    const version = { commit: production && /^[a-f0-9]{40}$/.test(sha) ? sha : null };
    fs.writeFileSync(path.join(output, 'admin/version.json'), JSON.stringify(version));

    // Preservar las rutas y los scripts públicos existentes. Actualizar sus datos solo al editar.
    const { loadSite } = await import('./site.mjs');
    const site = loadSite();
    if (production) {
      const { verifyMedia } = await import('./verify-media.mjs');
      verifyMedia(output, site.projects);
    }
    function update(file, transform) {
      const text = fs.readFileSync(file, 'utf8');
      const result = transform(text);
      const destination = path.join(output, file);
      if (fs.readFileSync(destination, 'utf8') !== result) fs.writeFileSync(destination, result);
      // Un teléfono o recorrido nuevo debe invalidar el script que guarda el navegador.
      if (file.endsWith('.js') && result !== text) {
        const version = createHash('sha256').update(result).digest('hex').slice(0, 12);
        const prefix = 'src="/' + file + '?v=';
        for (const page of results.filter(p => p.outputPath?.endsWith('/index.html') && p.content?.includes(prefix))) {
          const html = fs.readFileSync(page.outputPath, 'utf8');
          const start = html.indexOf(prefix) + prefix.length;
          const end = html.indexOf('"', start);
          fs.writeFileSync(page.outputPath, html.slice(0, start) + version + html.slice(end));
        }
      }
    }
    update('js/signature.js', text => site.shown.coleccion ? text :
      text.slice(0, text.indexOf('  const filters =')) + text.slice(text.indexOf('  const hero =')));
    update('js/private-collection.js', text => {
      // Con la colección oculta, la lista de opciones sigue siendo la fuente fiable.
      if (!site.shown.coleccion) text = text.replace('cards.some(c=>c.id===requested)',
        'Array.from(project.options).some(o=>o.value===(routeValues[requested]||requested))');
      return text.replace('https://wa.me/573104325477', 'https://wa.me/' + site.contacto.whatsapp)
        .replace("'Hola María Auxi, quiero '", () => jsText('Hola ' + site.sitio.nombre_marca + ', quiero ', "'"));
    });
    update('js/oporto-tour.js', text => {
      if (site.projects.some(p => p.customTour)) {
        text = text.replace('frame.title = ', 'frame.title = start.dataset.title || ')
          .replace("status.textContent = 'Si ", "status.textContent = start.dataset.status || 'Si ");
      }
      return text.replace(/const allowed = new Set\((\[.*\])\);/, (all, list) => {
        const allowed = new Set(JSON.parse(list));
        for (const p of site.projects) if (p.visit) allowed.add(p.visit.source);
        return 'const allowed = new Set(' + JSON.stringify([...allowed]) + ');';
      });
    });
    update('sitemap.xml', text => {
      const slugs = new Set(site.projects.map(p => p.slug));
      const base = text.replace(/  <url>\n    <loc>https:\/\/mariauxi\.com\/([\w-]+)\/<\/loc>\n  <\/url>\n/g,
        (row, slug) => slugs.delete(slug) ? row : '');
      const extra = [...slugs].map(slug => '  <url>\n    <loc>https://mariauxi.com/' + slug + '/</loc>\n  </url>\n').join('');
      return base.replace('</urlset>', extra + '</urlset>');
    });
  });
};
