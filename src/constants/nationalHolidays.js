/**
 * Daftar Hari Libur Nasional dan Cuti Bersama Republik Indonesia (SKB 3 Menteri)
 * untuk tahun 2025, 2026, dan 2027.
 * Terintegrasi otomatis ke Kalender Akademik, perhitungan Hari Efektif, dan validasi absensi.
 */

export const INDONESIA_NATIONAL_HOLIDAYS = [
  // ===================== TAHUN 2025 =====================
  {
    event_date: '2025-01-01',
    title: 'Tahun Baru 2025 Masehi',
    event_type: 'libur_nasional',
    description: 'Hari Libur Nasional Tahun Baru 2025 Masehi (SKB 3 Menteri).'
  },
  {
    event_date: '2025-01-27',
    title: 'Isra Mikraj Nabi Muhammad SAW',
    event_type: 'libur_nasional',
    description: 'Hari Libur Nasional Isra Mikraj Nabi Muhammad SAW (SKB 3 Menteri).'
  },
  {
    event_date: '2025-01-28',
    title: 'Cuti Bersama Tahun Baru Imlek 2576 Kongzili',
    event_type: 'cuti_bersama',
    description: 'Cuti Bersama Tahun Baru Imlek 2576 Kongzili (SKB 3 Menteri).'
  },
  {
    event_date: '2025-01-29',
    title: 'Tahun Baru Imlek 2576 Kongzili',
    event_type: 'libur_nasional',
    description: 'Hari Libur Nasional Tahun Baru Imlek 2576 Kongzili (SKB 3 Menteri).'
  },
  {
    event_date: '2025-03-28',
    title: 'Cuti Bersama Hari Suci Nyepi (Tahun Baru Saka 1947)',
    event_type: 'cuti_bersama',
    description: 'Cuti Bersama Hari Suci Nyepi 1947 (SKB 3 Menteri).'
  },
  {
    event_date: '2025-03-29',
    title: 'Hari Suci Nyepi (Tahun Baru Saka 1947)',
    event_type: 'libur_nasional',
    description: 'Hari Libur Nasional Hari Suci Nyepi Tahun Baru Saka 1947 (SKB 3 Menteri).'
  },
  {
    event_date: '2025-03-31',
    title: 'Hari Raya Idulfitri 1446 Hijriah',
    event_type: 'libur_nasional',
    description: 'Hari Libur Nasional Hari Raya Idulfitri 1446 H Hari Pertama (SKB 3 Menteri).'
  },
  {
    event_date: '2025-04-01',
    title: 'Hari Raya Idulfitri 1446 Hijriah (Hari Kedua)',
    event_type: 'libur_nasional',
    description: 'Hari Libur Nasional Hari Raya Idulfitri 1446 H Hari Kedua (SKB 3 Menteri).'
  },
  {
    event_date: '2025-04-02',
    title: 'Cuti Bersama Hari Raya Idulfitri 1446 H',
    event_type: 'cuti_bersama',
    description: 'Cuti Bersama Hari Raya Idulfitri 1446 H (SKB 3 Menteri).'
  },
  {
    event_date: '2025-04-03',
    title: 'Cuti Bersama Hari Raya Idulfitri 1446 H',
    event_type: 'cuti_bersama',
    description: 'Cuti Bersama Hari Raya Idulfitri 1446 H (SKB 3 Menteri).'
  },
  {
    event_date: '2025-04-04',
    title: 'Cuti Bersama Hari Raya Idulfitri 1446 H',
    event_type: 'cuti_bersama',
    description: 'Cuti Bersama Hari Raya Idulfitri 1446 H (SKB 3 Menteri).'
  },
  {
    event_date: '2025-04-07',
    title: 'Cuti Bersama Hari Raya Idulfitri 1446 H',
    event_type: 'cuti_bersama',
    description: 'Cuti Bersama Hari Raya Idulfitri 1446 H (SKB 3 Menteri).'
  },
  {
    event_date: '2025-04-18',
    title: 'Wafat Yesus Kristus',
    event_type: 'libur_nasional',
    description: 'Hari Libur Nasional Wafat Yesus Kristus (SKB 3 Menteri).'
  },
  {
    event_date: '2025-04-20',
    title: 'Kebangkitan Yesus Kristus (Paskah)',
    event_type: 'libur_nasional',
    description: 'Hari Libur Nasional Kebangkitan Yesus Kristus / Paskah (SKB 3 Menteri).'
  },
  {
    event_date: '2025-05-01',
    title: 'Hari Buruh Internasional',
    event_type: 'libur_nasional',
    description: 'Hari Libur Nasional Hari Buruh Internasional (SKB 3 Menteri).'
  },
  {
    event_date: '2025-05-12',
    title: 'Hari Raya Waisak 2569 BE',
    event_type: 'libur_nasional',
    description: 'Hari Libur Nasional Hari Raya Waisak 2569 BE (SKB 3 Menteri).'
  },
  {
    event_date: '2025-05-13',
    title: 'Cuti Bersama Hari Raya Waisak 2569 BE',
    event_type: 'cuti_bersama',
    description: 'Cuti Bersama Hari Raya Waisak 2569 BE (SKB 3 Menteri).'
  },
  {
    event_date: '2025-05-29',
    title: 'Kenaikan Yesus Kristus',
    event_type: 'libur_nasional',
    description: 'Hari Libur Nasional Kenaikan Yesus Kristus (SKB 3 Menteri).'
  },
  {
    event_date: '2025-06-01',
    title: 'Hari Lahir Pancasila',
    event_type: 'libur_nasional',
    description: 'Hari Libur Nasional Hari Lahir Pancasila (SKB 3 Menteri).'
  },
  {
    event_date: '2025-06-06',
    title: 'Hari Raya Iduladha 1446 Hijriah',
    event_type: 'libur_nasional',
    description: 'Hari Libur Nasional Hari Raya Iduladha 1446 H (SKB 3 Menteri).'
  },
  {
    event_date: '2025-06-09',
    title: 'Cuti Bersama Hari Raya Iduladha 1446 H',
    event_type: 'cuti_bersama',
    description: 'Cuti Bersama Hari Raya Iduladha 1446 H (SKB 3 Menteri).'
  },
  {
    event_date: '2025-06-27',
    title: 'Tahun Baru Islam 1447 Hijriah',
    event_type: 'libur_nasional',
    description: 'Hari Libur Nasional Tahun Baru Islam 1447 H (SKB 3 Menteri).'
  },
  {
    event_date: '2025-08-17',
    title: 'Proklamasi Kemerdekaan Republik Indonesia',
    event_type: 'libur_nasional',
    description: 'Hari Libur Nasional Hari Ulang Tahun ke-80 Kemerdekaan RI (SKB 3 Menteri).'
  },
  {
    event_date: '2025-08-18',
    title: 'Cuti Bersama HUT ke-80 Kemerdekaan RI',
    event_type: 'cuti_bersama',
    description: 'Cuti Bersama Peringatan Proklamasi Kemerdekaan RI (SKB 3 Menteri).'
  },
  {
    event_date: '2025-09-05',
    title: 'Maulid Nabi Muhammad SAW',
    event_type: 'libur_nasional',
    description: 'Hari Libur Nasional Maulid Nabi Muhammad SAW (SKB 3 Menteri).'
  },
  {
    event_date: '2025-12-25',
    title: 'Kelahiran Yesus Kristus (Natal)',
    event_type: 'libur_nasional',
    description: 'Hari Libur Nasional Kelahiran Yesus Kristus / Natal (SKB 3 Menteri).'
  },
  {
    event_date: '2025-12-26',
    title: 'Cuti Bersama Kelahiran Yesus Kristus (Natal)',
    event_type: 'cuti_bersama',
    description: 'Cuti Bersama Kelahiran Yesus Kristus / Natal (SKB 3 Menteri).'
  },

  // ===================== TAHUN 2026 =====================
  {
    event_date: '2026-01-01',
    title: 'Tahun Baru 2026 Masehi',
    event_type: 'libur_nasional',
    description: 'Hari Libur Nasional Tahun Baru 2026 Masehi (SKB 3 Menteri).'
  },
  {
    event_date: '2026-01-16',
    title: 'Isra Mikraj Nabi Muhammad SAW',
    event_type: 'libur_nasional',
    description: 'Hari Libur Nasional Isra Mikraj Nabi Muhammad SAW (SKB 3 Menteri).'
  },
  {
    event_date: '2026-02-16',
    title: 'Cuti Bersama Tahun Baru Imlek 2577 Kongzili',
    event_type: 'cuti_bersama',
    description: 'Cuti Bersama Tahun Baru Imlek 2577 Kongzili (SKB 3 Menteri).'
  },
  {
    event_date: '2026-02-17',
    title: 'Tahun Baru Imlek 2577 Kongzili',
    event_type: 'libur_nasional',
    description: 'Hari Libur Nasional Tahun Baru Imlek 2577 Kongzili (SKB 3 Menteri).'
  },
  {
    event_date: '2026-03-18',
    title: 'Cuti Bersama Hari Suci Nyepi (Tahun Baru Saka 1948)',
    event_type: 'cuti_bersama',
    description: 'Cuti Bersama Hari Suci Nyepi 1948 (SKB 3 Menteri).'
  },
  {
    event_date: '2026-03-19',
    title: 'Hari Suci Nyepi (Tahun Baru Saka 1948)',
    event_type: 'libur_nasional',
    description: 'Hari Libur Nasional Hari Suci Nyepi Tahun Baru Saka 1948 (SKB 3 Menteri).'
  },
  {
    event_date: '2026-03-20',
    title: 'Cuti Bersama Hari Raya Idulfitri 1447 H',
    event_type: 'cuti_bersama',
    description: 'Cuti Bersama Hari Raya Idulfitri 1447 H (SKB 3 Menteri).'
  },
  {
    event_date: '2026-03-21',
    title: 'Hari Raya Idulfitri 1447 Hijriah',
    event_type: 'libur_nasional',
    description: 'Hari Libur Nasional Hari Raya Idulfitri 1447 H Hari Pertama (SKB 3 Menteri).'
  },
  {
    event_date: '2026-03-22',
    title: 'Hari Raya Idulfitri 1447 Hijriah (Hari Kedua)',
    event_type: 'libur_nasional',
    description: 'Hari Libur Nasional Hari Raya Idulfitri 1447 H Hari Kedua (SKB 3 Menteri).'
  },
  {
    event_date: '2026-03-23',
    title: 'Cuti Bersama Hari Raya Idulfitri 1447 H',
    event_type: 'cuti_bersama',
    description: 'Cuti Bersama Hari Raya Idulfitri 1447 H (SKB 3 Menteri).'
  },
  {
    event_date: '2026-03-24',
    title: 'Cuti Bersama Hari Raya Idulfitri 1447 H',
    event_type: 'cuti_bersama',
    description: 'Cuti Bersama Hari Raya Idulfitri 1447 H (SKB 3 Menteri).'
  },
  {
    event_date: '2026-04-03',
    title: 'Wafat Yesus Kristus',
    event_type: 'libur_nasional',
    description: 'Hari Libur Nasional Wafat Yesus Kristus (SKB 3 Menteri).'
  },
  {
    event_date: '2026-04-05',
    title: 'Kebangkitan Yesus Kristus (Paskah)',
    event_type: 'libur_nasional',
    description: 'Hari Libur Nasional Kebangkitan Yesus Kristus / Paskah (SKB 3 Menteri).'
  },
  {
    event_date: '2026-05-01',
    title: 'Hari Buruh Internasional',
    event_type: 'libur_nasional',
    description: 'Hari Libur Nasional Hari Buruh Internasional (SKB 3 Menteri).'
  },
  {
    event_date: '2026-05-14',
    title: 'Kenaikan Yesus Kristus',
    event_type: 'libur_nasional',
    description: 'Hari Libur Nasional Kenaikan Yesus Kristus (SKB 3 Menteri).'
  },
  {
    event_date: '2026-05-15',
    title: 'Cuti Bersama Kenaikan Yesus Kristus',
    event_type: 'cuti_bersama',
    description: 'Cuti Bersama Kenaikan Yesus Kristus (SKB 3 Menteri).'
  },
  {
    event_date: '2026-05-27',
    title: 'Hari Raya Iduladha 1447 Hijriah',
    event_type: 'libur_nasional',
    description: 'Hari Libur Nasional Hari Raya Iduladha 1447 H (SKB 3 Menteri).'
  },
  {
    event_date: '2026-05-28',
    title: 'Cuti Bersama Hari Raya Iduladha 1447 H',
    event_type: 'cuti_bersama',
    description: 'Cuti Bersama Hari Raya Iduladha 1447 H (SKB 3 Menteri).'
  },
  {
    event_date: '2026-05-31',
    title: 'Hari Raya Waisak 2570 BE',
    event_type: 'libur_nasional',
    description: 'Hari Libur Nasional Hari Raya Waisak 2570 BE (SKB 3 Menteri).'
  },
  {
    event_date: '2026-06-01',
    title: 'Hari Lahir Pancasila',
    event_type: 'libur_nasional',
    description: 'Hari Libur Nasional Hari Lahir Pancasila (SKB 3 Menteri).'
  },
  {
    event_date: '2026-06-16',
    title: 'Tahun Baru Islam 1448 Hijriah',
    event_type: 'libur_nasional',
    description: 'Hari Libur Nasional 1 Muharam Tahun Baru Islam 1448 H (SKB 3 Menteri).'
  },
  {
    event_date: '2026-08-17',
    title: 'Proklamasi Kemerdekaan Republik Indonesia',
    event_type: 'libur_nasional',
    description: 'Hari Libur Nasional HUT ke-81 Kemerdekaan Republik Indonesia (SKB 3 Menteri).'
  },
  {
    event_date: '2026-08-25',
    title: 'Maulid Nabi Muhammad SAW',
    event_type: 'libur_nasional',
    description: 'Hari Libur Nasional Maulid Nabi Muhammad SAW (SKB 3 Menteri).'
  },
  {
    event_date: '2026-12-24',
    title: 'Cuti Bersama Kelahiran Yesus Kristus (Natal)',
    event_type: 'cuti_bersama',
    description: 'Cuti Bersama Kelahiran Yesus Kristus / Natal (SKB 3 Menteri).'
  },
  {
    event_date: '2026-12-25',
    title: 'Kelahiran Yesus Kristus (Natal)',
    event_type: 'libur_nasional',
    description: 'Hari Libur Nasional Kelahiran Yesus Kristus / Natal (SKB 3 Menteri).'
  },

  // ===================== TAHUN 2027 =====================
  {
    event_date: '2027-01-01',
    title: 'Tahun Baru 2027 Masehi',
    event_type: 'libur_nasional',
    description: 'Hari Libur Nasional Tahun Baru 2027 Masehi (SKB 3 Menteri).'
  },
  {
    event_date: '2027-01-05',
    title: 'Isra Mikraj Nabi Muhammad SAW 1448 H',
    event_type: 'libur_nasional',
    description: 'Hari Libur Nasional Isra Mikraj Nabi Muhammad SAW 1448 H (SKB 3 Menteri).'
  },
  {
    event_date: '2027-02-05',
    title: 'Cuti Bersama Tahun Baru Imlek 2578 Kongzili',
    event_type: 'cuti_bersama',
    description: 'Cuti Bersama Tahun Baru Imlek 2578 Kongzili (SKB 3 Menteri).'
  },
  {
    event_date: '2027-02-06',
    title: 'Tahun Baru Imlek 2578 Kongzili',
    event_type: 'libur_nasional',
    description: 'Hari Libur Nasional Tahun Baru Imlek 2578 Kongzili (SKB 3 Menteri).'
  },
  {
    event_date: '2027-03-08',
    title: 'Hari Suci Nyepi (Tahun Baru Saka 1949)',
    event_type: 'libur_nasional',
    description: 'Hari Libur Nasional Hari Suci Nyepi Tahun Baru Saka 1949 (SKB 3 Menteri).'
  },
  {
    event_date: '2027-03-09',
    title: 'Cuti Bersama Hari Raya Idulfitri 1448 H',
    event_type: 'cuti_bersama',
    description: 'Cuti Bersama Hari Raya Idulfitri 1448 H (SKB 3 Menteri).'
  },
  {
    event_date: '2027-03-10',
    title: 'Hari Raya Idulfitri 1448 Hijriah',
    event_type: 'libur_nasional',
    description: 'Hari Libur Nasional Hari Raya Idulfitri 1448 H Hari Pertama (SKB 3 Menteri).'
  },
  {
    event_date: '2027-03-11',
    title: 'Hari Raya Idulfitri 1448 Hijriah (Hari Kedua)',
    event_type: 'libur_nasional',
    description: 'Hari Libur Nasional Hari Raya Idulfitri 1448 H Hari Kedua (SKB 3 Menteri).'
  },
  {
    event_date: '2027-03-12',
    title: 'Cuti Bersama Hari Raya Idulfitri 1448 H',
    event_type: 'cuti_bersama',
    description: 'Cuti Bersama Hari Raya Idulfitri 1448 H (SKB 3 Menteri).'
  },
  {
    event_date: '2027-03-15',
    title: 'Cuti Bersama Hari Raya Idulfitri 1448 H',
    event_type: 'cuti_bersama',
    description: 'Cuti Bersama Hari Raya Idulfitri 1448 H (SKB 3 Menteri).'
  },
  {
    event_date: '2027-03-25',
    title: 'Cuti Bersama Wafat Yesus Kristus',
    event_type: 'cuti_bersama',
    description: 'Cuti Bersama Wafat Yesus Kristus (SKB 3 Menteri).'
  },
  {
    event_date: '2027-03-26',
    title: 'Wafat Yesus Kristus',
    event_type: 'libur_nasional',
    description: 'Hari Libur Nasional Wafat Yesus Kristus (SKB 3 Menteri).'
  },
  {
    event_date: '2027-03-28',
    title: 'Kebangkitan Yesus Kristus (Paskah)',
    event_type: 'libur_nasional',
    description: 'Hari Libur Nasional Kebangkitan Yesus Kristus / Paskah (SKB 3 Menteri).'
  },
  {
    event_date: '2027-05-01',
    title: 'Hari Buruh Internasional',
    event_type: 'libur_nasional',
    description: 'Hari Libur Nasional Hari Buruh Internasional (SKB 3 Menteri).'
  },
  {
    event_date: '2027-05-06',
    title: 'Kenaikan Yesus Kristus',
    event_type: 'libur_nasional',
    description: 'Hari Libur Nasional Kenaikan Yesus Kristus (SKB 3 Menteri).'
  },
  {
    event_date: '2027-05-17',
    title: 'Hari Raya Iduladha 1448 Hijriah',
    event_type: 'libur_nasional',
    description: 'Hari Libur Nasional Hari Raya Iduladha 1448 H (SKB 3 Menteri).'
  },
  {
    event_date: '2027-05-18',
    title: 'Cuti Bersama Hari Raya Iduladha 1448 H',
    event_type: 'cuti_bersama',
    description: 'Cuti Bersama Hari Raya Iduladha 1448 H (SKB 3 Menteri).'
  },
  {
    event_date: '2027-05-19',
    title: 'Cuti Bersama Hari Raya Waisak 2571 BE',
    event_type: 'cuti_bersama',
    description: 'Cuti Bersama Hari Raya Waisak 2571 BE (SKB 3 Menteri).'
  },
  {
    event_date: '2027-05-20',
    title: 'Hari Raya Waisak 2571 BE',
    event_type: 'libur_nasional',
    description: 'Hari Libur Nasional Hari Raya Waisak 2571 BE (SKB 3 Menteri).'
  },
  {
    event_date: '2027-06-01',
    title: 'Hari Lahir Pancasila',
    event_type: 'libur_nasional',
    description: 'Hari Libur Nasional Hari Lahir Pancasila (SKB 3 Menteri).'
  },
  {
    event_date: '2027-06-06',
    title: '1 Muharam Tahun Baru Islam 1449 H',
    event_type: 'libur_nasional',
    description: 'Hari Libur Nasional 1 Muharam Tahun Baru Islam 1449 H (SKB 3 Menteri).'
  },
  {
    event_date: '2027-08-15',
    title: 'Maulid Nabi Muhammad SAW 1449 H',
    event_type: 'libur_nasional',
    description: 'Hari Libur Nasional Maulid Nabi Muhammad SAW 1449 H (SKB 3 Menteri).'
  },
  {
    event_date: '2027-08-17',
    title: 'Proklamasi Kemerdekaan Republik Indonesia',
    event_type: 'libur_nasional',
    description: 'Hari Libur Nasional HUT ke-82 Kemerdekaan Republik Indonesia (SKB 3 Menteri).'
  },
  {
    event_date: '2027-12-24',
    title: 'Cuti Bersama Kelahiran Yesus Kristus (Natal)',
    event_type: 'cuti_bersama',
    description: 'Cuti Bersama Kelahiran Yesus Kristus / Natal (SKB 3 Menteri).'
  },
  {
    event_date: '2027-12-25',
    title: 'Kelahiran Yesus Kristus (Natal)',
    event_type: 'libur_nasional',
    description: 'Hari Libur Nasional Kelahiran Yesus Kristus / Natal (SKB 3 Menteri).'
  },
  {
    event_date: '2027-12-26',
    title: 'Hari Kedua Kelahiran Yesus Kristus',
    event_type: 'libur_nasional',
    description: 'Hari Libur Nasional Hari Kedua Kelahiran Yesus Kristus (SKB 3 Menteri).'
  }
];

