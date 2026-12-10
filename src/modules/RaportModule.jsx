import React, { useState, useMemo, useEffect } from 'react';
import {
  Printer,
  Download,
  ChevronLeft,
  ChevronRight,
  HeartPulse,
  Clock,
  Building2,
  FileText,
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  User,
  Phone,
  SearchX,
  Award,
  CalendarDays,
  Loader2
} from 'lucide-react';
import { useSchool } from '../context/SchoolContext';
import {
  getRecentMonthOptions,
  formatPhaseLabel,
  getUksStatusMeta
} from '../constants/schoolConfig';
import { formatDateIndo, formatShortDateIndo, getInitials } from '../utils/formatters';
import { resolveStudentParentContact } from '../utils/whatsapp';
import {
  fetchMonthlyReport,
  fetchWeeklyReport,
  fetchLateThresholdAlerts,
  fetchStudentHealthSummary,
  downloadRaportPdf
} from '../services/reportService';
import { fetchDailyAttendance } from '../services/attendanceService';
import { isLaravelApiConfigured } from '../lib/laravelApiClient';
import { translateSupabaseError } from '../services/errorTranslator';
import ClassSearchFilterBar from '../components/ClassSearchFilterBar';
import UksHealthPanel from '../components/UksHealthPanel';
import BinekasLogo from '../components/BinekasLogo';
import DinasMonthlySummaryPanel from '../components/DinasMonthlySummaryPanel';

function getAttendanceBadgeMeta(pct) {
  if (pct >= 90) {
    return {
      label: 'Sangat Baik',
      stroke: '#76BC21',
      badgeClass: 'bg-[#76BC21]/15 text-[#3F6B0B] border-[#76BC21]/35'
    };
  }
  if (pct >= 80) {
    return {
      label: 'Baik',
      stroke: '#F37021',
      badgeClass: 'bg-[#F37021]/15 text-[#B54708] border-[#F37021]/35'
    };
  }
  return {
    label: 'Perlu Perhatian',
    stroke: '#E31E24',
    badgeClass: 'bg-[#E31E24]/12 text-[#B91C1C] border-[#E31E24]/30'
  };
}

function buildTeacherRemark(row) {
  if ((row.alpa_count || 0) > 0) {
    return `Terdapat ${row.alpa_count} hari ketidakhadiran tanpa keterangan. Wali kelas mendorong koordinasi aktif bersama orang tua agar kehadiran ananda tetap terjaga dengan baik.`;
  }
  if ((row.terlambat_count || 0) >= 3) {
    return `Ananda tercatat ${row.terlambat_count} kali keterlambatan (${row.total_late_minutes} menit). Perlu pembiasaan berangkat lebih awal bersama orang tua.`;
  }
  if ((row.sakit_count || 0) >= 2) {
    return `Ananda sempat berhalangan hadir karena alasan kesehatan (${row.sakit_count} hari). Semoga kondisi ananda semakin pulih dan dapat beraktivitas ceria di sekolah.`;
  }
  return 'Ananda menunjukkan kedisiplinan, tanggung jawab, dan kehadiran yang sangat baik sepanjang bulan ini. Terus pertahankan semangat belajarnya!';
}

function AttendanceRing({ pct }) {
  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, Number(pct) || 0));
  const offset = circumference * (1 - clamped / 100);
  const meta = getAttendanceBadgeMeta(clamped);

  return (
    <div className="relative w-28 h-28 mx-auto flex items-center justify-center">
      <svg className="w-28 h-28 -rotate-90" viewBox="0 0 100 100" aria-hidden="true">
        <circle cx="50" cy="50" r={radius} fill="none" stroke="#E2E8F0" strokeWidth="10" />
        <circle
          cx="50"
          cy="50"
          r={radius}
          fill="none"
          stroke={meta.stroke}
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="transition-all duration-500"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="font-display text-2xl font-extrabold text-[#1E293B] tabular-nums leading-none">
          {Math.round(clamped)}%
        </span>
        <span className="text-[10px] font-semibold text-slate-500 mt-1">Kehadiran</span>
      </div>
    </div>
  );
}

/**
 * Modul Raport Kehadiran Siswa & Pemantauan Khusus Sekolah Binekas.
 * Mengkonsumsi v_monthly_attendance_report, v_weekly_attendance_report,
 * v_late_threshold_alerts, dan v_student_health_summary secara real-time.
 */
