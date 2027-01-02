/**
 * Manajemen Tugas / Antrean Konten RBAC — Yayasan Motivator Qur'an Fase 5
 * Adaptif per peran (Ketua Tim, Copywriter, Editor) dengan data terhubung lokal
 */

import {
  ROLES,
  WORKFLOW_STATUSES,
  MEMBER_SIMPLE_STATUSES,
  STATUS_TO_META,
  taskItems,
  teamMembers,
  getCurrentUser,
  getTodayIsoLocal,
  getRolePermissions,
  isItemAssignedToRoleOrUser,
  getSyncedPipelineStatus,
  getMemberSimpleStatus,
  getKetuaProgressSummary,
  updateContentByKetua,
} from '../data/mockData.js';
import { openNewContentModal, openContentWorkflowModal } from './contentModal.js';
import {
  renderMonthYearPicker,
  attachMonthYearPicker,
  getCurrentMonthKeyRealtime,
  formatMonthKeyLabelId,
  extractMonthKeyFromItem,
  getSortableTimestampFromItem,
} from './monthYearPicker.js';
import { escapeHtml, formatShortDateId, isValidHttpUrl, normalizePlatformClass } from '../utils/helpers.js';

function isTaskItemCompleted(item, role) {
  const synced = getSyncedPipelineStatus(item);
  if (['Siap Tayang', 'Dipublikasikan'].includes(item.status) || ['Siap Tayang', 'Dipublikasikan'].includes(synced)) {
    return true;
  }
  if (role !== ROLES.KETUA_TIM) {
    return getMemberSimpleStatus(item, role).label === 'Selesai';
  }
  return false;
}

function sortTaskItems(items, role) {
  return [...items].sort((a, b) => {
    const doneA = isTaskItemCompleted(a, role) ? 1 : 0;
    const doneB = isTaskItemCompleted(b, role) ? 1 : 0;
    if (doneA !== doneB) return doneA - doneB;

    const dateA = getSortableTimestampFromItem(a);
    const dateB = getSortableTimestampFromItem(b);
    if (dateA !== dateB) return dateA - dateB;

    return String(a.title || '').localeCompare(String(b.title || ''));
  });
}

let taskState = {
  filterMonth: getCurrentMonthKeyRealtime(),
  filterStatus: 'Semua',
  filterPriority: 'Semua',
  filterAssignee: 'Semua',
  searchQuery: '',
};

const PRIORITIES = ['Semua', 'Tinggi', 'Normal'];

function getRoleBaseItems(role) {
  const user = getCurrentUser();
  if (role === ROLES.KETUA_TIM) return taskItems;
  return taskItems.filter(item => isItemAssignedToRoleOrUser(item, user || { role }));
}

function filterItemsBySelectedMonth(items) {
  if (!taskState.filterMonth || taskState.filterMonth === 'Semua') return items;
  return items.filter(item => extractMonthKeyFromItem(item) === taskState.filterMonth);
}

/**
 * Mengembalikan jumlah badge sidebar "Manajemen tugas" yang sinkron dengan bulan yang sedang aktif/dipilih
 * serta peran pengguna (hanya menghitung tugas yang belum selesai pada bulan aktif tersebut).
 */
export function getTaskSidebarBadgeCount(user = null) {
  const activeUser = user || getCurrentUser();
  const role = activeUser?.role || ROLES.COPYWRITER;
  const roleScoped = role === ROLES.KETUA_TIM
    ? taskItems
    : taskItems.filter(item => isItemAssignedToRoleOrUser(item, activeUser || { role }));
  const monthScoped = filterItemsBySelectedMonth(roleScoped);
  return monthScoped.filter(item => !isTaskItemCompleted(item, role)).length;
}

function getAvailableStatusFilters(role) {
  if (role === ROLES.KETUA_TIM) return ['Semua', ...WORKFLOW_STATUSES];
  return ['Semua', ...MEMBER_SIMPLE_STATUSES];
}

