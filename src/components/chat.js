/**
 * Modul Kolom Chat & Diskusi Tim (Full Page + Floating Mini-Chat Widget + StudioFlow Meeting Room)
 * - 3 Bagian Panel Kiri: Channel Utama, Grup Diskusi (+ Buat Grup Baru), dan Pesan Pribadi / DM 1-on-1
 * - Fitur Telepon (Voice Call) & Video Call di header ruang chat menggunakan WebRTC (getUserMedia + getDisplayMedia)
 * - Riwayat pesan & grup tersimpan di localStorage (simulasi front-end, bukan server signaling/realtime nyata)
 */

import {
  chatChannels,
  chatMessages,
  notificationsData,
  saveWorkspaceState,
  parseDmEmails,
  getVisibleChatGroups,
  createChatGroup,
  getAllChatContacts,
  getDmChannelId,
  getChatRoomMeta,
  getChatMessagesByChannel,
  getUnreadChatCount,
  markChannelAsRead,
  sendChatMessage,
  getCurrentUser,
  ROLES,
} from '../data/mockData.js';
import { escapeHtml } from '../utils/helpers.js';
import {
  isBackendSessionActive,
  syncChatFromBackend,
  syncChatSendMessage,
  syncChatCreateGroup,
  syncChatMarkRead,
} from '../services/backendSync.js';
import {
  connectCallSocket,
  disconnectCallSocket,
  setIncomingCallHandler,
  setMissedCallHandler,
  startOutgoingCall,
  acceptIncomingCall,
  rejectIncomingCall,
  toggleCallMic,
  toggleCallCamera,
  endActiveCall,
} from '../services/callSignaling.js';

const shownMissedAlertIds = new Set();

const CHAT_POLL_INTERVAL_MS = 3500;
let chatPollTimerId = null;
let chatPollInFlight = false;

const chatUiState = {
  activeChannelId: 'umum-tim',
  floatingOpen: false,
  floatingTab: 'channel', // 'channel' | 'group' | 'dm'
};

// State panggilan WebRTC lokal (StudioFlow Meeting Room)
let activeMeetingSession = null;

export function stopChatLivePolling() {
  if (chatPollTimerId !== null) {
    clearInterval(chatPollTimerId);
    chatPollTimerId = null;
  }
  chatPollInFlight = false;
}

function getRoomMessageSignature(roomId) {
  return getChatMessagesByChannel(roomId)
    .map(m => `${m.id}:${m.timestamp}:${m.text}`)
    .join('\n');
}

function startChatLivePolling(isStillActiveFn, onSyncTick) {
  stopChatLivePolling();
  if (!isBackendSessionActive()) return;

  const runTick = async () => {
    if (typeof isStillActiveFn === 'function' && !isStillActiveFn()) {
      stopChatLivePolling();
      return;
    }
    if (!isBackendSessionActive()) {
      stopChatLivePolling();
      return;
    }
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
    if (chatPollInFlight) return;

    chatPollInFlight = true;
    const roomId = chatUiState.activeChannelId;
    const prevSig = getRoomMessageSignature(roomId);
    try {
      const res = await syncChatFromBackend();
      if (res?.ok && typeof onSyncTick === 'function') {
        const nextSig = getRoomMessageSignature(chatUiState.activeChannelId);
        onSyncTick({ changed: nextSig !== prevSig });
      }
    } finally {
      chatPollInFlight = false;
    }
  };

  chatPollTimerId = setInterval(runTick, CHAT_POLL_INTERVAL_MS);
}

export function resetChatUiState() {
  stopChatLivePolling();
  stopActiveMeetingSession();
  disconnectCallSocket();
  shownMissedAlertIds.clear();
  if (typeof document !== 'undefined') {
    document.querySelector('#sf-incoming-call-popup')?.remove();
    document.querySelector('#sf-missed-call-toast')?.remove();
  }
  chatUiState.activeChannelId = 'umum-tim';
  chatUiState.floatingOpen = false;
  chatUiState.floatingTab = 'channel';
}

function isCallLogText(text) {
  const t = String(text || '').trim();
  return /^(📞|📹)\s*(Panggilan|Video call)/i.test(t);
}

function recordCallLogMessage({ roomId, mode = 'voice', status = 'completed', durationText = '00:00', callerName = '', rejectedBy = '' }) {
  if (!roomId) return null;
  const user = getCurrentUser();
  const isVideo = mode === 'video';
  let logText = '';

  if (status === 'completed') {
    logText = isVideo
      ? `📹 Video call selesai • Durasi ${durationText}`
      : `📞 Panggilan suara selesai • Durasi ${durationText}`;
  } else if (status === 'rejected') {
    logText = `${isVideo ? '📹' : '📞'} Panggilan ditolak oleh ${rejectedBy || 'Penerima'}`;
  } else {
    const fromLabel = callerName || user?.name || 'Anggota Tim';
    logText = isVideo
      ? `📹 Video call tak terjawab dari ${fromLabel}`
      : `📞 Panggilan suara tak terjawab dari ${fromLabel}`;
  }

  const saved = sendChatMessage({ channelId: roomId, text: logText });
  syncChatSendMessage(roomId, logText).catch(() => {});

  // Perbarui feed jika ruang chat sedang terbuka
  const pageFeed = typeof document !== 'undefined' ? document.querySelector('#chat-page-messages') : null;
  if (pageFeed && chatUiState.activeChannelId === roomId) {
    pageFeed.innerHTML = renderMessageListMarkup(roomId, false);
    scrollFeedToBottom(pageFeed);
  }
  const floatFeed = typeof document !== 'undefined' ? document.querySelector('#floating-chat-messages') : null;
  if (floatFeed && chatUiState.floatingOpen && chatUiState.activeChannelId === roomId) {
    floatFeed.innerHTML = renderMessageListMarkup(roomId, true);
    scrollFeedToBottom(floatFeed);
  }
  syncChatUnreadBadges();
  return saved;
}

function pushMissedCallNotification({ callerName, mode = 'voice', roomId = '' }) {
  const stamp = Date.now();
  const isVideo = mode === 'video';
  const title = isVideo
    ? `Video call tak terjawab dari ${callerName}`
    : `Panggilan suara tak terjawab dari ${callerName}`;
  if (notificationsData.some(n => !n.read && n.title === title)) return;

  notificationsData.unshift({
    id: `ntf-missed-${stamp}`,
    type: 'deadline',
    icon: isVideo ? '📹' : '📞',
    title,
    body: `Buka Diskusi Tim (${roomId || 'Pesan Pribadi'}) untuk membalas atau menelepon balik ${callerName}.`,
    time: 'Baru saja',
    read: false,
    route: 'Diskusi Tim',
    targetRole: getCurrentUser()?.role || 'all',
  });
  saveWorkspaceState();
}

function showMissedCallCallbackToast({ count = 1, mode = 'voice', callerName = 'Anggota Tim', callerEmail = '', callerId = '', roomId = '', showToast }) {
  if (typeof document === 'undefined') return;
  document.querySelector('#sf-missed-call-toast')?.remove();

  const isVideo = mode === 'video';
  const toast = document.createElement('div');
  toast.id = 'sf-missed-call-toast';
  toast.setAttribute('role', 'status');
  toast.style.cssText = 'position:fixed;bottom:84px;right:22px;z-index:1150;width:min(360px,calc(100vw - 24px));background:rgba(20,16,14,0.96);border:1px solid rgba(248,113,113,0.55);border-radius:14px;padding:14px 16px;box-shadow:0 18px 44px rgba(0,0,0,0.62);backdrop-filter:blur(18px);color:#F8FAFC;display:flex;flex-direction:column;gap:10px;';

  toast.innerHTML = `
    <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:10px;">
      <div style="display:flex;align-items:center;gap:10px;">
        <span style="font-size:20px;" aria-hidden="true">${isVideo ? '📹' : '📞'}</span>
        <div>
          <strong style="font-size:12.5px;color:#FCA5A5;display:block;">Panggilan Tak Terjawab</strong>
          <span style="font-size:12px;color:rgba(248,250,252,0.88);">
            Anda memiliki ${count} ${isVideo ? 'video call' : 'panggilan suara'} tak terjawab dari <strong>${escapeHtml(callerName)}</strong>
          </span>
        </div>
      </div>
      <button type="button" id="btn-missed-toast-close" aria-label="Tutup" style="background:transparent;border:none;color:rgba(255,255,255,0.6);cursor:pointer;font-size:15px;">✕</button>
    </div>
    <div style="display:flex;gap:8px;justify-content:flex-end;">
      <button type="button" id="btn-missed-open-chat" class="btn-secondary" style="padding:6px 10px;font-size:11px;height:auto;">Lihat Chat</button>
      <button type="button" id="btn-missed-callback" class="btn-primary" style="padding:6px 12px;font-size:11px;height:auto;">📞 Panggil Balik</button>
    </div>
  `;

  document.body.appendChild(toast);

  toast.querySelector('#btn-missed-toast-close')?.addEventListener('click', () => toast.remove());
  toast.querySelector('#btn-missed-open-chat')?.addEventListener('click', () => {
    toast.remove();
    if (roomId) chatUiState.activeChannelId = roomId;
    document.dispatchEvent(new CustomEvent('ymq:navigate', { detail: { route: 'Diskusi Tim' } }));
  });
  toast.querySelector('#btn-missed-callback')?.addEventListener('click', () => {
    toast.remove();
    const contacts = getAllChatContacts();
    const matched = contacts.find(c =>
      (callerEmail && c.email === callerEmail.toLowerCase()) ||
      (callerId && c.id === callerId)
    ) || { id: callerId, name: callerName, email: callerEmail, role: 'Anggota Tim', avatarClass: 'av-lav' };
    const dmId = roomId || (callerEmail && getCurrentUser()?.email ? getDmChannelId(getCurrentUser().email, callerEmail) : '');
    openMeetingRoomOverlay({
      roomMeta: {
        id: dmId,
        kind: 'dm',
        name: matched.name,
        partner: matched,
        participants: [matched],
      },
      mode: isVideo ? 'video' : 'voice',
      showToast,
    });
  });
}

