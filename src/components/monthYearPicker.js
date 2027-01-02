/**
 * Reusable Dynamic Month & Year Picker Popup (Real-Time `new Date()`)
 * Tema gelap (#131B2E) dengan aksen emas/amber (#E6B85C), header tahun (< 2027 >),
 * grid 12 bulan (Jan–Des), serta tombol "Semua Bulan" dan "Bulan Ini".
 */

import { escapeHtml } from '../utils/helpers.js';

const MONTHS_SHORT_ID = [
  'Jan', 'Feb', 'Mar', 'Apr',
  'Mei', 'Jun', 'Jul', 'Ags',
  'Sep', 'Okt', 'Nov', 'Des',
];

const MONTHS_LONG_ID = [
  'Januari', 'Februari', 'Maret', 'April',
  'Mei', 'Juni', 'Juli', 'Agustus',
  'September', 'Oktober', 'November', 'Desember',
];

const SHORT_MONTH_TO_NUM = {
  jan: '01', feb: '02', mar: '03', apr: '04',
  mei: '05', may: '05', jun: '06', jul: '07',
  ags: '08', agu: '08', aug: '08', sep: '09',
  okt: '10', oct: '10', nov: '11', des: '12', dec: '12',
};

// Track active document close handlers so re-renders never leak listeners
const activeOutsideHandlers = new Map();

/**
 * Tutup dan bersihkan semua portal Month-Year Picker aktif (misal saat berpindah halaman).
 */
export function closeAllMonthYearPickers() {
  activeOutsideHandlers.forEach((cleanup) => {
    try {
      cleanup();
    } catch {
      // Abaikan
    }
  });
  activeOutsideHandlers.clear();
}

/**
 * Mengembalikan kunci bulan berjalan secara real-time dari jam sistem (`new Date()`), format `YYYY-MM`.
 */
export function getCurrentMonthKeyRealtime() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

/**
 * Mengubah `YYYY-MM` menjadi label panjang Indonesia (contoh: `Januari 2027`) atau `Semua Bulan`.
 */
export function formatMonthKeyLabelId(monthKey) {
  if (!monthKey || monthKey === 'Semua') return 'Semua Bulan';
  const m = String(monthKey).match(/^(\d{4})-(\d{2})$/);
  if (!m) return String(monthKey);
  const year = Number(m[1]);
  const monthIdx = Number(m[2]) - 1;
  if (monthIdx < 0 || monthIdx > 11) return String(monthKey);
  return `${MONTHS_LONG_ID[monthIdx]} ${year}`;
}

/**
 * Menormalisasi berbagai bentuk tanggal (ISO `YYYY-MM-DD`, ISO timestamp, atau `"05 Jan 2027"`) menjadi `YYYY-MM-DD`.
 */
export function normalizeToIsoDateOnly(raw) {
  const str = String(raw || '').trim();
  if (!str) return '';

  // Format ISO: YYYY-MM-DD atau YYYY-MM-DDTHH:mm:ss...
  const isoMatch = str.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (isoMatch) {
    return `${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}`;
  }

  // Format lokal pendek: "05 Jan 2027" atau "5 Okt 2026"
  const shortMatch = str.match(/^(\d{1,2})\s+([A-Za-z]{3,})\s+(\d{4})$/);
  if (shortMatch) {
    const day = String(shortMatch[1]).padStart(2, '0');
    const monKey = shortMatch[2].slice(0, 3).toLowerCase();
    const mon = SHORT_MONTH_TO_NUM[monKey];
    if (mon) return `${shortMatch[3]}-${mon}-${day}`;
  }

  return '';
}

/**
 * Mengambil tanggal ISO `YYYY-MM-DD` secara konsisten dari item Kalender / Tugas / Alur Produksi.
 * Memprioritaskan `rawPubDate` dan `deadline` sebelum `pubDate` yang mungkin sudah diformat pendek.
 */
export function extractIsoDateFromItem(item) {
  if (!item || typeof item !== 'object') return '';
  const candidates = [
    item.rawPubDate,
    item.deadline,
    item.pubDate,
    item.deadline_date,
    item.pub_date,
    item.prodDate,
    item.prod_date,
  ];
  for (const c of candidates) {
    const iso = normalizeToIsoDateOnly(c);
    if (iso) return iso;
  }
  return '';
}

/**
 * Mengambil kunci bulan `YYYY-MM` secara konsisten dari item konten mana pun.
 */
export function extractMonthKeyFromItem(item) {
  const iso = extractIsoDateFromItem(item);
  return iso ? iso.slice(0, 7) : '';
}

/**
 * Mengembalikan timestamp milidetik untuk pengurutan tanggal ascending (terdekat di atas).
 */
