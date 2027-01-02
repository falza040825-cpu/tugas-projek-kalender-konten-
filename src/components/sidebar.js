import {
  getCurrentUser,
  navigationItems,
  getNotificationsForRole,
  canAccessRoute,
  getUnreadChatCount,
} from '../data/mockData.js';
import { getTaskSidebarBadgeCount } from './tasks.js';
import { escapeHtml } from '../utils/helpers.js';

function updateSidebarItemBadgeDom(routeId, count, labelFallback) {
  const btn = document.querySelector(`#sidebar [data-route="${routeId}"]`);
  if (!btn) return;
  const existingBadge = btn.querySelector('.nav-badge');
  const existingDot = btn.querySelector('.nav-dot-badge');
  const tooltipEl = btn.querySelector('.sidebar-tooltip');
  const iconWrap = btn.querySelector('.nav-icon-wrap');

  if (count > 0) {
    const str = String(count);
    if (existingBadge) {
      existingBadge.textContent = str;
    } else {
      const span = document.createElement('span');
      span.className = 'nav-badge';
      span.setAttribute('aria-label', `${str} item`);
      span.textContent = str;
      if (tooltipEl) btn.insertBefore(span, tooltipEl);
      else btn.appendChild(span);
    }
    if (!existingDot && iconWrap) {
      const dot = document.createElement('span');
      dot.className = 'nav-dot-badge';
      dot.setAttribute('aria-label', `${str} item`);
      iconWrap.appendChild(dot);
    }
    btn.title = `${labelFallback} (${str})`;
    if (tooltipEl) tooltipEl.textContent = `${labelFallback} (${str})`;
  } else {
    existingBadge?.remove();
    existingDot?.remove();
    btn.title = labelFallback;
    if (tooltipEl) tooltipEl.textContent = labelFallback;
  }
}

/**
 * Sinkronisasi ringan badge sidebar & lonceng topbar langsung di DOM tanpa full re-render.
 */
export function syncSidebarAndTopbarBadges() {
  if (typeof document === 'undefined') return;
  const user = getCurrentUser();
  if (!user) return;
  const role = user.role || 'Copywriter';

  const unreadNotifs = getNotificationsForRole(role).filter(n => !n.read).length;
  const unreadChat = getUnreadChatCount(user.email);
  const pendingTasks = getTaskSidebarBadgeCount(user);

  updateSidebarItemBadgeDom('Notifikasi', unreadNotifs, 'Notifikasi');
  updateSidebarItemBadgeDom('Diskusi Tim', unreadChat, 'Diskusi Tim');
  updateSidebarItemBadgeDom('Manajemen tugas', pendingTasks, 'Manajemen tugas');

  // Sinkronkan titik merah lonceng notifikasi di Topbar
  const topBell = document.querySelector('.topbar [data-route="Notifikasi"]');
  if (topBell) {
    topBell.title = `Notifikasi (${unreadNotifs} belum dibaca)`;
    const dot = topBell.querySelector('.v7-orange-dot');
    if (unreadNotifs > 0 && !dot) {
      const span = document.createElement('span');
      span.className = 'badge-dot v7-orange-dot';
      span.setAttribute('aria-hidden', 'true');
      topBell.appendChild(span);
    } else if (unreadNotifs === 0 && dot) {
      dot.remove();
    }
  }
}