export function checkAndAlertMissedCalls(showToast) {
  const user = getCurrentUser();
  if (!user?.email) return;
  const myEmail = String(user.email).trim().toLowerCase();

  const unreadMissed = chatMessages.filter(m => {
    if (!isCallLogText(m.text) || !/tak terjawab/i.test(m.text)) return false;
    const senderEmail = String(m.senderEmail || '').trim().toLowerCase();
    if (!senderEmail || senderEmail === myEmail) return false;
    const dmPair = parseDmEmails(m.channelId);
    if (dmPair && !dmPair.includes(myEmail)) return false;
    const readers = Array.isArray(m.readByEmails) ? m.readByEmails.map(e => e.toLowerCase()) : [];
    return !readers.includes(myEmail) && !shownMissedAlertIds.has(m.id);
  });

  if (unreadMissed.length === 0) return;
  unreadMissed.forEach(m => shownMissedAlertIds.add(m.id));

  const latest = unreadMissed[unreadMissed.length - 1];
  const isVideo = /video call/i.test(latest.text);
  pushMissedCallNotification({
    callerName: latest.senderName || 'Anggota Tim',
    mode: isVideo ? 'video' : 'voice',
    roomId: latest.channelId,
  });

  // Tampilkan toast + tombol Panggil Balik jika user di luar halaman Diskusi Tim atau baru login
  const onChatPage = typeof document !== 'undefined' && Boolean(document.querySelector('#chat-page-messages'));
  if (!onChatPage) {
    showMissedCallCallbackToast({
      count: unreadMissed.length,
      mode: isVideo ? 'video' : 'voice',
      callerName: latest.senderName || 'Anggota Tim',
      callerEmail: latest.senderEmail || '',
      callerId: latest.senderId || '',
      roomId: latest.channelId,
      showToast,
    });
  }
}

/**
 * Inisialisasi koneksi Socket.IO, listener "Panggilan Masuk" (Terima / Tolak),
 * dan deteksi panggilan tak terjawab saat user sudah login.
 */
export function initGlobalCallListener(showToast) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const user = getCurrentUser();
  if (!user?.id) return;

  connectCallSocket(user);
  setIncomingCallHandler((incomingData) => {
    openIncomingCallPopup(incomingData, showToast);
  });
  setMissedCallHandler((payload) => {
    document.querySelector('#sf-incoming-call-popup')?.remove();
    const caller = payload?.fromUser || {};
    const callerName = caller.name || 'Anggota Tim';
    const mode = payload?.mode === 'video' ? 'video' : 'voice';
    pushMissedCallNotification({ callerName, mode, roomId: payload?.roomId || '' });
    showMissedCallCallbackToast({
      count: 1,
      mode,
      callerName,
      callerEmail: caller.email || '',
      callerId: caller.id || '',
      roomId: payload?.roomId || '',
      showToast,
    });
  });

  checkAndAlertMissedCalls(showToast);
}

function openIncomingCallPopup(incomingData, showToast) {
  if (typeof document === 'undefined') return;
  document.querySelector('#sf-incoming-call-popup')?.remove();

  const caller = incomingData?.fromUser || {};
  const callerName = caller.name || 'Anggota Tim';
  const callerRole = caller.role || 'Tim Kreatif';
  const isVideo = incomingData?.mode !== 'voice';

  const popup = document.createElement('div');
  popup.id = 'sf-incoming-call-popup';
  popup.setAttribute('role', 'alertdialog');
  popup.setAttribute('aria-modal', 'true');
  popup.setAttribute('aria-label', `Panggilan masuk dari ${callerName}`);
  popup.style.cssText = 'position:fixed;top:22px;right:22px;z-index:1200;width:min(340px,calc(100vw - 24px));background:rgba(18,16,14,0.96);border:1px solid rgba(245,158,11,0.55);border-radius:16px;padding:16px;box-shadow:0 20px 50px rgba(0,0,0,0.65),0 0 28px rgba(245,158,11,0.2);backdrop-filter:blur(20px);color:#F8FAFC;';

  popup.innerHTML = `
    <div style="display:flex;align-items:center;gap:12px;margin-bottom:14px;">
      <div style="width:44px;height:44px;border-radius:999px;background:linear-gradient(135deg,#F59E0B,#D97706);color:#18120A;font-weight:800;display:flex;align-items:center;justify-content:center;font-size:16px;flex-shrink:0;">
        ${escapeHtml(caller.avatar || callerName.slice(0, 2).toUpperCase())}
      </div>
      <div style="min-width:0;">
        <div style="font-size:10px;font-weight:700;letter-spacing:0.08em;color:#FBBF24;text-transform:uppercase;">
          ${isVideo ? '📹 PANGGILAN VIDEO MASUK' : '📞 PANGGILAN SUARA MASUK'}
        </div>
        <strong style="font-size:15px;display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(callerName)}</strong>
        <small style="font-size:11px;color:rgba(248,250,252,0.65);">${escapeHtml(callerRole)}</small>
      </div>
    </div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
      <button type="button" id="btn-incoming-reject" style="height:38px;border-radius:10px;border:1px solid rgba(239,68,68,0.45);background:rgba(239,68,68,0.18);color:#FCA5A5;font-weight:700;cursor:pointer;">
        ✕ Tolak
      </button>
      <button type="button" id="btn-incoming-accept" style="height:38px;border-radius:10px;border:none;background:linear-gradient(135deg,#10B981,#059669);color:#FFFFFF;font-weight:700;cursor:pointer;">
        ✓ Terima
      </button>
    </div>
  `;

  document.body.appendChild(popup);

  popup.querySelector('#btn-incoming-reject')?.addEventListener('click', () => {
    const me = getCurrentUser();
    rejectIncomingCall(incomingData, `Panggilan ditolak oleh ${me?.name || 'Penerima'}.`, me?.name || 'Penerima');
    popup.remove();
    if (typeof showToast === 'function') showToast(`Panggilan dari ${callerName} ditolak.`);
  });

  popup.querySelector('#btn-incoming-accept')?.addEventListener('click', () => {
    popup.remove();
    openMeetingRoomOverlay({
      roomMeta: {
        id: incomingData?.roomId || 'dm-incoming',
        kind: 'dm',
        name: callerName,
        partner: caller,
        participants: [caller],
      },
      mode: isVideo ? 'video' : 'voice',
      incomingData,
      showToast,
    });
  });
}

function getActiveRoomMeta() {
  const user = getCurrentUser();
  return getChatRoomMeta(chatUiState.activeChannelId, user?.email);
}

function getRoleBadgeClass(role) {
  if (role === ROLES.KETUA_TIM) return 'chat-role-ketua';
  if (role === ROLES.COPYWRITER) return 'chat-role-copywriter';
  if (role === ROLES.TALENT) return 'chat-role-talent';
  if (role === ROLES.EDITOR) return 'chat-role-editor';
  if (role === ROLES.DESAIN_GRAFIS) return 'chat-role-design';
  return 'chat-role-default';
}

function scrollFeedToBottom(feedEl) {
  if (!feedEl) return;
  feedEl.scrollTop = feedEl.scrollHeight;
  if (typeof requestAnimationFrame === 'function') {
    requestAnimationFrame(() => {
      feedEl.scrollTop = feedEl.scrollHeight;
    });
  }
}

function formatCallDuration(totalSeconds) {
  const mins = String(Math.floor(totalSeconds / 60)).padStart(2, '0');
  const secs = String(totalSeconds % 60).padStart(2, '0');
  return `${mins}:${secs}`;
}

function stopMediaStream(stream) {
  if (!stream || typeof stream.getTracks !== 'function') return;
  stream.getTracks().forEach(t => {
    try { t.stop(); } catch {}
  });
}

