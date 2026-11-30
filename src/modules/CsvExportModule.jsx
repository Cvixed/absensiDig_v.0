import React, { useState, useMemo, useRef, useEffect, useId } from 'react';
import {
  FileSpreadsheet,
  Download,
  Upload,
  Calendar,
  Table2,
  Users,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  ShieldCheck,
  X,
  FileDown,
  Loader2,
  UserPlus
} from 'lucide-react';
import { useSchool } from '../context/SchoolContext';
import {
  getRecentMonthOptions,
  normalizeAttendanceStatus,
  getStatusMeta,
  getUksStatusMeta
} from '../constants/schoolConfig';
import {
  formatDateIndo,
  formatTimeWIB,
  getWeekStartIso
} from '../utils/formatters';
import { downloadCsvFile, parseCsvText } from '../utils/csv';
import { fetchDailyAttendance } from '../services/attendanceService';
import { fetchMonthlyReport, fetchWeeklyReport } from '../services/reportService';
import { translateSupabaseError } from '../services/errorTranslator';
import ClassSearchFilterBar from '../components/ClassSearchFilterBar';

const PREVIEW_LIMIT = 20;

const shiftIsoDate = (isoDate, deltaDays) => {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return isoDate;
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return dt.toISOString().slice(0, 10);
};

/**
 * Halaman Pusat Export CSV & Impor Data Kehadiran/Master Siswa SD Binekas
 * terhubung langsung ke PostgreSQL Supabase.
 */
