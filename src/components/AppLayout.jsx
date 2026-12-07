import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Menu,
  X,
  ChevronDown,
  ChevronRight,
  ChevronLeft,
  Pin,
  PinOff,
  ClipboardCheck,
  UserCheck,
  FileSpreadsheet,
  BarChart3,
  CalendarRange,
  Award,
  GraduationCap,
  History,
  HeartPulse,
  Home,
  LogOut,
  Clock,
  Plus,
  Loader2,
  Sun,
  Moon,
  CalendarDays
} from 'lucide-react';
import { useSchool } from '../context/SchoolContext';
import { useTheme } from '../context/ThemeContext';
import { getInitials } from '../utils/formatters';
import BinekasLogo from './BinekasLogo';
import MobileBottomNav from './MobileBottomNav';

const PAGE_META = {
  absensi_harian: {
    title: 'Input Kehadiran Harian',
    subtitle: 'Catat presensi manual harian atau koreksi kehadiran siswa'
  },
  export_csv: {
    title: 'Export CSV & Impor Harian',
    subtitle: 'Unduh laporan presensi harian dan impor data absensi atau master siswa'
  },
  export_csv_harian: {
    title: 'Export CSV & Impor Harian',
    subtitle: 'Unduh laporan presensi harian dan impor data absensi atau master siswa'
  },
  rekap_bulanan: {
    title: 'Rekap Bulanan',
    subtitle: 'Ringkasan akumulasi kehadiran bulanan per kelas dan fase'
  },
  export_csv_bulanan: {
    title: 'Export CSV & Impor Bulanan',
    subtitle: 'Halaman terpisah untuk ekspor rekap bulanan dan impor CSV absensi bulanan'
  },
  weekly_report: {
    title: 'Laporan Mingguan & WhatsApp',
    subtitle: 'Pemantauan mingguan dan pengiriman laporan ke orang tua siswa'
  },
  export_csv_mingguan: {
    title: 'Export CSV & Impor Mingguan',
    subtitle: 'Halaman terpisah untuk ekspor laporan mingguan dan impor CSV absensi mingguan'
  },
  rapor_report: {
    title: 'Raport & Pemantauan Siswa',
    subtitle: 'Raport cetak, tindak lanjut kesehatan UKS, peringatan terlambat, & laporan dinas'
  },
  audit_log: {
    title: 'Audit Log & Hak Akses',
    subtitle: 'Riwayat koreksi kehadiran dan cakupan peran akun aktif'
  },
  teachers: {
    title: 'Manajemen Akun & Guru',
    subtitle: 'Kelola pengguna 5 peran, wali kelas, dan status keaktifan akun'
  },
  schedule_settings: {
    title: 'Pengaturan Jam Masuk & Pulang',
    subtitle: 'Kontrol jadwal jam masuk dan pulang per kelas agar otomatis tercatat pada absensi'
  },
  academic_calendar: {
    title: 'Kalender Akademik',
    subtitle: 'Jadwal hari libur, kegiatan khusus, dan hari efektif Sekolah Binekas'
  },
  parent_portal: {
    title: 'Portal Orang Tua Siswa',
    subtitle: 'Pantau kehadiran harian, laporan mingguan, dan notifikasi ananda'
  }
};

