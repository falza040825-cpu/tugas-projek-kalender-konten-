/**
 * Backend Sync Bridge — Yayasan Motivator Qur'an Content Operations
 * Menghubungkan state lokal (mockData.js) dengan Backend Express.js + MySQL via apiClient.js.
 *
 * Perilaku:
 * - Saat backend hidup (misal http://localhost:4000/api/v1): seluruh login, aktivasi, pembacaan data,
 *   dan mutasi (konten, alur produksi, anggota tim, aset, notifikasi, chat) dikirim ke server MySQL.
 * - Saat backend offline / tidak terjangkau (misal preview statis tanpa server): otomatis fallback
 *   rapi ke mode simulasi lokal dengan status koneksi yang jelas (tidak menampilkan layar error mentah).
 */

import {
  ApiError,
  getApiBaseUrl,
  getAuthToken,
  setAuthToken,
  clearAuthToken,
  healthApi,
  authApi,
  usersApi,
  optionsApi,
  contentsApi,
  pipelineApi,
  assetsApi,
  notificationsApi,
  chatApi,
  reportsApi,
} from './apiClient.js';
import { clearAuthenticatedBlobCache } from '../utils/assetBlobLoader.js';

import {
  ROLES,
  TEAM_ROLE_DEFS,
  getCurrentUser,
  parseDmEmails,
  loginWithCredentials,
  activateInvitedAccount,
  logoutCurrentUser,
  setSessionUserFromBackend,
  hydrateFromBackendPayload,
  hydrateNotificationsFromBackend,
  clearNotificationsState,
  setServerChatUnreadMap,
  clearServerChatUnreadMap,
  syncDerivedArrays,
  saveWorkspaceState,
} from '../data/mockData.js';
import {
  isOfflineDemoFallbackAllowed,
  getSyncPollIntervalMs,
} from '../config/appConfig.js';

let livePollTimerId = null;
let lightBadgePollTimerId = null;
const knownServerDmRooms = new Set();

export const apiSyncState = {
  mode: 'idle', // 'idle' | 'live' | 'offline'
  loading: false,
  lastError: '',
  lastSyncedAt: '',
  baseUrl: getApiBaseUrl(),
};

export function getApiSyncState() {
  return {
    ...apiSyncState,
    baseUrl: getApiBaseUrl(),
    hasToken: Boolean(getAuthToken()),
  };
}

export function isBackendSessionActive() {
  return Boolean(getAuthToken());
}

function markLiveSuccess() {
  apiSyncState.mode = 'live';
  apiSyncState.lastError = '';
  apiSyncState.lastSyncedAt = new Date().toISOString();
}

function markOffline(errMsg = '') {
  apiSyncState.mode = 'offline';
  apiSyncState.lastError = errMsg || '';
}

/**
 * Cek cepat apakah server backend dapat dihubungi (`GET /api/v1/health`).
 */
export async function checkBackendHealth() {
  try {
    const res = await healthApi.check();
    markLiveSuccess();
    return { ok: true, data: res.data, message: res.message };
  } catch (err) {
    markOffline(err?.message || 'Backend tidak terjangkau');
    return { ok: false, error: err?.message || 'Backend tidak terjangkau', isNetworkError: Boolean(err?.isNetworkError) };
  }
}

/**
 * Tarik seluruh data workspace aktif dari backend dan hidrasi ke state lokal.
 */
