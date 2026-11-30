/**
 * Akun autentikasi simulasi (Frontend Skeleton) untuk ke-5 peran sesuai Flowchart.
 * Mendukung login menggunakan Email Sekolah maupun NIP / ID Pegawai.
 * Pada fase Backend (TBA), validasi ini digantikan oleh Laravel Auth / Sanctum.
 */
export const AUTH_ACCOUNTS = [
  {
    roleId: 'guru',
    title: 'Guru / Wali Kelas',
    subtitle: 'Input presensi harian per fase/kelas',
    name: 'Ibu Siti Aminah, S.Pd',
    email: 'siti.aminah@sdbhinekas.sch.id',
    nip: '198804122015032001',
    password: 'guru123',
    defaultModule: 'absensi',
    demoLabel: 'Demo Wali Kelas',
    demoChipClass: 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
  },
  {
    roleId: 'uks',
    title: 'UKS',
    subtitle: 'Kelola kualitas kesehatan & tindak lanjut',
    name: 'Ns. Rina Kartika, S.Kep',
    email: 'uks.rina@sdbhinekas.sch.id',
    nip: '199207182019032004',
    password: 'uks123',
    defaultModule: 'rapor_report',
    demoLabel: 'Demo UKS',
    demoChipClass: 'bg-teal-50 text-teal-800 border-teal-200 hover:bg-teal-100'
  },
  {
    roleId: 'manajemen',
    title: 'Manajemen Sekolah',
    subtitle: 'Pantau rekap & 3 komponen rapor terbatas',
    name: 'Drs. Hendra Wijaya',
    email: 'kepsek.hendra@sdbhinekas.sch.id',
    nip: '197103051998021002',
    password: 'manajemen123',
    defaultModule: 'rekap_bulanan',
    demoLabel: 'Demo Kepsek / Manajemen',
    demoChipClass: 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
  },
  {
    roleId: 'admin',
    title: 'Admin Sekolah',
    subtitle: 'Kelola operasional, CSV & administrasi rapor',
    name: 'Bapak Restu Pratama (PIC)',
    email: 'restu.admin@sdbhinekas.sch.id',
    nip: '198511202010011003',
    password: 'admin123',
    defaultModule: 'absensi',
    demoLabel: 'Demo Admin TU (CSV)',
    demoChipClass: 'bg-indigo-50 text-indigo-800 border-indigo-200 hover:bg-indigo-100'
  },
  {
    roleId: 'it',
    title: 'IT',
    subtitle: 'Audit RBAC, keamanan & kontrak Laravel',
    name: 'Tim IT Telkom University',
    email: 'it.support@sdbhinekas.sch.id',
    nip: '202400010005',
    password: 'it123',
    defaultModule: 'rbac_guide',
    demoLabel: 'Demo Tim IT',
    demoChipClass: 'bg-violet-50 text-violet-800 border-violet-200 hover:bg-violet-100'
  }
];
