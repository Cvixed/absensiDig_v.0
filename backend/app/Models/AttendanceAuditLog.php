<?php

namespace App\Models;

use App\Enums\AttendanceStatus;
use App\Enums\AuditAction;
use App\Enums\UserRole;
use App\Models\Concerns\UsesUuidPrimaryKey;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class AttendanceAuditLog extends Model
{
    use UsesUuidPrimaryKey;

    public $timestamps = false;

    protected $table = 'attendance_audit_logs';

    protected $fillable = [
        'attendance_id',
        'student_id',
        'attendance_date',
        'action',
        'changed_by',
        'changed_by_role',
        'changed_at',
        'old_status',
        'new_status',
        'old_data',
        'new_data',
        'correction_reason',
    ];

    protected function casts(): array
    {
        return [
            'attendance_date' => 'date',
            'action' => AuditAction::class,
            'changed_by_role' => UserRole::class,
            'changed_at' => 'datetime',
            'old_status' => AttendanceStatus::class,
            'new_status' => AttendanceStatus::class,
            'old_data' => 'array',
            'new_data' => 'array',
        ];
    }

    public function student(): BelongsTo
    {
        return $this->belongsTo(Student::class, 'student_id');
    }

    public function actor(): BelongsTo
    {
        return $this->belongsTo(Profile::class, 'changed_by');
    }
}
