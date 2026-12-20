/**
 * Konfigurasi RBAC 7 Peran Produksi Supabase, Enum Status Kehadiran,
 * Status UKS, dan Pemetaan Fase Kurikulum Merdeka Sekolah Binekas.
 */

export const ROLES = [
  {
    id: 'admin_it',
    label: 'IT / Manajemen',
    shortLabel: 'IT / Manajemen',
    unit: 'IT & Pengelola Akun Sistem',
    badgeClass: 'bg-slate-100 text-slate-800 border-slate-300',
    dotClass: 'bg-[#0099A8]',
    canAccessAttendance: true,
    canEditAttendance: true,
    canCorrectAttendance: true,
    canImportCsv: true,
    canExportImportCsv: true,
    canImportStudents: true,
    canAddStudent: true,
    canManageSchedule: true,
    canAccessMonthly: true,
    canAccessWeekly: true,
    canAccessRaport: true,
    canAccessLateAlerts: true,
    canAccessHealth: true,
    canEditUksFollowUp: true,
    canSendNotifications: true,
    canViewAuditLogs: true,
    canManageUsers: true,
    canManageCalendar: true,
    isParentPortal: false,
    defaultModule: 'teachers',
    description:
      'Akses penuh seluruh modul aplikasi, manajemen akun pengguna 5 peran, penugasan wali kelas, serta audit log koreksi.'
  },
  {
    id: 'admin_tu',
    label: 'Admin TU / Operator',
    shortLabel: 'Admin TU',
    unit: 'Tata Usaha & Operator Sekolah',
    badgeClass: 'bg-[#F37021]/14 text-[#B54708] border-[#F37021]/35',
    dotClass: 'bg-[#F37021]',
    canAccessAttendance: true,
    canEditAttendance: true,
    canCorrectAttendance: true,
    canImportCsv: true,
    canImportStudents: true,
    canAddStudent: true,
    canManageSchedule: false,
    canAccessMonthly: true,
    canAccessWeekly: true,
    canAccessRaport: false,
    canAccessLateAlerts: true,
    canAccessHealth: true,
    canEditUksFollowUp: true,
    canSendNotifications: true,
    canViewAuditLogs: false,
    canManageUsers: false,
    canManageCalendar: false,
    isParentPortal: false,
    defaultModule: 'absensi_harian',
    description:
      'Mengelola master data siswa (impor CSV), pencatatan & koreksi absensi seluruh kelas, laporan dinas, serta notifikasi orang tua.'
  },
  {
    id: 'manajemen',
    label: 'Kepala Sekolah',
    shortLabel: 'Kepala Sekolah',
    unit: 'Kepala Sekolah & Wakasek',
    badgeClass: 'bg-[#0099A8]/12 text-[#006F7A] border-[#0099A8]/35',
    dotClass: 'bg-[#0099A8]',
    canAccessAttendance: true,
    canEditAttendance: false,
    canCorrectAttendance: true,
    canImportCsv: false,
    canImportStudents: false,
    canAddStudent: false,
    canManageSchedule: false,
    canAccessMonthly: true,
    canAccessWeekly: true,
    canAccessRaport: false,
    canAccessLateAlerts: true,
    canAccessHealth: true,
    canEditUksFollowUp: true,
    canSendNotifications: true,
    canViewAuditLogs: false,
    canManageUsers: false,
    canManageCalendar: false,
    isParentPortal: false,
    defaultModule: 'rekap_bulanan',
    description:
      'Memantau rekap seluruh kelas, peringatan siswa terlambat >= 3x, laporan dinas, koreksi/approval absensi, dan audit log.'
  },
  {
    id: 'tim_kelas',
    label: 'Wali Kelas / Guru',
    shortLabel: 'Wali Kelas / Guru',
    unit: 'Wali Kelas & Guru Pendamping',
    badgeClass: 'bg-[#29ABE2]/12 text-[#0369A1] border-[#29ABE2]/35',
    dotClass: 'bg-[#29ABE2]',
    canAccessAttendance: true,
    canEditAttendance: true,
    canCorrectAttendance: true,
    canImportCsv: false,
    canImportStudents: false,
    canAddStudent: false,
    canManageSchedule: false,
    canAccessMonthly: true,
    canAccessWeekly: true,
    canAccessRaport: false,
    canAccessLateAlerts: true,
    canAccessHealth: true,
    canEditUksFollowUp: true,
    canSendNotifications: true,
    canViewAuditLogs: false,
    canManageUsers: false,
    canManageCalendar: false,
    isParentPortal: false,
    defaultModule: 'absensi_harian',
    description:
      'Mencatat & mengoreksi absensi manual, memantau rekap bulanan, dan mengirim laporan mingguan khusus untuk kelas yang diampu.'
  },
  {
    id: 'keuangan',
    label: 'Bagian Keuangan',
    shortLabel: 'Keuangan',
    unit: 'Administrasi Keuangan Sekolah',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
    dotClass: 'bg-amber-500',
    canAccessAttendance: true,
    canEditAttendance: false,
    canCorrectAttendance: true,
    canImportCsv: false,
    canImportStudents: false,
    canAddStudent: false,
    canManageSchedule: false,
    canAccessMonthly: true,
    canAccessWeekly: true,
    canAccessRaport: false,
    canAccessLateAlerts: false,
    canAccessHealth: false,
    canEditUksFollowUp: false,
    canSendNotifications: true,
    canViewAuditLogs: false,
    canManageUsers: false,
    canManageCalendar: false,
    isParentPortal: false,
    defaultModule: 'weekly_report',
    description:
      'Memantau kehadiran seluruh kelas, melakukan koreksi tertentu dengan alasan tercatat, dan memicu notifikasi WhatsApp orang tua.'
  },
  {
    id: 'uks',
    label: 'Petugas UKS',
    shortLabel: 'UKS',
    unit: 'Unit Kesehatan Sekolah',
    badgeClass: 'bg-[#76BC21]/15 text-[#3F6B0B] border-[#76BC21]/35',
    dotClass: 'bg-[#76BC21]',
    canAccessAttendance: false,
    canEditAttendance: false,
    canCorrectAttendance: false,
    canImportCsv: false,
    canImportStudents: false,
    canAddStudent: false,
    canManageSchedule: false,
    canAccessMonthly: false,
    canAccessWeekly: false,
    canAccessRaport: false,
    canAccessLateAlerts: false,
    canAccessHealth: true,
    canEditUksFollowUp: true,
    canSendNotifications: true,
    canViewAuditLogs: false,
    canManageUsers: false,
    canManageCalendar: false,
    isParentPortal: false,
    defaultModule: 'rapor_report',
    description:
      'Memantau data siswa sakit, memperbarui catatan kesehatan serta tindak lanjut UKS, dan mengirim info kesehatan ke orang tua via WhatsApp.'
  },
  {
    id: 'orang_tua',
    label: 'Orang Tua / Wali',
    shortLabel: 'Orang Tua',
    unit: 'Portal Keluarga Sekolah Binekas',
    badgeClass: 'bg-[#0099A8]/10 text-[#006F7A] border-[#0099A8]/30',
    dotClass: 'bg-[#0099A8]',
    canAccessAttendance: false,
    canEditAttendance: false,
    canCorrectAttendance: false,
    canImportCsv: false,
    canImportStudents: false,
    canAddStudent: false,
    canManageSchedule: false,
    canAccessMonthly: false,
    canAccessWeekly: false,
    canAccessRaport: true,
    canAccessLateAlerts: false,
    canAccessHealth: false,
    canEditUksFollowUp: false,
    canSendNotifications: false,
    canViewAuditLogs: false,
    canManageUsers: false,
    isParentPortal: true,
    defaultModule: 'parent_portal',
    description:
      'Portal orang tua untuk memantau profil, riwayat kehadiran harian, laporan mingguan, dan notifikasi ananda.'
  }
];

