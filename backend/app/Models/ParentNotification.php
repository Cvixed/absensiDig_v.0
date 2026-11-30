<?php

namespace App\Models;

use App\Enums\NotificationChannel;
use App\Enums\NotificationStatus;
use App\Enums\NotificationType;
use App\Models\Concerns\UsesUuidPrimaryKey;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ParentNotification extends Model
{
    use UsesUuidPrimaryKey;

    protected $table = 'parent_notifications';

    protected $fillable = [
        'student_id',
        'parent_id',
        'attendance_id',
        'notification_type',
        'channel',
        'recipient_phone',
        'title',
        'message_body',
        'status',
        'triggered_by',
        'sent_at',
        'error_message',
        'metadata',
    ];

    protected function casts(): array
    {
        return [
            'notification_type' => NotificationType::class,
            'channel' => NotificationChannel::class,
            'status' => NotificationStatus::class,
            'sent_at' => 'datetime',
            'metadata' => 'array',
            'created_at' => 'datetime',
            'updated_at' => 'datetime',
        ];
    }

    public function student(): BelongsTo
    {
        return $this->belongsTo(Student::class, 'student_id');
    }

    public function parentProfile(): BelongsTo
    {
        return $this->belongsTo(Profile::class, 'parent_id');
    }

    public function attendance(): BelongsTo
    {
        return $this->belongsTo(Attendance::class, 'attendance_id');
    }

    public function triggerUser(): BelongsTo
    {
        return $this->belongsTo(Profile::class, 'triggered_by');
    }
}
