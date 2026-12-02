-- ============================================================================
-- Seed Data: supabase/seed.sql
-- Project  : Sistem Absensi Digital Siswa Sekolah Binekas (Pilot Kelas 5 Binangkit)
-- Purpose  : Data dummy realistis & idempoten untuk pengujian lokal via
--            `supabase db reset`:
--            - 8 akun pengguna mencakup seluruh 7 role RBAC (password: Binekas2026!)
--            - Tahun Ajaran aktif 2026/2027 Semester 1
--            - Kelas pilot: Kelas 5 Binangkit (+ Kelas 4 Somantri untuk uji isolasi RLS)
--            - 5 siswa pilot dengan NIS & QR Token unik
--            - Variasi absensi bulan berjalan (termasuk 1 siswa terlambat 3x,
--              1 siswa sakit 2x untuk UKS, 1 siswa pulang_awal, 1 siswa alpa/izin)
--            - Simulasi 1 koreksi absensi untuk memicu attendance_audit_logs
--            - Riwayat notifikasi orang tua (alpa & weekly report)
-- ============================================================================

DO $$
DECLARE
    -- Deterministic UUIDs: Users (7 RBAC roles + 1 extra parent for isolation testing)
    v_admin_it_id      CONSTANT uuid := '00000000-0000-0000-0000-000000000101';
    v_admin_tu_id      CONSTANT uuid := '00000000-0000-0000-0000-000000000102';
    v_manajemen_id     CONSTANT uuid := '00000000-0000-0000-0000-000000000103';
    v_tim_kelas_id     CONSTANT uuid := '00000000-0000-0000-0000-000000000104';
    v_keuangan_id      CONSTANT uuid := '00000000-0000-0000-0000-000000000105';
    v_uks_id           CONSTANT uuid := '00000000-0000-0000-0000-000000000106';
    v_ortu_rafli_id    CONSTANT uuid := '00000000-0000-0000-0000-000000000107';
    v_ortu_cantika_id  CONSTANT uuid := '00000000-0000-0000-0000-000000000108';

    -- Deterministic UUIDs: Academic Year & Classes (Kelas 1-6: Fase A, Fase B, Fase C)
    v_ay_id            CONSTANT uuid := '00000000-0000-0000-0000-000000000201';
    v_class_1_id       CONSTANT uuid := '00000000-0000-0000-0000-000000000303';
    v_class_2_id       CONSTANT uuid := '00000000-0000-0000-0000-000000000304';
    v_class_3_id       CONSTANT uuid := '00000000-0000-0000-0000-000000000305';
    v_class_4som_id    CONSTANT uuid := '00000000-0000-0000-0000-000000000302';
    v_class_5bin_id    CONSTANT uuid := '00000000-0000-0000-0000-000000000301';
    v_class_6_id       CONSTANT uuid := '00000000-0000-0000-0000-000000000306';

    -- Deterministic UUIDs: 5 Pilot Students (Kelas 5 Binangkit) + 1 Control Student (Kelas 4 Somantri)
    v_st_rafli_id      CONSTANT uuid := '00000000-0000-0000-0000-000000000401'; -- Terlambat 3x (Alert)
    v_st_cantika_id    CONSTANT uuid := '00000000-0000-0000-0000-000000000402'; -- Sakit 2x (UKS)
    v_st_farhan_id     CONSTANT uuid := '00000000-0000-0000-0000-000000000403'; -- Alpa + Koreksi Izin
    v_st_nayla_id      CONSTANT uuid := '00000000-0000-0000-0000-000000000404'; -- Pulang Awal + Hadir
    v_st_daffa_id      CONSTANT uuid := '00000000-0000-0000-0000-000000000405'; -- Hadir 100% QR Code
    v_st_other_id      CONSTANT uuid := '00000000-0000-0000-0000-000000000406'; -- Siswa Kelas 4 Somantri

    v_pw_hash          text;
    v_month_start      date := date_trunc('month', (now() AT TIME ZONE 'Asia/Jakarta')::date)::date;
    v_workdays         date[];
    v_d1               date;
    v_d2               date;
    v_d3               date;
    v_d4               date;
    v_d5               date;
    v_holiday_date     date;
    v_farhan_alpa_id   uuid;
    v_farhan_izin_id   uuid;

    v_user_rec         record;
