<?php

namespace App\Models;

use App\Enums\UserRole;
use App\Models\Concerns\UsesUuidPrimaryKey;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Foundation\Auth\User as Authenticatable;

class Profile extends Authenticatable
{
    use UsesUuidPrimaryKey;

    protected $table = 'profiles';

    protected $fillable = [
        'id',
        'full_name',
        'email',
        'phone',
        'role',
        'nip',
        'unit',
        'avatar_url',
        'is_active',
    ];

    protected function casts(): array
    {
        return [
            'role' => UserRole::class,
            'is_active' => 'boolean',
            'created_at' => 'datetime',
            'updated_at' => 'datetime',
        ];
    }

    public function classAssignments(): HasMany
    {
        return $this->hasMany(ClassTeacher::class, 'teacher_id');
    }

    public function assignedClasses(): BelongsToMany
    {
        return $this->belongsToMany(SchoolClass::class, 'class_teachers', 'teacher_id', 'class_id')
            ->withPivot(['id', 'is_homeroom', 'assigned_at']);
    }

    public function parentLinks(): HasMany
    {
        return $this->hasMany(StudentParent::class, 'parent_id');
    }

    public function linkedStudents(): BelongsToMany
    {
        return $this->belongsToMany(Student::class, 'student_parents', 'parent_id', 'student_id')
            ->withPivot(['id', 'relationship', 'is_primary_contact', 'receive_whatsapp']);
    }

    public function hasRole(UserRole ...$roles): bool
    {
        return $this->role !== null && in_array($this->role, $roles, true);
    }

    public function teachesClass(string $classId): bool
    {
        if ($this->relationLoaded('assignedClasses')) {
            return $this->assignedClasses->contains('id', $classId);
        }

        return $this->classAssignments()->where('class_id', $classId)->exists();
    }

    public function teachesStudent(Student $student): bool
    {
        return $this->teachesClass((string) $student->class_id);
    }

    public function isParentOfStudent(string $studentId): bool
    {
        if ($this->relationLoaded('linkedStudents')) {
            return $this->linkedStudents->contains('id', $studentId);
        }

        return $this->parentLinks()->where('student_id', $studentId)->exists();
    }

    public function isParentOfClass(string $classId): bool
    {
        if ($this->relationLoaded('linkedStudents')) {
            return $this->linkedStudents->contains('class_id', $classId);
        }

        return $this->linkedStudents()->where('students.class_id', $classId)->exists();
    }
}