export function getSortableTimestampFromItem(item) {
  const iso = extractIsoDateFromItem(item);
  if (!iso) return Number.MAX_SAFE_INTEGER;
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).getTime();
}

/**
 * Render tombol pemicu & kontainer popup Month-Year Picker.
 */
export function renderMonthYearPicker({
  id,
  label = 'Bulan',
  selectedMonth = getCurrentMonthKeyRealtime(),
  align = 'left',
} = {}) {
  const activeLabel = formatMonthKeyLabelId(selectedMonth);
  const isAll = !selectedMonth || selectedMonth === 'Semua';

  return `
    <div class="filter-select-group myp-root" data-myp-id="${escapeHtml(id)}">
      ${label ? `<span class="filter-label">${escapeHtml(label)}</span>` : ''}
      <div class="myp-anchor">
        <button
          type="button"
          id="${escapeHtml(id)}-trigger"
          class="myp-trigger ${!isAll ? 'is-filtered' : ''}"
          aria-haspopup="dialog"
          aria-expanded="false"
          aria-controls="${escapeHtml(id)}-popover"
        >
          <span class="myp-trigger-icon" aria-hidden="true">📅</span>
          <span class="myp-trigger-text">${escapeHtml(activeLabel)}</span>
          <span class="myp-trigger-caret" aria-hidden="true">▾</span>
        </button>
      </div>
    </div>
  `;
}

/**
 * Pasang event interaktif pada Month-Year Picker (portal fixed ke document.body dengan z-index: 9999
 * agar tidak pernah terpotong atau tertutup tabel/kartu/kanban di bawahnya).
 */
