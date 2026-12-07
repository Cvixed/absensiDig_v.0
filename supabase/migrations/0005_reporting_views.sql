-- ============================================================================
-- Migration: 0005_reporting_views.sql
-- Project  : Sistem Absensi Digital Siswa Sekolah Binekas (Supabase / PG 15+)
-- Purpose  : PostgreSQL Views siap konsumsi frontend & export PDF dengan
--            `security_invoker = true` agar seluruh RLS tabel dasar tetap
--            berlaku saat view diakses oleh pengguna terautentikasi.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. v_weekly_attendance_report
--    Rekap mingguan per siswa & kelas untuk pemantauan berkala dan Laporan
--    ke Orang Tua (Tahap 4A pada Flowchart).
--    Akses: admin_it, admin_tu, manajemen, tim_kelas (kelasnya), keuangan,
--           orang_tua (anaknya sendiri). UKS ditolak.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE VIEW public.v_weekly_attendance_report
WITH (security_invoker = true) AS
SELECT
    s.id                                                               AS student_id,
    s.nis,
    s.nisn,
    s.full_name                                                        AS student_name,
    s.gender,
    c.id                                                               AS class_id,
    c.code                                                             AS class_code,
    c.name                                                             AS class_name,
    c.grade_level,
    c.phase,
    ay.id                                                              AS academic_year_id,
    ay.name                                                            AS academic_year_name,
    ay.semester,
    date_trunc('week', a.attendance_date)::date                        AS week_start,
    (date_trunc('week', a.attendance_date) + interval '6 days')::date  AS week_end,
    extract(isoyear FROM a.attendance_date)::integer                   AS iso_year,
    extract(week FROM a.attendance_date)::integer                      AS iso_week,
    COUNT(a.id)::integer                                               AS total_recorded_days,
    COUNT(a.id) FILTER (WHERE a.status = 'hadir')::integer             AS hadir_count,
    COUNT(a.id) FILTER (WHERE a.status = 'terlambat')::integer         AS terlambat_count,
    COUNT(a.id) FILTER (WHERE a.status = 'sakit')::integer             AS sakit_count,
    COUNT(a.id) FILTER (WHERE a.status = 'izin')::integer              AS izin_count,
    COUNT(a.id) FILTER (WHERE a.status = 'alpa')::integer              AS alpa_count,
    COUNT(a.id) FILTER (WHERE a.status = 'pulang_awal')::integer       AS pulang_awal_count,
    COALESCE(SUM(a.late_minutes), 0)::integer                          AS total_late_minutes,
    ROUND(
        CASE
            WHEN COUNT(a.id) = 0 THEN 0
            ELSE (
                COUNT(a.id) FILTER (WHERE a.status IN ('hadir', 'terlambat', 'pulang_awal'))::numeric
                / COUNT(a.id)::numeric
            ) * 100
        END,
        2
    )                                                                  AS attendance_rate_pct,
    STRING_AGG(
        DISTINCT NULLIF(trim(a.notes), ''),
        '; '
    )                                                                  AS notes_summary
FROM public.attendances a
JOIN public.students s       ON s.id = a.student_id
JOIN public.classes c        ON c.id = a.class_id
JOIN public.academic_years ay ON ay.id = a.academic_year_id
WHERE (
    current_user IN ('postgres', 'service_role', 'supabase_admin')
    OR public.get_my_role() IN ('admin_it', 'admin_tu', 'manajemen', 'tim_kelas', 'keuangan', 'orang_tua')
)
GROUP BY
    s.id, s.nis, s.nisn, s.full_name, s.gender,
    c.id, c.code, c.name, c.grade_level, c.phase,
    ay.id, ay.name, ay.semester,
    date_trunc('week', a.attendance_date),
    extract(isoyear FROM a.attendance_date),
    extract(week FROM a.attendance_date);

COMMENT ON VIEW public.v_weekly_attendance_report IS 'Rekap kehadiran mingguan per siswa & kelas untuk pemantauan berkala dan Laporan ke Orang Tua (security_invoker=true).';

