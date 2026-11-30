-- ============================================================================
-- Migration: 0001_enums_and_extensions.sql
-- Project  : Sistem Absensi Digital Siswa Sekolah Binekas (Supabase / PG 15+)
-- Purpose  : Mengaktifkan PostgreSQL extensions dan mendefinisikan semua tipe
--            ENUM secara idempoten agar aman untuk migrasi ulang.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Extensions
-- ----------------------------------------------------------------------------
-- Di Supabase, extension umumnya terpasang di schema `extensions`.
-- Pernyataan IF NOT EXISTS bersifat idempoten (aman jika sudah terpasang).
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ----------------------------------------------------------------------------
-- 2. Custom ENUM Types (Idempotent Guards)
-- ----------------------------------------------------------------------------

-- Role pengguna sesuai matriks RBAC Sekolah Binekas
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_type t
        JOIN pg_namespace n ON n.oid = t.typnamespace
        WHERE t.typname = 'user_role' AND n.nspname = 'public'
    ) THEN
        CREATE TYPE public.user_role AS ENUM (
            'admin_it',
            'admin_tu',
            'manajemen',
            'tim_kelas',
            'keuangan',
            'uks',
            'orang_tua'
        );
    END IF;
END $$;

-- Status kehadiran harian siswa
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_type t
        JOIN pg_namespace n ON n.oid = t.typnamespace
        WHERE t.typname = 'attendance_status' AND n.nspname = 'public'
    ) THEN
        CREATE TYPE public.attendance_status AS ENUM (
            'hadir',
            'terlambat',
            'sakit',
            'izin',
            'alpa',
            'pulang_awal'
        );
    END IF;
END $$;

-- Metode pencatatan absensi
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_type t
        JOIN pg_namespace n ON n.oid = t.typnamespace
        WHERE t.typname = 'attendance_input_method' AND n.nspname = 'public'
    ) THEN
        CREATE TYPE public.attendance_input_method AS ENUM (
            'manual',
            'qr_code'
        );
    END IF;
END $$;

-- Level / Fase Kurikulum Merdeka (mendukung PAUD s.d. Fase D)
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_type t
        JOIN pg_namespace n ON n.oid = t.typnamespace
        WHERE t.typname = 'academic_phase' AND n.nspname = 'public'
    ) THEN
        CREATE TYPE public.academic_phase AS ENUM (
            'paud',
            'fase_a', -- Kelas 1-2 SD
            'fase_b', -- Kelas 3-4 SD
            'fase_c', -- Kelas 5-6 SD (termasuk pilot Kelas 5 Binangkit)
            'fase_d'  -- Kelas 7-9 SMP
        );
    END IF;
END $$;

-- Jenis agenda pada kalender akademik
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_type t
        JOIN pg_namespace n ON n.oid = t.typnamespace
        WHERE t.typname = 'calendar_event_type' AND n.nspname = 'public'
    ) THEN
        CREATE TYPE public.calendar_event_type AS ENUM (
            'libur_nasional',
            'cuti_bersama',
            'libur_sekolah',
            'kegiatan_khusus',
            'ujian'
        );
    END IF;
END $$;

-- Status tindak lanjut tim UKS terhadap catatan kesehatan siswa
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_type t
        JOIN pg_namespace n ON n.oid = t.typnamespace
        WHERE t.typname = 'uks_followup_status' AND n.nspname = 'public'
    ) THEN
        CREATE TYPE public.uks_followup_status AS ENUM (
            'tidak_perlu',
            'perlu_pemantauan',
            'dalam_penanganan',
            'sudah_ditangani'
        );
    END IF;
END $$;

-- Aksi pada log audit koreksi absensi
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_type t
        JOIN pg_namespace n ON n.oid = t.typnamespace
        WHERE t.typname = 'audit_action' AND n.nspname = 'public'
    ) THEN
        CREATE TYPE public.audit_action AS ENUM (
            'INSERT',
            'UPDATE',
            'DELETE'
        );
    END IF;
END $$;

-- Kanal pengiriman notifikasi ke orang tua
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_type t
        JOIN pg_namespace n ON n.oid = t.typnamespace
        WHERE t.typname = 'notification_channel' AND n.nspname = 'public'
    ) THEN
        CREATE TYPE public.notification_channel AS ENUM (
            'whatsapp',
            'portal',
            'email'
        );
    END IF;
END $$;

-- Jenis notifikasi orang tua
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_type t
        JOIN pg_namespace n ON n.oid = t.typnamespace
        WHERE t.typname = 'notification_type' AND n.nspname = 'public'
    ) THEN
        CREATE TYPE public.notification_type AS ENUM (
            'absence_alert',
            'late_alert',
            'weekly_report',
            'health_notice',
            'general'
        );
    END IF;
END $$;

-- Status pengiriman notifikasi orang tua
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_type t
        JOIN pg_namespace n ON n.oid = t.typnamespace
        WHERE t.typname = 'notification_status' AND n.nspname = 'public'
    ) THEN
        CREATE TYPE public.notification_status AS ENUM (
            'pending',
            'sent',
            'delivered',
            'failed'
        );
    END IF;
END $$;
