// Compara dos compilaciones de producción sin excluir ningún recurso que vea el visitante.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const [base, candidate] = process.argv.slice(2);
assert.ok(base && candidate, 'Uso: node tests/compare-public.cjs <original> <candidato>');

function inventory(root) {
  const files = [];
  function visit(dir) {
    for (const item of fs.readdirSync(path.join(root, dir), { withFileTypes: true })) {
      const file = path.join(dir, item.name);
      if (file === 'admin' || file === '_headers') continue;
      if (item.isDirectory()) visit(file);
      else if (item.isFile()) files.push(file);
      else throw new Error('Archivo inesperado en la publicación ' + file);
    }
  }
  visit('');
  assert.ok(files.includes('index.html'));
  return files.sort();
}

function publicHeaders(root) {
  const file = path.join(root, '_headers');
  return fs.existsSync(file)
    ? fs.readFileSync(file, 'utf8').replace(/^\/admin\/\*\r?\n(?:[ \t]+[^\n]+\r?\n?)*/gm, '').trim()
    : '';
}

const oldFiles = inventory(base);
assert.deepEqual(inventory(candidate), oldFiles, 'Cambió la lista de archivos públicos');
assert.equal(publicHeaders(base), publicHeaders(candidate), 'Cambiaron las cabeceras públicas');
const changed = oldFiles.filter(file => !fs.readFileSync(path.join(base, file)).equals(fs.readFileSync(path.join(candidate, file))));
assert.deepEqual(changed, [], 'Cambió el contenido de archivos públicos');
console.log(oldFiles.length + ' archivos públicos idénticos. Sin cambios en las cabeceras de la web.');
