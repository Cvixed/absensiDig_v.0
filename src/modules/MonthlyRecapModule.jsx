import React, { useState, useMemo, useEffect } from 'react';
import {
  BarChart3,
  Users,
  CheckCircle2,
  Clock,
  CalendarX2,
  GraduationCap,
  SearchX,
  RotateCcw,
  Loader2,
  AlertTriangle
} from 'lucide-react';
import { useSchool } from '../context/SchoolContext';
import { getRecentMonthOptions, formatPhaseLabel } from '../constants/schoolConfig';
import { fetchMonthlyReport } from '../services/reportService';
import { translateSupabaseError } from '../services/errorTranslator';
import ClassSearchFilterBar from '../components/ClassSearchFilterBar';
import DinasMonthlySummaryPanel from '../components/DinasMonthlySummaryPanel';
import rekapDinasSummaries from '../data/rekapDinasSummaries.json';

function getSemesterMonthOptions(activeAcademicYear) {
  if (!activeAcademicYear?.name) return getRecentMonthOptions(6);
  const m = /^(\d{4})[\/-](\d{4})$/.exec(String(activeAcademicYear.name).trim());
  if (!m) return getRecentMonthOptions(6);
  const startYear = Number(m[1]);
  const endYear = Number(m[2]);
  const sem = Number(activeAcademicYear.semester) === 2 ? 2 : 1;
  const monthNums = sem === 1 ? [12, 11, 10, 9, 8, 7] : [6, 5, 4, 3, 2, 1];
  const calYear = sem === 1 ? startYear : endYear;
  return monthNums.map((mn) => {
    const dt = new Date(calYear, mn - 1, 1);
    return {
      id: `${calYear}-${String(mn).padStart(2, '0')}`,
      label: new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric' }).format(dt)
    };
  });
}

/**
 * Modul Rekapitulasi Bulanan terhubung ke `v_monthly_attendance_report` dan ringkasan bulanan Dinas.
 */
