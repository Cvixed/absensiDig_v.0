-- ============================================================================
-- Migration: 0003_attendance_and_audit.sql
-- Project  : Sistem Absensi Digital Siswa Sekolah Binekas (Supabase / PG 15+)
-- Purpose  : Tabel attendances, attendance_audit_logs, parent_notifications,
--            indexing performa (< 3 detik), serta trigger otomatis untuk
--            updated_at, validasi data absensi, dan pencatatan audit log.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Attendances (Pencatatan Absensi Harian Siswa)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.attendances (
    id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id          uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
    class_id            uuid NOT NULL REFERENCES public.classes(id) ON DELETE RESTRICT,
    academic_year_id    uuid NOT NULL REFERENCES public.academic_years(id) ON DELETE RESTRICT,
    attendance_date     date NOT NULL DEFAULT ((now() AT TIME ZONE 'Asia/Jakarta')::date),
    status              public.attendance_status NOT NULL,
    check_in_time       timestamptz, -- Jam masuk aktual (QR / manual)
    check_out_time      timestamptz, -- Jam pulang aktual (termasuk saat pulang_awal)
    late_minutes        integer NOT NULL DEFAULT 0 CHECK (late_minutes >= 0),
    input_method        public.attendance_input_method NOT NULL DEFAULT 'manual',
    notes               text,        -- Catatan umum / keterangan izin atau keterlambatan
    health_notes        text,        -- Catatan gejala / kondisi kesehatan (fokus tim UKS)
    uks_followup_status public.uks_followup_status NOT NULL DEFAULT 'tidak_perlu',
    uks_followup_notes  text,        -- Catatan tindak lanjut petugas UKS
    recorded_by         uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
    updated_by          uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
    correction_reason   text,        -- Alasan koreksi terakhir (otomatis disimpan ke audit log)
    created_at          timestamptz NOT NULL DEFAULT now(),
    updated_at          timestamptz NOT NULL DEFAULT now(),

    -- Validasi anti-duplikasi: 1 siswa hanya boleh memiliki 1 record absensi per hari
    CONSTRAINT uq_attendances_student_date UNIQUE (student_id, attendance_date),

    -- Jam pulang tidak boleh mendahului jam masuk
    CONSTRAINT chk_attendances_time_order CHECK (
        check_out_time IS NULL OR check_in_time IS NULL OR check_out_time >= check_in_time
    )
);

COMMENT ON TABLE public.attendances IS 'Data absensi harian siswa dengan anti-duplikasi (student_id, attendance_date) serta dukungan QR Code dan tindak lanjut UKS.';

-- ----------------------------------------------------------------------------
-- 2. Attendance Audit Logs (Riwayat Koreksi Absensi — Immutable via Trigger)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.attendance_audit_logs (
    id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    attendance_id     uuid NOT NULL, -- Tanpa FK agar ID tetap utuh saat trigger AFTER DELETE berjalan
    student_id        uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
    attendance_date   date NOT NULL,
    action            public.audit_action NOT NULL,
    changed_by        uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
    changed_by_role   public.user_role,
    changed_at        timestamptz NOT NULL DEFAULT now(),
    old_status        public.attendance_status,
    new_status        public.attendance_status,
    old_data          jsonb,
    new_data          jsonb,
    correction_reason text
);

COMMENT ON TABLE public.attendance_audit_logs IS 'Log audit otomatis setiap INSERT/UPDATE/DELETE pada tabel attendances. Hanya diisi oleh trigger database.';

