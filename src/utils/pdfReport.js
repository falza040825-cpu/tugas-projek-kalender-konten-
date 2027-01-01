/**
 * Generator Laporan PDF Resmi (Eksekutif / Siap Kirim ke Pimpinan)
 * Yayasan Motivator Qur'an (YMQ) Ciampea — A4 Portrait
 * Tema: Navy Gelap (#131B2E) + Aksen Emas/Amber (#E6B85C)
 */

import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

const NAVY = [19, 27, 46];         // #131B2E
const NAVY_SOFT = [30, 41, 68];
const GOLD = [230, 184, 92];       // #E6B85C
const TEXT_DARK = [26, 32, 44];
const TEXT_MUTED = [100, 116, 139];
const ZEBRA = [248, 250, 252];
const BORDER_LIGHT = [226, 232, 240];
const GREEN = [16, 135, 86];
const AMBER = [180, 115, 10];
const RED = [197, 48, 48];

function formatPrintDateWib(dateObj = new Date()) {
  const datePart = dateObj.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  const timePart = dateObj.toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  return `${datePart}, ${timePart} WIB`;
}

function resolveCellHighlight(text) {
  const str = String(text ?? '').trim();
  const pctMatch = str.match(/^(\d+(?:\.\d+)?)%$/);
  if (pctMatch) {
    const val = Number(pctMatch[1]);
    if (val >= 85) return { textColor: GREEN, fontStyle: 'bold' };
    if (val >= 60) return { textColor: AMBER, fontStyle: 'bold' };
    return { textColor: RED, fontStyle: 'bold' };
  }
  const low = str.toLowerCase();
  if (low.includes('tepat waktu') || low.includes('dipublikasikan') || low.includes('siap tayang') || low === 'selesai') {
    return { textColor: GREEN, fontStyle: 'bold' };
  }
  if (low.includes('terlambat') || low.includes('revisi')) {
    return { textColor: RED, fontStyle: 'bold' };
  }
  if (low.includes('menunggu acc') || low.includes('arsip')) {
    return { textColor: AMBER, fontStyle: 'bold' };
  }
  return null;
}

/**
 * Menghasilkan dan mengunduh Laporan PDF Resmi A4 Portrait siap kirim ke pimpinan.
 * Mengembalikan { ok, filename, pageCount } agar dapat diuji di browser maupun Node.
 */
