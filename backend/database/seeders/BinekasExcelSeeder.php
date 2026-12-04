<?php

namespace Database\Seeders;

use App\Enums\AcademicPhase;
use App\Models\AcademicYear;
use App\Models\SchoolClass;
use App\Models\Student;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use PhpOffice\PhpSpreadsheet\IOFactory;
use RuntimeException;

class BinekasExcelSeeder extends Seeder
{
    private const OFFICIAL_CLASSES = [
        '1 Gumujeng' => ['grade_level' => 1, 'phase' => AcademicPhase::FaseA, 'end' => '12:00:00'],
        '1 Someah'   => ['grade_level' => 1, 'phase' => AcademicPhase::FaseA, 'end' => '12:00:00'],
        '2 Rancage'  => ['grade_level' => 2, 'phase' => AcademicPhase::FaseA, 'end' => '12:00:00'],
        '2 Gentur'   => ['grade_level' => 2, 'phase' => AcademicPhase::FaseA, 'end' => '12:00:00'],
        '3 Calakan'  => ['grade_level' => 3, 'phase' => AcademicPhase::FaseB, 'end' => '13:00:00'],
        '3 Singer'   => ['grade_level' => 3, 'phase' => AcademicPhase::FaseB, 'end' => '13:00:00'],
        '4 Jatmika'  => ['grade_level' => 4, 'phase' => AcademicPhase::FaseB, 'end' => '13:30:00'],
        '4 Gumanti'  => ['grade_level' => 4, 'phase' => AcademicPhase::FaseB, 'end' => '13:30:00'],
        '4 Marahmay' => ['grade_level' => 4, 'phase' => AcademicPhase::FaseB, 'end' => '13:30:00'],
        '5 Rucita'   => ['grade_level' => 5, 'phase' => AcademicPhase::FaseC, 'end' => '14:00:00'],
        '5 Binangkit'=> ['grade_level' => 5, 'phase' => AcademicPhase::FaseC, 'end' => '14:00:00'],
        '5 Macakal'  => ['grade_level' => 5, 'phase' => AcademicPhase::FaseC, 'end' => '14:00:00'],
        '6 Gumilang' => ['grade_level' => 6, 'phase' => AcademicPhase::FaseC, 'end' => '14:00:00'],
        '6 Sonagar'  => ['grade_level' => 6, 'phase' => AcademicPhase::FaseC, 'end' => '14:00:00'],
        '6 Parigel'  => ['grade_level' => 6, 'phase' => AcademicPhase::FaseC, 'end' => '14:00:00'],
    ];

    public function run(): void
    {
        $path = database_path('seeders/data/DATA SISWA TA 2026-2027 TELKOM.xlsx');
        if (! is_file($path)) {
            throw new RuntimeException("File Excel resmi tidak ditemukan: {$path}");
        }

        $spreadsheet = IOFactory::load($path);

        DB::transaction(function () use ($spreadsheet): void {
            $academicYear = AcademicYear::query()->firstOrCreate(
                ['code' => '2026-2027-S1'],
                [
                    'id' => (string) Str::uuid(),
                    'name' => '2026/2027',
                    'semester' => 1,
                    'start_date' => '2026-07-13',
                    'end_date' => '2026-12-23',
                    'is_active' => true,
                ]
            );

            // Nonaktifkan / bersihkan kelas dummy lama yang bukan 15 kelas resmi
            $officialNames = array_keys(self::OFFICIAL_CLASSES);
            SchoolClass::query()
                ->whereNotIn('name', $officialNames)
                ->update(['is_active' => false]);

            foreach ($spreadsheet->getAllSheets() as $sheet) {
                $rows = $sheet->toArray(null, true, true, false);
                $parsed = $this->parseSheetRows($rows);
                if ($parsed === null) {
                    continue;
                }

                $meta = self::OFFICIAL_CLASSES[$parsed['class_name']] ?? null;
                if ($meta === null) {
                    continue;
                }

                $code = strtoupper(str_replace(' ', '-', $parsed['class_name']));

                $schoolClass = SchoolClass::query()->updateOrCreate(
                    ['name' => $parsed['class_name']],
                    [
                        'academic_year_id' => $academicYear->id,
                        'code' => $code,
                        'grade_level' => $meta['grade_level'],
                        'phase' => $meta['phase']->value,
                        'homeroom_teacher_name' => $parsed['homeroom_teacher_name'],
                        'homeroom_phone' => $parsed['homeroom_phone'],
                        'class_team' => $parsed['class_team'],
                        'school_start_time' => '07:00:00',
                        'school_end_time' => $meta['end'],
                        'is_active' => true,
                    ]
                );

                foreach ($parsed['students'] as $st) {
                    Student::query()->updateOrCreate(
                        ['nis' => $st['nis']],
                        [
                            'nisn' => $st['nisn'],
                            'full_name' => $st['full_name'],
                            'nickname' => $st['nickname'],
                            'gender' => $st['gender'],
                            'class_id' => $schoolClass->id,
                            'notes' => $st['notes'],
                            'medical_notes' => $st['notes'],
                            'is_active' => true,
                            'imported_batch_id' => 'EXCEL-TA-2026-2027',
                        ]
                    );
                }
            }
        });
    }

