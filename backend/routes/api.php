<?php

use App\Http\Controllers\Api\V1\AdminUserController;
use App\Http\Controllers\Api\V1\AttendanceController;
use App\Http\Controllers\Api\V1\AuditController;
use App\Http\Controllers\Api\V1\HealthController;
use App\Http\Controllers\Api\V1\MasterDataController;
use App\Http\Controllers\Api\V1\NotificationController;
use App\Http\Controllers\Api\V1\ProfileController;
use App\Http\Controllers\Api\V1\ReportController;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->group(function (): void {
    Route::get('/health', HealthController::class)->name('api.v1.health');

    Route::middleware('auth.supabase')->group(function (): void {
        Route::get('/me', [ProfileController::class, 'me'])->name('api.v1.me');

        // Master Data
        Route::get('/academic-years/active', [MasterDataController::class, 'activeAcademicYear']);
        Route::get('/classes', [MasterDataController::class, 'classes']);
        Route::get('/students', [MasterDataController::class, 'students']);
        Route::get('/academic-calendar', [MasterDataController::class, 'academicCalendar']);
        Route::post('/students/import', [MasterDataController::class, 'importStudents'])
            ->middleware('role:admin_it,admin_tu');

        // Absensi & QR Scan
        Route::get('/attendances', [AttendanceController::class, 'index']);
        Route::put('/attendances/single', [AttendanceController::class, 'upsertSingle']);
        Route::post('/attendances/bulk', [AttendanceController::class, 'bulkUpsert']);
        Route::post('/attendances/scan-qr', [AttendanceController::class, 'scanQr'])
            ->middleware('role:admin_it,admin_tu,tim_kelas');

        // Laporan, UKS & PDF Rapor
        Route::get('/reports/monthly', [ReportController::class, 'monthly']);
        Route::get('/reports/weekly', [ReportController::class, 'weekly']);
        Route::get('/reports/late-alerts', [ReportController::class, 'lateAlerts']);
        Route::get('/reports/health-summary', [ReportController::class, 'healthSummary']);
        Route::patch('/uks/followup/{attendanceId}', [ReportController::class, 'updateUksFollowUp']);
        Route::get('/reports/raport/{studentId}/pdf', [ReportController::class, 'exportRaportPdf']);

        // Audit Log (Non-UKS & Non-Orang Tua)
        Route::get('/audit-logs', [AuditController::class, 'index']);

        // Notifikasi Orang Tua (WA Queue)
        Route::get('/notifications', [NotificationController::class, 'index']);
        Route::post('/notifications/send', [NotificationController::class, 'send']);

        // Manajemen Akun (Khusus Admin IT)
        Route::prefix('/admin/users')->middleware('role:admin_it')->group(function (): void {
            Route::get('/', [AdminUserController::class, 'index']);
            Route::post('/', [AdminUserController::class, 'store']);
            Route::patch('/{id}', [AdminUserController::class, 'update']);
            Route::patch('/{id}/toggle-active', [AdminUserController::class, 'toggleActive']);
        });
    });
});
