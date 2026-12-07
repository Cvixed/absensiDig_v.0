-- ============================================================================
-- Migration: 0008_admin_user_rpc_and_confirm.sql
-- Project  : Sistem Absensi Digital Siswa Sekolah Binekas (Supabase / PG 15+)
-- Purpose  : 1) Menyediakan RPC aman khusus `admin_it` untuk mengonfirmasi email
--               & menyinkronkan role pada `auth.users` ketika akun dibuat/diubah
--               melalui Manajemen Akun tanpa Edge Function `admin-create-user`.
--            2) Mengonfirmasi akun-akun aktif pada `public.profiles` yang sudah
--               didaftarkan sebelumnya agar dapat langsung login sesuai perannya.
-- ============================================================================

-- 1. Sinkronkan akun yang sudah ada di public.profiles namun email_confirmed_at masih NULL
UPDATE auth.users u
SET
    email_confirmed_at = COALESCE(u.email_confirmed_at, now()),
    raw_app_meta_data = COALESCE(u.raw_app_meta_data, '{}'::jsonb)
        || jsonb_build_object('role', p.role::text),
    updated_at = now()
FROM public.profiles p
WHERE p.id = u.id
  AND (
      u.email_confirmed_at IS NULL
      OR (u.raw_app_meta_data ->> 'role') IS DISTINCT FROM p.role::text
  );

-- 2. RPC khusus admin_it untuk konfirmasi email & sinkronisasi app_metadata.role
CREATE OR REPLACE FUNCTION public.admin_confirm_and_sync_user(
    p_user_id uuid,
    p_role public.user_role DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
    v_caller_role public.user_role;
    v_target_role public.user_role;
BEGIN
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'Autentikasi diperlukan.'
            USING ERRCODE = 'insufficient_privilege';
    END IF;

    v_caller_role := public.get_my_role();
    IF v_caller_role IS DISTINCT FROM 'admin_it' THEN
        RAISE EXCEPTION 'Hanya Tim IT (admin_it) yang berwenang mengonfirmasi atau menyinkronkan akun.'
            USING ERRCODE = 'insufficient_privilege';
    END IF;

    SELECT COALESCE(p_role, pr.role)
    INTO v_target_role
    FROM public.profiles pr
    WHERE pr.id = p_user_id;

    IF v_target_role IS NULL THEN
        v_target_role := COALESCE(p_role, 'orang_tua'::public.user_role);
    END IF;

    UPDATE auth.users
    SET
        email_confirmed_at = COALESCE(email_confirmed_at, now()),
        raw_app_meta_data = COALESCE(raw_app_meta_data, '{}'::jsonb)
            || jsonb_build_object('role', v_target_role::text),
        updated_at = now()
    WHERE id = p_user_id;

    IF NOT FOUND THEN
        RETURN jsonb_build_object('ok', false, 'error', 'User auth tidak ditemukan.');
    END IF;

    RETURN jsonb_build_object(
        'ok', true,
        'user_id', p_user_id,
        'role', v_target_role::text
    );
END;
$$;

REVOKE ALL ON FUNCTION public.admin_confirm_and_sync_user(uuid, public.user_role) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_confirm_and_sync_user(uuid, public.user_role) TO authenticated;

COMMENT ON FUNCTION public.admin_confirm_and_sync_user(uuid, public.user_role) IS
    'RPC khusus admin_it untuk mengonfirmasi email_confirmed_at dan menyinkronkan raw_app_meta_data.role pada auth.users.';
