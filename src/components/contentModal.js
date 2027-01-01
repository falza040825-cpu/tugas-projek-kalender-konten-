/**
 * Modal Unified & Role-Adaptive Workflow — Yayasan Motivator Qur'an
 * - openNewContentModal: Dapat diakses semua tim (Ketua Tim: Buat & Jadwalkan; Tim: Ajukan ACC ke Ketua)
 *   dengan Platform dinamis, Kategori dinamis, 4 baris Tim yang Bertugas (+ Tambah Orang), tahap awal otomatis.
 * - openDateScheduleModal: Modal detail tanggal kalender berbeda antara Ketua Tim (tabel progres divisi + ACC) vs Anggota Tim.
 * - openContentWorkflowModal: Ruang kerja adaptif untuk 5 peran (Ketua Tim, Copywriter, Talent, Editor, Desain Grafis).
 */

import {
  ROLES,
  TEAM_ROLE_DEFS,
  URGENCY_LEVELS,
  STATUS_TO_META,
  WORKFLOW_STATUSES,
  usersData,
  contentItems,
  calendarItems,
  getCurrentUser,
  getRoleKeyForRole,
  getKetuaStageForItem,
  getPreviousStageInfo,
  getAllPlatforms,
  addCustomPlatform,
  getAllCategories,
  addCustomCategory,
  getPeopleForRoleKey,
  addPersonToRole,
  getTodayIsoLocal,
  computeAutoInitialStatus,
  getDisplayWorkflowStage,
  createContentItem,
  deleteContentItem,
  approveScheduleProposal,
  rejectScheduleProposal,
  updateCopywriterWork,
  submitRoleWorkFlexible,
  ketuaApproveStage,
  ketuaReviseStage,
  undoKetuaStage,
  publishContentWithLiveLink,
  updateContentByKetua,
} from '../data/mockData.js';
import {
  saveMediaFile,
  saveMediaFilesBatch,
  getMediaObjectUrl,
  downloadMediaBlob,
  classifyMediaCategory,
  formatFileSize,
} from '../utils/mediaDb.js';
import {
  escapeHtml,
  isValidHttpUrl,
  normalizePlatformClass,
} from '../utils/helpers.js';
import {
  syncCreateContent,
  syncDeleteContent,
  syncApproveProposal,
  syncRejectProposal,
  syncPipelineSubmit,
  syncPipelineApprove,
  syncPipelineRevise,
  syncPipelineUndo,
  syncPipelinePublish,
  syncAddPlatform,
  syncAddCategory,
  syncAddRoster,
  syncUploadAssets,
} from '../services/backendSync.js';

function getMembersByRole(role) {
  return usersData.filter(u => u.status === 'Aktif' && u.role === role);
}

function copyToClipboard(text, showToast, label = 'Tautan') {
  if (!text) return;
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(text).then(
      () => showToast(`${label} disalin ke clipboard (simulasi lokal).`),
      () => showToast(`${label} siap disalin: ${text}`)
    );
  } else {
    showToast(`${label}: ${text}`);
  }
}

