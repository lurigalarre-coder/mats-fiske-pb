import { outbox, cache } from './offline.js';

let token = localStorage.getItem('mfpb.token');
export const setToken = (t) => { token = t; t ? localStorage.setItem('mfpb.token', t) : localStorage.removeItem('mfpb.token'); };
export const getToken = () => token;

export class ApiError extends Error {
  constructor(code, status) { super(code); this.code = code; this.status = status; }
}

export async function api(path, { method = 'GET', body, cacheKey } = {}) {
  const opts = { method, headers: {} };
  if (token) opts.headers.Authorization = `Bearer ${token}`;
  if (body instanceof FormData) opts.body = body;
  else if (body !== undefined) { opts.headers['Content-Type'] = 'application/json'; opts.body = JSON.stringify(body); }
  let res;
  try {
    res = await fetch(`/api${path}`, opts);
  } catch (e) {
    if (method === 'GET' && cacheKey) {
      const hit = await cache.get(cacheKey);
      if (hit) return { ...hit, _offline: true };
    }
    throw new ApiError('offline', 0);
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && token && path !== '/auth/login') window.dispatchEvent(new Event('mfpb:unauthorized'));
    throw new ApiError(data.error || 'error', res.status);
  }
  if (method === 'GET' && cacheKey) cache.set(cacheKey, data);
  return data;
}

export async function uploadFiles(files) {
  if (!files.length) return [];
  const fd = new FormData();
  for (const f of files) fd.append('files', f, f.name || 'photo.jpg');
  const r = await api('/upload', { method: 'POST', body: fd });
  return r.files;
}

// Downscale large photos on the device before upload — faster on mobile networks.
export async function compressImage(file, max = 2000, quality = 0.86) {
  if (!file.type.startsWith('image/') || file.type === 'image/gif') return file;
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
    if (scale === 1 && file.size < 1.5e6) return file;
    const c = document.createElement('canvas');
    c.width = Math.round(bmp.width * scale); c.height = Math.round(bmp.height * scale);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', quality));
    return new File([blob], (file.name || 'photo').replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' });
  } catch { return file; }
}

/**
 * Save a catch. If the network is unavailable the catch (and its media blobs) is put in the
 * IndexedDB outbox and synchronised later — the server de-duplicates by client_id.
 */
export async function saveCatch(payload, files = []) {
  const client_id = payload.client_id || crypto.randomUUID();
  const body = { ...payload, client_id };
  if (navigator.onLine) {
    try {
      const media = await uploadFiles(files);
      return { ...(await api('/catches', { method: 'POST', body: { ...body, media: [...(body.media || []), ...media] } })), queued: false };
    } catch (e) {
      if (e.code !== 'offline') throw e;
    }
  }
  await outbox.add({ client_id, body, files, queued_at: new Date().toISOString() });
  window.dispatchEvent(new Event('mfpb:outbox'));
  return { queued: true, catch: { ...body, id: `local-${client_id}`, pending: true } };
}

let syncing = false;
export async function syncOutbox(onResult) {
  if (syncing || !navigator.onLine || !token) return 0;
  syncing = true;
  let n = 0;
  try {
    for (const item of await outbox.all()) {
      try {
        const media = await uploadFiles(item.files || []);
        const r = await api('/catches', { method: 'POST', body: { ...item.body, media: [...(item.body.media || []), ...media] } });
        await outbox.remove(item.client_id);
        n++;
        onResult?.(r);
      } catch (e) {
        if (e.code === 'offline') break;
        if (e.status >= 400 && e.status < 500 && e.status !== 401) await outbox.remove(item.client_id); // invalid payload: drop it
      }
    }
  } finally { syncing = false; window.dispatchEvent(new Event('mfpb:outbox')); }
  return n;
}
