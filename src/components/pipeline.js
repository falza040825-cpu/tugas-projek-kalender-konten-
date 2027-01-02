/**
 * Alur Produksi (Pipeline) 5-Peran End-to-End — Yayasan Motivator Qur'an
 * - Ketua Tim: Papan pantau lengkap 8 tahap (Ide -> Copywriter -> Talent -> Editor -> Desain Grafis -> Review Akhir -> Siap Tayang -> Publikasi)
 *   lengkap dengan sorotan urgensi PENTING, pantauan estafet langsung (bisa Recall), & ACC Massal terpisah per kolom.
 * - Anggota Tim (Copywriter, Talent, Editor, Desain Grafis): 4 kolom fokus (Tugas Baru, Menunggu ACC, Revisi, Selesai)
 *   terfilter ketat hanya untuk peran login & hanya muncul di Tugas Baru jika tahap sebelumnya sudah meneruskan tugas.
 */

import {
  ROLES,
  TEAM_ROLE_DEFS,
  KETUA_PIPELINE_STAGES,
  MEMBER_PIPELINE_COLUMNS,
  pipelineItems,
  getAllPlatforms,
  getCurrentUser,
  getTodayIsoLocal,
  getRoleKeyForRole,
  getKetuaStageForItem,
  getKetuaProgressSummary,
  getPreviousStageInfo,
  getMemberColumnForItem,
  isPublishedArchived,
  ketuaBatchApproveColumn,
  undoKetuaStage,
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
import { escapeHtml, isValidHttpUrl, normalizePlatformClass } from '../utils/helpers.js';
import { syncPipelineBatchApprove, syncPipelineUndo, syncWorkspaceFromBackend } from '../services/backendSync.js';

function sortColumnItemsNearestFirst(items) {
  return [...items].sort((a, b) => {
    const dateA = getSortableTimestampFromItem(a);
    const dateB = getSortableTimestampFromItem(b);
    if (dateA !== dateB) return dateA - dateB;
    return String(a.title || '').localeCompare(String(b.title || ''));
  });
}

let pipelineState = {
  filterMonth: getCurrentMonthKeyRealtime(),
  filterPlatform: 'Semua',
  // Pilihan ACC Massal terpisah per kolom (stageId -> Set<itemId>)
  batchSelections: {},
};

function getBatchSet(stageId) {
  if (!pipelineState.batchSelections[stageId]) {
    pipelineState.batchSelections[stageId] = new Set();
  }
  return pipelineState.batchSelections[stageId];
}

function applyPipelineFilters(items) {
  return items.filter(i => {
    const okMonth = !pipelineState.filterMonth || pipelineState.filterMonth === 'Semua'
      || extractMonthKeyFromItem(i) === pipelineState.filterMonth;
    const okPlatform = pipelineState.filterPlatform === 'Semua'
      || i.platform === pipelineState.filterPlatform
      || (pipelineState.filterPlatform !== 'Semua Platform' && i.platform === 'Semua Platform');
    return okMonth && okPlatform;
  });
}

function renderDivisionMiniDots(item) {
  const activeDefs = TEAM_ROLE_DEFS.filter(d => item.assignedTeam?.[d.key]?.enabled);
  if (activeDefs.length === 0) return '';
  return `
    <div class="cal-team-dots" style="margin-top:6px;">
      ${activeDefs.map(def => {
        const sl = item.assignedTeam[def.key];
        const done = Boolean(sl?.done);
        const tip = `${def.label} (${sl?.assignee || def.label}): ${done ? 'Selesai ✓' : (sl?.status === 'revision' ? 'Revisi' : sl?.status === 'waiting_acc' ? 'Menunggu ACC' : 'Belum ✕')}`;
        return `<span class="cal-team-dot ${done ? 'is-done' : 'is-pending'}" style="background:${def.color};" title="${escapeHtml(tip)}">${done ? '✓' : '✕'}</span>`;
      }).join('')}
    </div>
  `;
}

function renderUrgencyPill(urgency) {
  if (urgency === 'Penting') {
    return `<span class="pip-urgency-badge is-penting">🚨 PENTING</span>`;
  }
  if (urgency === 'Sedang') {
    return `<span class="pip-urgency-badge is-sedang">⚡ Sedang</span>`;
  }
  return '';
}

function renderKetuaCard(item, stage) {
  const isUrgentPenting = item.submissionUrgency === 'Penting';
  const stageSlot = stage.roleKey && stage.roleKey !== 'review' ? item.assignedTeam?.[stage.roleKey] : null;
  const pendingSenderKey = item.pendingChairmanReviewRole || '';
  const pendingSenderSlot = pendingSenderKey ? item.assignedTeam?.[pendingSenderKey] : null;
  const isDirectRelay = Boolean(pendingSenderSlot && pendingSenderSlot.targetMode === 'direct' && pendingSenderSlot.directTargetKey);
  const directSenderDef = isDirectRelay ? TEAM_ROLE_DEFS.find(d => d.key === pendingSenderKey) : null;
  const directTargetDef = isDirectRelay ? TEAM_ROLE_DEFS.find(d => d.key === pendingSenderSlot.directTargetKey) : null;
  const directTargetAssignee = isDirectRelay
    ? (pendingSenderSlot.directTargetAssignee || item.assignedTeam?.[pendingSenderSlot.directTargetKey]?.assignee || directTargetDef?.label || '')
    : '';
  const reviewSlot = stageSlot || pendingSenderSlot;
  const prevInfo = getPreviousStageInfo(item);
  const isBatchChecked = stage.batchable && getBatchSet(stage.id).has(item.id);
  const isPendingProposal = item.status === 'Menunggu ACC Ketua';
  const hasLiveLink = isValidHttpUrl(item.livePostUrl);

  const actionLabel = stage.id === 'siap'
    ? '📡 Publikasi'
    : stage.id === 'published'
      ? 'Lihat Detail'
      : isPendingProposal
        ? 'ACC Jadwal'
        : 'Review / Kelola';

  return `
    <article class="pip-card ${isUrgentPenting ? 'is-urgent-penting' : ''} ${isPendingProposal ? 'is-pending-acc' : ''}" data-pip-id="${escapeHtml(item.id)}">
      <div class="pip-card-header">
        <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
          ${stage.batchable ? `
            <label class="pip-batch-check-wrap" title="Pilih untuk ACC Massal kolom ${escapeHtml(stage.label)}">
              <input
                type="checkbox"
                class="pip-batch-checkbox"
                data-batch-col="${escapeHtml(stage.id)}"
                data-batch-id="${escapeHtml(item.id)}"
                ${isBatchChecked ? 'checked' : ''}
              />
            </label>
          ` : ''}
          <span class="platform-chip ${normalizePlatformClass(item.platform)}">${escapeHtml(item.platform)}</span>
          <span class="pip-cat">${escapeHtml(item.category)}</span>
        </div>
        ${renderUrgencyPill(item.submissionUrgency)}
      </div>

      <div class="pip-card-title">${escapeHtml(item.title)}</div>

      ${isPendingProposal ? `
        <div class="pip-relay-tag is-acc">📝 Pengajuan Jadwal · Menunggu ACC Ketua</div>
      ` : isDirectRelay ? `
        <div class="pip-relay-tag is-direct">⚡ Estafet ${escapeHtml(directSenderDef?.label || '')} → ${escapeHtml(directTargetAssignee)} (${escapeHtml(directTargetDef?.label || '')}) · Bisa Recall</div>
      ` : pendingSenderKey ? `
        <div class="pip-relay-tag is-waiting">⏳ Menunggu ACC Ketua (${escapeHtml(TEAM_ROLE_DEFS.find(d => d.key === pendingSenderKey)?.label || '')})</div>
      ` : ''}

      ${reviewSlot?.status === 'revision' && reviewSlot.revisionNote ? `
        <div class="pip-revision-preview">🔄 Revisi: ${escapeHtml(reviewSlot.revisionNote)}</div>
      ` : ''}

      ${stage.id === 'published' && hasLiveLink ? `
        <a href="${escapeHtml(item.livePostUrl)}" target="_blank" rel="noopener noreferrer" class="wf-ext-link" style="font-size:11px;display:inline-block;margin-top:4px;">
          🔗 Postingan Live ↗
        </a>
      ` : ''}

      ${renderDivisionMiniDots(item)}

      <div class="pip-card-footer">
        <span class="assignee-chip">
          <span class="mini-avatar">${escapeHtml(item.initials)}</span>
          <span>${escapeHtml((stageSlot?.assignee || reviewSlot?.assignee || item.owner || 'Tim').split(' ')[0])}</span>
        </span>
        <span class="pip-pub-date">↗ ${escapeHtml(item.pubDate)}</span>
      </div>

      <div class="pip-card-controls pip-card-controls-ketua">
        ${prevInfo ? `
          <button
            type="button"
            class="btn-undo-stage"
            data-undo-stage-id="${escapeHtml(item.id)}"
            title="Kembalikan ke tahap sebelumnya: ${escapeHtml(prevInfo.stageLabel)}"
          >
            ↩ Kembalikan Alur
          </button>
        ` : `<span class="pip-stage-mini-hint">${escapeHtml(item.displayStage || item.status)}</span>`}
        <button
          type="button"
          class="${stage.id === 'siap' || isUrgentPenting || pendingSenderKey ? 'btn-primary' : 'btn-secondary'} pip-open-btn"
          data-wf-id="${escapeHtml(item.id)}"
          data-wf-stage="${escapeHtml(stage.id)}"
          style="padding:5px 11px;font-size:10.5px;height:auto;"
        >
          ${actionLabel}
        </button>
      </div>
    </article>
  `;
}

function renderKetuaColumn(stage, items) {
  const allStageItems = items.filter(i => getKetuaStageForItem(i) === stage.id);
  const archivedCount = stage.id === 'published'
    ? allStageItems.filter(i => isPublishedArchived(i)).length
    : 0;
  const stageItems = sortColumnItemsNearestFirst(
    stage.id === 'published'
      ? allStageItems.filter(i => !isPublishedArchived(i))
      : allStageItems
  );
  const selectedSet = getBatchSet(stage.id);
  // Bersihkan ID yang sudah pindah kolom
  [...selectedSet].forEach(id => {
    if (!stageItems.some(i => i.id === id)) selectedSet.delete(id);
  });
  const selectedCount = selectedSet.size;
  const urgentCount = stageItems.filter(i => i.submissionUrgency === 'Penting').length;

  return `
    <div class="pip-col pip-col-ketua" data-stage="${escapeHtml(stage.id)}">
      <div class="pip-col-head">
        <span class="pip-stage-icon" aria-hidden="true">${stage.icon}</span>
        <span class="pip-stage-label">${escapeHtml(stage.label)}</span>
        ${urgentCount > 0 ? `<span class="pip-col-urgent-dot" title="${urgentCount} kiriman PENTING">${urgentCount}!</span>` : ''}
        <span class="pip-count-badge">${stageItems.length}</span>
      </div>

      ${stage.id === 'published' && archivedCount > 0 ? `
        <div class="pip-col-batch-bar" style="justify-content:space-between;background:rgba(16,185,129,0.08);border-color:rgba(16,185,129,0.22);">
          <span style="font-size:10.5px;color:#A7F3D0;">📦 ${archivedCount} konten &gt;30 hari diarsipkan</span>
          <button type="button" class="btn-secondary" data-route="Laporan" style="padding:3px 8px;font-size:10px;height:auto;">Lihat Laporan →</button>
        </div>
      ` : ''}

      ${stage.batchable && stageItems.length > 0 ? `
        <div class="pip-col-batch-bar">
          <label class="pip-select-all-label">
            <input
              type="checkbox"
              class="pip-batch-select-all"
              data-batch-all-col="${escapeHtml(stage.id)}"
              ${selectedCount > 0 && selectedCount === stageItems.length ? 'checked' : ''}
            />
            <span>Pilih semua</span>
          </label>
          <button
            type="button"
            class="pip-batch-acc-btn"
            data-batch-approve="${escapeHtml(stage.id)}"
            ${selectedCount === 0 ? 'disabled' : ''}
          >
            ✓ ACC Terpilih (${selectedCount})
          </button>
        </div>
      ` : ''}

      <div class="pip-col-body">
        ${stageItems.length > 0
          ? stageItems.map(i => renderKetuaCard(i, stage)).join('')
          : '<div class="pip-empty">Tidak ada konten pada tahap ini</div>'}
      </div>
    </div>
  `;
}

function renderMemberCard(item, colId, role) {
  const roleKey = getRoleKeyForRole(role);
  const slot = item.assignedTeam?.[roleKey] || {};
  const isRevision = colId === 'revision';
  const isTodo = colId === 'todo';
  const isWaiting = colId === 'waiting_acc';
  const isDone = colId === 'done';

  const nextTargetDef = slot.directTargetKey ? TEAM_ROLE_DEFS.find(d => d.key === slot.directTargetKey) : null;
  const ctaLabel = isRevision
    ? '🔄 Perbaiki Tugas'
    : isTodo
      ? 'Kerjakan Tugas →'
      : isWaiting
        ? 'Lihat / Edit Kiriman'
        : 'Lihat Hasil ✓';

  return `
    <article class="pip-card ${isRevision ? 'is-member-revision' : ''} ${isDone ? 'is-member-done' : ''}" data-pip-id="${escapeHtml(item.id)}">
      <div class="pip-card-header">
        <span class="platform-chip ${normalizePlatformClass(item.platform)}">${escapeHtml(item.platform)}</span>
        <span class="pip-cat">${escapeHtml(item.category)}</span>
        ${slot.urgency && isWaiting ? renderUrgencyPill(slot.urgency) : ''}
      </div>

      <div class="pip-card-title">${escapeHtml(item.title)}</div>

      ${isRevision && (slot.catatanRevisi || slot.revisionNote) ? `
        <div class="pip-revision-alert-box">
          <strong>Catatan Revisi Ketua Tim:</strong>
          <p>${escapeHtml(slot.catatanRevisi || slot.revisionNote)}</p>
        </div>
      ` : ''}

      ${isTodo && slot.assignee ? `
        <div class="pip-recipient-chip">🎯 Ditugaskan ke: <strong>${escapeHtml(slot.assignee)}</strong></div>
      ` : ''}

      ${isWaiting ? `
        <div class="pip-relay-tag ${slot.targetMode === 'direct' ? 'is-direct' : 'is-waiting'}">
          ${slot.targetMode === 'direct' && nextTargetDef
            ? `⚡ Dikirim Estafet → ${escapeHtml(slot.directTargetAssignee || nextTargetDef.label)} (${escapeHtml(nextTargetDef.label)}) · Tembusan Ketua`
            : '⏳ Menunggu ACC Ketua Tim'}
        </div>
      ` : ''}

      ${isDone ? `
        <div class="pip-relay-tag is-done">✓ Bagian ${escapeHtml(role)} Selesai &amp; Di-ACC</div>
      ` : ''}

      ${Array.isArray(slot.attachments) && slot.attachments.length > 1 ? `
        <div class="pip-media-chip">📎 ${slot.attachments.length} file media (${escapeHtml(slot.attachments[0]?.name || 'Media')}, +${slot.attachments.length - 1} lainnya)</div>
      ` : slot.mediaName ? `
        <div class="pip-media-chip">📎 ${escapeHtml(slot.mediaName)}</div>
      ` : ''}

      <div class="pip-card-footer">
        <span class="assignee-chip">
          <span class="mini-avatar">${escapeHtml(item.initials)}</span>
          <span>${escapeHtml(slot.assignee || role)}</span>
        </span>
        <span class="pip-pub-date">Deadline: ${escapeHtml(item.pubDate)}</span>
      </div>

      <div class="pip-card-controls">
        <span class="pip-stage-mini-hint">${escapeHtml(item.priority === 'Tinggi' ? '⚑ Prioritas Tinggi' : 'Prioritas Normal')}</span>
        ${isDone ? `
          <span class="task-done-locked-label" aria-label="Tugas selesai">✓ Selesai</span>
        ` : `
          <button
            type="button"
            class="${isTodo || isRevision ? 'btn-primary' : 'btn-secondary'} pip-open-btn"
            data-wf-id="${escapeHtml(item.id)}"
            style="padding:5px 12px;font-size:11px;height:auto;"
          >
            ${ctaLabel}
          </button>
        `}
      </div>
    </article>
  `;
}

function renderMemberBoard(items, role) {
  return `
    <div class="pip-board pip-board-member" id="pip-board" aria-label="Board 4 kolom alur kerja ${escapeHtml(role)}">
      ${MEMBER_PIPELINE_COLUMNS.map(col => {
        const colItems = sortColumnItemsNearestFirst(
          items.filter(i => getMemberColumnForItem(i, role) === col.id)
        );
        return `
          <div class="pip-col pip-col-member col-member-${col.id}" data-stage="${col.id}">
            <div class="pip-col-head">
              <span class="pip-stage-icon" aria-hidden="true">${col.icon}</span>
              <span class="pip-stage-label">${escapeHtml(col.label)}</span>
              <span class="pip-count-badge">${colItems.length}</span>
            </div>
            <div class="pip-col-body">
              ${colItems.length > 0
                ? colItems.map(i => renderMemberCard(i, col.id, role)).join('')
                : `<div class="pip-empty">${
                    col.id === 'todo'
                      ? 'Belum ada tugas baru masuk dari tahap sebelumnya.'
                      : col.id === 'revision'
                        ? 'Tidak ada tugas yang perlu direvisi.'
                        : col.id === 'waiting_acc'
                          ? 'Belum ada kiriman yang menunggu ACC.'
                          : 'Belum ada tugas yang selesai.'
                  }</div>`}
            </div>
          </div>
        `;
      }).join('')}
    </div>
  `;
}

function renderPipelineStats(items, role) {
  if (role === ROLES.KETUA_TIM) {
    const summary = getKetuaProgressSummary(items);
    const belumDiprosesCount = summary.belumDikerjakan;
    const sedangDiprosesCount = summary.prosesPerTim.total;
    const urgentCount = items.filter(i => i.submissionUrgency === 'Penting').length;
    const waitingReviewCount = items.filter(i => Boolean(i.pendingChairmanReviewRole) || getKetuaStageForItem(i) === 'review').length;
    const readyCount = items.filter(i => getKetuaStageForItem(i) === 'siap').length;
    const publishedCount = items.filter(i => getKetuaStageForItem(i) === 'published' && !isPublishedArchived(i)).length;

    return `
      <div class="pip-stats pip-stats-grid-ketua">
        <div class="pip-stat-item">
          <span class="pip-stat-val" style="color:rgba(255,255,255,0.78);">${belumDiprosesCount}</span>
          <span class="pip-stat-label">Belum Diproses</span>
        </div>
        <div class="pip-stat-item pip-stat-div-card">
          <span class="pip-stat-val" style="color:#60A5FA;">${sedangDiprosesCount}</span>
          <span class="pip-stat-label">Sedang Proses</span>
          <div class="div-badge-row">
            <span class="div-pill div-pill-cw">CW: ${summary.prosesPerTim.copywriter}</span>
            <span class="div-pill div-pill-tl">TL: ${summary.prosesPerTim.talent}</span>
            <span class="div-pill div-pill-ed">ED: ${summary.prosesPerTim.editor}</span>
            <span class="div-pill div-pill-dg">DG: ${summary.prosesPerTim.desainGrafis}</span>
          </div>
        </div>
        <div class="pip-stat-item">
          <span class="pip-stat-val" style="color:#FDA4AF;">${urgentCount}</span>
          <span class="pip-stat-label">Kiriman Urgensi PENTING</span>
        </div>
        <div class="pip-stat-item">
          <span class="pip-stat-val" style="color:var(--color-sand-ink);">${waitingReviewCount}</span>
          <span class="pip-stat-label">Perlu Pantau / ACC Ketua</span>
        </div>
        <div class="pip-stat-item">
          <span class="pip-stat-val" style="color:var(--color-lavender-ink);">${readyCount}</span>
          <span class="pip-stat-label">Siap Tayang</span>
        </div>
        <div class="pip-stat-item">
          <span class="pip-stat-val" style="color:var(--color-sage-ink);">${publishedCount}</span>
          <span class="pip-stat-label">Sudah Tayang (Publikasi)</span>
        </div>
      </div>
    `;
  }

  const todoCount = items.filter(i => getMemberColumnForItem(i, role) === 'todo').length;
  const waitCount = items.filter(i => getMemberColumnForItem(i, role) === 'waiting_acc').length;
  const revCount  = items.filter(i => getMemberColumnForItem(i, role) === 'revision').length;
  const doneCount = items.filter(i => getMemberColumnForItem(i, role) === 'done').length;
  const inProgressCount = waitCount + revCount;

  return `
    <div class="pip-stats pip-stats-grid-member">
      <div class="pip-stat-item">
        <span class="pip-stat-val" style="color:var(--color-sand-ink);">${todoCount}</span>
        <span class="pip-stat-label">Belum Proses</span>
      </div>
      <div class="pip-stat-item">
        <span class="pip-stat-val" style="color:#60A5FA;">${inProgressCount}</span>
        <span class="pip-stat-label">Sedang Proses</span>
      </div>
      <div class="pip-stat-item">
        <span class="pip-stat-val" style="color:#FDA4AF;">${revCount}</span>
        <span class="pip-stat-label">Revisi</span>
      </div>
      <div class="pip-stat-item">
        <span class="pip-stat-val" style="color:var(--color-sage-ink);">${doneCount}</span>
        <span class="pip-stat-label">Selesai</span>
      </div>
    </div>
  `;
}

export function renderPipeline() {
  const user = getCurrentUser();
  const role = user?.role || ROLES.COPYWRITER;
  const isKetua = role === ROLES.KETUA_TIM;
  const items = applyPipelineFilters(pipelineItems);
  const activeMonthLabel = formatMonthKeyLabelId(pipelineState.filterMonth);

  return `
    <div class="page-heading">
      <div>
        <h1>Alur Produksi</h1>
      </div>
      ${isKetua ? `
        <button type="button" class="btn-primary" id="btn-pip-new"><span>＋</span> Tambah Konten Baru</button>
      ` : `
        <span class="filter-summary-chip">Board 4 Kolom · ${escapeHtml(role)}</span>
      `}
    </div>

    ${renderPipelineStats(items, role)}

    <!-- Platform & Month Filter -->
    <div class="panel filter-panel-elevated" style="margin-bottom:20px; padding:14px 20px;">
      <div class="filter-row" style="align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap;">
        <div style="display:flex;align-items:center;gap:18px;flex-wrap:wrap;">
          <div class="filter-group">
            <span class="filter-label">Filter Platform</span>
            <div class="filter-pills">
              ${['Semua', ...getAllPlatforms()].map(p => `
                <button type="button" class="filter-pill ${p === pipelineState.filterPlatform ? 'active' : ''}" data-pip-platform="${escapeHtml(p)}">
                  ${escapeHtml(p)}
                </button>
              `).join('')}
            </div>
          </div>

          ${renderMonthYearPicker({ id: 'pip-month-picker', label: 'Filter Bulan', selectedMonth: pipelineState.filterMonth, align: 'left' })}
        </div>

        <span class="filter-summary-chip">
          ${isKetua ? `${items.length} konten · ${escapeHtml(activeMonthLabel)}` : `${escapeHtml(role)} · ${escapeHtml(activeMonthLabel)}`}
        </span>
      </div>
    </div>

    <!-- Pipeline Board -->
    <div class="pip-board-wrapper">
      ${isKetua
        ? `<div class="pip-board pip-board-ketua" id="pip-board" aria-label="Board 8 tahap alur produksi Ketua Tim">${KETUA_PIPELINE_STAGES.map(st => renderKetuaColumn(st, items)).join('')}</div>`
        : renderMemberBoard(items, role)}
    </div>
  `;
}

export function attachPipelineEvents(renderApp, showToast) {
  const role = getCurrentUser()?.role || ROLES.COPYWRITER;
  const isKetua = role === ROLES.KETUA_TIM;

  document.querySelectorAll('[data-pip-platform]').forEach(btn => {
    btn.addEventListener('click', () => {
      pipelineState.filterPlatform = btn.dataset.pipPlatform;
      renderApp();
    });
  });

  attachMonthYearPicker({
    id: 'pip-month-picker',
    selectedMonth: pipelineState.filterMonth,
    onChange: (nextMonth) => {
      pipelineState.filterMonth = nextMonth || 'Semua';
      renderApp();
    },
  });

  // Per-Column Batch ACC bindings (Khusus Ketua Tim)
  if (isKetua) {
    const syncColBatchUi = (stageId) => {
      const set = getBatchSet(stageId);
      const approveBtn = document.querySelector(`[data-batch-approve="${stageId}"]`);
      const allCb = document.querySelector(`[data-batch-all-col="${stageId}"]`);
      const colCbs = [...document.querySelectorAll(`.pip-batch-checkbox[data-batch-col="${stageId}"]`)];

      if (approveBtn) {
        approveBtn.textContent = `✓ ACC Terpilih (${set.size})`;
        approveBtn.disabled = set.size === 0;
      }
      if (allCb) {
        allCb.checked = colCbs.length > 0 && set.size === colCbs.length;
      }
    };

    document.querySelectorAll('.pip-batch-checkbox').forEach(cb => {
      cb.addEventListener('change', (e) => {
        e.stopPropagation();
        const col = cb.dataset.batchCol;
        const id = cb.dataset.batchId;
        const set = getBatchSet(col);
        if (cb.checked) set.add(id);
        else set.delete(id);
        syncColBatchUi(col);
      });
    });

    document.querySelectorAll('.pip-batch-select-all').forEach(allCb => {
      allCb.addEventListener('change', () => {
        const col = allCb.dataset.batchAllCol;
        const set = getBatchSet(col);
        const colCbs = document.querySelectorAll(`.pip-batch-checkbox[data-batch-col="${col}"]`);
        set.clear();
        colCbs.forEach(cb => {
          cb.checked = allCb.checked;
          if (allCb.checked) set.add(cb.dataset.batchId);
        });
        syncColBatchUi(col);
      });
    });

    document.querySelectorAll('[data-batch-approve]').forEach(btn => {
      btn.addEventListener('click', () => {
        const col = btn.dataset.batchApprove;
        const set = getBatchSet(col);
        const ids = [...set];
        if (ids.length === 0) return;

        const count = ketuaBatchApproveColumn(ids, col);
        set.clear();
        const stageLabel = KETUA_PIPELINE_STAGES.find(s => s.id === col)?.label || col;
        showToast(`${count} konten di kolom "${stageLabel}" berhasil di-ACC massal dan diteruskan ke tahap berikutnya!`);
        renderApp();
        syncPipelineBatchApprove(ids, col).then((apiRes) => {
          if (apiRes?.synced) {
            syncWorkspaceFromBackend().then(r => r?.ok && renderApp()).catch(() => {});
          }
        }).catch(() => {});
      });
    });

    // Tombol Kembalikan Alur (Undo ACC) langsung dari kartu Ketua Tim
    document.querySelectorAll('[data-undo-stage-id]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const res = undoKetuaStage(btn.dataset.undoStageId);
        if (!res.ok) {
          showToast(res.error || 'Tidak dapat mengembalikan alur.');
          return;
        }
        syncPipelineUndo(btn.dataset.undoStageId).catch(() => {});
        const recallMsg = res.recalledRoles?.length
          ? ` · Estafet di ${res.recalledRoles.join(', ')} ditarik otomatis.`
          : '';
        showToast(`"${res.item.title}" dikembalikan ke ${res.toStageLabel} (Undo ACC)${recallMsg}`);
        renderApp();
      });
    });
  }

  document.querySelectorAll('.pip-open-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      openContentWorkflowModal(btn.dataset.wfId, renderApp, showToast, {
        focusStage: btn.dataset.wfStage || '',
      });
    });
  });

  document.querySelector('#btn-pip-new')?.addEventListener('click', () => {
    openNewContentModal(renderApp, showToast);
  });
}
