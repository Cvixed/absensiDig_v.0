<?php

namespace App\Policies;

use App\Enums\UserRole;
use App\Models\Profile;
use Illuminate\Support\Facades\DB;

class ProfilePolicy
{
    public function viewAny(Profile $user): bool
    {
        return $user->role !== null && $user->is_active;
    }

    public function view(Profile $user, Profile $target): bool
    {
        if ((string) $user->id === (string) $target->id) {
            return true;
        }

        if ($user->hasRole(UserRole::AdminIt, UserRole::AdminTu, UserRole::Manajemen, UserRole::Keuangan)) {
            return true;
        }

        if ($user->role === UserRole::TimKelas) {
            $classIds = $user->assignedClasses()->pluck('classes.id');
            if ($classIds->isEmpty()) {
                return false;
            }

            $sharesClass = DB::table('class_teachers')
                ->where('teacher_id', $target->id)
                ->whereIn('class_id', $classIds)
                ->exists();

            if ($sharesClass) {
                return true;
            }

            return DB::table('student_parents')
                ->join('students', 'students.id', '=', 'student_parents.student_id')
                ->where('student_parents.parent_id', $target->id)
                ->whereIn('students.class_id', $classIds)
                ->exists();
        }

        if ($user->role === UserRole::OrangTua) {
            $classIds = $user->linkedStudents()->pluck('students.class_id');

            return $classIds->isNotEmpty()
                && DB::table('class_teachers')
                    ->where('teacher_id', $target->id)
                    ->whereIn('class_id', $classIds)
                    ->exists();
        }

        // UKS hanya dapat melihat profil dirinya sendiri
        return false;
    }

    public function create(Profile $user): bool
    {
        return $user->role === UserRole::AdminIt;
    }

    public function update(Profile $user, Profile $target): bool
    {
        if ($user->role === UserRole::AdminIt) {
            return true;
        }

        return (string) $user->id === (string) $target->id && $user->is_active;
    }

    public function delete(Profile $user, Profile $target): bool
    {
        return $user->role === UserRole::AdminIt && (string) $user->id !== (string) $target->id;
    }
}