export function exportExecutiveReportPDF({
  title = 'Laporan Kinerja & Produksi Konten',
  subtitle = 'Rekapitulasi Resmi Operasional Tim Kreatif',
  periodLabel = 'Semua Bulan',
  kpis = [],
  sections = [],
  columns = [],
  rows = [],
  filename = 'laporan-ymq.pdf',
  compiledBy = 'Ketua Tim Kreatif — Helza',
  approvedBy = 'Pimpinan Yayasan Motivator Qur\'an',
  autoSave = true,
} = {}) {
  const activeSections = Array.isArray(sections) && sections.length > 0
    ? sections
    : [{ heading: '', columns, rows }];

  const totalRows = activeSections.reduce((s, sec) => s + (Array.isArray(sec.rows) ? sec.rows.length : 0), 0);
  if (totalRows === 0) {
    return { ok: false, error: 'Belum ada data untuk diekspor ke PDF pada periode ini.' };
  }

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const marginX = 14;
  const contentW = pageW - marginX * 2;
  const printDateStr = formatPrintDateWib();

  // ── 1. KOP / HEADER RESMI (Navy #131B2E + Garis Emas #E6B85C) ──
  doc.setFillColor(...NAVY);
  doc.rect(0, 0, pageW, 38, 'F');
  doc.setFillColor(...GOLD);
  doc.rect(0, 38, pageW, 2.2, 'F');

  // Monogram kotak emas
  doc.setFillColor(...GOLD);
  doc.roundedRect(marginX, 8, 14, 14, 2.5, 2.5, 'F');
  doc.setTextColor(...NAVY);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('YMQ', marginX + 7, 16.5, { align: 'center' });

  // Nama Organisasi & Judul Dinamis
  doc.setTextColor(...GOLD);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text('YAYASAN MOTIVATOR QUR\'AN (YMQ) CIAMPEA', marginX + 18, 12.5);

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.text(String(title), marginX + 18, 20);

  doc.setTextColor(210, 218, 232);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text(String(subtitle), marginX + 18, 25.5);

  // Meta bar di bagian bawah kop (Periode & Tanggal Cetak)
  doc.setFillColor(...NAVY_SOFT);
  doc.roundedRect(marginX, 29, contentW, 6.5, 1.5, 1.5, 'F');
  doc.setTextColor(...GOLD);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.text(`Periode Laporan: ${periodLabel}`, marginX + 3, 33.4);
  doc.setTextColor(226, 232, 240);
  doc.setFont('helvetica', 'normal');
  doc.text(`Tanggal Cetak: ${printDateStr}`, pageW - marginX - 3, 33.4, { align: 'right' });

  let cursorY = 46;

  // ── 2. RINGKASAN EKSEKUTIF (KPI CARDS) ──
  const validKpis = Array.isArray(kpis) ? kpis.filter(Boolean).slice(0, 5) : [];
  if (validKpis.length > 0) {
    doc.setTextColor(...NAVY);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.text('RINGKASAN EKSEKUTIF', marginX, cursorY);
    cursorY += 3;

    const gap = 3;
    const cardW = (contentW - gap * (validKpis.length - 1)) / validKpis.length;
    const cardH = 18;

    validKpis.forEach((kpi, idx) => {
      const cx = marginX + idx * (cardW + gap);
      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(...BORDER_LIGHT);
      doc.setLineWidth(0.35);
      doc.roundedRect(cx, cursorY, cardW, cardH, 2, 2, 'FD');

      // Aksen garis atas emas/navy
      doc.setFillColor(...(idx === validKpis.length - 1 ? GOLD : NAVY));
      doc.rect(cx, cursorY, cardW, 1.4, 'F');

      doc.setTextColor(...TEXT_MUTED);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.2);
      doc.text(String(kpi.label || ''), cx + cardW / 2, cursorY + 6.5, { align: 'center', maxWidth: cardW - 3 });

      doc.setTextColor(...NAVY);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12.5);
      doc.text(String(kpi.value ?? '0'), cx + cardW / 2, cursorY + 14, { align: 'center' });
    });

    cursorY += cardH + 8;
  }

  // ── 3. TABEL DATA RESMI (Zebra Striping, Header Navy, Indikator Warna) ──
  activeSections.forEach((sec, secIdx) => {
    const secRows = Array.isArray(sec.rows) ? sec.rows : [];
    const secCols = Array.isArray(sec.columns) ? sec.columns : [];
    if (secCols.length === 0) return;

    if (sec.heading) {
      if (cursorY > pageH - 42) {
        doc.addPage();
        cursorY = 20;
      }
      doc.setTextColor(...NAVY);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10.5);
      doc.text(`${secIdx + 1}. ${sec.heading}`, marginX, cursorY);
      cursorY += 3;
    }

    const colStyles = {};
    secCols.forEach((colName, ci) => {
      const low = String(colName || '').toLowerCase();
      if (ci > 0 && (low.includes('jumlah') || low.includes('total') || low.includes('selesai') || low.includes('tepat') || low.includes('terlambat') || low.includes('ketepatan') || low.includes('rate') || low.includes('direncanakan') || low.includes('tingkat'))) {
        colStyles[ci] = { halign: 'center' };
      }
    });

    autoTable(doc, {
      startY: cursorY,
      margin: { left: marginX, right: marginX, bottom: 24 },
      head: [secCols],
      body: secRows.length > 0 ? secRows.map(r => r.map(v => String(v ?? '-'))) : [['Belum ada data pada periode ini.']],
      theme: 'grid',
      styles: {
        font: 'helvetica',
        fontSize: 8.5,
        cellPadding: { top: 2.8, right: 3, bottom: 2.8, left: 3 },
        textColor: TEXT_DARK,
        lineColor: BORDER_LIGHT,
        lineWidth: 0.25,
        valign: 'middle',
      },
      headStyles: {
        fillColor: NAVY,
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        fontSize: 8.5,
        halign: 'left',
      },
      alternateRowStyles: {
        fillColor: ZEBRA,
      },
      columnStyles: colStyles,
      didParseCell: (hookData) => {
        if (hookData.section === 'body') {
          const hl = resolveCellHighlight(hookData.cell.raw);
          if (hl) {
            hookData.cell.styles.textColor = hl.textColor;
            hookData.cell.styles.fontStyle = hl.fontStyle;
          }
        }
      },
    });

    cursorY = (doc.lastAutoTable?.finalY || cursorY + 20) + 9;
  });

  // ── 4. BLOK TANDA TANGAN RESMI ──
  const sigBlockH = 38;
  if (cursorY + sigBlockH > pageH - 18) {
    doc.addPage();
    cursorY = 24;
  }

  doc.setDrawColor(...GOLD);
  doc.setLineWidth(0.5);
  doc.line(marginX, cursorY, pageW - marginX, cursorY);
  cursorY += 7;

  const leftColX = marginX + contentW * 0.22;
  const rightColX = marginX + contentW * 0.78;

  doc.setTextColor(...TEXT_MUTED);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text('Disusun oleh,', leftColX, cursorY, { align: 'center' });
  doc.text('Mengetahui,', rightColX, cursorY, { align: 'center' });

  const lineY = cursorY + 21;
  doc.setDrawColor(...NAVY);
  doc.setLineWidth(0.35);
  doc.line(leftColX - 30, lineY, leftColX + 30, lineY);
  doc.line(rightColX - 34, lineY, rightColX + 34, lineY);

  doc.setTextColor(...NAVY);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text(String(compiledBy), leftColX, lineY + 4.5, { align: 'center' });
  doc.text(String(approvedBy), rightColX, lineY + 4.5, { align: 'center' });

  // ── 5. FOOTER NOMOR HALAMAN DI SETIAP HALAMAN ──
  const pageCount = doc.getNumberOfPages();
  for (let p = 1; p <= pageCount; p++) {
    doc.setPage(p);
    doc.setDrawColor(...BORDER_LIGHT);
    doc.setLineWidth(0.3);
    doc.line(marginX, pageH - 14, pageW - marginX, pageH - 14);

    doc.setTextColor(...TEXT_MUTED);
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(7.5);
    doc.text('Dicetak otomatis dari Sistem Kalender Konten MQ — Yayasan Motivator Qur\'an Ciampea', marginX, pageH - 9.5);

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...NAVY);
    doc.text(`Halaman ${p} dari ${pageCount}`, pageW - marginX, pageH - 9.5, { align: 'right' });
  }

  const finalFilename = filename.endsWith('.pdf') ? filename : `${filename}.pdf`;
  if (autoSave && typeof window !== 'undefined') {
    doc.save(finalFilename);
  }

  return {
    ok: true,
    filename: finalFilename,
    pageCount,
    totalRows,
  };
}