export default function CsvExportModule() {
  const {
    classes,
    students,
    selectedDate,
    currentRole,
    dataVersion,
    handleCommitCsvAttendanceImport,
    handleCommitCsvStudentsImport,
    addToast
  } = useSchool();

  const monthOptions = useMemo(() => getRecentMonthOptions(6), []);
  const canImportCsv = Boolean(currentRole?.canImportCsv);
  const canImportStudents = Boolean(currentRole?.canImportStudents);

  const [activeTab, setActiveTab] = useState('harian');
  const [selectedClass, setSelectedClass] = useState('semua');
  const [searchQuery, setSearchQuery] = useState('');
  const [csvDelimiter, setCsvDelimiter] = useState(',');

  // Filter Presensi Harian
  const [startDate, setStartDate] = useState(() => shiftIsoDate(selectedDate, -14));
  const [endDate, setEndDate] = useState(() => selectedDate);
  const [statusFilter, setStatusFilter] = useState('semua');

  // Filter Bulanan & Mingguan
  const [selectedMonth, setSelectedMonth] = useState(monthOptions[0].id);
  const [weekStart, setWeekStart] = useState(() => getWeekStartIso(selectedDate));

  // Data dari Supabase
  const [dailyRows, setDailyRows] = useState([]);
  const [monthlyRows, setMonthlyRows] = useState([]);
  const [weeklyRows, setWeeklyRows] = useState([]);
  const [loading, setLoading] = useState(false);

  // State Impor CSV Absensi
  const [importDate, setImportDate] = useState(selectedDate);
  const [attendanceImportPreview, setAttendanceImportPreview] = useState(null);
  const attendanceFileRef = useRef(null);

  // State Impor CSV Master Siswa
  const [studentImportPreview, setStudentImportPreview] = useState(null);
  const studentFileRef = useRef(null);

  const startDateId = useId();
  const endDateId = useId();
  const statusFilterId = useId();
  const monthSelectId = useId();
  const weekInputId = useId();
  const importDateId = useId();

  useEffect(() => {
    setImportDate(selectedDate);
  }, [selectedDate]);

  useEffect(() => {
    let active = true;
    const loadTabData = async () => {
      if (activeTab === 'impor_absensi' || activeTab === 'impor_siswa') return;
      setLoading(true);
      try {
        const clsParam = selectedClass === 'semua' ? null : selectedClass;
        if (activeTab === 'harian') {
          if (startDate && endDate && startDate > endDate) {
            if (active) setDailyRows([]);
          } else {
            const data = await fetchDailyAttendance({
              startDate,
              endDate,
              classId: clsParam
            });
            if (active) setDailyRows(data);
          }
        } else if (activeTab === 'bulanan') {
          const data = await fetchMonthlyReport({
            yearMonth: selectedMonth,
            classId: clsParam
          });
          if (active) setMonthlyRows(data);
        } else if (activeTab === 'mingguan') {
          const data = await fetchWeeklyReport({
            weekStart: weekStart || null,
            classId: clsParam
          });
          if (active) setWeeklyRows(data);
        }
      } catch (err) {
        if (active) addToast('error', 'Gagal Memuat Data Ekspor', translateSupabaseError(err));
      } finally {
        if (active) setLoading(false);
      }
    };

    loadTabData();
    return () => {
      active = false;
    };
  }, [activeTab, selectedClass, startDate, endDate, selectedMonth, weekStart, dataVersion, addToast]);

  const exportDataset = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    const classNameSlug =
      selectedClass === 'semua'
        ? 'Semua_Kelas'
        : (classes.find((c) => c.id === selectedClass)?.code || 'Kelas').replace(/\s+/g, '_');

    if (activeTab === 'harian') {
      const headers = [
        'Tanggal',
        'Kelas',
        'NIS',
        'NISN',
        'Nama Siswa',
        'Status',
        'Jam Masuk (WIB)',
        'Jam Pulang (WIB)',
        'Menit Terlambat',
        'Metode Input',
        'Catatan Kesehatan (UKS)',
        'Keterangan'
      ];

      const filtered = dailyRows.filter((r) => {
        const matchStatus = statusFilter === 'semua' || r.status === statusFilter;
        const name = r.students?.full_name || '';
        const nis = r.students?.nis || '';
        const nisn = r.students?.nisn || '';
        const matchQ = !q || name.toLowerCase().includes(q) || nis.includes(q) || nisn.includes(q);
        return matchStatus && matchQ;
      });

      const rows = filtered.map((r) => [
        r.attendance_date,
        r.classes?.name || '-',
        r.students?.nis || '-',
        r.students?.nisn || '',
        r.students?.full_name || '-',
        getStatusMeta(r.status).label,
        r.check_in_time ? formatTimeWIB(r.check_in_time) : '',
        r.check_out_time ? formatTimeWIB(r.check_out_time) : '',
        r.late_minutes || 0,
        r.input_method === 'qr_code' ? 'QR Code' : 'Manual',
        r.health_notes || '',
        r.notes || ''
      ]);

      return {
        headers,
        rows,
        filename: `Absensi_Harian_${classNameSlug}_${startDate}_sd_${endDate}.csv`
      };
    }

    if (activeTab === 'bulanan') {
      const headers = [
        'Bulan',
        'Kelas',
        'Fase',
        'NIS',
        'NISN',
        'Nama Siswa',
        'Hari Efektif',
        'Hadir',
        'Terlambat',
        'Sakit',
        'Izin',
        'Alpa',
        'Pulang Awal',
        'Total Menit Telat',
        'Persentase Hadir (%)'
      ];

      const filtered = monthlyRows.filter((r) => {
        const matchQ =
          !q ||
          (r.student_name || '').toLowerCase().includes(q) ||
          (r.nis || '').includes(q) ||
          (r.nisn || '').includes(q);
        return matchQ;
      });

      const rows = filtered.map((r) => [
        r.year_month,
        r.class_name,
        r.phase,
        r.nis,
        r.nisn || '',
        r.student_name,
        r.effective_school_days,
        r.hadir_count,
        r.terlambat_count,
        r.sakit_count,
        r.izin_count,
        r.alpa_count,
        r.pulang_awal_count,
        r.total_late_minutes,
        `${r.attendance_rate_pct}%`
      ]);

      return {
        headers,
        rows,
        filename: `Rekap_Bulanan_${selectedMonth}_${classNameSlug}.csv`
      };
    }

    // Laporan Mingguan
    const headers = [
      'Minggu Mulai',
      'Minggu Selesai',
      'Kelas',
      'NIS',
      'Nama Siswa',
      'Hadir',
      'Terlambat',
      'Sakit',
      'Izin',
      'Alpa',
      'Pulang Awal',
      'Persentase (%)',
      'Ringkasan Catatan'
    ];

    const filtered = weeklyRows.filter((r) => {
      const matchQ =
        !q || (r.student_name || '').toLowerCase().includes(q) || (r.nis || '').includes(q);
      return matchQ;
    });

    const rows = filtered.map((r) => [
      r.week_start,
      r.week_end,
      r.class_name,
      r.nis,
      r.student_name,
      r.hadir_count,
      r.terlambat_count,
      r.sakit_count,
      r.izin_count,
      r.alpa_count,
      r.pulang_awal_count,
      `${r.attendance_rate_pct}%`,
      r.notes_summary || ''
    ]);

    return {
      headers,
      rows,
      filename: `Laporan_Mingguan_${weekStart || 'Semua'}_${classNameSlug}.csv`
    };
  }, [
    activeTab,
    dailyRows,
    monthlyRows,
    weeklyRows,
    searchQuery,
    statusFilter,
    selectedClass,
    classes,
    startDate,
    endDate,
    selectedMonth,
    weekStart
  ]);

  const handleDownloadCsv = () => {
    if (exportDataset.rows.length === 0) return;
    downloadCsvFile(exportDataset.filename, exportDataset.headers, exportDataset.rows, {
      delimiter: csvDelimiter
    });
    addToast(
      'success',
      'File CSV Berhasil Diunduh',
      `${exportDataset.filename} (${exportDataset.rows.length} baris) dengan UTF-8 BOM siap dibuka di Excel.`
    );
  };

  // --- PARSER IMPOR ABSENSI CSV ---
  const parseAttendanceCsv = (text, fileName) => {
    const { headers, rows } = parseCsvText(text);
    if (headers.length === 0 || rows.length === 0) {
      addToast('warning', 'File CSV Kosong', 'Pastikan file memiliki header dan minimal 1 baris data.');
      return;
    }

    const norm = headers.map((h) => h.toLowerCase().trim());
    const idxNis = norm.findIndex((h) => h === 'nis' || h.includes('nis'));
    const idxNisn = norm.findIndex((h) => h.includes('nisn'));
    const idxStatus = norm.findIndex((h) => h.includes('status'));
    const idxLate = norm.findIndex((h) => h.includes('menit') || h.includes('terlambat'));
    const idxHealth = norm.findIndex((h) => h.includes('kesehatan') || h.includes('uks'));
    const idxNote = norm.findIndex((h) => h.includes('keterangan') || h.includes('catatan'));

    const parsed = rows.map((cols, i) => {
      const nisVal = (cols[idxNis !== -1 ? idxNis : 0] || '').trim();
      const nisnVal = idxNisn !== -1 ? (cols[idxNisn] || '').trim() : '';
      const rawStatus = (cols[idxStatus !== -1 ? idxStatus : 2] || '').trim();
      const normalizedStatus = normalizeAttendanceStatus(rawStatus);
      const lateMinutes = parseInt(cols[idxLate !== -1 ? idxLate : 3] || '0', 10) || 0;
      const healthNote = (cols[idxHealth !== -1 ? idxHealth : 4] || '').trim();
      const note = (cols[idxNote !== -1 ? idxNote : 5] || '').trim();

      const studentMatch = students.find(
        (s) => s.nis === nisVal || (nisnVal && s.nisn === nisnVal) || s.nisn === nisVal
      );

      const errs = [];
      if (!nisVal && !nisnVal) errs.push('NIS/NISN kosong');
      else if (!studentMatch) errs.push('Siswa tidak ditemukan / di luar kelas');
      if (!normalizedStatus) errs.push(`Status "${rawStatus}" tidak valid`);

      return {
        rowNum: i + 1,
        nis: nisVal || studentMatch?.nis || '-',
        student: studentMatch,
        status: normalizedStatus || rawStatus,
        lateMinutes: normalizedStatus === 'terlambat' ? Math.max(1, lateMinutes) : 0,
        healthNote: normalizedStatus === 'sakit' ? healthNote : '',
        note,
        isValid: errs.length === 0,
        errorMsg: errs.join(', ')
      };
    });

    setAttendanceImportPreview({
      fileName,
      rows: parsed,
      validCount: parsed.filter((r) => r.isValid).length,
      errorCount: parsed.filter((r) => !r.isValid).length
    });
  };

  // --- PARSER IMPOR MASTER SISWA CSV ---
  const parseStudentMasterCsv = (text, fileName) => {
    const { headers, rows } = parseCsvText(text);
    if (headers.length === 0 || rows.length === 0) {
      addToast('warning', 'File CSV Kosong', 'Pastikan file memiliki header dan minimal 1 baris siswa.');
      return;
    }

    const norm = headers.map((h) => h.toLowerCase().trim());
    const idxNis = norm.findIndex((h) => h === 'nis');
    const idxNisn = norm.findIndex((h) => h.includes('nisn'));
    const idxName = norm.findIndex((h) => h.includes('nama'));
    const idxGender = norm.findIndex((h) => h.includes('jk') || h.includes('gender') || h.includes('kelamin'));
    const idxClass = norm.findIndex((h) => h.includes('kelas') || h.includes('class'));
    const idxMed = norm.findIndex((h) => h.includes('medis') || h.includes('alergi'));
    const idxContactName = norm.findIndex((h) => h.includes('wali') || h.includes('ortu') || h.includes('darurat'));
    const idxContactPhone = norm.findIndex((h) => h.includes('hp') || h.includes('telp') || h.includes('wa'));

    const parsed = rows.map((cols, i) => {
      const nis = (cols[idxNis !== -1 ? idxNis : 0] || '').trim();
      const nisn = idxNisn !== -1 ? (cols[idxNisn] || '').trim() : '';
      const full_name = (cols[idxName !== -1 ? idxName : 2] || '').trim();
      const genderRaw = (cols[idxGender !== -1 ? idxGender : 3] || 'L').trim().toUpperCase();
      const classRaw = (cols[idxClass !== -1 ? idxClass : 4] || '').trim();
      const medical_notes = idxMed !== -1 ? (cols[idxMed] || '').trim() : '';
      const emergency_contact_name = idxContactName !== -1 ? (cols[idxContactName] || '').trim() : '';
      const emergency_contact_phone = idxContactPhone !== -1 ? (cols[idxContactPhone] || '').trim() : '';

      const classMatch = classes.find(
        (c) =>
          c.code.toLowerCase() === classRaw.toLowerCase() ||
          c.name.toLowerCase() === classRaw.toLowerCase()
      );

      const errs = [];
      if (!nis) errs.push('NIS wajib diisi');
      if (!full_name) errs.push('Nama siswa wajib diisi');
      if (!classMatch) errs.push(`Kelas "${classRaw || '-'}" tidak ditemukan`);
      if (!['L', 'P'].includes(genderRaw)) errs.push('JK harus L atau P');

      return {
        rowNum: i + 1,
        nis,
        nisn: nisn || null,
        full_name,
        gender: genderRaw === 'P' ? 'P' : 'L',
        class_id: classMatch?.id || null,
        class_name: classMatch?.name || classRaw || '-',
        medical_notes,
        emergency_contact_name,
        emergency_contact_phone,
        isValid: errs.length === 0,
        errorMsg: errs.join(', ')
      };
    });

    setStudentImportPreview({
      fileName,
      rows: parsed,
      validCount: parsed.filter((r) => r.isValid).length,
      errorCount: parsed.filter((r) => !r.isValid).length
    });
  };

  const tabs = [
    { id: 'harian', label: 'Presensi Harian', icon: Calendar },
    { id: 'bulanan', label: 'Rekap Bulanan', icon: Table2 },
    { id: 'mingguan', label: 'Laporan Mingguan', icon: Users },
    ...(canImportCsv ? [{ id: 'impor_absensi', label: 'Impor Absensi CSV', icon: Upload }] : []),
    ...(canImportStudents ? [{ id: 'impor_siswa', label: 'Impor Master Siswa', icon: UserPlus }] : [])
  ];

  const previewRows = exportDataset.rows.slice(0, PREVIEW_LIMIT);

  return (
    <div className="space-y-5">
      <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-5">
          <div className="space-y-1.5 max-w-2xl">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-[#0099A8]/10 text-[#006F7A] border border-[#0099A8]/25">
              <FileSpreadsheet className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Export CSV &amp; Impor Data</span>
            </span>
            <h1 className="font-display text-xl sm:text-2xl font-extrabold text-[#1E293B]">
              Pusat Ekspor CSV &amp; Impor Data Sekolah Binekas
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              Saring data langsung dari database, periksa pratinjau tabel, lalu unduh berkas CSV
              berstandar UTF-8 BOM yang rapi di Microsoft Excel &amp; Google Sheets.
            </p>
          </div>

          <div className="bg-[#F8FAFC] rounded-2xl border border-slate-200 p-3.5 space-y-2.5 shrink-0 xl:min-w-[320px]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-600">
                Pemisah Kolom CSV
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#76BC21]/15 text-[#3F6B0B] border border-[#76BC21]/35">
                <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                <span>UTF-8 BOM</span>
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                aria-pressed={csvDelimiter === ','}
                onClick={() => setCsvDelimiter(',')}
                className={`px-3 py-2 rounded-xl border text-left text-xs font-bold transition cursor-pointer ${
                  csvDelimiter === ','
                    ? 'bg-white border-[#0099A8] text-[#006F7A] ring-1 ring-[#0099A8]'
                    : 'bg-white/70 border-slate-200 text-slate-700'
                }`}
              >
                Koma (,) • Standar
              </button>
              <button
                type="button"
                aria-pressed={csvDelimiter === ';'}
                onClick={() => setCsvDelimiter(';')}
                className={`px-3 py-2 rounded-xl border text-left text-xs font-bold transition cursor-pointer ${
                  csvDelimiter === ';'
                    ? 'bg-white border-[#0099A8] text-[#006F7A] ring-1 ring-[#0099A8]'
                    : 'bg-white/70 border-slate-200 text-slate-700'
                }`}
              >
                Titik Koma (;) • Excel ID
              </button>
            </div>
          </div>
        </div>

        <div
          role="tablist"
          aria-label="Jenis ekspor dan impor data"
          className="mt-5 pt-4 border-t border-slate-200 flex flex-wrap gap-2"
        >
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border text-xs sm:text-sm font-bold transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0099A8] ${
                  active
                    ? 'bg-[#0099A8] text-white border-[#0099A8]'
                    : 'bg-white text-slate-700 border-slate-200 hover:border-[#0099A8]/50 hover:text-[#006F7A]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* TAB EKSPOR */}
      {activeTab !== 'impor_absensi' && activeTab !== 'impor_siswa' && (
        <>
          <ClassSearchFilterBar
            selectedClass={selectedClass}
            onClassChange={setSelectedClass}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            extraControls={
              <>
                {activeTab === 'harian' && (
                  <>
                    <div className="lg:min-w-[150px]">
                      <label
                        htmlFor={startDateId}
                        className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1.5"
                      >
                        Dari Tanggal
                      </label>
                      <input
                        id={startDateId}
                        type="date"
                        value={startDate}
                        onChange={(e) => setStartDate(e.target.value)}
                        className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white text-sm font-semibold text-slate-800 tabular-nums"
                      />
                    </div>
                    <div className="lg:min-w-[150px]">
                      <label
                        htmlFor={endDateId}
                        className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1.5"
                      >
                        Sampai Tanggal
                      </label>
                      <input
                        id={endDateId}
                        type="date"
                        value={endDate}
                        onChange={(e) => setEndDate(e.target.value)}
                        className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white text-sm font-semibold text-slate-800 tabular-nums"
                      />
                    </div>
                    <div className="lg:min-w-[160px]">
                      <label
                        htmlFor={statusFilterId}
                        className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1.5"
                      >
                        Status
                      </label>
                      <select
                        id={statusFilterId}
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value)}
                        className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white text-sm font-semibold text-slate-800 cursor-pointer"
                      >
                        <option value="semua">Semua Status</option>
                        <option value="hadir">Hadir</option>
                        <option value="terlambat">Terlambat</option>
                        <option value="sakit">Sakit</option>
                        <option value="izin">Izin</option>
                        <option value="alpa">Alpa</option>
                        <option value="pulang_awal">Pulang Awal</option>
                      </select>
                    </div>
                  </>
                )}

                {activeTab === 'bulanan' && (
                  <div className="lg:min-w-[180px]">
                    <label
                      htmlFor={monthSelectId}
                      className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1.5"
                    >
                      Bulan Rekap
                    </label>
                    <select
                      id={monthSelectId}
                      value={selectedMonth}
                      onChange={(e) => setSelectedMonth(e.target.value)}
                      className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white text-sm font-semibold text-slate-800 cursor-pointer"
                    >
                      {monthOptions.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.label}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {activeTab === 'mingguan' && (
                  <div className="lg:min-w-[180px]">
                    <label
                      htmlFor={weekInputId}
                      className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1.5"
                    >
                      Pekan Mulai (Senin)
                    </label>
                    <input
                      id={weekInputId}
                      type="date"
                      value={weekStart}
                      onChange={(e) => setWeekStart(e.target.value ? getWeekStartIso(e.target.value) : '')}
                      className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white text-sm font-semibold text-slate-800 tabular-nums"
                    />
                  </div>
                )}
              </>
            }
          />

          <section className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-display text-base sm:text-lg font-extrabold text-[#1E293B]">
                    Pratinjau Data Ekspor
                  </h2>
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-slate-100 text-slate-700 border border-slate-200 tabular-nums">
                    {exportDataset.rows.length} baris
                  </span>
                </div>
                <p className="text-xs text-slate-500">
                  Nama berkas: <strong className="text-[#006F7A]">{exportDataset.filename}</strong>
                </p>
              </div>

              <button
                type="button"
                disabled={exportDataset.rows.length === 0 || loading}
                onClick={handleDownloadCsv}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[44px] rounded-xl bg-[#0099A8] hover:bg-[#007E8B] disabled:bg-slate-200 disabled:text-slate-500 text-white font-bold text-sm transition cursor-pointer disabled:cursor-not-allowed"
              >
                <Download className="w-4 h-4" aria-hidden="true" />
                <span>Unduh File CSV ({exportDataset.rows.length} Baris)</span>
              </button>
            </div>

            {loading ? (
              <div className="p-10 flex flex-col items-center gap-2 text-slate-500">
                <Loader2 className="w-6 h-6 animate-spin text-[#0099A8]" aria-hidden="true" />
                <p className="text-sm font-semibold">Mengambil data laporan dari Supabase...</p>
              </div>
            ) : exportDataset.rows.length === 0 ? (
              <div className="p-10 text-center space-y-2">
                <p className="text-sm font-bold text-slate-700">
                  Belum ada baris data yang sesuai dengan filter saat ini
                </p>
                <p className="text-xs text-slate-500">
                  Coba perluas rentang tanggal atau ubah pilihan kelas/pencarian.
                </p>
              </div>
            ) : (
              <div className="overflow-auto max-h-[440px]">
                <table className="w-full text-left border-collapse text-xs sm:text-sm">
                  <thead className="sticky top-0 z-10 bg-slate-50 border-b border-slate-200">
                    <tr>
                      <th className="py-3 px-3.5 text-[11px] font-bold uppercase text-slate-600">
                        No
                      </th>
                      {exportDataset.headers.map((h) => (
                        <th
                          key={h}
                          className="py-3 px-3.5 text-[11px] font-bold uppercase text-slate-600 whitespace-nowrap"
                        >
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {previewRows.map((row, idx) => (
                      <tr key={idx} className="hover:bg-[#F8FAFC]">
                        <td className="py-2.5 px-3.5 text-xs text-slate-500 tabular-nums">
                          {idx + 1}
                        </td>
                        {row.map((cell, cIdx) => (
                          <td
                            key={`${idx}-${cIdx}`}
                            className="py-2.5 px-3.5 text-xs text-slate-800 whitespace-nowrap tabular-nums"
                          >
                            {cell === '' || cell === null || cell === undefined ? (
                              <span className="text-slate-400">—</span>
                            ) : (
                              cell
                            )}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}

      {/* TAB IMPOR ABSENSI CSV */}
      {activeTab === 'impor_absensi' && canImportCsv && (
        <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-5">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div className="space-y-1">
              <h2 className="font-display text-lg font-extrabold text-[#1E293B] flex items-center gap-2">
                <Upload className="w-5 h-5 text-[#0099A8]" aria-hidden="true" />
                <span>Impor Absensi Harian (CSV)</span>
              </h2>
              <p className="text-xs sm:text-sm text-slate-600">
                Kolom: <span className="font-semibold">NIS, Nama Siswa, Status (hadir/terlambat/sakit/izin/alpa/pulang_awal), Menit Terlambat, Catatan Kesehatan, Keterangan</span>
              </p>
            </div>
            <div className="flex flex-wrap items-end gap-2.5">
              <div>
                <label htmlFor={importDateId} className="block text-[11px] font-bold uppercase text-slate-600 mb-1">
                  Tanggal Target
                </label>
                <input
                  id={importDateId}
                  type="date"
                  value={importDate}
                  onChange={(e) => setImportDate(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-sm font-semibold tabular-nums"
                />
              </div>
              <button
                type="button"
                onClick={() => {
                  const headers = ['NIS', 'Nama Siswa', 'Status', 'Menit Terlambat', 'Catatan Kesehatan (UKS)', 'Keterangan'];
                  const rows = students.slice(0, 10).map((s) => [s.nis, s.full_name, 'hadir', 0, '', '']);
                  downloadCsvFile(`Template_Absensi_${importDate}.csv`, headers, rows, { delimiter: csvDelimiter });
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <FileDown className="w-4 h-4 text-[#0099A8]" aria-hidden="true" />
                <span>Unduh Templat</span>
              </button>
            </div>
          </div>

          <div className="rounded-2xl border-2 border-dashed border-slate-300 bg-[#F8FAFC] p-6 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="text-center sm:text-left">
              <p className="text-sm font-bold text-slate-800">Pilih berkas .CSV presensi harian</p>
              <p className="text-xs text-slate-500 mt-0.5">
                Data akan divalidasi untuk tanggal {formatDateIndo(importDate)} sebelum disimpan ke Supabase.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={attendanceFileRef}
                id="csv-att-upload"
                type="file"
                accept=".csv,.txt"
                className="sr-only"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  const reader = new FileReader();
                  reader.onload = (ev) => {
                    if (typeof ev.target?.result === 'string') {
                      parseAttendanceCsv(ev.target.result, f.name);
                    }
                  };
                  reader.readAsText(f, 'UTF-8');
                }}
              />
              <label
                htmlFor="csv-att-upload"
                className="px-4 py-2.5 rounded-xl bg-[#0099A8] hover:bg-[#007E8B] text-white text-xs font-bold cursor-pointer"
              >
                Pilih File .CSV
              </label>
              {students.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    const first = students[0];
                    const second = students[1] || students[0];
                    const sample = [
                      'NIS,Nama Siswa,Status,Menit Terlambat,Catatan Kesehatan,Keterangan',
                      `${first.nis},${first.full_name},hadir,0,,Hadir tepat waktu (impor CSV)`,
                      `${second.nis},${second.full_name},terlambat,12,,Terlambat hujan pagi`
                    ].join('\n');
                    parseAttendanceCsv(sample, `Contoh_Absensi_${importDate}.csv`);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-[#F37021]/35 bg-[#F37021]/10 text-[#B54708] text-xs font-bold cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Muat Contoh</span>
                </button>
              )}
            </div>
          </div>

          {attendanceImportPreview && (
            <div className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-bold">
                  <span>{attendanceImportPreview.fileName}</span>
                  <span className="px-2 py-0.5 rounded-full bg-[#76BC21]/15 text-[#3F6B0B]">
                    {attendanceImportPreview.validCount} Valid
                  </span>
                  {attendanceImportPreview.errorCount > 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-[#E31E24]/12 text-[#B91C1C]">
                      {attendanceImportPreview.errorCount} Error
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setAttendanceImportPreview(null)}
                  className="text-xs font-bold text-slate-500 hover:text-slate-800 cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              <div className="overflow-auto bg-white rounded-xl border border-slate-200 max-h-60">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
                    <tr>
                      <th className="py-2 px-3">Validasi</th>
                      <th className="py-2 px-3">NIS</th>
                      <th className="py-2 px-3">Siswa</th>
                      <th className="py-2 px-3">Status</th>
                      <th className="py-2 px-3">Keterangan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {attendanceImportPreview.rows.map((r) => (
                      <tr key={r.rowNum}>
                        <td className="py-2 px-3">
                          {r.isValid ? (
                            <span className="text-[#3F6B0B] font-bold">Valid</span>
                          ) : (
                            <span className="text-[#B91C1C] font-bold">{r.errorMsg}</span>
                          )}
                        </td>
                        <td className="py-2 px-3 font-mono">{r.nis}</td>
                        <td className="py-2 px-3 font-semibold">{r.student?.full_name || '-'}</td>
                        <td className="py-2 px-3 font-bold">{r.status}</td>
                        <td className="py-2 px-3 text-slate-500">{r.healthNote || r.note || '-'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={attendanceImportPreview.validCount === 0}
                  onClick={async () => {
                    const validRows = attendanceImportPreview.rows.filter((r) => r.isValid);
                    const ok = await handleCommitCsvAttendanceImport(importDate, validRows);
                    if (ok) {
                      setAttendanceImportPreview(null);
                      if (attendanceFileRef.current) attendanceFileRef.current.value = '';
                    }
                  }}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0099A8] hover:bg-[#007E8B] disabled:bg-slate-300 text-white text-xs font-bold cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                  <span>Simpan {attendanceImportPreview.validCount} Data ke Supabase</span>
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      {/* TAB IMPOR MASTER SISWA CSV */}
      {activeTab === 'impor_siswa' && canImportStudents && (
        <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-5">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div className="space-y-1">
              <h2 className="font-display text-lg font-extrabold text-[#1E293B] flex items-center gap-2">
                <UserPlus className="w-5 h-5 text-[#0099A8]" aria-hidden="true" />
                <span>Impor / Pembaruan Master Data Siswa (berdasarkan NIS)</span>
              </h2>
              <p className="text-xs sm:text-sm text-slate-600">
                Kolom: <span className="font-semibold">NIS, NISN, Nama Lengkap, JK (L/P), Kelas (kode/nama), Catatan Medis, Nama Wali, No HP</span>
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                const headers = ['NIS', 'NISN', 'Nama Lengkap', 'JK', 'Kelas', 'Catatan Medis', 'Nama Wali', 'No HP'];
                const sampleClass = classes[0]?.code || '5-BINANGKIT';
                const rows = [
                  ['202605099', '0145005099', 'Bintang Pratama', 'L', sampleClass, '', 'Bapak Pratama', '6281234567890']
                ];
                downloadCsvFile('Template_Master_Siswa_Binekas.csv', headers, rows, { delimiter: csvDelimiter });
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer shrink-0"
            >
              <FileDown className="w-4 h-4 text-[#0099A8]" aria-hidden="true" />
              <span>Unduh Templat Master Siswa</span>
            </button>
          </div>

          <div className="rounded-2xl border-2 border-dashed border-slate-300 bg-[#F8FAFC] p-6 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div>
              <p className="text-sm font-bold text-slate-800">Unggah file .CSV Master Siswa</p>
              <p className="text-xs text-slate-500 mt-0.5">
                Siswa dengan NIS yang sama akan diperbarui otomatis (upsert).
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <input
                ref={studentFileRef}
                id="csv-student-upload"
                type="file"
                accept=".csv,.txt"
                className="sr-only"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  const reader = new FileReader();
                  reader.onload = (ev) => {
                    if (typeof ev.target?.result === 'string') {
                      parseStudentMasterCsv(ev.target.result, f.name);
                    }
                  };
                  reader.readAsText(f, 'UTF-8');
                }}
              />
              <label
                htmlFor="csv-student-upload"
                className="px-4 py-2.5 rounded-xl bg-[#0099A8] hover:bg-[#007E8B] text-white text-xs font-bold cursor-pointer"
              >
                Pilih File .CSV Siswa
              </label>
            </div>
          </div>

          {studentImportPreview && (
            <div className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-bold">
                  <span>{studentImportPreview.fileName}</span>
                  <span className="px-2 py-0.5 rounded-full bg-[#76BC21]/15 text-[#3F6B0B]">
                    {studentImportPreview.validCount} Valid
                  </span>
                  {studentImportPreview.errorCount > 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-[#E31E24]/12 text-[#B91C1C]">
                      {studentImportPreview.errorCount} Error
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setStudentImportPreview(null)}
                  className="text-slate-500 hover:text-slate-800 cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              <div className="overflow-auto bg-white rounded-xl border border-slate-200 max-h-60">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
                    <tr>
                      <th className="py-2 px-3">Validasi</th>
                      <th className="py-2 px-3">NIS</th>
                      <th className="py-2 px-3">Nama Lengkap</th>
                      <th className="py-2 px-3">JK</th>
                      <th className="py-2 px-3">Kelas</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {studentImportPreview.rows.map((r) => (
                      <tr key={r.rowNum}>
                        <td className="py-2 px-3">
                          {r.isValid ? (
                            <span className="text-[#3F6B0B] font-bold">Valid</span>
                          ) : (
                            <span className="text-[#B91C1C] font-bold">{r.errorMsg}</span>
                          )}
                        </td>
                        <td className="py-2 px-3 font-mono">{r.nis}</td>
                        <td className="py-2 px-3 font-semibold">{r.full_name}</td>
                        <td className="py-2 px-3">{r.gender}</td>
                        <td className="py-2 px-3">{r.class_name}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={studentImportPreview.validCount === 0}
                  onClick={async () => {
                    const validRows = studentImportPreview.rows.filter((r) => r.isValid);
                    const ok = await handleCommitCsvStudentsImport(validRows);
                    if (ok) {
                      setStudentImportPreview(null);
                      if (studentFileRef.current) studentFileRef.current.value = '';
                    }
                  }}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0099A8] hover:bg-[#007E8B] disabled:bg-slate-300 text-white text-xs font-bold cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                  <span>Simpan {studentImportPreview.validCount} Master Siswa</span>
                </button>
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
