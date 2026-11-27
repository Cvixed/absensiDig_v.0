/**
 * Konfigurasi RBAC, Fase Kurikulum, Status Kehadiran, dan Menu Navigasi.
 * Kebijakan Akses Terbatas (3 Komponen Rapor/Report):
 * Hanya UKS, Manajemen Sekolah, Admin Sekolah, dan IT yang diizinkan mengakses
 * data Kualitas Kesehatan, Keterlambatan, dan Laporan Dinas.
 */
export const ROLES = [
  {
    id: 'guru',
    label: 'Guru / Wali Kelas',
    shortLabel: 'Guru',
    userName: 'Ibu Siti Aminah, S.Pd',
    unit: 'Wali Kelas Fase B (4A)',
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-300',
    dotClass: 'bg-slate-500',
    canAccessRestricted: false,
    canEditAttendance: true,
    canImportCsv: false,
    canEditUksFollowUp: false,
    description:
      'Akses standar untuk input absensi harian per fase/kelas, rekap bulanan, dan Weekly Report orang tua. Tidak memiliki akses ke 3 komponen terbatas Rapor/Report.'
  },
  {
    id: 'uks',
    label: 'UKS',
    shortLabel: 'UKS',
    userName: 'Ns. Rina Kartika, S.Kep',
    unit: 'Unit Kesehatan Sekolah',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    dotClass: 'bg-emerald-500',
    canAccessRestricted: true,
    canEditAttendance: false,
    canImportCsv: false,
    canEditUksFollowUp: true,
    description:
      'Termasuk kelompok akses terbatas dengan fokus utama pengelolaan & tindak lanjut data Kualitas Kesehatan siswa serta pemantauan laporan terkait.'
  },
  {
    id: 'manajemen',
    label: 'Manajemen Sekolah',
    shortLabel: 'Manajemen',
    userName: 'Drs. Hendra Wijaya',
    unit: 'Kepala Sekolah & Wakasek',
    badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    dotClass: 'bg-indigo-600',
    canAccessRestricted: true,
    canEditAttendance: true,
    canImportCsv: true,
    canEditUksFollowUp: true,
    description:
      'Akses penuh seluruh rekapitulasi bulanan, Weekly Report, serta 3 komponen terbatas Rapor/Report untuk evaluasi & pelaporan Dinas Pendidikan.'
  },
  {
    id: 'admin',
    label: 'Admin Sekolah',
    shortLabel: 'Admin',
    userName: 'Bapak Restu Pratama (PIC)',
    unit: 'Tata Usaha & Operator',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
    dotClass: 'bg-amber-500',
    canAccessRestricted: true,
    canEditAttendance: true,
    canImportCsv: true,
    canEditUksFollowUp: true,
    description:
      'Akses penuh operasional aplikasi, input massal / Import-Export CSV, manajemen administrasi rapor, dan 3 komponen akses terbatas.'
  },
  {
    id: 'it',
    label: 'IT',
    shortLabel: 'IT',
    userName: 'Tim IT Telkom University',
    unit: 'Dukungan Sistem & Keamanan',
    badgeClass: 'bg-violet-50 text-violet-700 border-violet-200',
    dotClass: 'bg-violet-600',
    canAccessRestricted: true,
    canEditAttendance: true,
    canImportCsv: true,
    canEditUksFollowUp: true,
    description:
      'Akses penuh seluruh modul aplikasi, audit matriks Role-Based Access Control (RBAC), dan inspeksi kontrak API / Inertia Routes Laravel.'
  }
];

export const FASE_CONFIG = [
  { id: 'Fase A', label: 'Fase A (Kelas 1–2)', classes: ['1A', '2A'], color: 'emerald' },
  { id: 'Fase B', label: 'Fase B (Kelas 3–4)', classes: ['3A', '4A'], color: 'indigo' },
  { id: 'Fase C', label: 'Fase C (Kelas 5–6)', classes: ['5A', '6A'], color: 'sky' }
];

export const ALL_CLASSES = ['1A', '2A', '3A', '4A', '5A', '6A'];

export const CLASS_META = {
  '1A': { fase: 'Fase A', wali: 'Ibu Ratna Sari, S.Pd' },
  '2A': { fase: 'Fase A', wali: 'Ibu Dewi Anggraeni, S.Pd' },
  '3A': { fase: 'Fase B', wali: 'Bapak Agus Santoso, S.Pd' },
  '4A': { fase: 'Fase B', wali: 'Ibu Siti Aminah, S.Pd' },
  '5A': { fase: 'Fase C', wali: 'Ibu Wahyu Lestari, S.Pd' },
  '6A': { fase: 'Fase C', wali: 'Bapak Dedi Kurniawan, S.Pd' }
};

export const MONTH_OPTIONS = [
  { id: '2026-11', label: 'November 2026', effectiveDays: 20 },
  { id: '2026-10', label: 'Oktober 2026', effectiveDays: 22 },
  { id: '2026-09', label: 'September 2026', effectiveDays: 21 }
];

export const STATUS_OPTIONS = ['Hadir', 'Terlambat', 'Sakit', 'Izin', 'Alfa'];

export const STATUS_STYLE = {
  Hadir: {
    code: 'H',
    active: 'bg-emerald-600 text-white border-emerald-600 shadow-xs',
    idle: 'bg-white text-slate-600 border-slate-200 hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-700',
    badge: 'bg-emerald-50 text-emerald-700 border-emerald-200'
  },
  Terlambat: {
    code: 'T',
    active: 'bg-amber-500 text-white border-amber-500 shadow-xs',
    idle: 'bg-white text-slate-600 border-slate-200 hover:border-amber-300 hover:bg-amber-50 hover:text-amber-700',
    badge: 'bg-amber-50 text-amber-700 border-amber-200'
  },
  Sakit: {
    code: 'S',
    active: 'bg-orange-500 text-white border-orange-500 shadow-xs',
    idle: 'bg-white text-slate-600 border-slate-200 hover:border-orange-300 hover:bg-orange-50 hover:text-orange-700',
    badge: 'bg-orange-50 text-orange-700 border-orange-200'
  },
  Izin: {
    code: 'I',
    active: 'bg-sky-600 text-white border-sky-600 shadow-xs',
    idle: 'bg-white text-slate-600 border-slate-200 hover:border-sky-300 hover:bg-sky-50 hover:text-sky-700',
    badge: 'bg-sky-50 text-sky-700 border-sky-200'
  },
  Alfa: {
    code: 'A',
    active: 'bg-rose-600 text-white border-rose-600 shadow-xs',
    idle: 'bg-white text-slate-600 border-slate-200 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700',
    badge: 'bg-rose-50 text-rose-700 border-rose-200'
  },
  'Belum Diabsen': {
    code: '-',
    active: 'bg-slate-600 text-white border-slate-600',
    idle: 'bg-slate-50 text-slate-500 border-slate-200',
    badge: 'bg-slate-100 text-slate-500 border-slate-200'
  }
};
