import React, { useState, useMemo } from 'react';
import { Download, Eye, Copy, Check, X } from 'lucide-react';
import { ALL_CLASSES, CLASS_META } from '../constants/schoolConfig';
import { copyTextSafe } from '../utils/formatters';
import { downloadCsvFile } from '../utils/csv';

/**
 * Modul 4A Flowchart:
 * Weekly Report (Laporan Mingguan ke Orang Tua).
 */
export default function WeeklyReportModule({ students, dailyRecords, onNotify }) {
  const [selectedWeek, setSelectedWeek] = useState(4);
  const [selectedClass, setSelectedClass] = useState('Semua Kelas');
  const [previewStudent, setPreviewStudent] = useState(null);
  const [copiedId, setCopiedId] = useState(null);

  const weeklyRows = useMemo(() => {
    return students
      .filter((s) => selectedClass === 'Semua Kelas' || s.className === selectedClass)
      .map((s) => {
        const base = s.weeklyPrior[selectedWeek] || { H: 5, T: 0, S: 0, I: 0, A: 0 };
        let H = base.H;
        let T = base.T;
        let S = base.S;
        let I = base.I;
        let A = base.A;
        let latestNote = '';

        if (selectedWeek === 4) {
          const rec = dailyRecords[s.nisn];
          if (rec) {
            if (rec.status === 'Hadir') H += 1;
            else if (rec.status === 'Terlambat') {
              T += 1;
              latestNote = `Terlambat ${rec.lateMinutes || 10} menit`;
            } else if (rec.status === 'Sakit') {
              S += 1;
              latestNote = rec.healthNote || 'Sakit';
            } else if (rec.status === 'Izin') {
              I += 1;
              latestNote = rec.note || 'Izin';
            } else if (rec.status === 'Alfa') {
              A += 1;
              latestNote = rec.note || 'Tanpa keterangan';
            }
          }
        }

        const needsAttention = A >= 1 || S >= 2 || T >= 2;
        return {
          ...s,
          weekStats: { H, T, S, I, A },
          statusPemantauan: needsAttention ? 'Perlu Perhatian' : 'Aman',
          latestNote
        };
      });
  }, [students, selectedWeek, selectedClass, dailyRecords]);

  const buildParentReportText = (row) => {
    const { H, T, S, I, A } = row.weekStats;
    const wali = CLASS_META[row.className]?.wali || 'Wali Kelas SD Bhinekas';
    return [
      `Yth. ${row.parentName}`,
      `Orang Tua / Wali dari ananda *${row.name}* (Kelas ${row.className} / ${row.fase})`,
      ``,
      `Berikut kami sampaikan *Weekly Report Kehadiran Siswa SD Bhinekas* untuk *Minggu ke-${selectedWeek} (November 2026)*:`,
      `• Hadir Tepat Waktu : ${H} hari`,
      `• Terlambat         : ${T} hari`,
      `• Sakit             : ${S} hari`,
      `• Izin              : ${I} hari`,
      `• Tanpa Keterangan  : ${A} hari`,
      `• Status Pemantauan : ${row.statusPemantauan}`,
      row.latestNote ? `• Catatan Guru      : ${row.latestNote}` : '',
      ``,
      `Terima kasih atas kerja sama Bapak/Ibu dalam mendampingi kedisiplinan dan kesehatan ananda.`,
      `Hormat kami,`,
      `${wali} — SD Bhinekas`
    ]
      .filter(Boolean)
      .join('\n');
  };

  const handleCopyText = async (row) => {
    const text = buildParentReportText(row);
    const ok = await copyTextSafe(text);
    if (ok) {
      setCopiedId(row.id);
      setTimeout(() => setCopiedId(null), 2500);
      onNotify('success', 'Laporan Disalin', `Teks Weekly Report ${row.name} siap ditempel ke WhatsApp orang tua.`);
    }
  };

  const handleExportWeeklyCsv = () => {
    const headers = [
      'Minggu',
      'Fase',
      'Kelas',
      'NISN',
      'Nama Siswa',
      'Orang Tua',
      'No HP',
      'Hadir',
      'Terlambat',
      'Sakit',
      'Izin',
      'Alfa',
      'Status Pemantauan'
    ];
    const rows = weeklyRows.map((r) => [
      `Minggu ${selectedWeek}`,
      r.fase,
      r.className,
      r.nisn,
      r.name,
      r.parentName,
      r.parentPhone,
      r.weekStats.H,
      r.weekStats.T,
      r.weekStats.S,
      r.weekStats.I,
      r.weekStats.A,
      r.statusPemantauan
    ]);
    downloadCsvFile(`Weekly_Report_Minggu_${selectedWeek}_${selectedClass.replace(/\s+/g, '_')}.csv`, headers, rows);
    onNotify('success', 'Export Weekly Report Berhasil', `File Weekly Report Minggu ke-${selectedWeek} telah diunduh.`);
  };

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-sky-50 text-sky-700 border border-sky-200">
            Tahap 4A Flowchart
          </span>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-800 mt-1">
            Weekly Report (Laporan Mingguan ke Orang Tua)
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Pemantauan kehadiran siswa secara berkala setiap pekan untuk disampaikan kepada wali murid.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex bg-slate-100 p-1 rounded-xl">
            {[1, 2, 3, 4].map((wk) => (
              <button
                key={wk}
                type="button"
                onClick={() => setSelectedWeek(wk)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                  selectedWeek === wk ? 'bg-white text-indigo-700 shadow-xs' : 'text-slate-600 hover:text-slate-800'
                }`}
              >
                Minggu {wk}
              </button>
            ))}
          </div>

          <select
            value={selectedClass}
            onChange={(e) => setSelectedClass(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer"
          >
            <option value="Semua Kelas">Semua Kelas</option>
            {ALL_CLASSES.map((cls) => (
              <option key={cls} value={cls}>
                Kelas {cls}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleExportWeeklyCsv}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-xs transition cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Export CSV Weekly Report</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {weeklyRows.map((row) => {
          const isAlert = row.statusPemantauan === 'Perlu Perhatian';
          return (
            <div
              key={row.id}
              className={`bg-white rounded-2xl p-4 border shadow-xs flex flex-col justify-between gap-3 ${
                isAlert ? 'border-amber-200' : 'border-slate-200/80'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="font-extrabold text-slate-800 text-sm">{row.name}</h3>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-slate-100 text-slate-600">
                      Kelas {row.className}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Wali Murid: <strong className="text-slate-700">{row.parentName}</strong> ({row.parentPhone})
                  </p>
                </div>

                <span
                  className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold shrink-0 border ${
                    isAlert
                      ? 'bg-amber-50 text-amber-800 border-amber-200'
                      : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  }`}
                >
                  {row.statusPemantauan}
                </span>
              </div>

              <div className="grid grid-cols-5 gap-1.5 text-center">
                {[
                  { k: 'Hadir', v: row.weekStats.H, cls: 'text-emerald-700 bg-emerald-50/70' },
                  { k: 'Telat', v: row.weekStats.T, cls: 'text-amber-700 bg-amber-50/70' },
                  { k: 'Sakit', v: row.weekStats.S, cls: 'text-orange-700 bg-orange-50/70' },
                  { k: 'Izin', v: row.weekStats.I, cls: 'text-sky-700 bg-sky-50/70' },
                  { k: 'Alfa', v: row.weekStats.A, cls: 'text-rose-700 bg-rose-50/70' }
                ].map((box) => (
                  <div key={box.k} className={`rounded-xl py-1.5 px-1 ${box.cls}`}>
                    <p className="text-[10px] font-semibold opacity-80">{box.k}</p>
                    <p className="text-sm font-extrabold">{box.v}</p>
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                <span className="text-[11px] text-slate-400 truncate">
                  {row.latestNote ? `Catatan: ${row.latestNote}` : `Periode Minggu ke-${selectedWeek}`}
                </span>
                <button
                  type="button"
                  onClick={() => setPreviewStudent(row)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold text-xs shrink-0 transition cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>Pratinjau & Salin Laporan</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {previewStudent && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 max-w-lg w-full overflow-hidden">
            <div className="px-6 py-4 bg-indigo-600 text-white flex items-center justify-between">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-200">
                  Weekly Report — Minggu ke-{selectedWeek}
                </p>
                <h3 className="font-extrabold text-base">Kartu Ringkasan Laporan Orang Tua</h3>
              </div>
              <button
                type="button"
                onClick={() => setPreviewStudent(null)}
                className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="flex items-center justify-between text-xs bg-slate-50 p-3 rounded-xl border border-slate-200">
                <div>
                  <p className="font-bold text-slate-800">{previewStudent.parentName}</p>
                  <p className="text-slate-500 font-mono">{previewStudent.parentPhone}</p>
                </div>
                <span className="px-2.5 py-1 rounded-full font-bold bg-indigo-50 text-indigo-700">
                  Kelas {previewStudent.className}
                </span>
              </div>

              <pre className="whitespace-pre-wrap font-sans text-xs sm:text-sm text-slate-700 bg-emerald-50/40 border border-emerald-200/80 rounded-2xl p-4 leading-relaxed max-h-72 overflow-y-auto">
                {buildParentReportText(previewStudent)}
              </pre>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setPreviewStudent(null)}
                  className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  Tutup
                </button>
                <button
                  type="button"
                  onClick={() => handleCopyText(previewStudent)}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs transition cursor-pointer"
                >
                  {copiedId === previewStudent.id ? (
                    <>
                      <Check className="w-4 h-4" />
                      <span>Tersalin!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4" />
                      <span>Salin Teks untuk Orang Tua</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