function stopActiveMeetingSession() {
  endActiveCall();
  if (!activeMeetingSession) return;
  if (activeMeetingSession.timerId) {
    clearInterval(activeMeetingSession.timerId);
  }
  stopMediaStream(activeMeetingSession.localStream);
  stopMediaStream(activeMeetingSession.screenStream);
  if (typeof document !== 'undefined') {
    document.querySelector('#sf-meeting-overlay')?.remove();
  }
  activeMeetingSession = null;
}

/**
 * Overlay Panggilan Suara & Video (WebRTC + Socket.IO Signaling, tema gelap/emas)
 */
async function openMeetingRoomOverlay({ roomMeta, mode = 'video', incomingData = null, showToast }) {
  if (typeof document === 'undefined') return;
  stopActiveMeetingSession();

  const user = getCurrentUser();
  if (!user) return;

  const isVideoMode = mode === 'video';
  const partner = roomMeta?.partner || null;
  const participants = (roomMeta?.participants || []).filter(
    p => String(p.email || '').toLowerCase() !== String(user.email || '').toLowerCase()
  );
  const targetPeer = partner || participants[0] || null;

  const session = {
    mode: isVideoMode ? 'video' : 'voice',
    roomName: roomMeta?.name || 'Diskusi Tim',
    roomKind: roomMeta?.kind || 'channel',
    micMuted: false,
    camEnabled: isVideoMode,
    screenSharing: false,
    localStream: null,
    screenStream: null,
    seconds: 0,
    timerId: null,
    mediaError: '',
  };
  activeMeetingSession = session;

  const overlay = document.createElement('div');
  overlay.id = 'sf-meeting-overlay';
  overlay.className = 'sf-meeting-overlay';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', `Panggilan ${session.roomName}`);

  overlay.innerHTML = `
    <div class="sf-meeting-shell">
      <header class="sf-meeting-head">
        <div class="sf-meeting-head-left">
          <span class="sf-meeting-brand-badge">MQ</span>
          <div>
            <div class="sf-meeting-title-row">
              <strong>${escapeHtml(session.roomName)}</strong>
              <span class="sf-meeting-mode-pill" id="sf-meeting-mode-pill">
                ${isVideoMode ? '📹 Video Call' : '📞 Voice Call'}
              </span>
            </div>
            <small id="sf-call-state-text">${incomingData ? 'Menyambungkan panggilan masuk...' : 'Memanggil...'}</small>
          </div>
        </div>
        <div class="sf-meeting-head-right">
          <span class="sf-meeting-timer" id="sf-meeting-timer" aria-live="off">00:00</span>
          <span class="sf-meeting-live-chip">
            <span class="sf-meeting-live-dot" aria-hidden="true"></span>
            WebRTC
          </span>
        </div>
      </header>

      <div id="sf-meeting-status-banner" class="sf-meeting-status-banner" style="display:none;"></div>

      <div class="sf-meeting-stage" id="sf-meeting-stage">
        <!-- Screen Share Tile -->
        <div id="sf-screen-tile" class="sf-meeting-tile sf-meeting-screen-tile" style="display:none;">
          <video id="sf-screen-video" autoplay playsinline class="sf-meeting-video"></video>
          <div class="sf-tile-footer">
            <span>🖥 Layar Anda sedang dibagikan</span>
          </div>
        </div>

        <!-- Local User Tile -->
        <div class="sf-meeting-tile sf-meeting-local-tile" id="sf-local-tile">
          <video id="sf-local-video" autoplay muted playsinline class="sf-meeting-video" style="display:none;"></video>
          <div id="sf-local-avatar-fallback" class="sf-tile-avatar-stage">
            <div class="sf-tile-avatar-ring">
              <span class="sf-tile-avatar-circle ${escapeHtml(user.avatarClass || 'av-sand')}">${escapeHtml(user.avatar || 'TM')}</span>
            </div>
            <strong>${escapeHtml(user.name)} (Anda)</strong>
            <small id="sf-local-media-hint">${isVideoMode ? 'Meminta akses kamera & mikrofon...' : 'Audio aktif · Mode Telepon'}</small>
          </div>
          <div class="sf-tile-footer">
            <span>${escapeHtml(user.name)} (Anda · ${escapeHtml(user.role)})</span>
            <span id="sf-local-mic-pill" class="sf-tile-mic-pill">🎙 Aktif</span>
          </div>
        </div>

        <!-- Remote Peer Tile (Live WebRTC Video & Audio) -->
        <div class="sf-meeting-tile sf-meeting-remote-tile" id="sf-remote-tile">
          <video id="sf-remote-video" autoplay playsinline class="sf-meeting-video" style="display:none;"></video>
          <audio id="sf-remote-audio" autoplay playsinline style="display:none;"></audio>
          <div id="sf-remote-avatar-fallback" class="sf-tile-avatar-stage">
            <div class="sf-tile-avatar-ring is-speaking">
              <span class="sf-tile-avatar-circle ${escapeHtml(targetPeer?.avatarClass || 'av-lav')}">${escapeHtml(targetPeer?.initials || targetPeer?.avatar || 'TM')}</span>
            </div>
            <strong>${escapeHtml(targetPeer?.name || session.roomName)}</strong>
            <small id="sf-remote-status-label">${incomingData ? 'Menyambungkan...' : 'Memanggil...'}</small>
          </div>
          <div class="sf-tile-footer">
            <span>${escapeHtml(targetPeer?.name || session.roomName)} · ${escapeHtml(targetPeer?.role || 'Tim')}</span>
            <span id="sf-remote-conn-pill" class="sf-tile-mic-pill">⏳ Menunggu</span>
          </div>
        </div>
      </div>

      <footer class="sf-meeting-controls">
        <button type="button" id="btn-call-toggle-mic" class="sf-call-ctrl-btn" aria-pressed="false">
          <span aria-hidden="true">🎙</span>
          <span>Mute Mic</span>
        </button>
        <button type="button" id="btn-call-toggle-cam" class="sf-call-ctrl-btn ${!isVideoMode ? 'is-off' : ''}" aria-pressed="${!isVideoMode}">
          <span aria-hidden="true">📹</span>
          <span>${isVideoMode ? 'Matikan Kamera' : 'Nyalakan Kamera'}</span>
        </button>
        <button type="button" id="btn-call-share-screen" class="sf-call-ctrl-btn" aria-pressed="false">
          <span aria-hidden="true">🖥</span>
          <span>Share Screen</span>
        </button>
        <button type="button" id="btn-call-hangup" class="sf-call-hangup-btn">
          <span aria-hidden="true">📞</span>
          <span>Akhiri Panggilan</span>
        </button>
      </footer>
    </div>
  `;

  document.body.appendChild(overlay);

  const timerEl = overlay.querySelector('#sf-meeting-timer');
  const callStateTextEl = overlay.querySelector('#sf-call-state-text');
  const statusBanner = overlay.querySelector('#sf-meeting-status-banner');
  const localVideoEl = overlay.querySelector('#sf-local-video');
  const localFallbackEl = overlay.querySelector('#sf-local-avatar-fallback');
  const localHintEl = overlay.querySelector('#sf-local-media-hint');
  const localMicPill = overlay.querySelector('#sf-local-mic-pill');
  const remoteVideoEl = overlay.querySelector('#sf-remote-video');
  const remoteAudioEl = overlay.querySelector('#sf-remote-audio');
  const remoteFallbackEl = overlay.querySelector('#sf-remote-avatar-fallback');
  const remoteStatusEl = overlay.querySelector('#sf-remote-status-label');
  const remoteConnPill = overlay.querySelector('#sf-remote-conn-pill');
  const modePill = overlay.querySelector('#sf-meeting-mode-pill');
  const screenTile = overlay.querySelector('#sf-screen-tile');
  const screenVideoEl = overlay.querySelector('#sf-screen-video');
  const btnMic = overlay.querySelector('#btn-call-toggle-mic');
  const btnCam = overlay.querySelector('#btn-call-toggle-cam');
  const btnScreen = overlay.querySelector('#btn-call-share-screen');
  const btnHangup = overlay.querySelector('#btn-call-hangup');

  const showBanner = (msg) => {
    if (!statusBanner) return;
    statusBanner.textContent = msg;
    statusBanner.style.display = msg ? 'block' : 'none';
  };

  const syncLocalVideoUi = () => {
    const videoTracks = session.localStream?.getVideoTracks?.() || [];
    const hasLiveVideo = session.camEnabled && videoTracks.some(t => t.readyState === 'live' && t.enabled);
    if (localVideoEl) localVideoEl.style.display = hasLiveVideo ? 'block' : 'none';
    if (localFallbackEl) localFallbackEl.style.display = hasLiveVideo ? 'none' : 'flex';
    if (btnCam) {
      btnCam.classList.toggle('is-off', !hasLiveVideo);
      btnCam.setAttribute('aria-pressed', String(!hasLiveVideo));
      btnCam.innerHTML = `<span aria-hidden="true">📹</span><span>${hasLiveVideo ? 'Matikan Kamera' : 'Nyalakan Kamera'}</span>`;
    }
    if (modePill) modePill.textContent = hasLiveVideo ? '📹 Video Call' : '📞 Voice Call';
    if (localHintEl && !hasLiveVideo) {
      localHintEl.textContent = session.mediaError
        ? session.mediaError
        : (session.micMuted ? 'Mikrofon dimatikan · Kamera off' : 'Audio aktif · Kamera off');
    }
  };

  const syncMicUi = () => {
    if (btnMic) {
      btnMic.classList.toggle('is-off', session.micMuted);
      btnMic.setAttribute('aria-pressed', String(session.micMuted));
      btnMic.innerHTML = `<span aria-hidden="true">${session.micMuted ? '🔇' : '🎙'}</span><span>${session.micMuted ? 'Unmute Mic' : 'Mute Mic'}</span>`;
    }
    if (localMicPill) {
      localMicPill.textContent = session.micMuted ? '🔇 Muted' : '🎙 Aktif';
      localMicPill.classList.toggle('is-muted', session.micMuted);
    }
  };

  const startDurationTimer = () => {
    if (session.timerId) return;
    session.timerId = setInterval(() => {
      session.seconds += 1;
      if (timerEl) timerEl.textContent = formatCallDuration(session.seconds);
    }, 1000);
  };

  const callCallbacks = {
    onStateChange: (stateCode, label) => {
      if (callStateTextEl) callStateTextEl.textContent = label;
      if (remoteStatusEl) remoteStatusEl.textContent = label;
      if (stateCode === 'connected') {
        startDurationTimer();
        if (remoteConnPill) remoteConnPill.textContent = '🟢 Tersambung';
      } else if (stateCode === 'calling') {
        if (remoteConnPill) remoteConnPill.textContent = '📡 Memanggil...';
      } else if (stateCode === 'offline') {
        if (remoteConnPill) remoteConnPill.textContent = '⚪ Offline';
      }
    },
    onLocalStream: (stream) => {
      session.localStream = stream;
      session.mediaError = '';
      if (localVideoEl) localVideoEl.srcObject = stream;
      syncMicUi();
      syncLocalVideoUi();
    },
    onRemoteStream: (stream) => {
      const hasVideo = stream.getVideoTracks().length > 0;
      if (remoteVideoEl) {
        remoteVideoEl.srcObject = stream;
        remoteVideoEl.style.display = hasVideo ? 'block' : 'none';
      }
      if (remoteAudioEl) {
        remoteAudioEl.srcObject = stream;
      }
      if (remoteFallbackEl) {
        remoteFallbackEl.style.display = hasVideo ? 'none' : 'flex';
      }
      if (remoteStatusEl) remoteStatusEl.textContent = 'Tersambung · Audio Aktif';
      if (remoteConnPill) remoteConnPill.textContent = '🟢 Tersambung';
      startDurationTimer();
    },
    onError: (msg) => {
      session.mediaError = msg;
      showBanner(msg);
      syncLocalVideoUi();
    },
    onEnded: (reason, meta = {}) => {
      const durationText = formatCallDuration(session.seconds);
      const wasAnswered = Boolean(meta.wasAnswered || session.seconds > 0);
      const callRoomId = roomMeta?.id || '';
      stopActiveMeetingSession();

      // Hanya penelepon (outgoing) yang menulis log sistem agar tidak duplikat 2 pesan di MySQL
      if (!incomingData && callRoomId) {
        if (meta.status === 'rejected') {
          recordCallLogMessage({
            roomId: callRoomId,
            mode: session.mode,
            status: 'rejected',
            rejectedBy: meta.rejectedBy || targetPeer?.name || 'Penerima',
          });
        } else if (wasAnswered) {
          recordCallLogMessage({
            roomId: callRoomId,
            mode: session.mode,
            status: 'completed',
            durationText,
          });
        } else {
          recordCallLogMessage({
            roomId: callRoomId,
            mode: session.mode,
            status: 'missed',
            callerName: user?.name || 'Anggota Tim',
          });
        }
      }
      if (typeof showToast === 'function') showToast(reason || 'Panggilan berakhir.');
    },
  };

  if (incomingData) {
    acceptIncomingCall({ callerUser: user, incomingData, ...callCallbacks });
  } else {
    startOutgoingCall({
      callerUser: user,
      targetUserId: roomMeta?.kind === 'dm' ? (targetPeer?.id || '') : '',
      targetEmail: targetPeer?.email || '',
      targetName: targetPeer?.name || session.roomName,
      roomId: roomMeta?.id || '',
      mode: isVideoMode ? 'video' : 'voice',
      ...callCallbacks,
    });
  }

  btnMic?.addEventListener('click', () => {
    const enabled = toggleCallMic();
    session.micMuted = enabled === false;
    syncMicUi();
    syncLocalVideoUi();
  });

  btnCam?.addEventListener('click', async () => {
    const enabled = await toggleCallCamera();
    session.camEnabled = Boolean(enabled);
    syncLocalVideoUi();
  });

  const stopScreenShare = () => {
    stopMediaStream(session.screenStream);
    session.screenStream = null;
    session.screenSharing = false;
    if (screenVideoEl) screenVideoEl.srcObject = null;
    if (screenTile) screenTile.style.display = 'none';
    if (btnScreen) {
      btnScreen.classList.remove('is-active');
      btnScreen.setAttribute('aria-pressed', 'false');
      btnScreen.innerHTML = '<span aria-hidden="true">🖥</span><span>Share Screen</span>';
    }
  };

  btnScreen?.addEventListener('click', async () => {
    if (session.screenSharing) {
      stopScreenShare();
      return;
    }
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getDisplayMedia) {
      showBanner('Browser ini belum mendukung fitur Share Screen (getDisplayMedia).');
      return;
    }
    try {
      const displayStream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
      session.screenStream = displayStream;
      session.screenSharing = true;
      if (screenVideoEl) screenVideoEl.srcObject = displayStream;
      if (screenTile) screenTile.style.display = 'flex';
      if (btnScreen) {
        btnScreen.classList.add('is-active');
        btnScreen.setAttribute('aria-pressed', 'true');
        btnScreen.innerHTML = '<span aria-hidden="true">🛑</span><span>Stop Share</span>';
      }
      displayStream.getVideoTracks()[0]?.addEventListener('ended', () => {
        stopScreenShare();
      });
    } catch {
      if (typeof showToast === 'function') {
        showToast('Share Screen dibatalkan.');
      }
    }
  });

  btnHangup?.addEventListener('click', () => {
    const durationText = formatCallDuration(session.seconds);
    const roomLabel = session.roomName;
    const callRoomId = roomMeta?.id || '';
    const wasAnswered = Boolean(session.seconds > 0 || incomingData);
    stopActiveMeetingSession();

    if (callRoomId) {
      if (wasAnswered) {
        recordCallLogMessage({
          roomId: callRoomId,
          mode: session.mode,
          status: 'completed',
          durationText,
        });
      } else if (!incomingData) {
        recordCallLogMessage({
          roomId: callRoomId,
          mode: session.mode,
          status: 'missed',
          callerName: user?.name || 'Anggota Tim',
        });
      }
    }
    if (typeof showToast === 'function') {
      showToast(`Panggilan di ${roomLabel} diakhiri (${durationText}).`);
    }
  });
}

