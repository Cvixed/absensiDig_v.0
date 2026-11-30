<?php

namespace App\Policies;

use App\Enums\UserRole;
use App\Models\Profile;
use App\Models\Student;

class ReportPolicy
{
    /**
     * Rekap mingguan, bulanan, dan peringatan keterlambatan operasional.
     * Diblokir untuk UKS (fokus kesehatan) dan orang_tua (gunakan portal anak).
     */
    public function viewOperationalReports(Profile $user, ?string $classId = null): bool
    {
        if ($user->hasRole(UserRole::AdminIt, UserRole::AdminTu, UserRole::Manajemen, UserRole::Keuangan)) {
            return true;
        }

        if ($user->role === UserRole::TimKelas) {
            return $classId !== null ? $user->teachesClass($classId) : true;
        }

        return false;
    }

    /**
     * Ringkasan kesehatan siswa (v_student_health_summary).
     */
    public function viewHealthSummary(Profile $user): bool
    {
        return $user->hasRole(
            UserRole::Uks,
            UserRole::AdminIt,
            UserRole::AdminTu,
            UserRole::Manajemen
        );
    }

    /**
     * Laporan / Rapor kehadiran per siswa.
     */
    public function viewStudentReport(Profile $user, Student $student): bool
    {
        if ($user->hasRole(UserRole::AdminIt, UserRole::AdminTu, UserRole::Manajemen, UserRole::Keuangan)) {
            return true;
        }

        return match ($user->role) {
            UserRole::TimKelas => $user->teachesStudent($student),
            UserRole::OrangTua => $user->isParentOfStudent((string) $student->id),
            default => false,
        };
    }
}
