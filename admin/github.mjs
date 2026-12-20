import { assetPath, fileSpec, mediaKind, parseEntry, projectSlug, serializeEntry, validate } from './content.mjs';
import { pages, projectPath } from './schema.mjs';

const origin = 'https://mariauxi.com';
const oauth = 'https://mariauxi-oauth.riano200612.workers.dev';
const repo = '/repos/riano200612-jpg/mariauxi';
const head = '/git/ref/heads/main';
const conflict = 'Hay una versión más reciente en GitHub. Vuelve a entrar para comparar tu borrador antes de publicar.';

export function canSignIn() {
  return location.origin === origin && window.self === window.top;
}

// El Worker existente verifica el estado OAuth y devuelve el resultado solo a esta ventana.
export function signIn() {
  return new Promise((resolve, reject) => {
    if (!canSignIn()) return reject(new Error('Accede desde mariauxi.com/admin/.'));
    const popup = window.open(oauth + '/auth?provider=github', '_blank', 'popup,width=620,height=760');
    if (!popup) return reject(new Error('Permite las ventanas emergentes para iniciar sesión con GitHub.'));
    const timeout = setTimeout(() => finish('La autorización caducó. Vuelve a intentarlo.'), 300000);
    const closed = setInterval(() => {
      if (popup.closed) finish('Se cerró la ventana de GitHub. Puedes volver a intentarlo.');
    }, 1000);
    function finish(error, token) {
      clearTimeout(timeout);
      clearInterval(closed);
      window.removeEventListener('message', receive);
      popup.close();
      if (error) reject(new Error(error));
      else resolve(new Repository(token));
    }
    function receive(event) {
      if (event.source !== popup || event.origin !== oauth || typeof event.data !== 'string') return;
      if (event.data === 'authorizing:github') {
        popup.postMessage('authorizing:github', oauth);
        return;
      }
      const prefix = 'authorization:github:success:';
      if (event.data.startsWith(prefix)) {
        try {
          const { token } = JSON.parse(event.data.slice(prefix.length));
          if (typeof token === 'string' && token.length) return finish(null, token);
        } catch { /* Rechazar respuestas incompletas sin exponer su contenido. */ }
      } else if (!event.data.startsWith('authorization:github:error:')) return;
      finish('GitHub no completó el acceso. Comprueba tu autorización e inténtalo de nuevo.');
    }
    window.addEventListener('message', receive);
  });
}

function decodeText(base64) {
  const binary = atob(base64.replace(/\s/g, ''));
  return new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(binary, char => char.charCodeAt(0)));
}

async function encodeFile(file) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  let data = '';
  for (let i = 0; i < bytes.length; i += 0x4000) data += String.fromCharCode(...bytes.subarray(i, i + 0x4000));
  return btoa(data);
}

export class Repository {
  #token;

  constructor(token) { this.#token = token; }

  async #request(path, method = 'GET', body) {
    let response;
    try {
      response = await fetch('https://api.github.com' + (path === '/user' ? path : repo + path), {
        method, cache: 'no-store', redirect: 'error', credentials: 'omit',
        referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(120000),
        headers: {
          Authorization: 'Bearer ' + this.#token,
          Accept: 'application/vnd.github+json',
          ...(body && { 'Content-Type': 'application/json' })
        },
        body: body && JSON.stringify(body)
      });
    } catch {
      throw new Error('Se interrumpió la conexión con GitHub. Comprueba el estado de la web antes de volver a intentarlo.');
    }
    if (response.status === 401) throw new Error('Tu sesión ha caducado. Vuelve a entrar con GitHub.');
    if (response.status === 409 || (response.status === 422 && method === 'PATCH')) throw new Error(conflict);
    if (response.status === 429 || response.headers.get('X-RateLimit-Remaining') === '0' && !response.ok) {
      throw new Error('GitHub ha limitado temporalmente las solicitudes. Inténtalo más tarde.');
    }
    if (response.status === 403 || response.status === 404) throw new Error('GitHub no permite esta operación. Comprueba el permiso de escritura en el repositorio de Mariauxi.');
    if (!response.ok) throw new Error('GitHub no pudo completar la operación (HTTP ' + response.status + ').');
    return response.json();
  }

