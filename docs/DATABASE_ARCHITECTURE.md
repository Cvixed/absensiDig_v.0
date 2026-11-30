# Arsitektur Database — Sistem Absensi Digital Siswa Sekolah Binekas

Dokumen ini menjelaskan struktur database PostgreSQL 15+ di **Supabase** untuk **Sistem Absensi Digital Siswa Sekolah Binekas**, lengkap dengan alur data, Entity-Relationship Diagram (ERD), kebijakan **Row Level Security (RLS)** berbasis **RBAC**, serta panduan migrasi dan pengujian menggunakan **Supabase CLI**.

---

## 1. Struktur File Migrasi

Seluruh skema dipisahkan secara modular di dalam folder `supabase/migrations/` agar mudah dilacak, direview, dan di-rollback:

| Urutan | File | Cakupan |
| :--- | :--- | :--- |
| 1 | `supabase/migrations/0001_enums_and_extensions.sql` | Extension (`uuid-ossp`, `pgcrypto`) dan seluruh tipe ENUM secara idempoten. |
| 2 | `supabase/migrations/0002_core_tables.sql` | Tabel master: `profiles`, `academic_years`, `classes`, `class_teachers`, `students`, `student_parents`, `academic_calendar`, serta trigger sinkronisasi `auth.users -> profiles`. |
| 3 | `supabase/migrations/0003_attendance_and_audit.sql` | Tabel `attendances`, `attendance_audit_logs`, `parent_notifications`, index performa (< 3 detik), trigger `updated_at`, validasi hari libur & kolom UKS, serta trigger audit otomatis. |
| 4 | `supabase/migrations/0004_rls_policies.sql` | Aktivasi RLS di semua tabel, helper function `SECURITY DEFINER` (`get_my_role`, `is_homeroom_teacher`, `is_parent_of`, dll.), dan seluruh policy RBAC 7 role. |
| 5 | `supabase/migrations/0005_reporting_views.sql` | 4 PostgreSQL Views dengan `security_invoker = true`: `v_weekly_attendance_report`, `v_monthly_attendance_report`, `v_late_threshold_alerts`, dan `v_student_health_summary`. |
| Seed | `supabase/seed.sql` | Data uji realistis pilot **Kelas 5 Binangkit** (8 akun mencakup 7 role, 5 siswa dengan QR token, 1 siswa terlambat 3x, 1 siswa sakit 2x, simulasi koreksi audit log, dan notifikasi WA). |

---

## 2. Entity-Relationship Diagram (ERD)

```mermaid
erDiagram
    AUTH_USERS ||--|| PROFILES : "1:1 sync"
    ACADEMIC_YEARS ||--o{ CLASSES : "memiliki"
    ACADEMIC_YEARS ||--o{ ACADEMIC_CALENDAR : "mengatur libur"
    ACADEMIC_YEARS ||--o{ ATTENDANCES : "periode"

    CLASSES ||--o{ CLASS_TEACHERS : "diampu oleh"
    PROFILES ||--o{ CLASS_TEACHERS : "mengampu"
    CLASSES ||--o{ STUDENTS : "beranggotakan"
    CLASSES ||--o{ ATTENDANCES : "snapshot kelas"

    STUDENTS ||--o{ STUDENT_PARENTS : "memiliki wali"
    PROFILES ||--o{ STUDENT_PARENTS : "orang tua dari"
    STUDENTS ||--o{ ATTENDANCES : "dicatat harian"
    STUDENTS ||--o{ ATTENDANCE_AUDIT_LOGS : "riwayat koreksi"
    STUDENTS ||--o{ PARENT_NOTIFICATIONS : "notifikasi terkait"

    ATTENDANCES ||--o{ PARENT_NOTIFICATIONS : "memicu"
    PROFILES ||--o{ ATTENDANCES : "recorded_by / updated_by"
    PROFILES ||--o{ ATTENDANCE_AUDIT_LOGS : "changed_by"
    PROFILES ||--o{ PARENT_NOTIFICATIONS : "triggered_by / parent_id"

    PROFILES {
        uuid id PK
        text full_name
        text email UK
        text phone
        user_role role
        text nip UK
        text unit
        boolean is_active
    }

    ACADEMIC_YEARS {
        uuid id PK
        text code UK
        text name
        smallint semester
        date start_date
        date end_date
        boolean is_active
    }

    CLASSES {
        uuid id PK
        uuid academic_year_id FK
        text code
        text name
        smallint grade_level
        academic_phase phase
        time school_start_time
        time school_end_time
    }

    CLASS_TEACHERS {
        uuid id PK
        uuid class_id FK
        uuid teacher_id FK
        boolean is_homeroom
    }

    STUDENTS {
        uuid id PK
        text nis UK
        text nisn UK
        text qr_token UK
        text full_name
        char gender
        uuid class_id FK
        text medical_notes
        boolean is_active
    }

    STUDENT_PARENTS {
        uuid id PK
        uuid student_id FK
        uuid parent_id FK
        text relationship
        boolean is_primary_contact
        boolean receive_whatsapp
    }

    ACADEMIC_CALENDAR {
        uuid id PK
        uuid academic_year_id FK
        date event_date
        text title
        calendar_event_type event_type
        boolean is_school_day
        academic_phase applies_to_phase
    }

    ATTENDANCES {
        uuid id PK
        uuid student_id FK
        uuid class_id FK
        uuid academic_year_id FK
        date attendance_date
        attendance_status status
        timestamptz check_in_time
        timestamptz check_out_time
        integer late_minutes
        attendance_input_method input_method
        text notes
        text health_notes
        uks_followup_status uks_followup_status
        text correction_reason
    }

    ATTENDANCE_AUDIT_LOGS {
        uuid id PK
        uuid attendance_id
        uuid student_id FK
        date attendance_date
        audit_action action
        uuid changed_by FK
        user_role changed_by_role
        timestamptz changed_at
        attendance_status old_status
        attendance_status new_status
        jsonb old_data
        jsonb new_data
        text correction_reason
    }

    PARENT_NOTIFICATIONS {
        uuid id PK
        uuid student_id FK
        uuid parent_id FK
        uuid attendance_id FK
        notification_type notification_type
        notification_channel channel
        text recipient_phone
        text title
        notification_status status
        uuid triggered_by FK
        timestamptz sent_at
    }
```