function toNationalCalendarEvent(item, academicYearId = null) {
  return {
    id: `national-${item.event_date}-${item.event_type}`,
    academic_year_id: academicYearId,
    event_date: item.event_date,
    title: item.title,
    description: item.description,
    event_type: item.event_type,
    is_school_day: false,
    applies_to_phase: null,
    isNationalBuiltin: true
  };
}

/**
 * Mengembalikan rentang tanggal 1 tahun ajaran penuh (Juli tahun awal s.d. Juni tahun akhir)
 * sehingga seluruh libur nasional di TA tersebut selalu tercakup.
 */
export function getAcademicYearFullSpan(academicYear) {
  if (!academicYear) return null;
  const m = /^(\d{4})[\/-](\d{4})$/.exec(String(academicYear.name || '').trim());
  let start = m ? `${m[1]}-07-01` : academicYear.start_date || null;
  let end = m ? `${m[2]}-06-30` : academicYear.end_date || null;

  if (academicYear.start_date && (!start || academicYear.start_date < start)) {
    start = academicYear.start_date;
  }
  if (academicYear.end_date && (!end || academicYear.end_date > end)) {
    end = academicYear.end_date;
  }
  return start && end ? { start, end } : null;
}

/**
 * Daftar hari libur nasional yang jatuh di rentang Tahun Ajaran aktif.
 */