-- ----------------------------------------------------------------------------
-- 2. v_monthly_attendance_report
--    Rekap bulanan total Hadir, Terlambat, Sakit, Izin, Alpa, Pulang Awal per
--    siswa & kelas untuk Rapor & Laporan Dinas (Tahap 4B pada Flowchart).
--    Menghitung hari efektif sekolah dengan mengecualikan akhir pekan dan
--    hari libur pada tabel academic_calendar (is_school_day = false).
--    Akses: admin_it, admin_tu, manajemen, tim_kelas (kelasnya), keuangan.
--           UKS dan orang_tua ditolak.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE VIEW public.v_monthly_attendance_report
WITH (security_invoker = true) AS
WITH monthly_agg AS (
    SELECT
        s.id                                                        AS student_id,
        s.nis,
        s.nisn,
        s.full_name                                                 AS student_name,
        s.gender,
        c.id                                                        AS class_id,
        c.code                                                      AS class_code,
        c.name                                                      AS class_name,
        c.grade_level,
        c.phase,
        ay.id                                                       AS academic_year_id,
        ay.name                                                     AS academic_year_name,
        ay.semester,
        date_trunc('month', a.attendance_date)::date                AS report_month,
        to_char(date_trunc('month', a.attendance_date), 'YYYY-MM')  AS year_month,
        COUNT(a.id)::integer                                        AS total_recorded_days,
        COUNT(a.id) FILTER (WHERE a.status = 'hadir')::integer      AS hadir_count,
        COUNT(a.id) FILTER (WHERE a.status = 'terlambat')::integer  AS terlambat_count,
        COUNT(a.id) FILTER (WHERE a.status = 'sakit')::integer      AS sakit_count,
        COUNT(a.id) FILTER (WHERE a.status = 'izin')::integer       AS izin_count,
        COUNT(a.id) FILTER (WHERE a.status = 'alpa')::integer       AS alpa_count,
        COUNT(a.id) FILTER (WHERE a.status = 'pulang_awal')::integer AS pulang_awal_count,
        COALESCE(SUM(a.late_minutes), 0)::integer                   AS total_late_minutes
    FROM public.attendances a
    JOIN public.students s        ON s.id = a.student_id
    JOIN public.classes c         ON c.id = a.class_id
    JOIN public.academic_years ay ON ay.id = a.academic_year_id
    WHERE (
        current_user IN ('postgres', 'service_role', 'supabase_admin')
        OR public.get_my_role() IN ('admin_it', 'admin_tu', 'manajemen', 'tim_kelas', 'keuangan', 'orang_tua')
    )
    GROUP BY
        s.id, s.nis, s.nisn, s.full_name, s.gender,
        c.id, c.code, c.name, c.grade_level, c.phase,
        ay.id, ay.name, ay.semester,
        date_trunc('month', a.attendance_date)
)
SELECT
    m.student_id,
    m.nis,
    m.nisn,
    m.student_name,
    m.gender,
    m.class_id,
    m.class_code,
    m.class_name,
    m.grade_level,
    m.phase,
    m.academic_year_id,
    m.academic_year_name,
    m.semester,
    m.report_month,
    m.year_month,
    (
        SELECT COUNT(*)::integer
        FROM generate_series(
            m.report_month,
            (m.report_month + interval '1 month - 1 day')::date,
            interval '1 day'
        ) AS d(day_date)
        WHERE extract(isodow FROM d.day_date) <= 5
          AND NOT EXISTS (
              SELECT 1
              FROM public.academic_calendar ac
              WHERE ac.academic_year_id = m.academic_year_id
                AND ac.event_date = d.day_date::date
                AND ac.is_school_day = false
                AND (ac.applies_to_phase IS NULL OR ac.applies_to_phase = m.phase)
          )
    )                                                               AS effective_school_days,
    m.total_recorded_days,
    m.hadir_count,
    m.terlambat_count,
    m.sakit_count,
    m.izin_count,
    m.alpa_count,
    m.pulang_awal_count,
    m.total_late_minutes,
    ROUND(
        CASE
            WHEN m.total_recorded_days = 0 THEN 0
            ELSE (
                (m.hadir_count + m.terlambat_count + m.pulang_awal_count)::numeric
                / m.total_recorded_days::numeric
            ) * 100
        END,
        2
    )                                                               AS attendance_rate_pct,
    (m.terlambat_count >= 3)                                        AS is_late_threshold_reached