export const ROLE_MAP = Object.fromEntries(ROLES.map((r) => [r.id, r]));

export function getRoleConfig(roleId) {
  return ROLE_MAP[roleId] || ROLE_MAP.orang_tua;
}

/**
 * Daftar 5 peran pengguna pada halaman login.
 */
export const LOGIN_ROLE_CARDS = [
  { roleId: 'orang_tua', label: 'Orang Tua', note: 'Portal Keluarga & Kehadiran Anak' },
  { roleId: 'tim_kelas', label: 'Wali Kelas / Guru', note: 'Input Absensi & Rekap Kelas' },
  { roleId: 'uks', label: 'UKS', note: 'Kesehatan & Tindak Lanjut UKS' },
  { roleId: 'admin_it', label: 'IT / Manajemen', note: 'Pengelola Sistem, Jadwal & Akun' },
  { roleId: 'manajemen', label: 'Kepala Sekolah', note: 'Pemantauan & Persetujuan Sekolah' }
];

export const LOGIN_ROLE_IDS = ['orang_tua', 'tim_kelas', 'uks', 'admin_it', 'manajemen'];
export const LOGIN_ROLE_OPTIONS = LOGIN_ROLE_IDS.map((id) =>
  ROLES.find((r) => r.id === id)
).filter(Boolean);

/**
 * Pemetaan ENUM public.academic_phase
 */
export const PHASE_OPTIONS = [
  { id: 'fase_a', label: 'Fase A (Kelas 1–2)', shortLabel: 'Fase A', color: 'lime' },
  { id: 'fase_b', label: 'Fase B (Kelas 3–4)', shortLabel: 'Fase B', color: 'teal' },
  { id: 'fase_c', label: 'Fase C (Kelas 5–6)', shortLabel: 'Fase C', color: 'sky' }
];

