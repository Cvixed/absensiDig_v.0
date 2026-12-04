<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('academic_years')) {
            Schema::create('academic_years', function (Blueprint $table): void {
                $table->uuid('id')->primary();
                $table->string('code')->unique();
                $table->string('name');
                $table->unsignedSmallInteger('semester')->default(1);
                $table->date('start_date');
                $table->date('end_date');
                $table->boolean('is_active')->default(true);
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('classes')) {
            Schema::create('classes', function (Blueprint $table): void {
                $table->uuid('id')->primary();
                $table->uuid('academic_year_id')->nullable();
                $table->string('code')->nullable();
                $table->string('name')->unique();
                $table->unsignedSmallInteger('grade_level');
                $table->string('phase', 20);
                $table->string('homeroom_teacher_name')->nullable();
                $table->string('homeroom_phone', 40)->nullable();
                $table->text('class_team')->nullable();
                $table->time('school_start_time')->default('07:00:00');
                $table->time('school_end_time')->default('14:00:00');
                $table->boolean('is_active')->default(true);
                $table->timestamps();
            });
        } else {
            Schema::table('classes', function (Blueprint $table): void {
                if (! Schema::hasColumn('classes', 'homeroom_teacher_name')) {
                    $table->string('homeroom_teacher_name')->nullable()->after('phase');
                }
                if (! Schema::hasColumn('classes', 'homeroom_phone')) {
                    $table->string('homeroom_phone', 40)->nullable()->after('homeroom_teacher_name');
                }
                if (! Schema::hasColumn('classes', 'class_team')) {
                    $table->text('class_team')->nullable()->after('homeroom_phone');
                }
            });
        }

        if (! Schema::hasTable('students')) {
            Schema::create('students', function (Blueprint $table): void {
                $table->uuid('id')->primary();
                $table->string('nis')->unique();
                $table->string('nisn')->nullable()->index('idx_students_nisn');
                $table->string('qr_token')->nullable()->unique();
                $table->string('full_name');
                $table->string('nickname')->nullable();
                $table->char('gender', 1);
                $table->date('birth_date')->nullable();
                $table->uuid('class_id');
                $table->text('notes')->nullable();
                $table->text('medical_notes')->nullable();
                $table->string('emergency_contact_name')->nullable();
                $table->string('emergency_contact_phone')->nullable();
                $table->boolean('is_active')->default(true);
                $table->string('imported_batch_id')->nullable();
                $table->timestamps();

                $table->foreign('class_id')->references('id')->on('classes')->restrictOnDelete();
            });
        } else {
            Schema::table('students', function (Blueprint $table): void {
                if (! Schema::hasColumn('students', 'nickname')) {
                    $table->string('nickname')->nullable()->after('full_name');
                }
                if (! Schema::hasColumn('students', 'notes')) {
                    $table->text('notes')->nullable()->after('class_id');
                }
            });
        }
    }

    public function down(): void
    {
        // Pertahankan data produksi; rollback hanya kolom tambahan bila diperlukan.
    }
};
