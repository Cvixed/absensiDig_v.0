-- ============================================================================
-- Migration: 0012_uks_parent_whatsapp_rls.sql
-- Project  : Sistem Absensi Digital Siswa Sekolah Binekas (Supabase / PG 15+)
-- Purpose  : Mengizinkan peran `uks` melihat kontak orang tua untuk siswa yang
--            tercatat sakit/relevan kesehatan, serta mengirim & melihat riwayat
--            notifikasi kesehatan (`health_notice`) ke `parent_notifications`.
-- ============================================================================

-- 1. Perbarui can_view_profile agar UKS dapat membaca nama & nomor WA orang tua
--    khusus untuk siswa yang relevan secara kesehatan (`is_student_health_relevant`).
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

    -- UKS dapat melihat profil orang tua dari siswa yang memiliki catatan sakit / kesehatan
    IF v_role = 'uks' THEN
        RETURN EXISTS (
            SELECT 1
            FROM public.student_parents sp
            WHERE sp.parent_id = p_target_profile_id
              AND public.is_student_health_relevant(sp.student_id)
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

    RETURN false;
END;
$$;

-- 2. Izinkan UKS membaca relasi student_parents khusus siswa yang relevan kesehatan
DROP POLICY IF EXISTS "student_parents_select_by_role" ON public.student_parents;
CREATE POLICY "student_parents_select_by_role" ON public.student_parents
    FOR SELECT TO authenticated
    USING (
        public.get_my_role() IN ('admin_it', 'admin_tu', 'manajemen', 'keuangan')
        OR (public.get_my_role() = 'tim_kelas' AND public.is_teacher_of_student(student_id))
        OR (public.get_my_role() = 'uks' AND public.is_student_health_relevant(student_id))
        OR (public.get_my_role() = 'orang_tua' AND parent_id = auth.uid())
    );

-- 3. Izinkan UKS melihat & mengirim notifikasi tipe `health_notice` untuk siswa relevan kesehatan
DROP POLICY IF EXISTS "parent_notifications_select_by_role" ON public.parent_notifications;
CREATE POLICY "parent_notifications_select_by_role" ON public.parent_notifications
    FOR SELECT TO authenticated
    USING (
        public.get_my_role() IN ('admin_it', 'admin_tu', 'manajemen', 'keuangan')
        OR (public.get_my_role() = 'tim_kelas' AND public.is_teacher_of_student(student_id))
        OR (
            public.get_my_role() = 'uks'
            AND notification_type = 'health_notice'
            AND public.is_student_health_relevant(student_id)
        )
        OR (public.get_my_role() = 'orang_tua' AND (parent_id = auth.uid() OR public.is_parent_of(student_id)))
    );

DROP POLICY IF EXISTS "parent_notifications_insert_by_role" ON public.parent_notifications;
CREATE POLICY "parent_notifications_insert_by_role" ON public.parent_notifications
    FOR INSERT TO authenticated
    WITH CHECK (
        public.get_my_role() IN ('admin_it', 'admin_tu', 'manajemen', 'keuangan')
        OR (public.get_my_role() = 'tim_kelas' AND public.is_teacher_of_student(student_id))
        OR (
            public.get_my_role() = 'uks'
            AND notification_type = 'health_notice'
            AND public.is_student_health_relevant(student_id)
        )
    );

-- 4. Sinkronkan nomor WA & nama orang tua terdaftar ke emergency_contact siswa bila masih kosong
UPDATE public.students s
SET
    emergency_contact_name = COALESCE(NULLIF(trim(s.emergency_contact_name), ''), p.full_name),
    emergency_contact_phone = p.phone,
    updated_at = now()
FROM public.student_parents sp
JOIN public.profiles p ON p.id = sp.parent_id
WHERE sp.student_id = s.id
  AND p.is_active = true
  AND NULLIF(trim(p.phone), '') IS NOT NULL
  AND NULLIF(trim(s.emergency_contact_phone), '') IS NULL;
