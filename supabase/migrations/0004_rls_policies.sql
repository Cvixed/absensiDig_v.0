-- ============================================================================
-- Migration: 0004_rls_policies.sql
-- Project  : Sistem Absensi Digital Siswa Sekolah Binekas (Supabase / PG 15+)
-- Purpose  : Mengaktifkan Row Level Security (RLS) di seluruh tabel, membuat
--            helper function SECURITY DEFINER anti-rekursi, serta menerapkan
--            matriks hak akses RBAC ketat untuk 7 role.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Helper Functions (SECURITY DEFINER + search_path terkunci)
-- ----------------------------------------------------------------------------
-- Semua helper menggunakan SECURITY DEFINER agar dapat membaca tabel referensi
-- tanpa memicu infinite recursion pada evaluasi policy RLS.

-- 1a. Mengambil role aktif pengguna yang sedang login
CREATE OR REPLACE FUNCTION public.get_my_role()
RETURNS public.user_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT p.role
    FROM public.profiles p
    WHERE p.id = auth.uid()
      AND p.is_active = true
    LIMIT 1;
$$;

-- 1b. Mengecek apakah pengguna login adalah guru / wali kelas dari p_class_id
CREATE OR REPLACE FUNCTION public.is_homeroom_teacher(p_class_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.class_teachers ct
        WHERE ct.class_id = p_class_id
          AND ct.teacher_id = auth.uid()
    );
$$;

-- 1c. Mengecek apakah pengguna login mengampu kelas tempat p_student_id terdaftar
CREATE OR REPLACE FUNCTION public.is_teacher_of_student(p_student_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.students s
        JOIN public.class_teachers ct ON ct.class_id = s.class_id
        WHERE s.id = p_student_id
          AND ct.teacher_id = auth.uid()
    );
$$;

-- 1d. Mengecek apakah pengguna login adalah orang tua / wali dari p_student_id
CREATE OR REPLACE FUNCTION public.is_parent_of(p_student_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.student_parents sp
        WHERE sp.student_id = p_student_id
          AND sp.parent_id = auth.uid()
    );
$$;

-- 1e. Mengecek apakah anak pengguna login terdaftar pada p_class_id
CREATE OR REPLACE FUNCTION public.is_parent_of_class(p_class_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.students s
        JOIN public.student_parents sp ON sp.student_id = s.id
        WHERE s.class_id = p_class_id
          AND sp.parent_id = auth.uid()
    );
$$;

-- 1f. Mengecek apakah siswa relevan untuk tim UKS (pernah sakit / ada catatan medis)
CREATE OR REPLACE FUNCTION public.is_student_health_relevant(p_student_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.students s
        WHERE s.id = p_student_id
          AND NULLIF(trim(s.medical_notes), '') IS NOT NULL
    )
    OR EXISTS (
        SELECT 1
        FROM public.attendances a
        WHERE a.student_id = p_student_id
          AND (a.status = 'sakit' OR NULLIF(trim(a.health_notes), '') IS NOT NULL)
    );
$$;

-- 1g. Mengecek izin melihat profil pengguna lain sesuai konteks relasi
CREATE OR REPLACE FUNCTION public.can_view_profile(p_target_profile_id uuid)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_role public.user_role := public.get_my_role();
BEGIN
    IF p_target_profile_id = auth.uid() THEN
        RETURN true;
    END IF;

    IF v_role IN ('admin_it', 'admin_tu', 'manajemen', 'keuangan') THEN
        RETURN true;
    END IF;

    -- Tim kelas dapat melihat rekan guru di kelasnya & orang tua siswa di kelasnya
    IF v_role = 'tim_kelas' THEN
        RETURN EXISTS (
            SELECT 1
            FROM public.class_teachers ct_me
            JOIN public.class_teachers ct_other ON ct_other.class_id = ct_me.class_id
            WHERE ct_me.teacher_id = auth.uid()
              AND ct_other.teacher_id = p_target_profile_id
        )
        OR EXISTS (
            SELECT 1
            FROM public.class_teachers ct_me
            JOIN public.students s ON s.class_id = ct_me.class_id
            JOIN public.student_parents sp ON sp.student_id = s.id
            WHERE ct_me.teacher_id = auth.uid()
              AND sp.parent_id = p_target_profile_id
        );
    END IF;

    -- Orang tua dapat melihat profil wali kelas / tim kelas anaknya
    IF v_role = 'orang_tua' THEN
        RETURN EXISTS (
            SELECT 1
            FROM public.student_parents sp
            JOIN public.students s ON s.id = sp.student_id
            JOIN public.class_teachers ct ON ct.class_id = s.class_id
            WHERE sp.parent_id = auth.uid()
              AND ct.teacher_id = p_target_profile_id
        );
    END IF;

    -- UKS hanya dapat melihat profil dirinya sendiri
    RETURN false;