/**
 * Modal Buat Grup Diskusi Baru (+ Buat Grup)
 */
function openCreateGroupModal(onCreated, showToast) {
  const modalContainer = document.querySelector('#modal-container');
  const user = getCurrentUser();
  if (!modalContainer || !user) return;

  const myEmail = String(user.email || '').trim().toLowerCase();
  const contacts = getAllChatContacts().filter(c => c.email !== myEmail);

  modalContainer.innerHTML = `
    <div class="modal-backdrop" id="chat-new-group-backdrop" role="dialog" aria-modal="true" aria-labelledby="chat-new-group-title">
      <div class="panel modal-card" style="width:min(520px, 100%);">
        <button type="button" class="modal-close-btn" id="close-new-group-modal" aria-label="Tutup modal">✕</button>
        <span class="eyebrow">DISKUSI TIM · GRUP BARU</span>
        <h2 id="chat-new-group-title" style="font-size:19px;margin:6px 0 4px;">Buat Grup Diskusi Baru</h2>
        <p style="font-size:12px;color:var(--color-ink-secondary);margin-bottom:14px;">
          Beri nama grup dan centang anggota tim yang akan bergabung ke ruang kolaborasi ini.
        </p>

        <form id="chat-create-group-form" novalidate class="wf-form-stack">
          <div>
            <label class="form-label" for="cg-name">Nama Grup *</label>
            <input id="cg-name" class="form-control" type="text" placeholder="Contoh: Tim Dokumentasi Event" maxlength="60" required />
          </div>

          <div>
            <label class="form-label" for="cg-desc">Topik / Deskripsi Singkat (Opsional)</label>
            <input id="cg-desc" class="form-control" type="text" placeholder="Contoh: Koordinasi foto, video mentah, & audio kajian akbar" maxlength="120" />
          </div>

          <div>
            <span class="form-label">Pilih Anggota Grup * (Anda otomatis tergabung)</span>
            <div class="chat-group-checklist">
              ${contacts.map(c => `
                <label class="chat-group-check-item">
                  <input type="checkbox" name="cg-member" value="${escapeHtml(c.email)}" />
                  <span class="chat-roster-av ${escapeHtml(c.avatarClass)}" aria-hidden="true">${escapeHtml(c.initials)}</span>
                  <div class="chat-group-check-info">
                    <strong>${escapeHtml(c.name)}</strong>
                    <small>${escapeHtml(c.role)}</small>
                  </div>
                </label>
              `).join('')}
            </div>
          </div>

          <div id="cg-error" class="form-error" role="alert" style="display:none;"></div>

          <div class="modal-footer wf-footer-between" style="margin-top:8px;">
            <button type="button" id="cancel-new-group-modal" class="btn-secondary">Batal</button>
            <button type="submit" class="btn-primary">＋ Buat Grup Sekarang</button>
          </div>
        </form>
      </div>
    </div>
  `;

  const close = () => { modalContainer.innerHTML = ''; };
  document.querySelector('#close-new-group-modal')?.addEventListener('click', close);
  document.querySelector('#cancel-new-group-modal')?.addEventListener('click', close);
  document.querySelector('#chat-new-group-backdrop')?.addEventListener('click', (e) => {
    if (e.target.id === 'chat-new-group-backdrop') close();
  });

  document.querySelector('#chat-create-group-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const nameEl = document.querySelector('#cg-name');
    const descEl = document.querySelector('#cg-desc');
    const errEl = document.querySelector('#cg-error');
    const checkedEmails = [...document.querySelectorAll('input[name="cg-member"]:checked')].map(el => el.value);

    const res = createChatGroup({
      name: nameEl?.value || '',
      description: descEl?.value || '',
      memberEmails: checkedEmails,
    });

    if (!res.ok) {
      if (errEl) {
        errEl.textContent = res.error;
        errEl.style.display = 'block';
      }
      return;
    }

    close();
    chatUiState.activeChannelId = res.group.id;
    chatUiState.floatingTab = 'group';
    syncChatCreateGroup({
      name: res.group.name,
      description: res.group.description,
      memberEmails: res.group.memberEmails,
      groupRecord: res.group,
    }).then((apiRes) => {
      if (apiRes.ok && apiRes.synced) {
        chatUiState.activeChannelId = res.group.id;
        if (typeof onCreated === 'function') onCreated(res.group);
      } else if (!apiRes.ok && !apiRes.isNetworkError && typeof showToast === 'function') {
        showToast(`Grup dibuat lokal, tetapi gagal sinkron ke server: ${apiRes.error}`);
      }
    });
    if (typeof showToast === 'function') {
      showToast(`Grup "${res.group.name}" berhasil dibuat (${res.group.memberEmails.length} anggota)!`);
    }
    if (typeof onCreated === 'function') onCreated(res.group);
  });
}

