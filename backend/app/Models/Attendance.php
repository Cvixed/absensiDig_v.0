<?php

namespace App\Models;

use App\Enums\AttendanceInputMethod;
use App\Enums\AttendanceStatus;
use App\Enums\UksFollowupStatus;
use App\Models\Concerns\UsesUuidPrimaryKey;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Attendance extends Model
{
    use UsesUuidPrimaryKey;

    protected $table = 'attendances';

    protected $fillable = [
        'student_id',
        'class_id',
        'academic_year_id',
        'attendance_date',
        'status',
        'check_in_time',
        'check_out_time',
        'late_minutes',
        'input_method',
        'notes',
        'health_notes',
        'uks_followup_status',
        'uks_followup_notes',
        'recorded_by',
        'updated_by',
        'correction_reason',
    ];

    protected function casts(): array
    {
        return [
            'attendance_date' => 'date',
            'status' => AttendanceStatus::class,
            'check_in_time' => 'datetime',
            'check_out_time' => 'datetime',
            'late_minutes' => 'integer',
            'input_method' => AttendanceInputMethod::class,
            'uks_followup_status' => UksFollowupStatus::class,
            'created_at' => 'datetime',
            'updated_at' => 'datetime',
        ];
    }

    public function student(): BelongsTo
    {
        return $this->belongsTo(Student::class, 'student_id');
    }

    public function schoolClass(): BelongsTo
    {
        return $this->belongsTo(SchoolClass::class, 'class_id');
    }

    public function academicYear(): BelongsTo
    {
        return $this->belongsTo(AcademicYear::class, 'academic_year_id');
    }

    public function recorder(): BelongsTo
    {
        return $this->belongsTo(Profile::class, 'recorded_by');
    }

    public function updater(): BelongsTo
    {
        return $this->belongsTo(Profile::class, 'updated_by');
    }

    public function isHealthRelevant(): bool
    {
        return $this->status === AttendanceStatus::Sakit
            || trim((string) $this->health_notes) !== '';
    }
}