---

## 3. Alur Data & Integritas Sistem

Alur data di bawah ini memetakan langsung **Flowchart Digitalisasi Absensi Sekolah Binekas** ke lapisan PostgreSQL & Supabase:

```mermaid
flowchart TD
    A["1. Input Absensi Harian (Manual / Scan QR Code)"] --> B["2. Validasi Database (Trigger + Constraint)"]
    B -->|"Duplikat / Jam Tidak Valid / Alpa di Hari Libur"| A
    B -->|"Data Valid"| C[("public.attendances")]

    C -->|"AFTER INSERT/UPDATE/DELETE Trigger"| D[("public.attendance_audit_logs (Immutable)")]
    C -->|"Alpa / Weekly Report"| E[("public.parent_notifications (WA / Portal)")]

    C --> F["3. Pengolahan & Rekapitulasi (Views security_invoker = true)"]
    F --> G1["4A. v_weekly_attendance_report (Laporan Orang Tua)"]
    F --> G2["4B. v_monthly_attendance_report (Rapor & Laporan Dinas)"]
    F --> G3["4B. v_late_threshold_alerts (Terlambat >= 3x / Bulan)"]
    F --> G4["4B. v_student_health_summary (Kualitas Kesehatan / UKS)"]

    G1 & G2 & G3 & G4 --> H{"Verifikasi RBAC & Supabase RLS (get_my_role)"}
    H -->|"Sesuai Role & Relasi"| I["Akses Diberikan (Scoped Data)"]
    H -->|"Tidak Berwenang"| J["Akses Ditolak (0 Rows / Insufficient Privilege)"]
```

### Mekanisme Integritas Data Utama
1. **Anti-Duplikasi Harian**: `CONSTRAINT uq_attendances_student_date UNIQUE (student_id, attendance_date)` memastikan setiap siswa hanya memiliki satu catatan absensi per tanggal.
2. **Proteksi Hari Libur Akademik**: Trigger `validate_attendance_before_write()` menolak status `alpa` pada tanggal yang ditandai `is_school_day = false` di `academic_calendar`.
3. **Kalkulasi Otomatis Keterlambatan**: Bila status `terlambat` dengan `check_in_time` terisi (misalnya hasil scan QR), trigger otomatis menghitung `late_minutes` berdasarkan `classes.school_start_time` (WIB / `Asia/Jakarta`).
4. **Audit Trail Koreksi Otomatis**: Setiap `INSERT`, `UPDATE` substansial, dan `DELETE` pada `attendances` otomatis dicatat ke `attendance_audit_logs` oleh trigger `SECURITY DEFINER` (`log_attendance_changes()`). Tidak ada role yang dapat mengedit/menghapus isi tabel audit.
5. **Column-Level Guard untuk UKS**: Selain filter baris RLS (`status = 'sakit'`), trigger `validate_attendance_before_write()` menolak perubahan kolom administratif (`status`, `check_in_time`, `late_minutes`, dll.) apabila pemanggil adalah role `uks`.

