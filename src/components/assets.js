/**
 * Aset & File — Yayasan Motivator Qur'an (Terhubung IndexedDB: studioflow_media_db)
 * - Menyimpan file video, gambar/desain, dan audio/backsound berkapasitas besar di IndexedDB
 * - Sinkron otomatis dengan media tugas yang mendapat ACC Ketua Tim di Alur Produksi
 * - Pemutar pratinjau langsung (<video>, <audio>, <img>) + tombol Unduh di dalam web
 */

import {
  assetsData,
  contentItems,
  getCurrentUser,
  registerApprovedMediaAsset,
} from '../data/mockData.js';
import {
  saveMediaFile,
  saveMediaFilesBatch,
  listMediaFiles,
  getMediaObjectUrl,
  downloadMediaBlob,
  deleteMediaFile,
} from '../utils/mediaDb.js';
import { escapeHtml, isValidHttpUrl, normalizePlatformClass } from '../utils/helpers.js';
import { syncUploadAssets, syncDeleteAsset } from '../services/backendSync.js';

const TYPES = ['Semua', 'Video', 'Gambar / Desain', 'Audio / Backsound', 'Dokumen'];

let assetState = {
  filterType: 'Semua',
  viewMode: 'list',
  searchQuery: '',
};

const TYPE_ICONS = {
  'Video':             '🎬',
  'Gambar / Desain':   '🎨',
  'Audio / Backsound': '🎵',
  'Desain':            '🎨',
  'Gambar':            '🖼',
  'Audio':             '🎵',
  'Dokumen':           '📄',
};

const TYPE_CLASSES = {
  'Video':             'tag-video',
  'Gambar / Desain':   'tag-desain',
  'Audio / Backsound': 'tag-audio',
  'Desain':            'tag-desain',
  'Gambar':            'tag-gambar',
  'Audio':             'tag-audio',
  'Dokumen':           'tag-dokumen',
};

function normalizeCategoryBucket(rawType) {
  const t = String(rawType || '');
  if (t === 'Video') return 'Video';
  if (t === 'Gambar / Desain' || t === 'Desain' || t === 'Gambar') return 'Gambar / Desain';
  if (t === 'Audio / Backsound' || t === 'Audio') return 'Audio / Backsound';
  return 'Dokumen';
}

function applyAssetFilters(items) {
  return items.filter(item => {
    const bucket = normalizeCategoryBucket(item.type || item.tag);
    const okT = assetState.filterType === 'Semua' || bucket === assetState.filterType;
    const okQ = !assetState.searchQuery ||
      item.name.toLowerCase().includes(assetState.searchQuery) ||
      item.project.toLowerCase().includes(assetState.searchQuery);
    return okT && okQ;
  });
}

function renderPublishedLinksContainer() {
  const publishedItems = contentItems.filter(c =>
    c.status === 'Dipublikasikan' || isValidHttpUrl(c.livePostUrl) || isValidHttpUrl(c.publishedUrl)
  );

  return `
    <!-- WADAH ATAS: Link Hasil Konten Tayang -->
    <section class="panel" style="margin-bottom:24px;" aria-label="Wadah Atas: Link Hasil Konten Tayang">
      <div class="panel-head">
        <div>
          <span class="eyebrow" style="color:#6EE7B7;">WADAH 1 · PUBLIKASI MEDIA SOSIAL</span>
          <h2 style="margin-top:4px;">Link Hasil Konten Tayang</h2>
          <p>Daftar tautan (URL) resmi konten yang sudah diunggah &amp; dipublikasikan ke media sosial</p>
        </div>
        <span class="demo-badge" style="color:#6EE7B7;border-color:rgba(16,185,129,0.35);">${publishedItems.length} TAYANG</span>
      </div>

      ${publishedItems.length === 0 ? `
        <div class="cal-empty-state" style="padding:28px 16px;">
          Belum ada tautan konten tayang. Setelah Ketua Tim mempublikasikan konten di Alur Produksi beserta link postingannya, tautan akan otomatis muncul di wadah ini.
        </div>
      ` : `
        <div class="asset-links-grid">
          ${publishedItems.map(item => {
            const liveUrl = isValidHttpUrl(item.livePostUrl) ? item.livePostUrl : (isValidHttpUrl(item.publishedUrl) ? item.publishedUrl : '');
            return `
              <div class="asset-link-card" style="border-color:rgba(16,185,129,0.28);">
                <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px;">
                  <span class="platform-chip ${normalizePlatformClass(item.platform)}">${escapeHtml(item.platform)}</span>
                  <span style="font-size:10px;font-weight:700;color:#6EE7B7;">📡 ${escapeHtml(item.pubDate || '')}</span>
                </div>
                <strong style="font-size:13px;color:var(--color-ink);display:block;margin-bottom:8px;">${escapeHtml(item.title)}</strong>
                <div style="font-size:11px;display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
                  ${liveUrl ? `
                    <a href="${escapeHtml(liveUrl)}" target="_blank" rel="noopener noreferrer" class="wf-ext-link" style="color:#6EE7B7;word-break:break-all;">
                      🔗 Buka Postingan Live ↗
                    </a>
                  ` : `<span class="cl-muted">Link postingan live belum dicantumkan</span>`}
                </div>
              </div>
            `;
          }).join('')}
        </div>
      `}
    </section>
  `;
}

