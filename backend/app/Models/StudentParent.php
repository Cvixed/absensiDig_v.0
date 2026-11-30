<?php

namespace App\Models;

use App\Models\Concerns\UsesUuidPrimaryKey;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class StudentParent extends Model
{
    use UsesUuidPrimaryKey;

    public const UPDATED_AT = null;

    protected $table = 'student_parents';

    protected $fillable = [
        'student_id',
        'parent_id',
        'relationship',
        'is_primary_contact',
        'receive_whatsapp',
    ];

    protected function casts(): array
    {
        return [
            'is_primary_contact' => 'boolean',
            'receive_whatsapp' => 'boolean',
            'created_at' => 'datetime',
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
}
