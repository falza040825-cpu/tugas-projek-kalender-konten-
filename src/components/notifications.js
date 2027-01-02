/**
 * Notifikasi — Yayasan Motivator Qur'an
 * - Dipisahkan jelas menjadi tab: Belum Dibaca (X), Sudah Dibaca (Y), dan Semua (Z), urut terbaru di atas
 * - Pembeda visual tegas antara Belum Dibaca (aksen gold/amber kiri, latar lebih terang, dot, tombol Tandai dibaca)
 *   vs Sudah Dibaca (tampilan tenang/redup, tanpa dot, tanpa tombol Tandai dibaca)
 * - Tidak auto mark-as-read saat halaman dibuka; hanya berubah saat user klik "Tandai dibaca" / "Tandai semua dibaca"
 */

import {
  notificationsData,
  getNotificationsForRole,
  getCurrentUser,
  canAccessRoute,
  saveWorkspaceState,
} from '../data/mockData.js';
import { escapeHtml } from '../utils/helpers.js';
import {
  syncNotificationRead,
  syncNotificationsReadAll,
} from '../services/backendSync.js';

const TYPE_STYLES = {
  deadline: { bg: 'ntf-deadline', label: 'Urgensi / Deadline' },
  revision: { bg: 'ntf-revision', label: 'Revisi / Recall' },
  task:     { bg: 'ntf-task',     label: 'Tugas' },
  publish:  { bg: 'ntf-publish',  label: 'Publikasi' },
  approval: { bg: 'ntf-approval', label: 'Persetujuan' },
};

let notifUiState = {
  activeTab: 'unread', // 'unread' | 'read' | 'all'
};

function sortNewestFirst(list) {
  return [...list].sort((a, b) => {
    const ta = a.createdAt ? new Date(a.createdAt).getTime() : 0;
    const tb = b.createdAt ? new Date(b.createdAt).getTime() : 0;
    if (ta && tb && ta !== tb) return tb - ta;
    return 0;
  });
}

function renderNotifItem(notif, role) {
  const style = TYPE_STYLES[notif.type] || TYPE_STYLES.task;
  const targetRoute = canAccessRoute(role, notif.route) ? notif.route : 'Manajemen tugas';

  return `
    <div class="notif-item ${notif.read ? 'notif-read' : 'notif-unread'}" data-notif-id="${escapeHtml(notif.id)}">
      <div class="notif-icon-wrap ${style.bg}">
        <span class="notif-icon" aria-hidden="true">${notif.icon || '📋'}</span>
      </div>
      <div class="notif-body">
        <div class="notif-header">
          <strong class="notif-title">${escapeHtml(notif.title)}</strong>
          <span class="notif-type-badge ${style.bg}">${escapeHtml(style.label)}</span>
          <span class="notif-time">${escapeHtml(notif.time)}</span>
        </div>
        ${notif.body ? `<p class="notif-text">${escapeHtml(notif.body)}</p>` : ''}
        <div class="notif-actions">
          <button
            type="button"
            class="btn-secondary notif-goto-btn"
            data-notif-id="${escapeHtml(notif.id)}"
            data-route="${escapeHtml(targetRoute)}"
            style="padding:5px 10px;font-size:11px;"
            aria-label="Buka halaman terkait ${escapeHtml(notif.title)}"
          >
            Lihat → ${escapeHtml(targetRoute)}
          </button>
          ${!notif.read ? `
            <button
              type="button"
              class="notif-read-btn"
              data-notif-id="${escapeHtml(notif.id)}"
              aria-label="Tandai dibaca"
            >
              ✓ Tandai dibaca
            </button>
          ` : ''}
        </div>
      </div>
      ${!notif.read ? '<span class="notif-unread-dot" aria-label="Belum dibaca"></span>' : ''}
    </div>
  `;
}

