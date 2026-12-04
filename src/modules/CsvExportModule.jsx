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
  UserPlus,
  ArrowRight
} from 'lucide-react';
import { useSchool } from '../context/SchoolContext';
import {
  ACADEMIC_YEAR_OPTIONS,
  getRecentMonthOptions,
  normalizeAttendanceStatus,
  getStatusMeta,
  getUksStatusMeta
} from '../constants/schoolConfig';
import rekapDinasSummaries from '../data/rekapDinasSummaries.json';
import {
  formatDateIndo,
  formatTimeWIB,
  getWeekStartIso
} from '../utils/formatters';
import {
  downloadCsvFile,
  downloadExcelFile,
  parseCsvText,
  parseExcelArrayBuffer,
  parseBinekasStudentExcel
} from '../utils/csv';
import { fetchDailyAttendance } from '../services/attendanceService';
import { fetchMonthlyReport, fetchWeeklyReport } from '../services/reportService';
import { translateSupabaseError } from '../services/errorTranslator';
import ClassSearchFilterBar from '../components/ClassSearchFilterBar';
import AddStudentModal from '../components/AddStudentModal';

const PREVIEW_LIMIT = 20;

const formatGenderLabel = (gender) =>
  gender === 'P' ? 'Perempuan' : gender === 'L' ? 'Laki-laki' : '-';

const shiftIsoDate = (isoDate, deltaDays) => {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return isoDate;
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return dt.toISOString().slice(0, 10);
};

const SCOPE_META = {
  harian: {
    badge: 'Input Absensi • Ekspor CSV/Excel & Impor',
    title: 'Ekspor & Impor Presensi Harian',
    defaultTab: 'harian',
    importTabLabel: 'Impor Absensi Harian (CSV / Excel)',
    importTitle: 'Impor Absensi Harian (CSV / Excel)'
  },
  bulanan: {
    badge: 'Rekap Bulanan • Ekspor CSV/Excel & Impor',
    title: 'Ekspor & Impor Rekap Bulanan',
    defaultTab: 'bulanan',
    importTabLabel: 'Impor Absensi Bulanan (CSV / Excel)',
    importTitle: 'Impor Absensi Periode Bulanan (CSV / Excel)'
  },
  mingguan: {
    badge: 'Laporan Mingguan • Ekspor CSV/Excel & Impor',
    title: 'Ekspor & Impor Laporan Mingguan',
    defaultTab: 'mingguan',
    importTabLabel: 'Impor Absensi Mingguan (CSV / Excel)',
    importTitle: 'Impor Absensi Periode Mingguan (CSV / Excel)'
  }
};

/**
 * Halaman Pusat Export CSV & Impor Data Kehadiran/Master Siswa SD Binekas
 * terhubung langsung ke PostgreSQL Supabase, dipisah per cakupan (harian, bulanan, mingguan).
 */
