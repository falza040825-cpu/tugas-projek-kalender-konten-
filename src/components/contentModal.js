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
  STATUS_TO_META,
  WORKFLOW_STATUSES,
  usersData,
  contentItems,
  calendarItems,
  getCurrentUser,
  isCopywriterQueueItem,
  isEditorQueueItem,
  getAllPlatforms,
  addCustomPlatform,
  getAllCategories,
  addCustomCategory,
  getPeopleForRoleKey,
  addPersonToRole,
  computeAutoInitialStatus,
  getDisplayWorkflowStage,
  createContentItem,
  deleteContentItem,
  approveScheduleProposal,
  rejectScheduleProposal,
  updateCopywriterWork,
  submitEditorWork,
  submitDivisionWork,
  reviewByKetuaTim,
  updateContentByKetua,
} from '../data/mockData.js';
import {
  escapeHtml,
  isValidHttpUrl,
  normalizePlatformClass,
} from '../utils/helpers.js';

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

  document.querySelector('#confirm-del-content')?.addEventListener('click', () => {
    const res = deleteContentItem(item.id);
    close();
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

export function openNewContentModal(renderApp, showToast, defaultDate = '2026-10-20') {
  const user = getCurrentUser();
  if (!user) return;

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
              <input id="nc-prod-date" type="date" class="form-control" value="2026-10-16" />
            </div>
            <div>
              <label class="form-label" for="nc-pub-date">Tanggal Publikasi (Deadline) *</label>
              <input id="nc-pub-date" type="date" class="form-control" value="${escapeHtml(defaultDate)}" />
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
      showToast(`Platform "${saved}" disimpan permanen ke localStorage.`);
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
      showToast(`Kategori "${saved}" disimpan permanen ke localStorage.`);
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
        showToast(`"${saved}" ditambahkan ke daftar ${def.label} (localStorage).`);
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
    const prodDate = document.querySelector('#nc-prod-date')?.value || '2026-10-16';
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
  if (!val) return `<span class="cal-dash">—</span>`;

  if (def.key === 'copywriter') {
    const preview = val.length > 140 ? `${val.slice(0, 140)}…` : val;
    return `<div class="cal-deliv-script">${escapeHtml(preview)}</div>`;
  }

  if (isValidHttpUrl(val)) {
    return `
      <a href="${escapeHtml(val)}" target="_blank" rel="noopener noreferrer" class="wf-ext-link">
        ${escapeHtml(def.deliverableLabel)} ↗
      </a>
    `;
  }

  return `<span class="cal-deliv-text">${escapeHtml(val)}</span>`;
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
        showToast(`Jadwal "${updated.title}" di-ACC! Masuk ke tahap ${updated.status}.`);
        renderApp();
        openDateScheduleModal(dateStr, renderApp, showToast);
      }
    });
  });

  document.querySelectorAll('[data-acc-reject]').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.accReject;
      const updated = rejectScheduleProposal(id, 'Mohon sesuaikan sudut pandang/brief lalu ajukan kembali.');
      if (updated) {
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
// 3. Modal Ruang Kerja Konten Adaptif Berdasarkan 5 Peran
// ─────────────────────────────────────────────────────────────────────────────

export function openContentWorkflowModal(itemId, renderApp, showToast) {
  const modalContainer = document.querySelector('#modal-container');
  const item = contentItems.find(c => c.id === itemId);
  const user = getCurrentUser();
  if (!modalContainer || !item || !user) return;

  const role = user.role;
  const statusMeta = STATUS_TO_META[item.status] || STATUS_TO_META['Ide'];
  const statusClass = item.isOverdue ? 'st-late' : statusMeta.statusClass;
  const platClass = normalizePlatformClass(item.platform);
  const hasRawDrive = isValidHttpUrl(item.rawFootageUrl);
  const hasInspUrl = isValidHttpUrl(item.inspirationUrl);
  const hasOutputUrl = isValidHttpUrl(item.outputUrl);

  let bodyHtml = '';

  if (role === ROLES.COPYWRITER) {
    const canSubmitEdit = isCopywriterQueueItem(item);
    bodyHtml = `
      <div class="wf-brief-box">
        <div class="wf-section-label">ARAHAN & REFERENSI KONTEN</div>
        <p class="wf-brief-note">${item.notes ? escapeHtml(item.notes) : 'Belum ada catatan tambahan dari Ketua Tim.'}</p>
        ${hasInspUrl ? `
          <div class="wf-link-inline">
            <span>🔗 Referensi Inspirasi:</span>
            <a href="${escapeHtml(item.inspirationUrl)}" target="_blank" rel="noopener noreferrer" class="wf-ext-link">Buka Referensi ↗</a>
          </div>
        ` : ''}
        ${hasRawDrive ? `
          <div class="wf-link-inline" style="margin-top:4px;">
            <span>📁 Raw Footage tersedia:</span>
            <a href="${escapeHtml(item.rawFootageUrl)}" target="_blank" rel="noopener noreferrer" class="wf-ext-link">Buka Google Drive (Demo) ↗</a>
          </div>
        ` : ''}
      </div>

      <form id="wf-copywriter-form" novalidate class="wf-form-stack">
        <div>
          <label class="form-label" for="wf-script">Script / Naskah Konten *</label>
          <textarea id="wf-script" class="form-control form-textarea" rows="4" placeholder="Tulis hook, isi utama, dan CTA naskah di sini...">${escapeHtml(item.script || '')}</textarea>
        </div>

        <div>
          <label class="form-label" for="wf-caption">Caption Publikasi *</label>
          <textarea id="wf-caption" class="form-control form-textarea" rows="3" placeholder="Tulis caption lengkap beserta tagar yang relevan...">${escapeHtml(item.caption || '')}</textarea>
        </div>

        <div id="wf-cw-error" class="form-error" role="alert" style="display:none;"></div>

        <div class="modal-footer wf-footer-between">
          <button type="button" id="close-wf-cancel" class="btn-secondary">Tutup</button>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" id="btn-cw-draft" class="btn-secondary">Simpan Draft</button>
            ${canSubmitEdit ? `
              <button type="submit" id="btn-cw-ready" class="btn-primary">
                ✓ Tandai "Siap Edit"
              </button>
            ` : `
              <span class="filter-summary-chip">Status saat ini: ${escapeHtml(getDisplayWorkflowStage(item))}</span>
            `}
          </div>
        </div>
      </form>
    `;
  } else if (role === ROLES.TALENT) {
    const existingRaw = item.assignedTeam?.talent?.deliverable || item.rawFootageUrl || '';
    bodyHtml = `
      <div class="wf-brief-box">
        <div class="wf-section-label">ARAHAN & NASKAH UNTUK TALENT</div>
        <p class="wf-brief-note">${item.notes ? escapeHtml(item.notes) : 'Ikuti naskah dan intonasi yang hangat & jelas.'}</p>
        ${hasInspUrl ? `<div class="wf-link-inline"><span>🔗 Referensi:</span> <a href="${escapeHtml(item.inspirationUrl)}" target="_blank" rel="noopener noreferrer" class="wf-ext-link">Buka Inspirasi ↗</a></div>` : ''}
      </div>

      <div class="wf-resource-card">
        <div class="wf-section-label">NASKAH / SCRIPT DARI COPYWRITER</div>
        <div class="wf-readonly-text">
          <p>${item.script ? escapeHtml(item.script) : '<em>Menunggu naskah dari Copywriter.</em>'}</p>
        </div>
      </div>

      <form id="wf-talent-form" novalidate class="wf-form-stack">
        <div>
          <label class="form-label" for="wf-talent-raw">Tautan Video Mentah (Raw Footage Google Drive) *</label>
          <input id="wf-talent-raw" type="url" class="form-control" value="${escapeHtml(existingRaw)}" placeholder="https://drive.google.com/drive/folders/..." />
          <div id="wf-talent-error" class="form-error" role="alert" style="display:none;"></div>
        </div>

        <div class="modal-footer wf-footer-between">
          <button type="button" id="close-wf-cancel" class="btn-secondary">Tutup</button>
          <button type="submit" class="btn-primary">✓ Kirim Video Mentah (Selesai)</button>
        </div>
      </form>
    `;
  } else if (role === ROLES.DESAIN_GRAFIS) {
    const existingDesign = item.assignedTeam?.desainGrafis?.deliverable || item.outputUrl || '';
    bodyHtml = `
      <div class="wf-brief-box">
        <div class="wf-section-label">BRIEF & NASKAH DESAIN FEED</div>
        <p class="wf-brief-note">${item.notes ? escapeHtml(item.notes) : 'Buat visual sesuai panduan warna & identitas tim.'}</p>
        ${hasInspUrl ? `<div class="wf-link-inline"><span>🔗 Referensi:</span> <a href="${escapeHtml(item.inspirationUrl)}" target="_blank" rel="noopener noreferrer" class="wf-ext-link">Buka Inspirasi ↗</a></div>` : ''}
      </div>

      <div class="wf-resource-card">
        <div class="wf-section-label">TEKS SLIDE & CAPTION</div>
        <div class="wf-readonly-text">
          <strong>Script / Isi Slide:</strong>
          <p>${item.script ? escapeHtml(item.script) : '<em>Belum diisi Copywriter.</em>'}</p>
          <strong>Caption:</strong>
          <p>${item.caption ? escapeHtml(item.caption) : '<em>Belum diisi Copywriter.</em>'}</p>
        </div>
      </div>

      <form id="wf-design-form" novalidate class="wf-form-stack">
        <div>
          <label class="form-label" for="wf-design-url">Tautan Hasil Desain Feed (Canva / Figma / Drive) *</label>
          <input id="wf-design-url" type="url" class="form-control" value="${escapeHtml(existingDesign)}" placeholder="https://drive.google.com/file/d/..." />
          <div id="wf-design-error" class="form-error" role="alert" style="display:none;"></div>
        </div>

        <div class="modal-footer wf-footer-between">
          <button type="button" id="close-wf-cancel" class="btn-secondary">Tutup</button>
          <button type="submit" class="btn-primary">✓ Kirim Hasil Desain</button>
        </div>
      </form>
    `;
  } else if (role === ROLES.EDITOR) {
    const canSubmitReview = isEditorQueueItem(item);
    bodyHtml = `
      <div class="wf-resource-card">
        <div class="wf-section-label">1. TAUTAN RAW FOOTAGE (GOOGLE DRIVE)</div>
        ${hasRawDrive ? `
          <div class="wf-link-box">
            <div class="wf-link-url">${escapeHtml(item.rawFootageUrl)}</div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;">
              <a href="${escapeHtml(item.rawFootageUrl)}" target="_blank" rel="noopener noreferrer" class="btn-secondary wf-link-btn">
                Buka Google Drive (Demo) ↗
              </a>
              <button type="button" id="btn-copy-raw" class="btn-secondary wf-link-btn">Salin Link</button>
            </div>
          </div>
        ` : `<div class="wf-muted-hint">Belum ada tautan raw footage dari Talent / Ketua Tim.</div>`}
      </div>

      <div class="wf-resource-card">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px;">
          <div class="wf-section-label" style="margin-bottom:0;">2. NASKAH & CAPTION DARI COPYWRITER (${escapeHtml(item.assigneeCopywriter || 'Copywriter')})</div>
          <button type="button" id="btn-copy-script" class="btn-secondary" style="padding:4px 10px;font-size:10px;">Salin Teks</button>
        </div>
        <div class="wf-readonly-text">
          <strong>Script:</strong>
          <p>${item.script ? escapeHtml(item.script) : '<em>Belum diisi Copywriter.</em>'}</p>
          <strong>Caption:</strong>
          <p>${item.caption ? escapeHtml(item.caption) : '<em>Belum diisi Copywriter.</em>'}</p>
        </div>
        ${item.notes ? `<div class="wf-note-inline"><strong>Catatan:</strong> ${escapeHtml(item.notes)}</div>` : ''}
      </div>

      <form id="wf-editor-form" novalidate class="wf-form-stack">
        <div>
          <label class="form-label" for="wf-output-url">3. Tautan Hasil Editan (Output URL) *</label>
          <input
            id="wf-output-url"
            type="url"
            class="form-control"
            value="${escapeHtml(item.outputUrl || '')}"
            placeholder="Tempel link Google Drive / Frame.io / YouTube Unlisted hasil edit..."
            ${canSubmitReview ? '' : 'readonly'}
          />
          <div id="wf-output-error" class="form-error" role="alert" style="display:none;"></div>
        </div>

        <div class="modal-footer wf-footer-between">
          <button type="button" id="close-wf-cancel" class="btn-secondary">Tutup</button>
          ${canSubmitReview ? `
            <button type="submit" id="btn-ed-submit" class="btn-primary">
              ✓ Kirim ke "Menunggu Review"
            </button>
          ` : `
            <span class="filter-summary-chip">Hanya item "Siap Edit" yang dapat dikirim</span>
          `}
        </div>
      </form>
    `;
  } else {
    // KETUA TIM (Super Admin)
    const allCw = getMembersByRole(ROLES.COPYWRITER);
    const allEd = getMembersByRole(ROLES.EDITOR);
    const activeAll = usersData.filter(u => u.status === 'Aktif');
    const cwList = allCw.length > 0 ? allCw : activeAll;
    const edList = allEd.length > 0 ? allEd : activeAll;
    const isReviewPending = item.status === 'Menunggu Review';
    const isAccPending = item.status === 'Menunggu ACC Ketua';

    bodyHtml = `
      ${isAccPending ? `
        <div class="wf-approval-banner">
          <div class="wf-section-label" style="color:var(--color-gold-ink);">PENGAJUAN JADWAL BARU (MENUNGGU ACC KETUA)</div>
          <p style="font-size:12px;color:var(--color-ink-secondary);margin:4px 0 10px;">
            Setujui pengajuan jadwal ini agar otomatis masuk ke antrean tim produksi, atau minta revisi ide.
          </p>
          <div class="wf-approval-actions">
            <button type="button" class="btn-primary" id="btn-wf-acc-approve">✓ ACC Jadwal</button>
            <button type="button" class="btn-secondary btn-danger-outline" id="btn-wf-acc-reject">✕ Tolak / Revisi Ide</button>
          </div>
        </div>
      ` : ''}

      ${isReviewPending ? `
        <div class="wf-approval-banner">
          <div class="wf-section-label" style="color:var(--color-red-dark);">PERSETUJUAN AKHIR KETUA TIM (MENUNGGU REVIEW)</div>
          <p style="font-size:12px;color:var(--color-ink-secondary);margin:4px 0 10px;">
            Periksa tautan hasil akhir dan naskah lalu pilih keputusan:
          </p>
          ${hasOutputUrl ? `
            <div class="wf-link-box" style="margin-bottom:10px;background:var(--color-surface);">
              <span class="filter-label">OUTPUT HASIL PRODUKSI</span>
              <div class="wf-link-url">${escapeHtml(item.outputUrl)}</div>
              <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:6px;">
                <a href="${escapeHtml(item.outputUrl)}" target="_blank" rel="noopener noreferrer" class="btn-secondary wf-link-btn">Buka Tautan Output ↗</a>
                <button type="button" id="btn-copy-output" class="btn-secondary wf-link-btn">Salin Link Output</button>
              </div>
            </div>
          ` : `<div class="wf-muted-hint" style="margin-bottom:10px;">Belum ada output URL.</div>`}

          <div style="margin-bottom:10px;">
            <label class="form-label" for="wf-rev-note">Catatan Review / Revisi</label>
            <input id="wf-rev-note" class="form-control" placeholder="Contoh: Opening sudah bagus, atau perbaiki subtitle menit 0:12" />
          </div>

          <div class="wf-approval-actions">
            <button type="button" class="btn-primary" id="btn-approve-ready">✓ Setujui → Siap Tayang</button>
            <button type="button" class="btn-gold" id="btn-approve-publish">📡 Setujui & Publikasikan</button>
            <button type="button" class="btn-secondary" id="btn-rev-editor">🔄 Revisi ke Editor</button>
            <button type="button" class="btn-secondary" id="btn-rev-cw">🔄 Revisi Naskah (Copywriter)</button>
          </div>
        </div>
      ` : ''}

      <div class="wf-resource-card">
        <div class="wf-section-label">RINGKASAN NASKAH & TAUTAN</div>
        <div class="wf-readonly-text">
          <strong>Script:</strong>
          <p>${item.script ? escapeHtml(item.script) : '<em>Belum ada naskah.</em>'}</p>
          <strong>Caption:</strong>
          <p>${item.caption ? escapeHtml(item.caption) : '<em>Belum ada caption.</em>'}</p>
          <div style="display:flex;gap:12px;flex-wrap:wrap;margin-top:6px;">
            <span>Inspirasi: ${hasInspUrl ? `<a href="${escapeHtml(item.inspirationUrl)}" target="_blank" rel="noopener noreferrer" class="wf-ext-link">Buka Referensi ↗</a>` : '<em>—</em>'}</span>
            <span>Raw Footage: ${hasRawDrive ? `<a href="${escapeHtml(item.rawFootageUrl)}" target="_blank" rel="noopener noreferrer" class="wf-ext-link">Buka Drive ↗</a>` : '<em>—</em>'}</span>
            <span>Output: ${hasOutputUrl ? `<a href="${escapeHtml(item.outputUrl)}" target="_blank" rel="noopener noreferrer" class="wf-ext-link">Buka Output ↗</a>` : '<em>—</em>'}</span>
          </div>
        </div>
      </div>

      <form id="wf-ketua-form" novalidate class="wf-form-stack">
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
            <label class="form-label" for="wk-cw">Copywriter</label>
            <select id="wk-cw" class="form-control">
              ${cwList.map(m => `<option value="${escapeHtml(m.name)}" ${m.name === item.assigneeCopywriter ? 'selected' : ''}>${escapeHtml(m.name)}</option>`).join('')}
            </select>
          </div>
          <div>
            <label class="form-label" for="wk-ed">Editor</label>
            <select id="wk-ed" class="form-control">
              ${edList.map(m => `<option value="${escapeHtml(m.name)}" ${m.name === item.assigneeEditor ? 'selected' : ''}>${escapeHtml(m.name)}</option>`).join('')}
            </select>
          </div>
        </div>

        <div class="form-grid-2">
          <div>
            <label class="form-label" for="wk-deadline">Deadline</label>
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
          <label class="form-label" for="wk-raw-url">Tautan Raw Footage (Google Drive)</label>
          <input id="wk-raw-url" type="url" class="form-control" value="${escapeHtml(item.rawFootageUrl || '')}" placeholder="https://drive.google.com/drive/folders/..." />
        </div>

        <div>
          <label class="form-label" for="wk-notes">Instruksi / Catatan</label>
          <textarea id="wk-notes" class="form-control form-textarea" rows="2">${escapeHtml(item.notes || '')}</textarea>
        </div>

        <div id="wf-ketua-error" class="form-error" role="alert" style="display:none;"></div>

        <div class="modal-footer wf-footer-between">
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" id="close-wf-cancel" class="btn-secondary">Tutup</button>
            <button type="button" id="btn-wf-delete-content" class="btn-delete-soft">
              <span aria-hidden="true">🗑</span> Hapus
            </button>
          </div>
          <button type="submit" class="btn-primary">Simpan Pengaturan Konten</button>
        </div>
      </form>
    `;
  }

  modalContainer.innerHTML = `
    <div class="modal-backdrop" id="wf-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="wf-modal-title">
      <div class="panel modal-card" style="width:min(620px,100%);">
        <button type="button" class="modal-close-btn" id="close-wf-modal" aria-label="Tutup modal">✕</button>
        <span class="eyebrow">ALUR KERJA · ${escapeHtml(role.toUpperCase())}</span>
        <h2 id="wf-modal-title" style="font-size:19px;margin:6px 0 10px;">${escapeHtml(item.title)}</h2>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px;">
          <span class="platform-chip ${platClass}">${escapeHtml(item.platform)}</span>
          <span class="status-pill ${statusClass}">${item.isOverdue ? '⚑ ' : ''}${escapeHtml(item.status)}</span>
          <span class="filter-summary-chip">${escapeHtml(item.category)} · Tayang ${escapeHtml(item.pubDate)}</span>
        </div>
        ${bodyHtml}
      </div>
    </div>
  `;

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

  // Copywriter bindings
  if (role === ROLES.COPYWRITER) {
    const scriptEl = document.querySelector('#wf-script');
    const captionEl = document.querySelector('#wf-caption');
    const errEl = document.querySelector('#wf-cw-error');
    scriptEl?.focus();

    document.querySelector('#btn-cw-draft')?.addEventListener('click', () => {
      updateCopywriterWork({
        id: item.id,
        script: scriptEl?.value || '',
        caption: captionEl?.value || '',
        markReadyEdit: false,
      });
      closeModal();
      showToast(`Draft naskah "${item.title}" disimpan ke sesi lokal.`);
      renderApp();
    });

    document.querySelector('#wf-copywriter-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const sVal = scriptEl?.value.trim() || '';
      const cVal = captionEl?.value.trim() || '';
      if (!sVal || !cVal) {
        if (errEl) {
          errEl.textContent = 'Isi Script dan Caption terlebih dahulu sebelum menandai "Siap Edit".';
          errEl.style.display = 'block';
        }
        (!sVal ? scriptEl : captionEl)?.focus();
        return;
      }
      updateCopywriterWork({
        id: item.id,
        script: sVal,
        caption: cVal,
        markReadyEdit: true,
      });
      closeModal();
      showToast(`"${item.title}" ditandai "Siap Edit" dan otomatis masuk antrean Editor!`);
      renderApp();
    });
  }

  // Talent bindings
  if (role === ROLES.TALENT) {
    const rawEl = document.querySelector('#wf-talent-raw');
    const errEl = document.querySelector('#wf-talent-error');
    rawEl?.focus();

    document.querySelector('#wf-talent-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const urlVal = rawEl?.value.trim() || '';
      if (!isValidHttpUrl(urlVal)) {
        if (errEl) {
          errEl.textContent = 'Tempel tautan video mentah yang valid (https:// atau http://).';
          errEl.style.display = 'block';
        }
        rawEl?.focus();
        return;
      }
      submitDivisionWork({ id: item.id, roleKey: 'talent', deliverable: urlVal });
      closeModal();
      showToast(`Video mentah "${item.title}" dikirim! Indikator Talent kini selesai ✓.`);
      renderApp();
    });
  }

  // Desain Grafis bindings
  if (role === ROLES.DESAIN_GRAFIS) {
    const desEl = document.querySelector('#wf-design-url');
    const errEl = document.querySelector('#wf-design-error');
    desEl?.focus();

    document.querySelector('#wf-design-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const urlVal = desEl?.value.trim() || '';
      if (!isValidHttpUrl(urlVal)) {
        if (errEl) {
          errEl.textContent = 'Tempel tautan hasil desain yang valid (https:// atau http://).';
          errEl.style.display = 'block';
        }
        desEl?.focus();
        return;
      }
      submitDivisionWork({ id: item.id, roleKey: 'desainGrafis', deliverable: urlVal });
      closeModal();
      showToast(`Hasil desain "${item.title}" dikirim! Indikator Desain Grafis kini selesai ✓.`);
      renderApp();
    });
  }

  // Editor bindings
  if (role === ROLES.EDITOR) {
    const outEl = document.querySelector('#wf-output-url');
    const errEl = document.querySelector('#wf-output-error');
    outEl?.focus();

    document.querySelector('#btn-copy-raw')?.addEventListener('click', () => {
      copyToClipboard(item.rawFootageUrl, showToast, 'Link Raw Footage Drive');
    });

    document.querySelector('#btn-copy-script')?.addEventListener('click', () => {
      const combined = `SCRIPT:\n${item.script || '-'}\n\nCAPTION:\n${item.caption || '-'}`;
      copyToClipboard(combined, showToast, 'Script & Caption');
    });

    document.querySelector('#wf-editor-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const urlVal = outEl?.value.trim() || '';
      if (!isValidHttpUrl(urlVal)) {
        if (errEl) {
          errEl.textContent = 'Tempel tautan hasil editan yang valid (diawali https:// atau http://).';
          errEl.style.display = 'block';
        }
        outEl?.focus();
        return;
      }
      submitEditorWork({ id: item.id, outputUrl: urlVal });
      closeModal();
      showToast(`Output "${item.title}" dikirim ke "Menunggu Review" untuk persetujuan Ketua Tim!`);
      renderApp();
    });
  }

  // Ketua Tim bindings
  if (role === ROLES.KETUA_TIM) {
    document.querySelector('#btn-wf-delete-content')?.addEventListener('click', () => {
      closeModal();
      openDeleteContentConfirmModal(item.id, renderApp, showToast);
    });

    document.querySelector('#btn-wf-acc-approve')?.addEventListener('click', () => {
      const updated = approveScheduleProposal(item.id);
      closeModal();
      showToast(`Jadwal "${item.title}" di-ACC → ${updated?.status || 'Aktif'}!`);
      renderApp();
    });

    document.querySelector('#btn-wf-acc-reject')?.addEventListener('click', () => {
      rejectScheduleProposal(item.id, 'Perlu penyesuaian ide sebelum masuk jadwal aktif.');
      closeModal();
      showToast(`"${item.title}" dikembalikan untuk revisi ide.`);
      renderApp();
    });

    document.querySelector('#btn-copy-output')?.addEventListener('click', () => {
      copyToClipboard(item.outputUrl, showToast, 'Link Output');
    });

    document.querySelector('#btn-approve-ready')?.addEventListener('click', () => {
      reviewByKetuaTim({ id: item.id, decision: 'approve_ready' });
      closeModal();
      showToast(`"${item.title}" disetujui Ketua Tim → Siap Tayang!`);
      renderApp();
    });

    document.querySelector('#btn-approve-publish')?.addEventListener('click', () => {
      reviewByKetuaTim({ id: item.id, decision: 'approve_publish' });
      closeModal();
      showToast(`"${item.title}" disetujui & ditandai Dipublikasikan!`);
      renderApp();
    });

    document.querySelector('#btn-rev-editor')?.addEventListener('click', () => {
      const note = document.querySelector('#wf-rev-note')?.value || '';
      reviewByKetuaTim({ id: item.id, decision: 'request_revision', revisionTarget: 'editor', revisionNotes: note });
      closeModal();
      showToast(`"${item.title}" dikembalikan ke antrean "Siap Edit" Editor dengan catatan revisi.`);
      renderApp();
    });

    document.querySelector('#btn-rev-cw')?.addEventListener('click', () => {
      const note = document.querySelector('#wf-rev-note')?.value || '';
      reviewByKetuaTim({ id: item.id, decision: 'request_revision', revisionTarget: 'copywriter', revisionNotes: note });
      closeModal();
      showToast(`"${item.title}" dikembalikan ke Copywriter sebagai "Revisi Naskah".`);
      renderApp();
    });

    document.querySelector('#wf-ketua-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const titleEl = document.querySelector('#wk-title');
      const errEl = document.querySelector('#wf-ketua-error');
      const title = titleEl?.value.trim() || '';
      const rawFootageUrl = document.querySelector('#wk-raw-url')?.value.trim() || '';

      if (!title) {
        if (errEl) {
          errEl.textContent = 'Judul konten wajib diisi.';
          errEl.style.display = 'block';
        }
        titleEl?.focus();
        return;
      }
      if (rawFootageUrl && !isValidHttpUrl(rawFootageUrl)) {
        if (errEl) {
          errEl.textContent = 'Tautan Raw Footage harus diawali https:// atau http://.';
          errEl.style.display = 'block';
        }
        return;
      }

      updateContentByKetua({
        id: item.id,
        title,
        status: document.querySelector('#wk-status')?.value || item.status,
        assigneeCopywriter: document.querySelector('#wk-cw')?.value || item.assigneeCopywriter,
        assigneeEditor: document.querySelector('#wk-ed')?.value || item.assigneeEditor,
        deadline: document.querySelector('#wk-deadline')?.value || item.deadline,
        priority: document.querySelector('#wk-priority')?.value || item.priority,
        rawFootageUrl,
        notes: document.querySelector('#wk-notes')?.value || '',
      });
      closeModal();
      showToast(`Pengaturan "${title}" diperbarui.`);
      renderApp();
    });
  }
}
