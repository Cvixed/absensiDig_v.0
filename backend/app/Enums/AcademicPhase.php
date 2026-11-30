<?php

namespace App\Enums;

enum AcademicPhase: string
{
    case Paud = 'paud';
    case FaseA = 'fase_a';
    case FaseB = 'fase_b';
    case FaseC = 'fase_c';
    case FaseD = 'fase_d';

    public function label(): string
    {
        return match ($this) {
            self::Paud => 'PAUD',
            self::FaseA => 'Fase A (Kelas 1–2)',
            self::FaseB => 'Fase B (Kelas 3–4)',
            self::FaseC => 'Fase C (Kelas 5–6)',
            self::FaseD => 'Fase D (Kelas 7–9)',
        };
    }
}
