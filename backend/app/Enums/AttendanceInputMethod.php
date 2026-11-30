<?php

namespace App\Enums;

enum AttendanceInputMethod: string
{
    case Manual = 'manual';
    case QrCode = 'qr_code';
}
