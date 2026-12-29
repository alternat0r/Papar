// Small promise wrapper over IndexedDB, used for recent documents and version history.
let opening;

function open() {
  opening ||= new Promise((resolve, reject) => {
    const req = indexedDB.open('papar', 1);
    req.onupgradeneeded = () => {
      req.result.createObjectStore('recent', { keyPath: 'id' });
      req.result.createObjectStore('versions', { keyPath: 'key' }).createIndex('doc', 'docId');
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return opening;
}

async function tx(store, mode, fn) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const t = db.transaction(store, mode);
    const req = fn(t.objectStore(store));
    t.oncomplete = () => resolve(req?.result);
    t.onerror = t.onabort = () => reject(t.error);
  });
}

export const db = {
  get: (store, key) => tx(store, 'readonly', (s) => s.get(key)),
  all: (store) => tx(store, 'readonly', (s) => s.getAll()),
  byDoc: (docId) => tx('versions', 'readonly', (s) => s.index('doc').getAll(docId)),
  put: (store, value) => tx(store, 'readwrite', (s) => s.put(value)),
  delete: (store, key) => tx(store, 'readwrite', (s) => s.delete(key)),
};