function formatFullDateId(dateStr) {
  if (!dateStr) return '-';
  try {
    const [y, m, d] = dateStr.split('-').map(Number);
    const dt = new Date(y, (m || 1) - 1, d || 1);
    return dt.toLocaleDateString('id-ID', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  } catch {
    return dateStr;
  }
}

function renderPlatformOptions(selected = 'Semua Platform') {
  const plats = getAllPlatforms();
  return [
    ...plats.map(p => `<option value="${escapeHtml(p)}" ${p === selected ? 'selected' : ''}>${escapeHtml(p)}</option>`),
    `<option value="__add_platform__">＋ Tambah Platform (Bebas)...</option>`,
  ].join('');
}

function renderCategoryOptions(selected = 'Edukasi') {
  const cats = getAllCategories();
  return [
    ...cats.map(c => `<option value="${escapeHtml(c)}" ${c === selected ? 'selected' : ''}>${escapeHtml(c)}</option>`),
    `<option value="__add_category__">＋ Tambah Kategori...</option>`,
  ].join('');
}

function renderRolePeopleOptions(roleKey, selected = '') {
  const people = getPeopleForRoleKey(roleKey);
  const chosen = selected || people[0] || '';
  return [
    ...people.map(name => `<option value="${escapeHtml(name)}" ${name === chosen ? 'selected' : ''}>${escapeHtml(name)}</option>`),
    `<option value="__add_person__">＋ Tambah Orang...</option>`,
  ].join('');
}

// ─────────────────────────────────────────────────────────────────────────────
// Konfirmasi Hapus Konten Permanen (Kalender, Alur Produksi, Daftar Tugas)
// ─────────────────────────────────────────────────────────────────────────────

export function openDeleteContentConfirmModal(itemId, renderApp, showToast, onAfterDelete = null) {
  const modalContainer = document.querySelector('#modal-container');
  const item = contentItems.find(c => c.id === itemId);
  if (!modalContainer || !item) return;

  modalContainer.innerHTML = `
    <div class="modal-backdrop" id="delete-content-backdrop" role="dialog" aria-modal="true" aria-labelledby="delete-content-title">
      <div class="panel modal-card" style="width:min(440px,100%);">
        <button type="button" class="modal-close-btn" id="close-del-content" aria-label="Tutup konfirmasi hapus">✕</button>
        <span class="eyebrow" style="color:#FCA5A5;">KONFIRMASI HAPUS KONTEN</span>
        <h2 id="delete-content-title" style="font-size:19px;margin:6px 0 8px;">Hapus Konten Ini?</h2>
        <p style="font-size:12.5px;color:var(--color-ink-secondary);line-height:1.55;margin-bottom:14px;">
          Yakin ingin menghapus konten ini dari kalender dan alur produksi?
        </p>

        <div class="detail-kv-grid" style="margin-bottom:16px;">
          <div>
            <span class="filter-label">TEMA KONTEN</span>
            <strong>${escapeHtml(item.title)}</strong>
          </div>
          <div>
            <span class="filter-label">PLATFORM &amp; TAYANG</span>
            <strong>${escapeHtml(item.platform)} · ${escapeHtml(item.pubDate)}</strong>
          </div>
        </div>

        <div class="modal-footer">
          <button type="button" class="btn-secondary" id="cancel-del-content">Batal</button>
          <button type="button" class="btn-delete-soft" id="confirm-del-content">
            <span aria-hidden="true">🗑</span> Ya, Hapus Konten
          </button>
        </div>
      </div>
    </div>
  `;

  document.querySelector('#cancel-del-content')?.focus();

  const onKeyDown = (e) => { if (e.key === 'Escape') close(); };
  const close = () => {
    document.removeEventListener('keydown', onKeyDown);
    modalContainer.innerHTML = '';
  };

  document.addEventListener('keydown', onKeyDown);
  document.querySelector('#close-del-content')?.addEventListener('click', close);
  document.querySelector('#cancel-del-content')?.addEventListener('click', close);
  document.querySelector('#delete-content-backdrop')?.addEventListener('click', (e) => {
    if (e.target.id === 'delete-content-backdrop') close();
  });

  document.querySelector('#confirm-del-content')?.addEventListener('click', async () => {
    const res = deleteContentItem(item.id);
    close();
    if (res?.ok) {
      const apiRes = await syncDeleteContent(item.id);
      if (!apiRes.ok && !apiRes.isNetworkError) {
        showToast(`Dihapus lokal, namun gagal hapus di server: ${apiRes.error}`);
      }
    }
    if (!res.ok) {
      showToast(res.error || 'Gagal menghapus konten.');
      return;
    }
    showToast(`Konten "${item.title}" berhasil dihapus dari kalender, alur produksi, dan daftar tugas.`);
    renderApp();
    if (typeof onAfterDelete === 'function') {
      onAfterDelete();
    }
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// 1. Modal Buat Konten / Tugas Baru (Dapat Diakses Semua 5 Peran)
// ─────────────────────────────────────────────────────────────────────────────

export function openNewContentModal(renderApp, showToast, defaultDate = '') {
  const user = getCurrentUser();
  if (!user) return;
  const todayIso = getTodayIsoLocal();
  const resolvedPubDate = defaultDate || todayIso;

  const isKetua = user.role === ROLES.KETUA_TIM;
  const modalContainer = document.querySelector('#modal-container');
  if (!modalContainer) return;

  // Default checked: Copywriter & Talent aktif, Editor & Desain Grafis opsional
  const defaultChecked = {
    copywriter: true,
    talent: true,
    editor: false,
    desainGrafis: false,
  };

  modalContainer.innerHTML = `
    <div class="modal-backdrop" id="content-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="content-modal-title">
      <div class="panel modal-card nc-modal-card" style="width:min(640px,100%);">
        <button type="button" class="modal-close-btn" id="close-modal" aria-label="Tutup modal">✕</button>
        <span class="eyebrow">${isKetua ? 'KETUA TIM · KARTU IDE & PENUGASAN' : `${escapeHtml(user.role.toUpperCase())} · PENGAJUAN JADWAL KONTEN`}</span>
        <h2 id="content-modal-title" style="font-size: 20px; margin: 6px 0 6px;">Buat Konten / Tugas Baru</h2>
        <p style="font-size: 12px; color: var(--color-ink-secondary); margin-bottom: 16px;">
          ${isKetua
            ? 'Tahap awal ditentukan otomatis berdasarkan kombinasi tim yang dicentang dan langsung masuk Kalender & Alur Produksi.'
            : 'Jadwal yang Anda buat akan masuk ke Kalender berstatus <strong>Menunggu ACC Ketua</strong> hingga disetujui Ketua Tim.'}
        </p>

        <form id="demo-content-form" novalidate style="display: flex; flex-direction: column; gap: 14px;">
          <!-- Judul / Tema -->
          <div>
            <label class="form-label" for="nc-title">Tema / Judul Konten *</label>
            <input id="nc-title" class="form-control" placeholder="Contoh: Keutamaan Tadabbur Pagi untuk Pekerja" />
            <div id="nc-title-error" class="form-error" role="alert" style="display:none;"></div>
          </div>

          <!-- Platform & Kategori (Dinamis) -->
          <div class="form-grid-2">
            <div>
              <label class="form-label" for="nc-platform">Platform</label>
              <select id="nc-platform" class="form-control">
                ${renderPlatformOptions('Semua Platform')}
              </select>
              <div id="nc-add-platform-row" class="nc-inline-add" style="display:none;">
                <input id="nc-new-platform-input" type="text" class="form-control" placeholder="Nama platform (mis. LinkedIn, WA Channel)" />
                <button type="button" id="nc-add-platform-btn" class="btn-primary nc-inline-btn">Simpan</button>
              </div>
            </div>

            <div>
              <label class="form-label" for="nc-category">Kategori</label>
              <select id="nc-category" class="form-control">
                ${renderCategoryOptions('Edukasi')}
              </select>
              <div id="nc-add-category-row" class="nc-inline-add" style="display:none;">
                <input id="nc-new-category-input" type="text" class="form-control" placeholder="Nama kategori baru..." />
                <button type="button" id="nc-add-category-btn" class="btn-primary nc-inline-btn">Simpan</button>
              </div>
            </div>
          </div>

          <!-- Bagian Tim yang Bertugas (4 Baris Peran + Indikator Warna + Dropdown Orang Dinamis) -->
          <div class="nc-team-section">
            <div class="nc-team-section-head">
              <div>
                <span class="form-label" style="margin-bottom:2px;">Tim yang Bertugas *</span>
                <small class="nc-team-sub">Centang divisi yang terlibat dan pilih personelnya. Warna indikator menyesuaikan pilihan Anda.</small>
              </div>
            </div>

            <div class="nc-team-rows">
              ${TEAM_ROLE_DEFS.map(def => {
                const checked = Boolean(defaultChecked[def.key]);
                return `
                  <div class="nc-team-row-wrap" data-team-wrap="${def.key}">
                    <div class="nc-team-row ${checked ? 'is-checked' : ''}">
                      <label class="nc-team-toggle" for="nc-check-${def.key}">
                        <input
                          type="checkbox"
                          id="nc-check-${def.key}"
                          class="nc-team-checkbox"
                          data-team-check="${def.key}"
                          ${checked ? 'checked' : ''}
                        />
                        <span class="nc-role-dot" style="background:${def.color};box-shadow:0 0 10px ${def.color}66;" aria-hidden="true"></span>
                        <span class="nc-role-text">
                          <strong>${escapeHtml(def.label)}</strong>
                          <small>${escapeHtml(def.colorName)}</small>
                        </span>
                      </label>

                      <select
                        id="nc-person-${def.key}"
                        class="form-control nc-person-select"
                        data-team-person="${def.key}"
                        ${checked ? '' : 'disabled'}
                        aria-label="Pilih personel ${escapeHtml(def.label)}"
                      >
                        ${renderRolePeopleOptions(def.key)}
                      </select>
                    </div>

                    <div class="nc-inline-add nc-inline-person" data-add-person-row="${def.key}" style="display:none;">
                      <input
                        type="text"
                        class="form-control"
                        data-new-person-input="${def.key}"
                        placeholder="Nama anggota baru untuk ${escapeHtml(def.label)}..."
                      />
                      <button type="button" class="btn-primary nc-inline-btn" data-save-person-btn="${def.key}">Tambah</button>
                    </div>
                  </div>
                `;
              }).join('')}
            </div>

            <div id="nc-team-error" class="form-error" role="alert" style="display:none;margin-top:6px;"></div>

            <!-- Preview Otomatis Warna Indikator & Tahap Awal -->
            <div class="nc-auto-stage-bar" id="nc-auto-stage-preview"></div>
          </div>

          <!-- Tanggal Produksi, Publikasi & Prioritas -->
          <div class="form-grid-3">
            <div>
              <label class="form-label" for="nc-prod-date">Tanggal Produksi</label>
              <input id="nc-prod-date" type="date" class="form-control" value="${escapeHtml(todayIso)}" />
            </div>
            <div>
              <label class="form-label" for="nc-pub-date">Tanggal Publikasi (Deadline) *</label>
              <input id="nc-pub-date" type="date" class="form-control" value="${escapeHtml(resolvedPubDate)}" />
              <div id="nc-date-error" class="form-error" role="alert" style="display:none;"></div>
            </div>
            <div>
              <label class="form-label" for="nc-priority">Prioritas</label>
              <select id="nc-priority" class="form-control">
                <option value="Normal">Normal</option>
                <option value="Tinggi">Tinggi</option>
              </select>
            </div>
          </div>

          <!-- Tautan Inspirasi / Referensi Konten -->
          <div>
            <label class="form-label" for="nc-inspiration-url">Tautan Inspirasi / Referensi Konten (opsional)</label>
            <input
              id="nc-inspiration-url"
              type="url"
              class="form-control"
              placeholder="https://www.instagram.com/reel/... atau tautan referensi contoh konten"
            />
            <div id="nc-url-error" class="form-error" role="alert" style="display:none;"></div>
          </div>

          <!-- Brief / Arahan Konten -->
          <div>
            <label class="form-label" for="nc-notes">Brief / Arahan Konten</label>
            <textarea id="nc-notes" class="form-control form-textarea" rows="2" placeholder="Catatan pesan utama, sudut pandang dakwah, hook, atau CTA..."></textarea>
          </div>

          <!-- Tombol Aksi Berbasis Peran -->
          <div class="modal-footer">
            <button type="button" id="cancel-modal" class="btn-secondary">Batal</button>
            <button type="submit" id="btn-submit-new-content" class="btn-primary">
              ${isKetua ? 'Buat & Jadwalkan' : 'Ajukan ACC ke Ketua'}
            </button>
          </div>
        </form>
      </div>
    </div>
  `;

  const titleInput = document.querySelector('#nc-title');
  const platformSelect = document.querySelector('#nc-platform');
  const addPlatformRow = document.querySelector('#nc-add-platform-row');
  const newPlatformInput = document.querySelector('#nc-new-platform-input');
  const categorySelect = document.querySelector('#nc-category');
  const addCategoryRow = document.querySelector('#nc-add-category-row');
  const newCategoryInput = document.querySelector('#nc-new-category-input');
  const previewEl = document.querySelector('#nc-auto-stage-preview');

  let lastValidPlatform = platformSelect?.value || 'Semua Platform';
  let lastValidCategory = categorySelect?.value || 'Edukasi';
  const lastValidPerson = {};
  TEAM_ROLE_DEFS.forEach(def => {
    const sel = document.querySelector(`[data-team-person="${def.key}"]`);
    lastValidPerson[def.key] = sel?.value || '';
  });

  const readCurrentAssignedTeam = () => {
    const team = {};
    TEAM_ROLE_DEFS.forEach(def => {
      const cb = document.querySelector(`[data-team-check="${def.key}"]`);
      const sel = document.querySelector(`[data-team-person="${def.key}"]`);
      const enabled = Boolean(cb?.checked);
      const assigneeVal = sel && sel.value !== '__add_person__' ? sel.value : (lastValidPerson[def.key] || '');
      team[def.key] = {
        enabled,
        assignee: enabled ? assigneeVal : '',
        done: false,
        deliverable: '',
      };
    });
    return team;
  };

  const updateAutoStagePreview = () => {
    if (!previewEl) return;
    const team = readCurrentAssignedTeam();
    const activeDefs = TEAM_ROLE_DEFS.filter(d => team[d.key]?.enabled);
    const autoStage = computeAutoInitialStatus(team, false);

    if (activeDefs.length === 0) {
      previewEl.innerHTML = `<span class="nc-stage-warn">⚠ Pilih minimal 1 divisi pada Tim yang Bertugas.</span>`;
      return;
    }

    const dotsHtml = activeDefs.map(d => `
      <span class="nc-preview-dot-chip" title="${escapeHtml(d.label)} (${escapeHtml(d.colorName)})">
        <i style="background:${d.color};"></i>${escapeHtml(d.label)}
      </span>
    `).join('');

    previewEl.innerHTML = `
      <div class="nc-preview-dots">${dotsHtml}</div>
      <div class="nc-preview-stage">
        ${isKetua
          ? `<span>Tahap Awal Otomatis:</span> <strong>${escapeHtml(autoStage)}</strong>`
          : `<span>Status Pengajuan:</span> <strong>Menunggu ACC Ketua</strong> <small>(Setelah ACC → ${escapeHtml(autoStage)})</small>`}
      </div>
    `;
  };

  updateAutoStagePreview();
  titleInput?.focus();

  // Platform dinamis (+ Tambah Platform Bebas)
  platformSelect?.addEventListener('change', () => {
    if (platformSelect.value === '__add_platform__') {
      if (addPlatformRow) addPlatformRow.style.display = 'flex';
      newPlatformInput?.focus();
    } else {
      lastValidPlatform = platformSelect.value;
      if (addPlatformRow) addPlatformRow.style.display = 'none';
    }
  });

  const confirmAddPlatform = () => {
    const val = newPlatformInput?.value?.trim() || '';
    if (!val) {
      if (platformSelect) platformSelect.value = lastValidPlatform;
      if (addPlatformRow) addPlatformRow.style.display = 'none';
      return;
    }
    const saved = addCustomPlatform(val);
    if (saved && platformSelect) {
      platformSelect.innerHTML = renderPlatformOptions(saved);
      lastValidPlatform = saved;
      if (newPlatformInput) newPlatformInput.value = '';
      if (addPlatformRow) addPlatformRow.style.display = 'none';
      syncAddPlatform(saved).catch(() => {});
      showToast(`Platform "${saved}" disimpan.`);
    }
  };

  document.querySelector('#nc-add-platform-btn')?.addEventListener('click', confirmAddPlatform);
  newPlatformInput?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      confirmAddPlatform();
    }
  });

  // Kategori dinamis (+ Tambah Kategori)
  categorySelect?.addEventListener('change', () => {
    if (categorySelect.value === '__add_category__') {
      if (addCategoryRow) addCategoryRow.style.display = 'flex';
      newCategoryInput?.focus();
    } else {
      lastValidCategory = categorySelect.value;
      if (addCategoryRow) addCategoryRow.style.display = 'none';
    }
  });

  const confirmAddCategory = () => {
    const val = newCategoryInput?.value?.trim() || '';
    if (!val) {
      if (categorySelect) categorySelect.value = lastValidCategory;
      if (addCategoryRow) addCategoryRow.style.display = 'none';
      return;
    }
    const saved = addCustomCategory(val);
    if (saved && categorySelect) {
      categorySelect.innerHTML = renderCategoryOptions(saved);
      lastValidCategory = saved;
      if (newCategoryInput) newCategoryInput.value = '';
      if (addCategoryRow) addCategoryRow.style.display = 'none';
      syncAddCategory(saved).catch(() => {});
      showToast(`Kategori "${saved}" disimpan.`);
    }
  };

  document.querySelector('#nc-add-category-btn')?.addEventListener('click', confirmAddCategory);
  newCategoryInput?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      confirmAddCategory();
    }
  });

  // 4 Baris Tim yang Bertugas: Checkbox toggle & + Tambah Orang per role
  TEAM_ROLE_DEFS.forEach(def => {
    const cb = document.querySelector(`[data-team-check="${def.key}"]`);
    const sel = document.querySelector(`[data-team-person="${def.key}"]`);
    const rowEl = document.querySelector(`[data-team-wrap="${def.key}"] .nc-team-row`);
    const addRow = document.querySelector(`[data-add-person-row="${def.key}"]`);
    const addInput = document.querySelector(`[data-new-person-input="${def.key}"]`);
    const saveBtn = document.querySelector(`[data-save-person-btn="${def.key}"]`);

    cb?.addEventListener('change', () => {
      const checked = Boolean(cb.checked);
      if (sel) sel.disabled = !checked;
      rowEl?.classList.toggle('is-checked', checked);
      if (!checked && addRow) addRow.style.display = 'none';
      const errEl = document.querySelector('#nc-team-error');
      if (errEl) errEl.style.display = 'none';
      updateAutoStagePreview();
    });

    sel?.addEventListener('change', () => {
      if (sel.value === '__add_person__') {
        if (addRow) addRow.style.display = 'flex';
        addInput?.focus();
      } else {
        lastValidPerson[def.key] = sel.value;
        if (addRow) addRow.style.display = 'none';
      }
    });

    const confirmAddPerson = () => {
      const val = addInput?.value?.trim() || '';
      if (!val) {
        if (sel && lastValidPerson[def.key]) sel.value = lastValidPerson[def.key];
        if (addRow) addRow.style.display = 'none';
        return;
      }
      const saved = addPersonToRole(def.key, val);
      if (saved && sel) {
        sel.innerHTML = renderRolePeopleOptions(def.key, saved);
        lastValidPerson[def.key] = saved;
        if (addInput) addInput.value = '';
        if (addRow) addRow.style.display = 'none';
        syncAddRoster(def.key, saved).catch(() => {});
        showToast(`"${saved}" ditambahkan ke daftar ${def.label}.`);
      }
    };

    saveBtn?.addEventListener('click', confirmAddPerson);
    addInput?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        confirmAddPerson();
      }
    });
  });

  const onKeyDown = (e) => { if (e.key === 'Escape') closeModal(); };
  const closeModal = () => {
    document.removeEventListener('keydown', onKeyDown);
    modalContainer.innerHTML = '';
  };

  document.addEventListener('keydown', onKeyDown);
  document.querySelector('#close-modal')?.addEventListener('click', closeModal);
  document.querySelector('#cancel-modal')?.addEventListener('click', closeModal);
  document.querySelector('#content-modal-backdrop')?.addEventListener('click', (e) => {
    if (e.target.id === 'content-modal-backdrop') closeModal();
  });

  document.querySelector('#demo-content-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const titleEl = document.querySelector('#nc-title');
    const titleErr = document.querySelector('#nc-title-error');
    const dateErr = document.querySelector('#nc-date-error');
    const urlErr = document.querySelector('#nc-url-error');
    const teamErr = document.querySelector('#nc-team-error');

    const title = titleEl?.value.trim() || '';
    const platform = (platformSelect?.value && platformSelect.value !== '__add_platform__')
      ? platformSelect.value
      : lastValidPlatform;
    const category = (categorySelect?.value && categorySelect.value !== '__add_category__')
      ? categorySelect.value
      : lastValidCategory;
    const prodDate = document.querySelector('#nc-prod-date')?.value || getTodayIsoLocal();
    const pubDate = document.querySelector('#nc-pub-date')?.value || '';
    const priority = document.querySelector('#nc-priority')?.value || 'Normal';
    const inspirationUrl = document.querySelector('#nc-inspiration-url')?.value.trim() || '';
    const notes = document.querySelector('#nc-notes')?.value.trim() || '';
    const assignedTeam = readCurrentAssignedTeam();
    const hasAnyTeam = TEAM_ROLE_DEFS.some(d => assignedTeam[d.key]?.enabled);

    let hasError = false;
    if (!title) {
      titleErr.textContent = 'Tema / judul konten wajib diisi.';
      titleErr.style.display = 'block';
      titleEl?.focus();
      hasError = true;
    } else {
      titleErr.style.display = 'none';
    }

    if (!hasAnyTeam) {
      teamErr.textContent = 'Centang minimal satu peran pada bagian Tim yang Bertugas.';
      teamErr.style.display = 'block';
      hasError = true;
    } else {
      teamErr.style.display = 'none';
    }

    if (!pubDate) {
      dateErr.textContent = 'Tanggal publikasi wajib dipilih.';
      dateErr.style.display = 'block';
      hasError = true;
    } else if (prodDate && pubDate < prodDate) {
      dateErr.textContent = 'Tanggal publikasi tidak boleh sebelum tanggal produksi.';
      dateErr.style.display = 'block';
      hasError = true;
    } else {
      dateErr.style.display = 'none';
    }

    if (inspirationUrl && !isValidHttpUrl(inspirationUrl)) {
      urlErr.textContent = 'Tautan inspirasi harus diawali https:// atau http://.';
      urlErr.style.display = 'block';
      hasError = true;
    } else {
      urlErr.style.display = 'none';
    }

    if (hasError) return;

    const created = createContentItem({
      title,
      platform,
      category,
      prodDate,
      pubDate,
      deadline: pubDate,
      priority,
      assignedTeam,
      assigneeCopywriter: assignedTeam.copywriter?.assignee || 'Nadia Putri',
      assigneeEditor: assignedTeam.editor?.assignee || 'Raka Pratama',
      inspirationUrl,
      notes,
      asProposal: !isKetua,
    });

    closeModal();
    syncCreateContent(created, { asProposal: !isKetua }).then((apiRes) => {
      if (!apiRes.ok && !apiRes.isNetworkError) {
        showToast(`Tersimpan lokal, tetapi gagal sinkron ke server: ${apiRes.error}`);
      }
    });
    if (isKetua) {
      showToast(`"${created.title}" berhasil dijadwalkan (${created.status}) dan sinkron ke Alur Produksi.`);
    } else {
      showToast(`Usulan "${created.title}" berhasil diajukan (Menunggu ACC Ketua).`);
    }
    renderApp();
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// 2. Modal Detail Jadwal Tanggal Kalender (Berbeda Ketua Tim vs Anggota Tim)
// ─────────────────────────────────────────────────────────────────────────────

function renderDeliverableCell(def, slot, item) {
  const val = String(slot?.deliverable || '').trim();
  const hasMedia = Boolean(slot?.mediaId && slot?.mediaName);
  const linkVal = String(slot?.linkUrl || '').trim();

  if (!val && !hasMedia && !linkVal) return `<span class="cal-dash">—</span>`;

  if (def.key === 'copywriter') {
    const preview = val.length > 140 ? `${val.slice(0, 140)}…` : val;
    return `<div class="cal-deliv-script">${escapeHtml(preview)}</div>`;
  }

  const parts = [];
  if (hasMedia) {
    parts.push(`<div class="cal-deliv-media-chip">📎 ${escapeHtml(slot.mediaName)} <small>(${escapeHtml(slot.mediaCategory || 'Media')})</small></div>`);
  }
  const href = isValidHttpUrl(linkVal) ? linkVal : (isValidHttpUrl(val) ? val : '');
  if (href) {
    parts.push(`<a href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer" class="wf-ext-link">${escapeHtml(def.deliverableLabel)} ↗</a>`);
  } else if (!hasMedia && val) {
    parts.push(`<span class="cal-deliv-text">${escapeHtml(val)}</span>`);
  }

  return parts.join('') || `<span class="cal-dash">—</span>`;
}

export function openDateScheduleModal(dateStr, renderApp, showToast) {
  const modalContainer = document.querySelector('#modal-container');
  const user = getCurrentUser();
  if (!modalContainer || !user) return;

  const isKetua = user.role === ROLES.KETUA_TIM;
  const dayItems = calendarItems.filter(i => i.pubDate === dateStr);
  const niceDate = formatFullDateId(dateStr);

  const renderKetuaItemCard = (item) => {
    const isPendingAcc = item.status === 'Menunggu ACC Ketua';
    const hasInsp = isValidHttpUrl(item.inspirationUrl);
    const activeRoleDefs = TEAM_ROLE_DEFS.filter(d => item.assignedTeam?.[d.key]?.enabled);
    const currentStageLabel = getDisplayWorkflowStage(item);

    return `
      <article class="cal-detail-card ${isPendingAcc ? 'is-pending-acc' : ''}">
        ${isPendingAcc ? `
          <div class="cal-acc-banner">
            <div class="cal-acc-copy">
              <strong>Pengajuan Jadwal Menunggu ACC Ketua</strong>
              <small>${item.proposedBy ? `Diajukan oleh ${escapeHtml(item.proposedBy)}` : 'Diajukan oleh Anggota Tim'}</small>
            </div>
            <div class="cal-acc-actions">
              <button type="button" class="btn-primary cal-acc-approve-btn" data-acc-approve="${escapeHtml(item.id)}">
                ✓ ACC Jadwal
              </button>
              <button type="button" class="btn-secondary btn-danger-outline cal-acc-reject-btn" data-acc-reject="${escapeHtml(item.id)}">
                ✕ Tolak / Revisi Ide
              </button>
            </div>
          </div>
        ` : ''}

        <div class="table-scroll-wrap">
          <table class="cal-detail-table">
            <thead>
              <tr>
                <th>Kategori</th>
                <th>Tema Konten</th>
                <th>Platform</th>
                <th>Link Inspirasi</th>
                <th>Brief Arahan</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><span class="cal-cat-badge cat-${escapeHtml(item.category.toLowerCase().replace(/\s+/g, '-'))}">${escapeHtml(item.category)}</span></td>
                <td>
                  <strong class="cal-detail-theme">${escapeHtml(item.title)}</strong>
                  ${item.priority === 'Tinggi' ? `<span class="priority-badge prio-high" style="margin-left:6px;">Prioritas Tinggi</span>` : ''}
                </td>
                <td><span class="platform-chip ${normalizePlatformClass(item.platform)}">${escapeHtml(item.platform)}</span></td>
                <td>
                  ${hasInsp
                    ? `<a href="${escapeHtml(item.inspirationUrl)}" target="_blank" rel="noopener noreferrer" class="wf-ext-link">Buka Referensi ↗</a>`
                    : `<span class="cal-dash">—</span>`}
                </td>
                <td class="cal-detail-brief">${item.notes ? escapeHtml(item.notes) : '<span class="cal-dash">—</span>'}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <!-- Tabel Progres Tim Bertugas (Baris dinamis HANYA untuk peran yang dicentang) -->
        <div class="cal-progress-section">
          <div class="cal-progress-head">TABEL PROGRES TIM BERTUGAS (${activeRoleDefs.length} DIVISI TERLIBAT)</div>
          <div class="table-scroll-wrap">
            <table class="cal-team-progress-table">
              <thead>
                <tr>
                  <th>Divisi &amp; Personel</th>
                  <th>Status</th>
                  <th>Hasil Kerja / Deliverable</th>
                </tr>
              </thead>
              <tbody>
                ${activeRoleDefs.length > 0 ? activeRoleDefs.map(def => {
                  const slot = item.assignedTeam[def.key];
                  const isDone = Boolean(slot?.done);
                  return `
                    <tr>
                      <td>
                        <div class="cal-prog-role">
                          <span class="cal-prog-dot" style="background:${def.color};"></span>
                          <strong>${escapeHtml(def.label)}</strong>
                          <span class="cal-prog-person">(${escapeHtml(slot?.assignee || 'Belum dipilih')})</span>
                        </div>
                      </td>
                      <td>
                        <span class="cal-prog-status ${isDone ? 'is-done' : 'is-pending'}">
                          ${isDone ? 'Selesai ✓' : 'Belum ✕'}
                        </span>
                      </td>
                      <td>${renderDeliverableCell(def, slot, item)}</td>
                    </tr>
                  `;
                }).join('') : `
                  <tr><td colspan="3" class="cal-dash">Belum ada divisi yang ditugaskan.</td></tr>
                `}
              </tbody>
            </table>
          </div>
        </div>

        <div class="cal-detail-card-foot">
          <span class="cal-stage-now-pill">
            Status Saat Ini: <strong>${escapeHtml(currentStageLabel)}</strong>
          </span>
          <div class="cal-detail-foot-actions">
            <button type="button" class="btn-delete-soft cal-del-item-btn" data-delete-content="${escapeHtml(item.id)}" aria-label="Hapus konten ${escapeHtml(item.title)}">
              <span aria-hidden="true">🗑</span> Hapus
            </button>
            <button type="button" class="btn-secondary cal-open-wf-btn" data-open-wf="${escapeHtml(item.id)}">
              Kelola Konten
            </button>
            <button type="button" class="btn-primary cal-goto-pip-btn" data-goto-pipeline="true">
              Buka di Alur Produksi →
            </button>
          </div>
        </div>
      </article>
    `;
  };

  const renderTeamMemberItemCard = (item) => {
    const isPendingAcc = item.status === 'Menunggu ACC Ketua';
    const hasInsp = isValidHttpUrl(item.inspirationUrl);

    return `
      <article class="cal-detail-card ${isPendingAcc ? 'is-pending-acc' : ''}">
        <div class="table-scroll-wrap">
          <table class="cal-detail-table">
            <thead>
              <tr>
                <th>Kategori</th>
                <th>Tema Konten</th>
                <th>Platform</th>
                <th>Link Inspirasi</th>
                <th>Brief Arahan</th>
                <th>Deadline Publikasi</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><span class="cal-cat-badge cat-${escapeHtml(item.category.toLowerCase().replace(/\s+/g, '-'))}">${escapeHtml(item.category)}</span></td>
                <td>
                  <strong class="cal-detail-theme">${escapeHtml(item.title)}</strong>
                  ${isPendingAcc ? `<div style="margin-top:4px;"><span class="status-pill st-pending">Menunggu ACC Ketua</span></div>` : ''}
                </td>
                <td><span class="platform-chip ${normalizePlatformClass(item.platform)}">${escapeHtml(item.platform)}</span></td>
                <td>
                  ${hasInsp
                    ? `<a href="${escapeHtml(item.inspirationUrl)}" target="_blank" rel="noopener noreferrer" class="wf-ext-link">Buka Referensi ↗</a>`
                    : `<span class="cal-dash">—</span>`}
                </td>
                <td class="cal-detail-brief">${item.notes ? escapeHtml(item.notes) : '<span class="cal-dash">—</span>'}</td>
                <td><strong>${escapeHtml(item.pubDate)}</strong></td>
              </tr>
            </tbody>
          </table>
        </div>
        <div class="cal-detail-card-foot">
          <span class="filter-summary-chip">Status: ${escapeHtml(getDisplayWorkflowStage(item))}</span>
          <div class="cal-detail-foot-actions">
            <button type="button" class="btn-delete-soft cal-del-item-btn" data-delete-content="${escapeHtml(item.id)}" aria-label="Hapus konten ${escapeHtml(item.title)}">
              <span aria-hidden="true">🗑</span> Hapus
            </button>
            <button type="button" class="btn-secondary cal-open-wf-btn" data-open-wf="${escapeHtml(item.id)}">
              Buka Ruang Kerja →
            </button>
          </div>
        </div>
      </article>
    `;
  };

  modalContainer.innerHTML = `
    <div class="modal-backdrop" id="date-detail-backdrop" role="dialog" aria-modal="true" aria-labelledby="date-detail-title">
      <div class="panel modal-card cal-date-modal" style="width:min(${isKetua ? '880px' : '820px'}, 100%);">
        <button type="button" class="modal-close-btn" id="close-date-modal" aria-label="Tutup modal detail tanggal">✕</button>
        <div class="cal-date-modal-head">
          <div>
            <span class="eyebrow">DETAIL JADWAL KALENDER · ${escapeHtml(user.role.toUpperCase())}</span>
            <h2 id="date-detail-title" style="font-size:20px;margin:4px 0 4px;">${escapeHtml(niceDate)}</h2>
            <p style="font-size:12px;color:var(--color-ink-secondary);margin:0;">
              ${dayItems.length > 0
                ? `${dayItems.length} konten terjadwal pada tanggal ini.`
                : 'Belum ada jadwal konten pada tanggal ini.'}
            </p>
          </div>
          <button type="button" class="btn-primary" id="btn-date-add-new" style="height:36px;font-size:12px;">
            <span>＋</span> ${isKetua ? 'Jadwalkan di Tanggal Ini' : 'Ajukan di Tanggal Ini'}
          </button>
        </div>

        <div class="cal-date-modal-body">
          ${dayItems.length > 0
            ? dayItems.map(item => isKetua ? renderKetuaItemCard(item) : renderTeamMemberItemCard(item)).join('')
            : `
              <div class="cal-empty-state" style="padding:36px 20px;">
                Belum ada konten dijadwalkan pada <strong>${escapeHtml(niceDate)}</strong>.
              </div>
            `}
        </div>
      </div>
    </div>
  `;

  const onKeyDown = (e) => { if (e.key === 'Escape') closeModal(); };
  const closeModal = () => {
    document.removeEventListener('keydown', onKeyDown);
    modalContainer.innerHTML = '';
  };

  document.addEventListener('keydown', onKeyDown);
  document.querySelector('#close-date-modal')?.addEventListener('click', closeModal);
  document.querySelector('#date-detail-backdrop')?.addEventListener('click', (e) => {
    if (e.target.id === 'date-detail-backdrop') closeModal();
  });

  document.querySelector('#btn-date-add-new')?.addEventListener('click', () => {
    closeModal();
    openNewContentModal(renderApp, showToast, dateStr);
  });

  // ACC Jadwal / Tolak Revisi (Khusus Ketua Tim)
  document.querySelectorAll('[data-acc-approve]').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.accApprove;
      const updated = approveScheduleProposal(id);
      if (updated) {
        syncApproveProposal(id).catch(() => {});
        showToast(`Jadwal "${updated.title}" di-ACC! Masuk ke tahap ${updated.status}.`);
        renderApp();
        openDateScheduleModal(dateStr, renderApp, showToast);
      }
    });
  });

  document.querySelectorAll('[data-acc-reject]').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.accReject;
      const reason = 'Mohon sesuaikan sudut pandang/brief lalu ajukan kembali.';
      const updated = rejectScheduleProposal(id, reason);
      if (updated) {
        syncRejectProposal(id, reason).catch(() => {});
        showToast(`"${updated.title}" dikembalikan untuk revisi ide.`);
        renderApp();
        openDateScheduleModal(dateStr, renderApp, showToast);
      }
    });
  });

  // Hapus Konten dari Modal Detail Tanggal
  document.querySelectorAll('[data-delete-content]').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.deleteContent;
      closeModal();
      openDeleteContentConfirmModal(id, renderApp, showToast);
    });
  });

  // Buka Ruang Kerja Konten
  document.querySelectorAll('[data-open-wf]').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.openWf;
      closeModal();
      openContentWorkflowModal(id, renderApp, showToast);
    });
  });

  // Pintasan Buka di Alur Produksi
  document.querySelectorAll('[data-goto-pipeline]').forEach(btn => {
    btn.addEventListener('click', () => {
      closeModal();
      document.dispatchEvent(new CustomEvent('ymq:navigate', { detail: { route: 'Alur produksi' } }));
    });
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// 3. Modal Ruang Kerja & Review 5 Peran (Estafet Fleksibel, IndexedDB, CapCut, Recall, Publikasi)
// ─────────────────────────────────────────────────────────────────────────────

function openImageLightbox(src, title = 'Pratinjau Gambar') {
  if (!src || typeof document === 'undefined') return;
  document.querySelector('#wf-image-lightbox')?.remove();
  const overlay = document.createElement('div');
  overlay.id = 'wf-image-lightbox';
  overlay.className = 'wf-lightbox-backdrop';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', title);
  overlay.innerHTML = `
    <div class="wf-lightbox-card">
      <div class="wf-lightbox-head">
        <strong>🖼 ${escapeHtml(title)}</strong>
        <button type="button" class="modal-close-btn wf-lightbox-close" aria-label="Tutup lightbox">✕</button>
      </div>
      <img src="${src}" alt="${escapeHtml(title)}" class="wf-lightbox-img" />
    </div>
  `;
  const closeLb = () => overlay.remove();
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay || e.target.closest('.wf-lightbox-close')) closeLb();
  });
  document.body.appendChild(overlay);
}

