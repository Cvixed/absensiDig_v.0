# Panduan Integrasi Backend Laravel + Supabase PostgreSQL (`absensiDig_v.0`)

> Dokumen ini adalah **playbooks & referensi kontrak teknis** untuk *vibe coding* di **Antigravity** saat menambahkan backend **Laravel (API / Worker)** dan menghubungkannya dengan database **Supabase PostgreSQL** yang sudah dibangun pada **Sistem Absensi Digital Siswa Sekolah Binekas**.

---

## 1. Gambaran Arsitektur & Prinsip Utama

Repositori saat ini berjalan dengan arsitektur **React + Vite** (`src/`) yang terhubung langsung ke **Supabase** (`0001`–`0007` + `seed.sql` + Edge Functions). Saat menambahkan **Laravel**, gunakan prinsip berikut agar tidak terjadi bentrok skema maupun logika ganda:

1. **Database Single Source of Truth (Supabase PostgreSQL):**
   - Seluruh skema database sudah didefinisikan di `supabase/migrations/0001_enums_and_extensions.sql` s.d. `0007_table_grants.sql`.
   - **DILARANG** membuat file `database/migrations/*` baru di Laravel yang menimpa, menduplikasi, atau mengubah tabel inti (`profiles`, `students`, `attendances`, dll.) secara terpisah. Jika ada perubahan skema/kolom/view baru, tambahkan sebagai migrasi lanjutan (`0008_*.sql`) di `supabase/migrations/`.
2. **Pola Arsitektur yang Disarankan:**
   - **Opsi 1 — Hybrid API & Heavy Worker (Paling Mulus dengan Frontend Eksisting):**
     - **Supabase Auth + Data API** tetap menangani login 7 peran (`src/context/AuthContext.jsx`) dan query RLS harian yang cepat.
     - **Laravel API** menangani proses berat / server-side yang tidak cocok di browser: impor Excel `.xlsx` massal (`Maatwebsite\Excel`), ekspor PDF Rapor & Laporan Dinas (`DomPDF` / `Snappy`), *queue/scheduler* notifikasi WhatsApp otomatis, serta endpoint manajemen admin terpadu.
   - **Opsi 2 — Full Laravel API / BFF (`routes/api.php`):**
     - Frontend memanggil Laravel API (`VITE_API_DRIVER=laravel`), lalu Laravel membaca/menulis langsung ke **Supabase PostgreSQL** (`DB_CONNECTION=pgsql`), memvalidasi JWT Supabase (atau token Sanctum), dan menegakkan RBAC 7 peran melalui Laravel Policy.

---

## 2. Peta Skema Database Eksisting (Kontrak Wajib)

Semua controller, Eloquent model, dan validator Laravel **wajib** mengikuti nama tabel, kolom, ENUM, dan behavior trigger di bawah ini:

