import * as yaml from './yaml.mjs';
import { canSignIn, signIn } from './github.mjs';
import { Drafts } from './drafts.mjs';
import { openPanel } from './panel.mjs';
import { $, notice } from './ui.mjs';

let poll;
async function followDeployment(sha, attempt = 0) {
  clearTimeout(poll);
  try {
    const response = await fetch('/admin/version.json?v=' + Date.now(), { cache: 'no-store' });
    if (response.ok && (await response.json()).commit === sha) {
      notice('Publicación confirmada en mariauxi.com · ' + sha.slice(0, 7));
      return;
    }
  } catch { /* Un despliegue puede interrumpir la lectura. */ }
  if (attempt < 36) poll = setTimeout(() => followDeployment(sha, attempt + 1), 5000);
  else notice('Versión ' + sha.slice(0, 7) + ' guardada en GitHub. Aún no se confirma en la web. Revisa la compilación de Cloudflare Pages.', true);
}

if (canSignIn()) {
  $('login-status').textContent = 'Usa una cuenta con acceso de edición a Mariauxi.';
  $('login').disabled = false;
} else {
  $('login-status').textContent = 'El acceso está disponible únicamente en mariauxi.com/admin/.';
}
$('login').onclick = async () => {
  $('login').disabled = true;
  $('login-status').textContent = 'Completa el acceso en la ventana de GitHub…';
  try {
    const api = await signIn();
    $('login-status').textContent = 'Cargando proyectos y páginas…';
    const snapshot = await api.load(yaml);
    const drafts = new Drafts(snapshot);
    await drafts.restore();
    $('account').textContent = '@' + snapshot.user.login;
    $('access').hidden = true;
    $('studio').hidden = false;
    if (drafts.changes.size) notice('Se recuperó tu borrador de este navegador. Revisa los cambios antes de publicar.');
    openPanel(drafts, {
      send: (base, changes, uploads, progress) => api.publish(base, changes, uploads, yaml, progress),
      load: () => api.load(yaml),
      followDeployment,
      stop: () => clearTimeout(poll)
    });
  } catch (error) {
    $('login-status').textContent = error.message;
    $('login').disabled = false;
    $('access').hidden = false;
    $('studio').hidden = true;
  }
};
