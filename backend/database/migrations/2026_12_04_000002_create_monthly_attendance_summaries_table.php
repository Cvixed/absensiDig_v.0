<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('monthly_attendance_summaries')) {
            Schema::create('monthly_attendance_summaries', function (Blueprint $table): void {
                $table->id();
                $table->string('academic_year', 20);
                $table->unsignedTinyInteger('semester');
                $table->unsignedTinyInteger('month_number');
                $table->string('month_name', 20);
                $table->unsignedSmallInteger('year');
                $table->string('class_name', 60);
                $table->uuid('class_id')->nullable();
                $table->unsignedSmallInteger('student_count');
                $table->unsignedSmallInteger('total_sakit')->default(0);
                $table->unsignedSmallInteger('total_izin')->default(0);
                $table->unsignedSmallInteger('total_alpa')->default(0);
                $table->decimal('attendance_percentage', 5, 2);
                $table->timestamps();

                $table->unique(
                    ['academic_year', 'semester', 'month_number', 'class_name'],
                    'uniq_monthly_summary_period_class'
                );

                if (Schema::hasTable('classes')) {
                    $table->foreign('class_id')
                        ->references('id')
                        ->on('classes')
                        ->nullOnDelete();
                }
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('monthly_attendance_summaries');
    }
};