function renderMessageListMarkup(channelId, compact = false) {
  const user = getCurrentUser();
  const activeEmail = String(user?.email || '').trim().toLowerCase();
  const messages = getChatMessagesByChannel(channelId);
  const room = getChatRoomMeta(channelId, activeEmail);

  if (messages.length === 0) {
    return `
      <div class="chat-empty-state">
        <strong>Belum ada pesan di ${escapeHtml(room.name)}</strong>
        <p>Mulai percakapan sebagai ${escapeHtml(user?.name || 'Anggota Tim')} (${escapeHtml(user?.role || '')}).</p>
      </div>
    `;
  }

  return messages.map(msg => {
    const isOwn = String(msg.senderEmail || '').trim().toLowerCase() === activeEmail;

    // Render pesan log panggilan (Selesai / Tak Terjawab / Ditolak) sebagai system pill rapi
    if (isCallLogText(msg.text)) {
      const isMissed = /tak terjawab/i.test(msg.text);
      const isRejected = /ditolak/i.test(msg.text);
      const pillTone = isMissed ? 'is-missed' : isRejected ? 'is-rejected' : 'is-completed';
      const displayText = isMissed && isOwn
        ? `${/^📹/.test(msg.text) ? '📹' : '📞'} Panggilan tidak terjawab`
        : msg.text;
      return `
        <div class="chat-call-log-row" data-msg-id="${escapeHtml(msg.id)}">
          <div class="chat-call-log-pill ${pillTone}">
            <span>${escapeHtml(displayText)}</span>
            <time class="chat-call-log-time">${escapeHtml(msg.timestamp || '')}</time>
          </div>
        </div>
      `;
    }

    const roleCls = getRoleBadgeClass(msg.senderRole);
    const avCls = msg.senderAvatarClass || 'av-sand';

    return `
      <article class="chat-msg-row ${isOwn ? 'is-own' : 'is-other'} ${compact ? 'is-compact' : ''}" data-msg-id="${escapeHtml(msg.id)}">
        <div class="chat-avatar ${escapeHtml(avCls)}" aria-hidden="true">${escapeHtml(msg.senderInitials || 'TM')}</div>
        <div class="chat-bubble-wrap">
          <div class="chat-msg-meta">
            <strong class="chat-sender-name">${escapeHtml(msg.senderName)}${isOwn ? ' (Anda)' : ''}</strong>
            <span class="chat-role-badge ${roleCls}">${escapeHtml(msg.senderRole)}</span>
            <time class="chat-msg-time">${escapeHtml(msg.timestamp || '')}</time>
          </div>
          <div class="chat-bubble">
            <p>${escapeHtml(msg.text)}</p>
          </div>
        </div>
      </article>
    `;
  }).join('');
}

export function syncChatUnreadBadges() {
  if (typeof document === 'undefined') return;
  const user = getCurrentUser();
  if (!user) return;

  const totalUnread = getUnreadChatCount(user.email);

  // Perbarui badge pada menu Sidebar "Diskusi Tim"
  const sidebarBtn = document.querySelector('#sidebar [data-route="Diskusi Tim"]');
  if (sidebarBtn) {
    const existingBadge = sidebarBtn.querySelector('.nav-badge');
    const existingDot = sidebarBtn.querySelector('.nav-dot-badge');
    const tooltipEl = sidebarBtn.querySelector('.sidebar-tooltip');
    const iconWrap = sidebarBtn.querySelector('.nav-icon-wrap');

    if (totalUnread > 0) {
      if (existingBadge) {
        existingBadge.textContent = String(totalUnread);
      } else {
        const badgeSpan = document.createElement('span');
        badgeSpan.className = 'nav-badge';
        badgeSpan.setAttribute('aria-label', `${totalUnread} pesan belum dibaca`);
        badgeSpan.textContent = String(totalUnread);
        if (tooltipEl) {
          sidebarBtn.insertBefore(badgeSpan, tooltipEl);
        } else {
          sidebarBtn.appendChild(badgeSpan);
        }
      }
      if (!existingDot && iconWrap) {
        const dotSpan = document.createElement('span');
        dotSpan.className = 'nav-dot-badge';
        dotSpan.setAttribute('aria-label', `${totalUnread} pesan belum dibaca`);
        iconWrap.appendChild(dotSpan);
      }
      sidebarBtn.title = `Diskusi Tim (${totalUnread})`;
      if (tooltipEl) tooltipEl.textContent = `Diskusi Tim (${totalUnread})`;
    } else {
      existingBadge?.remove();
      existingDot?.remove();
      sidebarBtn.title = 'Diskusi Tim';
      if (tooltipEl) tooltipEl.textContent = 'Diskusi Tim';
    }
  }

  // Perbarui badge pada tombol Floating Chat Bubble
  const floatBadge = document.querySelector('#floating-chat-badge');
  if (floatBadge) {
    if (totalUnread > 0) {
      floatBadge.textContent = totalUnread > 99 ? '99+' : String(totalUnread);
      floatBadge.style.display = 'inline-flex';
    } else {
      floatBadge.textContent = '';
      floatBadge.style.display = 'none';
    }
  }

  // Perbarui badge per ruang chat (channel / grup / DM)
  document.querySelectorAll('[data-chat-ch-badge]').forEach(el => {
    const chId = el.getAttribute('data-chat-ch-badge');
    const count = getUnreadChatCount(user.email, chId);
    if (count > 0) {
      el.textContent = String(count);
      el.style.display = 'inline-flex';
    } else {
      el.textContent = '';
      el.style.display = 'none';
    }
  });
}

/**
 * Halaman Penuh: Diskusi Tim (3 Bagian Kiri: Channel Utama, Grup Diskusi + Buat Grup, DM 1-on-1 + Call Buttons)
 */
