#!/usr/bin/env bash
# Actualiza el video y genera el póster de la portada en la fuente del panel.
# Requiere npm ci y ffmpeg. El video debe existir en img/uploads/.
# Uso: ./update-hero-video.sh nombre-del-video.mp4

set -euo pipefail

if [ $# -ne 1 ]; then
  echo "Uso: $0 nombre-del-video.mp4" >&2
  exit 1
fi

FILENAME="$1"
UPLOAD_PATH="img/uploads/${FILENAME}"

if [ ! -f "${UPLOAD_PATH}" ]; then
  echo "❌ No existe ${UPLOAD_PATH} — verifica el nombre exacto (mayúsculas/minúsculas incluidas)." >&2
  exit 1
fi

if [[ ! "$FILENAME" =~ ^[A-Za-z0-9_-][A-Za-z0-9._-]*\.(mp4|webm)$ ]]; then
  echo "Usa un archivo MP4 o WebM con un nombre sin espacios ni subcarpetas." >&2
  exit 1
fi

if [ ! -f editorial/pagina/hero.md ] || [ ! -d node_modules/js-yaml ]; then
  echo "Abre la raíz del proyecto e instala las dependencias con npm ci." >&2
  exit 1
fi

if ! command -v ffmpeg >/dev/null 2>&1; then
  echo "❌ ffmpeg no está instalado — no se puede generar el poster." >&2
  exit 1
fi

# Nombre del poster basado en el nombre del video (sin extensión) + "-poster.jpg"
BASENAME="${FILENAME%.*}"
POSTER_FILENAME="${BASENAME}-poster.jpg"
POSTER_PATH="img/uploads/${POSTER_FILENAME}"

echo "→ Generando poster desde ${UPLOAD_PATH}..."
ffmpeg -y -i "${UPLOAD_PATH}" -ss 00:00:00.5 -update 1 -vframes 1 -q:v 2 "${POSTER_PATH}" -loglevel error

if [ ! -s "${POSTER_PATH}" ]; then
  echo "❌ El poster no se generó correctamente (archivo vacío o inexistente)." >&2
  exit 1
fi

echo "✓ Poster generado: ${POSTER_PATH}"

node --input-type=module - "$UPLOAD_PATH" "$POSTER_PATH" <<'NODE'
import fs from 'node:fs';
import * as yaml from 'js-yaml';
import { loadEntries, buildSite } from './lib/site.mjs';
import { serializeEntry } from './admin/content.mjs';

const entries = loadEntries(process.cwd());
const file = 'editorial/pagina/hero.md';
const hero = entries.get(file);
hero.video = '/' + process.argv[2];
hero.poster = '/' + process.argv[3];
buildSite(entries, url => fs.existsSync(decodeURIComponent(url.slice(1))));
fs.writeFileSync(file, serializeEntry(hero, yaml));
console.log('Portada actualizada en ' + file);
NODE
