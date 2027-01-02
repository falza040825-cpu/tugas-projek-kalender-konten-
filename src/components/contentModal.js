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
  updateContentFull,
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
  resolveBestMediaPreviewUrl,
  downloadAssetToDevice,
  downloadMultipleAssetsSequentially,
} from '../utils/assetBlobLoader.js';
import {
  escapeHtml,
  isValidHttpUrl,
  normalizePlatformClass,
} from '../utils/helpers.js';
import {
  syncWorkspaceFromBackend,
  syncCreateContent,
  syncUpdateContent,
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
      () => showToast(`${label} disalin ke clipboard.`),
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
  const user = getCurrentUser();
  if (!user || user.role !== ROLES.KETUA_TIM) {
    if (typeof showToast === 'function') showToast('Akses ditolak: hanya Ketua Tim yang dapat menghapus konten.');
    return;
  }
  const modalContainer = document.querySelector('#modal-container');
  const item = contentItems.find(c => c.id === itemId);
  if (!modalContainer || !item) return;

  modalContainer.innerHTML = `
    <div class="modal-backdrop" id="delete-content-backdrop" role="dialog" aria-modal="true" aria-labelledby="delete-content-title">
      <div class="panel modal-card" style="width:min(440px,100%);">
        <button type="button" class="modal-close-btn" id="close-del-content" aria-label="Tutup konfirmasi hapus">✕</button>
        <h2 id="delete-content-title" style="font-size:19px;margin:0 0 8px;">Hapus Konten Ini?</h2>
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
        <h2 id="content-modal-title" style="font-size: 20px; margin: 0 0 14px;">Buat Konten / Tugas Baru</h2>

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
                <span class="form-label" style="margin-bottom:0;">Tim yang Bertugas *</span>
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

  document.querySelector('#demo-content-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const titleEl = document.querySelector('#nc-title');
    const titleErr = document.querySelector('#nc-title-error');
    const dateErr = document.querySelector('#nc-date-error');
    const urlErr = document.querySelector('#nc-url-error');
    const teamErr = document.querySelector('#nc-team-error');
    const submitBtn = document.querySelector('#demo-content-form button[type="submit"]');

    const title = titleEl?.value.trim() || '';
    const platform = (platformSelect?.value && platformSelect.value !== '__add_platform__')
      ? platformSelect.value
      : lastValidPlatform;
    const category = (categorySelect?.value && categorySelect.value !== '__add_category__')
      ? categorySelect.value
      : lastValidCategory;
    const prodDate = String(document.querySelector('#nc-prod-date')?.value || getTodayIsoLocal()).trim().slice(0, 10);
    const pubDate = String(document.querySelector('#nc-pub-date')?.value || '').trim().slice(0, 10);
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

    const origBtnLabel = submitBtn?.textContent || '';
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Menyimpan...';
    }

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

    try {
      const apiRes = await syncCreateContent(created, { asProposal: !isKetua });
      closeModal();
      if (!apiRes.ok && !apiRes.isNetworkError) {
        showToast(`Tersimpan lokal, tetapi gagal sinkron ke server: ${apiRes.error}`);
      } else if (isKetua) {
        showToast(`"${created.title}" berhasil dijadwalkan (${created.status}) dan sinkron ke Manajemen Tugas & Alur Produksi.`);
      } else {
        showToast(`Usulan "${created.title}" berhasil diajukan (Menunggu ACC Ketua).`);
      }
      renderApp();

      if (apiRes.synced) {
        const refreshed = await syncWorkspaceFromBackend();
        if (refreshed?.ok) renderApp();
      }
    } catch (err) {
      if (submitBtn && submitBtn.isConnected) {
        submitBtn.disabled = false;
        submitBtn.textContent = origBtnLabel;
      }
      showToast(`Gagal menyimpan konten: ${err?.message || 'Terjadi kesalahan.'}`);
    }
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
            <button type="button" class="btn-secondary cal-edit-item-btn" data-edit-content="${escapeHtml(item.id)}" aria-label="Edit konten ${escapeHtml(item.title)}">
              <span aria-hidden="true">✏️</span> Edit
            </button>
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
            <h2 id="date-detail-title" style="font-size:20px;margin:0 0 4px;">${escapeHtml(niceDate)}</h2>
            <p style="font-size:12px;color:var(--color-ink-secondary);margin:0;">
              ${dayItems.length > 0
                ? `${dayItems.length} konten terjadwal`
                : 'Belum ada jadwal konten'}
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

  // Edit Konten dari Modal Detail Tanggal (Pre-filled, bisa ubah/hapus divisi & personel)
  document.querySelectorAll('[data-edit-content]').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.editContent;
      closeModal();
      openEditContentModal(id, renderApp, showToast, (updatedDate) => {
        openDateScheduleModal(updatedDate || dateStr, renderApp, showToast);
      });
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
// 2b. Modal Edit Konten (Pre-filled dari Detail Tanggal Kalender — Ubah/Hapus Divisi & Personel)
// ─────────────────────────────────────────────────────────────────────────────

export function openEditContentModal(itemId, renderApp, showToast, onAfterEdit = null) {
  const modalContainer = document.querySelector('#modal-container');
  const item = contentItems.find(c => c.id === itemId);
  if (!modalContainer || !item) return;

  const briefVal = String(item.brief_arahan ?? item.notes ?? '').trim();

  modalContainer.innerHTML = `
    <div class="modal-backdrop" id="edit-content-backdrop" role="dialog" aria-modal="true" aria-labelledby="edit-content-title">
      <div class="panel modal-card nc-modal-card" style="width:min(640px,100%);">
        <button type="button" class="modal-close-btn" id="close-edit-content" aria-label="Tutup modal edit">✕</button>
        <h2 id="edit-content-title" style="font-size:20px;margin:0 0 14px;">Edit Jadwal Konten</h2>

        <form id="edit-content-form" novalidate style="display:flex;flex-direction:column;gap:14px;">
          <div>
            <label class="form-label" for="ec-title">Tema / Judul Konten *</label>
            <input id="ec-title" class="form-control" value="${escapeHtml(item.title)}" />
            <div id="ec-title-error" class="form-error" role="alert" style="display:none;"></div>
          </div>

          <div class="form-grid-2">
            <div>
              <label class="form-label" for="ec-platform">Platform</label>
              <select id="ec-platform" class="form-control">
                ${renderPlatformOptions(item.platform)}
              </select>
            </div>
            <div>
              <label class="form-label" for="ec-category">Kategori</label>
              <select id="ec-category" class="form-control">
                ${renderCategoryOptions(item.category)}
              </select>
            </div>
          </div>

          <div class="nc-team-section">
            <div class="nc-team-section-head">
              <div>
                <span class="form-label" style="margin-bottom:0;">Tim yang Bertugas *</span>
              </div>
            </div>
            <div class="nc-team-rows">
              ${TEAM_ROLE_DEFS.map(def => {
                const slot = item.assignedTeam?.[def.key] || {};
                const checked = Boolean(slot.enabled);
                return `
                  <div class="nc-team-row-wrap" data-ec-team-wrap="${def.key}">
                    <div class="nc-team-row ${checked ? 'is-checked' : ''}">
                      <label class="nc-team-toggle" for="ec-check-${def.key}">
                        <input
                          type="checkbox"
                          id="ec-check-${def.key}"
                          class="nc-team-checkbox"
                          data-ec-check="${def.key}"
                          ${checked ? 'checked' : ''}
                        />
                        <span class="nc-role-dot" style="background:${def.color};box-shadow:0 0 10px ${def.color}66;" aria-hidden="true"></span>
                        <span class="nc-role-text">
                          <strong>${escapeHtml(def.label)}</strong>
                          <small>${escapeHtml(def.colorName)}</small>
                        </span>
                      </label>
                      <select
                        id="ec-person-${def.key}"
                        class="form-control nc-person-select"
                        data-ec-person="${def.key}"
                        ${checked ? '' : 'disabled'}
                        aria-label="Pilih personel ${escapeHtml(def.label)}"
                      >
                        ${renderRolePeopleOptions(def.key, slot.assignee || '')}
                      </select>
                    </div>
                  </div>
                `;
              }).join('')}
            </div>
            <div id="ec-team-error" class="form-error" role="alert" style="display:none;margin-top:6px;"></div>
          </div>

          <div class="form-grid-3">
            <div>
              <label class="form-label" for="ec-prod-date">Tanggal Produksi</label>
              <input id="ec-prod-date" type="date" class="form-control" value="${escapeHtml(item.prodDate || item.pubDate)}" />
            </div>
            <div>
              <label class="form-label" for="ec-pub-date">Tanggal Publikasi (Deadline) *</label>
              <input id="ec-pub-date" type="date" class="form-control" value="${escapeHtml(item.pubDate || item.deadline)}" />
              <div id="ec-date-error" class="form-error" role="alert" style="display:none;"></div>
            </div>
            <div>
              <label class="form-label" for="ec-priority">Prioritas</label>
              <select id="ec-priority" class="form-control">
                <option value="Normal" ${item.priority === 'Normal' ? 'selected' : ''}>Normal</option>
                <option value="Tinggi" ${item.priority === 'Tinggi' ? 'selected' : ''}>Tinggi</option>
              </select>
            </div>
          </div>

          <div>
            <label class="form-label" for="ec-inspiration-url">Tautan Inspirasi / Referensi Konten (opsional)</label>
            <input id="ec-inspiration-url" type="url" class="form-control" value="${escapeHtml(item.inspirationUrl || '')}" placeholder="https://www.instagram.com/reel/..." />
            <div id="ec-url-error" class="form-error" role="alert" style="display:none;"></div>
          </div>

          <div>
            <label class="form-label" for="ec-notes">Brief / Arahan Konten</label>
            <textarea id="ec-notes" class="form-control form-textarea" rows="3">${escapeHtml(briefVal)}</textarea>
          </div>

          <div class="modal-footer">
            <button type="button" class="btn-secondary" id="cancel-edit-content">Batal</button>
            <button type="submit" class="btn-primary" id="btn-save-edit-content">Simpan Perubahan</button>
          </div>
        </form>
      </div>
    </div>
  `;

  TEAM_ROLE_DEFS.forEach(def => {
    const cb = document.querySelector(`[data-ec-check="${def.key}"]`);
    const sel = document.querySelector(`[data-ec-person="${def.key}"]`);
    const rowEl = document.querySelector(`[data-ec-team-wrap="${def.key}"] .nc-team-row`);
    cb?.addEventListener('change', () => {
      const checked = Boolean(cb.checked);
      if (sel) sel.disabled = !checked;
      rowEl?.classList.toggle('is-checked', checked);
    });
  });

  const onKeyDown = (e) => { if (e.key === 'Escape') close(); };
  const close = () => {
    document.removeEventListener('keydown', onKeyDown);
    modalContainer.innerHTML = '';
  };

  document.addEventListener('keydown', onKeyDown);
  document.querySelector('#close-edit-content')?.addEventListener('click', close);
  document.querySelector('#cancel-edit-content')?.addEventListener('click', close);
  document.querySelector('#edit-content-backdrop')?.addEventListener('click', (e) => {
    if (e.target.id === 'edit-content-backdrop') close();
  });

  document.querySelector('#edit-content-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const titleEl = document.querySelector('#ec-title');
    const titleErr = document.querySelector('#ec-title-error');
    const teamErr = document.querySelector('#ec-team-error');
    const dateErr = document.querySelector('#ec-date-error');
    const urlErr = document.querySelector('#ec-url-error');
    const saveBtn = document.querySelector('#btn-save-edit-content');

    const title = titleEl?.value.trim() || '';
    const platform = document.querySelector('#ec-platform')?.value || item.platform;
    const category = document.querySelector('#ec-category')?.value || item.category;
    const prodDate = String(document.querySelector('#ec-prod-date')?.value || item.prodDate).trim().slice(0, 10);
    const pubDate = String(document.querySelector('#ec-pub-date')?.value || '').trim().slice(0, 10);
    const priority = document.querySelector('#ec-priority')?.value || item.priority;
    const inspirationUrl = document.querySelector('#ec-inspiration-url')?.value.trim() || '';
    const notes = document.querySelector('#ec-notes')?.value.trim() || '';

    const nextTeam = {};
    TEAM_ROLE_DEFS.forEach(def => {
      const checked = Boolean(document.querySelector(`[data-ec-check="${def.key}"]`)?.checked);
      const personVal = document.querySelector(`[data-ec-person="${def.key}"]`)?.value || '';
      const cleanPerson = personVal === '__add_person__' ? (getPeopleForRoleKey(def.key)[0] || def.label) : personVal;
      nextTeam[def.key] = {
        enabled: checked,
        assignee: checked ? cleanPerson : '',
      };
    });

    const hasAnyTeam = TEAM_ROLE_DEFS.some(d => nextTeam[d.key]?.enabled);
    let hasError = false;

    if (!title) {
      if (titleErr) { titleErr.textContent = 'Tema / judul konten wajib diisi.'; titleErr.style.display = 'block'; }
      hasError = true;
    } else if (titleErr) { titleErr.style.display = 'none'; }

    if (!hasAnyTeam) {
      if (teamErr) { teamErr.textContent = 'Centang minimal satu divisi yang bertugas.'; teamErr.style.display = 'block'; }
      hasError = true;
    } else if (teamErr) { teamErr.style.display = 'none'; }

    if (!pubDate) {
      if (dateErr) { dateErr.textContent = 'Tanggal publikasi wajib dipilih.'; dateErr.style.display = 'block'; }
      hasError = true;
    } else if (dateErr) { dateErr.style.display = 'none'; }

    if (inspirationUrl && !isValidHttpUrl(inspirationUrl)) {
      if (urlErr) { urlErr.textContent = 'Tautan inspirasi harus diawali https:// atau http://.'; urlErr.style.display = 'block'; }
      hasError = true;
    } else if (urlErr) { urlErr.style.display = 'none'; }

    if (hasError) return;

    const origLabel = saveBtn?.textContent || 'Simpan Perubahan';
    if (saveBtn) {
      saveBtn.disabled = true;
      saveBtn.textContent = 'Menyimpan...';
    }

    const res = updateContentFull({
      id: item.id,
      title,
      platform: platform === '__add_platform__' ? item.platform : platform,
      category: category === '__add_category__' ? item.category : category,
      prodDate,
      pubDate,
      priority,
      inspirationUrl,
      notes,
      assignedTeam: nextTeam,
    });

    if (!res.ok) {
      if (saveBtn) { saveBtn.disabled = false; saveBtn.textContent = origLabel; }
      showToast(res.error || 'Gagal menyimpan perubahan konten.');
      return;
    }

    try {
      const apiRes = await syncUpdateContent(item.id, {
        title: res.item.title,
        platform_name: res.item.platform,
        category_name: res.item.category,
        workflow_status: res.item.status,
        prod_date: res.item.prodDate,
        pub_date: res.item.pubDate,
        deadline_date: res.item.pubDate,
        priority_level: res.item.priority,
        inspiration_url: res.item.inspirationUrl,
        brief_arahan: res.item.brief_arahan,
        assigned_team: res.item.assignedTeam,
      });

      close();
      if (!apiRes.ok && !apiRes.isNetworkError) {
        showToast(`Perubahan disimpan lokal, namun gagal sinkron ke server: ${apiRes.error}`);
      } else {
        showToast(`Jadwal "${res.item.title}" berhasil diperbarui dan disinkronkan ke Tugas & Alur Produksi.`);
      }
      renderApp();

      if (apiRes.synced) {
        const refreshed = await syncWorkspaceFromBackend();
        if (refreshed?.ok) renderApp();
      }
      if (typeof onAfterEdit === 'function') {
        onAfterEdit(res.item.pubDate);
      }
    } catch (err) {
      if (saveBtn && saveBtn.isConnected) {
        saveBtn.disabled = false;
        saveBtn.textContent = origLabel;
      }
      showToast(`Gagal memperbarui konten: ${err?.message || 'Error'}`);
    }
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// 3. Modal Ruang Kerja & Review 5 Peran (Estafet Fleksibel, IndexedDB, CapCut, Desain, Recall, Publikasi)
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
    const downloadUrl = el.dataset.previewDownloadUrl || '';
    const category = el.dataset.previewCategory || 'Video';
    const name = el.dataset.previewName || 'Media';
    const sizeLabel = el.dataset.previewSize || '';
    if (!mediaId) return;

    const res = await resolveBestMediaPreviewUrl({ id: mediaId, mediaId, downloadUrl });
    if (!el.isConnected) return;
    if (!res.ok || !res.url) {
      el.innerHTML = `<div class="wf-muted-hint">⚠️ ${escapeHtml(name)} — ${escapeHtml(res.error || 'Pratinjau tidak tersedia')}</div>`;
      return;
    }

    const safeUrl = /^(blob:|https?:\/\/)/i.test(String(res.url || '')) ? escapeHtml(res.url) : '';
    if (!safeUrl) {
      el.innerHTML = `<div class="wf-muted-hint">⚠️ ${escapeHtml(name)} — URL media tidak valid.</div>`;
      return;
    }
    const sizeBadge = sizeLabel ? ` <small>(${escapeHtml(sizeLabel)})</small>` : '';
    const dlBtn = `<button type="button" class="btn-secondary wf-inline-dl-btn" data-inline-dl-id="${escapeHtml(mediaId)}" data-inline-dl-url="${escapeHtml(downloadUrl)}" data-inline-dl-name="${escapeHtml(name)}" style="padding:3px 8px;font-size:10px;height:auto;">⬇ Unduh</button>`;

    if (category === 'Audio / Backsound') {
      el.innerHTML = `
        <div class="wf-media-player-card">
          <div class="wf-media-player-title" style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
            <span>🎵 ${escapeHtml(name)}${sizeBadge}</span>${dlBtn}
          </div>
          <audio controls src="${safeUrl}" style="width:100%;height:34px;"></audio>
        </div>
      `;
    } else if (category === 'Gambar / Desain') {
      el.innerHTML = `
        <div class="wf-media-player-card">
          <div class="wf-media-player-title" style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
            <span>🖼 ${escapeHtml(name)}${sizeBadge}</span>${dlBtn}
          </div>
          <img src="${safeUrl}" alt="" class="wf-media-img-preview" data-lightbox-src="${safeUrl}" data-lightbox-title="${escapeHtml(name)}" title="Klik untuk perbesar (Lightbox)" />
        </div>
      `;
      bindLightboxTriggers(el);
    } else if (category === 'Dokumen') {
      el.innerHTML = `
        <div class="wf-media-player-card">
          <div class="wf-media-player-title" style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
            <span>📄 ${escapeHtml(name)}${sizeBadge}</span>${dlBtn}
          </div>
        </div>
      `;
    } else {
      el.innerHTML = `
        <div class="wf-media-player-card">
          <div class="wf-media-player-title" style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
            <span>🎬 ${escapeHtml(name)}${sizeBadge}</span>${dlBtn}
          </div>
          <video controls playsinline preload="metadata" src="${safeUrl}" class="wf-media-video-preview"></video>
        </div>
      `;
    }

    el.querySelector('.wf-inline-dl-btn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      downloadAssetToDevice({ id: mediaId, mediaId, downloadUrl, name });
    });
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
                  data-preview-download-url="${escapeHtml(att.downloadUrl || '')}"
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

      ${roleKey === 'desainGrafis' ? (() => {
        const designSourceFiles = [
          ...getSlotAttachmentsList(item.assignedTeam?.talent),
          ...getSlotAttachmentsList(item.assignedTeam?.editor),
        ];
        const designSourceLink = talentSlot.linkUrl || item.rawFootageUrl || '';
        return `
          <div class="wf-resource-card wf-design-card">
            <div class="wf-section-label" style="margin-bottom:8px;color:#93C5FD;">MEJA KERJA DESAIN GRAFIS · BAHAN &amp; APLIKASI DESAIN</div>
            <div class="wf-design-apps-row">
              <button type="button" class="btn-design-app is-canva" data-design-app="canva">🎨 Canva</button>
              <button type="button" class="btn-design-app is-figma" data-design-app="figma">📐 Figma</button>
              <button type="button" class="btn-design-app is-ps" data-design-app="photoshop">🖥 Photoshop / Software Lokal</button>
              <button type="button" class="btn-design-app is-other" data-design-app="other">✨ Lainnya</button>
            </div>

            ${designSourceFiles.length > 0 ? `
              <div class="wf-attachments-grid" style="margin-top:10px;">
                ${designSourceFiles.map(att => `
                  <div
                    class="wf-preview-slot"
                    data-preview-media-id="${escapeHtml(att.id)}"
                    data-preview-download-url="${escapeHtml(att.downloadUrl || '')}"
                    data-preview-category="${escapeHtml(att.category || 'Gambar / Desain')}"
                    data-preview-name="${escapeHtml(att.name || 'Bahan Desain')}"
                    data-preview-size="${escapeHtml(att.sizeLabel || '')}"
                  >
                    <div class="wf-muted-hint">Memuat pratinjau ${escapeHtml(att.name)}...</div>
                  </div>
                `).join('')}
              </div>
            ` : ''}

            ${isValidHttpUrl(designSourceLink) ? `
              <div class="wf-link-box" style="margin-top:8px;">
                <div class="wf-link-url">${escapeHtml(designSourceLink)}</div>
                <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:6px;">
                  <a href="${escapeHtml(designSourceLink)}" target="_blank" rel="noopener noreferrer" class="btn-secondary wf-link-btn">
                    Buka Tautan Bahan ↗
                  </a>
                  <button type="button" id="btn-copy-raw" class="btn-secondary wf-link-btn">Salin Link</button>
                </div>
              </div>
            ` : (designSourceFiles.length === 0 ? `<div class="wf-muted-hint" style="margin-top:8px;">Belum ada berkas bahan dari tahap sebelumnya. Klik tombol aplikasi di atas untuk menyalin brief &amp; membuka ruang desain.</div>` : '')}
          </div>
        `;
      })() : ''}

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
          <div class="wf-section-label" style="color:var(--color-gold-ink);margin-bottom:10px;">PENGAJUAN JADWAL BARU (MENUNGGU ACC KETUA)</div>
          <div class="wf-approval-actions">
            <button type="button" class="btn-primary" id="btn-wf-acc-approve">✓ ACC Jadwal</button>
            <button type="button" class="btn-secondary btn-danger-outline" id="btn-wf-acc-reject">✕ Tolak / Revisi Ide</button>
          </div>
        </div>
      ` : ''}

      ${isSiapTayang ? `
        <div class="wf-approval-banner wf-publish-banner">
          <div class="wf-section-label" style="color:#6EE7B7;margin-bottom:10px;">TAHAP AKHIR · SIAP TAYANG → PUBLIKASI</div>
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
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
            ${hasLiveUrl ? `<a href="${escapeHtml(item.livePostUrl)}" target="_blank" rel="noopener noreferrer" class="btn-primary" style="height:34px;font-size:11.5px;">Lihat Postingan Live ↗</a>` : ''}
            ${undoButtonHtml}
          </div>
        </div>
      ` : ''}

      ${canReviewStage ? `
        <div class="wf-approval-banner ${item.submissionUrgency === 'Penting' ? 'is-urgent-banner' : ''}">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:10px;">
            <div class="wf-section-label" style="margin-bottom:0;color:#FDE68A;">
              KEPUTUSAN KETUA TIM · ${escapeHtml(activeStage === 'review' ? 'REVIEW AKHIR' : `TAHAP ${reviewingDef?.label?.toUpperCase() || ''}`)}
            </div>
            ${item.submissionUrgency === 'Penting' ? `<span class="pip-urgency-badge is-penting">🚨 URGENSI PENTING</span>` : item.submissionUrgency === 'Sedang' ? `<span class="pip-urgency-badge is-sedang">⚡ URGENSI SEDANG</span>` : ''}
          </div>

          ${isDirectEstafet ? `
            <p class="wf-recall-hint">
              ⚡ Estafet: <strong>${escapeHtml(directSenderDef?.label || 'Tim')}</strong> → <strong>${escapeHtml(directNextDef?.label || 'Berikutnya')} (${escapeHtml(directNextAssignee)})</strong>
            </p>
          ` : ''}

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

      <!-- Ringkasan Hasil Final & Unduh Langsung (Tahap Menunggu Review Akhir / Siap Tayang / Publikasi) -->
      ${(activeStage === 'review' || isSiapTayang || isPublished) ? (() => {
        const finalMediaList = [
          ...getSlotAttachmentsList(item.assignedTeam?.editor),
          ...getSlotAttachmentsList(item.assignedTeam?.desainGrafis),
        ];
        const fallbackFinalMedia = finalMediaList.length > 0 ? finalMediaList : getSlotAttachmentsList(item.assignedTeam?.talent);
        const finalExtLink = item.assignedTeam?.editor?.linkUrl
          || item.assignedTeam?.desainGrafis?.linkUrl
          || item.outputUrl
          || '';
        return `
          <div class="wf-resource-card wf-final-ready-card">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:10px;">
              <div class="wf-section-label" style="margin-bottom:0;color:#6EE7B7;">📦 HASIL FINAL SIAP TAYANG &amp; UNDUH</div>
              <div style="display:flex;gap:8px;flex-wrap:wrap;">
                <button type="button" id="btn-ketua-copy-script" class="btn-secondary" style="padding:5px 10px;font-size:11px;height:auto;">📋 Salin Teks</button>
                ${fallbackFinalMedia.length > 0 ? `
                  <button type="button" id="btn-ketua-download-final" class="btn-primary" style="padding:5px 12px;font-size:11px;height:auto;">
                    ⬇ Download Video / Hasil Final (${fallbackFinalMedia.length})
                  </button>
                ` : ''}
              </div>
            </div>

            ${(item.script || item.caption) ? `
              <div class="wf-readonly-text" style="margin-bottom:10px;">
                <strong>Script:</strong>
                <p>${item.script ? escapeHtml(item.script) : '<em>-</em>'}</p>
                <strong>Caption:</strong>
                <p>${item.caption ? escapeHtml(item.caption) : '<em>-</em>'}</p>
              </div>
            ` : ''}

            ${fallbackFinalMedia.length > 0 ? `
              <div class="wf-attachments-grid">
                ${fallbackFinalMedia.map(att => `
                  <div
                    class="wf-preview-slot"
                    data-preview-media-id="${escapeHtml(att.id)}"
                    data-preview-download-url="${escapeHtml(att.downloadUrl || '')}"
                    data-preview-category="${escapeHtml(att.category || 'Video')}"
                    data-preview-name="${escapeHtml(att.name || 'Hasil Final')}"
                    data-preview-size="${escapeHtml(att.sizeLabel || '')}"
                  >
                    <div class="wf-muted-hint">Memuat pratinjau ${escapeHtml(att.name)}...</div>
                  </div>
                `).join('')}
              </div>
            ` : ''}

            ${isValidHttpUrl(finalExtLink) ? `
              <div style="margin-top:8px;">
                <a href="${escapeHtml(finalExtLink)}" target="_blank" rel="noopener noreferrer" class="wf-ext-link">🔗 Buka Tautan Video / Hasil Final ↗</a>
              </div>
            ` : ''}
          </div>
        `;
      })() : ''}

      <!-- Ringkasan Seluruh Hasil Kerja Tiap Divisi (Script, Video, Desain, Audio + Pratinjau Server/IndexedDB) -->
      <div class="wf-resource-card">
        <div class="wf-section-label">HASIL KERJA TERKUMPUL PER DIVISI</div>
        <div class="wf-division-review-list">
          ${activeRoleDefs.map(def => {
            const sl = item.assignedTeam[def.key];
            const hasLink = isValidHttpUrl(sl?.linkUrl);
            const divAttachments = getSlotAttachmentsList(sl);
            const hasMedia = divAttachments.length > 0;
            const hasTextDeliverable = Boolean(sl?.deliverable && String(sl.deliverable).trim());
            const hasCopywriterContent = Boolean((item.script && item.script.trim()) || (item.caption && item.caption.trim()) || hasTextDeliverable);
            const isActuallyDone = Boolean(sl?.done) && sl?.status === 'done';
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
                  <span class="cal-prog-status ${isActuallyDone ? 'is-done' : 'is-pending'}">
                    ${isActuallyDone ? 'Selesai ✓' : sl?.status === 'waiting_acc' ? 'Menunggu ACC' : sl?.status === 'revision' ? 'Revisi' : 'Belum ✕'}
                  </span>
                </div>

                ${divRevNote ? `
                  <div class="pip-revision-preview" style="margin-top:6px;">
                    🔄 Catatan Revisi (${escapeHtml(def.label)}): ${escapeHtml(divRevNote)}
                  </div>
                ` : ''}

                ${def.key === 'copywriter' ? `
                  <div class="wf-readonly-text" style="margin-top:6px;">
                    ${hasCopywriterContent ? `
                      <strong>Script:</strong>
                      <p>${item.script ? escapeHtml(item.script) : (hasTextDeliverable ? escapeHtml(sl.deliverable) : '<em>-</em>')}</p>
                      <strong>Caption:</strong>
                      <p>${item.caption ? escapeHtml(item.caption) : '<em>-</em>'}</p>
                    ` : `<span class="cal-dash">Belum ada naskah / caption yang dikirim.</span>`}
                  </div>
                ` : `
                  <div style="margin-top:6px;display:flex;flex-direction:column;gap:6px;">
                    ${hasMedia ? `
                      <div class="wf-attachments-grid">
                        ${divAttachments.map(att => `
                          <div
                            class="wf-preview-slot"
                            data-preview-media-id="${escapeHtml(att.id)}"
                            data-preview-download-url="${escapeHtml(att.downloadUrl || '')}"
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
                    ${!hasMedia && !hasLink && hasTextDeliverable
                      ? (isValidHttpUrl(sl.deliverable)
                        ? `<a href="${escapeHtml(sl.deliverable)}" target="_blank" rel="noopener noreferrer" class="wf-ext-link">🔗 ${escapeHtml(def.deliverableLabel)} ↗</a>`
                        : `<span class="cl-muted" style="font-size:12px;">📎 ${escapeHtml(sl.deliverable)}</span>`)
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
        <h2 id="wf-modal-title" style="font-size:19px;margin:0 0 10px;">${escapeHtml(item.title)}</h2>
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

    // Tombol 1-Klik: Siapkan & Edit di CapCut (Khusus Meja Kerja Editor — Auto-Download Semua Bahan Mentah + Salin Brief + Buka CapCut)
    document.querySelector('#btn-prep-capcut')?.addEventListener('click', async () => {
      const capBtn = document.querySelector('#btn-prep-capcut');
      const origLabel = capBtn?.textContent || '🎬 Siapkan & Edit di CapCut';
      if (capBtn) {
        capBtn.disabled = true;
        capBtn.textContent = '⏳ Menyiapkan bahan...';
      }

      try {
        const talentSlot = item.assignedTeam?.talent || {};
        const talentList = getSlotAttachmentsList(talentSlot);

        // 1. Auto-Download seluruh file bahan mentah Talent (jeda 300ms antar file)
        let downloadedCount = 0;
        if (talentList.length > 0) {
          const dlStats = await downloadMultipleAssetsSequentially(talentList, 300);
          downloadedCount = dlStats.downloadedCount;
        } else if (isValidHttpUrl(talentSlot.linkUrl || item.rawFootageUrl)) {
          window.open(talentSlot.linkUrl || item.rawFootageUrl, '_blank', 'noopener,noreferrer');
        }

        // 2. Salin Arahan Konten (Brief), Script, & Caption Copywriter ke clipboard
        const clipboardPayload = [
          `TEMA: ${item.title}`,
          `PLATFORM: ${item.platform} · DEADLINE: ${item.pubDate}`,
          `\nARAHAN KONTEN (BRIEF):\n${briefText || '-'}`,
          `\nSCRIPT:\n${item.script || '-'}`,
          `\nCAPTION:\n${item.caption || '-'}`,
        ].join('\n');
        try {
          if (navigator.clipboard?.writeText) {
            await navigator.clipboard.writeText(clipboardPayload);
          }
        } catch {}

        showToast(
          downloadedCount > 0
            ? `Mengunduh ${downloadedCount} file bahan mentah, naskah disalin, membuka CapCut...`
            : 'Naskah & brief disalin ke clipboard, membuka CapCut...'
        );

        // 3. Beri jeda singkat (~850ms) agar unduhan terpicu sebelum membuka CapCut
        setTimeout(() => {
          window.open('https://www.capcut.com/editor', '_blank', 'noopener,noreferrer');
        }, 850);
      } finally {
        if (capBtn && capBtn.isConnected) {
          capBtn.disabled = false;
          capBtn.textContent = origLabel;
        }
      }
    });

    // Tombol 1-Klik: Meja Kerja Desain Grafis (Canva, Figma, Photoshop/Lokal, Lainnya)
    document.querySelectorAll('[data-design-app]').forEach(appBtn => {
      appBtn.addEventListener('click', async () => {
        const appKey = appBtn.dataset.designApp;
        const appMeta = {
          canva: { name: 'Canva', url: 'https://www.canva.com/' },
          figma: { name: 'Figma', url: 'https://www.figma.com/' },
          photoshop: { name: 'Photoshop / Software Lokal', url: '' },
          other: { name: 'Aplikasi Desain Lokal', url: '' },
        }[appKey] || { name: 'Aplikasi Desain', url: '' };

        const origText = appBtn.textContent;
        appBtn.disabled = true;
        appBtn.textContent = '⏳ Menyiapkan...';

        try {
          const sourceFiles = [
            ...getSlotAttachmentsList(item.assignedTeam?.talent),
            ...getSlotAttachmentsList(item.assignedTeam?.editor),
          ];

          // 1. Auto-Download semua file bahan foto/media (jeda 300ms antar file)
          let downloadedCount = 0;
          if (sourceFiles.length > 0) {
            const dlStats = await downloadMultipleAssetsSequentially(sourceFiles, 300);
            downloadedCount = dlStats.downloadedCount;
          }

          // 2. Salin Arahan Konten (Brief), Script, & Caption ke clipboard
          const clipboardPayload = [
            `TEMA: ${item.title}`,
            `PLATFORM: ${item.platform} · DEADLINE: ${item.pubDate}`,
            `\nARAHAN KONTEN (BRIEF):\n${briefText || '-'}`,
            `\nSCRIPT:\n${item.script || '-'}`,
            `\nCAPTION:\n${item.caption || '-'}`,
          ].join('\n');
          try {
            if (navigator.clipboard?.writeText) {
              await navigator.clipboard.writeText(clipboardPayload);
            }
          } catch {}

          // 3. Tampilkan toast & buka aplikasi web (Canva / Figma) setelah jeda 850ms
          if (appMeta.url) {
            showToast(
              downloadedCount > 0
                ? `Mengunduh ${downloadedCount} file bahan, teks disalin, membuka ${appMeta.name}...`
                : `Teks brief & naskah disalin, membuka ${appMeta.name}...`
            );
            setTimeout(() => {
              window.open(appMeta.url, '_blank', 'noopener,noreferrer');
            }, 850);
          } else {
            showToast(
              downloadedCount > 0
                ? `Mengunduh ${downloadedCount} file bahan & teks brief/naskah disalin. Siap dibuka di ${appMeta.name}!`
                : `Teks brief & naskah disalin. Siap dibuka di ${appMeta.name}!`
            );
          }
        } finally {
          if (appBtn.isConnected) {
            appBtn.disabled = false;
            appBtn.textContent = origText;
          }
        }
      });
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
    const draftBtn = document.querySelector('#btn-cw-draft');
    const sendBtn = document.querySelector('#btn-member-send');
    const memberForm = document.querySelector('#wf-member-submit-form');
    const errEl = document.querySelector('#wf-member-error');
    let isSubmitting = false;

    const showMemberError = (msg, focusEl = null) => {
      if (errEl) {
        errEl.textContent = msg;
        errEl.style.display = 'block';
        errEl.scrollIntoView?.({ behavior: 'smooth', block: 'nearest' });
      }
      if (typeof showToast === 'function') showToast(msg);
      if (focusEl && typeof focusEl.focus === 'function') focusEl.focus();
    };

    const clearMemberError = () => {
      if (errEl) {
        errEl.textContent = '';
        errEl.style.display = 'none';
      }
    };

    draftBtn?.addEventListener('click', (e) => {
      e.preventDefault();
      if (isSubmitting) return;
      clearMemberError();

      const scriptVal = document.querySelector('#wf-script')?.value || '';
      const captionVal = document.querySelector('#wf-caption')?.value || '';
      if (!scriptVal.trim() && !captionVal.trim()) {
        showMemberError('Tulis minimal sebagian Script atau Caption sebelum menyimpan draft.', document.querySelector('#wf-script'));
        return;
      }

      isSubmitting = true;
      const origDraftLabel = draftBtn.textContent;
      draftBtn.disabled = true;
      if (sendBtn) sendBtn.disabled = true;
      draftBtn.textContent = 'Menyimpan...';

      try {
        updateCopywriterWork({
          id: item.id,
          script: scriptVal,
          caption: captionVal,
          markReadyEdit: false,
        });
        closeModal();
        showToast(`Draft naskah "${item.title}" berhasil disimpan.`);
        renderApp();
      } catch (err) {
        isSubmitting = false;
        draftBtn.disabled = false;
        if (sendBtn) sendBtn.disabled = false;
        draftBtn.textContent = origDraftLabel;
        showMemberError(`Gagal menyimpan draft: ${err?.message || 'Terjadi kesalahan.'}`);
      }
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
      clearMemberError();
      syncTargetPersonOptions(targetDivSelect.value);
    });

    // Submit Hasil Kerja Fleksibel (Wajib ACC Ketua atau Estafet 2-Tahap ke Anggota + Tembusan Ketua + Urgensi + IndexedDB + Backend MySQL)
    memberForm?.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (isSubmitting) return;
      clearMemberError();

      const divVal = document.querySelector('#wf-target-division')?.value || 'ketua';
      const personVal = document.querySelector('#wf-target-person')?.value || '';
      const urgencyVal = document.querySelector('input[name="wf-urgency"]:checked')?.value || 'Biasa';
      const isDirect = divVal !== 'ketua';
      const targetMode = isDirect ? 'direct' : 'ketua';
      const directTargetKey = isDirect ? divVal : '';
      const directTargetAssignee = isDirect ? personVal : '';
      const targetDef = directTargetKey ? TEAM_ROLE_DEFS.find(d => d.key === directTargetKey) : null;

      let payload = {
        id: item.id,
        roleKey,
        targetMode,
        directTargetKey,
        directTargetAssignee,
        urgency: urgencyVal,
      };
      let pendingFileObjects = [];

      if (roleKey === 'copywriter') {
        const scriptEl = document.querySelector('#wf-script');
        const captionEl = document.querySelector('#wf-caption');
        const sVal = scriptEl?.value.trim() || '';
        const cVal = captionEl?.value.trim() || '';
        if (!sVal || !cVal) {
          showMemberError(
            'Isi Script / Naskah dan Caption terlebih dahulu sebelum mengirim.',
            !sVal ? scriptEl : captionEl
          );
          return;
        }
        payload.script = sVal;
        payload.caption = cVal;
      } else {
        const linkEl = document.querySelector('#wf-media-link');
        const linkVal = linkEl?.value.trim() || '';
        if (linkVal && !isValidHttpUrl(linkVal)) {
          showMemberError('Tautan harus diawali https:// atau http://.', linkEl);
          return;
        }
        if (workingAttachments.length === 0 && !linkVal) {
          showMemberError('Unggah minimal 1 file media atau tempel tautan hasil kerja terlebih dahulu.', linkEl);
          return;
        }
        payload.linkUrl = linkVal;
      }

      isSubmitting = true;
      const origSendText = sendBtn?.textContent || '✓ Kirim Hasil Kerja →';
      if (sendBtn) {
        sendBtn.disabled = true;
        sendBtn.textContent = '⏳ Mengirim...';
      }
      if (draftBtn) draftBtn.disabled = true;

      try {
        let allServerAssetIds = [];

        if (roleKey !== 'copywriter') {
          const finalAttachments = [];
          const pendingEntries = workingAttachments.filter(a => a.kind === 'pending' && a.file);
          pendingFileObjects = pendingEntries.map(p => p.file);

          const savedExisting = workingAttachments.filter(a => a.kind === 'saved');
          savedExisting.forEach(a => {
            finalAttachments.push({
              id: a.id,
              name: a.name,
              category: a.category,
              sizeLabel: a.sizeLabel,
              mimeType: a.mimeType || '',
            });
            if (a.id && !String(a.id).startsWith('local-')) {
              allServerAssetIds.push(String(a.id));
            }
          });

          // 1. Unggah file baru ke backend server TERLEBIH DAHULU agar menghasilkan asset_ids yang valid
          let uploadedServerRecords = [];
          if (pendingFileObjects.length > 0) {
            if (sendBtn) {
              sendBtn.textContent = pendingFileObjects.length > 1
                ? `⏳ Mengunggah ${pendingFileObjects.length} file...`
                : '⏳ Mengunggah file...';
            }

            const uploadRes = await syncUploadAssets(pendingFileObjects, {
              contentId: item.id,
              roleKey,
              project: item.title,
              isApproved: false,
            });

            if (!uploadRes.ok) {
              if (uploadRes.isTimeout) {
                showMemberError('Upload file melewati batas waktu (timeout). Ukuran file mungkin terlalu besar atau koneksi lambat — coba kompres file atau gunakan kolom Tautan / Link.');
                return;
              }
              if (uploadRes.isNetworkError) {
                showMemberError('Gagal mengunggah file ke server: koneksi terputus atau ukuran file melebihi batas maksimum server. Silakan cek ukuran file atau gunakan kolom Tautan / Link.');
                return;
              }
              const errMsg = uploadRes.status === 413
                ? `Ukuran file terlalu besar melebihi batas server (${uploadRes.error || '413 Payload Too Large'}). Gunakan tautan Google Drive atau kompres video.`
                : `Gagal mengunggah berkas ke server: ${uploadRes.error || 'Upload ditolak server.'}`;
              showMemberError(errMsg);
              return;
            }

            if (uploadRes.synced) {
              const rawUploaded = uploadRes.data?.uploaded
                || uploadRes.data?.assets
                || uploadRes.data?.items
                || (Array.isArray(uploadRes.data) ? uploadRes.data : (uploadRes.data?.asset_id ? [uploadRes.data] : []));
              uploadedServerRecords = Array.isArray(rawUploaded) ? rawUploaded : [];
              const newIds = uploadedServerRecords
                .map(rec => rec?.asset_id || rec?.id)
                .filter(Boolean)
                .map(String);

              if (newIds.length === 0) {
                showMemberError('Upload selesai tetapi server tidak mengembalikan ID file (asset_ids). Silakan coba unggah ulang.');
                return;
              }
              allServerAssetIds.push(...newIds);
            }

            // 2. Simpan lampiran ke state lokal & cache IndexedDB (non-fatal untuk file besar >50MB)
            const MAX_IDB_CACHE_BYTES = 50 * 1024 * 1024;
            for (let idx = 0; idx < pendingEntries.length; idx += 1) {
              const entry = pendingEntries[idx];
              const srvRec = uploadedServerRecords[idx];
              const resolvedId = srvRec?.asset_id || srvRec?.id || `local-${Date.now()}-${idx}`;
              let idbSaved = null;

              if (entry.file && entry.file.size <= MAX_IDB_CACHE_BYTES) {
                try {
                  const batchRes = await saveMediaFilesBatch([entry.file], {
                    contentId: item.id,
                    contentTitle: item.title,
                    roleKey,
                    uploader: user.name,
                    uploaderInitials: user.avatar,
                    approved: false,
                  });
                  idbSaved = batchRes?.[0] || null;
                } catch {
                  // Abaikan kegagalan cache IndexedDB jika file sudah terunggah ke server
                }
              }

              finalAttachments.push({
                id: srvRec?.asset_id || idbSaved?.id || resolvedId,
                name: srvRec?.file_name || idbSaved?.name || entry.name,
                category: srvRec?.asset_category || idbSaved?.category || entry.category,
                sizeLabel: srvRec?.size_label || idbSaved?.sizeLabel || entry.sizeLabel,
                mimeType: srvRec?.mime_type || idbSaved?.mimeType || entry.mimeType || '',
                url: srvRec?.download_url || '',
              });
            }
          }

          allServerAssetIds = [...new Set(allServerAssetIds)];

          payload.attachments = finalAttachments;
          payload.assetIds = allServerAssetIds;
          if (finalAttachments[0]) {
            payload.mediaId = finalAttachments[0].id;
            payload.mediaName = finalAttachments[0].name;
            payload.mediaCategory = finalAttachments[0].category;
            payload.mediaSizeLabel = finalAttachments[0].sizeLabel;
          }
        }

        if (sendBtn) {
          sendBtn.textContent = '⏳ Mengirim...';
        }

        const apiRes = await syncPipelineSubmit(item.id, {
          role_key: roleKey,
          script_text: payload.script || '',
          caption_text: payload.caption || '',
          script: payload.script || '',
          caption: payload.caption || '',
          asset_ids: allServerAssetIds,
          link_url: payload.linkUrl || '',
          target_mode: payload.targetMode,
          target_role: isDirect && targetDef ? targetDef.label : 'Ketua Tim',
          direct_target_key: payload.directTargetKey || '',
          direct_target_assignee: payload.directTargetAssignee || '',
          urgency: payload.urgency,
          urgency_level: payload.urgency,
          submission_urgency: payload.urgency,
        });

        if (!apiRes.ok && !apiRes.isNetworkError) {
          showMemberError(`Gagal mengirim ke server: ${apiRes.error || 'Permintaan ditolak oleh server.'}`);
          return;
        }

        const res = submitRoleWorkFlexible(payload);
        if (!res.ok) {
          showMemberError(res.error || 'Gagal menyimpan hasil kerja.');
          return;
        }

        closeModal();
        const targetPersonLabel = directTargetAssignee || targetDef?.label || '';
        showToast(
          isDirect && targetDef
            ? `"${item.title}" langsung dikirim ke ${targetPersonLabel} (${targetDef.label}) + tembusan papan Ketua Tim (Urgensi: ${urgencyVal}).`
            : `"${item.title}" dikirim untuk ACC Ketua Tim (Urgensi: ${urgencyVal}).`
        );
        renderApp();

        if (apiRes.synced) {
          syncWorkspaceFromBackend().then((s) => {
            if (s?.ok) renderApp();
          }).catch(() => {});
        }
      } catch (err) {
        showMemberError(`Terjadi kesalahan saat mengirim hasil kerja: ${err?.message || 'Coba lagi.'}`);
      } finally {
        isSubmitting = false;
        if (sendBtn && sendBtn.isConnected) {
          sendBtn.disabled = false;
          sendBtn.textContent = origSendText;
        }
        if (draftBtn && draftBtn.isConnected) {
          draftBtn.disabled = false;
        }
      }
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

    // Salin Script & Caption Final (Tahap Review Akhir / Siap Tayang)
    document.querySelector('#btn-ketua-copy-script')?.addEventListener('click', () => {
      const combined = `SCRIPT:\n${item.script || '-'}\n\nCAPTION:\n${item.caption || '-'}`;
      copyToClipboard(combined, showToast, 'Script & Caption');
    });

    // Download Video / Hasil Final Langsung ke Perangkat (Tahap Review Akhir / Siap Tayang)
    document.querySelector('#btn-ketua-download-final')?.addEventListener('click', async () => {
      const dlBtn = document.querySelector('#btn-ketua-download-final');
      const orig = dlBtn?.textContent || '⬇ Download Hasil Final';
      const finalList = [
        ...getSlotAttachmentsList(item.assignedTeam?.editor),
        ...getSlotAttachmentsList(item.assignedTeam?.desainGrafis),
      ];
      const filesToDownload = finalList.length > 0 ? finalList : getSlotAttachmentsList(item.assignedTeam?.talent);
      if (filesToDownload.length === 0) {
        showToast('Belum ada file hasil final yang dapat diunduh.');
        return;
      }
      if (dlBtn) {
        dlBtn.disabled = true;
        dlBtn.textContent = '⏳ Mengunduh...';
      }
      try {
        const res = await downloadMultipleAssetsSequentially(filesToDownload, 300);
        showToast(
          res.downloadedCount > 0
            ? `${res.downloadedCount} file hasil final berhasil diunduh ke folder Downloads!`
            : 'Gagal mengunduh file hasil final dari server.'
        );
      } finally {
        if (dlBtn && dlBtn.isConnected) {
          dlBtn.disabled = false;
          dlBtn.textContent = orig;
        }
      }
    });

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
    document.querySelector('#btn-ketua-acc-next')?.addEventListener('click', async () => {
      const res = ketuaApproveStage({ id: item.id, roleKey: activeStage });
      if (!res.ok) {
        showToast(res.error || 'Gagal memproses ACC.');
        return;
      }
      closeModal();
      showToast(`"${item.title}" di-ACC & dilanjutkan ke tahap ${res.item.status}! Media disinkron ke Aset & File.`);
      renderApp();

      const apiRes = await syncPipelineApprove(item.id, { role_key: activeStage }).catch(() => ({ ok: false }));
      if (apiRes?.synced) {
        const refreshed = await syncWorkspaceFromBackend();
        if (refreshed?.ok) renderApp();
      }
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

      const nextStatus = document.querySelector('#wk-status')?.value || item.status;
      const nextDeadline = document.querySelector('#wk-deadline')?.value || item.deadline;
      const nextPriority = document.querySelector('#wk-priority')?.value || item.priority;
      const nextNotes = document.querySelector('#wk-notes')?.value || '';

      updateContentByKetua({
        id: item.id,
        title,
        status: nextStatus,
        deadline: nextDeadline,
        priority: nextPriority,
        notes: nextNotes,
      });
      syncUpdateContent(item.id, {
        title,
        workflow_status: nextStatus,
        pub_date: nextDeadline,
        deadline_date: nextDeadline,
        priority_level: nextPriority,
        brief_arahan: nextNotes,
      }).catch(() => {});
      closeModal();
      showToast(`Pengaturan "${title}" diperbarui.`);
      renderApp();
    });
  }
}