function applyTaskFilters(role) {
  const base = filterItemsBySelectedMonth(getRoleBaseItems(role));
  const validStatuses = getAvailableStatusFilters(role);
  const effectiveStatus = validStatuses.includes(taskState.filterStatus)
    ? taskState.filterStatus
    : validStatuses[0];
  const isKetua = role === ROLES.KETUA_TIM;

  const filtered = base.filter(item => {
    let okS = true;
    if (effectiveStatus !== 'Semua') {
      if (isKetua) {
        okS = item.status === effectiveStatus || getSyncedPipelineStatus(item) === effectiveStatus;
      } else {
        okS = getMemberSimpleStatus(item, role).label === effectiveStatus;
      }
    }
    const okP = taskState.filterPriority === 'Semua' || item.priority === taskState.filterPriority;
    const okA = !isKetua || taskState.filterAssignee === 'Semua' || item.assignee === taskState.filterAssignee;
    const okQ = !taskState.searchQuery ||
      item.title.toLowerCase().includes(taskState.searchQuery) ||
      item.project.toLowerCase().includes(taskState.searchQuery) ||
      (item.notes || '').toLowerCase().includes(taskState.searchQuery);
    return okS && okP && okA && okQ;
  });

  return sortTaskItems(filtered, role);
}

function activeFilterCount(role) {
  const validStatuses = getAvailableStatusFilters(role);
  const effectiveStatus = validStatuses.includes(taskState.filterStatus)
    ? taskState.filterStatus
    : validStatuses[0];

  return [
    taskState.filterMonth !== getCurrentMonthKeyRealtime(),
    effectiveStatus !== 'Semua',
    taskState.filterPriority !== 'Semua',
    role === ROLES.KETUA_TIM && taskState.filterAssignee !== 'Semua',
    !!taskState.searchQuery,
  ].filter(Boolean).length;
}

function priorityBadge(p) {
  const cls = p === 'Tinggi' ? 'prio-high' : 'prio-normal';
  return `<span class="priority-badge ${cls}">${escapeHtml(p)}</span>`;
}

function roleCueHtml(item, role) {
  if (role === ROLES.COPYWRITER) {
    const hasScript = Boolean(item.script && item.script.trim());
    const hasCaption = Boolean(item.caption && item.caption.trim());
    return `
      <div class="task-role-meta">
        <span>Script: <strong>${hasScript ? 'Terisi' : 'Kosong'}</strong></span>
        <span>·</span>
        <span>Caption: <strong>${hasCaption ? 'Terisi' : 'Kosong'}</strong></span>
      </div>
    `;
  }
  if (role === ROLES.EDITOR) {
    const hasRaw = isValidHttpUrl(item.rawFootageUrl);
    return `
      <div class="task-role-meta">
        <span>${hasRaw ? '📁 Raw Footage Drive tersedia' : '📁 Belum ada link Drive'}</span>
        <span>·</span>
        <span>${item.script ? '✍️ Naskah siap' : '✍️ Tanpa naskah'}</span>
      </div>
    `;
  }
  return '';
}

