// Documento autónomo para revisar el CMS sin sesión, red ni capacidad de publicación.
// Uso: npm run demo:local -- ../Mariauxi-CMS-local.html
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import nunjucks from 'nunjucks';
import { loadEntries, loadSite } from '../lib/site.mjs';
import { assetPath, mediaKind } from '../admin/content.mjs';
import filters from '../lib/filters.cjs';

const output = path.resolve(process.argv[2] || '../Mariauxi-CMS-local.html');
const root = fs.realpathSync('.');
const dir = fs.realpathSync(path.dirname(output));
if (!output.endsWith('.html') || dir === root || dir.startsWith(root + path.sep) ||
    fs.lstatSync(output, { throwIfNoEntry: false })?.isSymbolicLink()) {
  throw new Error('Usa una ruta HTML fuera del repositorio para mantener la copia fuera de la web.');
}
const read = file => fs.readFileSync(file, 'utf8');
const safe = filters.jsonScript;
const encode = text => Buffer.from(text).toString('base64');
const digest = value => createHash('sha256').update(value).digest('hex').slice(0, 16);
loadSite(); // Rechazar una copia con referencias rotas o ajustes no válidos.
const entries = [...loadEntries('.')];
const media = [];
for (const folder of ['img', 'videos', 'docum']) {
  for (const relative of fs.readdirSync(folder, { recursive: true }).sort()) {
    const name = path.join(folder, relative);
    const info = fs.lstatSync(name);
    const kind = mediaKind(name);
    const url = assetPath('/' + name, kind);
    if (!info.isFile() || !url || !fs.realpathSync(name).startsWith(root + path.sep)) continue;
    media.push([url, { kind, size: info.size, data: kind === 'image' ? fs.readFileSync(name).toString('base64') : '' }]);
  }
}
media.push(['/favicon.ico', { kind: 'icon', data: fs.readFileSync('favicon.ico').toString('base64') }]);
const snapshot = { id: digest(safe(entries)), entries, media };

// Una lista cerrada de módulos de presentación. No se empaquetan los clientes de GitHub o de OAuth.
const modules = [
  ...['content','customize','drafts','editor','media','options','panel','review','schema','ui'].map(name => 'admin/' + name + '.mjs'),
  'lib/appearance.mjs', 'lib/model.mjs', 'scripts/local/editor.mjs'
];
const imports = {};
for (const file of modules) {
  const source = read(file).replace(/from '([^']+\.mjs)'/g, (_, target) => {
    const name = path.posix.join(path.posix.dirname(file), target);
    if (!modules.includes(name)) throw new Error('Dependencia no prevista en la copia local: ' + name);
    return "from '@local/" + name + "'";
  });
  if (/\bfetch\s*\(|XMLHttpRequest|window\.open\s*\(/.test(source)) throw new Error('Acceso de red en ' + file);
  imports['@local/' + file] = 'data:text/javascript;base64,' + encode(source);
}

const env = new nunjucks.Environment(null, { autoescape: false });
for (const [key, fn] of Object.entries(filters)) env.addFilter(key, fn);
const templates = ['index.njk', 'project-gallery.njk', 'carrusel-inmobiliario.njk'];
for (const dir of ['inicio','ficha']) {
  for (const file of fs.readdirSync('_includes/' + dir).sort()) if (file.endsWith('.njk')) templates.push(dir + '/' + file);
}
const compiled = templates.map(name => {
  let source = read(name === 'index.njk' ? name : '_includes/' + name);
  if (name === 'index.njk') source = source.slice(source.indexOf('<body>') + 6, source.indexOf('<script>\nconst translations'));
  if (name === 'project-gallery.njk') source = source.slice(0, source.indexOf('<!doctype')) + source.split('<body>')[1].split('</body>')[0];
  source = source.replace(/<noscript>[\s\S]*?<\/noscript>/g, '').replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, '');
  return nunjucks.precompileString(source, { name, env });
}).join('\n');
const css = files => files.map(name => read('css/' + name + '.css')).join('\n');
const styles = {
  home: read('index.njk').split('<style>')[1].split('</style>')[0] + '\n' +
    css(['cms-projects-fix','cms-project-modal','carrusel','signature','private-collection']),
  detail: css(['vita-tower','private-gallery']),
  local: read('scripts/local/preview.css')
};
const runtime = read('node_modules/nunjucks/browser/nunjucks-slim.min.js').replace(/\/\/# sourceMappingURL=.*/g, '');
const register = Object.entries(filters).map(([name, fn]) => 'env.addFilter(' + safe(name) + ', ' + fn.toString() + ');').join('\n');
const setup = [runtime, compiled, 'window.localFilters = function(env) {', register, '};'].join('\n');
const html = read('admin/index.html');
const content = html.slice(html.indexOf('<div id="studio"'), html.indexOf('</body>'))
  .replace(/<a class="text-button mobile-site".*?<\/a>/, '<button class="text-button mobile-site">Vista local</button>')
  .replace(/<a class="site-link".*?<\/a>/, '<button class="site-link" id="site-link">Vista local</button>')
  .replace('Cerrar sesión', 'Recargar copia')
  .replace('<span class="save-info"', '<span class="offline-flag">Sin conexión</span><span class="save-info"');
const page = `<!doctype html>
<html lang="es-CO">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<meta name="referrer" content="no-referrer">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; base-uri 'none'; object-src 'none'; connect-src 'none'; style-src 'unsafe-inline'; img-src blob: data:; media-src blob:; script-src 'unsafe-inline' data:; frame-src 'self' about:; form-action 'none'">
<title>María Auxi · CMS local</title>
<style>${read('admin/studio.css')}\n${read('scripts/local/panel.css')}</style>
<script type="importmap">${safe({ imports })}</script>
</head>
<body>
<p id="loading" role="status">Preparando el panel privado de María Auxi… Si no se abre, descarga el archivo y ábrelo en Chrome, Edge o Safari actualizado.</p>
${content}
<script type="application/json" id="source">${safe(snapshot)}</script>
<script type="application/json" id="styles">${safe(styles)}</script>
<script type="text/plain" id="nunjucks-license">${read('node_modules/nunjucks/LICENSE')}</script>
<script>${setup.replace(/<\/script/gi, '<\\/script')}</script>
<script type="module">import '@local/scripts/local/editor.mjs';</script>
</body>
</html>`;
fs.writeFileSync(output, page);
console.log('Copia local generada en ' + output + ' · ' + entries.length + ' documentos · ' +
  media.filter(([, item]) => item.kind === 'image').length + ' fotos.');
