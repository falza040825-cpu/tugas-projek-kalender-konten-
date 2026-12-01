/**
 * Penyimpanan Media Berkapasitas Besar (IndexedDB: studioflow_media_db)
 * - Menyimpan file video (.mp4/.mov/.webm), gambar/desain (.jpg/.png/.webp), & audio/backsound (.mp3/.wav)
 *   tanpa terkena batas kuota 5MB milik localStorage.
 * - Fallback otomatis ke memory Map pada lingkungan Node/test tanpa indexedDB.
 */

const DB_NAME = 'studioflow_media_db';
const DB_VERSION = 1;
const STORE_NAME = 'media_files';

const memoryFallbackStore = new Map();
const objectUrlCache = new Map();
let dbPromise = null;

function hasIndexedDb() {
  return typeof indexedDB !== 'undefined' && indexedDB !== null;
}

function openMediaDb() {
  if (!hasIndexedDb()) return Promise.resolve(null);
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = (e) => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
          store.createIndex('contentId', 'contentId', { unique: false });
          store.createIndex('category', 'category', { unique: false });
        }
      };
      req.onsuccess = (e) => resolve(e.target.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return dbPromise;
}

export function formatFileSize(bytes) {
  const n = Number(bytes) || 0;
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  if (n < 1024 * 1024 * 1024) return `${(n / (1024 * 1024)).toFixed(1)} MB`;
  return `${(n / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export function classifyMediaCategory(fileOrName, mimeType = '') {
  const name = typeof fileOrName === 'string' ? fileOrName : (fileOrName?.name || '');
  const mime = String(mimeType || fileOrName?.type || '').toLowerCase();
  const lower = name.toLowerCase();

  if (mime.startsWith('video/') || /\.(mp4|mov|webm|mkv|m4v)$/.test(lower)) {
    return 'Video';
  }
  if (mime.startsWith('audio/') || /\.(mp3|wav|m4a|ogg|aac|flac)$/.test(lower)) {
    return 'Audio / Backsound';
  }
  if (mime.startsWith('image/') || /\.(jpg|jpeg|png|webp|gif|svg|psd|ai)$/.test(lower)) {
    return 'Gambar / Desain';
  }
  return 'Video';
}

function formatDateTodayId() {
  try {
    return new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
  } catch {
    return 'Okt 2026';
  }
}

export async function saveMediaFile({
  file,
  name: customName = '',
  mimeType: customMime = '',
  size: customSize = 0,
  contentId = '',
  contentTitle = 'Upload Langsung',
  roleKey = 'direct',
  uploader = 'Tim Kreatif',
  uploaderInitials = 'TK',
  approved = false,
}) {
  if (!file) return null;
  const id = `med-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
  const name = String(customName || file.name || `media-${id}`);
  const mimeType = String(customMime || file.type || 'application/octet-stream');
  const size = Number(customSize || file.size) || 0;
  const category = classifyMediaCategory(name, mimeType);

  const record = {
    id,
    name,
    mimeType,
    size,
    sizeLabel: formatFileSize(size),
    category,
    contentId,
    contentTitle,
    roleKey,
    uploader,
    uploaderInitials,
    approved: Boolean(approved),
    createdAt: formatDateTodayId(),
    blob: file,
  };

  const db = await openMediaDb();
  if (!db) {
    memoryFallbackStore.set(id, record);
    return { ...record, blob: undefined };
  }

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(record);
      tx.oncomplete = () => resolve({ ...record, blob: undefined });
      tx.onerror = () => {
        memoryFallbackStore.set(id, record);
        resolve({ ...record, blob: undefined });
      };
    } catch {
      memoryFallbackStore.set(id, record);
      resolve({ ...record, blob: undefined });
    }
  });
}

/**
 * Batch upload unlimited media files (Video, Gambar/Desain, Audio/Backsound) into IndexedDB.
 */
