/**
 * Laporan Bulanan Konten (100% Data Dinamis dari Database + Ekspor CSV Nyata)
 * - Filter 2 kontrol dinamis: tombol "Semua Bulan" & pemilih bulan (<input type="month">).
 * - Seluruh metrik (Tahap Produksi, Platform, Produktivitas Anggota Tim termasuk user baru seperti zaza,
 *   Tren per Periode, dan Arsip Publikasi > 30 hari) dihitung langsung dari data konten & users aktif.
 * - Semua tombol "Ekspor CSV" mengunduh file CSV UTF-8 + BOM (\uFEFF) siap buka di Excel.
 */

import {
  ROLES,
  MEMBER_STATUSES,
  TEAM_ROLE_DEFS,
  KETUA_PIPELINE_STAGES,
  contentItems,
  usersData,
  getCurrentUser,
  getRoleKeyForRole,
  getKetuaStageForItem,
  getSyncedPipelineStatus,
  isPublishedArchived,
} from '../data/mockData.js';
import {
  escapeHtml,
  isValidHttpUrl,
  normalizePlatformClass,
  exportToCSV,
} from '../utils/helpers.js';

let reportState = {
  // '' berarti "Semua Bulan"; 'YYYY-MM' berarti bulan tertentu yang dipilih user
  selectedMonth: '',
};

function getMonthKeyFromDate(dateStr) {
  const m = String(dateStr || '').match(/^(\d{4})-(\d{2})/);
  return m ? `${m[1]}-${m[2]}` : '';
}

function formatMonthKeyLabel(monthKey) {
  if (!monthKey) return 'Semua Bulan';
  const m = String(monthKey).match(/^(\d{4})-(\d{2})$/);
  if (!m) return monthKey;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, 1);
  return d.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
}

function formatShortPeriodLabel(monthKey) {
  const m = String(monthKey).match(/^(\d{4})-(\d{2})$/);
  if (!m) return monthKey || '-';
  const d = new Date(Number(m[1]), Number(m[2]) - 1, 1);
  return d.toLocaleDateString('id-ID', { month: 'short', year: 'numeric' });
}