export default function AppLayout({ children }) {
  const {
    profile,
    currentRole,
    assignedClasses,
    academicYears,
    selectedAcademicYearId,
    setSelectedAcademicYearId,
    activeAcademicYear,
    activeModule,
    setActiveModule,
    handleCreateAcademicYear,
    handleLogout
  } = useSchool();

  const { isDark, toggleTheme } = useTheme();
  const canManageAcademicYear = ['admin_it', 'manajemen'].includes(profile?.role);
  const [addTaOpen, setAddTaOpen] = useState(false);
  const [taName, setTaName] = useState('2027/2028');
  const [taSemester, setTaSemester] = useState('1');
  const [taStartDate, setTaStartDate] = useState('2027-07-12');
  const [taEndDate, setTaEndDate] = useState('2027-12-22');
  const [taIsActive, setTaIsActive] = useState(false);
  const [taSaving, setTaSaving] = useState(false);

  const updateDefaultDatesForTa = (nextName, nextSem) => {
    const m = /^(\d{4})\/(\d{4})$/.exec(String(nextName).trim());
    if (!m) return;
    const y1 = Number(m[1]);
    const y2 = Number(m[2]);
    if (String(nextSem) === '2') {
      setTaStartDate(`${y2}-01-05`);
      setTaEndDate(`${y2}-06-19`);
    } else {
      setTaStartDate(`${y1}-07-13`);
      setTaEndDate(`${y1}-12-23`);
    }
  };

  const handleSubmitNewTa = async (e) => {
    e.preventDefault();
    if (taSaving) return;
    setTaSaving(true);
    const res = await handleCreateAcademicYear({
      name: taName,
      semester: Number(taSemester),
      startDate: taStartDate,
      endDate: taEndDate,
      isActive: taIsActive
    });
    setTaSaving(false);
    if (res.ok) {
      setAddTaOpen(false);
    }
  };

  const [isHovered, setIsHovered] = useState(false);
  const [isFocusedWithin, setIsFocusedWithin] = useState(false);
  const [isPinned, setIsPinned] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  const navGroups = useMemo(() => {
    if (currentRole.isParentPortal || profile?.role === 'uks') return [];
    const groups = [];
    if (currentRole.canAccessAttendance) {
      groups.push({
        key: 'input',
        label: 'Input Absensi',
        Icon: ClipboardCheck,
        children: [
          { id: 'absensi_harian', label: 'Input Kehadiran Harian', Icon: UserCheck }
        ]
      });
    }
    if (currentRole.canAccessMonthly) {
      groups.push({
        key: 'monthly',
        label: 'Rekap Bulanan',
        Icon: BarChart3,
        children: [
          { id: 'rekap_bulanan', label: 'Lihat Rekap Bulanan', Icon: BarChart3 }
        ]
      });
    }
    if (currentRole.canAccessWeekly) {
      groups.push({
        key: 'weekly',
        label: 'Laporan Mingguan',
        Icon: CalendarRange,
        children: [
          { id: 'weekly_report', label: 'Lihat Laporan Mingguan', Icon: CalendarRange }
        ]
      });
    }
    return groups;
  }, [currentRole, profile?.role]);

  const normalizedActiveModule = activeModule;

  const [openGroups, setOpenGroups] = useState({
    input: true,
    monthly: false,
    weekly: false
  });

  useEffect(() => {
    const matched = navGroups.find((g) =>
      g.children.some((c) => c.id === normalizedActiveModule)
    );
    if (matched) {
      setOpenGroups((prev) => (prev[matched.key] ? prev : { ...prev, [matched.key]: true }));
    }
  }, [navGroups, normalizedActiveModule]);

  useEffect(() => {
    if (!mobileDrawerOpen) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setMobileDrawerOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [mobileDrawerOpen]);

  const isSidebarExpanded = isPinned || isHovered || isFocusedWithin;

  const displayName = profile?.full_name || 'Pengguna Sekolah Binekas';
  const displaySub =
    profile?.nip ||
    (assignedClasses.length > 0
      ? assignedClasses.map((c) => c.name).join(', ')
      : profile?.unit || profile?.email || '-');

  const activeMeta = PAGE_META[activeModule] || PAGE_META.absensi_harian;

  const handleSelectModule = useCallback(
    (moduleId, closeMobile = false) => {
      setActiveModule(moduleId);
      if (closeMobile) {
        setMobileDrawerOpen(false);
      }
    },
    [setActiveModule]
  );

  const handleSidebarFocus = (e) => {
    try {
      if (e.target.matches(':focus-visible')) {
        setIsFocusedWithin(true);
      }
    } catch {
      setIsFocusedWithin(true);
    }
  };

  const handleSidebarBlur = (e) => {
    if (!e.currentTarget.contains(e.relatedTarget)) {
      setIsFocusedWithin(false);
    }
  };

  const handleToggleGroup = (group, expanded, isMobile) => {
    const isGroupActive = group.children.some((c) => c.id === normalizedActiveModule);
    if (!isMobile && !expanded) {
      setIsHovered(true);
      setOpenGroups((prev) => ({ ...prev, [group.key]: true }));
      if (!isGroupActive) {
        setActiveModule(group.children[0].id);
      }
      return;
    }
    setOpenGroups((prev) => ({ ...prev, [group.key]: !prev[group.key] }));
  };

  // Menyusun daftar menu tingkat atas lainnya secara ketat berdasarkan izin RBAC peran aktif
  const primaryMenuItems = useMemo(() => {
    if (currentRole.isParentPortal) {
      return [
        { id: 'parent_portal', label: 'Portal Orang Tua', Icon: Home },
        { id: 'rapor_report', label: 'Raport & Pemantauan', Icon: Award },
        { id: 'academic_calendar', label: 'Kalender Akademik', Icon: CalendarDays }
      ];
    }

    if (profile?.role === 'uks') {
      return [
        { id: 'rapor_report', label: 'Kesehatan & UKS', Icon: HeartPulse },
        { id: 'academic_calendar', label: 'Kalender Akademik', Icon: CalendarDays }
      ];
    }

    const items = [];
    if (currentRole.canAccessRaport) {
      items.push({ id: 'rapor_report', label: 'Raport & Pemantauan', Icon: Award });
    }
    if (currentRole.canExportImportCsv) {
      items.push({ id: 'export_csv', label: 'Export CSV & Impor', Icon: FileSpreadsheet });
    }
    if (currentRole.canViewAuditLogs) {
      items.push({ id: 'audit_log', label: 'Audit Log & Peran', Icon: History });
    }
    if (currentRole.canManageUsers) {
      items.push({ id: 'teachers', label: 'Manajemen Akun', Icon: GraduationCap });
    }
    if (currentRole.canManageSchedule) {
      items.push({ id: 'schedule_settings', label: 'Jam Masuk & Pulang', Icon: Clock });
    }
    items.push({ id: 'academic_calendar', label: 'Kalender Akademik', Icon: CalendarDays });
    return items;
  }, [currentRole, profile?.role]);

  const renderNavItems = ({ expanded, isMobile = false }) => {
    return (
      <nav aria-label="Menu utama aplikasi" className="flex-1 overflow-y-auto px-3 py-4 space-y-1.5">
        {expanded && (
          <p className="px-2.5 pb-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Menu Portal
          </p>
        )}

        {/* Menu Induk Dropdown Accordion (Input Absensi, Rekap Bulanan, Laporan Mingguan) */}
        {navGroups.map((group) => {
          const GroupIcon = group.Icon;
          const isGroupActive = group.children.some((c) => c.id === normalizedActiveModule);
          const isGroupOpen = Boolean(openGroups[group.key]);
          const showChildren = expanded && isGroupOpen;

          return (
            <div key={group.key}>
              <button
                type="button"
                onClick={() => handleToggleGroup(group, expanded, isMobile)}
                aria-expanded={showChildren}
                aria-label={!expanded ? group.label : undefined}
                title={!expanded ? group.label : undefined}
                className={`flex items-center rounded-xl transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0099A8] ${
                  expanded ? 'w-full px-3 py-2.5 justify-between gap-2.5' : 'w-12 h-11 mx-auto justify-center'
                } ${
                  isGroupActive
                    ? 'bg-[#0099A8]/12 text-[#006F7A] font-bold'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 font-semibold'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <GroupIcon
                    className={`w-5 h-5 shrink-0 ${
                      isGroupActive ? 'text-[#0099A8]' : 'text-slate-500'
                    }`}
                    aria-hidden="true"
                  />
                  {expanded && <span className="text-sm truncate">{group.label}</span>}
                </span>

                {expanded && (
                  <ChevronDown
                    className={`w-4 h-4 shrink-0 text-slate-400 transition-transform duration-200 ${
                      isGroupOpen ? 'rotate-180 text-[#0099A8]' : ''
                    }`}
                    aria-hidden="true"
                  />
                )}
              </button>

              <div
                className={`grid transition-all duration-200 ease-out ${
                  showChildren
                    ? 'grid-rows-[1fr] opacity-100 mt-1'
                    : 'grid-rows-[0fr] opacity-0 pointer-events-none'
                }`}
                aria-hidden={!showChildren}
              >
                <div className="overflow-hidden">
                  <div className="ml-5 pl-3 border-l-2 border-[#0099A8]/30 space-y-1 py-0.5">
                    {group.children.map((child) => {
                      const ChildIcon = child.Icon;
                      const isChildActive = normalizedActiveModule === child.id;
                      return (
                        <button
                          key={child.id}
                          type="button"
                          tabIndex={showChildren ? 0 : -1}
                          onClick={() => handleSelectModule(child.id, isMobile)}
                          className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0099A8] ${
                            isChildActive
                              ? 'bg-[#0099A8]/12 text-[#006F7A] font-bold'
                              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 font-medium'
                          }`}
                        >
                          <ChildIcon
                            className={`w-4 h-4 shrink-0 ${
                              isChildActive ? 'text-[#0099A8]' : 'text-slate-400'
                            }`}
                            aria-hidden="true"
                          />
                          <span className="truncate">{child.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          );
        })}

        {/* Menu Tingkat Atas Lainnya */}
        {primaryMenuItems.map(({ id, label, Icon }) => {
          const isActive = normalizedActiveModule === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => handleSelectModule(id, isMobile)}
              aria-current={isActive ? 'page' : undefined}
              aria-label={!expanded ? label : undefined}
              title={!expanded ? label : undefined}
              className={`relative flex items-center rounded-xl transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0099A8] ${
                expanded ? 'w-full px-3 py-2.5 gap-3' : 'w-12 h-11 mx-auto justify-center'
              } ${
                isActive
                  ? 'bg-[#0099A8]/12 text-[#006F7A] font-bold'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 font-semibold'
              }`}
            >
              {isActive && expanded && (
                <span
                  className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-[#0099A8]"
                  aria-hidden="true"
                />
              )}
              <Icon
                className={`w-5 h-5 shrink-0 ${isActive ? 'text-[#0099A8]' : 'text-slate-500'}`}
                aria-hidden="true"
              />
              {expanded && <span className="text-sm truncate">{label}</span>}
            </button>
          );
        })}
      </nav>
    );
  };

  const renderSidebarFooter = ({ expanded, isMobile = false }) => (
    <div className="p-3 border-t border-slate-200/80 dark:border-slate-800 shrink-0 space-y-2.5">
      {expanded ? (
        <>
          <button
            type="button"
            onClick={toggleTheme}
            aria-pressed={isDark}
            aria-label={isDark ? 'Ubah ke mode terang' : 'Ubah ke mode gelap'}
            className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-between gap-2.5 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0099A8]"
          >
            <span className="inline-flex items-center gap-2.5 min-w-0">
              <span
                className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                  isDark
                    ? 'bg-amber-400/15 text-amber-300'
                    : 'bg-[#0099A8]/12 text-[#006F7A]'
                }`}
              >
                {isDark ? (
                  <Sun className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <Moon className="w-4 h-4" aria-hidden="true" />
                )}
              </span>
              <span className="text-xs font-bold text-slate-700 dark:text-slate-100 truncate">
                {isDark ? 'Mode Gelap' : 'Mode Terang'}
              </span>
            </span>

            <span
              aria-hidden="true"
              className={`relative inline-flex w-9 h-5 items-center rounded-full transition-colors shrink-0 ${
                isDark ? 'bg-[#0099A8]' : 'bg-slate-300'
              }`}
            >
              <span
                className={`inline-block w-3.5 h-3.5 rounded-full bg-white shadow-xs transition-transform ${
                  isDark ? 'translate-x-4' : 'translate-x-1'
                }`}
              />
            </span>
          </button>

          <div className="bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700 rounded-xl p-3 space-y-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="relative w-9 h-9 rounded-full bg-[#0099A8]/12 text-[#006F7A] font-bold text-xs flex items-center justify-center shrink-0">
                {getInitials(displayName)}
                <span
                  className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 border-white dark:border-slate-900 ${currentRole.dotClass}`}
                  aria-hidden="true"
                />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-slate-800 truncate">{displayName}</p>
                <p className="text-[11px] text-slate-500 truncate">{displaySub}</p>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-200/70 dark:border-slate-700">
              <span
                className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full border text-[11px] font-semibold truncate ${currentRole.badgeClass}`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full shrink-0 ${currentRole.dotClass}`}
                  aria-hidden="true"
                />
                <span className="truncate">{currentRole.shortLabel}</span>
              </span>

              <button
                type="button"
                onClick={() => {
                  if (isMobile) setMobileDrawerOpen(false);
                  handleLogout();
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold text-slate-600 hover:text-[#B91C1C] hover:bg-[#E31E24]/8 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0099A8]"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Keluar</span>
              </button>
            </div>
          </div>
        </>
      ) : (
        <div className="flex flex-col items-center gap-2">
          <button
            type="button"
            onClick={toggleTheme}
            aria-pressed={isDark}
            aria-label={isDark ? 'Ubah ke mode terang' : 'Ubah ke mode gelap'}
            title={isDark ? 'Mode Gelap aktif — klik untuk Mode Terang' : 'Mode Terang aktif — klik untuk Mode Gelap'}
            className={`w-10 h-9 rounded-xl border flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0099A8] ${
              isDark
                ? 'bg-slate-800 border-slate-700 text-amber-300 hover:bg-slate-700'
                : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100 hover:text-[#006F7A]'
            }`}
          >
            {isDark ? (
              <Sun className="w-4 h-4" aria-hidden="true" />
            ) : (
              <Moon className="w-4 h-4" aria-hidden="true" />
            )}
          </button>
          <div
            className="relative w-10 h-10 rounded-full bg-[#0099A8]/12 text-[#006F7A] font-bold text-xs flex items-center justify-center"
            title={`${displayName} • ${currentRole.label}`}
          >
            {getInitials(displayName)}
            <span
              className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 border-white dark:border-slate-900 ${currentRole.dotClass}`}
              aria-hidden="true"
            />
          </div>
          <button
            type="button"
            onClick={() => handleLogout()}
            aria-label="Keluar dari akun"
            title="Keluar"
            className="w-10 h-9 rounded-xl flex items-center justify-center text-slate-500 hover:text-[#B91C1C] hover:bg-[#E31E24]/8 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0099A8]"
          >
            <LogOut className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#1E293B] flex">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2 focus:rounded-xl focus:bg-[#0099A8] focus:text-white focus:text-xs focus:font-bold focus:shadow-lg"
      >
        Lewati ke konten utama
      </a>

      {/* DESKTOP COLLAPSIBLE HOVER SIDEBAR (lg+) */}
      <aside
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        onFocus={handleSidebarFocus}
        onBlur={handleSidebarBlur}
        aria-label="Navigasi samping Sekolah Binekas"
        className={`no-print hidden lg:flex lg:flex-col lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 bg-white border-r border-slate-200 transition-all duration-200 ease-out ${
          isSidebarExpanded ? 'w-72 shadow-lg shadow-slate-200/50' : 'w-[76px]'
        }`}
      >
        <div className="grid grid-cols-5 h-1 shrink-0" aria-hidden="true">
          <div className="bg-[#76BC21]" />
          <div className="bg-[#F37021]" />
          <div className="bg-[#E31E24]" />
          <div className="bg-[#29ABE2]" />
          <div className="bg-[#0099A8]" />
        </div>

        <div
          aria-hidden="true"
          className={`pointer-events-none absolute -right-2.5 top-20 w-5 h-8 rounded-full bg-white border border-slate-200 shadow-xs flex items-center justify-center transition-colors ${
            isSidebarExpanded ? 'text-[#0099A8] border-[#0099A8]/35' : 'text-slate-400'
          }`}
        >
          {isSidebarExpanded ? (
            <ChevronLeft className="w-3.5 h-3.5" />
          ) : (
            <ChevronRight className="w-3.5 h-3.5" />
          )}
        </div>

        <div
          className={`h-16 border-b border-slate-200/80 flex items-center shrink-0 ${
            isSidebarExpanded ? 'px-4 justify-between gap-2' : 'px-2 justify-center'
          }`}
        >
          {isSidebarExpanded ? (
            <>
              <BinekasLogo size="sm" showTagline />
              <button
                type="button"
                onClick={() => setIsPinned((prev) => !prev)}
                aria-pressed={isPinned}
                aria-label={isPinned ? 'Lepas sematan menu samping' : 'Sematkan menu samping'}
                title={isPinned ? 'Lepas sematan sidebar' : 'Sematkan sidebar tetap terbuka'}
                className={`p-2 rounded-lg border transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0099A8] ${
                  isPinned
                    ? 'bg-[#0099A8]/12 border-[#0099A8]/30 text-[#006F7A]'
                    : 'bg-slate-50 border-slate-200 text-slate-500 hover:text-slate-800 hover:bg-slate-100'
                }`}
              >
                {isPinned ? (
                  <PinOff className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <Pin className="w-4 h-4" aria-hidden="true" />
                )}
              </button>
            </>
          ) : (
            <BinekasLogo compact size="md" />
          )}
        </div>

        {renderNavItems({ expanded: isSidebarExpanded, isMobile: false })}
        {renderSidebarFooter({ expanded: isSidebarExpanded, isMobile: false })}
      </aside>

      {/* MOBILE SLIDE-OVER DRAWER (< lg) */}
      {mobileDrawerOpen && (
        <div className="no-print lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px] transition-opacity"
            onClick={() => setMobileDrawerOpen(false)}
            aria-hidden="true"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Menu navigasi Sekolah Binekas"
            className="relative z-10 w-72 max-w-[85vw] h-full bg-white border-r border-slate-200 shadow-2xl flex flex-col"
          >
            <div className="grid grid-cols-5 h-1 shrink-0" aria-hidden="true">
              <div className="bg-[#76BC21]" />
              <div className="bg-[#F37021]" />
              <div className="bg-[#E31E24]" />
              <div className="bg-[#29ABE2]" />
              <div className="bg-[#0099A8]" />
            </div>

            <div className="h-16 px-4 border-b border-slate-200 flex items-center justify-between gap-2 shrink-0">
              <BinekasLogo size="sm" showTagline />
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(false)}
                aria-label="Tutup menu navigasi"
                className="p-2 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0099A8]"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            {renderNavItems({ expanded: true, isMobile: true })}
            {renderSidebarFooter({ expanded: true, isMobile: true })}
          </div>
        </div>
      )}

      {/* MAIN CONTENT WRAPPER */}
      <div
        className={`flex-1 min-w-0 flex flex-col transition-all duration-200 ease-out print:pl-0 ${
          isSidebarExpanded ? 'lg:pl-72' : 'lg:pl-[76px]'
        }`}
      >
        <header className="no-print sticky top-0 z-20 bg-white/95 backdrop-blur-md border-b border-slate-200 shadow-2xs">
          <div className="min-h-[78px] py-3 px-4 sm:px-6 lg:px-8 max-w-[1440px] mx-auto flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(true)}
                aria-label="Buka menu navigasi"
                aria-expanded={mobileDrawerOpen}
                className="hidden md:inline-flex lg:hidden p-2 -ml-1 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0099A8]"
              >
                <Menu className="w-5 h-5" aria-hidden="true" />
              </button>

              <div className="shrink-0 sm:hidden">
                <BinekasLogo size="sm" showTagline={false} compact />
              </div>
              <div className="shrink-0 hidden sm:block">
                <BinekasLogo size="sm" showTagline={false} />
              </div>

              <span className="hidden sm:block h-6 w-px bg-slate-200 shrink-0" aria-hidden="true" />

              <div className="min-w-0">
                <p className="font-display font-extrabold text-sm sm:text-base text-slate-900 truncate">
                  {activeMeta.title}
                </p>
                <p className="hidden md:block text-xs text-slate-500 truncate">
                  {activeMeta.subtitle}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 sm:gap-3 shrink-0">
              {academicYears.length > 0 ? (
                <div className="hidden sm:flex items-center gap-1.5">
                  <label htmlFor="header-academic-year" className="sr-only">
                    Filter Tahun Ajaran
                  </label>
                  <select
                    id="header-academic-year"
                    value={selectedAcademicYearId || activeAcademicYear?.id || ''}
                    onChange={(e) => setSelectedAcademicYearId(e.target.value)}
                    className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200/70 border border-slate-200 text-xs font-bold text-slate-700 tabular-nums cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0099A8]"
                  >
                    {academicYears.map((ay) => (
                      <option key={ay.id} value={ay.id}>
                        TA {ay.name} • Sem. {ay.semester}{ay.is_active ? ' (Aktif)' : ''}
                      </option>
                    ))}
                  </select>
                  {canManageAcademicYear && (
                    <button
                      type="button"
                      onClick={() => setAddTaOpen(true)}
                      title="Tambah Tahun Ajaran & Semester Baru"
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-[#0099A8]/35 bg-[#0099A8]/10 hover:bg-[#0099A8]/20 text-[11px] font-bold text-[#006F7A] transition cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      <span className="hidden lg:inline">Tambah TA</span>
                    </button>
                  )}
                </div>
              ) : activeAcademicYear ? (
                <span className="hidden xl:inline-flex items-center px-2.5 py-1 rounded-full bg-slate-100 border border-slate-200 text-[11px] font-bold text-slate-600 tabular-nums">
                  TA {activeAcademicYear.name} • Sem. {activeAcademicYear.semester}
                </span>
              ) : null}

              <div className="hidden md:flex flex-col items-end leading-tight">
                <span className="text-xs font-bold text-slate-800 max-w-[180px] truncate">
                  {displayName}
                </span>
                <span className="text-[11px] text-slate-500 tabular-nums truncate max-w-[180px]">
                  {displaySub}
                </span>
              </div>

              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-semibold ${currentRole.badgeClass}`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full shrink-0 ${currentRole.dotClass}`}
                  aria-hidden="true"
                />
                <span className="hidden sm:inline">{currentRole.label}</span>
                <span className="sm:hidden">{currentRole.shortLabel}</span>
              </span>

              <button
                type="button"
                onClick={toggleTheme}
                aria-pressed={isDark}
                aria-label={isDark ? 'Ubah ke mode terang' : 'Ubah ke mode gelap'}
                className="md:hidden p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-amber-300 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0099A8]"
              >
                {isDark ? (
                  <Sun className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <Moon className="w-4 h-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>
        </header>

        <main
          id="main-content"
          className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 pt-4 pb-24 md:pb-6 print:p-0 print:max-w-none"
        >
          {children}
        </main>
      </div>

      <MobileBottomNav />

      {addTaOpen && canManageAcademicYear && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-ta-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-[1px]"
        >
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h2 id="add-ta-modal-title" className="font-display text-base font-extrabold text-[#1E293B]">
                  Tambah Tahun Ajaran &amp; Semester
                </h2>
                <p className="text-xs text-slate-500">
                  Siapkan data periode semester depan dan selanjutnya.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAddTaOpen(false)}
                className="p-2 rounded-xl text-slate-500 hover:bg-slate-100 cursor-pointer"
                aria-label="Tutup modal"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            <form onSubmit={handleSubmitNewTa} className="p-5 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="new-ta-name" className="block text-xs font-bold text-slate-700 mb-1">
                    Tahun Ajaran
                  </label>
                  <input
                    id="new-ta-name"
                    type="text"
                    required
                    placeholder="2027/2028"
                    value={taName}
                    onChange={(e) => {
                      setTaName(e.target.value);
                      updateDefaultDatesForTa(e.target.value, taSemester);
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm font-semibold tabular-nums"
                  />
                </div>
                <div>
                  <label htmlFor="new-ta-sem" className="block text-xs font-bold text-slate-700 mb-1">
                    Semester
                  </label>
                  <select
                    id="new-ta-sem"
                    value={taSemester}
                    onChange={(e) => {
                      setTaSemester(e.target.value);
                      updateDefaultDatesForTa(taName, e.target.value);
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm font-semibold cursor-pointer"
                  >
                    <option value="1">Semester 1 (Ganjil)</option>
                    <option value="2">Semester 2 (Genap)</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="new-ta-start" className="block text-xs font-bold text-slate-700 mb-1">
                    Tanggal Mulai
                  </label>
                  <input
                    id="new-ta-start"
                    type="date"
                    required
                    value={taStartDate}
                    onChange={(e) => setTaStartDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label htmlFor="new-ta-end" className="block text-xs font-bold text-slate-700 mb-1">
                    Tanggal Selesai
                  </label>
                  <input
                    id="new-ta-end"
                    type="date"
                    required
                    value={taEndDate}
                    onChange={(e) => setTaEndDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm tabular-nums"
                  />
                </div>
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={taIsActive}
                  onChange={(e) => setTaIsActive(e.target.checked)}
                  className="rounded border-slate-300 text-[#0099A8]"
                />
                <span>Jadikan semester aktif saat ini</span>
              </label>
              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setAddTaOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={taSaving}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0099A8] hover:bg-[#007E8B] disabled:opacity-60 text-white text-xs font-bold cursor-pointer"
                >
                  {taSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}
                  <span>Simpan TA &amp; Semester</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
