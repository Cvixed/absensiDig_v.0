<?php

namespace App\Providers;

use App\Models\Attendance;
use App\Models\AttendanceAuditLog;
use App\Models\ParentNotification;
use App\Models\Profile;
use App\Models\Student;
use App\Policies\AttendancePolicy;
use App\Policies\AuditLogPolicy;
use App\Policies\NotificationPolicy;
use App\Policies\ProfilePolicy;
use App\Policies\ReportPolicy;
use App\Policies\StudentPolicy;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        //
    }

    public function boot(): void
    {
        Gate::policy(Profile::class, ProfilePolicy::class);
        Gate::policy(Student::class, StudentPolicy::class);
        Gate::policy(Attendance::class, AttendancePolicy::class);
        Gate::policy(AttendanceAuditLog::class, AuditLogPolicy::class);
        Gate::policy(ParentNotification::class, NotificationPolicy::class);

        Gate::define('reports.operational', [ReportPolicy::class, 'viewOperationalReports']);
        Gate::define('reports.health', [ReportPolicy::class, 'viewHealthSummary']);
        Gate::define('reports.student', [ReportPolicy::class, 'viewStudentReport']);
    }
}
