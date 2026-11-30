import React, { useState, useMemo } from 'react';
import {
  HeartPulse,
  Timer,
  Building2,
  Unlock,
  ShieldCheck,
  Download,
  FileCheck2
} from 'lucide-react';
import { FASE_CONFIG, ALL_CLASSES, CLASS_META } from '../constants/schoolConfig';
import { downloadCsvFile } from '../utils/csv';
import RestrictedAccessView from '../components/RestrictedAccessView';

/**
 * Modul 4B & 5 Flowchart:
 * Rapor / Report & 3 Komponen Akses Terbatas
 * (Kualitas Kesehatan, Keterlambatan, Laporan Dinas).
 */
export default function RestrictedRaporModule({
  currentRole,
  monthlyAggregates,
  uksFollowUps,
  onToggleUksStatus,
  onRequestLogoutToRole,
  onBackToAttendance,
  onNotify
}) {
  const [activeSubTab, setActiveSubTab] = useState('kesehatan');

  if (!currentRole.canAccessRestricted) {
    return (
      <RestrictedAccessView
        currentRole={currentRole}
        onRequestLogoutToRole={onRequestLogoutToRole}
        onBackToAttendance={onBackToAttendance}
      />
    );
  }

  const healthRecords = useMemo(() => {
    return monthlyAggregates
      .filter((s) => s.sakit > 0 || s.healthNotes.length > 0)
      .map((s) => ({
        ...s,
        uksStatus: uksFollowUps[s.nisn] || s.uksStatus || 'Perlu Pemantauan'
      }));
  }, [monthlyAggregates, uksFollowUps]);

  const healthByFase = useMemo(() => {
    return FASE_CONFIG.map((f) => {
      const list = monthlyAggregates.filter((s) => s.fase === f.id);
      const totalSickDays = list.reduce((acc, s) => acc + s.sakit, 0);
      const affectedStudents = list.filter((s) => s.sakit > 0).length;
      return { ...f, totalSickDays, affectedStudents };
    });
  }, [monthlyAggregates]);

  const lateRecords = useMemo(() => {
    return monthlyAggregates
      .filter((s) => s.terlambat > 0)
      .sort((a, b) => b.lateMinutes - a.lateMinutes);
  }, [monthlyAggregates]);

  const totalSchoolLateMinutes = lateRecords.reduce((acc, s) => acc + s.lateMinutes, 0);
  const repeatLateStudents = lateRecords.filter((s) => s.terlambat >= 2);

  const dinasRows = useMemo(() => {
    const effectiveDays = 20;
    return ALL_CLASSES.map((cls) => {
      const list = monthlyAggregates.filter((s) => s.className === cls);
      const totalSiswa = list.length;
      const sumHadir = list.reduce((a, s) => a + s.hadir + s.terlambat, 0);
      const sumS = list.reduce((a, s) => a + s.sakit, 0);
      const sumI = list.reduce((a, s) => a + s.izin, 0);
      const sumA = list.reduce((a, s) => a + s.alfa, 0);
      const maxSlots = totalSiswa * effectiveDays;
      const pctHadir = maxSlots > 0 ? Math.round((sumHadir / maxSlots) * 1000) / 10 : 0;
      const ready = list.every((s) => s.todayStatus !== 'Belum Diabsen');
      return {
        fase: CLASS_META[cls].fase,
        className: cls,
        wali: CLASS_META[cls].wali,
        totalSiswa,
        effectiveDays,
        pctHadir,
        sumS,
        sumI,
        sumA,
        docStatus: ready ? 'Siap Rapor & Dinas' : 'Menunggu Absen Hari Ini'
      };
    });
  }, [monthlyAggregates]);

  const handleExportHealthCsv = () => {
    const headers = ['Fase', 'Kelas', 'NISN', 'Nama Siswa', 'Total Hari Sakit', 'Riwayat Keluhan / Catatan UKS', 'Status Tindak Lanjut UKS'];
    const rows = healthRecords.map((s) => [
      s.fase, s.className, s.nisn, s.name, s.sakit, s.healthNotes.join(' | ') || '-', s.uksStatus
    ]);
    downloadCsvFile('Laporan_Kualitas_Kesehatan_UKS_SD_Bhinekas.csv', headers, rows);
    onNotify('success', 'Export Kualitas Kesehatan Berhasil', `${rows.length} catatan kesehatan siswa telah diunduh.`);
  };

  const handleExportLateCsv = () => {
    const headers = ['Fase', 'Kelas', 'NISN', 'Nama Siswa', 'Frekuensi Terlambat', 'Total Menit Terlambat', 'Kategori'];
    const rows = lateRecords.map((s) => [
      s.fase, s.className, s.nisn, s.name, s.terlambat, s.lateMinutes, s.terlambat >= 2 ? 'Terlambat Berulang' : 'Sesekali'
    ]);
    downloadCsvFile('Laporan_Keterlambatan_SD_Bhinekas.csv', headers, rows);
    onNotify('success', 'Export Data Keterlambatan Berhasil', `${rows.length} data keterlambatan telah diunduh.`);
  };

  const handleExportDinasCsv = () => {
    const headers = ['Fase', 'Kelas', 'Wali Kelas', 'Jumlah Siswa', 'Hari Efektif', 'Persentase Hadir (%)', 'Total Sakit', 'Total Izin', 'Total Alfa', 'Status Dokumen Rapor'];
    const rows = dinasRows.map((d) => [
      d.fase, `Kelas ${d.className}`, d.wali, d.totalSiswa, d.effectiveDays, `${d.pctHadir}%`, d.sumS, d.sumI, d.sumA, d.docStatus
    ]);
    downloadCsvFile('Laporan_Dinas_Pendidikan_SD_Bhinekas_Nov2026.csv', headers, rows);
    onNotify('success', 'Export Laporan Dinas Berhasil', 'Rekap formal administrasi Dinas Pendidikan telah diunduh.');
  };

  const subTabs = [
    { id: 'kesehatan', label: 'Kualitas Kesehatan', icon: HeartPulse, count: healthRecords.length },
    { id: 'keterlambatan', label: 'Keterlambatan', icon: Timer, count: lateRecords.length },
    { id: 'dinas', label: 'Laporan Dinas', icon: Building2, count: dinasRows.length }
  ];

  return (
    <div className="space-y-5">
      <div className="bg-gradient-to-r from-indigo-700 via-indigo-800 to-slate-800 rounded-3xl p-5 sm:p-6 text-white shadow-md flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/20 border border-emerald-300/40 text-emerald-200">
              <Unlock className="w-3.5 h-3.5" />
              Akses Terbatas Terverifikasi ({currentRole.label})
            </span>
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-white/10 text-indigo-100">
              Tahap 4B & 5 Flowchart
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold">
            Rapor / Report — 3 Komponen Informasi Terbatas
          </h1>
          <p className="text-xs sm:text-sm text-indigo-100/90 mt-1">
            Dokumentasi evaluasi rapor, kualitas kesehatan siswa (UKS), keterlambatan, dan administrasi Dinas Pendidikan.
          </p>
        </div>

        <div className="bg-white/10 border border-white/15 rounded-2xl p-3 text-xs shrink-0">
          <p className="font-bold text-indigo-100">Grup Berwenang (RBAC):</p>
          <p className="text-white font-semibold mt-0.5">UKS • Manajemen • Admin • IT</p>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200/80 p-2 flex flex-wrap gap-1.5 shadow-xs">
        {subTabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeSubTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveSubTab(tab.id)}
              className={`flex-1 min-w-[160px] flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-xs sm:text-sm font-bold transition cursor-pointer ${
                active
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{tab.label}</span>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                  active ? 'bg-white/20 text-white' : 'bg-slate-200/70 text-slate-600'
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {currentRole.id === 'uks' && activeSubTab !== 'kesehatan' && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-2xl px-4 py-3 text-xs text-emerald-900 flex items-center gap-2.5">
          <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>
            <strong>Info Hak Akses UKS:</strong> Sesuai kebijakan 4 peran terbatas pada Flowchart, UKS dapat meninjau tab ini secara <em>read-only</em> sebagai referensi, sementara kewenangan tindak lanjut penuh UKS berada pada tab <strong>Kualitas Kesehatan</strong>.
          </span>
        </div>
      )}

      {activeSubTab === 'kesehatan' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {healthByFase.map((f) => (
              <div key={f.id} className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-500">{f.label}</span>
                  <HeartPulse className="w-4 h-4 text-orange-500" />
                </div>
                <p className="text-2xl font-extrabold text-slate-800 mt-1">
                  {f.totalSickDays} <span className="text-xs font-semibold text-slate-400">hari sakit</span>
                </p>
                <p className="text-xs text-slate-500 mt-0.5">{f.affectedStudents} siswa tercatat sakit bulan ini</p>
              </div>
            ))}
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="font-extrabold text-slate-800 text-base">
                  Daftar Riwayat Sakit & Tindak Lanjut UKS
                </h2>
                <p className="text-xs text-slate-500">
                  Mencakup catatan gejala yang diinput guru pada Modul Absensi Harian.
                </p>
              </div>
              <button
                type="button"
                onClick={handleExportHealthCsv}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer self-start sm:self-auto"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export CSV Kesehatan</span>
              </button>
            </div>

            <div className="divide-y divide-slate-100">
              {healthRecords.map((rec) => {
                const isDone = rec.uksStatus === 'Sudah Ditangani';
                return (
                  <div key={rec.id} className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="font-extrabold text-slate-800 text-sm">{rec.name}</p>
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-indigo-50 text-indigo-700">
                          {rec.fase} • Kelas {rec.className}
                        </span>
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-orange-50 text-orange-700">
                          {rec.sakit} Hari Sakit
                        </span>
                      </div>
                      <p className="text-xs text-slate-600">
                        <strong>Keluhan / Catatan:</strong>{' '}
                        {rec.healthNotes.length > 0 ? rec.healthNotes.join(' • ') : 'Sakit (tanpa rincian gejala)'}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`px-2.5 py-1 rounded-full text-xs font-bold border ${
                          isDone
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-amber-50 text-amber-800 border-amber-200'
                        }`}
                      >
                        {rec.uksStatus}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          onToggleUksStatus(
                            rec.nisn,
                            rec.name,
                            isDone ? 'Perlu Pemantauan' : 'Sudah Ditangani'
                          )
                        }
                        className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition cursor-pointer"
                      >
                        {isDone ? 'Ubah ke Pantau' : 'Tandai Ditangani'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {activeSubTab === 'keterlambatan' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs">
              <p className="text-xs font-semibold text-slate-500">Siswa Tercatat Terlambat</p>
              <p className="text-2xl font-extrabold text-amber-600 mt-1">{lateRecords.length} Siswa</p>
            </div>
            <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs">
              <p className="text-xs font-semibold text-slate-500">Total Akumulasi Menit</p>
              <p className="text-2xl font-extrabold text-slate-800 mt-1">{totalSchoolLateMinutes} Menit</p>
            </div>
            <div className="bg-white rounded-2xl p-4 border border-amber-200 bg-amber-50/30 shadow-xs">
              <p className="text-xs font-semibold text-amber-800">Terlambat Berulang (≥ 2x)</p>
              <p className="text-2xl font-extrabold text-rose-600 mt-1">{repeatLateStudents.length} Siswa</p>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="font-extrabold text-slate-800 text-base">
                  Analisis Frekuensi & Menit Keterlambatan
                </h2>
                <p className="text-xs text-slate-500">
                  Diurutkan dari akumulasi menit keterlambatan tertinggi untuk pembinaan kedisiplinan.
                </p>
              </div>
              <button
                type="button"
                onClick={handleExportLateCsv}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer self-start sm:self-auto"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export CSV Keterlambatan</span>
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                    <th className="py-3 px-4 font-bold">Siswa</th>
                    <th className="py-3 px-4 font-bold">Fase / Kelas</th>
                    <th className="py-3 px-4 font-bold text-center">Frekuensi</th>
                    <th className="py-3 px-4 font-bold text-center">Total Menit</th>
                    <th className="py-3 px-4 font-bold text-right">Status Pembinaan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {lateRecords.map((s) => (
                    <tr key={s.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4">
                        <p className="font-bold text-slate-800 text-xs sm:text-sm">{s.name}</p>
                        <p className="text-[11px] font-mono text-slate-400">{s.nisn}</p>
                      </td>
                      <td className="py-3 px-4 text-xs font-bold text-slate-600">
                        {s.fase} • {s.className}
                      </td>
                      <td className="py-3 px-4 text-center font-extrabold text-amber-600">{s.terlambat}x</td>
                      <td className="py-3 px-4 text-center font-mono font-bold text-slate-800">
                        {s.lateMinutes} mnt
                      </td>
                      <td className="py-3 px-4 text-right">
                        <span
                          className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                            s.terlambat >= 2
                              ? 'bg-rose-50 text-rose-700 border border-rose-200'
                              : 'bg-amber-50 text-amber-700 border border-amber-200'
                          }`}
                        >
                          {s.terlambat >= 2 ? 'Terlambat Berulang' : 'Pantauan Ringan'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {activeSubTab === 'dinas' && (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-extrabold text-slate-800 text-base">
                Rekap Formal Laporan Dinas Pendidikan & Kesiapan Rapor
              </h2>
              <p className="text-xs text-slate-500">
                Format administrasi resmi SD Bhinekas — Periode November 2026 (20 Hari Efektif).
              </p>
            </div>
            <button
              type="button"
              onClick={handleExportDinasCsv}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer self-start sm:self-auto"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV Laporan Dinas</span>
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                  <th className="py-3 px-4 font-bold">Fase & Kelas</th>
                  <th className="py-3 px-4 font-bold">Wali Kelas</th>
                  <th className="py-3 px-3 font-bold text-center">Siswa</th>
                  <th className="py-3 px-3 font-bold text-center">Hari Efektif</th>
                  <th className="py-3 px-3 font-bold text-center">Hadir (%)</th>
                  <th className="py-3 px-3 font-bold text-center">S / I / A</th>
                  <th className="py-3 px-4 font-bold text-right">Kesiapan Rapor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {dinasRows.map((d) => (
                  <tr key={d.className} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-bold text-slate-800 whitespace-nowrap">
                      {d.fase} — Kelas {d.className}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600">{d.wali}</td>
                    <td className="py-3 px-3 text-center font-bold">{d.totalSiswa}</td>
                    <td className="py-3 px-3 text-center font-mono text-xs">{d.effectiveDays}</td>
                    <td className="py-3 px-3 text-center font-extrabold text-emerald-700">{d.pctHadir}%</td>
                    <td className="py-3 px-3 text-center font-mono text-xs text-slate-600">
                      {d.sumS} / {d.sumI} / {d.sumA}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold ${
                          d.docStatus.startsWith('Siap')
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-amber-50 text-amber-800 border border-amber-200'
                        }`}
                      >
                        <FileCheck2 className="w-3.5 h-3.5" />
                        {d.docStatus}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
