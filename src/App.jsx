import React, { useState, useMemo } from 'react';
import {
  BookOpenCheck,
  Lock,
  Unlock,
  ShieldCheck,
  ClipboardList,
  BarChart3,
  CalendarDays,
  FileText,
  KeyRound,
  UserCog
} from 'lucide-react';
import { ROLES } from './constants/schoolConfig';
import { DEFAULT_TODAY, getCurrentTimeWIB } from './utils/formatters';
import { INITIAL_STUDENTS, INITIAL_DAILY_ATTENDANCE } from './data/mockAttendance';
import ToastStack from './components/ToastStack';
import AttendanceInputModule from './modules/AttendanceInputModule';
import MonthlyRecapModule from './modules/MonthlyRecapModule';
import WeeklyReportModule from './modules/WeeklyReportModule';
import RestrictedRaporModule from './modules/RestrictedRaporModule';
import RbacAndLaravelModule from './modules/RbacAndLaravelModule';

const NAV_ITEMS = [
  {
    id: 'absensi',
    step: '1–2',
    label: 'Input Absensi',
    short: 'Absensi',
    icon: ClipboardList,
    restricted: false
  },
  {
    id: 'rekap_bulanan',
    step: '3',
    label: 'Rekap Bulanan',
    short: 'Bulanan',
    icon: BarChart3,
    restricted: false
  },
  {
    id: 'weekly_report',
    step: '4A',
    label: 'Weekly Report',
    short: 'Weekly',
    icon: CalendarDays,
    restricted: false
  },
  {
    id: 'rapor_report',
    step: '4B–5',
    label: 'Rapor / Report',
    short: 'Rapor',
    icon: FileText,
    restricted: true
  },
  {
    id: 'rbac_guide',
    step: '6',
    label: 'RBAC & Laravel',
    short: 'RBAC',
    icon: KeyRound,
    restricted: false
  }
];