export default function CsvExportModule({ scope: initialScope = 'harian' }) {
  const {
    classes,
    students,
    selectedDate,
    currentRole,
    dataVersion,
    handleCommitCsvAttendanceImport,
    handleCommitCsvStudentsImport,
    handlePromoteStudents,
    addToast
  } = useSchool();

  const [scope, setScope] = useState(initialScope);
  useEffect(() => {
    setScope(initialScope);
  }, [initialScope]);

  const scopeConfig = SCOPE_META[scope] || SCOPE_META.harian;
  const monthOptions = useMemo(() => getRecentMonthOptions(6), []);
  const canImportCsv = Boolean(currentRole?.canImportCsv);
  const canImportStudents = Boolean(currentRole?.canImportStudents);
  const canAddStudent = Boolean(currentRole?.canAddStudent);

  const [activeTab, setActiveTab] = useState(scopeConfig.defaultTab);
  const [selectedPhase, setSelectedPhase] = useState('semua');
  const [selectedClass, setSelectedClass] = useState('semua');
  const [searchQuery, setSearchQuery] = useState('');
  const [csvDelimiter, setCsvDelimiter] = useState(',');
  const [dinasAcademicYear, setDinasAcademicYear] = useState('2026-2027');
  const [forceTargetClass, setForceTargetClass] = useState(true);
  const [addStudentOpen, setAddStudentOpen] = useState(false);
  const [promoteModalOpen, setPromoteModalOpen] = useState(false);
  const [promoteFromClassId, setPromoteFromClassId] = useState('');
  const [promoteToClassId, setPromoteToClassId] = useState('');
  const [promoting, setPromoting] = useState(false);

  useEffect(() => {
    setActiveTab(scopeConfig.defaultTab);
    setAttendanceImportPreview(null);
    setStudentImportPreview(null);
  }, [scopeConfig.defaultTab]);

  // Filter Presensi Harian
  const [startDate, setStartDate] = useState(() => shiftIsoDate(selectedDate, -14));
  const [endDate, setEndDate] = useState(() => selectedDate);
  const [statusFilter, setStatusFilter] = useState('semua');

  // Filter Bulanan & Mingguan
  const [selectedMonth, setSelectedMonth] = useState(monthOptions[0].id);
  const [selectedDayName, setSelectedDayName] = useState('semua');
  const [selectedWeekFilter, setSelectedWeekFilter] = useState('semua');
  const weekStart = useMemo(() => getWeekStartIso(selectedDate), [selectedDate]);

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
  const importClassSelectId = useId();
  const studentClassSelectId = useId();

  const handlePhaseChange = (nextPhase) => {
    setSelectedPhase(nextPhase);
    if (nextPhase !== 'semua' && selectedClass !== 'semua') {
      const cls = classes.find((c) => c.id === selectedClass);
      if (cls && cls.phase !== nextPhase) {
        setSelectedClass('semua');
      }
    }
  };

  const importScopedStudents = useMemo(() => {
    return students.filter((s) => {
      if (selectedClass !== 'semua' && s.class_id !== selectedClass) return false;
      if (selectedPhase !== 'semua') {
        const cls = classes.find((c) => c.id === s.class_id);
        if (cls && cls.phase !== selectedPhase) return false;
      }
      return true;
    });
  }, [students, classes, selectedClass, selectedPhase]);

  const selectedClassObj = useMemo(
    () => classes.find((c) => c.id === selectedClass) || null,
    [classes, selectedClass]
  );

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
          const data = await fetchWeeklyReport({
            weekStart: null,
            classId: clsParam
          });
          if (active) setMonthlyRows(data);
        } else if (activeTab === 'mingguan') {
          const data = await fetchWeeklyReport({
            weekStart: null,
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
        'Jenis Kelamin',
        'Status',
        'Jam Masuk (WIB)',
        'Jam Pulang (WIB)',
        'Menit Terlambat',
        'Metode Input',
        'Catatan Kesehatan (UKS)',
        'Keterangan'
      ];

      const filtered = dailyRows.filter((r) => {
        const matchPhase =
          selectedPhase === 'semua' ||
          classes.find((c) => c.id === r.class_id)?.phase === selectedPhase;
        const matchStatus = statusFilter === 'semua' || r.status === statusFilter;
        const name = r.students?.full_name || '';
        const nis = r.students?.nis || '';
        const nisn = r.students?.nisn || '';
        const matchQ = !q || name.toLowerCase().includes(q) || nis.includes(q) || nisn.includes(q);
        return matchPhase && matchStatus && matchQ;
      });

      const rows = filtered.map((r) => [
        r.attendance_date,
        r.classes?.name || '-',
        r.students?.nis || '-',
        r.students?.nisn || '',
        r.students?.full_name || '-',
        formatGenderLabel(r.students?.gender),
        getStatusMeta(r.status).label,
        r.check_in_time ? formatTimeWIB(r.check_in_time) : '',
        r.check_out_time ? formatTimeWIB(r.check_out_time) : '',
        r.late_minutes || 0,
        'Manual',
        r.health_notes || '',
        r.notes || ''
      ]);

      const baseFilename = `Absensi_Harian_${classNameSlug}_${startDate}_sd_${endDate}`;
      return {
        headers,
        rows,
        filename: `${baseFilename}.csv`,
        excelFilename: `${baseFilename}.xlsx`,
        sheetName: 'Presensi Harian'
      };
    }

    if (activeTab === 'bulanan') {
      const headers = [
        'Pekan',
        'Kelas',
        'Fase',
        'NIS',
        'Nama Siswa',
        'Jenis Kelamin',
        'Hadir',
        'Terlambat',
        'Sakit',
        'Izin',
        'Alpa',
        'Pulang Awal',
        'Persentase Hadir (%)'
      ];

      const filtered = monthlyRows.filter((r) => {
        const matchMonth =
          !selectedMonth ||
          (r.week_start || '').startsWith(selectedMonth) ||
          (r.week_end || '').startsWith(selectedMonth);
        const clsObj = classes.find((c) => c.id === r.class_id);
        const matchPhase = selectedPhase === 'semua' || clsObj?.phase === selectedPhase;
        const matchQ =
          !q ||
          (r.student_name || '').toLowerCase().includes(q) ||
          (r.nis || '').includes(q);
        return matchMonth && matchPhase && matchQ;
      });

      const uniqueWeekStarts = Array.from(
        new Set(filtered.map((r) => r.week_start).filter(Boolean))
      ).sort();

      const rows = filtered.map((r) => {
        const clsObj = classes.find((c) => c.id === r.class_id);
        const weekIndex = r.week_start ? uniqueWeekStarts.indexOf(r.week_start) + 1 : 1;
        return [
          `Pekan ${weekIndex > 0 ? weekIndex : 1}`,
          r.class_name,
          clsObj?.phase || '-',
          r.nis,
          r.student_name,
          formatGenderLabel(r.gender),
          r.hadir_count,
          r.terlambat_count,
          r.sakit_count,
          r.izin_count,
          r.alpa_count,
          r.pulang_awal_count,
          `${r.attendance_rate_pct}%`
        ];
      });

      const baseFilename = `Rekap_Bulanan_Mingguan_${selectedMonth}_${classNameSlug}`;
      return {
        headers,
        rows,
        filename: `${baseFilename}.csv`,
        excelFilename: `${baseFilename}.xlsx`,
        sheetName: 'Rekap Mingguan Bulanan'
      };
    }

    // Laporan Mingguan (Filter Nama Hari Senin-Sabtu & Pekan ke-berapa)
    const headers = [
      'Hari',
      'Pekan',
      'Kelas',
      'NIS',
      'Nama Siswa',
      'Jenis Kelamin',
      'Hadir',
      'Terlambat',
      'Sakit',
      'Izin',
      'Alpa',
      'Pulang Awal',
      'Persentase (%)',
      'Ringkasan Catatan'
    ];

    const allWeekStarts = Array.from(
      new Set(weeklyRows.map((r) => r.week_start).filter(Boolean))
    ).sort();

    const filtered = weeklyRows.filter((r) => {
      const clsObj = classes.find((c) => c.id === r.class_id);
      const matchPhase = selectedPhase === 'semua' || clsObj?.phase === selectedPhase;
      const matchWeek = selectedWeekFilter === 'semua' || r.week_start === selectedWeekFilter;
      const matchQ =
        !q || (r.student_name || '').toLowerCase().includes(q) || (r.nis || '').includes(q);
      return matchPhase && matchWeek && matchQ;
    });

    const dayLabel = selectedDayName === 'semua' ? 'Senin–Sabtu' : selectedDayName;

    const rows = filtered.map((r) => {
      const pekanNo = r.week_start ? allWeekStarts.indexOf(r.week_start) + 1 : 1;
      return [
        dayLabel,
        `Pekan ${pekanNo > 0 ? pekanNo : 1} (${r.week_start} s/d ${r.week_end})`,
        r.class_name,
        r.nis,
        r.student_name,
        formatGenderLabel(r.gender),
        r.hadir_count,
        r.terlambat_count,
        r.sakit_count,
        r.izin_count,
        r.alpa_count,
        r.pulang_awal_count,
        `${r.attendance_rate_pct}%`,
        r.notes_summary || ''
      ];
    });

    const weekTag =
      selectedWeekFilter === 'semua'
        ? 'Semua_Pekan'
        : `Pekan_${Math.max(1, allWeekStarts.indexOf(selectedWeekFilter) + 1)}`;
    const dayTag = selectedDayName === 'semua' ? 'Senin_Sabtu' : selectedDayName;
    const baseFilename = `Laporan_Mingguan_${weekTag}_${dayTag}_${classNameSlug}`;
    return {
      headers,
      rows,
      filename: `${baseFilename}.csv`,
      excelFilename: `${baseFilename}.xlsx`,
      sheetName: 'Laporan Mingguan'
    };
  }, [
    activeTab,
    dailyRows,
    monthlyRows,
    weeklyRows,
    searchQuery,
    statusFilter,
    selectedPhase,
    selectedClass,
    classes,
    startDate,
    endDate,
    selectedMonth,
    selectedDayName,
    selectedWeekFilter
  ]);

  const activeRawRowsCount =
    activeTab === 'harian'
      ? dailyRows.length
      : activeTab === 'bulanan'
      ? monthlyRows.length
      : weeklyRows.length;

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

  const handleDownloadExcel = () => {
    if (exportDataset.rows.length === 0) return;
    downloadExcelFile(
      exportDataset.excelFilename,
      exportDataset.headers,
      exportDataset.rows,
      exportDataset.sheetName
    );
    addToast(
      'success',
      'File Excel (.xlsx) Berhasil Diunduh',
      `${exportDataset.excelFilename} (${exportDataset.rows.length} baris) siap dibuka di Microsoft Excel.`
    );
  };

  /**
   * Membaca file unggahan (.csv/.txt atau .xlsx/.xls) menjadi { headers, rows } lalu meneruskannya ke parser.
   */
  const readSpreadsheetFile = (file, onParsed, { preferBinekasMaster = false } = {}) => {
    if (!file) return;
    const isExcel = /\.(xlsx|xls)$/i.test(file.name);
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        if (isExcel) {
          if (preferBinekasMaster) {
            const binekasData = parseBinekasStudentExcel(ev.target?.result);
            if (binekasData) {
              onParsed(binekasData, file.name);
              return;
            }
          }
          onParsed(parseExcelArrayBuffer(ev.target?.result), file.name);
        } else if (typeof ev.target?.result === 'string') {
          onParsed(parseCsvText(ev.target.result), file.name);
        }
      } catch {
        addToast(
          'error',
          'Gagal Membaca Berkas',
          'Pastikan berkas berformat CSV atau Excel (.xlsx / .xls) yang valid.'
        );
      }
    };
    if (isExcel) {
      reader.readAsArrayBuffer(file);
    } else {
      reader.readAsText(file, 'UTF-8');
    }
  };

  // --- PARSER IMPOR ABSENSI (CSV & EXCEL) ---
  const parseAttendanceData = ({ headers, rows }, fileName) => {
    if (headers.length === 0 || rows.length === 0) {
      addToast('warning', 'Berkas Kosong', 'Pastikan file memiliki header dan minimal 1 baris data.');
      return;
    }

    const headerJoined = headers.join(' ').toUpperCase();
    const firstRowsJoined = rows
      .slice(0, 8)
      .map((r) => (r?.[0] || '').toUpperCase())
      .join(' ');
    if (
      headerJoined.includes('DATA SISWA') ||
      firstRowsJoined.includes('KELAS ') ||
      firstRowsJoined.includes('HOME ROOM')
    ) {
      addToast(
        'warning',
        'Berkas Ini Adalah Master Data Siswa',
        'File yang Anda unggah adalah daftar siswa sekolah. Silakan unggah melalui tab "Impor Master Siswa".'
      );
      return;
    }

    const norm = headers.map((h) => h.toLowerCase().trim());
    const idxDate = norm.findIndex((h) => h === 'tanggal' || h.includes('date'));
    const idxNis = norm.findIndex((h) => h === 'nis' || (h.includes('nis') && !h.includes('nisn')));
    const idxNisn = norm.findIndex((h) => h.includes('nisn'));
    const idxStatus = norm.findIndex((h) => h.includes('status'));
    const idxIn = norm.findIndex((h) => h.includes('masuk'));
    const idxOut = norm.findIndex((h) => h.includes('pulang') || h.includes('keluar'));
    const idxLate = norm.findIndex((h) => h.includes('menit') || h.includes('terlambat'));
    const idxHealth = norm.findIndex((h) => h.includes('kesehatan') || h.includes('uks'));
    const idxNote = norm.findIndex((h) => h.includes('keterangan') || h.includes('catatan'));

    const normalizeHHmm = (raw) => {
      const m = String(raw || '').trim().match(/^(\d{1,2})[:.](\d{2})/);
      if (!m) return '';
      const hh = String(Math.min(23, parseInt(m[1], 10))).padStart(2, '0');
      const mm = String(Math.min(59, parseInt(m[2], 10))).padStart(2, '0');
      return `${hh}:${mm}`;
    };

    const parsed = rows.map((cols, i) => {
      const dateRaw = idxDate !== -1 ? (cols[idxDate] || '').trim() : '';
      const rowDate = /^\d{4}-\d{2}-\d{2}$/.test(dateRaw) ? dateRaw : importDate;
      const nisVal = (cols[idxNis !== -1 ? idxNis : 0] || '').trim();
      const nisnVal = idxNisn !== -1 ? (cols[idxNisn] || '').trim() : '';
      const rawStatus = (cols[idxStatus !== -1 ? idxStatus : 2] || '').trim();
      const normalizedStatus = normalizeAttendanceStatus(rawStatus);
      const checkInHHmm = idxIn !== -1 ? normalizeHHmm(cols[idxIn]) : '';
      const checkOutHHmm = idxOut !== -1 ? normalizeHHmm(cols[idxOut]) : '';
      const lateMinutes = idxLate !== -1 ? parseInt(cols[idxLate] || '0', 10) || 0 : 0;
      const healthNote = idxHealth !== -1 ? (cols[idxHealth] || '').trim() : '';
      const note = idxNote !== -1 ? (cols[idxNote] || '').trim() : '';

      const studentMatch = students.find(
        (s) => s.nis === nisVal || (nisnVal && s.nisn === nisnVal) || s.nisn === nisVal
      );

      const errs = [];
      if (dateRaw && !/^\d{4}-\d{2}-\d{2}$/.test(dateRaw)) {
        errs.push(`Format tanggal "${dateRaw}" harus YYYY-MM-DD`);
      }
      if (!nisVal && !nisnVal) errs.push('NIS/NISN kosong');
      else if (!studentMatch) errs.push('Siswa tidak ditemukan / di luar kelas');
      else if (selectedClass !== 'semua' && studentMatch.class_id !== selectedClass) {
        errs.push(`Siswa terdaftar di ${studentMatch.classes?.name || 'kelas lain'}, bukan kelas terpilih`);
      }
      if (!normalizedStatus) errs.push(`Status "${rawStatus}" tidak valid`);

      return {
        rowNum: i + 1,
        attendanceDate: rowDate,
        nis: nisVal || studentMatch?.nis || '-',
        student: studentMatch,
        status: normalizedStatus || rawStatus,
        checkInHHmm,
        checkOutHHmm,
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

  // --- PARSER IMPOR MASTER SISWA (CSV & EXCEL) ---
  const parseStudentMasterData = ({ headers, rows }, fileName) => {
    if (headers.length === 0 || rows.length === 0) {
      addToast('warning', 'Berkas Kosong', 'Pastikan file memiliki header dan minimal 1 baris siswa.');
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
      const rawGenderCell = (cols[idxGender !== -1 ? idxGender : 3] || 'L').trim().toUpperCase();
      const genderRaw =
        rawGenderCell === 'LAKI-LAKI' ? 'L' : rawGenderCell === 'PEREMPUAN' ? 'P' : rawGenderCell;
      const classRaw = idxClass !== -1 ? (cols[idxClass] || '').trim() : '';
      const medical_notes = idxMed !== -1 ? (cols[idxMed] || '').trim() : '';
      const emergency_contact_name = idxContactName !== -1 ? (cols[idxContactName] || '').trim() : '';
      const emergency_contact_phone = idxContactPhone !== -1 ? (cols[idxContactPhone] || '').trim() : '';

      const csvClassMatch = classRaw
        ? classes.find(
            (c) =>
              c.code.toLowerCase() === classRaw.toLowerCase() ||
              c.name.toLowerCase() === classRaw.toLowerCase()
          )
        : null;

      const classMatch =
        selectedClassObj && (forceTargetClass || !classRaw)
          ? selectedClassObj
          : csvClassMatch;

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

  const downloadTemplateFile = (format, baseFilename, headers, rows, sheetName) => {
    if (format === 'xlsx') {
      downloadExcelFile(`${baseFilename}.xlsx`, headers, rows, sheetName);
    } else {
      downloadCsvFile(`${baseFilename}.csv`, headers, rows, { delimiter: csvDelimiter });
    }
  };

  const handleDownloadAttendanceTemplate = (format = 'csv') => {
    if (importScopedStudents.length === 0) return;
    const clsTag = selectedClassObj ? selectedClassObj.code : 'Semua_Kelas';
    const isHarian = scope === 'harian';
    const headers = isHarian
      ? ['NIS', 'Nama Siswa', 'Status', 'Jam Masuk', 'Jam Pulang', 'Menit Terlambat', 'Catatan Kesehatan (UKS)', 'Keterangan']
      : ['Tanggal', 'NIS', 'Nama Siswa', 'Status', 'Jam Masuk', 'Jam Pulang', 'Menit Terlambat', 'Keterangan'];

    const rows = importScopedStudents.map((s) => {
      const timeIn = (s.classes?.school_start_time || '07:00:00').slice(0, 5);
      const timeOut = (s.classes?.school_end_time || '14:00:00').slice(0, 5);
      return isHarian
        ? [s.nis, s.full_name, 'hadir', timeIn, timeOut, 0, '', '']
        : [importDate, s.nis, s.full_name, 'hadir', timeIn, timeOut, 0, ''];
    });

    const baseFilename = isHarian
      ? `Template_Absensi_Harian_${clsTag}_${importDate}`
      : scope === 'bulanan'
      ? `Template_Absensi_Bulanan_${clsTag}_${selectedMonth}`
      : `Template_Absensi_Mingguan_${clsTag}_${weekStart || importDate}`;

    downloadTemplateFile(format, baseFilename, headers, rows, 'Templat Absensi');
  };

  const handleDownloadStudentTemplate = (format = 'csv') => {
    const headers = ['NIS', 'NISN', 'Nama Lengkap', 'JK', 'Kelas', 'Catatan Medis', 'Nama Wali', 'No HP'];
    const targetCls = selectedClassObj || classes[0];
    const sampleClass = targetCls?.code || '1-KELAS-1';
    const gradePrefix = targetCls?.grade_level ? String(targetCls.grade_level).padStart(2, '0') : '01';
    const rows = [
      [`2026${gradePrefix}001`, `016${gradePrefix}001`, 'Contoh Siswa Baru', 'L', sampleClass, '', 'Bapak/Ibu Wali', '6281234567890']
    ];
    downloadTemplateFile(format, `Template_Master_Siswa_${sampleClass}`, headers, rows, 'Master Siswa');
  };

  const tabs = useMemo(() => {
    const primaryTab =
      scope === 'bulanan'
        ? { id: 'bulanan', label: 'Export Rekap Bulanan', icon: Table2 }
        : scope === 'mingguan'
        ? { id: 'mingguan', label: 'Export Laporan Mingguan', icon: Users }
        : { id: 'harian', label: 'Export Presensi Harian', icon: Calendar };

    return [
      primaryTab,
      ...(canImportCsv
        ? [{ id: 'impor_absensi', label: scopeConfig.importTabLabel, icon: Upload }]
        : []),
      ...(scope === 'harian' && canImportStudents
        ? [{ id: 'impor_siswa', label: 'Impor Master Siswa', icon: UserPlus }]
        : [])
    ];
  }, [scope, scopeConfig.importTabLabel, canImportCsv, canImportStudents]);

  const previewRows = exportDataset.rows.slice(0, PREVIEW_LIMIT);

  return (
    <div className="space-y-5">
      <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-5">
          <div className="space-y-1.5 max-w-2xl">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-[#0099A8]/10 text-[#006F7A] border border-[#0099A8]/25">
              <FileSpreadsheet className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{scopeConfig.badge}</span>
            </span>
            <h1 className="font-display text-xl sm:text-2xl font-extrabold text-[#1E293B]">
              {scopeConfig.title}
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              Saring data langsung dari database, periksa pratinjau tabel, lalu unduh berkas CSV
              (UTF-8 BOM) atau Excel (.xlsx) yang rapi di Microsoft Excel &amp; Google Sheets.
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

        <div className="mt-5 pt-4 border-t border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mr-1">
              Filter Cakupan:
            </span>
            {[
              { id: 'harian', label: 'Input Absen' },
              { id: 'bulanan', label: 'Rekap Bulanan' },
              { id: 'mingguan', label: 'Laporan Mingguan' }
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                aria-pressed={scope === item.id}
                onClick={() => setScope(item.id)}
                className={`px-3.5 py-2 min-h-[38px] rounded-xl text-xs font-bold border transition cursor-pointer ${
                  scope === item.id
                    ? 'bg-[#0099A8]/12 text-[#006F7A] border-[#0099A8] ring-1 ring-[#0099A8]/40'
                    : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div
            role="tablist"
            aria-label="Jenis ekspor dan impor data"
            className="flex flex-wrap gap-2"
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
        </div>
      </section>

      {/* TAB EKSPOR */}
      {activeTab !== 'impor_absensi' && activeTab !== 'impor_siswa' && (
        <>
          <ClassSearchFilterBar
            selectedPhase={selectedPhase}
            onPhaseChange={handlePhaseChange}
            selectedClass={selectedClass}
            onClassChange={setSelectedClass}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            totalCount={activeRawRowsCount}
            filteredCount={exportDataset.rows.length}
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
                  <>
                    <div className="lg:min-w-[160px]">
                      <label
                        htmlFor={weekInputId}
                        className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1.5"
                      >
                        Pilih Hari
                      </label>
                      <select
                        id={weekInputId}
                        value={selectedDayName}
                        onChange={(e) => setSelectedDayName(e.target.value)}
                        className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white text-sm font-semibold text-slate-800 cursor-pointer"
                      >
                        <option value="semua">Semua Hari (Senin–Sabtu)</option>
                        {['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'].map((hari) => (
                          <option key={hari} value={hari}>
                            {hari}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="lg:min-w-[200px]">
                      <label
                        htmlFor="mingguan-pekan-filter"
                        className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1.5"
                      >
                        Filter Pekan
                      </label>
                      <select
                        id="mingguan-pekan-filter"
                        value={selectedWeekFilter}
                        onChange={(e) => setSelectedWeekFilter(e.target.value)}
                        className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white text-sm font-semibold text-slate-800 cursor-pointer"
                      >
                        <option value="semua">Semua Pekan</option>
                        {Array.from(new Set(weeklyRows.map((r) => r.week_start).filter(Boolean)))
                          .sort()
                          .map((ws, idx) => {
                            const sample = weeklyRows.find((r) => r.week_start === ws);
                            return (
                              <option key={ws} value={ws}>
                                Pekan {idx + 1} ({ws} s/d {sample?.week_end || ws})
                              </option>
                            );
                          })}
                      </select>
                    </div>
                  </>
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
                  Nama berkas: <strong className="text-[#006F7A]">{exportDataset.filename}</strong>{' '}
                  <span className="text-slate-400">/</span>{' '}
                  <strong className="text-[#15803D]">{exportDataset.excelFilename}</strong>
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  disabled={exportDataset.rows.length === 0 || loading}
                  onClick={handleDownloadCsv}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl bg-[#0099A8] hover:bg-[#007E8B] disabled:bg-slate-200 disabled:text-slate-500 text-white font-bold text-sm transition cursor-pointer disabled:cursor-not-allowed"
                >
                  <Download className="w-4 h-4" aria-hidden="true" />
                  <span>Unduh CSV ({exportDataset.rows.length})</span>
                </button>
                <button
                  type="button"
                  disabled={exportDataset.rows.length === 0 || loading}
                  onClick={handleDownloadExcel}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl bg-[#15803D] hover:bg-[#166534] disabled:bg-slate-200 disabled:text-slate-500 text-white font-bold text-sm transition cursor-pointer disabled:cursor-not-allowed"
                >
                  <FileSpreadsheet className="w-4 h-4" aria-hidden="true" />
                  <span>Unduh Excel (.xlsx)</span>
                </button>
              </div>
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

          {activeTab === 'harian' && (
            <section className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#15803D]/10 text-[#15803D] border border-[#15803D]/25">
                  <FileSpreadsheet className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Template Resmi Dinas Pendidikan</span>
                </div>
                <h3 className="font-display text-base sm:text-lg font-extrabold text-[#1E293B]">
                  Export Rekap Dinas (.xlsx)
                </h3>
                <p className="text-xs text-slate-500 max-w-2xl">
                  Unduh rekap kehadiran resmi SD Binekas dalam format template Dinas (4 blok Semester I &amp; II, jumlah siswa aktif, total Sakit/Izin/Alpa, dan persentase kehadiran otomatis).
                </p>
              </div>

              <div className="flex flex-wrap items-end gap-3">
                <div>
                  <label
                    htmlFor="dinas-academic-year"
                    className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1.5"
                  >
                    Tahun Ajaran
                  </label>
                  <select
                    id="dinas-academic-year"
                    value={dinasAcademicYear}
                    onChange={(e) => setDinasAcademicYear(e.target.value)}
                    className="min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white text-sm font-semibold text-slate-800 cursor-pointer"
                  >
                    {ACADEMIC_YEAR_OPTIONS.map((ta) => (
                      <option key={ta} value={ta}>
                        TA {ta.replace('-', '/')}
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    const laravelBase = (import.meta.env.VITE_LARAVEL_API_URL || '').replace(/\/$/, '');
                    if (laravelBase) {
                      window.open(
                        `${laravelBase}/export/rekap-dinas?tahun_ajaran=${encodeURIComponent(dinasAcademicYear)}`,
                        '_blank',
                        'noopener,noreferrer'
                      );
                      return;
                    }
                    const rowsForYear = rekapDinasSummaries
                      .filter((r) => r.academic_year === dinasAcademicYear)
                      .map((r) => [
                        `Semester ${r.semester}`,
                        `${r.month_name} ${r.year}`,
                        r.class_name,
                        r.student_count,
                        r.total_sakit,
                        r.total_izin,
                        r.total_alpa,
                        `${Number(r.attendance_percentage).toFixed(2)}%`
                      ]);
                    if (rowsForYear.length === 0) {
                      addToast('error', 'Data Kosong', `Belum ada data rekap Dinas untuk TA ${dinasAcademicYear}.`);
                      return;
                    }
                    downloadExcelFile(
                      `REKAP_KEHADIRAN_SD_BINEKAS_TA_${dinasAcademicYear}.xlsx`,
                      ['Semester', 'Bulan', 'Kelas', 'Jumlah Siswa', 'Total Sakit', 'Total Izin', 'Total Alpa', 'Persentase Kehadiran (%)'],
                      rowsForYear,
                      `TA ${dinasAcademicYear}`
                    );
                    addToast(
                      'success',
                      'Rekap Dinas Diunduh',
                      `REKAP_KEHADIRAN_SD_BINEKAS_TA_${dinasAcademicYear}.xlsx (${rowsForYear.length} baris) berhasil diunduh.`
                    );
                  }}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl bg-[#15803D] hover:bg-[#166534] text-white font-bold text-sm transition cursor-pointer"
                >
                  <FileDown className="w-4 h-4" aria-hidden="true" />
                  <span>Export Rekap Dinas (.xlsx)</span>
                </button>
              </div>
            </section>
          )}
        </>
      )}

      {/* TAB IMPOR ABSENSI CSV */}
      {activeTab === 'impor_absensi' && canImportCsv && (
        <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-5">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div className="space-y-1">
              <h2 className="font-display text-lg font-extrabold text-[#1E293B] flex items-center gap-2">
                <Upload className="w-5 h-5 text-[#0099A8]" aria-hidden="true" />
                <span>{scopeConfig.importTitle}</span>
              </h2>
              <p className="text-xs sm:text-sm text-slate-600">
                Kolom:{' '}
                <span className="font-semibold">
                  {scope === 'harian'
                    ? 'NIS, Nama Siswa, Status (hadir/terlambat/sakit/izin/alpa/pulang_awal), Jam Masuk, Jam Pulang, Menit Terlambat, Catatan Kesehatan, Keterangan'
                    : 'Tanggal (YYYY-MM-DD), NIS, Nama Siswa, Status (hadir/terlambat/sakit/izin/alpa/pulang_awal), Jam Masuk, Jam Pulang, Menit Terlambat, Keterangan'}
                </span>
              </p>
            </div>
            <div className="flex flex-wrap items-end gap-2.5">
              <div>
                <label htmlFor={importClassSelectId} className="block text-[11px] font-bold uppercase text-slate-600 mb-1">
                  Filter Kelas
                </label>
                <select
                  id={importClassSelectId}
                  value={selectedClass}
                  onChange={(e) => {
                    setSelectedClass(e.target.value);
                    setAttendanceImportPreview(null);
                  }}
                  className="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-sm font-semibold text-slate-800 cursor-pointer"
                >
                  <option value="semua">Semua Kelas ({students.length} siswa)</option>
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor={importDateId} className="block text-[11px] font-bold uppercase text-slate-600 mb-1">
                  Tanggal Default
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
                disabled={importScopedStudents.length === 0}
                onClick={() => handleDownloadAttendanceTemplate('csv')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-200 disabled:opacity-50 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer disabled:cursor-not-allowed"
              >
                <FileDown className="w-4 h-4 text-[#0099A8]" aria-hidden="true" />
                <span>Unduh Templat (.csv)</span>
              </button>
              <button
                type="button"
                disabled={importScopedStudents.length === 0}
                onClick={() => handleDownloadAttendanceTemplate('xlsx')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-[#15803D]/30 bg-[#15803D]/8 disabled:opacity-50 text-xs font-bold text-[#15803D] hover:bg-[#15803D]/15 cursor-pointer disabled:cursor-not-allowed"
              >
                <FileSpreadsheet className="w-4 h-4" aria-hidden="true" />
                <span>Unduh Templat (.xlsx)</span>
              </button>
            </div>
          </div>

          {selectedClassObj && importScopedStudents.length > 0 && (
            <div className="rounded-xl border border-[#0099A8]/25 bg-[#0099A8]/6 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-[#006F7A]">
              <span>
                Kelas Aktif: <strong>{selectedClassObj.name}</strong> (
                <strong className="tabular-nums">{importScopedStudents.length} siswa</strong> terdaftar — templat &amp; validasi otomatis menyesuaikan kelas ini).
              </span>
            </div>
          )}

          {selectedClassObj && importScopedStudents.length === 0 && (
            <div className="rounded-2xl border border-[#F37021]/40 bg-[#F37021]/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-[#B54708]">
              <div className="flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#F37021]" aria-hidden="true" />
                <div>
                  <p className="font-bold">
                    {selectedClassObj.name} belum memiliki data siswa terdaftar.
                  </p>
                  <p className="mt-0.5">
                    Impor absensi memerlukan data siswa yang sudah terdaftar (berdasarkan NIS). Tambahkan siswa satuan atau impor Master Siswa terlebih dahulu.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2 shrink-0">
                {canAddStudent && (
                  <button
                    type="button"
                    onClick={() => setAddStudentOpen(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#0099A8] text-white font-bold cursor-pointer"
                  >
                    <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Tambah Siswa</span>
                  </button>
                )}
                {scope === 'harian' && canImportStudents && (
                  <button
                    type="button"
                    onClick={() => setActiveTab('impor_siswa')}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-[#F37021]/40 text-[#B54708] font-bold cursor-pointer"
                  >
                    <span>Ke Impor Master Siswa</span>
                  </button>
                )}
              </div>
            </div>
          )}

          <div className="rounded-2xl border-2 border-dashed border-slate-300 bg-[#F8FAFC] p-6 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="text-center sm:text-left">
              <p className="text-sm font-bold text-slate-800">
                Pilih berkas CSV / Excel (.xlsx, .xls) presensi {selectedClassObj ? `(${selectedClassObj.name})` : '(Semua Kelas)'}
              </p>
              <p className="text-xs text-slate-500 mt-0.5">
                Data akan divalidasi untuk tanggal {formatDateIndo(importDate)} ({importScopedStudents.length} siswa terjangkau) sebelum disimpan ke Supabase.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={attendanceFileRef}
                id="csv-att-upload"
                type="file"
                accept=".csv,.xlsx,.xls,.txt"
                className="sr-only"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) {
                    readSpreadsheetFile(f, parseAttendanceData);
                  }
                  e.target.value = '';
                }}
              />
              <label
                htmlFor="csv-att-upload"
                className="px-4 py-2.5 rounded-xl bg-[#0099A8] hover:bg-[#007E8B] text-white text-xs font-bold cursor-pointer"
              >
                Pilih File CSV / Excel
              </label>
              {importScopedStudents.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    const first = importScopedStudents[0];
                    const second = importScopedStudents[1] || importScopedStudents[0];
                    const sample =
                      scope === 'harian'
                        ? [
                            'NIS,Nama Siswa,Status,Jam Masuk,Jam Pulang,Menit Terlambat,Catatan Kesehatan,Keterangan',
                            `${first.nis},${first.full_name},hadir,07:00,14:00,0,,Hadir tepat waktu (impor CSV)`,
                            `${second.nis},${second.full_name},terlambat,07:12,14:00,12,,Terlambat hujan pagi`
                          ].join('\n')
                        : [
                            'Tanggal,NIS,Nama Siswa,Status,Jam Masuk,Jam Pulang,Menit Terlambat,Keterangan',
                            `${importDate},${first.nis},${first.full_name},hadir,07:00,14:00,0,Hadir tepat waktu (impor CSV)`,
                            `${importDate},${second.nis},${second.full_name},terlambat,07:12,14:00,12,Terlambat hujan pagi`
                          ].join('\n');
                    parseAttendanceData(
                      parseCsvText(sample),
                      `Contoh_Absensi_${scope}_${importDate}.csv`
                    );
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
                      <th className="py-2 px-3">Tanggal</th>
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
                        <td className="py-2 px-3 font-mono tabular-nums">{r.attendanceDate}</td>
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
            <div className="flex flex-wrap items-end gap-2.5 shrink-0">
              <div>
                <label htmlFor={studentClassSelectId} className="block text-[11px] font-bold uppercase text-slate-600 mb-1">
                  Filter / Kelas Target
                </label>
                <select
                  id={studentClassSelectId}
                  value={selectedClass}
                  onChange={(e) => {
                    setSelectedClass(e.target.value);
                    setStudentImportPreview(null);
                  }}
                  className="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-sm font-semibold text-slate-800 cursor-pointer"
                >
                  <option value="semua">Sesuai Kolom Kelas di Berkas</option>
                  {classes.map((c) => {
                    const cnt = students.filter((s) => s.class_id === c.id).length;
                    return (
                      <option key={c.id} value={c.id}>
                        {c.name} ({cnt} siswa)
                      </option>
                    );
                  })}
                </select>
              </div>
              {canAddStudent && (
                <button
                  type="button"
                  onClick={() => setAddStudentOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#76BC21] hover:bg-[#65A31B] text-white text-xs font-bold cursor-pointer"
                >
                  <UserPlus className="w-4 h-4" aria-hidden="true" />
                  <span>Tambah Siswa Satuan</span>
                </button>
              )}
              {canImportStudents && (
                <button
                  type="button"
                  onClick={() => {
                    const firstCls = selectedClassObj || classes[0];
                    setPromoteFromClassId(firstCls?.id || '');
                    const nextCls =
                      classes.find((c) => c.grade_level === (firstCls?.grade_level || 0) + 1) ||
                      classes[1] ||
                      classes[0];
                    setPromoteToClassId(nextCls?.id || '');
                    setPromoteModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#0099A8] hover:bg-[#007E8B] text-white text-xs font-bold cursor-pointer"
                >
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  <span>Kenaikan Kelas</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => handleDownloadStudentTemplate('csv')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <FileDown className="w-4 h-4 text-[#0099A8]" aria-hidden="true" />
                <span>Unduh Templat (.csv)</span>
              </button>
              <button
                type="button"
                onClick={() => handleDownloadStudentTemplate('xlsx')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-[#15803D]/30 bg-[#15803D]/8 text-xs font-bold text-[#15803D] hover:bg-[#15803D]/15 cursor-pointer"
              >
                <FileSpreadsheet className="w-4 h-4" aria-hidden="true" />
                <span>Unduh Templat (.xlsx)</span>
              </button>
            </div>
          </div>

          {selectedClassObj && (
            <div className="rounded-xl border border-[#0099A8]/30 bg-[#0099A8]/8 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[#006F7A]">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-[#0099A8] text-white font-bold text-[11px]">
                  Kelas Aktif
                </span>
                <span>
                  <strong>{selectedClassObj.name}</strong> (saat ini terdaftar{' '}
                  <strong className="tabular-nums">{importScopedStudents.length} siswa</strong>).
                </span>
              </div>
              <label className="inline-flex items-center gap-2 font-semibold text-slate-700 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={forceTargetClass}
                  onChange={(e) => {
                    setForceTargetClass(e.target.checked);
                    setStudentImportPreview(null);
                  }}
                  className="w-4 h-4 rounded border-slate-300 text-[#0099A8] focus:ring-[#0099A8] cursor-pointer"
                />
                <span>Masukkan seluruh baris impor ke {selectedClassObj.name}</span>
              </label>
            </div>
          )}

          <div className="rounded-2xl border-2 border-dashed border-slate-300 bg-[#F8FAFC] p-6 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div>
              <p className="text-sm font-bold text-slate-800">
                Unggah file CSV / Excel (.xlsx, .xls) Master Siswa {selectedClassObj ? `(${selectedClassObj.name})` : ''}
              </p>
              <p className="text-xs text-slate-500 mt-0.5">
                Siswa dengan NIS yang sama akan diperbarui otomatis (upsert) dan langsung tersimpan ke database Supabase.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <input
                ref={studentFileRef}
                id="csv-student-upload"
                type="file"
                accept=".csv,.xlsx,.xls,.txt"
                className="sr-only"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) {
                    readSpreadsheetFile(f, parseStudentMasterData, { preferBinekasMaster: true });
                  }
                  e.target.value = '';
                }}
              />
              <label
                htmlFor="csv-student-upload"
                className="px-4 py-2.5 rounded-xl bg-[#0099A8] hover:bg-[#007E8B] text-white text-xs font-bold cursor-pointer"
              >
                Pilih File CSV / Excel Siswa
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

      <AddStudentModal
        isOpen={addStudentOpen}
        onClose={() => setAddStudentOpen(false)}
        defaultClassId={selectedClass}
      />

      {promoteModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-[1px] flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget && !promoting) setPromoteModalOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="promote-modal-title"
            className="bg-white rounded-2xl border border-slate-200 shadow-xl max-w-md w-full overflow-hidden"
          >
            <div className="px-5 py-4 bg-[#0099A8] text-white flex items-center justify-between gap-3">
              <div>
                <h2 id="promote-modal-title" className="font-display font-extrabold text-base">
                  Kenaikan Kelas Siswa
                </h2>
                <p className="text-xs text-white/85">
                  Pindahkan seluruh siswa dari kelas asal ke kelas tujuan secara otomatis
                </p>
              </div>
              <button
                type="button"
                disabled={promoting}
                onClick={() => setPromoteModalOpen(false)}
                aria-label="Tutup jendela kenaikan kelas"
                className="p-2 rounded-xl bg-white/15 hover:bg-white/25 cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-bold text-[#1E293B] mb-1">
                  Kelas Asal
                </label>
                <select
                  value={promoteFromClassId}
                  onChange={(e) => setPromoteFromClassId(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm font-semibold cursor-pointer"
                >
                  {classes.map((c) => {
                    const cnt = students.filter((s) => s.class_id === c.id).length;
                    return (
                      <option key={c.id} value={c.id}>
                        {c.name} ({cnt} siswa)
                      </option>
                    );
                  })}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#1E293B] mb-1">
                  Kelas Tujuan (Naik Kelas ke)
                </label>
                <select
                  value={promoteToClassId}
                  onChange={(e) => setPromoteToClassId(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm font-semibold cursor-pointer"
                >
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              {(() => {
                const sourceStudents = students.filter((s) => s.class_id === promoteFromClassId);
                const sameClass = promoteFromClassId && promoteFromClassId === promoteToClassId;
                return (
                  <>
                    <p className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-xl p-3">
                      Sebanyak <strong className="text-[#006F7A]">{sourceStudents.length} siswa</strong>{' '}
                      akan langsung diperbarui kelasnya di database dan tersinkron ke seluruh modul.
                    </p>
                    <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                      <button
                        type="button"
                        disabled={promoting}
                        onClick={() => setPromoteModalOpen(false)}
                        className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                      >
                        Batal
                      </button>
                      <button
                        type="button"
                        disabled={promoting || sourceStudents.length === 0 || sameClass}
                        onClick={async () => {
                          setPromoting(true);
                          const res = await handlePromoteStudents({
                            studentIds: sourceStudents.map((s) => s.id),
                            targetClassId: promoteToClassId
                          });
                          setPromoting(false);
                          if (res.ok) setPromoteModalOpen(false);
                        }}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0099A8] hover:bg-[#007E8B] disabled:bg-slate-300 text-white text-xs font-bold cursor-pointer"
                      >
                        {promoting && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}
                        <span>Proses Kenaikan Kelas</span>
                      </button>
                    </div>
                  </>
                );
              })()}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
