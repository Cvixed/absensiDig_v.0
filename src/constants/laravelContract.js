/**
 * Kontrak Endpoint Laravel + Inertia.js (Siap Fase Backend - TBA)
 * dan Matriks RBAC sesuai Flowchart Digitalisasi Absensi Sekolah.
 */
export const LARAVEL_ROUTES_SPEC = [
  {
    stage: 'Auth',
    method: 'POST',
    path: '/login',
    controller: 'AuthenticatedSessionController@store',
    middleware: 'guest',
    desc: 'Autentikasi pengguna (Email Sekolah atau NIP + Kata Sandi) dan pemuatan peran RBAC.'
  },
  {
    stage: 'Auth',
    method: 'POST',
    path: '/logout',
    controller: 'AuthenticatedSessionController@destroy',
    middleware: 'auth',
    desc: 'Mengakhiri sesi pengguna yang sedang aktif.'
  },
  {
    stage: 'Tahap 1 & 2',
    method: 'GET',
    path: '/attendance',
    controller: 'AttendanceController@index',
    middleware: 'auth, role:guru,uks,manajemen,admin,it',
    desc: 'Memuat daftar siswa berdasarkan filter Fase (A/B/C), Kelas, dan Tanggal.'
  },
  {
    stage: 'Tahap 2',
    method: 'POST',
    path: '/attendance/bulk',
    controller: 'AttendanceController@storeBulk',
    middleware: 'auth, role:guru,manajemen,admin,it',
    desc: 'Menyimpan absensi harian massal (H/T/S/I/A, late_minutes, health_note) dengan upsert (student_id, date).'
  },
  {
    stage: 'Tahap 2',
    method: 'POST',
    path: '/attendance/import-csv',
    controller: 'AttendanceCsvController@import',
    middleware: 'auth, role:manajemen,admin,it',
    desc: 'Validasi server-side & impor file CSV presensi harian (spatie/simple-excel).'
  },
  {
    stage: 'Tahap 3',
    method: 'GET',
    path: '/reports/monthly',
    controller: 'MonthlyRecapController@index',
    middleware: 'auth, role:guru,uks,manajemen,admin,it',
    desc: 'Agregasi rekapitulasi absensi bulanan per Fase/Kelas + endpoint ?export=csv.'
  },
  {
    stage: 'Tahap 4A',
    method: 'GET',
    path: '/reports/weekly',
    controller: 'WeeklyReportController@index',
    middleware: 'auth, role:guru,uks,manajemen,admin,it',
    desc: 'Menghasilkan ringkasan kehadiran mingguan (Minggu 1–4) & format pesan orang tua.'
  },
  {
    stage: 'Tahap 4B & 5',
    method: 'GET',
    path: '/reports/rapor/{component}',
    controller: 'RaporReportController@show',
    middleware: 'auth, role:uks,manajemen,admin,it',
    desc: 'Akses terbatas 3 komponen: kesehatan | keterlambatan | dinas. Mengembalikan 403 Forbidden untuk Guru.'
  },
  {
    stage: 'Tahap 5 (UKS)',
    method: 'PATCH',
    path: '/reports/rapor/kesehatan/{student}/follow-up',
    controller: 'HealthFollowUpController@update',
    middleware: 'auth, role:uks,manajemen,admin,it',
    desc: 'Memperbarui status tindak lanjut UKS (Perlu Pemantauan / Sudah Ditangani).'
  }
];

export const RBAC_MATRIX = [
  {
    module: '1–2. Absensi Awal & Input Aplikasi (Per Fase)',
    guru: 'Penuh (Input)',
    uks: 'Lihat',
    manajemen: 'Penuh',
    admin: 'Penuh + CSV',
    it: 'Penuh'
  },
  {
    module: '3. Rekap Bulanan & Export CSV',
    guru: 'Penuh',
    uks: 'Lihat',
    manajemen: 'Penuh',
    admin: 'Penuh',
    it: 'Penuh'
  },
  {
    module: '4A. Weekly Report (Laporan Orang Tua)',
    guru: 'Penuh',
    uks: 'Lihat',
    manajemen: 'Penuh',
    admin: 'Penuh',
    it: 'Penuh'
  },
  {
    module: '4B/5. Kualitas Kesehatan (Akses Terbatas)',
    guru: 'Ditolak (403)',
    uks: 'Penuh (Tindak Lanjut)',
    manajemen: 'Penuh',
    admin: 'Penuh',
    it: 'Penuh'
  },
  {
    module: '4B/5. Data Keterlambatan (Akses Terbatas)',
    guru: 'Ditolak (403)',
    uks: 'Lihat (Terbatas)',
    manajemen: 'Penuh',
    admin: 'Penuh',
    it: 'Penuh'
  },
  {
    module: '4B/5. Laporan Dinas (Akses Terbatas)',
    guru: 'Ditolak (403)',
    uks: 'Lihat (Terbatas)',
    manajemen: 'Penuh',
    admin: 'Penuh',
    it: 'Penuh'
  },
  {
    module: '6. Pengaturan RBAC & Kontrak API Laravel',
    guru: 'Ringkasan',
    uks: 'Ringkasan',
    manajemen: 'Audit',
    admin: 'Audit',
    it: 'Penuh (Konfigurasi)'
  }
];

export const FLOW_STEPS = [
  { step: '1', title: 'Absensi Awal', desc: 'Pencatatan per Level / Fase (A, B, C)', target: 'absensi' },
  { step: '2', title: 'Input Aplikasi', desc: 'Input cepat HP/Laptop & Import CSV', target: 'absensi' },
  { step: '3', title: 'Rekap Bulanan', desc: 'Olah data kehadiran tiap bulan', target: 'rekap_bulanan' },
  { step: '4A', title: 'Weekly Report', desc: 'Laporan mingguan ke orang tua', target: 'weekly_report' },
  { step: '4B–5', title: 'Rapor / Report', desc: 'Kesehatan, Terlambat, Dinas', target: 'rapor_report' },
  { step: '6', title: 'Hak Akses RBAC', desc: 'UKS, Manajemen, Admin, IT', target: 'rbac_guide' }
];
