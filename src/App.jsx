import React from 'react';
import { Loader2 } from 'lucide-react';
import { ThemeProvider } from './context/ThemeContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import { SchoolProvider, useSchool } from './context/SchoolContext';
import ToastStack from './components/ToastStack';
import AppLayout from './components/AppLayout';
import LoginPage from './modules/LoginPage';
import AttendanceInputModule from './modules/AttendanceInputModule';
import CsvExportModule from './modules/CsvExportModule';
import MonthlyRecapModule from './modules/MonthlyRecapModule';
import WeeklyReportModule from './modules/WeeklyReportModule';
import RaportModule from './modules/RaportModule';
import AuditLogModule from './modules/AuditLogModule';
import TeacherManagementModule from './modules/TeacherManagementModule';
import ScheduleSettingsModule from './modules/ScheduleSettingsModule';
import ParentPortalModule from './modules/ParentPortalModule';
import AcademicCalendarModule from './modules/AcademicCalendarModule';

function AuthenticatedApp() {
  const { profile, authLoading } = useAuth();
  const { activeModule, currentRole, toasts, dismissToast, addToast } = useSchool();

  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex flex-col items-center justify-center gap-3 p-6 text-slate-600">
        <Loader2 className="w-8 h-8 animate-spin text-[#0099A8]" aria-hidden="true" />
        <p className="text-sm font-semibold">Memuat sesi Portal Kehadiran Sekolah Binekas...</p>
      </div>
    );
  }

  if (!profile) {
    return (
      <>
        <LoginPage onNotify={addToast} />
        <ToastStack toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  const renderActiveModule = () => {
    if (activeModule === 'academic_calendar') {
      return <AcademicCalendarModule />;
    }

    if (currentRole.isParentPortal) {
      return activeModule === 'rapor_report' ? <RaportModule /> : <ParentPortalModule />;
    }

    if (profile.role === 'uks') {
      return <RaportModule />;
    }

    switch (activeModule) {
      case 'absensi_harian':
        return <AttendanceInputModule />;
      case 'export_csv':
      case 'export_csv_harian':
        return currentRole.canExportImportCsv ? (
          <CsvExportModule key="harian" scope="harian" />
        ) : (
          <AttendanceInputModule />
        );
      case 'rekap_bulanan':
        return <MonthlyRecapModule />;
      case 'export_csv_bulanan':
        return currentRole.canExportImportCsv ? (
          <CsvExportModule key="bulanan" scope="bulanan" />
        ) : (
          <MonthlyRecapModule />
        );
      case 'weekly_report':
        return <WeeklyReportModule />;
      case 'export_csv_mingguan':
        return currentRole.canExportImportCsv ? (
          <CsvExportModule key="mingguan" scope="mingguan" />
        ) : (
          <WeeklyReportModule />
        );
      case 'rapor_report':
        return currentRole.canAccessRaport ? <RaportModule /> : <AttendanceInputModule />;
      case 'audit_log':
        return currentRole.canViewAuditLogs ? <AuditLogModule /> : <AttendanceInputModule />;
      case 'teachers':
        return <TeacherManagementModule />;
      case 'schedule_settings':
        return <ScheduleSettingsModule />;
      case 'parent_portal':
        return <ParentPortalModule />;
      default:
        return <AttendanceInputModule />;
    }
  };

  return (
    <>
      <AppLayout>{renderActiveModule()}</AppLayout>
      <ToastStack toasts={toasts} onDismiss={dismissToast} />
    </>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <SchoolProvider>
          <AuthenticatedApp />
        </SchoolProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
