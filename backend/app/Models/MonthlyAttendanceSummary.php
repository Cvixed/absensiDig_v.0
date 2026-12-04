<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class MonthlyAttendanceSummary extends Model
{
    protected $table = 'monthly_attendance_summaries';

    protected $fillable = [
        'academic_year',
        'semester',
        'month_number',
        'month_name',
        'year',
        'class_name',
        'class_id',
        'student_count',
        'total_sakit',
        'total_izin',
        'total_alpa',
        'attendance_percentage',
    ];

    protected function casts(): array
    {
        return [
            'semester' => 'integer',
            'month_number' => 'integer',
            'year' => 'integer',
            'student_count' => 'integer',
            'total_sakit' => 'integer',
            'total_izin' => 'integer',
            'total_alpa' => 'integer',
            'attendance_percentage' => 'decimal:2',
        ];
    }

    public function schoolClass(): BelongsTo
    {
        return $this->belongsTo(SchoolClass::class, 'class_id');
    }
}
