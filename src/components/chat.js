/**
 * Modul Kolom Chat & Diskusi Tim (Full Page + Floating Mini-Chat Widget + StudioFlow Meeting Room)
 * - 3 Bagian Panel Kiri: Channel Utama, Grup Diskusi (+ Buat Grup Baru), dan Pesan Pribadi / DM 1-on-1
 * - Fitur Telepon (Voice Call) & Video Call di header ruang chat menggunakan WebRTC (getUserMedia + getDisplayMedia)
 * - Riwayat pesan & grup tersimpan di localStorage (simulasi front-end, bukan server signaling/realtime nyata)
 */

import {
  chatChannels,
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
  syncChatSendMessage,
  syncChatCreateGroup,
  syncChatMarkRead,
} from '../services/backendSync.js';
import { isLocalCallPreviewEnabled } from '../config/appConfig.js';

const chatUiState = {
  activeChannelId: 'umum-tim',
  floatingOpen: false,
  floatingTab: 'channel', // 'channel' | 'group' | 'dm'
};

// State panggilan WebRTC lokal (StudioFlow Meeting Room)
let activeMeetingSession = null;

export function resetChatUiState() {
  stopActiveMeetingSession();
  chatUiState.activeChannelId = 'umum-tim';
  chatUiState.floatingOpen = false;
  chatUiState.floatingTab = 'channel';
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
 * Overlay StudioFlow Meeting Room — Real WebRTC (getUserMedia + getDisplayMedia)
 */
async function openMeetingRoomOverlay({ roomMeta, mode = 'video', showToast }) {
  if (typeof document === 'undefined') return;
  stopActiveMeetingSession();

  const user = getCurrentUser();
  if (!user) return;

  const isVideoMode = mode === 'video';
  const participants = (roomMeta?.participants || []).filter(
    p => String(p.email || '').toLowerCase() !== String(user.email || '').toLowerCase()
  );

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
  overlay.setAttribute('aria-label', `StudioFlow Meeting Room — ${session.roomName}`);

  overlay.innerHTML = `
    <div class="sf-meeting-shell">
      <header class="sf-meeting-head">
        <div class="sf-meeting-head-left">
          <span class="sf-meeting-brand-badge">SF</span>
          <div>
            <div class="sf-meeting-title-row">
              <strong>StudioFlow Meeting Room</strong>
              <span class="sf-meeting-mode-pill" id="sf-meeting-mode-pill">
                ${isVideoMode ? '📹 Video Call' : '📞 Voice Call'}
              </span>
            </div>
            <small>${escapeHtml(session.roomName)} · ${participants.length + 1} peserta</small>
          </div>
        </div>
        <div class="sf-meeting-head-right">
          <span class="sf-meeting-timer" id="sf-meeting-timer" aria-live="off">00:00</span>
          <span class="sf-meeting-live-chip">
            <span class="sf-meeting-live-dot" aria-hidden="true"></span>
            WebRTC Lokal
          </span>
        </div>
      </header>

      <div id="sf-meeting-status-banner" class="sf-meeting-status-banner" style="display:none;"></div>

      <div class="sf-meeting-stage" id="sf-meeting-stage">
        <!-- Screen Share Tile (Hidden until active) -->
        <div id="sf-screen-tile" class="sf-meeting-tile sf-meeting-screen-tile" style="display:none;">
          <video id="sf-screen-video" autoplay playsinline class="sf-meeting-video"></video>
          <div class="sf-tile-footer">
            <span>🖥 Layar Anda sedang dibagikan</span>
          </div>
        </div>

        <!-- Local User Tile (Real Camera / Mic WebRTC Preview) -->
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

        <!-- Remote Participant Tiles (Simulasi Ruang Rapat Tim) -->
        ${(participants.length > 0 ? participants.slice(0, 5) : [{
          name: 'Tim Kreatif YMQ',
          initials: 'YM',
          role: 'Channel Tim',
          avatarClass: 'av-lav',
        }]).map((p, idx) => `
          <div class="sf-meeting-tile sf-meeting-remote-tile">
            <div class="sf-tile-avatar-stage">
              <div class="sf-tile-avatar-ring ${idx === 0 ? 'is-speaking' : ''}">
                <span class="sf-tile-avatar-circle ${escapeHtml(p.avatarClass || 'av-lav')}">${escapeHtml(p.initials || 'TM')}</span>
              </div>
              <strong>${escapeHtml(p.name)}</strong>
              <small>${idx === 0 ? 'Tersambung · Audio Jernih' : 'Di Ruang Rapat'}</small>
            </div>
            <div class="sf-tile-footer">
              <span>${escapeHtml(p.name)} · ${escapeHtml(p.role || 'Tim')}</span>
              <span class="sf-tile-mic-pill">🟢 Online</span>
            </div>
          </div>
        `).join('')}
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
          <span>Tutup Panggilan</span>
        </button>
      </footer>
    </div>
  `;

  document.body.appendChild(overlay);

  const timerEl = overlay.querySelector('#sf-meeting-timer');
  const statusBanner = overlay.querySelector('#sf-meeting-status-banner');
  const localVideoEl = overlay.querySelector('#sf-local-video');
  const localFallbackEl = overlay.querySelector('#sf-local-avatar-fallback');
  const localHintEl = overlay.querySelector('#sf-local-media-hint');
  const localMicPill = overlay.querySelector('#sf-local-mic-pill');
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
    if (localVideoEl) {
      localVideoEl.style.display = hasLiveVideo ? 'block' : 'none';
    }
    if (localFallbackEl) {
      localFallbackEl.style.display = hasLiveVideo ? 'none' : 'flex';
    }
    if (btnCam) {
      btnCam.classList.toggle('is-off', !hasLiveVideo);
      btnCam.setAttribute('aria-pressed', String(!hasLiveVideo));
      btnCam.innerHTML = `<span aria-hidden="true">📹</span><span>${hasLiveVideo ? 'Matikan Kamera' : 'Nyalakan Kamera'}</span>`;
    }
    if (modePill) {
      modePill.textContent = hasLiveVideo ? '📹 Video Call' : '📞 Voice Call';
    }
    if (localHintEl && !hasLiveVideo) {
      localHintEl.textContent = session.mediaError
        ? session.mediaError
        : (session.micMuted ? 'Mikrofon dimatikan · Kamera off' : 'Audio aktif · Kamera off');
    }
  };

  const syncMicUi = () => {
    const audioTracks = session.localStream?.getAudioTracks?.() || [];
    audioTracks.forEach(t => { t.enabled = !session.micMuted; });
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

  // Mulai timer durasi panggilan
  session.timerId = setInterval(() => {
    session.seconds += 1;
    if (timerEl) timerEl.textContent = formatCallDuration(session.seconds);
  }, 1000);

  // Minta akses WebRTC kamera & mikrofon nyata via navigator.mediaDevices.getUserMedia
  const acquireMedia = async (wantVideo) => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      session.mediaError = 'Perangkat/browser tidak mendukung WebRTC getUserMedia (Mode pratinjau audio/avatar).';
      showBanner(session.mediaError);
      syncLocalVideoUi();
      return false;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: wantVideo ? { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' } : false,
      });
      stopMediaStream(session.localStream);
      session.localStream = stream;
      session.mediaError = '';
      showBanner('');
      if (localVideoEl) {
        localVideoEl.srcObject = stream;
      }
      syncMicUi();
      syncLocalVideoUi();
      return true;
    } catch (err) {
      session.camEnabled = false;
      session.mediaError = `Izin kamera/mikrofon tidak diberikan (${err?.name || 'Blocked'}). Meeting Room tetap aktif dalam mode pratinjau.`;
      showBanner(session.mediaError);
      syncLocalVideoUi();
      return false;
    }
  };

  acquireMedia(isVideoMode);

  btnMic?.addEventListener('click', () => {
    session.micMuted = !session.micMuted;
    syncMicUi();
    syncLocalVideoUi();
  });

  btnCam?.addEventListener('click', async () => {
    const videoTracks = session.localStream?.getVideoTracks?.() || [];
    if (!session.camEnabled) {
      session.camEnabled = true;
      if (videoTracks.length > 0 && videoTracks.some(t => t.readyState === 'live')) {
        videoTracks.forEach(t => { t.enabled = true; });
        syncLocalVideoUi();
      } else {
        await acquireMedia(true);
      }
    } else {
      session.camEnabled = false;
      videoTracks.forEach(t => { t.enabled = false; });
      syncLocalVideoUi();
    }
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
    stopActiveMeetingSession();
    if (typeof showToast === 'function') {
      showToast(`Panggilan di ${roomLabel} ditutup (${durationText}).`);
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
      memberEmails: res.group.memberEmails,
    }).catch(() => {});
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
          <p class="page-sub">
            Channel utama, grup diskusi kolaborasi, pesan pribadi 1-on-1, &amp; panggilan suara/video — aktif sebagai
            <strong>${escapeHtml(user?.name || 'Pengguna')}</strong>
            <span class="chat-role-badge ${activeRoleCls}">${escapeHtml(user?.role || '')}</span>.
          </p>
        </div>
        <div class="chat-header-meta-pill">
          <span class="chat-live-dot" aria-hidden="true"></span>
          <span>${isLocalCallPreviewEnabled() ? 'Riwayat lokal (<code>localStorage</code>) · WebRTC Call' : 'Diskusi Tim · Sinkronisasi Server'}</span>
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

            ${isLocalCallPreviewEnabled() ? `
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
            ` : ''}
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

  const refreshChannelView = () => {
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
      feedEl.innerHTML = renderMessageListMarkup(room.id, false);
      feedEl.setAttribute('aria-label', `Riwayat pesan ${room.name}`);
      scrollFeedToBottom(feedEl);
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

  document.querySelectorAll('[data-chat-channel]').forEach(btn => {
    btn.addEventListener('click', () => {
      const nextId = btn.dataset.chatChannel;
      if (!nextId) return;
      chatUiState.activeChannelId = nextId;
      refreshChannelView();
      inputEl?.focus();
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

  formEl?.addEventListener('submit', (e) => {
    e.preventDefault();
    const text = inputEl?.value?.trim() || '';
    if (!text) return;

    const sent = sendChatMessage({
      channelId: chatUiState.activeChannelId,
      text,
    });

    if (sent) {
      if (inputEl) inputEl.value = '';
      refreshChannelView();
      inputEl?.focus();
      syncChatSendMessage(chatUiState.activeChannelId, text).catch(() => {});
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
            ${isLocalCallPreviewEnabled() ? `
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
            ` : ''}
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
      setTimeout(() => inputEl?.focus(), 60);
    }
  };

  bindRoomTabClicks();

  if (chatUiState.floatingOpen) {
    refreshMiniFeed();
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

  formEl?.addEventListener('submit', (e) => {
    e.preventDefault();
    const text = inputEl?.value?.trim() || '';
    if (!text) return;

    const sent = sendChatMessage({
      channelId: chatUiState.activeChannelId,
      text,
    });

    if (sent) {
      if (inputEl) inputEl.value = '';
      refreshMiniFeed();
      inputEl?.focus();
      syncChatSendMessage(chatUiState.activeChannelId, text).catch(() => {});
    } else if (typeof showToast === 'function') {
      showToast('Gagal mengirim pesan: pastikan sesi pengguna aktif.');
    }
  });
}
