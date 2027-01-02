/**
 * Aset & File — Yayasan Motivator Qur'an
 * - Wadah Atas: Link Hasil Konten Tayang
 * - Wadah Bawah: Berkas & Aset Produksi (Hanya menampilkan media yang sudah di-ACC Ketua Tim atau unggahan langsung)
 * - Pratinjau media asli di kartu Grid (Video, Gambar/Desain, Audio, Dokumen) + Deteksi kategori otomatis via ekstensi/MIME
 * - Modal pratinjau langsung (<video controls>, <img>, <audio controls>, atau unduh dokumen) untuk server URL & IndexedDB
 */

import {
  ROLES,
  assetsData,
  contentItems,
  getCurrentUser,
  detectAssetCategory,
  registerApprovedMediaAsset,
} from '../data/mockData.js';
import {
  saveMediaFilesBatch,
  listMediaFiles,
  getMediaObjectUrl,
  downloadMediaBlob,
  deleteMediaFile,
} from '../utils/mediaDb.js';
import { escapeHtml, isValidHttpUrl, normalizePlatformClass } from '../utils/helpers.js';
import {
  clearAuthenticatedBlobCache,
  resolveBestMediaPreviewUrl,
  downloadAssetToDevice,
} from '../utils/assetBlobLoader.js';
import { syncUploadAssets, syncDeleteAsset, syncWorkspaceFromBackend } from '../services/backendSync.js';

const TYPES = ['Semua', 'Video', 'Gambar / Desain', 'Audio / Backsound', 'Dokumen'];

let assetState = {
  filterType: 'Semua',
  viewMode: 'grid',
  searchQuery: '',
};

const TYPE_ICONS = {
  'Video':             '🎬',
  'Gambar / Desain':   '🎨',
  'Audio / Backsound': '🎵',
  'Dokumen':           '📄',
};

const TYPE_CLASSES = {
  'Video':             'tag-video',
  'Gambar / Desain':   'tag-desain',
  'Audio / Backsound': 'tag-audio',
  'Dokumen':           'tag-dokumen',
};

function getBackendOrigin() {
  try {
    const base = getApiBaseUrl();
    const u = new URL(base);
    return `${u.protocol}//${u.host}`;
  } catch {
    return typeof window !== 'undefined' ? window.location.origin : 'http://localhost:4000';
  }
}

function toAbsoluteAssetUrl(rawPath) {
  const s = String(rawPath || '').trim();
  if (!s || s === '#') return '';
  if (isValidHttpUrl(s)) return s;
  if (s.startsWith('/')) return `${getBackendOrigin()}${s}`;
  return '';
}

function getAssetPreviewUrl(item) {
  // Prioritaskan static /uploads/... agar <video>, <img>, <audio> langsung termuat tanpa auth header
  if (item.storagePath) {
    const u = toAbsoluteAssetUrl(item.storagePath);
    if (u) return u;
  }
  if (item.url && isValidHttpUrl(item.url)) return item.url;
  if (item.downloadUrl) return toAbsoluteAssetUrl(item.downloadUrl);
  return '';
}

function getAssetDownloadUrl(item) {
  if (item.downloadUrl) return toAbsoluteAssetUrl(item.downloadUrl);
  if (item.storagePath) return toAbsoluteAssetUrl(item.storagePath);
  if (item.url && isValidHttpUrl(item.url)) return item.url;
  return '';
}

function getFileExtensionLabel(fileName) {
  const m = String(fileName || '').trim().match(/\.([a-zA-Z0-9]{1,6})$/);
  return m ? m[1].toUpperCase() : 'FILE';
}

function resolveCategoryBucket(item) {
  return detectAssetCategory(item?.name || '', item?.mimeType || '', item?.type || item?.tag || '');
}

/**
 * Filter ACC-Only (Poin 10):
 * Hanya tampilkan berkas yang sudah disetujui Ketua Tim (`isApproved !== false`),
 * dan bila terkait dengan suatu konten + divisi, pastikan tahap divisi tersebut sudah di-ACC (`done === true`)
 * atau konten sudah Siap Tayang / Dipublikasikan. File dari pengajuan menunggu review atau ditolak/revisi tidak masuk galeri.
 */
