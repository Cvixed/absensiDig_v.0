<?php

namespace App\Http\Controllers\Api\V1;

use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Models\AttendanceAuditLog;
use App\Models\Profile;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

class AuditController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        /** @var Profile $user */
        $user = $request->user();
        Gate::forUser($user)->authorize('viewAny', AttendanceAuditLog::class);

        $limit = min(200, max(1, (int) $request->query('limit', 100)));

        $query = AttendanceAuditLog::query()
            ->with(['student.schoolClass', 'actor'])
            ->orderByDesc('changed_at')
            ->limit($limit);

        if ($user->role === UserRole::TimKelas) {
            $classIds = $user->assignedClasses()->pluck('classes.id');
            $query->whereHas('student', fn ($q) => $q->whereIn('class_id', $classIds));
        }

        if ($request->filled('class_id') && $request->query('class_id') !== 'semua') {
            $classId = (string) $request->query('class_id');
            $query->whereHas('student', fn ($q) => $q->where('class_id', $classId));
        }
        if ($request->filled('action') && $request->query('action') !== 'semua') {
            $query->where('action', (string) $request->query('action'));
        }
        if ($request->filled('date_from')) {
            $query->whereDate('attendance_date', '>=', (string) $request->query('date_from'));
        }
        if ($request->filled('date_to')) {
            $query->whereDate('attendance_date', '<=', (string) $request->query('date_to'));
        }

        return response()->json([
            'data' => $query->get(),
        ]);
    }
}
