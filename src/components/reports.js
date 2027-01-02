/**
 * Laporan Bulanan Konten & Laporan Kinerja Mandiri — Yayasan Motivator Qur'an
 * - Ketua Tim: Laporan eksekutif lengkap (Daftar Konten, Tahap Produksi, Platform, Produktivitas Tim, Tren Periode)
 *   dengan filter 2 kontrol (Semua Bulan + Pilih Bulan), Ekspor CSV (delimiter `;` + `sep=;`), dan Ekspor PDF Resmi A4 Portrait.
 * - Anggota Tim ("Laporan Saya"): Hanya menampilkan kinerja pribadi (Total Selesai, Tepat Waktu, Terlambat,
 *   % Ketepatan Waktu + progress bar warna Hijau/Kuning/Merah, daftar konten pribadi, & Ekspor PDF).
 */

import {
  ROLES,
  MEMBER_STATUSES,
  KETUA_PIPELINE_STAGES,
  contentItems,
  usersData,
  getCurrentUser,
  getTodayIsoLocal,
  getKetuaStageForItem,
  getSyncedPipelineStatus,
  isPublishedArchived,
  computeMemberPerformance,
} from '../data/mockData.js';
import {
  escapeHtml,
  isValidHttpUrl,
  normalizePlatformClass,
  exportToCSV,
} from '../utils/helpers.js';
import {
  renderMonthYearPicker,
  attachMonthYearPicker,
  formatMonthKeyLabelId,
  extractMonthKeyFromItem,
} from './monthYearPicker.js';

async function loadPdfExporter() {
  const mod = await import('../utils/pdfReport.js');
  return mod.exportExecutiveReportPDF;
}

const MIN_REPORT_DATE = '2020-01-01';
const MAX_REPORT_DATE = '2099-12-31';

let reportState = {
  filterMode: 'all',
  selectedDate: '',
  ketuaListMonth: 'Semua',
  selfMode: 'all',
  selfDate: '',
  selfListMonth: 'Semua',
};

function normalizeReportIsoDate(rawVal) {
  const val = String(rawVal || '').trim();
  const m = val.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return '';
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  if (year < 2020 || year > 2099 || month < 1 || month > 12 || day < 1 || day > 31) {
    return '';
  }
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function getMonthKeyFromDate(dateStr) {
  const m = String(dateStr || '').match(/^(\d{4})-(\d{2})/);
  return m ? `${m[1]}-${m[2]}` : '';
}

function getActiveMonthKey(mode, dateStr) {
  if (mode !== 'date') return '';
  const valid = normalizeReportIsoDate(dateStr) || getTodayIsoLocal();
  return getMonthKeyFromDate(valid);
}

function formatFullDateId(dateStr) {
  const valid = normalizeReportIsoDate(dateStr);
  if (!valid) return 'Semua';
  const [y, mo, d] = valid.split('-').map(Number);
  const dt = new Date(y, mo - 1, d);
  return dt.toLocaleDateString('id-ID', { day: '2-digit', month: 'long', year: 'numeric' });
}

function formatMonthKeyLabel(monthKey) {
  if (!monthKey) return 'Semua';
  const m = String(monthKey).match(/^(\d{4})-(\d{2})$/);
  if (!m) return monthKey;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, 1);
  return d.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
}

function formatActivePeriodLabel(mode, dateStr) {
  if (mode !== 'date') return 'Semua';
  const valid = normalizeReportIsoDate(dateStr) || getTodayIsoLocal();
  return formatFullDateId(valid);
}

function formatShortPeriodLabel(monthKey) {
  const m = String(monthKey).match(/^(\d{4})-(\d{2})$/);
  if (!m) return monthKey || '-';
  const d = new Date(Number(m[1]), Number(m[2]) - 1, 1);
  return d.toLocaleDateString('id-ID', { month: 'short', year: 'numeric' });
}

function getScopedContents(monthKey = getActiveMonthKey(reportState.filterMode, reportState.selectedDate)) {
  if (!monthKey) return [...contentItems];
  return contentItems.filter(i => getMonthKeyFromDate(i.pubDate || i.deadline) === monthKey);
}

function isContentCompleted(item) {
  const st = getKetuaStageForItem(item);
  return st === 'siap' || st === 'published';
}

function computeStatusRows(scoped) {
  const stageRows = KETUA_PIPELINE_STAGES.map(stage => ({
    id: stage.id,
    label: stage.label,
    icon: stage.icon,
    count: scoped.filter(i => getKetuaStageForItem(i) === stage.id).length,
  }));
  const lateCount = scoped.filter(i => Boolean(i.isOverdue) && !isContentCompleted(i)).length;
  return { stageRows, lateCount };
}

function computePlatformRows(scoped) {
  const map = new Map();
  scoped.forEach(item => {
    const plat = String(item.platform || 'Lainnya').trim() || 'Lainnya';
    if (!map.has(plat)) {
      map.set(plat, { platform: plat, planned: 0, done: 0, late: 0, rate: 0 });
    }
    const row = map.get(plat);
    row.planned += 1;
    const done = isContentCompleted(item);
    if (done) row.done += 1;
    if (item.isOverdue && !done) row.late += 1;
  });

  return [...map.values()]
    .map(r => ({
      ...r,
      rate: r.planned > 0 ? Math.round((r.done / r.planned) * 100) : 0,
    }))
    .sort((a, b) => b.planned - a.planned);
}

function computeMemberRows(scoped, monthKey = getActiveMonthKey(reportState.filterMode, reportState.selectedDate)) {
  const activeUsers = usersData.filter(u => u.status === MEMBER_STATUSES.ACTIVE);
  return activeUsers.map(u => {
    const perf = computeMemberPerformance(u, scoped, monthKey ? '' : '');
    return {
      id: u.id,
      name: `${u.name} (${u.role})`,
      rawName: u.name,
      role: u.role,
      initials: u.initials || 'AT',
      avatarClass: u.avatarClass || 'av-sand',
      assigned: perf.totalAssigned,
      done: perf.totalDone,
      ontime: perf.ontimeCount,
      late: perf.lateCount,
      rate: perf.ontimeRate,
      hasEvaluatedData: perf.hasEvaluatedData,
      rateTone: perf.rateTone,
    };
  });
}

