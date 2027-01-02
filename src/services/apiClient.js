/**
 * API Client — Yayasan Motivator Qur'an Content Operations
 * Menggunakan native Fetch API (tanpa dependency eksternal) untuk berkomunikasi
 * dengan Backend Express.js + MySQL (`ymq-content-ops.postman_collection.json` / API v1).
 */

const DEFAULT_API_BASE_URL = 'http://localhost:4000/api/v1';
const DEFAULT_TIMEOUT_MS = 10000;
const AUTH_TOKEN_KEY = 'ymq_jwt_token_v1';

let unauthorizedHandler = null;

function getSafeStorage() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
    if (typeof globalThis !== 'undefined' && globalThis.localStorage) {
      return globalThis.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

/**
 * Ambil base URL backend dari Vite environment variable (`VITE_API_BASE_URL`).
 * Aman dipanggil baik di browser Vite maupun di Node ESM test runner.
 */
export function getApiBaseUrl() {
  let raw = DEFAULT_API_BASE_URL;
  try {
    const viteEnv = typeof import.meta !== 'undefined' && import.meta.env ? import.meta.env : null;
    if (viteEnv && viteEnv.VITE_API_BASE_URL) {
      raw = String(viteEnv.VITE_API_BASE_URL).trim();
    } else if (typeof globalThis !== 'undefined' && globalThis.__YMQ_API_BASE_URL__) {
      raw = String(globalThis.__YMQ_API_BASE_URL__).trim();
    }
  } catch {
    raw = DEFAULT_API_BASE_URL;
  }
  return raw.replace(/\/+$/, '');
}

export function getApiTimeoutMs() {
  try {
    const viteEnv = typeof import.meta !== 'undefined' && import.meta.env ? import.meta.env : null;
    const parsed = Number(viteEnv?.VITE_API_TIMEOUT_MS || DEFAULT_TIMEOUT_MS);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : DEFAULT_TIMEOUT_MS;
  } catch {
    return DEFAULT_TIMEOUT_MS;
  }
}

export function getAuthToken() {
  const storage = getSafeStorage();
  if (!storage) return '';
  try {
    return storage.getItem(AUTH_TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

export function setAuthToken(token) {
  const storage = getSafeStorage();
  if (!storage) return;
  try {
    const clean = String(token || '').trim();
    if (!clean) {
      storage.removeItem(AUTH_TOKEN_KEY);
    } else {
      storage.setItem(AUTH_TOKEN_KEY, clean);
    }
  } catch {
    // Abaikan jika storage tidak tersedia
  }
}

export function clearAuthToken() {
  setAuthToken('');
}

export function onUnauthorized(handler) {
  unauthorizedHandler = typeof handler === 'function' ? handler : null;
}

/**
 * Error terstruktur untuk seluruh kegagalan HTTP, validasi, timeout, maupun jaringan.
 */
export class ApiError extends Error {
  constructor(message, {
    status = 0,
    code = 'API_ERROR',
    details = null,
    isNetworkError = false,
    isTimeout = false,
  } = {}) {
    super(message || 'Terjadi kesalahan saat menghubungi server.');
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
    this.isNetworkError = Boolean(isNetworkError);
    this.isTimeout = Boolean(isTimeout);
    this.isUnauthorized = status === 401;
  }
}

function buildQueryString(params) {
  if (!params || typeof params !== 'object') return '';
  const sp = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v === undefined || v === null || v === '') return;
    sp.set(k, String(v));
  });
  const qs = sp.toString();
  return qs ? `?${qs}` : '';
}

function buildUrl(path, params) {
  const base = getApiBaseUrl();
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${base}${normalizedPath}${buildQueryString(params)}`;
}

/**
 * Wrapper utama Fetch API dengan:
 * - Header Authorization Bearer JWT otomatis
 * - JSON / FormData body handling
 * - Timeout via AbortController
 * - Parsing envelope standar `{ success, message, data, meta }`
 * - Penanganan error HTTP 4xx/5xx dan network error yang rapi
 */
export async function apiRequest(path, {
  method = 'GET',
  body = undefined,
  params = null,
  headers = {},
  auth = true,
  timeoutMs = getApiTimeoutMs(),
  signal = undefined,
} = {}) {
  const url = buildUrl(path, params);
  const reqHeaders = new Headers(headers);

  if (auth) {
    const token = getAuthToken();
    if (token && !reqHeaders.has('Authorization')) {
      reqHeaders.set('Authorization', `Bearer ${token}`);
    }
  }

  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;
  let finalBody = undefined;

  if (body !== undefined && body !== null && method !== 'GET' && method !== 'HEAD') {
    if (isFormData) {
      finalBody = body;
    } else if (typeof body === 'string') {
      if (!reqHeaders.has('Content-Type')) {
        reqHeaders.set('Content-Type', 'application/json');
      }
      finalBody = body;
    } else {
      if (!reqHeaders.has('Content-Type')) {
        reqHeaders.set('Content-Type', 'application/json');
      }
      finalBody = JSON.stringify(body);
    }
  }

  if (!reqHeaders.has('Accept')) {
    reqHeaders.set('Accept', 'application/json');
  }

  const controller = new AbortController();
  let didTimeout = false;
  const timerId = setTimeout(() => {
    didTimeout = true;
    controller.abort();
  }, timeoutMs);

  const onExternalAbort = () => controller.abort();
  if (signal) {
    if (signal.aborted) {
      clearTimeout(timerId);
      throw new ApiError('Permintaan dibatalkan.', { code: 'ABORTED', isNetworkError: true });
    }
    signal.addEventListener('abort', onExternalAbort, { once: true });
  }

  let response;
  try {
    response = await fetch(url, {
      method,
      headers: reqHeaders,
      body: finalBody,
      signal: controller.signal,
    });
  } catch (err) {
    clearTimeout(timerId);
    if (signal) signal.removeEventListener('abort', onExternalAbort);

    if (didTimeout) {
      throw new ApiError(
        `Koneksi ke server melebihi batas waktu (${Math.round(timeoutMs / 1000)} detik). Pastikan backend berjalan di ${getApiBaseUrl()}.`,
        { status: 0, code: 'TIMEOUT', isNetworkError: true, isTimeout: true }
      );
    }

    throw new ApiError(
      `Tidak dapat terhubung ke server backend (${getApiBaseUrl()}). Periksa apakah server Express.js sudah aktif dan CORS sudah diizinkan.`,
      { status: 0, code: 'NETWORK_ERROR', isNetworkError: true, details: err?.message || null }
    );
  } finally {
    clearTimeout(timerId);
    if (signal) signal.removeEventListener('abort', onExternalAbort);
  }

  let payload = null;
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }
  } else {
    try {
      const text = await response.text();
      payload = text ? { message: text } : null;
    } catch {
      payload = null;
    }
  }

  if (!response.ok || (payload && payload.success === false)) {
    const serverMessage = payload?.message
      || (response.status === 401
        ? 'Sesi login telah berakhir atau token tidak valid. Silakan masuk kembali.'
        : response.status === 403
          ? 'Anda tidak memiliki izin untuk melakukan aksi ini.'
          : response.status === 404
            ? 'Data atau endpoint tidak ditemukan di server.'
            : `Permintaan gagal dengan status HTTP ${response.status}.`);

    const errCode = payload?.meta?.error_code || `HTTP_${response.status}`;

    if (response.status === 401 && auth) {
      clearAuthToken();
      if (unauthorizedHandler) {
        try {
          unauthorizedHandler(serverMessage);
        } catch {
          // Abaikan error callback
        }
      }
    }

    throw new ApiError(serverMessage, {
      status: response.status,
      code: errCode,
      details: payload?.meta?.errors || payload?.errors || null,
      isNetworkError: false,
    });
  }

  return {
    success: payload?.success ?? true,
    message: payload?.message || 'OK',
    data: payload && Object.prototype.hasOwnProperty.call(payload, 'data') ? payload.data : payload,
    meta: payload?.meta || null,
    status: response.status,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Endpoint Modules (Selaras dengan ymq-content-ops.postman_collection.json)
// ─────────────────────────────────────────────────────────────────────────────

export const healthApi = {
  check: () => apiRequest('/health', { method: 'GET', auth: false, timeoutMs: 4000 }),
};

export const authApi = {
  login: ({ email, password }) =>
    apiRequest('/auth/login', {
      method: 'POST',
      auth: false,
      body: { email, password },
    }),

  activate: ({ email, full_name, password }) =>
    apiRequest('/auth/activate', {
      method: 'POST',
      auth: false,
      body: { email, full_name, password },
    }),

  me: () => apiRequest('/auth/me', { method: 'GET' }),

  logout: () => apiRequest('/auth/logout', { method: 'POST' }),
};

export const usersApi = {
  list: () => apiRequest('/users', { method: 'GET' }),

  invite: ({ email, member_role }) =>
    apiRequest('/users/invite', {
      method: 'POST',
      body: { email, member_role },
    }),

  update: (userId, payload) =>
    apiRequest(`/users/${encodeURIComponent(userId)}`, {
      method: 'PATCH',
      body: payload,
    }),

  remove: (userId) =>
    apiRequest(`/users/${encodeURIComponent(userId)}`, {
      method: 'DELETE',
    }),
};

export const optionsApi = {
  getAll: () => apiRequest('/options', { method: 'GET' }),

  addPlatform: (platform_name) =>
    apiRequest('/options/platforms', {
      method: 'POST',
      body: { platform_name },
    }),

  addCategory: (category_name) =>
    apiRequest('/options/categories', {
      method: 'POST',
      body: { category_name },
    }),

  addRoster: ({ role_key, person_name }) =>
    apiRequest('/options/roster', {
      method: 'POST',
      body: { role_key, person_name },
    }),
};

export const dashboardApi = {
  overview: () => apiRequest('/dashboard/overview', { method: 'GET' }),
};

export const contentsApi = {
  list: (params = {}) => apiRequest('/contents', { method: 'GET', params }),

  getById: (contentId) => apiRequest(`/contents/${encodeURIComponent(contentId)}`, { method: 'GET' }),

  create: (payload) =>
    apiRequest('/contents', {
      method: 'POST',
      body: payload,
    }),

  update: (contentId, payload) =>
    apiRequest(`/contents/${encodeURIComponent(contentId)}`, {
      method: 'PATCH',
      body: payload,
    }),

  remove: (contentId) =>
    apiRequest(`/contents/${encodeURIComponent(contentId)}`, {
      method: 'DELETE',
    }),

  approveProposal: (contentId) =>
    apiRequest(`/contents/${encodeURIComponent(contentId)}/proposal/approve`, {
      method: 'POST',
    }),

  rejectProposal: (contentId, reason = '') =>
    apiRequest(`/contents/${encodeURIComponent(contentId)}/proposal/reject`, {
      method: 'POST',
      body: { reason },
    }),
};

export const pipelineApi = {
  board: (params = {}) => apiRequest('/pipeline/board', { method: 'GET', params }),

  submit: (contentId, payload) =>
    apiRequest(`/pipeline/${encodeURIComponent(contentId)}/submit`, {
      method: 'POST',
      body: payload,
    }),

  approve: (contentId, payload = {}) =>
    apiRequest(`/pipeline/${encodeURIComponent(contentId)}/approve`, {
      method: 'POST',
      body: payload,
    }),

  batchApprove: (payload) =>
    apiRequest('/pipeline/batch-approve', {
      method: 'POST',
      body: payload,
    }),

  revise: (contentId, payload) =>
    apiRequest(`/pipeline/${encodeURIComponent(contentId)}/revise`, {
      method: 'POST',
      body: payload,
    }),

  undo: (contentId) =>
    apiRequest(`/pipeline/${encodeURIComponent(contentId)}/undo`, {
      method: 'POST',
    }),

  publish: (contentId, payload = {}) =>
    apiRequest(`/pipeline/${encodeURIComponent(contentId)}/publish`, {
      method: 'POST',
      body: payload,
    }),
};

export const assetsApi = {
  list: (params = {}) => apiRequest('/assets', { method: 'GET', params }),

  upload: (formData) =>
    apiRequest('/assets/upload', {
      method: 'POST',
      body: formData,
      timeoutMs: 300000,
    }),

  downloadUrl: (assetId) => `${getApiBaseUrl()}/assets/${encodeURIComponent(assetId)}/download`,

  remove: (assetId) =>
    apiRequest(`/assets/${encodeURIComponent(assetId)}`, {
      method: 'DELETE',
    }),
};

export const notificationsApi = {
  list: () => apiRequest('/notifications', { method: 'GET' }),

  markRead: (notificationId) =>
    apiRequest(`/notifications/${encodeURIComponent(notificationId)}/read`, {
      method: 'PATCH',
    }),

  markAllRead: () =>
    apiRequest('/notifications/read-all', {
      method: 'PATCH',
    }),
};

export const chatApi = {
  rooms: () => apiRequest('/chat/rooms', { method: 'GET' }),

  createGroup: ({ group_name, room_name, description = '', member_emails = [] }) => {
    const cleanName = room_name || group_name || '';
    return apiRequest('/chat/groups', {
      method: 'POST',
      body: {
        room_name: cleanName,
        group_name: cleanName,
        room_description: description,
        description,
        member_emails,
      },
    });
  },

  openDm: (payload) => {
    const partnerEmail = typeof payload === 'string'
      ? payload
      : (payload?.partner_email || payload?.target_email || '');
    return apiRequest('/chat/dm', {
      method: 'POST',
      body: {
        partner_email: partnerEmail,
        target_email: partnerEmail,
      },
    });
  },

  messages: (roomId) =>
    apiRequest(`/chat/rooms/${encodeURIComponent(roomId)}/messages`, {
      method: 'GET',
    }),

  sendMessage: (roomId, payload) =>
    apiRequest(`/chat/rooms/${encodeURIComponent(roomId)}/messages`, {
      method: 'POST',
      body: typeof payload === 'string'
        ? { body_text: payload, message_text: payload }
        : {
          body_text: payload?.body_text || payload?.message_text || '',
          message_text: payload?.message_text || payload?.body_text || '',
        },
    }),

  markRead: (roomId) =>
    apiRequest(`/chat/rooms/${encodeURIComponent(roomId)}/read`, {
      method: 'POST',
    }),
};

export const reportsApi = {
  summary: () => apiRequest('/reports/summary', { method: 'GET' }),
};