export async function syncWorkspaceFromBackend() {
  if (!getAuthToken()) {
    return { ok: false, skipped: true, reason: 'no_token' };
  }

  apiSyncState.loading = true;
  try {
    const activeUser = getCurrentUser();
    const isKetua = activeUser?.role === ROLES.KETUA_TIM;

    const tasks = [
      optionsApi.getAll(),
      contentsApi.list(),
      assetsApi.list(),
      notificationsApi.list(),
      chatApi.rooms(),
      isKetua ? usersApi.list() : Promise.resolve(null),
      isKetua ? reportsApi.summary() : Promise.resolve(null),
    ];

    const [optRes, cntRes, astRes, ntfRes, roomRes, usrRes, repRes] = await Promise.allSettled(tasks);

    const anyNetworkErr = [optRes, cntRes, astRes, ntfRes, roomRes]
      .some(r => r.status === 'rejected' && r.reason?.isNetworkError);

    if (anyNetworkErr) {
      markOffline('Koneksi backend terputus saat sinkronisasi workspace.');
      return { ok: false, isNetworkError: true, error: apiSyncState.lastError };
    }

    const extractList = (resObj, key) => {
      if (!resObj || resObj.status !== 'fulfilled' || !resObj.value) return undefined;
      const d = resObj.value.data;
      if (Array.isArray(d)) return d;
      if (d && Array.isArray(d[key])) return d[key];
      if (d && Array.isArray(d.items)) return d.items;
      return undefined;
    };

    const roomPayload = roomRes.status === 'fulfilled' ? roomRes.value?.data : null;
    const {
      roomsList,
      dmContactsAll,
      roomUnreadMap,
      allChatMessages,
    } = await fetchAllChatRoomsAndMessages(roomPayload);

    hydrateFromBackendPayload({
      options: optRes.status === 'fulfilled' ? optRes.value?.data : undefined,
      contents: extractList(cntRes, 'contents'),
      assets: extractList(astRes, 'assets'),
      notifications: extractList(ntfRes, 'notifications'),
      chatGroupsList: roomsList,
      chatMessagesList: allChatMessages.length > 0 ? allChatMessages : undefined,
      dmContactsList: dmContactsAll,
      roomUnreadMap,
      users: extractList(usrRes, 'users'),
      reports: repRes.status === 'fulfilled' ? repRes.value?.data : undefined,
    });

    markLiveSuccess();
    return { ok: true, mode: 'live' };
  } catch (err) {
    apiSyncState.lastError = err?.message || 'Gagal menyinkronkan data dari server.';
    if (err?.isNetworkError) markOffline(apiSyncState.lastError);
    return { ok: false, error: apiSyncState.lastError, isNetworkError: Boolean(err?.isNetworkError) };
  } finally {
    apiSyncState.loading = false;
  }
}

/**
 * Bootstrap sesi saat halaman pertama kali dibuka (jika JWT masih tersimpan di localStorage).
 */
export async function bootstrapBackendSession(onUpdated) {
  const token = getAuthToken();
  if (!token) return { ok: false, skipped: true };

  apiSyncState.loading = true;
  try {
    const meRes = await authApi.me();
    const apiUser = meRes?.data?.user || meRes?.data;
    if (apiUser) {
      setSessionUserFromBackend(apiUser);
    }
    await syncWorkspaceFromBackend();
    if (typeof onUpdated === 'function') onUpdated();
    return { ok: true, mode: 'live' };
  } catch (err) {
    if (err?.status === 401) {
      clearAuthToken();
      logoutCurrentUser();
      if (typeof onUpdated === 'function') onUpdated();
      return { ok: false, unauthorized: true, error: err.message };
    }
    markOffline(err?.message || 'Server backend belum aktif.');
    return { ok: false, isNetworkError: Boolean(err?.isNetworkError), error: err?.message };
  } finally {
    apiSyncState.loading = false;
  }
}

/**
 * Login ke backend (`POST /api/v1/auth/login`) dengan fallback ke simulasi lokal
 * HANYA ketika server backend tidak terjangkau (network error).
 * Error bisnis dari server (password salah, email tidak terdaftar, belum aktivasi)
 * ditampilkan apa adanya kepada pengguna.
 */
