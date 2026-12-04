<?php

namespace App\Models;

use App\Models\Concerns\UsesUuidPrimaryKey;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Student extends Model
{
    use UsesUuidPrimaryKey;

    protected $table = 'students';

    protected $fillable = [
        'nis',
        'nisn',
        'qr_token',
        'full_name',
        'nickname',
        'gender',
        'birth_date',
        'class_id',
        'notes',
        'medical_notes',
        'emergency_contact_name',
        'emergency_contact_phone',
        'is_active',
        'imported_batch_id',
    ];

    protected function casts(): array
    {
        return [
            'birth_date' => 'date',
            'is_active' => 'boolean',
            'created_at' => 'datetime',
            'updated_at' => 'datetime',
        ];
    }

    public function schoolClass(): BelongsTo
    {
        return $this->belongsTo(SchoolClass::class, 'class_id');
    }

    public function parentLinks(): HasMany
    {
        return $this->hasMany(StudentParent::class, 'student_id');
    }

    public function parents(): BelongsToMany
    {
        return $this->belongsToMany(Profile::class, 'student_parents', 'student_id', 'parent_id')
            ->withPivot(['id', 'relationship', 'is_primary_contact', 'receive_whatsapp']);
    }

    public function attendances(): HasMany
    {
        return $this->hasMany(Attendance::class, 'student_id');
    }

    public function isHealthRelevant(): bool
    {
        if (trim((string) $this->medical_notes) !== '') {
            return true;
        }

        return $this->attendances()
            ->where(function ($query): void {
                $query->where('status', \App\Enums\AttendanceStatus::Sakit->value)
                    ->orWhereRaw("NULLIF(trim(COALESCE(health_notes, '')), '') IS NOT NULL");
            })
            ->exists();
    }
}