export function renderChatPage() {
  const user = getCurrentUser();
  const activeEmail = String(user?.email || '').trim().toLowerCase();
  const activeRoom = getActiveRoomMeta();
  const roomMessages = getChatMessagesByChannel(activeRoom.id);
  const activeRoleCls = getRoleBadgeClass(user?.role);
  const visibleGroups = getVisibleChatGroups(activeEmail);
  const dmContacts = getAllChatContacts().filter(c => c.email !== activeEmail);

  const roomBadgeLabel = activeRoom.kind === 'dm'
    ? '💬 Pesan Pribadi (1-on-1)'
    : activeRoom.kind === 'group'
      ? `👥 Grup · ${activeRoom.title}`
      : 'Channel Tim';

  return `
    <div class="chat-page-root">
      <div class="page-header">
        <div>
          <span class="page-eyebrow">WORKSPACE / DISKUSI TIM</span>
          <h1 class="page-title">Diskusi Tim</h1>
        </div>
        <div class="chat-header-meta-pill">
          <span class="chat-live-dot" aria-hidden="true"></span>
          <span>${escapeHtml(user?.name || 'Pengguna')} · ${escapeHtml(user?.role || '')}</span>
        </div>
      </div>

      <section class="chat-workspace-grid" aria-label="Ruang Diskusi Tim">
        <!-- LEFT PANEL: 3 Bagian (1. Channel Utama, 2. Grup Diskusi + Buat Grup, 3. Pesan Pribadi / DM 1-on-1) -->
        <aside class="chat-channel-panel" aria-label="Daftar channel, grup, dan pesan pribadi">
          <!-- 1. CHANNEL UTAMA -->
          <div class="chat-section-block">
            <div class="chat-panel-head">
              <span class="chat-panel-kicker">CHANNEL UTAMA</span>
              <span class="chat-channel-count">${chatChannels.length}</span>
            </div>
            <div class="chat-channel-list" role="tablist" aria-label="Channel utama">
              ${chatChannels.map(ch => {
                const isSelected = ch.id === activeRoom.id;
                const unread = getUnreadChatCount(user?.email, ch.id);
                const totalInCh = getChatMessagesByChannel(ch.id).length;
                return `
                  <button
                    type="button"
                    role="tab"
                    class="chat-channel-btn ${isSelected ? 'active' : ''}"
                    data-chat-channel="${escapeHtml(ch.id)}"
                    aria-selected="${isSelected ? 'true' : 'false'}"
                  >
                    <div class="chat-channel-row-top">
                      <span class="chat-channel-name">${escapeHtml(ch.name)}</span>
                      <span
                        class="chat-unread-pill"
                        data-chat-ch-badge="${escapeHtml(ch.id)}"
                        style="display:${unread > 0 ? 'inline-flex' : 'none'};"
                      >${unread > 0 ? unread : ''}</span>
                    </div>
                    <span class="chat-channel-desc">${escapeHtml(ch.title)} · ${totalInCh} pesan</span>
                  </button>
                `;
              }).join('')}
            </div>
          </div>

          <!-- 2. GRUP DISKUSI (+ Buat Grup) -->
          <div class="chat-section-block">
            <div class="chat-panel-head">
              <span class="chat-panel-kicker">GRUP DISKUSI</span>
              <button type="button" id="btn-chat-new-group" class="chat-new-group-btn">
                ＋ Buat Grup
              </button>
            </div>
            <div class="chat-channel-list" role="tablist" aria-label="Grup diskusi kustom">
              ${visibleGroups.length > 0 ? visibleGroups.map(grp => {
                const isSelected = grp.id === activeRoom.id;
                const unread = getUnreadChatCount(user?.email, grp.id);
                const totalInGrp = getChatMessagesByChannel(grp.id).length;
                return `
                  <button
                    type="button"
                    role="tab"
                    class="chat-channel-btn ${isSelected ? 'active' : ''}"
                    data-chat-channel="${escapeHtml(grp.id)}"
                    aria-selected="${isSelected ? 'true' : 'false'}"
                  >
                    <div class="chat-channel-row-top">
                      <span class="chat-channel-name">👥 ${escapeHtml(grp.name)}</span>
                      <span
                        class="chat-unread-pill"
                        data-chat-ch-badge="${escapeHtml(grp.id)}"
                        style="display:${unread > 0 ? 'inline-flex' : 'none'};"
                      >${unread > 0 ? unread : ''}</span>
                    </div>
                    <span class="chat-channel-desc">${grp.memberEmails.length} anggota · ${totalInGrp} pesan</span>
                  </button>
                `;
              }).join('') : `<div class="chat-empty-mini">Belum ada grup. Klik "+ Buat Grup".</div>`}
            </div>
          </div>

          <!-- 3. PESAN PRIBADI / DIRECT MESSAGE (1-ON-1) -->
          <div class="chat-section-block">
            <div class="chat-panel-head">
              <span class="chat-panel-kicker">PESAN PRIBADI (DM)</span>
              <span class="chat-channel-count">${dmContacts.length}</span>
            </div>
            <div class="chat-dm-list" role="tablist" aria-label="Pesan pribadi 1 lawan 1">
              ${dmContacts.map(contact => {
                const dmId = getDmChannelId(activeEmail, contact.email);
                const isSelected = dmId === activeRoom.id;
                const unread = getUnreadChatCount(user?.email, dmId);
                return `
                  <button
                    type="button"
                    role="tab"
                    class="chat-dm-btn ${isSelected ? 'active' : ''}"
                    data-chat-channel="${escapeHtml(dmId)}"
                    aria-selected="${isSelected ? 'true' : 'false'}"
                  >
                    <span class="chat-roster-av ${escapeHtml(contact.avatarClass)}" aria-hidden="true">${escapeHtml(contact.initials)}</span>
                    <div class="chat-roster-info">
                      <strong>${escapeHtml(contact.name)}</strong>
                      <small>${escapeHtml(contact.role)}</small>
                    </div>
                    <span
                      class="chat-unread-pill"
                      data-chat-ch-badge="${escapeHtml(dmId)}"
                      style="display:${unread > 0 ? 'inline-flex' : 'none'};"
                    >${unread > 0 ? unread : ''}</span>
                    <span class="chat-online-dot" title="Aktif"></span>
                  </button>
                `;
              }).join('')}
            </div>
          </div>
        </aside>

        <!-- RIGHT PANEL: Area Percakapan Aktif + Tombol Telepon & Video Call -->
        <div class="chat-thread-panel">
          <header class="chat-thread-header">
            <div class="chat-thread-title-wrap">
              <div class="chat-thread-title-row">
                <h2 id="chat-page-ch-name">${escapeHtml(activeRoom.name)}</h2>
                <span class="chat-msg-count-pill" id="chat-page-room-kind">${escapeHtml(roomBadgeLabel)}</span>
                <span class="chat-msg-count-pill" id="chat-page-ch-count">${roomMessages.length} pesan</span>
              </div>
              <p id="chat-page-ch-desc">${escapeHtml(activeRoom.description)}</p>
            </div>

            <div class="chat-header-call-actions">
              <button
                type="button"
                class="chat-call-btn"
                data-start-call="voice"
                title="Mulai Telepon (Voice Call) di ${escapeHtml(activeRoom.name)}"
                aria-label="Mulai Telepon Voice Call"
              >
                <span aria-hidden="true">📞</span>
                <span class="chat-call-btn-label">Telepon</span>
              </button>
              <button
                type="button"
                class="chat-call-btn is-video"
                data-start-call="video"
                title="Mulai Video Call di ${escapeHtml(activeRoom.name)}"
                aria-label="Mulai Video Call"
              >
                <span aria-hidden="true">📹</span>
                <span class="chat-call-btn-label">Video Call</span>
              </button>
            </div>
          </header>

          <div
            id="chat-page-messages"
            class="chat-messages-feed"
            role="log"
            aria-live="polite"
            aria-label="Riwayat pesan ${escapeHtml(activeRoom.name)}"
          >
            ${renderMessageListMarkup(activeRoom.id, false)}
          </div>

          <form id="chat-page-form" class="chat-composer" autocomplete="off">
            <input
              id="chat-page-input"
              type="text"
              class="chat-composer-input"
              placeholder="Tulis pesan sebagai ${escapeHtml(user?.name || 'Anggota')} (${escapeHtml(user?.role || '')}) di ${escapeHtml(activeRoom.name)}..."
              aria-label="Tulis pesan diskusi tim"
              maxlength="600"
            />
            <button type="submit" id="chat-page-send" class="chat-send-btn">
              <span>Kirim</span>
              <span aria-hidden="true">↗</span>
            </button>
          </form>
        </div>
      </section>
    </div>
  `;
}