BEGIN
    -- Pastikan fungsi pgcrypto tersedia baik di schema extensions maupun public
    PERFORM set_config('search_path', 'public, extensions', true);
    v_pw_hash := crypt('Binekas2026!', gen_salt('bf'));

    -- ------------------------------------------------------------------------
    -- 1. Seed Auth Users & Identities (Password seluruh akun uji: Binekas2026!)
    -- ------------------------------------------------------------------------
    FOR v_user_rec IN
        SELECT * FROM (VALUES
            (v_admin_it_id,     'admin.it@binekas.sch.id',        'Tim IT Sekolah Binekas',   '628110000001', 'admin_it',  'NIP-IT-001',   'IT & Keamanan Sistem'),
            (v_admin_tu_id,     'admin.tu@binekas.sch.id',        'Bapak Restu Pratama',      '628110000002', 'admin_tu',  'NIP-TU-001',   'Tata Usaha & Operator (PIC)'),
            (v_manajemen_id,    'manajemen@binekas.sch.id',       'Drs. Hendra Wijaya',       '628110000003', 'manajemen', 'NIP-MG-001',   'Manajemen Sekolah / Kepala Sekolah'),
            (v_tim_kelas_id,    'wali.5binangkit@binekas.sch.id', 'Ibu Wahyu Lestari, S.Pd',  '628110000004', 'tim_kelas', 'NIP-GR-005',   'Wali Kelas 5 Binangkit'),
            (v_keuangan_id,     'keuangan@binekas.sch.id',        'Ibu Maya Kusuma, S.E',     '628110000005', 'keuangan',  'NIP-KU-001',   'Bagian Keuangan'),
            (v_uks_id,          'uks@binekas.sch.id',             'Ns. Rina Kartika, S.Kep',  '628110000006', 'uks',       'NIP-UKS-001',  'Unit Kesehatan Sekolah (UKS)'),
            (v_ortu_rafli_id,   'ortu.rafli@binekas.sch.id',      'Bapak Teguh Mahendra',     '628125005001', 'orang_tua', NULL,           'Orang Tua Siswa'),
            (v_ortu_cantika_id, 'ortu.cantika@binekas.sch.id',    'Ibu Wulan Maharani',       '628135005002', 'orang_tua', NULL,           'Orang Tua Siswa')
        ) AS t(uid, email, full_name, phone, role_name, nip, unit)
    LOOP
        INSERT INTO auth.users (
            instance_id, id, aud, role, email, encrypted_password,
            email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
            created_at, updated_at,
            confirmation_token, email_change, email_change_token_new, recovery_token,
            is_sso_user
        ) VALUES (
            '00000000-0000-0000-0000-000000000000',
            v_user_rec.uid,
            'authenticated',
            'authenticated',
            v_user_rec.email,
            v_pw_hash,
            now(),
            jsonb_build_object('provider', 'email', 'providers', ARRAY['email'], 'role', v_user_rec.role_name),
            jsonb_build_object('full_name', v_user_rec.full_name),
            now(),
            now(),
            '', '', '', '',
            false
        )
        ON CONFLICT (id) DO NOTHING;

        INSERT INTO auth.identities (
            id, user_id, provider_id, identity_data, provider,
            last_sign_in_at, created_at, updated_at
        ) VALUES (
            v_user_rec.uid,
            v_user_rec.uid,
            v_user_rec.uid::text,
            jsonb_build_object(
                'sub', v_user_rec.uid::text,
                'email', v_user_rec.email,
                'email_verified', true,
                'phone_verified', false
            ),
            'email',
            now(), now(), now()
        )
        ON CONFLICT DO NOTHING;

        INSERT INTO public.profiles (id, full_name, email, phone, role, nip, unit, is_active)
        VALUES (
            v_user_rec.uid,
            v_user_rec.full_name,
            v_user_rec.email,
            v_user_rec.phone,
            v_user_rec.role_name::public.user_role,
            v_user_rec.nip,
            v_user_rec.unit,
            true
        )
        ON CONFLICT (id) DO UPDATE SET
            full_name = EXCLUDED.full_name,
            phone     = EXCLUDED.phone,
            role      = EXCLUDED.role,
            nip       = EXCLUDED.nip,
            unit      = EXCLUDED.unit,
            is_active = true;
    END LOOP;

    -- ------------------------------------------------------------------------
    -- 2. Master Tahun Ajaran & Kelas Pilot
    -- ------------------------------------------------------------------------
    INSERT INTO public.academic_years (id, code, name, semester, start_date, end_date, is_active)
    VALUES (
        v_ay_id,
        '2026-2027-S1',
        '2026/2027',
        1,
        DATE '2026-07-13',
        DATE '2026-12-23',
        true
    )
    ON CONFLICT (id) DO NOTHING;

    INSERT INTO public.classes (id, academic_year_id, code, name, grade_level, phase, school_start_time, school_end_time)
    VALUES
        (v_class_1_id,    v_ay_id, '1-KELAS-1',   'Kelas 1',           1, 'fase_a', TIME '07:00:00', TIME '12:00:00'),
        (v_class_2_id,    v_ay_id, '2-KELAS-2',   'Kelas 2',           2, 'fase_a', TIME '07:00:00', TIME '12:00:00'),
        (v_class_3_id,    v_ay_id, '3-KELAS-3',   'Kelas 3',           3, 'fase_b', TIME '07:00:00', TIME '13:00:00'),
        (v_class_4som_id, v_ay_id, '4-KELAS-4',   'Kelas 4',           4, 'fase_b', TIME '07:00:00', TIME '13:30:00'),
        (v_class_5bin_id, v_ay_id, '5-KELAS-5',   'Kelas 5',           5, 'fase_c', TIME '07:00:00', TIME '14:00:00'),
        (v_class_6_id,    v_ay_id, '6-KELAS-6',   'Kelas 6',           6, 'fase_c', TIME '07:00:00', TIME '14:00:00')
    ON CONFLICT (id) DO NOTHING;

    -- Penugasan Wali Kelas 5 Binangkit (hanya mengampu Kelas 5 Binangkit)
    INSERT INTO public.class_teachers (class_id, teacher_id, is_homeroom)
    VALUES (v_class_5bin_id, v_tim_kelas_id, true)
    ON CONFLICT (class_id, teacher_id) DO NOTHING;

    -- ------------------------------------------------------------------------
    -- 3. Master 5 Siswa Pilot (Kelas 5 Binangkit) + 1 Siswa Kelas Pembanding
    -- ------------------------------------------------------------------------
    INSERT INTO public.students (
        id, nis, nisn, qr_token, full_name, gender, birth_date, class_id,
        medical_notes, emergency_contact_name, emergency_contact_phone, imported_batch_id
    ) VALUES
        (
            v_st_rafli_id, '202605001', '0145005001', 'BNK-QR-5BIN-001',
            'Rafli Arjuna Mahendra', 'L', DATE '2015-04-12', v_class_5bin_id,
            NULL, 'Bapak Teguh Mahendra', '628125005001', 'PILOT-EXCEL-2026-01'
        ),
        (
            v_st_cantika_id, '202605002', '0145005002', 'BNK-QR-5BIN-002',
            'Cantika Putri Maharani', 'P', DATE '2015-08-21', v_class_5bin_id,
            'Riwayat asma ringan — bawa inhaler saat jam olahraga',
            'Ibu Wulan Maharani', '628135005002', 'PILOT-EXCEL-2026-01'
        ),
        (
            v_st_farhan_id, '202605003', '0145005003', 'BNK-QR-5BIN-003',
            'Farhan Alfarizi Pratama', 'L', DATE '2015-01-30', v_class_5bin_id,
            NULL, 'Bapak Ridwan Alfarizi', '628565005003', 'PILOT-EXCEL-2026-01'
        ),
        (
            v_st_nayla_id, '202605004', '0145005004', 'BNK-QR-5BIN-004',
            'Nayla Azzahra Kusuma', 'P', DATE '2015-11-05', v_class_5bin_id,
            'Alergi dingin ringan', 'Ibu Santi Kusuma', '628125005004', 'PILOT-EXCEL-2026-01'
        ),
        (
            v_st_daffa_id, '202605005', '0145005005', 'BNK-QR-5BIN-005',
            'Daffa Ramadhan Wijaya', 'L', DATE '2015-06-18', v_class_5bin_id,
            NULL, 'Bapak Deni Wijaya', '628575005005', 'PILOT-EXCEL-2026-01'
        ),
        (
            v_st_other_id, '202604001', '0154004001', 'BNK-QR-4SOM-001',
            'Aditya Pratama Putra', 'L', DATE '2016-02-14', v_class_4som_id,
            NULL, 'Bapak Budi Pratama', '628124004001', 'PILOT-EXCEL-2026-01'
        )
    ON CONFLICT (id) DO NOTHING;

    -- Pemetaan Orang Tua <-> Siswa
    INSERT INTO public.student_parents (student_id, parent_id, relationship, is_primary_contact, receive_whatsapp)
    VALUES
        (v_st_rafli_id,   v_ortu_rafli_id,   'ayah', true, true),
        (v_st_cantika_id, v_ortu_cantika_id, 'ibu',  true, true)
    ON CONFLICT (student_id, parent_id) DO NOTHING;

    -- ------------------------------------------------------------------------
    -- 4. Ambil 6 Hari Kerja (Senin-Jumat) Pertama di Bulan Berjalan
    --    Agar v_late_threshold_alerts selalu aktif pada tanggal pengujian apa pun
    -- ------------------------------------------------------------------------
    SELECT ARRAY_AGG(d::date ORDER BY d)
    INTO v_workdays
    FROM (
        SELECT gs::date AS d
        FROM generate_series(
            v_month_start,
            (v_month_start + interval '1 month - 1 day')::date,
            interval '1 day'
        ) AS gs
        WHERE extract(isodow FROM gs) <= 5
        ORDER BY gs
        LIMIT 6
    ) sub;

    v_d1           := v_workdays[1];
    v_d2           := v_workdays[2];
    v_d3           := v_workdays[3];
    v_d4           := v_workdays[4];
    v_d5           := v_workdays[5];
    v_holiday_date := v_workdays[6];

    -- Kalender Akademik: Tandai 1 hari libur sekolah & 1 kegiatan khusus
    INSERT INTO public.academic_calendar (
        academic_year_id, event_date, title, description, event_type, is_school_day, applies_to_phase, created_by
    ) VALUES
        (
            v_ay_id, v_holiday_date,
            'Rapat Kerja Evaluasi Guru Sekolah Binekas',
            'Siswa belajar mandiri di rumah; tidak dihitung sebagai Alpa.',
            'libur_sekolah', false, NULL, v_admin_tu_id
        ),
        (
            v_ay_id, v_d5,
            'Binekas Literacy & Project Day',
            'Kegiatan proyek literasi Fase C; tetap merupakan hari sekolah efektif.',
            'kegiatan_khusus', true, 'fase_c', v_admin_tu_id
        )
    ON CONFLICT (academic_year_id, event_date, title) DO NOTHING;

    -- ------------------------------------------------------------------------
    -- 5. Variasi Data Absensi Harian Bulan Berjalan (Kelas 5 Binangkit)
    -- ------------------------------------------------------------------------
    -- 5a. Rafli Arjuna Mahendra: 3x TERLAMBAT (>= 3x -> otomatis muncul di v_late_threshold_alerts!)
    INSERT INTO public.attendances (
        student_id, class_id, academic_year_id, attendance_date, status,
        check_in_time, check_out_time, late_minutes, input_method, notes, recorded_by
    ) VALUES
        (
            v_st_rafli_id, v_class_5bin_id, v_ay_id, v_d1, 'terlambat',
            (v_d1 + TIME '07:14:00') AT TIME ZONE 'Asia/Jakarta',
            (v_d1 + TIME '14:02:00') AT TIME ZONE 'Asia/Jakarta',
            14, 'qr_code', 'Terjebak macet di persimpangan utama', v_tim_kelas_id
        ),
        (
            v_st_rafli_id, v_class_5bin_id, v_ay_id, v_d2, 'hadir',
            (v_d2 + TIME '06:51:00') AT TIME ZONE 'Asia/Jakarta',
            (v_d2 + TIME '14:05:00') AT TIME ZONE 'Asia/Jakarta',
            0, 'qr_code', NULL, v_tim_kelas_id
        ),
        (
            v_st_rafli_id, v_class_5bin_id, v_ay_id, v_d3, 'terlambat',
            (v_d3 + TIME '07:20:00') AT TIME ZONE 'Asia/Jakarta',
            (v_d3 + TIME '14:01:00') AT TIME ZONE 'Asia/Jakarta',
            20, 'qr_code', 'Bangun kesiangan', v_tim_kelas_id
        ),
        (
            v_st_rafli_id, v_class_5bin_id, v_ay_id, v_d4, 'hadir',
            (v_d4 + TIME '06:54:00') AT TIME ZONE 'Asia/Jakarta',
            (v_d4 + TIME '14:03:00') AT TIME ZONE 'Asia/Jakarta',
            0, 'qr_code', NULL, v_tim_kelas_id
        ),
        (
            v_st_rafli_id, v_class_5bin_id, v_ay_id, v_d5, 'terlambat',
            (v_d5 + TIME '07:18:00') AT TIME ZONE 'Asia/Jakarta',
            (v_d5 + TIME '14:00:00') AT TIME ZONE 'Asia/Jakarta',
            18, 'qr_code', 'Ban motor orang tua bocor saat mengantar', v_tim_kelas_id
        )
    ON CONFLICT (student_id, attendance_date) DO NOTHING;

    -- 5b. Cantika Putri Maharani: 2x SAKIT dengan catatan kesehatan & tindak lanjut UKS
    INSERT INTO public.attendances (
        student_id, class_id, academic_year_id, attendance_date, status,
        check_in_time, check_out_time, late_minutes, input_method,
        notes, health_notes, uks_followup_status, uks_followup_notes, recorded_by
    ) VALUES
        (
            v_st_cantika_id, v_class_5bin_id, v_ay_id, v_d1, 'hadir',
            (v_d1 + TIME '06:48:00') AT TIME ZONE 'Asia/Jakarta',
            (v_d1 + TIME '14:01:00') AT TIME ZONE 'Asia/Jakarta',
            0, 'qr_code', NULL, NULL, 'tidak_perlu', NULL, v_tim_kelas_id
        ),
        (
            v_st_cantika_id, v_class_5bin_id, v_ay_id, v_d2, 'sakit',
            NULL, NULL, 0, 'manual',
            'Informasi WA dari Ibu Wulan Maharani',
            'Demam 38.2 C dan batuk ringan sejak malam hari',
            'perlu_pemantauan',
            'Sudah dikonfirmasi UKS; dianjurkan istirahat penuh di rumah',
            v_tim_kelas_id
        ),
        (
            v_st_cantika_id, v_class_5bin_id, v_ay_id, v_d3, 'sakit',
            NULL, NULL, 0, 'manual',
            'Lanjutan izin sakit (surat dokter terlampir)',
            'Pemulihan demam & gejala asma ringan',
            'perlu_pemantauan',
            'Monitoring kondisi saat kembali masuk sekolah',
            v_tim_kelas_id
        ),
        (
            v_st_cantika_id, v_class_5bin_id, v_ay_id, v_d4, 'hadir',
            (v_d4 + TIME '06:55:00') AT TIME ZONE 'Asia/Jakarta',
            (v_d4 + TIME '14:04:00') AT TIME ZONE 'Asia/Jakarta',
            0, 'qr_code', 'Sudah kembali fit', NULL, 'tidak_perlu', NULL, v_tim_kelas_id
        ),
        (
            v_st_cantika_id, v_class_5bin_id, v_ay_id, v_d5, 'hadir',
            (v_d5 + TIME '06:52:00') AT TIME ZONE 'Asia/Jakarta',
            (v_d5 + TIME '14:02:00') AT TIME ZONE 'Asia/Jakarta',
            0, 'qr_code', NULL, NULL, 'tidak_perlu', NULL, v_tim_kelas_id
        )
    ON CONFLICT (student_id, attendance_date) DO NOTHING;

    -- 5c. Farhan Alfarizi Pratama: 1x ALPA + 1x dikoreksi dari ALPA ke IZIN (audit log demo!)
    INSERT INTO public.attendances (
        student_id, class_id, academic_year_id, attendance_date, status,
        check_in_time, check_out_time, late_minutes, input_method, notes, recorded_by
    ) VALUES
        (
            v_st_farhan_id, v_class_5bin_id, v_ay_id, v_d1, 'hadir',
            (v_d1 + TIME '06:50:00') AT TIME ZONE 'Asia/Jakarta',
            (v_d1 + TIME '14:00:00') AT TIME ZONE 'Asia/Jakarta',
            0, 'qr_code', NULL, v_tim_kelas_id
        ),
        (
            v_st_farhan_id, v_class_5bin_id, v_ay_id, v_d2, 'alpa',
            NULL, NULL, 0, 'manual',
            'Belum ada kabar hingga pukul 08:00 WIB', v_tim_kelas_id
        ),
        (
            v_st_farhan_id, v_class_5bin_id, v_ay_id, v_d3, 'alpa',
            NULL, NULL, 0, 'manual',
            'Tanpa keterangan saat absensi pagi', v_tim_kelas_id
        ),
        (
            v_st_farhan_id, v_class_5bin_id, v_ay_id, v_d4, 'hadir',
            (v_d4 + TIME '06:56:00') AT TIME ZONE 'Asia/Jakarta',
            (v_d4 + TIME '14:02:00') AT TIME ZONE 'Asia/Jakarta',
            0, 'qr_code', NULL, v_tim_kelas_id
        ),
        (
            v_st_farhan_id, v_class_5bin_id, v_ay_id, v_d5, 'hadir',
            (v_d5 + TIME '06:53:00') AT TIME ZONE 'Asia/Jakarta',
            (v_d5 + TIME '14:01:00') AT TIME ZONE 'Asia/Jakarta',
            0, 'qr_code', NULL, v_tim_kelas_id
        )
    ON CONFLICT (student_id, attendance_date) DO NOTHING;

    -- Simulasi Koreksi Absensi (memicu trigger attendance_audit_logs UPDATE)
    -- Hari ke-3 Farhan dikoreksi oleh Admin TU dari 'alpa' -> 'izin' setelah surat diterima
    UPDATE public.attendances
    SET
        status            = 'izin',
        notes             = 'Izin acara keluarga di luar kota (surat orang tua diterima)',
        updated_by        = v_admin_tu_id,
        correction_reason = 'Orang tua menyerahkan surat izin resmi setelah jam istirahat'
    WHERE student_id = v_st_farhan_id
      AND attendance_date = v_d3
      AND status = 'alpa'
    RETURNING id INTO v_farhan_izin_id;

    SELECT id INTO v_farhan_alpa_id
    FROM public.attendances
    WHERE student_id = v_st_farhan_id AND attendance_date = v_d2;

    -- 5d. Nayla Azzahra Kusuma: 1x PULANG AWAL (izin setengah hari) + selebihnya Hadir
    INSERT INTO public.attendances (
        student_id, class_id, academic_year_id, attendance_date, status,
        check_in_time, check_out_time, late_minutes, input_method,
        notes, health_notes, uks_followup_status, recorded_by
    ) VALUES
        (
            v_st_nayla_id, v_class_5bin_id, v_ay_id, v_d1, 'hadir',
            (v_d1 + TIME '06:47:00') AT TIME ZONE 'Asia/Jakarta',
            (v_d1 + TIME '14:03:00') AT TIME ZONE 'Asia/Jakarta',
            0, 'qr_code', NULL, NULL, 'tidak_perlu', v_tim_kelas_id
        ),
        (
            v_st_nayla_id, v_class_5bin_id, v_ay_id, v_d2, 'hadir',
            (v_d2 + TIME '06:50:00') AT TIME ZONE 'Asia/Jakarta',
            (v_d2 + TIME '14:01:00') AT TIME ZONE 'Asia/Jakarta',
            0, 'qr_code', NULL, NULL, 'tidak_perlu', v_tim_kelas_id
        ),
        (
            v_st_nayla_id, v_class_5bin_id, v_ay_id, v_d3, 'pulang_awal',
            (v_d3 + TIME '06:49:00') AT TIME ZONE 'Asia/Jakarta',
            (v_d3 + TIME '11:15:00') AT TIME ZONE 'Asia/Jakarta',
            0, 'manual',
            'Izin pulang setengah hari dijemput ibu untuk kontrol dokter gigi',
            NULL, 'tidak_perlu', v_tim_kelas_id
        ),
        (
            v_st_nayla_id, v_class_5bin_id, v_ay_id, v_d4, 'hadir',
            (v_d4 + TIME '06:52:00') AT TIME ZONE 'Asia/Jakarta',
            (v_d4 + TIME '14:00:00') AT TIME ZONE 'Asia/Jakarta',
            0, 'qr_code', NULL, NULL, 'tidak_perlu', v_tim_kelas_id
        ),
        (
            v_st_nayla_id, v_class_5bin_id, v_ay_id, v_d5, 'hadir',
            (v_d5 + TIME '06:51:00') AT TIME ZONE 'Asia/Jakarta',
            (v_d5 + TIME '14:04:00') AT TIME ZONE 'Asia/Jakarta',
            0, 'qr_code', NULL, NULL, 'tidak_perlu', v_tim_kelas_id
        )
    ON CONFLICT (student_id, attendance_date) DO NOTHING;

    -- 5e. Daffa Ramadhan Wijaya: 100% HADIR via QR Code
    INSERT INTO public.attendances (
        student_id, class_id, academic_year_id, attendance_date, status,
        check_in_time, check_out_time, late_minutes, input_method, recorded_by
    ) VALUES
        (v_st_daffa_id, v_class_5bin_id, v_ay_id, v_d1, 'hadir', (v_d1 + TIME '06:45:00') AT TIME ZONE 'Asia/Jakarta', (v_d1 + TIME '14:00:00') AT TIME ZONE 'Asia/Jakarta', 0, 'qr_code', v_tim_kelas_id),
        (v_st_daffa_id, v_class_5bin_id, v_ay_id, v_d2, 'hadir', (v_d2 + TIME '06:46:00') AT TIME ZONE 'Asia/Jakarta', (v_d2 + TIME '14:02:00') AT TIME ZONE 'Asia/Jakarta', 0, 'qr_code', v_tim_kelas_id),
        (v_st_daffa_id, v_class_5bin_id, v_ay_id, v_d3, 'hadir', (v_d3 + TIME '06:48:00') AT TIME ZONE 'Asia/Jakarta', (v_d3 + TIME '14:01:00') AT TIME ZONE 'Asia/Jakarta', 0, 'qr_code', v_tim_kelas_id),
        (v_st_daffa_id, v_class_5bin_id, v_ay_id, v_d4, 'hadir', (v_d4 + TIME '06:44:00') AT TIME ZONE 'Asia/Jakarta', (v_d4 + TIME '14:03:00') AT TIME ZONE 'Asia/Jakarta', 0, 'qr_code', v_tim_kelas_id),
        (v_st_daffa_id, v_class_5bin_id, v_ay_id, v_d5, 'hadir', (v_d5 + TIME '06:49:00') AT TIME ZONE 'Asia/Jakarta', (v_d5 + TIME '14:00:00') AT TIME ZONE 'Asia/Jakarta', 0, 'qr_code', v_tim_kelas_id)
    ON CONFLICT (student_id, attendance_date) DO NOTHING;

    -- 5f. 1 record siswa Kelas 4 Somantri (untuk membuktikan isolasi RLS tim_kelas)
    INSERT INTO public.attendances (
        student_id, class_id, academic_year_id, attendance_date, status,
        check_in_time, check_out_time, late_minutes, input_method, recorded_by
    ) VALUES (
        v_st_other_id, v_class_4som_id, v_ay_id, v_d1, 'hadir',
        (v_d1 + TIME '06:50:00') AT TIME ZONE 'Asia/Jakarta',
        (v_d1 + TIME '13:30:00') AT TIME ZONE 'Asia/Jakarta',
        0, 'qr_code', v_admin_tu_id
    )
    ON CONFLICT (student_id, attendance_date) DO NOTHING;

    -- ------------------------------------------------------------------------
    -- 6. Riwayat Notifikasi Orang Tua (Alpa Alert & Weekly Report)
    -- ------------------------------------------------------------------------
    IF NOT EXISTS (
        SELECT 1 FROM public.parent_notifications
        WHERE student_id = v_st_farhan_id AND notification_type = 'absence_alert'
    ) THEN
        INSERT INTO public.parent_notifications (
            student_id, parent_id, attendance_id, notification_type, channel,
            recipient_phone, title, message_body, status, triggered_by, sent_at, metadata
        ) VALUES (
            v_st_farhan_id,
            NULL,
            v_farhan_alpa_id,
            'absence_alert',
            'whatsapp',
            '628565005003',
            'Pemberitahuan Ketidakhadiran Siswa — Farhan Alfarizi Pratama',
            format(
                'Yth. Orang Tua/Wali Farhan Alfarizi Pratama (Kelas 5 Binangkit), pada tanggal %s ananda tercatat belum hadir tanpa keterangan (Alpa). Mohon konfirmasi ke Wali Kelas.',
                to_char(v_d2, 'DD-MM-YYYY')
            ),
            'delivered',
            v_keuangan_id,
            now(),
            jsonb_build_object('class', 'Kelas 5 Binangkit', 'date', v_d2)
        );
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM public.parent_notifications
        WHERE student_id = v_st_rafli_id AND notification_type = 'weekly_report'
    ) THEN
        INSERT INTO public.parent_notifications (
            student_id, parent_id, attendance_id, notification_type, channel,
            recipient_phone, title, message_body, status, triggered_by, sent_at, metadata
        ) VALUES (
            v_st_rafli_id,
            v_ortu_rafli_id,
            NULL,
            'weekly_report',
            'whatsapp',
            '628125005001',
            'Weekly Attendance Report — Rafli Arjuna Mahendra (Kelas 5 Binangkit)',
            format(
                'Yth. Bapak Teguh Mahendra, rekap kehadiran Rafli Arjuna Mahendra periode %s s.d. %s: Hadir 2 hari, Terlambat 3 hari (total 52 menit). Mohon kerja samanya agar ananda hadir sebelum pukul 07:00 WIB.',
                to_char(v_d1, 'DD-MM-YYYY'),
                to_char(v_d5, 'DD-MM-YYYY')
            ),
            'sent',
            v_tim_kelas_id,
            now(),
            jsonb_build_object('week_start', date_trunc('week', v_d1)::date, 'late_count', 3)
        );
    END IF;
END $$;
