<?php

namespace App\Http\Controllers\Api\V1;

use App\Enums\AttendanceStatus;
use App\Enums\UksFollowupStatus;
use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Models\AcademicYear;
use App\Models\Attendance;
use App\Models\Profile;
use App\Models\Student;
use App\Support\PostgresErrorTranslator;
use App\Support\SupabaseRlsContext;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;

class ReportController extends Controller
{
    public function monthly(Request $request): JsonResponse
    {
        /** @var Profile $user */
        $user = $request->user();
        $classId = $request->query('class_id');
        Gate::forUser($user)->authorize('reports.operational', $classId && $classId !== 'semua' ? (string) $classId : null);

        $yearMonth = $request->query('year_month');
        $phase = $request->query('phase');

        if ($this->isPostgres()) {
            $rows = SupabaseRlsContext::runAsUser($user, function () use ($yearMonth, $phase, $classId) {
                $query = DB::table('v_monthly_attendance_report')
                    ->orderBy('class_name')
                    ->orderBy('student_name');

                if ($yearMonth) {
                    $query->where('year_month', $yearMonth);
                }
                if ($phase && $phase !== 'semua') {
                    $query->where('phase', $phase);
                }
                if ($classId && $classId !== 'semua') {
                    $query->where('class_id', $classId);
                }

                return $query->get();
            });

            return response()->json(['data' => $rows]);
        }

        // Fallback agregasi Eloquent untuk SQLite test suite
        $studentsQuery = Student::query()->with('schoolClass')->where('is_active', true);
        if ($user->role === UserRole::TimKelas) {
            $studentsQuery->whereIn('class_id', $user->assignedClasses()->pluck('classes.id'));
        }
        if ($classId && $classId !== 'semua') {
            $studentsQuery->where('class_id', $classId);
        }
        if ($phase && $phase !== 'semua') {
            $studentsQuery->whereHas('schoolClass', fn ($q) => $q->where('phase', $phase));
        }

        $targetMonth = $yearMonth ?: now('Asia/Jakarta')->format('Y-m');
        $rows = $studentsQuery->get()->map(function (Student $student) use ($targetMonth) {
            $att = Attendance::query()
                ->where('student_id', $student->id)
                ->whereRaw("strftime('%Y-%m', attendance_date) = ?", [$targetMonth])
                ->get();

            return [
                'student_id' => $student->id,
                'nis' => $student->nis,
                'student_name' => $student->full_name,
                'class_id' => $student->class_id,
                'class_name' => $student->schoolClass?->name,
                'phase' => $student->schoolClass?->phase?->value,
                'year_month' => $targetMonth,
                'hadir_count' => $att->where('status', AttendanceStatus::Hadir)->count(),
                'terlambat_count' => $att->where('status', AttendanceStatus::Terlambat)->count(),
                'sakit_count' => $att->where('status', AttendanceStatus::Sakit)->count(),
                'izin_count' => $att->where('status', AttendanceStatus::Izin)->count(),
                'alpa_count' => $att->where('status', AttendanceStatus::Alpa)->count(),
                'pulang_awal_count' => $att->where('status', AttendanceStatus::PulangAwal)->count(),
                'total_recorded' => $att->count(),
                'is_late_threshold_reached' => $att->where('status', AttendanceStatus::Terlambat)->count() >= 3,
            ];
        })->values();

        return response()->json(['data' => $rows]);
    }

