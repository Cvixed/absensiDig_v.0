import { DEFAULT_TODAY } from '../utils/formatters';

/**
 * Data simulasi awal (Mock Data) untuk rangka frontend.
 * Akan digantikan oleh response API / Inertia props dari backend Laravel (TBA).
 *
 * 18 siswa tersebar merata di Fase A (1A, 2A), Fase B (3A, 4A), dan Fase C (5A, 6A).
 */
export const INITIAL_STUDENTS = [
  // FASE A — Kelas 1A
  {
    id: 'st-1', nisn: '0181001001', name: 'Alvaro Kenzo Pratama', gender: 'L', fase: 'Fase A', className: '1A',
    parentName: 'Bpk. Eko Pratama', parentPhone: '0812-1001-0001',
    priorMonth: { hadir: 18, terlambat: 1, lateMinutes: 10, sakit: 0, izin: 0, alfa: 0, healthNotes: [], uksStatus: 'Tidak Perlu' },
    weeklyPrior: { 1: { H: 5, T: 0, S: 0, I: 0, A: 0 }, 2: { H: 4, T: 1, S: 0, I: 0, A: 0 }, 3: { H: 5, T: 0, S: 0, I: 0, A: 0 }, 4: { H: 4, T: 0, S: 0, I: 0, A: 0 } }
  },
  {
    id: 'st-2', nisn: '0181001002', name: 'Aqila Zahra Putri', gender: 'P', fase: 'Fase A', className: '1A',
    parentName: 'Ibu Nita Putri', parentPhone: '0813-1001-0002',
    priorMonth: { hadir: 16, terlambat: 0, lateMinutes: 0, sakit: 2, izin: 1, alfa: 0, healthNotes: ['Demam ringan & batuk (surat orang tua)'], uksStatus: 'Sudah Ditangani' },
    weeklyPrior: { 1: { H: 5, T: 0, S: 0, I: 0, A: 0 }, 2: { H: 3, T: 0, S: 2, I: 0, A: 0 }, 3: { H: 4, T: 0, S: 0, I: 1, A: 0 }, 4: { H: 4, T: 0, S: 0, I: 0, A: 0 } }
  },
  {
    id: 'st-3', nisn: '0181001003', name: 'Bima Aryo Wibowo', gender: 'L', fase: 'Fase A', className: '1A',
    parentName: 'Bpk. Agung Wibowo', parentPhone: '0856-1001-0003',
    priorMonth: { hadir: 17, terlambat: 2, lateMinutes: 25, sakit: 0, izin: 0, alfa: 0, healthNotes: [], uksStatus: 'Tidak Perlu' },
    weeklyPrior: { 1: { H: 4, T: 1, S: 0, I: 0, A: 0 }, 2: { H: 5, T: 0, S: 0, I: 0, A: 0 }, 3: { H: 4, T: 1, S: 0, I: 0, A: 0 }, 4: { H: 4, T: 0, S: 0, I: 0, A: 0 } }
  },

  // FASE A — Kelas 2A
  {
    id: 'st-4', nisn: '0172002001', name: 'Citra Ayu Lestari', gender: 'P', fase: 'Fase A', className: '2A',
    parentName: 'Ibu Dewi Lestari', parentPhone: '0812-2002-0001',
    priorMonth: { hadir: 19, terlambat: 0, lateMinutes: 0, sakit: 0, izin: 0, alfa: 0, healthNotes: [], uksStatus: 'Tidak Perlu' },
    weeklyPrior: { 1: { H: 5, T: 0, S: 0, I: 0, A: 0 }, 2: { H: 5, T: 0, S: 0, I: 0, A: 0 }, 3: { H: 5, T: 0, S: 0, I: 0, A: 0 }, 4: { H: 4, T: 0, S: 0, I: 0, A: 0 } }
  },
  {
    id: 'st-5', nisn: '0172002002', name: 'Daffa Rizki Kurniawan', gender: 'L', fase: 'Fase A', className: '2A',
    parentName: 'Bpk. Joko Kurniawan', parentPhone: '0857-2002-0002',
    priorMonth: { hadir: 15, terlambat: 2, lateMinutes: 30, sakit: 0, izin: 0, alfa: 2, healthNotes: [], uksStatus: 'Tidak Perlu' },
    weeklyPrior: { 1: { H: 4, T: 1, S: 0, I: 0, A: 0 }, 2: { H: 4, T: 0, S: 0, I: 0, A: 1 }, 3: { H: 3, T: 1, S: 0, I: 0, A: 1 }, 4: { H: 4, T: 0, S: 0, I: 0, A: 0 } }
  },
  {
    id: 'st-6', nisn: '0172002003', name: 'Fathia Nur Rahma', gender: 'P', fase: 'Fase A', className: '2A',
    parentName: 'Ibu Laila Rahma', parentPhone: '0813-2002-0003',
    priorMonth: { hadir: 17, terlambat: 0, lateMinutes: 0, sakit: 2, izin: 0, alfa: 0, healthNotes: ['Sakit perut & mual saat jam istirahat'], uksStatus: 'Perlu Pemantauan' },
    weeklyPrior: { 1: { H: 5, T: 0, S: 0, I: 0, A: 0 }, 2: { H: 5, T: 0, S: 0, I: 0, A: 0 }, 3: { H: 4, T: 0, S: 1, I: 0, A: 0 }, 4: { H: 3, T: 0, S: 1, I: 0, A: 0 } }
  },

  // FASE B — Kelas 3A
  {
    id: 'st-7', nisn: '0163003001', name: 'Gilang Ramadhan', gender: 'L', fase: 'Fase B', className: '3A',
    parentName: 'Bpk. Surya Ramadhan', parentPhone: '0815-3003-0001',
    priorMonth: { hadir: 18, terlambat: 0, lateMinutes: 0, sakit: 1, izin: 0, alfa: 0, healthNotes: ['Flu & pilek ringan'], uksStatus: 'Sudah Ditangani' },
    weeklyPrior: { 1: { H: 5, T: 0, S: 0, I: 0, A: 0 }, 2: { H: 4, T: 0, S: 1, I: 0, A: 0 }, 3: { H: 5, T: 0, S: 0, I: 0, A: 0 }, 4: { H: 4, T: 0, S: 0, I: 0, A: 0 } }
  },
  {
    id: 'st-8', nisn: '0163003002', name: 'Hana Salsabila', gender: 'P', fase: 'Fase B', className: '3A',
    parentName: 'Ibu Ratna Sari', parentPhone: '0812-3003-0002',
    priorMonth: { hadir: 18, terlambat: 1, lateMinutes: 10, sakit: 0, izin: 0, alfa: 0, healthNotes: [], uksStatus: 'Tidak Perlu' },
    weeklyPrior: { 1: { H: 5, T: 0, S: 0, I: 0, A: 0 }, 2: { H: 5, T: 0, S: 0, I: 0, A: 0 }, 3: { H: 4, T: 1, S: 0, I: 0, A: 0 }, 4: { H: 4, T: 0, S: 0, I: 0, A: 0 } }
  },
  {
    id: 'st-9', nisn: '0163003003', name: 'Iqbal Maulana', gender: 'L', fase: 'Fase B', className: '3A',
    parentName: 'Bpk. Hasan Maulana', parentPhone: '0852-3003-0003',
    priorMonth: { hadir: 16, terlambat: 0, lateMinutes: 0, sakit: 0, izin: 2, alfa: 1, healthNotes: [], uksStatus: 'Tidak Perlu' },
    weeklyPrior: { 1: { H: 4, T: 0, S: 0, I: 1, A: 0 }, 2: { H: 5, T: 0, S: 0, I: 0, A: 0 }, 3: { H: 4, T: 0, S: 0, I: 1, A: 0 }, 4: { H: 3, T: 0, S: 0, I: 0, A: 1 } }
  },

  // FASE B — Kelas 4A (Kelas Demo Utama)
  {
    id: 'st-10', nisn: '0154004001', name: 'Aditya Pratama', gender: 'L', fase: 'Fase B', className: '4A',
    parentName: 'Bpk. Budi Pratama', parentPhone: '0812-4004-0001',
    priorMonth: { hadir: 19, terlambat: 0, lateMinutes: 0, sakit: 0, izin: 0, alfa: 0, healthNotes: [], uksStatus: 'Tidak Perlu' },
    weeklyPrior: { 1: { H: 5, T: 0, S: 0, I: 0, A: 0 }, 2: { H: 5, T: 0, S: 0, I: 0, A: 0 }, 3: { H: 5, T: 0, S: 0, I: 0, A: 0 }, 4: { H: 4, T: 0, S: 0, I: 0, A: 0 } }
  },
  {
    id: 'st-11', nisn: '0154004002', name: 'Aisyah Nur Rahmawati', gender: 'P', fase: 'Fase B', className: '4A',
    parentName: 'Ibu Nurul Huda', parentPhone: '0813-4004-0002',
    priorMonth: { hadir: 17, terlambat: 0, lateMinutes: 0, sakit: 2, izin: 0, alfa: 0, healthNotes: ['Demam 38°C & pusing (cek UKS)'], uksStatus: 'Perlu Pemantauan' },
    weeklyPrior: { 1: { H: 5, T: 0, S: 0, I: 0, A: 0 }, 2: { H: 5, T: 0, S: 0, I: 0, A: 0 }, 3: { H: 4, T: 0, S: 1, I: 0, A: 0 }, 4: { H: 3, T: 0, S: 1, I: 0, A: 0 } }
  },
  {
    id: 'st-12', nisn: '0154004003', name: 'Dimas Arya Saputra', gender: 'L', fase: 'Fase B', className: '4A',
    parentName: 'Bpk. Hendro Saputra', parentPhone: '0856-4004-0003',
    priorMonth: { hadir: 15, terlambat: 3, lateMinutes: 45, sakit: 0, izin: 1, alfa: 0, healthNotes: [], uksStatus: 'Tidak Perlu' },
    weeklyPrior: { 1: { H: 4, T: 1, S: 0, I: 0, A: 0 }, 2: { H: 4, T: 1, S: 0, I: 0, A: 0 }, 3: { H: 3, T: 1, S: 0, I: 1, A: 0 }, 4: { H: 4, T: 0, S: 0, I: 0, A: 0 } }
  },
  {
    id: 'st-13', nisn: '0154004004', name: 'Kirana Dewi Anggraini', gender: 'P', fase: 'Fase B', className: '4A',
    parentName: 'Ibu Sri Anggraini', parentPhone: '0813-4004-0004',
    priorMonth: { hadir: 18, terlambat: 0, lateMinutes: 0, sakit: 0, izin: 1, alfa: 0, healthNotes: [], uksStatus: 'Tidak Perlu' },
    weeklyPrior: { 1: { H: 5, T: 0, S: 0, I: 0, A: 0 }, 2: { H: 4, T: 0, S: 0, I: 1, A: 0 }, 3: { H: 5, T: 0, S: 0, I: 0, A: 0 }, 4: { H: 4, T: 0, S: 0, I: 0, A: 0 } }
  },

  // FASE C — Kelas 5A
  {
    id: 'st-14', nisn: '0145005001', name: 'Arjuna Mahendra', gender: 'L', fase: 'Fase C', className: '5A',
    parentName: 'Bpk. Teguh Mahendra', parentPhone: '0812-5005-0001',
    priorMonth: { hadir: 18, terlambat: 1, lateMinutes: 15, sakit: 0, izin: 0, alfa: 0, healthNotes: [], uksStatus: 'Tidak Perlu' },
    weeklyPrior: { 1: { H: 5, T: 0, S: 0, I: 0, A: 0 }, 2: { H: 5, T: 0, S: 0, I: 0, A: 0 }, 3: { H: 4, T: 1, S: 0, I: 0, A: 0 }, 4: { H: 4, T: 0, S: 0, I: 0, A: 0 } }
  },
  {
    id: 'st-15', nisn: '0145005002', name: 'Cantika Maharani', gender: 'P', fase: 'Fase C', className: '5A',
    parentName: 'Ibu Wulan Maharani', parentPhone: '0813-5005-0002',
    priorMonth: { hadir: 16, terlambat: 0, lateMinutes: 0, sakit: 3, izin: 0, alfa: 0, healthNotes: ['Asma ringan kambuh saat olahraga', 'Istirahat di ruang UKS'], uksStatus: 'Perlu Pemantauan' },
    weeklyPrior: { 1: { H: 5, T: 0, S: 0, I: 0, A: 0 }, 2: { H: 3, T: 0, S: 2, I: 0, A: 0 }, 3: { H: 4, T: 0, S: 1, I: 0, A: 0 }, 4: { H: 4, T: 0, S: 0, I: 0, A: 0 } }
  },
  {
    id: 'st-16', nisn: '0145005003', name: 'Farhan Alfarizi', gender: 'L', fase: 'Fase C', className: '5A',
    parentName: 'Bpk. Ridwan Alfarizi', parentPhone: '0856-5005-0003',
    priorMonth: { hadir: 16, terlambat: 2, lateMinutes: 25, sakit: 0, izin: 0, alfa: 1, healthNotes: [], uksStatus: 'Tidak Perlu' },
    weeklyPrior: { 1: { H: 4, T: 1, S: 0, I: 0, A: 0 }, 2: { H: 4, T: 0, S: 0, I: 0, A: 1 }, 3: { H: 4, T: 1, S: 0, I: 0, A: 0 }, 4: { H: 4, T: 0, S: 0, I: 0, A: 0 } }
  },

  // FASE C — Kelas 6A
  {
    id: 'st-17', nisn: '0136006001', name: 'Melati Kusuma Wardani', gender: 'P', fase: 'Fase C', className: '6A',
    parentName: 'Ibu Indah Wardani', parentPhone: '0812-6006-0001',
    priorMonth: { hadir: 19, terlambat: 0, lateMinutes: 0, sakit: 0, izin: 0, alfa: 0, healthNotes: [], uksStatus: 'Tidak Perlu' },
    weeklyPrior: { 1: { H: 5, T: 0, S: 0, I: 0, A: 0 }, 2: { H: 5, T: 0, S: 0, I: 0, A: 0 }, 3: { H: 5, T: 0, S: 0, I: 0, A: 0 }, 4: { H: 4, T: 0, S: 0, I: 0, A: 0 } }
  },
  {
    id: 'st-18', nisn: '0136006002', name: 'Raka Putra Permana', gender: 'L', fase: 'Fase C', className: '6A',
    parentName: 'Bpk. Deni Permana', parentPhone: '0857-6006-0002',
    priorMonth: { hadir: 17, terlambat: 2, lateMinutes: 20, sakit: 0, izin: 0, alfa: 0, healthNotes: [], uksStatus: 'Tidak Perlu' },
    weeklyPrior: { 1: { H: 5, T: 0, S: 0, I: 0, A: 0 }, 2: { H: 4, T: 1, S: 0, I: 0, A: 0 }, 3: { H: 4, T: 1, S: 0, I: 0, A: 0 }, 4: { H: 4, T: 0, S: 0, I: 0, A: 0 } }
  }
];

