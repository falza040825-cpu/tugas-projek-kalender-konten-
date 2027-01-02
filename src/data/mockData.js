/**
 * Dummy Data Terpusat, Simulasi Auth RBAC & State Lokal (localStorage)
 * Yayasan Motivator Qur'an Content Operations
 * Sesuai SOT (PRD.md v0.3, UI_GUIDELINE.md, IMPLEMENTATION_PLAN.md Fase 5)
 * Catatan: Simulasi front-end murni (state/localStorage); bukan autentikasi/penyimpanan server nyata.
 */

import { formatShortDateId, formatScheduleTileDate } from '../utils/helpers.js';
import { approveMediaForContent } from '../utils/mediaDb.js';

export const ROLES = {
  KETUA_TIM: 'Ketua Tim',
  COPYWRITER: 'Copywriter',
  TALENT: 'Talent',
  EDITOR: 'Editor',
  DESAIN_GRAFIS: 'Desain Grafis',
};

export const availableRoles = [
  ROLES.KETUA_TIM,
  ROLES.COPYWRITER,
  ROLES.TALENT,
  ROLES.EDITOR,
  ROLES.DESAIN_GRAFIS,
];

export const INVITABLE_ROLES = [
  ROLES.COPYWRITER,
  ROLES.TALENT,
  ROLES.EDITOR,
  ROLES.DESAIN_GRAFIS,
];

export const TEAM_ROLE_DEFS = [
  {
    key: 'copywriter',
    role: ROLES.COPYWRITER,
    label: 'Copywriter',
    color: '#EF4444',
    colorName: 'Merah',
    statusLabel: 'Proses Copywriter',
    deliverableLabel: 'Script / Caption',
  },
  {
    key: 'talent',
    role: ROLES.TALENT,
    label: 'Talent',
    color: '#F59E0B',
    colorName: 'Kuning',
    statusLabel: 'Proses Talent',
    deliverableLabel: 'Video Mentah (Raw)',
  },
  {
    key: 'editor',
    role: ROLES.EDITOR,
    label: 'Editor',
    color: '#10B981',
    colorName: 'Hijau',
    statusLabel: 'Proses Editor',
    deliverableLabel: 'Video Hasil Edit',
  },
  {
    key: 'desainGrafis',
    role: ROLES.DESAIN_GRAFIS,
    label: 'Desain Grafis',
    color: '#3B82F6',
    colorName: 'Biru',
    statusLabel: 'Proses Desain Grafis',
    deliverableLabel: 'Hasil Desain Feed',
  },
];

export const MEMBER_STATUSES = {
  PENDING: 'Menunggu Aktivasi',
  ACTIVE: 'Aktif',
  INACTIVE: 'Tidak aktif',
};

export const ROLE_META = {
  [ROLES.KETUA_TIM]: {
    label: 'Ketua Tim (Super Admin)',
    shortLabel: 'Ketua Tim',
    summary: 'Akses penuh kalender, buat ide, assign tim, ACC jadwal, approval akhir, anggota & laporan.',
    pillClass: 'role-admin',
  },
  [ROLES.COPYWRITER]: {
    label: 'Copywriter',
    shortLabel: 'Copywriter',
    summary: 'Produksi script & caption, kirim tugas ke tahap berikutnya atau ajukan ide ke Ketua Tim.',
    pillClass: 'role-creative',
  },
  [ROLES.TALENT]: {
    label: 'Talent',
    shortLabel: 'Talent',
    summary: 'Pengambilan video mentah (shooting/voice-over) sesuai naskah & arahan konten.',
    pillClass: 'role-talent',
  },
  [ROLES.EDITOR]: {
    label: 'Editor',
    shortLabel: 'Editor',
    summary: 'Proses item "Siap Edit" (video mentah + naskah), tempel output & kirim "Menunggu Review".',
    pillClass: 'role-reviewer',
  },
  [ROLES.DESAIN_GRAFIS]: {
    label: 'Desain Grafis',
    shortLabel: 'Desain Grafis',
    summary: 'Produksi desain feed, carousel, thumbnail & materi visual sesuai naskah dan brief.',
    pillClass: 'role-design',
  },
};

export const ROLE_PERMISSIONS = {
  [ROLES.KETUA_TIM]: {
    allowedRoutes: [
      'Overview',
      'Kalender konten',
      'Alur produksi',
      'Manajemen tugas',
      'Aset & file',
      'Notifikasi',
      'Diskusi Tim',
      'Laporan',
      'Manajemen Tim',
      'Dokumen SOT',
    ],
    canCreateContent: true,
    canProposeContent: true,
    canAssign: true,
    canApprove: true,
    canManageUsers: true,
    canViewReports: true,
    canEditScript: true,
    canEditOutput: true,
  },
  [ROLES.COPYWRITER]: {
    allowedRoutes: [
      'Overview',
      'Kalender konten',
      'Alur produksi',
      'Manajemen tugas',
      'Aset & file',
      'Notifikasi',
      'Diskusi Tim',
      'Laporan Saya',
      'Dokumen SOT',
    ],
    canCreateContent: false,
    canProposeContent: true,
    canAssign: false,
    canApprove: false,
    canManageUsers: false,
    canViewReports: false,
    canEditScript: true,
    canEditOutput: false,
  },
  [ROLES.TALENT]: {
    allowedRoutes: [
      'Overview',
      'Kalender konten',
      'Alur produksi',
      'Manajemen tugas',
      'Aset & file',
      'Notifikasi',
      'Diskusi Tim',
      'Laporan Saya',
      'Dokumen SOT',
    ],
    canCreateContent: false,
    canProposeContent: true,
    canAssign: false,
    canApprove: false,
    canManageUsers: false,
    canViewReports: false,
    canEditScript: false,
    canEditOutput: false,
  },
  [ROLES.EDITOR]: {
    allowedRoutes: [
      'Overview',
      'Kalender konten',
      'Alur produksi',
      'Manajemen tugas',
      'Aset & file',
      'Notifikasi',
      'Diskusi Tim',
      'Laporan Saya',
      'Dokumen SOT',
    ],
    canCreateContent: false,
    canProposeContent: true,
    canAssign: false,
    canApprove: false,
    canManageUsers: false,
    canViewReports: false,
    canEditScript: false,
    canEditOutput: true,
  },
  [ROLES.DESAIN_GRAFIS]: {
    allowedRoutes: [
      'Overview',
      'Kalender konten',
      'Alur produksi',
      'Manajemen tugas',
      'Aset & file',
      'Notifikasi',
      'Diskusi Tim',
      'Laporan Saya',
      'Dokumen SOT',
    ],
    canCreateContent: false,
    canProposeContent: true,
    canAssign: false,
    canApprove: false,
    canManageUsers: false,
    canViewReports: false,
    canEditScript: false,
    canEditOutput: true,
  },
};

export function getRolePermissions(role) {
  return ROLE_PERMISSIONS[role] || ROLE_PERMISSIONS[ROLES.COPYWRITER];
}

export function canAccessRoute(role, route) {
  const perms = getRolePermissions(role);
  return perms.allowedRoutes.includes(route);
}

// ─────────────────────────────────────────────────────────────────────────────
// Status & Stage Canonicals (Terhubung lintas Kalender, Pipeline & Tugas)
// ─────────────────────────────────────────────────────────────────────────────

export const WORKFLOW_STATUSES = [
  'Menunggu ACC Ketua',
  'Ide',
  'Perlu Naskah',
  'Proses Copywriter',
  'Revisi Naskah',
  'Proses Talent',
  'Siap Edit',
  'Proses Editor',
  'Proses Desain Grafis',
  'Menunggu Review',
  'Siap Tayang',
  'Dipublikasikan',
];

export const STATUS_TO_META = {
  'Menunggu ACC Ketua':   { stage: 'ide',       statusClass: 'st-pending' },
  'Ide':                  { stage: 'ide',       statusClass: 'st-idea' },
  'Perlu Naskah':         { stage: 'naskah',    statusClass: 'st-script' },
  'Proses Copywriter':    { stage: 'naskah',    statusClass: 'st-script' },
  'Revisi Naskah':        { stage: 'revisi',    statusClass: 'st-revision' },
  'Proses Talent':        { stage: 'naskah',    statusClass: 'st-script' },
  'Siap Edit':            { stage: 'siap-edit', statusClass: 'st-ready-edit' },
  'Proses Editor':        { stage: 'siap-edit', statusClass: 'st-ready-edit' },
  'Proses Desain Grafis': { stage: 'siap-edit', statusClass: 'st-ready-edit' },
  'Menunggu Review':      { stage: 'review',    statusClass: 'st-wait-review' },
  'Siap Tayang':          { stage: 'siap',      statusClass: 'st-ready' },
  'Dipublikasikan':       { stage: 'published', statusClass: 'st-published' },
};

export const STAGE_TO_STATUS = {
  'ide':       'Ide',
  'naskah':    'Perlu Naskah',
  'revisi':    'Revisi Naskah',
  'siap-edit': 'Siap Edit',
  'review':    'Menunggu Review',
  'siap':      'Siap Tayang',
  'published': 'Dipublikasikan',
};

export const pipelineStages = [
  { id: 'ide',       label: 'Ide / Perencanaan', icon: '💡' },
  { id: 'naskah',    label: 'Perlu Naskah',      icon: '✍️' },
  { id: 'siap-edit', label: 'Siap Edit',         icon: '🎬' },
  { id: 'review',    label: 'Menunggu Review',   icon: '👁' },
  { id: 'revisi',    label: 'Revisi Naskah',     icon: '🔄' },
  { id: 'siap',      label: 'Siap Tayang',       icon: '🚀' },
  { id: 'published', label: 'Dipublikasikan',    icon: '📡' },
];

export const KETUA_PIPELINE_STAGES = [
  { id: 'ide',          label: 'Ide / Perencanaan',        icon: '💡', batchable: false },
  { id: 'copywriter',   label: 'Proses Copywriter',        icon: '✍️', batchable: true, roleKey: 'copywriter' },
  { id: 'talent',       label: 'Proses Talent',            icon: '🎥', batchable: true, roleKey: 'talent' },
  { id: 'editor',       label: 'Proses Editor',            icon: '🎬', batchable: true, roleKey: 'editor' },
  { id: 'desainGrafis', label: 'Proses Desain Grafis',     icon: '🎨', batchable: true, roleKey: 'desainGrafis' },
  { id: 'review',       label: 'Menunggu Review Akhir',    icon: '👁', batchable: true, roleKey: 'review' },
  { id: 'siap',         label: 'Siap Tayang',              icon: '🚀', batchable: false },
  { id: 'published',    label: 'Publikasi (Sudah Tayang)', icon: '📡', batchable: false },
];

export const MEMBER_PIPELINE_COLUMNS = [
  { id: 'todo',        label: 'Tugas Baru',   icon: '📥' },
  { id: 'waiting_acc', label: 'Menunggu ACC', icon: '⏳' },
  { id: 'revision',    label: 'Revisi',       icon: '🔄' },
  { id: 'done',        label: 'Selesai',      icon: '✅' },
];

export const URGENCY_LEVELS = ['Biasa', 'Sedang', 'Penting'];

export const MEMBER_SIMPLE_STATUSES = [
  'Belum Dikerjakan',
  'Diproses',
  'Menunggu ACC',
  'Selesai',
];