    /**
     * @param  array<int, array<int, mixed>>  $rows
     * @return array<string, mixed>|null
     */
    private function parseSheetRows(array $rows): ?array
    {
        $className = null;
        $homeroomName = null;
        $homeroomPhone = null;
        $teamLines = [];
        $inTeamSection = false;
        $headerIdx = null;

        foreach ($rows as $idx => $row) {
            $col0 = trim((string) ($row[0] ?? ''));
            if ($col0 === '') {
                continue;
            }

            if (strtoupper($col0) === 'NO') {
                $headerIdx = $idx;
                break;
            }

            if ($className === null && preg_match('/^KELAS\s+(.+)$/i', $col0, $m)) {
                $raw = preg_replace('/\s+/', ' ', trim($m[1]));
                $className = ucwords(strtolower($raw));
                continue;
            }

            if (preg_match('/^Home\s*Rooms?\s*:\s*(.+)$/i', $col0, $m)) {
                $rawHr = trim($m[1]);
                if (preg_match('/^(.+?)\s*\(([^)]+)\)\s*$/', $rawHr, $pm)) {
                    $homeroomName = trim($pm[1]);
                    $homeroomPhone = trim($pm[2]);
                } else {
                    $homeroomName = $rawHr;
                }
                continue;
            }

            if (preg_match('/^Tim\s+Kelas\s*:/i', $col0)) {
                $inTeamSection = true;
                continue;
            }

            if ($inTeamSection) {
                $teamLines[] = preg_replace('/\s+/', ' ', $col0);
            }
        }

        if ($className === null || $headerIdx === null) {
            return null;
        }

        $students = [];
        $count = count($rows);
        for ($i = $headerIdx + 1; $i < $count; $i++) {
            $row = $rows[$i];
            $no = trim((string) ($row[0] ?? ''));
            $fullName = preg_replace('/\s+/', ' ', trim((string) ($row[1] ?? '')));

            if ($no === '' || ! is_numeric($no) || $fullName === '') {
                continue;
            }

            $nickname = preg_replace('/\s+/', ' ', trim((string) ($row[2] ?? '')));
            $genderRaw = strtoupper(trim((string) ($row[3] ?? 'L')));
            $gender = $genderRaw === 'P' ? 'P' : 'L';
            $notes = trim((string) ($row[4] ?? ''));
            $nisn = trim((string) ($row[5] ?? ''));
            $nis = trim((string) ($row[6] ?? ''));

            if ($nis === '') {
                continue;
            }

            $students[] = [
                'nis' => $nis,
                'nisn' => $nisn !== '' ? $nisn : null,
                'full_name' => $fullName,
                'nickname' => $nickname !== '' ? $nickname : null,
                'gender' => $gender,
                'notes' => $notes !== '' ? $notes : null,
            ];
        }

        return [
            'class_name' => $className,
            'homeroom_teacher_name' => $homeroomName,
            'homeroom_phone' => $homeroomPhone,
            'class_team' => $teamLines !== [] ? implode("\n", $teamLines) : null,
            'students' => $students,
        ];
    }
}