export async function loginWithBackend({ email, password }) {
  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanPassword = String(password || '');

  if (!cleanEmail || !cleanPassword) {
    return { ok: false, error: 'Email dan kata sandi wajib diisi.', source: 'validation' };
  }

  apiSyncState.loading = true;
  apiSyncState.lastError = '';

  try {
    const res = await authApi.login({ email: cleanEmail, password: cleanPassword });
    const token = res?.data?.token || res?.data?.accessToken || '';
    const apiUser = res?.data?.user || res?.data;

    if (!token || !apiUser) {
      throw new ApiError('Format respons login server tidak valid (token/user kosong).', {
        status: 500,
        code: 'INVALID_LOGIN_RESPONSE',
      });
    }

    setAuthToken(token);
    const sessionUser = setSessionUserFromBackend(apiUser);
    markLiveSuccess();

    // Sinkronkan data workspace secara non-blocking agar transisi login tetap mulus
    syncWorkspaceFromBackend().catch(() => {});

    return {
      ok: true,
      user: sessionUser,
      token,
      source: 'api',
      message: res.message || 'Login berhasil (terhubung ke Backend API).',
    };
  } catch (err) {
    if (err?.isNetworkError) {
      markOffline(err.message);
      clearAuthToken();
      if (!isOfflineDemoFallbackAllowed()) {
        return {
          ok: false,
          error: 'Tidak dapat terhubung ke server backend. Periksa koneksi internet Anda atau pastikan server API sedang aktif.',
          source: 'api_offline',
          isNetworkError: true,
        };
      }
      const localRes = loginWithCredentials(cleanEmail, cleanPassword);
      if (localRes.ok) {
        return {
          ok: true,
          user: localRes.user,
          source: 'local_fallback',
          message: 'Backend lokal tidak aktif — masuk menggunakan mode simulasi lokal.',
        };
      }
      return {
        ok: false,
        error: localRes.error,
        source: 'local_fallback',
      };
    }

    apiSyncState.lastError = err?.message || 'Login gagal.';
    return {
      ok: false,
      error: apiSyncState.lastError,
      status: err?.status || 400,
      source: 'api',
    };
  } finally {
    apiSyncState.loading = false;
  }
}

/**
 * Aktivasi akun invite-only (`POST /api/v1/auth/activate`) dengan fallback lokal saat offline.
 */
export async function activateWithBackend({ email, fullName, password }) {
  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanName = String(fullName || '').trim();
  const cleanPassword = String(password || '');

  apiSyncState.loading = true;
  apiSyncState.lastError = '';

  try {
    const res = await authApi.activate({
      email: cleanEmail,
      full_name: cleanName,
      password: cleanPassword,
    });
    const apiUser = res?.data?.user || res?.data || {
      email: cleanEmail,
      full_name: cleanName,
      member_role: 'Copywriter',
      account_status: 'Aktif',
    };
    markLiveSuccess();
    return {
      ok: true,
      user: {
        email: apiUser.email || cleanEmail,
        name: apiUser.full_name || apiUser.name || cleanName,
        role: apiUser.member_role || apiUser.role || 'Copywriter',
      },
      source: 'api',
      message: res.message || 'Aktivasi akun berhasil di server.',
    };
  } catch (err) {
    if (err?.isNetworkError) {
      markOffline(err.message);
      if (!isOfflineDemoFallbackAllowed()) {
        return {
          ok: false,
          error: 'Server backend tidak dapat dihubungi. Aktivasi akun memerlukan koneksi server aktif.',
          source: 'api_offline',
          isNetworkError: true,
        };
      }
      const localRes = activateInvitedAccount({
        email: cleanEmail,
        fullName: cleanName,
        password: cleanPassword,
      });
      return { ...localRes, source: 'local_fallback' };
    }
    apiSyncState.lastError = err?.message || 'Aktivasi akun gagal.';
    return { ok: false, error: apiSyncState.lastError, source: 'api' };
  } finally {
    apiSyncState.loading = false;
  }
}

export function stopLivePolling() {
  if (livePollTimerId !== null) {
    clearInterval(livePollTimerId);
    livePollTimerId = null;
  }
  if (lightBadgePollTimerId !== null) {
    clearInterval(lightBadgePollTimerId);
    lightBadgePollTimerId = null;
  }
}

/**
 * Polling ringan khusus badge Notifikasi & Diskusi Tim (tiap 12 detik, diam-diam di latar belakang
 * tanpa loading spinner maupun reload halaman).
 */
