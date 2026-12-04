<?php

namespace App\Models;

use App\Enums\AcademicPhase;
use App\Models\Concerns\UsesUuidPrimaryKey;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;

class SchoolClass extends Model
{
    use UsesUuidPrimaryKey;

    protected $table = 'classes';

    protected $fillable = [
        'academic_year_id',
        'code',
        'name',
        'grade_level',
        'phase',
        'homeroom_teacher_name',
        'homeroom_phone',
        'class_team',
        'school_start_time',
        'school_end_time',
        'is_active',
    ];

    protected function casts(): array
    {
        return [
            'grade_level' => 'integer',
            'phase' => AcademicPhase::class,
            'is_active' => 'boolean',
            'created_at' => 'datetime',
            'updated_at' => 'datetime',
        ];
    }

    public function academicYear(): BelongsTo
    {
        return $this->belongsTo(AcademicYear::class, 'academic_year_id');
    }

    public function students(): HasMany
    {
        return $this->hasMany(Student::class, 'class_id');
    }

    public function teacherLinks(): HasMany
    {
        return $this->hasMany(ClassTeacher::class, 'class_id');
    }

    public function teachers(): BelongsToMany
    {
        return $this->belongsToMany(Profile::class, 'class_teachers', 'class_id', 'teacher_id')
            ->withPivot(['id', 'is_homeroom', 'assigned_at']);
    }
}