export function getTodayIsoLocal(refDate = new Date()) {
  const d = refDate instanceof Date && !Number.isNaN(refDate.getTime()) ? refDate : new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function getSyncedPipelineStatus(item) {
  if (!item) return 'Belum Dikerjakan';
  const stage = getKetuaStageForItem(item);
  if (stage === 'published') return 'Dipublikasikan';
  if (stage === 'siap') return 'Siap Tayang';
  if (stage === 'review') return 'Menunggu ACC';
  if (stage === 'ide') {
    return item.status === 'Menunggu ACC Ketua' ? 'Menunggu ACC Ketua' : 'Belum Dikerjakan';
  }
  if (stage === 'copywriter') {
    if (item.assignedTeam?.copywriter?.status === 'waiting_acc') return 'Menunggu ACC';
    return item.status === 'Revisi Naskah' || item.assignedTeam?.copywriter?.status === 'revision'
      ? 'Revisi Naskah'
      : 'Proses Copywriter';
  }
  if (stage === 'talent') {
    return item.assignedTeam?.talent?.status === 'waiting_acc' ? 'Menunggu ACC' : 'Proses Talent';
  }
  if (stage === 'editor') {
    if (item.assignedTeam?.editor?.status === 'waiting_acc') return 'Menunggu ACC';
    return item.status === 'Siap Edit' ? 'Siap Edit' : 'Proses Editor';
  }
  if (stage === 'desainGrafis') {
    return item.assignedTeam?.desainGrafis?.status === 'waiting_acc' ? 'Menunggu ACC' : 'Proses Desain Grafis';
  }
  return item.status || 'Belum Dikerjakan';
}

export function getMemberSimpleStatus(item, role) {
  const roleKey = getRoleKeyForRole(role);
  if (!roleKey) {
    const label = getSyncedPipelineStatus(item);
    return { label, cssClass: item?.statusClass || 'st-idea' };
  }
  const slot = item?.assignedTeam?.[roleKey];
  const st = item?.status || '';

  if (slot?.done || slot?.status === 'done' || ['Siap Tayang', 'Dipublikasikan'].includes(st)) {
    return { label: 'Selesai', cssClass: 'st-personal-done' };
  }
  if (slot?.status === 'waiting_acc' || (st === 'Menunggu Review' && (roleKey === 'editor' || roleKey === 'desainGrafis'))) {
    return { label: 'Menunggu ACC', cssClass: 'st-wait-review' };
  }
  if (st === 'Menunggu Review' && (roleKey === 'copywriter' || roleKey === 'talent')) {
    return { label: 'Selesai', cssClass: 'st-personal-done' };
  }
  if (slot?.status === 'revision' || slot?.status === 'todo') {
    return { label: 'Diproses', cssClass: 'st-personal-progress' };
  }
  if (st === 'Menunggu ACC Ketua' || st === 'Ide' || slot?.status === 'locked') {
    return { label: 'Belum Dikerjakan', cssClass: 'st-personal-todo' };
  }
  if (roleKey === 'copywriter' && ['Perlu Naskah', 'Proses Copywriter', 'Revisi Naskah'].includes(st)) {
    return { label: 'Diproses', cssClass: 'st-personal-progress' };
  }
  if (roleKey === 'talent' && st === 'Proses Talent') {
    return { label: 'Diproses', cssClass: 'st-personal-progress' };
  }
  if (roleKey === 'editor' && ['Siap Edit', 'Proses Editor'].includes(st)) {
    return { label: 'Diproses', cssClass: 'st-personal-progress' };
  }
  if (roleKey === 'desainGrafis' && st === 'Proses Desain Grafis') {
    return { label: 'Diproses', cssClass: 'st-personal-progress' };
  }
  return { label: 'Belum Dikerjakan', cssClass: 'st-personal-todo' };
}

export function getKetuaProgressSummary(items = contentItems) {
  const list = Array.isArray(items) ? items : [];
  let belumDikerjakan = 0;
  let menungguAcc = 0;
  let selesai = 0;
  const prosesPerTim = {
    copywriter: 0,
    talent: 0,
    editor: 0,
    desainGrafis: 0,
    total: 0,
  };

  list.forEach(item => {
    const stage = getKetuaStageForItem(item);
    const hasPendingAcc = Boolean(item.pendingChairmanReviewRole) || stage === 'review' || item.status === 'Menunggu ACC Ketua';

    if (stage === 'siap' || stage === 'published') {
      selesai += 1;
    } else if (stage === 'review') {
      menungguAcc += 1;
    } else if (stage === 'ide') {
      belumDikerjakan += 1;
      if (item.status === 'Menunggu ACC Ketua') menungguAcc += 1;
    } else if (['copywriter', 'talent', 'editor', 'desainGrafis'].includes(stage)) {
      prosesPerTim[stage] += 1;
      prosesPerTim.total += 1;
      if (hasPendingAcc) menungguAcc += 1;
    }
  });

  return {
    total: list.length,
    belumDikerjakan,
    prosesPerTim,
    menungguAcc,
    selesai,
  };
}

export function computeMemberPerformance(userObj, items = contentItems, monthKey = '') {
  const list = Array.isArray(items) ? items : [];
  const filtered = monthKey
    ? list.filter(i => String(i.pubDate || i.deadline || '').startsWith(monthKey))
    : list;

  const uName = String(userObj?.name || '').trim();
  const uNameLower = uName.toLowerCase();
  const uRole = String(userObj?.role || '').trim();
  const roleKey = getRoleKeyForRole(uRole);

  const personalItems = [];
  let totalDone = 0;
  let ontimeCount = 0;
  let lateCount = 0;

  filtered.forEach(item => {
    const stage = getKetuaStageForItem(item);
    const isCompletedGlobal = stage === 'siap' || stage === 'published';

    let isAssigned = false;
    let isDoneForMe = false;

    if (uRole === ROLES.KETUA_TIM) {
      const isOwner = String(item.owner || '').trim().toLowerCase() === uNameLower;
      const isTalentSlot = item.assignedTeam?.talent?.enabled &&
        String(item.assignedTeam?.talent?.assignee || '').trim().toLowerCase() === uNameLower;
      if (isOwner || isTalentSlot) {
        isAssigned = true;
        isDoneForMe = isCompletedGlobal;
      }
    } else {
      const matchedSlots = TEAM_ROLE_DEFS.filter(d => {
        const sl = item.assignedTeam?.[d.key];
        return sl?.enabled && String(sl.assignee || '').trim().toLowerCase() === uNameLower;
      });
      const legacyMatch =
        (roleKey === 'copywriter' && String(item.assigneeCopywriter || '').trim().toLowerCase() === uNameLower) ||
        (roleKey === 'editor' && String(item.assigneeEditor || '').trim().toLowerCase() === uNameLower);

      if (matchedSlots.length > 0) {
        isAssigned = true;
        isDoneForMe = matchedSlots.every(d => Boolean(item.assignedTeam?.[d.key]?.done)) || isCompletedGlobal;
      } else if (legacyMatch) {
        isAssigned = true;
        isDoneForMe = isCompletedGlobal;
      }
    }

    if (!isAssigned) return;

    let evalStatus = 'Dalam Proses';
    if (isDoneForMe) {
      totalDone += 1;
      if (item.isOverdue) {
        lateCount += 1;
        evalStatus = 'Terlambat';
      } else {
        ontimeCount += 1;
        evalStatus = 'Tepat Waktu';
      }
    } else if (item.isOverdue) {
      lateCount += 1;
      evalStatus = 'Terlambat';
    }

    personalItems.push({
      id: item.id,
      title: item.title,
      platform: item.platform,
      category: item.category,
      pubDate: item.pubDate || item.deadline || '-',
      workflowStatus: getSyncedPipelineStatus(item),
      evalStatus,
    });
  });

  const evaluatedTotal = ontimeCount + lateCount;
  const hasEvaluatedData = totalDone > 0 || lateCount > 0;
  const ontimePct = evaluatedTotal > 0 ? Math.round((ontimeCount / evaluatedTotal) * 100) : 0;
  const latePct = evaluatedTotal > 0 ? Math.round((lateCount / evaluatedTotal) * 100) : 0;
  const ontimeRate = ontimePct;
  const rateTone = !hasEvaluatedData ? 'muted' : (ontimeRate >= 85 ? 'green' : ontimeRate >= 60 ? 'amber' : 'red');

  return {
    user: userObj,
    totalAssigned: personalItems.length,
    totalDone,
    ontimeCount,
    ontimePct,
    lateCount,
    latePct,
    ontimeRate,
    hasEvaluatedData,
    rateTone,
    items: personalItems,
  };
}

/**
 * Arsip otomatis tahap Publikasi: konten yang sudah Dipublikasikan dan berusia > 30 hari
 * otomatis diarsipkan dari papan aktif Alur Produksi ke Laporan Bulanan Konten.
 */
export function isPublishedArchived(item, refDate = new Date()) {
  if (!item) return false;
  if (getKetuaStageForItem(item) !== 'published') return false;
  const rawDate = String(item.rawPubDate || item.pubDate || item.deadline || '').trim();
  const match = rawDate.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return false;
  const pubDt = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  const ref = refDate instanceof Date && !Number.isNaN(refDate.getTime()) ? refDate : new Date();
  const refDay = new Date(ref.getFullYear(), ref.getMonth(), ref.getDate());
  const diffDays = (refDay.getTime() - pubDt.getTime()) / (1000 * 60 * 60 * 24);
  return diffDays > 30;
}

export function isCopywriterQueueItem(item) {
  return ['Ide', 'Perlu Naskah', 'Proses Copywriter', 'Revisi Naskah'].includes(item.status);
}

export function isTalentQueueItem(item) {
  return item.status === 'Proses Talent' || Boolean(item.assignedTeam?.talent?.enabled && !item.assignedTeam?.talent?.done && item.status !== 'Menunggu ACC Ketua' && item.status !== 'Dipublikasikan');
}

export function isEditorQueueItem(item) {
  return ['Siap Edit', 'Proses Editor'].includes(item.status);
}

export function isDesignQueueItem(item) {
  return item.status === 'Proses Desain Grafis' || Boolean(item.assignedTeam?.desainGrafis?.enabled && !item.assignedTeam?.desainGrafis?.done && item.status !== 'Menunggu ACC Ketua' && item.status !== 'Dipublikasikan');
}

export function isKetuaReviewItem(item) {
  return ['Menunggu Review', 'Menunggu ACC Ketua'].includes(item.status);
}

// ─────────────────────────────────────────────────────────────────────────────
// Akun Demo Terdaftar & Data Tim (Simulasi)
// ─────────────────────────────────────────────────────────────────────────────

const INITIAL_USERS = [
  {
    id: 'u-01',
    name: 'Helza',
    initials: 'HZ',
    email: 'ketua@tim.com',
    demoPassword: 'ketua123',
    role: ROLES.KETUA_TIM,
    status: 'Aktif',
    joined: 'Jan 2025',
    avatarClass: 'av-sand',
    isPrimaryDemo: true,
  },
  {
    id: 'u-02',
    name: 'Nadia Putri',
    initials: 'NP',
    email: 'copywriter@tim.com',
    demoPassword: 'copy123',
    role: ROLES.COPYWRITER,
    status: 'Aktif',
    joined: 'Feb 2025',
    avatarClass: 'av-sage',
    isPrimaryDemo: true,
  },
  {
    id: 'u-06',
    name: 'Dendi',
    initials: 'DN',
    email: 'dendi@ymq.demo',
    demoPassword: 'demo123',
    role: ROLES.COPYWRITER,
    status: 'Aktif',
    joined: 'Mar 2025',
    avatarClass: 'av-sage',
    isPrimaryDemo: false,
  },
  {
    id: 'u-07',
    name: 'Didin',
    initials: 'DD',
    email: 'talent@tim.com',
    demoPassword: 'talent123',
    role: ROLES.TALENT,
    status: 'Aktif',
    joined: 'Mar 2025',
    avatarClass: 'av-sand',
    isPrimaryDemo: true,
  },
  {
    id: 'u-03',
    name: 'Raka Pratama',
    initials: 'RP',
    email: 'editor@tim.com',
    demoPassword: 'editor123',
    role: ROLES.EDITOR,
    status: 'Aktif',
    joined: 'Feb 2025',
    avatarClass: 'av-lav',
    isPrimaryDemo: true,
  },
  {
    id: 'u-04',
    name: 'Dimas Akbar',
    initials: 'DA',
    email: 'desain@tim.com',
    demoPassword: 'desain123',
    role: ROLES.DESAIN_GRAFIS,
    status: 'Aktif',
    joined: 'Apr 2025',
    avatarClass: 'av-taupe',
    isPrimaryDemo: true,
  },
  {
    id: 'u-05',
    name: 'Siti Rahayu',
    initials: 'SR',
    email: 'siti@ymq.demo',
    demoPassword: 'demo123',
    role: ROLES.EDITOR,
    status: 'Aktif',
    joined: 'Jun 2025',
    avatarClass: 'av-lav',
    isPrimaryDemo: false,
  },
];

export const demoCredentialsGuide = [
  { email: 'ketua@tim.com',      password: 'ketua123',  role: ROLES.KETUA_TIM,  name: 'Helza',        badge: 'Super Admin' },
  { email: 'copywriter@tim.com', password: 'copy123',   role: ROLES.COPYWRITER, name: 'Nadia Putri',  badge: 'Teks & Naskah' },
  { email: 'editor@tim.com',     password: 'editor123', role: ROLES.EDITOR,     name: 'Raka Pratama', badge: 'Visual & Video' },
];

export const rolesMatrix = [
  { role: ROLES.KETUA_TIM,     dashboard: true, kalender: true, pipeline: true, tugas: true, aset: true, notifikasi: true, laporan: true,  tim: true  },
  { role: ROLES.COPYWRITER,    dashboard: true, kalender: true, pipeline: true, tugas: true, aset: true, notifikasi: true, laporan: false, tim: false },
  { role: ROLES.TALENT,        dashboard: true, kalender: true, pipeline: true, tugas: true, aset: true, notifikasi: true, laporan: false, tim: false },
  { role: ROLES.EDITOR,        dashboard: true, kalender: true, pipeline: true, tugas: true, aset: true, notifikasi: true, laporan: false, tim: false },
  { role: ROLES.DESAIN_GRAFIS, dashboard: true, kalender: true, pipeline: true, tugas: true, aset: true, notifikasi: true, laporan: false, tim: false },
];

// ─────────────────────────────────────────────────────────────────────────────
// Konten Operasional Terpadu (Linked across Dashboard, Kalender, Pipeline, Tugas)
// ─────────────────────────────────────────────────────────────────────────────

const INITIAL_CONTENT_ITEMS = [
  {
    id: 'cnt-01',
    title: 'Flash sale kelas tahsin batch baru',
    platform: 'TikTok',
    category: 'Promosi',
    status: 'Ide',
    prodDate: '2026-10-16',
    pubDate: '2026-10-20',
    deadline: '2026-10-18',
    priority: 'Tinggi',
    owner: 'Helza',
    assigneeCopywriter: 'Nadia Putri',
    assigneeEditor: 'Raka Pratama',
    script: '',
    caption: '',
    rawFootageUrl: 'https://drive.google.com/drive/folders/demo-ymq-flashsale-tahsin',
    outputUrl: '',
    notes: 'Buat hook 3 detik pertama yang menarik untuk calon santri baru.',
    isOverdue: false,
  },
  {
    id: 'cnt-02',
    title: 'Update kurikulum 2027 Yayasan Motivator Qur\'an',
    platform: 'Instagram',
    category: 'Informasi',
    status: 'Perlu Naskah',
    prodDate: '2026-10-15',
    pubDate: '2026-10-22',
    deadline: '2026-10-17',
    priority: 'Tinggi',
    owner: 'Helza',
    assigneeCopywriter: 'Nadia Putri',
    assigneeEditor: 'Raka Pratama',
    script: 'Draft pembuka: Alhamdulillah, Yayasan Motivator Qur\'an resmi meluncurkan penyempurnaan kurikulum 2027.',
    caption: '',
    rawFootageUrl: 'https://drive.google.com/drive/folders/demo-ymq-kurikulum-2027',
    outputUrl: '',
    notes: 'Lengkapi script carousel 6 slide dan caption ajakan daftar.',
    isOverdue: false,
  },
  {
    id: 'cnt-03',
    title: 'Testimoni alumni batch 12',
    platform: 'YouTube',
    category: 'Informasi',
    status: 'Perlu Naskah',
    prodDate: '2026-10-14',
    pubDate: '2026-10-19',
    deadline: '2026-10-16',
    priority: 'Normal',
    owner: 'Helza',
    assigneeCopywriter: 'Nadia Putri',
    assigneeEditor: 'Raka Pratama',
    script: '',
    caption: '',
    rawFootageUrl: 'https://drive.google.com/drive/folders/demo-ymq-testimoni-b12',
    outputUrl: '',
    notes: 'Susun poin kutipan terbaik dari wawancara alumni.',
    isOverdue: false,
  },
  {
    id: 'cnt-04',
    title: 'Cara menjaga istiqomah menghafal',
    platform: 'Instagram',
    category: 'Edukasi',
    status: 'Revisi Naskah',
    prodDate: '2026-10-12',
    pubDate: '2026-10-17',
    deadline: '2026-10-16',
    priority: 'Tinggi',
    owner: 'Helza',
    assigneeCopywriter: 'Nadia Putri',
    assigneeEditor: 'Raka Pratama',
    script: 'Slide 1: Lelah menjaga murojaah? Slide 2: Mulai dari 10 menit konsisten bakda subuh.',
    caption: 'Menjaga hafalan butuh strategi hati dan rutinitas yang realistis. #MotivatorQuran',
    rawFootageUrl: 'https://drive.google.com/drive/folders/demo-ymq-istiqomah-raw',
    outputUrl: '',
    notes: 'Revisi Ketua Tim: Tambahkan kutipan QS. Al-Qamar: 17 pada slide penutup.',
    isOverdue: true,
  },
  {
    id: 'cnt-05',
    title: 'Kuis interaktif tajwid praktis',
    platform: 'Instagram',
    category: 'Edukasi',
    status: 'Siap Edit',
    prodDate: '2026-10-14',
    pubDate: '2026-10-19',
    deadline: '2026-10-17',
    priority: 'Normal',
    owner: 'Helza',
    assigneeCopywriter: 'Nadia Putri',
    assigneeEditor: 'Raka Pratama',
    script: '[00:00-00:05] Host: Bisa tebak hukum bacaan ikhfa di ayat ini? [00:05-00:25] Tampilkan potongan ayat + hitung mundur 5 detik.',
    caption: 'Uji pemahaman tajwidmu hari ini bersama tim pengajar Yayasan Motivator Qur\'an! Tulis jawabanmu di komentar.',
    rawFootageUrl: 'https://drive.google.com/drive/folders/demo-ymq-kuis-tajwid-raw',
    outputUrl: '',
    notes: 'Gunakan overlay teks gold & crimson sesuai template resmi.',
    isOverdue: false,
  },
  {
    id: 'cnt-06',
    title: 'Weekend class teaser bersama santri',
    platform: 'Instagram',
    category: 'Promosi',
    status: 'Siap Edit',
    prodDate: '2026-10-13',
    pubDate: '2026-10-18',
    deadline: '2026-10-16',
    priority: 'Tinggi',
    owner: 'Helza',
    assigneeCopywriter: 'Nadia Putri',
    assigneeEditor: 'Raka Pratama',
    script: 'Opening: B-roll kelas tahsin pagi. VO: Akhir pekan lebih tenang dan bermakna dengan bimbingan tahsin bersanad.',
    caption: 'Akhir pekan penuh berkah! Yuk gabung Weekend Class Yayasan Motivator Qur\'an bulan ini. Klik tautan di bio.',
    rawFootageUrl: 'https://drive.google.com/drive/folders/demo-ymq-weekend-teaser-raw',
    outputUrl: '',
    notes: 'Sertakan musik latar akustik lembut tanpa vokal.',
    isOverdue: true,
  },
  {
    id: 'cnt-07',
    title: 'Program unggulan bimbingan Qur\'an',
    platform: 'TikTok',
    category: 'Informasi',
    status: 'Siap Edit',
    prodDate: '2026-10-11',
    pubDate: '2026-10-16',
    deadline: '2026-10-16',
    priority: 'Tinggi',
    owner: 'Helza',
    assigneeCopywriter: 'Dimas Akbar',
    assigneeEditor: 'Raka Pratama',
    script: 'Scene 1: 3 program unggulan Yayasan Motivator Qur\'an. Scene 2: Jadwal fleksibel online & offline.',
    caption: 'Kenali program bimbingan Al-Qur\'an untuk anak, remaja, hingga dewasa di Yayasan Motivator Qur\'an.',
    rawFootageUrl: 'https://drive.google.com/drive/folders/demo-ymq-program-unggulan-raw',
    outputUrl: '',
    notes: 'Prioritas tayang pekan ini — segera tempel link final.',
    isOverdue: false,
  },
  {
    id: 'cnt-08',
    title: 'Behind the scene persiapan kajian akbar',
    platform: 'YouTube',
    category: 'Hiburan',
    status: 'Menunggu Review',
    prodDate: '2026-10-10',
    pubDate: '2026-10-21',
    deadline: '2026-10-16',
    priority: 'Normal',
    owner: 'Helza',
    assigneeCopywriter: 'Nadia Putri',
    assigneeEditor: 'Raka Pratama',
    script: 'Vlog persiapan tim acara, soundcheck ustadz, dan ramah tamah panitia kajian bulanan.',
    caption: 'Intip keseruan balik layar persiapan Kajian Akbar Yayasan Motivator Qur\'an bersama tim kreatif!',
    rawFootageUrl: 'https://drive.google.com/drive/folders/demo-ymq-bts-kajian-raw',
    outputUrl: 'https://drive.google.com/file/d/demo-ymq-bts-kajian-final-v1/view',
    notes: 'Menunggu persetujuan akhir Ketua Tim sebelum dijadwalkan tayang.',
    isOverdue: false,
  },
  {
    id: 'cnt-09',
    title: 'Refleksi pagi tadabbur Al-Mulk',
    platform: 'TikTok',
    category: 'Edukasi',
    status: 'Menunggu Review',
    prodDate: '2026-10-10',
    pubDate: '2026-10-17',
    deadline: '2026-10-16',
    priority: 'Tinggi',
    owner: 'Helza',
    assigneeCopywriter: 'Nadia Putri',
    assigneeEditor: 'Siti Rahayu',
    script: 'Tadabbur QS. Al-Mulk ayat 1-2: pengingat keikhlasan amal setiap pagi.',
    caption: 'Awali pagi dengan tadabbur dan murojaah ringan. Semoga Allah berkahi langkah kita hari ini.',
    rawFootageUrl: 'https://drive.google.com/drive/folders/demo-ymq-almulk-raw',
    outputUrl: 'https://drive.google.com/file/d/demo-ymq-almulk-final-v2/view',
    notes: 'Audio & subtitle sudah disesuaikan oleh Editor.',
    isOverdue: false,
  },
  {
    id: 'cnt-10',
    title: 'Tips menghafal efektif bagi pekerja',
    platform: 'Instagram',
    category: 'Edukasi',
    status: 'Siap Tayang',
    prodDate: '2026-10-08',
    pubDate: '2026-10-10',
    deadline: '2026-10-10',
    priority: 'Normal',
    owner: 'Helza',
    assigneeCopywriter: 'Nadia Putri',
    assigneeEditor: 'Raka Pratama',
    script: 'Gunakan metode 15 menit sebelum berangkat kerja dengan target 3 ayat per hari.',
    caption: 'Sibuk bekerja bukan penghalang dekat dengan Al-Qur\'an. Simpan tips ini untuk jadwal harianmu!',
    rawFootageUrl: 'https://drive.google.com/drive/folders/demo-ymq-tips-pekerja-raw',
    outputUrl: 'https://drive.google.com/file/d/demo-ymq-tips-pekerja-final/view',
    notes: 'Disetujui Ketua Tim — siap publikasi terjadwal.',
    isOverdue: false,
  },
  {
    id: 'cnt-11',
    title: 'Story challenge sambung ayat',
    platform: 'Instagram',
    category: 'Hiburan',
    status: 'Siap Tayang',
    prodDate: '2026-10-13',
    pubDate: '2026-10-18',
    deadline: '2026-10-17',
    priority: 'Normal',
    owner: 'Helza',
    assigneeCopywriter: 'Dimas Akbar',
    assigneeEditor: 'Raka Pratama',
    script: 'Format tanya jawab santai sambung ayat bersama asatidz muda di studio Yayasan Motivator Qur\'an.',
    caption: 'Berapa ayat yang berhasil kamu sambung dengan benar? Share ke teman pengajianmu!',
    rawFootageUrl: 'https://drive.google.com/drive/folders/demo-ymq-sambung-ayat-raw',
    outputUrl: 'https://drive.google.com/file/d/demo-ymq-sambung-ayat-final/view',
    notes: 'Approved.',
    isOverdue: false,
  },
  {
    id: 'cnt-12',
    title: 'Di balik layar tim pengajar',
    platform: 'YouTube',
    category: 'Hiburan',
    status: 'Dipublikasikan',
    prodDate: '2026-10-06',
    pubDate: '2026-10-12',
    deadline: '2026-10-12',
    priority: 'Normal',
    owner: 'Helza',
    assigneeCopywriter: 'Nadia Putri',
    assigneeEditor: 'Raka Pratama',
    script: 'Profil singkat keseharian pengajar tahfidz dan persiapan materi kelas daring.',
    caption: 'Mengenal lebih dekat para pengajar Yayasan Motivator Qur\'an. Tonton selengkapnya di YouTube resmi kami.',
    rawFootageUrl: 'https://drive.google.com/drive/folders/demo-ymq-tim-pengajar-raw',
    outputUrl: 'https://drive.google.com/file/d/demo-ymq-tim-pengajar-published/view',
    notes: 'Sudah tayang sesuai jadwal.',
    isOverdue: false,
  },
  {
    id: 'cnt-13',
    title: 'Usulan Reels: 3 Adab Membaca Al-Qur\'an di Kantor',
    platform: 'Semua Platform',
    category: 'Edukasi',
    status: 'Menunggu ACC Ketua',
    prodDate: '2026-10-18',
    pubDate: '2026-10-20',
    deadline: '2026-10-20',
    priority: 'Normal',
    owner: 'Nadia Putri',
    proposedBy: 'Nadia Putri (Copywriter)',
    assigneeCopywriter: 'Nadia Putri',
    assigneeEditor: 'Raka Pratama',
    script: '',
    caption: '',
    inspirationUrl: 'https://www.instagram.com/reel/demo-ref-adab-quran',
    rawFootageUrl: '',
    outputUrl: '',
    notes: 'Usulan konten ringan durasi 45 detik untuk pekerja kantoran, melibatkan Talent Didin dan Editor Raka.',
    isOverdue: false,
    assignedTeam: {
      copywriter:   { enabled: true,  assignee: 'Nadia Putri',  done: false, deliverable: '' },
      talent:       { enabled: true,  assignee: 'Didin',        done: false, deliverable: '' },
      editor:       { enabled: true,  assignee: 'Raka Pratama', done: false, deliverable: '' },
      desainGrafis: { enabled: false, assignee: '',             done: false, deliverable: '' },
    },
  },
];

const INITIAL_ACTIVITIES = [
  { id: 'act-1', user: 'Nadia Putri',  initials: 'NP', action: 'mengirim naskah ke Siap Edit',      target: 'Kuis interaktif tajwid praktis',         time: '12 menit lalu', avatarClass: 'av-sage' },
  { id: 'act-2', user: 'Raka Pratama', initials: 'RP', action: 'menempelkan output ke Menunggu Review', target: 'Behind the scene persiapan kajian akbar', time: '38 menit lalu', avatarClass: 'av-lav' },
  { id: 'act-3', user: 'Helza',        initials: 'HZ', action: 'menyetujui konten untuk tayang',   target: 'Tips menghafal efektif bagi pekerja',    time: '1 jam lalu',    avatarClass: 'av-sand' },
];

const INITIAL_NOTIFICATIONS = [
  { id: 'ntf-01', type: 'deadline', icon: '⏰', title: 'Deadline hari ini',           body: 'Weekend class teaser bersama santri berstatus Siap Edit membutuhkan hasil editan.', time: '08.00', read: false, route: 'Manajemen tugas' },
  { id: 'ntf-02', type: 'revision', icon: '🔄', title: 'Revisi Naskah diminta',      body: 'Helza meminta revisi naskah pada "Cara menjaga istiqomah menghafal" — tambah kutipan ayat.', time: '09.15', read: false, route: 'Manajemen tugas' },
  { id: 'ntf-03', type: 'task',     icon: '🎬', title: 'Siap Edit untuk Editor',     body: 'Nadia Putri menandai "Kuis interaktif tajwid praktis" sebagai Siap Edit.', time: '09.30', read: false, route: 'Manajemen tugas' },
  { id: 'ntf-04', type: 'approval', icon: '👁', title: 'Menunggu Review Ketua Tim', body: 'Raka Pratama mengirim link output "Behind the scene persiapan kajian akbar".', time: '10.15', read: false, route: 'Manajemen tugas' },
  { id: 'ntf-05', type: 'publish',  icon: '📡', title: 'Konten siap tayang',         body: '"Tips menghafal efektif bagi pekerja" disetujui oleh Helza.', time: '11.30', read: true,  route: 'Kalender konten' },
];

// ─────────────────────────────────────────────────────────────────────────────
// Mutable Exported Live Arrays / Objects
// ─────────────────────────────────────────────────────────────────────────────

function deepClone(data) {
  return JSON.parse(JSON.stringify(data));
}

function initialsFromName(name) {
  const parts = String(name || 'MQ').trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

function getStageAssignee(item) {
  if (['Ide', 'Perlu Naskah', 'Proses Copywriter', 'Revisi Naskah'].includes(item.status)) {
    return item.assignedTeam?.copywriter?.assignee || item.assigneeCopywriter || 'Nadia Putri';
  }
  if (item.status === 'Proses Talent') {
    return item.assignedTeam?.talent?.assignee || 'Didin';
  }
  if (['Siap Edit', 'Proses Editor'].includes(item.status)) {
    return item.assignedTeam?.editor?.assignee || item.assigneeEditor || 'Raka Pratama';
  }
  if (item.status === 'Proses Desain Grafis') {
    return item.assignedTeam?.desainGrafis?.assignee || 'Dimas Akbar';
  }
  return item.owner || 'Helza';
}

// ─────────────────────────────────────────────────────────────────────────────
// Opsi Dinamis Platform, Kategori & Daftar Personel per Peran (localStorage)
// ─────────────────────────────────────────────────────────────────────────────

const STORAGE_OPTIONS_KEY = 'ymq_dynamic_options_v1';

const DEFAULT_PLATFORMS = ['Semua Platform', 'Instagram', 'TikTok', 'YouTube'];
const DEFAULT_CATEGORIES = ['Edukasi', 'Promosi', 'Informasi', 'Hiburan'];
const DEFAULT_ROLE_ROSTER = {
  copywriter: ['Nadia Putri', 'Dendi'],
  talent: ['Didin', 'Udin', 'Helza'],
  editor: ['Raka Pratama', 'Dinda', 'Siti Rahayu'],
  desainGrafis: ['Dimas Akbar', 'Alya Kartika'],
};

let customPlatforms = [];
let customCategories = [];
let rolePeopleRoster = deepClone(DEFAULT_ROLE_ROSTER);

function saveDynamicOptions() {
  const storage = getSafeStorage();
  if (!storage) return;
  try {
    storage.setItem(STORAGE_OPTIONS_KEY, JSON.stringify({
      v: 1,
      customPlatforms,
      customCategories,
      rolePeopleRoster,
    }));
  } catch {
    // Abaikan error penyimpanan
  }
}

function hydrateDynamicOptions() {
  const storage = getSafeStorage();
  if (!storage) return;
  try {
    const raw = storage.getItem(STORAGE_OPTIONS_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (parsed && parsed.v === 1) {
      if (Array.isArray(parsed.customPlatforms)) customPlatforms = parsed.customPlatforms;
      if (Array.isArray(parsed.customCategories)) customCategories = parsed.customCategories;
      if (parsed.rolePeopleRoster && typeof parsed.rolePeopleRoster === 'object') {
        rolePeopleRoster = {
          copywriter: Array.isArray(parsed.rolePeopleRoster.copywriter) ? parsed.rolePeopleRoster.copywriter : [...DEFAULT_ROLE_ROSTER.copywriter],
          talent: Array.isArray(parsed.rolePeopleRoster.talent) ? parsed.rolePeopleRoster.talent : [...DEFAULT_ROLE_ROSTER.talent],
          editor: Array.isArray(parsed.rolePeopleRoster.editor) ? parsed.rolePeopleRoster.editor : [...DEFAULT_ROLE_ROSTER.editor],
          desainGrafis: Array.isArray(parsed.rolePeopleRoster.desainGrafis) ? parsed.rolePeopleRoster.desainGrafis : [...DEFAULT_ROLE_ROSTER.desainGrafis],
        };
      }
    }
  } catch {
    // Abaikan error parse
  }
}

export function getAllPlatforms() {
  const seen = new Set(DEFAULT_PLATFORMS.map(p => p.toLowerCase()));
  const extra = customPlatforms.filter(p => {
    const k = String(p || '').trim().toLowerCase();
    if (!k || seen.has(k)) return false;
    seen.add(k);
    return true;
  });
  return [...DEFAULT_PLATFORMS, ...extra];
}

export function addCustomPlatform(name) {
  const clean = String(name || '').trim();
  if (!clean) return null;
  const existing = getAllPlatforms().find(p => p.toLowerCase() === clean.toLowerCase());
  if (existing) return existing;
  customPlatforms.push(clean);
  saveDynamicOptions();
  return clean;
}

export function getAllCategories() {
  const seen = new Set(DEFAULT_CATEGORIES.map(c => c.toLowerCase()));
  const extra = customCategories.filter(c => {
    const k = String(c || '').trim().toLowerCase();
    if (!k || seen.has(k)) return false;
    seen.add(k);
    return true;
  });
  return [...DEFAULT_CATEGORIES, ...extra];
}

export function addCustomCategory(name) {
  const clean = String(name || '').trim();
  if (!clean) return null;
  const existing = getAllCategories().find(c => c.toLowerCase() === clean.toLowerCase());
  if (existing) return existing;
  customCategories.push(clean);
  saveDynamicOptions();
  return clean;
}

export function getPeopleForRoleKey(roleKey) {
  const def = TEAM_ROLE_DEFS.find(d => d.key === roleKey);
  const base = Array.isArray(rolePeopleRoster[roleKey]) ? [...rolePeopleRoster[roleKey]] : [];
  const fromUsers = def
    ? usersData.filter(u => u.status === MEMBER_STATUSES.ACTIVE && u.role === def.role).map(u => u.name)
    : [];
  const merged = [];
  const seen = new Set();
  [...base, ...fromUsers].forEach(n => {
    const clean = String(n || '').trim();
    if (!clean || seen.has(clean.toLowerCase())) return;
    seen.add(clean.toLowerCase());
    merged.push(clean);
  });
  return merged;
}

export function addPersonToRole(roleKey, personName) {
  const clean = String(personName || '').trim();
  if (!clean || !rolePeopleRoster[roleKey]) return null;
  const existing = getPeopleForRoleKey(roleKey).find(p => p.toLowerCase() === clean.toLowerCase());
  if (existing) return existing;
  rolePeopleRoster[roleKey].push(clean);
  saveDynamicOptions();
  return clean;
}

export function computeAutoInitialStatus(assignedTeam, asProposal = false) {
  if (asProposal) return 'Menunggu ACC Ketua';
  if (!assignedTeam || typeof assignedTeam !== 'object') return 'Proses Copywriter';
  for (const def of TEAM_ROLE_DEFS) {
    if (assignedTeam[def.key]?.enabled) {
      return def.statusLabel;
    }
  }
  return 'Proses Copywriter';
}

export function getDisplayWorkflowStage(item) {
  if (!item) return 'Proses Copywriter';
  const st = item.status;
  if (st === 'Menunggu ACC Ketua') return 'Menunggu ACC Ketua';
  if (st === 'Siap Tayang') return 'Siap Tayang';
  if (st === 'Dipublikasikan') return 'Dipublikasikan';
  if (st === 'Menunggu Review') return 'Menunggu Review Ketua';
  if (['Proses Copywriter', 'Proses Talent', 'Proses Editor', 'Proses Desain Grafis'].includes(st)) {
    return st;
  }
  if (['Ide', 'Perlu Naskah', 'Revisi Naskah'].includes(st)) return 'Proses Copywriter';
  if (st === 'Siap Edit') {
    const team = item.assignedTeam;
    if (team?.desainGrafis?.enabled && !team?.editor?.enabled) return 'Proses Desain Grafis';
    return 'Proses Editor';
  }
  return st;
}

export function getRoleKeyForRole(role) {
  if (role === ROLES.COPYWRITER) return 'copywriter';
  if (role === ROLES.TALENT) return 'talent';
  if (role === ROLES.EDITOR) return 'editor';
  if (role === ROLES.DESAIN_GRAFIS) return 'desainGrafis';
  return null;
}

export function isItemAssignedToRoleOrUser(item, user) {
  if (!item || !user) return false;
  if (user.role === ROLES.KETUA_TIM) return true;
  const roleKey = getRoleKeyForRole(user.role);
  if (!roleKey) return false;
  const slot = item.assignedTeam?.[roleKey];
  if (!slot || !slot.enabled) return false;
  return true;
}

export function getPersonalStatusForRole(item, role) {
  const roleKey = getRoleKeyForRole(role);
  if (!roleKey) {
    return { label: getDisplayWorkflowStage(item), cssClass: item.statusClass || 'st-idea' };
  }
  const slot = item.assignedTeam?.[roleKey];
  const st = item.status;

  // 1. Revisi (Merah Terang — selalu prioritas jika dikembalikan Ketua Tim untuk perbaikan)
  const hasSlotRevision = slot?.status === 'revision' || Boolean(slot?.catatanRevisi || slot?.revisionNote);
  if (roleKey === 'copywriter' && (st === 'Revisi Naskah' || hasSlotRevision)) {
    return { label: 'Revisi', cssClass: 'st-personal-revision' };
  }
  if (hasSlotRevision && (
    (roleKey === 'editor' && ['Siap Edit', 'Proses Editor'].includes(st)) ||
    (roleKey === 'desainGrafis' && ['Siap Edit', 'Proses Desain Grafis'].includes(st)) ||
    (roleKey === 'talent' && st === 'Proses Talent')
  )) {
    return { label: 'Revisi', cssClass: 'st-personal-revision' };
  }

  // 2. Selesai (Hijau)
  if (slot?.done || ['Siap Tayang', 'Dipublikasikan'].includes(st)) {
    return { label: 'Selesai', cssClass: 'st-personal-done' };
  }
  if (st === 'Menunggu Review' && (roleKey === 'copywriter' || roleKey === 'talent')) {
    return { label: 'Selesai', cssClass: 'st-personal-done' };
  }

  // 3. Lagi Proses (Kuning / Amber)
  if (st !== 'Menunggu ACC Ketua') {
    if (roleKey === 'copywriter' && ['Ide', 'Perlu Naskah', 'Proses Copywriter'].includes(st)) {
      return { label: 'Lagi Proses', cssClass: 'st-personal-progress' };
    }
    if (roleKey === 'talent') {
      const cwDoneOrOff = !item.assignedTeam?.copywriter?.enabled || item.assignedTeam?.copywriter?.done;
      if (st === 'Proses Talent' || (cwDoneOrOff && ['Siap Edit', 'Perlu Naskah'].includes(st))) {
        return { label: 'Lagi Proses', cssClass: 'st-personal-progress' };
      }
    }
    if (roleKey === 'editor' && ['Siap Edit', 'Proses Editor'].includes(st)) {
      return { label: 'Lagi Proses', cssClass: 'st-personal-progress' };
    }
    if (roleKey === 'desainGrafis' && (st === 'Proses Desain Grafis' || (st === 'Siap Edit' && !item.assignedTeam?.editor?.enabled))) {
      return { label: 'Lagi Proses', cssClass: 'st-personal-progress' };
    }
  }

  // 4. Belum (Abu-abu / Merah redup)
  return { label: 'Belum', cssClass: 'st-personal-todo' };
}

function buildDefaultAssignedTeam(item) {
  const isFeedCarousel =
    item.id === 'cnt-02' ||
    item.id === 'cnt-04' ||
    item.id === 'cnt-10';
  const cwDone = item.status !== 'Revisi Naskah' && (
    Boolean((item.script && item.script.trim()) && (item.caption && item.caption.trim())) ||
    ['Siap Edit', 'Proses Editor', 'Proses Desain Grafis', 'Menunggu Review', 'Siap Tayang', 'Dipublikasikan'].includes(item.status)
  );
  const rawDone = Boolean(item.rawFootageUrl && item.rawFootageUrl.trim()) &&
    ['Siap Edit', 'Proses Editor', 'Menunggu Review', 'Siap Tayang', 'Dipublikasikan'].includes(item.status);
  const outDone = Boolean(item.outputUrl && item.outputUrl.trim()) ||
    ['Menunggu Review', 'Siap Tayang', 'Dipublikasikan'].includes(item.status);

  const cwDeliverable = (item.script || item.caption)
    ? `${item.script ? `Script: ${item.script}` : ''}${item.script && item.caption ? '\n' : ''}${item.caption ? `Caption: ${item.caption}` : ''}`
    : '';

  if (isFeedCarousel) {
    return {
      copywriter: {
        enabled: true,
        assignee: item.assigneeCopywriter || 'Nadia Putri',
        done: cwDone,
        deliverable: cwDeliverable,
      },
      talent: {
        enabled: false,
        assignee: '',
        done: false,
        deliverable: '',
      },
      editor: {
        enabled: false,
        assignee: '',
        done: false,
        deliverable: '',
      },
      desainGrafis: {
        enabled: true,
        assignee: 'Dimas Akbar',
        done: outDone,
        deliverable: outDone ? (item.outputUrl || 'https://drive.google.com/file/d/demo-ymq-feed-design/view') : '',
      },
    };
  }

  return {
    copywriter: {
      enabled: true,
      assignee: item.assigneeCopywriter || 'Nadia Putri',
      done: cwDone,
      deliverable: cwDeliverable,
    },
    talent: {
      enabled: true,
      assignee: item.id === 'cnt-05' || item.id === 'cnt-08' ? 'Helza' : 'Didin',
      done: rawDone,
      deliverable: rawDone ? (item.rawFootageUrl || '') : '',
    },
    editor: {
      enabled: true,
      assignee: item.assigneeEditor || 'Raka Pratama',
      done: outDone,
      deliverable: outDone ? (item.outputUrl || '') : '',
    },
    desainGrafis: {
      enabled: false,
      assignee: '',
      done: false,
      deliverable: '',
    },
  };
}

function normalizeAttachmentItem(att) {
  if (!att || typeof att !== 'object') return null;
  const id = String(att.id || att.mediaId || '').trim();
  const name = String(att.name || att.mediaName || '').trim();
  if (!id && !name) return null;
  return {
    id,
    name: name || 'File Media',
    category: String(att.category || att.mediaCategory || 'Video'),
    sizeLabel: String(att.sizeLabel || att.mediaSizeLabel || ''),
    mimeType: String(att.mimeType || ''),
  };
}

function normalizeSlotObject(slot, fallbackEnabled = false, fallbackAssignee = '') {
  const s = slot && typeof slot === 'object' ? slot : {};
  let attachments = Array.isArray(s.attachments)
    ? s.attachments.map(normalizeAttachmentItem).filter(Boolean)
    : [];
  const legacyId = String(s.mediaId || '').trim();
  const legacyName = String(s.mediaName || '').trim();
  if (attachments.length === 0 && (legacyId || legacyName)) {
    attachments = [{
      id: legacyId,
      name: legacyName || 'File Media',
      category: String(s.mediaCategory || 'Video'),
      sizeLabel: String(s.mediaSizeLabel || ''),
      mimeType: '',
    }];
  }
  const firstAtt = attachments[0] || null;
  const revText = String(s.catatanRevisi ?? s.revisionNote ?? '');
  return {
    enabled: Boolean(s.enabled ?? fallbackEnabled),
    assignee: String(s.assignee ?? fallbackAssignee ?? ''),
    done: Boolean(s.done),
    status: s.status || '',
    deliverable: String(s.deliverable || ''),
    linkUrl: String(s.linkUrl || ''),
    attachments,
    mediaId: firstAtt ? firstAtt.id : String(s.mediaId || ''),
    mediaName: firstAtt ? firstAtt.name : String(s.mediaName || ''),
    mediaCategory: firstAtt ? firstAtt.category : String(s.mediaCategory || ''),
    mediaSizeLabel: firstAtt ? firstAtt.sizeLabel : String(s.mediaSizeLabel || ''),
    urgency: URGENCY_LEVELS.includes(s.urgency) ? s.urgency : 'Biasa',
    targetMode: s.targetMode === 'direct' ? 'direct' : 'ketua',
    directTargetKey: String(s.directTargetKey || ''),
    directTargetAssignee: String(s.directTargetAssignee || ''),
    revisionNote: revText,
    catatanRevisi: revText,
  };
}

function hydrateInitialSlotStatuses(item) {
  const st = item.status;
  const enabledDefs = TEAM_ROLE_DEFS.filter(d => item.assignedTeam[d.key]?.enabled);

  // Jika sudah punya status eksplisit pada minimal satu slot, pertahankan!
  if (enabledDefs.some(d => item.assignedTeam[d.key]?.status)) {
    enabledDefs.forEach(d => {
      if (!item.assignedTeam[d.key].status) {
        item.assignedTeam[d.key].status = item.assignedTeam[d.key].done ? 'done' : 'locked';
      }
    });
    // Pastikan konten aktif (bukan proposal / selesai / review) selalu punya minimal 1 slot aktif agar masuk "Tugas Baru"
    const isInactiveGlobal = ['Menunggu ACC Ketua', 'Siap Tayang', 'Dipublikasikan', 'Menunggu Review'].includes(st);
    const hasAnyActiveOrDone = enabledDefs.some(d => ['todo', 'waiting_acc', 'revision', 'done'].includes(item.assignedTeam[d.key].status));
    if (!isInactiveGlobal && !hasAnyActiveOrDone && enabledDefs.length > 0) {
      item.assignedTeam[enabledDefs[0].key].status = 'todo';
      item.assignedTeam[enabledDefs[0].key].done = false;
    }
    return;
  }

  // Seed awal realistis: cnt-03 berstatus waiting_acc dengan urgensi Penting untuk demo sorotan Ketua Tim
  if (item.id === 'cnt-03' && st === 'Perlu Naskah') {
    item.script = 'Opening testimoni: "Dulu terbata-bata, alhamdulillah sekarang lancar murojaah setiap pagi."';
    item.caption = 'Kisah nyata alumni batch 12 Yayasan Motivator Qur\'an. Daftar batch berikutnya via link bio!';
    item.assignedTeam.copywriter.status = 'waiting_acc';
    item.assignedTeam.copywriter.done = false;
    item.assignedTeam.copywriter.deliverable = `Script: ${item.script}\nCaption: ${item.caption}`;
    item.assignedTeam.copywriter.urgency = 'Penting';
    item.assignedTeam.copywriter.targetMode = 'ketua';
    item.pendingChairmanReviewRole = 'copywriter';
    item.submissionUrgency = 'Penting';
    if (item.assignedTeam.talent?.enabled) item.assignedTeam.talent.status = 'locked';
    if (item.assignedTeam.editor?.enabled) item.assignedTeam.editor.status = 'locked';
    return;
  }

  if (st === 'Menunggu ACC Ketua') {
    enabledDefs.forEach(d => {
      item.assignedTeam[d.key].status = 'locked';
      item.assignedTeam[d.key].done = false;
    });
    return;
  }

  if (['Siap Tayang', 'Dipublikasikan', 'Menunggu Review'].includes(st)) {
    enabledDefs.forEach(d => {
      item.assignedTeam[d.key].status = 'done';
      item.assignedTeam[d.key].done = true;
    });
    return;
  }

  if (st === 'Revisi Naskah') {
    enabledDefs.forEach((d, idx) => {
      if (d.key === 'copywriter' || idx === 0) {
        const revMsg = item.assignedTeam[d.key].catatanRevisi || item.assignedTeam[d.key].revisionNote || 'Perlu perbaikan naskah sesuai arahan Ketua Tim.';
        item.assignedTeam[d.key].status = 'revision';
        item.assignedTeam[d.key].done = false;
        item.assignedTeam[d.key].revisionNote = revMsg;
        item.assignedTeam[d.key].catatanRevisi = revMsg;
      } else {
        item.assignedTeam[d.key].status = 'locked';
        item.assignedTeam[d.key].done = false;
      }
    });
    return;
  }

  // Untuk status aktif lainnya: tandai done = 'done', slot aktif pertama = 'todo', sisanya = 'locked'
  let assignedFirstTodo = false;
  enabledDefs.forEach(d => {
    const slot = item.assignedTeam[d.key];
    if (slot.done) {
      slot.status = 'done';
    } else if (!assignedFirstTodo) {
      slot.status = 'todo';
      assignedFirstTodo = true;
    } else {
      slot.status = 'locked';
    }
  });
}

function normalizeContentItem(item) {
  if (!item.assignedTeam || typeof item.assignedTeam !== 'object') {
    item.assignedTeam = buildDefaultAssignedTeam(item);
  }
  TEAM_ROLE_DEFS.forEach(d => {
    item.assignedTeam[d.key] = normalizeSlotObject(item.assignedTeam[d.key]);
  });
  if (item.brief_arahan === undefined) {
    item.brief_arahan = String(item.notes || '').trim();
  }
  if (!item.catatanRevisi || typeof item.catatanRevisi !== 'object') {
    item.catatanRevisi = {};
  }
  TEAM_ROLE_DEFS.forEach(d => {
    const sl = item.assignedTeam[d.key];
    const rev = String(sl?.catatanRevisi || sl?.revisionNote || item.catatanRevisi[d.key] || '').trim();
    if (sl) {
      sl.catatanRevisi = rev;
      sl.revisionNote = rev;
    }
    item.catatanRevisi[d.key] = rev;
  });
  if (item.inspirationUrl === undefined) {
    item.inspirationUrl = item.rawFootageUrl
      ? item.rawFootageUrl.replace('drive.google.com/drive/folders/', 'www.instagram.com/reel/')
      : '';
  }
  if (item.livePostUrl === undefined) {
    item.livePostUrl = item.status === 'Dipublikasikan'
      ? 'https://www.youtube.com/watch?v=demo-ymq-tim-pengajar'
      : '';
  }
  if (item.pendingChairmanReviewRole === undefined) {
    item.pendingChairmanReviewRole = '';
  }
  if (!URGENCY_LEVELS.includes(item.submissionUrgency)) {
    item.submissionUrgency = 'Biasa';
  }
  if (item.previousStage === undefined) {
    item.previousStage = '';
  }
  if (item.previousAssignee === undefined) {
    item.previousAssignee = '';
  }
  if (!Array.isArray(item.stageHistory)) {
    item.stageHistory = [];
  }
  hydrateInitialSlotStatuses(item);
  return item;
}

export function getStageLabelById(stageId) {
  const found = KETUA_PIPELINE_STAGES.find(s => s.id === stageId);
  return found ? found.label : String(stageId || '');
}

function getStageAssigneeById(item, stageId) {
  if (!item) return '';
  if (item.assignedTeam?.[stageId]?.assignee) return item.assignedTeam[stageId].assignee;
  const def = TEAM_ROLE_DEFS.find(d => d.key === stageId);
  if (def) return def.label;
  return item.owner || 'Helza';
}

function recordStageTransition(item, { fromStage, fromAssignee = '', toStage, nextRoleKey = '', reason = '' }) {
  if (!item || !fromStage || fromStage === toStage) return;
  if (!Array.isArray(item.stageHistory)) item.stageHistory = [];
  const resolvedAssignee = fromAssignee || getStageAssigneeById(item, fromStage);
  item.stageHistory.push({
    previousStage: fromStage,
    previousAssignee: resolvedAssignee,
    previousStatus: item.status,
    previousPendingReviewRole: item.pendingChairmanReviewRole || '',
    previousUrgency: item.submissionUrgency || 'Biasa',
    previousLivePostUrl: item.livePostUrl || '',
    toStage,
    nextRoleKey,
    reason,
    timestamp: Date.now(),
  });
  if (item.stageHistory.length > 12) {
    item.stageHistory.shift();
  }
  item.previousStage = fromStage;
  item.previousAssignee = resolvedAssignee;
}

export function getPreviousStageInfo(item) {
  if (!item) return null;
  normalizeContentItem(item);
  const curStage = getKetuaStageForItem(item);

  // 1. Cek riwayat perpindahan eksplisit terlebih dahulu (dari ACC / Batch ACC / Estafet / Publikasi)
  if (Array.isArray(item.stageHistory) && item.stageHistory.length > 0) {
    const last = item.stageHistory[item.stageHistory.length - 1];
    if (last && last.previousStage && last.previousStage !== curStage) {
      return {
        stageId: last.previousStage,
        stageLabel: getStageLabelById(last.previousStage),
        assignee: last.previousAssignee || getStageAssigneeById(item, last.previousStage),
        nextRoleKey: last.nextRoleKey || '',
        fromHistory: true,
      };
    }
  }

  // 2. Fallback urutan tahap untuk konten bawaan yang sudah berada di tahap lanjutan
  const enabledKeys = TEAM_ROLE_DEFS.filter(d => item.assignedTeam?.[d.key]?.enabled).map(d => d.key);
  const sequence = ['ide', ...enabledKeys, 'review', 'siap', 'published'];
  const curIdx = sequence.indexOf(curStage);
  // Hanya izinkan fallback mundur jika sudah lewat tahap produksi aktif pertama (index > 1)
  if (curIdx > 1) {
    const prevStageId = sequence[curIdx - 1];
    return {
      stageId: prevStageId,
      stageLabel: getStageLabelById(prevStageId),
      assignee: getStageAssigneeById(item, prevStageId),
      nextRoleKey: enabledKeys.includes(curStage) ? curStage : '',
      fromHistory: false,
    };
  }

  return null;
}

export function getKetuaStageForItem(item) {
  if (!item) return 'ide';
  normalizeContentItem(item);
  const st = String(item.status || '').trim();
  const stLower = st.toLowerCase();
  if (stLower === 'dipublikasikan') return 'published';
  if (stLower === 'siap tayang') return 'siap';
  if (stLower === 'menunggu review' || stLower === 'menunggu acc') return 'review';
  if (stLower === 'menunggu acc ketua') return 'ide';

  // Prioritaskan kolom divisi yang sedang menunggu pantauan/ACC Ketua Tim
  if (item.pendingChairmanReviewRole && item.assignedTeam?.[item.pendingChairmanReviewRole]?.enabled) {
    const pendingSlot = item.assignedTeam[item.pendingChairmanReviewRole];
    // Jika kiriman estafet langsung ke divisi/anggota spesifik, update posisi kartu langsung ke kolom tujuan sambil tetap dipantau Ketua Tim
    if (pendingSlot.targetMode === 'direct' && pendingSlot.directTargetKey && item.assignedTeam?.[pendingSlot.directTargetKey]?.enabled) {
      return pendingSlot.directTargetKey;
    }
    return item.pendingChairmanReviewRole;
  }

  if (stLower === 'ide') return 'ide';

  // Cari divisi pertama yang belum selesai (revision / waiting_acc / todo)
  const pendingDef = TEAM_ROLE_DEFS.find(d => {
    const sl = item.assignedTeam?.[d.key];
    return sl?.enabled && sl.status !== 'done';
  });
  if (pendingDef) return pendingDef.key;

  return 'review';
}

export function getMemberColumnForItem(item, role) {
  const roleKey = getRoleKeyForRole(role);
  if (!roleKey || !item) return null;
  normalizeContentItem(item);
  if (item.status === 'Menunggu ACC Ketua') return null;

  const slot = item.assignedTeam?.[roleKey];
  if (!slot || !slot.enabled) return null;
  if (slot.status === 'locked') return null;
  if (['todo', 'waiting_acc', 'revision', 'done'].includes(slot.status)) {
    return slot.status;
  }
  return slot.done ? 'done' : null;
}

export function getNotificationsForRole(role) {
  const user = getCurrentUser();
  const activeRole = role || user?.role || '';
  const activeUserId = user?.id || '';

  return notificationsData.filter(n => {
    if (!activeRole || activeRole === ROLES.KETUA_TIM) {
      if (n.targetUserId && activeUserId && n.targetUserId !== activeUserId && n.targetRole && n.targetRole !== ROLES.KETUA_TIM && n.targetRole !== 'all') {
        return false;
      }
      return true;
    }
    if (n.targetUserId && activeUserId) {
      return n.targetUserId === activeUserId;
    }
    return !n.targetRole || n.targetRole === 'all' || n.targetRole === activeRole;
  });
}

export let usersData = deepClone(INITIAL_USERS);
export let contentItems = deepClone(INITIAL_CONTENT_ITEMS);
export let calendarItems = [];
export let pipelineItems = [];
export let taskItems = [];
export let upcomingSchedules = [];
export let priorityTasks = [];
export let recentActivities = deepClone(INITIAL_ACTIVITIES);
export let notificationsData = deepClone(INITIAL_NOTIFICATIONS);
export let teamMembers = [];

export const statsOverview = {
  planned:      { value: 0, delta: '+12.8%', label: 'Total konten aktif', kind: 'lavender', icon: '▤' },
  inProduction: { value: 0, delta: '+4.2%',  label: 'Dalam produksi',     kind: 'sage',     icon: '◷' },
  completed:    { value: 0, delta: '+8.6%',  label: 'Siap / tayang',      kind: 'sand',     icon: '✓' },
  overdue:      { value: 0, delta: '-2.1%',  label: 'Perlu perhatian',    kind: 'rose',     icon: '⚑' },
};

export let currentUser = null;

function replaceArrayInPlace(target, nextItems) {
  target.length = 0;
  nextItems.forEach(item => target.push(item));
}

export function syncDerivedArrays() {
  contentItems.forEach(normalizeContentItem);

  const mappedTeam = usersData
    .filter(u => u.status === 'Aktif')
    .map(u => ({ name: u.name, initials: u.initials, role: u.role, email: u.email }));
  replaceArrayInPlace(teamMembers, mappedTeam);

  const cal = contentItems.map(item => {
    const meta = STATUS_TO_META[item.status] || STATUS_TO_META['Ide'];
    return {
      id: item.id,
      title: item.title,
      platform: item.platform,
      category: item.category,
      status: item.status,
      displayStage: getDisplayWorkflowStage(item),
      ketuaStage: getKetuaStageForItem(item),
      pendingChairmanReviewRole: item.pendingChairmanReviewRole || '',
      submissionUrgency: item.submissionUrgency || 'Biasa',
      previousStage: item.previousStage || '',
      previousAssignee: item.previousAssignee || '',
      stageHistory: Array.isArray(item.stageHistory) ? item.stageHistory : [],
      livePostUrl: item.livePostUrl || '',
      statusClass: item.isOverdue ? 'st-late' : meta.statusClass,
      stage: meta.stage,
      prodDate: item.prodDate,
      pubDate: item.pubDate,
      deadline: item.deadline,
      priority: item.priority,
      owner: item.owner,
      proposedBy: item.proposedBy || '',
      initials: initialsFromName(item.owner),
      assigneeCopywriter: item.assigneeCopywriter,
      assigneeEditor: item.assigneeEditor,
      assignedTeam: item.assignedTeam,
      script: item.script || '',
      caption: item.caption || '',
      inspirationUrl: item.inspirationUrl || '',
      rawFootageUrl: item.rawFootageUrl || '',
      outputUrl: item.outputUrl || '',
      brief_arahan: item.brief_arahan ?? item.notes ?? '',
      catatanRevisi: item.catatanRevisi || {},
      notes: item.brief_arahan ?? item.notes ?? '',
      isOverdue: Boolean(item.isOverdue),
    };
  });
  replaceArrayInPlace(calendarItems, cal);

  const pip = contentItems.map(item => {
    const meta = STATUS_TO_META[item.status] || STATUS_TO_META['Ide'];
    const stageAssignee = getStageAssignee(item);
    const isoPub = String(item.pubDate || item.deadline || '').trim().slice(0, 10);
    const isoDeadline = String(item.deadline || item.pubDate || '').trim().slice(0, 10);
    return {
      id: item.id,
      title: item.title,
      platform: item.platform,
      category: item.category,
      status: item.status,
      displayStage: getDisplayWorkflowStage(item),
      ketuaStage: getKetuaStageForItem(item),
      pendingChairmanReviewRole: item.pendingChairmanReviewRole || '',
      submissionUrgency: item.submissionUrgency || 'Biasa',
      previousStage: item.previousStage || '',
      previousAssignee: item.previousAssignee || '',
      stageHistory: Array.isArray(item.stageHistory) ? item.stageHistory : [],
      livePostUrl: item.livePostUrl || '',
      statusClass: item.isOverdue ? 'st-late' : meta.statusClass,
      stage: meta.stage,
      owner: stageAssignee,
      initials: initialsFromName(stageAssignee),
      assigneeCopywriter: item.assigneeCopywriter,
      assigneeEditor: item.assigneeEditor,
      assignedTeam: item.assignedTeam,
      pubDate: formatShortDateId(isoPub || item.pubDate),
      rawPubDate: isoPub,
      deadline: isoDeadline,
      prodDate: String(item.prodDate || isoPub || '').trim().slice(0, 10),
      script: item.script || '',
      caption: item.caption || '',
      inspirationUrl: item.inspirationUrl || '',
      rawFootageUrl: item.rawFootageUrl || '',
      outputUrl: item.outputUrl || '',
      notes: item.notes || '',
      priority: item.priority,
      isOverdue: Boolean(item.isOverdue),
    };
  });
  replaceArrayInPlace(pipelineItems, pip);

  const tsk = contentItems.map(item => {
    const meta = STATUS_TO_META[item.status] || STATUS_TO_META['Ide'];
    const assignee = getStageAssignee(item);
    return {
      id: item.id,
      title: item.title,
      project: `${item.category} · ${item.platform}`,
      category: item.category,
      platform: item.platform,
      assignee,
      initials: initialsFromName(assignee),
      owner: item.owner,
      assigneeCopywriter: item.assigneeCopywriter,
      assigneeEditor: item.assigneeEditor,
      assignedTeam: item.assignedTeam,
      deadline: item.deadline || item.pubDate,
      prodDate: item.prodDate,
      pubDate: item.pubDate,
      priority: item.priority || 'Normal',
      status: item.status,
      displayStage: getDisplayWorkflowStage(item),
      ketuaStage: getKetuaStageForItem(item),
      pendingChairmanReviewRole: item.pendingChairmanReviewRole || '',
      submissionUrgency: item.submissionUrgency || 'Biasa',
      previousStage: item.previousStage || '',
      previousAssignee: item.previousAssignee || '',
      stageHistory: Array.isArray(item.stageHistory) ? item.stageHistory : [],
      livePostUrl: item.livePostUrl || '',
      statusClass: item.isOverdue ? 'st-late' : meta.statusClass,
      stage: meta.stage,
      script: item.script || '',
      caption: item.caption || '',
      inspirationUrl: item.inspirationUrl || '',
      rawFootageUrl: item.rawFootageUrl || '',
      outputUrl: item.outputUrl || '',
      brief_arahan: item.brief_arahan ?? item.notes ?? '',
      catatanRevisi: item.catatanRevisi || {},
      notes: item.brief_arahan ?? item.notes ?? '',
      isOverdue: Boolean(item.isOverdue),
    };
  });
  replaceArrayInPlace(taskItems, tsk);

  const platColor = { Instagram: 'sage', TikTok: 'lavender', YouTube: 'sand' };
  const sch = contentItems
    .filter(item => item.status !== 'Dipublikasikan')
    .slice(0, 4)
    .map(item => ({
      id: `sch-${item.id}`,
      contentId: item.id,
      title: item.title,
      platform: item.platform,
      category: item.category,
      date: formatScheduleTileDate(item.pubDate),
      time: '10.00',
      color: platColor[item.platform] || 'sage',
    }));
  replaceArrayInPlace(upcomingSchedules, sch);

  const prio = tsk
    .filter(t => t.status !== 'Dipublikasikan' && t.status !== 'Siap Tayang')
    .slice(0, 6);
  replaceArrayInPlace(priorityTasks, prio);

  statsOverview.planned.value = contentItems.length;
  statsOverview.inProduction.value = contentItems.filter(i =>
    ['Ide', 'Perlu Naskah', 'Revisi Naskah', 'Siap Edit', 'Menunggu Review'].includes(i.status)
  ).length;
  statsOverview.completed.value = contentItems.filter(i =>
    ['Siap Tayang', 'Dipublikasikan'].includes(i.status)
  ).length;
  statsOverview.overdue.value = contentItems.filter(i => Boolean(i.isOverdue) || i.status === 'Revisi Naskah').length;
}

// ─────────────────────────────────────────────────────────────────────────────
// Safe localStorage Adapter (Aman di Browser & Node Test)
// ─────────────────────────────────────────────────────────────────────────────

const STORAGE_SESSION_KEY = 'ymq_rbac_session_v1';
const STORAGE_DATA_KEY    = 'ymq_rbac_workspace_v3';
const STORAGE_CHAT_KEY    = 'ymq_team_chat_v1';

// ─────────────────────────────────────────────────────────────────────────────
// Diskusi Tim & Channel Chat Internal (Simulasi localStorage)
// ─────────────────────────────────────────────────────────────────────────────

export const chatChannels = [
  {
    id: 'umum-tim',
    name: '#umum-tim',
    title: 'Koordinasi Harian Tim',
    description: 'Sinkronisasi jadwal tayang, prioritas mingguan, dan pengumuman operasional tim kreatif.',
  },
  {
    id: 'ide-konten',
    name: '#ide-konten',
    title: 'Brainstorming & Naskah',
    description: 'Diskusi ide hook, sudut pandang dakwah, riset tren TikTok/IG/YouTube, dan copywriting.',
  },
  {
    id: 'revisi-editing',
    name: '#revisi-editing',
    title: 'Produksi & Revisi Editing',
    description: 'Catatan potongan video, audio, teks layar, dan konfirmasi hasil final sebelum approval.',
  },
];

const INITIAL_CHAT_MESSAGES = [
  {
    id: 'msg-01',
    channelId: 'umum-tim',
    senderId: 'u-01',
    senderName: 'Helza',
    senderEmail: 'ketua@tim.com',
    senderInitials: 'HZ',
    senderRole: ROLES.KETUA_TIM,
    senderAvatarClass: 'av-sand',
    text: 'Assalamu\'alaikum tim! Reminder target minggu ini: konten "Update kurikulum 2027" dan "Weekend class teaser" kita kunci sebelum Jumat jam 16.00 ya.',
    timestamp: '09:05',
    readByEmails: ['ketua@tim.com', 'copywriter@tim.com', 'editor@tim.com'],
  },
  {
    id: 'msg-02',
    channelId: 'umum-tim',
    senderId: 'u-02',
    senderName: 'Nadia Putri',
    senderEmail: 'copywriter@tim.com',
    senderInitials: 'NP',
    senderRole: ROLES.COPYWRITER,
    senderAvatarClass: 'av-sage',
    text: 'Wa\'alaikumussalam Kak Helza! Siap, draft 6 slide carousel Kurikulum 2027 sedang saya finalisasi caption-nya. Siang ini langsung saya pindahkan ke status Siap Edit.',
    timestamp: '09:12',
    readByEmails: ['copywriter@tim.com', 'ketua@tim.com'],
  },
  {
    id: 'msg-03',
    channelId: 'umum-tim',
    senderId: 'u-03',
    senderName: 'Raka Pratama',
    senderEmail: 'editor@tim.com',
    senderInitials: 'RP',
    senderRole: ROLES.EDITOR,
    senderAvatarClass: 'av-lav',
    text: 'Siap mantap! Raw footage Weekend Class juga sudah saya rapikan di folder Drive. Begitu naskah Nadia masuk antrean Siap Edit, langsung saya gas potong.',
    timestamp: '09:18',
    readByEmails: ['editor@tim.com'],
  },
  {
    id: 'msg-04',
    channelId: 'ide-konten',
    senderId: 'u-02',
    senderName: 'Nadia Putri',
    senderEmail: 'copywriter@tim.com',
    senderInitials: 'NP',
    senderRole: ROLES.COPYWRITER,
    senderAvatarClass: 'av-sage',
    text: 'Untuk "Flash sale kelas tahsin batch baru" di TikTok, gimana kalau 3 detik pertama pakai hook pertanyaan: "Sering ragu panjang-pendek mad pas baca Al-Qur\'an?"',
    timestamp: '10:02',
    readByEmails: ['copywriter@tim.com', 'ketua@tim.com'],
  },
  {
    id: 'msg-05',
    channelId: 'ide-konten',
    senderId: 'u-01',
    senderName: 'Helza',
    senderEmail: 'ketua@tim.com',
    senderInitials: 'HZ',
    senderRole: ROLES.KETUA_TIM,
    senderAvatarClass: 'av-sand',
    text: 'Hook-nya sangat relevan dan hangat! Tambahkan 1 kutipan testimoni singkat alumni batch 12 di pertengahan biar kepercayaan calon santri makin kuat.',
    timestamp: '10:09',
    readByEmails: ['ketua@tim.com'],
  },
  {
    id: 'msg-06',
    channelId: 'ide-konten',
    senderId: 'u-03',
    senderName: 'Raka Pratama',
    senderEmail: 'editor@tim.com',
    senderInitials: 'RP',
    senderRole: ROLES.EDITOR,
    senderAvatarClass: 'av-lav',
    text: 'Setuju banget! Nanti di bagian hook saya kasih kinetic typography warna gold + BGM akustik biar feel-nya clean dan modern.',
    timestamp: '10:15',
    readByEmails: ['editor@tim.com'],
  },
  {
    id: 'msg-07',
    channelId: 'revisi-editing',
    senderId: 'u-03',
    senderName: 'Raka Pratama',
    senderEmail: 'editor@tim.com',
    senderInitials: 'RP',
    senderRole: ROLES.EDITOR,
    senderAvatarClass: 'av-lav',
    text: 'Halo Kak Helza & Nadia, cut pertama "Weekend class teaser bersama santri" sudah saya tempel tautan preview-nya. Boleh dicek pacing transisi detik 0:15–0:25 ya.',
    timestamp: '10:34',
    readByEmails: ['editor@tim.com', 'ketua@tim.com'],
  },
  {
    id: 'msg-08',
    channelId: 'revisi-editing',
    senderId: 'u-01',
    senderName: 'Helza',
    senderEmail: 'ketua@tim.com',
    senderInitials: 'HZ',
    senderRole: ROLES.KETUA_TIM,
    senderAvatarClass: 'av-sand',
    text: 'Sudah saya tonton Raka, visualnya keren! Minta tolong naikkan volume vokal narator +3dB di detik 0:18 dan perjelas subtitle CTA di akhir ya.',
    timestamp: '10:41',
    readByEmails: ['ketua@tim.com'],
  },
  {
    id: 'msg-09',
    channelId: 'revisi-editing',
    senderId: 'u-02',
    senderName: 'Nadia Putri',
    senderEmail: 'copywriter@tim.com',
    senderInitials: 'NP',
    senderRole: ROLES.COPYWRITER,
    senderAvatarClass: 'av-sage',
    text: 'Untuk teks CTA penutupnya bisa pakai: "Daftar kelas weekend sekarang — link di bio!" biar ringkas dan langsung terbaca.',
    timestamp: '10:47',
    readByEmails: ['copywriter@tim.com'],
  },
];

export let chatMessages = deepClone(INITIAL_CHAT_MESSAGES);

function formatNowClock() {
  try {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    return `${hh}:${mm}`;
  } catch {
    return 'Baru saja';
  }
}

const INITIAL_CHAT_GROUPS = [
  {
    id: 'grp-doc-event',
    name: 'Tim Dokumentasi Event',
    description: 'Koordinasi liputan foto, video mentah, dan audio dokumentasi kajian/event YMQ.',
    memberEmails: ['ketua@tim.com', 'copywriter@tim.com', 'talent@tim.com', 'editor@tim.com', 'desain@tim.com'],
    createdBy: 'Helza',
    createdAt: 'Hari ini',
  },
];

export let chatGroups = deepClone(INITIAL_CHAT_GROUPS);

export function getAllChatContacts() {
  const list = [];
  const seenEmails = new Set();
  const seenNames = new Set();

  // 1. Semua anggota aktif dari usersData
  usersData
    .filter(u => u.status === MEMBER_STATUSES.ACTIVE)
    .forEach(u => {
      const email = String(u.email || '').trim().toLowerCase();
      if (!email || seenEmails.has(email)) return;
      seenEmails.add(email);
      seenNames.add(String(u.name || '').trim().toLowerCase());
      list.push({
        id: u.id,
        name: u.name,
        email,
        initials: u.initials || initialsFromName(u.name),
        role: u.role,
        avatarClass: u.avatarClass || 'av-sand',
      });
    });

  // 2. Lengkapi dari roster divisi (Dendi, Udin, Dinda, Alya Kartika, dll.) agar bisa di-DM 1-on-1 & dimasukkan ke grup
  const roleMap = {
    copywriter: { role: ROLES.COPYWRITER, av: 'av-sage' },
    talent: { role: ROLES.TALENT, av: 'av-sand' },
    editor: { role: ROLES.EDITOR, av: 'av-lav' },
    desainGrafis: { role: ROLES.DESAIN_GRAFIS, av: 'av-taupe' },
  };
  Object.keys(roleMap).forEach(rk => {
    const people = getPeopleForRoleKey(rk);
    people.forEach(personName => {
      const cleanName = String(personName || '').trim();
      const lowerName = cleanName.toLowerCase();
      if (!cleanName || seenNames.has(lowerName)) return;
      const slug = lowerName.replace(/[^a-z0-9]+/g, '.').replace(/^\.+|\.+$/g, '') || 'anggota';
      const email = `${slug}@tim.com`;
      if (seenEmails.has(email)) return;
      seenEmails.add(email);
      seenNames.add(lowerName);
      list.push({
        id: `contact-${slug}`,
        name: cleanName,
        email,
        initials: initialsFromName(cleanName),
        role: roleMap[rk].role,
        avatarClass: roleMap[rk].av,
      });
    });
  });

  return list;
}

export function getDmChannelId(emailA, emailB) {
  const a = String(emailA || '').trim().toLowerCase();
  const b = String(emailB || '').trim().toLowerCase();
  if (!a || !b) return '';
  const pair = [a, b].sort();
  return `dm::${pair[0]}__${pair[1]}`;
}

export function parseDmEmails(channelId) {
  const raw = String(channelId || '');
  if (!raw.startsWith('dm::')) return null;
  const parts = raw.slice(4).split('__');
  if (parts.length !== 2) return null;
  return [parts[0].toLowerCase(), parts[1].toLowerCase()];
}

export function getVisibleChatGroups(userEmail = null) {
  const email = String(userEmail || currentUser?.email || '').trim().toLowerCase();
  if (!email) return chatGroups;
  return chatGroups.filter(g => {
    const members = Array.isArray(g.memberEmails) ? g.memberEmails.map(e => e.toLowerCase()) : [];
    return members.length === 0 || members.includes(email) || currentUser?.role === ROLES.KETUA_TIM;
  });
}

export function createChatGroup({ name, memberEmails = [], description = '' }) {
  const cleanName = String(name || '').trim();
  if (!cleanName || cleanName.length < 2) {
    return { ok: false, error: 'Nama grup wajib diisi (minimal 2 karakter).' };
  }
  const user = getCurrentUser();
  const myEmail = String(user?.email || '').trim().toLowerCase();
  const uniqueMembers = new Set(
    (Array.isArray(memberEmails) ? memberEmails : [])
      .map(e => String(e || '').trim().toLowerCase())
      .filter(Boolean)
  );
  if (myEmail) uniqueMembers.add(myEmail);
  if (uniqueMembers.size < 2) {
    return { ok: false, error: 'Pilih minimal 1 anggota tim lain untuk dimasukkan ke grup.' };
  }

  const group = {
    id: `grp-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    name: cleanName,
    description: String(description || `Grup diskusi kolaborasi (${uniqueMembers.size} anggota).`).trim(),
    memberEmails: [...uniqueMembers],
    createdBy: user?.name || 'Tim Kreatif',
    createdAt: formatNowClock(),
  };

  chatGroups.push(group);

  // Tambahkan pesan pembuka otomatis agar grup langsung aktif
  if (user) {
    chatMessages.push({
      id: `msg-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      channelId: group.id,
      senderId: user.id || 'u-active',
      senderName: user.name || 'Anggota Tim',
      senderEmail: myEmail,
      senderInitials: user.avatar || initialsFromName(user.name),
      senderRole: user.role || ROLES.KETUA_TIM,
      senderAvatarClass: user.avatarClass || 'av-sand',
      text: `Grup "${cleanName}" telah dibuat bersama ${uniqueMembers.size} anggota tim. Silakan mulai koordinasi di sini!`,
      timestamp: formatNowClock(),
      readByEmails: [myEmail],
    });
  }

  saveChatState();
  return { ok: true, group };
}

export function getChatRoomMeta(roomId, viewerEmail = null) {
  const email = String(viewerEmail || currentUser?.email || '').trim().toLowerCase();
  const contacts = getAllChatContacts();

  const ch = chatChannels.find(c => c.id === roomId);
  if (ch) {
    return {
      id: ch.id,
      kind: 'channel',
      name: ch.name,
      title: ch.title,
      description: ch.description,
      participants: contacts.slice(0, 6),
    };
  }

  const grp = chatGroups.find(g => g.id === roomId);
  if (grp) {
    const memberSet = new Set((grp.memberEmails || []).map(e => e.toLowerCase()));
    const participants = contacts.filter(c => memberSet.has(c.email));
    return {
      id: grp.id,
      kind: 'group',
      name: grp.name,
      title: `${participants.length || grp.memberEmails.length} anggota`,
      description: grp.description || `Grup diskusi · ${participants.map(p => p.name.split(' ')[0]).join(', ')}`,
      participants,
    };
  }

  const dmPair = parseDmEmails(roomId);
  if (dmPair) {
    const otherEmail = dmPair.find(e => e !== email) || dmPair[0];
    const partner = contacts.find(c => c.email === otherEmail) || {
      name: otherEmail.split('@')[0],
      email: otherEmail,
      initials: initialsFromName(otherEmail),
      role: 'Anggota Tim',
      avatarClass: 'av-lav',
    };
    const selfContact = contacts.find(c => c.email === email);
    return {
      id: roomId,
      kind: 'dm',
      name: partner.name,
      title: `Pesan Pribadi · ${partner.role}`,
      description: `Obrolan pribadi 1-on-1 dengan ${partner.name} (${partner.role})`,
      partner,
      participants: [selfContact, partner].filter(Boolean),
    };
  }

  return {
    id: chatChannels[0].id,
    kind: 'channel',
    name: chatChannels[0].name,
    title: chatChannels[0].title,
    description: chatChannels[0].description,
    participants: contacts.slice(0, 6),
  };
}

export function saveChatState() {
  const storage = getSafeStorage();
  if (!storage) return;
  try {
    storage.setItem(STORAGE_CHAT_KEY, JSON.stringify({
      v: 2,
      messages: chatMessages,
      groups: chatGroups,
    }));
  } catch {
    // Abaikan kuota penuh pada mode demo
  }
}

export function getChatMessagesByChannel(channelId) {
  return chatMessages.filter(m => m.channelId === channelId);
}

// Map unread_count otoritatif dari server MySQL per room_id (Single Source of Truth saat backend aktif)
let serverChatUnreadMap = {};
let hasServerChatUnreadMap = false;

export function setServerChatUnreadMap(unreadMap) {
  if (!unreadMap || typeof unreadMap !== 'object') return;
  const next = {};
  Object.entries(unreadMap).forEach(([k, v]) => {
    next[String(k)] = Math.max(0, Number(v) || 0);
  });
  serverChatUnreadMap = next;
  hasServerChatUnreadMap = true;
}

export function clearServerChatUnreadMap() {
  serverChatUnreadMap = {};
  hasServerChatUnreadMap = false;
}

function getAllVisibleRoomIdsForUser(email) {
  const ids = new Set(chatChannels.map(c => c.id));
  chatGroups.forEach(grp => {
    const members = Array.isArray(grp.memberEmails) ? grp.memberEmails.map(e => String(e || '').toLowerCase()) : [];
    if (members.length === 0 || members.includes(email) || currentUser?.role === ROLES.KETUA_TIM) {
      ids.add(grp.id);
    }
  });
  chatMessages.forEach(m => {
    const dmPair = parseDmEmails(m.channelId);
    if (dmPair && dmPair.includes(email)) {
      ids.add(m.channelId);
    }
  });
  Object.keys(serverChatUnreadMap).forEach(rid => {
    const dmPair = parseDmEmails(rid);
    if (dmPair && dmPair.includes(email)) ids.add(rid);
  });
  return [...ids];
}

function countLocalUnreadInChannel(channelId, email) {
  const currentId = String(currentUser?.id || '').trim();
  return chatMessages.filter(m => {
    if (m.channelId !== channelId) return false;
    const senderEmail = String(m.senderEmail || '').trim().toLowerCase();
    const senderId = String(m.senderId || '').trim();
    // Jangan pernah menghitung pesan milik diri sendiri sebagai belum dibaca
    if (senderEmail && senderEmail === email) return false;
    if (currentId && senderId && senderId === currentId) return false;
    const readers = Array.isArray(m.readByEmails) ? m.readByEmails.map(e => String(e || '').toLowerCase()) : [];
    return !readers.includes(email);
  }).length;
}

export function getUnreadChatCount(userEmail = null, channelId = null) {
  const email = String(userEmail || currentUser?.email || '').trim().toLowerCase();
  if (!email) return 0;

  if (channelId) {
    if (hasServerChatUnreadMap && Object.prototype.hasOwnProperty.call(serverChatUnreadMap, channelId)) {
      return Math.max(0, Number(serverChatUnreadMap[channelId]) || 0);
    }
    return countLocalUnreadInChannel(channelId, email);
  }

  // Total badge sidebar HARUS sama persis dengan jumlah unread aktual seluruh channel, grup, dan DM milik user
  const visibleRooms = getAllVisibleRoomIdsForUser(email);
  return visibleRooms.reduce((sum, rid) => sum + getUnreadChatCount(email, rid), 0);
}

export function markChannelAsRead(channelId, userEmail = null) {
  const email = String(userEmail || currentUser?.email || '').trim().toLowerCase();
  if (!email || !channelId) return false;
  let changed = false;
  if (hasServerChatUnreadMap && Number(serverChatUnreadMap[channelId] || 0) > 0) {
    serverChatUnreadMap[channelId] = 0;
    changed = true;
  } else if (hasServerChatUnreadMap) {
    serverChatUnreadMap[channelId] = 0;
  }
  chatMessages.forEach(m => {
    if (m.channelId !== channelId) return;
    if (!Array.isArray(m.readByEmails)) m.readByEmails = [];
    if (!m.readByEmails.includes(email)) {
      m.readByEmails.push(email);
      changed = true;
    }
  });
  if (changed) saveChatState();
  return changed;
}

export function sendChatMessage({ channelId, text }) {
  const user = getCurrentUser();
  const cleanText = String(text || '').trim();
  const isKnownChannel = chatChannels.some(c => c.id === channelId);
  const isKnownGroup = chatGroups.some(g => g.id === channelId);
  const isValidDm = Boolean(parseDmEmails(channelId));
  const validChannel = (isKnownChannel || isKnownGroup || isValidDm) ? channelId : chatChannels[0].id;
  if (!user || !cleanText) return null;

  const email = String(user.email || '').trim().toLowerCase();
  const newMsg = {
    id: `msg-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    channelId: validChannel,
    senderId: user.id || 'u-active',
    senderName: user.name || 'Anggota Tim',
    senderEmail: email,
    senderInitials: user.avatar || initialsFromName(user.name),
    senderRole: user.role || ROLES.COPYWRITER,
    senderAvatarClass: user.avatarClass || 'av-sand',
    text: cleanText,
    timestamp: formatNowClock(),
    readByEmails: [email],
  };

  chatMessages.push(newMsg);
  saveChatState();
  return newMsg;
}

function getSafeStorage() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
    if (typeof globalThis !== 'undefined' && globalThis.localStorage) {
      return globalThis.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function saveWorkspaceState() {
  const storage = getSafeStorage();
  if (!storage) return;
  try {
    storage.setItem(STORAGE_DATA_KEY, JSON.stringify({
      v: 3,
      contentItems,
      usersData,
      notificationsData,
      recentActivities,
      assetsData,
    }));
  } catch {
    // Abaikan kuota penuh pada mode demo
  }
}

function saveSessionState(userObj) {
  const storage = getSafeStorage();
  if (!storage) return;
  try {
    if (!userObj) {
      storage.removeItem(STORAGE_SESSION_KEY);
    } else {
      storage.setItem(STORAGE_SESSION_KEY, JSON.stringify({
        email: userObj.email,
        role: userObj.role,
      }));
    }
  } catch {
    // Abaikan error penyimpanan lokal
  }
}

function buildSessionUser(userRecord) {
  if (!userRecord) return null;
  const meta = ROLE_META[userRecord.role] || ROLE_META[ROLES.COPYWRITER];
  return {
    id: userRecord.id,
    name: userRecord.name,
    email: userRecord.email,
    role: userRecord.role,
    roleLabel: meta.label,
    avatar: userRecord.initials,
    avatarClass: userRecord.avatarClass || 'av-sand',
    workspace: 'Tim Kreatif YMQ',
    isAuthenticated: true,
  };
}

export function hydrateFromStorage() {
  hydrateDynamicOptions();
  const storage = getSafeStorage();
  if (storage) {
    try {
      const rawData = storage.getItem(STORAGE_DATA_KEY);
      if (rawData) {
        const parsed = JSON.parse(rawData);
        if (parsed && parsed.v === 3) {
          if (Array.isArray(parsed.contentItems)) {
            replaceArrayInPlace(contentItems, parsed.contentItems);
          }
          if (Array.isArray(parsed.usersData)) {
            replaceArrayInPlace(usersData, parsed.usersData);
          }
          if (Array.isArray(parsed.notificationsData)) {
            replaceArrayInPlace(notificationsData, parsed.notificationsData);
          }
          if (Array.isArray(parsed.recentActivities)) {
            replaceArrayInPlace(recentActivities, parsed.recentActivities);
          }
          if (Array.isArray(parsed.assetsData)) {
            replaceArrayInPlace(assetsData, parsed.assetsData);
          }
        }
      }

      const rawChat = storage.getItem(STORAGE_CHAT_KEY);
      if (rawChat) {
        const parsedChat = JSON.parse(rawChat);
        if (parsedChat && (parsedChat.v === 1 || parsedChat.v === 2) && Array.isArray(parsedChat.messages) && parsedChat.messages.length > 0) {
          replaceArrayInPlace(chatMessages, parsedChat.messages);
        }
        if (parsedChat && Array.isArray(parsedChat.groups) && parsedChat.groups.length > 0) {
          replaceArrayInPlace(chatGroups, parsedChat.groups);
        }
      }

      const rawSession = storage.getItem(STORAGE_SESSION_KEY);
      if (rawSession) {
        const sess = JSON.parse(rawSession);
        const found = usersData.find(u => u.email.toLowerCase() === String(sess?.email || '').toLowerCase());
        if (found && found.status === 'Aktif') {
          currentUser = buildSessionUser(found);
        } else {
          currentUser = null;
          storage.removeItem(STORAGE_SESSION_KEY);
        }
      } else {
        currentUser = null;
      }
    } catch {
      currentUser = null;
    }
  }
  syncDerivedArrays();
}

export function getCurrentUser() {
  return currentUser;
}

export function loginWithCredentials(email, password) {
  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanPassword = String(password || '');

  if (!cleanEmail || !cleanPassword) {
    return { ok: false, error: 'Email dan kata sandi wajib diisi.' };
  }

  const matched = usersData.find(u => u.email.toLowerCase() === cleanEmail);
  if (!matched) {
    return { ok: false, error: 'Email belum terdaftar. Hubungi Ketua Tim untuk mendapatkan akses.' };
  }
  if (matched.status === MEMBER_STATUSES.PENDING) {
    return {
      ok: false,
      error: 'Akun Anda masih berstatus Menunggu Aktivasi. Silakan lengkapi nama dan kata sandi pada tab Aktivasi Akun (Pengguna Baru).',
    };
  }
  if (matched.status !== MEMBER_STATUSES.ACTIVE) {
    return { ok: false, error: `Akun "${matched.name}" sedang dinonaktifkan (simulasi).` };
  }
  if (matched.demoPassword !== cleanPassword) {
    return { ok: false, error: 'Kata sandi tidak cocok.' };
  }

  currentUser = buildSessionUser(matched);
  saveSessionState(currentUser);
  return { ok: true, user: currentUser };
}

export function logoutCurrentUser() {
  currentUser = null;
  saveSessionState(null);
}

export function quickSwitchRole(targetRole) {
  if (!availableRoles.includes(targetRole)) return null;
  const preferred =
    usersData.find(u => u.role === targetRole && u.isPrimaryDemo && u.status === 'Aktif') ||
    usersData.find(u => u.role === targetRole && u.status === 'Aktif');

  if (preferred) {
    currentUser = buildSessionUser(preferred);
  } else {
    currentUser = {
      id: 'sim-fallback',
      name: currentUser?.name || 'Penguji Demo',
      email: currentUser?.email || 'demo@tim.com',
      role: targetRole,
      roleLabel: ROLE_META[targetRole]?.label || targetRole,
      avatar: currentUser?.avatar || 'MQ',
      avatarClass: 'av-sand',
      workspace: 'Tim Kreatif YMQ',
      isAuthenticated: true,
    };
  }
  saveSessionState(currentUser);
  return currentUser;
}

export function resetDemoWorkspace(keepSession = true) {
  const activeEmail = keepSession ? currentUser?.email : null;
  replaceArrayInPlace(usersData, deepClone(INITIAL_USERS));
  replaceArrayInPlace(contentItems, deepClone(INITIAL_CONTENT_ITEMS));
  replaceArrayInPlace(recentActivities, deepClone(INITIAL_ACTIVITIES));
  replaceArrayInPlace(notificationsData, deepClone(INITIAL_NOTIFICATIONS));
  replaceArrayInPlace(chatMessages, deepClone(INITIAL_CHAT_MESSAGES));
  customPlatforms = [];
  customCategories = [];
  rolePeopleRoster = deepClone(DEFAULT_ROLE_ROSTER);
  syncDerivedArrays();
  saveWorkspaceState();
  saveChatState();
  saveDynamicOptions();

  if (activeEmail) {
    const matched = usersData.find(u => u.email.toLowerCase() === activeEmail.toLowerCase());
    currentUser = matched ? buildSessionUser(matched) : null;
    saveSessionState(currentUser);
  } else {
    currentUser = null;
    saveSessionState(null);
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Mutasi Alur Kerja Terhubung Lintas Peran (Ketua Tim -> Copywriter -> Editor -> Ketua Tim)
// ─────────────────────────────────────────────────────────────────────────────

function pushActivityAndNotification({ actor, action, target, notifType, notifIcon, notifTitle, notifBody, notifRoute, targetRole = 'all' }) {
  const stamp = Date.now() + Math.floor(Math.random() * 1000);
  recentActivities.unshift({
    id: `act-${stamp}`,
    user: actor?.name || currentUser?.name || 'Tim YMQ',
    initials: actor?.avatar || initialsFromName(actor?.name || currentUser?.name || 'MQ'),
    action,
    target,
    time: 'Baru saja',
    avatarClass: actor?.avatarClass || 'av-sand',
  });
  if (recentActivities.length > 6) recentActivities.pop();

  if (notifTitle) {
    notificationsData.unshift({
      id: `ntf-${stamp}`,
      type: notifType || 'task',
      icon: notifIcon || '📋',
      title: notifTitle,
      body: notifBody || target,
      time: 'Baru saja',
      read: false,
      route: notifRoute || 'Alur produksi',
      targetRole,
    });
    if (notificationsData.length > 25) notificationsData.pop();
  }
}

export function registerApprovedMediaAsset({
  mediaId,
  name,
  category,
  sizeLabel,
  project,
  uploader,
  uploaderInitials,
  url = '',
}) {
  if (!name) return null;
  const exists = assetsData.some(a => (mediaId && a.mediaId === mediaId) || (a.name === name && a.project === project));
  if (exists) return null;

  const assetType = category === 'Audio / Backsound'
    ? 'Audio / Backsound'
    : category === 'Gambar / Desain'
      ? 'Gambar / Desain'
      : 'Video';

  const rec = {
    id: `ast-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    mediaId: mediaId || '',
    name,
    type: assetType,
    size: sizeLabel || 'Media Lokal',
    project: project || 'Produksi Tim',
    uploader: uploader || 'Tim Kreatif',
    initials: uploaderInitials || initialsFromName(uploader || 'TK'),
    date: 'Hari ini',
    url: url || '#',
    tag: assetType,
    isIndexedDb: Boolean(mediaId),
  };
  assetsData.unshift(rec);
  saveWorkspaceState();
  return rec;
}

/**
 * Pengiriman hasil kerja fleksibel oleh Anggota Tim (Copywriter / Talent / Editor / Desain Grafis):
 * - Mendukung teks (Copywriter) atau Media IndexedDB + Link (Talent/Editor/Desain Grafis)
 * - Mendukung tujuan kirim: 'ketua' (Wajib ACC) atau 'direct' (Estafet langsung ke peran berikutnya)
 * - Mendukung tingkat urgensi: 'Biasa' | 'Sedang' | 'Penting'
 * - Selalu terpantau di papan Ketua Tim!
 */
export function submitRoleWorkFlexible({
  id,
  roleKey,
  script = '',
  caption = '',
  linkUrl = '',
  attachments = null,
  mediaId = '',
  mediaName = '',
  mediaCategory = '',
  mediaSizeLabel = '',
  targetMode = 'ketua',
  directTargetKey = '',
  directTargetAssignee = '',
  urgency = 'Biasa',
}) {
  const item = contentItems.find(c => c.id === id);
  if (!item) return { ok: false, error: 'Konten tidak ditemukan.' };
  normalizeContentItem(item);

  const def = TEAM_ROLE_DEFS.find(d => d.key === roleKey);
  const slot = item.assignedTeam?.[roleKey];
  if (!def || !slot || !slot.enabled) {
    return { ok: false, error: 'Divisi ini tidak ditugaskan pada konten tersebut.' };
  }

  const actor = getCurrentUser();
  const safeUrgency = URGENCY_LEVELS.includes(urgency) ? urgency : 'Biasa';
  const cleanLink = String(linkUrl || '').trim();
  const cleanScript = String(script || '').trim();
  const cleanCaption = String(caption || '').trim();

  if (roleKey === 'copywriter') {
    item.script = cleanScript;
    item.caption = cleanCaption;
    slot.deliverable = `${cleanScript ? `Script: ${cleanScript}` : ''}${cleanScript && cleanCaption ? '\n' : ''}${cleanCaption ? `Caption: ${cleanCaption}` : ''}`;
  } else {
    slot.linkUrl = cleanLink;
    if (Array.isArray(attachments)) {
      slot.attachments = attachments.map(normalizeAttachmentItem).filter(Boolean);
    } else if (mediaId) {
      const nextAtt = normalizeAttachmentItem({
        id: mediaId,
        name: mediaName || 'File Media',
        category: mediaCategory || 'Video',
        sizeLabel: mediaSizeLabel || '',
      });
      if (!Array.isArray(slot.attachments)) slot.attachments = [];
      if (nextAtt && !slot.attachments.some(a => a.id && a.id === nextAtt.id)) {
        slot.attachments.push(nextAtt);
      }
    }
    const firstAtt = slot.attachments?.[0] || null;
    slot.mediaId = firstAtt ? firstAtt.id : '';
    slot.mediaName = firstAtt ? firstAtt.name : '';
    slot.mediaCategory = firstAtt ? firstAtt.category : '';
    slot.mediaSizeLabel = firstAtt ? firstAtt.sizeLabel : '';

    const attCount = slot.attachments?.length || 0;
    slot.deliverable = cleanLink
      || (attCount > 1
        ? `${attCount} file media (${firstAtt.name}, +${attCount - 1} lainnya)`
        : (firstAtt ? `File: ${firstAtt.name}` : slot.deliverable));

    if (roleKey === 'talent') {
      if (cleanLink) item.rawFootageUrl = cleanLink;
    } else if (roleKey === 'editor' || roleKey === 'desainGrafis') {
      if (cleanLink) item.outputUrl = cleanLink;
    }
  }

  slot.urgency = safeUrgency;
  slot.revisionNote = '';
  slot.catatanRevisi = '';
  if (item.catatanRevisi) item.catatanRevisi[roleKey] = '';
  slot.targetMode = targetMode === 'direct' ? 'direct' : 'ketua';

  // Selalu masuk pantauan Ketua Tim agar Ketua dapat memantau urgensi, ACC, Undo, atau Revisi (+ Recall)
  item.pendingChairmanReviewRole = roleKey;
  item.submissionUrgency = safeUrgency;
  item.isOverdue = false;

  const nextDef = directTargetKey ? TEAM_ROLE_DEFS.find(d => d.key === directTargetKey) : null;
  const isValidDirect = targetMode === 'direct' && Boolean(nextDef);

  if (isValidDirect) {
    // Pastikan slot tujuan aktif meskipun sebelumnya belum dicentang saat pembuatan jadwal
    if (!item.assignedTeam[directTargetKey]) {
      item.assignedTeam[directTargetKey] = normalizeSlotObject({ enabled: true });
    }
    const targetSlot = item.assignedTeam[directTargetKey];
    const resolvedAssignee = String(
      directTargetAssignee ||
      targetSlot.assignee ||
      getPeopleForRoleKey(directTargetKey)[0] ||
      nextDef.label
    ).trim();

    if (directTargetKey !== roleKey) {
      recordStageTransition(item, {
        fromStage: roleKey,
        fromAssignee: slot.assignee || actor?.name || def.label,
        toStage: directTargetKey,
        nextRoleKey: directTargetKey,
        reason: 'direct_estafet',
      });
    }

    targetSlot.enabled = true;
    targetSlot.assignee = resolvedAssignee;
    targetSlot.status = 'todo';
    targetSlot.done = false;

    if (directTargetKey === 'copywriter') item.assigneeCopywriter = resolvedAssignee;
    if (directTargetKey === 'editor') item.assigneeEditor = resolvedAssignee;

    slot.directTargetKey = directTargetKey;
    slot.directTargetAssignee = resolvedAssignee;

    if (directTargetKey === roleKey) {
      // Estafet sesama divisi ke rekan spesifik (tetap aktif di Tugas Baru untuk rekan tersebut)
      slot.status = 'todo';
      slot.done = false;
      item.status = def.statusLabel;
    } else {
      slot.status = 'waiting_acc';
      slot.done = true; // Progres estafet sudah dikirim, tetap dipantau Ketua untuk ACC/Recall/Undo
      item.status = nextDef.key === 'editor' ? 'Siap Edit' : nextDef.statusLabel;
    }

    // Notifikasi langsung ke nama anggota spesifik di divisi tujuan
    pushActivityAndNotification({
      actor,
      action: `mengirim langsung (estafet ${safeUrgency}) ke ${nextDef.label} (${resolvedAssignee})`,
      target: item.title,
      notifType: 'task',
      notifIcon: '⚡',
      notifTitle: `Tugas Baru untuk ${resolvedAssignee} (${nextDef.label})`,
      notifBody: `${actor?.name || def.label} meneruskan "${item.title}" langsung ke ${resolvedAssignee} (${nextDef.label}) · Urgensi: ${safeUrgency}.`,
      notifRoute: 'Alur produksi',
      targetRole: nextDef.role || 'all',
    });

    // Tembusan pantauan otomatis ke Ketua Tim (lengkap dengan label urgensi)
    pushActivityAndNotification({
      actor,
      action: `tembusan estafet ${def.label} → ${nextDef.label} (${resolvedAssignee}) [${safeUrgency}]`,
      target: item.title,
      notifType: safeUrgency === 'Penting' ? 'deadline' : 'approval',
      notifIcon: safeUrgency === 'Penting' ? '🚨' : '👁',
      notifTitle: `${safeUrgency === 'Penting' ? '[PENTING] ' : ''}Tembusan Estafet: ${def.label} → ${resolvedAssignee} (${nextDef.label})`,
      notifBody: `"${item.title}" diteruskan langsung ke ${resolvedAssignee} (${nextDef.label}) dengan urgensi ${safeUrgency}. Tetap terpantau di papan Ketua Tim (bisa ACC, Undo, atau Revisi/Recall).`,
      notifRoute: 'Alur produksi',
      targetRole: ROLES.KETUA_TIM,
    });
  } else {
    // Kirim ke Ketua Tim (Review / ACC Dulu)
    slot.directTargetKey = '';
    slot.directTargetAssignee = '';
    slot.status = 'waiting_acc';
    slot.done = false;

    // Pastikan tahap downstream belum terbuka sebelum Ketua ACC
    const curIdx = TEAM_ROLE_DEFS.findIndex(d => d.key === roleKey);
    TEAM_ROLE_DEFS.slice(curIdx + 1).forEach(d => {
      if (item.assignedTeam?.[d.key]?.enabled && !item.assignedTeam[d.key].done) {
        item.assignedTeam[d.key].status = 'locked';
      }
    });

    item.status = def.statusLabel;

    pushActivityAndNotification({
      actor,
      action: `mengirim hasil ${def.label} untuk ACC Ketua (${safeUrgency})`,
      target: item.title,
      notifType: safeUrgency === 'Penting' ? 'deadline' : 'approval',
      notifIcon: safeUrgency === 'Penting' ? '🚨' : '⏳',
      notifTitle: `${safeUrgency === 'Penting' ? '[PENTING] ' : ''}Menunggu ACC Ketua (${def.label})`,
      notifBody: `${actor?.name || def.label} mengirim hasil kerja "${item.title}" dengan urgensi ${safeUrgency}.`,
      notifRoute: 'Alur produksi',
      targetRole: ROLES.KETUA_TIM,
    });
  }

  syncDerivedArrays();
  saveWorkspaceState();
  return { ok: true, item };
}

/**
 * Ketua Tim ACC & Lanjutkan (TANPA wajib mengisi catatan):
 * - Menyimpan riwayat tahap sebelumnya (previousStage & previousAssignee) untuk fitur Undo ACC
 * - Menandai divisi selesai (✓ di Kalender), meloloskan media IndexedDB ke Aset & File,
 *   dan membuka Tugas Baru pada peran berikutnya.
 */
export function ketuaApproveStage({ id, roleKey }) {
  const item = contentItems.find(c => c.id === id);
  if (!item) return { ok: false, error: 'Konten tidak ditemukan.' };
  normalizeContentItem(item);
  const actor = getCurrentUser();

  if (roleKey === 'review' || (!roleKey && item.status === 'Menunggu Review')) {
    recordStageTransition(item, {
      fromStage: 'review',
      fromAssignee: actor?.name || item.owner || 'Helza',
      toStage: 'siap',
      reason: 'ketua_acc_review',
    });

    TEAM_ROLE_DEFS.forEach(d => {
      const sl = item.assignedTeam?.[d.key];
      if (sl?.enabled) {
        sl.status = 'done';
        sl.done = true;
        sl.revisionNote = '';
        sl.catatanRevisi = '';
        if (item.catatanRevisi) item.catatanRevisi[d.key] = '';
        const slotFiles = Array.isArray(sl.attachments) && sl.attachments.length > 0
          ? sl.attachments
          : (sl.mediaId ? [{ id: sl.mediaId, name: sl.mediaName, category: sl.mediaCategory, sizeLabel: sl.mediaSizeLabel }] : []);
        slotFiles.forEach(att => {
          if (!att?.id) return;
          registerApprovedMediaAsset({
            mediaId: att.id,
            name: att.name || `${d.label}_${item.title}`,
            category: att.category || 'Video',
            sizeLabel: att.sizeLabel || 'Media IndexedDB',
            project: item.title,
            uploader: sl.assignee || d.label,
            uploaderInitials: initialsFromName(sl.assignee || d.label),
            url: sl.linkUrl || '#',
          });
        });
      }
    });
    item.pendingChairmanReviewRole = '';
    item.submissionUrgency = 'Biasa';
    item.status = 'Siap Tayang';
    item.isOverdue = false;

    approveMediaForContent(item.id).catch(() => {});
    pushActivityAndNotification({
      actor,
      action: 'menyetujui Review Akhir → Siap Tayang',
      target: item.title,
      notifType: 'approval',
      notifIcon: '🚀',
      notifTitle: 'ACC Akhir: Konten Siap Tayang',
      notifBody: `${actor?.name || 'Ketua Tim'} menyetujui "${item.title}" untuk masuk tahap Siap Tayang.`,
      notifRoute: 'Alur produksi',
      targetRole: 'all',
    });

    syncDerivedArrays();
    saveWorkspaceState();
    return { ok: true, item };
  }

  // Jika kartu berada di kolom tujuan estafet dan Ketua meng-ACC dari kolom tujuan, pastikan pengirim estafet juga ditandai Selesai
  if (
    item.pendingChairmanReviewRole &&
    item.pendingChairmanReviewRole !== roleKey &&
    item.assignedTeam?.[item.pendingChairmanReviewRole]?.targetMode === 'direct' &&
    item.assignedTeam?.[item.pendingChairmanReviewRole]?.directTargetKey === roleKey
  ) {
    const senderSlot = item.assignedTeam[item.pendingChairmanReviewRole];
    const senderDef = TEAM_ROLE_DEFS.find(d => d.key === item.pendingChairmanReviewRole);
    if (senderSlot) {
      senderSlot.status = 'done';
      senderSlot.done = true;
      if (senderSlot.mediaId) {
        approveMediaForContent(item.id, item.pendingChairmanReviewRole).catch(() => {});
        registerApprovedMediaAsset({
          mediaId: senderSlot.mediaId,
          name: senderSlot.mediaName || `${senderDef?.label || 'Tim'}_${item.title}`,
          category: senderSlot.mediaCategory || 'Video',
          sizeLabel: senderSlot.mediaSizeLabel || 'Media IndexedDB',
          project: item.title,
          uploader: senderSlot.assignee || senderDef?.label || 'Tim',
          uploaderInitials: initialsFromName(senderSlot.assignee || 'TK'),
          url: senderSlot.linkUrl || '#',
        });
      }
    }
  }

  const def = TEAM_ROLE_DEFS.find(d => d.key === roleKey);
  const slot = item.assignedTeam?.[roleKey];
  if (!def || !slot) {
    return { ok: false, error: 'Tahap tidak valid.' };
  }

  // Tentukan tahap tujuan terlebih dahulu untuk pencatatan history Undo ACC
  const curIdx = TEAM_ROLE_DEFS.findIndex(d => d.key === roleKey);
  const nextDef = TEAM_ROLE_DEFS.slice(curIdx + 1).find(d => item.assignedTeam?.[d.key]?.enabled && item.assignedTeam[d.key].status !== 'done');
  const nextStageId = nextDef ? nextDef.key : 'review';

  recordStageTransition(item, {
    fromStage: roleKey,
    fromAssignee: slot.assignee || def.label,
    toStage: nextStageId,
    nextRoleKey: nextDef ? nextDef.key : '',
    reason: 'ketua_acc',
  });

  slot.status = 'done';
  slot.done = true;
  slot.revisionNote = '';
  slot.catatanRevisi = '';
  if (item.catatanRevisi) item.catatanRevisi[roleKey] = '';

  // Sinkronkan SELURUH file media IndexedDB (batch attachments[]) yang di-ACC ke menu Aset & File
  const approvedFiles = Array.isArray(slot.attachments) && slot.attachments.length > 0
    ? slot.attachments
    : (slot.mediaId ? [{ id: slot.mediaId, name: slot.mediaName, category: slot.mediaCategory, sizeLabel: slot.mediaSizeLabel }] : []);
  if (approvedFiles.length > 0) {
    approveMediaForContent(item.id, roleKey).catch(() => {});
    approvedFiles.forEach(att => {
      if (!att?.id) return;
      registerApprovedMediaAsset({
        mediaId: att.id,
        name: att.name || `${def.label}_${item.title}`,
        category: att.category || 'Video',
        sizeLabel: att.sizeLabel || 'Media IndexedDB',
        project: item.title,
        uploader: slot.assignee || def.label,
        uploaderInitials: initialsFromName(slot.assignee || def.label),
        url: slot.linkUrl || '#',
      });
    });
  }

  item.pendingChairmanReviewRole = '';
  item.submissionUrgency = 'Biasa';
  item.isOverdue = false;

  if (nextDef) {
    const nextSlot = item.assignedTeam[nextDef.key];
    nextSlot.status = 'todo';
    nextSlot.done = false;
    item.status = nextDef.key === 'editor' ? 'Siap Edit' : nextDef.statusLabel;

    pushActivityAndNotification({
      actor,
      action: `ACC ${def.label} → lanjut ke ${nextDef.label}`,
      target: item.title,
      notifType: 'task',
      notifIcon: '✅',
      notifTitle: `Tugas Baru untuk ${nextDef.label}`,
      notifBody: `${actor?.name || 'Ketua Tim'} menyetujui tahap ${def.label} untuk "${item.title}". Sekarang masuk Tugas Baru ${nextDef.label} (${nextSlot.assignee || nextDef.label}).`,
      notifRoute: 'Alur produksi',
      targetRole: nextDef.role,
    });
  } else {
    item.status = 'Menunggu Review';
    pushActivityAndNotification({
      actor,
      action: `ACC ${def.label} → Menunggu Review Akhir`,
      target: item.title,
      notifType: 'approval',
      notifIcon: '👁',
      notifTitle: 'Siap Review Akhir Ketua Tim',
      notifBody: `Semua divisi untuk "${item.title}" telah di-ACC. Lanjutkan Review Akhir untuk masuk Siap Tayang.`,
      notifRoute: 'Alur produksi',
      targetRole: ROLES.KETUA_TIM,
    });
  }

  // Beri tahu pengirim bahwa bagiannya sudah di-ACC & Selesai
  pushActivityAndNotification({
    actor,
    action: `ACC tugas ${def.label}`,
    target: item.title,
    notifType: 'approval',
    notifIcon: '🎉',
    notifTitle: `Di-ACC Ketua Tim (${def.label})`,
    notifBody: `Kerja bagus! Bagian ${def.label} untuk "${item.title}" telah di-ACC dan dipindahkan ke Selesai.`,
    notifRoute: 'Alur produksi',
    targetRole: def.role,
  });

  syncDerivedArrays();
  saveWorkspaceState();
  return { ok: true, item };
}

/**
 * Ketua Tim UNDO ACC / Kembalikan ke Alur Sebelumnya:
 * - Memundurkan kartu konten ke tahap sebelumnya (berdasarkan stageHistory / previousStage atau urutan tahap)
 * - Mengaktifkan kembali tugas di kolom Tugas Baru milik anggota tim tahap sebelumnya
 * - Menarik otomatis estafet yang sempat masuk ke anggota berikutnya disertai notifikasi pembatalan ACC sementara
 */
export function undoKetuaStage(id) {
  const item = contentItems.find(c => c.id === id);
  if (!item) return { ok: false, error: 'Konten tidak ditemukan.' };
  normalizeContentItem(item);

  const curStage = getKetuaStageForItem(item);
  const prevInfo = getPreviousStageInfo(item);
  if (!prevInfo) {
    return { ok: false, error: 'Konten sudah berada di tahap paling awal dan tidak dapat dimundurkan lagi.' };
  }

  const actor = getCurrentUser();
  const poppedSnap = prevInfo.fromHistory && item.stageHistory.length > 0
    ? item.stageHistory.pop()
    : null;

  const targetStage = prevInfo.stageId;
  const fromStageLabel = getStageLabelById(curStage);
  const toStageLabel = getStageLabelById(targetStage);
  const recalledRoles = [];

  const pullBackDownstreamRole = (roleKey) => {
    const downDef = TEAM_ROLE_DEFS.find(d => d.key === roleKey);
    const downSlot = item.assignedTeam?.[roleKey];
    if (!downDef || !downSlot || !downSlot.enabled) return;

    const wasActive = downSlot.status === 'todo' || downSlot.status === 'waiting_acc' || downSlot.status === 'revision';
    downSlot.status = 'locked';
    downSlot.done = false;
    downSlot.directTargetKey = '';
    downSlot.directTargetAssignee = '';

    if (wasActive && !recalledRoles.includes(downDef.label)) {
      recalledRoles.push(downDef.label);
      pushActivityAndNotification({
        actor,
        action: `membatalkan ACC sementara & menarik tugas dari ${downDef.label}`,
        target: item.title,
        notifType: 'revision',
        notifIcon: '↩',
        notifTitle: `Pembatalan ACC Sementara — Tugas Ditarik (${downDef.label})`,
        notifBody: `${actor?.name || 'Ketua Tim'} mengembalikan "${item.title}" dari ${fromStageLabel} ke ${toStageLabel}. Tugas ditarik sementara dari antrean ${downDef.label} (${downSlot.assignee || downDef.label}).`,
        notifRoute: 'Alur produksi',
        targetRole: downDef.role,
      });
    }
  };

  if (targetStage === 'siap') {
    // Mundur dari Publikasi (Sudah Tayang) -> Siap Tayang
    item.status = 'Siap Tayang';
    item.livePostUrl = poppedSnap?.previousLivePostUrl || '';
    item.pendingChairmanReviewRole = '';
    item.submissionUrgency = 'Biasa';
    pushActivityAndNotification({
      actor,
      action: `mengembalikan alur ${fromStageLabel} → ${toStageLabel} (Undo)`,
      target: item.title,
      notifType: 'revision',
      notifIcon: '↩',
      notifTitle: `Pembatalan Publikasi Sementara: ${item.title}`,
      notifBody: `${actor?.name || 'Ketua Tim'} mengembalikan "${item.title}" ke tahap Siap Tayang.`,
      notifRoute: 'Alur produksi',
      targetRole: 'all',
    });
  } else if (targetStage === 'review') {
    // Mundur dari Siap Tayang -> Menunggu Review Akhir
    item.status = 'Menunggu Review';
    item.pendingChairmanReviewRole = '';
    item.submissionUrgency = 'Biasa';
    pushActivityAndNotification({
      actor,
      action: `mengembalikan alur ${fromStageLabel} → ${toStageLabel} (Undo ACC)`,
      target: item.title,
      notifType: 'revision',
      notifIcon: '↩',
      notifTitle: `Pembatalan ACC Sementara: ${item.title}`,
      notifBody: `${actor?.name || 'Ketua Tim'} membatalkan ACC Siap Tayang dan mengembalikan "${item.title}" ke Menunggu Review Akhir.`,
      notifRoute: 'Alur produksi',
      targetRole: 'all',
    });
  } else if (targetStage === 'ide') {
    // Mundur ke Ide / Perencanaan (Menunggu ACC Ketua) & tarik semua divisi
    TEAM_ROLE_DEFS.forEach(d => pullBackDownstreamRole(d.key));
    item.status = 'Menunggu ACC Ketua';
    item.pendingChairmanReviewRole = '';
    item.submissionUrgency = 'Biasa';
  } else {
    // Mundur ke salah satu tahap divisi (copywriter / talent / editor / desainGrafis)
    const targetDef = TEAM_ROLE_DEFS.find(d => d.key === targetStage);
    const targetSlot = item.assignedTeam?.[targetStage];
    const targetIdx = TEAM_ROLE_DEFS.findIndex(d => d.key === targetStage);

    // 1. Tarik otomatis estafet yang sempat masuk ke tahap berikutnya / divisi downstream
    if (poppedSnap?.nextRoleKey && poppedSnap.nextRoleKey !== targetStage) {
      pullBackDownstreamRole(poppedSnap.nextRoleKey);
    }
    if (curStage !== targetStage && TEAM_ROLE_DEFS.some(d => d.key === curStage)) {
      pullBackDownstreamRole(curStage);
    }
    if (targetIdx >= 0) {
      TEAM_ROLE_DEFS.slice(targetIdx + 1).forEach(downDef => {
        pullBackDownstreamRole(downDef.key);
      });
    }

    // 2. Aktifkan kembali tugas di kolom Tugas Baru milik anggota tahap sebelumnya
    if (targetDef && targetSlot) {
      targetSlot.enabled = true;
      targetSlot.status = 'todo';
      targetSlot.done = false;
      targetSlot.targetMode = 'ketua';
      targetSlot.directTargetKey = '';
      targetSlot.directTargetAssignee = '';
      if (prevInfo.assignee) {
        targetSlot.assignee = prevInfo.assignee;
      }

      item.status = targetDef.statusLabel;
      item.pendingChairmanReviewRole = '';
      item.submissionUrgency = 'Biasa';

      pushActivityAndNotification({
        actor,
        action: `mengembalikan alur ${fromStageLabel} → ${toStageLabel} (Undo ACC)`,
        target: item.title,
        notifType: 'revision',
        notifIcon: '↩',
        notifTitle: `Pembatalan ACC Sementara — Tugas Aktif Kembali (${targetDef.label})`,
        notifBody: `${actor?.name || 'Ketua Tim'} mengembalikan "${item.title}" dari ${fromStageLabel} ke ${toStageLabel}. Tugas kembali aktif di kolom Tugas Baru milik ${targetSlot.assignee || targetDef.label}.`,
        notifRoute: 'Alur produksi',
        targetRole: targetDef.role,
      });
    }
  }

  // Perbarui metadata previousStage & previousAssignee dari puncak riwayat terbaru
  const nextTop = item.stageHistory[item.stageHistory.length - 1];
  item.previousStage = nextTop?.previousStage || '';
  item.previousAssignee = nextTop?.previousAssignee || '';

  syncDerivedArrays();
  saveWorkspaceState();
  return {
    ok: true,
    item,
    fromStage: curStage,
    fromStageLabel,
    toStage: targetStage,
    toStageLabel,
    recalledRoles,
  };
}

/**
 * Ketua Tim REVISI (Wajib Catatan Perbaikan + Tarik Otomatis / Recall dari divisi selanjutnya):
 */
export function ketuaReviseStage({ id, roleKey, revisionNote }) {
  const cleanNote = String(revisionNote || '').trim();
  if (!cleanNote) {
    return { ok: false, error: 'Catatan perbaikan wajib diisi saat mengembalikan tugas untuk Revisi.' };
  }

  const item = contentItems.find(c => c.id === id);
  if (!item) return { ok: false, error: 'Konten tidak ditemukan.' };
  normalizeContentItem(item);

  const actor = getCurrentUser();
  const targetKey = roleKey === 'review'
    ? (TEAM_ROLE_DEFS.slice().reverse().find(d => item.assignedTeam?.[d.key]?.enabled)?.key || 'editor')
    : roleKey;

  const def = TEAM_ROLE_DEFS.find(d => d.key === targetKey);
  const slot = item.assignedTeam?.[targetKey];
  if (!def || !slot) {
    return { ok: false, error: 'Divisi tujuan revisi tidak ditemukan.' };
  }

  // 1. Kembalikan ke kolom Revisi milik divisi pengirim (HANYA simpan ke catatanRevisi milik peran terkait — JANGAN pernah timpa brief_arahan!)
  slot.status = 'revision';
  slot.done = false;
  slot.revisionNote = cleanNote;
  slot.catatanRevisi = cleanNote;
  if (!item.catatanRevisi || typeof item.catatanRevisi !== 'object') item.catatanRevisi = {};
  item.catatanRevisi[targetKey] = cleanNote;
  const previousDirectTarget = slot.directTargetKey;
  slot.directTargetKey = '';
  slot.directTargetAssignee = '';

  // 2. Mekanisme Tarik Otomatis (RECALL) dari semua divisi downstream yang terlanjur menerima estafet
  const curIdx = TEAM_ROLE_DEFS.findIndex(d => d.key === targetKey);
  const recalledRoles = [];
  TEAM_ROLE_DEFS.slice(curIdx + 1).forEach(downDef => {
    const downSlot = item.assignedTeam?.[downDef.key];
    if (!downSlot || !downSlot.enabled) return;

    const wasActiveDownstream =
      downSlot.status === 'todo' ||
      downSlot.status === 'waiting_acc' ||
      previousDirectTarget === downDef.key;

    downSlot.status = 'locked';
    downSlot.done = false;

    if (wasActiveDownstream) {
      recalledRoles.push(downDef);
      const workLabel = targetKey === 'copywriter' ? 'Script' : def.label;
      pushActivityAndNotification({
        actor,
        action: `menarik otomatis (recall) tugas dari ${downDef.label}`,
        target: item.title,
        notifType: 'revision',
        notifIcon: '⚠️',
        notifTitle: `Konten Ditunda: Sedang dalam Revisi ${workLabel} oleh ${def.label}`,
        notifBody: `Tugas "${item.title}" ditarik sementara dari antrean Tugas Baru ${downDef.label} karena sedang direvisi oleh ${def.label}. Akan masuk kembali setelah di-ACC Ketua Tim.`,
        notifRoute: 'Alur produksi',
        targetRole: downDef.role,
      });
    }
  });

  // 3. Notifikasi merah ke divisi yang harus merevisi (brief_arahan & notes asli tetap UTUH tidak berubah!)
  item.status = targetKey === 'copywriter' ? 'Revisi Naskah' : def.statusLabel;
  item.pendingChairmanReviewRole = '';
  item.submissionUrgency = 'Biasa';

  pushActivityAndNotification({
    actor,
    action: `mengembalikan tugas ke Revisi ${def.label}`,
    target: item.title,
    notifType: 'revision',
    notifIcon: '🔄',
    notifTitle: `Revisi dari Ketua Tim (${def.label})`,
    notifBody: `"${item.title}": ${cleanNote}`,
    notifRoute: 'Alur produksi',
    targetRole: def.role,
  });

  syncDerivedArrays();
  saveWorkspaceState();
  return { ok: true, item, recalledRoles: recalledRoles.map(r => r.label) };
}

/**
 * ACC Massal Terpisah Per Kolom (Ketua Tim)
 */
export function ketuaBatchApproveColumn(itemIds, stageId) {
  const ids = Array.isArray(itemIds) ? itemIds : [];
  let approvedCount = 0;
  ids.forEach(id => {
    const item = contentItems.find(c => c.id === id);
    if (!item) return;
    if (getKetuaStageForItem(item) !== stageId) return;
    const res = ketuaApproveStage({ id, roleKey: stageId });
    if (res.ok) approvedCount += 1;
  });
  return approvedCount;
}

/**
 * Publikasi Akhir: Siap Tayang -> Publikasi (Sudah Tayang) + Link Postingan Live
 */
export function publishContentWithLiveLink({ id, livePostUrl = '' }) {
  const item = contentItems.find(c => c.id === id);
  if (!item) return { ok: false, error: 'Konten tidak ditemukan.' };
  normalizeContentItem(item);
  const actor = getCurrentUser();

  recordStageTransition(item, {
    fromStage: getKetuaStageForItem(item),
    fromAssignee: actor?.name || item.owner || 'Helza',
    toStage: 'published',
    reason: 'publish_live',
  });

  item.livePostUrl = String(livePostUrl || '').trim();
  item.status = 'Dipublikasikan';
  item.pendingChairmanReviewRole = '';
  item.submissionUrgency = 'Biasa';
  item.isOverdue = false;
  TEAM_ROLE_DEFS.forEach(d => {
    if (item.assignedTeam?.[d.key]?.enabled) {
      item.assignedTeam[d.key].status = 'done';
      item.assignedTeam[d.key].done = true;
    }
  });

  approveMediaForContent(item.id).catch(() => {});

  pushActivityAndNotification({
    actor,
    action: 'menandai konten Sudah Tayang (Publikasi)',
    target: item.title,
    notifType: 'publish',
    notifIcon: '📡',
    notifTitle: 'Konten Resmi Dipublikasikan!',
    notifBody: `"${item.title}" telah ditandai Sudah Tayang oleh ${actor?.name || 'Ketua Tim'}${item.livePostUrl ? ` · ${item.livePostUrl}` : ''}.`,
    notifRoute: 'Alur produksi',
    targetRole: 'all',
  });

  syncDerivedArrays();
  saveWorkspaceState();
  return { ok: true, item };
}

export function createContentItem({
  title,
  platform = 'Instagram',
  category = 'Edukasi',
  prodDate = '2026-10-16',
  pubDate = '2026-10-20',
  deadline,
  priority = 'Normal',
  assigneeCopywriter = 'Nadia Putri',
  assigneeEditor = 'Raka Pratama',
  assignedTeam = null,
  inspirationUrl = '',
  rawFootageUrl = '',
  notes = '',
  stage = null,
  asProposal = false,
}) {
  const actor = getCurrentUser();
  const normalizedTeam = assignedTeam || {
    copywriter: { enabled: true, assignee: assigneeCopywriter || 'Nadia Putri', done: false, deliverable: '' },
    talent: { enabled: false, assignee: '', done: false, deliverable: '' },
    editor: { enabled: true, assignee: assigneeEditor || 'Raka Pratama', done: false, deliverable: '' },
    desainGrafis: { enabled: false, assignee: '', done: false, deliverable: '' },
  };

  const status = asProposal
    ? 'Menunggu ACC Ketua'
    : (stage && STAGE_TO_STATUS[stage] ? STAGE_TO_STATUS[stage] : computeAutoInitialStatus(normalizedTeam, false));

  const id = `cnt-${Date.now()}`;
  const activeAssignees = TEAM_ROLE_DEFS
    .filter(d => normalizedTeam[d.key]?.enabled && normalizedTeam[d.key]?.assignee)
    .map(d => `${d.label}: ${normalizedTeam[d.key].assignee}`);

  const item = {
    id,
    title,
    platform,
    category,
    status,
    prodDate,
    pubDate,
    deadline: deadline || pubDate,
    priority,
    owner: actor?.name || 'Helza',
    proposedBy: asProposal ? `${actor?.name || 'Anggota'} (${actor?.role || 'Tim'})` : '',
    assigneeCopywriter: normalizedTeam.copywriter?.assignee || assigneeCopywriter || 'Nadia Putri',
    assigneeEditor: normalizedTeam.editor?.assignee || assigneeEditor || 'Raka Pratama',
    assignedTeam: normalizedTeam,
    script: '',
    caption: '',
    inspirationUrl: String(inspirationUrl || '').trim(),
    rawFootageUrl: String(rawFootageUrl || '').trim(),
    outputUrl: '',
    brief_arahan: String(notes || '').trim(),
    notes: String(notes || '').trim(),
    catatanRevisi: { copywriter: '', talent: '', editor: '', desainGrafis: '' },
    isOverdue: false,
  };

  contentItems.unshift(item);
  pushActivityAndNotification({
    actor,
    action: asProposal ? 'mengajukan jadwal konten (Menunggu ACC Ketua)' : `membuat & menjadwalkan konten (${status})`,
    target: title,
    notifType: asProposal ? 'approval' : 'task',
    notifIcon: asProposal ? '📝' : '📋',
    notifTitle: asProposal ? 'Usulan jadwal baru menunggu ACC Ketua' : 'Tugas konten baru dijadwalkan',
    notifBody: asProposal
      ? `${actor?.name || 'Anggota Tim'} mengajukan "${title}" (${platform}) untuk ACC Ketua Tim.`
      : `${actor?.name || 'Ketua Tim'} menjadwalkan "${title}" (${status}) · ${activeAssignees.join(', ') || 'Tim Kreatif'}.`,
    notifRoute: 'Kalender konten',
  });
  syncDerivedArrays();
  saveWorkspaceState();
  return item;
}

export function approveScheduleProposal(id) {
  const item = contentItems.find(c => c.id === id);
  if (!item) return null;
  normalizeContentItem(item);
  const actor = getCurrentUser();
  const nextStatus = computeAutoInitialStatus(item.assignedTeam, false);
  item.status = nextStatus;
  item.isOverdue = false;

  const firstDef = TEAM_ROLE_DEFS.find(d => item.assignedTeam?.[d.key]?.enabled);
  if (firstDef) {
    recordStageTransition(item, {
      fromStage: 'ide',
      fromAssignee: item.proposedBy || item.owner || 'Helza',
      toStage: firstDef.key,
      nextRoleKey: firstDef.key,
      reason: 'approve_proposal',
    });
    item.assignedTeam[firstDef.key].status = 'todo';
    item.assignedTeam[firstDef.key].done = false;
  }

  pushActivityAndNotification({
    actor,
    action: `menyetujui jadwal pengajuan → ${nextStatus}`,
    target: item.title,
    notifType: 'approval',
    notifIcon: '✅',
    notifTitle: 'Pengajuan jadwal di-ACC Ketua Tim',
    notifBody: `${actor?.name || 'Ketua Tim'} menyetujui "${item.title}". Sekarang aktif di tahap ${nextStatus}.`,
    notifRoute: 'Alur produksi',
    targetRole: firstDef?.role || 'all',
  });
  syncDerivedArrays();
  saveWorkspaceState();
  return item;
}

export function deleteContentItem(id) {
  const idx = contentItems.findIndex(c => c.id === id);
  if (idx === -1) return { ok: false, error: 'Konten tidak ditemukan.' };
  const [removed] = contentItems.splice(idx, 1);
  const actor = getCurrentUser();

  pushActivityAndNotification({
    actor,
    action: 'menghapus konten dari kalender & alur produksi',
    target: removed.title,
    notifType: 'revision',
    notifIcon: '🗑',
    notifTitle: 'Konten dihapus dari jadwal',
    notifBody: `${actor?.name || 'Tim'} menghapus "${removed.title}" secara permanen dari kalender, alur produksi, dan daftar tugas.`,
    notifRoute: 'Kalender konten',
  });
  syncDerivedArrays();
  saveWorkspaceState();
  return { ok: true, removed };
}

export function rejectScheduleProposal(id, note = '') {
  const item = contentItems.find(c => c.id === id);
  if (!item) return null;
  normalizeContentItem(item);
  const actor = getCurrentUser();
  const cleanNote = String(note || '').trim();
  item.status = 'Revisi Naskah';
  if (cleanNote) {
    const revTarget = TEAM_ROLE_DEFS.find(d => item.assignedTeam?.[d.key]?.enabled)?.key || 'copywriter';
    if (item.assignedTeam?.[revTarget]) {
      item.assignedTeam[revTarget].status = 'revision';
      item.assignedTeam[revTarget].done = false;
      item.assignedTeam[revTarget].catatanRevisi = cleanNote;
      item.assignedTeam[revTarget].revisionNote = cleanNote;
    }
    if (!item.catatanRevisi || typeof item.catatanRevisi !== 'object') item.catatanRevisi = {};
    item.catatanRevisi[revTarget] = cleanNote;
  }
  pushActivityAndNotification({
    actor,
    action: 'meminta revisi ide pengajuan jadwal',
    target: item.title,
    notifType: 'revision',
    notifIcon: '🔄',
    notifTitle: 'Revisi ide jadwal diminta Ketua Tim',
    notifBody: cleanNote || `${actor?.name || 'Ketua Tim'} meminta revisi ide untuk "${item.title}".`,
    notifRoute: 'Kalender konten',
  });
  syncDerivedArrays();
  saveWorkspaceState();
  return item;
}

export function updateCopywriterWork({ id, script, caption, markReadyEdit = false }) {
  const item = contentItems.find(c => c.id === id);
  if (!item) return null;
  const actor = getCurrentUser();
  normalizeContentItem(item);

  item.script = String(script || '').trim();
  item.caption = String(caption || '').trim();
  const cwText = `${item.script ? `Script: ${item.script}` : ''}${item.script && item.caption ? '\n' : ''}${item.caption ? `Caption: ${item.caption}` : ''}`;
  if (item.assignedTeam?.copywriter) {
    item.assignedTeam.copywriter.deliverable = cwText;
  }

  if (markReadyEdit) {
    if (item.assignedTeam?.copywriter) {
      item.assignedTeam.copywriter.done = true;
    }
    item.status = 'Siap Edit';
    item.isOverdue = false;
    pushActivityAndNotification({
      actor,
      action: 'mengubah status menjadi Siap Edit',
      target: item.title,
      notifType: 'task',
      notifIcon: '🎬',
      notifTitle: 'Konten siap diedit (Editor)',
      notifBody: `${actor?.name || 'Copywriter'} menyelesaikan naskah/caption "${item.title}". Sekarang muncul di antrean Siap Edit Editor.`,
      notifRoute: 'Manajemen tugas',
    });
  } else {
    if (item.status === 'Ide') {
      item.status = 'Perlu Naskah';
    }
    pushActivityAndNotification({
      actor,
      action: 'menyimpan draft naskah & caption',
      target: item.title,
    });
  }

  syncDerivedArrays();
  saveWorkspaceState();
  return item;
}

export function submitEditorWork({ id, outputUrl }) {
  const item = contentItems.find(c => c.id === id);
  if (!item) return null;
  const actor = getCurrentUser();
  normalizeContentItem(item);

  item.outputUrl = String(outputUrl || '').trim();
  if (item.assignedTeam?.editor?.enabled) {
    item.assignedTeam.editor.done = true;
    item.assignedTeam.editor.deliverable = item.outputUrl;
  }
  if (item.assignedTeam?.desainGrafis?.enabled && actor?.role === ROLES.DESAIN_GRAFIS) {
    item.assignedTeam.desainGrafis.done = true;
    item.assignedTeam.desainGrafis.deliverable = item.outputUrl;
  }
  item.status = 'Menunggu Review';
  item.isOverdue = false;

  pushActivityAndNotification({
    actor,
    action: 'menempelkan tautan output ke Menunggu Review',
    target: item.title,
    notifType: 'approval',
    notifIcon: '👁',
    notifTitle: 'Menunggu Review Ketua Tim',
    notifBody: `${actor?.name || 'Editor'} mengunggah hasil editan "${item.title}". Siap diperiksa dan disetujui Ketua Tim.`,
    notifRoute: 'Manajemen tugas',
  });

  syncDerivedArrays();
  saveWorkspaceState();
  return item;
}

export function submitDivisionWork({ id, roleKey, deliverable }) {
  const item = contentItems.find(c => c.id === id);
  if (!item) return null;
  const actor = getCurrentUser();
  normalizeContentItem(item);
  const cleanVal = String(deliverable || '').trim();
  if (!item.assignedTeam?.[roleKey]) return null;

  item.assignedTeam[roleKey].done = Boolean(cleanVal);
  item.assignedTeam[roleKey].deliverable = cleanVal;

  if (roleKey === 'talent') {
    item.rawFootageUrl = cleanVal;
  } else if (roleKey === 'editor' || roleKey === 'desainGrafis') {
    item.outputUrl = cleanVal;
  }

  // Tentukan tahap selanjutnya secara otomatis
  const nextPending = TEAM_ROLE_DEFS.find(d => item.assignedTeam[d.key]?.enabled && !item.assignedTeam[d.key]?.done);
  item.status = nextPending ? nextPending.statusLabel : 'Menunggu Review';
  item.isOverdue = false;

  pushActivityAndNotification({
    actor,
    action: `mengirim hasil kerja (${roleKey}) → ${item.status}`,
    target: item.title,
    notifType: 'task',
    notifIcon: '✅',
    notifTitle: `Progres divisi diperbarui: ${item.title}`,
    notifBody: `${actor?.name || 'Tim'} menyelesaikan tahap dan meneruskan ke ${item.status}.`,
    notifRoute: 'Kalender konten',
  });

  syncDerivedArrays();
  saveWorkspaceState();
  return item;
}

export function reviewByKetuaTim({ id, decision, revisionTarget = 'editor', revisionNotes = '' }) {
  const item = contentItems.find(c => c.id === id);
  if (!item) return null;
  const actor = getCurrentUser();

  if (decision === 'approve_publish') {
    item.status = 'Dipublikasikan';
    item.isOverdue = false;
    pushActivityAndNotification({
      actor,
      action: 'menyetujui & mempublikasikan konten',
      target: item.title,
      notifType: 'publish',
      notifIcon: '📡',
      notifTitle: 'Konten disetujui & dipublikasikan',
      notifBody: `${actor?.name || 'Ketua Tim'} mempublikasikan "${item.title}".`,
      notifRoute: 'Kalender konten',
    });
  } else if (decision === 'approve_ready') {
    item.status = 'Siap Tayang';
    item.isOverdue = false;
    pushActivityAndNotification({
      actor,
      action: 'memberikan approval (Siap Tayang)',
      target: item.title,
      notifType: 'approval',
      notifIcon: '✅',
      notifTitle: 'Approval hasil akhir disetujui',
      notifBody: `${actor?.name || 'Ketua Tim'} menyetujui "${item.title}" untuk dijadwalkan tayang.`,
      notifRoute: 'Kalender konten',
    });
  } else if (decision === 'request_revision') {
    normalizeContentItem(item);
    const cleanNote = String(revisionNotes || '').trim();
    const revKey = revisionTarget === 'copywriter' ? 'copywriter' : 'editor';
    if (revKey === 'copywriter') {
      item.status = 'Revisi Naskah';
    } else {
      item.status = 'Siap Edit';
    }
    if (item.assignedTeam?.[revKey]) {
      item.assignedTeam[revKey].done = false;
      item.assignedTeam[revKey].status = 'revision';
      if (cleanNote) {
        item.assignedTeam[revKey].catatanRevisi = cleanNote;
        item.assignedTeam[revKey].revisionNote = cleanNote;
      }
    }
    if (cleanNote) {
      if (!item.catatanRevisi || typeof item.catatanRevisi !== 'object') item.catatanRevisi = {};
      item.catatanRevisi[revKey] = cleanNote;
    }
    pushActivityAndNotification({
      actor,
      action: `meminta revisi (${revisionTarget === 'copywriter' ? 'Copywriter' : 'Editor'})`,
      target: item.title,
      notifType: 'revision',
      notifIcon: '🔄',
      notifTitle: `Revisi diminta: ${item.title}`,
      notifBody: cleanNote || `Konten dikembalikan ke antrean ${revisionTarget === 'copywriter' ? 'Copywriter' : 'Editor'}.`,
      notifRoute: 'Manajemen tugas',
    });
  }

  syncDerivedArrays();
  saveWorkspaceState();
  return item;
}

export function updateContentByKetua({
  id,
  title,
  platform,
  category,
  prodDate,
  pubDate,
  deadline,
  priority,
  assigneeCopywriter,
  assigneeEditor,
  rawFootageUrl,
  outputUrl,
  notes,
  status,
  isOverdue,
}) {
  const item = contentItems.find(c => c.id === id);
  if (!item) return null;

  if (title !== undefined) item.title = title;
  if (platform !== undefined) item.platform = platform;
  if (category !== undefined) item.category = category;
  if (prodDate !== undefined) item.prodDate = prodDate;
  if (pubDate !== undefined) item.pubDate = pubDate;
  if (deadline !== undefined) item.deadline = deadline;
  if (priority !== undefined) item.priority = priority;
  if (assigneeCopywriter !== undefined) item.assigneeCopywriter = assigneeCopywriter;
  if (assigneeEditor !== undefined) item.assigneeEditor = assigneeEditor;
  if (rawFootageUrl !== undefined) item.rawFootageUrl = String(rawFootageUrl).trim();
  if (outputUrl !== undefined) item.outputUrl = String(outputUrl).trim();
  if (notes !== undefined) {
    item.brief_arahan = String(notes).trim();
    item.notes = String(notes).trim();
  }
  if (status !== undefined && STATUS_TO_META[status]) item.status = status;
  if (isOverdue !== undefined) item.isOverdue = Boolean(isOverdue);

  syncDerivedArrays();
  saveWorkspaceState();
  return item;
}

export function movePipelineStageByRole(id, nextStageId) {
  const item = contentItems.find(c => c.id === id);
  const nextStatus = STAGE_TO_STATUS[nextStageId];
  if (!item || !nextStatus) return null;
  item.status = nextStatus;
  if (nextStatus === 'Dipublikasikan' || nextStatus === 'Siap Tayang') {
    item.isOverdue = false;
  }
  syncDerivedArrays();
  saveWorkspaceState();
  return item;
}

function formatJoinMonthId() {
  try {
    return new Date().toLocaleDateString('id-ID', { month: 'short', year: 'numeric' });
  } catch {
    return 'Okt 2026';
  }
}

let customRoles = [];

export function getAllAvailableRoles() {
  const seen = new Set();
  const out = [];
  const pushRole = (r) => {
    const clean = String(r || '').trim();
    if (!clean) return;
    const key = clean.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    out.push(clean);
  };
  availableRoles.forEach(pushRole);
  customRoles.forEach(pushRole);
  usersData.forEach(u => pushRole(u?.role));
  return out;
}

export function getInvitableRoles() {
  return getAllAvailableRoles().filter(r => r !== ROLES.KETUA_TIM);
}

export function addCustomRole(roleName) {
  const clean = String(roleName || '').trim();
  if (!clean || clean.length < 2) return '';
  const existing = getAllAvailableRoles().find(r => r.toLowerCase() === clean.toLowerCase());
  if (existing) return existing;
  customRoles.push(clean);
  try {
    const storage = getSafeStorage();
    if (storage) {
      storage.setItem('ymq_custom_roles_v1', JSON.stringify(customRoles));
    }
  } catch {}
  return clean;
}

function hydrateCustomRoles() {
  try {
    const storage = getSafeStorage();
    const raw = storage?.getItem('ymq_custom_roles_v1');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        customRoles = parsed.map(x => String(x || '').trim()).filter(Boolean);
      }
    }
  } catch {}
}

