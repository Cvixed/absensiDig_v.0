<?php

namespace App\Http\Controllers\Api\V1;

use App\Enums\NotificationChannel;
use App\Enums\NotificationStatus;
use App\Enums\NotificationType;
use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Jobs\SendParentNotificationJob;
use App\Models\ParentNotification;
use App\Models\Profile;
use App\Models\Student;
use App\Models\StudentParent;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class NotificationController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        /** @var Profile $user */
        $user = $request->user();
        Gate::forUser($user)->authorize('viewAny', ParentNotification::class);

        $limit = min(200, max(1, (int) $request->query('limit', 50)));

        $query = ParentNotification::query()
            ->with(['student.schoolClass', 'triggerUser'])
            ->orderByDesc('created_at')
            ->limit($limit);

        if ($request->filled('student_id')) {
            $query->where('student_id', (string) $request->query('student_id'));
        }

        if ($user->role === UserRole::TimKelas) {
            $classIds = $user->assignedClasses()->pluck('classes.id');
            $query->whereHas('student', fn ($q) => $q->whereIn('class_id', $classIds));
        } elseif ($user->role === UserRole::OrangTua) {
            $studentIds = $user->linkedStudents()->pluck('students.id');
            $query->where(function ($q) use ($user, $studentIds): void {
                $q->where('parent_id', $user->id)
                    ->orWhereIn('student_id', $studentIds);
            });
        }

        return response()->json(['data' => $query->get()]);
    }

    public function send(Request $request): JsonResponse
    {
        /** @var Profile $user */
        $user = $request->user();

        $validated = $request->validate([
            'notification_id' => ['nullable', 'uuid'],
            'student_id' => ['required_without:notification_id', 'uuid'],
            'parent_id' => ['nullable', 'uuid'],
            'attendance_id' => ['nullable', 'uuid'],
            'notification_type' => ['nullable', Rule::enum(NotificationType::class)],
            'channel' => ['nullable', Rule::enum(NotificationChannel::class)],
            'recipient_phone' => ['nullable', 'string'],
            'title' => ['required_without:notification_id', 'string', 'max:255'],
            'message_body' => ['required_without:notification_id', 'string'],
            'metadata' => ['nullable', 'array'],
        ]);

        if (! empty($validated['notification_id'])) {
            $notification = ParentNotification::query()->with('student')->findOrFail($validated['notification_id']);
            Gate::forUser($user)->authorize('create', [ParentNotification::class, $notification->student]);
            SendParentNotificationJob::dispatchSync($notification->id);

            return response()->json([
                'ok' => true,
                'data' => $notification->fresh(),
            ]);
        }

        $student = Student::query()->findOrFail($validated['student_id']);
        Gate::forUser($user)->authorize('create', [ParentNotification::class, $student]);

        $parentId = $validated['parent_id'] ?? null;
        $phone = $validated['recipient_phone'] ?? null;

        if (! $parentId || ! $phone) {
            $primaryLink = StudentParent::query()
                ->with('parentProfile')
                ->where('student_id', $student->id)
                ->orderByDesc('is_primary_contact')
                ->first();

            $parentId = $parentId ?? $primaryLink?->parent_id;
            $phone = $phone ?? $primaryLink?->parentProfile?->phone ?? $student->emergency_contact_phone;
        }

        $notification = ParentNotification::create([
            'id' => (string) Str::uuid(),
            'student_id' => $student->id,
            'parent_id' => $parentId,
            'attendance_id' => $validated['attendance_id'] ?? null,
            'notification_type' => $validated['notification_type'] ?? NotificationType::WeeklyReport->value,
            'channel' => $validated['channel'] ?? NotificationChannel::Whatsapp->value,
            'recipient_phone' => $phone,
            'title' => $validated['title'],
            'message_body' => $validated['message_body'],
            'status' => NotificationStatus::Pending->value,
            'triggered_by' => $user->id,
            'metadata' => $validated['metadata'] ?? [],
        ]);

        SendParentNotificationJob::dispatch($notification->id);

        return response()->json([
            'ok' => true,
            'data' => $notification->fresh(),
        ], 201);
    }
}