### A. 10 Tabel Utama (`supabase/migrations/0002` & `0003`)
| Tabel | Primary Key & Unique Key | Catatan Penting untuk Laravel |
|---|---|---|
| `public.profiles` | `id` (UUID, FK ke `auth.users.id`), `email` UNIQUE, `nip` UNIQUE | Berisi `role` (`user_role`), `unit`, `phone`, `is_active`. Pembuatan user baru harus tetap membuat baris di `auth.users` (via Supabase Auth Admin API + `app_metadata.role`) agar trigger `handle_new_auth_user()` otomatis menyinkronkan `profiles`. |
| `public.academic_years` | `id` (UUID), `code` UNIQUE | Maksimal 1 baris aktif (`uq_academic_years_single_active WHERE is_active = true`). |
| `public.classes` | `id` (UUID), `(academic_year_id, code)` UNIQUE | Memiliki `phase`, `grade_level`, `school_start_time` (default `07:00:00`), `school_end_time` (default `14:00:00`). |
| `public.class_teachers` | `id` (UUID), `(class_id, teacher_id)` UNIQUE | Relasi pengampu `tim_kelas` (`is_homeroom` boolean). |
| `public.students` | `id` (UUID), `nis` UNIQUE, `nisn` UNIQUE, `qr_token` UNIQUE | Upsert impor Excel wajib memakai `nis` sebagai kunci konflik; `qr_token` ter-generate otomatis (`BNK-...`). |
| `public.student_parents` | `id` (UUID), `(student_id, parent_id)` UNIQUE | Dasar akses portal `orang_tua` (`relationship`: `ayah`/`ibu`/`wali`, `receive_whatsapp`). |
| `public.academic_calendar` | `id` (UUID), `(academic_year_id, event_date, title)` UNIQUE | `is_school_day = false` menandai hari libur; `applies_to_phase = NULL` berlaku seluruh sekolah. |
| `public.attendances` | `id` (UUID), `(student_id, attendance_date)` UNIQUE | Anti-duplikasi 1 siswa = 1 record/hari. Memiliki `check_in_time`, `check_out_time`, `late_minutes`, `input_method`, `notes`, `health_notes`, `uks_followup_status`, `uks_followup_notes`, `recorded_by`, `updated_by`, `correction_reason`. |
| `public.attendance_audit_logs` | `id` (UUID) | **Immutable (Read-Only)**. Jangan menulis manual dari Laravel; tabel ini otomatis terisi oleh trigger `log_attendance_changes()` di PostgreSQL. |
| `public.parent_notifications` | `id` (UUID) | Riwayat antrean/pengiriman WA ke orang tua (`status`: `pending`, `sent`, `failed`, `skipped`). |

### B. Tipe ENUM PostgreSQL (`0001_enums_and_extensions.sql`)
> **Penting:** Laravel & Eloquent **harus** mengirim nilai lowercase persis seperti ENUM di PostgreSQL (bukan kapital dan bukan `alfa`).
- `user_role`: `'admin_it'`, `'admin_tu'`, `'manajemen'`, `'tim_kelas'`, `'keuangan'`, `'uks'`, `'orang_tua'`
- `attendance_status`: `'hadir'`, `'terlambat'`, `'sakit'`, `'izin'`, `'alpa'`, `'pulang_awal'` *(perhatikan: pakai **`alpa`**, bukan `alfa`)*
- `attendance_input_method`: `'manual'`, `'qr_code'`
- `academic_phase`: `'paud'`, `'fase_a'`, `'fase_b'`, `'fase_c'`, `'fase_d'`
- `calendar_event_type`: `'libur_nasional'`, `'cuti_bersama'`, `'libur_sekolah'`, `'kegiatan_khusus'`, `'ujian'`
- `uks_followup_status`: `'tidak_perlu'`, `'perlu_pemantauan'`, `'dalam_penanganan'`, `'sudah_ditangani'`
- `notification_channel`: `'whatsapp'`, `'portal'`, `'email'`
- `notification_type`: `'absence_alert'`, `'late_alert'`, `'weekly_report'`, `'health_notice'`, `'general'`
- `notification_status`: `'pending'`, `'sent'`, `'delivered'`, `'failed'`

### C. 4 Reporting Views & 1 RPC Function (`0005` & `0006`)
- Views (`security_invoker = true`):
  - `public.v_weekly_attendance_report`
  - `public.v_monthly_attendance_report`
  - `public.v_late_threshold_alerts`
  - `public.v_student_health_summary`
- RPC Function:
  - `public.scan_qr_attendance(p_qr_token text, p_mode text DEFAULT 'auto')` — otomatis menghitung `hadir` vs `terlambat` & `late_minutes` terhadap `classes.school_start_time` (`Asia/Jakarta`).