-- ----------------------------------------------------------------------------
-- 3. Parent Notifications (Riwayat Notifikasi WhatsApp / Portal ke Orang Tua)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.parent_notifications (
    id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id        uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
    parent_id         uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
    attendance_id     uuid REFERENCES public.attendances(id) ON DELETE SET NULL,
    notification_type public.notification_type NOT NULL,
    channel           public.notification_channel NOT NULL DEFAULT 'whatsapp',
    recipient_phone   text,
    title             text NOT NULL,
    message_body      text NOT NULL,
    status            public.notification_status NOT NULL DEFAULT 'pending',
    triggered_by      uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
    sent_at           timestamptz,
    error_message     text,
    metadata          jsonb NOT NULL DEFAULT '{}'::jsonb, -- Contoh: periode weekly report / payload WA gateway
    created_at        timestamptz NOT NULL DEFAULT now(),
    updated_at        timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.parent_notifications IS 'Riwayat pengiriman notifikasi ketidakhadiran/alpa maupun Weekly Report ke orang tua beserta pemicunya.';

-- ----------------------------------------------------------------------------
-- 4. Performance Indexes (Target Query < 3 Detik)
-- ----------------------------------------------------------------------------
-- Query harian per kelas & tanggal
CREATE INDEX IF NOT EXISTS idx_attendances_date_class
    ON public.attendances (attendance_date DESC, class_id);

-- Query rekap bulanan / mingguan per kelas, tanggal, dan status
CREATE INDEX IF NOT EXISTS idx_attendances_class_date_status
    ON public.attendances (class_id, attendance_date DESC, status);

-- Query lintas tahun ajaran
CREATE INDEX IF NOT EXISTS idx_attendances_year_date
    ON public.attendances (academic_year_id, attendance_date DESC);

-- Partial index khusus flagging siswa terlambat >= 3x per bulan
CREATE INDEX IF NOT EXISTS idx_attendances_terlambat_monthly
    ON public.attendances (student_id, attendance_date DESC)
    WHERE status = 'terlambat';

-- Partial index khusus akses tim UKS (record sakit / memiliki catatan kesehatan)
CREATE INDEX IF NOT EXISTS idx_attendances_health_uks
    ON public.attendances (attendance_date DESC, student_id)
    WHERE status = 'sakit' OR health_notes IS NOT NULL;

-- Index audit log untuk penelusuran histori koreksi
CREATE INDEX IF NOT EXISTS idx_audit_logs_attendance
    ON public.attendance_audit_logs (attendance_id, changed_at DESC);

CREATE INDEX IF NOT EXISTS idx_audit_logs_student_date
    ON public.attendance_audit_logs (student_id, attendance_date DESC);

CREATE INDEX IF NOT EXISTS idx_audit_logs_changed_by
    ON public.attendance_audit_logs (changed_by, changed_at DESC);

-- Index notifikasi orang tua
CREATE INDEX IF NOT EXISTS idx_parent_notifications_student
    ON public.parent_notifications (student_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_parent_notifications_parent
    ON public.parent_notifications (parent_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_parent_notifications_status
    ON public.parent_notifications (status, created_at DESC);

-- ----------------------------------------------------------------------------
-- 5. Generic Trigger Function: updated_at
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.updated_at := now();
    RETURN NEW;
END;
$$;

-- Pasang trigger updated_at pada seluruh tabel yang memiliki kolom updated_at
DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at
    BEFORE UPDATE ON public.profiles
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_academic_years_updated_at ON public.academic_years;
CREATE TRIGGER trg_academic_years_updated_at
    BEFORE UPDATE ON public.academic_years
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_classes_updated_at ON public.classes;
CREATE TRIGGER trg_classes_updated_at
    BEFORE UPDATE ON public.classes
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_students_updated_at ON public.students;
CREATE TRIGGER trg_students_updated_at
    BEFORE UPDATE ON public.students
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_academic_calendar_updated_at ON public.academic_calendar;
CREATE TRIGGER trg_academic_calendar_updated_at
    BEFORE UPDATE ON public.academic_calendar
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_attendances_updated_at ON public.attendances;
CREATE TRIGGER trg_attendances_updated_at
    BEFORE UPDATE ON public.attendances
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_parent_notifications_updated_at ON public.parent_notifications;
CREATE TRIGGER trg_parent_notifications_updated_at
    BEFORE UPDATE ON public.parent_notifications
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 6. Validation & Normalization Trigger pada public.attendances
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.validate_attendance_before_write()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_student_class_id uuid;
    v_academic_year_id uuid;
    v_phase            public.academic_phase;
    v_school_start     time;
    v_is_holiday       boolean := false;
    v_caller_role      public.user_role;
    v_checkin_local    time;
BEGIN
    -- 1) Auto-isi class_id dan academic_year_id dari master siswa/kelas bila kosong
    IF NEW.class_id IS NULL THEN
        SELECT s.class_id INTO v_student_class_id
        FROM public.students s
        WHERE s.id = NEW.student_id;

        IF v_student_class_id IS NULL THEN
            RAISE EXCEPTION 'Siswa dengan id % tidak ditemukan.', NEW.student_id;
        END IF;
        NEW.class_id := v_student_class_id;
    END IF;

    SELECT c.academic_year_id, c.phase, c.school_start_time
    INTO v_academic_year_id, v_phase, v_school_start
    FROM public.classes c
    WHERE c.id = NEW.class_id;

    IF v_academic_year_id IS NULL THEN
        RAISE EXCEPTION 'Kelas dengan id % tidak ditemukan.', NEW.class_id;
    END IF;

    IF NEW.academic_year_id IS NULL THEN
        NEW.academic_year_id := v_academic_year_id;
    END IF;

    -- 2) Validasi hari libur akademik: siswa tidak boleh ditandai Alpa pada hari libur
    IF NEW.status = 'alpa' THEN
        SELECT EXISTS (
            SELECT 1
            FROM public.academic_calendar ac
            WHERE ac.academic_year_id = NEW.academic_year_id
              AND ac.event_date = NEW.attendance_date
              AND ac.is_school_day = false
              AND (ac.applies_to_phase IS NULL OR ac.applies_to_phase = v_phase)
        ) INTO v_is_holiday;

        IF v_is_holiday THEN
            RAISE EXCEPTION 'Tanggal % tercatat sebagai hari libur pada kalender akademik; siswa tidak dapat ditandai alpa.', NEW.attendance_date
                USING ERRCODE = 'check_violation';
        END IF;
    END IF;

    -- 3) Hitung otomatis late_minutes bila status terlambat & check_in_time diisi
    IF NEW.status = 'terlambat' AND NEW.late_minutes = 0 AND NEW.check_in_time IS NOT NULL THEN
        v_checkin_local := (NEW.check_in_time AT TIME ZONE 'Asia/Jakarta')::time;
        IF v_checkin_local > v_school_start THEN
            NEW.late_minutes := GREATEST(0, floor(extract(epoch FROM (v_checkin_local - v_school_start)) / 60)::integer);
        END IF;
    ELSIF NEW.status <> 'terlambat' AND NEW.status <> 'pulang_awal' THEN
        NEW.late_minutes := 0;
    END IF;

    -- 4) Otomatis tandai uks_followup_status bila status sakit dan belum diatur
    IF TG_OP = 'INSERT' AND NEW.status = 'sakit' AND NEW.uks_followup_status = 'tidak_perlu' THEN
        NEW.uks_followup_status := 'perlu_pemantauan';
    END IF;

    -- 5) Batasi kolom yang boleh diubah oleh role UKS pada saat UPDATE
    IF TG_OP = 'UPDATE' AND auth.uid() IS NOT NULL THEN
        SELECT p.role INTO v_caller_role
        FROM public.profiles p
        WHERE p.id = auth.uid();

        IF v_caller_role = 'uks' THEN
            IF NEW.student_id IS DISTINCT FROM OLD.student_id
               OR NEW.class_id IS DISTINCT FROM OLD.class_id
               OR NEW.academic_year_id IS DISTINCT FROM OLD.academic_year_id
               OR NEW.attendance_date IS DISTINCT FROM OLD.attendance_date
               OR NEW.status IS DISTINCT FROM OLD.status
               OR NEW.check_in_time IS DISTINCT FROM OLD.check_in_time
               OR NEW.check_out_time IS DISTINCT FROM OLD.check_out_time
               OR NEW.late_minutes IS DISTINCT FROM OLD.late_minutes
               OR NEW.input_method IS DISTINCT FROM OLD.input_method
            THEN
                RAISE EXCEPTION 'Role UKS hanya diperbolehkan memperbarui catatan kesehatan dan status tindak lanjut UKS.'
                    USING ERRCODE = 'insufficient_privilege';
            END IF;
        END IF;
    END IF;

    -- 6) Auto-isi jejak aktor recorded_by / updated_by dari auth.uid() jika tersedia
    IF TG_OP = 'INSERT' THEN
        IF NEW.recorded_by IS NULL THEN
            NEW.recorded_by := auth.uid();
        END IF;
        IF NEW.updated_by IS NULL THEN
            NEW.updated_by := COALESCE(auth.uid(), NEW.recorded_by);
        END IF;
    ELSIF TG_OP = 'UPDATE' THEN
        IF auth.uid() IS NOT NULL THEN
            NEW.updated_by := auth.uid();
        END IF;
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_attendances_validate ON public.attendances;
CREATE TRIGGER trg_attendances_validate
    BEFORE INSERT OR UPDATE ON public.attendances
    FOR EACH ROW EXECUTE FUNCTION public.validate_attendance_before_write();

