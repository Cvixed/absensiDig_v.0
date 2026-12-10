import React, { useEffect, useMemo, useState } from 'react';
import { BarChart3, CalendarRange, CheckCircle2, FileSpreadsheet, Users } from 'lucide-react';
import rekapDinasSummaries from '../data/rekapDinasSummaries.json';
import { ACADEMIC_YEAR_OPTIONS, SEMESTER_OPTIONS } from '../constants/schoolConfig';
import { useSchool } from '../context/SchoolContext';

const MONTH_ORDER_ACADEMIC = [7, 8, 9, 10, 11, 12, 1, 2, 3, 4, 5, 6];

/**
 * Panel ringkasan rekap kehadiran bulanan resmi Dinas (2024–2027)
 * lengkap dengan filter Tahun Ajaran & Semester.
 */
export default function DinasMonthlySummaryPanel({ title = 'Rekap Kehadiran Bulanan Dinas (2024–2027)' }) {
  const { profile, activeAcademicYear } = useSchool();
  const isItAdmin = profile?.role === 'admin_it';
  const [academicYear, setAcademicYear] = useState('2026-2027');
  const [semester, setSemester] = useState('1');
  const [selectedClassName, setSelectedClassName] = useState('semua');

  useEffect(() => {
    if (!activeAcademicYear?.name) return;
    const normalized = String(activeAcademicYear.name).replace('/', '-');
    if (ACADEMIC_YEAR_OPTIONS.includes(normalized)) {
      setAcademicYear(normalized);
      setSemester(String(activeAcademicYear.semester || 1));
      setSelectedClassName('semua');
    }
  }, [activeAcademicYear?.id, activeAcademicYear?.name, activeAcademicYear?.semester]);

  const availableClasses = useMemo(() => {
    const names = new Set(
      rekapDinasSummaries
        .filter((r) => r.academic_year === academicYear)
        .map((r) => r.class_name)
    );
    return Array.from(names);
  }, [academicYear]);

  const filteredRows = useMemo(() => {
    return rekapDinasSummaries.filter((row) => {
      if (row.academic_year !== academicYear) return false;
      if (semester !== 'semua' && String(row.semester) !== String(semester)) return false;
      if (selectedClassName !== 'semua' && row.class_name !== selectedClassName) return false;
      return true;
    });
  }, [academicYear, semester, selectedClassName]);

  const monthlyChartData = useMemo(() => {
    const byMonth = new Map();
    for (const row of filteredRows) {
      const key = `${row.month_number}-${row.year}`;
      if (!byMonth.has(key)) {
        byMonth.set(key, {
          key,
          monthNumber: row.month_number,
          monthName: row.month_name,
          year: row.year,
          semester: row.semester,
          sakit: 0,
          izin: 0,
          alpa: 0,
          pctSum: 0,
          count: 0
        });
      }
      const bucket = byMonth.get(key);
      bucket.sakit += Number(row.total_sakit || 0);
      bucket.izin += Number(row.total_izin || 0);
      bucket.alpa += Number(row.total_alpa || 0);
      bucket.pctSum += Number(row.attendance_percentage || 0);
      bucket.count += 1;
    }

    return Array.from(byMonth.values())
      .map((b) => ({
        ...b,
        avgPct: b.count > 0 ? Number((b.pctSum / b.count).toFixed(2)) : 0
      }))
      .sort(
        (a, b) =>
          MONTH_ORDER_ACADEMIC.indexOf(a.monthNumber) -
          MONTH_ORDER_ACADEMIC.indexOf(b.monthNumber)
      );
  }, [filteredRows]);

  const kpi = useMemo(() => {
    if (filteredRows.length === 0) {
      return { totalSakit: 0, totalIzin: 0, totalAlpa: 0, avgPct: '0.00', totalClasses: 0 };
    }
    let totalSakit = 0;
    let totalIzin = 0;
    let totalAlpa = 0;
    let pctSum = 0;
    const classSet = new Set();

    for (const r of filteredRows) {
      totalSakit += Number(r.total_sakit || 0);
      totalIzin += Number(r.total_izin || 0);
      totalAlpa += Number(r.total_alpa || 0);
      pctSum += Number(r.attendance_percentage || 0);
      classSet.add(r.class_name);
    }

    return {
      totalSakit,
      totalIzin,
      totalAlpa,
      avgPct: (pctSum / filteredRows.length).toFixed(2),
      totalClasses: classSet.size
    };
  }, [filteredRows]);

  const handleAcademicYearChange = (nextYear) => {
    setAcademicYear(nextYear);
    setSelectedClassName('semua');
  };

  if (!isItAdmin) {
    return null;
  }

  return (
    <section className="no-print bg-white rounded-2xl border border-slate-200 overflow-hidden space-y-5 p-5 sm:p-6">
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#0099A8]/10 text-[#006F7A] border border-[#0099A8]/25">
            <FileSpreadsheet className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Data Historis &amp; Berjalan • Excel Dinas SD Binekas</span>
          </div>
          <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#1E293B]">
            {title}
          </h2>
          <p className="text-xs text-slate-500">
            Standar kalender akademik: <strong>Semester 1 (Ganjil)</strong> Juli–Desember •{' '}
            <strong>Semester 2 (Genap)</strong> Januari–Juni.
          </p>
        </div>

        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label
              htmlFor="dinas-summary-ta"
              className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1"
            >
              Tahun Ajaran
            </label>
            <select
              id="dinas-summary-ta"
              value={academicYear}
              onChange={(e) => handleAcademicYearChange(e.target.value)}
              className="min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-sm font-semibold text-slate-800 cursor-pointer"
            >
              {ACADEMIC_YEAR_OPTIONS.map((ta) => (
                <option key={ta} value={ta}>
                  TA {ta.replace('-', '/')}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="dinas-summary-sem"
              className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1"
            >
              Semester
            </label>
            <select
              id="dinas-summary-sem"
              value={semester}
              onChange={(e) => setSemester(e.target.value)}
              className="min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-sm font-semibold text-slate-800 cursor-pointer"
            >
              {SEMESTER_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="dinas-summary-class"
              className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1"
            >
              Kelas
            </label>
            <select
              id="dinas-summary-class"
              value={selectedClassName}
              onChange={(e) => setSelectedClassName(e.target.value)}
              className="min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-sm font-semibold text-slate-800 cursor-pointer"
            >
              <option value="semua">Semua Kelas ({availableClasses.length})</option>
              {availableClasses.map((cls) => (
                <option key={cls} value={cls}>
                  {cls}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* KPI Ringkas */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3.5">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Rata-rata Kehadiran
          </p>
          <p className="mt-1 font-display text-2xl font-extrabold text-[#006F7A] tabular-nums flex items-center gap-1.5">
            <CheckCircle2 className="w-5 h-5 text-[#76BC21]" aria-hidden="true" />
            <span>{kpi.avgPct}%</span>
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3.5">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Total Sakit
          </p>
          <p className="mt-1 font-display text-2xl font-extrabold text-[#B91C1C] tabular-nums">
            {kpi.totalSakit}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3.5">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Total Izin
          </p>
          <p className="mt-1 font-display text-2xl font-extrabold text-[#0369A1] tabular-nums">
            {kpi.totalIzin}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3.5">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Total Alpa • Kelas
          </p>
          <p className="mt-1 font-display text-2xl font-extrabold text-slate-800 tabular-nums flex items-center gap-2">
            <span className="text-[#991B1B]">{kpi.totalAlpa}</span>
            <span className="text-xs font-semibold text-slate-500 flex items-center gap-1">
              <Users className="w-3.5 h-3.5" aria-hidden="true" />
              {kpi.totalClasses} kelas
            </span>
          </p>
        </div>
      </div>

      {/* Grafik Batang Kehadiran Per Bulan */}
      {monthlyChartData.length > 0 && (
        <div className="rounded-xl border border-slate-200 p-4 bg-[#F8FAFC]/60 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
              <BarChart3 className="w-4 h-4 text-[#0099A8]" aria-hidden="true" />
              <span>Grafik Persentase Kehadiran Bulanan</span>
            </h3>
            <span className="text-[11px] font-semibold text-slate-500">
              {monthlyChartData.length} bulan terisi
            </span>
          </div>
          <div className="space-y-2.5">
            {monthlyChartData.map((m) => (
              <div key={m.key} className="grid grid-cols-12 items-center gap-2 text-xs">
                <div className="col-span-4 sm:col-span-3 font-bold text-slate-700 truncate">
                  {m.monthName} {m.year}{' '}
                  <span className="text-[10px] font-semibold text-slate-400">
                    (S{m.semester})
                  </span>
                </div>
                <div className="col-span-5 sm:col-span-6 bg-slate-200/80 rounded-full h-3 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#0099A8] to-[#76BC21]"
                    style={{ width: `${Math.min(100, Math.max(0, m.avgPct))}%` }}
                  />
                </div>
                <div className="col-span-3 text-right font-bold text-slate-800 tabular-nums">
                  {m.avgPct}%{' '}
                  <span className="hidden md:inline text-[10px] font-normal text-slate-500">
                    (S:{m.sakit} I:{m.izin} A:{m.alpa})
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tabel Data Rekap */}
      {filteredRows.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">
          <CalendarRange className="w-8 h-8 text-slate-300 mx-auto mb-2" aria-hidden="true" />
          Belum ada data rekap bulanan yang terisi untuk TA {academicYear.replace('-', '/')} pada filter semester ini.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200 max-h-[420px]">
          <table className="w-full text-left border-collapse">
            <thead className="sticky top-0 bg-[#F8FAFC] border-b border-slate-200 z-10">
              <tr className="text-[11px] font-bold uppercase text-slate-600">
                <th className="py-2.5 px-3">Bulan</th>
                <th className="py-2.5 px-3 text-center">Sem</th>
                <th className="py-2.5 px-3">Kelas</th>
                <th className="py-2.5 px-3 text-center">Siswa</th>
                <th className="py-2.5 px-3 text-center text-[#B91C1C]">Sakit</th>
                <th className="py-2.5 px-3 text-center text-[#0369A1]">Izin</th>
                <th className="py-2.5 px-3 text-center text-[#991B1B]">Alpa</th>
                <th className="py-2.5 px-3 text-right">Kehadiran (%)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filteredRows.map((row, idx) => (
                <tr key={`${row.academic_year}-${row.semester}-${row.month_number}-${row.class_name}-${idx}`} className="hover:bg-[#F8FAFC]">
                  <td className="py-2.5 px-3 font-semibold text-slate-800 whitespace-nowrap">
                    {row.month_name} {row.year}
                  </td>
                  <td className="py-2.5 px-3 text-center tabular-nums text-slate-600">
                    S{row.semester}
                  </td>
                  <td className="py-2.5 px-3 font-bold text-[#1E293B] whitespace-nowrap">
                    {row.class_name}
                  </td>
                  <td className="py-2.5 px-3 text-center tabular-nums">{row.student_count}</td>
                  <td className="py-2.5 px-3 text-center font-bold text-[#B91C1C] tabular-nums">
                    {row.total_sakit}
                  </td>
                  <td className="py-2.5 px-3 text-center font-bold text-[#0369A1] tabular-nums">
                    {row.total_izin}
                  </td>
                  <td className="py-2.5 px-3 text-center font-bold text-[#991B1B] tabular-nums">
                    {row.total_alpa}
                  </td>
                  <td className="py-2.5 px-3 text-right font-extrabold text-[#006F7A] tabular-nums">
                    {Number(row.attendance_percentage).toFixed(2)}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