FROM monthly_agg m;

COMMENT ON VIEW public.v_monthly_attendance_report IS 'Rekap absensi bulanan lengkap untuk Rapor & Laporan Dinas dengan perhitungan hari efektif sekolah dari kalender akademik.';

-- ----------------------------------------------------------------------------
-- 3. v_late_threshold_alerts
--    Flagging otomatis siswa yang terlambat >= 3x dalam 1 bulan berjalan
--    (berdasarkan zona waktu Asia/Jakarta) untuk ditindaklanjuti Manajemen.
--    Akses: admin_it, admin_tu, manajemen, tim_kelas (kelasnya).
-- ----------------------------------------------------------------------------
CREATE OR REPLACE VIEW public.v_late_threshold_alerts
WITH (security_invoker = true) AS
SELECT
    s.id                                                        AS student_id,
    s.nis,
    s.nisn,
    s.full_name                                                 AS student_name,
    c.id                                                        AS class_id,
    c.code                                                      AS class_code,
    c.name                                                      AS class_name,
    c.grade_level,
    c.phase,
    ay.id                                                       AS academic_year_id,
    ay.name                                                     AS academic_year_name,
    date_trunc('month', a.attendance_date)::date                AS report_month,
    to_char(date_trunc('month', a.attendance_date), 'YYYY-MM')  AS year_month,
    COUNT(a.id)::integer                                        AS late_count,
    COALESCE(SUM(a.late_minutes), 0)::integer                   AS total_late_minutes,
    ROUND(COALESCE(AVG(a.late_minutes), 0), 1)                  AS avg_late_minutes,
    ARRAY_AGG(a.attendance_date ORDER BY a.attendance_date ASC) AS late_dates,
    MAX(a.attendance_date)                                      AS latest_late_date,
    CASE
        WHEN COUNT(a.id) >= 5 THEN 'peringatan_keras'
        ELSE 'peringatan_1'
    END                                                         AS alert_level,
    CASE
        WHEN COUNT(a.id) >= 5 THEN 'Pemanggilan orang tua & pembinaan intensif oleh Manajemen Sekolah'
        ELSE 'Pemberian nasihat & pemantauan oleh Manajemen Sekolah dan Wali Kelas'
    END                                                         AS recommended_action
FROM public.attendances a
JOIN public.students s        ON s.id = a.student_id
JOIN public.classes c         ON c.id = a.class_id
JOIN public.academic_years ay ON ay.id = a.academic_year_id
WHERE a.status = 'terlambat'
  AND date_trunc('month', a.attendance_date)::date = date_trunc('month', (now() AT TIME ZONE 'Asia/Jakarta')::date)::date
  AND (
      current_user IN ('postgres', 'service_role', 'supabase_admin')
      OR public.get_my_role() IN ('admin_it', 'admin_tu', 'manajemen', 'tim_kelas')
  )
GROUP BY
    s.id, s.nis, s.nisn, s.full_name,
    c.id, c.code, c.name, c.grade_level, c.phase,
    ay.id, ay.name,
    date_trunc('month', a.attendance_date)
HAVING COUNT(a.id) >= 3;

COMMENT ON VIEW public.v_late_threshold_alerts IS 'Penanda otomatis siswa terlambat >= 3 kali pada bulan berjalan untuk tindak lanjut Manajemen Sekolah.';

