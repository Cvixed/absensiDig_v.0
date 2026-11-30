<?php

namespace App\Models;

use App\Models\Concerns\UsesUuidPrimaryKey;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ClassTeacher extends Model
{
    use UsesUuidPrimaryKey;

    public const UPDATED_AT = null;

    protected $table = 'class_teachers';

    protected $fillable = [
        'class_id',
        'teacher_id',
        'is_homeroom',
        'assigned_at',
    ];

    protected function casts(): array
    {
        return [
            'is_homeroom' => 'boolean',
            'assigned_at' => 'datetime',
            'created_at' => 'datetime',
        ];
    }

    public function schoolClass(): BelongsTo
    {
        return $this->belongsTo(SchoolClass::class, 'class_id');
    }

    public function teacher(): BelongsTo
    {
        return $this->belongsTo(Profile::class, 'teacher_id');
    }
}