function bindLightboxTriggers(containerEl) {
  if (!containerEl) return;
  containerEl.querySelectorAll('[data-lightbox-src]').forEach(img => {
    if (img.dataset.lbBound) return;
    img.dataset.lbBound = '1';
    img.style.cursor = 'zoom-in';
    img.addEventListener('click', (e) => {
      e.stopPropagation();
      openImageLightbox(img.dataset.lightboxSrc, img.dataset.lightboxTitle || img.alt || 'Pratinjau Gambar');
    });
  });
}

function hydrateInlineMediaPreviews(containerEl) {
  if (!containerEl) return;
  containerEl.querySelectorAll('[data-preview-media-id]').forEach(async (el) => {
    const mediaId = el.dataset.previewMediaId;
    const category = el.dataset.previewCategory || 'Video';
    const name = el.dataset.previewName || 'Media';
    const sizeLabel = el.dataset.previewSize || '';
    if (!mediaId) return;

    const url = await getMediaObjectUrl(mediaId);
    if (!url) {
      el.innerHTML = `<div class="wf-muted-hint">📎 ${escapeHtml(name)} (file tersimpan di sesi IndexedDB)</div>`;
      return;
    }

    const sizeBadge = sizeLabel ? ` <small>(${escapeHtml(sizeLabel)})</small>` : '';
    if (category === 'Audio / Backsound') {
      el.innerHTML = `
        <div class="wf-media-player-card">
          <div class="wf-media-player-title">🎵 ${escapeHtml(name)}${sizeBadge}</div>
          <audio controls src="${url}" style="width:100%;height:34px;"></audio>
        </div>
      `;
    } else if (category === 'Gambar / Desain') {
      el.innerHTML = `
        <div class="wf-media-player-card">
          <div class="wf-media-player-title">🖼 ${escapeHtml(name)}${sizeBadge}</div>
          <img src="${url}" alt="${escapeHtml(name)}" class="wf-media-img-preview" data-lightbox-src="${url}" data-lightbox-title="${escapeHtml(name)}" title="Klik untuk perbesar (Lightbox)" />
        </div>
      `;
      bindLightboxTriggers(el);
    } else {
      el.innerHTML = `
        <div class="wf-media-player-card">
          <div class="wf-media-player-title">🎬 ${escapeHtml(name)}${sizeBadge}</div>
          <video controls playsinline src="${url}" class="wf-media-video-preview"></video>
        </div>
      `;
    }
  });
  bindLightboxTriggers(containerEl);
}