function renderProductionDeliverablesLinks() {
  const prodItems = contentItems.filter(c =>
    isValidHttpUrl(c.rawFootageUrl) ||
    isValidHttpUrl(c.outputUrl) ||
    Boolean(c.script && c.script.trim()) ||
    Boolean(c.assignedTeam?.talent?.linkUrl) ||
    Boolean(c.assignedTeam?.editor?.linkUrl) ||
    Boolean(c.assignedTeam?.desainGrafis?.linkUrl)
  );
  if (prodItems.length === 0) return '';

  return `
    <div style="margin-bottom:18px;">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:10px;flex-wrap:wrap;">
        <div>
          <strong style="font-size:13px;color:var(--color-ink);">Tautan Raw Footage, Skrip &amp; Hasil Produksi Divisi</strong>
          <div style="font-size:11px;color:var(--color-ink-muted);">Video mentahan Talent, naskah Copywriter, hasil akhir Editor, dan desain akhir Desain Grafis</div>
        </div>
        <span class="demo-badge">${prodItems.length} KONTEN</span>
      </div>
      <div class="asset-links-grid">
        ${prodItems.map(item => {
          const talentLink = item.assignedTeam?.talent?.linkUrl || item.rawFootageUrl || '';
          const editorLink = item.assignedTeam?.editor?.linkUrl || (item.assignedTeam?.editor?.enabled ? item.outputUrl : '') || '';
          const designLink = item.assignedTeam?.desainGrafis?.linkUrl || (item.assignedTeam?.desainGrafis?.enabled ? item.outputUrl : '') || '';
          return `
            <div class="asset-link-card">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px;">
                <span class="platform-chip ${normalizePlatformClass(item.platform)}">${escapeHtml(item.platform)}</span>
                <span style="font-size:10px;font-weight:700;color:var(--color-ink-muted);">${escapeHtml(item.status)}</span>
              </div>
              <strong style="font-size:13px;color:var(--color-ink);display:block;margin-bottom:8px;">${escapeHtml(item.title)}</strong>
              <div style="display:flex;flex-direction:column;gap:5px;font-size:11px;">
                ${item.script ? `<span class="cl-muted">✍️ Skrip Copywriter: ${escapeHtml(item.script.slice(0, 70))}${item.script.length > 70 ? '…' : ''}</span>` : ''}
                ${isValidHttpUrl(talentLink) ? `
                  <a href="${escapeHtml(talentLink)}" target="_blank" rel="noopener noreferrer" class="wf-ext-link">
                    🎥 Video Mentahan / Raw Footage (Talent) ↗
                  </a>
                ` : ''}
                ${isValidHttpUrl(editorLink) ? `
                  <a href="${escapeHtml(editorLink)}" target="_blank" rel="noopener noreferrer" class="wf-ext-link">
                    🎬 Video Hasil Akhir (Editor) ↗
                  </a>
                ` : ''}
                ${isValidHttpUrl(designLink) ? `
                  <a href="${escapeHtml(designLink)}" target="_blank" rel="noopener noreferrer" class="wf-ext-link">
                    🎨 Desain Akhir (Desain Grafis) ↗
                  </a>
                ` : ''}
              </div>
            </div>
          `;
        }).join('')}
      </div>
    </div>
  `;
}