export function attachMonthYearPicker({
  id,
  selectedMonth = getCurrentMonthKeyRealtime(),
  onChange,
} = {}) {
  const triggerBtn = document.querySelector(`#${id}-trigger`);
  const rootEl = triggerBtn?.closest('.myp-root');
  if (!triggerBtn || !rootEl) return;

  // Bersihkan listener & portal lama jika pernah terpasang untuk ID ini
  const prevCleanup = activeOutsideHandlers.get(id);
  if (typeof prevCleanup === 'function') {
    prevCleanup();
    activeOutsideHandlers.delete(id);
  }
  document.querySelector(`#${id}-popover`)?.remove();

  // Buat popover sebagai portal langsung di document.body (position: fixed; z-index: 9999)
  const popoverEl = document.createElement('div');
  popoverEl.id = `${id}-popover`;
  popoverEl.className = 'myp-popover';
  popoverEl.setAttribute('role', 'dialog');
  popoverEl.setAttribute('aria-label', 'Pilih bulan dan tahun');
  popoverEl.hidden = true;
  document.body.appendChild(popoverEl);

  const now = new Date();
  const realYear = now.getFullYear();
  const realMonthIdx = now.getMonth(); // 0..11
  const selectedMatch = String(selectedMonth || '').match(/^(\d{4})-(\d{2})$/);
  let displayYear = selectedMatch ? Number(selectedMatch[1]) : realYear;
  let isOpen = false;

  const positionPopover = () => {
    if (!isOpen || !triggerBtn.isConnected) return;
    const rect = triggerBtn.getBoundingClientRect();
    const vw = window.innerWidth || 1024;
    const vh = window.innerHeight || 768;
    const popWidth = Math.min(276, vw - 24);
    popoverEl.style.width = `${popWidth}px`;

    // Hitung posisi horizontal agar tidak keluar batas kanan/kiri layar
    let left = rect.left;
    if (left + popWidth > vw - 12) {
      left = Math.max(12, vw - popWidth - 12);
    }
    if (left < 12) left = 12;

    // Ukur tinggi aktual popover setelah dirender, balik ke atas jika ruang bawah sempit
    const popHeight = popoverEl.offsetHeight || 256;
    const spaceBelow = vh - rect.bottom - 12;
    const spaceAbove = rect.top - 12;
    let top = rect.bottom + 8;
    if (spaceBelow < popHeight && spaceAbove > spaceBelow) {
      top = Math.max(12, rect.top - popHeight - 8);
    } else if (top + popHeight > vh - 12) {
      top = Math.max(12, vh - popHeight - 12);
    }

    popoverEl.style.left = `${Math.round(left)}px`;
    popoverEl.style.top = `${Math.round(top)}px`;
  };

  const renderPopoverContent = () => {
    const selYear = selectedMatch ? Number(selectedMatch[1]) : null;
    const selMonthIdx = selectedMatch ? Number(selectedMatch[2]) - 1 : null;
    const isAllSelected = !selectedMonth || selectedMonth === 'Semua';

    popoverEl.innerHTML = `
      <div class="myp-header">
        <button
          type="button"
          class="myp-year-nav"
          data-myp-nav="prev"
          aria-label="Tahun sebelumnya"
        >‹</button>
        <strong class="myp-year-label">${displayYear}</strong>
        <button
          type="button"
          class="myp-year-nav"
          data-myp-nav="next"
          aria-label="Tahun berikutnya"
        >›</button>
      </div>

      <div class="myp-month-grid" role="grid" aria-label="Pilih bulan tahun ${displayYear}">
        ${MONTHS_SHORT_ID.map((mShort, idx) => {
          const mm = String(idx + 1).padStart(2, '0');
          const key = `${displayYear}-${mm}`;
          const isSelected = !isAllSelected && selYear === displayYear && selMonthIdx === idx;
          const isCurrentReal = displayYear === realYear && idx === realMonthIdx;
          return `
            <button
              type="button"
              class="myp-month-cell ${isSelected ? 'is-selected' : ''} ${isCurrentReal ? 'is-today-month' : ''}"
              data-myp-month="${escapeHtml(key)}"
              aria-pressed="${isSelected ? 'true' : 'false'}"
              title="${escapeHtml(`${MONTHS_LONG_ID[idx]} ${displayYear}`)}"
            >
              <span>${escapeHtml(mShort)}</span>
              ${isCurrentReal ? '<i class="myp-today-dot" aria-hidden="true"></i>' : ''}
            </button>
          `;
        }).join('')}
      </div>

      <div class="myp-footer">
        <button
          type="button"
          class="myp-footer-btn ${isAllSelected ? 'is-active' : ''}"
          data-myp-action="all"
        >
          Semua Bulan
        </button>
        <button
          type="button"
          class="myp-footer-btn myp-footer-today"
          data-myp-action="today"
        >
          Bulan Ini
        </button>
      </div>
    `;

    popoverEl.querySelector('[data-myp-nav="prev"]')?.addEventListener('click', (e) => {
      e.stopPropagation();
      displayYear -= 1;
      renderPopoverContent();
    });

    popoverEl.querySelector('[data-myp-nav="next"]')?.addEventListener('click', (e) => {
      e.stopPropagation();
      displayYear += 1;
      renderPopoverContent();
    });

    popoverEl.querySelectorAll('[data-myp-month]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const picked = btn.dataset.mypMonth;
        closePopover();
        if (typeof onChange === 'function') onChange(picked);
      });
    });

    popoverEl.querySelector('[data-myp-action="all"]')?.addEventListener('click', (e) => {
      e.stopPropagation();
      closePopover();
      if (typeof onChange === 'function') onChange('Semua');
    });

    popoverEl.querySelector('[data-myp-action="today"]')?.addEventListener('click', (e) => {
      e.stopPropagation();
      const todayKey = getCurrentMonthKeyRealtime();
      closePopover();
      if (typeof onChange === 'function') onChange(todayKey);
    });
  };

  const openPopover = () => {
    isOpen = true;
    const latestNow = new Date();
    displayYear = selectedMatch ? Number(selectedMatch[1]) : latestNow.getFullYear();
    renderPopoverContent();
    popoverEl.hidden = false;
    positionPopover();
    triggerBtn.setAttribute('aria-expanded', 'true');
    rootEl.classList.add('is-open');
  };

  const closePopover = () => {
    if (!isOpen) return;
    isOpen = false;
    popoverEl.hidden = true;
    triggerBtn.setAttribute('aria-expanded', 'false');
    rootEl.classList.remove('is-open');
  };

  triggerBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    if (isOpen) closePopover();
    else openPopover();
  });

  popoverEl.addEventListener('click', (e) => {
    e.stopPropagation();
  });

  const onDocClick = (e) => {
    if (!isOpen) return;
    if (!rootEl.contains(e.target) && !popoverEl.contains(e.target)) {
      closePopover();
    }
  };

  const onDocKeyDown = (e) => {
    if (isOpen && e.key === 'Escape') {
      closePopover();
      triggerBtn.focus();
    }
  };

  const onReposition = () => {
    if (!isOpen) return;
    if (!triggerBtn.isConnected) {
      closePopover();
      return;
    }
    positionPopover();
  };

  document.addEventListener('click', onDocClick);
  document.addEventListener('keydown', onDocKeyDown);
  window.addEventListener('resize', onReposition, { passive: true });
  window.addEventListener('scroll', onReposition, { passive: true, capture: true });

  activeOutsideHandlers.set(id, () => {
    document.removeEventListener('click', onDocClick);
    document.removeEventListener('keydown', onDocKeyDown);
    window.removeEventListener('resize', onReposition);
    window.removeEventListener('scroll', onReposition, { capture: true });
    popoverEl.remove();
  });
}