  async load(yaml) {
    const user = await this.#request('/user');
    const access = await this.#request('');
    if (!access.permissions?.push) throw new Error('Esta cuenta no tiene permiso para editar la web de María Auxi.');
    const sha = (await this.#request(head)).object.sha;
    const commit = await this.#request('/git/commits/' + sha);
    const tree = await this.#request('/git/trees/' + commit.tree.sha + '?recursive=1');
    if (tree.truncated) throw new Error('La lista de archivos está incompleta. No se puede editar de forma segura.');
    const files = new Map(), media = new Map(), entries = new Map();
    for (const item of tree.tree) {
      if (item.type !== 'blob' || item.mode === '120000') continue;
      files.set(item.path, item.sha);
      const path = '/' + item.path;
      const kind = mediaKind(path);
      const url = assetPath(path, kind);
      if (url) media.set(url, { kind, size: item.size });
    }
    const queue = [...pages.map(p => p.path), ...[...files.keys()].filter(file => projectSlug(file))];
    async function readNext(api) {
      while (queue.length) {
        const path = queue.shift();
        if (!files.has(path)) throw new Error('Falta una sección en la web. Actualiza el panel para continuar.');
        const blob = await api.#request('/git/blobs/' + files.get(path));
        entries.set(path, parseEntry(decodeText(blob.content), yaml));
      }
    }
    await Promise.all([readNext(this), readNext(this), readNext(this)]);
    return { user, sha, tree: commit.tree.sha, files, media, entries };
  }

  // Las fotos y los textos se hacen visibles juntos mediante un único avance de main.
  async publish(snapshot, changes, uploads, yaml, progress = () => {}) {
    if (!changes.size) throw new Error('No hay cambios para publicar.');
    const entries = new Map([...snapshot.entries, ...changes]);
    const issues = validate(entries, url => snapshot.media.has(url) || uploads.has(url) || url === '/favicon.ico');
    if (issues.length) throw new Error(issues[0].message);
    const tree = [];
    for (const [path, entry] of changes) {
      if (!fileSpec(path) || (!snapshot.files.has(path) && !path.startsWith(projectPath))) throw new Error('Archivo no autorizado.');
      const content = serializeEntry(entry, yaml);
      parseEntry(content, yaml);
      tree.push({ path, type: 'blob', mode: '100644', content });
    }
    if ((await this.#request(head)).object.sha !== snapshot.sha) throw new Error(conflict);
    let index = 0;
    for (const [url, file] of uploads) {
      if (!/^\/img\/uploads\/[a-z0-9-]+\.[a-z0-9]+$/.test(url) || !assetPath(url, mediaKind(url)) ||
          snapshot.files.has(url.slice(1)) || file.size > 25 * 1024 * 1024 || !file.size) {
        throw new Error('El archivo no es válido o ya existe en la biblioteca.');
      }
      progress('Subiendo archivo ' + (++index) + ' de ' + uploads.size + '…');
      const blob = await this.#request('/git/blobs', 'POST', { encoding: 'base64', content: await encodeFile(file) });
      tree.push({ path: url.slice(1), type: 'blob', mode: '100644', sha: blob.sha });
    }
    progress('Guardando la versión en GitHub…');
    const next = await this.#request('/git/trees', 'POST', { base_tree: snapshot.tree, tree });
    const commit = await this.#request('/git/commits', 'POST', {
      message: 'Actualizar contenido desde el CMS de María Auxi', parents: [snapshot.sha], tree: next.sha
    });
    const result = await this.#request('/git/refs/heads/main', 'PATCH', { sha: commit.sha, force: false });
    if (result.object?.sha !== commit.sha) throw new Error('Verifica la última versión en GitHub antes de repetir la publicación.');
    return commit.sha;
  }
}