### D. Aturan Kritis Trigger Database saat Dipanggil dari Laravel (`0003_attendance_and_audit.sql`)
Saat Laravel terhubung langsung ke PostgreSQL (bukan lewat Supabase Data API sebagai user JWT), nilai `auth.uid()` di PostgreSQL bernilai `NULL` secara default. Perhatikan dampaknya pada trigger:
1. **Jejak Aktor Audit Log (`recorded_by` & `updated_by`):**
   - Trigger `log_attendance_changes()` memakai `COALESCE(auth.uid(), NEW.recorded_by, NEW.updated_by)` (saat INSERT) dan `COALESCE(auth.uid(), NEW.updated_by, NEW.recorded_by)` (saat UPDATE).
   - **Aturan Wajib di Laravel:** Setiap kali `INSERT` ke `attendances`, Laravel **wajib** mengisi `recorded_by = $authUserId` dan `updated_by = $authUserId`. Setiap `UPDATE`, Laravel **wajib** mengisi `updated_by = $authUserId` serta `correction_reason` jika ada koreksi status/waktu.
2. **Simulasi Konteks RLS Per-Transaksi (Opsional tetapi Sangat Direkomendasikan):**
   - Jika ingin RLS (`0004`) + pembatasan kolom UKS pada trigger (`0003`) tetap berjalan langsung di level PostgreSQL saat request dari Laravel, jalankan helper transaksi berikut sebelum query:
     ```php
     DB::transaction(function () use ($user, $callback) {
         DB::statement("SELECT set_config('request.jwt.claims', ?, true)", [
             json_encode(['sub' => $user->id, 'role' => 'authenticated'])
         ]);
         DB::statement('SET LOCAL ROLE authenticated');
         return $callback();
     });
     ```
   - Jika tidak mengaktifkan `SET LOCAL ROLE authenticated`, maka **Laravel Policy** (`app/Policies/*`) **wajib** menegakkan seluruh matriks 7 peran secara penuh di layer aplikasi.
3. **Validasi Hari Libur (`check_violation`):**
   - Trigger `validate_attendance_before_write()` melempar SQLSTATE `check_violation` jika mencoba menandai `status = 'alpa'` pada tanggal libur (`academic_calendar.is_school_day = false`). Tangkap `QueryException` (`$e->getCode() === '23514'`) di Laravel dan kembalikan HTTP `422 Unprocessable Entity` dengan pesan ramah guru.

---

## 3. Konfigurasi Koneksi Laravel ke Supabase PostgreSQL

> **Catatan Infrastruktur:** Aplikasi Laravel berjalan di server PHP/Nginx (lokal `php artisan serve` / Docker / VPS) dan terhubung ke database Supabase melalui **Transaction Pooler / Session Pooler** (bukan endpoint REST `/rest/v1/`).

### A. `.env` Proyek Laravel (`backend/.env`)
Ambil kredensial dari **Supabase Dashboard → Connect → Transaction Pooler (atau Session Pooler)**:
```env
APP_NAME="Sekolah Binekas Backend"
APP_TIMEZONE=Asia/Jakarta

DB_CONNECTION=pgsql
DB_HOST=aws-0-ap-southeast-1.pooler.supabase.com
DB_PORT=6543
DB_DATABASE=postgres
DB_USERNAME=postgres.zwzdmzqqxpsglyufuipp
DB_PASSWORD=MASUKKAN_DATABASE_PASSWORD_SUPABASE_ANDA
DB_SSLMODE=require

# Integrasi Supabase Auth & Edge / Storage Admin (HANYA di server Laravel, JANGAN dikirim ke frontend)
SUPABASE_URL=https://zwzdmzqqxpsglyufuipp.supabase.co
SUPABASE_ANON_KEY=sb_publishable_...
SUPABASE_SERVICE_ROLE_KEY=MASUKKAN_SECRET_KEY_BARU_ANDA
SUPABASE_JWT_SECRET=MASUKKAN_JWT_SECRET_DARI_PROJECT_SETTINGS_JWT_KEYS

# Opsional Gateway WhatsApp (untuk Queue Notification Job Laravel)
WA_GATEWAY_URL=
WA_GATEWAY_TOKEN=
```