export function getApprovedAssetsOnly(items = assetsData) {
  return (items || []).filter(item => {
    if (item.isApproved === false) return false;
    if (item.contentId) {
      const linked = contentItems.find(c => c.id === item.contentId);
      if (linked) {
        if (['Siap Tayang', 'Dipublikasikan'].includes(linked.status)) {
          return true;
        }
        const rk = String(item.roleKey || '').trim();
        if (rk && linked.assignedTeam?.[rk]) {
          return Boolean(linked.assignedTeam[rk].done);
        }
      }
    }
    return true;
  });
}

function applyAssetFilters(items) {
  const approved = getApprovedAssetsOnly(items);
  return approved.filter(item => {
    const bucket = resolveCategoryBucket(item);
    const okT = assetState.filterType === 'Semua' || bucket === assetState.filterType;
    const okQ = !assetState.searchQuery ||
      String(item.name || '').toLowerCase().includes(assetState.searchQuery) ||
      String(item.project || '').toLowerCase().includes(assetState.searchQuery);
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
          <h2>Link Hasil Konten Tayang</h2>
        </div>
        <span class="demo-badge" style="color:#6EE7B7;border-color:rgba(16,185,129,0.35);">${publishedItems.length} TAYANG</span>
      </div>

      ${publishedItems.length === 0 ? `
        <div class="cal-empty-state" style="padding:28px 16px;">
          Belum ada tautan konten tayang.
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
  const prodItems = contentItems.filter(c => {
    const isApprovedStage = ['Siap Tayang', 'Dipublikasikan'].includes(c.status);
    const hasApprovedTalent = (c.assignedTeam?.talent?.done || isApprovedStage) && (isValidHttpUrl(c.assignedTeam?.talent?.linkUrl) || isValidHttpUrl(c.rawFootageUrl));
    const hasApprovedEditor = (c.assignedTeam?.editor?.done || isApprovedStage) && (isValidHttpUrl(c.assignedTeam?.editor?.linkUrl) || (c.assignedTeam?.editor?.enabled && isValidHttpUrl(c.outputUrl)));
    const hasApprovedDesign = (c.assignedTeam?.desainGrafis?.done || isApprovedStage) && (isValidHttpUrl(c.assignedTeam?.desainGrafis?.linkUrl) || (c.assignedTeam?.desainGrafis?.enabled && isValidHttpUrl(c.outputUrl)));
    const hasApprovedScript = (c.assignedTeam?.copywriter?.done || isApprovedStage) && Boolean(c.script && c.script.trim());
    return hasApprovedTalent || hasApprovedEditor || hasApprovedDesign || hasApprovedScript;
  });
  if (prodItems.length === 0) return '';

  return `
    <div style="margin-bottom:18px;">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:10px;flex-wrap:wrap;">
        <div>
          <strong style="font-size:13px;color:var(--color-ink);">Tautan Raw Footage, Skrip &amp; Hasil Produksi Divisi (Sudah ACC)</strong>
        </div>
        <span class="demo-badge">${prodItems.length} KONTEN</span>
      </div>
      <div class="asset-links-grid">
        ${prodItems.map(item => {
          const isApprovedStage = ['Siap Tayang', 'Dipublikasikan'].includes(item.status);
          const talentLink = (item.assignedTeam?.talent?.done || isApprovedStage) ? (item.assignedTeam?.talent?.linkUrl || item.rawFootageUrl || '') : '';
          const editorLink = (item.assignedTeam?.editor?.done || isApprovedStage) ? (item.assignedTeam?.editor?.linkUrl || (item.assignedTeam?.editor?.enabled ? item.outputUrl : '') || '') : '';
          const designLink = (item.assignedTeam?.desainGrafis?.done || isApprovedStage) ? (item.assignedTeam?.desainGrafis?.linkUrl || (item.assignedTeam?.desainGrafis?.enabled ? item.outputUrl : '') || '') : '';
          const scriptText = (item.assignedTeam?.copywriter?.done || isApprovedStage) ? (item.script || '') : '';
          return `
            <div class="asset-link-card">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px;">
                <span class="platform-chip ${normalizePlatformClass(item.platform)}">${escapeHtml(item.platform)}</span>
                <span style="font-size:10px;font-weight:700;color:var(--color-ink-muted);">${escapeHtml(item.status)}</span>
              </div>
              <strong style="font-size:13px;color:var(--color-ink);display:block;margin-bottom:8px;">${escapeHtml(item.title)}</strong>
              <div style="display:flex;flex-direction:column;gap:5px;font-size:11px;">
                ${scriptText ? `<span class="cl-muted">✍️ Skrip Copywriter: ${escapeHtml(scriptText.slice(0, 70))}${scriptText.length > 70 ? '…' : ''}</span>` : ''}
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

function renderGridThumbnailHtml(item, bucket) {
  const ext = getFileExtensionLabel(item.name);

  if (bucket === 'Video') {
    return `
      <div class="asset-grid-thumb is-video" data-ast-open="${escapeHtml(item.id)}" data-auth-thumb-id="${escapeHtml(item.id)}" data-auth-thumb-bucket="Video">
        <div class="asset-thumb-placeholder">
          <span class="asset-thumb-fallback-icon" aria-hidden="true">🎬</span>
          <small>Memuat video...</small>
        </div>
        <span class="asset-thumb-play" aria-hidden="true">▶</span>
        <span class="asset-thumb-ext">${escapeHtml(ext)}</span>
      </div>
    `;
  }

  if (bucket === 'Gambar / Desain') {
    return `
      <div class="asset-grid-thumb is-image" data-ast-open="${escapeHtml(item.id)}" data-auth-thumb-id="${escapeHtml(item.id)}" data-auth-thumb-bucket="Gambar / Desain">
        <div class="asset-thumb-placeholder">
          <span class="asset-thumb-fallback-icon" aria-hidden="true">🖼</span>
          <small>Memuat gambar...</small>
        </div>
        <span class="asset-thumb-ext">${escapeHtml(ext)}</span>
      </div>
    `;
  }

  if (bucket === 'Audio / Backsound') {
    return `
      <div class="asset-grid-thumb is-audio" data-ast-open="${escapeHtml(item.id)}">
        <div class="asset-audio-visual" aria-hidden="true">
          <span class="asset-audio-note">🎵</span>
          <div class="asset-waveform-bars">
            <i></i><i></i><i></i><i></i><i></i><i></i><i></i>
          </div>
        </div>
        <span class="asset-thumb-ext">${escapeHtml(ext)}</span>
      </div>
    `;
  }

  // Dokumen / Lainnya (.docx, .pdf, .ai, .psd, dll.)
  return `
    <div class="asset-grid-thumb is-doc" data-ast-open="${escapeHtml(item.id)}">
      <div class="asset-doc-visual" aria-hidden="true">
        <span class="asset-doc-icon">📄</span>
        <span class="asset-doc-badge">${escapeHtml(ext)}</span>
      </div>
    </div>
  `;
}

function renderAssetListRow(item) {
  const bucket = resolveCategoryBucket(item);
  const canDownload = Boolean(item.mediaId || getAssetDownloadUrl(item));
  return `
    <div class="asset-list-row">
      <div class="asset-name-cell">
        <span class="asset-type-icon" aria-hidden="true">${TYPE_ICONS[bucket] || '📁'}</span>
        <div style="min-width:0;">
          <strong>${escapeHtml(item.name)}</strong>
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
          ↗ Buka
        </button>
        ${canDownload ? `
          <button type="button" class="btn-secondary asset-dl-btn" style="padding:5px 9px;font-size:11px;height:auto;" data-dl-id="${escapeHtml(item.id)}" title="Unduh ${escapeHtml(item.name)}">
            ⬇
          </button>
        ` : ''}
      </div>
    </div>
  `;
}

function renderAssetGridCard(item) {
  const bucket = resolveCategoryBucket(item);
  return `
    <article class="asset-grid-card asset-grid-card-rich">
      ${renderGridThumbnailHtml(item, bucket)}
      <div class="asset-grid-body">
        <div class="asset-grid-name" title="${escapeHtml(item.name)}">${escapeHtml(item.name)}</div>
        <div class="asset-project-label" style="margin-top:2px;">${escapeHtml(item.project)}</div>
        <div class="asset-grid-meta">
          <span class="asset-tag ${TYPE_CLASSES[bucket] || ''}">${escapeHtml(bucket)}</span>
          <span class="cl-muted" style="font-size:10px;">${escapeHtml(item.size)}</span>
        </div>
        <div class="asset-grid-footer">
          <span class="assignee">
            <span class="mini-avatar" style="width:20px;height:20px;font-size:9px;">${escapeHtml(item.initials)}</span>
            <span class="cl-muted" style="font-size:10px;">${escapeHtml((item.uploader || 'Tim').split(' ')[0])}</span>
          </span>
          <button type="button" class="btn-secondary asset-link-btn" style="padding:4px 9px;font-size:10.5px;height:auto;" data-ast-id="${escapeHtml(item.id)}" aria-label="Buka ${escapeHtml(item.name)}">
            ↗ Buka
          </button>
        </div>
      </div>
    </article>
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
          : '<div class="cal-empty-state">Tidak ada berkas yang sudah di-ACC untuk filter ini.</div>'
        }
      </div>
    `;
  }
  return `
    <div class="asset-grid">
      ${filtered.length > 0
        ? filtered.map(renderAssetGridCard).join('')
        : '<div class="cal-empty-state">Tidak ada berkas yang sudah di-ACC untuk filter ini.</div>'
      }
    </div>
  `;
}

function hydrateGridLocalThumbnails(rootEl) {
  if (!rootEl) return;
  const renderThumbError = (slot, icon, extBadge) => {
    slot.innerHTML = `
      <div class="asset-thumb-placeholder">
        <span class="asset-thumb-fallback-icon" aria-hidden="true">${icon}</span>
        <small>Pratinjau tidak tersedia</small>
      </div>
      ${extBadge}
    `;
  };

  rootEl.querySelectorAll('[data-auth-thumb-id]').forEach(async (slot) => {
    const assetId = slot.getAttribute('data-auth-thumb-id');
    const bucket = slot.getAttribute('data-auth-thumb-bucket');
    const item = assetsData.find(a => a.id === assetId);
    const extBadge = slot.querySelector('.asset-thumb-ext')?.outerHTML || '';
    if (!item) {
      renderThumbError(slot, bucket === 'Video' ? '🎬' : '🖼', extBadge);
      return;
    }

    const res = await resolveBestMediaPreviewUrl(item);
    if (!slot.isConnected) return;
    if (!res.ok || !res.url) {
      renderThumbError(slot, bucket === 'Video' ? '🎬' : '🖼', extBadge);
      return;
    }

    const safeUrl = /^(blob:|https?:\/\/)/i.test(String(res.url || '')) ? escapeHtml(res.url) : '';
    if (!safeUrl) {
      renderThumbError(slot, bucket === 'Video' ? '🎬' : '🖼', extBadge);
      return;
    }

    if (bucket === 'Video') {
      slot.innerHTML = `<video class="asset-thumb-media" preload="metadata" muted playsinline src="${safeUrl}#t=0.1"></video><span class="asset-thumb-play" aria-hidden="true">▶</span>${extBadge}`;
      const vid = slot.querySelector('video');
      vid?.addEventListener('error', () => renderThumbError(slot, '🎬', extBadge), { once: true });
    } else {
      slot.innerHTML = `<img class="asset-thumb-media" src="${safeUrl}" alt="" loading="lazy" />${extBadge}`;
      const img = slot.querySelector('img');
      img?.addEventListener('error', () => renderThumbError(slot, '🖼', extBadge), { once: true });
    }
  });
}

async function triggerAssetDownload(item, showToast) {
  if (!item) return;
  const res = await downloadAssetToDevice(item);
  if (res.ok) {
    showToast(`Mengunduh "${res.name}"...`);
  } else {
    showToast(res.error || 'Tautan unduh belum tersedia untuk berkas ini.');
  }
}

async function openMediaPreviewModal(item, renderApp, showToast) {
  const modalContainer = document.querySelector('#modal-container');
  if (!modalContainer || !item) return;

  const activeUser = getCurrentUser();
  const canDeleteAsset = Boolean(
    activeUser && (
      activeUser.role === ROLES.KETUA_TIM
      || (item.uploader && activeUser.name && item.uploader.toLowerCase() === activeUser.name.toLowerCase())
    )
  );
  const bucket = resolveCategoryBucket(item);
  const ext = getFileExtensionLabel(item.name);

  modalContainer.innerHTML = `
    <div class="modal-backdrop" id="asset-preview-backdrop" role="dialog" aria-modal="true" aria-labelledby="asset-preview-title">
      <div class="panel modal-card" style="width:min(740px,100%);">
        <button type="button" class="modal-close-btn" id="close-asset-preview" aria-label="Tutup pratinjau">✕</button>
        <h2 id="asset-preview-title" style="font-size:18px;margin:0 0 6px;">${escapeHtml(item.name)}</h2>
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-size:12px;color:var(--color-ink-secondary);margin-bottom:14px;">
          <span class="asset-tag ${TYPE_CLASSES[bucket] || ''}">${escapeHtml(bucket)}</span>
          <span>Proyek: <strong>${escapeHtml(item.project)}</strong></span>
          <span>·</span>
          <span>${escapeHtml(item.size)}</span>
          <span>·</span>
          <span>${escapeHtml(item.uploader)}</span>
        </div>

        <div class="wf-media-player-card" id="asset-modal-media-box">
          <div class="cal-empty-state" style="padding:36px 16px;">⏳ Memuat pratinjau media...</div>
        </div>

        <div class="modal-footer wf-footer-between" style="margin-top:16px;">
          ${canDeleteAsset ? `<button type="button" id="btn-preview-del" class="btn-delete-soft">🗑 Hapus File</button>` : '<span></span>'}
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" id="btn-preview-dl" class="btn-primary">⬇ Unduh File</button>
            <button type="button" id="btn-preview-close" class="btn-secondary">Tutup</button>
          </div>
        </div>
      </div>
    </div>
  `;

  const onKeyDown = (e) => { if (e.key === 'Escape') close(); };
  const close = () => {
    document.removeEventListener('keydown', onKeyDown);
    modalContainer.innerHTML = '';
  };
  document.addEventListener('keydown', onKeyDown);
  document.querySelector('#close-asset-preview')?.addEventListener('click', close);
  document.querySelector('#btn-preview-close')?.addEventListener('click', close);
  document.querySelector('#asset-preview-backdrop')?.addEventListener('click', (e) => {
    if (e.target.id === 'asset-preview-backdrop') close();
  });

  document.querySelector('#btn-preview-dl')?.addEventListener('click', () => {
    triggerAssetDownload(item, showToast);
  });

  document.querySelector('#btn-preview-del')?.addEventListener('click', async () => {
    if (item.mediaId) {
      await deleteMediaFile(item.mediaId).catch(() => {});
    }
    const idx = assetsData.findIndex(a => a.id === item.id);
    if (idx !== -1) assetsData.splice(idx, 1);
    syncDeleteAsset(item.id).catch(() => {});
    close();
    showToast(`File "${item.name}" berhasil dihapus dari Aset & File.`);
    renderApp();
  });

  // Muat media terautentikasi secara asinkron agar gambar & video langsung tampil/diputar tanpa 401/404
  const mediaBox = document.querySelector('#asset-modal-media-box');
  const res = await resolveBestMediaPreviewUrl(item);
  if (!mediaBox || !mediaBox.isConnected) return;

  const renderModalMediaErr = (msg) => {
    mediaBox.innerHTML = `
      <div class="cal-empty-state" style="padding:32px 16px;">
        <div style="font-size:28px;margin-bottom:8px;" aria-hidden="true">⚠️</div>
        <strong>${escapeHtml(msg || 'File tidak ditemukan di server atau URL tidak valid.')}</strong>
      </div>
    `;
  };

  if (!res.ok || !res.url) {
    renderModalMediaErr(res.error || 'File tidak ditemukan di server atau URL tidak valid.');
    return;
  }

  const mediaUrl = /^(blob:|https?:\/\/)/i.test(String(res.url || '')) ? escapeHtml(res.url) : '';
  if (!mediaUrl) {
    renderModalMediaErr('URL media tidak valid.');
    return;
  }
  if (bucket === 'Video') {
    mediaBox.innerHTML = `<video src="${mediaUrl}" controls autoplay playsinline class="asset-modal-video"></video>`;
    mediaBox.querySelector('video')?.addEventListener('error', () => {
      renderModalMediaErr('Video gagal diputar atau format tidak didukung browser.');
    }, { once: true });
  } else if (bucket === 'Gambar / Desain') {
    mediaBox.innerHTML = `<img src="${mediaUrl}" alt="" class="asset-modal-img" />`;
    mediaBox.querySelector('img')?.addEventListener('error', () => {
      renderModalMediaErr('File gambar tidak ditemukan di server atau rusak.');
    }, { once: true });
  } else if (bucket === 'Audio / Backsound') {
    mediaBox.innerHTML = `
      <div style="padding:20px 14px;text-align:center;">
        <div style="font-size:40px;margin-bottom:10px;" aria-hidden="true">🎵</div>
        <audio src="${mediaUrl}" controls autoplay style="width:100%;margin-top:6px;"></audio>
      </div>
    `;
  } else if (ext === 'PDF') {
    mediaBox.innerHTML = `<iframe src="${mediaUrl}" title="${escapeHtml(item.name)}" style="width:100%;height:70vh;border:none;border-radius:10px;background:#fff;"></iframe>`;
  } else {
    mediaBox.innerHTML = `
      <div style="padding:28px 16px;text-align:center;">
        <div style="font-size:42px;margin-bottom:8px;" aria-hidden="true">📄</div>
        <strong style="display:block;font-size:14px;margin-bottom:6px;">Dokumen ${escapeHtml(ext)} siap diunduh</strong>
      </div>
    `;
  }
}

export function renderAssets() {
  const filtered = applyAssetFilters(assetsData);

  return `
    <div class="page-heading">
      <div>
        <h1>Aset &amp; File</h1>
      </div>
      <div>
        <input
          type="file"
          id="asset-upload-input"
          class="wf-file-hidden"
          multiple
          accept="video/*,image/*,audio/*,.mp4,.mov,.webm,.jpg,.jpeg,.png,.webp,.mp3,.wav,.m4a,.pdf,.doc,.docx,.ai,.psd"
        />
        <button type="button" class="btn-primary" id="btn-asset-upload"><span>＋</span> Unggah Media (Banyak File)</button>
      </div>
    </div>

    ${renderPublishedLinksContainer()}

    <!-- WADAH BAWAH: Berkas & Aset Produksi -->
    <section class="panel" style="margin-bottom:20px;padding:20px;" aria-label="Wadah Bawah: Berkas & Aset Produksi">
      <div class="panel-head" style="margin-bottom:16px;">
        <div>
          <h2>Berkas &amp; Aset Produksi</h2>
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
  const displayPanel = document.querySelector('#asset-display-panel');
  hydrateGridLocalThumbnails(displayPanel);

  document.querySelectorAll('.asset-link-btn, [data-ast-open]').forEach(el => {
    el.addEventListener('click', () => {
      const id = el.dataset.astId || el.dataset.astOpen;
      const item = assetsData.find(a => a.id === id);
      if (!item) return;
      openMediaPreviewModal(item, renderApp, showToast);
    });
  });

  document.querySelectorAll('.asset-dl-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const item = assetsData.find(a => a.id === btn.dataset.dlId);
      triggerAssetDownload(item, showToast);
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
          category: detectAssetCategory(rec.name, rec.mimeType, rec.category),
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
    if (panelEl) panelEl.innerHTML = renderAssetDisplay(filtered);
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
    const origText = uploadBtn?.innerHTML;
    if (uploadBtn) {
      uploadBtn.disabled = true;
      uploadBtn.textContent = '⏳ Mengunggah...';
    }

    try {
      const apiRes = await syncUploadAssets(files, {
        project: 'Upload Aset Langsung',
        isApproved: true,
      });

      const savedList = await saveMediaFilesBatch(files.filter(f => f.size <= 50 * 1024 * 1024), {
        contentId: '',
        contentTitle: 'Upload Aset Langsung',
        roleKey: 'direct',
        uploader: user?.name || 'Tim Kreatif',
        uploaderInitials: user?.avatar || 'TK',
        approved: true,
      }).catch(() => []);

      uploadInput.value = '';

      if (apiRes.ok && apiRes.synced) {
        await syncWorkspaceFromBackend();
        showToast(`${files.length} berkas berhasil diunggah ke server & Aset & File!`);
      } else if (!apiRes.ok && !apiRes.isNetworkError) {
        showToast(`Gagal mengunggah berkas ke server: ${apiRes.error}`);
      } else if (savedList.length > 0) {
        savedList.forEach(saved => {
          registerApprovedMediaAsset({
            mediaId: saved.id,
            name: saved.name,
            category: detectAssetCategory(saved.name, saved.mimeType, saved.category),
            sizeLabel: saved.sizeLabel,
            project: 'Upload Aset Langsung',
            uploader: saved.uploader,
            uploaderInitials: saved.uploaderInitials,
          });
        });
        showToast(`${savedList.length} file media berhasil disimpan.`);
      }
      renderApp();
    } finally {
      if (uploadBtn && uploadBtn.isConnected) {
        uploadBtn.disabled = false;
        uploadBtn.innerHTML = origText;
      }
    }
  });
}
