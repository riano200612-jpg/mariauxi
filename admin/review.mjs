import { read, projectSpec } from './schema.mjs';
import { fileSpec, validate } from './content.mjs';
import { equal } from './drafts.mjs';
import { $, el, button, dialog, cancel, closeDialog, titleOf, sizeOf } from './ui.mjs';

function display(value) {
  if (Array.isArray(value)) return value.map((item, i) => (i + 1) + '. ' + item.caption + ' · ' + titleOf(item.path)).join('\n');
  if (typeof value === 'boolean') return value ? 'Sí' : 'No';
  return value == null || value === '' ? '—' : String(value);
}

export function differences(spec, before, after) {
  const list = el('dl', 'diff');
  const add = (key, label) => {
    const previous = read(before, key), next = read(after, key);
    if (equal(previous, next) || (!before && !next)) return;
    list.append(el('dt', '', label));
    if (before) list.append(el('dd', 'before', display(previous)));
    list.append(el('dd', 'after', display(next)));
  };
  for (const field of spec.fields) add(field.key, field.label);
  for (const field of spec.copy) {
    add(field.key, field.label + ' · ES');
    add('en.' + field.key, field.label + ' · EN');
  }
  return list;
}

export function review(drafts, { edit, publish, refresh }) {
  const issues = validate(drafts.entries, drafts.exists);
  const uploads = drafts.referencedUploads();
  const submit = button('Publicar en la web', async () => {
    const buttons = $('dialog').querySelectorAll('button');
    for (const btn of buttons) btn.disabled = true;
    $('dialog').oncancel = event => event.preventDefault();
    progress.className = 'muted';
    const inform = text => {
      progress.textContent = text;
      progress.scrollIntoView({ block: 'nearest' });
    };
    try {
      inform('Comprobando la versión actual…');
      await publish(uploads, inform);
    } catch (error) {
      $('dialog').oncancel = null;
      for (const btn of buttons) btn.disabled = false;
      progress.className = 'error';
      inform(error.message);
    }
  }, 'primary', 'upload');
  submit.disabled = issues.length > 0 || drafts.conflicts.size > 0 || !drafts.changes.size;
  const body = dialog('Revisar cambios', cancel(), submit);
  const progress = el('p');
  progress.setAttribute('role', 'status');
  body.append(el('p', 'intro', 'Al publicar, estos cambios se guardarán juntos en el repositorio público de Mariauxi. Cloudflare actualizará la web después de compilar.'));
  if (issues.length) {
    body.append(el('h3', 'error', 'Completa los campos pendientes'));
    for (const issue of issues) {
      const spec = fileSpec(issue.path);
      const label = spec === projectSpec ? drafts.get(issue.path).title : spec?.label;
      body.append(button((label ? label + ' · ' : '') + issue.message, () => {
        closeDialog();
        edit(issue.path, issue.key);
      }, 'issue-link'));
    }
  }
  for (const [path, entry] of drafts.changes) {
    const spec = fileSpec(path);
    const group = el('section', 'review-group');
    const title = el('div', 'section-heading');
    title.append(el('h3', '', spec === projectSpec ? entry.title : spec.label),
      button('Editar', () => { closeDialog(); edit(path); }, 'text-button'));
    group.append(title, differences(spec, drafts.snapshot.entries.get(path), entry));
    if (drafts.conflicts.has(path)) {
      const options = el('div', 'buttons');
      group.append(el('p', 'error', 'Hay cambios recientes en GitHub. Compara los valores anteriores con tu borrador y decide qué versión conservar.'));
      options.append(
        button('Usar versión de GitHub', () => {
          drafts.save(path, null);
          refresh();
          closeDialog();
          if (drafts.changes.size) review(drafts, { edit, publish, refresh });
        }),
        button('Conservar mi borrador', () => {
          drafts.acceptDraft(path);
          refresh();
          review(drafts, { edit, publish, refresh });
        })
      );
      group.append(options);
    }
    body.append(group);
  }
  if (uploads.size) {
    body.append(el('h3', '', 'Archivos nuevos'));
    for (const [, file] of uploads) body.append(el('p', 'muted', file.name + ' · ' + sizeOf(file.size)));
  }
  body.append(progress);
}