function renderTaskTable(items, role) {
  if (items.length === 0) {
    if (role === ROLES.COPYWRITER && !taskState.searchQuery && taskState.filterPriority === 'Semua') {
      return `
        <div class="cal-empty-state">
          Semua tugas naskah & caption telah selesai dan masuk antrean <strong>Siap Edit</strong> Editor!
        </div>
      `;
    }
    if (role === ROLES.EDITOR && !taskState.searchQuery && taskState.filterPriority === 'Semua') {
      return `
        <div class="cal-empty-state">
          Belum ada tugas baru berstatus <strong>"Siap Edit"</strong> saat ini. Tugas yang ditandai "Siap Edit" oleh Copywriter akan otomatis tampil di sini.
        </div>
      `;
    }
    return `<div class="cal-empty-state">Tidak ada tugas yang cocok dengan filter aktif.</div>`;
  }

  return `
    <div class="table-scroll-wrap">
      <div class="task-table full-task-table">
        <div class="table-head full-task-head">
          <span>KONTEN / TUGAS</span>
          <span>PLATFORM & KATEGORI</span>
          <span>PENANGGUNG JAWAB</span>
          <span>DEADLINE</span>
          <span>PRIORITAS</span>
          <span>STATUS</span>
          <span>AKSI</span>
        </div>
      ${items.map(item => {
    const isKetua = role === ROLES.KETUA_TIM;
    const actionLabel = role === ROLES.COPYWRITER
      ? 'Tulis Naskah'
      : role === ROLES.EDITOR
        ? 'Proses Edit'
        : (item.status === 'Menunggu Review' ? 'Review & Approve' : 'Kelola');
    const btnClass = (item.status === 'Menunggu Review' && isKetua) || role !== ROLES.KETUA_TIM
      ? 'btn-primary'
      : 'btn-secondary';

    return `
        <div class="task-row full-task-row ${item.isOverdue ? 'row-overdue' : ''}">
          <div class="task-name">
            <span class="task-check ${item.isOverdue ? 'overdue' : ''}" aria-hidden="true">${item.isOverdue ? '!' : '✓'}</span>
            <div style="min-width:0;">
              <strong>${escapeHtml(item.title)}</strong>
              ${item.notes ? `<div class="task-note">${escapeHtml(item.notes)}</div>` : ''}
              ${roleCueHtml(item, role)}
            </div>
          </div>
          <div class="task-col-project">
            <span class="platform-chip ${normalizePlatformClass(item.platform)}" style="font-size:10px;">${escapeHtml(item.platform)}</span>
            <div class="cl-muted" style="font-size:11px;margin-top:3px;">${escapeHtml(item.category)}</div>
          </div>
          <div class="assignee task-col-assignee">
            <span class="mini-avatar">${escapeHtml(item.initials)}</span>
            <div>
              <div class="cl-muted">${escapeHtml(item.assignee)}</div>
              <div style="font-size:10px;color:var(--color-ink-muted);">CW: ${escapeHtml(item.assigneeCopywriter.split(' ')[0])} · ED: ${escapeHtml(item.assigneeEditor.split(' ')[0])}</div>
            </div>
          </div>
          <div class="deadline task-col-deadline ${item.isOverdue ? 'late' : ''}">${escapeHtml(formatShortDateId(item.deadline))}</div>
          <div class="task-col-priority">${priorityBadge(item.priority)}</div>
          <div class="task-col-status">
            ${isKetua ? `
              <span class="status-pill ${item.statusClass}" title="Status otomatis mengikuti posisi di Alur Produksi">${escapeHtml(getSyncedPipelineStatus(item))}</span>
            ` : (() => {
        const simple = getMemberSimpleStatus(item, role);
        return `<span class="status-pill ${simple.cssClass}" title="Status otomatis mengikuti progres Alur Produksi">${escapeHtml(simple.label)}</span>`;
      })()}
          </div>
          <div class="task-col-action">
            ${isTaskItemCompleted(item, role) ? `
              <span class="task-done-locked-label" aria-label="Tugas selesai">✓ Selesai</span>
            ` : `
              <button
                type="button"
                class="${btnClass} task-detail-btn"
                style="padding:6px 11px;font-size:11px;"
                data-task-id="${escapeHtml(item.id)}"
                aria-label="${escapeHtml(actionLabel)} ${escapeHtml(item.title)}"
              >
                ${escapeHtml(actionLabel)}
              </button>
            `}
          </div>
        </div>
      `;
  }).join('')}
      </div>
    </div>
  `;
}

function filterSelect(id, values, active, label) {
  return `
    <div class="filter-select-group">
      <label class="filter-label" for="${id}">${label}</label>
      <select class="task-filter-select" id="${id}" data-filter-id="${id}">
        ${values.map(v => {
    const optVal = typeof v === 'object' ? v.value : v;
    const optLabel = typeof v === 'object' ? v.label : v;
    return `<option value="${escapeHtml(optVal)}" ${optVal === active ? 'selected' : ''}>${escapeHtml(optLabel)}</option>`;
  }).join('')}
      </select>
    </div>
  `;
}

