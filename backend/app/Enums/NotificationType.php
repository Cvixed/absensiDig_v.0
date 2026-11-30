<?php

namespace App\Enums;

enum NotificationType: string
{
    case AbsenceAlert = 'absence_alert';
    case LateAlert = 'late_alert';
    case WeeklyReport = 'weekly_report';
    case HealthNotice = 'health_notice';
    case General = 'general';
}