export const PHASE_LABELS = Object.fromEntries(PHASE_OPTIONS.map((p) => [p.id, p.label]));
export const PHASE_SHORT_LABELS = Object.fromEntries(PHASE_OPTIONS.map((p) => [p.id, p.shortLabel]));

export function formatPhaseLabel(phase) {
  return PHASE_LABELS[phase] || phase || '-';
}

/**
 * Pemetaan ENUM public.attendance_status:
 * hadir | terlambat | sakit | izin | alpa | pulang_awal
 */
export const STATUS_OPTIONS = ['hadir', 'terlambat', 'sakit', 'izin', 'alpa', 'pulang_awal'];

export const STATUS_STYLE = {
  hadir: {
    value: 'hadir',
    label: 'Hadir',
    shortLabel: 'Hadir',
    code: 'H',
    active: 'bg-[#76BC21] text-white border-[#76BC21] shadow-xs',
    idle: 'bg-white text-slate-600 border-slate-200 hover:border-[#76BC21] hover:bg-[#76BC21]/10 hover:text-[#3F6B0B]',
    badge: 'bg-[#76BC21]/15 text-[#3F6B0B] border-[#76BC21]/35'
  },
  terlambat: {
    value: 'terlambat',
    label: 'Terlambat',
    shortLabel: 'Telat',
    code: 'T',
    active: 'bg-[#F37021] text-white border-[#F37021] shadow-xs',
    idle: 'bg-white text-slate-600 border-slate-200 hover:border-[#F37021] hover:bg-[#F37021]/10 hover:text-[#B54708]',
    badge: 'bg-[#F37021]/15 text-[#B54708] border-[#F37021]/35'
  },
  sakit: {
    value: 'sakit',
    label: 'Sakit',
    shortLabel: 'Sakit',
    code: 'S',
    active: 'bg-[#E31E24] text-white border-[#E31E24] shadow-xs',
    idle: 'bg-white text-slate-600 border-slate-200 hover:border-[#E31E24] hover:bg-[#E31E24]/10 hover:text-[#B91C1C]',
    badge: 'bg-[#E31E24]/12 text-[#B91C1C] border-[#E31E24]/30'
  },
  izin: {
    value: 'izin',
    label: 'Izin',
    shortLabel: 'Izin',
    code: 'I',
    active: 'bg-[#29ABE2] text-white border-[#29ABE2] shadow-xs',
    idle: 'bg-white text-slate-600 border-slate-200 hover:border-[#29ABE2] hover:bg-[#29ABE2]/10 hover:text-[#0369A1]',
    badge: 'bg-[#29ABE2]/15 text-[#0369A1] border-[#29ABE2]/35'
  },
  alpa: {
    value: 'alpa',
    label: 'Alpa',
    shortLabel: 'Alpa',
    code: 'A',
    active: 'bg-[#B91C1C] text-white border-[#B91C1C] shadow-xs',
    idle: 'bg-white text-slate-600 border-slate-200 hover:border-[#E31E24] hover:bg-[#E31E24]/10 hover:text-[#991B1B]',
    badge: 'bg-rose-50 text-[#991B1B] border-rose-200'
  },
  pulang_awal: {
    value: 'pulang_awal',
    label: 'Pulang Awal',
    shortLabel: 'Pulang',
    code: 'P',
    active: 'bg-[#0099A8] text-white border-[#0099A8] shadow-xs',
    idle: 'bg-white text-slate-600 border-slate-200 hover:border-[#0099A8] hover:bg-[#0099A8]/10 hover:text-[#006F7A]',
    badge: 'bg-[#0099A8]/12 text-[#006F7A] border-[#0099A8]/35'
  },
  belum_diabsen: {
    value: 'belum_diabsen',
    label: 'Belum Diabsen',
    shortLabel: 'Belum',
    code: '-',
    active: 'bg-slate-600 text-white border-slate-600',
    idle: 'bg-slate-50 text-slate-500 border-slate-200',
    badge: 'bg-slate-100 text-slate-600 border-slate-200'
  }
};

/**
 * Menormalkan input status UI atau CSV (misalnya "Alfa", "Pulang Awal", "hadir")
 * ke nilai ENUM public.attendance_status pada PostgreSQL.
 */
export function normalizeAttendanceStatus(raw) {
  const clean = String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '_');

  if (!clean) return null;
  if (clean === 'hadir' || clean === 'h') return 'hadir';
  if (clean === 'terlambat' || clean === 'telat' || clean === 't') return 'terlambat';
  if (clean === 'sakit' || clean === 's') return 'sakit';
  if (clean === 'izin' || clean === 'i') return 'izin';
  if (clean === 'alpa' || clean === 'alfa' || clean === 'a') return 'alpa';
  if (clean === 'pulang_awal' || clean === 'pulangawal' || clean === 'izin_setengah_hari' || clean === 'p') {
    return 'pulang_awal';
  }
  return null;
}