-- ----------------------------------------------------------------------------
-- 7. Automatic Audit Log Trigger pada public.attendances
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.log_attendance_changes()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_actor_id   uuid;
    v_actor_role public.user_role;
BEGIN
    IF TG_OP = 'INSERT' THEN
        v_actor_id := COALESCE(auth.uid(), NEW.recorded_by, NEW.updated_by);
    ELSIF TG_OP = 'UPDATE' THEN
        -- Hanya catat log jika ada perubahan pada kolom substansial absensi
        IF OLD.status IS NOT DISTINCT FROM NEW.status
           AND OLD.check_in_time IS NOT DISTINCT FROM NEW.check_in_time
           AND OLD.check_out_time IS NOT DISTINCT FROM NEW.check_out_time
           AND OLD.late_minutes IS NOT DISTINCT FROM NEW.late_minutes
           AND OLD.input_method IS NOT DISTINCT FROM NEW.input_method
           AND OLD.notes IS NOT DISTINCT FROM NEW.notes
           AND OLD.health_notes IS NOT DISTINCT FROM NEW.health_notes
           AND OLD.uks_followup_status IS NOT DISTINCT FROM NEW.uks_followup_status
           AND OLD.uks_followup_notes IS NOT DISTINCT FROM NEW.uks_followup_notes
           AND OLD.correction_reason IS NOT DISTINCT FROM NEW.correction_reason
        THEN
            RETURN NEW;
        END IF;
        v_actor_id := COALESCE(auth.uid(), NEW.updated_by, NEW.recorded_by);
    ELSIF TG_OP = 'DELETE' THEN
        v_actor_id := COALESCE(auth.uid(), OLD.updated_by, OLD.recorded_by);
    END IF;

    IF v_actor_id IS NOT NULL THEN
        SELECT p.role INTO v_actor_role
        FROM public.profiles p
        WHERE p.id = v_actor_id;
    END IF;

    IF TG_OP = 'INSERT' THEN
        INSERT INTO public.attendance_audit_logs (
            attendance_id, student_id, attendance_date, action,
            changed_by, changed_by_role, old_status, new_status,
            old_data, new_data, correction_reason
        ) VALUES (
            NEW.id, NEW.student_id, NEW.attendance_date, 'INSERT',
            v_actor_id, v_actor_role, NULL, NEW.status,
            NULL, to_jsonb(NEW), NEW.correction_reason
        );
        RETURN NEW;
    ELSIF TG_OP = 'UPDATE' THEN
        INSERT INTO public.attendance_audit_logs (
            attendance_id, student_id, attendance_date, action,
            changed_by, changed_by_role, old_status, new_status,
            old_data, new_data, correction_reason
        ) VALUES (
            NEW.id, NEW.student_id, NEW.attendance_date, 'UPDATE',
            v_actor_id, v_actor_role, OLD.status, NEW.status,
            to_jsonb(OLD), to_jsonb(NEW),
            COALESCE(NULLIF(trim(NEW.correction_reason), ''), 'Pembaruan/koreksi data absensi')
        );
        RETURN NEW;
    ELSIF TG_OP = 'DELETE' THEN
        INSERT INTO public.attendance_audit_logs (
            attendance_id, student_id, attendance_date, action,
            changed_by, changed_by_role, old_status, new_status,
            old_data, new_data, correction_reason
        ) VALUES (
            OLD.id, OLD.student_id, OLD.attendance_date, 'DELETE',
            v_actor_id, v_actor_role, OLD.status, NULL,
            to_jsonb(OLD), NULL, 'Penghapusan data absensi'
        );
        RETURN OLD;
    END IF;

    RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_attendances_audit_log ON public.attendances;
CREATE TRIGGER trg_attendances_audit_log
    AFTER INSERT OR UPDATE OR DELETE ON public.attendances
    FOR EACH ROW EXECUTE FUNCTION public.log_attendance_changes();