---

## 4. Matriks Hak Akses RBAC & RLS

Semua policy RLS mengandalkan helper `SECURITY DEFINER` (`public.get_my_role()`, `public.is_homeroom_teacher()`, `public.is_parent_of()`, dll.) dengan `search_path = public` untuk mencegah *infinite recursion* dan mengunci akses `anon`.

| Role (`user_role`) | Master Data (`students`, `classes`, `academic_years`, `calendar`) | `attendances` | `attendance_audit_logs` | `parent_notifications` | Views yang Dapat Diakses |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `admin_it` | Penuh (CRUD + kelola `profiles`) | Penuh (CRUD) | Read semua | Penuh (CRUD) | Semua 4 View |
| `admin_tu` | Penuh (CRUD, termasuk impor Excel) | Penuh (CRUD) | Read semua | Read, Insert, Update | Semua 4 View |
| `manajemen` | Read-only | Read semua, Update (koreksi/approval) | Read semua | Read, Insert | Semua 4 View (termasuk `v_late_threshold_alerts` & Laporan Dinas) |
| `tim_kelas` | Read kelas yang diampu saja | Read, Insert, Update **hanya kelas diampu** | Read **hanya kelas diampu** | Read, Insert **hanya kelas diampu** | Semua 4 View (otomatis terfilter hanya kelas yang diampu) |
| `keuangan` | Read-only | Read semua, Update (koreksi tertentu) | Read semua | Read, Insert, Update (memicu notifikasi) | `v_weekly_attendance_report`, `v_monthly_attendance_report` |
| `uks` | Read **hanya siswa relevan kesehatan** | Read & Update tindak lanjut **hanya record `sakit` / `health_notes`** | **Ditolak** | **Ditolak** | **Hanya** `v_student_health_summary` |
| `orang_tua` | Read **hanya profil & kelas anak sendiri** | Read **hanya anak sendiri** | **Ditolak** | Read **hanya notifikasi anak sendiri** | **Hanya** `v_weekly_attendance_report` (anak sendiri) |

---

## 5. Data Uji Pilot (Kelas 5 Binangkit)

Setelah menjalankan `supabase db reset`, akun berikut siap digunakan untuk login dan simulasi RBAC (password seluruh akun: `Binekas2026!`):

| Role | Email | Nama | Keterangan Uji |
| :--- | :--- | :--- | :--- |
| `admin_it` | `admin.it@binekas.sch.id` | Tim IT Sekolah Binekas | Akses penuh sistem & manajemen akun |
| `admin_tu` | `admin.tu@binekas.sch.id` | Bapak Restu Pratama | PIC / Operator Tata Usaha |
| `manajemen` | `manajemen@binekas.sch.id` | Drs. Hendra Wijaya | Evaluasi `v_late_threshold_alerts` & Laporan Dinas |
| `tim_kelas` | `wali.5binangkit@binekas.sch.id` | Ibu Wahyu Lestari, S.Pd | Hanya bisa mengakses **Kelas 5 Binangkit** (terblokir dari Kelas 4 Somantri) |
| `keuangan` | `keuangan@binekas.sch.id` | Ibu Maya Kusuma, S.E | Lihat absensi, koreksi, & pemicu notifikasi WA |
| `uks` | `uks@binekas.sch.id` | Ns. Rina Kartika, S.Kep | Hanya melihat data sakit (**Cantika Putri Maharani**) |
| `orang_tua` | `ortu.rafli@binekas.sch.id` | Bapak Teguh Mahendra | Hanya melihat data **Rafli Arjuna Mahendra** |
| `orang_tua` | `ortu.cantika@binekas.sch.id` | Ibu Wulan Maharani | Hanya melihat data **Cantika Putri Maharani** |