function renderTaskStats(role, baseItems) {
  if (role !== ROLES.KETUA_TIM) {
    const belumCount = baseItems.filter(i => getMemberSimpleStatus(i, role).label === 'Belum Dikerjakan').length;
    const prosesCount = baseItems.filter(i => getMemberSimpleStatus(i, role).label === 'Diproses').length;
    const accCount = baseItems.filter(i => getMemberSimpleStatus(i, role).label === 'Menunggu ACC').length;
    const doneCount = baseItems.filter(i => getMemberSimpleStatus(i, role).label === 'Selesai').length;

    return `
      <div class="pip-stats" id="task-stats-bar" style="margin-bottom:20px;">
        <div class="pip-stat-item">
          <span class="pip-stat-val">${belumCount}</span>
          <span class="pip-stat-label">Belum Dikerjakan</span>
        </div>
        <div class="pip-stat-divider"></div>
        <div class="pip-stat-item">
          <span class="pip-stat-val" style="color:var(--color-sand-ink)">${prosesCount}</span>
          <span class="pip-stat-label">Diproses</span>
        </div>
        <div class="pip-stat-divider"></div>
        <div class="pip-stat-item">
          <span class="pip-stat-val" style="color:var(--color-blush-ink)">${accCount}</span>
          <span class="pip-stat-label">Menunggu ACC</span>
        </div>
        <div class="pip-stat-divider"></div>
        <div class="pip-stat-item">
          <span class="pip-stat-val" style="color:var(--color-sage-ink)">${doneCount}</span>
          <span class="pip-stat-label">Selesai</span>
        </div>
      </div>
    `;
  }

  const summary = getKetuaProgressSummary(baseItems);
  return `
    <div class="pip-stats" id="task-stats-bar" style="margin-bottom:14px;flex-wrap:wrap;gap:12px;">
      <div class="pip-stat-item">
        <span class="pip-stat-val">${summary.total}</span>
        <span class="pip-stat-label">Total Konten/Tugas</span>
      </div>
      <div class="pip-stat-divider"></div>
      <div class="pip-stat-item">
        <span class="pip-stat-val" style="color:rgba(255,255,255,0.78);">${summary.belumDikerjakan}</span>
        <span class="pip-stat-label">Belum Dikerjakan</span>
      </div>
      <div class="pip-stat-divider"></div>
      <div class="pip-stat-item pip-stat-div-card">
        <span class="pip-stat-val" style="color:#60A5FA;">${summary.prosesPerTim.total}</span>
        <span class="pip-stat-label">Proses per Tim</span>
        <div class="div-badge-row">
          <span class="div-pill div-pill-cw">CW: ${summary.prosesPerTim.copywriter}</span>
          <span class="div-pill div-pill-tl">TL: ${summary.prosesPerTim.talent}</span>
          <span class="div-pill div-pill-ed">ED: ${summary.prosesPerTim.editor}</span>
          <span class="div-pill div-pill-dg">DG: ${summary.prosesPerTim.desainGrafis}</span>
        </div>
      </div>
      <div class="pip-stat-divider"></div>
      <div class="pip-stat-item">
        <span class="pip-stat-val" style="color:var(--color-blush-ink)">${summary.menungguAcc}</span>
        <span class="pip-stat-label">Menunggu ACC (Review)</span>
      </div>
      <div class="pip-stat-divider"></div>
      <div class="pip-stat-item">
        <span class="pip-stat-val" style="color:var(--color-sage-ink)">${summary.selesai}</span>
        <span class="pip-stat-label">Selesai (Siap / Tayang)</span>
      </div>
    </div>
  `;
}

export function renderTasks() {
  const user = getCurrentUser();
  const role = user?.role || ROLES.COPYWRITER;
  const perms = getRolePermissions(role);
  const allRoleItems = getRoleBaseItems(role);
  const baseItems = filterItemsBySelectedMonth(allRoleItems);
  const filtered = applyTaskFilters(role);
  const activeCount = activeFilterCount(role);
  const statusOptions = getAvailableStatusFilters(role);
  const activeStatus = statusOptions.includes(taskState.filterStatus) ? taskState.filterStatus : statusOptions[0];
  const assigneesList = ['Semua', ...teamMembers.map(m => m.name)];
  const activeMonthLabel = formatMonthKeyLabelId(taskState.filterMonth);

  return `
    <div class="page-heading">
      <div>
        <h1>${role === ROLES.COPYWRITER ? 'Antrean Naskah Copywriter' : role === ROLES.EDITOR ? 'Antrean Siap Edit (Editor)' : 'Manajemen Tugas & Approval'}</h1>
      </div>
      ${perms.canCreateContent ? `
        <button type="button" class="btn-primary" id="btn-task-new"><span>＋</span> Buat Konten / Tugas</button>
      ` : `
        <span class="filter-summary-chip">Filter Peran Aktif: ${escapeHtml(role)}</span>
      `}
    </div>

    ${renderTaskStats(role, baseItems)}

    <!-- Filter & Search -->
    <div class="panel filter-panel-elevated" style="margin-bottom:20px; padding: 16px 20px;">
      <div class="task-filter-bar">
        <div class="task-search-wrap">
          <span class="search-icon" aria-hidden="true">🔍</span>
          <input
            type="text"
            id="task-search"
            class="task-search-input"
            placeholder="Cari judul konten atau catatan..."
            value="${escapeHtml(taskState.searchQuery)}"
            aria-label="Cari tugas"
          />
        </div>
        ${renderMonthYearPicker({ id: 'tf-month-picker', label: 'Bulan', selectedMonth: taskState.filterMonth, align: 'left' })}
        ${filterSelect('tf-status', statusOptions, activeStatus, 'Status')}
        ${filterSelect('tf-priority', PRIORITIES, taskState.filterPriority, 'Prioritas')}
        ${role === ROLES.KETUA_TIM ? filterSelect('tf-assignee', assigneesList, taskState.filterAssignee, 'Penanggungjawab') : ''}
        <span id="task-clear-wrap" style="align-self:flex-end;">
          ${activeCount > 0 ? `<button type="button" class="btn-secondary" id="task-clear-filters">Hapus filter</button>` : ''}
        </span>
      </div>
      <div id="task-count-info" style="font-size:11px;color:var(--color-ink-muted);margin-top:10px;">
        Menampilkan ${filtered.length} dari ${baseItems.length} item (${escapeHtml(activeMonthLabel)})
      </div>
    </div>

    <!-- Task Table -->
    <div class="panel" id="task-list-panel" style="margin-bottom:20px; padding: 0 0 8px;">
      ${renderTaskTable(filtered, role)}
    </div>
  `;
}

