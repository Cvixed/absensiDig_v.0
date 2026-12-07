-- ============================================================================
-- Migration: 0009_admin_delete_user_rpc.sql
-- Project  : Sistem Absensi Digital Siswa Sekolah Binekas (Supabase / PG 15+)
-- Purpose  : Menyediakan RPC aman khusus `admin_it` untuk menghapus akun
--            pengguna secara penuh (menghapus baris `auth.users`, yang otomatis
--            melakukan CASCADE ke `public.profiles`, `class_teachers`, dan
--            `student_parents`, serta SET NULL pada log historis).
-- ============================================================================

CREATE OR REPLACE FUNCTION public.admin_delete_user(
    p_user_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
    v_caller_role public.user_role;
BEGIN
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'Autentikasi diperlukan.'
            USING ERRCODE = 'insufficient_privilege';
    END IF;

    v_caller_role := public.get_my_role();
    IF v_caller_role IS DISTINCT FROM 'admin_it' THEN
        RAISE EXCEPTION 'Hanya Tim IT (admin_it) yang berwenang menghapus akun pengguna.'
            USING ERRCODE = 'insufficient_privilege';
    END IF;

    IF p_user_id IS NULL THEN
        RETURN jsonb_build_object('ok', false, 'error', 'ID akun tidak valid.');
    END IF;

    IF p_user_id = auth.uid() THEN
        RAISE EXCEPTION 'Akun yang sedang Anda gunakan untuk login tidak dapat dihapus sendiri.'
            USING ERRCODE = 'check_violation';
    END IF;

    DELETE FROM auth.users
    WHERE id = p_user_id;

    IF FOUND THEN
        RETURN jsonb_build_object(
            'ok', true,
            'deleted_user_id', p_user_id,
            'auth_deleted', true
        );
    END IF;

    -- Jika baris auth.users sudah tidak ada, bersihkan public.profiles bila masih tersisa
    DELETE FROM public.profiles
    WHERE id = p_user_id;

    IF FOUND THEN
        RETURN jsonb_build_object(
            'ok', true,
            'deleted_user_id', p_user_id,
            'auth_deleted', false
        );
    END IF;

    RETURN jsonb_build_object('ok', false, 'error', 'Akun pengguna tidak ditemukan.');
END;
$$;

REVOKE ALL ON FUNCTION public.admin_delete_user(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_delete_user(uuid) TO authenticated;

COMMENT ON FUNCTION public.admin_delete_user(uuid) IS
    'RPC khusus admin_it untuk menghapus akun pengguna dari auth.users dan public.profiles secara aman.';