export async function syncNotificationsAndChatBadgesLight() {
  if (!getAuthToken()) return { ok: false, skipped: true };
  try {
    const [notifRes, chatRoomsRes] = await Promise.allSettled([
      notificationsApi.list(),
      chatApi.rooms(),
    ]);

    let notifUpdated = false;
    if (notifRes.status === 'fulfilled' && notifRes.value?.data) {
      const list = Array.isArray(notifRes.value.data)
        ? notifRes.value.data
        : (notifRes.value.data.notifications || notifRes.value.data.items || []);
      hydrateNotificationsFromBackend(list);
      notifUpdated = true;
    }

    let chatUpdated = false;
    if (chatRoomsRes.status === 'fulfilled' && chatRoomsRes.value?.data) {
      const payload = chatRoomsRes.value.data;
      const rooms = [
        ...(Array.isArray(payload.channels) ? payload.channels : []),
        ...(Array.isArray(payload.groups) ? payload.groups : []),
        ...(Array.isArray(payload.dm_contacts) ? payload.dm_contacts.filter(d => Boolean(d.has_room)) : []),
      ];
      const map = {};
      rooms.forEach(r => {
        const rid = r.room_id || r.id;
        if (rid && r.unread_count !== undefined && r.unread_count !== null) {
          map[rid] = Math.max(0, Number(r.unread_count) || 0);
        }
      });
      setServerChatUnreadMap(map);
      chatUpdated = true;
    }

    return { ok: true, notifUpdated, chatUpdated };
  } catch {
    return { ok: false };
  }
}

export function startLightBadgePolling(onUpdated, intervalMs = 12000) {
  if (lightBadgePollTimerId !== null) {
    clearInterval(lightBadgePollTimerId);
    lightBadgePollTimerId = null;
  }
  if (!getAuthToken()) return;
  lightBadgePollTimerId = setInterval(async () => {
    if (!getAuthToken()) {
      stopLivePolling();
      return;
    }
    if (typeof document !== 'undefined' && document.hidden) return;
    const res = await syncNotificationsAndChatBadgesLight();
    if (res?.ok && typeof onUpdated === 'function') {
      onUpdated(res);
    }
  }, intervalMs);
}

/**
 * Auto-polling global dinonaktifkan agar halaman tidak berkedip/reload sendiri.
 * Sinkronisasi data dilakukan saat halaman dibuka, setelah mutasi, saat tombol Refresh diklik,
 * atau secara diam-diam pada badge notifikasi/chat.
 */
export function startLivePolling() {
  if (livePollTimerId !== null) {
    clearInterval(livePollTimerId);
    livePollTimerId = null;
  }
}

/**
 * Logout bersih: hentikan polling, kirim POST /auth/logout jika ada token, hapus JWT, dan hapus sesi lokal.
 */
export async function logoutFromBackend() {
  stopLivePolling();
  knownServerDmRooms.clear();
  const hadToken = Boolean(getAuthToken());
  if (hadToken) {
    try {
      await authApi.logout();
    } catch {
      // Tetap lanjut bersihkan sesi sisi client walaupun server sedang offline
    }
  }
  clearAuthToken();
  clearServerChatUnreadMap();
  clearNotificationsState();
  clearAuthenticatedBlobCache();
  logoutCurrentUser();
  apiSyncState.mode = 'idle';
  apiSyncState.lastError = '';
}

// ─────────────────────────────────────────────────────────────────────────────
// Helper Write-Through Sync (dipanggil dari komponen saat mutasi berhasil lokal)
// ─────────────────────────────────────────────────────────────────────────────

async function runWriteThrough(fn, fallbackLabel = 'Aksi') {
  if (!getAuthToken()) {
    return { ok: true, synced: false, reason: 'local_mode' };
  }
  try {
    const res = await fn();
    markLiveSuccess();
    return { ok: true, synced: true, data: res?.data, message: res?.message };
  } catch (err) {
    if (err?.isNetworkError) {
      markOffline(err.message);
      return {
        ok: false,
        synced: false,
        isNetworkError: true,
        isTimeout: Boolean(err.isTimeout),
        status: err?.status || 0,
        error: err.message,
      };
    }
    apiSyncState.lastError = err?.message || `${fallbackLabel} gagal disimpan ke server.`;
    return {
      ok: false,
      synced: false,
      isNetworkError: false,
      isTimeout: false,
      status: err?.status || 400,
      error: apiSyncState.lastError,
    };
  }
}

function serializeAssignedTeamForApi(assignedTeam) {
  const out = {};
  TEAM_ROLE_DEFS.forEach(def => {
    const slot = assignedTeam?.[def.key] || {};
    const isEnabled = Boolean(slot.is_enabled ?? slot.enabled ?? false);
    const assigneeName = isEnabled ? String(slot.assignee_name || slot.assignee || '').trim() : '';
    out[def.key] = {
      is_enabled: isEnabled,
      enabled: isEnabled,
      assignee_name: assigneeName,
      assignee: assigneeName,
    };
  });
  return out;
}

