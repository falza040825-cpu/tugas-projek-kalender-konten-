/**
 * Kalender Konten Dinamis — Yayasan Motivator Qur'an (5 Peran & Detail Berbasis Peran)
 * - Ketua Tim: Kotak tanggal menampilkan jumlah konten, badge kategori, tema, serta bulatan progres divisi (✓ / ✕).
 * - Anggota Tim (Copywriter / Talent / Editor / Desain Grafis): Kotak bersih tanpa bulatan progres divisi,
 *   plus tombol "Ajukan Jadwal / Ide" (status Menunggu ACC Ketua).
 * - Klik kotak tanggal membuka modal detail berbeda untuk Ketua Tim vs Anggota Tim.
 */

import {
  ROLES,
  TEAM_ROLE_DEFS,
  WORKFLOW_STATUSES,
  calendarItems,
  getCurrentUser,
  getAllPlatforms,
  getAllCategories,
  getDisplayWorkflowStage,
} from '../data/mockData.js';
import {
  openNewContentModal,
  openDateScheduleModal,
  openContentWorkflowModal,
} from './contentModal.js';
import { escapeHtml, normalizePlatformClass } from '../utils/helpers.js';

let calState = {
  view: 'monthly',
  filterPlatform: 'Semua',
  filterCategory: 'Semua',
  filterStatus: 'Semua',
  focusDate: new Date(2026, 9, 16),
};

function getAvailableStatuses(role) {
  if (role === ROLES.KETUA_TIM) return ['Semua', ...WORKFLOW_STATUSES];
  return ['Semua', 'Menunggu ACC Ketua', 'Proses Copywriter', 'Proses Talent', 'Siap Edit', 'Proses Desain Grafis', 'Siap Tayang'];
}

function applyFilters(items, role) {
  const validStatuses = getAvailableStatuses(role);
  const activeStatus = validStatuses.includes(calState.filterStatus) ? calState.filterStatus : validStatuses[0];

  return items.filter(item => {
    const okP =
      calState.filterPlatform === 'Semua' ||
      item.platform === calState.filterPlatform ||
      (calState.filterPlatform !== 'Semua Platform' && item.platform === 'Semua Platform');
    const okC = calState.filterCategory === 'Semua' || item.category === calState.filterCategory;
    const displayStage = getDisplayWorkflowStage(item);
    const okS =
      activeStatus === 'Semua' ||
      item.status === activeStatus ||
      displayStage === activeStatus;
    return okP && okC && okS;
  });
}

function itemsOnDate(items, dateStr) {
  return items.filter(i => i.pubDate === dateStr);
}

