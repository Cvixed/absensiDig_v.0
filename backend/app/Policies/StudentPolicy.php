<?php

namespace App\Policies;

use App\Enums\UserRole;
use App\Models\Profile;
use App\Models\Student;

class StudentPolicy
{
    public function viewAny(Profile $user): bool
    {
        return $user->role !== null && $user->is_active;
    }

    public function view(Profile $user, Student $student): bool
    {
        if ($user->hasRole(UserRole::AdminIt, UserRole::AdminTu, UserRole::Manajemen, UserRole::Keuangan)) {
            return true;
        }

        return match ($user->role) {
            UserRole::TimKelas => $user->teachesStudent($student),
            UserRole::Uks => $student->isHealthRelevant(),
            UserRole::OrangTua => $user->isParentOfStudent((string) $student->id),
            default => false,
        };
    }

    public function create(Profile $user): bool
    {
        return $user->hasRole(UserRole::AdminIt, UserRole::AdminTu);
    }

    public function update(Profile $user, Student $student): bool
    {
        return $user->hasRole(UserRole::AdminIt, UserRole::AdminTu);
    }

    public function delete(Profile $user, Student $student): bool
    {
        return $user->hasRole(UserRole::AdminIt, UserRole::AdminTu);
    }

    public function import(Profile $user): bool
    {
        return $user->hasRole(UserRole::AdminIt, UserRole::AdminTu);
    }
}
