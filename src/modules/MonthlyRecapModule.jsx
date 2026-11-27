import React, { useState, useMemo } from 'react';
import { Download } from 'lucide-react';
import {
  FASE_CONFIG,
  ALL_CLASSES,
  CLASS_META,
  MONTH_OPTIONS
} from '../constants/schoolConfig';
import { downloadCsvFile } from '../utils/csv';

/**
 * Modul 3 Flowchart:
 * Rekap Bulanan — olah data otomatis dari Input Aplikasi.
 */
export default function MonthlyRecapModule({ monthlyAggregates, onNotify }) {
  const [selectedMonth, setSelectedMonth] = useState('2026-11');
  const [selectedFase, setSelectedFase] = useState('Semua Fase');

  const monthObj = MONTH_OPTIONS.find((m) => m.id === selectedMonth) || MONTH_OPTIONS[0];
  const monthFactor = selectedMonth === '2026-11' ? 1 : selectedMonth === '2026-10' ? 1.05 : 1.02;

  const filteredData = useMemo(() => {
    return monthlyAggregates
      .filter((item) => selectedFase === 'Semua Fase' || item.fase === selectedFase)
      .map((item) => {
        if (monthFactor === 1) return item;
        const extraHadir = selectedMonth === '2026-10' ? 2 : 1;
        const totalDays = item.totalDays + extraHadir;
        const hadir = item.hadir + extraHadir;
        const pct = Math.round(((hadir + item.terlambat) / totalDays) * 100);
        return { ...item, hadir, totalDays, pct };
      });
  }, [monthlyAggregates, selectedFase, monthFactor, selectedMonth]);

  const kpi = useMemo(() => {
    const totalStudents = filteredData.length;
    const avgPct =
      totalStudents > 0
        ? Math.round((filteredData.reduce((acc, s) => acc + s.pct, 0) / totalStudents) * 10) / 10
        : 0;
    const totalLate = filteredData.reduce((acc, s) => acc + s.terlambat, 0);
    const totalSia = filteredData.reduce((acc, s) => acc + s.sakit + s.izin + s.alfa, 0);
    return { totalStudents, avgPct, totalLate, totalSia };
  }, [filteredData]);

  const classChartData = useMemo(() => {
    const classesToDisplay =
      selectedFase === 'Semua Fase'
        ? ALL_CLASSES
        : FASE_CONFIG.find((f) => f.id === selectedFase)?.classes || ALL_CLASSES;

    return classesToDisplay.map((cls) => {
      const list = filteredData.filter((s) => s.className === cls);
      const pct =
        list.length > 0
          ? Math.round(list.reduce((acc, s) => acc + s.pct, 0) / list.length)
          : 0;
      return { className: cls, fase: CLASS_META[cls]?.fase || '-', count: list.length, pct };
    });
  }, [filteredData, selectedFase]);

  const handleExportMonthlyCsv = () => {
    const headers = [
      'Bulan',
      'Fase',
      'Kelas',
      'NISN',
      'Nama Siswa',
      'Hadir',
      'Terlambat',
      'Total Menit Telat',
      'Sakit',
      'Izin',
      'Alfa',
      'Persentase Hadir (%)'
    ];
    const rows = filteredData.map((s) => [
      monthObj.label,
      s.fase,
      s.className,
      s.nisn,
      s.name,
      s.hadir,
      s.terlambat,
      s.lateMinutes,
      s.sakit,
      s.izin,
      s.alfa,
      `${s.pct}%`
    ]);
    downloadCsvFile(`Rekap_Bulanan_${selectedMonth}_${selectedFase.replace(/\s+/g, '_')}.csv`, headers, rows);
    onNotify('success', 'Export Rekap Bulanan Berhasil', `Rekap ${monthObj.label} (${rows.length} siswa) telah diunduh.`);
  };

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-emerald-50 text-emerald-700 border border-emerald-200">
            Tahap 3 Flowchart
          </span>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-800 mt-1">
            Rekapitulasi Kehadiran Bulanan
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Olah data otomatis dari Input Aplikasi untuk bahan Weekly Report dan Rapor/Report.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs sm:text-sm font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer"
          >
            {MONTH_OPTIONS.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label}
              </option>
            ))}
          </select>

          <select
            value={selectedFase}
            onChange={(e) => setSelectedFase(e.target.value)}
            className="px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs sm:text-sm font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer"
          >
            <option value="Semua Fase">Semua Fase (A–C)</option>
            {FASE_CONFIG.map((f) => (
              <option key={f.id} value={f.id}>
                {f.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleExportMonthlyCsv}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs sm:text-sm shadow-xs transition cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Export CSV Rekap Bulanan</span>
          </button>
        </div>
      </div>

      {/* 4 Kartu KPI */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs">
          <p className="text-xs font-semibold text-slate-500">Total Siswa Terdata</p>
          <p className="text-2xl sm:text-3xl font-extrabold text-slate-800 mt-1">{kpi.totalStudents}</p>
          <p className="text-[11px] text-slate-400 mt-0.5">{selectedFase}</p>
        </div>
        <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs">
          <p className="text-xs font-semibold text-slate-500">Rata-rata Kehadiran</p>
          <p className="text-2xl sm:text-3xl font-extrabold text-emerald-600 mt-1">{kpi.avgPct}%</p>
          <p className="text-[11px] text-slate-400 mt-0.5">Periode {monthObj.label}</p>
        </div>
        <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs">
          <p className="text-xs font-semibold text-slate-500">Total Keterlambatan</p>
          <p className="text-2xl sm:text-3xl font-extrabold text-amber-500 mt-1">{kpi.totalLate}</p>
          <p className="text-[11px] text-slate-400 mt-0.5">Kejadian dalam 1 bulan</p>
        </div>
        <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs">
          <p className="text-xs font-semibold text-slate-500">Total Sakit / Izin / Alfa</p>
          <p className="text-2xl sm:text-3xl font-extrabold text-rose-600 mt-1">{kpi.totalSia}</p>
          <p className="text-[11px] text-slate-400 mt-0.5">Hari ketidakhadiran</p>
        </div>
      </div>

      {/* Grafik Batang Perbandingan Persentase Kehadiran per Kelas */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-extrabold text-slate-800 text-base">
              Grafik Persentase Kehadiran per Kelas ({monthObj.label})
            </h2>
            <p className="text-xs text-slate-500">
              Otomatis diperbarui saat status siswa diubah pada Modul Input Aplikasi.
            </p>
          </div>
          <div className="flex items-center gap-3 text-[11px] font-semibold text-slate-500">
            <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-xs bg-emerald-500" /> ≥ 92%</span>
            <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-xs bg-indigo-500" /> 85–91%</span>
            <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-xs bg-amber-500" /> &lt; 85%</span>
          </div>
        </div>

        <div className="grid grid-cols-3 sm:grid-cols-6 gap-3 items-end h-52 pt-4 pb-2 border-b border-slate-100">
          {classChartData.map((bar) => {
            const fill =
              bar.pct >= 92 ? 'bg-emerald-500' : bar.pct >= 85 ? 'bg-indigo-500' : 'bg-amber-500';
            return (
              <div key={bar.className} className="flex flex-col items-center justify-end h-full">
                <span className="text-xs font-extrabold text-slate-700 mb-1.5">{bar.pct}%</span>
                <div className="w-full max-w-[54px] h-36 bg-slate-100 rounded-t-xl flex items-end p-1">
                  <div
                    className={`w-full rounded-t-lg transition-all duration-500 ${fill}`}
                    style={{ height: `${Math.max(bar.pct, 8)}%` }}
                  />
                </div>
                <span className="text-xs font-extrabold text-slate-800 mt-2">Kelas {bar.className}</span>
                <span className="text-[10px] text-slate-400">{bar.fase}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Tabel Rekapitulasi Bulanan per Siswa */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <h2 className="font-extrabold text-slate-800 text-base">Tabel Rekapitulasi per Siswa</h2>
          <span className="text-xs font-semibold text-slate-500">{filteredData.length} siswa</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs uppercase tracking-wider text-slate-500">
                <th className="py-3 px-4 font-bold">Siswa & NISN</th>
                <th className="py-3 px-4 font-bold">Fase / Kelas</th>
                <th className="py-3 px-3 font-bold text-center text-emerald-700">H</th>
                <th className="py-3 px-3 font-bold text-center text-amber-600">T</th>
                <th className="py-3 px-3 font-bold text-center text-orange-600">S</th>
                <th className="py-3 px-3 font-bold text-center text-sky-600">I</th>
                <th className="py-3 px-3 font-bold text-center text-rose-600">A</th>
                <th className="py-3 px-4 font-bold text-right">Kehadiran</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredData.map((s) => (
                <tr key={s.id} className="hover:bg-slate-50/70">
                  <td className="py-3 px-4">
                    <p className="font-bold text-slate-800 text-xs sm:text-sm">{s.name}</p>
                    <p className="text-[11px] font-mono text-slate-400">{s.nisn}</p>
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap">
                    <span className="px-2 py-0.5 rounded-md text-xs font-bold bg-indigo-50 text-indigo-700">
                      {s.fase} • {s.className}
                    </span>
                  </td>
                  <td className="py-3 px-3 text-center font-bold text-emerald-700">{s.hadir}</td>
                  <td className="py-3 px-3 text-center font-bold text-amber-600">{s.terlambat}</td>
                  <td className="py-3 px-3 text-center font-bold text-orange-600">{s.sakit}</td>
                  <td className="py-3 px-3 text-center font-bold text-sky-600">{s.izin}</td>
                  <td className="py-3 px-3 text-center font-bold text-rose-600">{s.alfa}</td>
                  <td className="py-3 px-4 text-right">
                    <span
                      className={`inline-block px-2.5 py-1 rounded-full text-xs font-extrabold ${
                        s.pct >= 90
                          ? 'bg-emerald-50 text-emerald-700'
                          : s.pct >= 80
                          ? 'bg-amber-50 text-amber-700'
                          : 'bg-rose-50 text-rose-700'
                      }`}
                    >
                      {s.pct}%
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