function renderAssetListRow(item) {
  const bucket = normalizeCategoryBucket(item.type || item.tag);
  return `
    <div class="asset-list-row">
      <div class="asset-name-cell">
        <span class="asset-type-icon" aria-hidden="true">${TYPE_ICONS[bucket] || '📁'}</span>
        <div style="min-width:0;">
          <strong>
            ${escapeHtml(item.name)}
            ${item.mediaId ? `<span class="asset-idb-pill">IndexedDB</span>` : ''}
          </strong>
          <div class="asset-project-label">${escapeHtml(item.project)}</div>
        </div>
      </div>
      <div class="asset-col-type"><span class="asset-tag ${TYPE_CLASSES[bucket] || ''}">${escapeHtml(bucket)}</span></div>
      <div class="cl-muted asset-col-size">${escapeHtml(item.size)}</div>
      <div class="assignee asset-col-uploader">
        <span class="mini-avatar">${escapeHtml(item.initials)}</span>
        <span class="cl-muted">${escapeHtml(item.uploader)}</span>
      </div>
      <div class="cl-muted asset-col-date">${escapeHtml(item.date)}</div>
      <div class="asset-col-action" style="display:flex;gap:6px;flex-wrap:wrap;">
        <button type="button" class="btn-secondary asset-link-btn" style="padding:5px 10px;font-size:11px;height:auto;" data-ast-id="${escapeHtml(item.id)}" aria-label="Buka ${escapeHtml(item.name)}">
          ${item.mediaId ? '▶ Pratinjau' : 'Buka ↗'}
        </button>
        ${item.mediaId ? `
          <button type="button" class="btn-secondary asset-dl-btn" style="padding:5px 9px;font-size:11px;height:auto;" data-dl-media="${escapeHtml(item.mediaId)}" data-dl-name="${escapeHtml(item.name)}">
            ⬇
          </button>
        ` : ''}
      </div>
    </div>
  `;
}

function renderAssetGridCard(item) {
  const bucket = normalizeCategoryBucket(item.type || item.tag);
  return `
    <div class="asset-grid-card">
      <div class="asset-grid-icon" aria-hidden="true">${TYPE_ICONS[bucket] || '📁'}</div>
      <div class="asset-grid-name">${escapeHtml(item.name)}</div>
      <div class="asset-project-label" style="margin-top:0;">${escapeHtml(item.project)}</div>
      <div class="asset-grid-meta">
        <span class="asset-tag ${TYPE_CLASSES[bucket] || ''}">${escapeHtml(bucket)}</span>
        <span class="cl-muted" style="font-size:10px;">${escapeHtml(item.size)}</span>
      </div>
      <div class="asset-grid-footer">
        <span class="assignee">
          <span class="mini-avatar" style="width:20px;height:20px;font-size:9px;">${escapeHtml(item.initials)}</span>
          <span class="cl-muted" style="font-size:10px;">${escapeHtml(item.uploader.split(' ')[0])}</span>
        </span>
        <button type="button" class="btn-secondary asset-link-btn" style="padding:4px 8px;font-size:10px;height:auto;" data-ast-id="${escapeHtml(item.id)}" aria-label="Buka ${escapeHtml(item.name)}">
          ${item.mediaId ? '▶' : '↗'}
        </button>
      </div>
    </div>
  `;
}

