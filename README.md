<p align="center">
  <img src="public/logo-binekas.png" alt="Logo Sekolah Binekas" width="140"/>
</p>

<h1 align="center">SiHadir — Sistem Informasi Kehadiran Siswa SD Binekas</h1>

<p align="center">
  <strong>Platform Monitoring & Digitalisasi Absensi Siswa Terpadu Berbasis Web untuk Sekolah Dasar Binekas, Bandung</strong>
</p>

<p align="center">
  <a href="https://absensidigitalbinekas.vercel.app/">🌐 Website Live</a> •
  <a href="#-fitur-utama">✨ Fitur</a> •
  <a href="#-teknologi">🛠 Teknologi</a> •
  <a href="#-instalasi--setup">🚀 Instalasi</a> •
  <a href="#-dokumentasi-api-edge-functions--rpc">📡 API & RPC</a> •
  <a href="#-peran-pengguna-rbac--rls">👥 Peran</a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/React-19.1-61DAFB?style=for-the-badge&logo=react&logoColor=white" alt="React"/>
  <img src="https://img.shields.io/badge/Vite-7.3-646CFF?style=for-the-badge&logo=vite&logoColor=white" alt="Vite"/>
  <img src="https://img.shields.io/badge/TailwindCSS-4.1-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white" alt="TailwindCSS"/>
  <img src="https://img.shields.io/badge/Supabase-PostgreSQL_15+-3FCF8E?style=for-the-badge&logo=supabase&logoColor=white" alt="Supabase"/>
  <img src="https://img.shields.io/badge/Laravel-13_(Opsional)-FF2D20?style=for-the-badge&logo=laravel&logoColor=white" alt="Laravel"/>
  <img src="https://img.shields.io/badge/Deploy-Vercel-000000?style=for-the-badge&logo=vercel&logoColor=white" alt="Vercel"/>
</p>

---

## 📋 Daftar Isi

