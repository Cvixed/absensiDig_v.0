<?php

namespace App\Enums;

enum CalendarEventType: string
{
    case LiburNasional = 'libur_nasional';
    case CutiBersama = 'cuti_bersama';
    case LiburSekolah = 'libur_sekolah';
    case KegiatanKhusus = 'kegiatan_khusus';
    case Ujian = 'ujian';
}
