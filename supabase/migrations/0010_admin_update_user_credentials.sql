-- ============================================================================
-- Migration: 0010_admin_update_user_credentials.sql
-- Project  : Sistem Absensi Digital Siswa Sekolah Binekas (Supabase / PG 15+)
-- Purpose  : Menyediakan RPC aman khusus `admin_it` untuk memperbarui
--            peran (app_metadata.role), konfirmasi email, dan kata sandi
--            (`encrypted_password`) akun pengguna langsung pada `auth.users`
--            tanpa bergantung pada Edge Function `admin-update-user`.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.admin_update_user_credentials(
    p_user_id uuid,
    p_role public.user_role DEFAULT NULL,
    p_password text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, auth
AS $$
DECLARE
    v_caller_role public.user_role;
    v_target_role public.user_role;
    v_clean_password text;
    v_password_updated boolean := false;
BEGIN
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'Autentikasi diperlukan.'
            USING ERRCODE = 'insufficient_privilege';
    END IF;

    v_caller_role := public.get_my_role();
    IF v_caller_role IS DISTINCT FROM 'admin_it' THEN
        RAISE EXCEPTION 'Hanya Tim IT (admin_it) yang berwenang memperbarui akun atau kata sandi pengguna.'
            USING ERRCODE = 'insufficient_privilege';
    END IF;

    IF p_user_id IS NULL THEN
        RETURN jsonb_build_object('ok', false, 'error', 'ID akun pengguna wajib diisi.');
    END IF;

    v_clean_password := NULLIF(p_password, '');
    IF v_clean_password IS NOT NULL AND char_length(v_clean_password) < 8 THEN
        RAISE EXCEPTION 'Kata sandi baru minimal 8 karakter.'
            USING ERRCODE = 'check_violation';
    END IF;

    SELECT COALESCE(p_role, pr.role)
    INTO v_target_role
    FROM public.profiles pr
    WHERE pr.id = p_user_id;

    IF v_target_role IS NULL THEN
        v_target_role := COALESCE(p_role, 'orang_tua'::public.user_role);
    END IF;

    IF v_clean_password IS NOT NULL THEN
        v_password_updated := true;
    END IF;

    UPDATE auth.users
    SET
        email_confirmed_at = COALESCE(email_confirmed_at, now()),
        raw_app_meta_data = COALESCE(raw_app_meta_data, '{}'::jsonb)
            || jsonb_build_object('role', v_target_role::text),
        encrypted_password = CASE
            WHEN v_password_updated THEN crypt(v_clean_password, gen_salt('bf'))
            ELSE encrypted_password
        END,
        updated_at = now()
    WHERE id = p_user_id;

    IF NOT FOUND THEN
        RETURN jsonb_build_object('ok', false, 'error', 'Akun autentikasi tidak ditemukan.');
    END IF;

    IF p_role IS NOT NULL THEN
        UPDATE public.profiles
        SET
            role = v_target_role,
            updated_at = now()
        WHERE id = p_user_id
          AND role IS DISTINCT FROM v_target_role;
    END IF;

    RETURN jsonb_build_object(
        'ok', true,
        'user_id', p_user_id,
        'role', v_target_role::text,
        'password_updated', v_password_updated
    );
END;
$$;

REVOKE ALL ON FUNCTION public.admin_update_user_credentials(uuid, public.user_role, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_update_user_credentials(uuid, public.user_role, text) TO authenticated;

COMMENT ON FUNCTION public.admin_update_user_credentials(uuid, public.user_role, text) IS
    'RPC khusus admin_it untuk memperbarui role, konfirmasi email, dan kata sandi akun di auth.users secara aman.';