function computePeriodRows() {
  const byMonth = new Map();
  contentItems.forEach(item => {
    const mk = getMonthKeyFromDate(item.pubDate || item.deadline);
    if (!mk) return;
    if (!byMonth.has(mk)) {
      byMonth.set(mk, { monthKey: mk, period: formatShortPeriodLabel(mk), total: 0, done: 0 });
    }
    const bucket = byMonth.get(mk);
    bucket.total += 1;
    if (isContentCompleted(item)) bucket.done += 1;
  });

  return [...byMonth.values()].sort((a, b) => a.monthKey.localeCompare(b.monthKey));
}

function progressBar(value, max, colorClass) {
  const safeVal = Number(value) || 0;
  const safeMax = Number(max) > 0 ? Number(max) : 1;
  const pct = Math.min(100, Math.round((safeVal / safeMax) * 100));
  return `
    <div class="report-bar-wrap">
      <div class="report-bar-track">
        <div class="report-bar-fill ${colorClass}" style="width:${pct}%" aria-valuenow="${safeVal}" aria-valuemax="${safeMax}" role="progressbar" aria-label="${safeVal} dari ${safeMax}"></div>
      </div>
      <span class="report-bar-val">${safeVal}</span>
    </div>
  `;
}

function rateRing(rate) {
  const safeRate = Math.max(0, Math.min(100, Number(rate) || 0));
  const deg = Math.round((safeRate / 100) * 360);
  return `
    <div class="rate-ring" style="--ring-deg:${deg}deg;" title="Ketepatan waktu: ${safeRate}%">
      <span class="rate-ring-val">${safeRate}%</span>
    </div>
  `;
}

function renderExportBtnGroup(csvId, pdfId, labelSuffix) {
  return `
    <div style="display:flex;gap:8px;flex-wrap:wrap;">
      <button type="button" class="btn-secondary" id="${csvId}" aria-label="Ekspor CSV ${escapeHtml(labelSuffix)}">Ekspor CSV</button>
      <button type="button" class="btn-primary" id="${pdfId}" aria-label="Ekspor PDF ${escapeHtml(labelSuffix)}" style="padding:7px 12px;font-size:12px;">📄 Ekspor PDF</button>
    </div>
  `;
}

function renderSummaryCards(scoped) {
  const totalPlanned = scoped.length;
  const totalDone = scoped.filter(isContentCompleted).length;
  const totalLate = scoped.filter(i => Boolean(i.isOverdue) && !isContentCompleted(i)).length;
  const archivedCount = scoped.filter(i => isPublishedArchived(i)).length;
  const avgRate = totalPlanned > 0 ? Math.round((totalDone / totalPlanned) * 100) : 0;
  const periodLabel = formatActivePeriodLabel(reportState.filterMode, reportState.selectedDate);

  const cards = [
    { label: 'Total konten direncanakan', value: totalPlanned, kind: 'lavender', icon: '▤', sub: periodLabel },
    { label: 'Konten selesai & tayang', value: totalDone, kind: 'sage', icon: '✓', sub: `${archivedCount} arsip >30 hari` },
    { label: 'Konten terlambat', value: totalLate, kind: 'rose', icon: '⚑', sub: 'Melewati tenggat' },
    { label: 'Tingkat penyelesaian', value: `${avgRate}%`, kind: 'sand', icon: '◷', sub: periodLabel },
  ];

  return `
    <div class="stats-grid" style="margin-bottom:24px;">
      ${cards.map(c => `
        <article class="stat-card">
          <div class="stat-top">
            <span>${escapeHtml(c.label)}</span>
            <span class="stat-icon ${c.kind}">${c.icon}</span>
          </div>
          <div class="stat-value">${escapeHtml(String(c.value))}</div>
          <div class="stat-foot">
            <span class="stat-muted">${escapeHtml(c.sub)}</span>
          </div>
        </article>
      `).join('')}
    </div>
  `;
}

function renderDateFilterBar(mode, dateVal, allBtnId, pickerId, triggerId) {
  const isAll = mode !== 'date';
  const defaultIso = normalizeReportIsoDate(dateVal) || getTodayIsoLocal();
  const activeMonthKey = getActiveMonthKey(mode, defaultIso);
  const activeText = isAll
    ? 'Semua'
    : `${formatFullDateId(defaultIso)} (${formatMonthKeyLabel(activeMonthKey)})`;

  return `
    <div class="panel" style="margin-bottom:20px;padding:14px 18px;">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap;">
        <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
          <span class="filter-label" style="margin:0;">Filter Periode:</span>
          <button
            type="button"
            id="${allBtnId}"
            class="filter-pill ${isAll ? 'active' : ''}"
            aria-pressed="${isAll ? 'true' : 'false'}"
          >
            Semua
          </button>
          <div
            class="filter-pill report-date-pill ${!isAll ? 'active' : ''}"
            style="display:inline-flex;align-items:center;gap:8px;"
          >
            <button
              type="button"
              id="${triggerId}"
              style="background:transparent;border:none;color:inherit;font:inherit;padding:0;cursor:pointer;"
            >Pilih Tanggal:</button>
            <input
              type="date"
              id="${pickerId}"
              class="report-date-input"
              value="${escapeHtml(defaultIso)}"
              min="${MIN_REPORT_DATE}"
              max="${MAX_REPORT_DATE}"
              aria-label="Pilih tanggal laporan"
            />
          </div>
        </div>
        <span class="filter-summary-chip">Periode Aktif: <strong>${escapeHtml(activeText)}</strong></span>
      </div>
    </div>
  `;
}

function getKetuaArchiveFiltered(scoped) {
  const mk = reportState.ketuaListMonth || 'Semua';
  if (mk === 'Semua') return scoped;
  return scoped.filter(item => extractMonthKeyFromItem(item) === mk);
}