-- ----------------------------------------------------------------------------
-- 4. v_student_health_summary
--    Rekap khusus data ketidakhadiran karena Sakit & catatan kesehatan
--    (Kualitas Kesehatan) untuk akses tim UKS dan pemantauan Manajemen.
--    Akses: admin_it, admin_tu, manajemen, uks, tim_kelas (kelasnya).
--           Keuangan dan orang_tua ditolak.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE VIEW public.v_student_health_summary
WITH (security_invoker = true) AS
SELECT
    s.id                                                        AS student_id,
    s.nis,
    s.full_name                                                 AS student_name,
    s.gender,
    c.id                                                        AS class_id,
    c.code                                                      AS class_code,
    c.name                                                      AS class_name,
    c.phase,
    ay.id                                                       AS academic_year_id,
    ay.name                                                     AS academic_year_name,
    s.medical_notes,
    s.emergency_contact_name,
    s.emergency_contact_phone,
    date_trunc('month', a.attendance_date)::date                AS report_month,
    to_char(date_trunc('month', a.attendance_date), 'YYYY-MM')  AS year_month,
    COUNT(a.id) FILTER (WHERE a.status = 'sakit')::integer      AS sick_days_count,
    COUNT(a.id)::integer                                        AS health_incident_count,
    MAX(a.attendance_date)                                      AS latest_sick_date,
    (
        ARRAY_AGG(a.health_notes ORDER BY a.attendance_date DESC, a.updated_at DESC)
        FILTER (WHERE NULLIF(trim(a.health_notes), '') IS NOT NULL)
    )[1]                                                        AS latest_health_notes,
    (
        ARRAY_AGG(a.uks_followup_status ORDER BY a.attendance_date DESC, a.updated_at DESC)
    )[1]                                                        AS latest_uks_followup_status,
    (
        ARRAY_AGG(a.uks_followup_notes ORDER BY a.attendance_date DESC, a.updated_at DESC)
        FILTER (WHERE NULLIF(trim(a.uks_followup_notes), '') IS NOT NULL)
    )[1]                                                        AS latest_uks_followup_notes,
    JSONB_AGG(
        JSONB_BUILD_OBJECT(
            'attendance_id', a.id,
            'attendance_date', a.attendance_date,
            'status', a.status,
            'health_notes', a.health_notes,
            'uks_followup_status', a.uks_followup_status,
            'uks_followup_notes', a.uks_followup_notes
        )
        ORDER BY a.attendance_date DESC
    )                                                           AS health_records,
    (
        COUNT(a.id) FILTER (WHERE a.status = 'sakit') >= 2
        OR (ARRAY_AGG(a.uks_followup_status ORDER BY a.attendance_date DESC, a.updated_at DESC))[1]
            IN ('perlu_pemantauan', 'dalam_penanganan')
    )                                                           AS needs_attention
FROM public.attendances a
JOIN public.students s        ON s.id = a.student_id
JOIN public.classes c         ON c.id = a.class_id
JOIN public.academic_years ay ON ay.id = a.academic_year_id
WHERE (a.status = 'sakit' OR NULLIF(trim(a.health_notes), '') IS NOT NULL)
  AND (
      current_user IN ('postgres', 'service_role', 'supabase_admin')
      OR public.get_my_role() IN ('admin_it', 'admin_tu', 'manajemen', 'uks', 'tim_kelas')
  )
GROUP BY
    s.id, s.nis, s.full_name, s.gender,
    s.medical_notes, s.emergency_contact_name, s.emergency_contact_phone,
    c.id, c.code, c.name, c.phase,
    ay.id, ay.name,
    date_trunc('month', a.attendance_date);

COMMENT ON VIEW public.v_student_health_summary IS 'Rekap Kualitas Kesehatan siswa (status sakit & catatan medis) khusus akses tim UKS, Manajemen, Admin, dan Tim Kelas.';

-- ----------------------------------------------------------------------------
-- 5. Hak Akses View (Hanya authenticated; anon ditolak)
-- ----------------------------------------------------------------------------
REVOKE ALL ON public.v_weekly_attendance_report  FROM PUBLIC, anon;
REVOKE ALL ON public.v_monthly_attendance_report FROM PUBLIC, anon;
REVOKE ALL ON public.v_late_threshold_alerts     FROM PUBLIC, anon;
REVOKE ALL ON public.v_student_health_summary    FROM PUBLIC, anon;

GRANT SELECT ON public.v_weekly_attendance_report  TO authenticated;
GRANT SELECT ON public.v_monthly_attendance_report TO authenticated;
GRANT SELECT ON public.v_late_threshold_alerts     TO authenticated;
GRANT SELECT ON public.v_student_health_summary    TO authenticated;