export const syncCreateContent = async (createdItem, { asProposal = false } = {}) => {
  const apiRes = await runWriteThrough(() => contentsApi.create({
    title: createdItem.title,
    platform_name: createdItem.platform,
    platform: createdItem.platform,
    category_name: createdItem.category,
    category: createdItem.category,
    prod_date: createdItem.prodDate,
    pub_date: createdItem.pubDate,
    deadline_date: createdItem.pubDate,
    priority_level: createdItem.priority,
    priority: createdItem.priority,
    inspiration_url: createdItem.inspirationUrl || '',
    brief_arahan: createdItem.brief_arahan || createdItem.notes || '',
    as_proposal: Boolean(asProposal),
    assigned_team: serializeAssignedTeamForApi(createdItem.assignedTeam),
  }), 'Buat konten');

  const serverId = apiRes?.data?.content_id || apiRes?.data?.content?.content_id || apiRes?.data?.id;
  if (apiRes.ok && apiRes.synced && serverId && createdItem && typeof createdItem === 'object') {
    createdItem.id = serverId;
    syncDerivedArrays();
    saveWorkspaceState();
  }
  return apiRes;
};

export const syncUpdateContent = (contentId, payload) => {
  const body = { ...(payload || {}) };
  if (body.assignedTeam && !body.assigned_team) {
    body.assigned_team = serializeAssignedTeamForApi(body.assignedTeam);
    delete body.assignedTeam;
  } else if (body.assigned_team) {
    body.assigned_team = serializeAssignedTeamForApi(body.assigned_team);
  }
  return runWriteThrough(() => contentsApi.update(contentId, body), 'Perbarui konten');
};

export const syncDeleteContent = (contentId) =>
  runWriteThrough(() => contentsApi.remove(contentId), 'Hapus konten');

export const syncApproveProposal = (contentId) =>
  runWriteThrough(() => contentsApi.approveProposal(contentId), 'ACC jadwal');

export const syncRejectProposal = (contentId, reason = '') =>
  runWriteThrough(() => contentsApi.rejectProposal(contentId, reason), 'Tolak usulan');

export const syncPipelineSubmit = (contentId, payload) =>
  runWriteThrough(() => pipelineApi.submit(contentId, payload), 'Kirim hasil kerja');

export const syncPipelineApprove = (contentId, payload) =>
  runWriteThrough(() => pipelineApi.approve(contentId, payload), 'ACC tahap');

export const syncPipelineBatchApprove = (contentIds, stageId) =>
  runWriteThrough(() => pipelineApi.batchApprove({ content_ids: contentIds, stage_id: stageId }), 'ACC massal');

export const syncPipelineRevise = (contentId, payload) =>
  runWriteThrough(() => pipelineApi.revise(contentId, payload), 'Revisi konten');

export const syncPipelineUndo = (contentId) =>
  runWriteThrough(() => pipelineApi.undo(contentId), 'Kembalikan alur');

export const syncPipelinePublish = (contentId, publishedUrl) =>
  runWriteThrough(() => pipelineApi.publish(contentId, {
    live_post_url: publishedUrl,
    published_url: publishedUrl,
  }), 'Publikasi konten');

export const syncAddPlatform = (platformName) =>
  runWriteThrough(() => optionsApi.addPlatform(platformName), 'Tambah platform');

export const syncAddCategory = (categoryName) =>
  runWriteThrough(() => optionsApi.addCategory(categoryName), 'Tambah kategori');

export const syncAddRoster = (roleKey, personName) =>
  runWriteThrough(() => optionsApi.addRoster({ role_key: roleKey, person_name: personName }), 'Tambah personel');

export const syncInviteUser = async ({ email, role, userRecord = null }) => {
  const apiRes = await runWriteThrough(
    () => usersApi.invite({ email, member_role: role }),
    'Undang anggota'
  );
  const serverId = apiRes?.data?.user_id || apiRes?.data?.user?.user_id || apiRes?.data?.id;
  if (apiRes.ok && apiRes.synced && serverId && userRecord && typeof userRecord === 'object') {
    userRecord.id = serverId;
    saveWorkspaceState();
  }
  return apiRes;
};