### B. Penyesuaian Wajib `config/database.php` untuk Supabase PgBouncer (Port `6543`)
Jika memakai **Transaction Pooler (`DB_PORT=6543`)**, PgBouncer tidak mendukung *server-side prepared statements* secara lintas transaksi. Wajib tambahkan opsi PDO berikut pada `connections.pgsql` di `config/database.php`:
```php
'pgsql' => [
    'driver' => 'pgsql',
    'url' => env('DB_URL'),
    'host' => env('DB_HOST', '127.0.0.1'),
    'port' => env('DB_PORT', '5432'),
    'database' => env('DB_DATABASE', 'postgres'),
    'username' => env('DB_USERNAME', 'postgres'),
    'password' => env('DB_PASSWORD', ''),
    'charset' => env('DB_CHARSET', 'utf8'),
    'prefix' => '',
    'prefix_indexes' => true,
    'search_path' => 'public',
    'sslmode' => env('DB_SSLMODE', 'require'),
    'options' => extension_loaded('pdo_pgsql') ? [
        PDO::ATTR_EMULATE_PREPARES => true,
    ] : [],
],
```
> Jika memakai **Session Pooler (`DB_PORT=5432`)**, `ATTR_EMULATE_PREPARES` opsional, namun untuk trafik web/serverless port `6543` + `ATTR_EMULATE_PREPARES => true` lebih hemat koneksi.

---

## 4. Pemetaan Kontrak Frontend (`src/services/`) ke Route API Laravel

Frontend React (`src/services/*.js`) sudah modular. Saat mengintegrasikan Laravel, samakan endpoint `routes/api.php` (`/api/v1/...`) dengan service yang sudah ada:

| Frontend Service (`src/services/`) | Endpoint Laravel yang Disarankan | Akses Role Utama |
|---|---|---|
| `masterDataService.js` | `GET /api/v1/academic-years/active`, `GET /api/v1/classes`, `GET /api/v1/students`, `GET /api/v1/academic-calendar`, `POST /api/v1/students/import` | Semua role terautentikasi (sesuai scope); `import` hanya `admin_it`, `admin_tu` |
| `attendanceService.js` | `GET /api/v1/attendances?class_id=&date=`, `PUT /api/v1/attendances/single`, `POST /api/v1/attendances/bulk`, `POST /api/v1/attendances/scan-qr` | `admin_it`, `admin_tu`, `tim_kelas` (kelas diampu); `UPDATE` terbatas koreksi untuk `manajemen` & `keuangan` |
| `reportService.js` | `GET /api/v1/reports/monthly`, `GET /api/v1/reports/weekly`, `GET /api/v1/reports/late-alerts`, `GET /api/v1/reports/health-summary`, `PATCH /api/v1/uks/followup/{attendanceId}`, `GET /api/v1/reports/raport/{studentId}/pdf` | `monthly`/`weekly`/`late-alerts`: Non-UKS (`orang_tua` dibatasi anaknya); `health-summary` & `uks/followup`: `uks`, `admin_it`, `admin_tu`, `manajemen` |
| `notificationService.js` | `GET /api/v1/notifications`, `POST /api/v1/notifications/send` | `admin_it`, `admin_tu`, `manajemen`, `keuangan`, `tim_kelas` (kelas diampu) |
| `auditService.js` | `GET /api/v1/audit-logs` | `admin_it`, `admin_tu`, `manajemen`, `keuangan`, `tim_kelas` (siswa diampu); **blokir `uks` & `orang_tua`** |
| `userManagementService.js` | `GET /api/v1/admin/users`, `POST /api/v1/admin/users`, `PATCH /api/v1/admin/users/{id}`, `PATCH /api/v1/admin/users/{id}/toggle-active` | **Hanya `admin_it`** |

---

## 5. Matriks RBAC 7 Peran untuk Laravel Policy