export function getNationalHolidaysForAcademicYear(academicYear = null) {
  const span = getAcademicYearFullSpan(academicYear);
  const ayId = academicYear?.id || null;
  return INDONESIA_NATIONAL_HOLIDAYS.filter((item) => {
    if (!span) return true;
    return item.event_date >= span.start && item.event_date <= span.end;
  }).map((item) => toNationalCalendarEvent(item, ayId));
}

/**
 * Mengecek apakah sebuah tanggal pada dbEvents sudah memiliki agenda libur nasional/cuti bersama
 * atau agenda berjudul sama agar tidak duplikat.
 */
function hasMatchingDbHoliday(dbEvents, natItem) {
  const natTitleLower = String(natItem.title || '').trim().toLowerCase();
  return (dbEvents || []).some((ev) => {
    if (ev.event_date !== natItem.event_date) return false;
    const evTitleLower = String(ev.title || '').trim().toLowerCase();
    if (evTitleLower === natTitleLower) return true;
    return ev.event_type === 'libur_nasional' || ev.event_type === 'cuti_bersama';
  });
}

/**
 * Menggabungkan agenda dari database (`public.academic_calendar`) dengan
 * jadwal Hari Libur Nasional & Cuti Bersama Indonesia (SKB 3 Menteri).
 */
