<?php

namespace App\Policies;

use App\Enums\UserRole;
use App\Models\AttendanceAuditLog;
use App\Models\Profile;

class AuditLogPolicy
{
    public function viewAny(Profile $user): bool
    {
        return $user->hasRole(
            UserRole::AdminIt,
            UserRole::AdminTu,
            UserRole::Manajemen,
            UserRole::Keuangan,
            UserRole::TimKelas
        );
    }

    public function view(Profile $user, AttendanceAuditLog $log): bool
    {
        if ($user->hasRole(UserRole::AdminIt, UserRole::AdminTu, UserRole::Manajemen, UserRole::Keuangan)) {
            return true;
        }

        if ($user->role === UserRole::TimKelas) {
            $log->loadMissing('student');

            return $log->student !== null && $user->teachesStudent($log->student);
        }

        // UKS & Orang Tua ditolak mengakses audit log administratif
        return false;
    }
}