function renderMonthlyArchiveReport(scoped) {
  const listMonth = reportState.ketuaListMonth || 'Semua';
  const isListAll = listMonth === 'Semua';
  const archiveItems = getKetuaArchiveFiltered(scoped);
  const publishedScoped = archiveItems.filter(i => getKetuaStageForItem(i) === 'published');
  const archivedScoped = publishedScoped.filter(i => isPublishedArchived(i));
  const pickerLabel = isListAll ? 'Pilih Bulan' : formatMonthKeyLabelId(listMonth);

  return `
    <div class="panel filter-panel-elevated" style="margin-bottom:20px;">
      <div class="panel-head" style="flex-wrap:wrap;gap:12px;align-items:center;">
        <div>
          <h2>Daftar Konten &amp; Arsip Publikasi (&gt; 30 Hari)</h2>
        </div>
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
          <button
            type="button"
            id="btn-ketua-list-all"
            class="filter-pill ${isListAll ? 'active' : ''}"
            aria-pressed="${isListAll ? 'true' : 'false'}"
          >
            Semua
          </button>
          <div class="self-list-myp-wrap">
            ${renderMonthYearPicker({
              id: 'ketua-list-month-picker',
              label: '',
              selectedMonth: isListAll ? 'Semua' : listMonth,
              align: 'right',
            }).replace(escapeHtml(formatMonthKeyLabelId('Semua')), escapeHtml(pickerLabel))}
          </div>
          ${renderExportBtnGroup('btn-export-contents', 'btn-pdf-contents', 'daftar konten')}
        </div>
      </div>

      <div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:14px;">
        <span class="filter-summary-chip">Total: <strong>${archiveItems.length}</strong></span>
        <span class="filter-summary-chip" style="border-color:rgba(16,185,129,0.35);">Sudah Tayang: <strong>${publishedScoped.length}</strong></span>
        <span class="filter-summary-chip" style="border-color:rgba(245,158,11,0.35);">Arsip Otomatis (&gt;30 Hari): <strong>${archivedScoped.length}</strong></span>
      </div>

      ${archiveItems.length === 0 ? `
        <div class="cal-empty-state" style="padding:28px;">
          ${isListAll
            ? 'Belum ada laporan konten untuk bulan ini.'
            : `Belum ada konten untuk bulan ${escapeHtml(formatMonthKeyLabelId(listMonth))}.`}
        </div>
      ` : `
        <div class="table-scroll-wrap">
          <div class="content-list-table">
            <div class="content-list-head" style="grid-template-columns:2.2fr 0.9fr 0.9fr 1fr 1.1fr 1.1fr;">
              <span>JUDUL KONTEN</span>
              <span>PLATFORM</span>
              <span>KATEGORI</span>
              <span>TGL TAYANG</span>
              <span>STATUS</span>
              <span>ARSIP / LINK</span>
            </div>
            ${archiveItems.map(item => {
              const isArch = isPublishedArchived(item);
              const liveUrl = isValidHttpUrl(item.livePostUrl) ? item.livePostUrl : (isValidHttpUrl(item.publishedUrl) ? item.publishedUrl : '');
              return `
                <div class="content-list-row" style="grid-template-columns:2.2fr 0.9fr 0.9fr 1fr 1.1fr 1.1fr;">
                  <div class="content-list-title"><strong>${escapeHtml(item.title)}</strong></div>
                  <div><span class="platform-chip ${normalizePlatformClass(item.platform)}">${escapeHtml(item.platform)}</span></div>
                  <div class="cl-muted">${escapeHtml(item.category)}</div>
                  <div class="cl-muted"><strong>${escapeHtml(item.pubDate || '-')}</strong></div>
                  <div><span class="status-pill ${item.statusClass || 'st-idea'}">${escapeHtml(getSyncedPipelineStatus(item))}</span></div>
                  <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                    ${isArch ? `<span class="demo-badge" style="color:#FDE68A;border-color:rgba(245,158,11,0.35);">ARSIP &gt;30H</span>` : `<span class="cl-muted" style="font-size:11px;">Aktif</span>`}
                    ${liveUrl ? `<a href="${escapeHtml(liveUrl)}" target="_blank" rel="noopener noreferrer" class="wf-ext-link" style="font-size:11px;">Link ↗</a>` : ''}
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      `}
    </div>
  `;
}

function renderStatusBreakdown(scoped) {
  const { stageRows, lateCount } = computeStatusRows(scoped);
  const maxCount = Math.max(1, ...stageRows.map(s => s.count), lateCount);

  return `
    <div class="panel" style="margin-bottom:20px;">
      <div class="panel-head" style="flex-wrap:wrap;gap:10px;">
        <div>
          <h2>Jumlah Konten per Tahap Alur Produksi</h2>
        </div>
        ${renderExportBtnGroup('btn-export-status', 'btn-pdf-status', 'tahap produksi')}
      </div>
      <div class="report-status-grid">
        ${stageRows.map(s => `
          <div class="report-status-card">
            <div class="report-status-top">
              <span>${s.icon} ${escapeHtml(s.label)}</span>
              <strong>${s.count}</strong>
            </div>
            ${progressBar(s.count, maxCount, 'bar-lavender')}
          </div>
        `).join('')}
        <div class="report-status-card">
          <div class="report-status-top">
            <span>⚑ Terlambat</span>
            <strong style="color:var(--color-blush-ink);">${lateCount}</strong>
          </div>
          ${progressBar(lateCount, maxCount, 'bar-blush')}
        </div>
      </div>
    </div>
  `;
}

function renderPlatformReport(scoped) {
  const rows = computePlatformRows(scoped);
  const maxPlanned = Math.max(1, ...rows.map(r => r.planned));

  return `
    <div class="panel" style="margin-bottom:20px;">
      <div class="panel-head" style="flex-wrap:wrap;gap:10px;">
        <div>
          <h2>Performa per Platform</h2>
        </div>
        ${renderExportBtnGroup('btn-export-platform', 'btn-pdf-platform', 'performa platform')}
      </div>
      ${rows.length === 0 ? `
        <div class="cal-empty-state" style="padding:24px;">Belum ada laporan konten untuk bulan ini.</div>
      ` : `
        <div class="table-scroll-wrap">
          <div class="report-platform-table">
            <div class="report-table-head">
              <span>PLATFORM</span>
              <span>DIRENCANAKAN</span>
              <span>SELESAI</span>
              <span>TERLAMBAT</span>
              <span>KETEPATAN WAKTU</span>
            </div>
            ${rows.map(row => `
              <div class="report-table-row">
                <div class="report-cell-primary">
                  <span class="platform-chip ${normalizePlatformClass(row.platform)}">${escapeHtml(row.platform)}</span>
                </div>
                <div data-label="Direncanakan">${progressBar(row.planned, maxPlanned, 'bar-lavender')}</div>
                <div data-label="Selesai">${progressBar(row.done, row.planned, 'bar-sage')}</div>
                <div data-label="Terlambat">${progressBar(row.late, row.planned, 'bar-blush')}</div>
                <div data-label="Ketepatan">${rateRing(row.rate)}</div>
              </div>
            `).join('')}
          </div>
        </div>
      `}
    </div>
  `;
}

function renderMemberReport(scoped) {
  const rows = computeMemberRows(scoped);
  const maxDone = Math.max(1, ...rows.map(m => m.done));

  return `
    <div class="panel" style="margin-bottom:20px;">
      <div class="panel-head" style="flex-wrap:wrap;gap:10px;">
        <div>
          <h2>Produktivitas Anggota Tim</h2>
        </div>
        ${renderExportBtnGroup('btn-export-member', 'btn-pdf-member', 'produktivitas tim')}
      </div>
      ${rows.length === 0 ? `
        <div class="cal-empty-state" style="padding:24px;">Belum ada anggota tim aktif di database.</div>
      ` : `
        <div class="table-scroll-wrap">
          <div class="report-platform-table">
            <div class="report-table-head">
              <span>ANGGOTA</span>
              <span>SELESAI</span>
              <span>TEPAT WAKTU</span>
              <span>TERLAMBAT</span>
              <span>KETEPATAN WAKTU</span>
            </div>
            ${rows.map(row => `
              <div class="report-table-row">
                <div class="user-cell report-cell-primary">
                  <div class="activity-avatar ${escapeHtml(row.avatarClass)}" style="width:28px;height:28px;font-size:10px;">${escapeHtml(row.initials)}</div>
                  <strong style="font-size:12px;">${escapeHtml(row.name)}</strong>
                </div>
                <div data-label="Selesai">${progressBar(row.done, maxDone, 'bar-lavender')}</div>
                <div data-label="Tepat waktu">${progressBar(row.ontime, Math.max(1, row.done), 'bar-sage')}</div>
                <div data-label="Terlambat">${progressBar(row.late, Math.max(1, row.assigned), 'bar-blush')}</div>
                <div data-label="Ketepatan">
                  ${row.hasEvaluatedData ? rateRing(row.rate) : `<span class="cl-muted" style="font-size:11px;">0% · Belum ada data</span>`}
                </div>
              </div>
            `).join('')}
          </div>
        </div>
      `}
    </div>
  `;
}

function renderPeriodReport() {
  const rows = computePeriodRows();
  const maxTotal = Math.max(1, ...rows.map(r => r.total));

  return `
    <div class="panel" style="margin-bottom:20px;">
      <div class="panel-head" style="flex-wrap:wrap;gap:10px;">
        <div>
          <h2>Tren per Periode</h2>
        </div>
        ${renderExportBtnGroup('btn-export-period', 'btn-pdf-period', 'tren periode')}
      </div>
      ${rows.length === 0 ? `
        <div class="cal-empty-state" style="padding:24px;">Belum ada data konten pada periode mana pun.</div>
      ` : `
        <div class="period-chart-wrap">
          <div class="period-legend">
            <span><i class="lg-target" aria-hidden="true"></i> Total Konten</span>
            <span><i class="lg-done-bar" aria-hidden="true"></i> Selesai</span>
          </div>
          ${rows.map(row => {
            const totalPct = Math.round((row.total / maxTotal) * 100);
            const doneRelPct = row.total > 0 ? Math.round((row.done / row.total) * 100) : 0;
            return `
              <div class="period-col">
                <div class="period-bar-group">
                  <div class="period-bar-bg" style="height:${totalPct}%;" title="${escapeHtml(row.period)}: ${row.total} konten">
                    <div class="period-bar-done" style="height:${doneRelPct}%;" title="${row.done} selesai dari ${row.total} (${doneRelPct}%)"></div>
                  </div>
                </div>
                <div class="period-label">${escapeHtml(row.period)}</div>
                <div class="period-sub">${row.done}/${row.total} · ${doneRelPct}%</div>
              </div>
            `;
          }).join('')}
        </div>
      `}
    </div>
  `;
}

export function renderReports() {
  const user = getCurrentUser();
  if (user && user.role !== ROLES.KETUA_TIM) {
    return `
      <div class="placeholder-container">
        <span class="placeholder-badge">AKSES DIBATASI (RBAC)</span>
        <h2>Halaman Khusus Ketua Tim</h2>
        <p>Halaman Laporan tim hanya dapat diakses oleh peran <strong>Ketua Tim</strong>. Anda dapat melihat kinerja pribadi di menu <strong>Laporan Saya</strong>.</p>
        <div class="placeholder-actions">
          <button type="button" class="btn-primary" data-route="Laporan Saya">Buka Laporan Saya →</button>
          <button type="button" class="btn-secondary" data-route="Overview">← Kembali ke Overview</button>
        </div>
      </div>
    `;
  }

  const scoped = getScopedContents();

  return `
    <div class="page-heading">
      <div>
        <h1>Laporan Bulanan Konten</h1>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <button type="button" class="btn-secondary" id="btn-export-all" aria-label="Ekspor CSV daftar konten">Ekspor CSV</button>
        <button type="button" class="btn-primary" id="btn-pdf-all" aria-label="Ekspor PDF Laporan Eksekutif Lengkap">📄 Ekspor PDF Resmi</button>
      </div>
    </div>

    ${renderDateFilterBar(reportState.filterMode, reportState.selectedDate, 'btn-report-all-months', 'report-date-picker', 'btn-report-pick-date')}
    ${renderSummaryCards(scoped)}
    ${renderMonthlyArchiveReport(scoped)}
    ${renderStatusBreakdown(scoped)}
    ${renderPlatformReport(scoped)}
    ${renderMemberReport(scoped)}
    ${renderPeriodReport()}
  `;
}

export function attachReportsEvents(renderApp, showToast) {
  document.querySelector('#btn-ketua-list-all')?.addEventListener('click', () => {
    reportState.ketuaListMonth = 'Semua';
    renderApp();
  });

  attachMonthYearPicker({
    id: 'ketua-list-month-picker',
    selectedMonth: reportState.ketuaListMonth || 'Semua',
    onChange: (nextMonth) => {
      reportState.ketuaListMonth = nextMonth || 'Semua';
      renderApp();
    },
  });

  document.querySelector('#btn-report-all-months')?.addEventListener('click', () => {
    reportState.filterMode = 'all';
    reportState.selectedDate = '';
    renderApp();
  });

  document.querySelector('#btn-report-pick-date')?.addEventListener('click', () => {
    const picker = document.querySelector('#report-date-picker');
    const valid = normalizeReportIsoDate(picker?.value) || getTodayIsoLocal();
    reportState.filterMode = 'date';
    reportState.selectedDate = valid;
    renderApp();
  });

  document.querySelector('#report-date-picker')?.addEventListener('change', (e) => {
    const valid = normalizeReportIsoDate(e.target.value);
    if (!valid) {
      const fallback = getTodayIsoLocal();
      e.target.value = fallback;
      reportState.filterMode = 'date';
      reportState.selectedDate = fallback;
      showToast('Tanggal tidak valid (tahun minimal 2020). Disesuaikan ke tanggal hari ini.');
      renderApp();
      return;
    }
    reportState.filterMode = 'date';
    reportState.selectedDate = valid;
    renderApp();
  });

  const runCsvExport = (filename, headers, rows) => {
    const res = exportToCSV(filename, headers, rows);
    if (!res.ok) {
      showToast(res.error || 'Belum ada data untuk diekspor.');
    } else {
      showToast(`File CSV berhasil diunduh (${filename})`);
    }
  };

  const runPdfExport = async (opts) => {
    try {
      const exportExecutiveReportPDF = await loadPdfExporter();
      const res = exportExecutiveReportPDF(opts);
      if (!res.ok) {
        showToast(res.error || 'Belum ada data untuk diekspor ke PDF.');
      } else {
        showToast(`Laporan PDF resmi berhasil diunduh (${res.filename})`);
      }
    } catch (err) {
      showToast(`Gagal menyiapkan modul PDF: ${err?.message || 'Error'}`);
    }
  };

  const activeMonthKey = getActiveMonthKey(reportState.filterMode, reportState.selectedDate);
  const periodLabel = formatActivePeriodLabel(reportState.filterMode, reportState.selectedDate);
  const fileSlug = reportState.filterMode === 'date' ? (activeMonthKey || 'tanggal') : 'semua';
  const currentUser = getCurrentUser();
  const compiledBy = `Ketua Tim Kreatif — ${currentUser?.name || 'Helza'}`;

  const buildContentsTable = (scoped) => ({
    columns: ['Judul Konten', 'Platform', 'Kategori', 'Tgl Tayang', 'Status', 'Arsip'],
    rows: scoped.map(item => [
      item.title,
      item.platform,
      item.category,
      item.pubDate || '-',
      getSyncedPipelineStatus(item),
      isPublishedArchived(item) ? 'Arsip >30 Hari' : 'Aktif',
    ]),
  });

  const exportDaftarKontenCsv = () => {
    const scoped = getKetuaArchiveFiltered(getScopedContents());
    const listMonthSlug = reportState.ketuaListMonth && reportState.ketuaListMonth !== 'Semua'
      ? reportState.ketuaListMonth
      : fileSlug;
    const rows = scoped.map(item => [
      item.title,
      item.platform,
      item.category,
      item.prodDate || '-',
      item.pubDate || '-',
      getSyncedPipelineStatus(item),
      isPublishedArchived(item) ? 'Arsip >30 Hari' : 'Aktif',
      item.livePostUrl || item.publishedUrl || '-',
    ]);
    runCsvExport(
      `laporan-daftar-konten-${listMonthSlug}.csv`,
      ['Judul Konten', 'Platform', 'Kategori', 'Tgl Produksi', 'Tgl Tayang', 'Status', 'Arsip', 'Link Tayang'],
      rows
    );
  };

  document.querySelector('#btn-export-all')?.addEventListener('click', exportDaftarKontenCsv);
  document.querySelector('#btn-export-contents')?.addEventListener('click', exportDaftarKontenCsv);

  // Ekspor PDF Lengkap (Semua Bagian)
  document.querySelector('#btn-pdf-all')?.addEventListener('click', () => {
    const scoped = getScopedContents();
    const members = computeMemberRows(scoped);
    const platforms = computePlatformRows(scoped);
    const { stageRows, lateCount } = computeStatusRows(scoped);
    const periods = computePeriodRows();
    const totalDone = scoped.filter(isContentCompleted).length;
    const totalLate = scoped.filter(i => Boolean(i.isOverdue) && !isContentCompleted(i)).length;
    const avgRate = scoped.length > 0 ? Math.round((totalDone / scoped.length) * 100) : 0;

    runPdfExport({
      title: 'Laporan Eksekutif Produksi & Kinerja Tim Kreatif',
      subtitle: 'Rekapitulasi Resmi Konten, Platform, Produktivitas Anggota, dan Tren Bulanan',
      periodLabel,
      compiledBy,
      filename: `laporan-eksekutif-ymq-${fileSlug}.pdf`,
      kpis: [
        { label: 'Total Anggota', value: members.length },
        { label: 'Total Konten', value: scoped.length },
        { label: 'Selesai / Tayang', value: totalDone },
        { label: 'Terlambat', value: totalLate },
        { label: 'Ketepatan Rata-rata', value: `${avgRate}%` },
      ],
      sections: [
        {
          heading: 'Produktivitas Anggota Tim',
          columns: ['Nama Anggota', 'Role', 'Selesai', 'Tepat Waktu', 'Terlambat', 'Ketepatan Waktu'],
          rows: members.map(r => [r.rawName, r.role, r.done, r.ontime, r.late, `${r.rate}%`]),
        },
        {
          heading: 'Performa per Platform',
          columns: ['Platform', 'Direncanakan', 'Selesai', 'Terlambat', 'Ketepatan Waktu'],
          rows: platforms.map(r => [r.platform, r.planned, r.done, r.late, `${r.rate}%`]),
        },
        {
          heading: 'Jumlah Konten per Tahap Alur Produksi',
          columns: ['Tahap Produksi', 'Jumlah Konten'],
          rows: [...stageRows.map(s => [s.label, s.count]), ['Terlambat', lateCount]],
        },
        {
          heading: 'Tren per Periode',
          columns: ['Periode', 'Total Konten', 'Selesai', 'Tingkat Penyelesaian'],
          rows: periods.map(r => [r.period, r.total, r.done, `${r.total > 0 ? Math.round((r.done / r.total) * 100) : 0}%`]),
        },
        {
          heading: 'Daftar Konten & Arsip Publikasi',
          ...buildContentsTable(scoped),
        },
      ],
    });
  });

  document.querySelector('#btn-pdf-contents')?.addEventListener('click', () => {
    const scoped = getKetuaArchiveFiltered(getScopedContents());
    const listMonth = reportState.ketuaListMonth || 'Semua';
    const listPeriodLabel = listMonth !== 'Semua' ? formatMonthKeyLabelId(listMonth) : periodLabel;
    const listSlug = listMonth !== 'Semua' ? listMonth : fileSlug;
    const done = scoped.filter(isContentCompleted).length;
    const late = scoped.filter(i => Boolean(i.isOverdue) && !isContentCompleted(i)).length;
    const arch = scoped.filter(i => isPublishedArchived(i)).length;
    const tbl = buildContentsTable(scoped);
    runPdfExport({
      title: `Laporan Daftar Konten & Arsip Publikasi${listMonth !== 'Semua' ? ` — ${listPeriodLabel}` : ''}`,
      subtitle: 'Daftar lengkap jadwal konten dan arsip publikasi lebih dari 30 hari',
      periodLabel: listPeriodLabel,
      compiledBy,
      filename: `laporan-daftar-konten-${listSlug}.pdf`,
      kpis: [
        { label: 'Total Konten', value: scoped.length },
        { label: 'Selesai / Tayang', value: done },
        { label: 'Terlambat', value: late },
        { label: 'Arsip >30 Hari', value: arch },
      ],
      columns: tbl.columns,
      rows: tbl.rows,
    });
  });

  document.querySelector('#btn-export-status')?.addEventListener('click', () => {
    const scoped = getScopedContents();
    const { stageRows, lateCount } = computeStatusRows(scoped);
    runCsvExport('laporan-tahap-produksi.csv', ['Tahap Produksi', 'Jumlah Konten'], [
      ...stageRows.map(s => [s.label, s.count]),
      ['Terlambat', lateCount],
    ]);
  });

  document.querySelector('#btn-pdf-status')?.addEventListener('click', () => {
    const scoped = getScopedContents();
    const { stageRows, lateCount } = computeStatusRows(scoped);
    runPdfExport({
      title: 'Laporan Jumlah Konten per Tahap Produksi',
      subtitle: 'Distribusi status konten berdasarkan papan Alur Produksi aktif',
      periodLabel,
      compiledBy,
      filename: `laporan-tahap-produksi-${fileSlug}.pdf`,
      kpis: [
        { label: 'Total Konten', value: scoped.length },
        { label: 'Siap / Tayang', value: scoped.filter(isContentCompleted).length },
        { label: 'Terlambat', value: lateCount },
      ],
      columns: ['Tahap Alur Produksi', 'Jumlah Konten'],
      rows: [...stageRows.map(s => [s.label, s.count]), ['Terlambat', lateCount]],
    });
  });

  document.querySelector('#btn-export-platform')?.addEventListener('click', () => {
    const rows = computePlatformRows(getScopedContents()).map(r => [r.platform, r.planned, r.done, r.late, `${r.rate}%`]);
    runCsvExport('laporan-performa-platform.csv', ['Platform', 'Direncanakan', 'Selesai', 'Terlambat', 'Ketepatan Waktu'], rows);
  });

  document.querySelector('#btn-pdf-platform')?.addEventListener('click', () => {
    const scoped = getScopedContents();
    const platRows = computePlatformRows(scoped);
    const totalDone = platRows.reduce((s, r) => s + r.done, 0);
    const totalLate = platRows.reduce((s, r) => s + r.late, 0);
    const avgRate = platRows.length > 0 ? Math.round(platRows.reduce((s, r) => s + r.rate, 0) / platRows.length) : 0;
    runPdfExport({
      title: 'Laporan Performa Konten per Platform',
      subtitle: 'Evaluasi capaian produksi pada kanal media sosial YMQ',
      periodLabel,
      compiledBy,
      filename: `laporan-performa-platform-${fileSlug}.pdf`,
      kpis: [
        { label: 'Jumlah Platform', value: platRows.length },
        { label: 'Direncanakan', value: scoped.length },
        { label: 'Selesai', value: totalDone },
        { label: 'Terlambat', value: totalLate },
        { label: 'Rata-rata Rate', value: `${avgRate}%` },
      ],
      columns: ['Platform', 'Direncanakan', 'Selesai', 'Terlambat', 'Ketepatan Waktu'],
      rows: platRows.map(r => [r.platform, r.planned, r.done, r.late, `${r.rate}%`]),
    });
  });

  document.querySelector('#btn-export-member')?.addEventListener('click', () => {
    const rows = computeMemberRows(getScopedContents()).map(r => [r.rawName, r.role, r.done, r.ontime, r.late, `${r.rate}%`]);
    runCsvExport('laporan-produktivitas-tim.csv', ['Nama Anggota', 'Role', 'Selesai', 'Tepat Waktu', 'Terlambat', 'Ketepatan Waktu'], rows);
  });

  document.querySelector('#btn-pdf-member')?.addEventListener('click', () => {
    const scoped = getScopedContents();
    const members = computeMemberRows(scoped);
    const sumDone = members.reduce((s, r) => s + r.done, 0);
    const sumOntime = members.reduce((s, r) => s + r.ontime, 0);
    const sumLate = members.reduce((s, r) => s + r.late, 0);
    const evaluated = members.filter(m => m.hasEvaluatedData);
    const avgRate = evaluated.length > 0
      ? Math.round(evaluated.reduce((s, r) => s + r.rate, 0) / evaluated.length)
      : 0;
    runPdfExport({
      title: 'Laporan Produktivitas Tim Kreatif',
      subtitle: 'Evaluasi ketepatan waktu dan capaian produksi seluruh anggota tim aktif',
      periodLabel,
      compiledBy,
      filename: `laporan-produktivitas-tim-${fileSlug}.pdf`,
      kpis: [
        { label: 'Total Anggota', value: members.length },
        { label: 'Total Selesai', value: sumDone },
        { label: 'Tepat Waktu', value: sumOntime },
        { label: 'Terlambat', value: sumLate },
        { label: 'Rata-rata Ketepatan', value: `${avgRate}%` },
      ],
      columns: ['Nama Anggota', 'Role / Divisi', 'Selesai', 'Tepat Waktu', 'Terlambat', 'Ketepatan Waktu'],
      rows: members.map(r => [r.rawName, r.role, r.done, r.ontime, r.late, `${r.rate}%`]),
    });
  });

  document.querySelector('#btn-export-period')?.addEventListener('click', () => {
    const rows = computePeriodRows().map(r => [r.period, r.total, r.done, `${r.total > 0 ? Math.round((r.done / r.total) * 100) : 0}%`]);
    runCsvExport('laporan-tren-periode.csv', ['Periode', 'Total Konten', 'Selesai', 'Tingkat Penyelesaian'], rows);
  });

  document.querySelector('#btn-pdf-period')?.addEventListener('click', () => {
    const periods = computePeriodRows();
    const sumTotal = periods.reduce((s, r) => s + r.total, 0);
    const sumDone = periods.reduce((s, r) => s + r.done, 0);
    const avgRate = sumTotal > 0 ? Math.round((sumDone / sumTotal) * 100) : 0;
    runPdfExport({
      title: 'Laporan Tren Produksi Konten per Periode',
      subtitle: 'Perbandingan total perencanaan vs realisasi penyelesaian antar bulan',
      periodLabel: 'Seluruh Periode Tercatat',
      compiledBy,
      filename: 'laporan-tren-periode-ymq.pdf',
      kpis: [
        { label: 'Jumlah Periode', value: periods.length },
        { label: 'Total Konten', value: sumTotal },
        { label: 'Total Selesai', value: sumDone },
        { label: 'Rata-rata Selesai', value: `${avgRate}%` },
      ],
      columns: ['Periode', 'Total Konten', 'Selesai', 'Tingkat Penyelesaian'],
      rows: periods.map(r => [r.period, r.total, r.done, `${r.total > 0 ? Math.round((r.done / r.total) * 100) : 0}%`]),
    });
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// Laporan Kinerja Mandiri untuk Anggota Tim ("Laporan Saya") — RBAC Pribadi
// ─────────────────────────────────────────────────────────────────────────────

function getRateBarStyle(tone) {
  if (tone === 'green') return { barBg: '#10B981', text: '#6EE7B7', label: 'Sangat Baik (≥ 85%)' };
  if (tone === 'amber') return { barBg: '#F59E0B', text: '#FDE68A', label: 'Cukup Baik (60–84%)' };
  if (tone === 'red') return { barBg: '#EF4444', text: '#FCA5A5', label: 'Perlu Ditingkatkan (< 60%)' };
  return { barBg: 'rgba(255,255,255,0.22)', text: 'rgba(255,255,255,0.65)', label: 'Belum ada data evaluasi' };
}

export function renderMemberSelfReport() {
  const user = getCurrentUser();
  if (!user) return '';

  const activeSelfMonth = getActiveMonthKey(reportState.selfMode, reportState.selfDate);
  const perf = computeMemberPerformance(user, contentItems, activeSelfMonth);
  const rateStyle = getRateBarStyle(perf.rateTone);
  const periodLabel = formatActivePeriodLabel(reportState.selfMode, reportState.selfDate);
  const listFilterMonth = reportState.selfListMonth || 'Semua';
  const filteredSelfItems = listFilterMonth === 'Semua'
    ? perf.items
    : perf.items.filter(it => extractMonthKeyFromItem(it) === listFilterMonth);
  const isSelfListAll = listFilterMonth === 'Semua';
  const selfListPickerLabel = isSelfListAll ? 'Pilih Bulan' : formatMonthKeyLabelId(listFilterMonth);

  return `
    <div class="page-heading">
      <div>
        <h1>Laporan Kinerja Saya</h1>
      </div>
      <button type="button" class="btn-primary" id="btn-self-pdf" aria-label="Ekspor PDF Laporan Kinerja Pribadi">📄 Ekspor PDF</button>
    </div>

    ${renderDateFilterBar(reportState.selfMode, reportState.selfDate, 'btn-self-all-months', 'self-date-picker', 'btn-self-pick-date')}

    <!-- KPI Ringkasan Pribadi -->
    <div class="stats-grid" style="margin-bottom:20px;">
      <article class="stat-card">
        <div class="stat-top">
          <span>Total Konten Selesai</span>
          <span class="stat-icon sage">✓</span>
        </div>
        <div class="stat-value">${perf.totalDone}</div>
        <div class="stat-foot"><span class="stat-muted">dari ${perf.totalAssigned} konten ditugaskan</span></div>
      </article>

      <article class="stat-card">
        <div class="stat-top">
          <span>Tepat Waktu</span>
          <span class="stat-icon lavender">⏱</span>
        </div>
        <div class="stat-value" style="color:#6EE7B7;">${perf.ontimeCount}</div>
        <div class="stat-foot"><span class="stat-muted">${perf.ontimePct}% dari tugas terevaluasi</span></div>
      </article>

      <article class="stat-card">
        <div class="stat-top">
          <span>Terlambat</span>
          <span class="stat-icon rose">⚑</span>
        </div>
        <div class="stat-value" style="color:#FCA5A5;">${perf.lateCount}</div>
        <div class="stat-foot"><span class="stat-muted">${perf.latePct}% dari tugas terevaluasi</span></div>
      </article>

      <article class="stat-card">
        <div class="stat-top">
          <span>Ketepatan Waktu</span>
          <span class="stat-icon sand">★</span>
        </div>
        <div class="stat-value" style="color:${rateStyle.text};">${perf.ontimeRate}%</div>
        <div class="stat-foot"><span class="stat-muted">${escapeHtml(rateStyle.label)}</span></div>
      </article>
    </div>

    <!-- Progress Bar Ketepatan Waktu -->
    <div class="panel" style="margin-bottom:20px;padding:18px 20px;">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:10px;flex-wrap:wrap;">
        <div>
          <strong style="font-size:14px;color:var(--color-ink);">Persentase Ketepatan Waktu (On-Time Rate)</strong>
          <div style="font-size:11.5px;color:var(--color-ink-muted);margin-top:2px;">
            ${escapeHtml(user.name)} · ${escapeHtml(user.role)} · ${escapeHtml(periodLabel)}
          </div>
        </div>
        <strong style="font-size:18px;color:${rateStyle.text};">${perf.ontimeRate}%</strong>
      </div>

      <div style="width:100%;height:12px;border-radius:999px;background:rgba(255,255,255,0.09);overflow:hidden;border:1px solid rgba(255,255,255,0.1);">
        <div style="width:${perf.ontimeRate}%;height:100%;background:${rateStyle.barBg};border-radius:999px;transition:width 0.35s ease;"></div>
      </div>

      ${!perf.hasEvaluatedData ? `
        <div style="margin-top:10px;font-size:12px;color:var(--color-ink-muted);">
          ℹ <strong>Belum ada data evaluasi</strong> untuk periode ${escapeHtml(periodLabel)}. Statistik akan terhitung otomatis setelah tugas Anda selesai dikerjakan.
        </div>
      ` : ''}
    </div>

    <!-- Tabel Konten Milik Anggota -->
    <div class="panel filter-panel-elevated" style="margin-bottom:20px;">
      <div class="panel-head" style="flex-wrap:wrap;gap:12px;align-items:center;">
        <div>
          <h2>Daftar Konten Saya (${filteredSelfItems.length})</h2>
        </div>
        <div class="self-list-filter-controls" style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
          <button
            type="button"
            id="btn-self-list-all"
            class="filter-pill ${isSelfListAll ? 'active' : ''}"
            aria-pressed="${isSelfListAll ? 'true' : 'false'}"
          >
            Semua
          </button>
          <div class="self-list-myp-wrap">
            ${renderMonthYearPicker({
              id: 'self-list-month-picker',
              label: '',
              selectedMonth: isSelfListAll ? 'Semua' : listFilterMonth,
              align: 'right',
            }).replace(escapeHtml(formatMonthKeyLabelId('Semua')), escapeHtml(selfListPickerLabel))}
          </div>
        </div>
      </div>

      ${filteredSelfItems.length === 0 ? `
        <div class="cal-empty-state" style="padding:28px;">
          ${isSelfListAll
            ? 'Belum ada data evaluasi konten untuk periode ini.'
            : `Belum ada konten untuk bulan ${escapeHtml(formatMonthKeyLabelId(listFilterMonth))}.`}
        </div>
      ` : `
        <div class="table-scroll-wrap">
          <div class="content-list-table">
            <div class="content-list-head" style="grid-template-columns:2.2fr 1fr 1fr 1.1fr 1fr;">
              <span>JUDUL KONTEN</span>
              <span>PLATFORM</span>
              <span>TGL TAYANG</span>
              <span>STATUS PROGRES</span>
              <span>EVALUASI</span>
            </div>
            ${filteredSelfItems.map(it => {
              const evalCls = it.evalStatus === 'Tepat Waktu'
                ? 'st-personal-done'
                : it.evalStatus === 'Terlambat'
                  ? 'st-personal-revision'
                  : 'st-personal-progress';
              return `
                <div class="content-list-row" style="grid-template-columns:2.2fr 1fr 1fr 1.1fr 1fr;">
                  <div class="content-list-title"><strong>${escapeHtml(it.title)}</strong></div>
                  <div><span class="platform-chip ${normalizePlatformClass(it.platform)}">${escapeHtml(it.platform)}</span></div>
                  <div class="cl-muted"><strong>${escapeHtml(it.pubDate)}</strong></div>
                  <div><span class="status-pill st-idea">${escapeHtml(it.workflowStatus)}</span></div>
                  <div><span class="status-pill ${evalCls}">${escapeHtml(it.evalStatus)}</span></div>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      `}
    </div>
  `;
}

export function attachMemberSelfReportEvents(renderApp, showToast) {
  document.querySelector('#btn-self-all-months')?.addEventListener('click', () => {
    reportState.selfMode = 'all';
    reportState.selfDate = '';
    renderApp();
  });

  document.querySelector('#btn-self-pick-date')?.addEventListener('click', () => {
    const picker = document.querySelector('#self-date-picker');
    const valid = normalizeReportIsoDate(picker?.value) || getTodayIsoLocal();
    reportState.selfMode = 'date';
    reportState.selfDate = valid;
    renderApp();
  });

  document.querySelector('#self-date-picker')?.addEventListener('change', (e) => {
    const valid = normalizeReportIsoDate(e.target.value);
    if (!valid) {
      const fallback = getTodayIsoLocal();
      e.target.value = fallback;
      reportState.selfMode = 'date';
      reportState.selfDate = fallback;
      showToast('Tanggal tidak valid (tahun minimal 2020). Disesuaikan ke tanggal hari ini.');
      renderApp();
      return;
    }
    reportState.selfMode = 'date';
    reportState.selfDate = valid;
    renderApp();
  });

  document.querySelector('#btn-self-list-all')?.addEventListener('click', () => {
    reportState.selfListMonth = 'Semua';
    renderApp();
  });

  attachMonthYearPicker({
    id: 'self-list-month-picker',
    selectedMonth: reportState.selfListMonth || 'Semua',
    onChange: (nextMonth) => {
      reportState.selfListMonth = nextMonth || 'Semua';
      renderApp();
    },
  });

  document.querySelector('#btn-self-pdf')?.addEventListener('click', async () => {
    const user = getCurrentUser();
    if (!user) return;
    const activeSelfMonth = getActiveMonthKey(reportState.selfMode, reportState.selfDate);
    const perf = computeMemberPerformance(user, contentItems, activeSelfMonth);
    const periodLabel = formatActivePeriodLabel(reportState.selfMode, reportState.selfDate);
    try {
      const exportExecutiveReportPDF = await loadPdfExporter();
      const res = exportExecutiveReportPDF({
        title: `Laporan Kinerja Pribadi — ${user.name}`,
        subtitle: `Evaluasi Ketepatan Waktu & Daftar Konten (${user.role})`,
        periodLabel,
        compiledBy: `${user.role} — ${user.name}`,
        filename: `laporan-kinerja-${user.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${activeSelfMonth || 'semua'}.pdf`,
        kpis: [
          { label: 'Ditugaskan', value: perf.totalAssigned },
          { label: 'Total Selesai', value: perf.totalDone },
          { label: 'Tepat Waktu', value: `${perf.ontimeCount} (${perf.ontimePct}%)` },
          { label: 'Terlambat', value: `${perf.lateCount} (${perf.latePct}%)` },
          { label: 'Ketepatan Waktu', value: `${perf.ontimeRate}%` },
        ],
        columns: ['Judul Konten', 'Platform', 'Kategori', 'Tgl Tayang', 'Status', 'Evaluasi'],
        rows: perf.items.map(it => [it.title, it.platform, it.category, it.pubDate, it.workflowStatus, it.evalStatus]),
      });
      if (!res.ok) {
        showToast(res.error || 'Belum ada data evaluasi untuk diekspor ke PDF.');
      } else {
        showToast(`Laporan PDF kinerja Anda berhasil diunduh (${res.filename})`);
      }
    } catch (err) {
      showToast(`Gagal menyiapkan modul PDF: ${err?.message || 'Error'}`);
    }
  });
}
