import fs from 'node:fs';
import path from 'node:path';
import { Parser } from 'htmlparser2';
import { assetPath } from '../admin/content.mjs';

const origin = 'https://mariauxi.com';

function checkFile(root, url, kind) {
  const name = assetPath(url.pathname, kind);
  if (!name) throw new Error('Ruta o formato no válido');
  const file = path.join(root, decodeURIComponent(name.slice(1)));
  if (!fs.statSync(file, { throwIfNoEntry: false })?.isFile()) throw new Error('Falta el archivo');
  // Una respuesta HTML con estado 200 no es un recurso multimedia.
  const handle = fs.openSync(file, 'r');
  try {
    const bytes = Buffer.alloc(256);
    const size = fs.readSync(handle, bytes);
    if (!size || /^\s*(?:<!doctype html|<html\b)/i.test(bytes.toString('utf8', 0, size))) {
      throw new Error('Contenido vacío o HTML');
    }
  } finally {
    fs.closeSync(handle);
  }
}

// Inspeccionar las referencias finales, incluidas las portadas generadas por la plantilla.
export function verifyMedia(root, projects) {
  const checked = new Set();
  const pages = ['/', ...projects.map(project => '/' + project.slug + '/')];
  for (const route of pages) {
    const html = fs.readFileSync(path.join(root, route.slice(1), 'index.html'), 'utf8');
    function check(value, kind) {
      if (!value) return;
      const url = new URL(value, origin + route);
      if (url.origin !== origin) return;
      const key = kind + ':' + url.pathname;
      if (checked.has(key)) return;
      try { checkFile(root, url, kind); }
      catch (error) { throw new Error(route + ' — ' + error.message + ' — ' + url.pathname); }
      checked.add(key);
    }
    new Parser({
      onopentag(tag, attrs) {
        if (tag === 'img') check(attrs.src, 'image');
        if (tag === 'video') {
          if (!attrs.poster) throw new Error(route + ' — Falta la portada del video');
          check(attrs.poster, 'image');
        }
        if (tag === 'video' || tag === 'source') check(attrs.src, 'video');
        if (tag === 'a' && /\.pdf(?:[?#]|$)/i.test(attrs.href)) check(attrs.href, 'pdf');
      }
    }).end(html);
  }
  return { pages: pages.length, files: checked.size };
}
