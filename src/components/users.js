/**
 * Manajemen Tim — Khusus Ketua Tim (Super Admin) · Yayasan Motivator Qur'an Fase 5
 * Invite-Only / Pre-Registered Email (Tambah Anggota, Ubah Role, Hapus Anggota, Status Menunggu Aktivasi / Aktif)
 * Catatan: Simulasi front-end (state/localStorage), bukan kontrol akses server nyata.
 */

import {
  ROLES,
  MEMBER_STATUSES,
  usersData,
  contentItems,
  rolesMatrix,
  availableRoles,
  getAllAvailableRoles,
  getInvitableRoles,
  addCustomRole,
  getCurrentUser,
  getTodayIsoLocal,
  quickSwitchRole,
  inviteTeamMember,
  updateMemberRoleAndStatus,
  removeTeamMember,
  computeMemberPerformance,
} from '../data/mockData.js';
import { escapeHtml, normalizePlatformClass } from '../utils/helpers.js';
import {
  syncInviteUser,
  syncUpdateUser,
  syncDeleteUser,
} from '../services/backendSync.js';
import { isDemoMode } from '../config/appConfig.js';

const AREA_LABELS = {
  dashboard: 'Dashboard',
  kalender: 'Kalender',
  pipeline: 'Pipeline',
  tugas: 'Tugas',
  aset: 'Aset',
  notifikasi: 'Notifikasi',
  laporan: 'Laporan',
  tim: 'Manajemen Tim',
};

const ROLE_COLORS = {
  [ROLES.KETUA_TIM]: 'role-admin',
  [ROLES.COPYWRITER]: 'role-creative',
  [ROLES.TALENT]: 'role-talent',
  [ROLES.EDITOR]: 'role-reviewer',
  [ROLES.DESAIN_GRAFIS]: 'role-design',
};

function getStatusPillClass(status) {
  if (status === MEMBER_STATUSES.ACTIVE) return 'st-ready';
  if (status === MEMBER_STATUSES.PENDING) return 'st-pending';
  return 'st-idea';
}

function renderRoleSimulator(currentRole) {
  return `
    <div class="panel" style="margin-bottom:20px;padding:16px 20px;">
      <div class="filter-row" style="align-items:center;justify-content:space-between;">
        <div class="filter-group">
          <span class="filter-label">Quick Switch Role Pengujian (Sesi Lokal)</span>
          <div class="filter-pills" role="group" aria-label="Pilih peran simulasi">
            ${availableRoles.map(role => `
              <button
                type="button"
                class="filter-pill ${currentRole === role ? 'active' : ''}"
                data-sim-role="${escapeHtml(role)}"
                aria-pressed="${currentRole === role ? 'true' : 'false'}"
              >
                ${escapeHtml(role)}
              </button>
            `).join('')}
          </div>
        </div>
        <span class="filter-summary-chip">Aktif: ${escapeHtml(currentRole)} · Simulasi</span>
      </div>
    </div>
  `;
}

function renderInviteMemberPanel() {
  const roleOptions = getInvitableRoles();
  return `
    <div class="panel" style="margin-bottom:20px;">
      <div class="panel-head">
        <div>
          <h2>Daftarkan Anggota Baru (Invite-Only)</h2>
        </div>
        <span class="demo-badge">PRE-REGISTER</span>
      </div>

      <div id="inv-error" class="login-error-alert" role="alert" style="display:none;margin-bottom:12px;"></div>

      <form id="invite-member-form" novalidate class="team-invite-form">
        <div class="team-invite-grid">
          <div>
            <label class="form-label" for="inv-email">Email Anggota *</label>
            <input
              id="inv-email"
              name="email"
              type="email"
              class="form-control"
              placeholder="Contoh: anggota@tim.com"
              autocomplete="email"
              required
            />
          </div>

          <div>
            <label class="form-label" for="inv-role">Tugas / Role *</label>
            <select id="inv-role" name="role" class="form-control">
              ${roleOptions.map(r => `<option value="${escapeHtml(r)}">${escapeHtml(r)}</option>`).join('')}
              <option value="__add_role__">+ Tambah Role / Lainnya...</option>
            </select>
            <input
              id="inv-custom-role"
              type="text"
              class="form-control"
              placeholder="Ketik nama divisi/role baru, misal: Videografer, Admin"
              style="display:none;margin-top:8px;"
              maxlength="48"
            />
          </div>

          <div class="team-invite-submit-wrap">
            <button type="submit" class="btn-primary" id="btn-invite-submit" style="width:100%;justify-content:center;height:38px;">
              <span>＋</span> Daftarkan Anggota
            </button>
          </div>
        </div>
      </form>
    </div>
  `;
}