Gunakan referensi lengkap di `docs/DATABASE_ARCHITECTURE.md` sebagai acuan `App\Policies\*`:
- `admin_it`: Akses penuh seluruh modul + manajemen akun (`auth.users` & `profiles`).
- `admin_tu`: Master data siswa/kelas/kalender, impor Excel, absensi seluruh kelas, laporan dinas. **Tidak boleh** membuat/mengubah akun & role `profiles`.
- `manajemen`: Baca seluruh kelas & laporan, koreksi/approval absensi (`UPDATE`, wajib `correction_reason`), monitoring `v_late_threshold_alerts`, laporan dinas.
- `tim_kelas`: Input, koreksi, dan lihat absensi/laporan/audit **hanya untuk kelas pada `class_teachers`** (`teacher_id = $user->id`).
- `keuangan`: Lihat absensi, koreksi administratif (`UPDATE`), dan pemicu notifikasi WhatsApp orang tua (`parent_notifications`).
- `uks`: **Hanya** melihat `v_student_health_summary` / record `sakit` dan memperbarui kolom kesehatan (`health_notes`, `uks_followup_status`, `uks_followup_notes`). **Wajib blokir** (`403`) akses ke `student_parents`, `class_teachers`, `attendance_audit_logs`, `parent_notifications`, dan perubahan `status` absensi.
- `orang_tua`: Portal khusus membaca profil, riwayat absensi, dan `v_weekly_attendance_report` **hanya untuk anak di `student_parents`** (`parent_id = $user->id`).

---

## 6. Panduan *Vibe Coding* di Antigravity (Prompt Siap Pakai)

### Aturan Main Sebelum Memulai Prompt di Antigravity
1. Letakkan proyek Laravel di subfolder terpisah **`backend/`** (atau repositori terpisah `absensiDig_backend`) agar `package.json` React di root tidak bercampur dengan `composer.json`.
2. Gunakan `/plan` atau jalankan **satu fase per sesi**, dan selalu minta Antigravity memverifikasi hasil dengan perintah CLI (`php artisan test`, `php artisan route:list`, `php artisan tinker`, dan `npm run build`).
3. Selalu instruksikan Antigravity membaca `supabase/migrations/0001`–`0007` dan `docs/DATABASE_ARCHITECTURE.md` terlebih dahulu sebelum menulis kode.

---

### Prompt Fase 1 — Setup Laravel + Koneksi Supabase PostgreSQL & Model Eloquent
Salin dan kirim prompt berikut ke Antigravity:

```text
Baca terlebih dahulu `backend.md`, `docs/DATABASE_ARCHITECTURE.md`, dan seluruh file di `supabase/migrations/0001_enums_and_extensions.sql` s.d. `0007_table_grants.sql`.

Tugas Fase 1:
1. Buat proyek Laravel baru di folder `c:\absensiDig_v.0\backend` (PHP 8.2+, Laravel 11/12).
2. JANGAN membuat migrasi Laravel baru yang menimpa tabel Supabase eksisting (`0001`–`0007`). Gunakan skema PostgreSQL yang sudah ada.
3. Konfigurasikan `backend/.env.example` dan `backend/config/database.php`:
   - `DB_CONNECTION=pgsql`, `timezone` `Asia/Jakarta`, dukungan port `6543` (PgBouncer `PDO::ATTR_EMULATE_PREPARES => true`), `sslmode=require`.
   - Tambahkan variabel `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, dan `SUPABASE_JWT_SECRET`.
4. Buat PHP Enums di `app/Enums/` yang cocok 100% dengan `0001_enums_and_extensions.sql` (`UserRole`, `AttendanceStatus` dengan `alpa` dan `pulang_awal`, `AttendanceInputMethod`, `AcademicPhase`, `UksFollowupStatus`, `NotificationType`, `NotificationStatus`).
5. Buat Eloquent Models di `app/Models/` dengan `HasUuids`, `$incrementing = false`, `$keyType = 'string'`, relasi lengkap, dan casts untuk seluruh 10 tabel (`Profile`, `AcademicYear`, `SchoolClass` -> tabel `classes`, `ClassTeacher`, `Student`, `StudentParent`, `AcademicCalendar`, `Attendance`, `AttendanceAuditLog`, `ParentNotification`).
6. Buat endpoint `GET /api/v1/health` yang menguji koneksi PostgreSQL + membaca `academic_years` aktif.
7. Verifikasi dengan `php artisan route:list`, uji sintaks PHP, dan pastikan frontend root (`npm run build`) tidak terganggu.
```

---

### Prompt Fase 2 — Bridge Autentikasi Supabase JWT & RBAC 7 Peran
Salin setelah Fase 1 selesai:

```text
Lanjutkan proyek di `backend/` dengan mengacu pada `backend.md` dan `supabase/migrations/0004_rls_policies.sql`.