function renderAssetDisplay(filtered) {
  if (assetState.viewMode === 'list') {
    return `
      <div class="table-scroll-wrap">
        <div class="asset-list-head">
          <span>NAMA FILE</span>
          <span>KATEGORI</span>
          <span>UKURAN</span>
          <span>DIUNGGAH OLEH</span>
          <span>TANGGAL</span>
          <span>AKSI</span>
        </div>
        ${filtered.length > 0
          ? filtered.map(renderAssetListRow).join('')
          : '<div class="cal-empty-state">Tidak ada aset yang cocok dengan filter ini.</div>'
        }
      </div>
    `;
  }
  return `
    <div class="asset-grid">
      ${filtered.length > 0
        ? filtered.map(renderAssetGridCard).join('')
        : '<div class="cal-empty-state">Tidak ada aset yang cocok dengan filter ini.</div>'
      }
    </div>
  `;
}

async function openMediaPreviewModal(item, renderApp, showToast) {
  const modalContainer = document.querySelector('#modal-container');
  if (!modalContainer || !item?.mediaId) return;

  const url = await getMediaObjectUrl(item.mediaId);
  const bucket = normalizeCategoryBucket(item.type || item.tag);

  let playerHtml = `<div class="cal-empty-state">File media tidak ditemukan di IndexedDB browser ini.</div>`;
  if (url) {
    if (bucket === 'Audio / Backsound') {
      playerHtml = `<audio controls autoplay src="${url}" style="width:100%;margin:12px 0;"></audio>`;
    } else if (bucket === 'Gambar / Desain') {
      playerHtml = `<img src="${url}" alt="${escapeHtml(item.name)}" class="wf-media-img-preview" style="max-height:420px;margin:8px auto;" />`;
    } else {
      playerHtml = `<video controls playsinline src="${url}" class="wf-media-video-preview" style="max-height:420px;margin:8px auto;"></video>`;
    }
  }

  modalContainer.innerHTML = `
    <div class="modal-backdrop" id="asset-preview-backdrop" role="dialog" aria-modal="true" aria-labelledby="asset-preview-title">
      <div class="panel modal-card" style="width:min(680px,100%);">
        <button type="button" class="modal-close-btn" id="close-asset-preview" aria-label="Tutup pratinjau">✕</button>
        <span class="eyebrow">PRATINJAU MEDIA · INDEXEDDB (${escapeHtml(bucket.toUpperCase())})</span>
        <h2 id="asset-preview-title" style="font-size:18px;margin:6px 0 4px;">${escapeHtml(item.name)}</h2>
        <p style="font-size:12px;color:var(--color-ink-secondary);margin-bottom:12px;">
          Proyek: <strong>${escapeHtml(item.project)}</strong> · ${escapeHtml(item.size)} · Diunggah oleh ${escapeHtml(item.uploader)}
        </p>

        <div class="wf-media-player-card">${playerHtml}</div>

        <div class="modal-footer wf-footer-between" style="margin-top:16px;">
          <button type="button" id="btn-preview-del" class="btn-delete-soft">🗑 Hapus File</button>
          <div style="display:flex;gap:8px;">
            <button type="button" id="btn-preview-dl" class="btn-primary">⬇ Unduh File</button>
            <button type="button" id="btn-preview-close" class="btn-secondary">Tutup</button>
          </div>
        </div>
      </div>
    </div>
  `;

  const close = () => { modalContainer.innerHTML = ''; };
  document.querySelector('#close-asset-preview')?.addEventListener('click', close);
  document.querySelector('#btn-preview-close')?.addEventListener('click', close);
  document.querySelector('#asset-preview-backdrop')?.addEventListener('click', (e) => {
    if (e.target.id === 'asset-preview-backdrop') close();
  });

  document.querySelector('#btn-preview-dl')?.addEventListener('click', async () => {
    const res = await downloadMediaBlob(item.mediaId, item.name);
    showToast(res.ok ? `Mengunduh "${res.name}"...` : 'Gagal mengunduh file dari IndexedDB.');
  });

  document.querySelector('#btn-preview-del')?.addEventListener('click', async () => {
    await deleteMediaFile(item.mediaId);
    const idx = assetsData.findIndex(a => a.id === item.id);
    if (idx !== -1) assetsData.splice(idx, 1);
    syncDeleteAsset(item.id).catch(() => {});
    close();
    showToast(`File "${item.name}" dihapus dari IndexedDB & Aset & File.`);
    renderApp();
  });
}