export function renderSidebar(currentRoute, isCollapsed = false) {
  const user = getCurrentUser();
  const role = user?.role || 'Copywriter';
  const mainItems = navigationItems.filter(
    item => item.category === 'main' && canAccessRoute(role, item.id)
  );

  const workspaceName = user?.workspace || 'Tim Kreatif YMQ';
  const userName = user?.name || 'Pengguna';
  const userAvatar = user?.avatar || 'SF';

  const unreadCount = getNotificationsForRole(role).filter(n => !n.read).length;
  const unreadChatCount = getUnreadChatCount(user?.email);
  const pendingTasksCount = getTaskSidebarBadgeCount(user);

  return `
    <aside
      class="sidebar ${isCollapsed ? 'collapsed' : ''}"
      id="sidebar"
      aria-label="Navigasi utama"
      data-collapsed="${isCollapsed ? 'true' : 'false'}"
    >
      <!-- Glass Ambient Glow Reflection -->
      <div class="glass-ambient-glow" aria-hidden="true"></div>

      <!-- Header: Logo, Brand & Circular Toggle Button -->
      <div class="glass-header">
        <div class="brand">
          <div class="brand-mark" aria-hidden="true">SF</div>
          <div class="brand-info">
            <strong>StudioFlow</strong>
            <small>${escapeHtml(workspaceName)}</small>
          </div>
        </div>

        <button
          type="button"
          class="glass-toggle-btn"
          id="btn-sidebar-toggle"
          title="${isCollapsed ? 'Perluas sidebar (⌘B)' : 'Ciutkan sidebar (⌘B)'}"
          aria-label="${isCollapsed ? 'Perluas sidebar' : 'Ciutkan sidebar'}"
        >
          <span class="toggle-icon" aria-hidden="true">${isCollapsed ? '›' : '‹'}</span>
          <span class="sidebar-tooltip" role="tooltip">${isCollapsed ? 'Expand ⌘B' : 'Collapse ⌘B'}</span>
        </button>
      </div>

      <!-- In-Sidebar Glassy Search Pill (Expanded & Collapsed) -->
      <div class="sidebar-search-wrap">
        <button
          type="button"
          class="sidebar-search-pill"
          id="btn-sidebar-search"
          title="Pencarian cepat (⌘K)"
          aria-label="Buka pencarian global"
        >
          <span class="sidebar-search-icon" aria-hidden="true">⌕</span>
          <span class="sidebar-search-text">Cari menu, tugas...</span>
          <kbd class="sidebar-search-kbd" aria-hidden="true">⌘K</kbd>
          <span class="sidebar-tooltip" role="tooltip">Cari ⌘K</span>
        </button>
      </div>

      <!-- Navigation Menu -->
      <div class="sidebar-scroll-area">
        <nav class="nav-menu" aria-label="Menu utama">
          ${mainItems.map(item => {
            let badge = item.badge;
            if (item.id === 'Notifikasi') {
              badge = unreadCount > 0 ? String(unreadCount) : null;
            } else if (item.id === 'Diskusi Tim') {
              badge = unreadChatCount > 0 ? String(unreadChatCount) : null;
            } else if (item.id === 'Manajemen tugas') {
              badge = pendingTasksCount > 0 ? String(pendingTasksCount) : null;
            }

            const isActive = currentRoute === item.id;
            return `
              <button
                type="button"
                class="nav-item ${isActive ? 'active' : ''}"
                data-route="${escapeHtml(item.id)}"
                title="${escapeHtml(item.label)}${badge ? ` (${badge})` : ''}"
                aria-label="Navigasi ke ${escapeHtml(item.label)}"
                aria-current="${isActive ? 'page' : 'false'}"
              >
                <span class="nav-icon-wrap">
                  <span class="nav-icon" aria-hidden="true">${item.icon}</span>
                  ${badge ? `<span class="nav-dot-badge" aria-label="${escapeHtml(badge)} item"></span>` : ''}
                </span>
                <span class="nav-label">${escapeHtml(item.label)}</span>
                ${badge ? `<span class="nav-badge" aria-label="${escapeHtml(badge)} item">${escapeHtml(badge)}</span>` : ''}
                <span class="sidebar-tooltip" role="tooltip">${escapeHtml(item.label)}${badge ? ` (${badge})` : ''}</span>
              </button>
            `;
          }).join('')}
        </nav>

      </div>

      <!-- Bottom: User Profile & Logout -->
      <div class="sidebar-bottom">
        <div class="user-profile">
          <div class="user-avatar-wrap">
            <div class="user-avatar" aria-hidden="true">${escapeHtml(userAvatar)}</div>
            <span class="avatar-status-dot" title="Online"></span>
          </div>
          <div class="user-info">
            <strong>${escapeHtml(userName)}</strong>
            <small>${escapeHtml(role)}</small>
          </div>
          <button
            type="button"
            id="btn-sidebar-logout"
            class="sidebar-logout-btn"
            title="Keluar / Ganti Akun"
            aria-label="Keluar atau ganti akun"
          >
            ⏻
            <span class="sidebar-tooltip" role="tooltip">Keluar</span>
          </button>
        </div>
      </div>
    </aside>
  `;
}
