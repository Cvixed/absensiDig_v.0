-- ============================================================================
-- Migration: 0007_table_grants.sql
-- Project  : Sistem Absensi Digital Siswa Sekolah Binekas (Supabase / PG 15+)
-- Purpose  : Memberikan hak akses SQL tingkat skema & tabel (GRANT) kepada role
--            `authenticated` dan `service_role` agar RLS policies pada 0004
--            dapat dievaluasi tanpa error "permission denied for table ...".
-- ============================================================================

-- 1. Pastikan role authenticated & service_role dapat mengakses schema public dan sequence
GRANT USAGE ON SCHEMA public TO authenticated, service_role;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated, service_role;

-- 2. Blokir akses langsung tabel dari role PUBLIC dan anon (unauthenticated)
REVOKE ALL ON TABLE
    public.profiles,
    public.academic_years,
    public.classes,
    public.class_teachers,
    public.students,
    public.student_parents,
    public.academic_calendar,
    public.attendances,
    public.attendance_audit_logs,
    public.parent_notifications
FROM PUBLIC, anon;

-- 3. Berikan hak akses tabel ke `authenticated`
--    (Pembatasan baris & kolom per 7 peran tetap dijaga ketat oleh RLS 0004 dan trigger 0003)
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
    public.profiles,
    public.academic_years,
    public.classes,
    public.class_teachers,
    public.students,
    public.student_parents,
    public.academic_calendar,
    public.attendances,
    public.parent_notifications
TO authenticated;

-- Tabel audit log bersifat read-only bagi klien; penulisan hanya lewat trigger SECURITY DEFINER
GRANT SELECT ON TABLE public.attendance_audit_logs TO authenticated;

-- 4. Pastikan service_role tetap memiliki akses penuh (Edge Functions)
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO service_role;

-- 5. Muat ulang schema cache PostgREST agar perubahan langsung aktif
NOTIFY pgrst, 'reload schema';