    public function weekly(Request $request): JsonResponse
    {
        /** @var Profile $user */
        $user = $request->user();
        if ($user->role === UserRole::Uks) {
            return response()->json(['message' => 'Role UKS tidak memiliki akses laporan mingguan operasional.'], 403);
        }

        $weekStart = $request->query('week_start');
        $classId = $request->query('class_id');
        $studentId = $request->query('student_id');

        if ($studentId) {
            $student = Student::query()->findOrFail($studentId);
            Gate::forUser($user)->authorize('reports.student', $student);
        } elseif ($user->role !== UserRole::OrangTua) {
            Gate::forUser($user)->authorize('reports.operational', $classId && $classId !== 'semua' ? (string) $classId : null);
        }

        if ($this->isPostgres()) {
            $rows = SupabaseRlsContext::runAsUser($user, function () use ($weekStart, $classId, $studentId) {
                $query = DB::table('v_weekly_attendance_report')
                    ->orderByDesc('week_start')
                    ->orderBy('class_name')
                    ->orderBy('student_name');

                if ($weekStart) {
                    $query->where('week_start', $weekStart);
                }
                if ($classId && $classId !== 'semua') {
                    $query->where('class_id', $classId);
                }
                if ($studentId) {
                    $query->where('student_id', $studentId);
                }

                return $query->get();
            });

            return response()->json(['data' => $rows]);
        }

        $attQuery = Attendance::query()->with(['student', 'schoolClass']);
        if ($user->role === UserRole::OrangTua) {
            $attQuery->whereIn('student_id', $user->linkedStudents()->pluck('students.id'));
        } elseif ($user->role === UserRole::TimKelas) {
            $attQuery->whereIn('class_id', $user->assignedClasses()->pluck('classes.id'));
        }
        if ($studentId) {
            $attQuery->where('student_id', $studentId);
        }
        if ($classId && $classId !== 'semua') {
            $attQuery->where('class_id', $classId);
        }

        return response()->json(['data' => $attQuery->get()]);
    }

    public function lateAlerts(Request $request): JsonResponse
    {
        /** @var Profile $user */
        $user = $request->user();
        $classId = $request->query('class_id');
        Gate::forUser($user)->authorize('reports.operational', $classId && $classId !== 'semua' ? (string) $classId : null);

        if ($this->isPostgres()) {
            $rows = SupabaseRlsContext::runAsUser($user, function () use ($classId) {
                $query = DB::table('v_late_threshold_alerts')
                    ->orderByDesc('late_count')
                    ->orderByDesc('total_late_minutes');

                if ($classId && $classId !== 'semua') {
                    $query->where('class_id', $classId);
                }

                return $query->get();
            });

            return response()->json(['data' => $rows]);
        }

        $query = Attendance::query()
            ->with(['student', 'schoolClass'])
            ->where('status', AttendanceStatus::Terlambat->value);

        if ($user->role === UserRole::TimKelas) {
            $query->whereIn('class_id', $user->assignedClasses()->pluck('classes.id'));
        }
        if ($classId && $classId !== 'semua') {
            $query->where('class_id', $classId);
        }

        $grouped = $query->get()
            ->groupBy('student_id')
            ->filter(fn ($items) => $items->count() >= 3)
            ->map(function ($items) {
                $first = $items->first();

                return [
                    'student_id' => $first->student_id,
                    'student_name' => $first->student?->full_name,
                    'class_id' => $first->class_id,
                    'class_name' => $first->schoolClass?->name,
                    'late_count' => $items->count(),
                    'total_late_minutes' => $items->sum('late_minutes'),
                ];
            })
            ->values();

        return response()->json(['data' => $grouped]);
    }

    public function healthSummary(Request $request): JsonResponse
    {
        /** @var Profile $user */
        $user = $request->user();
        Gate::forUser($user)->authorize('reports.health');

        $yearMonth = $request->query('year_month');
        $classId = $request->query('class_id');

        if ($this->isPostgres()) {
            $rows = SupabaseRlsContext::runAsUser($user, function () use ($yearMonth, $classId) {
                $query = DB::table('v_student_health_summary')
                    ->orderByDesc('needs_attention')
                    ->orderByDesc('latest_sick_date');

                if ($yearMonth) {
                    $query->where('year_month', $yearMonth);
                }
                if ($classId && $classId !== 'semua') {
                    $query->where('class_id', $classId);
                }

                return $query->get();
            });

            return response()->json(['data' => $rows]);
        }

        $attQuery = Attendance::query()
            ->with(['student', 'schoolClass'])
            ->where(function ($sub): void {
                $sub->where('status', AttendanceStatus::Sakit->value)
                    ->orWhereRaw("NULLIF(trim(COALESCE(health_notes, '')), '') IS NOT NULL");
            });

        if ($classId && $classId !== 'semua') {
            $attQuery->where('class_id', $classId);
        }

        return response()->json(['data' => $attQuery->get()]);
    }