export function attachChatPageEvents(rerenderApp, showToast) {
  const user = getCurrentUser();
  const feedEl = document.querySelector('#chat-page-messages');
  const formEl = document.querySelector('#chat-page-form');
  const inputEl = document.querySelector('#chat-page-input');
  const chNameEl = document.querySelector('#chat-page-ch-name');
  const chKindEl = document.querySelector('#chat-page-room-kind');
  const chDescEl = document.querySelector('#chat-page-ch-desc');
  const chCountEl = document.querySelector('#chat-page-ch-count');

  const activeRoom = getActiveRoomMeta();
  if (user) {
    markChannelAsRead(activeRoom.id, user.email);
    syncChatUnreadBadges();
  }
  scrollFeedToBottom(feedEl);

  const refreshChannelView = ({ preserveScroll = false } = {}) => {
    const room = getActiveRoomMeta();
    const curUser = getCurrentUser();
    if (curUser) {
      markChannelAsRead(room.id, curUser.email);
      syncChatMarkRead(room.id).catch(() => {});
    }

    const kindLabel = room.kind === 'dm'
      ? '💬 Pesan Pribadi (1-on-1)'
      : room.kind === 'group'
        ? `👥 Grup · ${room.title}`
        : 'Channel Tim';

    if (chNameEl) chNameEl.textContent = room.name;
    if (chKindEl) chKindEl.textContent = kindLabel;
    if (chDescEl) chDescEl.textContent = room.description;
    if (chCountEl) {
      chCountEl.textContent = `${getChatMessagesByChannel(room.id).length} pesan`;
    }
    if (feedEl) {
      const wasNearBottom = (feedEl.scrollHeight - feedEl.scrollTop - feedEl.clientHeight) < 80;
      feedEl.innerHTML = renderMessageListMarkup(room.id, false);
      feedEl.setAttribute('aria-label', `Riwayat pesan ${room.name}`);
      if (!preserveScroll || wasNearBottom) {
        scrollFeedToBottom(feedEl);
      }
    }
    if (inputEl && curUser) {
      inputEl.placeholder = `Tulis pesan sebagai ${curUser.name} (${curUser.role}) di ${room.name}...`;
    }

    document.querySelectorAll('[data-chat-channel]').forEach(btn => {
      const chId = btn.dataset.chatChannel;
      const isSel = chId === room.id;
      btn.classList.toggle('active', isSel);
      btn.setAttribute('aria-selected', String(isSel));
    });

    syncChatUnreadBadges();
  };

  // Tarik pesan terbaru dari backend segera saat halaman Diskusi Tim dibuka + auto-polling tiap 3.5 detik
  if (isBackendSessionActive()) {
    syncChatFromBackend().then((res) => {
      if (res?.ok && document.querySelector('#chat-page-messages')) {
        refreshChannelView({ preserveScroll: false });
      }
    });

    startChatLivePolling(
      () => Boolean(document.querySelector('#chat-page-messages')),
      ({ changed }) => {
        if (changed) {
          refreshChannelView({ preserveScroll: true });
        } else {
          syncChatUnreadBadges();
        }
      }
    );
  }

  document.querySelectorAll('[data-chat-channel]').forEach(btn => {
    btn.addEventListener('click', () => {
      const nextId = btn.dataset.chatChannel;
      if (!nextId) return;
      chatUiState.activeChannelId = nextId;
      refreshChannelView();
      inputEl?.focus();
      if (isBackendSessionActive()) {
        syncChatFromBackend().then((res) => {
          if (res?.ok && chatUiState.activeChannelId === nextId && document.querySelector('#chat-page-messages')) {
            refreshChannelView({ preserveScroll: true });
          }
        });
      }
    });
  });

  document.querySelector('#btn-chat-new-group')?.addEventListener('click', () => {
    openCreateGroupModal(() => {
      if (typeof rerenderApp === 'function') rerenderApp();
    }, showToast);
  });

  // Tombol Telepon (Voice Call) & Video Call
  document.querySelectorAll('[data-start-call]').forEach(btn => {
    btn.addEventListener('click', () => {
      const mode = btn.dataset.startCall === 'voice' ? 'voice' : 'video';
      openMeetingRoomOverlay({
        roomMeta: getActiveRoomMeta(),
        mode,
        showToast,
      });
    });
  });

  formEl?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const text = inputEl?.value?.trim() || '';
    if (!text) return;

    const targetRoomId = chatUiState.activeChannelId;
    const sent = sendChatMessage({
      channelId: targetRoomId,
      text,
    });

    if (sent) {
      if (inputEl) inputEl.value = '';
      refreshChannelView();
      inputEl?.focus();

      const apiRes = await syncChatSendMessage(targetRoomId, text);
      if (!apiRes.ok && !apiRes.isNetworkError && typeof showToast === 'function') {
        showToast(`Pesan gagal terkirim ke server: ${apiRes.error}`);
      } else if (apiRes.ok && apiRes.synced) {
        if (apiRes.data?.message_id) sent.id = apiRes.data.message_id;
        if (apiRes.data?.sent_time_label) sent.timestamp = apiRes.data.sent_time_label;
      }
    } else if (typeof showToast === 'function') {
      showToast('Gagal mengirim pesan: pastikan sesi pengguna aktif.');
    }
  });
}

function renderFloatingRoomTabs(user) {
  const activeEmail = String(user?.email || '').trim().toLowerCase();
  const activeRoom = getActiveRoomMeta();

  if (chatUiState.floatingTab === 'group') {
    const groups = getVisibleChatGroups(activeEmail);
    return `
      ${groups.map(grp => {
        const isSel = grp.id === activeRoom.id;
        const unread = getUnreadChatCount(user.email, grp.id);
        return `
          <button
            type="button"
            role="tab"
            class="floating-chat-tab ${isSel ? 'active' : ''}"
            data-float-channel="${escapeHtml(grp.id)}"
            aria-selected="${isSel ? 'true' : 'false'}"
          >
            <span>👥 ${escapeHtml(grp.name)}</span>
            <span class="chat-unread-pill is-mini" data-chat-ch-badge="${escapeHtml(grp.id)}" style="display:${unread > 0 ? 'inline-flex' : 'none'};">${unread > 0 ? unread : ''}</span>
          </button>
        `;
      }).join('')}
      <button type="button" id="btn-float-new-group" class="floating-chat-tab is-add-grp">＋ Grup</button>
    `;
  }

  if (chatUiState.floatingTab === 'dm') {
    const contacts = getAllChatContacts().filter(c => c.email !== activeEmail);
    return contacts.map(c => {
      const dmId = getDmChannelId(activeEmail, c.email);
      const isSel = dmId === activeRoom.id;
      const unread = getUnreadChatCount(user.email, dmId);
      return `
        <button
          type="button"
          role="tab"
          class="floating-chat-tab ${isSel ? 'active' : ''}"
          data-float-channel="${escapeHtml(dmId)}"
          aria-selected="${isSel ? 'true' : 'false'}"
        >
          <span>${escapeHtml(c.name.split(' ')[0])}</span>
          <span class="chat-unread-pill is-mini" data-chat-ch-badge="${escapeHtml(dmId)}" style="display:${unread > 0 ? 'inline-flex' : 'none'};">${unread > 0 ? unread : ''}</span>
        </button>
      `;
    }).join('');
  }

  return chatChannels.map(ch => {
    const isSel = ch.id === activeRoom.id;
    const unread = getUnreadChatCount(user.email, ch.id);
    return `
      <button
        type="button"
        role="tab"
        class="floating-chat-tab ${isSel ? 'active' : ''}"
        data-float-channel="${escapeHtml(ch.id)}"
        aria-selected="${isSel ? 'true' : 'false'}"
      >
        <span>${escapeHtml(ch.name)}</span>
        <span class="chat-unread-pill is-mini" data-chat-ch-badge="${escapeHtml(ch.id)}" style="display:${unread > 0 ? 'inline-flex' : 'none'};">${unread > 0 ? unread : ''}</span>
      </button>
    `;
  }).join('');
}

/**
 * Floating Chat Bubble & Mini-Chat Popover (Pojok Kanan Bawah, z-index: 45)
 * Dilengkapi 3 bagian switcher (Channel / Grup / DM) + Tombol Telepon & Video Call
 */
