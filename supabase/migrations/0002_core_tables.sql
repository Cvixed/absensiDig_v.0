-- ============================================================================
-- Migration: 0002_core_tables.sql
-- Project  : Sistem Absensi Digital Siswa Sekolah Binekas (Supabase / PG 15+)
-- Purpose  : Tabel master & struktur akademik:
--            profiles, academic_years, classes, class_teachers,
--            students, student_parents, academic_calendar.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Profiles (Ekstensi auth.users untuk RBAC & Identitas Pengguna)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
    id          uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    full_name   text NOT NULL,
    email       text UNIQUE,
    phone       text, -- Format standar WA, mis. 6281234567890
    role        public.user_role NOT NULL DEFAULT 'orang_tua',
    nip         text UNIQUE, -- Nomor Induk Pegawai (khusus staf/guru)
    unit        text,        -- Contoh: 'Wali Kelas 5 Binangkit', 'Unit Kesehatan Sekolah'
    avatar_url  text,
    is_active   boolean NOT NULL DEFAULT true,
    created_at  timestamptz NOT NULL DEFAULT now(),
    updated_at  timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.profiles IS 'Profil pengguna aplikasi yang terhubung 1:1 dengan auth.users beserta peran RBAC.';

-- Trigger sinkronisasi otomatis saat user baru dibuat di auth.users.
-- Catatan keamanan: role hanya dibaca dari raw_app_meta_data (dikelola server/admin),
-- bukan raw_user_meta_data yang bisa dimodifikasi klien, untuk mencegah privilege escalation.
CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_role public.user_role := 'orang_tua';
    v_raw_role text;
BEGIN
    v_raw_role := NEW.raw_app_meta_data ->> 'role';
    IF v_raw_role IS NOT NULL AND v_raw_role IN (
        'admin_it', 'admin_tu', 'manajemen', 'tim_kelas', 'keuangan', 'uks', 'orang_tua'
    ) THEN
        v_role := v_raw_role::public.user_role;
    END IF;

    INSERT INTO public.profiles (id, full_name, email, phone, role)
    VALUES (
        NEW.id,
        COALESCE(NULLIF(trim(NEW.raw_user_meta_data ->> 'full_name'), ''), split_part(COALESCE(NEW.email, 'pengguna'), '@', 1)),
        NEW.email,
        NEW.phone,
        v_role
    )
    ON CONFLICT (id) DO NOTHING;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_new_auth_user();

-- ----------------------------------------------------------------------------
-- 2. Academic Years (Tahun Ajaran & Semester)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.academic_years (
    id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    code        text NOT NULL UNIQUE, -- Contoh: '2026-2027-S1'
    name        text NOT NULL,        -- Contoh: '2026/2027'
    semester    smallint NOT NULL DEFAULT 1 CHECK (semester IN (1, 2)),
    start_date  date NOT NULL,
    end_date    date NOT NULL,
    is_active   boolean NOT NULL DEFAULT false,
    created_at  timestamptz NOT NULL DEFAULT now(),
    updated_at  timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT chk_academic_years_dates CHECK (end_date > start_date)
);

-- Pastikan hanya ada paling banyak satu Tahun Ajaran/Semester aktif sekaligus
CREATE UNIQUE INDEX IF NOT EXISTS uq_academic_years_single_active
    ON public.academic_years (is_active)
    WHERE is_active = true;

COMMENT ON TABLE public.academic_years IS 'Master tahun ajaran dan semester; hanya satu baris yang boleh aktif pada satu waktu.';

-- ----------------------------------------------------------------------------
-- 3. Classes (Master Kelas per Tahun Ajaran & Fase)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.classes (
    id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    academic_year_id  uuid NOT NULL REFERENCES public.academic_years(id) ON DELETE RESTRICT,
    code              text NOT NULL, -- Contoh: '5-BINANGKIT'
    name              text NOT NULL, -- Contoh: 'Kelas 5 Binangkit'
    grade_level       smallint NOT NULL CHECK (grade_level BETWEEN 0 AND 12),
    phase             public.academic_phase NOT NULL,
    school_start_time time NOT NULL DEFAULT '07:00:00', -- Batas jam masuk sebelum dihitung terlambat
    school_end_time   time NOT NULL DEFAULT '14:00:00', -- Jam pulang reguler
    is_active         boolean NOT NULL DEFAULT true,
    created_at        timestamptz NOT NULL DEFAULT now(),
    updated_at        timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT uq_classes_year_code UNIQUE (academic_year_id, code),
    CONSTRAINT chk_classes_school_hours CHECK (school_end_time > school_start_time)
);

COMMENT ON TABLE public.classes IS 'Daftar rombongan belajar/kelas beserta fase kurikulum dan jam masuk-pulang standar.';