    public function updateUksFollowUp(Request $request, string $attendanceId): JsonResponse
    {
        /** @var Profile $user */
        $user = $request->user();
        $attendance = Attendance::query()->findOrFail($attendanceId);

        Gate::forUser($user)->authorize('updateUksFollowUp', $attendance);

        $validated = $request->validate([
            'health_notes' => ['nullable', 'string'],
            'uks_followup_status' => ['required', Rule::enum(UksFollowupStatus::class)],
            'uks_followup_notes' => ['nullable', 'string'],
        ]);

        try {
            $updated = SupabaseRlsContext::runAsUser($user, function () use ($attendance, $validated, $user) {
                $patch = [
                    'uks_followup_status' => $validated['uks_followup_status'],
                    'uks_followup_notes' => $validated['uks_followup_notes'] ?? null,
                ];
                if (array_key_exists('health_notes', $validated)) {
                    $patch['health_notes'] = $validated['health_notes'];
                }

                $attendance->update(array_merge(
                    $patch,
                    SupabaseRlsContext::actorAttributesForUpdate($user)
                ));

                return $attendance->fresh();
            });
        } catch (\Throwable $e) {
            return PostgresErrorTranslator::toJsonResponse($e, 'Gagal menyimpan tindak lanjut kesehatan UKS.');
        }

        return response()->json(['data' => $updated]);
    }

    public function exportRaportPdf(Request $request, string $studentId): Response
    {
        /** @var Profile $user */
        $user = $request->user();
        $student = Student::query()->with(['schoolClass.teachers'])->findOrFail($studentId);
        Gate::forUser($user)->authorize('reports.student', $student);

        $yearMonth = (string) ($request->query('year_month') ?: now('Asia/Jakarta')->format('Y-m'));
        $academicYear = AcademicYear::query()->where('is_active', true)->first();

        $records = Attendance::query()
            ->where('student_id', $student->id)
            ->orderByDesc('attendance_date')
            ->get()
            ->filter(fn (Attendance $row) => $row->attendance_date?->format('Y-m') === $yearMonth)
            ->values();

        $summary = [
            'hadir' => $records->where('status', AttendanceStatus::Hadir)->count(),
            'terlambat' => $records->where('status', AttendanceStatus::Terlambat)->count(),
            'sakit' => $records->where('status', AttendanceStatus::Sakit)->count(),
            'izin' => $records->where('status', AttendanceStatus::Izin)->count(),
            'alpa' => $records->where('status', AttendanceStatus::Alpa)->count(),
            'pulang_awal' => $records->where('status', AttendanceStatus::PulangAwal)->count(),
            'total_late_minutes' => $records->sum('late_minutes'),
        ];

        $totalRecorded = max(1, $records->count());
        $attendanceRate = round((($summary['hadir'] + $summary['terlambat']) / $totalRecorded) * 100, 1);

        $homeroomTeacher = $student->schoolClass?->teachers
            ?->first(fn ($t) => (bool) ($t->pivot?->is_homeroom ?? false))
            ?? $student->schoolClass?->teachers?->first();

        $logoPath = base_path('../public/logo-binekas.png');
        $logoBase64 = is_file($logoPath)
            ? 'data:image/png;base64,'.base64_encode((string) file_get_contents($logoPath))
            : null;

        $pdf = Pdf::loadView('reports.student-raport', [
            'student' => $student,
            'academicYear' => $academicYear,
            'yearMonth' => $yearMonth,
            'summary' => $summary,
            'attendanceRate' => $records->isEmpty() ? 100.0 : $attendanceRate,
            'records' => $records,
            'homeroomTeacher' => $homeroomTeacher,
            'logoBase64' => $logoBase64,
            'generatedAt' => now('Asia/Jakarta')->format('d M Y, H:i').' WIB',
        ])->setPaper('a4', 'portrait');

        $safeNis = preg_replace('/[^a-zA-Z0-9_-]/', '', (string) $student->nis);

        return $pdf->download("rapor-kehadiran-{$safeNis}-{$yearMonth}.pdf");
    }

    private function isPostgres(): bool
    {
        return DB::connection()->getDriverName() === 'pgsql';
    }
}