Tugas Fase 2:
1. Buat middleware `VerifySupabaseJwt` di `app/Http/Middleware/`:
   - Membaca `Authorization: Bearer <supabase_access_token>` dari frontend React.
   - Memverifikasi JWT memakai `SUPABASE_JWT_SECRET` (atau JWKS/Auth endpoint `SUPABASE_URL/auth/v1/user`), mengambil `sub` (UUID user), lalu memuat baris `public.profiles` beserta relasi `class_teachers` (untuk `tim_kelas`) dan `student_parents` (untuk `orang_tua`).
   - Menolak akses (`401`/`403`) jika user tidak ditemukan atau `profiles.is_active === false`.
2. Buat helper transaksi `SupabaseRlsContext::runAsUser(Profile $user, callable $fn)` yang opsional menjalankan `set_config('request.jwt.claims', ...)` + `SET LOCAL ROLE authenticated` di dalam `DB::transaction`, sekaligus melampirkan `recorded_by`/`updated_by`.
3. Implementasikan `Middleware` role & `Laravel Policies` di `app/Policies/` (`AttendancePolicy`, `StudentPolicy`, `ReportPolicy`, `AuditLogPolicy`, `NotificationPolicy`, `ProfilePolicy`) sesuai matriks 7 peran:
   - Blokir ketat role `uks` dari log audit, notifikasi WA, tabel orang tua/guru, dan perubahan `status` absensi.
   - Isolasi `tim_kelas` hanya ke kelas yang diampu dan `orang_tua` hanya ke anaknya sendiri.
4. Buat `GET /api/v1/me` untuk mengembalikan profil aktif, `assigned_classes`, dan `linked_children`.
5. Tulis Feature Test di `tests/Feature/RbacPolicyTest.php` yang memverifikasi hak akses 7 peran termasuk penolakan `403` untuk `uks` dan isolasi lintas kelas `tim_kelas`. Jalankan `php artisan test`.
```

---

### Prompt Fase 3 — Endpoint Absensi, QR Scan, Kalender Libur, Impor Excel & Ekspor PDF Rapor
Salin setelah Fase 2 selesai:

```text
Lanjutkan proyek di `backend/` dengan menyelaraskan kontrak data di `src/services/` (`masterDataService.js`, `attendanceService.js`, `reportService.js`, `auditService.js`).

Tugas Fase 3:
1. Buat `MasterDataController`:
   - `GET /api/v1/academic-years/active`, `GET /api/v1/classes`, `GET /api/v1/students`, `GET /api/v1/academic-calendar`.
   - `POST /api/v1/students/import` (khusus `admin_it` & `admin_tu`): mendukung upload CSV/Excel `.xlsx` dan melakukan `upsert` ke `public.students` berdasarkan `nis` dengan `imported_batch_id`.
2. Buat `AttendanceController`:
   - `GET /api/v1/attendances` (filter `class_id`, `date`).
   - `PUT /api/v1/attendances/single` & `POST /api/v1/attendances/bulk`: wajib mengisi `recorded_by` / `updated_by` = user aktif, mendukung `correction_reason`, `check_in_time`, `check_out_time`. Tangkap error PostgreSQL `check_violation` (`23514`) saat menandai `alpa` di hari libur dan `insufficient_privilege` (`42501`) menjadi respon JSON `422`/`403` berbahasa Indonesia.
   - `POST /api/v1/attendances/scan-qr`: memanggil `SELECT * FROM public.scan_qr_attendance(?, ?)` di PostgreSQL agar konsisten dengan logic jam masuk `Asia/Jakarta`.
