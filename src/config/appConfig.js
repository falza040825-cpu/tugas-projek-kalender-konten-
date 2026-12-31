/**
 * Konfigurasi Mode Aplikasi (Production vs Demo)
 * Mengontrol fitur demo, fallback lokal, polling sinkronisasi, dan keamanan UI
 * berdasarkan environment variable Vite (`VITE_APP_MODE`, `VITE_API_BASE_URL`, dll.).
 */

function readEnv(key, fallback = '') {
  try {
    if (typeof globalThis !== 'undefined' && globalThis.__YMQ_ENV__ && Object.prototype.hasOwnProperty.call(globalThis.__YMQ_ENV__, key)) {
      const val = globalThis.__YMQ_ENV__[key];
      return val === undefined || val === null ? fallback : String(val).trim();
    }
    const viteEnv = typeof import.meta !== 'undefined' && import.meta.env ? import.meta.env : null;
    if (viteEnv && viteEnv[key] !== undefined && viteEnv[key] !== null) {
      return String(viteEnv[key]).trim();
    }
  } catch {
    // Abaikan jika environment tidak tersedia
  }
  return fallback;
}

function isRemoteProductionApiUrl(urlStr) {
  const clean = String(urlStr || '').trim().toLowerCase();
  if (!clean) return false;
  return /^https?:\/\//.test(clean) && !clean.includes('localhost') && !clean.includes('127.0.0.1');
}

/**
 * Mengembalikan mode aktif: 'production' atau 'demo'.
 * - Jika VITE_APP_MODE='production' -> mode produksi ketat (semua bypass demo dimatikan).
 * - Jika VITE_APP_MODE='demo' -> mode demo/presentasi.
 * - Jika tidak diisi secara eksplisit: otomatis 'production' bila VITE_API_BASE_URL mengarah
 *   ke server online non-localhost, selain itu 'demo' agar pengembangan lokal tetap mulus.
 */
export function getAppMode() {
  const explicit = readEnv('VITE_APP_MODE', '').toLowerCase();
  if (explicit === 'production' || explicit === 'prod') return 'production';
  if (explicit === 'demo' || explicit === 'development' || explicit === 'dev') return 'demo';

  const apiUrl = readEnv('VITE_API_BASE_URL', '');
  if (isRemoteProductionApiUrl(apiUrl)) return 'production';
  return 'demo';
}

export function isProductionMode() {
  return getAppMode() === 'production';
}

export function isDemoMode() {
  return !isProductionMode();
}

/**
 * Di mode produksi, fallback login ke password dummy lokal HARUS MATI
 * agar keamanan autentikasi sepenuhnya dikontrol server backend + MySQL.
 */
export function isOfflineDemoFallbackAllowed() {
  const explicit = readEnv('VITE_ALLOW_OFFLINE_FALLBACK', '').toLowerCase();
  if (explicit === 'true') return true;
  if (explicit === 'false') return false;
  return isDemoMode();
}

/**
 * Tombol Telepon / Video Call lokal (tanpa server signaling WebRTC antar perangkat)
 * otomatis disembunyikan di mode produksi kecuali secara eksplisit diaktifkan.
 */
export function isLocalCallPreviewEnabled() {
  const explicit = readEnv('VITE_ENABLE_LOCAL_CALL_PREVIEW', '').toLowerCase();
  if (explicit === 'true') return true;
  if (explicit === 'false') return false;
  return isDemoMode();
}

/**
 * Interval polling otomatis (ms) untuk menyinkronkan pesan chat, notifikasi,
 * dan status alur produksi antar perangkat saat terhubung ke Backend API.
 */
export function getSyncPollIntervalMs() {
  const raw = Number(readEnv('VITE_SYNC_POLL_INTERVAL_MS', '15000'));
  if (!Number.isFinite(raw) || raw < 5000) return 15000;
  return raw;
}

