<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <title>Rapor Kehadiran Siswa — Sekolah Binekas</title>
    <style>
        * { box-sizing: border-box; }
        body {
            font-family: DejaVu Sans, sans-serif;
            color: #1E293B;
            font-size: 11px;
            line-height: 1.5;
            margin: 0;
            padding: 20px 26px;
        }
        .header {
            width: 100%;
            border-bottom: 3px solid #0099A8;
            padding-bottom: 12px;
            margin-bottom: 16px;
        }
        .header-table { width: 100%; border-collapse: collapse; }
        .brand-title { font-size: 15px; font-weight: bold; color: #0099A8; margin: 0; }
        .brand-sub { font-size: 10px; color: #64748B; margin: 2px 0 0 0; }
        .doc-title { text-align: right; }
        .doc-title h1 { font-size: 14px; margin: 0; color: #1E293B; }
        .doc-title p { font-size: 10px; color: #475569; margin: 3px 0 0 0; }
        .identity-box {
            background: #F8FAFC;
            border: 1px solid #CBD5E1;
            border-radius: 8px;
            padding: 10px 14px;
            margin-bottom: 16px;
        }
        .identity-table { width: 100%; border-collapse: collapse; }
        .identity-table td { padding: 3px 6px; vertical-align: top; }
        .label { color: #64748B; width: 18%; }
        .val { font-weight: bold; color: #0F172A; width: 32%; }
        .summary-table { width: 100%; border-collapse: separate; border-spacing: 6px; margin-bottom: 16px; }
        .stat-card {
            border: 1px solid #E2E8F0;
            border-radius: 8px;
            padding: 8px 6px;
            text-align: center;
            background: #FFFFFF;
        }
        .stat-num { font-size: 16px; font-weight: bold; display: block; }
        .stat-label { font-size: 9px; color: #475569; text-transform: uppercase; }
        .teal { color: #0099A8; }
        .lime { color: #529412; }
        .orange { color: #D95D14; }
        .blue { color: #0284C7; }
        .red { color: #DC2626; }
        .section-title {
            font-size: 12px;
            font-weight: bold;
            color: #006F7A;
            margin: 12px 0 6px 0;
            border-left: 3px solid #0099A8;
            padding-left: 8px;
        }
        .records-table {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 16px;
        }
        .records-table th {
            background: #F1F5F9;
            color: #334155;
            font-size: 10px;
            text-align: left;
            padding: 7px 8px;
            border: 1px solid #CBD5E1;
        }
        .records-table td {
            padding: 6px 8px;
            border: 1px solid #E2E8F0;
            font-size: 10px;
        }
        .footer-table { width: 100%; margin-top: 22px; border-collapse: collapse; }
        .footer-table td { width: 50%; text-align: center; vertical-align: top; padding-top: 8px; }
        .sign-space { height: 52px; }
        .muted-footer {
            margin-top: 18px;
            font-size: 9px;
            color: #64748B;
            text-align: right;
        }
    </style>
</head>
<body>
    <div class="header">
        <table class="header-table">
            <tr>
                <td style="width: 55%; vertical-align: middle;">
                    @if($logoBase64)
                        <img src="{{ $logoBase64 }}" alt="Sekolah Binekas" style="height: 46px; width: auto; margin-bottom: 4px;">
                    @else
                        <p class="brand-title">Sekolah Binekas</p>
                    @endif
                    <p class="brand-sub">Your Family Learning Partner</p>
                </td>
                <td class="doc-title" style="width: 45%; vertical-align: middle;">
                    <h1>LAPORAN KEHADIRAN SISWA</h1>
                    <p>
                        Tahun Ajaran {{ $academicYear?->name ?? '2026/2027' }}
                        • Semester {{ $academicYear?->semester ?? 1 }}
                    </p>
                    <p>Periode: {{ $yearMonth }}</p>
                </td>
            </tr>
        </table>
    </div>

    <div class="identity-box">
        <table class="identity-table">
            <tr>
                <td class="label">Nama Siswa</td>
                <td class="val">{{ $student->full_name }}</td>
                <td class="label">Kelas</td>
                <td class="val">{{ $student->schoolClass?->name ?? '-' }}</td>
            </tr>
            <tr>
                <td class="label">NIS / NISN</td>
                <td class="val">{{ $student->nis }} {{ $student->nisn ? '/ '.$student->nisn : '' }}</td>
                <td class="label">Persentase Hadir</td>
                <td class="val teal">{{ $attendanceRate }}%</td>
            </tr>
        </table>
    </div>

    <table class="summary-table">
        <tr>
            <td class="stat-card" style="width: 16.6%;">
                <span class="stat-num lime">{{ $summary['hadir'] }}</span>
                <span class="stat-label">Hadir</span>
            </td>
            <td class="stat-card" style="width: 16.6%;">
                <span class="stat-num orange">{{ $summary['terlambat'] }}</span>
                <span class="stat-label">Terlambat</span>
            </td>
            <td class="stat-card" style="width: 16.6%;">
                <span class="stat-num blue">{{ $summary['sakit'] }}</span>
                <span class="stat-label">Sakit</span>
            </td>
            <td class="stat-card" style="width: 16.6%;">
                <span class="stat-num teal">{{ $summary['izin'] }}</span>
                <span class="stat-label">Izin</span>
            </td>
            <td class="stat-card" style="width: 16.6%;">
                <span class="stat-num red">{{ $summary['alpa'] }}</span>
                <span class="stat-label">Alpa</span>
            </td>
            <td class="stat-card" style="width: 16.6%;">
                <span class="stat-num orange">{{ $summary['pulang_awal'] }}</span>
                <span class="stat-label">Pulang Awal</span>
            </td>
        </tr>
    </table>

    <p class="section-title">Catatan Kesehatan &amp; Tindak Lanjut UKS</p>
    <div class="identity-box" style="background: #FFFFFF;">
        {{ $student->medical_notes ? 'Riwayat Medis: '.$student->medical_notes : 'Tidak ada riwayat medis khusus yang tercatat.' }}
    </div>

    <p class="section-title">Rincian Kehadiran Periode {{ $yearMonth }}</p>
    <table class="records-table">
        <thead>
            <tr>
                <th style="width: 16%;">Tanggal</th>
                <th style="width: 18%;">Status</th>
                <th style="width: 16%;">Terlambat</th>
                <th style="width: 24%;">Catatan Guru</th>
                <th style="width: 26%;">Catatan UKS</th>
            </tr>
        </thead>
        <tbody>
            @forelse($records as $row)
                <tr>
                    <td>{{ $row->attendance_date?->format('d/m/Y') }}</td>
                    <td>{{ $row->status?->label() ?? '-' }}</td>
                    <td>{{ $row->late_minutes > 0 ? $row->late_minutes.' menit' : '-' }}</td>
                    <td>{{ $row->notes ?: '-' }}</td>
                    <td>{{ $row->uks_followup_notes ?: ($row->health_notes ?: '-') }}</td>
                </tr>
            @empty
                <tr>
                    <td colspan="5" style="text-align: center; color: #64748B;">
                        Belum ada catatan kehadiran pada periode {{ $yearMonth }}.
                    </td>
                </tr>
            @endforelse
        </tbody>
    </table>

    <table class="footer-table">
        <tr>
            <td>
                Mengetahui,<br>Orang Tua / Wali Siswa
                <div class="sign-space"></div>
                <strong>( ........................................ )</strong>
            </td>
            <td>
                Bandung, {{ now('Asia/Jakarta')->format('d F Y') }}<br>Wali Kelas
                <div class="sign-space"></div>
                <strong>{{ $homeroomTeacher?->full_name ?? 'Wali Kelas Sekolah Binekas' }}</strong>
            </td>
        </tr>
    </table>

    <p class="muted-footer">Dicetak melalui Sistem Kehadiran Sekolah Binekas • {{ $generatedAt }}</p>
</body>
</html>