function renderLocalFilePreviewHtml(file, cachedUrl = '') {
  if (!file) return '';
  const url = cachedUrl || (typeof URL !== 'undefined' && URL.createObjectURL ? URL.createObjectURL(file) : '');
  if (!url) return '';
  const cat = classifyMediaCategory(file);
  if (cat === 'Audio / Backsound') {
    return `<audio controls src="${url}" style="width:100%;height:34px;margin-top:6px;"></audio>`;
  }
  if (cat === 'Gambar / Desain') {
    return `<img src="${url}" alt="${escapeHtml(file.name)}" class="wf-media-img-preview" data-lightbox-src="${url}" data-lightbox-title="${escapeHtml(file.name)}" title="Klik untuk perbesar (Lightbox)" style="margin-top:6px;" />`;
  }
  return `<video controls playsinline src="${url}" class="wf-media-video-preview" style="margin-top:6px;"></video>`;
}

function getSlotAttachmentsList(slot) {
  if (!slot) return [];
  if (Array.isArray(slot.attachments) && slot.attachments.length > 0) {
    return slot.attachments;
  }
  if (slot.mediaId) {
    return [{
      id: slot.mediaId,
      name: slot.mediaName || 'File Media',
      category: slot.mediaCategory || 'Video',
      sizeLabel: slot.mediaSizeLabel || '',
    }];
  }
  return [];
}