export function mergeCalendarWithNationalHolidays(dbEvents = [], academicYear = null) {
  const baseList = [...(dbEvents || [])];
  const scopedNational = getNationalHolidaysForAcademicYear(academicYear);

  scopedNational.forEach((nat) => {
    if (!hasMatchingDbHoliday(baseList, nat)) {
      baseList.push(nat);
    }
  });

  return baseList.sort((a, b) => String(a.event_date).localeCompare(String(b.event_date)));
}

/**
 * Mengembalikan libur nasional pada Tahun Ajaran aktif yang belum tersimpan di database.
 */
export function findUnsyncedNationalHolidays(dbEvents = [], academicYear = null) {
  if (!academicYear?.id) return [];
  return getNationalHolidaysForAcademicYear(academicYear).filter(
    (nat) => !hasMatchingDbHoliday(dbEvents, nat)
  );
}

/**
 * Mencari libur nasional bawaan untuk bulan `YYYY-MM` tertentu (saat menjelajah bulan di luar TA).
 */
export function getNationalHolidaysForMonth(yearMonth) {
  if (!yearMonth) return [];
  return INDONESIA_NATIONAL_HOLIDAYS.filter((item) => item.event_date.startsWith(yearMonth)).map(
    (item) => toNationalCalendarEvent(item, null)
  );
}
