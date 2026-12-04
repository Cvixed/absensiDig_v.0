<?php

namespace Database\Seeders;

use App\Models\MonthlyAttendanceSummary;
use App\Models\SchoolClass;
use Illuminate\Database\Seeder;
use PhpOffice\PhpSpreadsheet\Cell\Coordinate;
use PhpOffice\PhpSpreadsheet\IOFactory;

class RekapDinasSeeder extends Seeder
{
    private const SHEET_TO_ACADEMIC_YEAR = [
        '2024-2025' => '2024-2025',
        '2025-2026' => '2025-2026',
        '2026-2027' => '2026-2027',
    ];

    private const MONTH_MAP = [
        'JANUARI' => [1, 'Januari'],
        'FEBRUARI' => [2, 'Februari'],
        'MARET' => [3, 'Maret'],
        'APRIL' => [4, 'April'],
        'MEI' => [5, 'Mei'],
        'JUNI' => [6, 'Juni'],
        'JULI' => [7, 'Juli'],
        'AGUSTUS' => [8, 'Agustus'],
        'SEPTEMBER' => [9, 'September'],
        'OKTOBER' => [10, 'Oktober'],
        'NOVEMBER' => [11, 'November'],
        'DESEMBER' => [12, 'Desember'],
    ];

    public function run(): void
    {
        $filePath = database_path('seeders/data/REKAP KEHADIRAN SISWA TA 20262027 DINAS.xlsx');
        if (! file_exists($filePath)) {
            $this->command?->error("File Excel tidak ditemukan: {$filePath}");
            return;
        }

        $spreadsheet = IOFactory::load($filePath);
        $classesByUpper = SchoolClass::query()
            ->pluck('id', 'name')
            ->mapWithKeys(fn ($id, $name) => [strtoupper(preg_replace('/\s+/', ' ', trim($name))) => (string) $id])
            ->all();

        $totalImported = 0;

        foreach (self::SHEET_TO_ACADEMIC_YEAR as $sheetName => $academicYear) {
            $sheet = $spreadsheet->getSheetByName($sheetName);
            if ($sheet === null) {
                $this->command?->warn("Sheet '{$sheetName}' tidak ditemukan, dilewati.");
                continue;
            }

            $highestRow = $sheet->getHighestRow();
            $highestColIndex = Coordinate::columnIndexFromString($sheet->getHighestColumn());
            $currentMonths = [];

            for ($row = 1; $row <= $highestRow; $row++) {
                $colA = strtoupper(preg_replace('/\s+/', ' ', trim((string) $sheet->getCell("A{$row}")->getValue())));
                $colBHeader = strtoupper(preg_replace('/\s+/', ' ', trim((string) $sheet->getCell("B{$row}")->getValue())));

                // Deteksi baris header tiap blok secara dinamis
                if ($colA === 'KELAS' && str_contains($colBHeader, 'JUMLAH ANAK')) {
                    $currentMonths = [];
                    for ($c = 3; $c <= $highestColIndex; $c += 4) {
                        $colLetter = Coordinate::stringFromColumnIndex($c);
                        $headerText = strtoupper(preg_replace('/\s+/', ' ', trim((string) $sheet->getCell("{$colLetter}{$row}")->getValue())));
                        if (preg_match('/BULAN\s+([A-Z]+)\s+(\d{4})/', $headerText, $matches) === 1) {
                            $monthKey = $matches[1];
                            $year = (int) $matches[2];
                            if (isset(self::MONTH_MAP[$monthKey])) {
                                [$monthNum, $monthLabel] = self::MONTH_MAP[$monthKey];
                                $currentMonths[] = [
                                    'month_number' => $monthNum,
                                    'month_name' => $monthLabel,
                                    'semester' => $monthNum >= 7 ? 1 : 2,
                                    'year' => $year,
                                    's_col' => Coordinate::stringFromColumnIndex($c),
                                    'i_col' => Coordinate::stringFromColumnIndex($c + 1),
                                    'a_col' => Coordinate::stringFromColumnIndex($c + 2),
                                    'pct_col' => Coordinate::stringFromColumnIndex($c + 3),
                                ];
                            }
                        }
                    }
                    continue;
                }

                // Abaikan baris judul, total bawah, dan sub-header
                if (
                    $colA === '' ||
                    empty($currentMonths) ||
                    str_starts_with($colA, 'JUMLAH') ||
                    str_starts_with($colA, 'REKAP') ||
                    str_starts_with($colA, 'SEMESTER') ||
                    str_starts_with($colA, 'SEMSETER') ||
                    str_starts_with($colA, 'TOTAL')
                ) {
                    continue;
                }

                $rawStudentCount = $sheet->getCell("B{$row}")->getCalculatedValue();
                $studentCount = is_numeric($rawStudentCount) ? (int) $rawStudentCount : 0;

                // Abaikan kelas dengan JUMLAH ANAK PERKELAS = 0 atau kosong
                if ($studentCount <= 0) {
                    continue;
                }

                $formattedClassName = ucwords(strtolower($colA));
                $classId = $classesByUpper[$colA] ?? null;

                foreach ($currentMonths as $monthMeta) {
                    $rawS = $sheet->getCell("{$monthMeta['s_col']}{$row}")->getValue();
                    $rawI = $sheet->getCell("{$monthMeta['i_col']}{$row}")->getValue();
                    $rawA = $sheet->getCell("{$monthMeta['a_col']}{$row}")->getValue();

                    $sEmpty = $rawS === null || trim((string) $rawS) === '';
                    $iEmpty = $rawI === null || trim((string) $rawI) === '';
                    $aEmpty = $rawA === null || trim((string) $rawA) === '';

                    // Abaikan bulan yang datanya masih kosong
                    if ($sEmpty && $iEmpty && $aEmpty) {
                        continue;
                    }

                    $totalSakit = $sEmpty ? 0 : max(0, (int) $sheet->getCell("{$monthMeta['s_col']}{$row}")->getCalculatedValue());
                    $totalIzin = $iEmpty ? 0 : max(0, (int) $sheet->getCell("{$monthMeta['i_col']}{$row}")->getCalculatedValue());
                    $totalAlpa = $aEmpty ? 0 : max(0, (int) $sheet->getCell("{$monthMeta['a_col']}{$row}")->getCalculatedValue());

                    $rawPct = $sheet->getCell("{$monthMeta['pct_col']}{$row}")->getCalculatedValue();
                    if (is_numeric($rawPct) && ! is_nan((float) $rawPct)) {
                        $pct = round(max(0, min(100, (float) $rawPct)), 2);
                    } else {
                        $denominator = max(1, $studentCount * 22);
                        $pct = round(max(0, min(100, (1 - (($totalSakit + $totalIzin + $totalAlpa) / $denominator)) * 100)), 2);
                    }

                    MonthlyAttendanceSummary::updateOrCreate(
                        [
                            'academic_year' => $academicYear,
                            'semester' => $monthMeta['semester'],
                            'month_number' => $monthMeta['month_number'],
                            'class_name' => $formattedClassName,
                        ],
                        [
                            'month_name' => $monthMeta['month_name'],
                            'year' => $monthMeta['year'],
                            'class_id' => $classId,
                            'student_count' => $studentCount,
                            'total_sakit' => $totalSakit,
                            'total_izin' => $totalIzin,
                            'total_alpa' => $totalAlpa,
                            'attendance_percentage' => $pct,
                        ]
                    );
                    $totalImported++;
                }
            }
        }

        $this->command?->info("RekapDinasSeeder selesai: {$totalImported} baris rekap bulanan disimpan/diperbarui.");
    }
}
