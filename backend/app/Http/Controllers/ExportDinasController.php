<?php

namespace App\Http\Controllers;

use App\Models\Attendance;
use App\Models\SchoolClass;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use PhpOffice\PhpSpreadsheet\IOFactory;
use PhpOffice\PhpSpreadsheet\Worksheet\Worksheet;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ExportDinasController extends Controller
{
    private const BLOCKS = [
        [
            'startRow' => 7,
            'endRow' => 24,
            'totalRow' => 25,
            'titleCell' => 'G1',
            'months' => [
                ['month' => 7, 'yearOffset' => 0, 'label' => 'BULAN JULI', 'headerCell' => 'C4', 's' => 'C', 'i' => 'D', 'a' => 'E', 'pct' => 'F'],
                ['month' => 8, 'yearOffset' => 0, 'label' => 'BULAN AGUSTUS', 'headerCell' => 'G4', 's' => 'G', 'i' => 'H', 'a' => 'I', 'pct' => 'J'],
                ['month' => 9, 'yearOffset' => 0, 'label' => 'BULAN SEPTEMBER', 'headerCell' => 'K4', 's' => 'K', 'i' => 'L', 'a' => 'M', 'pct' => 'N'],
                ['month' => 10, 'yearOffset' => 0, 'label' => 'BULAN OKTOBER', 'headerCell' => 'O4', 's' => 'O', 'i' => 'P', 'a' => 'Q', 'pct' => 'R'],
            ],
        ],
        [
            'startRow' => 35,
            'endRow' => 52,
            'totalRow' => 53,
            'titleCell' => 'G29',
            'months' => [
                ['month' => 11, 'yearOffset' => 0, 'label' => 'BULAN NOVEMBER', 'headerCell' => 'C32', 's' => 'C', 'i' => 'D', 'a' => 'E', 'pct' => 'F'],
                ['month' => 12, 'yearOffset' => 0, 'label' => 'BULAN DESEMBER', 'headerCell' => 'G32', 's' => 'G', 'i' => 'H', 'a' => 'I', 'pct' => 'J'],
            ],
        ],
        [
            'startRow' => 63,
            'endRow' => 80,
            'totalRow' => 81,
            'titleCell' => 'G57',
            'months' => [
                ['month' => 1, 'yearOffset' => 1, 'label' => 'BULAN JANUARI', 'headerCell' => 'C60', 's' => 'C', 'i' => 'D', 'a' => 'E', 'pct' => 'F'],
                ['month' => 2, 'yearOffset' => 1, 'label' => 'BULAN FEBRUARI', 'headerCell' => 'G60', 's' => 'G', 'i' => 'H', 'a' => 'I', 'pct' => 'J'],
                ['month' => 3, 'yearOffset' => 1, 'label' => 'BULAN MARET', 'headerCell' => 'K60', 's' => 'K', 'i' => 'L', 'a' => 'M', 'pct' => 'N'],
                ['month' => 4, 'yearOffset' => 1, 'label' => 'BULAN APRIL', 'headerCell' => 'O60', 's' => 'O', 'i' => 'P', 'a' => 'Q', 'pct' => 'R'],
            ],
        ],
        [
            'startRow' => 90,
            'endRow' => 107,
            'totalRow' => 108,
            'titleCell' => 'G84',
            'months' => [
                ['month' => 5, 'yearOffset' => 1, 'label' => 'BULAN MEI', 'headerCell' => 'C87', 's' => 'C', 'i' => 'D', 'a' => 'E', 'pct' => 'F'],
                ['month' => 6, 'yearOffset' => 1, 'label' => 'BULAN JUNI', 'headerCell' => 'G87', 's' => 'G', 'i' => 'H', 'a' => 'I', 'pct' => 'J'],
            ],
        ],
    ];

    public function download(Request $request): StreamedResponse
    {
        $rawYear = (string) $request->query('tahun_ajaran', '2026-2027');
        $tahunAjaran = str_replace('/', '-', trim($rawYear)) ?: '2026-2027';
        [$startYear, $endYear] = $this->parseAcademicYears($tahunAjaran);

        $templatePath = storage_path('app/templates/REKAP KEHADIRAN SISWA TA 20262027 DINAS.xlsx');
        abort_unless(file_exists($templatePath), 404, 'Template Rekap Dinas tidak ditemukan.');

        $spreadsheet = IOFactory::load($templatePath);

        // Pertahankan sheet acuan 2026-2027, hapus sheet tahun-tahun lama di memori
        $baseSheetName = $spreadsheet->sheetNameExists('2026-2027')
            ? '2026-2027'
            : $spreadsheet->getActiveSheet()->getTitle();

        foreach ($spreadsheet->getSheetNames() as $sheetName) {
            if ($sheetName !== $baseSheetName) {
                $index = $spreadsheet->getIndex($spreadsheet->getSheetByName($sheetName));
                $spreadsheet->removeSheetByIndex($index);
            }
        }

        /** @var Worksheet $sheet */
        $sheet = $spreadsheet->getSheetByName($baseSheetName);
        $sheet->setTitle(substr($tahunAjaran, 0, 31));
        $spreadsheet->setActiveSheetIndex(0);

        $classesByName = $this->loadClassesByNormalizedName();
        $monthlyStats = $this->loadMonthlyAttendanceStats($startYear, $endYear);

        foreach (self::BLOCKS as $block) {
            $sheet->setCellValue(
                $block['titleCell'],
                "REKAP KEHADIRAN SISWA SD BINEKAS T.A {$startYear} - {$endYear}"
            );

            foreach ($block['months'] as $monthMeta) {
                $calendarYear = $startYear + $monthMeta['yearOffset'];
                $sheet->setCellValue(
                    $monthMeta['headerCell'],
                    "{$monthMeta['label']} {$calendarYear}"
                );
            }

            for ($row = $block['startRow']; $row <= $block['endRow']; $row++) {
                $rawClassName = trim((string) $sheet->getCell("A{$row}")->getValue());
                if ($rawClassName === '') {
                    continue;
                }

                $normalizedName = $this->normalizeClassName($rawClassName);
                $classInfo = $classesByName[$normalizedName] ?? null;
                $studentCount = $classInfo ? (int) $classInfo['student_count'] : 0;
                $classId = $classInfo ? $classInfo['id'] : null;

                $sheet->setCellValue("B{$row}", $studentCount);

                foreach ($block['months'] as $monthMeta) {
                    $calendarYear = $startYear + $monthMeta['yearOffset'];
                    $monthKey = sprintf('%04d-%02d', $calendarYear, $monthMeta['month']);
                    $stat = ($classId !== null)
                        ? ($monthlyStats[$classId][$monthKey] ?? null)
                        : null;

                    $sCol = $monthMeta['s'];
                    $iCol = $monthMeta['i'];
                    $aCol = $monthMeta['a'];
                    $pctCol = $monthMeta['pct'];

                    if ($classInfo === null || $studentCount === 0 || $stat === null || $stat['total_records'] === 0) {
                        $sheet->setCellValue("{$sCol}{$row}", null);
                        $sheet->setCellValue("{$iCol}{$row}", null);
                        $sheet->setCellValue("{$aCol}{$row}", null);
                        $sheet->setCellValue("{$pctCol}{$row}", null);
                        continue;
                    }

                    $effectiveDays = max(1, (int) ($stat['effective_days'] ?: 22));
                    $sheet->setCellValue("{$sCol}{$row}", (int) $stat['sakit']);
                    $sheet->setCellValue("{$iCol}{$row}", (int) $stat['izin']);
                    $sheet->setCellValue("{$aCol}{$row}", (int) $stat['alpa']);
                    $sheet->setCellValue(
                        "{$pctCol}{$row}",
                        "=IF(B{$row}=0,\"\",ROUND(((B{$row}*{$effectiveDays})-({$sCol}{$row}+{$iCol}{$row}+{$aCol}{$row}))/(B{$row}*{$effectiveDays})*100,2))"
                    );
                    $sheet->getStyle("{$pctCol}{$row}")->getNumberFormat()->setFormatCode('0.00');
                }
            }

            $totalRow = $block['totalRow'];
            $sheet->setCellValue("B{$totalRow}", "=SUM(B{$block['startRow']}:B{$block['endRow']})");
        }

        $safeFileYear = preg_replace('/[^0-9A-Za-z_-]/', '_', $tahunAjaran);
        $filename = "REKAP_KEHADIRAN_SD_BINEKAS_TA_{$safeFileYear}.xlsx";

        return response()->streamDownload(function () use ($spreadsheet): void {
            $writer = IOFactory::createWriter($spreadsheet, 'Xlsx');
            $writer->save('php://output');
        }, $filename, [
            'Content-Type' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            'Cache-Control' => 'max-age=0',
        ]);
    }

    /**
     * @return array{0: int, 1: int}
     */
    private function parseAcademicYears(string $tahunAjaran): array
    {
        if (preg_match('/(\d{4})\D+(\d{4})/', $tahunAjaran, $matches) === 1) {
            return [(int) $matches[1], (int) $matches[2]];
        }

        if (preg_match('/(\d{4})/', $tahunAjaran, $matches) === 1) {
            $start = (int) $matches[1];
            return [$start, $start + 1];
        }

        return [2026, 2027];
    }

    private function normalizeClassName(string $name): string
    {
        return strtoupper(preg_replace('/\s+/', ' ', trim($name)));
    }

    /**
     * @return array<string, array{id: string, student_count: int}>
     */
    private function loadClassesByNormalizedName(): array
    {
        $classes = SchoolClass::query()
            ->withCount(['students as active_students_count' => function ($query): void {
                $query->where('is_active', true);
            }])
            ->get(['id', 'name']);

        $mapped = [];
        foreach ($classes as $class) {
            $mapped[$this->normalizeClassName($class->name)] = [
                'id' => (string) $class->id,
                'student_count' => (int) $class->active_students_count,
            ];
        }

        return $mapped;
    }

    /**
     * @return array<string, array<string, array{sakit: int, izin: int, alpa: int, total_records: int, effective_days: int}>>
     */
    private function loadMonthlyAttendanceStats(int $startYear, int $endYear): array
    {
        $startDate = sprintf('%04d-07-01', $startYear);
        $endDate = sprintf('%04d-06-30', $endYear);

        $rows = Attendance::query()
            ->whereBetween('attendance_date', [$startDate, $endDate])
            ->get(['class_id', 'attendance_date', 'status']);

        $stats = [];
        $datesPerClassMonth = [];

        foreach ($rows as $row) {
            $classId = (string) $row->class_id;
            $dateStr = $row->attendance_date instanceof \DateTimeInterface
                ? $row->attendance_date->format('Y-m-d')
                : substr((string) $row->attendance_date, 0, 10);
            $monthKey = substr($dateStr, 0, 7);

            if (! isset($stats[$classId][$monthKey])) {
                $stats[$classId][$monthKey] = [
                    'sakit' => 0,
                    'izin' => 0,
                    'alpa' => 0,
                    'total_records' => 0,
                    'effective_days' => 22,
                ];
                $datesPerClassMonth[$classId][$monthKey] = [];
            }

            $stats[$classId][$monthKey]['total_records']++;
            $datesPerClassMonth[$classId][$monthKey][$dateStr] = true;

            $statusValue = is_object($row->status) ? $row->status->value : (string) $row->status;
            if ($statusValue === 'sakit') {
                $stats[$classId][$monthKey]['sakit']++;
            } elseif ($statusValue === 'izin') {
                $stats[$classId][$monthKey]['izin']++;
            } elseif ($statusValue === 'alpa') {
                $stats[$classId][$monthKey]['alpa']++;
            }
        }

        foreach ($datesPerClassMonth as $classId => $months) {
            foreach ($months as $monthKey => $dateMap) {
                $distinctDays = count($dateMap);
                $stats[$classId][$monthKey]['effective_days'] = $distinctDays > 0 ? $distinctDays : 22;
            }
        }

        return $stats;
    }
}