export default function RaportModule() {
  const {
    profile,
    currentRole,
    classes,
    students,
    linkedChildren,
    selectedDate,
    activeAcademicYear,
    dataVersion,
    addToast
  } = useSchool();

  const isUksOnly = profile?.role === 'uks';
  const isParentOnly = Boolean(currentRole?.isParentPortal);
  const monthOptions = useMemo(() => getRecentMonthOptions(6), []);

  const [activeTab, setActiveTab] = useState(() => (isUksOnly ? 'kesehatan' : 'raport_siswa'));
  const [selectedMonth, setSelectedMonth] = useState(monthOptions[0].id);
  const [selectedClass, setSelectedClass] = useState('semua');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedStudentId, setSelectedStudentId] = useState('');

  // State data dari 4 views Supabase
  const [monthlyRows, setMonthlyRows] = useState([]);
  const [weeklyRows, setWeeklyRows] = useState([]);
  const [healthRows, setHealthRows] = useState([]);
  const [lateAlerts, setLateAlerts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  useEffect(() => {
    if (isUksOnly) {
      setActiveTab('kesehatan');
    } else if (!currentRole.canAccessHealth && activeTab === 'kesehatan') {
      setActiveTab('raport_siswa');
    }
  }, [isUksOnly, currentRole.canAccessHealth, activeTab]);

  useEffect(() => {
    if (isUksOnly) return; // UKS hanya memuat UksHealthPanel (v_student_health_summary)
    let active = true;
    const loadReports = async () => {
      setLoading(true);
      try {
        const clsParam = selectedClass === 'semua' ? null : selectedClass;
        const [yNum, mNum] = String(selectedMonth || '').split('-').map(Number);
        const lastDay = yNum && mNum ? new Date(yNum, mNum, 0).getDate() : 31;
        const monthStartIso = `${selectedMonth}-01`;
        const monthEndIso = `${selectedMonth}-${String(lastDay).padStart(2, '0')}`;

        const [mRes, wRes, hRes, lRes, parentDailyRes] = await Promise.all([
          isParentOnly
            ? Promise.resolve([])
            : fetchMonthlyReport({ yearMonth: selectedMonth, classId: clsParam }),
          fetchWeeklyReport({ classId: clsParam }),
          currentRole.canAccessHealth
            ? fetchStudentHealthSummary({ yearMonth: selectedMonth, classId: clsParam })
            : Promise.resolve([]),
          currentRole.canAccessLateAlerts
            ? fetchLateThresholdAlerts({ classId: clsParam })
            : Promise.resolve([]),
          isParentOnly
            ? fetchDailyAttendance({ startDate: monthStartIso, endDate: monthEndIso })
            : Promise.resolve([])
        ]);

        let resolvedMonthly = mRes;
        let resolvedHealth = hRes;

        if (isParentOnly && Array.isArray(linkedChildren) && linkedChildren.length > 0) {
          resolvedMonthly = linkedChildren.map((child) => {
            const childDaily = parentDailyRes.filter((d) => d.student_id === child.id);
            const hadirCount = childDaily.filter((d) => d.status === 'hadir').length;
            const terlambatCount = childDaily.filter((d) => d.status === 'terlambat').length;
            const sakitCount = childDaily.filter((d) => d.status === 'sakit').length;
            const izinCount = childDaily.filter((d) => d.status === 'izin').length;
            const alpaCount = childDaily.filter((d) => d.status === 'alpa').length;
            const pulangAwalCount = childDaily.filter((d) => d.status === 'pulang_awal').length;
            const totalLateMinutes = childDaily.reduce(
              (acc, d) => acc + Number(d.late_minutes || 0),
              0
            );
            const totalRecorded = childDaily.length;
            const presentCount = hadirCount + terlambatCount + pulangAwalCount;
            const pct =
              totalRecorded > 0 ? Math.round((presentCount / totalRecorded) * 1000) / 10 : 100;

            return {
              student_id: child.id,
              nis: child.nis,
              nisn: child.nisn || '',
              student_name: child.full_name,
              gender: child.gender,
              class_id: child.class_id,
              class_name: child.classes?.name || '-',
              phase: child.classes?.phase || '-',
              year_month: selectedMonth,
              effective_school_days: 22,
              total_recorded_days: totalRecorded,
              hadir_count: hadirCount,
              terlambat_count: terlambatCount,
              sakit_count: sakitCount,
              izin_count: izinCount,
              alpa_count: alpaCount,
              pulang_awal_count: pulangAwalCount,
              total_late_minutes: totalLateMinutes,
              attendance_rate_pct: pct
            };
          });

          resolvedHealth = linkedChildren.map((child) => {
            const sickDaily = parentDailyRes.filter(
              (d) => d.student_id === child.id && (d.status === 'sakit' || d.health_notes)
            );
            const latestSick = sickDaily[0];
            return {
              student_id: child.id,
              sick_days_count: sickDaily.filter((d) => d.status === 'sakit').length,
              latest_health_notes: latestSick?.health_notes || '',
              latest_uks_followup_status: latestSick?.uks_followup_status || 'tidak_perlu',
              latest_uks_followup_notes: latestSick?.uks_followup_notes || ''
            };
          });
        }

        if (active) {
          setMonthlyRows(resolvedMonthly);
          setWeeklyRows(wRes);
          setHealthRows(resolvedHealth);
          setLateAlerts(lRes);
        }
      } catch (err) {
        if (active) addToast('error', 'Gagal Memuat Raport', translateSupabaseError(err));
      } finally {
        if (active) setLoading(false);
      }
    };
    loadReports();
    return () => {
      active = false;
    };
  }, [
    isUksOnly,
    isParentOnly,
    linkedChildren,
    selectedMonth,
    selectedClass,
    currentRole.canAccessHealth,
    currentRole.canAccessLateAlerts,
    dataVersion,
    addToast
  ]);

  const studentLookup = useMemo(() => {
    const map = {};
    students.forEach((s) => {
      map[s.id] = s;
    });
    return map;
  }, [students]);

  const filteredMonthlyRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const linkedIds = isParentOnly ? new Set((linkedChildren || []).map((c) => c.id)) : null;

    let baseRows = monthlyRows;
    if (isParentOnly && linkedChildren?.length > 0) {
      const existingById = new Map(monthlyRows.map((r) => [r.student_id, r]));
      baseRows = linkedChildren.map((child) => {
        if (existingById.has(child.id)) return existingById.get(child.id);
        return {
          student_id: child.id,
          nis: child.nis,
          nisn: child.nisn || '',
          student_name: child.full_name,
          gender: child.gender,
          class_id: child.class_id,
          class_name: child.classes?.name || '-',
          phase: child.classes?.phase || '-',
          year_month: selectedMonth,
          effective_school_days: 22,
          hadir_count: 0,
          terlambat_count: 0,
          sakit_count: 0,
          izin_count: 0,
          alpa_count: 0,
          pulang_awal_count: 0,
          total_late_minutes: 0,
          attendance_rate_pct: 100
        };
      });
    }

    return baseRows.filter((r) => {
      if (linkedIds && !linkedIds.has(r.student_id)) return false;
      if (!q) return true;
      return (
        (r.student_name || '').toLowerCase().includes(q) ||
        (r.nis || '').toLowerCase().includes(q) ||
        (r.nisn || '').includes(q) ||
        (r.class_name || '').toLowerCase().includes(q)
      );
    });
  }, [monthlyRows, searchQuery, isParentOnly, linkedChildren, selectedMonth]);

  const activeRow = useMemo(() => {
    if (filteredMonthlyRows.length === 0) return null;
    return (
      filteredMonthlyRows.find((r) => r.student_id === selectedStudentId) ||
      filteredMonthlyRows[0]
    );
  }, [filteredMonthlyRows, selectedStudentId]);

  const activeIndex = useMemo(() => {
    if (!activeRow) return -1;
    return filteredMonthlyRows.findIndex((r) => r.student_id === activeRow.student_id);
  }, [filteredMonthlyRows, activeRow]);

  const activeStudentMaster = activeRow ? studentLookup[activeRow.student_id] : null;
  const activeStudentContact = resolveStudentParentContact(activeStudentMaster);
  const activeStudentHealth = activeRow
    ? healthRows.find((h) => h.student_id === activeRow.student_id)
    : null;
  const activeStudentWeeks = useMemo(() => {
    if (!activeRow) return [];
    return weeklyRows
      .filter(
        (w) =>
          w.student_id === activeRow.student_id &&
          (!selectedMonth ||
            w.week_start?.startsWith(selectedMonth) ||
            w.week_end?.startsWith(selectedMonth))
      )
      .sort((a, b) => a.week_start.localeCompare(b.week_start));
  }, [weeklyRows, activeRow, selectedMonth]);

  const availableTabs = useMemo(() => {
    if (isUksOnly) {
      return [{ id: 'kesehatan', label: 'Kesehatan & UKS', icon: HeartPulse }];
    }
    const list = [{ id: 'raport_siswa', label: 'Raport Kehadiran Siswa', icon: FileText }];
    if (currentRole.canAccessHealth) {
      list.push({ id: 'kesehatan', label: 'Kesehatan & UKS', icon: HeartPulse });
    }
    if (currentRole.canAccessLateAlerts) {
      list.push({ id: 'keterlambatan', label: 'Peringatan Terlambat (>= 3x)', icon: Clock });
    }
    if (currentRole.canAccessMonthly) {
      list.push({ id: 'laporan_sekolah', label: 'Laporan Dinas per Kelas', icon: Building2 });
    }
    return list;
  }, [isUksOnly, currentRole]);

  const filteredLateAlerts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return lateAlerts.filter((a) => {
      if (!q) return true;
      return (
        (a.student_name || '').toLowerCase().includes(q) ||
        (a.nis || '').toLowerCase().includes(q) ||
        (a.class_name || '').toLowerCase().includes(q)
      );
    });
  }, [lateAlerts, searchQuery]);

  const dinasClassRows = useMemo(() => {
    return classes
      .filter((c) => selectedClass === 'semua' || c.id === selectedClass)
      .map((cls) => {
        const list = filteredMonthlyRows.filter((r) => r.class_id === cls.id);
        const avgPct =
          list.length > 0
            ? Math.round(
                (list.reduce((acc, s) => acc + Number(s.attendance_rate_pct || 0), 0) /
                  list.length) *
                  10
              ) / 10
            : 0;
        return {
          id: cls.id,
          className: cls.name,
          phaseLabel: formatPhaseLabel(cls.phase),
          studentCount: list.length,
          effectiveDays: list[0]?.effective_school_days || 0,
          hadir: list.reduce((a, s) => a + (s.hadir_count || 0), 0),
          terlambat: list.reduce((a, s) => a + (s.terlambat_count || 0), 0),
          sakit: list.reduce((a, s) => a + (s.sakit_count || 0), 0),
          izin: list.reduce((a, s) => a + (s.izin_count || 0), 0),
          alpa: list.reduce((a, s) => a + (s.alpa_count || 0), 0),
          pulangAwal: list.reduce((a, s) => a + (s.pulang_awal_count || 0), 0),
          avgPct
        };
      });
  }, [classes, selectedClass, filteredMonthlyRows]);

  const activeMonthLabel =
    monthOptions.find((m) => m.id === selectedMonth)?.label || selectedMonth;

  return (
    <div className="space-y-5">
      {/* Header Raport */}
      <div className="no-print bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-[#0099A8]/10 text-[#006F7A] border border-[#0099A8]/25">
              <Award className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{isUksOnly ? 'Layanan Kesehatan Sekolah (UKS)' : 'Raport & Pemantauan Siswa'}</span>
            </span>
            <h1 className="font-display text-xl sm:text-2xl font-extrabold text-[#1E293B] mt-2">
              {isUksOnly
                ? 'Kualitas Kesehatan & Tindak Lanjut UKS'
                : 'Raport Kehadiran & Laporan Khusus'}
            </h1>
          </div>

          {!isUksOnly && (
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Pilih bulan raport"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                className="min-h-[42px] px-3.5 py-2.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-xs sm:text-sm font-bold text-[#1E293B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0099A8] cursor-pointer"
              >
                {monthOptions.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {availableTabs.length > 1 && (
          <div
            role="tablist"
            aria-label="Tab raport dan pemantauan"
            className="flex flex-wrap gap-2 pt-2 border-t border-slate-100"
          >
            {availableTabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  role="tab"
                  type="button"
                  aria-selected={isActive}
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition cursor-pointer ${
                    isActive
                      ? 'bg-[#0099A8] text-white'
                      : 'bg-[#F8FAFC] text-[#334155] border border-slate-200 hover:border-[#0099A8]/40'
                  }`}
                >
                  <Icon className="w-4 h-4" aria-hidden="true" />
                  <span>{tab.label}</span>
                  {tab.id === 'keterlambatan' && lateAlerts.length > 0 && (
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                        isActive ? 'bg-white/20 text-white' : 'bg-[#F37021]/20 text-[#B54708]'
                      }`}
                    >
                      {lateAlerts.length}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Filter Kelas & Pencarian */}
      <div className="no-print">
        <ClassSearchFilterBar
          selectedClass={selectedClass}
          onClassChange={setSelectedClass}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
        />
      </div>

      {/* TAB 1: RAPORT SISWA (SIAP CETAK) */}
      {activeTab === 'raport_siswa' && !isUksOnly && (
        <div className="space-y-5">
          <div className="no-print bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-extrabold text-[#1E293B]">
                  Pilih Siswa untuk Pratinjau Raport ({activeMonthLabel})
                </h2>
                <p className="text-xs text-slate-500 tabular-nums">
                  {filteredMonthlyRows.length} siswa tersedia pada periode ini
                </p>
              </div>
              <div className="flex items-center gap-2">
                {filteredMonthlyRows.length > 1 && (
                  <div className="inline-flex items-center gap-1 bg-[#F8FAFC] border border-slate-200 rounded-xl p-1">
                    <button
                      type="button"
                      onClick={() => {
                        const prevIdx =
                          (activeIndex - 1 + filteredMonthlyRows.length) %
                          filteredMonthlyRows.length;
                        setSelectedStudentId(filteredMonthlyRows[prevIdx].student_id);
                      }}
                      aria-label="Siswa sebelumnya"
                      className="p-2 rounded-lg text-[#334155] hover:bg-white cursor-pointer"
                    >
                      <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                    </button>
                    <span className="px-2 text-xs font-bold tabular-nums">
                      {activeIndex + 1} / {filteredMonthlyRows.length}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        const nextIdx = (activeIndex + 1) % filteredMonthlyRows.length;
                        setSelectedStudentId(filteredMonthlyRows[nextIdx].student_id);
                      }}
                      aria-label="Siswa berikutnya"
                      className="p-2 rounded-lg text-[#334155] hover:bg-white cursor-pointer"
                    >
                      <ChevronRight className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                )}

                {isLaravelApiConfigured && (
                  <button
                    type="button"
                    disabled={!activeRow || downloadingPdf}
                    onClick={async () => {
                      if (!activeRow || downloadingPdf) return;
                      setDownloadingPdf(true);
                      try {
                        const filename = await downloadRaportPdf(activeRow.student_id, selectedMonth);
                        addToast('success', 'PDF Raport Diunduh', `Berkas ${filename} berhasil diunduh.`);
                      } catch (err) {
                        addToast('error', 'Gagal Mengunduh PDF', err?.message || 'Terjadi kendala saat mengunduh PDF.');
                      } finally {
                        setDownloadingPdf(false);
                      }
                    }}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#0099A8]/35 bg-[#0099A8]/10 hover:bg-[#0099A8]/15 disabled:opacity-50 text-[#006F7A] text-xs sm:text-sm font-bold cursor-pointer"
                  >
                    {downloadingPdf ? (
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <Download className="w-4 h-4" aria-hidden="true" />
                    )}
                    <span>Unduh PDF</span>
                  </button>
                )}

                <button
                  type="button"
                  disabled={!activeRow}
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0099A8] hover:bg-[#007E8B] disabled:opacity-50 text-white text-xs sm:text-sm font-bold cursor-pointer"
                >
                  <Printer className="w-4 h-4" aria-hidden="true" />
                  <span>Cetak Raport</span>
                </button>
              </div>
            </div>

            {loading ? (
              <div className="p-8 flex items-center justify-center gap-2 text-slate-500 text-sm">
                <Loader2 className="w-5 h-5 animate-spin text-[#0099A8]" aria-hidden="true" />
                <span>Memuat data raport siswa...</span>
              </div>
            ) : filteredMonthlyRows.length === 0 ? (
              <div className="bg-[#F8FAFC] border border-slate-200 rounded-xl p-8 text-center space-y-2">
                <SearchX className="w-8 h-8 text-slate-400 mx-auto" aria-hidden="true" />
                <p className="font-bold text-sm text-slate-700">
                  Belum ada data raport pada bulan/filter ini
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-52 overflow-y-auto pr-1">
                {filteredMonthlyRows.map((row) => {
                  const isSelected = activeRow?.student_id === row.student_id;
                  const meta = getAttendanceBadgeMeta(Number(row.attendance_rate_pct || 0));
                  return (
                    <button
                      key={row.student_id}
                      type="button"
                      onClick={() => setSelectedStudentId(row.student_id)}
                      className={`flex items-center justify-between gap-2.5 p-3 rounded-xl border text-left transition cursor-pointer ${
                        isSelected
                          ? 'border-[#0099A8] bg-[#0099A8]/8 ring-1 ring-[#0099A8]'
                          : 'border-slate-200 bg-[#F8FAFC] hover:bg-white'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`w-9 h-9 rounded-full shrink-0 flex items-center justify-center text-xs font-extrabold ${
                            isSelected
                              ? 'bg-[#0099A8] text-white'
                              : 'bg-white border border-slate-200 text-[#006F7A]'
                          }`}
                        >
                          {getInitials(row.student_name)}
                        </span>
                        <div className="min-w-0">
                          <p className="text-xs sm:text-sm font-bold text-[#1E293B] truncate">
                            {row.student_name}
                          </p>
                          <p className="text-[11px] text-slate-500 tabular-nums truncate">
                            {row.class_name} • NIS {row.nis}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold border shrink-0 tabular-nums ${meta.badgeClass}`}
                      >
                        {Math.round(Number(row.attendance_rate_pct || 0))}%
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Lembar Raport Resmi Sekolah Binekas */}
          {activeRow && (
            <article className="print-only-container bg-white border border-slate-200 rounded-2xl overflow-hidden">
              <div className="p-6 sm:p-8 space-y-6 print:p-6">
                <header className="space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <BinekasLogo showTagline />
                    <div className="sm:text-right">
                      <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#006F7A]">
                        Sekolah Dasar Binekas
                      </p>
                      <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#1E293B]">
                        LAPORAN KEHADIRAN SISWA
                      </h2>
                      <p className="text-xs text-[#334155] font-medium">
                        TA {activeRow.academic_year_name} • Semester {activeRow.semester} •{' '}
                        {activeMonthLabel}
                      </p>
                    </div>
                  </div>
                  <div className="flex h-1.5 w-full rounded-full overflow-hidden">
                    <div className="w-2/3 bg-[#0099A8]" />
                    <div className="w-1/3 bg-[#76BC21]" />
                  </div>
                </header>

                {/* Identitas Siswa */}
                <section className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-display text-sm font-extrabold uppercase tracking-wide text-[#006F7A]">
                      Identitas Peserta Didik
                    </h3>
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 tabular-nums">
                      <CalendarDays className="w-3.5 h-3.5 text-[#0099A8]" aria-hidden="true" />
                      Dicetak: {formatDateIndo(selectedDate)}
                    </span>
                  </div>
                  <div className="bg-[#F8FAFC] border border-slate-200 rounded-xl p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs sm:text-sm">
                    <div>
                      <p className="text-[11px] font-semibold uppercase text-slate-600">Nama Lengkap</p>
                      <p className="font-bold text-[#1E293B] mt-0.5">{activeRow.student_name}</p>
                      {(() => {
                        const gender = activeRow.gender || activeStudentMaster?.gender;
                        return (
                          <p className="text-xs font-semibold text-slate-600 mt-0.5">
                            Jenis Kelamin:{' '}
                            {gender === 'P' ? 'Perempuan' : gender === 'L' ? 'Laki-laki' : '-'}
                          </p>
                        );
                      })()}
                    </div>
                    <div>
                      <p className="text-[11px] font-semibold uppercase text-slate-500">NIS / NISN</p>
                      <p className="font-bold text-[#1E293B] mt-0.5 tabular-nums">
                        {activeRow.nis} {activeRow.nisn ? `/ ${activeRow.nisn}` : ''}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] font-semibold uppercase text-slate-500">Kelas &amp; Fase</p>
                      <p className="font-bold text-[#1E293B] mt-0.5">
                        {activeRow.class_name} • {formatPhaseLabel(activeRow.phase)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] font-semibold uppercase text-slate-500">Orang Tua / Kontak</p>
                      <p className="font-bold text-[#1E293B] mt-0.5 inline-flex items-center gap-1.5">
                        <User className="w-3.5 h-3.5 text-[#0099A8]" aria-hidden="true" />
                        <span>{activeStudentContact.parentName || 'Wali Siswa'}</span>
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] font-semibold uppercase text-slate-500">Telepon Wali</p>
                      <p className="font-bold text-[#1E293B] mt-0.5 inline-flex items-center gap-1.5 tabular-nums">
                        <Phone className="w-3.5 h-3.5 text-[#0099A8]" aria-hidden="true" />
                        <span>{activeStudentContact.phone || '-'}</span>
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] font-semibold uppercase text-slate-500">Hari Efektif Bulan</p>
                      <p className="font-bold text-[#1E293B] mt-0.5 tabular-nums">
                        {activeRow.effective_school_days} hari sekolah
                      </p>
                    </div>
                  </div>
                </section>

                {/* Ringkasan H / T / S / I / A / P */}
                <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
                  <div className="lg:col-span-4 bg-[#F8FAFC] border border-slate-200 rounded-xl p-5 flex flex-col items-center justify-center text-center space-y-2.5">
                    <AttendanceRing pct={activeRow.attendance_rate_pct} />
                    <span
                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold border ${
                        getAttendanceBadgeMeta(Number(activeRow.attendance_rate_pct || 0)).badgeClass
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>
                        Predikat:{' '}
                        {getAttendanceBadgeMeta(Number(activeRow.attendance_rate_pct || 0)).label}
                      </span>
                    </span>
                    <p className="text-xs text-slate-600 tabular-nums">
                      Tercatat <strong>{activeRow.total_recorded_days}</strong> hari presensi bulan ini
                    </p>
                  </div>

                  <div className="lg:col-span-8 grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {[
                      { label: 'Hadir', v: activeRow.hadir_count, sub: 'Tepat waktu', cls: 'bg-[#76BC21]/10 border-[#76BC21]/30 text-[#3F6B0B]' },
                      { label: 'Terlambat', v: activeRow.terlambat_count, sub: `${activeRow.total_late_minutes} menit`, cls: 'bg-[#F37021]/10 border-[#F37021]/30 text-[#B54708]' },
                      { label: 'Sakit', v: activeRow.sakit_count, sub: 'Surat / UKS', cls: 'bg-[#E31E24]/8 border-[#E31E24]/25 text-[#B91C1C]' },
                      { label: 'Izin', v: activeRow.izin_count, sub: 'Izin resmi', cls: 'bg-[#29ABE2]/10 border-[#29ABE2]/30 text-[#0369A1]' },
                      { label: 'Alpa', v: activeRow.alpa_count, sub: 'Tanpa keterangan', cls: 'bg-rose-50 border-rose-200 text-[#991B1B]' },
                      { label: 'Pulang Awal', v: activeRow.pulang_awal_count, sub: 'Izin setengah hari', cls: 'bg-[#0099A8]/10 border-[#0099A8]/30 text-[#006F7A]' }
                    ].map((m) => (
                      <div key={m.label} className={`rounded-xl border p-3.5 ${m.cls}`}>
                        <p className="text-xs font-extrabold">{m.label}</p>
                        <p className="font-display text-2xl font-extrabold mt-1 tabular-nums">{m.v}</p>
                        <p className="text-[11px] opacity-85 mt-0.5 tabular-nums">{m.sub}</p>
                      </div>
                    ))}
                  </div>
                </section>

                {/* Grafik Kehadiran Mingguan dari v_weekly_attendance_report */}
                {activeStudentWeeks.length > 0 && (
                  <section className="bg-[#F8FAFC] border border-slate-200 rounded-xl p-4 sm:p-5 space-y-3">
                    <h3 className="font-display text-sm font-extrabold uppercase tracking-wide text-[#006F7A]">
                      Rincian Kehadiran per Pekan
                    </h3>
                    <div className="space-y-2.5">
                      {activeStudentWeeks.map((wk) => {
                        const denom = Math.max(wk.total_recorded_days || 5, 5);
                        const segs = [
                          { k: 'H', v: wk.hadir_count, c: 'bg-[#76BC21]' },
                          { k: 'T', v: wk.terlambat_count, c: 'bg-[#F37021]' },
                          { k: 'S', v: wk.sakit_count, c: 'bg-[#E31E24]' },
                          { k: 'I', v: wk.izin_count, c: 'bg-[#29ABE2]' },
                          { k: 'A', v: wk.alpa_count, c: 'bg-[#991B1B]' },
                          { k: 'P', v: wk.pulang_awal_count, c: 'bg-[#0099A8]' }
                        ];
                        return (
                          <div key={wk.week_start} className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2">
                            <span className="sm:col-span-3 text-xs font-bold text-[#1E293B] tabular-nums">
                              {formatShortDateIndo(wk.week_start)} – {formatShortDateIndo(wk.week_end)}
                            </span>
                            <div className="sm:col-span-6 h-4 bg-white border border-slate-200 rounded-full overflow-hidden flex">
                              {segs.map(
                                (s) =>
                                  s.v > 0 && (
                                    <div
                                      key={s.k}
                                      style={{ width: `${(s.v / denom) * 100}%` }}
                                      className={s.c}
                                    />
                                  )
                              )}
                            </div>
                            <span className="sm:col-span-3 sm:text-right text-xs font-bold text-slate-600 tabular-nums">
                              {wk.attendance_rate_pct}% hadir
                              <span className="ml-1.5 font-medium text-slate-500">
                                ({[
                                  wk.hadir_count > 0 && `${wk.hadir_count}H`,
                                  wk.terlambat_count > 0 && `${wk.terlambat_count}T`,
                                  wk.sakit_count > 0 && `${wk.sakit_count}S`,
                                  wk.izin_count > 0 && `${wk.izin_count}I`,
                                  wk.alpa_count > 0 && `${wk.alpa_count}A`,
                                  wk.pulang_awal_count > 0 && `${wk.pulang_awal_count}P`
                                ]
                                  .filter(Boolean)
                                  .join(', ')})
                              </span>
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </section>
                )}

                {/* Catatan Wali Kelas & Catatan UKS */}
                <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="border border-slate-200 rounded-xl p-4 sm:p-5 space-y-2">
                    <h3 className="font-display text-sm font-extrabold text-[#006F7A] flex items-center gap-2">
                      <FileText className="w-4 h-4 text-[#0099A8]" aria-hidden="true" />
                      <span>Catatan Kehadiran &amp; Wali Kelas</span>
                    </h3>
                    <p className="text-xs sm:text-sm text-[#334155] leading-relaxed">
                      {buildTeacherRemark(activeRow)}
                    </p>
                  </div>

                  <div className="border border-slate-200 rounded-xl p-4 sm:p-5 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-display text-sm font-extrabold text-[#006F7A] flex items-center gap-2">
                        <HeartPulse className="w-4 h-4 text-[#E31E24]" aria-hidden="true" />
                        <span>Catatan Kesehatan &amp; UKS</span>
                      </h3>
                      {activeStudentHealth?.latest_uks_followup_status && (
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                            getUksStatusMeta(activeStudentHealth.latest_uks_followup_status).badgeClass
                          }`}
                        >
                          {getUksStatusMeta(activeStudentHealth.latest_uks_followup_status).label}
                        </span>
                      )}
                    </div>

                    {activeStudentHealth ? (
                      <div className="text-xs sm:text-sm text-[#334155] space-y-1.5">
                        {activeStudentHealth.latest_health_notes && (
                          <p>
                            <strong>Keluhan Terakhir:</strong> {activeStudentHealth.latest_health_notes}
                          </p>
                        )}
                        {activeStudentHealth.latest_uks_followup_notes && (
                          <p>
                            <strong>Penanganan UKS:</strong>{' '}
                            {activeStudentHealth.latest_uks_followup_notes}
                          </p>
                        )}
                      </div>
                    ) : (
                      <p className="text-xs sm:text-sm text-[#3F6B0B]">
                        Tidak ada keluhan kesehatan tercatat pada bulan ini. Ananda dalam kondisi
                        sehat.
                      </p>
                    )}
                  </div>
                </section>

                {/* Area Tanda Tangan Resmi (Bandung) */}
                <footer className="pt-5 border-t border-slate-200 space-y-5">
                  <div className="space-y-1">
                    <p className="text-right text-xs text-slate-500 tabular-nums">
                      Bandung, {formatDateIndo(selectedDate)}
                    </p>
                    <p className="text-center text-xs sm:text-sm font-semibold text-slate-600 pt-1">
                      Mengetahui,
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 text-center text-xs sm:text-sm text-[#334155]">
                    <div className="space-y-14">
                      <div>
                        <p className="font-bold text-[#1E293B]">Orang Tua / Wali Siswa</p>
                      </div>
                      <div className="border-t border-slate-300 pt-2 mx-4">
                        <p className="font-bold text-[#1E293B] whitespace-nowrap">
                          {activeStudentMaster?.emergency_contact_name
                            ? activeStudentMaster.emergency_contact_name
                            : '( ...................... )'}
                        </p>
                      </div>
                    </div>
                    <div className="space-y-14">
                      <div>
                        <p className="font-bold text-[#1E293B]">Wali Kelas</p>
                      </div>
                      <div className="border-t border-slate-300 pt-2 mx-4">
                        <p className="font-bold text-[#1E293B]">
                          {classes.find((c) => c.id === activeRow.class_id)?.homeroom_teacher_name ||
                            'Wali Kelas'}
                        </p>
                      </div>
                    </div>
                    <div className="space-y-14">
                      <div>
                        <p className="font-bold text-[#1E293B]">Kepala Sekolah</p>
                      </div>
                      <div className="border-t border-slate-300 pt-2 mx-4">
                        <p className="font-bold text-[#1E293B]">Iyus Nurbaeti, M.Pd.</p>
                      </div>
                    </div>
                  </div>

                  {/* Footer Waktu Pencetakan & Barcode Verifikasi */}
                  {(() => {
                    const now = new Date();
                    const ddmmyyyy = `${String(now.getDate()).padStart(2, '0')}-${String(
                      now.getMonth() + 1
                    ).padStart(2, '0')}-${now.getFullYear()}`;
                    const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(
                      now.getMinutes()
                    ).padStart(2, '0')}`;
                    const verifyCode = `BNK${String(activeRow.nis || '0000').replace(/\D/g, '').slice(-6)}${selectedMonth.replace('-', '')}`;
                    const bars = [2, 1, 3, 1, 2, 2, 1, 3, 1, 1, 2, 3, 1, 2, 1, 2, 3, 1, 1, 2, 2, 1, 3, 1];

                    return (
                      <div className="pt-3 border-t border-slate-400 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="text-[11px] italic text-slate-600 leading-relaxed">
                          <p>
                            Raport Kehadiran dicetak pada tanggal {ddmmyyyy} pukul {hhmm} WIB oleh{' '}
                            {profile?.full_name || 'IT / Manajemen'}
                          </p>
                          <p>
                            Dokumen resmi SD Binekas Bandung • TA{' '}
                            {activeAcademicYear?.name || '2026/2027'} Semester{' '}
                            {activeAcademicYear?.semester || 1}
                          </p>
                        </div>
                        <div className="flex flex-col items-start sm:items-center shrink-0">
                          <svg
                            width="138"
                            height="28"
                            viewBox="0 0 138 28"
                            aria-label={`Barcode verifikasi ${verifyCode}`}
                            className="text-slate-900"
                          >
                            {(() => {
                              let x = 2;
                              return bars.map((w, idx) => {
                                const width = w * 2;
                                const isBar = idx % 2 === 0;
                                const rect = isBar ? (
                                  <rect key={idx} x={x} y={0} width={width} height={26} fill="currentColor" />
                                ) : null;
                                x += width + 1.5;
                                return rect;
                              });
                            })()}
                          </svg>
                          <span className="text-[10px] font-mono tracking-widest text-slate-800 mt-0.5">
                            {verifyCode}
                          </span>
                        </div>
                      </div>
                    );
                  })()}
                </footer>
              </div>
            </article>
          )}
        </div>
      )}

      {/* TAB 2: KESEHATAN & UKS */}
      {activeTab === 'kesehatan' && currentRole.canAccessHealth && (
        <UksHealthPanel selectedClass={selectedClass} searchQuery={searchQuery} />
      )}

      {/* TAB 3: PERINGATAN KETERLAMBATAN >= 3X (v_late_threshold_alerts) */}
      {activeTab === 'keterlambatan' && currentRole.canAccessLateAlerts && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display font-extrabold text-[#1E293B] text-base">
                Peringatan Siswa Terlambat ≥ 3 Kali Bulan Berjalan
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Terdeteksi otomatis oleh sistem untuk tindak lanjut pembinaan kedisiplinan.
              </p>
            </div>
            <span className="px-3 py-1 rounded-full text-xs font-bold bg-[#F37021]/15 text-[#B54708] border border-[#F37021]/35 tabular-nums">
              {filteredLateAlerts.length} siswa berstatus peringatan
            </span>
          </div>

          {filteredLateAlerts.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <CheckCircle2 className="w-9 h-9 text-[#76BC21] mx-auto" aria-hidden="true" />
              <p className="font-bold text-sm text-[#1E293B]">
                Belum ada siswa yang mencapai batas terlambat ≥ 3x bulan ini
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {filteredLateAlerts.map((alert) => (
                <div
                  key={alert.student_id}
                  className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-[#F8FAFC]"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-display font-extrabold text-[#1E293B] text-sm sm:text-base">
                        {alert.student_name}
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#29ABE2]/15 text-[#0369A1]">
                        {alert.class_name}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold border ${
                          alert.alert_level === 'peringatan_keras'
                            ? 'bg-[#E31E24]/12 text-[#B91C1C] border-[#E31E24]/30'
                            : 'bg-[#F37021]/15 text-[#B54708] border-[#F37021]/35'
                        }`}
                      >
                        <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                        {alert.alert_level === 'peringatan_keras' ? 'Peringatan Keras' : 'Peringatan 1'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 tabular-nums">
                      Frekuensi: <strong>{alert.late_count}x terlambat</strong> • Total:{' '}
                      <strong>{alert.total_late_minutes} menit</strong> (rata-rata{' '}
                      {alert.avg_late_minutes} menit)
                    </p>
                    {Array.isArray(alert.late_dates) && (
                      <p className="text-[11px] text-slate-500 tabular-nums">
                        Tanggal terlambat: {alert.late_dates.map(formatShortDateIndo).join(', ')}
                      </p>
                    )}
                    <p className="text-xs font-semibold text-[#006F7A]">{alert.recommended_action}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: LAPORAN DINAS PER KELAS */}
      {activeTab === 'laporan_sekolah' && currentRole.canAccessMonthly && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display font-extrabold text-[#1E293B] text-base">
                Rekap Laporan Dinas Pendidikan per Kelas ({activeMonthLabel})
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Agregasi resmi berdasarkan hari efektif kalender akademik SD Binekas.
              </p>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-[#F8FAFC] border-b border-slate-200 text-xs uppercase text-slate-500">
                  <th className="py-3 px-4 font-bold">Kelas &amp; Fase</th>
                  <th className="py-3 px-3 font-bold text-center">Siswa</th>
                  <th className="py-3 px-3 font-bold text-center">Hari Efektif</th>
                  <th className="py-3 px-3 font-bold text-center text-[#3F6B0B]">H</th>
                  <th className="py-3 px-3 font-bold text-center text-[#B54708]">T</th>
                  <th className="py-3 px-3 font-bold text-center text-[#B91C1C]">S</th>
                  <th className="py-3 px-3 font-bold text-center text-[#0369A1]">I</th>
                  <th className="py-3 px-3 font-bold text-center text-[#991B1B]">A</th>
                  <th className="py-3 px-3 font-bold text-center text-[#006F7A]">P</th>
                  <th className="py-3 px-4 font-bold text-right">Rata-rata Hadir</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {dinasClassRows.map((row) => (
                  <tr key={row.id} className="hover:bg-[#F8FAFC]">
                    <td className="py-3 px-4">
                      <p className="font-bold text-[#1E293B]">{row.className}</p>
                      <p className="text-[11px] text-slate-500">{row.phaseLabel}</p>
                    </td>
                    <td className="py-3 px-3 text-center font-bold tabular-nums">{row.studentCount}</td>
                    <td className="py-3 px-3 text-center tabular-nums">{row.effectiveDays}</td>
                    <td className="py-3 px-3 text-center font-bold text-[#3F6B0B] tabular-nums">{row.hadir}</td>
                    <td className="py-3 px-3 text-center font-bold text-[#B54708] tabular-nums">{row.terlambat}</td>
                    <td className="py-3 px-3 text-center font-bold text-[#B91C1C] tabular-nums">{row.sakit}</td>
                    <td className="py-3 px-3 text-center font-bold text-[#0369A1] tabular-nums">{row.izin}</td>
                    <td className="py-3 px-3 text-center font-bold text-[#991B1B] tabular-nums">{row.alpa}</td>
                    <td className="py-3 px-3 text-center font-bold text-[#006F7A] tabular-nums">{row.pulangAwal}</td>
                    <td className="py-3 px-4 text-right font-extrabold text-[#006F7A] tabular-nums">
                      {row.avgPct}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {profile?.role === 'admin_it' && (
        <DinasMonthlySummaryPanel title="Ringkasan Kehadiran Bulanan Dinas per Tahun Ajaran & Semester" />
      )}
    </div>
  );
}