**5 Siswa Pilot Kelas 5 Binangkit (`seed.sql`):**
- `BNK-QR-5BIN-001` — **Rafli Arjuna Mahendra**: **3x Terlambat** di bulan berjalan (otomatis muncul di `v_late_threshold_alerts`).
- `BNK-QR-5BIN-002` — **Cantika Putri Maharani**: **2x Sakit** dengan catatan asma & status `perlu_pemantauan` (muncul di `v_student_health_summary`).
- `BNK-QR-5BIN-003` — **Farhan Alfarizi Pratama**: **1x Alpa** (memicu notifikasi WA) + **1x Koreksi `alpa -> izin`** oleh Admin TU (tercatat di `attendance_audit_logs`).
- `BNK-QR-5BIN-004` — **Nayla Azzahra Kusuma**: **1x Pulang Awal** (`check_in_time` & `check_out_time` tercatat).
- `BNK-QR-5BIN-005` — **Daffa Ramadhan Wijaya**: **100% Hadir** melalui scan `qr_code`.

---

## 6. Panduan Supabase CLI (Migrasi, Reset, Push & Uji RLS)

Pastikan **Docker Desktop** dan **Supabase CLI** telah terpasang, lalu jalankan perintah dari direktori root proyek (`absensiDig_v.0/`):

### A. Menjalankan Stack Lokal & Reset Database (dengan Seed)
```bash
# 1. Jalankan container lokal Supabase (Postgres, GoTrue Auth, PostgREST, Studio)
supabase start

# 2. Terapkan ulang seluruh migrasi 0001..0005 dan jalankan supabase/seed.sql
supabase db reset
```

### B. Deploy Migrasi ke Proyek Supabase Cloud (Staging / Production)
```bash
# 1. Login ke akun Supabase CLI
supabase login

# 2. Tautkan proyek lokal ke project ref Supabase Anda
supabase link --project-ref <PROJECT_REF_ANDA>

# 3. Cek status migrasi sebelum push
supabase migration list

# 4. Dorong seluruh file migrasi ke database remote
supabase db push
```

> **Catatan Produksi:** Jangan menjalankan `supabase/seed.sql` di lingkungan produksi karena berisi akun demo dengan password statis. Gunakan `supabase db push` yang hanya mengeksekusi file di `supabase/migrations/`.

### C. Verifikasi Cepat RLS & Views via SQL Editor / `psql`
Anda dapat mensimulasikan JWT tiap role langsung di PostgreSQL untuk membuktikan isolasi RLS:

```sql
-- 1. Uji sebagai UKS (seharusnya hanya melihat data sakit Cantika, dan 0 baris di alert terlambat)
BEGIN;
SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claims = '{"sub": "00000000-0000-0000-0000-000000000106", "role": "authenticated"}';

SELECT student_name, sick_days_count, latest_uks_followup_status FROM public.v_student_health_summary;
SELECT * FROM public.v_late_threshold_alerts;     -- Harus 0 baris
SELECT * FROM public.parent_notifications;        -- Harus 0 baris
ROLLBACK;

-- 2. Uji sebagai Manajemen Sekolah (melihat alert Rafli terlambat >= 3x)
BEGIN;
SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claims = '{"sub": "00000000-0000-0000-0000-000000000103", "role": "authenticated"}';

SELECT student_name, class_name, late_count, total_late_minutes, alert_level
FROM public.v_late_threshold_alerts;
ROLLBACK;

-- 3. Uji sebagai Orang Tua Rafli (hanya melihat Weekly Report milik Rafli)
BEGIN;
SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claims = '{"sub": "00000000-0000-0000-0000-000000000107", "role": "authenticated"}';

SELECT student_name, hadir_count, terlambat_count, attendance_rate_pct
FROM public.v_weekly_attendance_report;
SELECT * FROM public.v_monthly_attendance_report; -- Harus 0 baris
ROLLBACK;

-- 4. Uji sebagai Wali Kelas 5 Binangkit (tidak boleh melihat siswa Kelas 4 Somantri)
BEGIN;
SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claims = '{"sub": "00000000-0000-0000-0000-000000000104", "role": "authenticated"}';

SELECT nis, full_name FROM public.students;       -- Harus tepat 5 siswa Kelas 5 Binangkit
ROLLBACK;
```

### D. Strategi Rollback
Karena migrasi dipisah secara bertahap (`0001` s.d. `0005`), rollback dapat dilakukan secara terbalik:
- Rollback pelaporan saja: `DROP VIEW` pada `0005`.
- Rollback policy RLS saja: `DROP POLICY` & `ALTER TABLE ... DISABLE ROW LEVEL SECURITY` sesuai `0004`.
- Untuk lingkungan remote, gunakan `supabase migration repair --status reverted <VERSION>` disertai migrasi baru yang membatalkan perubahan secara eksplisit (*forward-only rollback*).