export function renderNotifications() {
  const role = getCurrentUser()?.role || 'Copywriter';
  const roleNotifs = sortNewestFirst(getNotificationsForRole(role));
  const unreadItems = roleNotifs.filter(n => !n.read);
  const readItems = roleNotifs.filter(n => n.read);
  const total = roleNotifs.length;

  const activeList = notifUiState.activeTab === 'unread'
    ? unreadItems
    : notifUiState.activeTab === 'read'
      ? readItems
      : roleNotifs;

  const emptyMsg = notifUiState.activeTab === 'unread'
    ? 'Semua notifikasi sudah dibaca. Tidak ada notifikasi baru yang belum dibaca.'
    : notifUiState.activeTab === 'read'
      ? 'Belum ada notifikasi yang ditandai sudah dibaca.'
      : 'Tidak ada notifikasi untuk peran ini saat ini.';

  return `
    <div class="page-heading">
      <div>
        <h1>Notifikasi</h1>
      </div>
      <div style="display:flex;gap:10px;flex-wrap:wrap;">
        ${unreadItems.length > 0 ? `<button type="button" class="btn-secondary" id="btn-read-all">✓ Tandai semua dibaca</button>` : ''}
      </div>
    </div>

    <!-- Stats -->
    <div class="pip-stats" style="margin-bottom:18px;">
      <div class="pip-stat-item">
        <span class="pip-stat-val">${total}</span>
        <span class="pip-stat-label">Total notifikasi</span>
      </div>
      <div class="pip-stat-divider"></div>
      <div class="pip-stat-item">
        <span class="pip-stat-val" style="color:#FDE68A;">${unreadItems.length}</span>
        <span class="pip-stat-label">Belum dibaca</span>
      </div>
      <div class="pip-stat-divider"></div>
      <div class="pip-stat-item">
        <span class="pip-stat-val" style="color:#6EE7B7;">${readItems.length}</span>
        <span class="pip-stat-label">Sudah dibaca</span>
      </div>
      <div class="pip-stat-divider"></div>
      <div class="pip-stat-item">
        <span class="pip-stat-val">${roleNotifs.filter(n => n.type === 'revision').length}</span>
        <span class="pip-stat-label">Revisi / Recall</span>
      </div>
    </div>

    <!-- Tab Pemisah: Belum Dibaca | Sudah Dibaca | Semua -->
    <div class="notif-tabs-bar" role="tablist" aria-label="Filter status baca notifikasi">
      <button
        type="button"
        role="tab"
        class="notif-tab-btn ${notifUiState.activeTab === 'unread' ? 'active' : ''}"
        data-notif-tab="unread"
        aria-selected="${notifUiState.activeTab === 'unread' ? 'true' : 'false'}"
      >
        <span>Belum Dibaca</span>
        <span class="notif-tab-count ${unreadItems.length > 0 ? 'has-unread' : ''}">${unreadItems.length}</span>
      </button>
      <button
        type="button"
        role="tab"
        class="notif-tab-btn ${notifUiState.activeTab === 'read' ? 'active' : ''}"
        data-notif-tab="read"
        aria-selected="${notifUiState.activeTab === 'read' ? 'true' : 'false'}"
      >
        <span>Sudah Dibaca</span>
        <span class="notif-tab-count">${readItems.length}</span>
      </button>
      <button
        type="button"
        role="tab"
        class="notif-tab-btn ${notifUiState.activeTab === 'all' ? 'active' : ''}"
        data-notif-tab="all"
        aria-selected="${notifUiState.activeTab === 'all' ? 'true' : 'false'}"
      >
        <span>Semua</span>
        <span class="notif-tab-count">${total}</span>
      </button>
    </div>

    <!-- Notification List -->
    <div class="panel" style="margin-bottom:20px;padding:0;">
      ${activeList.length > 0
        ? `<div class="notif-list" id="notif-list">${activeList.map(n => renderNotifItem(n, role)).join('')}</div>`
        : `<div class="cal-empty-state" style="padding:44px 20px;">${escapeHtml(emptyMsg)}</div>`
      }
    </div>
  `;
}

export function attachNotificationsEvents(renderApp, showToast) {
  document.querySelectorAll('[data-notif-tab]').forEach(btn => {
    btn.addEventListener('click', () => {
      notifUiState.activeTab = btn.dataset.notifTab || 'unread';
      renderApp();
    });
  });

  document.querySelectorAll('.notif-read-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.notifId;
      const notif = notificationsData.find(n => n.id === id);
      if (notif) {
        notif.read = true;
        saveWorkspaceState();
        syncNotificationRead(id).catch(() => {});
        renderApp();
      }
    });
  });

  document.querySelector('#btn-read-all')?.addEventListener('click', () => {
    const role = getCurrentUser()?.role || 'Copywriter';
    getNotificationsForRole(role).forEach(n => { n.read = true; });
    saveWorkspaceState();
    syncNotificationsReadAll().catch(() => {});
    showToast('Semua notifikasi ditandai sudah dibaca.');
    renderApp();
  });

  document.querySelectorAll('.notif-goto-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.notifId;
      const notif = notificationsData.find(n => n.id === id);
      if (notif && !notif.read) {
        notif.read = true;
        saveWorkspaceState();
        syncNotificationRead(id).catch(() => {});
      }
      const route = btn.dataset.route;
      document.dispatchEvent(new CustomEvent('ymq:navigate', { detail: { route } }));
    });
  });
}
