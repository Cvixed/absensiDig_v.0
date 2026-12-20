-- ============================================================================
-- Migration: 0011_seed_national_holidays.sql
-- Project  : Sistem Absensi Digital Siswa Sekolah Binekas (Supabase / PG 15+)
-- Purpose  : Mengintegrasikan Hari Libur Nasional & Cuti Bersama Indonesia
--            (SKB 3 Menteri tahun 2025, 2026, dan 2027) ke tabel
--            `public.academic_calendar` untuk setiap Tahun Ajaran yang cocok.
-- ============================================================================

INSERT INTO public.academic_calendar (
    academic_year_id,
    event_date,
    title,
    description,
    event_type,
    is_school_day,
    applies_to_phase
)
SELECT
    ay.id,
    nh.event_date::date,
    nh.title,
    nh.description,
    nh.event_type::public.calendar_event_type,
    false,
    NULL::public.academic_phase
FROM public.academic_years ay
JOIN (
    VALUES
        -- Tahun 2025
        ('2025-01-01', 'Tahun Baru 2025 Masehi', 'Hari Libur Nasional Tahun Baru 2025 Masehi (SKB 3 Menteri).', 'libur_nasional'),
        ('2025-01-27', 'Isra Mikraj Nabi Muhammad SAW', 'Hari Libur Nasional Isra Mikraj Nabi Muhammad SAW (SKB 3 Menteri).', 'libur_nasional'),
        ('2025-01-28', 'Cuti Bersama Tahun Baru Imlek 2576 Kongzili', 'Cuti Bersama Tahun Baru Imlek 2576 Kongzili (SKB 3 Menteri).', 'cuti_bersama'),
        ('2025-01-29', 'Tahun Baru Imlek 2576 Kongzili', 'Hari Libur Nasional Tahun Baru Imlek 2576 Kongzili (SKB 3 Menteri).', 'libur_nasional'),
        ('2025-03-28', 'Cuti Bersama Hari Suci Nyepi (Tahun Baru Saka 1947)', 'Cuti Bersama Hari Suci Nyepi 1947 (SKB 3 Menteri).', 'cuti_bersama'),
        ('2025-03-29', 'Hari Suci Nyepi (Tahun Baru Saka 1947)', 'Hari Libur Nasional Hari Suci Nyepi Tahun Baru Saka 1947 (SKB 3 Menteri).', 'libur_nasional'),
        ('2025-03-31', 'Hari Raya Idulfitri 1446 Hijriah', 'Hari Libur Nasional Hari Raya Idulfitri 1446 H Hari Pertama (SKB 3 Menteri).', 'libur_nasional'),
        ('2025-04-01', 'Hari Raya Idulfitri 1446 Hijriah (Hari Kedua)', 'Hari Libur Nasional Hari Raya Idulfitri 1446 H Hari Kedua (SKB 3 Menteri).', 'libur_nasional'),
        ('2025-04-02', 'Cuti Bersama Hari Raya Idulfitri 1446 H', 'Cuti Bersama Hari Raya Idulfitri 1446 H (SKB 3 Menteri).', 'cuti_bersama'),
        ('2025-04-03', 'Cuti Bersama Hari Raya Idulfitri 1446 H', 'Cuti Bersama Hari Raya Idulfitri 1446 H (SKB 3 Menteri).', 'cuti_bersama'),
        ('2025-04-04', 'Cuti Bersama Hari Raya Idulfitri 1446 H', 'Cuti Bersama Hari Raya Idulfitri 1446 H (SKB 3 Menteri).', 'cuti_bersama'),
        ('2025-04-07', 'Cuti Bersama Hari Raya Idulfitri 1446 H', 'Cuti Bersama Hari Raya Idulfitri 1446 H (SKB 3 Menteri).', 'cuti_bersama'),
        ('2025-04-18', 'Wafat Yesus Kristus', 'Hari Libur Nasional Wafat Yesus Kristus (SKB 3 Menteri).', 'libur_nasional'),
        ('2025-04-20', 'Kebangkitan Yesus Kristus (Paskah)', 'Hari Libur Nasional Kebangkitan Yesus Kristus / Paskah (SKB 3 Menteri).', 'libur_nasional'),
        ('2025-05-01', 'Hari Buruh Internasional', 'Hari Libur Nasional Hari Buruh Internasional (SKB 3 Menteri).', 'libur_nasional'),
        ('2025-05-12', 'Hari Raya Waisak 2569 BE', 'Hari Libur Nasional Hari Raya Waisak 2569 BE (SKB 3 Menteri).', 'libur_nasional'),
        ('2025-05-13', 'Cuti Bersama Hari Raya Waisak 2569 BE', 'Cuti Bersama Hari Raya Waisak 2569 BE (SKB 3 Menteri).', 'cuti_bersama'),
        ('2025-05-29', 'Kenaikan Yesus Kristus', 'Hari Libur Nasional Kenaikan Yesus Kristus (SKB 3 Menteri).', 'libur_nasional'),
        ('2025-06-01', 'Hari Lahir Pancasila', 'Hari Libur Nasional Hari Lahir Pancasila (SKB 3 Menteri).', 'libur_nasional'),
        ('2025-06-06', 'Hari Raya Iduladha 1446 Hijriah', 'Hari Libur Nasional Hari Raya Iduladha 1446 H (SKB 3 Menteri).', 'libur_nasional'),
        ('2025-06-09', 'Cuti Bersama Hari Raya Iduladha 1446 H', 'Cuti Bersama Hari Raya Iduladha 1446 H (SKB 3 Menteri).', 'cuti_bersama'),
        ('2025-06-27', 'Tahun Baru Islam 1447 Hijriah', 'Hari Libur Nasional Tahun Baru Islam 1447 H (SKB 3 Menteri).', 'libur_nasional'),
        ('2025-08-17', 'Proklamasi Kemerdekaan Republik Indonesia', 'Hari Libur Nasional HUT ke-80 Kemerdekaan RI (SKB 3 Menteri).', 'libur_nasional'),
        ('2025-08-18', 'Cuti Bersama HUT ke-80 Kemerdekaan RI', 'Cuti Bersama Peringatan Proklamasi Kemerdekaan RI (SKB 3 Menteri).', 'cuti_bersama'),
        ('2025-09-05', 'Maulid Nabi Muhammad SAW', 'Hari Libur Nasional Maulid Nabi Muhammad SAW (SKB 3 Menteri).', 'libur_nasional'),
        ('2025-12-25', 'Kelahiran Yesus Kristus (Natal)', 'Hari Libur Nasional Kelahiran Yesus Kristus / Natal (SKB 3 Menteri).', 'libur_nasional'),
        ('2025-12-26', 'Cuti Bersama Kelahiran Yesus Kristus (Natal)', 'Cuti Bersama Kelahiran Yesus Kristus / Natal (SKB 3 Menteri).', 'cuti_bersama'),

        -- Tahun 2026
        ('2026-01-01', 'Tahun Baru 2026 Masehi', 'Hari Libur Nasional Tahun Baru 2026 Masehi (SKB 3 Menteri).', 'libur_nasional'),
        ('2026-01-16', 'Isra Mikraj Nabi Muhammad SAW', 'Hari Libur Nasional Isra Mikraj Nabi Muhammad SAW (SKB 3 Menteri).', 'libur_nasional'),
        ('2026-02-16', 'Cuti Bersama Tahun Baru Imlek 2577 Kongzili', 'Cuti Bersama Tahun Baru Imlek 2577 Kongzili (SKB 3 Menteri).', 'cuti_bersama'),
        ('2026-02-17', 'Tahun Baru Imlek 2577 Kongzili', 'Hari Libur Nasional Tahun Baru Imlek 2577 Kongzili (SKB 3 Menteri).', 'libur_nasional'),
        ('2026-03-18', 'Cuti Bersama Hari Suci Nyepi (Tahun Baru Saka 1948)', 'Cuti Bersama Hari Suci Nyepi 1948 (SKB 3 Menteri).', 'cuti_bersama'),
        ('2026-03-19', 'Hari Suci Nyepi (Tahun Baru Saka 1948)', 'Hari Libur Nasional Hari Suci Nyepi Tahun Baru Saka 1948 (SKB 3 Menteri).', 'libur_nasional'),
        ('2026-03-20', 'Cuti Bersama Hari Raya Idulfitri 1447 H', 'Cuti Bersama Hari Raya Idulfitri 1447 H (SKB 3 Menteri).', 'cuti_bersama'),
        ('2026-03-21', 'Hari Raya Idulfitri 1447 Hijriah', 'Hari Libur Nasional Hari Raya Idulfitri 1447 H Hari Pertama (SKB 3 Menteri).', 'libur_nasional'),
        ('2026-03-22', 'Hari Raya Idulfitri 1447 Hijriah (Hari Kedua)', 'Hari Libur Nasional Hari Raya Idulfitri 1447 H Hari Kedua (SKB 3 Menteri).', 'libur_nasional'),
        ('2026-03-23', 'Cuti Bersama Hari Raya Idulfitri 1447 H', 'Cuti Bersama Hari Raya Idulfitri 1447 H (SKB 3 Menteri).', 'cuti_bersama'),
        ('2026-03-24', 'Cuti Bersama Hari Raya Idulfitri 1447 H', 'Cuti Bersama Hari Raya Idulfitri 1447 H (SKB 3 Menteri).', 'cuti_bersama'),
        ('2026-04-03', 'Wafat Yesus Kristus', 'Hari Libur Nasional Wafat Yesus Kristus (SKB 3 Menteri).', 'libur_nasional'),
        ('2026-04-05', 'Kebangkitan Yesus Kristus (Paskah)', 'Hari Libur Nasional Kebangkitan Yesus Kristus / Paskah (SKB 3 Menteri).', 'libur_nasional'),
        ('2026-05-01', 'Hari Buruh Internasional', 'Hari Libur Nasional Hari Buruh Internasional (SKB 3 Menteri).', 'libur_nasional'),
        ('2026-05-14', 'Kenaikan Yesus Kristus', 'Hari Libur Nasional Kenaikan Yesus Kristus (SKB 3 Menteri).', 'libur_nasional'),
        ('2026-05-15', 'Cuti Bersama Kenaikan Yesus Kristus', 'Cuti Bersama Kenaikan Yesus Kristus (SKB 3 Menteri).', 'cuti_bersama'),
        ('2026-05-27', 'Hari Raya Iduladha 1447 Hijriah', 'Hari Libur Nasional Hari Raya Iduladha 1447 H (SKB 3 Menteri).', 'libur_nasional'),
        ('2026-05-28', 'Cuti Bersama Hari Raya Iduladha 1447 H', 'Cuti Bersama Hari Raya Iduladha 1447 H (SKB 3 Menteri).', 'cuti_bersama'),
        ('2026-05-31', 'Hari Raya Waisak 2570 BE', 'Hari Libur Nasional Hari Raya Waisak 2570 BE (SKB 3 Menteri).', 'libur_nasional'),
        ('2026-06-01', 'Hari Lahir Pancasila', 'Hari Libur Nasional Hari Lahir Pancasila (SKB 3 Menteri).', 'libur_nasional'),
        ('2026-06-16', 'Tahun Baru Islam 1448 Hijriah', 'Hari Libur Nasional 1 Muharam Tahun Baru Islam 1448 H (SKB 3 Menteri).', 'libur_nasional'),
        ('2026-08-17', 'Proklamasi Kemerdekaan Republik Indonesia', 'Hari Libur Nasional HUT ke-81 Kemerdekaan Republik Indonesia (SKB 3 Menteri).', 'libur_nasional'),
        ('2026-08-25', 'Maulid Nabi Muhammad SAW', 'Hari Libur Nasional Maulid Nabi Muhammad SAW (SKB 3 Menteri).', 'libur_nasional'),
        ('2026-12-24', 'Cuti Bersama Kelahiran Yesus Kristus (Natal)', 'Cuti Bersama Kelahiran Yesus Kristus / Natal (SKB 3 Menteri).', 'cuti_bersama'),
        ('2026-12-25', 'Kelahiran Yesus Kristus (Natal)', 'Hari Libur Nasional Kelahiran Yesus Kristus / Natal (SKB 3 Menteri).', 'libur_nasional'),

        -- Tahun 2027
        ('2027-01-01', 'Tahun Baru 2027 Masehi', 'Hari Libur Nasional Tahun Baru 2027 Masehi (SKB 3 Menteri).', 'libur_nasional'),
        ('2027-01-05', 'Isra Mikraj Nabi Muhammad SAW 1448 H', 'Hari Libur Nasional Isra Mikraj Nabi Muhammad SAW 1448 H (SKB 3 Menteri).', 'libur_nasional'),
        ('2027-02-05', 'Cuti Bersama Tahun Baru Imlek 2578 Kongzili', 'Cuti Bersama Tahun Baru Imlek 2578 Kongzili (SKB 3 Menteri).', 'cuti_bersama'),
        ('2027-02-06', 'Tahun Baru Imlek 2578 Kongzili', 'Hari Libur Nasional Tahun Baru Imlek 2578 Kongzili (SKB 3 Menteri).', 'libur_nasional'),
        ('2027-03-08', 'Hari Suci Nyepi (Tahun Baru Saka 1949)', 'Hari Libur Nasional Hari Suci Nyepi Tahun Baru Saka 1949 (SKB 3 Menteri).', 'libur_nasional'),
        ('2027-03-09', 'Cuti Bersama Hari Raya Idulfitri 1448 H', 'Cuti Bersama Hari Raya Idulfitri 1448 H (SKB 3 Menteri).', 'cuti_bersama'),
        ('2027-03-10', 'Hari Raya Idulfitri 1448 Hijriah', 'Hari Libur Nasional Hari Raya Idulfitri 1448 H Hari Pertama (SKB 3 Menteri).', 'libur_nasional'),
        ('2027-03-11', 'Hari Raya Idulfitri 1448 Hijriah (Hari Kedua)', 'Hari Libur Nasional Hari Raya Idulfitri 1448 H Hari Kedua (SKB 3 Menteri).', 'libur_nasional'),
        ('2027-03-12', 'Cuti Bersama Hari Raya Idulfitri 1448 H', 'Cuti Bersama Hari Raya Idulfitri 1448 H (SKB 3 Menteri).', 'cuti_bersama'),
        ('2027-03-15', 'Cuti Bersama Hari Raya Idulfitri 1448 H', 'Cuti Bersama Hari Raya Idulfitri 1448 H (SKB 3 Menteri).', 'cuti_bersama'),
        ('2027-03-25', 'Cuti Bersama Wafat Yesus Kristus', 'Cuti Bersama Wafat Yesus Kristus (SKB 3 Menteri).', 'cuti_bersama'),
        ('2027-03-26', 'Wafat Yesus Kristus', 'Hari Libur Nasional Wafat Yesus Kristus (SKB 3 Menteri).', 'libur_nasional'),
        ('2027-03-28', 'Kebangkitan Yesus Kristus (Paskah)', 'Hari Libur Nasional Kebangkitan Yesus Kristus / Paskah (SKB 3 Menteri).', 'libur_nasional'),
        ('2027-05-01', 'Hari Buruh Internasional', 'Hari Libur Nasional Hari Buruh Internasional (SKB 3 Menteri).', 'libur_nasional'),
        ('2027-05-06', 'Kenaikan Yesus Kristus', 'Hari Libur Nasional Kenaikan Yesus Kristus (SKB 3 Menteri).', 'libur_nasional'),
        ('2027-05-17', 'Hari Raya Iduladha 1448 Hijriah', 'Hari Libur Nasional Hari Raya Iduladha 1448 H (SKB 3 Menteri).', 'libur_nasional'),
        ('2027-05-18', 'Cuti Bersama Hari Raya Iduladha 1448 H', 'Cuti Bersama Hari Raya Iduladha 1448 H (SKB 3 Menteri).', 'cuti_bersama'),
        ('2027-05-19', 'Cuti Bersama Hari Raya Waisak 2571 BE', 'Cuti Bersama Hari Raya Waisak 2571 BE (SKB 3 Menteri).', 'cuti_bersama'),
        ('2027-05-20', 'Hari Raya Waisak 2571 BE', 'Hari Libur Nasional Hari Raya Waisak 2571 BE (SKB 3 Menteri).', 'libur_nasional'),
        ('2027-06-01', 'Hari Lahir Pancasila', 'Hari Libur Nasional Hari Lahir Pancasila (SKB 3 Menteri).', 'libur_nasional'),
        ('2027-06-06', '1 Muharam Tahun Baru Islam 1449 H', 'Hari Libur Nasional 1 Muharam Tahun Baru Islam 1449 H (SKB 3 Menteri).', 'libur_nasional'),
        ('2027-08-15', 'Maulid Nabi Muhammad SAW 1449 H', 'Hari Libur Nasional Maulid Nabi Muhammad SAW 1449 H (SKB 3 Menteri).', 'libur_nasional'),
        ('2027-08-17', 'Proklamasi Kemerdekaan Republik Indonesia', 'Hari Libur Nasional HUT ke-82 Kemerdekaan Republik Indonesia (SKB 3 Menteri).', 'libur_nasional'),
        ('2027-12-24', 'Cuti Bersama Kelahiran Yesus Kristus (Natal)', 'Cuti Bersama Kelahiran Yesus Kristus / Natal (SKB 3 Menteri).', 'cuti_bersama'),
        ('2027-12-25', 'Kelahiran Yesus Kristus (Natal)', 'Hari Libur Nasional Kelahiran Yesus Kristus / Natal (SKB 3 Menteri).', 'libur_nasional'),
        ('2027-12-26', 'Hari Kedua Kelahiran Yesus Kristus', 'Hari Libur Nasional Hari Kedua Kelahiran Yesus Kristus (SKB 3 Menteri).', 'libur_nasional')
) AS nh(event_date, title, description, event_type)
    ON nh.event_date::date BETWEEN ay.start_date AND ay.end_date
WHERE NOT EXISTS (
    SELECT 1
    FROM public.academic_calendar existing
    WHERE existing.academic_year_id = ay.id
      AND existing.event_date = nh.event_date::date
      AND (
          existing.title = nh.title
          OR existing.event_type IN (
              'libur_nasional'::public.calendar_event_type,
              'cuti_bersama'::public.calendar_event_type
          )
      )
)
ON CONFLICT (academic_year_id, event_date, title) DO NOTHING;
