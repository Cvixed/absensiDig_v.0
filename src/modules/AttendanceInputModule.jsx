import React, { useState, useMemo, useRef } from 'react';
import {
  ClipboardList,
  CheckCheck,
  CheckCircle2,
  Upload,
  Download,
  Search,
  FileSpreadsheet,
  Sparkles,
  Timer,
  Stethoscope,
  Info,
  X
} from 'lucide-react';
import {
  FASE_CONFIG,
  ALL_CLASSES,
  CLASS_META,
  STATUS_OPTIONS,
  STATUS_STYLE
} from '../constants/schoolConfig';
import { formatDateIndo, getCurrentTimeWIB, getInitials } from '../utils/formatters';
import { downloadCsvFile, parseCsvText } from '../utils/csv';

/**
 * Modul 1 & 2 Flowchart:
 * Absensi Awal & Input Aplikasi (berdasarkan Level / Fase).
 */
export default function AttendanceInputModule({
  currentRole,
  students,
  selectedDate,
  setSelectedDate,
  dailyRecords,
  onUpdateRecord,
  onMarkClassPresent,
  onCommitCsvImport,
  onNotify
}) {
  const [selectedFase, setSelectedFase] = useState('Fase B');
  const [selectedClass, setSelectedClass] = useState('4A');
  const [searchQuery, setSearchQuery] = useState('');
  const [showCsvPanel, setShowCsvPanel] = useState(false);
  const [csvPreview, setCsvPreview] = useState(null);
  const [lastSavedAt, setLastSavedAt] = useState('');
  const fileInputRef = useRef(null);

  const availableClasses = useMemo(() => {
    if (selectedFase === 'Semua Fase') return ALL_CLASSES;
    const found = FASE_CONFIG.find((f) => f.id === selectedFase);
    return found ? found.classes : ALL_CLASSES;
  }, [selectedFase]);

  const handleFaseChange = (faseId) => {
    setSelectedFase(faseId);
    if (faseId !== 'Semua Fase') {
      const found = FASE_CONFIG.find((f) => f.id === faseId);
      if (found && !found.classes.includes(selectedClass)) {
        setSelectedClass(found.classes[0]);
      }
    }
  };

  const filteredStudents = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return students
      .filter((s) => {
        const matchFase = selectedFase === 'Semua Fase' || s.fase === selectedFase;
        const matchClass = selectedClass === 'Semua Kelas' || s.className === selectedClass;
        const matchQ = !q || s.name.toLowerCase().includes(q) || s.nisn.includes(q);
        return matchFase && matchClass && matchQ;
      })
      .map((s) => ({
        ...s,
        record: dailyRecords[s.nisn] || {
          status: 'Belum Diabsen',
          lateMinutes: 0,
          healthNote: '',
          note: '',
          time: '-'
        }
      }));
  }, [students, selectedFase, selectedClass, searchQuery, dailyRecords]);

  const progress = useMemo(() => {
    const total = filteredStudents.length;
    const recorded = filteredStudents.filter((s) => s.record.status !== 'Belum Diabsen').length;
    const hadir = filteredStudents.filter((s) => s.record.status === 'Hadir').length;
    const terlambat = filteredStudents.filter((s) => s.record.status === 'Terlambat').length;
    const sakit = filteredStudents.filter((s) => s.record.status === 'Sakit').length;
    const izin = filteredStudents.filter((s) => s.record.status === 'Izin').length;
    const alfa = filteredStudents.filter((s) => s.record.status === 'Alfa').length;
    const pct = total > 0 ? Math.round((recorded / total) * 100) : 0;
    return { total, recorded, hadir, terlambat, sakit, izin, alfa, pct };
  }, [filteredStudents]);

  const handleExportDailyCsv = () => {
    const headers = [
      'Tanggal',
      'Fase',
      'Kelas',
      'NISN',
      'Nama Siswa',
      'Status',
      'Menit Terlambat',
      'Catatan Kesehatan (UKS)',
      'Keterangan Lain',
      'Waktu Catat'
    ];
    const rows = filteredStudents.map((s) => [
      selectedDate,
      s.fase,
      s.className,
      s.nisn,
      s.name,
      s.record.status,
      s.record.lateMinutes || 0,
      s.record.healthNote || '',
      s.record.note || '',
      s.record.time || '-'
    ]);
    const labelCls = selectedClass === 'Semua Kelas' ? selectedFase.replace(/\s+/g, '_') : `Kelas_${selectedClass}`;
    downloadCsvFile(`Absensi_Harian_${labelCls}_${selectedDate}.csv`, headers, rows);
    onNotify(
      'success',
      'Export CSV Harian Berhasil',
      `File Absensi_Harian_${labelCls}_${selectedDate}.csv (${rows.length} siswa) siap dibuka di Excel.`
    );
  };

  const parseAttendanceCsv = (text, fileName) => {
    const { headers, rows } = parseCsvText(text);
    if (headers.length === 0 || rows.length === 0) {
      onNotify('warning', 'File CSV Kosong', 'Pastikan file memiliki header dan minimal satu baris data.');
      return;
    }

    const norm = headers.map((h) => h.toLowerCase().trim());
    const idxNisn = norm.findIndex((h) => h.includes('nisn'));
    const idxName = norm.findIndex((h) => h.includes('nama'));
    const idxStatus = norm.findIndex((h) => h.includes('status'));
    const idxLate = norm.findIndex((h) => h.includes('menit') || h.includes('terlambat'));
    const idxHealth = norm.findIndex((h) => h.includes('kesehatan') || h.includes('gejala') || h.includes('uks'));
    const idxNote = norm.findIndex((h) => h.includes('keterangan') || h.includes('catatan'));

    const parsedRows = rows.map((cols, i) => {
      const nisn = (cols[idxNisn !== -1 ? idxNisn : 0] || '').trim();
      const name = (cols[idxName !== -1 ? idxName : 1] || '').trim();
      const rawStatus = (cols[idxStatus !== -1 ? idxStatus : 2] || '').trim();
      const matchedStatus = STATUS_OPTIONS.find((st) => st.toLowerCase() === rawStatus.toLowerCase());
      const lateMinutes = parseInt(cols[idxLate !== -1 ? idxLate : 3] || '0', 10) || 0;
      const healthNote = (cols[idxHealth !== -1 ? idxHealth : 4] || '').trim();
      const note = (cols[idxNote !== -1 ? idxNote : 5] || '').trim();

      const studentMatch = students.find((s) => s.nisn === nisn);
      const errors = [];
      if (!nisn) errors.push('NISN kosong');
      else if (!studentMatch) errors.push('NISN tidak terdaftar');
      if (!matchedStatus) errors.push(`Status "${rawStatus || '-'}" tidak valid`);

      return {
        rowNum: i + 1,
        nisn,
        name: name || studentMatch?.name || '-',
        className: studentMatch?.className || '-',
        status: matchedStatus || rawStatus,
        lateMinutes: matchedStatus === 'Terlambat' ? Math.max(lateMinutes, 5) : 0,
        healthNote: matchedStatus === 'Sakit' ? healthNote : '',
        note,
        isValid: errors.length === 0,
        errorMsg: errors.join(', ')
      };
    });

    setCsvPreview({
      fileName,
      rows: parsedRows,
      validCount: parsedRows.filter((r) => r.isValid).length,
      errorCount: parsedRows.filter((r) => !r.isValid).length
    });
  };

  const handleFileChange = (file) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      if (typeof e.target?.result === 'string') {
        parseAttendanceCsv(e.target.result, file.name);
      }
    };
    reader.readAsText(file, 'UTF-8');
  };

  const handleLoadSampleCsv = () => {
    const sample = [
      'NISN,Nama Siswa,Status,Menit Terlambat,Catatan Kesehatan (UKS),Keterangan Lain',
      '0154004004,Kirana Dewi Anggraini,Hadir,0,,Hadir tepat waktu (impor CSV)',
      '0154004001,Aditya Pratama,Terlambat,10,,Terlambat hujan pagi',
      '0172002003,Fathia Nur Rahma,Sakit,0,Flu dan pusing ringan,Info orang tua via WA',
      '9999999999,Contoh Baris Error,StatusSalah,0,,Baris uji validasi'
    ].join('\n');
    parseAttendanceCsv(sample, `Contoh_Import_Absensi_${selectedDate}.csv`);
  };

  const handleConfirmCsvImport = () => {
    if (!csvPreview) return;
    const validRows = csvPreview.rows.filter((r) => r.isValid);
    if (validRows.length === 0) return;
    onCommitCsvImport(selectedDate, validRows);
    setCsvPreview(null);
    setShowCsvPanel(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleSaveBatch = () => {
    const now = getCurrentTimeWIB();
    setLastSavedAt(now);
    onNotify(
      'success',
      'Data Absensi Tersimpan (Simulasi Lokal)',
      `Presensi ${selectedClass === 'Semua Kelas' ? selectedFase : `Kelas ${selectedClass}`} (${formatDateIndo(selectedDate)}) otomatis tersinkron ke Rekap Bulanan, Weekly Report, dan Rapor.`
    );
  };

  const isReadOnly = !currentRole.canEditAttendance;

  return (
    <div className="space-y-5">
      {/* Header Tahap 1 & 2 */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-indigo-50 text-indigo-700 border border-indigo-200">
                Tahap 1 & 2 Flowchart
              </span>
              <span className="text-xs text-slate-500 font-medium">
                {selectedClass !== 'Semua Kelas' && CLASS_META[selectedClass]
                  ? `Wali Kelas ${selectedClass}: ${CLASS_META[selectedClass].wali}`
                  : 'Pencatatan Kehadiran Berdasarkan Level / Fase'}
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-800">
              Absensi Awal & Input Aplikasi
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
              {formatDateIndo(selectedDate)}
              {lastSavedAt && (
                <span className="ml-2 text-emerald-600 font-bold">• Disimpan {lastSavedAt}</span>
              )}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                Level / Fase
              </label>
              <select
                value={selectedFase}
                onChange={(e) => handleFaseChange(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs sm:text-sm font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer"
              >
                <option value="Semua Fase">Semua Fase (A–C)</option>
                {FASE_CONFIG.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                Kelas
              </label>
              <select
                value={selectedClass}
                onChange={(e) => setSelectedClass(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs sm:text-sm font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer"
              >
                <option value="Semua Kelas">Semua Kelas ({availableClasses.join(', ')})</option>
                {availableClasses.map((cls) => (
                  <option key={cls} value={cls}>
                    Kelas {cls}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                Tanggal Absensi
              </label>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs sm:text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer"
              />
            </div>
          </div>
        </div>

        {/* Progres Absensi Hari Ini */}
        <div className="bg-slate-50 rounded-xl p-3.5 border border-slate-200/70">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm mb-2">
            <span className="font-bold text-slate-700 flex items-center gap-1.5">
              <ClipboardList className="w-4 h-4 text-indigo-600" />
              Progres Absensi Hari Ini ({progress.recorded}/{progress.total} Siswa)
            </span>
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
              <span className="text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md">H: {progress.hadir}</span>
              <span className="text-amber-700 bg-amber-50 px-2 py-0.5 rounded-md">T: {progress.terlambat}</span>
              <span className="text-orange-700 bg-orange-50 px-2 py-0.5 rounded-md">S: {progress.sakit}</span>
              <span className="text-sky-700 bg-sky-50 px-2 py-0.5 rounded-md">I: {progress.izin}</span>
              <span className="text-rose-700 bg-rose-50 px-2 py-0.5 rounded-md">A: {progress.alfa}</span>
            </div>
          </div>
          <div className="w-full h-2.5 bg-slate-200 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                progress.pct === 100 ? 'bg-emerald-500' : 'bg-indigo-600'
              }`}
              style={{ width: `${progress.pct}%` }}
            />
          </div>
        </div>

        {isReadOnly && (
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center gap-2">
            <Info className="w-4 h-4 shrink-0" />
            <span>
              Mode <strong>{currentRole.label}</strong> bersifat <em>Lihat Saja</em> pada form input harian. Keluar lalu masuk sebagai <strong>Guru / Admin</strong> jika ingin menguji input presensi.
            </span>
          </div>
        )}
      </div>

      {/* Toolbar Aksi Cepat & Pencarian */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={isReadOnly}
            onClick={() => onMarkClassPresent(selectedDate, filteredStudents.map((s) => s.nisn))}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-200 disabled:text-slate-400 text-white font-bold text-xs sm:text-sm transition cursor-pointer"
          >
            <CheckCheck className="w-4 h-4" />
            <span>Tandai Semua Hadir</span>
          </button>

          <button
            type="button"
            disabled={isReadOnly}
            onClick={handleSaveBatch}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-200 disabled:text-slate-400 text-white font-bold text-xs sm:text-sm transition cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>Simpan Presensi</span>
          </button>

          <button
            type="button"
            disabled={!currentRole.canImportCsv}
            title={
              currentRole.canImportCsv
                ? 'Import presensi harian dari CSV'
                : 'Import CSV khusus peran Admin Sekolah, Manajemen, atau IT'
            }
            onClick={() => setShowCsvPanel((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl font-bold text-xs sm:text-sm border transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
              showCsvPanel
                ? 'bg-indigo-50 text-indigo-700 border-indigo-300'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
          >
            <Upload className="w-4 h-4 text-indigo-600" />
            <span>Import CSV</span>
          </button>

          <button
            type="button"
            onClick={handleExportDailyCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white hover:bg-slate-50 text-slate-700 font-bold text-xs sm:text-sm border border-slate-200 transition cursor-pointer"
          >
            <Download className="w-4 h-4 text-emerald-600" />
            <span>Export CSV Harian</span>
          </button>
        </div>

        <div className="relative w-full lg:w-64">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari nama / NISN siswa..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 text-xs sm:text-sm"
          />
        </div>
      </div>

      {/* PANEL IMPORT CSV */}
      {showCsvPanel && currentRole.canImportCsv && (
        <div className="bg-white rounded-2xl border-2 border-indigo-200 shadow-sm p-5 space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="font-extrabold text-slate-800 text-base flex items-center gap-2">
                <FileSpreadsheet className="w-5 h-5 text-indigo-600" />
                Import Presensi Harian via CSV (Siap Laravel Excel/CSV)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Format kolom: <span className="font-mono text-slate-700">NISN, Nama Siswa, Status, Menit Terlambat, Catatan Kesehatan (UKS), Keterangan Lain</span>
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowCsvPanel(false)}
              className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50/70 p-5 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="text-center sm:text-left">
              <p className="text-sm font-bold text-slate-800">Pilih file .CSV dari komputer atau HP</p>
              <p className="text-xs text-slate-500 mt-0.5">
                Mendukung pemisah koma (,) dan titik koma (;) dari Microsoft Excel.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,.txt"
                id="attendance-csv-input"
                className="hidden"
                onChange={(e) => handleFileChange(e.target.files?.[0])}
              />
              <label
                htmlFor="attendance-csv-input"
                className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer transition"
              >
                Pilih File .CSV
              </label>
              <button
                type="button"
                onClick={handleLoadSampleCsv}
                className="px-4 py-2.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Muat Contoh CSV</span>
              </button>
            </div>
          </div>

          {csvPreview && (
            <div className="rounded-2xl border border-slate-200 bg-slate-50/50 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-bold text-slate-800">Pratinjau: {csvPreview.fileName}</p>
                  <div className="flex items-center gap-3 mt-1 text-xs font-bold">
                    <span className="text-emerald-700">{csvPreview.validCount} Baris Valid</span>
                    {csvPreview.errorCount > 0 && (
                      <span className="text-rose-600">{csvPreview.errorCount} Baris Error (Akan dilewati)</span>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setCsvPreview(null)}
                  className="text-xs font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
                >
                  Hapus Pratinjau
                </button>
              </div>

              <div className="overflow-x-auto bg-white rounded-xl border border-slate-200 max-h-52">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-500">
                      <th className="py-2 px-3 font-bold">Validasi</th>
                      <th className="py-2 px-3 font-bold">NISN</th>
                      <th className="py-2 px-3 font-bold">Siswa & Kelas</th>
                      <th className="py-2 px-3 font-bold">Status</th>
                      <th className="py-2 px-3 font-bold">Menit / Catatan UKS</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {csvPreview.rows.map((r) => (
                      <tr key={r.rowNum} className={r.isValid ? '' : 'bg-rose-50/70'}>
                        <td className="py-2 px-3 whitespace-nowrap">
                          {r.isValid ? (
                            <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 font-bold">
                              Valid
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 font-bold">
                              {r.errorMsg}
                            </span>
                          )}
                        </td>
                        <td className="py-2 px-3 font-mono">{r.nisn}</td>
                        <td className="py-2 px-3 font-semibold text-slate-800">
                          {r.name} {r.className !== '-' && `(${r.className})`}
                        </td>
                        <td className="py-2 px-3 font-bold">{r.status}</td>
                        <td className="py-2 px-3 text-slate-500">
                          {r.status === 'Terlambat'
                            ? `${r.lateMinutes} menit`
                            : r.status === 'Sakit'
                            ? r.healthNote || '-'
                            : r.note || '-'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={csvPreview.validCount === 0}
                  onClick={handleConfirmCsvImport}
                  className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-white font-bold text-xs sm:text-sm inline-flex items-center gap-2 cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Simpan {csvPreview.validCount} Data Valid ke Aplikasi</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* DAFTAR SISWA */}
      <div className="space-y-3">
        {filteredStudents.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-400">
            Tidak ada siswa yang sesuai dengan filter Fase, Kelas, atau pencarian Anda.
          </div>
        ) : (
          filteredStudents.map((student, idx) => {
            const rec = student.record;
            const stStyle = STATUS_STYLE[rec.status] || STATUS_STYLE['Belum Diabsen'];

            return (
              <div
                key={student.id}
                className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-4 sm:p-5 transition hover:border-indigo-200"
              >
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-100 font-extrabold text-xs flex items-center justify-center shrink-0">
                      {getInitials(student.name)}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-bold text-slate-800 text-sm sm:text-base truncate">
                          {idx + 1}. {student.name}
                        </span>
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-slate-100 text-slate-600">
                          {student.fase} • {student.className}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5 font-mono">
                        NISN: {student.nisn}
                        {rec.time !== '-' && <span className="ml-2 text-indigo-600 font-sans font-semibold">• {rec.time}</span>}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-5 sm:flex sm:items-center gap-1.5 shrink-0">
                    {STATUS_OPTIONS.map((st) => {
                      const cfg = STATUS_STYLE[st];
                      const active = rec.status === st;
                      return (
                        <button
                          key={st}
                          type="button"
                          disabled={isReadOnly}
                          onClick={() =>
                            onUpdateRecord(selectedDate, student.nisn, {
                              status: st,
                              lateMinutes: st === 'Terlambat' ? rec.lateMinutes || 10 : 0,
                              time: getCurrentTimeWIB()
                            })
                          }
                          className={`py-2.5 sm:py-2 px-1.5 sm:px-3.5 rounded-xl border font-bold text-xs flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 transition active:scale-95 disabled:opacity-60 cursor-pointer ${
                            active ? cfg.active : cfg.idle
                          }`}
                        >
                          <span className="text-sm sm:text-xs font-extrabold leading-none">{cfg.code}</span>
                          <span className="text-[10px] sm:text-xs leading-none">
                            {st === 'Terlambat' ? 'Telat' : st}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {rec.status === 'Terlambat' && (
                  <div className="mt-3.5 pt-3.5 border-t border-amber-100 bg-amber-50/60 -mx-4 sm:-mx-5 -mb-4 sm:-mb-5 px-4 sm:px-5 py-3 rounded-b-2xl flex flex-col sm:flex-row sm:items-center gap-3">
                    <div className="flex items-center gap-2 text-amber-800 text-xs font-bold shrink-0">
                      <Timer className="w-4 h-4 text-amber-600" />
                      <span>Durasi Keterlambatan:</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {[5, 10, 15, 20, 30].map((mnt) => (
                        <button
                          key={mnt}
                          type="button"
                          disabled={isReadOnly}
                          onClick={() =>
                            onUpdateRecord(selectedDate, student.nisn, { lateMinutes: mnt })
                          }
                          className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition cursor-pointer ${
                            rec.lateMinutes === mnt
                              ? 'bg-amber-500 text-white border-amber-500'
                              : 'bg-white text-amber-800 border-amber-200 hover:bg-amber-100'
                          }`}
                        >
                          {mnt} mnt
                        </button>
                      ))}
                      <input
                        type="number"
                        min={1}
                        max={120}
                        disabled={isReadOnly}
                        value={rec.lateMinutes || ''}
                        onChange={(e) =>
                          onUpdateRecord(selectedDate, student.nisn, {
                            lateMinutes: Math.max(0, parseInt(e.target.value, 10) || 0)
                          })
                        }
                        className="w-16 px-2 py-1 rounded-lg border border-amber-200 bg-white text-xs font-bold text-slate-800 text-center focus:outline-none focus:ring-2 focus:ring-amber-400"
                        aria-label="Menit keterlambatan kustom"
                      />
                    </div>
                    <input
                      type="text"
                      disabled={isReadOnly}
                      value={rec.note || ''}
                      onChange={(e) => onUpdateRecord(selectedDate, student.nisn, { note: e.target.value })}
                      placeholder="Alasan terlambat (opsional)..."
                      className="flex-1 px-3 py-1.5 rounded-lg border border-amber-200 bg-white text-xs text-slate-700 focus:outline-none focus:ring-2 focus:ring-amber-400"
                    />
                  </div>
                )}

                {rec.status === 'Sakit' && (
                  <div className="mt-3.5 pt-3.5 border-t border-orange-100 bg-orange-50/60 -mx-4 sm:-mx-5 -mb-4 sm:-mb-5 px-4 sm:px-5 py-3 rounded-b-2xl flex flex-col sm:flex-row sm:items-center gap-3">
                    <div className="flex items-center gap-2 text-orange-800 text-xs font-bold shrink-0">
                      <Stethoscope className="w-4 h-4 text-orange-600" />
                      <span>Catatan Kesehatan (Sinkron ke UKS):</span>
                    </div>
                    <input
                      type="text"
                      disabled={isReadOnly}
                      value={rec.healthNote || ''}
                      onChange={(e) =>
                        onUpdateRecord(selectedDate, student.nisn, { healthNote: e.target.value })
                      }
                      placeholder="Tuliskan gejala/keluhan singkat (misal: Demam, batuk, pusing)..."
                      className="flex-1 px-3 py-1.5 rounded-lg border border-orange-200 bg-white text-xs text-slate-700 focus:outline-none focus:ring-2 focus:ring-orange-400"
                    />
                  </div>
                )}

                {(rec.status === 'Izin' || rec.status === 'Alfa') && (
                  <div className="mt-3 pt-2.5 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center gap-2">
                    <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border self-start ${stStyle.badge}`}>
                      Catatan {rec.status}
                    </span>
                    <input
                      type="text"
                      disabled={isReadOnly}
                      value={rec.note || ''}
                      onChange={(e) => onUpdateRecord(selectedDate, student.nisn, { note: e.target.value })}
                      placeholder={
                        rec.status === 'Izin'
                          ? 'Keterangan izin (misal: Acara keluarga / surat izin)...'
                          : 'Keterangan tindak lanjut wali kelas...'
                      }
                      className="flex-1 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white text-xs text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-400"
                    />
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