function getScopedContents() {
  if (!reportState.selectedMonth) return [...contentItems];
  return contentItems.filter(i => getMonthKeyFromDate(i.pubDate || i.deadline) === reportState.selectedMonth);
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

/**
 * Hitung produktivitas seluruh anggota tim aktif langsung dari `usersData` (tabel `users` MySQL)
 * & konten pada periode terpilih — termasuk anggota baru seperti "zaza" (0 jika belum ada tugas selesai).
 */
function computeMemberRows(scoped) {
  const activeUsers = usersData.filter(u => u.status === MEMBER_STATUSES.ACTIVE);

  return activeUsers.map(u => {
    const nameLower = String(u.name || '').trim().toLowerCase();
    const roleKey = getRoleKeyForRole(u.role);
    let assignedCount = 0;
    let doneCount = 0;
    let lateCount = 0;

    scoped.forEach(item => {
      if (u.role === ROLES.KETUA_TIM) {
        const isOwner = String(item.owner || '').trim().toLowerCase() === nameLower;
        const isTalentSlot = String(item.assignedTeam?.talent?.assignee || '').trim().toLowerCase() === nameLower && item.assignedTeam?.talent?.enabled;
        if (isOwner || isTalentSlot) {
          assignedCount += 1;
          if (isContentCompleted(item)) doneCount += 1;
          if (item.isOverdue && !isContentCompleted(item)) lateCount += 1;
        }
        return;
      }

      // Cek penugasan di slot divisi manapun berdasarkan nama orang
      const matchedSlots = TEAM_ROLE_DEFS.filter(d => {
        const sl = item.assignedTeam?.[d.key];
        return sl?.enabled && String(sl.assignee || '').trim().toLowerCase() === nameLower;
      });

      const legacyMatch =
        (roleKey === 'copywriter' && String(item.assigneeCopywriter || '').trim().toLowerCase() === nameLower) ||
        (roleKey === 'editor' && String(item.assigneeEditor || '').trim().toLowerCase() === nameLower);

      if (matchedSlots.length > 0) {
        assignedCount += 1;
        const allMySlotsDone = matchedSlots.every(d => Boolean(item.assignedTeam?.[d.key]?.done));
        if (allMySlotsDone || isContentCompleted(item)) {
          doneCount += 1;
        } else if (item.isOverdue) {
          lateCount += 1;
        }
      } else if (legacyMatch) {
        assignedCount += 1;
        if (isContentCompleted(item)) doneCount += 1;
        else if (item.isOverdue) lateCount += 1;
      }
    });

    const ontimeCount = Math.max(0, doneCount - lateCount);
    const rate = assignedCount > 0 ? Math.round((doneCount / assignedCount) * 100) : 0;

    return {
      id: u.id,
      name: `${u.name} (${u.role})`,
      rawName: u.name,
      role: u.role,
      initials: u.initials || 'AT',
      avatarClass: u.avatarClass || 'av-sand',
      assigned: assignedCount,
      done: doneCount,
      ontime: ontimeCount,
      late: lateCount,
      rate,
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

function renderSummaryCards(scoped) {
  const totalPlanned = scoped.length;
  const totalDone = scoped.filter(isContentCompleted).length;
  const totalLate = scoped.filter(i => Boolean(i.isOverdue) && !isContentCompleted(i)).length;
  const archivedCount = scoped.filter(i => isPublishedArchived(i)).length;
  const avgRate = totalPlanned > 0 ? Math.round((totalDone / totalPlanned) * 100) : 0;
  const periodLabel = formatMonthKeyLabel(reportState.selectedMonth);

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

function renderMonthlyFilterBar() {
  const isAll = !reportState.selectedMonth;
  return `
    <div class="panel" style="margin-bottom:20px;padding:14px 18px;">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap;">
        <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
          <span class="filter-label" style="margin:0;">Filter Periode:</span>
          <button
            type="button"
            id="btn-report-all-months"
            class="filter-pill ${isAll ? 'active' : ''}"
            aria-pressed="${isAll ? 'true' : 'false'}"
          >
            Semua Bulan
          </button>
          <label
            for="report-month-picker"
            class="filter-pill ${!isAll ? 'active' : ''}"
            style="display:inline-flex;align-items:center;gap:8px;cursor:pointer;"
          >
            <span>Pilih Bulan:</span>
            <input
              type="month"
              id="report-month-picker"
              value="${escapeHtml(reportState.selectedMonth)}"
              aria-label="Pilih bulan laporan"
              style="background:transparent;border:none;color:inherit;font:inherit;font-size:12px;cursor:pointer;outline:none;"
            />
          </label>
        </div>
        <span class="filter-summary-chip">Periode Aktif: <strong>${escapeHtml(formatMonthKeyLabel(reportState.selectedMonth))}</strong></span>
      </div>
    </div>
  `;
}

function renderMonthlyArchiveReport(scoped) {
  const publishedScoped = scoped.filter(i => getKetuaStageForItem(i) === 'published');
  const archivedScoped = publishedScoped.filter(i => isPublishedArchived(i));

  return `
    <div class="panel" style="margin-bottom:20px;">
      <div class="panel-head" style="flex-wrap:wrap;gap:12px;">
        <div>
          <h2>Daftar Konten &amp; Arsip Publikasi (&gt; 30 Hari)</h2>
        </div>
        <button type="button" class="btn-secondary" id="btn-export-contents" aria-label="Ekspor CSV daftar konten">Ekspor CSV</button>
      </div>

      <div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:14px;">
        <span class="filter-summary-chip">Total: <strong>${scoped.length}</strong></span>
        <span class="filter-summary-chip" style="border-color:rgba(16,185,129,0.35);">Sudah Tayang: <strong>${publishedScoped.length}</strong></span>
        <span class="filter-summary-chip" style="border-color:rgba(245,158,11,0.35);">Arsip Otomatis (&gt;30 Hari): <strong>${archivedScoped.length}</strong></span>
      </div>

      ${scoped.length === 0 ? `
        <div class="cal-empty-state" style="padding:28px;">Belum ada laporan konten untuk bulan ini.</div>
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
            ${scoped.map(item => {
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
      <div class="panel-head">
        <div>
          <h2>Jumlah Konten per Tahap Alur Produksi</h2>
        </div>
        <button type="button" class="btn-secondary" id="btn-export-status" aria-label="Ekspor CSV tahap produksi">Ekspor CSV</button>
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
      <div class="panel-head">
        <div>
          <h2>Performa per Platform</h2>
        </div>
        <button type="button" class="btn-secondary" id="btn-export-platform" aria-label="Ekspor CSV performa platform">Ekspor CSV</button>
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
      <div class="panel-head">
        <div>
          <h2>Produktivitas Anggota Tim</h2>
        </div>
        <button type="button" class="btn-secondary" id="btn-export-member" aria-label="Ekspor CSV produktivitas tim">Ekspor CSV</button>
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
                <div data-label="Ketepatan">${rateRing(row.rate)}</div>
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
      <div class="panel-head">
        <div>
          <h2>Tren per Periode</h2>
        </div>
        <button type="button" class="btn-secondary" id="btn-export-period" aria-label="Ekspor CSV tren periode">Ekspor CSV</button>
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
        <p>Halaman Laporan hanya dapat diakses oleh peran <strong>Ketua Tim</strong>.</p>
        <div class="placeholder-actions">
          <button type="button" class="btn-primary" data-route="Overview">← Kembali ke Overview</button>
        </div>
      </div>
    `;
  }

  const scoped = getScopedContents();

  return `
    <div class="page-heading">
      <div>
        <div class="eyebrow">WORKSPACE / LAPORAN</div>
        <h1>Laporan Bulanan Konten</h1>
      </div>
      <button type="button" class="btn-primary" id="btn-export-all" aria-label="Ekspor CSV daftar konten">Ekspor CSV</button>
    </div>

    ${renderMonthlyFilterBar()}
    ${renderSummaryCards(scoped)}
    ${renderMonthlyArchiveReport(scoped)}
    ${renderStatusBreakdown(scoped)}
    ${renderPlatformReport(scoped)}
    ${renderMemberReport(scoped)}
    ${renderPeriodReport()}
  `;
}

export function attachReportsEvents(renderApp, showToast) {
  document.querySelector('#btn-report-all-months')?.addEventListener('click', () => {
    reportState.selectedMonth = '';
    renderApp();
  });

  document.querySelector('#report-month-picker')?.addEventListener('change', (e) => {
    reportState.selectedMonth = String(e.target.value || '').trim();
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

  const exportDaftarKonten = () => {
    const scoped = getScopedContents();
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
      'laporan-daftar-konten.csv',
      ['Judul Konten', 'Platform', 'Kategori', 'Tgl Produksi', 'Tgl Tayang', 'Status', 'Arsip', 'Link Tayang'],
      rows
    );
  };

  document.querySelector('#btn-export-all')?.addEventListener('click', exportDaftarKonten);
  document.querySelector('#btn-export-contents')?.addEventListener('click', exportDaftarKonten);

  document.querySelector('#btn-export-status')?.addEventListener('click', () => {
    const scoped = getScopedContents();
    const { stageRows, lateCount } = computeStatusRows(scoped);
    const rows = [
      ...stageRows.map(s => [s.label, s.count]),
      ['Terlambat', lateCount],
    ];
    runCsvExport('laporan-tahap-produksi.csv', ['Tahap Produksi', 'Jumlah Konten'], rows);
  });

  document.querySelector('#btn-export-platform')?.addEventListener('click', () => {
    const rows = computePlatformRows(getScopedContents()).map(r => [
      r.platform,
      r.planned,
      r.done,
      r.late,
      `${r.rate}%`,
    ]);
    runCsvExport(
      'laporan-performa-platform.csv',
      ['Platform', 'Direncanakan', 'Selesai', 'Terlambat', 'Ketepatan Waktu'],
      rows
    );
  });

  document.querySelector('#btn-export-member')?.addEventListener('click', () => {
    const rows = computeMemberRows(getScopedContents()).map(r => [
      r.rawName,
      r.role,
      r.done,
      r.ontime,
      r.late,
      `${r.rate}%`,
    ]);
    runCsvExport(
      'laporan-produktivitas-tim.csv',
      ['Nama Anggota', 'Role', 'Selesai', 'Tepat Waktu', 'Terlambat', 'Ketepatan Waktu'],
      rows
    );
  });

  document.querySelector('#btn-export-period')?.addEventListener('click', () => {
    const rows = computePeriodRows().map(r => [
      r.period,
      r.total,
      r.done,
      `${r.total > 0 ? Math.round((r.done / r.total) * 100) : 0}%`,
    ]);
    runCsvExport(
      'laporan-tren-periode.csv',
      ['Periode', 'Total Konten', 'Selesai', 'Tingkat Penyelesaian'],
      rows
    );
  });
}
