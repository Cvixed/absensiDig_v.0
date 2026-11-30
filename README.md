# SiHadir SD Bhinekas — Sistem Digitalisasi Absensi Sekolah (Frontend Skeleton)

> [!IMPORTANT]
> **Status Pengembangan: Rangka Frontend (Frontend Only)**  
> Repositori ini baru berisi **rangka frontend** berbasis React + Vite + Tailwind CSS yang disusun berdasarkan **Flowchart Digitalisasi Absensi Sekolah** (PIC: Pak Restu | Dukungan sistem: Telkom University).  
> **Backend (Laravel + Inertia.js / API & Database) akan menyusul (TBA).** Seluruh data siswa dan presensi pada tahap ini masih menggunakan *mock state* di sisi klien (`src/data/mockAttendance.js`).

---

## Ringkasan Alur Flowchart yang Diimplementasikan

Rangka antarmuka ini memetakan langsung 6 tahapan utama dari **Flowchart Digitalisasi Absensi Sekolah**:

| Tahap | Modul Frontend | Deskripsi |
| :--- | :--- | :--- |
| **1. Absensi Awal** & **2. Input Aplikasi** | `AttendanceInputModule` | Pencatatan kehadiran siswa per **Level / Fase** (Fase A: 1A–2A, Fase B: 3A–4A, Fase C: 5A–6A), tombol status 1-klik (`Hadir`, `Terlambat`, `Sakit`, `Izin`, `Alfa`), input kontekstual menit keterlambatan & catatan UKS, serta **Import/Export CSV**. |
| **3. Rekap Bulanan** | `MonthlyRecapModule` | Agregasi rekapitulasi kehadiran bulanan otomatis per siswa & kelas, 4 kartu KPI, grafik batang perbandingan kelas, dan **Export CSV Rekap Bulanan**. |
| **4A. Weekly Report** | `WeeklyReportModule` | Laporan mingguan berkala (Minggu 1–4) untuk pemantauan kehadiran & pratinjau pesan WhatsApp untuk orang tua/wali murid. |
| **4B. Rapor / Report** & **5. Komponen Laporan** | `RestrictedRaporModule` | Mencakup 3 komponen informasi akses terbatas: **Kualitas Kesehatan (UKS)**, **Keterlambatan**, dan **Laporan Dinas**. |
| **6. Pengaturan Hak Akses (RBAC)** | `RbacAndLaravelModule` | Matriks Role-Based Access Control (RBAC), visualisasi alur interaktif, dan pemetaan kontrak route untuk integrasi backend Laravel (TBA). |

---

## Autentikasi & Hak Akses Terbatas (RBAC)

Aplikasi diawali dengan **halaman login berbasis peran (`LoginView`)** yang mendukung masuk menggunakan **Email Sekolah** atau **NIP**, lengkap dengan validasi kata sandi dan tombol **Masuk Demo Cepat (1 Klik untuk Presentasi)**.

### Daftar Akun Demo per Peran

| Peran | Email Sekolah | NIP | Kata Sandi | Hak Akses Utama |
| :--- | :--- | :--- | :--- | :--- |
| **Guru / Wali Kelas** | `siti.aminah@sdbhinekas.sch.id` | `198804122015032001` | `guru123` | Input Absensi, Rekap Bulanan, Weekly Report (*3 Komponen Rapor Terkunci 403*) |
| **UKS** | `uks.rina@sdbhinekas.sch.id` | `199207182019032004` | `uks123` | Akses Rapor Terbatas (Fokus & Tindak Lanjut *Kualitas Kesehatan*) |
| **Manajemen Sekolah** | `kepsek.hendra@sdbhinekas.sch.id` | `197103051998021002` | `manajemen123` | Akses Penuh + CSV + 3 Komponen Rapor Terbatas |
| **Admin Sekolah** | `restu.admin@sdbhinekas.sch.id` | `198511202010011003` | `admin123` | Akses Penuh Operasional + Import/Export CSV + 3 Komponen Rapor Terbatas |
| **IT** | `it.support@sdbhinekas.sch.id` | `202400010005` | `it123` | Akses Penuh + Audit Matriks RBAC & Kontrak Route Laravel |

Sesuai kebijakan keamanan data pada flowchart, **3 komponen Rapor/Report** (*Kualitas Kesehatan*, *Keterlambatan*, dan *Laporan Dinas*) hanya dapat diakses oleh **UKS**, **Manajemen Sekolah**, **Admin Sekolah**, dan **IT**. Pengguna di luar kelompok tersebut (contoh: **Guru / Wali Kelas**) akan diblokir dengan tampilan **HTTP 403 • Akses Terbatas**.

---

## Struktur Direktori

```text
├── index.html
├── package.json
├── vite.config.js
└── src/
    ├── App.jsx                          # Shell utama, auth guard, state terpusat, sidebar & navigasi mobile
    ├── index.css                        # Entry Tailwind CSS v4
    ├── main.jsx                         # Entry point React
    ├── components/
    │   ├── RestrictedAccessView.jsx     # Tampilan HTTP 403 untuk akses terbatas RBAC
    │   └── ToastStack.jsx               # Notifikasi toast global
    ├── constants/
    │   ├── authAccounts.js              # Akun simulasi login per peran (sementara sebelum backend)
    │   ├── laravelContract.js           # Pemetaan kontrak endpoint Laravel + matriks RBAC (TBA)
    │   └── schoolConfig.js              # Konfigurasi Role, Fase A/B/C, Kelas, & gaya status
    ├── data/
    │   └── mockAttendance.js            # Data simulasi awal siswa & presensi (sementara sebelum backend)
    ├── modules/
    │   ├── LoginView.jsx                # Halaman login awal berbasis peran (Email/NIP + Kata Sandi)
    │   ├── AttendanceInputModule.jsx    # Tahap 1 & 2: Input absensi harian & CSV Import/Export
    │   ├── MonthlyRecapModule.jsx       # Tahap 3: Rekap bulanan & grafik kelas
    │   ├── WeeklyReportModule.jsx       # Tahap 4A: Laporan mingguan orang tua
    │   ├── RestrictedRaporModule.jsx    # Tahap 4B & 5: Kesehatan, Keterlambatan, Laporan Dinas
    │   └── RbacAndLaravelModule.jsx     # Tahap 6: Alur flowchart, matriks RBAC & kontrak Laravel
    └── utils/
        ├── authSession.js               # Validasi kredensial & manajemen sesi localStorage
        ├── csv.js                       # Utilitas Export CSV (UTF-8 BOM) & Parser Import CSV
        └── formatters.js                # Format tanggal Indonesia, WIB, inisial, & clipboard
```

---

## Tech Stack

- **React 19** + **Vite**
- **Tailwind CSS v4** (`@tailwindcss/vite`)
- **Lucide React** (ikon antarmuka)

---

## Cara Menjalankan di Lokal

1. **Clone repositori ini**
   ```bash
   git clone <url-repo-github-anda>
   cd absensiDig_v.0
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Jalankan server development**
   ```bash
   npm run dev
   ```

4. **Build untuk produksi**
   ```bash
   npm run build
   ```

---

## Roadmap Selanjutnya (Backend — TBA)

- [ ] Inisialisasi backend **Laravel + Inertia.js** (atau REST API) dan skema database (`students`, `attendances`, `health_follow_ups`, `users` & `roles`).
- [ ] Implementasi autentikasi dan middleware RBAC server-side (`role:uks,manajemen,admin,it`).
- [ ] Menghubungkan seluruh modul frontend dari `mockAttendance.js` ke endpoint backend Laravel.
- [ ] Validasi dan impor/ekspor CSV di sisi server.