export function openContentWorkflowModal(itemId, renderApp, showToast, opts = {}) {
  const modalContainer = document.querySelector('#modal-container');
  const item = contentItems.find(c => c.id === itemId);
  const user = getCurrentUser();
  if (!modalContainer || !item || !user) return;

  const role = user.role;
  const isKetua = role === ROLES.KETUA_TIM;
  const roleKey = getRoleKeyForRole(role);
  const statusMeta = STATUS_TO_META[item.status] || STATUS_TO_META['Ide'];
  const statusClass = item.isOverdue ? 'st-late' : statusMeta.statusClass;
  const platClass = normalizePlatformClass(item.platform);
  const hasRawDrive = isValidHttpUrl(item.rawFootageUrl);
  const hasInspUrl = isValidHttpUrl(item.inspirationUrl);
  const hasLiveUrl = isValidHttpUrl(item.livePostUrl);

  let bodyHtml = '';
  const briefText = String(item.brief_arahan ?? item.notes ?? '').trim();
  const workingAttachments = !isKetua && roleKey
    ? getSlotAttachmentsList(item.assignedTeam?.[roleKey]).map(att => ({
        kind: 'saved',
        id: att.id,
        name: att.name,
        category: att.category || 'Video',
        sizeLabel: att.sizeLabel || '',
        mimeType: att.mimeType || '',
      }))
    : [];

  if (!isKetua && roleKey) {
    const slot = item.assignedTeam?.[roleKey] || {};
    const slotRevNote = String(slot.catatanRevisi || slot.revisionNote || '').trim();
    const isRevision = slot.status === 'revision';
    const talentSlot = item.assignedTeam?.talent || {};
    const talentAttachments = getSlotAttachmentsList(talentSlot);
    const hasTalentMedia = talentAttachments.length > 0;

    const existingDivVal = slot.targetMode === 'direct' && slot.directTargetKey
      ? slot.directTargetKey
      : 'ketua';
    const buildPeopleOptions = (divKey, preferredPerson = '') => {
      if (!divKey || divKey === 'ketua') return [];
      const roster = getPeopleForRoleKey(divKey);
      const assigned = item.assignedTeam?.[divKey]?.assignee || '';
      const merged = [];
      const seen = new Set();
      [preferredPerson, assigned, ...roster].forEach(n => {
        const clean = String(n || '').trim();
        if (!clean || seen.has(clean.toLowerCase())) return;
        seen.add(clean.toLowerCase());
        merged.push(clean);
      });
      return merged;
    };
    const initialPeople = buildPeopleOptions(existingDivVal, slot.directTargetAssignee || '');
    const initialSelectedPerson = slot.directTargetAssignee || item.assignedTeam?.[existingDivVal]?.assignee || initialPeople[0] || '';
    const currentUrgency = slot.urgency || 'Biasa';

    bodyHtml = `
      ${isRevision && slotRevNote ? `
        <div class="wf-revision-banner">
          <div class="wf-section-label" style="color:#FECACA;">🔄 CATATAN REVISI KETUA TIM (KHUSUS ${escapeHtml(role.toUpperCase())})</div>
          <p class="wf-revision-banner-text">${escapeHtml(slotRevNote)}</p>
        </div>
      ` : ''}

      <div class="wf-brief-box">
        <div class="wf-section-label">ARAHAN KONTEN (BRIEF ASLI)</div>
        <p class="wf-brief-note">${briefText ? escapeHtml(briefText) : 'Ikuti brief & standar kreatif Yayasan Motivator Qur\'an.'}</p>
        ${hasInspUrl ? `
          <div class="wf-link-inline">
            <span>🔗 Referensi Inspirasi:</span>
            <a href="${escapeHtml(item.inspirationUrl)}" target="_blank" rel="noopener noreferrer" class="wf-ext-link">Buka Referensi ↗</a>
          </div>
        ` : ''}
      </div>

      ${roleKey !== 'copywriter' ? `
        <div class="wf-resource-card">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px;">
            <div class="wf-section-label" style="margin-bottom:0;">NASKAH &amp; CAPTION COPYWRITER</div>
            <button type="button" id="btn-copy-script" class="btn-secondary" style="padding:4px 10px;font-size:10px;height:auto;">Salin Teks</button>
          </div>
          <div class="wf-readonly-text">
            <strong>Script:</strong>
            <p>${item.script ? escapeHtml(item.script) : '<em>Belum ada naskah tertulis.</em>'}</p>
            <strong>Caption:</strong>
            <p>${item.caption ? escapeHtml(item.caption) : '<em>Belum ada caption tertulis.</em>'}</p>
          </div>
        </div>
      ` : ''}

      ${roleKey === 'editor' ? `
        <div class="wf-resource-card wf-capcut-card">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:8px;">
            <div>
              <div class="wf-section-label" style="margin-bottom:2px;color:#FDE68A;">MEJA KERJA EDITOR · BAHAN MENTAH &amp; CAPCUT</div>
              <small style="font-size:11px;color:rgba(255,255,255,0.68);">1 klik untuk unduh raw footage, salin script/brief ke clipboard, &amp; buka CapCut.</small>
            </div>
            <button type="button" id="btn-prep-capcut" class="btn-capcut">
              🎬 Siapkan &amp; Edit di CapCut
            </button>
          </div>

          ${hasTalentMedia ? `
            <div class="wf-attachments-grid">
              ${talentAttachments.map(att => `
                <div
                  class="wf-preview-slot"
                  data-preview-media-id="${escapeHtml(att.id)}"
                  data-preview-category="${escapeHtml(att.category || 'Video')}"
                  data-preview-name="${escapeHtml(att.name || 'Media Mentah Talent')}"
                  data-preview-size="${escapeHtml(att.sizeLabel || '')}"
                >
                  <div class="wf-muted-hint">Memuat pratinjau ${escapeHtml(att.name)}...</div>
                </div>
              `).join('')}
            </div>
          ` : ''}

          ${hasRawDrive || isValidHttpUrl(talentSlot.linkUrl) ? `
            <div class="wf-link-box" style="margin-top:8px;">
              <div class="wf-link-url">${escapeHtml(talentSlot.linkUrl || item.rawFootageUrl)}</div>
              <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:6px;">
                <a href="${escapeHtml(talentSlot.linkUrl || item.rawFootageUrl)}" target="_blank" rel="noopener noreferrer" class="btn-secondary wf-link-btn">
                  Buka Raw Footage ↗
                </a>
                <button type="button" id="btn-copy-raw" class="btn-secondary wf-link-btn">Salin Link</button>
              </div>
            </div>
          ` : (!hasTalentMedia ? `<div class="wf-muted-hint">Belum ada bahan mentah dari Talent.</div>` : '')}
        </div>
      ` : ''}

      <form id="wf-member-submit-form" novalidate class="wf-form-stack">
        ${roleKey === 'copywriter' ? `
          <div>
            <label class="form-label" for="wf-script">Script / Naskah Konten *</label>
            <textarea id="wf-script" class="form-control form-textarea" rows="4" placeholder="Tulis hook, isi utama, dan CTA naskah di sini...">${escapeHtml(item.script || '')}</textarea>
          </div>
          <div>
            <label class="form-label" for="wf-caption">Caption Publikasi *</label>
            <textarea id="wf-caption" class="form-control form-textarea" rows="3" placeholder="Tulis caption lengkap beserta tagar yang relevan...">${escapeHtml(item.caption || '')}</textarea>
          </div>
        ` : `
          <!-- 2 Kolom Pengumpulan Media: Batch Multiple Upload Unlimited (Video/Gambar/Audio IndexedDB) + Tempel Tautan -->
          <div class="wf-dual-media-grid">
            <div class="wf-media-col">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px;">
                <label class="form-label" for="wf-media-file" style="margin-bottom:0;">1. Unggah Banyak File (Tanpa Batas)</label>
                <span id="wf-attach-count-pill" class="wf-attach-count-pill">${workingAttachments.length} file</span>
              </div>
              <label class="wf-dropzone" for="wf-media-file">
                <input
                  id="wf-media-file"
                  type="file"
                  multiple
                  accept="video/*,image/*,audio/*,.mp4,.mov,.webm,.jpg,.jpeg,.png,.webp,.mp3,.wav,.m4a"
                  class="wf-file-hidden"
                />
                <span class="wf-dropzone-ic" aria-hidden="true">⬆️</span>
                <strong>Pilih Banyak Video / Foto / Audio</strong>
                <small>.mp4, .mov, .webm, .jpg, .png, .webp, .mp3, .wav, .m4a · Unlimited (IndexedDB)</small>
              </label>
              <div class="wf-add-more-row">
                <button type="button" id="btn-wf-add-more-files" class="btn-secondary wf-add-more-btn">
                  ＋ Tambah File Lagi
                </button>
                <small class="wf-col-hint" style="margin-top:0;">Menambahkan file baru tanpa menghapus file sebelumnya.</small>
              </div>
              <div id="wf-selected-file-preview" class="wf-selected-file-preview"></div>
            </div>

            <div class="wf-media-col">
              <label class="form-label" for="wf-media-link">2. Tempel Tautan / Link (Opsional)</label>
              <input
                id="wf-media-link"
                type="url"
                class="form-control"
                value="${escapeHtml(slot.linkUrl || (roleKey === 'talent' ? item.rawFootageUrl : item.outputUrl) || '')}"
                placeholder="https://drive.google.com/... / Canva / Frame.io"
              />
              <small class="wf-col-hint">
                Anda dapat mengunggah puluhan file video/foto/audio sekaligus, menempel tautan Google Drive/Canva, atau mengisi keduanya.
              </small>
            </div>
          </div>
        `}

        <!-- Dropdown 2-Tahap Tujuan Kirim (Pilih Divisi -> Pilih Nama Anggota) & Tingkat Urgensi -->
        <div class="wf-dispatch-box">
          <div class="wf-handoff-grid">
            <div>
              <label class="form-label" for="wf-target-division">1. Pilih Divisi / Tujuan Kirim</label>
              <select id="wf-target-division" class="form-control">
                <option value="ketua" ${existingDivVal === 'ketua' ? 'selected' : ''}>
                  Ketua Tim (Review / ACC Dulu)
                </option>
                ${TEAM_ROLE_DEFS.map(d => `
                  <option value="${escapeHtml(d.key)}" ${existingDivVal === d.key ? 'selected' : ''}>
                    ${escapeHtml(d.label)}
                  </option>
                `).join('')}
              </select>
            </div>

            <div id="wf-target-person-wrap" class="wf-target-person-wrap" style="${existingDivVal === 'ketua' ? 'display:none;' : ''}">
              <label class="form-label" for="wf-target-person">2. Pilih Nama Anggota Tujuan</label>
              <select id="wf-target-person" class="form-control">
                ${initialPeople.map(person => `
                  <option value="${escapeHtml(person)}" ${person === initialSelectedPerson ? 'selected' : ''}>
                    ${escapeHtml(person)}
                  </option>
                `).join('')}
              </select>
            </div>
          </div>

          <div style="margin-top:10px;">
            <span class="form-label">Tingkat Urgensi Pantauan Ketua Tim</span>
            <div class="wf-urgency-pills" role="radiogroup" aria-label="Tingkat urgensi pengecekan">
              ${URGENCY_LEVELS.map(lvl => `
                <label class="wf-urgency-option ${lvl === currentUrgency ? 'is-selected' : ''} urg-${lvl.toLowerCase()}">
                  <input type="radio" name="wf-urgency" value="${lvl}" ${lvl === currentUrgency ? 'checked' : ''} />
                  <span>${lvl === 'Penting' ? '🚨 ' : ''}${lvl}</span>
                </label>
              `).join('')}
            </div>
          </div>

          <small class="wf-dispatch-note">
            👁 <strong>Tembusan Otomatis Ketua Tim:</strong> Meski dikirim langsung ke anggota divisi tertentu, posisi &amp; urgensi kartu tetap ter-update penuh di papan pantau <strong>Ketua Tim</strong> (bisa ACC, Undo, atau Revisi/Recall).
          </small>
        </div>

        <div id="wf-member-error" class="form-error" role="alert" style="display:none;"></div>

        <div class="modal-footer wf-footer-between">
          <button type="button" id="close-wf-cancel" class="btn-secondary">Tutup</button>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            ${roleKey === 'copywriter' ? `<button type="button" id="btn-cw-draft" class="btn-secondary">Simpan Draft</button>` : ''}
            <button type="submit" id="btn-member-send" class="btn-primary">
              ${isRevision ? '🔄 Kirim Perbaikan →' : '✓ Kirim Hasil Kerja →'}
            </button>
          </div>
        </div>
      </form>
    `;
  } else {
    // ── KETUA TIM (Super Admin — Review Lengkap, ACC Tanpa Catatan, Undo ACC, Revisi Wajib Catatan + Recall, Publikasi Live Link) ──
    const currentBoardStage = getKetuaStageForItem(item);
    const activeStage = opts.focusStage || currentBoardStage;
    const prevStageInfo = getPreviousStageInfo(item);
    const activeRoleDefs = TEAM_ROLE_DEFS.filter(d => item.assignedTeam?.[d.key]?.enabled);
    const isAccProposal = item.status === 'Menunggu ACC Ketua';
    const isSiapTayang = activeStage === 'siap' || item.status === 'Siap Tayang';
    const isPublished = activeStage === 'published' || item.status === 'Dipublikasikan';
    const canReviewStage = ['copywriter', 'talent', 'editor', 'desainGrafis', 'review'].includes(activeStage) && !isAccProposal && !isSiapTayang && !isPublished;

    const pendingSenderKey = item.pendingChairmanReviewRole || '';
    const pendingSenderSlot = pendingSenderKey ? item.assignedTeam?.[pendingSenderKey] : null;
    const isDirectEstafet = Boolean(pendingSenderSlot && pendingSenderSlot.targetMode === 'direct' && pendingSenderSlot.directTargetKey);
    const directSenderDef = isDirectEstafet ? TEAM_ROLE_DEFS.find(d => d.key === pendingSenderKey) : null;
    const directNextDef = isDirectEstafet ? TEAM_ROLE_DEFS.find(d => d.key === pendingSenderSlot.directTargetKey) : null;
    const directNextAssignee = isDirectEstafet
      ? (pendingSenderSlot.directTargetAssignee || item.assignedTeam?.[pendingSenderSlot.directTargetKey]?.assignee || directNextDef?.label || '')
      : '';
    const reviewingDef = TEAM_ROLE_DEFS.find(d => d.key === activeStage);

    const undoButtonHtml = prevStageInfo ? `
      <button
        type="button"
        class="btn-undo-stage btn-undo-stage-modal"
        id="btn-ketua-undo-stage"
        title="Batalkan perpindahan tahap &amp; kembalikan ke ${escapeHtml(prevStageInfo.stageLabel)}"
      >
        ↩ Kembalikan Alur (${escapeHtml(prevStageInfo.stageLabel)})
      </button>
    ` : '';

    bodyHtml = `
      ${isAccProposal ? `
        <div class="wf-approval-banner">
          <div class="wf-section-label" style="color:var(--color-gold-ink);">PENGAJUAN JADWAL BARU (MENUNGGU ACC KETUA)</div>
          <p style="font-size:12px;color:var(--color-ink-secondary);margin:4px 0 10px;">
            Setujui pengajuan jadwal ini agar otomatis masuk ke antrean Tugas Baru divisi pertama.
          </p>
          <div class="wf-approval-actions">
            <button type="button" class="btn-primary" id="btn-wf-acc-approve">✓ ACC Jadwal</button>
            <button type="button" class="btn-secondary btn-danger-outline" id="btn-wf-acc-reject">✕ Tolak / Revisi Ide</button>
          </div>
        </div>
      ` : ''}

      ${isSiapTayang ? `
        <div class="wf-approval-banner wf-publish-banner">
          <div class="wf-section-label" style="color:#6EE7B7;">TAHAP AKHIR · SIAP TAYANG → PUBLIKASI</div>
          <p style="font-size:12px;color:var(--color-ink-secondary);margin:4px 0 10px;">
            Tempel tautan postingan yang sudah tayang (opsional) lalu klik tombol di bawah untuk memindahkan ke kolom <strong>Publikasi (Sudah Tayang)</strong>.
          </p>
          <div style="margin-bottom:10px;">
            <label class="form-label" for="wk-live-post-url">Link Postingan Live</label>
            <input id="wk-live-post-url" type="url" class="form-control" value="${escapeHtml(item.livePostUrl || '')}" placeholder="https://www.instagram.com/reel/... / TikTok / YouTube" />
            <div id="wk-live-url-error" class="form-error" role="alert" style="display:none;"></div>
          </div>
          <div class="wf-approval-actions">
            <button type="button" class="btn-primary" id="btn-mark-published">
              📡 Tandai Sudah Tayang (Publikasi)
            </button>
            ${undoButtonHtml}
          </div>
        </div>
      ` : ''}

      ${isPublished ? `
        <div class="wf-published-banner">
          <div>
            <strong>📡 Konten Sudah Tayang (Publikasi)</strong>
            <small>Seluruh tahapan produksi tuntas dan tercatat di Kalender serta Aset &amp; File.</small>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
            ${hasLiveUrl ? `<a href="${escapeHtml(item.livePostUrl)}" target="_blank" rel="noopener noreferrer" class="btn-primary" style="height:34px;font-size:11.5px;">Lihat Postingan Live ↗</a>` : ''}
            ${undoButtonHtml}
          </div>
        </div>
      ` : ''}

      ${canReviewStage ? `
        <div class="wf-approval-banner ${item.submissionUrgency === 'Penting' ? 'is-urgent-banner' : ''}">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
            <div class="wf-section-label" style="margin-bottom:0;color:#FDE68A;">
              KEPUTUSAN KETUA TIM · ${escapeHtml(activeStage === 'review' ? 'REVIEW AKHIR' : `TAHAP ${reviewingDef?.label?.toUpperCase() || ''}`)}
            </div>
            ${item.submissionUrgency === 'Penting' ? `<span class="pip-urgency-badge is-penting">🚨 URGENSI PENTING</span>` : item.submissionUrgency === 'Sedang' ? `<span class="pip-urgency-badge is-sedang">⚡ URGENSI SEDANG</span>` : ''}
          </div>

          ${isDirectEstafet ? `
            <p class="wf-recall-hint">
              ⚡ Tembusan Estafet Langsung: <strong>${escapeHtml(directSenderDef?.label || 'Tim')}</strong> → <strong>${escapeHtml(directNextDef?.label || 'Berikutnya')} (${escapeHtml(directNextAssignee)})</strong>.
              Klik <strong>Revisi</strong> untuk <strong>menarik otomatis (Recall)</strong> tugas dari ${escapeHtml(directNextAssignee)}, atau klik <strong>↩ Kembalikan Alur</strong> untuk membatalkan perpindahan.
            </p>
          ` : `
            <p style="font-size:12px;color:rgba(255,255,255,0.78);margin:6px 0 10px;">
              Klik <strong>ACC &amp; Lanjutkan</strong> untuk langsung menyetujui tanpa catatan, <strong>Revisi</strong> untuk mengisi catatan perbaikan, atau <strong>↩ Kembalikan Alur</strong> jika salah ACC.
            </p>
          `}

          <div class="wf-approval-actions">
            <button type="button" class="btn-primary" id="btn-ketua-acc-next">
              ✓ ACC &amp; Lanjutkan
            </button>
            <button type="button" class="btn-delete-soft" id="btn-ketua-toggle-revise">
              🔄 Revisi
            </button>
            ${undoButtonHtml}
          </div>

          <!-- Kolom Catatan Perbaikan Ketua Tim HANYA muncul saat tombol Revisi diklik -->
          <div id="ketua-revise-box" class="wf-ketua-revise-box" style="display:none;">
            <label class="form-label" for="wf-ketua-rev-note">Catatan Perbaikan Ketua Tim *</label>
            <textarea
              id="wf-ketua-rev-note"
              class="form-control form-textarea"
              rows="2"
              placeholder="Jelaskan secara singkat bagian mana yang perlu diperbaiki..."
            ></textarea>
            <div id="wf-ketua-rev-error" class="form-error" role="alert" style="display:none;"></div>
            <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:8px;">
              <button type="button" class="btn-secondary" id="btn-ketua-cancel-revise" style="height:32px;font-size:11px;">Batal</button>
              <button type="button" class="btn-delete-soft" id="btn-ketua-confirm-revise" style="height:32px;font-size:11.5px;">
                🔄 Kirim Revisi${isDirectEstafet ? ' &amp; Tarik Otomatis (Recall)' : ''}
              </button>
            </div>
          </div>
        </div>
      ` : ''}

      <!-- Arahan Konten Asli (Terpisah Permanen dari Catatan Revisi) -->
      <div class="wf-brief-box">
        <div class="wf-section-label">ARAHAN KONTEN (BRIEF ASLI) — TETAP UTUH HINGGA PUBLIKASI</div>
        <p class="wf-brief-note">${briefText ? escapeHtml(briefText) : 'Belum ada arahan konten tertulis.'}</p>
        ${hasInspUrl ? `
          <div class="wf-link-inline">
            <span>🔗 Referensi Inspirasi:</span>
            <a href="${escapeHtml(item.inspirationUrl)}" target="_blank" rel="noopener noreferrer" class="wf-ext-link">Buka Referensi ↗</a>
          </div>
        ` : ''}
      </div>

      <!-- Ringkasan Seluruh Hasil Kerja Tiap Divisi (Script, Video, Desain, Audio + Pratinjau IndexedDB) -->
      <div class="wf-resource-card">
        <div class="wf-section-label">HASIL KERJA TERKUMPUL PER DIVISI</div>
        <div class="wf-division-review-list">
          ${activeRoleDefs.map(def => {
            const sl = item.assignedTeam[def.key];
            const isDone = Boolean(sl?.done);
            const hasLink = isValidHttpUrl(sl?.linkUrl);
            const divAttachments = getSlotAttachmentsList(sl);
            const hasMedia = divAttachments.length > 0;
            const divRevNote = String(sl?.catatanRevisi || sl?.revisionNote || '').trim();
            return `
              <div class="wf-div-review-item">
                <div class="wf-div-review-top">
                  <div class="cal-prog-role">
                    <span class="cal-prog-dot" style="background:${def.color};"></span>
                    <strong>${escapeHtml(def.label)}</strong>
                    <span class="cal-prog-person">(${escapeHtml(sl?.assignee || def.label)})</span>
                    ${divAttachments.length > 1 ? `<span class="wf-attach-count-pill">${divAttachments.length} file</span>` : ''}
                  </div>
                  <span class="cal-prog-status ${isDone ? 'is-done' : 'is-pending'}">
                    ${isDone ? 'Selesai ✓' : sl?.status === 'waiting_acc' ? 'Menunggu ACC' : sl?.status === 'revision' ? 'Revisi' : 'Belum ✕'}
                  </span>
                </div>

                ${divRevNote ? `
                  <div class="pip-revision-preview" style="margin-top:6px;">
                    🔄 Catatan Revisi (${escapeHtml(def.label)}): ${escapeHtml(divRevNote)}
                  </div>
                ` : ''}

                ${def.key === 'copywriter' ? `
                  <div class="wf-readonly-text" style="margin-top:6px;">
                    <strong>Script:</strong>
                    <p>${item.script ? escapeHtml(item.script) : '<em>Belum dikirim.</em>'}</p>
                    <strong>Caption:</strong>
                    <p>${item.caption ? escapeHtml(item.caption) : '<em>Belum dikirim.</em>'}</p>
                  </div>
                ` : `
                  <div style="margin-top:6px;display:flex;flex-direction:column;gap:6px;">
                    ${hasMedia ? `
                      <div class="wf-attachments-grid">
                        ${divAttachments.map(att => `
                          <div
                            class="wf-preview-slot"
                            data-preview-media-id="${escapeHtml(att.id)}"
                            data-preview-category="${escapeHtml(att.category || 'Video')}"
                            data-preview-name="${escapeHtml(att.name || def.deliverableLabel)}"
                            data-preview-size="${escapeHtml(att.sizeLabel || '')}"
                          >
                            <div class="wf-muted-hint">Memuat pratinjau ${escapeHtml(att.name)}...</div>
                          </div>
                        `).join('')}
                      </div>
                    ` : ''}
                    ${hasLink ? `<a href="${escapeHtml(sl.linkUrl)}" target="_blank" rel="noopener noreferrer" class="wf-ext-link">🔗 ${escapeHtml(def.deliverableLabel)} (Link) ↗</a>` : ''}
                    ${!hasMedia && !hasLink && sl?.deliverable && isValidHttpUrl(sl.deliverable)
                      ? `<a href="${escapeHtml(sl.deliverable)}" target="_blank" rel="noopener noreferrer" class="wf-ext-link">🔗 ${escapeHtml(def.deliverableLabel)} ↗</a>`
                      : (!hasMedia && !hasLink ? `<span class="cal-dash">Belum ada hasil yang dikirim.</span>` : '')}
                  </div>
                `}
              </div>
            `;
          }).join('')}
        </div>
      </div>

      <!-- Pengaturan Metadata Konten & Hapus -->
      <details class="wf-meta-details">
        <summary>Pengaturan Metadata Konten (Judul, Deadline, Prioritas, Brief)</summary>
        <form id="wf-ketua-form" novalidate class="wf-form-stack" style="margin-top:12px;">
          <div class="form-grid-2">
            <div>
              <label class="form-label" for="wk-title">Judul Konten *</label>
              <input id="wk-title" class="form-control" value="${escapeHtml(item.title)}" />
            </div>
            <div>
              <label class="form-label" for="wk-status">Status Alur</label>
              <select id="wk-status" class="form-control">
                ${WORKFLOW_STATUSES.map(s => `<option value="${escapeHtml(s)}" ${s === item.status ? 'selected' : ''}>${escapeHtml(s)}</option>`).join('')}
              </select>
            </div>
          </div>

          <div class="form-grid-2">
            <div>
              <label class="form-label" for="wk-deadline">Deadline Publikasi</label>
              <input id="wk-deadline" type="date" class="form-control" value="${escapeHtml(item.deadline || item.pubDate)}" />
            </div>
            <div>
              <label class="form-label" for="wk-priority">Prioritas</label>
              <select id="wk-priority" class="form-control">
                <option value="Normal" ${item.priority === 'Normal' ? 'selected' : ''}>Normal</option>
                <option value="Tinggi" ${item.priority === 'Tinggi' ? 'selected' : ''}>Tinggi</option>
              </select>
            </div>
          </div>

          <div>
            <label class="form-label" for="wk-notes">Arahan Konten (Brief Asli)</label>
            <textarea id="wk-notes" class="form-control form-textarea" rows="2">${escapeHtml(briefText)}</textarea>
          </div>

          <div id="wf-ketua-error" class="form-error" role="alert" style="display:none;"></div>

          <div style="display:flex;justify-content:flex-end;">
            <button type="submit" class="btn-secondary">Simpan Perubahan Metadata</button>
          </div>
        </form>
      </details>

      <div class="modal-footer wf-footer-between" style="margin-top:14px;">
        <button type="button" id="btn-wf-delete-content" class="btn-delete-soft">
          <span aria-hidden="true">🗑</span> Hapus Konten
        </button>
        <button type="button" id="close-wf-cancel" class="btn-secondary">Tutup</button>
      </div>
    `;
  }

  modalContainer.innerHTML = `
    <div class="modal-backdrop" id="wf-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="wf-modal-title">
      <div class="panel modal-card nc-modal-card" style="width:min(${isKetua ? '720px' : '660px'}, 100%);">
        <button type="button" class="modal-close-btn" id="close-wf-modal" aria-label="Tutup modal">✕</button>
        <span class="eyebrow">ALUR PRODUKSI · ${escapeHtml(role.toUpperCase())}</span>
        <h2 id="wf-modal-title" style="font-size:19px;margin:6px 0 10px;">${escapeHtml(item.title)}</h2>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px;">
          <span class="platform-chip ${platClass}">${escapeHtml(item.platform)}</span>
          <span class="status-pill ${statusClass}">${item.isOverdue ? '⚑ ' : ''}${escapeHtml(getDisplayWorkflowStage(item))}</span>
          <span class="filter-summary-chip">${escapeHtml(item.category)} · Tayang ${escapeHtml(item.pubDate)}</span>
        </div>
        ${bodyHtml}
      </div>
    </div>
  `;

  hydrateInlineMediaPreviews(modalContainer);

  const onKeyDown = (e) => { if (e.key === 'Escape') closeModal(); };
  const closeModal = () => {
    document.removeEventListener('keydown', onKeyDown);
    modalContainer.innerHTML = '';
  };

  document.addEventListener('keydown', onKeyDown);
  document.querySelector('#close-wf-modal')?.addEventListener('click', closeModal);
  document.querySelector('#close-wf-cancel')?.addEventListener('click', closeModal);
  document.querySelector('#wf-modal-backdrop')?.addEventListener('click', (e) => {
    if (e.target.id === 'wf-modal-backdrop') closeModal();
  });

  // ── Bindings untuk Anggota Tim (Copywriter, Talent, Editor, Desain Grafis) ──
  if (!isKetua && roleKey) {
    // Urgency pill active toggle
    document.querySelectorAll('.wf-urgency-option input[name="wf-urgency"]').forEach(radio => {
      radio.addEventListener('change', () => {
        document.querySelectorAll('.wf-urgency-option').forEach(lbl => lbl.classList.remove('is-selected'));
        radio.closest('.wf-urgency-option')?.classList.add('is-selected');
      });
    });

    // Salin Script/Caption
    document.querySelector('#btn-copy-script')?.addEventListener('click', () => {
      const combined = `SCRIPT:\n${item.script || '-'}\n\nCAPTION:\n${item.caption || '-'}`;
      copyToClipboard(combined, showToast, 'Script & Caption');
    });

    document.querySelector('#btn-copy-raw')?.addEventListener('click', () => {
      const raw = item.assignedTeam?.talent?.linkUrl || item.rawFootageUrl;
      copyToClipboard(raw, showToast, 'Link Raw Footage');
    });

    // Tombol 1-Klik: Siapkan & Edit di CapCut (Khusus Meja Kerja Editor)
    document.querySelector('#btn-prep-capcut')?.addEventListener('click', async () => {
      const talentSlot = item.assignedTeam?.talent || {};
      const slug = String(item.title || 'konten').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 36);
      const structuredName = `YMQ_RAW_${slug}_${item.pubDate || '2026'}`;

      // 1. Unduh video mentah dari IndexedDB (jika tersedia)
      let dlMsg = '';
      const talentList = getSlotAttachmentsList(talentSlot);
      const firstVideo = talentList.find(a => a.category === 'Video') || talentList[0];
      if (firstVideo?.id) {
        const dlRes = await downloadMediaBlob(firstVideo.id, structuredName);
        if (dlRes.ok) {
          dlMsg = `Video mentah "${dlRes.name}" diunduh`;
        }
      } else if (isValidHttpUrl(talentSlot.linkUrl || item.rawFootageUrl)) {
        window.open(talentSlot.linkUrl || item.rawFootageUrl, '_blank', 'noopener,noreferrer');
        dlMsg = 'Tautan Raw Footage dibuka';
      }

      // 2. Salin Script, Caption & Brief Asli ke clipboard
      const clipboardPayload = [
        `TEMA: ${item.title}`,
        `PLATFORM: ${item.platform} · DEADLINE: ${item.pubDate}`,
        `\nBRIEF ASLI:\n${briefText || '-'}`,
        `\nSCRIPT:\n${item.script || '-'}`,
        `\nCAPTION:\n${item.caption || '-'}`,
      ].join('\n');
      try {
        if (navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(clipboardPayload);
        }
      } catch {}

      // 3. Buka CapCut Editor
      window.open('https://www.capcut.com/editor', '_blank', 'noopener,noreferrer');
      showToast(`${dlMsg ? `${dlMsg}, ` : ''}Script/Brief disalin ke clipboard & CapCut Editor dibuka!`);
    });

    // Multi-file upload unlimited (Video, Gambar/Foto, Audio) dengan grid thumbnail preview & tombol "+ Tambah File Lagi"
    const fileInput = document.querySelector('#wf-media-file');
    const addMoreBtn = document.querySelector('#btn-wf-add-more-files');
    const previewBox = document.querySelector('#wf-selected-file-preview');
    const countPill = document.querySelector('#wf-attach-count-pill');

    const renderAttachmentsGridUi = () => {
      if (countPill) {
        countPill.textContent = `${workingAttachments.length} file`;
      }
      if (!previewBox) return;
      if (workingAttachments.length === 0) {
        previewBox.innerHTML = `<div class="wf-muted-hint" style="margin-top:6px;">Belum ada file lokal dipilih. Anda dapat memilih banyak file sekaligus (Video, Foto, Audio).</div>`;
        return;
      }

      previewBox.innerHTML = `
        <div class="wf-attachments-grid" style="margin-top:8px;">
          ${workingAttachments.map((att, idx) => {
            if (att.kind === 'saved') {
              return `
                <div class="wf-attach-item-wrap" data-att-idx="${idx}">
                  <button type="button" class="wf-attach-remove-btn" data-remove-att="${idx}" title="Hapus file ini" aria-label="Hapus ${escapeHtml(att.name)}">✕</button>
                  <div
                    class="wf-preview-slot"
                    data-preview-media-id="${escapeHtml(att.id)}"
                    data-preview-category="${escapeHtml(att.category || 'Video')}"
                    data-preview-name="${escapeHtml(att.name)}"
                    data-preview-size="${escapeHtml(att.sizeLabel || '')}"
                  >
                    <div class="wf-muted-hint">Memuat ${escapeHtml(att.name)}...</div>
                  </div>
                </div>
              `;
            }
            const cat = att.category || classifyMediaCategory(att.file);
            const icon = cat === 'Audio / Backsound' ? '🎵' : cat === 'Gambar / Desain' ? '🖼' : '🎬';
            return `
              <div class="wf-attach-item-wrap" data-att-idx="${idx}">
                <button type="button" class="wf-attach-remove-btn" data-remove-att="${idx}" title="Hapus file ini" aria-label="Hapus ${escapeHtml(att.name)}">✕</button>
                <div class="wf-media-player-card">
                  <div class="wf-media-player-title">
                    ${icon} ${escapeHtml(att.name)} <small>(${escapeHtml(att.sizeLabel)} · ${escapeHtml(cat)})</small>
                  </div>
                  ${renderLocalFilePreviewHtml(att.file, att.objectUrl)}
                </div>
              </div>
            `;
          }).join('')}
        </div>
      `;

      hydrateInlineMediaPreviews(previewBox);
      previewBox.querySelectorAll('[data-remove-att]').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const idx = Number(btn.dataset.removeAtt);
          if (!Number.isNaN(idx) && idx >= 0 && idx < workingAttachments.length) {
            workingAttachments.splice(idx, 1);
            renderAttachmentsGridUi();
          }
        });
      });
    };

    if (roleKey !== 'copywriter') {
      renderAttachmentsGridUi();
    }

    addMoreBtn?.addEventListener('click', () => {
      fileInput?.click();
    });

    fileInput?.addEventListener('change', () => {
      const files = Array.from(fileInput.files || []);
      if (files.length === 0) return;
      files.forEach(f => {
        const cat = classifyMediaCategory(f);
        const objectUrl = typeof URL !== 'undefined' && URL.createObjectURL ? URL.createObjectURL(f) : '';
        workingAttachments.push({
          kind: 'pending',
          file: f,
          name: f.name,
          category: cat,
          sizeLabel: formatFileSize(f.size),
          mimeType: f.type || '',
          objectUrl,
        });
      });
      fileInput.value = '';
      renderAttachmentsGridUi();
    });

    // Simpan Draft (Copywriter)
    document.querySelector('#btn-cw-draft')?.addEventListener('click', () => {
      updateCopywriterWork({
        id: item.id,
        script: document.querySelector('#wf-script')?.value || '',
        caption: document.querySelector('#wf-caption')?.value || '',
        markReadyEdit: false,
      });
      closeModal();
      showToast(`Draft naskah "${item.title}" disimpan ke sesi lokal.`);
      renderApp();
    });

    // Dynamic 2-step recipient dropdown: Pilih Divisi -> Pilih Nama Anggota
    const targetDivSelect = document.querySelector('#wf-target-division');
    const targetPersonWrap = document.querySelector('#wf-target-person-wrap');
    const targetPersonSelect = document.querySelector('#wf-target-person');

    const syncTargetPersonOptions = (divKey) => {
      if (!targetPersonWrap || !targetPersonSelect) return;
      if (!divKey || divKey === 'ketua') {
        targetPersonWrap.style.display = 'none';
        targetPersonSelect.innerHTML = '';
        return;
      }
      const roster = getPeopleForRoleKey(divKey);
      const assigned = item.assignedTeam?.[divKey]?.assignee || '';
      const merged = [];
      const seen = new Set();
      [assigned, ...roster].forEach(n => {
        const clean = String(n || '').trim();
        if (!clean || seen.has(clean.toLowerCase())) return;
        seen.add(clean.toLowerCase());
        merged.push(clean);
      });
      targetPersonSelect.innerHTML = merged
        .map((person, idx) => `<option value="${escapeHtml(person)}" ${idx === 0 ? 'selected' : ''}>${escapeHtml(person)}</option>`)
        .join('');
      targetPersonWrap.style.display = '';
    };

    targetDivSelect?.addEventListener('change', () => {
      syncTargetPersonOptions(targetDivSelect.value);
    });

    // Submit Hasil Kerja Fleksibel (Wajib ACC Ketua atau Estafet 2-Tahap ke Anggota + Tembusan Ketua + Urgensi + IndexedDB)
    document.querySelector('#wf-member-submit-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const errEl = document.querySelector('#wf-member-error');
      const divVal = document.querySelector('#wf-target-division')?.value || 'ketua';
      const personVal = document.querySelector('#wf-target-person')?.value || '';
      const urgencyVal = document.querySelector('input[name="wf-urgency"]:checked')?.value || 'Biasa';
      const isDirect = divVal !== 'ketua';
      const targetMode = isDirect ? 'direct' : 'ketua';
      const directTargetKey = isDirect ? divVal : '';
      const directTargetAssignee = isDirect ? personVal : '';

      const slot = item.assignedTeam?.[roleKey] || {};
      let payload = {
        id: item.id,
        roleKey,
        targetMode,
        directTargetKey,
        directTargetAssignee,
        urgency: urgencyVal,
      };

      if (roleKey === 'copywriter') {
        const sVal = document.querySelector('#wf-script')?.value.trim() || '';
        const cVal = document.querySelector('#wf-caption')?.value.trim() || '';
        if (!sVal || !cVal) {
          if (errEl) {
            errEl.textContent = 'Isi Script / Naskah dan Caption terlebih dahulu sebelum mengirim.';
            errEl.style.display = 'block';
          }
          return;
        }
        payload.script = sVal;
        payload.caption = cVal;
      } else {
        const linkVal = document.querySelector('#wf-media-link')?.value.trim() || '';
        if (linkVal && !isValidHttpUrl(linkVal)) {
          if (errEl) {
            errEl.textContent = 'Tautan harus diawali https:// atau http://.';
            errEl.style.display = 'block';
          }
          return;
        }
        if (workingAttachments.length === 0 && !linkVal) {
          if (errEl) {
            errEl.textContent = 'Unggah minimal 1 file media atau tempel tautan hasil kerja terlebih dahulu.';
            errEl.style.display = 'block';
          }
          return;
        }

        const finalAttachments = [];
        const pendingFiles = workingAttachments.filter(a => a.kind === 'pending' && a.file);
        const savedExisting = workingAttachments.filter(a => a.kind === 'saved');
        savedExisting.forEach(a => {
          finalAttachments.push({
            id: a.id,
            name: a.name,
            category: a.category,
            sizeLabel: a.sizeLabel,
            mimeType: a.mimeType || '',
          });
        });

        if (pendingFiles.length > 0) {
          const batchSaved = await saveMediaFilesBatch(
            pendingFiles.map(p => p.file),
            {
              contentId: item.id,
              contentTitle: item.title,
              roleKey,
              uploader: user.name,
              uploaderInitials: user.avatar,
              approved: false,
            }
          );
          batchSaved.forEach(savedMedia => {
            finalAttachments.push({
              id: savedMedia.id,
              name: savedMedia.name,
              category: savedMedia.category,
              sizeLabel: savedMedia.sizeLabel,
              mimeType: savedMedia.mimeType || '',
            });
          });
        }

        payload.attachments = finalAttachments;
        if (finalAttachments[0]) {
          payload.mediaId = finalAttachments[0].id;
          payload.mediaName = finalAttachments[0].name;
          payload.mediaCategory = finalAttachments[0].category;
          payload.mediaSizeLabel = finalAttachments[0].sizeLabel;
        }
        payload.linkUrl = linkVal;
      }

      const res = submitRoleWorkFlexible(payload);
      if (!res.ok) {
        if (errEl) {
          errEl.textContent = res.error || 'Gagal mengirim hasil kerja.';
          errEl.style.display = 'block';
        }
        return;
      }

      if (pendingFiles.length > 0) {
        syncUploadAssets(pendingFiles, {
          contentId: item.id,
          roleKey,
          project: item.title,
        }).catch(() => {});
      }
      syncPipelineSubmit(item.id, {
        role_key: roleKey,
        script_text: payload.script || '',
        caption_text: payload.caption || '',
        link_url: payload.linkUrl || '',
        target_mode: payload.targetMode,
        direct_target_key: payload.directTargetKey || '',
        direct_target_assignee: payload.directTargetAssignee || '',
        urgency: payload.urgency,
      }).then((apiRes) => {
        if (!apiRes.ok && !apiRes.isNetworkError) {
          showToast(`Tersimpan lokal, namun gagal sinkron ke server: ${apiRes.error}`);
        }
      });

      closeModal();
      const targetDef = directTargetKey ? TEAM_ROLE_DEFS.find(d => d.key === directTargetKey) : null;
      const targetPersonLabel = directTargetAssignee || targetDef?.label || '';
      showToast(
        isDirect && targetDef
          ? `"${item.title}" langsung dikirim ke ${targetPersonLabel} (${targetDef.label}) + tembusan papan Ketua Tim (Urgensi: ${urgencyVal}).`
          : `"${item.title}" dikirim untuk ACC Ketua Tim (Urgensi: ${urgencyVal}).`
      );
      renderApp();
    });
  }

  // ── Bindings untuk Ketua Tim ──
  if (isKetua) {
    const activeStage = opts.focusStage || getKetuaStageForItem(item);
    const pendingDirectSender =
      item.pendingChairmanReviewRole &&
      item.assignedTeam?.[item.pendingChairmanReviewRole]?.targetMode === 'direct'
        ? item.pendingChairmanReviewRole
        : '';

    // Tombol Kembalikan ke Alur Sebelumnya (Undo ACC)
    document.querySelector('#btn-ketua-undo-stage')?.addEventListener('click', () => {
      const res = undoKetuaStage(item.id);
      if (!res.ok) {
        showToast(res.error || 'Tidak dapat mengembalikan alur.');
        return;
      }
      syncPipelineUndo(item.id).catch(() => {});
      closeModal();
      const recallMsg = res.recalledRoles?.length
        ? ` · Estafet di ${res.recalledRoles.join(', ')} otomatis ditarik.`
        : '';
      showToast(`"${item.title}" dikembalikan ke ${res.toStageLabel} (Undo ACC)${recallMsg}`);
      renderApp();
    });

    document.querySelector('#btn-wf-delete-content')?.addEventListener('click', () => {
      closeModal();
      openDeleteContentConfirmModal(item.id, renderApp, showToast);
    });

    document.querySelector('#btn-wf-acc-approve')?.addEventListener('click', () => {
      const updated = approveScheduleProposal(item.id);
      syncApproveProposal(item.id).catch(() => {});
      closeModal();
      showToast(`Jadwal "${item.title}" di-ACC → ${updated?.status || 'Aktif'}!`);
      renderApp();
    });

    document.querySelector('#btn-wf-acc-reject')?.addEventListener('click', () => {
      const reason = 'Perlu penyesuaian ide sebelum masuk jadwal aktif.';
      rejectScheduleProposal(item.id, reason);
      syncRejectProposal(item.id, reason).catch(() => {});
      closeModal();
      showToast(`"${item.title}" dikembalikan untuk revisi ide.`);
      renderApp();
    });

    // ACC & Lanjutkan — TANPA wajib catatan!
    document.querySelector('#btn-ketua-acc-next')?.addEventListener('click', () => {
      const res = ketuaApproveStage({ id: item.id, roleKey: activeStage });
      if (!res.ok) {
        showToast(res.error || 'Gagal memproses ACC.');
        return;
      }
      syncPipelineApprove(item.id, { role_key: activeStage }).catch(() => {});
      closeModal();
      showToast(`"${item.title}" di-ACC & dilanjutkan ke tahap ${res.item.status}! Media disinkron ke Aset & File.`);
      renderApp();
    });

    // Toggle kotak Catatan Perbaikan HANYA saat klik tombol Revisi
    const reviseBox = document.querySelector('#ketua-revise-box');
    const revNoteInput = document.querySelector('#wf-ketua-rev-note');
    const revErrEl = document.querySelector('#wf-ketua-rev-error');

    document.querySelector('#btn-ketua-toggle-revise')?.addEventListener('click', () => {
      if (reviseBox) {
        reviseBox.style.display = 'block';
        revNoteInput?.focus();
      }
    });

    document.querySelector('#btn-ketua-cancel-revise')?.addEventListener('click', () => {
      if (reviseBox) reviseBox.style.display = 'none';
      if (revErrEl) revErrEl.style.display = 'none';
    });

    document.querySelector('#btn-ketua-confirm-revise')?.addEventListener('click', () => {
      const note = revNoteInput?.value?.trim() || '';
      if (!note) {
        if (revErrEl) {
          revErrEl.textContent = 'Catatan perbaikan wajib diisi saat mengembalikan tugas untuk Revisi.';
          revErrEl.style.display = 'block';
        }
        revNoteInput?.focus();
        return;
      }
      const reviseRoleKey = pendingDirectSender || activeStage;
      const res = ketuaReviseStage({ id: item.id, roleKey: reviseRoleKey, revisionNote: note });
      if (!res.ok) {
        if (revErrEl) {
          revErrEl.textContent = res.error;
          revErrEl.style.display = 'block';
        }
        return;
      }
      syncPipelineRevise(item.id, { role_key: reviseRoleKey, revision_note: note }).catch(() => {});
      closeModal();
      const recalledSuffix = res.recalledRoles?.length
        ? ` · Ditarik otomatis (Recall) dari ${res.recalledRoles.join(', ')}!`
        : '';
      showToast(`Revisi dikirim untuk "${item.title}"${recalledSuffix}`);
      renderApp();
    });

    // Publikasi Akhir: Siap Tayang -> Publikasi (Sudah Tayang) + Link Postingan Live
    document.querySelector('#btn-mark-published')?.addEventListener('click', () => {
      const liveEl = document.querySelector('#wk-live-post-url');
      const liveErr = document.querySelector('#wk-live-url-error');
      const liveUrl = liveEl?.value?.trim() || '';
      if (liveUrl && !isValidHttpUrl(liveUrl)) {
        if (liveErr) {
          liveErr.textContent = 'Link Postingan Live harus diawali https:// atau http://.';
          liveErr.style.display = 'block';
        }
        liveEl?.focus();
        return;
      }
      publishContentWithLiveLink({ id: item.id, livePostUrl: liveUrl });
      syncPipelinePublish(item.id, liveUrl).catch(() => {});
      closeModal();
      showToast(`"${item.title}" resmi ditandai Sudah Tayang (Publikasi)!`);
      renderApp();
    });

    document.querySelector('#wf-ketua-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const titleEl = document.querySelector('#wk-title');
      const errEl = document.querySelector('#wf-ketua-error');
      const title = titleEl?.value.trim() || '';
      if (!title) {
        if (errEl) {
          errEl.textContent = 'Judul konten wajib diisi.';
          errEl.style.display = 'block';
        }
        titleEl?.focus();
        return;
      }

      updateContentByKetua({
        id: item.id,
        title,
        status: document.querySelector('#wk-status')?.value || item.status,
        deadline: document.querySelector('#wk-deadline')?.value || item.deadline,
        priority: document.querySelector('#wk-priority')?.value || item.priority,
        notes: document.querySelector('#wk-notes')?.value || '',
      });
      closeModal();
      showToast(`Pengaturan "${title}" diperbarui.`);
      renderApp();
    });
  }
}
