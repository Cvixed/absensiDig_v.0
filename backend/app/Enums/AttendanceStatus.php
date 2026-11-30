<?php

namespace App\Enums;

enum AttendanceStatus: string
{
    case Hadir = 'hadir';
    case Terlambat = 'terlambat';
    case Sakit = 'sakit';
    case Izin = 'izin';
    case Alpa = 'alpa';
    case PulangAwal = 'pulang_awal';

    public function label(): string
    {
        return match ($this) {
            self::Hadir => 'Hadir',
            self::Terlambat => 'Terlambat',
            self::Sakit => 'Sakit',
            self::Izin => 'Izin',
            self::Alpa => 'Alpa',
            self::PulangAwal => 'Pulang Awal',
        };
    }
}
