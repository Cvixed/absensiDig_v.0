<?php

namespace App\Models;

use App\Enums\AcademicPhase;
use App\Enums\CalendarEventType;
use App\Models\Concerns\UsesUuidPrimaryKey;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class AcademicCalendar extends Model
{
    use UsesUuidPrimaryKey;

    protected $table = 'academic_calendar';

    protected $fillable = [
        'academic_year_id',
        'event_date',
        'title',
        'description',
        'event_type',
        'is_school_day',
        'applies_to_phase',
        'created_by',
    ];

    protected function casts(): array
    {
        return [
            'event_date' => 'date',
            'event_type' => CalendarEventType::class,
            'is_school_day' => 'boolean',
            'applies_to_phase' => AcademicPhase::class,
            'created_at' => 'datetime',
            'updated_at' => 'datetime',
        ];
    }

    public function academicYear(): BelongsTo
    {
        return $this->belongsTo(AcademicYear::class, 'academic_year_id');
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(Profile::class, 'created_by');
    }
}