- [Tentang Proyek](#tentang-proyek)
- [Latar Belakang](#latar-belakang)
- [Fitur Utama](#-fitur-utama)
- [Demo & Website](#demo--website)
- [Arsitektur Sistem](#-arsitektur-sistem)
- [Teknologi](#-teknologi)
- [Struktur Folder](#-struktur-folder)
- [Skema Database](#-skema-database)
- [Peran Pengguna (RBAC & RLS)](#-peran-pengguna-rbac--rls)
- [Instalasi & Setup](#-instalasi--setup)
- [Environment Variables](#-environment-variables)
- [Deployment ke Vercel & Render](#-deployment-ke-vercel--render)
- [Dokumentasi API, Edge Functions & RPC](#-dokumentasi-api-edge-functions--rpc)
- [Aturan Bisnis & Integritas Kehadiran](#-aturan-bisnis--integritas-kehadiran)
- [Pengelolaan Data, Impor & Ekspor](#-pengelolaan-data-impor--ekspor)
- [Scripts](#-scripts)
- [Kontributor](#-kontributor)
- [Lisensi](#-lisensi)

---

## Tentang Proyek

**SiHadir (Absensi Digital Sekolah Binekas)** adalah platform web *full-stack* yang dikembangkan untuk mencatat, merekapitulasi, memantau, dan melaporkan kehadiran harian siswa **SD Binekas** (15 kelas dalam Fase A, B, dan C) secara *real-time*. Sistem ini mengintegrasikan database **PostgreSQL (Supabase)** dengan **Row Level Security (RLS)** berbasis **RBAC**, pemantauan kesehatan **UKS**, pelaporan **WhatsApp** kepada orang tua, serta ekspor resmi **Dinas Pendidikan**.

SiHadir juga menyediakan layanan backend opsional berbasis **Laravel 13 (PHP 8.3)** dalam direktori `backend/` untuk generasi PDF Rapor resmi (DomPDF) dan pemrosesan Excel server-side (PhpSpreadsheet / OpenSpout).

> 🏫 Dikembangkan melalui kolaborasi **Telkom University – SD Binekas Bandung**.

### 🌐 Website: [https://absensidigitalbinekas.vercel.app/](https://absensidigitalbinekas.vercel.app/)

---

## Latar Belakang

Sebelum menggunakan SiHadir, pencatatan absensi siswa di SD Binekas dilakukan secara manual di sela kegiatan pagi dan direkap ulang secara berkala menggunakan Google Drive dan Microsoft Excel. Kondisi tersebut menimbulkan beberapa kendala utama:

1. **Beban waktu administrasi guru** — pencatatan harian (~10 menit per kelas) dan rekap bulanan (~30 menit) dilakukan secara terpisah.
2. **Risiko kesalahan hitung & inkonsistensi data** akibat pemindahan data manual antar-berkas.
3. **Keterlambatan informasi ke orang tua** — pemberitahuan siswa sakit, izin, alpa, atau laporan mingguan harus dikirim satu per satu.
4. **Keterbatasan koordinasi lintas unit** antara Wali Kelas, Petugas UKS, Kepala Sekolah, dan Tim IT.

SiHadir menyatukan seluruh alur tersebut dalam satu portal web responsif dengan hak akses terisolasi sesuai peran masing-masing pengguna.

---

## ✨ Fitur Utama

### 🔐 Autentikasi & Pengaturan Tampilan
- **Login terpusat** berbasis **Supabase Auth** (`signInWithPassword`, `signOut`, `onAuthStateChange`)
- **Panel Pilih Peran Pengguna (5 Peran)** opsional untuk verifikasi kecocokan peran saat login
- **Mode Terang & Mode Gelap** (*Light/Dark Theme*) yang tersimpan di `localStorage` pada desktop, login, maupun ponsel
- **Manajemen Tahun Ajaran & Semester** (`+ Tambah TA` khusus IT / Manajemen & Kepala Sekolah)

### 📝 Input Kehadiran Harian & Koreksi Berbasis Audit
- **6 Status Kehadiran:** `H Hadir`, `T Telat`, `S Sakit`, `I Izin`, `A Alpa`, dan `P Pulang` (`pulang_awal`)
- **Tandai Semua Hadir** untuk pencatatan massal cepat pada kelas yang diampu
- **Validasi Jam Masuk Otomatis** — tombol `Hadir` & `Tandai Semua Hadir` terkunci otomatis setelah Jam Masuk kelas (WIB) terlewati; kolom `Menit Terlambat` terhitung otomatis
- **Proteksi Hari Libur Kalender Akademik** — menampilkan spanduk hari libur dan mengunci status `Alpa` serta `Tandai Semua Hadir`
- **Detail Kontekstual & Alasan Koreksi** — mendukung input jam masuk/pulang, keluhan kesehatan (`Catatan Kesehatan (UKS)`), keterangan, dan `Alasan Koreksi (Opsional)` saat mengubah record yang sudah tersimpan
- **Kirim WA Langsung** pada baris siswa non-hadir (Telat, Sakit, Izin, Alpa, Pulang Awal)

### 📊 Rekap Bulanan & Laporan Dinas
- **Kartu Statistik KPI** — Siswa Terecord, Rata-rata Kehadiran, Total Keterlambatan (+ akumulasi menit), dan Total Sakit / Izin / Alpa
- **Grafik Persentase Kehadiran per Kelas** — klik batang kelas untuk menyaring daftar siswa secara langsung
- **Tabel Rekapitulasi per Siswa** (`H`, `T`, `S`, `I`, `A`, `P`, `% Kehadiran`) beserta lencana peringatan **Terlambat ≥ 3x**
- **Panel Rekap Kehadiran Bulanan Dinas (2024–2027)** khusus IT / Manajemen lengkap dengan filter Tahun Ajaran, Semester, dan Kelas

### 💬 Laporan Mingguan & Notifikasi WhatsApp
- Ringkasan kehadiran per pekan per siswa dengan status **Aman** atau **Perlu Perhatian**
- **Modal Pratinjau Pesan WhatsApp** lengkap dengan tombol **Salin Teks** dan **Kirim via WhatsApp** melalui Edge Function `send-parent-notification`
- **Riwayat Pengiriman Notifikasi Orang Tua** — mencatat penerima, nomor tujuan, isi pesan, pemicu (`triggered_by`), waktu WIB, dan status (`Terkirim` / `Gagal`)

### 🩺 Kesehatan & Tindak Lanjut UKS
- Menampilkan daftar siswa yang tercatat `Sakit` beserta jumlah hari sakit, `Riwayat Medis Dasar`, dan riwayat keluhan per tanggal
- **Modal Tindak Lanjut UKS** dengan status penanganan (`Perlu Pemantauan`, `Dalam Penanganan UKS`, `Sudah Ditangani`, `Tidak Perlu`), catatan keluhan, dan catatan tindakan (termasuk pemilih tanggal jika >1 hari sakit)
- **Modal Kirim WhatsApp ke Orang Tua** khusus UKS — mendukung isi pesan kustom, penggunaan nomor terdaftar, maupun input nomor WhatsApp manual

### 📄 Raport Kehadiran & Pemantauan
- **4 Tab Terpadu (IT / Manajemen):** `Raport Kehadiran Siswa`, `Kesehatan & UKS`, `Peringatan Terlambat (>= 3×)`, dan `Laporan Dinas per Kelas`
- **Lembar Raport Resmi Siap Cetak (`Cetak Raport`)** dilengkapi ringkasan H/T/S/I/A/P, grafik mingguan, catatan wali kelas & UKS, kolom pengesahan 3 pihak, footer riwayat cetak, dan **Barcode Verifikasi** (`BNK...`)

### 📤 Export CSV/Excel, Impor Massal & Kenaikan Kelas
- **Export Presensi Harian** (cakupan: `Input Absen`, `Rekap Bulanan`, `Laporan Mingguan`) ke **Excel (`.xlsx`)** dan **CSV (UTF-8 BOM)** dengan pemisah `,` atau `; (Excel ID)`
- **Export Rekap Dinas (`.xlsx`)** — templat resmi 4 blok Semester I & II per Tahun Ajaran
- **Impor Absensi Harian & Impor Master Siswa** via CSV/XLSX (dilengkapi unduh templat & muat contoh)
- **Modal Kenaikan Kelas Siswa** — pemindahan massal siswa antar-kelas di akhir tahun ajaran
- **Tambah Siswa Satuan** langsung dari modul Input Absensi maupun Impor Master Siswa

### 🛡️ Audit Log, Manajemen Akun, Jam Sekolah & Kalender
- **Audit Log & Peran** — jejak immutable seluruh `Pencatatan Awal`, `Koreksi / Pembaruan`, dan `Penghapusan` beserta pelaku, waktu, data lama/baru, dan alasan
- **Manajemen Akun** — buat akun baru, edit profil/reset kata sandi, aktifkan/nonaktifkan akses, tautkan anak ke akun Orang Tua (`Tautkan Siswa`), serta matriks **Daftar Guru & Akses Kelas (15 Kelas)**
- **Jam Masuk & Pulang** — pengaturan jam massal per fase/sekolah maupun per kelas individual dengan sinkronisasi opsional ke absensi hari aktif
- **Kalender Akademik** — kalender bulanan interaktif dengan kategori `Libur Nasional`, `Cuti Bersama`, `Libur Sekolah`, `Kegiatan Khusus`, dan `Ujian / Penilaian`, serta sinkronisasi hari libur nasional Indonesia

### 👨‍👩‍👧 Portal Orang Tua & Tampilan Ponsel
- **Multi-Anak Switcher** apabila akun orang tua ditautkan ke lebih dari satu siswa
- **Ringkasan Laporan Mingguan**, **Riwayat Kehadiran Harian**, **Pesan & Notifikasi Sekolah**, **Raport Bulanan**, dan **Kalender Akademik** (*read-only*)
- **Mobile Bottom Navigation** adaptif (`Beranda`, `Raport`, `Catatan`, `Profil`) untuk penggunaan nyaman di ponsel

---

## Demo & Website

### 🌐 Website Live
Kunjungi: **[https://absensidigitalbinekas.vercel.app/](https://absensidigitalbinekas.vercel.app/)**

---

## 🏗 Arsitektur Sistem

```
┌──────────────────────────────────────────────────────────────┐
│                        KLIEN (BROWSER)                       │
│                                                              │
│  ┌───────────────┐  ┌──────────────┐  ┌────────────────────┐ │
│  │  Login Page   │  │ Portal Ortu  │  │  Portal Sekolah    │ │
│  │  (5 Kartu     │  │ (Mobile-     │  │  (Guru, UKS, IT,   │ │
│  │   Peran RBAC) │  │  Friendly)   │  │   Kepala Sekolah)  │ │
│  └───────┬───────┘  └──────┬───────┘  └─────────┬──────────┘ │
│          │                 │                    │            │
│          └─────────────────┴────────────────────┘            │
│                            │                                 │
│            React 19 + Vite 7 + TailwindCSS 4.1               │
│          SheetJS (XLSX) • Lucide Icons • Dark Mode           │
└───────────────┬────────────────────────────────┬─────────────┘
                │ Supabase JS SDK                │ HTTP REST (Opsional)
                ▼                                ▼
┌────────────────────────────────────┐  ┌──────────────────────┐
│         SUPABASE CLOUD             │  │  BACKEND LARAVEL 13  │
│                                    │  │  (Opsional / Render) │
│  ┌──────────────┐  ┌────────────┐  │  │                      │
│  │ Supabase Auth│  │ PostgreSQL │  │  │ • Verifikasi JWT     │
│  │ & RLS RBAC   │  │ 15+ & Views│  │  │ • DomPDF Raport PDF  │
│  └──────────────┘  └────────────┘  │  │ • PhpSpreadsheet     │
│                                    │  │   & OpenSpout        │
│  ┌──────────────────────────────┐  │  └──────────────────────┘
│  │  Edge Functions (Deno)       │  │
│  │  • admin-create-user         │  │
│  │  • admin-update-user         │  │
│  │  • admin-delete-user         │  │
│  │  • send-parent-notification  │  │
│  └──────────────┬───────────────┘  │
└─────────────────┼──────────────────┘
                  │ (Opsional WA_GATEWAY_URL / Dry-run)
                  ▼
     WhatsApp Gateway & Notifikasi
```

---

## 🛠 Teknologi

### Frontend
| Teknologi | Versi | Kegunaan |
|-----------|-------|----------|
| **React** | 19.1 | Library UI berbasis komponen |
| **Vite** | 7.3 | Build tool & dev server |
| **TailwindCSS** | 4.1 | Utility-first CSS framework (`@tailwindcss/vite`) |
| **@supabase/supabase-js** | 2.120 | Koneksi Auth, Database, RPC & Edge Functions |
| **Lucide React** | 0.511 | Ikon SVG modern |
| **SheetJS (xlsx)** | 0.18.5 | Export & Impor data CSV / Excel (`.xlsx`) |

### Database & Serverless (Supabase)
| Teknologi | Kegunaan |
|-----------|----------|
| **PostgreSQL 15+** | Database relasional, trigger validasi, audit log, & views |
| **Supabase Auth** | Autentikasi berbasis JWT & metadata peran |
| **Row Level Security (RLS)** | Isolasi akses data ketat per peran & relasi kelas/anak |
| **Supabase Edge Functions** | Manajemen user (`admin-*-user`) & pengiriman WhatsApp |

### Backend API Tambahan (Opsional — `backend/`)
| Teknologi | Versi | Kegunaan |
|-----------|-------|----------|
| **PHP** | ^8.3 | Runtime server backend |
| **Laravel Framework** | ^13.17 | REST API `/api/v1` terproteksi JWT Supabase |
| **barryvdh/laravel-dompdf** | ^3.1 | Ekspor PDF Rapor Kehadiran resmi |
| **phpoffice/phpspreadsheet** | ^5.12 | Pemrosesan file spreadsheet lanjutan |
| **openspout/openspout** | ^5.15 | Streaming baca/tulis Excel performa tinggi |
| **firebase/php-jwt** | ^7.2 | Validasi token JWT Supabase di middleware Laravel |

### Infrastruktur
| Layanan | Kegunaan |
|---------|----------|
| **Vercel** | Hosting frontend React + Vite |
| **Supabase** | Database PostgreSQL, Auth, RPC & Edge Functions |
| **Render / Docker** | Hosting opsional container `backend/Dockerfile` |

---

## 📁 Struktur Folder

```
absensiDig_v.0/
│
├── public/
│   └── logo-binekas.png            # Logo & favicon Sekolah Binekas
│
├── src/
│   ├── assets/
│   │   └── logo-binekas.png        # Aset logo internal
│   ├── components/
│   │   ├── AddStudentModal.jsx     # Modal tambah siswa satuan
│   │   ├── AppLayout.jsx           # Sidebar, header, pemilih TA & tema
│   │   ├── BinekasLogo.jsx         # Komponen identitas logo & tagline
│   │   ├── ClassSearchFilterBar.jsx# Filter fase, kelas & pencarian siswa
│   │   ├── DinasMonthlySummaryPanel.jsx # Panel rekap historis Dinas 2024–2027
│   │   ├── MobileBottomNav.jsx     # Navigasi bawah responsif ponsel
│   │   ├── ToastStack.jsx          # Notifikasi toast & undo/aksi
│   │   └── UksHealthPanel.jsx      # Panel kesehatan UKS, tindak lanjut & WA
│   ├── constants/
│   │   ├── nationalHolidays.js     # Referensi hari libur nasional & penggabungan
│   │   └── schoolConfig.js         # Konfigurasi RBAC, status, & fase kurikulum
│   ├── context/
│   │   ├── AuthContext.jsx         # Sesi Supabase Auth, profil, & kelas/anak
│   │   ├── SchoolContext.jsx       # State master data, absensi & toast
│   │   └── ThemeContext.jsx        # Mode Terang / Mode Gelap (localStorage)
│   ├── data/
│   │   └── rekapDinasSummaries.json# Data ringkasan historis rekap dinas
│   ├── lib/
│   │   ├── laravelApiClient.js     # Client REST opsional ke backend Laravel
│   │   └── supabaseClient.js       # Inisialisasi client Supabase SDK
│   ├── modules/
│   │   ├── AcademicCalendarModule.jsx # Kalender akademik & hari efektif
│   │   ├── AttendanceInputModule.jsx  # Input kehadiran harian & koreksi
│   │   ├── AuditLogModule.jsx         # Audit log perubahan absensi
│   │   ├── CsvExportModule.jsx        # Export CSV/XLSX, Impor & Kenaikan Kelas
│   │   ├── LoginPage.jsx              # Halaman login 5 kartu peran
│   │   ├── MonthlyRecapModule.jsx     # Rekap bulanan & grafik per kelas
│   │   ├── ParentPortalModule.jsx     # Portal keluarga & riwayat anak
│   │   ├── RaportModule.jsx           # Raport siswa, UKS, terlambat & dinas
│   │   ├── ScheduleSettingsModule.jsx # Pengaturan jam masuk & pulang kelas
│   │   ├── TeacherManagementModule.jsx# Manajemen akun & akses kelas guru
│   │   └── WeeklyReportModule.jsx     # Laporan mingguan & kirim WhatsApp
│   ├── services/                   # Layer abstraksi query Supabase & error translator
│   ├── utils/                      # Helper CSV, formatter WIB/tanggal, WhatsApp
│   ├── App.jsx                     # Router modul berbasis peran
│   ├── index.css                   # Entry point Tailwind CSS v4
│   └── main.jsx                    # Entry point aplikasi React
│
├── supabase/
│   ├── functions/                  # Edge Functions Deno (admin-*-user & WA)
│   ├── migrations/                 # Skema SQL modular 0001 s.d. 0012
│   ├── config.toml                 # Konfigurasi Supabase CLI lokal
│   └── seed.sql                    # Data awal & akun pilot (untuk dev/reset)
│
├── backend/                        # REST API Laravel 13 opsional (DomPDF & Excel)
│   ├── app/
│   ├── routes/api.php
│   ├── composer.json
│   ├── Dockerfile                  # Container PHP 8.3 + Apache untuk Render
│   └── docker-entrypoint.sh
│
├── docs/
│   ├── DATABASE_ARCHITECTURE.md    # ERD & arsitektur database Supabase
│   ├── User_Manual_-_Absensi_Digital_SD_Binekas_REVISI_v2.1.docx
│   └── REKAP_REVISI_USER_MANUAL_v2.txt
│
├── .env.example                    # Templat environment variables frontend
├── index.html                      # Template HTML utama
├── package.json                    # Dependensi & npm scripts
└── vite.config.js                  # Konfigurasi Vite + React + Tailwind
```

---

## 🗄 Skema Database

Database PostgreSQL di **Supabase** dikelola secara modular melalui 12 berkas migrasi di `supabase/migrations/`:

| Urutan | File Migrasi | Ringkasan Cakupan |
| :---: | :--- | :--- |
| `0001` | `0001_enums_and_extensions.sql` | Ekstensi (`uuid-ossp`, `pgcrypto`) & ENUM (`user_role`, `attendance_status`, `uks_followup_status`, dll.) |
| `0002` | `0002_core_tables.sql` | Tabel master: `profiles`, `academic_years`, `classes`, `class_teachers`, `students`, `student_parents`, `academic_calendar` |
| `0003` | `0003_attendance_and_audit.sql` | Tabel `attendances`, `attendance_audit_logs`, `parent_notifications`, index performa, trigger validasi libur & audit |
| `0004` | `0004_rls_policies.sql` | Aktivasi RLS di seluruh tabel + fungsi helper `SECURITY DEFINER` (`get_my_role`, `is_homeroom_teacher`, `is_parent_of`) |
| `0005` | `0005_reporting_views.sql` | 4 Reporting Views (`security_invoker = true`) untuk mingguan, bulanan, keterlambatan ≥ 3x, & UKS |
| `0006` | `0006_rpc_functions.sql` | Fungsi RPC server-side `scan_qr_attendance(p_qr_token, p_mode)` |
| `0007` | `0007_table_grants.sql` | Konfigurasi `GRANT` skema/tabel untuk role `authenticated` & `service_role` |
| `0008`–`0010` | `0008` s.d. `0010_*.sql` | RPC admin konfirmasi akun, hapus user, & pembaruan kredensial admin |
| `0011`–`0012` | `0011` & `0012_*.sql` | Seed hari libur nasional (`calendar_event_type`) & policy RLS WhatsApp UKS orang tua |

### 4 Reporting Views (`security_invoker = true`)
- `v_weekly_attendance_report` — Rekap mingguan per siswa & kelas untuk laporan mingguan orang tua
- `v_monthly_attendance_report` — Agregasi bulanan (`H`, `T`, `S`, `I`, `A`, `P`) & persentase kehadiran untuk Raport & Dinas
- `v_late_threshold_alerts` — Flagging otomatis siswa dengan keterlambatan **≥ 3 kali** pada bulan berjalan
- `v_student_health_summary` — Ringkasan riwayat sakit, keluhan, dan tindak lanjut khusus akses tim UKS

---

## 👥 Peran Pengguna (RBAC & RLS)

Pada database Supabase terdapat **7 peran (`user_role`)**, sedangkan di panel login web ditampilkan **5 peran aktif** (`Orang Tua`, `Wali Kelas / Guru`, `UKS`, `IT / Manajemen`, `Kepala Sekolah`):

| Peran UI (Login) | Kode DB (`user_role`) | Cakupan Akses Utama | Halaman Awal Setelah Login |
| :--- | :--- | :--- | :--- |
| **IT / Manajemen** | `admin_it` | Akses penuh seluruh modul, manajemen akun & guru, jam kelas, kalender, export/impor, audit log | Manajemen Akun |
| **Kepala Sekolah** | `manajemen` | Rekap bulanan seluruh kelas, koreksi catatan yang sudah ada + alasan, laporan mingguan, + Tambah TA | Rekap Bulanan |
| **Wali Kelas / Guru** | `tim_kelas` | Input & koreksi absensi, rekap bulanan, dan laporan mingguan khusus **kelas yang diampu** | Input Absensi |
| **Petugas UKS** | `uks` | Pemantauan siswa `Sakit`, tindak lanjut kesehatan UKS, kirim WA orang tua, lihat kalender akademik | Kesehatan & UKS |
| **Orang Tua / Wali** | `orang_tua` | Portal anak sendiri (ringkasan mingguan, riwayat harian, notifikasi), raport & kalender *(read-only)* | Portal Orang Tua |
| *(Peran DB Khusus)* | `admin_tu` / `keuangan` | Hak akses terdefinisi di RLS/konfigurasi (`admin_tu`: operator master siswa & dinas; `keuangan`: pantau & notif) | — |

### Matriks Menu Aplikasi (5 Peran Login)

| Menu / Fitur | IT / Manajemen | Kepala Sekolah | Wali Kelas / Guru | Petugas UKS | Orang Tua |
| :--- | :---: | :---: | :---: | :---: | :---: |
| Portal Orang Tua | ❌ | ❌ | ❌ | ❌ | ✅ |
| Input Absensi | ✅ *(Semua Kelas)* | ✅ *(Koreksi)* | ✅ *(Kelas Diampu)* | ❌ | ❌ |
| Tambah Siswa Satuan | ✅ | ❌ | ❌ | ❌ | ❌ |
| Rekap Bulanan | ✅ *(+ Panel Dinas)* | ✅ | ✅ *(Kelas Diampu)* | ❌ | ❌ |
| Laporan Mingguan & Riwayat WA | ✅ | ✅ | ✅ *(Kelas Diampu)* | ❌ | ❌ |
| Kesehatan & UKS (+ WA UKS) | ✅ *(di Tab Raport)* | ❌ | ❌ | ✅ | ❌ |
| Raport & Pemantauan | ✅ *(4 Tab)* | ❌ | ❌ | ❌ | ✅ *(Anak Sendiri)* |
| Export CSV / XLSX & Impor | ✅ | ❌ | ❌ | ❌ | ❌ |
| Audit Log & Peran | ✅ | ❌ | ❌ | ❌ | ❌ |
| Manajemen Akun | ✅ | ❌ | ❌ | ❌ | ❌ |
| Jam Masuk & Pulang | ✅ | ❌ | ❌ | ❌ | ❌ |
| Kalender Akademik | ✅ *(Kelola CRUD)* | ✅ *(Read-only)* | ✅ *(Read-only)* | ✅ *(Read-only)* | ✅ *(Read-only)* |
| `+ Tambah TA` di Header | ✅ | ✅ | ❌ | ❌ | ❌ |

---

## 🚀 Instalasi & Setup

### Prasyarat
- **Node.js** versi 20.x atau 22+ & **npm**
- Akun & proyek **Supabase** (Cloud) atau **Supabase CLI + Docker** (Lokal)
- *(Opsional)* **PHP 8.3** & **Composer** apabila ingin menjalankan backend Laravel di `backend/`

### Langkah Instalasi Frontend & Database

```bash
# 1. Clone repositori
git clone https://github.com/risdiansyah29/absensiDig_v.0.git
cd absensiDig_v.0

# 2. Install dependensi frontend
npm install

# 3. Salin templat environment variables
cp .env.example .env
# Edit .env dan isi VITE_SUPABASE_URL serta VITE_SUPABASE_ANON_KEY

# 4. Jalankan development server Vite
npm run dev
```

Buka browser dan akses `http://localhost:5173`.

### Setup Database & Edge Functions (Supabase CLI)

```bash
# Menjalankan Supabase secara lokal (membutuhkan Docker)
supabase start
supabase db reset

# Atau push skema migrasi ke proyek Supabase Cloud
supabase login
supabase link --project-ref <PROJECT_REF>
supabase db push

# Deploy Edge Functions
supabase functions deploy admin-create-user
supabase functions deploy admin-update-user
supabase functions deploy admin-delete-user
supabase functions deploy send-parent-notification
```

> ⚠️ **Catatan:** Jangan menjalankan `supabase/seed.sql` di database produksi agar data riil sekolah tidak tertimpa data uji pilot.

---

## 🔑 Environment Variables

### Frontend (`.env`)
```env
# Ambil dari Supabase Dashboard -> Project Settings -> Data API -> Project URL
VITE_SUPABASE_URL=https://<PROJECT_REF>.supabase.co

# Ambil dari Supabase Dashboard -> Project Settings -> API Keys -> Publishable / Anon Key
VITE_SUPABASE_ANON_KEY=sb_publishable_your-publishable-key

# Integrasi Opsional Backend Laravel (default: supabase)
VITE_API_DRIVER=supabase
VITE_LARAVEL_API_URL=
```

> ⚠️ **PENTING:** Jangan pernah menaruh `SUPABASE_SERVICE_ROLE_KEY` atau `sb_secret_...` di variabel `VITE_*` frontend. File `.env` sudah dikecualikan di `.gitignore`.

### Edge Functions Secrets (Supabase)
```bash
# Opsional: apabila tidak diisi, send-parent-notification berjalan dalam mode dry-run (status 'sent')
supabase secrets set WA_GATEWAY_URL=https://gateway-anda.example/send
supabase secrets set WA_GATEWAY_TOKEN=token-rahasia-gateway
```

### Backend Laravel Opsional (`backend/.env`)
Menggunakan koneksi pooler Supabase (`DB_CONNECTION=pgsql`, port `6543` / `5432`, `DB_SSLMODE=require`), `SUPABASE_URL`, `SUPABASE_JWT_SECRET`, `SUPABASE_SERVICE_ROLE_KEY`, dan `FRONTEND_URL`.

---

## ☁️ Deployment ke Vercel & Render

### 1. Deploy Frontend ke Vercel
1. Hubungkan repositori GitHub ke [vercel.com/new](https://vercel.com/new).
2. Konfigurasi Build & Output:
   - **Framework Preset:** `Vite`
   - **Root Directory:** `./`
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
3. Tambahkan Environment Variables (`VITE_SUPABASE_URL` dan `VITE_SUPABASE_ANON_KEY`) pada **Project Settings → Environment Variables**.
4. Klik **Deploy**.

### 2. Deploy Backend Laravel Opsional ke Render
Apabila mengaktifkan unduh PDF server-side Laravel:
1. Buat **Web Service** baru di Render dengan runtime **Docker**.
2. Arahkan **Dockerfile Path** ke `backend/Dockerfile` dan **Docker Build Context Directory** ke `backend`.
3. Isi environment variables dari `backend/.env.example` (termasuk `APP_KEY`, `DB_*`, `SUPABASE_*`, dan `FRONTEND_URL`).
4. Isi `VITE_LARAVEL_API_URL` di Vercel dengan URL layanan Render tersebut (`/api/v1`).

---

## 📡 Dokumentasi API, Edge Functions & RPC

### 1. Supabase Edge Functions (`/functions/v1/...`)
| Function | Akses Peran | Deskripsi |
| :--- | :--- | :--- |
| `admin-create-user` | `admin_it` | Membuat akun user baru via `auth.admin.createUser`, sinkron ke `profiles`, `class_teachers`, & `student_parents` |
| `admin-update-user` | `admin_it` | Memperbarui data profil, peran, status aktif, relasi kelas/anak, serta reset kata sandi |
| `admin-delete-user` | `admin_it` | Menghapus akun pengguna secara aman (dilindungi agar tidak menghapus akun aktif sendiri) |
| `send-parent-notification` | `tim_kelas`, `uks`, `admin_it`, `manajemen`, `admin_tu`, `keuangan` | Mengirim notifikasi WhatsApp ke orang tua (atau *dry-run*) dan mencatat log ke `parent_notifications` |

### 2. PostgreSQL RPC (`supabase.rpc(...)`)
| RPC Function | Parameter | Deskripsi |
| :--- | :--- | :--- |
| `scan_qr_attendance` | `(p_qr_token, p_mode)` | Pencatatan absensi check-in/check-out berbasis token QR unik siswa |
| `admin_confirm_and_sync_user` | `(p_user_id, ...)` | Konfirmasi email & sinkronisasi profil admin dari database |

### 3. Backend REST API Laravel Opsional (`/api/v1/...`)
| Method | Endpoint | Deskripsi |
| :--- | :--- | :--- |
| `GET` | `/health` | Cek status kesehatan server & database Laravel |
| `GET` | `/me` | Ambil profil pengguna terautentikasi |
| `GET` | `/attendances` | Ambil daftar absensi (mengikuti JWT Supabase) |
| `PUT` / `POST` | `/attendances/single` & `/attendances/bulk` | Simpan atau perbarui absensi satuan/massal |
| `POST` | `/attendances/scan-qr` | Input absensi via token QR (`admin_it`, `admin_tu`, `tim_kelas`) |
| `GET` | `/reports/monthly`, `/weekly`, `/late-alerts`, `/health-summary` | Endpoint laporan teragregasi |
| `PATCH` | `/uks/followup/{attendanceId}` | Pembaruan catatan keluhan & tindak lanjut UKS |
| `GET` | `/reports/raport/{studentId}/pdf` | Generate & unduh Raport Kehadiran format PDF (DomPDF) |
| `GET` / `POST` | `/notifications` & `/notifications/send` | Riwayat & pengiriman antrean notifikasi orang tua |
| `GET` / `POST` / `PATCH` | `/admin/users` | Manajemen akun pengguna khusus `admin_it` |

---

## ⚖️ Aturan Bisnis & Integritas Kehadiran

### 1. Kode Status & Ketentuan Penguncian Otomatis
| Tombol | Status DB | Arti & Ketentuan Sistem |
| :--- | :--- | :--- |
| **H Hadir** | `hadir` | Siswa datang tepat waktu. **Terkunci otomatis** pada hari ini bila waktu WIB sudah melewati Jam Masuk kelas. |
| **T Telat** | `terlambat` | Siswa datang setelah Jam Masuk. `Menit Terlambat` dihitung otomatis dari selisih jam datang vs Jam Masuk kelas. |
| **S Sakit** | `sakit` | Tidak masuk karena sakit. Menyediakan kolom `Catatan Kesehatan (UKS)` agar otomatis muncul di dashboard Petugas UKS. |
| **I Izin** | `izin` | Tidak masuk dengan pemberitahuan resmi; detail ditulis pada `Keterangan Kehadiran`. |
| **A Alpa** | `alpa` | Tidak masuk tanpa keterangan. **Terkunci otomatis** (bersama `Tandai Semua Hadir`) pada hari libur Kalender Akademik. |
| **P Pulang** | `pulang_awal` | Siswa pulang sebelum waktu Jam Pulang kelas; jam pulang terisi otomatis & dapat disesuaikan. |

### 2. Pengamanan Integritas di Database
- **Anti-Duplikasi Harian:** Constraint `UNIQUE (student_id, attendance_date)` memastikan maksimal 1 record per siswa per tanggal.
- **Audit Log Otomatis & Immutable:** Trigger `log_attendance_changes()` otomatis merekam status lama, status baru, pelaku, timestamp, dan `correction_reason` ke `attendance_audit_logs`.
- **Column-Level Guard UKS:** Trigger database mencegah peran `uks` mengubah kolom administratif (`status`, jam masuk/pulang, dll.), hanya memperbolehkan pembaruan kolom kesehatan & tindak lanjut UKS pada record `sakit`.

---

## 📦 Pengelolaan Data, Impor & Ekspor

| Fitur | Format | Keterangan |
| :--- | :--- | :--- |
| **Export Presensi** | `.xlsx` & `.csv` | Mendukung pemisah `,` (Standar) maupun `;` (Excel ID) dengan encoding **UTF-8 BOM** untuk cakupan Input Absen, Rekap Bulanan, & Laporan Mingguan. |
| **Export Rekap Dinas** | `.xlsx` | Menghasilkan laporan resmi dalam templat 4 blok Semester I & II per Tahun Ajaran. |
| **Impor Absensi Harian** | `.xlsx` & `.csv` | Memasukkan catatan absensi massal berdasarkan `NIS` dengan validasi pra-simpan dan fitur `Muat Contoh`. |
| **Impor Master Siswa** | `.xlsx` & `.csv` | Tambah atau perbarui data siswa secara massal (upsert berdasarkan `NIS`) atau pilih target kelas tujuan. |
| **Kenaikan Kelas Siswa** | Massal (Modal UI) | Memindahkan seluruh siswa dari `Kelas Asal` ke `Kelas Tujuan` secara otomatis di akhir tahun ajaran. |

---

## 📜 Scripts

```bash
npm run dev       # Menjalankan Vite development server (http://localhost:5173)
npm run build     # Build aplikasi untuk production (output ke folder /dist)
npm run preview   # Menjalankan preview hasil build production secara lokal
```

---

## 🤝 Kontributor

<table>
  <tr>
    <td align="center">
      <strong>Tim Penyusun & Pengembang SiHadir</strong><br/>
      <em>Telkom University — SD Binekas Bandung</em>
    </td>
  </tr>
</table>

### Tim Penyusun (Sesuai Buku Panduan Pengguna SiHadir v2.1)
- Dr. Surya Michrandi Nasution, S.T., M.T.
- Dr. Reza Rendian Septiawan, S.Si., M.Si., M.Sc.
- Angel Metanosa Afinda, S.Kom., M.Kom.
- Muhammad Faris Ruriawan, S.T., M.T.
- Fathan Qalby
- Risdiansyah
- Falisha

### Mitra & Pendukung
- 🏫 **SD Binekas Bandung**
- 🎓 **Telkom University**

---

## 📄 Lisensi

Proyek ini dikembangkan untuk mendukung operasional digitalisasi kehadiran siswa di **SD Binekas Bandung** bekerja sama dengan **Telkom University**. Seluruh hak cipta dan ketentuan penggunaan mengikuti kebijakan pengembang dan pihak sekolah.

---

<p align="center">
  <strong>© 2026 SiHadir — Absensi Digital Sekolah Binekas.</strong>
</p>

<p align="center">
  Dibuat dengan ❤️ oleh Telkom University untuk SD Binekas Bandung
</p>
