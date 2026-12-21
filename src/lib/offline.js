// Tiny IndexedDB wrapper: an outbox for catches registered offline (including photo blobs)
// and a key/value cache so the latest data can be shown without network.
const DB_NAME = 'matsfiske';
let dbp;
function open() {
  dbp ||= new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      db.createObjectStore('outbox', { keyPath: 'client_id' });
      db.createObjectStore('cache');
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbp;
}
async function store(name, mode = 'readonly') {
  const db = await open();
  return db.transaction(name, mode).objectStore(name);
}
const wrap = (req) => new Promise((res, rej) => { req.onsuccess = () => res(req.result); req.onerror = () => rej(req.error); });

export const outbox = {
  async add(item) { return wrap((await store('outbox', 'readwrite')).put(item)); },
  async all() { return wrap((await store('outbox')).getAll()); },
  async remove(id) { return wrap((await store('outbox', 'readwrite')).delete(id)); },
};
export const cache = {
  async get(key) { try { return await wrap((await store('cache')).get(key)); } catch { return undefined; } },
  async set(key, val) { try { return await wrap((await store('cache', 'readwrite')).put(val, key)); } catch { /* quota / private mode */ } },
};
