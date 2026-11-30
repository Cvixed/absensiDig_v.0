<?php

namespace App\Enums;

enum UserRole: string
{
    case AdminIt = 'admin_it';
    case AdminTu = 'admin_tu';
    case Manajemen = 'manajemen';
    case TimKelas = 'tim_kelas';
    case Keuangan = 'keuangan';
    case Uks = 'uks';
    case OrangTua = 'orang_tua';

    public function label(): string
    {
        return match ($this) {
            self::AdminIt => 'Admin IT',
            self::AdminTu => 'Admin TU',
            self::Manajemen => 'Manajemen Sekolah',
            self::TimKelas => 'Tim Kelas / Wali Kelas',
            self::Keuangan => 'Keuangan & Notifikasi WA',
            self::Uks => 'Petugas UKS',
            self::OrangTua => 'Orang Tua / Wali',
        };
    }

    public function isStaffOperational(): bool
    {
        return in_array($this, [
            self::AdminIt,
            self::AdminTu,
            self::Manajemen,
            self::TimKelas,
            self::Keuangan,
        ], true);
    }
}
