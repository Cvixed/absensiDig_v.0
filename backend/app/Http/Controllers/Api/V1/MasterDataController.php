<?php

namespace App\Http\Controllers\Api\V1;

use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Models\AcademicCalendar;
use App\Models\AcademicYear;
use App\Models\Profile;
use App\Models\SchoolClass;
use App\Models\Student;
use App\Services\StudentImportParser;
use App\Support\PostgresErrorTranslator;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Str;

class MasterDataController extends Controller
{
    public function activeAcademicYear(): JsonResponse
    {
        $year = AcademicYear::query()
            ->where('is_active', true)
            ->first();

        return response()->json([
            'data' => $year,
        ]);
    }

    public function classes(Request $request): JsonResponse
    {
        /** @var Profile $user */
        $user = $request->user();
        $academicYearId = $request->query('academic_year_id');

        $query = SchoolClass::query()
            ->where('is_active', true)
            ->orderBy('grade_level')
            ->orderBy('name');

        if ($academicYearId) {
            $query->where('academic_year_id', $academicYearId);
        }

        if ($user->role === UserRole::TimKelas) {
            $query->whereIn('id', $user->assignedClasses()->pluck('classes.id'));
        } elseif ($user->role === UserRole::OrangTua) {
            $query->whereIn('id', $user->linkedStudents()->pluck('students.class_id'));
        }

        return response()->json([
            'data' => $query->get(),
        ]);
    }

    public function students(Request $request): JsonResponse
    {
        /** @var Profile $user */
        $user = $request->user();
        Gate::forUser($user)->authorize('viewAny', Student::class);

        $classId = $request->query('class_id');

        $relations = $user->role === UserRole::Uks
            ? ['schoolClass']
            : ['schoolClass', 'parentLinks.parentProfile'];

        $query = Student::query()
            ->with($relations)
            ->where('is_active', true)
            ->orderBy('full_name');

        if ($classId && $classId !== 'semua') {
            $query->where('class_id', $classId);
        }

        if ($user->role === UserRole::TimKelas) {
            $query->whereIn('class_id', $user->assignedClasses()->pluck('classes.id'));
        } elseif ($user->role === UserRole::OrangTua) {
            $query->whereIn('id', $user->linkedStudents()->pluck('students.id'));
        } elseif ($user->role === UserRole::Uks) {
            $query->where(function ($sub): void {
                $sub->whereRaw("NULLIF(trim(COALESCE(medical_notes, '')), '') IS NOT NULL")
                    ->orWhereHas('attendances', function ($att): void {
                        $att->where('status', 'sakit')
                            ->orWhereRaw("NULLIF(trim(COALESCE(health_notes, '')), '') IS NOT NULL");
                    });
            });
        }

        return response()->json([
            'data' => $query->get(),
        ]);
    }

    public function academicCalendar(Request $request): JsonResponse
    {
        $academicYearId = $request->query('academic_year_id');

        $query = AcademicCalendar::query()->orderBy('event_date');
        if ($academicYearId) {
            $query->where('academic_year_id', $academicYearId);
        }

        return response()->json([
            'data' => $query->get(),
        ]);
    }

    public function importStudents(Request $request, StudentImportParser $parser): JsonResponse
    {
        /** @var Profile $user */
        $user = $request->user();
        Gate::forUser($user)->authorize('import', Student::class);

        $rows = [];
        if ($request->hasFile('file')) {
            $request->validate([
                'file' => ['required', 'file', 'mimes:csv,txt,xlsx', 'max:5120'],
            ]);

            try {
                $rows = $parser->parseUploadedFile($request->file('file'));
            } catch (\RuntimeException $e) {
                return response()->json(['message' => $e->getMessage()], 422);
            }
        } else {
            $validated = $request->validate([
                'rows' => ['required', 'array', 'min:1'],
                'rows.*.nis' => ['required', 'string'],
                'rows.*.full_name' => ['required', 'string'],
                'rows.*.gender' => ['nullable', 'in:L,P,l,p'],
                'rows.*.class_id' => ['nullable', 'uuid'],
                'rows.*.class_code' => ['nullable', 'string'],
                'rows.*.nisn' => ['nullable', 'string'],
                'rows.*.birth_date' => ['nullable', 'date'],
                'rows.*.medical_notes' => ['nullable', 'string'],
                'rows.*.emergency_contact_name' => ['nullable', 'string'],
                'rows.*.emergency_contact_phone' => ['nullable', 'string'],
                'batch_id' => ['nullable', 'string', 'max:64'],
            ]);
            $rows = $validated['rows'];
        }

        if ($rows === []) {
            return response()->json([
                'message' => 'Tidak ada baris data siswa valid untuk diimpor.',
            ], 422);
        }

        $classesByCode = SchoolClass::query()
            ->where('is_active', true)
            ->get(['id', 'code'])
            ->keyBy(fn ($c) => strtoupper((string) $c->code));

        $batchId = $request->input('batch_id') ?: 'IMP-'.now()->format('Ymd-His');
        $imported = [];

        try {
            DB::transaction(function () use ($rows, $classesByCode, $batchId, &$imported): void {
                foreach ($rows as $row) {
                    $classId = $row['class_id'] ?? null;
                    if (! $classId && ! empty($row['class_code'])) {
                        $matched = $classesByCode->get(strtoupper(trim((string) $row['class_code'])));
                        $classId = $matched?->id;
                    }

                    if (! $classId) {
                        throw new \InvalidArgumentException(
                            "Kelas untuk siswa NIS {$row['nis']} tidak ditemukan."
                        );
                    }

                    $nis = trim((string) $row['nis']);
                    $gender = strtoupper(trim((string) ($row['gender'] ?? 'L'))) === 'P' ? 'P' : 'L';
                    $existing = Student::query()->where('nis', $nis)->first();

                    $attributes = [
                        'nisn' => ! empty($row['nisn']) ? trim((string) $row['nisn']) : null,
                        'full_name' => trim((string) $row['full_name']),
                        'gender' => $gender,
                        'birth_date' => ! empty($row['birth_date']) ? (string) $row['birth_date'] : null,
                        'class_id' => $classId,
                        'medical_notes' => ! empty($row['medical_notes']) ? trim((string) $row['medical_notes']) : null,
                        'emergency_contact_name' => ! empty($row['emergency_contact_name'])
                            ? trim((string) $row['emergency_contact_name'])
                            : null,
                        'emergency_contact_phone' => ! empty($row['emergency_contact_phone'])
                            ? trim((string) $row['emergency_contact_phone'])
                            : null,
                        'is_active' => true,
                        'imported_batch_id' => $batchId,
                    ];

                    if ($existing) {
                        $existing->update($attributes);
                        $imported[] = $existing->fresh();
                    } else {
                        $created = Student::create(array_merge($attributes, [
                            'id' => (string) Str::uuid(),
                            'nis' => $nis,
                            'qr_token' => 'BNK-'.strtoupper(str_replace('-', '', (string) Str::uuid())),
                        ]));
                        $imported[] = $created;
                    }
                }
            });
        } catch (\InvalidArgumentException $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        } catch (\Throwable $e) {
            return PostgresErrorTranslator::toJsonResponse($e, 'Gagal mengimpor master data siswa.');
        }

        return response()->json([
            'batch_id' => $batchId,
            'count' => count($imported),
            'data' => $imported,
        ], 201);
    }
}