export async function saveMediaFilesBatch(files, meta = {}) {
  const list = Array.from(files || []).filter(Boolean);
  const saved = [];
  for (const file of list) {
    const rec = await saveMediaFile({
      file,
      contentId: meta.contentId || '',
      contentTitle: meta.contentTitle || 'Upload Langsung',
      roleKey: meta.roleKey || 'direct',
      uploader: meta.uploader || 'Tim Kreatif',
      uploaderInitials: meta.uploaderInitials || 'TK',
      approved: Boolean(meta.approved),
    });
    if (rec) saved.push(rec);
  }
  return saved;
}

export async function getMediaFile(id) {
  if (!id) return null;
  const db = await openMediaDb();
  if (!db) {
    return memoryFallbackStore.get(id) || null;
  }

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(id);
      req.onsuccess = () => resolve(req.result || memoryFallbackStore.get(id) || null);
      req.onerror = () => resolve(memoryFallbackStore.get(id) || null);
    } catch {
      resolve(memoryFallbackStore.get(id) || null);
    }
  });
}

export async function getMediaObjectUrl(id) {
  if (!id) return null;
  if (objectUrlCache.has(id)) return objectUrlCache.get(id);
  const rec = await getMediaFile(id);
  if (!rec || !rec.blob || typeof URL === 'undefined' || !URL.createObjectURL) return null;
  try {
    const url = URL.createObjectURL(rec.blob);
    objectUrlCache.set(id, url);
    return url;
  } catch {
    return null;
  }
}

export async function listMediaFiles({ approvedOnly = false } = {}) {
  const db = await openMediaDb();
  let rows = [];
  if (!db) {
    rows = [...memoryFallbackStore.values()];
  } else {
    rows = await new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).getAll();
        req.onsuccess = () => resolve(Array.isArray(req.result) ? req.result : []);
        req.onerror = () => resolve([...memoryFallbackStore.values()]);
      } catch {
        resolve([...memoryFallbackStore.values()]);
      }
    });
  }

  const filtered = approvedOnly ? rows.filter(r => r.approved) : rows;
  return filtered
    .map(r => ({ ...r, blob: undefined }))
    .sort((a, b) => String(b.id).localeCompare(String(a.id)));
}

export async function approveMediaForContent(contentId, roleKey = null) {
  if (!contentId) return 0;
  const db = await openMediaDb();
  let updatedCount = 0;

  if (!db) {
    memoryFallbackStore.forEach(rec => {
      if (rec.contentId === contentId && (!roleKey || rec.roleKey === roleKey)) {
        rec.approved = true;
        updatedCount += 1;
      }
    });
    return updatedCount;
  }

  const all = await new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => resolve(Array.isArray(req.result) ? req.result : []);
      req.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });

  const targets = all.filter(r => r.contentId === contentId && (!roleKey || r.roleKey === roleKey) && !r.approved);
  if (targets.length === 0) return 0;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      targets.forEach(rec => {
        rec.approved = true;
        store.put(rec);
        updatedCount += 1;
      });
      tx.oncomplete = () => resolve(updatedCount);
      tx.onerror = () => resolve(updatedCount);
    } catch {
      resolve(updatedCount);
    }
  });
}

export async function deleteMediaFile(id) {
  if (!id) return false;
  if (objectUrlCache.has(id) && typeof URL !== 'undefined' && URL.revokeObjectURL) {
    try { URL.revokeObjectURL(objectUrlCache.get(id)); } catch {}
    objectUrlCache.delete(id);
  }
  memoryFallbackStore.delete(id);

  const db = await openMediaDb();
  if (!db) return true;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

export async function downloadMediaBlob(id, suggestedFilename = '') {
  const rec = await getMediaFile(id);
  if (!rec || !rec.blob || typeof document === 'undefined' || typeof URL === 'undefined') {
    return { ok: false, name: '' };
  }
  const url = await getMediaObjectUrl(id);
  if (!url) return { ok: false, name: '' };

  const extMatch = String(rec.name || '').match(/\.[a-zA-Z0-9]+$/);
  const ext = extMatch ? extMatch[0] : '.mp4';
  const cleanSuggested = suggestedFilename
    ? (suggestedFilename.includes('.') ? suggestedFilename : `${suggestedFilename}${ext}`)
    : rec.name;

  const a = document.createElement('a');
  a.href = url;
  a.download = cleanSuggested;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  a.remove();
  return { ok: true, name: cleanSuggested };
}