// ─────────────────────────────────────────────────────────────────────────────
// Event binding
// ─────────────────────────────────────────────────────────────────────────────

function attachTaskRowEvents(renderApp, showToast, role) {
  document.querySelectorAll('.task-detail-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      openContentWorkflowModal(btn.dataset.taskId, renderApp, showToast);
    });
  });
}

function updateTaskListOnly(renderApp, showToast, role) {
  const baseItems = filterItemsBySelectedMonth(getRoleBaseItems(role));
  const filtered = applyTaskFilters(role);
  const panelEl = document.querySelector('#task-list-panel');
  const countEl = document.querySelector('#task-count-info');
  const clearWrap = document.querySelector('#task-clear-wrap');

  if (panelEl) panelEl.innerHTML = renderTaskTable(filtered, role);
  if (countEl) countEl.textContent = `Menampilkan ${filtered.length} dari ${baseItems.length} item (${formatMonthKeyLabelId(taskState.filterMonth)})`;
  if (clearWrap) {
    const activeCount = activeFilterCount(role);
    clearWrap.innerHTML = activeCount > 0
      ? `<button type="button" class="btn-secondary" id="task-clear-filters">Hapus filter</button>`
      : '';
    document.querySelector('#task-clear-filters')?.addEventListener('click', () => {
      taskState.filterMonth = getCurrentMonthKeyRealtime();
      taskState.filterStatus = 'Semua';
      taskState.filterPriority = 'Semua';
      taskState.filterAssignee = 'Semua';
      taskState.searchQuery = '';
      renderApp();
    });
  }
  attachTaskRowEvents(renderApp, showToast, role);
}

export function attachTaskEvents(renderApp, showToast) {
  const role = getCurrentUser()?.role || ROLES.COPYWRITER;

  document.querySelector('#btn-task-new')?.addEventListener('click', () => {
    openNewContentModal(renderApp, showToast);
  });

  attachMonthYearPicker({
    id: 'tf-month-picker',
    selectedMonth: taskState.filterMonth,
    onChange: (nextMonth) => {
      taskState.filterMonth = nextMonth || 'Semua';
      renderApp();
    },
  });

  document.querySelectorAll('.task-filter-select').forEach(sel => {
    sel.addEventListener('change', () => {
      const id = sel.dataset.filterId;
      const val = sel.value;
      if (id === 'tf-status') taskState.filterStatus = val;
      if (id === 'tf-priority') taskState.filterPriority = val;
      if (id === 'tf-assignee') taskState.filterAssignee = val;
      renderApp();
    });
  });

  document.querySelector('#task-search')?.addEventListener('input', (e) => {
    taskState.searchQuery = e.target.value.toLowerCase().trim();
    updateTaskListOnly(renderApp, showToast, role);
  });

  document.querySelector('#task-clear-filters')?.addEventListener('click', () => {
    taskState.filterMonth = getCurrentMonthKeyRealtime();
    taskState.filterStatus = 'Semua';
    taskState.filterPriority = 'Semua';
    taskState.filterAssignee = 'Semua';
    taskState.searchQuery = '';
    renderApp();
  });

  attachTaskRowEvents(renderApp, showToast, role);
}