export default function App() {
  const [activeModule, setActiveModule] = useState('absensi');
  const [activeRoleId, setActiveRoleId] = useState('guru');
  const [selectedDate, setSelectedDate] = useState(DEFAULT_TODAY);

  // State Terpusat (Single Source of Truth frontend, siap disambungkan ke backend TBA)
  const [students] = useState(INITIAL_STUDENTS);
  const [attendanceByDate, setAttendanceByDate] = useState(INITIAL_DAILY_ATTENDANCE);
  const [uksFollowUps, setUksFollowUps] = useState({});
  const [toasts, setToasts] = useState([]);

  const currentRole = useMemo(
    () => ROLES.find((r) => r.id === activeRoleId) || ROLES[0],
    [activeRoleId]
  );

  const addToast = (type, title, message = '') => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev.slice(-2), { id, type, title, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  };

  const dismissToast = (id) => setToasts((prev) => prev.filter((t) => t.id !== id));

  const currentDailyRecords = useMemo(
    () => attendanceByDate[selectedDate] || {},
    [attendanceByDate, selectedDate]
  );

  const monthlyAggregates = useMemo(() => {
    return students.map((s) => {
      const base = s.priorMonth;
      const todayRec = currentDailyRecords[s.nisn];

      let hadir = base.hadir;
      let terlambat = base.terlambat;
      let lateMinutes = base.lateMinutes;
      let sakit = base.sakit;
      let izin = base.izin;
      let alfa = base.alfa;
      const healthNotes = [...base.healthNotes];
      let todayRecorded = 0;

      if (todayRec && todayRec.status !== 'Belum Diabsen') {
        todayRecorded = 1;
        if (todayRec.status === 'Hadir') hadir += 1;
        else if (todayRec.status === 'Terlambat') {
          terlambat += 1;
          lateMinutes += todayRec.lateMinutes || 10;
        } else if (todayRec.status === 'Sakit') {
          sakit += 1;
          if (todayRec.healthNote) healthNotes.unshift(`${todayRec.healthNote} (${selectedDate})`);
        } else if (todayRec.status === 'Izin') izin += 1;
        else if (todayRec.status === 'Alfa') alfa += 1;
      }

      const totalDays = 19 + todayRecorded;
      const pct = totalDays > 0 ? Math.round(((hadir + terlambat) / totalDays) * 100) : 0;

      return {
        ...s,
        hadir,
        terlambat,
        lateMinutes,
        sakit,
        izin,
        alfa,
        totalDays,
        pct,
        healthNotes,
        uksStatus: base.uksStatus,
        todayStatus: todayRec?.status || 'Belum Diabsen'
      };
    });
  }, [students, currentDailyRecords, selectedDate]);

  const handleSwitchRole = (roleId) => {
    const nextRole = ROLES.find((r) => r.id === roleId);
    if (!nextRole) return;
    setActiveRoleId(roleId);
    addToast(
      nextRole.canAccessRestricted ? 'info' : 'warning',
      `Peran Aktif: ${nextRole.label}`,
      nextRole.canAccessRestricted
        ? 'Memiliki otorisasi akses terbatas ke 3 komponen Rapor/Report.'
        : 'Akses standar. Komponen Rapor/Report (Kesehatan, Keterlambatan, Dinas) terkunci oleh RBAC.'
    );
  };

  const handleUpdateRecord = (dateIso, nisn, patch) => {
    setAttendanceByDate((prev) => {
      const dateMap = prev[dateIso] || {};
      const existing = dateMap[nisn] || {
        status: 'Belum Diabsen',
        lateMinutes: 0,
        healthNote: '',
        note: '',
        time: '-'
      };
      return {
        ...prev,
        [dateIso]: {
          ...dateMap,
          [nisn]: { ...existing, ...patch }
        }
      };
    });
  };

  const handleMarkClassPresent = (dateIso, nisnList) => {
    const now = getCurrentTimeWIB();
    setAttendanceByDate((prev) => {
      const dateMap = { ...(prev[dateIso] || {}) };
      nisnList.forEach((nisn) => {
        const ex = dateMap[nisn];
        dateMap[nisn] = {
          status: 'Hadir',
          lateMinutes: 0,
          healthNote: '',
          note: ex?.note || '',
          time: ex?.time && ex.time !== '-' ? ex.time : now
        };
      });
      return { ...prev, [dateIso]: dateMap };
    });
    addToast('success', 'Semua Siswa Ditandai Hadir', `${nisnList.length} siswa pada daftar aktif diperbarui menjadi Hadir.`);
  };

  const handleCommitCsvImport = (dateIso, validRows) => {
    const now = getCurrentTimeWIB();
    setAttendanceByDate((prev) => {
      const dateMap = { ...(prev[dateIso] || {}) };
      validRows.forEach((r) => {
        dateMap[r.nisn] = {
          status: r.status,
          lateMinutes: r.lateMinutes || 0,
          healthNote: r.healthNote || '',
          note: r.note || '',
          time: now
        };
      });
      return { ...prev, [dateIso]: dateMap };
    });
    addToast(
      'success',
      'Import CSV Berhasil Disimpan',
      `${validRows.length} data absensi masuk ke sistem dan otomatis memperbarui Rekap Bulanan, Weekly Report, & Rapor.`
    );
  };

  const handleToggleUksStatus = (nisn, name, nextStatus) => {
    setUksFollowUps((prev) => ({ ...prev, [nisn]: nextStatus }));
    addToast('success', 'Status UKS Diperbarui', `${name} kini berstatus "${nextStatus}".`);
  };

  const renderActiveModule = () => {
    switch (activeModule) {
      case 'absensi':
        return (
          <AttendanceInputModule
            currentRole={currentRole}
            students={students}
            selectedDate={selectedDate}
            setSelectedDate={setSelectedDate}
            dailyRecords={currentDailyRecords}
            onUpdateRecord={handleUpdateRecord}
            onMarkClassPresent={handleMarkClassPresent}
            onCommitCsvImport={handleCommitCsvImport}
            onNotify={addToast}
          />
        );
      case 'rekap_bulanan':
        return <MonthlyRecapModule monthlyAggregates={monthlyAggregates} onNotify={addToast} />;
      case 'weekly_report':
        return (
          <WeeklyReportModule
            students={students}
            dailyRecords={currentDailyRecords}
            onNotify={addToast}
          />
        );
      case 'rapor_report':
        return (
          <RestrictedRaporModule
            currentRole={currentRole}
            monthlyAggregates={monthlyAggregates}
            uksFollowUps={uksFollowUps}
            onToggleUksStatus={handleToggleUksStatus}
            onSwitchRole={handleSwitchRole}
            onBackToAttendance={() => setActiveModule('absensi')}
            onNotify={addToast}
          />
        );
      case 'rbac_guide':
        return (
          <RbacAndLaravelModule
            currentRole={currentRole}
            onNavigateModule={setActiveModule}
            onSwitchRole={handleSwitchRole}
          />
        );
      default:
        return null;
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 font-sans flex">
      {/* SIDEBAR DESKTOP */}
      <aside className="hidden lg:flex lg:flex-col lg:w-72 lg:fixed lg:inset-y-0 bg-white border-r border-slate-200 z-30">
        <div className="h-16 px-5 flex items-center gap-3 border-b border-slate-100">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-600 to-indigo-700 text-white flex items-center justify-center shadow-xs shrink-0">
            <BookOpenCheck className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="font-extrabold text-slate-800 text-sm leading-tight truncate">
              SiHadir <span className="text-indigo-600">SD Bhinekas</span>
            </p>
            <p className="text-[11px] text-slate-500 truncate">
              PIC: Pak Restu • Telkom Univ
            </p>
          </div>
        </div>

        <nav className="flex-1 px-3.5 py-4 space-y-1.5 overflow-y-auto" aria-label="Menu Utama">
          <p className="px-3 text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-2">
            Alur Digitalisasi Absensi
          </p>
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeModule === item.id;
            const isLocked = item.restricted && !currentRole.canAccessRestricted;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveModule(item.id)}
                className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                  active
                    ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-200'
                    : isLocked
                    ? 'text-slate-500 hover:bg-rose-50 hover:text-rose-700'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`w-8 text-center py-0.5 rounded-md text-[10px] font-extrabold shrink-0 ${
                      active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    {item.step}
                  </span>
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </div>
                {item.restricted && (
                  isLocked ? (
                    <Lock className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-rose-200' : 'text-rose-500'}`} />
                  ) : (
                    <ShieldCheck className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-emerald-300' : 'text-emerald-600'}`} />
                  )
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-100 bg-slate-50/70">
          <div className="bg-white rounded-2xl p-3.5 border border-slate-200/80 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold border ${currentRole.badgeClass}`}>
                <span className={`w-2 h-2 rounded-full ${currentRole.dotClass}`} />
                {currentRole.label}
              </span>
              {currentRole.canAccessRestricted ? (
                <Unlock className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <Lock className="w-3.5 h-3.5 text-rose-500" />
              )}
            </div>
            <div>
              <p className="text-xs font-bold text-slate-800 truncate">{currentRole.userName}</p>
              <p className="text-[11px] text-slate-500 truncate">{currentRole.unit}</p>
            </div>
          </div>
        </div>
      </aside>

      {/* KONTEN UTAMA + TOPBAR RBAC */}
      <div className="flex-1 lg:pl-72 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200">
          <div className="px-4 sm:px-6 py-3 flex flex-col md:flex-row md:items-center justify-between gap-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 lg:hidden">
                <div className="w-8 h-8 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
                  <BookOpenCheck className="w-4 h-4" />
                </div>
                <div>
                  <p className="font-extrabold text-slate-800 text-sm leading-none">
                    SiHadir <span className="text-indigo-600">SD Bhinekas</span>
                  </p>
                  <p className="text-[10px] text-slate-500 mt-0.5">PIC: Pak Restu • Telkom Univ</p>
                </div>
              </div>

              <div className="hidden lg:flex items-center gap-2">
                <span className="text-xs font-bold text-slate-400">Simulasi RBAC:</span>
                <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-extrabold border ${currentRole.badgeClass}`}>
                  <UserCog className="w-3.5 h-3.5" />
                  {currentRole.label}
                </span>
              </div>

              <span className={`lg:hidden inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-extrabold border ${currentRole.badgeClass}`}>
                {currentRole.canAccessRestricted ? <Unlock className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                {currentRole.shortLabel}
              </span>
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 md:pb-0">
              <span className="text-[11px] font-bold text-slate-400 mr-1 hidden xl:inline whitespace-nowrap">
                Ganti Peran:
              </span>
              {ROLES.map((role) => {
                const active = activeRoleId === role.id;
                return (
                  <button
                    key={role.id}
                    type="button"
                    onClick={() => handleSwitchRole(role.id)}
                    className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold whitespace-nowrap border transition cursor-pointer ${
                      active
                        ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {role.label}
                  </button>
                );
              })}
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 pb-24 lg:pb-10 max-w-6xl w-full mx-auto">
          {renderActiveModule()}
        </main>
      </div>

      {/* BOTTOM NAVIGATION BAR (MOBILE) */}
      <nav
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 px-1.5 py-1.5 grid grid-cols-5 gap-1 shadow-lg"
        aria-label="Navigasi Mobile"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeModule === item.id;
          const isLocked = item.restricted && !currentRole.canAccessRestricted;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveModule(item.id)}
              className={`relative flex flex-col items-center justify-center py-1.5 rounded-xl text-[10px] font-bold transition cursor-pointer ${
                active ? 'text-indigo-700 bg-indigo-50' : 'text-slate-500'
              }`}
            >
              <div className="relative">
                <Icon className="w-4 h-4 mb-0.5" />
                {isLocked && (
                  <Lock className="w-2.5 h-2.5 text-rose-500 absolute -top-1 -right-2" />
                )}
              </div>
              <span className="truncate max-w-full">{item.short}</span>
            </button>
          );
        })}
      </nav>

      <ToastStack toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
