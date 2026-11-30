<?php

namespace App\Enums;

enum UksFollowupStatus: string
{
    case TidakPerlu = 'tidak_perlu';
    case PerluPemantauan = 'perlu_pemantauan';
    case DalamPenanganan = 'dalam_penanganan';
    case SudahDitangani = 'sudah_ditangani';
}