-- ----------------------------------------------------------------------------
-- 4. Class Teachers (Relasi Tim Kelas / Wali Kelas dengan Kelas)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.class_teachers (
    id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    class_id    uuid NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
    teacher_id  uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    is_homeroom boolean NOT NULL DEFAULT true, -- true: Wali Kelas utama, false: Guru Pendamping
    assigned_at timestamptz NOT NULL DEFAULT now(),
    created_at  timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT uq_class_teachers_pair UNIQUE (class_id, teacher_id)
);

COMMENT ON TABLE public.class_teachers IS 'Pemetaan guru/tim kelas ke kelas yang diampunya sebagai dasar RLS role tim_kelas.';

-- ----------------------------------------------------------------------------
-- 5. Students (Master Data Siswa — Siap Impor Excel & QR Code)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.students (
    id                      uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    nis                     text NOT NULL UNIQUE, -- Nomor Induk Siswa (kunci unik impor Excel)
    nisn                    text,                 -- Nomor Induk Siswa Nasional (opsional, non-unique karena ada NISN ganda)
    qr_token                text NOT NULL UNIQUE DEFAULT ('BNK-' || upper(replace(gen_random_uuid()::text, '-', ''))),
    full_name               text NOT NULL,
    gender                  char(1) NOT NULL CHECK (gender IN ('L', 'P')),
    birth_date              date,
    class_id                uuid NOT NULL REFERENCES public.classes(id) ON DELETE RESTRICT,
    medical_notes           text, -- Alergi / riwayat medis dasar untuk tim UKS
    emergency_contact_name  text,
    emergency_contact_phone text,
    is_active               boolean NOT NULL DEFAULT true,
    imported_batch_id       text, -- Penanda batch impor Excel jika diimpor massal
    created_at              timestamptz NOT NULL DEFAULT now(),
    updated_at              timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.students IS 'Master siswa Sekolah Binekas; memiliki nis unik untuk impor Excel dan qr_token unik untuk scan QR.';

-- ----------------------------------------------------------------------------
-- 6. Student Parents (Relasi Orang Tua / Wali dengan Siswa)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.student_parents (
    id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id         uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
    parent_id          uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    relationship       text NOT NULL DEFAULT 'wali' CHECK (relationship IN ('ayah', 'ibu', 'wali')),
    is_primary_contact boolean NOT NULL DEFAULT true,
    receive_whatsapp   boolean NOT NULL DEFAULT true,
    created_at         timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT uq_student_parents_pair UNIQUE (student_id, parent_id)
);

COMMENT ON TABLE public.student_parents IS 'Pemetaan akun orang tua ke siswa sebagai dasar RLS role orang_tua dan pengiriman notifikasi.';

-- ----------------------------------------------------------------------------
-- 7. Academic Calendar (Hari Libur & Kegiatan Khusus)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.academic_calendar (
    id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    academic_year_id uuid NOT NULL REFERENCES public.academic_years(id) ON DELETE CASCADE,
    event_date       date NOT NULL,
    title            text NOT NULL,
    description      text,
    event_type       public.calendar_event_type NOT NULL,
    is_school_day    boolean NOT NULL DEFAULT false, -- false = libur (tidak dihitung Alpa)
    applies_to_phase public.academic_phase,          -- NULL = berlaku untuk seluruh sekolah
    created_by       uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
    created_at       timestamptz NOT NULL DEFAULT now(),
    updated_at       timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT uq_academic_calendar_date_title UNIQUE (academic_year_id, event_date, title)
);

COMMENT ON TABLE public.academic_calendar IS 'Kalender akademik untuk menandai hari libur/kegiatan khusus agar tidak terhitung Alpa pada rekap.';

-- ----------------------------------------------------------------------------
-- Indexes dasar pada Core Tables
-- ----------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_profiles_role_active
    ON public.profiles (role) WHERE is_active = true;

CREATE INDEX IF NOT EXISTS idx_classes_academic_year
    ON public.classes (academic_year_id, phase) WHERE is_active = true;

CREATE INDEX IF NOT EXISTS idx_class_teachers_teacher
    ON public.class_teachers (teacher_id, class_id);

CREATE INDEX IF NOT EXISTS idx_students_class_active
    ON public.students (class_id) WHERE is_active = true;

CREATE INDEX IF NOT EXISTS idx_students_nisn
    ON public.students (nisn) WHERE nisn IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_student_parents_parent
    ON public.student_parents (parent_id, student_id);

CREATE INDEX IF NOT EXISTS idx_academic_calendar_year_date
    ON public.academic_calendar (academic_year_id, event_date, is_school_day);
