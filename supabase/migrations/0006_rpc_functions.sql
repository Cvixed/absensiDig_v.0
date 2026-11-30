-- ============================================================================
-- Migration: 0006_rpc_functions.sql
-- Project  : Sistem Absensi Digital Siswa Sekolah Binekas (Supabase / PG 15+)
-- Purpose  : Menambahkan RPC server-side aman untuk pemindaian QR Code absensi
--            harian siswa (`scan_qr_attendance`).
-- ============================================================================

CREATE OR REPLACE FUNCTION public.scan_qr_attendance(
    p_qr_token text,
    p_mode text DEFAULT 'auto'
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_uid            uuid := auth.uid();
    v_role           public.user_role;
    v_clean_token    text := upper(trim(COALESCE(p_qr_token, '')));
    v_mode           text := lower(trim(COALESCE(p_mode, 'auto')));
    v_student        record;
    v_now            timestamptz := now();
    v_today          date := (now() AT TIME ZONE 'Asia/Jakarta')::date;
    v_local_time     time := (now() AT TIME ZONE 'Asia/Jakarta')::time;
    v_existing       public.attendances%ROWTYPE;
    v_new_status     public.attendance_status;
    v_late_minutes   integer := 0;
    v_saved          public.attendances%ROWTYPE;
    v_action_type    text;
    v_message        text;
BEGIN
    IF v_uid IS NULL THEN
        RAISE EXCEPTION 'Autentikasi diperlukan untuk melakukan scan QR absensi.'
            USING ERRCODE = 'insufficient_privilege';
    END IF;

    v_role := public.get_my_role();
    IF v_role IS NULL OR v_role NOT IN ('admin_it', 'admin_tu', 'tim_kelas') THEN
        RAISE EXCEPTION 'Peran Anda (%) tidak memiliki izin untuk memindai QR absensi siswa.', COALESCE(v_role::text, 'tidak_aktif')
            USING ERRCODE = 'insufficient_privilege';
    END IF;

    IF v_clean_token = '' THEN
        RAISE EXCEPTION 'Kode QR siswa tidak boleh kosong.'
            USING ERRCODE = 'check_violation';
    END IF;

    IF v_mode NOT IN ('auto', 'check_in', 'check_out') THEN
        RAISE EXCEPTION 'Mode scan QR tidak valid (%). Gunakan auto, check_in, atau check_out.', v_mode
            USING ERRCODE = 'check_violation';
    END IF;

    -- Cari siswa aktif berdasarkan qr_token (case-insensitive via upper/trim)
    SELECT
        s.id,
        s.nis,
        s.nisn,
        s.full_name,
        s.qr_token,
        s.class_id,
        c.name              AS class_name,
        c.code              AS class_code,
        c.academic_year_id,
        c.school_start_time,
        c.school_end_time
    INTO v_student
    FROM public.students s
    JOIN public.classes c ON c.id = s.class_id
    WHERE upper(trim(s.qr_token)) = v_clean_token
      AND s.is_active = true
      AND c.is_active = true
    LIMIT 1;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'QR Token "%" tidak ditemukan atau siswa tidak aktif.', p_qr_token
            USING ERRCODE = 'no_data_found';
    END IF;

    -- Isolasi Tim Kelas: hanya boleh scan siswa di kelas yang diampunya
    IF v_role = 'tim_kelas' AND NOT public.is_homeroom_teacher(v_student.class_id) THEN
        RAISE EXCEPTION 'Anda hanya dapat memindai QR siswa pada kelas yang Anda ampu.'
            USING ERRCODE = 'insufficient_privilege';
    END IF;

    -- Cek catatan absensi hari ini (Asia/Jakarta)
    SELECT *
    INTO v_existing
    FROM public.attendances a
    WHERE a.student_id = v_student.id
      AND a.attendance_date = v_today
    LIMIT 1;

    -- Hitung status masuk berdasarkan school_start_time kelas
    IF v_local_time > v_student.school_start_time THEN
        v_new_status := 'terlambat';
        v_late_minutes := GREATEST(
            1,
            floor(extract(epoch FROM (v_local_time - v_student.school_start_time)) / 60)::integer
        );
    ELSE
        v_new_status := 'hadir';
        v_late_minutes := 0;
    END IF;

    -- Kasus 1: Belum ada record hari ini -> Catat check-in (INSERT)
    IF NOT FOUND THEN
        IF v_mode = 'check_out' THEN
            RAISE EXCEPTION 'Siswa % belum memiliki catatan masuk (check-in) hari ini.', v_student.full_name
                USING ERRCODE = 'check_violation';
        END IF;

        INSERT INTO public.attendances (
            student_id,
            class_id,
            academic_year_id,
            attendance_date,
            status,
            check_in_time,
            late_minutes,
            input_method,
            notes,
            recorded_by,
            updated_by,
            correction_reason
        ) VALUES (
            v_student.id,
            v_student.class_id,
            v_student.academic_year_id,
            v_today,
            v_new_status,
            v_now,
            v_late_minutes,
            'qr_code',
            CASE
                WHEN v_new_status = 'terlambat'
                    THEN format('Scan QR masuk terlambat %s menit', v_late_minutes)
                ELSE 'Scan QR masuk tepat waktu'
            END,
            v_uid,
            v_uid,
            'Pencatatan check-in melalui Scan QR Code'
        )
        RETURNING * INTO v_saved;

        v_action_type := 'check_in';
        v_message := CASE
            WHEN v_new_status = 'terlambat'
                THEN format('%s tercatat TERLAMBAT (%s menit) via QR Code.', v_student.full_name, v_late_minutes)
            ELSE format('%s tercatat HADIR tepat waktu via QR Code.', v_student.full_name)
        END;

    -- Kasus 2: Sudah ada record hari ini namun check_in_time masih kosong
    ELSIF v_existing.check_in_time IS NULL THEN
        IF v_mode = 'check_out' THEN
            RAISE EXCEPTION 'Siswa % belum memiliki jam masuk hari ini sebelum scan pulang.', v_student.full_name
                USING ERRCODE = 'check_violation';
        END IF;

        UPDATE public.attendances
        SET
            status            = v_new_status,
            check_in_time     = v_now,
            late_minutes      = v_late_minutes,
            input_method      = 'qr_code',
            notes             = COALESCE(NULLIF(trim(notes), ''), CASE
                WHEN v_new_status = 'terlambat'
                    THEN format('Scan QR masuk terlambat %s menit', v_late_minutes)
                ELSE 'Scan QR masuk tepat waktu'
            END),
            updated_by        = v_uid,
            correction_reason = 'Pembaruan check-in melalui Scan QR Code'
        WHERE id = v_existing.id
        RETURNING * INTO v_saved;

        v_action_type := 'check_in';
        v_message := format('%s berhasil check-in via QR Code (%s).', v_student.full_name, v_new_status::text);

    -- Kasus 3: Sudah check-in hari ini -> Catat check-out bila belum pulang
    ELSE
        IF v_mode = 'check_in' THEN
            v_saved := v_existing;
            v_action_type := 'already_checked_in';
            v_message := format('%s sudah melakukan scan masuk hari ini pada pukul %s WIB.',
                v_student.full_name,
                to_char(v_existing.check_in_time AT TIME ZONE 'Asia/Jakarta', 'HH24:MI')
            );
        ELSIF v_existing.check_out_time IS NULL THEN
            UPDATE public.attendances
            SET
                check_out_time    = v_now,
                input_method      = 'qr_code',
                updated_by        = v_uid,
                correction_reason = 'Scan QR Code jam pulang siswa'
            WHERE id = v_existing.id
            RETURNING * INTO v_saved;

            v_action_type := 'check_out';
            v_message := format('Jam pulang %s tercatat pada %s WIB.',
                v_student.full_name,
                to_char(v_now AT TIME ZONE 'Asia/Jakarta', 'HH24:MI')
            );
        ELSE
            v_saved := v_existing;
            v_action_type := 'already_checked_out';
            v_message := format('%s sudah tercatat masuk dan pulang hari ini (%s – %s WIB).',
                v_student.full_name,
                to_char(v_existing.check_in_time AT TIME ZONE 'Asia/Jakarta', 'HH24:MI'),
                to_char(v_existing.check_out_time AT TIME ZONE 'Asia/Jakarta', 'HH24:MI')
            );
        END IF;
    END IF;

    RETURN jsonb_build_object(
        'ok', true,
        'action', v_action_type,
        'message', v_message,
        'attendance', jsonb_build_object(
            'id', v_saved.id,
            'student_id', v_saved.student_id,
            'class_id', v_saved.class_id,
            'attendance_date', v_saved.attendance_date,
            'status', v_saved.status,
            'check_in_time', v_saved.check_in_time,
            'check_out_time', v_saved.check_out_time,
            'late_minutes', v_saved.late_minutes,
            'input_method', v_saved.input_method
        ),
        'student', jsonb_build_object(
            'id', v_student.id,
            'nis', v_student.nis,
            'nisn', v_student.nisn,
            'full_name', v_student.full_name,
            'qr_token', v_student.qr_token,
            'class_id', v_student.class_id,
            'class_name', v_student.class_name,
            'class_code', v_student.class_code
        )
    );
END;
$$;

REVOKE ALL ON FUNCTION public.scan_qr_attendance(text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.scan_qr_attendance(text, text) TO authenticated;

COMMENT ON FUNCTION public.scan_qr_attendance(text, text) IS 'RPC aman untuk memproses scan QR masuk (hadir/terlambat otomatis WIB) dan scan QR pulang siswa.';