export default function MonthlyRecapModule() {
  const { profile, classes, students, activeAcademicYear, dataVersion, addToast } = useSchool();
  const isItAdmin = profile?.role === 'admin_it';
  const monthOptions = useMemo(
    () => getSemesterMonthOptions(activeAcademicYear),
    [activeAcademicYear]
  );

  const [selectedMonth, setSelectedMonth] = useState(monthOptions[0].id);

  useEffect(() => {
    if (monthOptions.length === 0) return;
    if (!monthOptions.some((m) => m.id === selectedMonth)) {
      const ayKey = activeAcademicYear?.name ? String(activeAcademicYear.name).replace('/', '-') : '';
      const withDinas = isItAdmin
        ? monthOptions.find((m) => {
            const mn = Number(m.id.split('-')[1]);
            return rekapDinasSummaries.some(
              (r) => r.academic_year === ayKey && r.month_number === mn
            );
          })
        : null;
      setSelectedMonth(withDinas?.id || monthOptions[0].id);
    }
  }, [monthOptions, selectedMonth, activeAcademicYear?.name, isItAdmin]);
  const [selectedPhase, setSelectedPhase] = useState('semua');
  const [selectedClass, setSelectedClass] = useState('semua');
  const [searchQuery, setSearchQuery] = useState('');
  const [reportRows, setReportRows] = useState([]);
  const [loading, setLoading] = useState(false);

  const monthObj = monthOptions.find((m) => m.id === selectedMonth) || monthOptions[0];

  useEffect(() => {
    let active = true;
    const loadMonthly = async () => {
      setLoading(true);
      try {
        const data = await fetchMonthlyReport({
          yearMonth: selectedMonth,
          phase: selectedPhase,
          classId: selectedClass
        });
        if (active) setReportRows(data);
      } catch (err) {
        if (active) addToast('error', 'Gagal Memuat Rekap Bulanan', translateSupabaseError(err));
      } finally {
        if (active) setLoading(false);
      }
    };
    loadMonthly();
    return () => {
      active = false;
    };
  }, [selectedMonth, selectedPhase, selectedClass, dataVersion, addToast]);

  const handlePhaseChange = (nextPhase) => {
    setSelectedPhase(nextPhase);
    if (nextPhase !== 'semua' && selectedClass !== 'semua') {
      const cls = classes.find((c) => c.id === selectedClass);
      if (cls && cls.phase !== nextPhase) {
        setSelectedClass('semua');
      }
    }
  };

  const handleClassChange = (nextClass) => {
    setSelectedClass(nextClass);
    if (nextClass !== 'semua') {
      const cls = classes.find((c) => c.id === nextClass);
      if (cls && selectedPhase !== 'semua' && cls.phase !== selectedPhase) {
        setSelectedPhase(cls.phase);
      }
    }
  };

  const resetFilters = () => {
    setSelectedPhase('semua');
    setSelectedClass('semua');
    setSearchQuery('');
  };

  const studentLookup = useMemo(() => {
    const map = {};
    students.forEach((s) => {
      map[s.id] = s;
    });
    return map;
  }, [students]);

  const scopedStudentsCount = useMemo(() => {
    return students.filter((s) => {
      const clsPhase = s.classes?.phase || '';
      const matchPhase = selectedPhase === 'semua' || clsPhase === selectedPhase;
      const matchClass = selectedClass === 'semua' || s.class_id === selectedClass;
      return matchPhase && matchClass;
    }).length;
  }, [students, selectedPhase, selectedClass]);

  const activeClassObj = classes.find((c) => c.id === selectedClass);
  const activeClassTitle = activeClassObj
    ? activeClassObj.name
    : selectedPhase !== 'semua'
    ? formatPhaseLabel(selectedPhase)
    : `Semua Kelas (${classes.length} Kelas)`;
  const activeClassPhaseLabel = activeClassObj
    ? formatPhaseLabel(activeClassObj.phase)
    : selectedPhase !== 'semua'
    ? 'Filter Fase Aktif'
    : 'Seluruh Fase Sekolah';

  const filteredData = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return reportRows.filter((item) => {
      if (!q) return true;
      return (
        (item.student_name || '').toLowerCase().includes(q) ||
        (item.nis || '').toLowerCase().includes(q) ||
        (item.nisn || '').includes(q) ||
        (item.class_name || '').toLowerCase().includes(q)
      );
    });
  }, [reportRows, searchQuery]);

  const kpi = useMemo(() => {
    const totalStudents = filteredData.length;
    const avgPct =
      totalStudents > 0
        ? Math.round(
            (filteredData.reduce((acc, s) => acc + Number(s.attendance_rate_pct || 0), 0) /
              totalStudents) *
              10
          ) / 10
        : 0;
    const totalLate = filteredData.reduce((acc, s) => acc + (s.terlambat_count || 0), 0);
    const totalLateMinutes = filteredData.reduce((acc, s) => acc + (s.total_late_minutes || 0), 0);
    const totalSia = filteredData.reduce(
      (acc, s) => acc + (s.sakit_count || 0) + (s.izin_count || 0) + (s.alpa_count || 0),
      0
    );
    const effectiveDays = filteredData[0]?.effective_school_days || 0;
    return { totalStudents, avgPct, totalLate, totalLateMinutes, totalSia, effectiveDays };
  }, [filteredData]);

  const activeAyKey = activeAcademicYear?.name
    ? String(activeAcademicYear.name).replace('/', '-')
    : '2026-2027';
  const selectedMonthNum = Number((selectedMonth || '').split('-')[1] || 0);

  const classChartData = useMemo(() => {
    const activeClasses =
      selectedClass !== 'semua'
        ? classes.filter((c) => c.id === selectedClass)
        : selectedPhase !== 'semua'
        ? classes.filter((c) => c.phase === selectedPhase)
        : classes;

    return activeClasses.map((cls) => {
      const list = filteredData.filter((s) => s.class_id === cls.id);
      if (list.length > 0) {
        const pct = Math.round(
          list.reduce((acc, s) => acc + Number(s.attendance_rate_pct || 0), 0) / list.length
        );
        return {
          id: cls.id,
          className: cls.name,
          phaseLabel: formatPhaseLabel(cls.phase),
          count: list.length,
          pct
        };
      }

      // Fallback dari data ringkasan bulanan Dinas (.xlsx) khusus Tim IT untuk Tahun Ajaran & bulan terpilih
      const dinasMatch = isItAdmin
        ? rekapDinasSummaries.find(
            (d) =>
              d.academic_year === activeAyKey &&
              d.month_number === selectedMonthNum &&
              String(d.class_name || '').toLowerCase() === String(cls.name || '').toLowerCase()
          )
        : null;
      return {
        id: cls.id,
        className: cls.name,
        phaseLabel: formatPhaseLabel(cls.phase),
        count: dinasMatch ? Number(dinasMatch.student_count || 0) : 0,
        pct: dinasMatch ? Math.round(Number(dinasMatch.attendance_percentage || 0)) : 0
      };
    });
  }, [classes, filteredData, selectedPhase, selectedClass, activeAyKey, selectedMonthNum, isItAdmin]);

  return (
    <div className="space-y-5">
      {/* Header Rekap Bulanan */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-[#0099A8]/10 text-[#006F7A] border border-[#0099A8]/25">
              <BarChart3 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Rekapitulasi Kehadiran Bulanan</span>
            </span>
            <h1 className="font-display text-xl sm:text-2xl font-extrabold text-[#1E293B] mt-2">
              Rekap Kehadiran Siswa per Bulan
            </h1>
            <p className="text-xs sm:text-sm text-[#334155] mt-1">
              Data agregasi real-time dari pencatatan harian termasuk perhitungan hari efektif kalender akademik.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div>
              <label htmlFor="monthly-period-select" className="sr-only">
                Pilih Periode Bulan
              </label>
              <select
                id="monthly-period-select"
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
          </div>
        </div>

        {/* Banner Indikator Kelas Aktif */}
        <div
          role="region"
          aria-label="Kelas aktif saat ini"
          className="rounded-2xl bg-gradient-to-r from-[#006F7A] to-[#008C9A] text-white p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border border-[#005B64]"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-white/15 border border-white/25 flex items-center justify-center shrink-0">
              <GraduationCap className="w-6 h-6 text-white" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-wider text-white/85">
                Sedang Melihat Rekap Kelas
              </p>
              <div className="flex flex-wrap items-center gap-2 mt-0.5">
                <span className="font-display text-lg sm:text-xl font-extrabold text-white truncate">
                  {activeClassTitle}
                </span>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-white/20 text-white border border-white/25">
                  {activeClassPhaseLabel}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:justify-end shrink-0 tabular-nums">
            <span className="px-3 py-1.5 rounded-xl bg-white/15 border border-white/25 text-xs font-bold text-white">
              Periode {monthObj.label}
            </span>
            <span className="inline-flex items-center px-3 py-1.5 rounded-xl bg-white text-[#006F7A] text-xs font-extrabold">
              {scopedStudentsCount} Siswa
            </span>
          </div>
        </div>
      </div>

      {/* Filter Fase, Kelas & Pencarian */}
      <ClassSearchFilterBar
        selectedPhase={selectedPhase}
        onPhaseChange={handlePhaseChange}
        selectedClass={selectedClass}
        onClassChange={handleClassChange}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        totalCount={reportRows.length}
        filteredCount={filteredData.length}
      />

      {/* 4 Kartu KPI */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200 flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-slate-500">Siswa Terecord</p>
            <p className="font-display text-2xl sm:text-3xl font-extrabold text-[#1E293B] mt-1 tabular-nums">
              {kpi.totalStudents}
            </p>
            <p className="text-[11px] text-slate-500 mt-1 tabular-nums">
              {kpi.effectiveDays > 0 ? `${kpi.effectiveDays} hari efektif` : monthObj.label}
            </p>
          </div>
          <span className="w-10 h-10 rounded-xl bg-[#0099A8]/12 text-[#006F7A] flex items-center justify-center shrink-0">
            <Users className="w-5 h-5" aria-hidden="true" />
          </span>
        </div>

        <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200 flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-slate-500">Rata-rata Kehadiran</p>
            <p className="font-display text-2xl sm:text-3xl font-extrabold text-[#3F6B0B] mt-1 tabular-nums">
              {kpi.avgPct}%
            </p>
            <p className="text-[11px] text-slate-500 mt-1">Periode {monthObj.label}</p>
          </div>
          <span className="w-10 h-10 rounded-xl bg-[#76BC21]/15 text-[#3F6B0B] flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
          </span>
        </div>

        <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200 flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-slate-500">Total Keterlambatan</p>
            <p className="font-display text-2xl sm:text-3xl font-extrabold text-[#B54708] mt-1 tabular-nums">
              {kpi.totalLate}
            </p>
            <p className="text-[11px] text-slate-500 mt-1 tabular-nums">
              {kpi.totalLateMinutes} menit akumulasi
            </p>
          </div>
          <span className="w-10 h-10 rounded-xl bg-[#F37021]/15 text-[#B54708] flex items-center justify-center shrink-0">
            <Clock className="w-5 h-5" aria-hidden="true" />
          </span>
        </div>

        <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200 flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-slate-500">Total Sakit / Izin / Alpa</p>
            <p className="font-display text-2xl sm:text-3xl font-extrabold text-[#B91C1C] mt-1 tabular-nums">
              {kpi.totalSia}
            </p>
            <p className="text-[11px] text-slate-500 mt-1">Hari ketidakhadiran</p>
          </div>
          <span className="w-10 h-10 rounded-xl bg-[#E31E24]/12 text-[#B91C1C] flex items-center justify-center shrink-0">
            <CalendarX2 className="w-5 h-5" aria-hidden="true" />
          </span>
        </div>
      </div>

      {/* Grafik Perbandingan Persentase per Kelas */}
      {classChartData.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-display font-extrabold text-[#1E293B] text-base">
                Persentase Kehadiran per Kelas ({monthObj.label})
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Klik batang kelas untuk menyaring daftar siswa secara langsung.
              </p>
            </div>
            {selectedClass !== 'semua' && (
              <button
                type="button"
                onClick={() => setSelectedClass('semua')}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#F8FAFC] border border-slate-200 text-xs font-bold text-[#006F7A] cursor-pointer self-start"
              >
                <RotateCcw className="w-3 h-3" aria-hidden="true" />
                <span>Tampilkan Semua Kelas</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5 pt-2 pb-3 border-b border-slate-100">
            {classChartData.map((bar) => {
              const hasData = bar.count > 0;
              const fill = !hasData
                ? 'bg-slate-200'
                : bar.pct >= 90
                ? 'bg-[#76BC21]'
                : bar.pct >= 80
                ? 'bg-[#0099A8]'
                : 'bg-[#F37021]';
              const isSelected = selectedClass === bar.id;
              return (
                <button
                  key={bar.id}
                  type="button"
                  onClick={() => handleClassChange(isSelected ? 'semua' : bar.id)}
                  className={`w-full text-left px-3.5 py-2.5 rounded-xl border transition cursor-pointer ${
                    isSelected
                      ? 'bg-[#0099A8]/8 border-[#0099A8]/50 ring-1 ring-[#0099A8]/30'
                      : 'bg-[#F8FAFC]/60 border-slate-100 hover:bg-[#F8FAFC] hover:border-slate-200'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <div className="flex items-baseline gap-1.5 min-w-0">
                      <span className="text-xs font-extrabold text-[#1E293B] truncate">
                        {bar.className}
                      </span>
                      <span className="text-[10px] font-medium text-slate-500 truncate">
                        {bar.phaseLabel}
                      </span>
                    </div>
                    <span className="text-xs font-extrabold text-[#1E293B] tabular-nums shrink-0">
                      {hasData ? `${bar.pct}%` : '—'}
                    </span>
                  </div>
                  <div className="w-full h-2.5 bg-slate-200/75 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${fill}`}
                      style={{ width: hasData ? `${Math.max(bar.pct, 4)}%` : '0%' }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Tabel Rekapitulasi Bulanan per Siswa */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display font-extrabold text-[#1E293B] text-base">
              Tabel Rekapitulasi per Siswa
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Rincian Hadir (H), Terlambat (T), Sakit (S), Izin (I), Alpa (A), dan Pulang Awal (P).
            </p>
          </div>
          <span className="px-3 py-1 rounded-full text-xs font-bold bg-[#F8FAFC] border border-slate-200 text-[#334155] tabular-nums">
            {filteredData.length} siswa ditampilkan
          </span>
        </div>

        {loading ? (
          <div className="p-10 flex flex-col items-center gap-2 text-slate-500">
            <Loader2 className="w-6 h-6 animate-spin text-[#0099A8]" aria-hidden="true" />
            <p className="text-sm font-semibold">Memuat rekapitulasi bulanan...</p>
          </div>
        ) : filteredData.length === 0 ? (
          <div className="p-8 text-center space-y-3">
            <div className="w-11 h-11 rounded-full bg-slate-100 text-slate-500 mx-auto flex items-center justify-center">
              <SearchX className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <p className="font-display font-bold text-[#1E293B]">
                Belum ada data rekap bulanan untuk periode ini
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Pilih bulan berjalan atau ubah filter kelas/pencarian.
              </p>
            </div>
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0099A8] hover:bg-[#007E8B] text-white text-xs font-bold cursor-pointer"
            >
              <span>Reset Filter</span>
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-[#F8FAFC] border-b border-slate-200 text-xs uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-4 font-bold">Siswa &amp; NIS</th>
                  <th className="py-3 px-3 font-bold text-center">JK</th>
                  <th className="py-3 px-4 font-bold">Kelas</th>
                  <th className="py-3 px-3 font-bold text-center text-[#3F6B0B]">H</th>
                  <th className="py-3 px-3 font-bold text-center text-[#B54708]">T</th>
                  <th className="py-3 px-3 font-bold text-center text-[#B91C1C]">S</th>
                  <th className="py-3 px-3 font-bold text-center text-[#0369A1]">I</th>
                  <th className="py-3 px-3 font-bold text-center text-[#991B1B]">A</th>
                  <th className="py-3 px-3 font-bold text-center text-[#006F7A]">P</th>
                  <th className="py-3 px-4 font-bold text-right">Kehadiran</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredData.map((s) => {
                  const pct = Number(s.attendance_rate_pct || 0);
                  const gender = s.gender || studentLookup[s.student_id]?.gender;
                  const pctStyle =
                    pct >= 90
                      ? 'bg-[#76BC21]/15 text-[#3F6B0B] border-[#76BC21]/35'
                      : pct >= 80
                      ? 'bg-[#F37021]/15 text-[#B54708] border-[#F37021]/35'
                      : 'bg-[#E31E24]/12 text-[#B91C1C] border-[#E31E24]/30';
                  return (
                    <tr key={`${s.student_id}-${s.year_month}`} className="hover:bg-[#F8FAFC] transition">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="font-bold text-[#1E293B] text-xs sm:text-sm">
                            {s.student_name}
                          </p>
                          {s.is_late_threshold_reached && (
                            <span
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#F37021]/15 text-[#B54708] border border-[#F37021]/35"
                              title="Siswa terlambat >= 3x bulan ini"
                            >
                              <AlertTriangle className="w-3 h-3" aria-hidden="true" />
                              Terlambat ≥ 3x
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-500 tabular-nums">
                          NIS: {s.nis} {s.nisn ? `• NISN: ${s.nisn}` : ''}
                        </p>
                      </td>
                      <td className="py-3 px-3 text-center whitespace-nowrap">
                        {gender ? (
                          <span
                            title={gender === 'P' ? 'Perempuan' : 'Laki-laki'}
                            aria-label={gender === 'P' ? 'Perempuan' : 'Laki-laki'}
                            className={`inline-flex items-center justify-center w-7 h-7 rounded-full text-xs font-extrabold border ${
                              gender === 'P'
                                ? 'bg-rose-50 text-[#9F1239] border-rose-200'
                                : 'bg-[#29ABE2]/12 text-[#0369A1] border-[#29ABE2]/30'
                            }`}
                          >
                            {gender === 'P' ? 'P' : 'L'}
                          </span>
                        ) : (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className="px-2.5 py-0.5 rounded-md text-xs font-bold bg-[#29ABE2]/15 text-[#0369A1] border border-[#29ABE2]/30">
                          {s.class_name}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-center font-bold text-[#3F6B0B] tabular-nums">
                        {s.hadir_count}
                      </td>
                      <td className="py-3 px-3 text-center font-bold text-[#B54708] tabular-nums">
                        {s.terlambat_count}
                      </td>
                      <td className="py-3 px-3 text-center font-bold text-[#B91C1C] tabular-nums">
                        {s.sakit_count}
                      </td>
                      <td className="py-3 px-3 text-center font-bold text-[#0369A1] tabular-nums">
                        {s.izin_count}
                      </td>
                      <td className="py-3 px-3 text-center font-bold text-[#991B1B] tabular-nums">
                        {s.alpa_count}
                      </td>
                      <td className="py-3 px-3 text-center font-bold text-[#006F7A] tabular-nums">
                        {s.pulang_awal_count}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <span
                          className={`inline-block px-2.5 py-1 rounded-full text-xs font-extrabold border tabular-nums ${pctStyle}`}
                        >
                          {pct}%
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {isItAdmin && (
        <DinasMonthlySummaryPanel title="Rekap Kehadiran Bulanan Dinas (2024–2027)" />
      )}
    </div>
  );
}