export const syncUpdateUser = (userId, { role, status }) =>
  runWriteThrough(() => usersApi.update(userId, { member_role: role, account_status: status }), 'Perbarui anggota');

export const syncDeleteUser = (userId) =>
  runWriteThrough(() => usersApi.remove(userId), 'Hapus anggota');

export const syncUploadAssets = (files, { contentId = '', roleKey = '', project = '', isApproved = true } = {}) =>
  runWriteThrough(() => {
    const fd = new FormData();
    Array.from(files || []).forEach(f => fd.append('files', f));
    if (contentId) fd.append('content_id', contentId);
    if (roleKey) fd.append('role_key', roleKey);
    if (project) fd.append('project_title', project);
    fd.append('is_approved', isApproved ? '1' : '0');
    fd.append('approval_status', isApproved ? 'approved' : 'pending_review');
    return assetsApi.upload(fd);
  }, 'Unggah aset');

export const syncDeleteAsset = (assetId) =>
  runWriteThrough(() => assetsApi.remove(assetId), 'Hapus aset');

export const syncNotificationRead = (notificationId) =>
  runWriteThrough(() => notificationsApi.markRead(notificationId), 'Tandai notifikasi dibaca');

export const syncNotificationsReadAll = () =>
  runWriteThrough(() => notificationsApi.markAllRead(), 'Tandai semua notifikasi dibaca');

async function fetchAllChatRoomsAndMessages(roomPayload) {
  const channelsList = Array.isArray(roomPayload?.channels) ? roomPayload.channels : [];
  const groupsList = Array.isArray(roomPayload?.groups) ? roomPayload.groups : [];
  const dmContactsAll = Array.isArray(roomPayload?.dm_contacts) ? roomPayload.dm_contacts : [];
  const dmRoomsActive = dmContactsAll.filter(d => Boolean(d.has_room));

  const flatRooms = Array.isArray(roomPayload)
    ? roomPayload
    : (Array.isArray(roomPayload?.rooms) ? roomPayload.rooms : []);

  const roomsList = flatRooms.length > 0
    ? flatRooms
    : [...channelsList, ...groupsList, ...dmRoomsActive];

  const roomUnreadMap = {};
  roomsList.forEach(r => {
    const rid = r.room_id || r.id;
    if (!rid) return;
    if (r.room_kind === 'dm' || String(rid).startsWith('dm::')) {
      knownServerDmRooms.add(rid);
    }
    if (r.unread_count !== undefined && r.unread_count !== null) {
      roomUnreadMap[rid] = Number(r.unread_count) || 0;
    }
  });

  let allChatMessages = [];
  if (roomsList.length > 0) {
    const msgResults = await Promise.allSettled(
      roomsList.map(r => chatApi.messages(r.room_id || r.id))
    );
    msgResults.forEach((mr) => {
      if (mr.status === 'fulfilled' && mr.value?.data) {
        const list = Array.isArray(mr.value.data)
          ? mr.value.data
          : (Array.isArray(mr.value.data.messages) ? mr.value.data.messages : []);
        allChatMessages = allChatMessages.concat(list);
      }
    });
  }

  return {
    roomsList,
    dmContactsAll,
    roomUnreadMap,
    allChatMessages,
  };
}

/**
 * Sinkronisasi cepat khusus modul Chat (rooms, daftar kontak DM, dan seluruh pesan aktif)
 * tanpa memuat ulang konten/aset/laporan — cocok untuk auto-polling 3–4 detik di tab Diskusi Tim.
 */
export async function syncChatFromBackend() {
  if (!getAuthToken()) {
    return { ok: false, skipped: true, reason: 'no_token' };
  }
  try {
    const roomRes = await chatApi.rooms();
    const roomPayload = roomRes?.data || null;
    const {
      roomsList,
      dmContactsAll,
      roomUnreadMap,
      allChatMessages,
    } = await fetchAllChatRoomsAndMessages(roomPayload);

    hydrateFromBackendPayload({
      chatGroupsList: roomsList,
      chatMessagesList: allChatMessages.length > 0 ? allChatMessages : undefined,
      dmContactsList: dmContactsAll,
      roomUnreadMap,
    });
    markLiveSuccess();
    return {
      ok: true,
      synced: true,
      roomsCount: roomsList.length,
      messagesCount: allChatMessages.length,
    };
  } catch (err) {
    if (err?.isNetworkError) {
      markOffline(err.message);
      return { ok: false, synced: false, isNetworkError: true, error: err.message };
    }
    return { ok: false, synced: false, error: err?.message || 'Gagal memuat pesan chat dari server.' };
  }
}

