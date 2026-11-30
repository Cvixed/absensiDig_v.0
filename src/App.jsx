import React from 'react';
import { Loader2 } from 'lucide-react';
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
import ParentPortalModule from './modules/ParentPortalModule';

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
    if (currentRole.isParentPortal) {
      return <ParentPortalModule />;
    }

    if (profile.role === 'uks') {
      return <RaportModule />;
    }

    switch (activeModule) {
      case 'absensi_harian':
        return <AttendanceInputModule />;
      case 'export_csv':
        return <CsvExportModule />;
      case 'rekap_bulanan':
        return <MonthlyRecapModule />;
      case 'weekly_report':
        return <WeeklyReportModule />;
      case 'rapor_report':
        return <RaportModule />;
      case 'audit_log':
        return <AuditLogModule />;
      case 'teachers':
        return <TeacherManagementModule />;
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
    <AuthProvider>
      <SchoolProvider>
        <AuthenticatedApp />
      </SchoolProvider>
    </AuthProvider>
  );
}