export function renderAssets() {
  const filtered = applyAssetFilters(assetsData);
  const total    = assetsData.length;

  return `
    <div class="page-heading">
      <div>
        <div class="eyebrow">WORKSPACE / ASET &amp; FILE</div>
        <h1>Aset &amp; File</h1>
      </div>
      <div>
        <input
          type="file"
          id="asset-upload-input"
          class="wf-file-hidden"
          multiple
          accept="video/*,image/*,audio/*,.mp4,.mov,.webm,.jpg,.jpeg,.png,.webp,.mp3,.wav,.m4a"
        />
        <button type="button" class="btn-primary" id="btn-asset-upload"><span>＋</span> Unggah Media (Banyak File)</button>
      </div>
    </div>

    ${renderPublishedLinksContainer()}

    <!-- WADAH BAWAH: Berkas & Aset Produksi -->
    <section class="panel" style="margin-bottom:20px;padding:20px;" aria-label="Wadah Bawah: Berkas & Aset Produksi">
      <div class="panel-head" style="margin-bottom:16px;">
        <div>
          <span class="eyebrow">WADAH 2 · MENTAHAN, SKRIP, AUDIO, VIDEO &amp; DESAIN</span>
          <h2 style="margin-top:4px;">Berkas &amp; Aset Produksi</h2>
          <p>Mencakup video mentahan, foto, skrip, audio, kiriman Talent, video akhir Editor, dan desain akhir Desain Grafis</p>
        </div>
        <span class="demo-badge">${filtered.length} BERKAS</span>
      </div>

      ${renderProductionDeliverablesLinks()}

      <!-- Filter & Controls -->
      <div class="asset-filter-bar" style="margin-bottom:16px;padding-top:14px;border-top:1px solid rgba(255,255,255,0.08);">
        <div class="task-search-wrap" style="max-width:280px;">
          <span class="search-icon" aria-hidden="true">🔍</span>
          <input
            type="text"
            id="asset-search"
            class="task-search-input"
            placeholder="Cari nama file atau proyek..."
            value="${escapeHtml(assetState.searchQuery)}"
            aria-label="Cari aset"
          />
        </div>
        <div class="filter-pills" id="asset-type-filter">
          ${TYPES.map(t => `
            <button type="button" class="filter-pill ${t === assetState.filterType ? 'active' : ''}"
              data-asset-filter="${escapeHtml(t)}" aria-label="Filter ${escapeHtml(t)}">
              ${t !== 'Semua' ? `${TYPE_ICONS[t] || ''} ` : ''}${escapeHtml(t)}
            </button>
          `).join('')}
        </div>
        <div class="view-toggle-group" style="margin-left:auto;" role="group" aria-label="Mode tampilan">
          <button type="button" class="view-toggle-btn ${assetState.viewMode === 'list' ? 'active' : ''}" id="asset-view-list" data-asset-view="list" aria-label="Tampilan daftar">≡ Daftar</button>
          <button type="button" class="view-toggle-btn ${assetState.viewMode === 'grid' ? 'active' : ''}" id="asset-view-grid" data-asset-view="grid" aria-label="Tampilan grid">⊞ Grid</button>
        </div>
      </div>

      <!-- Asset Display -->
      <div id="asset-display-panel" style="${assetState.viewMode === 'list' ? 'padding:0;' : 'padding:4px 0;'}">
        ${renderAssetDisplay(filtered)}
      </div>
    </section>
  `;
}

function attachAssetDisplayEvents(renderApp, showToast) {
  document.querySelectorAll('.asset-link-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const id   = btn.dataset.astId;
      const item = assetsData.find(a => a.id === id);
      if (!item) return;
      if (item.mediaId) {
        openMediaPreviewModal(item, renderApp, showToast);
      } else if (isValidHttpUrl(item.url)) {
        window.open(item.url, '_blank', 'noopener,noreferrer');
      } else {
        showToast(`"${item.name}" — berkas contoh bawaan. Unggah file nyata via tombol "Unggah Media (IndexedDB)" untuk pratinjau video/audio/gambar.`);
      }
    });
  });

  document.querySelectorAll('.asset-dl-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      const res = await downloadMediaBlob(btn.dataset.dlMedia, btn.dataset.dlName);
      showToast(res.ok ? `Mengunduh "${res.name}"...` : 'Gagal mengunduh file.');
    });
  });
}

