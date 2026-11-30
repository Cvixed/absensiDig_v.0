<?php

namespace Tests\Support;

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

trait CreatesTestSchema
{
    protected function setUpSupabaseTestSchema(): void
    {
        Schema::dropAllTables();

        Schema::create('profiles', function (Blueprint $table): void {
            $table->uuid('id')->primary();
            $table->string('full_name');
            $table->string('email')->unique()->nullable();
            $table->string('phone')->nullable();
            $table->string('role')->default('orang_tua');
            $table->string('nip')->unique()->nullable();
            $table->string('unit')->nullable();
            $table->string('avatar_url')->nullable();
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });

        Schema::create('academic_years', function (Blueprint $table): void {
            $table->uuid('id')->primary();
            $table->string('code')->unique();
            $table->string('name');
            $table->unsignedSmallInteger('semester')->default(1);
            $table->date('start_date');
            $table->date('end_date');
            $table->boolean('is_active')->default(false);
            $table->timestamps();
        });

        Schema::create('classes', function (Blueprint $table): void {
            $table->uuid('id')->primary();
            $table->uuid('academic_year_id');
            $table->string('code');
            $table->string('name');
            $table->unsignedSmallInteger('grade_level');
            $table->string('phase');
            $table->string('school_start_time')->default('07:00:00');
            $table->string('school_end_time')->default('14:00:00');
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });

        Schema::create('class_teachers', function (Blueprint $table): void {
            $table->uuid('id')->primary();
            $table->uuid('class_id');
            $table->uuid('teacher_id');
            $table->boolean('is_homeroom')->default(true);
            $table->timestamp('assigned_at')->nullable();
            $table->timestamp('created_at')->nullable();
        });

        Schema::create('students', function (Blueprint $table): void {
            $table->uuid('id')->primary();
            $table->string('nis')->unique();
            $table->string('nisn')->unique()->nullable();
            $table->string('qr_token')->unique();
            $table->string('full_name');
            $table->string('gender', 1);
            $table->date('birth_date')->nullable();
            $table->uuid('class_id');
            $table->text('medical_notes')->nullable();
            $table->string('emergency_contact_name')->nullable();
            $table->string('emergency_contact_phone')->nullable();
            $table->boolean('is_active')->default(true);
            $table->string('imported_batch_id')->nullable();
            $table->timestamps();
        });

        Schema::create('student_parents', function (Blueprint $table): void {
            $table->uuid('id')->primary();
            $table->uuid('student_id');
            $table->uuid('parent_id');
            $table->string('relationship')->default('wali');
            $table->boolean('is_primary_contact')->default(true);
            $table->boolean('receive_whatsapp')->default(true);
            $table->timestamp('created_at')->nullable();
        });

        Schema::create('academic_calendar', function (Blueprint $table): void {
            $table->uuid('id')->primary();
            $table->uuid('academic_year_id');
            $table->date('event_date');
            $table->string('title');
            $table->text('description')->nullable();
            $table->string('event_type');
            $table->boolean('is_school_day')->default(false);
            $table->string('applies_to_phase')->nullable();
            $table->uuid('created_by')->nullable();
            $table->timestamps();
        });

        Schema::create('attendances', function (Blueprint $table): void {
            $table->uuid('id')->primary();
            $table->uuid('student_id');
            $table->uuid('class_id');
            $table->uuid('academic_year_id');
            $table->date('attendance_date');
            $table->string('status');
            $table->timestamp('check_in_time')->nullable();
            $table->timestamp('check_out_time')->nullable();
            $table->integer('late_minutes')->default(0);
            $table->string('input_method')->default('manual');
            $table->text('notes')->nullable();
            $table->text('health_notes')->nullable();
            $table->string('uks_followup_status')->default('tidak_perlu');
            $table->text('uks_followup_notes')->nullable();
            $table->uuid('recorded_by')->nullable();
            $table->uuid('updated_by')->nullable();
            $table->text('correction_reason')->nullable();
            $table->timestamps();
        });

        Schema::create('attendance_audit_logs', function (Blueprint $table): void {
            $table->uuid('id')->primary();
            $table->uuid('attendance_id');
            $table->uuid('student_id');
            $table->date('attendance_date');
            $table->string('action');
            $table->uuid('changed_by')->nullable();
            $table->string('changed_by_role')->nullable();
            $table->timestamp('changed_at')->nullable();
            $table->string('old_status')->nullable();
            $table->string('new_status')->nullable();
            $table->text('old_data')->nullable();
            $table->text('new_data')->nullable();
            $table->text('correction_reason')->nullable();
        });

        Schema::create('parent_notifications', function (Blueprint $table): void {
            $table->uuid('id')->primary();
            $table->uuid('student_id');
            $table->uuid('parent_id')->nullable();
            $table->uuid('attendance_id')->nullable();
            $table->string('notification_type');
            $table->string('channel')->default('whatsapp');
            $table->string('recipient_phone')->nullable();
            $table->string('title');
            $table->text('message_body');
            $table->string('status')->default('pending');
            $table->uuid('triggered_by')->nullable();
            $table->timestamp('sent_at')->nullable();
            $table->text('error_message')->nullable();
            $table->text('metadata')->nullable();
            $table->timestamps();
        });
    }
}