export const INITIAL_DAILY_ATTENDANCE = {
  [DEFAULT_TODAY]: {
    '0181001001': { status: 'Hadir', lateMinutes: 0, healthNote: '', note: '', time: '06:52 WIB' },
    '0181001002': { status: 'Hadir', lateMinutes: 0, healthNote: '', note: '', time: '06:54 WIB' },
    '0181001003': { status: 'Terlambat', lateMinutes: 15, healthNote: '', note: 'Terjebak macet di jalan', time: '07:15 WIB' },
    '0172002001': { status: 'Hadir', lateMinutes: 0, healthNote: '', note: '', time: '06:50 WIB' },
    '0172002002': { status: 'Alfa', lateMinutes: 0, healthNote: '', note: 'Belum ada konfirmasi orang tua', time: '07:20 WIB' },
    '0172002003': { status: 'Hadir', lateMinutes: 0, healthNote: '', note: '', time: '06:55 WIB' },
    '0163003001': { status: 'Hadir', lateMinutes: 0, healthNote: '', note: '', time: '06:53 WIB' },
    '0163003002': { status: 'Hadir', lateMinutes: 0, healthNote: '', note: '', time: '06:56 WIB' },
    '0163003003': { status: 'Izin', lateMinutes: 0, healthNote: '', note: 'Acara keluarga (surat izin diterima)', time: '07:02 WIB' },
    // Kelas 4A — menyisakan 1 siswa 'Belum Diabsen' untuk langsung diuji
    '0154004001': { status: 'Hadir', lateMinutes: 0, healthNote: '', note: '', time: '06:51 WIB' },
    '0154004002': { status: 'Sakit', lateMinutes: 0, healthNote: 'Demam ringan & batuk — info WA orang tua', note: 'Disarankan istirahat di rumah', time: '07:03 WIB' },
    '0154004003': { status: 'Terlambat', lateMinutes: 15, healthNote: '', note: 'Ban motor orang tua bocor', time: '07:15 WIB' },
    '0154004004': { status: 'Belum Diabsen', lateMinutes: 0, healthNote: '', note: '', time: '-' },
    // Fase C
    '0145005001': { status: 'Hadir', lateMinutes: 0, healthNote: '', note: '', time: '06:54 WIB' },
    '0145005002': { status: 'Hadir', lateMinutes: 0, healthNote: '', note: '', time: '06:55 WIB' },
    '0145005003': { status: 'Terlambat', lateMinutes: 10, healthNote: '', note: 'Datang lewat bel masuk', time: '07:10 WIB' },
    '0136006001': { status: 'Hadir', lateMinutes: 0, healthNote: '', note: '', time: '06:49 WIB' },
    '0136006002': { status: 'Hadir', lateMinutes: 0, healthNote: '', note: '', time: '06:57 WIB' }
  }
};