export function attachAssetsEvents(renderApp, showToast) {
  // Sinkronkan aset IndexedDB yang sudah approved jika belum terdaftar di assetsData
  listMediaFiles({ approvedOnly: true }).then((idbList) => {
    let added = false;
    idbList.forEach(rec => {
      if (!assetsData.some(a => a.mediaId === rec.id)) {
        registerApprovedMediaAsset({
          mediaId: rec.id,
          name: rec.name,
          category: rec.category,
          sizeLabel: rec.sizeLabel,
          project: rec.contentTitle,
          uploader: rec.uploader,
          uploaderInitials: rec.uploaderInitials,
        });
        added = true;
      }
    });
    if (added) {
      const panelEl = document.querySelector('#asset-display-panel');
      if (panelEl) {
        panelEl.innerHTML = renderAssetDisplay(applyAssetFilters(assetsData));
        attachAssetDisplayEvents(renderApp, showToast);
      }
    }
  }).catch(() => {});

  document.querySelectorAll('[data-asset-filter]').forEach(btn => {
    btn.addEventListener('click', () => {
      assetState.filterType = btn.dataset.assetFilter;
      renderApp();
    });
  });

  document.querySelectorAll('[data-asset-view]').forEach(btn => {
    btn.addEventListener('click', () => {
      assetState.viewMode = btn.dataset.assetView;
      renderApp();
    });
  });

  document.querySelector('#asset-search')?.addEventListener('input', e => {
    assetState.searchQuery = e.target.value.toLowerCase().trim();
    const filtered = applyAssetFilters(assetsData);
    const panelEl = document.querySelector('#asset-display-panel');
    const countEl = document.querySelector('#asset-count-info');
    if (panelEl) panelEl.innerHTML = renderAssetDisplay(filtered);
    if (countEl) countEl.innerHTML = `Penyimpanan media berkapasitas besar (<code>studioflow_media_db</code>) · ${filtered.length} dari ${assetsData.length} file`;
    attachAssetDisplayEvents(renderApp, showToast);
  });

  attachAssetDisplayEvents(renderApp, showToast);

  const uploadBtn = document.querySelector('#btn-asset-upload');
  const uploadInput = document.querySelector('#asset-upload-input');

  uploadBtn?.addEventListener('click', () => {
    uploadInput?.click();
  });

  uploadInput?.addEventListener('change', async () => {
    const files = Array.from(uploadInput.files || []);
    if (files.length === 0) return;
    const user = getCurrentUser();
    const savedList = await saveMediaFilesBatch(files, {
      contentId: '',
      contentTitle: 'Upload Aset Langsung',
      roleKey: 'direct',
      uploader: user?.name || 'Tim Kreatif',
      uploaderInitials: user?.avatar || 'TK',
      approved: true,
    });
    uploadInput.value = '';
    if (savedList.length > 0) {
      savedList.forEach(saved => {
        registerApprovedMediaAsset({
          mediaId: saved.id,
          name: saved.name,
          category: saved.category,
          sizeLabel: saved.sizeLabel,
          project: 'Upload Aset Langsung',
          uploader: saved.uploader,
          uploaderInitials: saved.uploaderInitials,
        });
      });
      syncUploadAssets(files, { project: 'Upload Aset Langsung' }).then((apiRes) => {
        if (!apiRes.ok && !apiRes.isNetworkError) {
          showToast(`Tersimpan lokal, namun gagal unggah ke server: ${apiRes.error}`);
        }
      });
      showToast(
        savedList.length === 1
          ? `"${savedList[0].name}" (${savedList[0].sizeLabel}) berhasil disimpan ke IndexedDB kategori ${savedList[0].category}!`
          : `${savedList.length} file media berhasil disimpan sekaligus ke IndexedDB!`
      );
      renderApp();
    }
  });
}
