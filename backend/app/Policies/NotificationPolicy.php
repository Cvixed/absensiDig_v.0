<?php

namespace App\Policies;

use App\Enums\UserRole;
use App\Models\ParentNotification;
use App\Models\Profile;
use App\Models\Student;

class NotificationPolicy
{
    public function viewAny(Profile $user): bool
    {
        return $user->role !== UserRole::Uks && $user->role !== null;
    }

    public function view(Profile $user, ParentNotification $notification): bool
    {
        if ($user->hasRole(UserRole::AdminIt, UserRole::AdminTu, UserRole::Manajemen, UserRole::Keuangan)) {
            return true;
        }

        if ($user->role === UserRole::TimKelas) {
            $notification->loadMissing('student');

            return $notification->student !== null && $user->teachesStudent($notification->student);
        }

        if ($user->role === UserRole::OrangTua) {
            return (string) $notification->parent_id === (string) $user->id
                || $user->isParentOfStudent((string) $notification->student_id);
        }

        return false;
    }

    public function create(Profile $user, ?Student $student = null): bool
    {
        if ($user->hasRole(UserRole::AdminIt, UserRole::AdminTu, UserRole::Manajemen, UserRole::Keuangan)) {
            return true;
        }

        if ($user->role === UserRole::TimKelas) {
            return $student !== null ? $user->teachesStudent($student) : true;
        }

        return false;
    }
}