/**
 * Pastikan room DM sudah terdaftar di tabel `chat_rooms` & `chat_room_members` (untuk pengirim & penerima)
 * melalui `POST /api/v1/chat/dm` dengan `{ partner_email }`.
 */
export async function ensureDmRoomOnBackend(roomId) {
  if (!getAuthToken()) return { ok: true, synced: false, roomId };
  const dmPair = parseDmEmails(roomId);
  if (!dmPair) return { ok: true, synced: true, roomId };

  const myEmail = String(getCurrentUser()?.email || '').trim().toLowerCase();
  const partnerEmail = dmPair.find(e => e !== myEmail) || dmPair[0];
  if (!partnerEmail) return { ok: false, synced: false, error: 'Email penerima DM tidak valid.' };

  const res = await runWriteThrough(
    () => chatApi.openDm({ partner_email: partnerEmail }),
    'Buka ruang pesan pribadi'
  );
  if (res.ok && res.synced) {
    const serverRoomId = res.data?.room?.room_id || res.data?.room_id || roomId;
    knownServerDmRooms.add(serverRoomId);
    knownServerDmRooms.add(roomId);
    return { ok: true, synced: true, roomId: serverRoomId, data: res.data };
  }
  return { ...res, roomId };
}

export const syncChatSendMessage = async (roomId, text) => {
  if (!getAuthToken()) {
    return { ok: true, synced: false, reason: 'local_mode' };
  }

  let targetRoomId = roomId;
  const isDm = Boolean(parseDmEmails(roomId));

  // Jika DM belum pernah dibuat di database, panggil POST /api/v1/chat/dm dulu agar kedua anggota masuk chat_room_members!
  if (isDm && !knownServerDmRooms.has(roomId)) {
    const openRes = await ensureDmRoomOnBackend(roomId);
    if (!openRes.ok) return openRes;
    targetRoomId = openRes.roomId || roomId;
  }

  const firstTry = await runWriteThrough(
    () => chatApi.sendMessage(targetRoomId, {
      body_text: text,
      message_text: text,
    }),
    'Kirim pesan'
  );

  // Jika terjadi 404 (room DM belum terbuat di server), buat via POST /chat/dm lalu kirim ulang otomatis
  if (!firstTry.ok && !firstTry.isNetworkError && isDm) {
    knownServerDmRooms.delete(roomId);
    const openRetry = await ensureDmRoomOnBackend(roomId);
    if (!openRetry.ok) return openRetry;
    return runWriteThrough(
      () => chatApi.sendMessage(openRetry.roomId || roomId, {
        body_text: text,
        message_text: text,
      }),
      'Kirim pesan'
    );
  }

  return firstTry;
};

export const syncChatCreateGroup = async ({ name, description = '', memberEmails = [], groupRecord = null }) => {
  const apiRes = await runWriteThrough(
    () => chatApi.createGroup({
      room_name: name,
      group_name: name,
      description,
      member_emails: memberEmails,
    }),
    'Buat grup chat'
  );
  const serverRoomId = apiRes?.data?.room?.room_id || apiRes?.data?.room_id || apiRes?.data?.id;
  if (apiRes.ok && apiRes.synced && serverRoomId && groupRecord && typeof groupRecord === 'object') {
    groupRecord.id = serverRoomId;
    saveWorkspaceState();
  }
  return apiRes;
};

export const syncChatMarkRead = async (roomId) => {
  if (!getAuthToken()) return { ok: true, synced: false };
  // Jangan panggil POST /read pada room DM yang belum dibuat di backend (menghindari 404)
  if (parseDmEmails(roomId) && !knownServerDmRooms.has(roomId)) {
    return { ok: true, synced: false, skipped: true };
  }
  return runWriteThrough(() => chatApi.markRead(roomId), 'Tandai chat dibaca');
};