function formatDateStr(d) {
  const yyyy = d.getFullYear();
  const mm   = String(d.getMonth() + 1).padStart(2, '0');
  const dd   = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function isTodayStr(dateStr) {
  return dateStr === '2026-10-16';
}

function formatWeekLabel(base) {
  const end = new Date(base.getFullYear(), base.getMonth(), base.getDate() + 6);
  if (base.getMonth() === end.getMonth() && base.getFullYear() === end.getFullYear()) {
    return `Pekan ${base.getDate()}–${end.getDate()} ${base.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })}`;
  }
  const startPart = base.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
  const endPart   = end.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
  return `Pekan ${startPart} – ${endPart}`;
}

function catClassOf(category) {
  const slug = String(category || 'edukasi').toLowerCase().replace(/[^a-z0-9]+/g, '-');
  return `cat-${slug}`;
}

function renderDivisionDots(item) {
  const activeDefs = TEAM_ROLE_DEFS.filter(d => item.assignedTeam?.[d.key]?.enabled);
  if (activeDefs.length === 0) return '';

  return `
    <div class="cal-team-dots" aria-label="Progres tim bertugas">
      ${activeDefs.map(def => {
        const slot = item.assignedTeam[def.key];
        const isDone = Boolean(slot?.done);
        const person = slot?.assignee || def.label;
        const tip = `${def.label} (${person}): ${isDone ? 'Selesai ✓' : 'Belum dikerjakan ✕'}`;
        return `
          <span
            class="cal-team-dot ${isDone ? 'is-done' : 'is-pending'}"
            style="background:${def.color};"
            title="${escapeHtml(tip)}"
            aria-label="${escapeHtml(tip)}"
          >
            ${isDone ? '✓' : '✕'}
          </span>
        `;
      }).join('')}
    </div>
  `;
}

function renderCellEventCard(item, isKetua) {
  const isPendingAcc = item.status === 'Menunggu ACC Ketua';

  if (isKetua) {
    return `
      <div class="cal-cell-item is-ketua ${isPendingAcc ? 'is-pending-acc' : ''}">
        <div class="cal-cell-item-top">
          <span class="cal-cat-badge ${catClassOf(item.category)}">${escapeHtml(item.category)}</span>
          ${isPendingAcc ? `<span class="cal-acc-mini-tag" title="Menunggu ACC Ketua">ACC</span>` : ''}
        </div>
        <div class="cal-cell-item-title">${item.isOverdue ? '⚑ ' : ''}${escapeHtml(item.title)}</div>
        ${renderDivisionDots(item)}
      </div>
    `;
  }

  // Tampilan Anggota Tim: Bersih tanpa bulatan progres divisi
  return `
    <div class="cal-cell-item is-member ${isPendingAcc ? 'is-pending-acc' : ''}">
      <div class="cal-cell-item-top">
        <span class="cal-cat-badge ${catClassOf(item.category)}">${escapeHtml(item.category)}</span>
        ${isPendingAcc ? `<span class="cal-acc-mini-tag">Menunggu ACC</span>` : ''}
      </div>
      <div class="cal-cell-item-title">${escapeHtml(item.title)}</div>
    </div>
  `;
}

function renderMonthly(items, role) {
  const isKetua = role === ROLES.KETUA_TIM;
  const year  = calState.focusDate.getFullYear();
  const month = calState.focusDate.getMonth();
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const monthName = calState.focusDate.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });

  const dayNames = ['Min','Sen','Sel','Rab','Kam','Jum','Sab'];
  const headCells = dayNames.map(d => `<div class="cal-day-name">${d}</div>`).join('');

  let cells = '';
  for (let i = 0; i < firstDay; i++) {
    cells += `<div class="cal-cell empty"></div>`;
  }
  for (let d = 1; d <= daysInMonth; d++) {
    const dateStr = `${year}-${String(month + 1).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
    const dayItems = itemsOnDate(items, dateStr);
    const isToday = isTodayStr(dateStr);
    const hasLate = dayItems.some(i => i.isOverdue);
    const hasAcc = dayItems.some(i => i.status === 'Menunggu ACC Ketua');
    const events = dayItems.slice(0, 2).map(it => renderCellEventCard(it, isKetua)).join('');
    const more = dayItems.length > 2 ? `<div class="cal-more">+${dayItems.length - 2} konten lagi</div>` : '';

    cells += `
      <div
        class="cal-cell cal-date-clickable ${isToday ? 'today' : ''} ${hasLate ? 'has-late' : ''} ${hasAcc ? 'has-pending-acc' : ''}"
        data-cal-date="${dateStr}"
        role="button"
        tabindex="0"
        aria-label="Lihat detail jadwal ${dateStr}${dayItems.length > 0 ? ` (${dayItems.length} konten)` : ' (kosong)'}"
      >
        <div class="cal-cell-top">
          <span class="cal-date-num ${isToday ? 'today-badge' : ''}">${d}</span>
          ${dayItems.length > 0 ? `<span class="cal-count-pill">${dayItems.length} Konten</span>` : ''}
        </div>
        <div class="cal-cell-events">${events}${more}</div>
      </div>
    `;
  }

  return `
    <div class="cal-month-header">
      <button type="button" class="cal-nav-btn" id="cal-prev" aria-label="Bulan sebelumnya">←</button>
      <div style="text-align:center;">
        <strong>${monthName}</strong>
        <div style="font-size:10.5px;color:var(--color-ink-muted);font-weight:500;">
          Klik kotak tanggal untuk membuka detail jadwal · Referensi hari ini: 16 Okt 2026
        </div>
      </div>
      <button type="button" class="cal-nav-btn" id="cal-next" aria-label="Bulan berikutnya">→</button>
    </div>

    ${isKetua ? `
      <div class="cal-legend-bar" aria-label="Legenda warna indikator divisi">
        <span class="cal-legend-label">Indikator Tim:</span>
        ${TEAM_ROLE_DEFS.map(d => `
          <span class="cal-legend-chip">
            <i style="background:${d.color};"></i> ${escapeHtml(d.label)}
          </span>
        `).join('')}
        <span class="cal-legend-sep">·</span>
        <span class="cal-legend-chip"><strong>✓</strong> Selesai</span>
        <span class="cal-legend-chip"><strong>✕</strong> Belum</span>
      </div>
    ` : ''}

    <div class="cal-scroll-wrap">
      <div class="cal-grid-month">
        ${headCells}
        ${cells}
      </div>
    </div>
  `;
}

function renderWeekly(items, role) {
  const isKetua = role === ROLES.KETUA_TIM;
  const base = new Date(calState.focusDate);
  const dow = base.getDay() === 0 ? 6 : base.getDay() - 1;
  base.setDate(base.getDate() - dow);

  const dayNames = ['Sen','Sel','Rab','Kam','Jum','Sab','Min'];
  let cols = '';
  for (let i = 0; i < 7; i++) {
    const d = new Date(base);
    d.setDate(d.getDate() + i);
    const dateStr = formatDateStr(d);
    const dayItems = itemsOnDate(items, dateStr);
    const isToday = isTodayStr(dateStr);
    const events = dayItems.map(it => renderCellEventCard(it, isKetua)).join('') || `<p class="cal-empty-day">—</p>`;

    cols += `
      <div
        class="cal-week-col cal-date-clickable ${isToday ? 'today' : ''}"
        data-cal-date="${dateStr}"
        role="button"
        tabindex="0"
        aria-label="Lihat detail jadwal ${dateStr}"
      >
        <div class="cal-week-head">
          <span class="cal-day-label">${dayNames[i]}</span>
          <span class="cal-date-num ${isToday ? 'today-badge' : ''}">${d.getDate()}</span>
          ${dayItems.length > 0 ? `<span class="cal-count-pill">${dayItems.length} Konten</span>` : ''}
        </div>
        <div class="cal-week-body">${events}</div>
      </div>
    `;
  }

  return `
    <div class="cal-month-header">
      <button type="button" class="cal-nav-btn" id="cal-prev" aria-label="Pekan sebelumnya">←</button>
      <strong>${formatWeekLabel(base)}</strong>
      <button type="button" class="cal-nav-btn" id="cal-next" aria-label="Pekan berikutnya">→</button>
    </div>
    <div class="cal-scroll-wrap">
      <div class="cal-grid-week">${cols}</div>
    </div>
  `;
}

function renderDaily(items, role) {
  const isKetua = role === ROLES.KETUA_TIM;
  const dateStr = formatDateStr(calState.focusDate);
  const pubItems  = items.filter(i => i.pubDate === dateStr).map(i => ({ ...i, slotType: 'Publikasi' }));
  const prodItems = items.filter(i => i.prodDate === dateStr && i.pubDate !== dateStr).map(i => ({ ...i, slotType: 'Produksi' }));
  const dayItems  = [...pubItems, ...prodItems];
  const dateLabel = calState.focusDate.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

  const rows = dayItems.length > 0
    ? dayItems.map(item => `
        <div class="cal-daily-row">
          <div class="cal-daily-time">${item.slotType}</div>
          <div class="cal-daily-card">
            <div class="cal-daily-platform">${escapeHtml(item.platform)} · ${escapeHtml(item.category)}</div>
            <strong>${escapeHtml(item.title)}</strong>
            ${isKetua ? renderDivisionDots(item) : ''}
            <div class="cal-daily-meta">
              <span class="status-pill ${item.statusClass}">${item.isOverdue ? '⚑ ' : ''}${escapeHtml(getDisplayWorkflowStage(item))}</span>
              <button type="button" class="btn-secondary cal-detail-trigger" data-cal-date="${escapeHtml(item.pubDate)}" style="margin-left:auto;padding:4px 10px;font-size:11px;">Lihat Detail</button>
            </div>
          </div>
        </div>
      `).join('')
    : `<div class="cal-empty-state">Tidak ada jadwal produksi atau publikasi pada hari ini.</div>`;

  return `
    <div class="cal-month-header">
      <button type="button" class="cal-nav-btn" id="cal-prev" aria-label="Hari sebelumnya">←</button>
      <strong>${dateLabel}</strong>
      <button type="button" class="cal-nav-btn" id="cal-next" aria-label="Hari berikutnya">→</button>
    </div>
    <div class="cal-daily-list">${rows}</div>
  `;
}

function renderContentList(items, role) {
  const isKetua = role === ROLES.KETUA_TIM;
  if (items.length === 0) {
    return `<div class="cal-empty-state">Tidak ada konten yang cocok dengan filter aktif.</div>`;
  }
  return `
    <div class="table-scroll-wrap">
      <div class="content-list-table">
        <div class="content-list-head">
          <span>JUDUL KONTEN</span>
          <span>PLATFORM</span>
          <span>KATEGORI</span>
          <span>TGL PRODUKSI</span>
          <span>TGL TAYANG</span>
          <span>STATUS</span>
          <span>AKSI</span>
        </div>
        ${items.map(item => `
          <div class="content-list-row">
            <div class="content-list-title">
              ${escapeHtml(item.title)}
              ${isKetua ? renderDivisionDots(item) : ''}
            </div>
            <div><span class="platform-chip ${normalizePlatformClass(item.platform)}">${escapeHtml(item.platform)}</span></div>
            <div class="cl-muted" data-label="Kategori">${escapeHtml(item.category)}</div>
            <div class="cl-muted" data-label="Produksi">${escapeHtml(item.prodDate)}</div>
            <div class="cl-muted ${item.isOverdue ? 'cl-late' : ''}" data-label="Tayang">${escapeHtml(item.pubDate)}</div>
            <div><span class="status-pill ${item.statusClass}">${item.isOverdue ? '⚑ ' : ''}${escapeHtml(getDisplayWorkflowStage(item))}</span></div>
            <div style="display:flex;gap:6px;">
              <button type="button" class="btn-secondary" data-cal-date="${escapeHtml(item.pubDate)}" style="padding:4px 9px;font-size:11px;">
                Detail
              </button>
              <button type="button" class="btn-secondary" data-cal-id="${escapeHtml(item.id)}" style="padding:4px 9px;font-size:11px;">
                ${isKetua ? 'Kelola' : 'Kerja'}
              </button>
            </div>
          </div>
        `).join('')}
      </div>
    </div>
  `;
}

function filterBtn(id, values, active, label) {
  return `
    <div class="filter-group">
      <span class="filter-label">${label}</span>
      <div class="filter-pills" id="${id}">
        ${values.map(v => `
          <button type="button" class="filter-pill ${v === active ? 'active' : ''}" data-filter-group="${id}" data-filter-val="${escapeHtml(v)}">
            ${escapeHtml(v)}
          </button>
        `).join('')}
      </div>
    </div>
  `;
}

export function renderCalendar() {
  const user = getCurrentUser();
  const role = user?.role || ROLES.COPYWRITER;
  const isKetua = role === ROLES.KETUA_TIM;
  const dynamicPlatforms = ['Semua', ...getAllPlatforms()];
  const dynamicCategories = ['Semua', ...getAllCategories()];
  const availableStatuses = getAvailableStatuses(role);
  const activeStatus = availableStatuses.includes(calState.filterStatus) ? calState.filterStatus : availableStatuses[0];

  if (!dynamicPlatforms.includes(calState.filterPlatform)) calState.filterPlatform = 'Semua';
  if (!dynamicCategories.includes(calState.filterCategory)) calState.filterCategory = 'Semua';

  const filtered = applyFilters(calendarItems, role);

  let viewContent = '';
  if (calState.view === 'monthly') viewContent = renderMonthly(filtered, role);
  else if (calState.view === 'weekly') viewContent = renderWeekly(filtered, role);
  else viewContent = renderDaily(filtered, role);

  const activeFiltersCount = [
    calState.filterPlatform !== 'Semua',
    calState.filterCategory !== 'Semua',
    activeStatus !== 'Semua',
  ].filter(Boolean).length;

  const pendingAccCount = calendarItems.filter(i => i.status === 'Menunggu ACC Ketua').length;

  const scopeDesc = isKetua
    ? `Kendali penuh jadwal, progres 4 divisi (✓/✕), dan ACC usulan tim · ${filtered.length} dari ${calendarItems.length} konten${pendingAccCount > 0 ? ` · ${pendingAccCount} menunggu ACC` : ''}`
    : `Jadwal kolaborasi tim (${role}) · Klik kotak tanggal untuk detail brief & inspirasi, atau ajukan usulan jadwal ke Ketua Tim.`;

  return `
    <div class="page-heading">
      <div>
        <div class="eyebrow">WORKSPACE / KALENDER KONTEN (${escapeHtml(role.toUpperCase())})</div>
        <h1>Kalender Konten</h1>
        <p>${escapeHtml(scopeDesc)}</p>
      </div>
      <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;">
        ${activeFiltersCount > 0 ? `<button type="button" class="btn-secondary" id="cal-clear-filters">Hapus filter (${activeFiltersCount})</button>` : ''}
        ${isKetua ? `
          <button type="button" class="btn-primary" id="btn-cal-new"><span>＋</span> Buat Konten / Tugas Baru</button>
        ` : `
          <button type="button" class="btn-primary" id="btn-cal-propose"><span>＋</span> Ajukan Jadwal / Ide</button>
        `}
      </div>
    </div>

    <!-- View Toggle -->
    <div class="cal-view-toggle-bar">
      <div class="view-toggle-group" role="group" aria-label="Pilih tampilan kalender">
        <button type="button" class="view-toggle-btn ${calState.view === 'monthly' ? 'active' : ''}" id="cal-view-monthly" data-cal-view="monthly">Bulanan</button>
        <button type="button" class="view-toggle-btn ${calState.view === 'weekly'  ? 'active' : ''}" id="cal-view-weekly"  data-cal-view="weekly">Mingguan</button>
        <button type="button" class="view-toggle-btn ${calState.view === 'daily'   ? 'active' : ''}" id="cal-view-daily"   data-cal-view="daily">Harian</button>
      </div>
      <span class="filter-summary-chip" style="${activeFiltersCount === 0 ? 'opacity:0.85' : ''}">
        ${activeFiltersCount > 0 ? `${activeFiltersCount} filter aktif` : (isKetua ? 'Mode Pengawasan Ketua Tim' : `Mode Anggota: ${role}`)}
      </span>
    </div>

    <!-- Filter Row (Dynamic Platforms & Categories from localStorage) -->
    <div class="panel" style="margin-bottom:20px; padding: 16px 20px;">
      <div class="filter-row">
        ${filterBtn('cal-filter-platform', dynamicPlatforms,  calState.filterPlatform, 'Platform')}
        ${filterBtn('cal-filter-category', dynamicCategories, calState.filterCategory, 'Kategori')}
        ${filterBtn('cal-filter-status',   availableStatuses, activeStatus,            'Status')}
      </div>
    </div>

    <!-- Calendar View -->
    <div class="panel" style="margin-bottom:20px;">
      <div id="cal-view-container">
        ${viewContent}
      </div>
    </div>

    <!-- Content List Table -->
    <div class="panel" style="margin-bottom:20px;">
      <div class="panel-head">
        <div>
          <h2>Daftar Konten Terjadwal (${escapeHtml(role)})</h2>
          <p>Klik <strong>Detail</strong> untuk melihat tabel progres tanggal terkait, atau <strong>${isKetua ? 'Kelola' : 'Kerja'}</strong> untuk ruang kerja konten.</p>
        </div>
        <span class="demo-badge">${filtered.length} ITEM</span>
      </div>
      ${renderContentList(filtered, role)}
    </div>

    <div class="demo-banner">
      <span class="demo-banner-icon">✳</span>
      <div class="demo-banner-content">
        <strong>Kalender Konten Dinamis & 5 Peran — Simulasi Lokal</strong>
        <p>Platform baru, kategori baru, daftar orang per peran, pengajuan ACC, serta progres divisi tersimpan di <code>localStorage</code> browser.</p>
      </div>
      <span class="demo-badge">SIMULASI</span>
    </div>
  `;
}

export function attachCalendarEvents(renderApp, showToast) {
  document.querySelectorAll('[data-cal-view]').forEach(btn => {
    btn.addEventListener('click', () => {
      calState.view = btn.dataset.calView;
      renderApp();
    });
  });

  document.querySelectorAll('[data-filter-group]').forEach(btn => {
    btn.addEventListener('click', () => {
      const group = btn.dataset.filterGroup;
      const val   = btn.dataset.filterVal;
      if (group === 'cal-filter-platform') calState.filterPlatform = val;
      if (group === 'cal-filter-category') calState.filterCategory = val;
      if (group === 'cal-filter-status')   calState.filterStatus   = val;
      renderApp();
    });
  });

  document.querySelector('#cal-clear-filters')?.addEventListener('click', () => {
    calState.filterPlatform = 'Semua';
    calState.filterCategory = 'Semua';
    calState.filterStatus   = 'Semua';
    renderApp();
  });

  document.querySelector('#cal-prev')?.addEventListener('click', () => {
    const d = new Date(calState.focusDate);
    if (calState.view === 'monthly') d.setMonth(d.getMonth() - 1);
    else if (calState.view === 'weekly') d.setDate(d.getDate() - 7);
    else d.setDate(d.getDate() - 1);
    calState.focusDate = d;
    renderApp();
  });

  document.querySelector('#cal-next')?.addEventListener('click', () => {
    const d = new Date(calState.focusDate);
    if (calState.view === 'monthly') d.setMonth(d.getMonth() + 1);
    else if (calState.view === 'weekly') d.setDate(d.getDate() + 7);
    else d.setDate(d.getDate() + 1);
    calState.focusDate = d;
    renderApp();
  });

  // Klik kotak tanggal -> buka modal detail tanggal berbasis peran
  document.querySelectorAll('[data-cal-date]').forEach(el => {
    const openDetail = () => {
      const dateStr = el.dataset.calDate;
      if (dateStr) {
        openDateScheduleModal(dateStr, renderApp, showToast);
      }
    };
    el.addEventListener('click', (e) => {
      // Jangan bentrok jika mengklik tombol anak data-cal-id
      if (e.target instanceof HTMLElement && e.target.closest('[data-cal-id]')) return;
      openDetail();
    });
    el.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openDetail();
      }
    });
  });

  // Klik tombol Kelola / Kerja pada daftar konten
  document.querySelectorAll('[data-cal-id]').forEach(el => {
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      openContentWorkflowModal(el.dataset.calId, renderApp, showToast);
    });
  });

  document.querySelector('#btn-cal-new')?.addEventListener('click', () => {
    openNewContentModal(renderApp, showToast, formatDateStr(calState.focusDate));
  });

  document.querySelector('#btn-cal-propose')?.addEventListener('click', () => {
    openNewContentModal(renderApp, showToast, formatDateStr(calState.focusDate));
  });
}
