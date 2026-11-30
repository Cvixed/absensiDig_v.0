<?php

namespace App\Policies;

use App\Enums\UserRole;
use App\Models\Attendance;
use App\Models\Profile;

class AttendancePolicy
{
    public function viewAny(Profile $user): bool
    {
        return $user->role !== null && $user->is_active;
    }

    public function view(Profile $user, Attendance $attendance): bool
    {
        if ($user->hasRole(UserRole::AdminIt, UserRole::AdminTu, UserRole::Manajemen, UserRole::Keuangan)) {
            return true;
        }

        return match ($user->role) {
            UserRole::TimKelas => $user->teachesClass((string) $attendance->class_id),
            UserRole::Uks => $attendance->isHealthRelevant(),
            UserRole::OrangTua => $user->isParentOfStudent((string) $attendance->student_id),
            default => false,
        };
    }

    public function create(Profile $user, ?string $classId = null): bool
    {
        if ($user->hasRole(UserRole::AdminIt, UserRole::AdminTu)) {
            return true;
        }

        if ($user->role === UserRole::TimKelas) {
            return $classId !== null ? $user->teachesClass($classId) : true;
        }

        return false;
    }

    /**
     * Koreksi status / waktu absensi (non-UKS).
     * Role UKS DILARANG mengubah status atau jam kehadiran.
     */
    public function update(Profile $user, Attendance $attendance): bool
    {
        if ($user->hasRole(UserRole::AdminIt, UserRole::AdminTu, UserRole::Manajemen, UserRole::Keuangan)) {
            return true;
        }

        if ($user->role === UserRole::TimKelas) {
            return $user->teachesClass((string) $attendance->class_id);
        }

        return false;
    }

    /**
     * Pembaruan khusus catatan kesehatan dan status tindak lanjut UKS.
     */
    public function updateUksFollowUp(Profile $user, Attendance $attendance): bool
    {
        if ($user->hasRole(UserRole::AdminIt, UserRole::AdminTu, UserRole::Manajemen)) {
            return true;
        }

        return $user->role === UserRole::Uks && $attendance->isHealthRelevant();
    }

    public function delete(Profile $user, Attendance $attendance): bool
    {
        return $user->hasRole(UserRole::AdminIt, UserRole::AdminTu);
    }
}
