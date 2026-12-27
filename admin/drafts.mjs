import { fileSpec, mediaReferences } from './content.mjs';

// La identidad separa los borradores de distintas cuentas en un navegador compartido.
// Los textos se conservan en localStorage y los archivos en IndexedDB. La sesión queda en memoria.
function database() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('mariauxi-editor-v1', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('archivos');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function transaction(db, fn) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction('archivos', 'readwrite');
    const result = fn(tx.objectStore('archivos'));
    tx.oncomplete = () => resolve(result?.result);
    tx.onabort = () => reject(tx.error);
  });
}

export function equal(a, b) {
  return JSON.stringify(a) === JSON.stringify(b);
}

export class Drafts {
  changes = new Map();
  uploads = new Map();
  conflicts = new Set();
  #bases = new Map();
  #urls = new Map();
  #revision = null;

  constructor(snapshot) {
    this.snapshot = snapshot;
    this.prefix = 'mariauxi:edicion:1:' + snapshot.user.id;
  }

  get entries() { return new Map([...this.snapshot.entries, ...this.changes]); }
  get(path) { return this.changes.get(path) || this.snapshot.entries.get(path); }
  exists = url => url === '/favicon.ico' || this.snapshot.media.has(url) || this.uploads.has(url);

  async restore() {
    this.#revision = localStorage.getItem(this.prefix);
    const state = JSON.parse(this.#revision || '[]');
    for (const [path, value, base] of state) {
      if (!fileSpec(path) || equal(value, this.snapshot.entries.get(path))) continue;
      this.changes.set(path, value);
      this.#bases.set(path, base);
      if ((this.snapshot.files.get(path) || null) !== base) this.conflicts.add(path);
    }
    if (!state.length) return;
    const needed = [...this.references()].filter(url => !this.exists(url) && url.startsWith('/img/uploads/'));
    if (!this.changes.size) this.persist();
    if (!needed.length) return;
    const db = await database();
    try {
      for (const url of needed) {
        const file = await transaction(db, store => store.get([this.prefix, url]));
        if (file) this.uploads.set(url, file);
      }
      await this.removeUnused(db);
    } finally { db.close(); }
  }

  references() {
    const urls = new Set();
    for (const [path, entry] of this.changes) {
      for (const url of mediaReferences(path, entry)) urls.add(url);
    }
    return urls;
  }

  save(path, entry) {
    if (!entry || equal(entry, this.snapshot.entries.get(path))) {
      this.changes.delete(path);
      this.#bases.delete(path);
      this.conflicts.delete(path);
    } else {
      if (!this.#bases.has(path)) this.#bases.set(path, this.snapshot.files.get(path) || null);
      this.changes.set(path, entry);
    }
    this.persist();
  }

  persist() {
    if (this.changedElsewhere()) throw new Error('Otra pestaña ha actualizado el borrador.');
    const records = [...this.changes].map(([path, entry]) => [path, entry, this.#bases.get(path)]);
    const next = records.length ? JSON.stringify(records) : null;
    if (next) localStorage.setItem(this.prefix, next);
    else localStorage.removeItem(this.prefix);
    this.#revision = next;
  }

  changedElsewhere() { return this.#revision !== localStorage.getItem(this.prefix); }

  acceptDraft(path) {
    this.#bases.set(path, this.snapshot.files.get(path) || null);
    this.conflicts.delete(path);
    this.persist();
  }

  async attach(url, file) {
    const db = await database();
    try { await transaction(db, store => store.put(file, [this.prefix, url])); }
    finally { db.close(); }
    this.uploads.set(url, file);
  }

  url(path) {
    if (this.snapshot.local && !this.uploads.has(path)) return this.snapshot.media.get(path)?.url || '';
    if (!this.uploads.has(path)) return this.exists(path) ? path : '';
    if (!this.#urls.has(path)) this.#urls.set(path, URL.createObjectURL(this.uploads.get(path)));
    return this.#urls.get(path);
  }

  referencedUploads() {
    const urls = this.references();
    return new Map([...this.uploads].filter(([path]) => urls.has(path)));
  }

  async removeUnused(openDb) {
    const db = openDb || await database();
    try {
      const range = IDBKeyRange.bound([this.prefix, ''], [this.prefix, '\uffff']);
      const keys = await transaction(db, store => store.getAllKeys(range));
      const refs = this.references();
      await transaction(db, store => {
        for (const [id, url] of keys) {
          if (refs.has(url)) continue;
          store.delete([id, url]);
          this.uploads.delete(url);
          if (this.#urls.has(url)) URL.revokeObjectURL(this.#urls.get(url));
          this.#urls.delete(url);
        }
      });
    } finally { if (!openDb) db.close(); }
  }

  async clearPublished() {
    if (this.changedElsewhere()) throw new Error('Hay otro borrador en este navegador.');
    this.changes.clear();
    this.#bases.clear();
    this.conflicts.clear();
    this.persist();
    if (this.uploads.size) await this.removeUnused();
  }
}