function renderPerfInlineBadge(perf) {
  if (!perf.hasEvaluatedData) {
    return `<div style="font-size:11px;color:var(--color-ink-muted);">0% · Belum ada data evaluasi</div>`;
  }
  const color = perf.rateTone === 'green' ? '#6EE7B7' : perf.rateTone === 'amber' ? '#FDE68A' : '#FCA5A5';
  const bg = perf.rateTone === 'green'
    ? 'rgba(16,185,129,0.16)'
    : perf.rateTone === 'amber'
      ? 'rgba(245,158,11,0.16)'
      : 'rgba(239,68,68,0.18)';
  return `
    <div style="display:flex;flex-direction:column;gap:3px;">
      <span style="display:inline-flex;align-items:center;gap:5px;width:fit-content;padding:2px 8px;border-radius:999px;background:${bg};color:${color};font-size:11px;font-weight:700;">
        ${perf.ontimeRate}% Tepat Waktu
      </span>
      <span style="font-size:10.5px;color:var(--color-ink-muted);">Tepat: ${perf.ontimeCount} · Telat: ${perf.lateCount}</span>
    </div>
  `;
}

function renderUsersTable(currentUser) {
  const currentEmail = (currentUser?.email || '').toLowerCase();

  return `
    <div class="table-scroll-wrap">
      <div class="users-table">
        <div class="users-table-head" style="grid-template-columns:1.5fr 1.3fr 1fr 1.2fr 0.85fr 1.55fr;">
          <span>ANGGOTA</span>
          <span>EMAIL TERDAFTAR</span>
          <span>TUGAS / ROLE</span>
          <span>PERFORMA</span>
          <span>STATUS</span>
          <span>AKSI</span>
        </div>
        ${usersData.map(u => {
          const isSelf = u.email.toLowerCase() === currentEmail;
          const isPending = u.status === MEMBER_STATUSES.PENDING;
          const displayName = isPending && (!u.name || u.isPendingName)
            ? 'Belum Aktivasi Akun'
            : u.name;
          const perf = computeMemberPerformance(u, contentItems);

          return `
            <div class="users-table-row" data-member-email="${escapeHtml(u.email)}" style="grid-template-columns:1.5fr 1.3fr 1fr 1.2fr 0.85fr 1.55fr;">
              <div class="user-cell user-col-name">
                <div class="activity-avatar ${u.avatarClass || 'av-sand'}">${escapeHtml(u.initials)}</div>
                <div style="min-width:0;">
                  <strong style="${isPending ? 'color:var(--color-ink-secondary);font-style:italic;' : ''}">${escapeHtml(displayName)}</strong>
                  ${isSelf ? `<span class="user-self-tag">Anda</span>` : ''}
                  <div class="user-mobile-email cl-muted">${escapeHtml(u.email)}</div>
                </div>
              </div>
              <div class="cl-muted user-col-email"><code>${escapeHtml(u.email)}</code></div>
              <div class="user-col-role">
                <span class="role-pill ${ROLE_COLORS[u.role] || ''}">${escapeHtml(u.role)}</span>
              </div>
              <div class="user-col-perf">
                ${renderPerfInlineBadge(perf)}
              </div>
              <div class="user-col-status">
                <span class="status-pill ${getStatusPillClass(u.status)}">${escapeHtml(u.status)}</span>
              </div>
              <div class="user-col-action team-row-actions">
                <button
                  type="button"
                  class="btn-secondary user-report-btn"
                  data-report-uid="${escapeHtml(u.id)}"
                  aria-label="Lihat laporan performa ${escapeHtml(u.name || u.email)}"
                >
                  Lihat Laporan
                </button>
                <button
                  type="button"
                  class="btn-secondary user-edit-btn"
                  data-uid="${escapeHtml(u.id)}"
                  aria-label="Ubah role ${escapeHtml(u.email)}"
                >
                  Ubah Role
                </button>
                <button
                  type="button"
                  class="btn-secondary btn-danger-outline user-delete-btn"
                  data-del-uid="${escapeHtml(u.id)}"
                  ${isSelf ? 'disabled title="Akun Ketua Tim yang sedang login tidak dapat dihapus"' : ''}
                  aria-label="Hapus anggota ${escapeHtml(u.email)}"
                >
                  Hapus
                </button>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    </div>
  `;
}

function openMemberReportModal(targetUser, showToast, initialMonth = '') {
  const modalContainer = document.querySelector('#modal-container');
  if (!modalContainer || !targetUser) return;
  let filterMode = initialMonth ? 'date' : 'all';
  let selectedDate = initialMonth && /^\d{4}-\d{2}$/.test(initialMonth)
    ? `${initialMonth}-01`
    : getTodayIsoLocal();

  const validateIsoDate = (rawVal) => {
    const m = String(rawVal || '').trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) return '';
    const yr = Number(m[1]);
    const mo = Number(m[2]);
    const dy = Number(m[3]);
    if (yr < 2020 || yr > 2099 || mo < 1 || mo > 12 || dy < 1 || dy > 31) return '';
    return `${String(yr).padStart(4, '0')}-${String(mo).padStart(2, '0')}-${String(dy).padStart(2, '0')}`;
  };

  const renderModalContent = () => {
    const validDate = validateIsoDate(selectedDate) || getTodayIsoLocal();
    const monthKey = filterMode === 'date' ? validDate.slice(0, 7) : '';
    const perf = computeMemberPerformance(targetUser, contentItems, monthKey);
    const barColor = perf.rateTone === 'green' ? '#10B981' : perf.rateTone === 'amber' ? '#F59E0B' : perf.rateTone === 'red' ? '#EF4444' : 'rgba(255,255,255,0.22)';
    const textColor = perf.rateTone === 'green' ? '#6EE7B7' : perf.rateTone === 'amber' ? '#FDE68A' : perf.rateTone === 'red' ? '#FCA5A5' : 'rgba(255,255,255,0.68)';
    const periodLabel = filterMode === 'date'
      ? new Date(Number(validDate.slice(0, 4)), Number(validDate.slice(5, 7)) - 1, Number(validDate.slice(8, 10)))
          .toLocaleDateString('id-ID', { day: '2-digit', month: 'long', year: 'numeric' })
      : 'Semua';

    modalContainer.innerHTML = `
      <div class="modal-backdrop" id="member-report-backdrop" role="dialog" aria-modal="true" aria-labelledby="member-report-title">
        <div class="panel modal-card" style="width:min(740px,100%);max-height:88vh;overflow-y:auto;">
          <button type="button" class="modal-close-btn" id="close-member-report" aria-label="Tutup laporan anggota">✕</button>
          <h2 id="member-report-title" style="font-size:20px;margin:0 0 4px;">${escapeHtml(targetUser.name)} · ${escapeHtml(targetUser.role)}</h2>
          <p style="font-size:12px;color:var(--color-ink-secondary);margin-bottom:14px;"><code>${escapeHtml(targetUser.email)}</code> · Periode: <strong>${escapeHtml(periodLabel)}</strong></p>

          <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:14px;">
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
              <button type="button" id="btn-mr-all" class="filter-pill ${filterMode !== 'date' ? 'active' : ''}">Semua</button>
              <div class="filter-pill report-date-pill ${filterMode === 'date' ? 'active' : ''}" style="display:inline-flex;align-items:center;gap:6px;">
                <button type="button" id="btn-mr-pick-date" style="background:transparent;border:none;color:inherit;font:inherit;padding:0;cursor:pointer;">Pilih Tanggal:</button>
                <input type="date" id="mr-date-picker" class="report-date-input" value="${escapeHtml(validDate)}" min="2020-01-01" max="2099-12-31" aria-label="Pilih tanggal laporan anggota" />
              </div>
            </div>
            <button type="button" class="btn-primary" id="btn-mr-export-pdf" style="padding:7px 14px;font-size:12px;">📄 Ekspor PDF</button>
          </div>

          <div class="pip-stats" style="margin-bottom:14px;">
            <div class="pip-stat-item">
              <span class="pip-stat-val">${perf.totalDone}</span>
              <span class="pip-stat-label">Total Selesai</span>
            </div>
            <div class="pip-stat-divider"></div>
            <div class="pip-stat-item">
              <span class="pip-stat-val" style="color:#6EE7B7;">${perf.ontimeCount}</span>
              <span class="pip-stat-label">Tepat Waktu (${perf.ontimePct}%)</span>
            </div>
            <div class="pip-stat-divider"></div>
            <div class="pip-stat-item">
              <span class="pip-stat-val" style="color:#FCA5A5;">${perf.lateCount}</span>
              <span class="pip-stat-label">Terlambat (${perf.latePct}%)</span>
            </div>
            <div class="pip-stat-divider"></div>
            <div class="pip-stat-item">
              <span class="pip-stat-val" style="color:${textColor};">${perf.ontimeRate}%</span>
              <span class="pip-stat-label">Ketepatan Waktu</span>
            </div>
          </div>

          <div style="margin-bottom:16px;">
            <div style="width:100%;height:10px;border-radius:999px;background:rgba(255,255,255,0.09);overflow:hidden;">
              <div style="width:${perf.ontimeRate}%;height:100%;background:${barColor};border-radius:999px;"></div>
            </div>
            ${!perf.hasEvaluatedData ? `<div style="font-size:11.5px;color:var(--color-ink-muted);margin-top:6px;">Belum ada data evaluasi untuk periode ini.</div>` : ''}
          </div>

          ${perf.items.length === 0 ? `
            <div class="cal-empty-state" style="padding:22px;">Belum ada data evaluasi konten untuk ${escapeHtml(targetUser.name)} pada periode ini.</div>
          ` : `
            <div class="table-scroll-wrap">
              <div class="content-list-table">
                <div class="content-list-head" style="grid-template-columns:2fr 0.9fr 1fr 1fr;">
                  <span>JUDUL KONTEN</span>
                  <span>PLATFORM</span>
                  <span>TGL TAYANG</span>
                  <span>EVALUASI</span>
                </div>
                ${perf.items.map(it => {
                  const cls = it.evalStatus === 'Tepat Waktu' ? 'st-personal-done' : it.evalStatus === 'Terlambat' ? 'st-personal-revision' : 'st-personal-progress';
                  return `
                    <div class="content-list-row" style="grid-template-columns:2fr 0.9fr 1fr 1fr;">
                      <div class="content-list-title"><strong>${escapeHtml(it.title)}</strong></div>
                      <div><span class="platform-chip ${normalizePlatformClass(it.platform)}">${escapeHtml(it.platform)}</span></div>
                      <div class="cl-muted">${escapeHtml(it.pubDate)}</div>
                      <div><span class="status-pill ${cls}">${escapeHtml(it.evalStatus)}</span></div>
                    </div>
                  `;
                }).join('')}
              </div>
            </div>
          `}

          <div class="modal-footer" style="margin-top:16px;">
            <button type="button" class="btn-secondary" id="btn-mr-close">Tutup</button>
          </div>
        </div>
      </div>
    `;

    const close = () => { modalContainer.innerHTML = ''; };
    document.querySelector('#close-member-report')?.addEventListener('click', close);
    document.querySelector('#btn-mr-close')?.addEventListener('click', close);
    document.querySelector('#member-report-backdrop')?.addEventListener('click', (e) => {
      if (e.target.id === 'member-report-backdrop') close();
    });
    document.querySelector('#btn-mr-all')?.addEventListener('click', () => {
      filterMode = 'all';
      renderModalContent();
    });
    document.querySelector('#btn-mr-pick-date')?.addEventListener('click', () => {
      const picker = document.querySelector('#mr-date-picker');
      selectedDate = validateIsoDate(picker?.value) || getTodayIsoLocal();
      filterMode = 'date';
      renderModalContent();
    });
    document.querySelector('#mr-date-picker')?.addEventListener('change', (e) => {
      const valid = validateIsoDate(e.target.value);
      if (!valid) {
        selectedDate = getTodayIsoLocal();
        filterMode = 'date';
        showToast('Tanggal tidak valid (tahun minimal 2020). Disesuaikan ke tanggal hari ini.');
        renderModalContent();
        return;
      }
      selectedDate = valid;
      filterMode = 'date';
      renderModalContent();
    });
    document.querySelector('#btn-mr-export-pdf')?.addEventListener('click', async () => {
      const ketua = getCurrentUser();
      try {
        const { exportExecutiveReportPDF } = await import('../utils/pdfReport.js');
        const res = exportExecutiveReportPDF({
          title: `Laporan Kinerja Anggota — ${targetUser.name}`,
          subtitle: `Evaluasi Produktivitas & Ketepatan Waktu (${targetUser.role})`,
          periodLabel,
          compiledBy: `Ketua Tim Kreatif — ${ketua?.name || 'Helza'}`,
          filename: `laporan-anggota-${targetUser.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${monthKey || 'semua'}.pdf`,
          kpis: [
            { label: 'Ditugaskan', value: perf.totalAssigned },
            { label: 'Total Selesai', value: perf.totalDone },
            { label: 'Tepat Waktu', value: `${perf.ontimeCount} (${perf.ontimePct}%)` },
            { label: 'Terlambat', value: `${perf.lateCount} (${perf.latePct}%)` },
            { label: 'Ketepatan Waktu', value: `${perf.ontimeRate}%` },
          ],
          columns: ['Judul Konten', 'Platform', 'Kategori', 'Tgl Tayang', 'Status', 'Evaluasi'],
          rows: perf.items.length > 0
            ? perf.items.map(it => [it.title, it.platform, it.category, it.pubDate, it.workflowStatus, it.evalStatus])
            : [['Belum ada data evaluasi', '-', '-', '-', '-', '0%']],
        });
        if (res.ok) {
          showToast(`Laporan PDF ${targetUser.name} berhasil diunduh (${res.filename})`);
        } else {
          showToast(res.error || 'Gagal membuat laporan PDF.');
        }
      } catch (err) {
        showToast(`Gagal menyiapkan modul PDF: ${err?.message || 'Error'}`);
      }
    });
  };

  renderModalContent();
}

function renderRolesMatrix(currentRole) {
  const areas = Object.keys(AREA_LABELS);
  return `
    <div class="table-scroll-wrap">
      <div class="roles-matrix">
        <div class="matrix-head">
          <div class="matrix-role-col">PERAN</div>
          ${areas.map(a => `<div class="matrix-area-col">${AREA_LABELS[a]}</div>`).join('')}
        </div>
        ${rolesMatrix.map(row => {
      const isCurrent = row.role === currentRole;
      return `
            <div class="matrix-row ${isCurrent ? 'matrix-row-active' : ''}">
              <div class="matrix-role-cell">
                <span class="role-pill ${ROLE_COLORS[row.role] || ''}">${escapeHtml(row.role)}</span>
                ${isCurrent ? '<div style="font-size:9px;font-weight:700;color:var(--color-red);margin-top:2px;">AKTIF (SIMULASI)</div>' : ''}
              </div>
              ${areas.map(a => `
                <div class="matrix-cell ${row[a] ? 'allowed' : 'denied'}">
                  <span class="matrix-icon" title="${row[a] ? 'Diizinkan' : 'Disembunyikan / Dibatasi'}">
                    ${row[a] ? '✓' : '—'}
                  </span>
                </div>
              `).join('')}
            </div>
          `;
    }).join('')}
      </div>
    </div>
  `;
}

function openEditRoleModal(user, currentUser, renderApp, showToast) {
  const modalContainer = document.querySelector('#modal-container');
  if (!modalContainer || !user) return;
  const isSelfKetua = currentUser && user.email.toLowerCase() === currentUser.email.toLowerCase();
  const hasPassword = Boolean(user.demoPassword);

  const statusOptions = hasPassword
    ? [MEMBER_STATUSES.ACTIVE, MEMBER_STATUSES.INACTIVE]
    : [MEMBER_STATUSES.PENDING, MEMBER_STATUSES.INACTIVE];

  modalContainer.innerHTML = `
    <div class="modal-backdrop" id="role-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="role-modal-title">
      <div class="panel modal-card" style="width:min(440px,100%);">
        <button type="button" class="modal-close-btn" id="close-role-modal" aria-label="Tutup modal">✕</button>
        <h2 id="role-modal-title" style="font-size:19px;margin:0 0 4px;">Ubah Role: ${escapeHtml(user.status === MEMBER_STATUSES.PENDING ? user.email : user.name)}</h2>
        <p style="font-size:12px;color:var(--color-ink-secondary);margin-bottom:16px;">
          <code>${escapeHtml(user.email)}</code>
        </p>
        <form id="edit-role-form" style="display:flex;flex-direction:column;gap:14px;">
          <div>
            <label class="form-label" for="er-role">Tugas / Role</label>
            <select id="er-role" class="form-control" ${isSelfKetua ? 'disabled' : ''}>
              ${getAllAvailableRoles().map(r => `<option value="${escapeHtml(r)}" ${r === user.role ? 'selected' : ''}>${escapeHtml(r)}</option>`).join('')}
              ${!isSelfKetua ? `<option value="__add_role__">+ Tambah Role / Lainnya...</option>` : ''}
            </select>
            <input
              id="er-custom-role"
              type="text"
              class="form-control"
              placeholder="Ketik nama divisi/role baru, misal: Videografer, Admin"
              style="display:none;margin-top:8px;"
              maxlength="48"
            />
          </div>
          <div>
            <label class="form-label" for="er-status">Status Akun</label>
            <select id="er-status" class="form-control" ${isSelfKetua ? 'disabled' : ''}>
              ${statusOptions.map(st => `<option value="${escapeHtml(st)}" ${user.status === st ? 'selected' : ''}>${escapeHtml(st)}</option>`).join('')}
            </select>
          </div>
          <div class="modal-footer">
            <button type="button" class="btn-secondary" id="cancel-role-modal">Batal</button>
            <button type="submit" class="btn-primary">Simpan Perubahan</button>
          </div>
        </form>
      </div>
    </div>
  `;

  (isSelfKetua ? document.querySelector('#cancel-role-modal') : document.querySelector('#er-role'))?.focus();
  const onKeyDown = (e) => { if (e.key === 'Escape') close(); };
  const close = () => {
    document.removeEventListener('keydown', onKeyDown);
    modalContainer.innerHTML = '';
  };

  document.addEventListener('keydown', onKeyDown);
  document.querySelector('#close-role-modal')?.addEventListener('click', close);
  document.querySelector('#cancel-role-modal')?.addEventListener('click', close);
  document.querySelector('#role-modal-backdrop')?.addEventListener('click', (e) => {
    if (e.target.id === 'role-modal-backdrop') close();
  });

  const erRoleSelect = document.querySelector('#er-role');
  const erCustomRoleInput = document.querySelector('#er-custom-role');
  erRoleSelect?.addEventListener('change', () => {
    const isCustom = erRoleSelect.value === '__add_role__';
    if (erCustomRoleInput) {
      erCustomRoleInput.style.display = isCustom ? 'block' : 'none';
      if (isCustom) erCustomRoleInput.focus();
    }
  });

  document.querySelector('#edit-role-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    let newRole = isSelfKetua ? user.role : erRoleSelect.value;
    if (!isSelfKetua && newRole === '__add_role__') {
      const customVal = erCustomRoleInput?.value?.trim() || '';
      if (customVal.length < 2) {
        showToast('Ketik nama divisi/role baru minimal 2 karakter.');
        erCustomRoleInput?.focus();
        return;
      }
      newRole = addCustomRole(customVal);
    }
    const newStatus = isSelfKetua ? MEMBER_STATUSES.ACTIVE : document.querySelector('#er-status').value;
    updateMemberRoleAndStatus(user.id, newRole, newStatus);
    close();
    const apiRes = await syncUpdateUser(user.id, { role: newRole, status: newStatus });
    if (!apiRes.ok && !apiRes.isNetworkError) {
      showToast(`Diperbarui lokal, tetapi server menolak: ${apiRes.error}`);
    } else {
      showToast(`Role untuk "${user.email}" diperbarui menjadi ${newRole} (${newStatus})${apiRes.synced ? ' · Sinkron server' : ''}.`);
    }
    renderApp();
  });
}

function openDeleteMemberModal(user, renderApp, showToast) {
  const modalContainer = document.querySelector('#modal-container');
  if (!modalContainer || !user) return;

  modalContainer.innerHTML = `
    <div class="modal-backdrop" id="delete-member-backdrop" role="dialog" aria-modal="true" aria-labelledby="delete-member-title">
      <div class="panel modal-card" style="width:min(420px,100%);">
        <button type="button" class="modal-close-btn" id="close-delete-modal" aria-label="Tutup modal">✕</button>
        <h2 id="delete-member-title" style="font-size:19px;margin:0 0 8px;">Hapus Akses Anggota?</h2>
        <p style="font-size:12px;color:var(--color-ink-secondary);line-height:1.55;margin-bottom:14px;">
          Yakin ingin menghapus anggota ini dari daftar tim?
        </p>

        <div class="detail-kv-grid" style="margin-bottom:16px;">
          <div>
            <span class="filter-label">EMAIL</span>
            <strong><code>${escapeHtml(user.email)}</code></strong>
          </div>
          <div>
            <span class="filter-label">ROLE &amp; STATUS</span>
            <strong>${escapeHtml(user.role)} · ${escapeHtml(user.status)}</strong>
          </div>
        </div>

        <div class="modal-footer">
          <button type="button" class="btn-secondary" id="cancel-delete-modal">Batal</button>
          <button type="button" class="btn-primary" id="confirm-delete-member">Hapus Anggota</button>
        </div>
      </div>
    </div>
  `;

  document.querySelector('#cancel-delete-modal')?.focus();
  const onKeyDown = (e) => { if (e.key === 'Escape') close(); };
  const close = () => {
    document.removeEventListener('keydown', onKeyDown);
    modalContainer.innerHTML = '';
  };

  document.addEventListener('keydown', onKeyDown);
  document.querySelector('#close-delete-modal')?.addEventListener('click', close);
  document.querySelector('#cancel-delete-modal')?.addEventListener('click', close);
  document.querySelector('#delete-member-backdrop')?.addEventListener('click', (e) => {
    if (e.target.id === 'delete-member-backdrop') close();
  });

  document.querySelector('#confirm-delete-member')?.addEventListener('click', async () => {
    const res = removeTeamMember(user.id);
    close();
    if (!res.ok) {
      showToast(res.error || 'Gagal menghapus anggota.');
      return;
    }
    const apiRes = await syncDeleteUser(user.id);
    if (!apiRes.ok && !apiRes.isNetworkError) {
      showToast(`Dihapus lokal, namun gagal di server: ${apiRes.error}`);
    } else {
      showToast(`Anggota "${user.email}" berhasil dihapus dari Manajemen Tim${apiRes.synced ? ' (sinkron server)' : ''}.`);
    }
    renderApp();
  });
}

export function renderUsers() {
  const currentUser = getCurrentUser();
  const currentRole = currentUser?.role || ROLES.KETUA_TIM;

  if (currentRole !== ROLES.KETUA_TIM) {
    return `
      <div class="placeholder-container">
        <span class="placeholder-badge">AKSES DIBATASI (RBAC SIMULASI)</span>
        <h2>Halaman Khusus Ketua Tim</h2>
        <p>Menu <strong>Manajemen Tim</strong> hanya tersedia untuk <strong>Ketua Tim</strong> sebagai Super Admin.</p>
        <div class="placeholder-actions">
          <button type="button" class="btn-primary" data-route="Overview">← Kembali ke Overview</button>
        </div>
      </div>
    `;
  }

  const activeCount = usersData.filter(u => u.status === MEMBER_STATUSES.ACTIVE).length;
  const pendingCount = usersData.filter(u => u.status === MEMBER_STATUSES.PENDING).length;

  return `
    <div class="page-heading">
      <div>
        <h1>Manajemen Tim</h1>
      </div>
    </div>

    ${isDemoMode() ? renderRoleSimulator(currentRole) : ''}

    <!-- Stats -->
    <div class="pip-stats" style="margin-bottom:20px;">
      <div class="pip-stat-item">
        <span class="pip-stat-val">${usersData.length}</span>
        <span class="pip-stat-label">Total anggota tim</span>
      </div>
      <div class="pip-stat-divider"></div>
      <div class="pip-stat-item">
        <span class="pip-stat-val" style="color:var(--color-gold-ink)">${activeCount}</span>
        <span class="pip-stat-label">Aktif</span>
      </div>
      <div class="pip-stat-divider"></div>
      <div class="pip-stat-item">
        <span class="pip-stat-val" style="color:var(--color-red-ink)">${pendingCount}</span>
        <span class="pip-stat-label">Menunggu Aktivasi</span>
      </div>
      <div class="pip-stat-divider"></div>
      <div class="pip-stat-item">
        <span class="pip-stat-val">${getAllAvailableRoles().length}</span>
        <span class="pip-stat-label">Total divisi / role</span>
      </div>
    </div>

    <!-- Invite Form -->
    ${renderInviteMemberPanel()}

    <!-- Team Table -->
    <div class="panel" style="margin-bottom:20px;padding:0 0 8px;">
      <div class="panel-head" style="padding:18px 20px 0;">
        <div>
          <h2>Daftar Anggota Tim</h2>
        </div>
        <span class="demo-badge">DATA SERVER / DATABASE</span>
      </div>
      ${renderUsersTable(currentUser)}
    </div>

    <!-- Roles Matrix -->
    <div class="panel" style="margin-bottom:20px;">
      <div class="panel-head">
        <div>
          <h2>Matriks Kemampuan Peran Inti</h2>
        </div>
        <span class="demo-badge">RBAC MATRIX</span>
      </div>
      ${renderRolesMatrix(currentRole)}
    </div>
  `;
}

export function attachUsersEvents(renderApp, showToast) {
  if (isDemoMode()) {
    document.querySelectorAll('[data-sim-role]').forEach(btn => {
      btn.addEventListener('click', () => {
        const targetRole = btn.dataset.simRole;
        const nextUser = quickSwitchRole(targetRole);
        showToast(`Quick Switch aktif: masuk sebagai ${nextUser?.name || targetRole} (${targetRole}).`);
        renderApp();
      });
    });
  }

  const inviteForm = document.querySelector('#invite-member-form');
  const invEmailEl = document.querySelector('#inv-email');
  const invRoleEl = document.querySelector('#inv-role');
  const invCustomRoleEl = document.querySelector('#inv-custom-role');
  const invErrEl = document.querySelector('#inv-error');

  invRoleEl?.addEventListener('change', () => {
    const isCustom = invRoleEl.value === '__add_role__';
    if (invCustomRoleEl) {
      invCustomRoleEl.style.display = isCustom ? 'block' : 'none';
      if (isCustom) invCustomRoleEl.focus();
    }
  });

  inviteForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const submitBtn = document.querySelector('#btn-invite-submit');
    const origHtml = submitBtn?.innerHTML || '';
    const emailVal = invEmailEl?.value || '';
    let roleVal = invRoleEl?.value || ROLES.COPYWRITER;
    if (roleVal === '__add_role__') {
      const customVal = invCustomRoleEl?.value?.trim() || '';
      if (customVal.length < 2) {
        if (invErrEl) {
          invErrEl.textContent = 'Ketik nama divisi/role baru minimal 2 karakter (misal: Videografer, Admin).';
          invErrEl.style.display = 'block';
        }
        invCustomRoleEl?.focus();
        return;
      }
      roleVal = addCustomRole(customVal);
    }

    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Mendaftarkan...';
    }

    const res = inviteTeamMember({
      email: emailVal,
      role: roleVal,
    });

    if (!res.ok) {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.innerHTML = origHtml;
      }
      if (invErrEl) {
        invErrEl.textContent = res.error;
        invErrEl.style.display = 'block';
      }
      invEmailEl?.focus();
      return;
    }

    const apiRes = await syncInviteUser({
      email: res.user.email,
      role: res.user.role,
      userRecord: res.user,
    });
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.innerHTML = origHtml;
    }
    if (invErrEl) invErrEl.style.display = 'none';
    if (!apiRes.ok && !apiRes.isNetworkError) {
      showToast(`Terdaftar lokal, tetapi gagal sinkron server: ${apiRes.error}`);
    } else {
      showToast(`Berhasil mendaftarkan "${res.user.email}" sebagai ${res.user.role} (Menunggu Aktivasi)${apiRes.synced ? ' · Tersimpan di server' : ''}.`);
    }
    renderApp();
  });

  document.querySelectorAll('.user-report-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const uid = btn.dataset.reportUid;
      const user = usersData.find(u => u.id === uid);
      if (!user) return;
      openMemberReportModal(user, showToast);
    });
  });

  document.querySelectorAll('.user-edit-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const uid = btn.dataset.uid;
      const user = usersData.find(u => u.id === uid);
      if (!user) return;
      openEditRoleModal(user, getCurrentUser(), renderApp, showToast);
    });
  });

  document.querySelectorAll('.user-delete-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const uid = btn.dataset.delUid;
      const user = usersData.find(u => u.id === uid);
      if (!user) return;
      openDeleteMemberModal(user, renderApp, showToast);
    });
  });
}