3. Buat `ReportController` & `AuditController`:
   - Query langsung ke `v_monthly_attendance_report`, `v_weekly_attendance_report`, `v_late_threshold_alerts`, dan `v_student_health_summary` (terapkan filter scope role).
   - `PATCH /api/v1/uks/followup/{attendanceId}` khusus memperbarui kolom kesehatan (`health_notes`, `uks_followup_status`, `uks_followup_notes`).
   - `GET /api/v1/reports/raport/{studentId}/pdf`: generate PDF Raport Kehadiran Siswa Sekolah Binekas resmi siap cetak.
   - `GET /api/v1/audit-logs`: membaca `attendance_audit_logs` untuk role non-UKS dan non-orang_tua.
4. Verifikasi seluruh endpoint dengan Feature Tests + `php artisan test`.
```

---

### Prompt Fase 4 — Queue Notifikasi WhatsApp, Admin User API & Adapter Frontend
Salin setelah Fase 3 selesai:

```text
Lanjutkan integrasi penuh antara `backend/` (Laravel) dan frontend React (`c:\absensiDig_v.0\src`).

Tugas Fase 4:
1. Di `backend/`:
   - Buat `SendParentNotificationJob` (Laravel Queue Job) + `NotificationController` (`GET /api/v1/notifications`, `POST /api/v1/notifications/send`) yang mencatat baris ke `public.parent_notifications`, memanggil `WA_GATEWAY_URL` (atau mode dry-run jika kosong), lalu mengupdate `status` (`sent`/`failed`/`skipped`), `sent_at`, dan `error_message`.
   - Buat `AdminUserController` (khusus `admin_it`) untuk membuat user baru via Supabase Auth Admin REST API (`POST {SUPABASE_URL}/auth/v1/admin/users` dengan `app_metadata.role` menggunakan `SUPABASE_SERVICE_ROLE_KEY` di backend Laravel), lalu mengisi `profiles`, `class_teachers`, dan `student_parents`.
2. Di frontend `src/`:
   - Tambahkan konfigurasi opsional `VITE_API_DRIVER=supabase|laravel` dan `VITE_LARAVEL_API_URL` di `.env.example`.
   - Buat helper client `src/lib/laravelApiClient.js` yang otomatis menyertakan token sesi Supabase (`Authorization: Bearer <access_token>`) saat memanggil Laravel API (misal tombol unduh PDF Rapor, impor `.xlsx`, dan endpoint Laravel lainnya).
3. Verifikasi dengan `php artisan test` di `backend/` dan `npm run build` di root frontend, lalu uji alur end-to-end dengan akun pilot `seed.sql`.
```

---

## 7. Checklist Verifikasi Sebelum Deploy (QA Gate)

- [ ] Koneksi Laravel (`php artisan tinker` -> `DB::select('select count(*) from public.students')`) berhasil tanpa error SSL / PgBouncer prepared statement.
- [ ] Seluruh query `INSERT`/`UPDATE` `attendances` dari Laravel mengisi `recorded_by` & `updated_by`, dan baris baru otomatis tercatat di `public.attendance_audit_logs`.
- [ ] Uji role `uks`: bisa membuka `health-summary` dan update `uks_followup_status`, tetapi ditolak (`403`) saat mengakses `audit-logs`, `notifications`, atau mengubah `status` absensi.
- [ ] Uji `alpa` pada tanggal libur (`academic_calendar.is_school_day = false`) mengembalikan pesan error validasi ramah guru (`422`), bukan HTTP `500`.
- [ ] `SUPABASE_SERVICE_ROLE_KEY` dan `DB_PASSWORD` **hanya** berada di `backend/.env` dan **tidak pernah** masuk ke `VITE_*` frontend.