END;
$$;

-- Batasi eksekusi helper function hanya untuk pengguna terautentikasi
REVOKE ALL ON FUNCTION public.get_my_role() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.is_homeroom_teacher(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.is_teacher_of_student(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.is_parent_of(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.is_parent_of_class(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.is_student_health_relevant(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.can_view_profile(uuid) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.get_my_role() TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_homeroom_teacher(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_teacher_of_student(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_parent_of(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_parent_of_class(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_student_health_relevant(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.can_view_profile(uuid) TO authenticated;

-- ----------------------------------------------------------------------------
-- 2. Aktifkan RLS di Seluruh Tabel (Default Deny untuk anon & role tak berizin)
-- ----------------------------------------------------------------------------
ALTER TABLE public.profiles              ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.academic_years        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.classes               ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.class_teachers        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.students              ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_parents       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.academic_calendar     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendances           ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance_audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.parent_notifications  ENABLE ROW LEVEL SECURITY;

-- ----------------------------------------------------------------------------
-- 3. RLS Policies: public.profiles
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "profiles_select_authorized" ON public.profiles;
CREATE POLICY "profiles_select_authorized" ON public.profiles
    FOR SELECT TO authenticated
    USING (public.can_view_profile(id));

-- Hanya admin_it yang boleh membuat, mengubah role, atau menghapus akun
DROP POLICY IF EXISTS "profiles_admin_it_all" ON public.profiles;
CREATE POLICY "profiles_admin_it_all" ON public.profiles
    FOR ALL TO authenticated
    USING (public.get_my_role() = 'admin_it')
    WITH CHECK (public.get_my_role() = 'admin_it');

-- Pengguna dapat memperbarui biodata diri sendiri, namun DILARANG mengubah role / is_active
DROP POLICY IF EXISTS "profiles_update_self" ON public.profiles;
CREATE POLICY "profiles_update_self" ON public.profiles
    FOR UPDATE TO authenticated
    USING (id = auth.uid())
    WITH CHECK (
        id = auth.uid()
        AND role = public.get_my_role()
        AND is_active = true
    );

-- ----------------------------------------------------------------------------
-- 4. RLS Policies: public.academic_years
-- ----------------------------------------------------------------------------
-- Semua pengguna terautentikasi perlu membaca tahun ajaran aktif (termasuk untuk join view)
DROP POLICY IF EXISTS "academic_years_select_authenticated" ON public.academic_years;
CREATE POLICY "academic_years_select_authenticated" ON public.academic_years
    FOR SELECT TO authenticated
    USING (public.get_my_role() IS NOT NULL);

-- Admin IT & Admin TU mengelola master tahun ajaran
DROP POLICY IF EXISTS "academic_years_manage_admin" ON public.academic_years;
CREATE POLICY "academic_years_manage_admin" ON public.academic_years
    FOR ALL TO authenticated
    USING (public.get_my_role() IN ('admin_it', 'admin_tu'))
    WITH CHECK (public.get_my_role() IN ('admin_it', 'admin_tu'));

-- ----------------------------------------------------------------------------
-- 5. RLS Policies: public.classes
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "classes_select_by_role" ON public.classes;
CREATE POLICY "classes_select_by_role" ON public.classes
    FOR SELECT TO authenticated
    USING (
        public.get_my_role() IN ('admin_it', 'admin_tu', 'manajemen', 'keuangan', 'uks')
        OR (public.get_my_role() = 'tim_kelas' AND public.is_homeroom_teacher(id))
        OR (public.get_my_role() = 'orang_tua' AND public.is_parent_of_class(id))
    );

DROP POLICY IF EXISTS "classes_manage_admin" ON public.classes;
CREATE POLICY "classes_manage_admin" ON public.classes
    FOR ALL TO authenticated
    USING (public.get_my_role() IN ('admin_it', 'admin_tu'))
    WITH CHECK (public.get_my_role() IN ('admin_it', 'admin_tu'));

-- ----------------------------------------------------------------------------
-- 6. RLS Policies: public.class_teachers
-- ----------------------------------------------------------------------------
-- UKS ditolak mengakses tabel administratif penugasan guru
DROP POLICY IF EXISTS "class_teachers_select_by_role" ON public.class_teachers;
CREATE POLICY "class_teachers_select_by_role" ON public.class_teachers
    FOR SELECT TO authenticated
    USING (
        public.get_my_role() IN ('admin_it', 'admin_tu', 'manajemen', 'keuangan')
        OR (public.get_my_role() = 'tim_kelas' AND teacher_id = auth.uid())
        OR (public.get_my_role() = 'orang_tua' AND public.is_parent_of_class(class_id))
    );

DROP POLICY IF EXISTS "class_teachers_manage_admin" ON public.class_teachers;
CREATE POLICY "class_teachers_manage_admin" ON public.class_teachers
    FOR ALL TO authenticated
    USING (public.get_my_role() IN ('admin_it', 'admin_tu'))
    WITH CHECK (public.get_my_role() IN ('admin_it', 'admin_tu'));

-- ----------------------------------------------------------------------------
-- 7. RLS Policies: public.students
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "students_select_by_role" ON public.students;
CREATE POLICY "students_select_by_role" ON public.students
    FOR SELECT TO authenticated
    USING (
        public.get_my_role() IN ('admin_it', 'admin_tu', 'manajemen', 'keuangan')
        OR (public.get_my_role() = 'tim_kelas' AND public.is_homeroom_teacher(class_id))
        OR (public.get_my_role() = 'uks' AND public.is_student_health_relevant(id))
        OR (public.get_my_role() = 'orang_tua' AND public.is_parent_of(id))
    );

-- Admin IT & Admin TU mengelola master siswa (termasuk impor massal Excel)
DROP POLICY IF EXISTS "students_manage_admin" ON public.students;
CREATE POLICY "students_manage_admin" ON public.students
    FOR ALL TO authenticated
    USING (public.get_my_role() IN ('admin_it', 'admin_tu'))
    WITH CHECK (public.get_my_role() IN ('admin_it', 'admin_tu'));

-- Tim Kelas / Wali Kelas dapat menambahkan siswa satuan pada kelas yang diampunya
DROP POLICY IF EXISTS "students_insert_homeroom" ON public.students;
CREATE POLICY "students_insert_homeroom" ON public.students
    FOR INSERT TO authenticated
    WITH CHECK (
        public.get_my_role() = 'tim_kelas'
        AND public.is_homeroom_teacher(class_id)
    );

-- ----------------------------------------------------------------------------
-- 8. RLS Policies: public.student_parents
-- ----------------------------------------------------------------------------
-- UKS ditolak mengakses relasi data administratif orang tua
DROP POLICY IF EXISTS "student_parents_select_by_role" ON public.student_parents;
CREATE POLICY "student_parents_select_by_role" ON public.student_parents
    FOR SELECT TO authenticated
    USING (
        public.get_my_role() IN ('admin_it', 'admin_tu', 'manajemen', 'keuangan')
        OR (public.get_my_role() = 'tim_kelas' AND public.is_teacher_of_student(student_id))
        OR (public.get_my_role() = 'orang_tua' AND parent_id = auth.uid())
    );

DROP POLICY IF EXISTS "student_parents_manage_admin" ON public.student_parents;
CREATE POLICY "student_parents_manage_admin" ON public.student_parents
    FOR ALL TO authenticated
    USING (public.get_my_role() IN ('admin_it', 'admin_tu'))
    WITH CHECK (public.get_my_role() IN ('admin_it', 'admin_tu'));

-- ----------------------------------------------------------------------------
-- 9. RLS Policies: public.academic_calendar
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "academic_calendar_select_authenticated" ON public.academic_calendar;
CREATE POLICY "academic_calendar_select_authenticated" ON public.academic_calendar
    FOR SELECT TO authenticated
    USING (public.get_my_role() IS NOT NULL);

DROP POLICY IF EXISTS "academic_calendar_manage_admin" ON public.academic_calendar;
CREATE POLICY "academic_calendar_manage_admin" ON public.academic_calendar
    FOR ALL TO authenticated
    USING (public.get_my_role() IN ('admin_it', 'admin_tu'))
    WITH CHECK (public.get_my_role() IN ('admin_it', 'admin_tu'));

-- ----------------------------------------------------------------------------
-- 10. RLS Policies: public.attendances
-- ----------------------------------------------------------------------------
-- SELECT:
--   - admin_it, admin_tu, manajemen, keuangan : semua data
--   - tim_kelas : hanya kelas yang diampunya
--   - uks       : HANYA record sakit atau memiliki catatan kesehatan
--   - orang_tua : HANYA riwayat absensi anaknya sendiri
DROP POLICY IF EXISTS "attendances_select_by_role" ON public.attendances;
CREATE POLICY "attendances_select_by_role" ON public.attendances
    FOR SELECT TO authenticated
    USING (
        public.get_my_role() IN ('admin_it', 'admin_tu', 'manajemen', 'keuangan')
        OR (public.get_my_role() = 'tim_kelas' AND public.is_homeroom_teacher(class_id))
        OR (public.get_my_role() = 'uks' AND (status = 'sakit' OR NULLIF(trim(health_notes), '') IS NOT NULL))
        OR (public.get_my_role() = 'orang_tua' AND public.is_parent_of(student_id))
    );

-- INSERT:
--   - admin_it, admin_tu : semua kelas
--   - tim_kelas          : hanya siswa di kelas yang diampunya
DROP POLICY IF EXISTS "attendances_insert_by_role" ON public.attendances;
CREATE POLICY "attendances_insert_by_role" ON public.attendances
    FOR INSERT TO authenticated
    WITH CHECK (
        public.get_my_role() IN ('admin_it', 'admin_tu')
        OR (
            public.get_my_role() = 'tim_kelas'
            AND public.is_teacher_of_student(student_id)
            AND (class_id IS NULL OR public.is_homeroom_teacher(class_id))
        )
    );

-- UPDATE (Koreksi / Approval / Tindak Lanjut UKS):
--   - admin_it, admin_tu, manajemen, keuangan : boleh koreksi absensi (tercatat di audit log)
--   - tim_kelas : boleh koreksi hanya pada kelas yang diampunya
--   - uks       : boleh update catatan & tindak lanjut kesehatan pada record sakit
--                 (pembatasan kolom dijaga ketat oleh trigger validate_attendance_before_write)
DROP POLICY IF EXISTS "attendances_update_by_role" ON public.attendances;
CREATE POLICY "attendances_update_by_role" ON public.attendances
    FOR UPDATE TO authenticated
    USING (
        public.get_my_role() IN ('admin_it', 'admin_tu', 'manajemen', 'keuangan')
        OR (public.get_my_role() = 'tim_kelas' AND public.is_homeroom_teacher(class_id))
        OR (public.get_my_role() = 'uks' AND (status = 'sakit' OR NULLIF(trim(health_notes), '') IS NOT NULL))
    )
    WITH CHECK (
        public.get_my_role() IN ('admin_it', 'admin_tu', 'manajemen', 'keuangan')
        OR (public.get_my_role() = 'tim_kelas' AND public.is_homeroom_teacher(class_id) AND public.is_teacher_of_student(student_id))
        OR (public.get_my_role() = 'uks' AND (status = 'sakit' OR NULLIF(trim(health_notes), '') IS NOT NULL))
    );

-- DELETE: Hanya admin_it dan admin_tu (tetap tercatat di attendance_audit_logs)
DROP POLICY IF EXISTS "attendances_delete_admin" ON public.attendances;
CREATE POLICY "attendances_delete_admin" ON public.attendances
    FOR DELETE TO authenticated
    USING (public.get_my_role() IN ('admin_it', 'admin_tu'));

-- ----------------------------------------------------------------------------
-- 11. RLS Policies: public.attendance_audit_logs (Read-Only / Immutable)
-- ----------------------------------------------------------------------------
-- Tidak ada policy INSERT/UPDATE/DELETE untuk authenticated; hanya trigger
-- SECURITY DEFINER yang dapat menulis ke tabel audit ini.
-- UKS dan orang_tua ditolak mengakses log audit administratif.
DROP POLICY IF EXISTS "audit_logs_select_by_role" ON public.attendance_audit_logs;
CREATE POLICY "audit_logs_select_by_role" ON public.attendance_audit_logs
    FOR SELECT TO authenticated
    USING (
        public.get_my_role() IN ('admin_it', 'admin_tu', 'manajemen', 'keuangan')
        OR (public.get_my_role() = 'tim_kelas' AND public.is_teacher_of_student(student_id))
    );

-- ----------------------------------------------------------------------------
-- 12. RLS Policies: public.parent_notifications
-- ----------------------------------------------------------------------------
-- UKS ditolak mengakses riwayat notifikasi administratif/keuangan
DROP POLICY IF EXISTS "parent_notifications_select_by_role" ON public.parent_notifications;
CREATE POLICY "parent_notifications_select_by_role" ON public.parent_notifications
    FOR SELECT TO authenticated
    USING (
        public.get_my_role() IN ('admin_it', 'admin_tu', 'manajemen', 'keuangan')
        OR (public.get_my_role() = 'tim_kelas' AND public.is_teacher_of_student(student_id))
        OR (public.get_my_role() = 'orang_tua' AND (parent_id = auth.uid() OR public.is_parent_of(student_id)))
    );

-- Admin IT, Admin TU, Manajemen, Keuangan, serta Tim Kelas (untuk kelasnya) dapat memicu notifikasi
DROP POLICY IF EXISTS "parent_notifications_insert_by_role" ON public.parent_notifications;
CREATE POLICY "parent_notifications_insert_by_role" ON public.parent_notifications
    FOR INSERT TO authenticated
    WITH CHECK (
        public.get_my_role() IN ('admin_it', 'admin_tu', 'manajemen', 'keuangan')
        OR (public.get_my_role() = 'tim_kelas' AND public.is_teacher_of_student(student_id))
    );

-- Update status pengiriman notifikasi (mis. pending -> sent/failed) oleh admin / keuangan
DROP POLICY IF EXISTS "parent_notifications_update_by_role" ON public.parent_notifications;
CREATE POLICY "parent_notifications_update_by_role" ON public.parent_notifications
    FOR UPDATE TO authenticated
    USING (public.get_my_role() IN ('admin_it', 'admin_tu', 'keuangan'))
    WITH CHECK (public.get_my_role() IN ('admin_it', 'admin_tu', 'keuangan'));

DROP POLICY IF EXISTS "parent_notifications_delete_admin_it" ON public.parent_notifications;
CREATE POLICY "parent_notifications_delete_admin_it" ON public.parent_notifications
    FOR DELETE TO authenticated
    USING (public.get_my_role() = 'admin_it');
