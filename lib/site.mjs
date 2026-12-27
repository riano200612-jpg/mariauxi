import fs from 'node:fs';
import path from 'node:path';
import * as yaml from 'js-yaml';
import { parseEntry } from '../admin/content.mjs';
import { pages, projectPath } from '../admin/schema.mjs';
import { buildSite } from './model.mjs';

export { buildSite };

export function loadEntries(root) {
  const projectFiles = fs.readdirSync(path.join(root, projectPath)).filter(file => file.endsWith('.md')).sort();
  const paths = [...pages.map(p => p.path), ...projectFiles.map(name => projectPath + name)];
  return new Map(paths.map(file => {
    try { return [file, parseEntry(fs.readFileSync(path.join(root, file), 'utf8'), yaml)]; }
    catch (error) { throw new Error(file + ' — ' + error.message); }
  }));
}

export function loadSite(root = process.cwd()) {
  return buildSite(loadEntries(root), url => {
    const file = path.join(root, decodeURIComponent(url.slice(1)));
    return fs.existsSync(file) && fs.statSync(file).isFile() && fs.statSync(file).size > 0;
  });
}
