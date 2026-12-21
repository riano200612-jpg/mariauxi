const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');

// Solo se admiten énfasis y saltos de línea. El contenido libre nunca se interpreta como HTML.
function htmlText(text, role) {
  const em = role === 'oporto_subtitle' ? '<em style="color:var(--rose-lt);" data-i18n="oporto_subtitle_em">' : '<em>';
  return String(text).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
    .replace(/\*([^*\n]+)\*/g, (_, phrase) => em + phrase + '</em>').replace(/\n/g, '<br>');
}

function jsText(value, quote = '"') {
  const encoded = JSON.stringify(String(value)).slice(1, -1).replace(/<(?=\/?script|!--)/gi, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
  return quote === "'" ? "'" + encoded.replace(/\\"/g, '"').replaceAll("'", "\\'") + "'" : '"' + encoded + '"';
}

function jsonScript(value, spaces) {
  return JSON.stringify(value, null, spaces).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026');
}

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
  config.addFilter('htmlText', htmlText);
  config.addFilter('jsText', jsText);
  config.addFilter('jsonScript', jsonScript);
  config.addFilter('padded', value => String(value).padStart(2, '0'));
  config.addFilter('mediaMime', value => value.toLowerCase().endsWith('.webm') ? 'video/webm' : 'video/mp4');
  config.addFilter('relativeAsset', value => value.slice(1));
  config.addFilter('spaced', value => value.replace(/([^ ])<br>/g, '$1 <br>'));
  config.addFilter('arrow', value => value.replace(/↗$/, '<span aria-hidden="true">↗</span>'));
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
          const start = page.content.indexOf(prefix) + prefix.length;
          const end = page.content.indexOf('"', start);
          fs.writeFileSync(page.outputPath, page.content.slice(0, start) + version + page.content.slice(end));
        }
      }
    }
    update('js/private-collection.js', text => text
      .replace('https://wa.me/573104325477', 'https://wa.me/' + site.contacto.whatsapp)
      .replace("'Hola María Auxi, quiero '", () => jsText('Hola ' + site.sitio.nombre_marca + ', quiero ', "'")));
    update('js/oporto-tour.js', text => text.replace(/const allowed = new Set\((\[.*\])\);/, (all, list) => {
      const allowed = new Set(JSON.parse(list));
      for (const p of site.projects) if (p.visit) allowed.add(p.visit.source);
      return 'const allowed = new Set(' + JSON.stringify([...allowed]) + ');';
    }));
    update('sitemap.xml', text => {
      const slugs = new Set(site.projects.map(p => p.slug));
      const base = text.replace(/  <url>\n    <loc>https:\/\/mariauxi\.com\/([\w-]+)\/<\/loc>\n  <\/url>\n/g,
        (row, slug) => slugs.delete(slug) ? row : '');
      const extra = [...slugs].map(slug => '  <url>\n    <loc>https://mariauxi.com/' + slug + '/</loc>\n  </url>\n').join('');
      return base.replace('</urlset>', extra + '</urlset>');
    });
  });
};
