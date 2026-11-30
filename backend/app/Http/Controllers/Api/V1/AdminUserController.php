<?php

namespace App\Http\Controllers\Api\V1;

use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Models\ClassTeacher;
use App\Models\Profile;
use App\Models\StudentParent;
use App\Services\SupabaseAdminAuthClient;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class AdminUserController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        Gate::forUser($request->user())->authorize('create', Profile::class);

        $profiles = Profile::query()
            ->with(['classAssignments.schoolClass', 'parentLinks.student'])
            ->orderByDesc('created_at')
            ->get();

        return response()->json(['data' => $profiles]);
    }

    public function store(Request $request, SupabaseAdminAuthClient $authClient): JsonResponse
    {
        Gate::forUser($request->user())->authorize('create', Profile::class);

        $validated = $request->validate([
            'email' => ['required', 'email'],
            'password' => ['required', 'string', 'min:8'],
            'full_name' => ['required', 'string', 'max:255'],
            'phone' => ['nullable', 'string', 'max:32'],
            'nip' => ['nullable', 'string', 'max:64'],
            'unit' => ['nullable', 'string', 'max:120'],
            'role' => ['required', Rule::enum(UserRole::class)],
            'class_ids' => ['nullable', 'array'],
            'class_ids.*' => ['uuid'],
            'student_ids' => ['nullable', 'array'],
            'student_ids.*' => ['uuid'],
        ]);

        $role = UserRole::from($validated['role']);

        try {
            $authUser = $authClient->createUser(
                $validated['email'],
                $validated['password'],
                $validated['full_name'],
                $role
            );
        } catch (\RuntimeException $e) {
            return response()->json([
                'ok' => false,
                'message' => $e->getMessage(),
            ], $e->getCode() >= 400 ? $e->getCode() : 422);
        }

        $userId = (string) ($authUser['id'] ?? $authUser['user']['id'] ?? '');
        if ($userId === '') {
            return response()->json([
                'ok' => false,
                'message' => 'Supabase Auth tidak mengembalikan UUID pengguna.',
            ], 502);
        }

        $profile = DB::transaction(function () use ($userId, $validated, $role) {
            $profile = Profile::updateOrCreate(
                ['id' => $userId],
                [
                    'full_name' => $validated['full_name'],
                    'email' => $validated['email'],
                    'phone' => $validated['phone'] ?? null,
                    'nip' => $validated['nip'] ?? null,
                    'unit' => $validated['unit'] ?? null,
                    'role' => $role,
                    'is_active' => true,
                ]
            );

            $this->syncAssignments(
                $profile->id,
                $role,
                $validated['class_ids'] ?? null,
                $validated['student_ids'] ?? null
            );

            return $profile->fresh(['classAssignments.schoolClass', 'parentLinks.student']);
        });

        return response()->json(['ok' => true, 'data' => $profile], 201);
    }

    public function update(Request $request, string $id, SupabaseAdminAuthClient $authClient): JsonResponse
    {
        Gate::forUser($request->user())->authorize('create', Profile::class);

        $profile = Profile::query()->findOrFail($id);

        $validated = $request->validate([
            'full_name' => ['required', 'string', 'max:255'],
            'phone' => ['nullable', 'string', 'max:32'],
            'nip' => ['nullable', 'string', 'max:64'],
            'unit' => ['nullable', 'string', 'max:120'],
            'role' => ['required', Rule::enum(UserRole::class)],
            'is_active' => ['required', 'boolean'],
            'class_ids' => ['nullable', 'array'],
            'class_ids.*' => ['uuid'],
            'student_ids' => ['nullable', 'array'],
            'student_ids.*' => ['uuid'],
        ]);

        $role = UserRole::from($validated['role']);

        DB::transaction(function () use ($profile, $validated, $role): void {
            $profile->update([
                'full_name' => $validated['full_name'],
                'phone' => $validated['phone'] ?? null,
                'nip' => $validated['nip'] ?? null,
                'unit' => $validated['unit'] ?? null,
                'role' => $role,
                'is_active' => (bool) $validated['is_active'],
            ]);

            $this->syncAssignments(
                $profile->id,
                $role,
                $validated['class_ids'] ?? null,
                $validated['student_ids'] ?? null
            );
        });

        $authClient->syncUserRoleMetadata($profile->id, $role);

        return response()->json([
            'ok' => true,
            'data' => $profile->fresh(['classAssignments.schoolClass', 'parentLinks.student']),
        ]);
    }

    public function toggleActive(Request $request, string $id): JsonResponse
    {
        /** @var Profile $caller */
        $caller = $request->user();
        Gate::forUser($caller)->authorize('create', Profile::class);

        $target = Profile::query()->findOrFail($id);
        if ((string) $caller->id === (string) $target->id) {
            return response()->json([
                'message' => 'Anda tidak dapat menonaktifkan akun Anda sendiri.',
            ], 422);
        }

        $validated = $request->validate([
            'is_active' => ['nullable', 'boolean'],
        ]);

        $nextActive = array_key_exists('is_active', $validated)
            ? (bool) $validated['is_active']
            : ! $target->is_active;

        $target->update(['is_active' => $nextActive]);

        return response()->json(['ok' => true, 'data' => $target->fresh()]);
    }

    private function syncAssignments(string $profileId, UserRole $role, ?array $classIds, ?array $studentIds): void
    {
        if (is_array($classIds)) {
            ClassTeacher::query()->where('teacher_id', $profileId)->delete();
            if ($role === UserRole::TimKelas) {
                foreach (array_values($classIds) as $idx => $cid) {
                    ClassTeacher::create([
                        'id' => (string) Str::uuid(),
                        'class_id' => $cid,
                        'teacher_id' => $profileId,
                        'is_homeroom' => $idx === 0,
                        'assigned_at' => now(),
                    ]);
                }
            }
        }

        if (is_array($studentIds)) {
            StudentParent::query()->where('parent_id', $profileId)->delete();
            if ($role === UserRole::OrangTua) {
                foreach ($studentIds as $sid) {
                    StudentParent::create([
                        'id' => (string) Str::uuid(),
                        'student_id' => $sid,
                        'parent_id' => $profileId,
                        'relationship' => 'wali',
                        'is_primary_contact' => true,
                        'receive_whatsapp' => true,
                    ]);
                }
            }
        }
    }
}