export function renderFloatingChatWidget(currentRoute) {
  const user = getCurrentUser();
  if (!user || currentRoute === 'Diskusi Tim') return '';

  const activeRoom = getActiveRoomMeta();
  const totalUnread = getUnreadChatCount(user.email);
  const isOpen = chatUiState.floatingOpen;
  const roleCls = getRoleBadgeClass(user.role);

  return `
    <div class="floating-chat-root ${isOpen ? 'is-open' : ''}" id="floating-chat-root">
      <!-- Mini-Chat Glass Popover -->
      <section
        id="floating-chat-panel"
        class="floating-chat-panel"
        aria-label="Jendela mini-chat diskusi tim"
        aria-hidden="${isOpen ? 'false' : 'true'}"
      >
        <header class="floating-chat-head">
          <div class="floating-chat-title">
            <div class="floating-chat-title-row">
              <strong>Diskusi Tim</strong>
              <span class="chat-role-badge ${roleCls}">${escapeHtml(user.role)}</span>
            </div>
            <small>Ruang: ${escapeHtml(activeRoom.name)}</small>
          </div>
          <div class="floating-chat-head-actions">
            <button
              type="button"
              class="floating-chat-icon-btn"
              data-float-call="voice"
              title="Mulai Telepon (Voice Call)"
              aria-label="Mulai Telepon"
            >
              📞
            </button>
            <button
              type="button"
              class="floating-chat-icon-btn"
              data-float-call="video"
              title="Mulai Video Call"
              aria-label="Mulai Video Call"
            >
              📹
            </button>
            <button
              type="button"
              id="btn-floating-chat-expand"
              class="floating-chat-icon-btn"
              title="Buka halaman penuh Diskusi Tim"
              aria-label="Buka halaman penuh Diskusi Tim"
            >
              ⤢
            </button>
            <button
              type="button"
              id="btn-floating-chat-close"
              class="floating-chat-icon-btn"
              title="Tutup jendela chat"
              aria-label="Tutup jendela chat"
            >
              ×
            </button>
          </div>
        </header>

        <!-- 3-Bagian Switcher: Channel | Grup | Pesan Pribadi (DM) -->
        <div class="floating-chat-cat-tabs" role="tablist" aria-label="Kategori ruang diskusi">
          <button type="button" class="floating-chat-cat-btn ${chatUiState.floatingTab === 'channel' ? 'active' : ''}" data-float-cat="channel">Channel</button>
          <button type="button" class="floating-chat-cat-btn ${chatUiState.floatingTab === 'group' ? 'active' : ''}" data-float-cat="group">Grup</button>
          <button type="button" class="floating-chat-cat-btn ${chatUiState.floatingTab === 'dm' ? 'active' : ''}" data-float-cat="dm">Pribadi (DM)</button>
        </div>

        <div class="floating-chat-tabs" id="floating-chat-room-tabs" role="tablist" aria-label="Pilih ruang mini-chat">
          ${renderFloatingRoomTabs(user)}
        </div>

        <div
          id="floating-chat-messages"
          class="chat-messages-feed is-compact"
          role="log"
          aria-live="polite"
        >
          ${renderMessageListMarkup(activeRoom.id, true)}
        </div>

        <form id="floating-chat-form" class="chat-composer is-compact" autocomplete="off">
          <input
            id="floating-chat-input"
            type="text"
            class="chat-composer-input"
            placeholder="Balas di ${escapeHtml(activeRoom.name)}..."
            aria-label="Tulis pesan cepat"
            maxlength="600"
          />
          <button type="submit" id="floating-chat-send" class="chat-send-btn is-compact" aria-label="Kirim pesan">
            ↗
          </button>
        </form>
      </section>

      <!-- Floating Glass Pill Trigger Button (Pojok Kanan Bawah) -->
      <button
        type="button"
        id="btn-floating-chat"
        class="floating-chat-trigger"
        aria-expanded="${isOpen ? 'true' : 'false'}"
        aria-controls="floating-chat-panel"
        aria-label="Buka atau tutup mini-chat Diskusi Tim"
      >
        <span class="floating-chat-trigger-icon" aria-hidden="true">💬</span>
        <span class="floating-chat-trigger-label">Diskusi Tim</span>
        <span
          id="floating-chat-badge"
          class="floating-chat-badge"
          style="display:${totalUnread > 0 ? 'inline-flex' : 'none'};"
        >${totalUnread > 0 ? (totalUnread > 99 ? '99+' : totalUnread) : ''}</span>
      </button>
    </div>
  `;
}

export function attachFloatingChatEvents(navigateTo, showToast) {
  const rootEl = document.querySelector('#floating-chat-root');
  if (!rootEl) return;

  const triggerBtn = document.querySelector('#btn-floating-chat');
  const closeBtn = document.querySelector('#btn-floating-chat-close');
  const expandBtn = document.querySelector('#btn-floating-chat-expand');
  const panelEl = document.querySelector('#floating-chat-panel');
  const roomTabsWrap = document.querySelector('#floating-chat-room-tabs');
  const feedEl = document.querySelector('#floating-chat-messages');
  const formEl = document.querySelector('#floating-chat-form');
  const inputEl = document.querySelector('#floating-chat-input');
  const subLabel = rootEl.querySelector('.floating-chat-title small');

  const bindRoomTabClicks = () => {
    rootEl.querySelectorAll('.floating-chat-tab[data-float-channel]').forEach(tab => {
      tab.addEventListener('click', () => {
        const chId = tab.dataset.floatChannel;
        if (!chId) return;
        chatUiState.activeChannelId = chId;
        refreshMiniFeed();
        inputEl?.focus();
      });
    });

    rootEl.querySelector('#btn-float-new-group')?.addEventListener('click', () => {
      openCreateGroupModal(() => {
        chatUiState.floatingTab = 'group';
        refreshMiniFeed();
      }, showToast);
    });
  };

  const refreshMiniFeed = () => {
    const room = getActiveRoomMeta();
    const curUser = getCurrentUser();
    if (chatUiState.floatingOpen && curUser) {
      markChannelAsRead(room.id, curUser.email);
    }

    if (subLabel) {
      subLabel.textContent = `Ruang: ${room.name}`;
    }
    if (inputEl) {
      inputEl.placeholder = `Balas di ${room.name}...`;
    }
    if (roomTabsWrap && curUser) {
      roomTabsWrap.innerHTML = renderFloatingRoomTabs(curUser);
      bindRoomTabClicks();
    }
    if (feedEl) {
      feedEl.innerHTML = renderMessageListMarkup(room.id, true);
      scrollFeedToBottom(feedEl);
    }
    rootEl.querySelectorAll('[data-float-cat]').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.floatCat === chatUiState.floatingTab);
    });

    syncChatUnreadBadges();
  };

  const setOpenState = (nextOpen) => {
    chatUiState.floatingOpen = Boolean(nextOpen);
    rootEl.classList.toggle('is-open', chatUiState.floatingOpen);
    triggerBtn?.setAttribute('aria-expanded', String(chatUiState.floatingOpen));
    panelEl?.setAttribute('aria-hidden', String(!chatUiState.floatingOpen));

    if (chatUiState.floatingOpen) {
      refreshMiniFeed();
      if (isBackendSessionActive()) {
        syncChatFromBackend().then((res) => {
          if (res?.ok && chatUiState.floatingOpen) refreshMiniFeed();
        });
        startChatLivePolling(
          () => Boolean(chatUiState.floatingOpen && document.querySelector('#floating-chat-root.is-open')),
          ({ changed }) => {
            if (changed) {
              refreshMiniFeed();
            } else {
              syncChatUnreadBadges();
            }
          }
        );
      }
      setTimeout(() => inputEl?.focus(), 60);
    } else {
      stopChatLivePolling();
    }
  };

  bindRoomTabClicks();

  if (chatUiState.floatingOpen) {
    refreshMiniFeed();
    if (isBackendSessionActive()) {
      startChatLivePolling(
        () => Boolean(chatUiState.floatingOpen && document.querySelector('#floating-chat-root.is-open')),
        ({ changed }) => {
          if (changed) refreshMiniFeed();
          else syncChatUnreadBadges();
        }
      );
    }
  }

  triggerBtn?.addEventListener('click', () => {
    setOpenState(!chatUiState.floatingOpen);
  });

  closeBtn?.addEventListener('click', () => {
    setOpenState(false);
  });

  expandBtn?.addEventListener('click', () => {
    chatUiState.floatingOpen = false;
    if (typeof navigateTo === 'function') {
      navigateTo('Diskusi Tim');
    }
  });

  rootEl.querySelectorAll('[data-float-cat]').forEach(btn => {
    btn.addEventListener('click', () => {
      chatUiState.floatingTab = btn.dataset.floatCat || 'channel';
      refreshMiniFeed();
    });
  });

  rootEl.querySelectorAll('[data-float-call]').forEach(btn => {
    btn.addEventListener('click', () => {
      const mode = btn.dataset.floatCall === 'voice' ? 'voice' : 'video';
      openMeetingRoomOverlay({
        roomMeta: getActiveRoomMeta(),
        mode,
        showToast,
      });
    });
  });

  formEl?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const text = inputEl?.value?.trim() || '';
    if (!text) return;

    const targetRoomId = chatUiState.activeChannelId;
    const sent = sendChatMessage({
      channelId: targetRoomId,
      text,
    });

    if (sent) {
      if (inputEl) inputEl.value = '';
      refreshMiniFeed();
      inputEl?.focus();

      const apiRes = await syncChatSendMessage(targetRoomId, text);
      if (!apiRes.ok && !apiRes.isNetworkError && typeof showToast === 'function') {
        showToast(`Pesan gagal terkirim ke server: ${apiRes.error}`);
      } else if (apiRes.ok && apiRes.synced) {
        if (apiRes.data?.message_id) sent.id = apiRes.data.message_id;
        if (apiRes.data?.sent_time_label) sent.timestamp = apiRes.data.sent_time_label;
      }
    } else if (typeof showToast === 'function') {
      showToast('Gagal mengirim pesan: pastikan sesi pengguna aktif.');
    }
  });
}
