<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Attendance;
use App\Models\AttendanceAuditLog;
use App\Models\ParentNotification;
use App\Models\Profile;
use App\Models\Student;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

class ProfileController extends Controller
{
    public function me(Request $request): JsonResponse
    {
        /** @var Profile $profile */
        $profile = $request->user();

        return response()->json([
            'profile' => [
                'id' => $profile->id,
                'full_name' => $profile->full_name,
                'email' => $profile->email,
                'phone' => $profile->phone,
                'role' => $profile->role?->value,
                'role_label' => $profile->role?->label(),
                'nip' => $profile->nip,
                'unit' => $profile->unit,
                'avatar_url' => $profile->avatar_url,
                'is_active' => $profile->is_active,
            ],
            'assigned_classes' => $profile->assignedClasses->map(fn ($class) => [
                'id' => $class->id,
                'code' => $class->code,
                'name' => $class->name,
                'grade_level' => $class->grade_level,
                'phase' => $class->phase?->value,
                'school_start_time' => $class->school_start_time,
                'school_end_time' => $class->school_end_time,
                'is_homeroom' => (bool) ($class->pivot?->is_homeroom ?? false),
            ])->values(),
            'linked_children' => $profile->linkedStudents->map(fn ($student) => [
                'id' => $student->id,
                'nis' => $student->nis,
                'nisn' => $student->nisn,
                'qr_token' => $student->qr_token,
                'full_name' => $student->full_name,
                'gender' => $student->gender,
                'class_id' => $student->class_id,
                'class_name' => $student->schoolClass?->name,
                'relationship' => $student->pivot?->relationship,
                'is_primary_contact' => (bool) ($student->pivot?->is_primary_contact ?? false),
                'receive_whatsapp' => (bool) ($student->pivot?->receive_whatsapp ?? true),
            ])->values(),
            'capabilities' => [
                'manage_users' => Gate::forUser($profile)->allows('create', Profile::class),
                'manage_students' => Gate::forUser($profile)->allows('import', Student::class),
                'input_attendance' => Gate::forUser($profile)->allows('create', Attendance::class),
                'view_operational_reports' => Gate::forUser($profile)->allows('reports.operational'),
                'view_health_summary' => Gate::forUser($profile)->allows('reports.health'),
                'view_audit_logs' => Gate::forUser($profile)->allows('viewAny', AttendanceAuditLog::class),
                'trigger_notifications' => Gate::forUser($profile)->allows('create', ParentNotification::class),
            ],
        ]);
    }
}
