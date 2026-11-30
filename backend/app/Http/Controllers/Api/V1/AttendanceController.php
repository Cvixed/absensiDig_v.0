<?php

namespace App\Http\Controllers\Api\V1;

use App\Enums\AttendanceInputMethod;
use App\Enums\AttendanceStatus;
use App\Enums\UksFollowupStatus;
use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Models\AcademicCalendar;
use App\Models\Attendance;
use App\Models\Profile;
use App\Models\SchoolClass;
use App\Models\Student;
use App\Support\PostgresErrorTranslator;
use App\Support\SupabaseRlsContext;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class AttendanceController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        /** @var Profile $user */
        $user = $request->user();
        Gate::forUser($user)->authorize('viewAny', Attendance::class);

        $query = Attendance::query()
            ->with(['student', 'schoolClass'])
            ->orderByDesc('attendance_date')
            ->orderByDesc('created_at');

        if ($request->filled('date')) {
            $query->whereDate('attendance_date', (string) $request->query('date'));
        }
        if ($request->filled('start_date')) {
            $query->whereDate('attendance_date', '>=', (string) $request->query('start_date'));
        }
        if ($request->filled('end_date')) {
            $query->whereDate('attendance_date', '<=', (string) $request->query('end_date'));
        }
        if ($request->filled('class_id') && $request->query('class_id') !== 'semua') {
            $query->where('class_id', (string) $request->query('class_id'));
        }
        if ($request->filled('student_id')) {
            $query->where('student_id', (string) $request->query('student_id'));
        }

        if ($user->role === UserRole::TimKelas) {
            $query->whereIn('class_id', $user->assignedClasses()->pluck('classes.id'));
        } elseif ($user->role === UserRole::OrangTua) {
            $query->whereIn('student_id', $user->linkedStudents()->pluck('students.id'));
        } elseif ($user->role === UserRole::Uks) {
            $query->where(function ($sub): void {
                $sub->where('status', AttendanceStatus::Sakit->value)
                    ->orWhereRaw("NULLIF(trim(COALESCE(health_notes, '')), '') IS NOT NULL");
            });
        }

        return response()->json([
            'data' => $query->get(),
        ]);
    }

    public function upsertSingle(Request $request): JsonResponse
    {
        /** @var Profile $user */
        $user = $request->user();

        $validated = $request->validate([
            'attendance_id' => ['nullable', 'uuid'],
            'student_id' => ['required', 'uuid'],
            'class_id' => ['nullable', 'uuid'],
            'academic_year_id' => ['nullable', 'uuid'],
            'attendance_date' => ['required', 'date'],
            'status' => ['required', Rule::enum(AttendanceStatus::class)],
            'check_in_time' => ['nullable', 'date'],
            'check_out_time' => ['nullable', 'date'],
            'late_minutes' => ['nullable', 'integer', 'min:0'],
            'input_method' => ['nullable', Rule::enum(AttendanceInputMethod::class)],
            'notes' => ['nullable', 'string'],
            'health_notes' => ['nullable', 'string'],
            'uks_followup_status' => ['nullable', Rule::enum(UksFollowupStatus::class)],
            'correction_reason' => ['nullable', 'string'],
            'update_only' => ['nullable', 'boolean'],
        ]);

        $student = Student::query()->with('schoolClass')->findOrFail($validated['student_id']);
        $classId = $validated['class_id'] ?? (string) $student->class_id;
        $academicYearId = $validated['academic_year_id'] ?? (string) $student->schoolClass->academic_year_id;
        $date = (string) $validated['attendance_date'];
        $status = AttendanceStatus::from($validated['status']);

        $existing = ! empty($validated['attendance_id'])
            ? Attendance::query()->find($validated['attendance_id'])
            : Attendance::query()
                ->where('student_id', $student->id)
                ->whereDate('attendance_date', $date)
                ->first();

        if (! empty($validated['update_only']) && ! $existing) {
            return response()->json([
                'message' => 'Catatan absensi yang akan dikoreksi tidak ditemukan.',
            ], 404);
        }

        if ($existing) {
            Gate::forUser($user)->authorize('update', $existing);
        } else {
            Gate::forUser($user)->authorize('create', [Attendance::class, $classId]);
        }

        if ($holidayError = $this->guardHolidayAlpa($status, $academicYearId, $date, $student->schoolClass?->phase?->value)) {
            return $holidayError;
        }

        try {
            $saved = SupabaseRlsContext::runAsUser($user, function () use (
                $user,
                $existing,
                $validated,
                $student,
                $classId,
                $academicYearId,
                $date,
                $status
            ) {
                $lateMinutes = in_array($status, [AttendanceStatus::Terlambat, AttendanceStatus::PulangAwal], true)
                    ? max(0, (int) ($validated['late_minutes'] ?? 0))
                    : 0;

                $payload = [
                    'class_id' => $classId,
                    'academic_year_id' => $academicYearId,
                    'status' => $status,
                    'late_minutes' => $lateMinutes,
                    'input_method' => $validated['input_method'] ?? AttendanceInputMethod::Manual->value,
                    'notes' => $validated['notes'] ?? null,
                    'health_notes' => $validated['health_notes'] ?? null,
                    'correction_reason' => $validated['correction_reason']
                        ?? ($existing ? 'Koreksi / pembaruan data kehadiran' : null),
                ];

                if (array_key_exists('check_in_time', $validated)) {
                    $payload['check_in_time'] = $validated['check_in_time'];
                }
                if (array_key_exists('check_out_time', $validated)) {
                    $payload['check_out_time'] = $validated['check_out_time'];
                }
                if (array_key_exists('uks_followup_status', $validated)) {
                    $payload['uks_followup_status'] = $validated['uks_followup_status'];
                }

                if ($existing) {
                    $existing->update(array_merge(
                        $payload,
                        SupabaseRlsContext::actorAttributesForUpdate($user)
                    ));

                    return $existing->fresh();
                }

                return Attendance::create(array_merge(
                    [
                        'id' => (string) Str::uuid(),
                        'student_id' => $student->id,
                        'attendance_date' => $date,
                        'uks_followup_status' => $validated['uks_followup_status']
                            ?? ($status === AttendanceStatus::Sakit ? UksFollowupStatus::PerluPemantauan->value : UksFollowupStatus::TidakPerlu->value),
                    ],
                    $payload,
                    SupabaseRlsContext::actorAttributesForInsert($user)
                ));
            });
        } catch (\Throwable $e) {
            return PostgresErrorTranslator::toJsonResponse($e, 'Gagal menyimpan catatan absensi.');
        }

        return response()->json(['data' => $saved]);
    }

    public function bulkUpsert(Request $request): JsonResponse
    {
        /** @var Profile $user */
        $user = $request->user();

        $validated = $request->validate([
            'records' => ['required', 'array', 'min:1'],
            'records.*.student_id' => ['required', 'uuid'],
            'records.*.class_id' => ['nullable', 'uuid'],
            'records.*.academic_year_id' => ['nullable', 'uuid'],
            'records.*.attendance_date' => ['required', 'date'],
            'records.*.status' => ['required', Rule::enum(AttendanceStatus::class)],
            'records.*.check_in_time' => ['nullable', 'date'],
            'records.*.check_out_time' => ['nullable', 'date'],
            'records.*.late_minutes' => ['nullable', 'integer', 'min:0'],
            'records.*.input_method' => ['nullable', Rule::enum(AttendanceInputMethod::class)],
            'records.*.notes' => ['nullable', 'string'],
            'records.*.health_notes' => ['nullable', 'string'],
            'records.*.correction_reason' => ['nullable', 'string'],
        ]);

        $students = Student::query()
            ->with('schoolClass')
            ->whereIn('id', collect($validated['records'])->pluck('student_id')->unique())
            ->get()
            ->keyBy('id');

        try {
            $results = SupabaseRlsContext::runAsUser($user, function () use ($validated, $students, $user) {
                $savedRows = [];

                foreach ($validated['records'] as $rec) {
                    $student = $students->get($rec['student_id']);
                    if (! $student) {
                        throw new \InvalidArgumentException("Siswa {$rec['student_id']} tidak ditemukan.");
                    }

                    $classId = $rec['class_id'] ?? (string) $student->class_id;
                    $academicYearId = $rec['academic_year_id'] ?? (string) $student->schoolClass->academic_year_id;
                    $status = AttendanceStatus::from($rec['status']);
                    $date = (string) $rec['attendance_date'];

                    $existing = Attendance::query()
                        ->where('student_id', $student->id)
                        ->whereDate('attendance_date', $date)
                        ->first();

                    if ($existing) {
                        Gate::forUser($user)->authorize('update', $existing);
                    } else {
                        Gate::forUser($user)->authorize('create', [Attendance::class, $classId]);
                    }

                    if ($this->isHoliday($academicYearId, $date, $student->schoolClass?->phase?->value) && $status === AttendanceStatus::Alpa) {
                        throw new \DomainException("Tanggal {$date} tercatat sebagai hari libur pada kalender akademik; siswa tidak dapat ditandai alpa.");
                    }

                    $late = $status === AttendanceStatus::Terlambat ? max(0, (int) ($rec['late_minutes'] ?? 0)) : 0;

                    if ($existing) {
                        $existing->update(array_merge([
                            'class_id' => $classId,
                            'academic_year_id' => $academicYearId,
                            'status' => $status,
                            'check_in_time' => $rec['check_in_time'] ?? $existing->check_in_time,
                            'check_out_time' => $rec['check_out_time'] ?? $existing->check_out_time,
                            'late_minutes' => $late,
                            'input_method' => $rec['input_method'] ?? AttendanceInputMethod::Manual->value,
                            'notes' => $rec['notes'] ?? null,
                            'health_notes' => $rec['health_notes'] ?? null,
                            'correction_reason' => $rec['correction_reason'] ?? 'Pembaruan absensi massal',
                        ], SupabaseRlsContext::actorAttributesForUpdate($user)));
                        $savedRows[] = $existing->fresh();
                    } else {
                        $savedRows[] = Attendance::create(array_merge([
                            'id' => (string) Str::uuid(),
                            'student_id' => $student->id,
                            'class_id' => $classId,
                            'academic_year_id' => $academicYearId,
                            'attendance_date' => $date,
                            'status' => $status,
                            'check_in_time' => $rec['check_in_time'] ?? null,
                            'check_out_time' => $rec['check_out_time'] ?? null,
                            'late_minutes' => $late,
                            'input_method' => $rec['input_method'] ?? AttendanceInputMethod::Manual->value,
                            'notes' => $rec['notes'] ?? null,
                            'health_notes' => $rec['health_notes'] ?? null,
                            'uks_followup_status' => $status === AttendanceStatus::Sakit
                                ? UksFollowupStatus::PerluPemantauan->value
                                : UksFollowupStatus::TidakPerlu->value,
                            'correction_reason' => $rec['correction_reason'] ?? null,
                        ], SupabaseRlsContext::actorAttributesForInsert($user)));
                    }
                }

                return $savedRows;
            });
        } catch (\DomainException|\InvalidArgumentException $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        } catch (\Throwable $e) {
            return PostgresErrorTranslator::toJsonResponse($e, 'Gagal menyimpan absensi massal.');
        }

        return response()->json([
            'count' => count($results),
            'data' => $results,
        ]);
    }

    public function scanQr(Request $request): JsonResponse
    {
        /** @var Profile $user */
        $user = $request->user();

        $validated = $request->validate([
            'qr_token' => ['required', 'string'],
            'mode' => ['nullable', 'in:auto,check_in,check_out'],
        ]);

        $token = trim($validated['qr_token']);
        $mode = $validated['mode'] ?? 'auto';

        if (! $user->hasRole(UserRole::AdminIt, UserRole::AdminTu, UserRole::TimKelas)) {
            return response()->json([
                'message' => 'Hanya Admin IT, Admin TU, atau Tim Kelas yang dapat melakukan scan QR absensi.',
            ], 403);
        }

        $student = Student::query()->with('schoolClass')->where('qr_token', $token)->where('is_active', true)->first();
        if (! $student) {
            return response()->json([
                'message' => "QR Token \"{$token}\" tidak ditemukan atau siswa nonaktif.",
            ], 404);
        }

        Gate::forUser($user)->authorize('create', [Attendance::class, (string) $student->class_id]);

        if (DB::connection()->getDriverName() === 'pgsql') {
            try {
                $rpcResult = SupabaseRlsContext::runAsUser($user, function () use ($token, $mode) {
                    return DB::select('SELECT public.scan_qr_attendance(?, ?) AS result', [$token, $mode]);
                });

                $decoded = isset($rpcResult[0]->result)
                    ? (is_string($rpcResult[0]->result) ? json_decode($rpcResult[0]->result, true) : (array) $rpcResult[0]->result)
                    : [];

                return response()->json(['data' => $decoded]);
            } catch (\Throwable $e) {
                return PostgresErrorTranslator::toJsonResponse($e, 'Gagal memproses scan QR absensi.');
            }
        }

        // Fallback konsisten untuk SQLite test environment
        $nowWib = Carbon::now('Asia/Jakarta');
        $today = $nowWib->toDateString();
        /** @var SchoolClass $class */
        $class = $student->schoolClass;
        $schoolStart = Carbon::createFromFormat('Y-m-d H:i:s', "{$today} {$class->school_start_time}", 'Asia/Jakarta');
        $isLate = $nowWib->greaterThan($schoolStart);
        $lateMinutes = $isLate ? (int) floor($schoolStart->diffInSeconds($nowWib) / 60) : 0;

        $existing = Attendance::query()
            ->where('student_id', $student->id)
            ->whereDate('attendance_date', $today)
            ->first();

        $resolvedMode = $mode === 'auto'
            ? ($existing && $existing->check_in_time !== null ? 'check_out' : 'check_in')
            : $mode;

        if ($resolvedMode === 'check_out' && $existing) {
            $existing->update(array_merge([
                'check_out_time' => $nowWib->copy()->utc(),
                'input_method' => AttendanceInputMethod::QrCode->value,
                'correction_reason' => 'Scan QR jam pulang',
            ], SupabaseRlsContext::actorAttributesForUpdate($user)));

            return response()->json([
                'data' => [
                    'ok' => true,
                    'action' => 'check_out',
                    'attendance' => $existing->fresh(),
                ],
            ]);
        }

        $status = $isLate ? AttendanceStatus::Terlambat : AttendanceStatus::Hadir;
        $attendance = Attendance::updateOrCreate(
            ['student_id' => $student->id, 'attendance_date' => $today],
            array_merge([
                'id' => $existing?->id ?? (string) Str::uuid(),
                'class_id' => $student->class_id,
                'academic_year_id' => $class->academic_year_id,
                'status' => $status,
                'check_in_time' => $nowWib->copy()->utc(),
                'late_minutes' => $lateMinutes,
                'input_method' => AttendanceInputMethod::QrCode->value,
            ], $existing ? SupabaseRlsContext::actorAttributesForUpdate($user) : SupabaseRlsContext::actorAttributesForInsert($user))
        );

        return response()->json([
            'data' => [
                'ok' => true,
                'action' => 'check_in',
                'status' => $status->value,
                'late_minutes' => $lateMinutes,
                'attendance' => $attendance,
            ],
        ]);
    }

    private function guardHolidayAlpa(AttendanceStatus $status, string $academicYearId, string $date, ?string $phase): ?JsonResponse
    {
        if ($status !== AttendanceStatus::Alpa) {
            return null;
        }

        if ($this->isHoliday($academicYearId, $date, $phase)) {
            return response()->json([
                'message' => "Tanggal {$date} tercatat sebagai hari libur pada kalender akademik; siswa tidak dapat ditandai Alpa.",
            ], 422);
        }

        return null;
    }

    private function isHoliday(string $academicYearId, string $date, ?string $phase): bool
    {
        return AcademicCalendar::query()
            ->where('academic_year_id', $academicYearId)
            ->whereDate('event_date', $date)
            ->where('is_school_day', false)
            ->where(function ($q) use ($phase): void {
                $q->whereNull('applies_to_phase');
                if ($phase) {
                    $q->orWhere('applies_to_phase', $phase);
                }
            })
            ->exists();
    }
}
