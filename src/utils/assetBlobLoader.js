/**
 * Authenticated Media Blob Loader & Auto-Download Utility
 * Mengambil file media (gambar, video, audio, dokumen) dari endpoint backend `/api/v1/assets/:id/download`
 * dengan header `Authorization: Bearer <token>`, men-cache objectURL di memori agar pratinjau
 * di Grid Aset & File, Modal Pratinjau, dan Review Ketua Tim selalu tampil tajam tanpa broken image / 401.
 */

import { getApiBaseUrl, getAuthToken } from '../services/apiClient.js';
import { getMediaObjectUrl, downloadMediaBlob } from './mediaDb.js';
import { isValidHttpUrl } from './helpers.js';

const blobUrlCache = new Map(); // key -> { url, mimeType }
const inflightMap = new Map();  // key -> Promise

export function getBackendOriginUrl() {
  try {
    const base = getApiBaseUrl();
    const u = new URL(base);
    return `${u.protocol}//${u.host}`;
  } catch {
    return typeof window !== 'undefined' ? window.location.origin : 'http://localhost:4000';
  }
}

export function resolveBackendAssetUrl(rawPath, assetId = '') {
  const s = String(rawPath || '').trim();
  if (s && s !== '#') {
    if (isValidHttpUrl(s)) return s;
    if (s.startsWith('/')) return `${getBackendOriginUrl()}${s}`;
  }
  if (assetId && !String(assetId).startsWith('local-')) {
    return `${getApiBaseUrl()}/assets/${encodeURIComponent(assetId)}/download`;
  }
  return '';
}

/**
 * Mengambil Blob media terautentikasi dari server dan mengembalikan objectURL (`blob:...`).
 */
export async function fetchAuthenticatedAssetBlobUrl(assetId, rawDownloadUrl = '') {
  const targetUrl = resolveBackendAssetUrl(rawDownloadUrl, assetId);
  if (!targetUrl) {
    return { ok: false, url: '', error: 'URL media tidak tersedia.' };
  }

  const cacheKey = `${assetId || ''}|${targetUrl}`;
  if (blobUrlCache.has(cacheKey)) {
    const cached = blobUrlCache.get(cacheKey);
    return { ok: true, url: cached.url, mimeType: cached.mimeType };
  }

  if (inflightMap.has(cacheKey)) {
    return inflightMap.get(cacheKey);
  }

  const task = (async () => {
    try {
      const headers = {};
      const token = getAuthToken();
      if (token) headers.Authorization = `Bearer ${token}`;

      const res = await fetch(targetUrl, { method: 'GET', headers });
      if (!res.ok) {
        return {
          ok: false,
          url: '',
          status: res.status,
          error: res.status === 404
            ? 'File tidak ditemukan di server (404).'
            : res.status === 401
              ? 'Sesi autentikasi diperlukan untuk membuka file (401).'
              : `Gagal memuat file dari server (HTTP ${res.status}).`,
        };
      }

      const blob = await res.blob();
      if (!blob || blob.size === 0) {
        return { ok: false, url: '', error: 'Berkas kosong atau rusak di server.' };
      }

      const objUrl = URL.createObjectURL(blob);
      const mimeType = blob.type || res.headers.get('content-type') || '';
      blobUrlCache.set(cacheKey, { url: objUrl, mimeType });
      return { ok: true, url: objUrl, mimeType };
    } catch (err) {
      return {
        ok: false,
        url: '',
        error: err?.message || 'Gagal terhubung ke server media.',
      };
    } finally {
      inflightMap.delete(cacheKey);
    }
  })();

  inflightMap.set(cacheKey, task);
  return task;
}

/**
 * Resolve preview URL untuk sebuah attachment/asset:
 * 1) Cek IndexedDB lokal terlebih dahulu (jika ada `mediaId`)
 * 2) Ambil via authenticated fetch dari endpoint backend `/api/v1/assets/:id/download`
 */
export async function resolveBestMediaPreviewUrl({ id = '', mediaId = '', downloadUrl = '', storagePath = '', url = '' } = {}) {
  const localId = mediaId || id;
  if (localId) {
    try {
      const idbUrl = await getMediaObjectUrl(localId);
      if (idbUrl) return { ok: true, url: idbUrl, source: 'indexeddb' };
    } catch {
      // Lanjut cek server
    }
  }

  const serverDownload = downloadUrl
    || (id && !String(id).startsWith('local-') ? `/api/v1/assets/${encodeURIComponent(id)}/download` : '')
    || storagePath
    || (isValidHttpUrl(url) ? url : '');

  if (serverDownload) {
    const res = await fetchAuthenticatedAssetBlobUrl(id || mediaId, serverDownload);
    if (res.ok) return { ok: true, url: res.url, mimeType: res.mimeType, source: 'server' };
    return { ok: false, url: '', error: res.error || 'File tidak ditemukan di server atau URL tidak valid.' };
  }

  return { ok: false, url: '', error: 'File tidak ditemukan di server atau URL tidak valid.' };
}

/**
 * Mengunduh 1 file (dari IndexedDB atau server terautentikasi) langsung ke folder Downloads perangkat.
 */
export async function downloadAssetToDevice({ id = '', mediaId = '', downloadUrl = '', name = 'media-file' } = {}) {
  const safeName = String(name || 'media-file').trim() || 'media-file';
  const localId = mediaId || id;

  // 1) Coba unduh dari IndexedDB bila tersedia di browser ini
  if (localId) {
    try {
      const idbRes = await downloadMediaBlob(localId, safeName);
      if (idbRes?.ok) return { ok: true, name: idbRes.name || safeName, source: 'indexeddb' };
    } catch {
      // Lanjut ke server
    }
  }

  // 2) Unduh Blob terautentikasi dari server backend
  const fetched = await fetchAuthenticatedAssetBlobUrl(
    id || mediaId,
    downloadUrl || (id && !String(id).startsWith('local-') ? `/api/v1/assets/${encodeURIComponent(id)}/download` : '')
  );
  if (!fetched.ok || !fetched.url) {
    return { ok: false, error: fetched.error || 'Gagal mengunduh berkas dari server.' };
  }

  const a = document.createElement('a');
  a.href = fetched.url;
  a.download = safeName;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  a.remove();
  return { ok: true, name: safeName, source: 'server' };
}

/**
 * Mengunduh banyak file secara berurutan dengan jeda (default 300ms) agar browser tidak memblokir multiple download.
 */
export async function downloadMultipleAssetsSequentially(filesList = [], delayMs = 300) {
  let downloadedCount = 0;
  const failed = [];
  for (let i = 0; i < filesList.length; i += 1) {
    const f = filesList[i];
    const res = await downloadAssetToDevice(f);
    if (res.ok) {
      downloadedCount += 1;
    } else {
      failed.push(f?.name || 'file');
    }
    if (i < filesList.length - 1 && delayMs > 0) {
      await new Promise(resolve => setTimeout(resolve, delayMs));
    }
  }
  return { downloadedCount, failed };
}

/**
 * Bersihkan cache blob objectURL (dipanggil saat logout / ganti akun).
 */
export function clearAuthenticatedBlobCache() {
  blobUrlCache.forEach((entry) => {
    try {
      if (entry?.url) URL.revokeObjectURL(entry.url);
    } catch {
      // Abaikan
    }
  });
  blobUrlCache.clear();
  inflightMap.clear();
}

