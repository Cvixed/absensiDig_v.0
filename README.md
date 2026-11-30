# Sistem Absensi Digital Siswa Sekolah Binekas (`absensiDig_v.0`)

Aplikasi absensi digital berbasis **React 19 + Vite + Tailwind CSS v4** yang terhubung langsung ke **Supabase (PostgreSQL 15+ + Auth + Row Level Security + RPC + Edge Functions)**.

---

## 1. Arsitektur Integrasi Frontend – Supabase

- **Autentikasi & Sesi (`src/context/AuthContext.jsx`):**
  - Menggunakan **Supabase Auth** (`signInWithPassword`, `signOut`, `onAuthStateChange`).
  - Memuat profil aktif dari `public.profiles`, daftar kelas ampu (`public.class_teachers` untuk `tim_kelas`), serta relasi anak (`public.student_parents` untuk `orang_tua`).
- **Master Data & State (`src/context/SchoolContext.jsx`, `src/services/masterDataService.js`):**
  - Membaca dinamis dari `public.academic_years` (`is_active = true`), `public.classes`, `public.students` (`id` UUID, `nis`, `nisn`, `qr_token`), dan `public.academic_calendar` (penanda hari libur akademik untuk mencegah status `alpa`).
- **Layanan Data (`src/services/`):**
  - `attendanceService.js`: Load absensi harian, single/bulk upsert (`onConflict: 'student_id,attendance_date'`), `correction_reason` untuk trigger `attendance_audit_logs`, dan pemanggilan RPC `scan_qr_attendance`.
  - `reportService.js`: Mengkonsumsi 4 reporting views (`security_invoker = true`): `v_monthly_attendance_report`, `v_weekly_attendance_report`, `v_late_threshold_alerts`, `v_student_health_summary`, serta `updateUksFollowUp` (hanya kolom kesehatan sesuai column-level trigger guard UKS).
  - `notificationService.js`: Membaca `public.parent_notifications` dan memicu Edge Function `send-parent-notification`.
  - `auditService.js`: Membaca jejak koreksi dari `public.attendance_audit_logs`.
  - `userManagementService.js`: Mengelola profil, penugasan kelas/anak, dan membuat user baru lewat Edge Function `admin-create-user`.

---

## 2. Konfigurasi `.env` Frontend

1. Salin berkas templat environment:
   ```bash
   cp .env.example .env
   ```
2. Isi variabel berikut di `.env` dari Dashboard Supabase (**Project Settings -> API**):
   ```env
   VITE_SUPABASE_URL=https://<PROJECT_REF>.supabase.co
   VITE_SUPABASE_ANON_KEY=<ANON_PUBLIC_KEY>
   ```
   > **Keamanan:** Jangan pernah menempatkan `SUPABASE_SERVICE_ROLE_KEY` di `.env` Vite frontend.

3. Instal dependensi dan jalankan server pengembangan:
   ```bash
   npm install
   npm run dev
   ```
4. Build produksi:
   ```bash
   npm run build
   ```

---

## 3. Setup Database Supabase & Migrasi (`0001`–`0007`)

Daftar migrasi di `supabase/migrations/`:
1. `0001_enums_and_extensions.sql` — Extension & tipe ENUM (`user_role`, `attendance_status`, `uks_followup_status`, dll.)
2. `0002_core_tables.sql` — Tabel `profiles`, `academic_years`, `classes`, `class_teachers`, `students`, `student_parents`, `academic_calendar`
3. `0003_attendance_and_audit.sql` — `attendances`, `attendance_audit_logs`, `parent_notifications`, trigger validasi libur & audit log
4. `0004_rls_policies.sql` — Isolasi Row Level Security untuk 7 peran
5. `0005_reporting_views.sql` — 4 views pelaporan (`security_invoker = true`)
6. `0006_rpc_functions.sql` — RPC server-side `public.scan_qr_attendance(p_qr_token, p_mode)`
7. `0007_table_grants.sql` — `GRANT` hak akses tabel/skema untuk `authenticated` & `service_role` (wajib agar RLS dapat dievaluasi tanpa error *permission denied*)

### Menjalankan Secara Lokal (Docker + Supabase CLI)
```bash
supabase start
supabase db reset
```
`supabase db reset` akan menjalankan migrasi `0001`–`0007` serta `supabase/seed.sql` (data pilot **Kelas 5 Binangkit** dan 8 akun uji untuk 7 peran dengan password `Binekas2026!`).

### Deploy ke Proyek Supabase Cloud
```bash
supabase login
supabase link --project-ref <PROJECT_REF>
supabase db push
```
*(Jangan jalankan `supabase/seed.sql` di lingkungan produksi.)*

---

## 4. Menjalankan & Deploy Edge Functions

Terdapat dua Edge Functions di `supabase/functions/`:
1. **`send-parent-notification`** — Mengirim pesan WhatsApp/Portal ke orang tua dan mencatat status (`sent`/`failed`) di `public.parent_notifications`.
   - Jika variabel `WA_GATEWAY_URL` belum diisi, fungsi berjalan dalam mode **dry-run** yang aman dan mencatat status `sent`.
2. **`admin-create-user`** — Khusus `admin_it` untuk membuat pengguna baru via `auth.admin.createUser` dengan `app_metadata.role` secara aman.

### Menjalankan Lokal
```bash
supabase functions serve --env-file supabase/.env.functions
```
*(Opsional)* Isi secret WhatsApp Gateway saat deploy ke Cloud:
```bash
supabase secrets set WA_GATEWAY_URL=https://gateway-anda.example/send WA_GATEWAY_TOKEN=rahasia-gateway
supabase functions deploy send-parent-notification
supabase functions deploy admin-create-user
```

---

## 5. Daftar 7 Peran RBAC & Akun Uji Pilot (`supabase/seed.sql`)

Password seluruh akun uji pilot: `Binekas2026!`

| Peran (`user_role`) | Email Uji | Hak Akses Utama |
| :--- | :--- | :--- |
| `admin_it` | `admin.it@binekas.sch.id` | Akses penuh, manajemen akun 7 peran, penugasan kelas, & audit log |
| `admin_tu` | `admin.tu@binekas.sch.id` | Master data siswa (impor CSV), absensi seluruh kelas, laporan dinas |
| `manajemen` | `manajemen@binekas.sch.id` | Rekap seluruh kelas, koreksi/approval, `v_late_threshold_alerts`, laporan dinas |
| `tim_kelas` | `wali.5binangkit@binekas.sch.id` | Input, koreksi, scan QR, & laporan khusus kelas diampu (**Kelas 5 Binangkit**) |
| `keuangan` | `keuangan@binekas.sch.id` | Pantau absensi, koreksi tertentu, & pemicu notifikasi WhatsApp orang tua |
| `uks` | `uks@binekas.sch.id` | Hanya melihat data sakit (`v_student_health_summary`) & update tindak lanjut UKS |
| `orang_tua` | `ortu.rafli@binekas.sch.id` | Portal keluarga: hanya melihat profil, absensi, & laporan mingguan anaknya sendiri |