export function inviteTeamMember({ email, role }) {
  const cleanEmail = String(email || '').trim().toLowerCase();
  const rawRole = String(role || '').trim();
  const targetRole = rawRole && rawRole !== ROLES.KETUA_TIM ? addCustomRole(rawRole) : '';

  if (!cleanEmail) {
    return { ok: false, error: 'Email anggota wajib diisi.' };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return { ok: false, error: 'Format email tidak valid (contoh: anggota@tim.com).' };
  }
  if (!targetRole) {
    return { ok: false, error: 'Pilih atau masukkan tugas/role anggota yang valid (selain Ketua Tim).' };
  }
  if (usersData.some(u => u.email.toLowerCase() === cleanEmail)) {
    return { ok: false, error: `Email "${cleanEmail}" sudah terdaftar dalam tim.` };
  }

  const actor = getCurrentUser();
  const newMember = {
    id: `u-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    name: '(Menunggu Aktivasi)',
    initials: cleanEmail.slice(0, 2).toUpperCase(),
    email: cleanEmail,
    demoPassword: '',
    role: targetRole,
    status: MEMBER_STATUSES.PENDING,
    joined: 'Menunggu aktivasi',
    avatarClass: targetRole === ROLES.COPYWRITER ? 'av-sage' : 'av-lav',
    isPrimaryDemo: false,
    isPendingName: true,
  };

  usersData.push(newMember);
  pushActivityAndNotification({
    actor,
    action: `mendaftarkan akses Invite-Only (${targetRole})`,
    target: cleanEmail,
    notifType: 'task',
    notifIcon: '✉️',
    notifTitle: 'Undangan anggota baru didaftarkan',
    notifBody: `${actor?.name || 'Ketua Tim'} mendaftarkan ${cleanEmail} sebagai ${targetRole} (Menunggu Aktivasi).`,
    notifRoute: 'Manajemen Tim',
  });
  syncDerivedArrays();
  saveWorkspaceState();
  return { ok: true, user: newMember };
}

export function activateInvitedAccount({ email, fullName, password }) {
  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanName = String(fullName || '').trim();
  const cleanPassword = String(password || '');

  if (!cleanEmail) {
    return { ok: false, error: 'Email wajib diisi.' };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return { ok: false, error: 'Format email tidak valid.' };
  }

  const matched = usersData.find(u => u.email.toLowerCase() === cleanEmail);
  if (!matched) {
    return { ok: false, error: 'Email belum terdaftar. Hubungi Ketua Tim untuk mendapatkan akses.' };
  }
  if (matched.status === MEMBER_STATUSES.ACTIVE) {
    return { ok: false, error: 'Email ini sudah aktif. Silakan masuk melalui tab Sign In (Masuk).' };
  }
  if (matched.status !== MEMBER_STATUSES.PENDING) {
    return { ok: false, error: 'Akses akun ini sedang dinonaktifkan. Hubungi Ketua Tim.' };
  }

  if (!cleanName || cleanName.length < 2) {
    return { ok: false, error: 'Nama lengkap wajib diisi (minimal 2 karakter).' };
  }
  if (cleanPassword.length < 6) {
    return { ok: false, error: 'Buat kata sandi baru minimal 6 karakter.' };
  }

  matched.name = cleanName;
  matched.initials = initialsFromName(cleanName);
  matched.demoPassword = cleanPassword;
  matched.status = MEMBER_STATUSES.ACTIVE;
  matched.isPendingName = false;
  matched.joined = formatJoinMonthId();

  pushActivityAndNotification({
    actor: { name: cleanName, avatar: matched.initials, avatarClass: matched.avatarClass },
    action: `mengaktifkan akun baru (${matched.role})`,
    target: cleanEmail,
    notifType: 'approval',
    notifIcon: '✅',
    notifTitle: 'Anggota baru mengaktifkan akun',
    notifBody: `${cleanName} (${cleanEmail}) aktif sebagai ${matched.role}.`,
    notifRoute: 'Manajemen Tim',
  });
  syncDerivedArrays();
  saveWorkspaceState();
  return { ok: true, user: matched };
}

export function removeTeamMember(userId) {
  const idx = usersData.findIndex(u => u.id === userId);
  if (idx === -1) {
    return { ok: false, error: 'Anggota tidak ditemukan.' };
  }
  const target = usersData[idx];
  if (currentUser && currentUser.email.toLowerCase() === target.email.toLowerCase()) {
    return { ok: false, error: 'Akun Ketua Tim yang sedang login tidak dapat dihapus.' };
  }

  usersData.splice(idx, 1);

  const fallbackCw = usersData.find(u => u.status === MEMBER_STATUSES.ACTIVE && u.role === ROLES.COPYWRITER)?.name
    || usersData.find(u => u.status === MEMBER_STATUSES.ACTIVE)?.name
    || 'Helza';
  const fallbackEd = usersData.find(u => u.status === MEMBER_STATUSES.ACTIVE && u.role === ROLES.EDITOR)?.name
    || usersData.find(u => u.status === MEMBER_STATUSES.ACTIVE)?.name
    || 'Helza';

  contentItems.forEach(item => {
    if (item.assigneeCopywriter === target.name) item.assigneeCopywriter = fallbackCw;
    if (item.assigneeEditor === target.name) item.assigneeEditor = fallbackEd;
  });

  const actor = getCurrentUser();
  pushActivityAndNotification({
    actor,
    action: 'menghapus anggota dari tim',
    target: `${target.name} (${target.email})`,
  });
  syncDerivedArrays();
  saveWorkspaceState();
  return { ok: true, removed: target };
}

export function updateMemberRoleAndStatus(userId, newRole, newStatus) {
  const user = usersData.find(u => u.id === userId);
  if (!user) return null;
  const cleanRole = String(newRole || '').trim();
  if (cleanRole) {
    user.role = addCustomRole(cleanRole) || cleanRole;
  }
  if (newStatus) user.status = newStatus;

  if (currentUser && currentUser.email.toLowerCase() === user.email.toLowerCase()) {
    currentUser = buildSessionUser(user);
    saveSessionState(currentUser);
  }
  syncDerivedArrays();
  saveWorkspaceState();
  return user;
}

// ─────────────────────────────────────────────────────────────────────────────
// Dokumen SOT Ringkas & Navigasi Sidebar
// ─────────────────────────────────────────────────────────────────────────────

export const sotDocs = {
  PRD: {
    id: 'PRD',
    filename: 'PRD.md',
    title: 'Product Requirements Document',
    version: 'v0.3',
    status: 'SOT RBAC & Invite-Only',
    subtitle: 'Tujuan produk, Ketua Tim sebagai Super Admin, Invite-Only & Aktivasi Akun, dan alur konten lintas peran.',
    bullets: [
      'Auth 2 tab: Sign In (Email & Kata Sandi) dan Aktivasi Akun (Email, Nama Lengkap, Buat Kata Sandi Baru) tanpa dropdown role.',
      'Ketua Tim sebagai Super Admin penuh: kelola Manajemen Tim (invite, ubah role, hapus anggota) dan seluruh konten.',
      'Anggota baru didaftarkan Ketua Tim berstatus "Menunggu Aktivasi", lalu aktif setelah aktivasi akun.',
      'Manajemen Tim serta Laporan disembunyikan dan diblokir bagi Copywriter dan Editor.',
    ],
  },
  UI: {
    id: 'UI',
    filename: 'UI_GUIDELINE.md',
    title: 'UI Guideline — Design System',
    version: 'v0.1',
    status: 'Merah · Gold',
    subtitle: 'Arah visual, design tokens, komponen UI, interaksi, dan aksesibilitas.',
    bullets: [
      'Palet tema Merah (#B91C1C / #4A0D12), Gold (#C99312 / #F5B82E), dan Putih (#FFFFFF).',
      'Canvas #FAF6F4, Surface #FFFFFF, Elevated #FFFBF8, Ink #2A1215.',
      'Radius 18–20px (kartu/panel), 11px (kontrol), 999px (pill).',
      'Status selalu memakai teks dan indikator warna dengan kontras WCAG AA.',
    ],
  },
  PLAN: {
    id: 'PLAN',
    filename: 'IMPLEMENTATION_PLAN.md',
    title: 'Implementation Plan',
    version: 'v0.3',
    status: 'Fase 5 Aktif',
    subtitle: 'Rencana eksekusi bertahap (Fase 0–5) hingga Invite-Only RBAC dan aktivasi lokal.',
    bullets: [
      'Fase 0–4 — Persetujuan SOT, Fondasi, Operasional, Workspace Pendukung, Tema Merah · Gold (Selesai)',
      'Fase 5 — Auth 2-Tab (Sign In & Aktivasi Akun), Manajemen Tim Invite-Only & RBAC (state/localStorage)',
      'Conditional rendering sidebar, tombol aksi, antrean konten & guard rute berbasis currentUser.role',
      'Gate wajib: uji build & validasi alur Invite-Only serta lintas peran sebelum persetujuan lanjut.',
    ],
  },
};

export const navigationItems = [
  { id: 'Overview',        label: 'Overview',        icon: '◫', category: 'main', phase: 1 },
  { id: 'Kalender konten', label: 'Kalender konten', icon: '▦', category: 'main', phase: 2 },
  { id: 'Alur produksi',   label: 'Alur produksi',   icon: '⇄', category: 'main', phase: 2 },
  { id: 'Manajemen tugas', label: 'Manajemen tugas', icon: '☷', category: 'main', phase: 2 },
  { id: 'Aset & file',     label: 'Aset & file',     icon: '▧', category: 'main', phase: 3 },
  { id: 'Notifikasi',      label: 'Notifikasi',      icon: '♧', category: 'main', badge: '4', phase: 3 },
  { id: 'Diskusi Tim',     label: 'Diskusi Tim',     icon: '💬', category: 'main', phase: 5 },
  { id: 'Laporan',         label: 'Laporan',         icon: '▥', category: 'main', phase: 3 },
  { id: 'Laporan Saya',    label: 'Laporan Saya',    icon: '▥', category: 'main', phase: 3 },
  { id: 'Manajemen Tim',   label: 'Manajemen Tim',   icon: '♙', category: 'main', phase: 5 },
  { id: 'Dokumen SOT',     label: 'Dokumen SOT',     icon: '✳', category: 'sot',  phase: 1 },
];

// ─────────────────────────────────────────────────────────────────────────────
// Aset Dummy & Data Statistik Laporan
// ─────────────────────────────────────────────────────────────────────────────

export const assetsData = [
  { id: 'ast-01', name: 'Template_Carousel_YMQ_v3.psd', type: 'Desain',  size: '4.2 MB', project: 'Kuis interaktif tajwid praktis', uploader: 'Nadia Putri',  initials: 'NP', date: '14 Okt 2026', url: '#', tag: 'Desain' },
  { id: 'ast-02', name: 'RawFootage_WeekendClass.mp4',  type: 'Video',   size: '312 MB', project: 'Weekend class teaser bersama santri', uploader: 'Raka Pratama', initials: 'RP', date: '13 Okt 2026', url: '#', tag: 'Video' },
  { id: 'ast-03', name: 'Brief_Kurikulum_2027.docx',    type: 'Dokumen', size: '38 KB',  project: 'Update kurikulum 2027', uploader: 'Helza',        initials: 'HZ', date: '10 Okt 2026', url: '#', tag: 'Dokumen' },
  { id: 'ast-04', name: 'Thumbnail_BTS_Kajian.png',     type: 'Gambar',  size: '980 KB', project: 'Behind the scene persiapan kajian akbar', uploader: 'Nadia Putri', initials: 'NP', date: '15 Okt 2026', url: '#', tag: 'Gambar' },
  { id: 'ast-05', name: 'Panduan_Naskah_YMQ.docx',      type: 'Dokumen', size: '52 KB',  project: 'Testimoni alumni batch 12', uploader: 'Nadia Putri',  initials: 'NP', date: '12 Okt 2026', url: '#', tag: 'Dokumen' },
  { id: 'ast-06', name: 'Logo_Yayasan_YMQ_2026.ai',     type: 'Desain',  size: '1.8 MB', project: 'Brand Guidelines YMQ', uploader: 'Helza',        initials: 'HZ', date: '1 Sep 2026',  url: '#', tag: 'Desain' },
  { id: 'ast-07', name: 'Banner_FlashSale_Tahsin.png',  type: 'Gambar',  size: '2.1 MB', project: 'Flash sale kelas tahsin batch baru', uploader: 'Dimas Akbar', initials: 'DA', date: '16 Okt 2026', url: '#', tag: 'Gambar' },
  { id: 'ast-08', name: 'BGM_Tadabbur_Akustik.mp3',     type: 'Audio',   size: '8.4 MB', project: 'Refleksi pagi tadabbur Al-Mulk', uploader: 'Raka Pratama', initials: 'RP', date: '5 Okt 2026', url: '#', tag: 'Audio' },
];

export const reportPlatformData = [
  { platform: 'Instagram', planned: 22, done: 14, late: 2, rate: 64 },
  { platform: 'TikTok',    planned: 14, done:  8, late: 1, rate: 57 },
  { platform: 'YouTube',   planned: 12, done:  6, late: 1, rate: 50 },
];

export const reportMemberData = [
  { name: 'Helza (Ketua Tim)',        initials: 'HZ', avatarClass: 'av-sand',  done:  7, ontime: 7, late: 0, rate: 100 },
  { name: 'Nadia Putri (Copywriter)', initials: 'NP', avatarClass: 'av-sage',  done: 10, ontime: 9, late: 1, rate: 90 },
  { name: 'Raka Pratama (Editor)',    initials: 'RP', avatarClass: 'av-lav',   done:  9, ontime: 7, late: 2, rate: 78 },
  { name: 'Dimas Akbar (Copywriter)', initials: 'DA', avatarClass: 'av-taupe', done:  6, ontime: 5, late: 1, rate: 83 },
];

export const reportPeriodData = [
  { period: 'Jul 2026', total: 36, done: 28 },
  { period: 'Agu 2026', total: 40, done: 32 },
  { period: 'Sep 2026', total: 44, done: 30 },
  { period: 'Okt 2026', total: 48, done: 28 },
];

// ─────────────────────────────────────────────────────────────────────────────
// Hidrasi Sesi & State dari Backend REST API (Express.js + MySQL)
// ─────────────────────────────────────────────────────────────────────────────

function mapApiUserToLocal(u) {
  if (!u || typeof u !== 'object') return null;
  const fullName = String(u.full_name || u.name || '').trim();
  const rawRole = String(u.member_role || u.role || '').trim();
  const role = rawRole ? (addCustomRole(rawRole) || rawRole) : ROLES.COPYWRITER;
  const status = u.account_status || u.status || MEMBER_STATUSES.ACTIVE;
  return {
    id: u.user_id || u.id || `u-${Date.now()}`,
    name: fullName || (status === MEMBER_STATUSES.PENDING ? 'Belum Aktivasi Akun' : 'Anggota Tim'),
    initials: u.initials || initialsFromName(fullName || u.email || 'MQ'),
    email: String(u.email || '').trim().toLowerCase(),
    demoPassword: '',
    role,
    status,
    joined: u.joined_label || u.joined || formatJoinMonthId(),
    avatarClass: u.avatar_class || u.avatarClass || 'av-sand',
    isPrimaryDemo: Boolean(u.is_primary_demo ?? u.isPrimaryDemo ?? false),
    isPendingName: Boolean(u.is_pending_name ?? (status === MEMBER_STATUSES.PENDING && !fullName)),
  };
}

function mapApiSlotToLocal(slot, fallbackKey) {
  if (!slot || typeof slot !== 'object') {
    return normalizeSlotObject({ enabled: false });
  }
  const atts = Array.isArray(slot.attachments)
    ? slot.attachments.map(att => normalizeAttachmentItem({
      id: att.asset_id || att.id || '',
      name: att.file_name || att.name || 'File Media',
      category: att.media_category || att.category || 'Video',
      sizeLabel: att.size_label || att.sizeLabel || '',
      mimeType: att.mime_type || att.mimeType || '',
      url: att.external_url || att.url || '',
    })).filter(Boolean)
    : [];

  const rawState = slot.slot_state || slot.slot_status || slot.status || '';
  const cleanState = String(rawState).trim().toLowerCase();
  const resolvedState = ['todo', 'waiting_acc', 'revision', 'done', 'locked'].includes(cleanState)
    ? cleanState
    : (slot.is_done || slot.done ? 'done' : 'todo');

  return normalizeSlotObject({
    enabled: Boolean(slot.is_enabled ?? slot.enabled ?? false),
    assignee: slot.assignee_name || slot.assignee || '',
    status: resolvedState,
    done: Boolean(slot.is_done ?? slot.done ?? (resolvedState === 'done')),
    deliverable: slot.deliverable_text || slot.deliverable || '',
    linkUrl: slot.link_url || slot.linkUrl || '',
    attachments: atts,
    mediaId: slot.media_id || slot.mediaId || atts[0]?.id || '',
    mediaName: slot.media_name || slot.mediaName || atts[0]?.name || '',
    mediaCategory: slot.media_category || slot.mediaCategory || atts[0]?.category || '',
    mediaSizeLabel: slot.media_size_label || slot.mediaSizeLabel || atts[0]?.sizeLabel || '',
    urgency: slot.urgency_level || slot.urgency || 'Biasa',
    targetMode: slot.target_mode || slot.targetMode || 'ketua',
    directTargetKey: slot.direct_target_key || slot.directTargetKey || '',
    directTargetAssignee: slot.direct_target_assignee || slot.directTargetAssignee || '',
    revisionNote: slot.catatan_revisi || slot.revision_note || slot.revisionNote || '',
    catatanRevisi: slot.catatan_revisi || slot.revision_note || slot.catatanRevisi || '',
    roleKey: fallbackKey,
  });
}

function mapApiContentToLocal(c) {
  if (!c || typeof c !== 'object') return null;

  const assignedTeam = {};
  const rawTeam = c.assigned_team || c.assignedTeam;
  if (rawTeam && typeof rawTeam === 'object') {
    TEAM_ROLE_DEFS.forEach(def => {
      assignedTeam[def.key] = mapApiSlotToLocal(rawTeam[def.key], def.key);
    });
  } else if (Array.isArray(c.slots)) {
    TEAM_ROLE_DEFS.forEach(def => {
      const matched = c.slots.find(s => s.role_key === def.key || s.roleKey === def.key);
      assignedTeam[def.key] = mapApiSlotToLocal(matched, def.key);
    });
  }

  // Lampirkan top-level `c.attachments[]` dari respons backend ke masing-masing slot divisi sesuai `role_key`
  if (Array.isArray(c.attachments) && c.attachments.length > 0) {
    c.attachments.forEach(att => {
      const rk = String(att?.role_key || att?.roleKey || '').trim();
      const targetSlot = assignedTeam[rk];
      if (!targetSlot) return;
      const aid = att.asset_id || att.id || '';
      const mappedAtt = normalizeAttachmentItem({
        id: aid,
        assetId: aid,
        name: att.file_name || att.name || 'File Media',
        category: detectAssetCategory(att.file_name || att.name || '', att.mime_type || '', att.asset_category || att.media_category || ''),
        sizeLabel: att.size_label || att.sizeLabel || '',
        mimeType: att.mime_type || att.mimeType || '',
        downloadUrl: att.download_url || (aid ? `/api/v1/assets/${encodeURIComponent(aid)}/download` : ''),
        storagePath: att.storage_path || '',
        url: att.external_url || att.download_url || '',
        isServerAsset: true,
      });
      if (!mappedAtt) return;
      if (!Array.isArray(targetSlot.attachments)) targetSlot.attachments = [];
      if (!targetSlot.attachments.some(x => x.id === mappedAtt.id)) {
        targetSlot.attachments.push(mappedAtt);
      }
      if (!targetSlot.mediaId) targetSlot.mediaId = mappedAtt.id;
      if (!targetSlot.mediaName) targetSlot.mediaName = mappedAtt.name;
      if (!targetSlot.mediaCategory) targetSlot.mediaCategory = mappedAtt.category;
      if (!targetSlot.mediaSizeLabel) targetSlot.mediaSizeLabel = mappedAtt.sizeLabel;
    });
  }

  const toIsoYmd = (val) => {
    const m = String(val || '').trim().match(/^(\d{4}-\d{2}-\d{2})/);
    return m ? m[1] : '';
  };
  const pubDate = toIsoYmd(c.pub_date || c.pubDate || c.deadline_date || c.deadline) || getTodayIsoLocal();
  const prodDate = toIsoYmd(c.prod_date || c.prodDate) || pubDate;
  const deadlineDate = toIsoYmd(c.deadline_date || c.deadline) || pubDate;
  const briefText = c.brief_arahan ?? c.brief_notes ?? c.notes ?? '';

  const mapped = {
    id: c.content_id || c.id || `cnt-${Date.now()}`,
    title: c.title || 'Tanpa Judul',
    platform: c.platform_name || c.platform || 'Instagram',
    category: c.category_name || c.category || 'Edukasi',
    status: c.workflow_status || c.status || 'Ide',
    priority: c.priority_level || c.priority || 'Normal',
    prodDate,
    pubDate,
    deadline: deadlineDate,
    date: formatShortDateId(pubDate),
    scheduleDate: formatScheduleTileDate(pubDate),
    owner: c.owner_name || c.owner || 'Helza',
    proposedBy: c.proposed_by || c.proposedBy || '',
    assigneeCopywriter: c.assignee_copywriter || c.assigneeCopywriter || assignedTeam.copywriter?.assignee || '',
    assigneeEditor: c.assignee_editor || c.assigneeEditor || assignedTeam.editor?.assignee || '',
    assignedTeam,
    inspirationUrl: c.inspiration_url || c.inspirationUrl || '',
    rawFootageUrl: c.raw_footage_url || c.rawFootageUrl || '',
    outputUrl: c.output_url || c.outputUrl || '',
    publishedUrl: c.live_post_url || c.published_url || c.publishedUrl || '',
    livePostUrl: c.live_post_url || c.published_url || c.livePostUrl || '',
    brief_arahan: briefText,
    notes: briefText,
    script: c.script_text ?? c.script ?? '',
    caption: c.caption_text ?? c.caption ?? '',
    submissionUrgency: c.submission_urgency || c.submissionUrgency || 'Biasa',
    pendingChairmanReviewRole: c.pending_chairman_review_role || c.pending_chairman_role || c.pendingChairmanReviewRole || '',
    isOverdue: Boolean(c.is_overdue ?? c.isOverdue ?? false),
    isProposal: Boolean(c.is_proposal ?? c.isProposal ?? (c.workflow_status === 'Menunggu ACC Ketua')),
    stageHistory: Array.isArray(c.stage_history || c.stageHistory) ? (c.stage_history || c.stageHistory) : [],
    previousStage: c.previous_stage || c.previousStage || '',
    previousAssignee: c.previous_assignee || c.previousAssignee || '',
  };

  return normalizeContentItem(mapped);
}

export function detectAssetCategory(fileName = '', mimeType = '', fallbackCategory = '') {
  const name = String(fileName || '').trim().toLowerCase();
  const mime = String(mimeType || '').trim().toLowerCase();
  const extMatch = name.match(/\.([a-z0-9]+)$/);
  const ext = extMatch ? extMatch[1] : '';

  if (['mp4', 'mov', 'webm', 'mkv', 'avi', 'm4v', '3gp'].includes(ext) || mime.startsWith('video/')) {
    return 'Video';
  }
  if (['png', 'jpg', 'jpeg', 'webp', 'gif', 'svg', 'bmp', 'heic', 'avif'].includes(ext) || mime.startsWith('image/')) {
    return 'Gambar / Desain';
  }
  if (['mp3', 'wav', 'm4a', 'ogg', 'aac', 'flac', 'opus'].includes(ext) || mime.startsWith('audio/')) {
    return 'Audio / Backsound';
  }
  if (['pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'txt', 'csv', 'ai', 'psd', 'eps', 'zip', 'rar'].includes(ext)
    || mime.includes('pdf') || mime.includes('word') || mime.includes('document') || mime.includes('spreadsheet')) {
    return 'Dokumen';
  }

  const fb = String(fallbackCategory || '').trim();
  if (fb === 'Video') return 'Video';
  if (['Gambar / Desain', 'Desain', 'Gambar'].includes(fb)) return 'Gambar / Desain';
  if (['Audio / Backsound', 'Audio'].includes(fb)) return 'Audio / Backsound';
  if (fb === 'Dokumen') return 'Dokumen';
  return 'Dokumen';
}

function mapApiAssetToLocal(a) {
  if (!a || typeof a !== 'object') return null;
  const fileName = a.file_name || a.name || 'File Media';
  const mimeType = a.mime_type || a.mimeType || '';
  const rawCat = a.asset_category || a.media_category || a.type || a.tag || '';
  const category = detectAssetCategory(fileName, mimeType, rawCat);
  const rawApproved = a.is_approved ?? a.isApproved;
  const isApproved = rawApproved === undefined ? true : (rawApproved === true || rawApproved === 1 || rawApproved === '1');

  return {
    id: a.asset_id || a.id || `ast-${Date.now()}`,
    mediaId: a.media_id || a.mediaId || '',
    contentId: a.content_id || a.contentId || '',
    roleKey: a.role_key || a.roleKey || '',
    name: fileName,
    mimeType,
    type: category,
    size: a.size_label || a.size || 'Server',
    project: a.project_title || a.project || 'Produksi Tim',
    uploader: a.uploader_name || a.uploader || 'Tim Kreatif',
    initials: a.uploader_initials || a.initials || initialsFromName(a.uploader_name || a.uploader || 'TK'),
    date: a.upload_date_label || a.uploaded_label || a.date || 'Hari ini',
    storagePath: a.storage_path || a.storagePath || '',
    downloadUrl: a.download_url || a.downloadUrl || '',
    url: a.external_url || a.download_url || a.storage_path || a.url || '',
    tag: category,
    isApproved,
    isServerAsset: true,
    isIndexedDb: false,
  };
}

function mapApiNotifToLocal(n) {
  if (!n || typeof n !== 'object') return null;
  const rawRead = n.is_read ?? n.read ?? false;
  const isRead = rawRead === true || rawRead === 1 || rawRead === '1';
  return {
    id: n.notification_id || n.id || `ntf-${Date.now()}`,
    type: n.notif_type || n.type || 'task',
    icon: n.icon_glyph || n.icon || '📋',
    title: n.title || 'Notifikasi',
    body: n.body_text || n.body || '',
    time: n.time_label || n.time || 'Baru saja',
    read: isRead,
    route: n.target_route || n.route || 'Alur produksi',
    targetRole: n.target_role || n.targetRole || 'all',
    targetUserId: n.target_user_id || n.targetUserId || null,
    contentId: n.content_id || n.contentId || null,
    createdAt: n.created_at || n.createdAt || '',
  };
}

export function clearNotificationsState() {
  replaceArrayInPlace(notificationsData, []);
}

export function updateContentFull({
  id,
  title,
  platform,
  category,
  prodDate,
  pubDate,
  priority,
  inspirationUrl = '',
  notes = '',
  assignedTeam = null,
}) {
  const item = contentItems.find(c => c.id === id);
  if (!item) return { ok: false, error: 'Konten tidak ditemukan.' };
  normalizeContentItem(item);

  if (title !== undefined) item.title = String(title).trim() || item.title;
  if (platform !== undefined) item.platform = platform;
  if (category !== undefined) item.category = category;
  if (prodDate !== undefined && prodDate) item.prodDate = String(prodDate).trim().slice(0, 10);
  if (pubDate !== undefined && pubDate) {
    const cleanPub = String(pubDate).trim().slice(0, 10);
    item.pubDate = cleanPub;
    item.deadline = cleanPub;
  }
  if (priority !== undefined) item.priority = priority;
  if (inspirationUrl !== undefined) item.inspirationUrl = String(inspirationUrl || '').trim();
  if (notes !== undefined) {
    const cleanNotes = String(notes || '').trim();
    item.brief_arahan = cleanNotes;
    item.notes = cleanNotes;
  }

  if (assignedTeam && typeof assignedTeam === 'object') {
    const prevStageKey = getKetuaStageForItem(item);

    TEAM_ROLE_DEFS.forEach(def => {
      const nextCfg = assignedTeam[def.key];
      const existing = item.assignedTeam[def.key] || normalizeSlotObject({ enabled: false });
      const nextEnabled = Boolean(nextCfg?.enabled);

      if (!nextEnabled) {
        // Divisi dihapus dari jadwal -> nonaktifkan bersih agar hilang dari Manajemen Tugas & Tabel Progres
        item.assignedTeam[def.key] = normalizeSlotObject({
          enabled: false,
          assignee: '',
          done: false,
          status: 'locked',
          deliverable: '',
          linkUrl: '',
          attachments: [],
        });
        if (item.pendingChairmanReviewRole === def.key) {
          item.pendingChairmanReviewRole = '';
        }
      } else {
        existing.enabled = true;
        existing.assignee = String(nextCfg.assignee || existing.assignee || def.label).trim();
        if (!['todo', 'waiting_acc', 'revision', 'done'].includes(existing.status)) {
          existing.status = existing.done ? 'done' : 'locked';
        }
        item.assignedTeam[def.key] = existing;
      }
    });

    item.assigneeCopywriter = item.assignedTeam.copywriter?.enabled
      ? (item.assignedTeam.copywriter.assignee || 'Nadia Putri')
      : '';
    item.assigneeEditor = item.assignedTeam.editor?.enabled
      ? (item.assignedTeam.editor.assignee || 'Raka Pratama')
      : '';

    // Pastikan jika tahap aktif sebelumnya berada pada divisi yang dihapus (atau tidak ada slot aktif),
    // status otomatis berpindah ke divisi aktif berikutnya yang belum selesai (atau Menunggu Review)
    const isFinalStatus = ['Siap Tayang', 'Dipublikasikan', 'Menunggu ACC Ketua'].includes(item.status);
    if (!isFinalStatus) {
      const enabledDefs = TEAM_ROLE_DEFS.filter(d => item.assignedTeam[d.key]?.enabled);
      const nextPendingDef = enabledDefs.find(d => !item.assignedTeam[d.key].done);

      if (!nextPendingDef) {
        item.status = 'Menunggu Review';
      } else {
        // Pastikan divisi aktif pertama yang belum selesai berstatus todo/waiting_acc/revision (bukan locked)
        const pendingSlot = item.assignedTeam[nextPendingDef.key];
        if (!['todo', 'waiting_acc', 'revision'].includes(pendingSlot.status)) {
          pendingSlot.status = 'todo';
        }
        const prevStageRemoved = TEAM_ROLE_DEFS.some(d => d.key === prevStageKey) && !item.assignedTeam[prevStageKey]?.enabled;
        if (prevStageRemoved || !item.assignedTeam[prevStageKey]?.enabled) {
          item.status = nextPendingDef.stageStatus;
        }
      }
    }
  }

  syncDerivedArrays();
  saveWorkspaceState();
  return { ok: true, item };
}

export function hydrateNotificationsFromBackend(notifications) {
  if (!Array.isArray(notifications)) return;
  const mappedNotifs = notifications.map(mapApiNotifToLocal).filter(Boolean);
  replaceArrayInPlace(notificationsData, mappedNotifs);
  saveWorkspaceState();
}

/**
 * Mengatur sesi user aktif dari respons `POST /auth/login` atau `GET /auth/me`.
 */
export function setSessionUserFromBackend(apiUser) {
  const mapped = mapApiUserToLocal(apiUser);
  if (!mapped) return null;

  const existingIdx = usersData.findIndex(u => u.email.toLowerCase() === mapped.email.toLowerCase());
  if (existingIdx !== -1) {
    usersData[existingIdx] = {
      ...usersData[existingIdx],
      ...mapped,
      demoPassword: usersData[existingIdx].demoPassword || '',
    };
  } else {
    usersData.push(mapped);
  }

  currentUser = buildSessionUser(mapped);
  saveSessionState(currentUser);
  saveWorkspaceState();
  return currentUser;
}

/**
 * Menyinkronkan payload live dari Backend REST API ke state lokal aplikasi.
 */
export function hydrateFromBackendPayload({
  users,
  contents,
  options,
  assets,
  notifications,
  chatGroupsList,
  chatMessagesList,
  dmContactsList,
  roomUnreadMap,
  reports,
} = {}) {
  if (Array.isArray(users) && users.length > 0) {
    const mappedUsers = users.map(mapApiUserToLocal).filter(Boolean);
    if (mappedUsers.length > 0) {
      replaceArrayInPlace(usersData, mappedUsers);
    }
  }

  // Lengkapi usersData dari dm_contacts server agar akun non-Ketua (mis. zaza / Editor)
  // tetap melihat seluruh anggota aktif di daftar Pesan Pribadi (DM) & Grup Diskusi
  if (Array.isArray(dmContactsList) && dmContactsList.length > 0) {
    dmContactsList.forEach(entry => {
      const partner = entry?.partner || entry;
      const mapped = mapApiUserToLocal(partner);
      if (!mapped || !mapped.email) return;
      const idx = usersData.findIndex(u => u.email.toLowerCase() === mapped.email.toLowerCase());
      if (idx === -1) {
        usersData.push(mapped);
      } else {
        usersData[idx] = {
          ...usersData[idx],
          id: mapped.id || usersData[idx].id,
          name: mapped.name || usersData[idx].name,
          initials: mapped.initials || usersData[idx].initials,
          role: mapped.role || usersData[idx].role,
          status: mapped.status || usersData[idx].status,
          avatarClass: mapped.avatarClass || usersData[idx].avatarClass,
        };
      }
    });
  }

  if (options && typeof options === 'object') {
    if (Array.isArray(options.platforms)) {
      const defaults = new Set(DEFAULT_PLATFORMS.map(p => p.toLowerCase()));
      customPlatforms = options.platforms
        .map(p => (typeof p === 'string' ? p : p?.platform_name || p?.name || ''))
        .map(p => p.trim())
        .filter(p => p && !defaults.has(p.toLowerCase()));
    }
    if (Array.isArray(options.categories)) {
      const defaults = new Set(DEFAULT_CATEGORIES.map(c => c.toLowerCase()));
      customCategories = options.categories
        .map(c => (typeof c === 'string' ? c : c?.category_name || c?.name || ''))
        .map(c => c.trim())
        .filter(c => c && !defaults.has(c.toLowerCase()));
    }
    if (options.roster && typeof options.roster === 'object') {
      TEAM_ROLE_DEFS.forEach(def => {
        const list = options.roster[def.key];
        if (Array.isArray(list) && list.length > 0) {
          rolePeopleRoster[def.key] = [...new Set(list.map(x => String(typeof x === 'string' ? x : x?.person_name || '').trim()).filter(Boolean))];
        }
      });
    }
    saveDynamicOptions();
  }

  if (Array.isArray(contents)) {
    const mappedContents = contents.map(mapApiContentToLocal).filter(Boolean);
    replaceArrayInPlace(contentItems, mappedContents);
  }

  if (Array.isArray(assets)) {
    const mappedAssets = assets.map(mapApiAssetToLocal).filter(Boolean);
    replaceArrayInPlace(assetsData, mappedAssets);
  }

  // Cross-link assetsData yang memiliki contentId + roleKey ke slot divisi contentItems
  // agar hasil kerja Talent / Editor / Desain Grafis selalu tampil walau endpoint list konten tidak menyertakan attachments[]
  if (assetsData.length > 0 && contentItems.length > 0) {
    assetsData.forEach(ast => {
      if (!ast?.contentId || !ast?.roleKey) return;
      const targetItem = contentItems.find(c => c.id === ast.contentId);
      const targetSlot = targetItem?.assignedTeam?.[ast.roleKey];
      if (!targetSlot) return;
      if (!Array.isArray(targetSlot.attachments)) targetSlot.attachments = [];
      if (!targetSlot.attachments.some(x => x.id === ast.id)) {
        targetSlot.attachments.push({
          id: ast.id,
          assetId: ast.id,
          name: ast.name,
          category: detectAssetCategory(ast.name, ast.mimeType, ast.type),
          sizeLabel: ast.size || '',
          mimeType: ast.mimeType || '',
          downloadUrl: ast.downloadUrl || `/api/v1/assets/${encodeURIComponent(ast.id)}/download`,
          storagePath: ast.storagePath || '',
          url: ast.url || '',
          isServerAsset: true,
        });
      }
      if (!targetSlot.mediaId) targetSlot.mediaId = ast.id;
      if (!targetSlot.mediaName) targetSlot.mediaName = ast.name;
      if (!targetSlot.mediaCategory) targetSlot.mediaCategory = ast.type;
      if (!targetSlot.mediaSizeLabel) targetSlot.mediaSizeLabel = ast.size || '';
    });
  }

  if (Array.isArray(notifications)) {
    const mappedNotifs = notifications.map(mapApiNotifToLocal).filter(Boolean);
    replaceArrayInPlace(notificationsData, mappedNotifs);
  }

  if (Array.isArray(chatGroupsList)) {
    const mappedGroups = chatGroupsList
      .filter(r => (r.room_kind || r.room_type || r.type) === 'group')
      .map(r => ({
        id: r.room_id || r.id,
        name: r.room_name || r.name || 'Grup Diskusi',
        description: r.room_description || r.description || 'Grup diskusi tim',
        memberEmails: Array.isArray(r.member_emails || r.memberEmails) ? (r.member_emails || r.memberEmails) : [],
        createdBy: r.created_by || r.createdBy || '',
      }));
    if (mappedGroups.length > 0) {
      replaceArrayInPlace(chatGroups, mappedGroups);
    }
  }

  if (roomUnreadMap && typeof roomUnreadMap === 'object') {
    setServerChatUnreadMap(roomUnreadMap);
  }

  if (Array.isArray(chatMessagesList)) {
    const activeEmail = String(currentUser?.email || '').trim().toLowerCase();
    const unreadLookup = roomUnreadMap && typeof roomUnreadMap === 'object' ? roomUnreadMap : {};
    const mappedMsgs = chatMessagesList.map(m => {
      const roomId = m.room_id || m.channelId || 'umum-tim';
      const senderEmail = String(m.sender_email || m.senderEmail || '').trim().toLowerCase();
      const rawReaders = Array.isArray(m.read_by_emails || m.readByEmails)
        ? (m.read_by_emails || m.readByEmails).map(e => String(e || '').trim().toLowerCase()).filter(Boolean)
        : [];
      const readerSet = new Set(rawReaders);
      if (senderEmail) readerSet.add(senderEmail);
      // Jika server melaporkan unread_count === 0 untuk room ini, tandai sudah dibaca oleh user aktif
      if (activeEmail && Object.prototype.hasOwnProperty.call(unreadLookup, roomId) && Number(unreadLookup[roomId]) === 0) {
        readerSet.add(activeEmail);
      }
      return {
        id: m.message_id || m.id || `msg-${Date.now()}`,
        channelId: roomId,
        senderId: m.sender_user_id || m.sender_id || m.senderId || 'u-srv',
        senderName: m.sender_name || m.senderName || 'Anggota Tim',
        senderEmail,
        senderInitials: m.sender_initials || m.senderInitials || initialsFromName(m.sender_name || 'AT'),
        senderRole: m.sender_role || m.senderRole || ROLES.COPYWRITER,
        senderAvatarClass: m.sender_avatar_class || m.senderAvatarClass || 'av-sand',
        text: m.body_text || m.message_text || m.text || '',
        timestamp: m.sent_time_label || m.timestamp || formatNowClock(),
        readByEmails: [...readerSet],
      };
    });
    if (mappedMsgs.length > 0) {
      replaceArrayInPlace(chatMessages, mappedMsgs);
      saveChatState();
    }
  }

  if (reports && typeof reports === 'object') {
    if (Array.isArray(reports.by_platform) && reports.by_platform.length > 0) {
      const normalizedPlatforms = reports.by_platform.map(r => ({
        platform: r.platform || r.platform_name || 'Lainnya',
        planned: Number(r.planned ?? r.planned_count ?? 0),
        done: Number(r.done ?? r.done_count ?? 0),
        late: Number(r.late ?? r.late_count ?? 0),
        rate: Number(r.rate ?? r.completion_rate ?? 0),
      }));
      replaceArrayInPlace(reportPlatformData, normalizedPlatforms);
    }
    if (Array.isArray(reports.by_member) && reports.by_member.length > 0) {
      const normalizedMembers = reports.by_member.map(r => ({
        name: r.name || r.member_display || 'Anggota Tim',
        initials: r.initials || initialsFromName(r.name || r.member_display || 'AT'),
        avatarClass: r.avatarClass || r.avatar_class || 'av-sand',
        done: Number(r.done ?? r.done_count ?? 0),
        ontime: Number(r.ontime ?? r.ontime_count ?? 0),
        late: Number(r.late ?? r.late_count ?? 0),
        rate: Number(r.rate ?? r.ontime_rate ?? 0),
      }));
      replaceArrayInPlace(reportMemberData, normalizedMembers);
    }
    if (Array.isArray(reports.by_period) && reports.by_period.length > 0) {
      const normalizedPeriods = reports.by_period.map(r => ({
        period: r.period || r.period_label || '-',
        total: Number(r.total ?? r.total_planned ?? 0),
        done: Number(r.done ?? r.total_done ?? 0),
      }));
      replaceArrayInPlace(reportPeriodData, normalizedPeriods);
    }
  }

  syncDerivedArrays();
  saveWorkspaceState();
}

// Jalankan hidrasi awal (aman di browser maupun Node ESM check)
hydrateCustomRoles();
hydrateFromStorage();