export function getStatusMeta(status) {
  if (!status) return STATUS_STYLE.belum_diabsen;
  const key = normalizeAttendanceStatus(status) || status;
  return STATUS_STYLE[key] || STATUS_STYLE.belum_diabsen;
}

/**
 * Pemetaan ENUM public.uks_followup_status:
 * tidak_perlu | perlu_pemantauan | dalam_penanganan | sudah_ditangani
 */
export const UKS_STATUS_OPTIONS = [
  'perlu_pemantauan',
  'dalam_penanganan',
  'sudah_ditangani',
  'tidak_perlu'
];

export const UKS_STATUS_META = {
  tidak_perlu: {
    value: 'tidak_perlu',
    label: 'Tidak Perlu',
    badgeClass: 'bg-slate-100 text-slate-600 border-slate-200'
  },
  perlu_pemantauan: {
    value: 'perlu_pemantauan',
    label: 'Perlu Pemantauan',
    badgeClass: 'bg-[#F37021]/15 text-[#B54708] border-[#F37021]/35'
  },
  dalam_penanganan: {
    value: 'dalam_penanganan',
    label: 'Dalam Penanganan UKS',
    badgeClass: 'bg-[#E31E24]/12 text-[#B91C1C] border-[#E31E24]/30'
  },
  sudah_ditangani: {
    value: 'sudah_ditangani',
    label: 'Sudah Ditangani',
    badgeClass: 'bg-[#76BC21]/15 text-[#3F6B0B] border-[#76BC21]/35'
  }
};

export function getUksStatusMeta(status) {
  return UKS_STATUS_META[status] || UKS_STATUS_META.tidak_perlu;
}

export const INPUT_METHOD_LABELS = {
  manual: 'Input Manual',
  qr_code: 'Input Manual'
};

export const ACADEMIC_YEAR_OPTIONS = [
  '2026-2027',
  '2025-2026',
  '2024-2025'
];

export const SEMESTER_OPTIONS = [
  { id: 'semua', label: 'Semua Semester' },
  { id: '1', label: 'Semester 1 (Ganjil • Jul–Des)' },
  { id: '2', label: 'Semester 2 (Genap • Jan–Jun)' }
];

/**
 * Pemetaan ENUM public.calendar_event_type untuk Kalender Akademik.
 */
export const CALENDAR_EVENT_TYPES = [
  {
    id: 'libur_nasional',
    label: 'Libur Nasional',
    defaultSchoolDay: false,
    badgeClass: 'bg-[#E31E24]/12 text-[#B91C1C] border-[#E31E24]/30'
  },
  {
    id: 'cuti_bersama',
    label: 'Cuti Bersama',
    defaultSchoolDay: false,
    badgeClass: 'bg-[#F37021]/15 text-[#B54708] border-[#F37021]/35'
  },
  {
    id: 'libur_sekolah',
    label: 'Libur Sekolah',
    defaultSchoolDay: false,
    badgeClass: 'bg-rose-50 text-[#991B1B] border-rose-200'
  },
  {
    id: 'kegiatan_khusus',
    label: 'Kegiatan Khusus',
    defaultSchoolDay: true,
    badgeClass: 'bg-[#0099A8]/12 text-[#006F7A] border-[#0099A8]/30'
  },
  {
    id: 'ujian',
    label: 'Ujian / Penilaian',
    defaultSchoolDay: true,
    badgeClass: 'bg-[#29ABE2]/15 text-[#0369A1] border-[#29ABE2]/35'
  }
];

export const CALENDAR_EVENT_TYPE_MAP = Object.fromEntries(
  CALENDAR_EVENT_TYPES.map((t) => [t.id, t])
);

export function getCalendarEventMeta(eventType) {
  return CALENDAR_EVENT_TYPE_MAP[eventType] || CALENDAR_EVENT_TYPES[2];
}

/**
 * Standar semester kalender akademik Indonesia:
 * Semester 1 (Ganjil): Juli (7) – Desember (12)
 * Semester 2 (Genap): Januari (1) – Juni (6)
 */
export function getSemesterFromMonthNumber(monthNumber) {
  const m = Number(monthNumber);
  return m >= 7 ? 1 : 2;
}

export function getRecentMonthOptions(count = 6) {
  const result = [];
  const now = new Date();
  for (let i = 0; i < count; i++) {
    const dt = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const id = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
    const label = new Intl.DateTimeFormat('id-ID', {
      month: 'long',
      year: 'numeric'
    }).format(dt);
    result.push({ id, label });
  }
  return result;
}
