import React, { useState, useMemo, useEffect } from 'react';
import {
  ClipboardList,
  CheckCheck,
  Timer,
  Stethoscope,
  Info,
  CalendarDays,
  Clock,
  FileText,
  AlertTriangle,
  Send,
  Loader2,
  Save,
  UserPlus,
  GraduationCap,
  ChevronDown,
  Phone
} from 'lucide-react';
import { useSchool } from '../context/SchoolContext';
import ClassSearchFilterBar from '../components/ClassSearchFilterBar';
import AddStudentModal from '../components/AddStudentModal';
import {
  STATUS_OPTIONS,
  STATUS_STYLE,
  formatPhaseLabel,
  getStatusMeta
} from '../constants/schoolConfig';
import {
  getTodayJakartaIso,
  formatDateIndo,
  formatTimeWIB,
  combineDateAndWibTime,
  extractWibTimeInput
} from '../utils/formatters';
import { resolveStudentParentContact } from '../utils/whatsapp';

/**
 * Halaman Input Kehadiran Harian Manual SD Binekas terhubung ke Supabase `public.attendances`.
 * Mendukung pencatatan 6 status (hadir, terlambat, sakit, izin, alpa, pulang_awal),
 * proteksi hari libur kalender akademik, pencatatan otomatis jam masuk/pulang sesuai pengaturan kelas,
 * alasan koreksi audit log, dan notifikasi ketidakhadiran orang tua.
 */
function hhmmToMinutes(hhmm) {
  const [h = 0, m = 0] = String(hhmm || '00:00').split(':').map(Number);
  return h * 60 + m;
}

function calcLateMinutes(startHHmm, checkInHHmm) {
  if (!startHHmm || !checkInHHmm) return 0;
  return Math.max(0, hhmmToMinutes(checkInHHmm) - hhmmToMinutes(startHHmm));
}

function addMinutesToHHmm(hhmm, minutesToAdd) {
  const [h = 7, m = 0] = String(hhmm || '07:00').split(':').map(Number);
  const total = Math.min(23 * 60 + 59, Math.max(0, h * 60 + m + (parseInt(minutesToAdd, 10) || 0)));
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

const NOTIFICATION_TYPE_BY_STATUS = {
  terlambat: 'late_alert',
  sakit: 'health_notice',
  izin: 'absence_alert',
  alpa: 'absence_alert',
  pulang_awal: 'general'
};

export default function AttendanceInputModule() {
  const {
    currentRole,
    classes,
    students,
    selectedDate,
    setSelectedDate,
    activeHoliday,
    dailyRecordsByStudentId,
    dailyLoading,
    masterLoading,
    handleSaveAttendance,
    handleMarkClassPresent,
    handleSendParentNotification
  } = useSchool();

  const [selectedPhase, setSelectedPhase] = useState('semua');
  const [selectedClass, setSelectedClass] = useState('semua');
  const [searchQuery, setSearchQuery] = useState('');
  const [savingStudentId, setSavingStudentId] = useState(null);

  // Draft editor lokal per siswa agar catatan/jam/alasan koreksi bisa diedit nyaman sebelum disimpan
  const [drafts, setDrafts] = useState({});

  const [sendingNotifId, setSendingNotifId] = useState(null);
  const [addStudentOpen, setAddStudentOpen] = useState(false);
  const [expandedIds, setExpandedIds] = useState({});
  const [nowWibHHmm, setNowWibHHmm] = useState(() => extractWibTimeInput(new Date().toISOString()));

  useEffect(() => {
    const timer = setInterval(() => {
      setNowWibHHmm(extractWibTimeInput(new Date().toISOString()));
    }, 30000);
    return () => clearInterval(timer);
  }, []);

  const isTodaySelected = selectedDate === getTodayJakartaIso();

  // Otomatis pilih kelas pertama jika user hanya mengampu 1 kelas
  useEffect(() => {
    if (classes.length === 1 && selectedClass === 'semua') {
      setSelectedClass(classes[0].id);
    }
  }, [classes, selectedClass]);

  const handlePhaseChange = (phaseId) => {
    setSelectedPhase(phaseId);
    if (phaseId !== 'semua' && selectedClass !== 'semua') {
      const clsObj = classes.find((c) => c.id === selectedClass);
      if (clsObj && clsObj.phase !== phaseId) {
        setSelectedClass('semua');
      }
    }
  };

  const handleClassChange = (classId) => {
    setSelectedClass(classId);
    if (classId !== 'semua') {
      const clsObj = classes.find((c) => c.id === classId);
      if (clsObj && selectedPhase !== 'semua' && selectedPhase !== clsObj.phase) {
        setSelectedPhase(clsObj.phase);
      }
    }
  };

  const scopedStudents = useMemo(() => {
    return students.filter((s) => {
      const clsPhase = s.classes?.phase || '';
      const matchPhase = selectedPhase === 'semua' || clsPhase === selectedPhase;
      const matchClass = selectedClass === 'semua' || s.class_id === selectedClass;
      return matchPhase && matchClass;
    });
  }, [students, selectedPhase, selectedClass]);

  const filteredStudents = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return scopedStudents
      .filter((s) => {
        if (!q) return true;
        return (
          s.full_name.toLowerCase().includes(q) ||
          (s.nis && s.nis.toLowerCase().includes(q)) ||
          (s.nisn && s.nisn.includes(q)) ||
          (s.classes?.name && s.classes.name.toLowerCase().includes(q))
        );
      })
      .map((s) => ({
        ...s,
        record: dailyRecordsByStudentId[s.id] || null
      }));
  }, [scopedStudents, searchQuery, dailyRecordsByStudentId]);

  const progress = useMemo(() => {
    const total = filteredStudents.length;
    const recorded = filteredStudents.filter((s) => s.record?.status).length;
    const counts = {
      hadir: filteredStudents.filter((s) => s.record?.status === 'hadir').length,
      terlambat: filteredStudents.filter((s) => s.record?.status === 'terlambat').length,
      sakit: filteredStudents.filter((s) => s.record?.status === 'sakit').length,
      izin: filteredStudents.filter((s) => s.record?.status === 'izin').length,
      alpa: filteredStudents.filter((s) => s.record?.status === 'alpa').length,
      pulang_awal: filteredStudents.filter((s) => s.record?.status === 'pulang_awal').length
    };
    const pct = total > 0 ? Math.round((recorded / total) * 100) : 0;
    return { total, recorded, pct, ...counts };
  }, [filteredStudents]);

  const getStudentDraft = (student) => {
    const rec = student.record;
    const d = drafts[student.id];
    if (d) return d;
    return {
      status: rec?.status || '',
      lateMinutes: rec?.late_minutes ?? 10,
      checkInHHmm: extractWibTimeInput(rec?.check_in_time),
      checkOutHHmm: extractWibTimeInput(rec?.check_out_time),
      notes: rec?.notes || '',
      healthNotes: rec?.health_notes || '',
      correctionReason: ''
    };
  };

  const updateDraft = (student, patch) => {
    const base = getStudentDraft(student);
    setDrafts((prev) => ({
      ...prev,
      [student.id]: { ...base, ...patch }
    }));
  };

  const canModifyStudent = (student) => {
    if (student.record?.id) {
      return currentRole.canEditAttendance || currentRole.canCorrectAttendance;
    }
    return currentRole.canEditAttendance;
  };

  const getClassHours = (student) => {
    const cls = classes.find((c) => c.id === student.class_id) || student.classes;
    return {
      startHHmm: (cls?.school_start_time || '07:00:00').slice(0, 5),
      endHHmm: (cls?.school_end_time || '14:00:00').slice(0, 5)
    };
  };

  const handleSelectStatus = async (student, nextStatus) => {
    if (!canModifyStudent(student)) return;
    if (nextStatus === 'alpa' && activeHoliday) return;

    const currentDraft = getStudentDraft(student);
    const existing = student.record;
    const nowHHmm = extractWibTimeInput(new Date().toISOString());
    const { startHHmm, endHHmm } = getClassHours(student);

    let nextLate = 0;
    let nextCheckInHHmm = '';
    let nextCheckOutHHmm = '';

    if (nextStatus === 'hadir') {
      nextCheckInHHmm = currentDraft.checkInHHmm || startHHmm;
      nextCheckOutHHmm = currentDraft.checkOutHHmm || endHHmm;
    } else if (nextStatus === 'terlambat') {
      if (
        existing?.status !== 'terlambat' &&
        (!currentDraft.checkInHHmm ||
          hhmmToMinutes(currentDraft.checkInHHmm) <= hhmmToMinutes(startHHmm))
      ) {
        nextCheckInHHmm =
          hhmmToMinutes(nowHHmm) > hhmmToMinutes(startHHmm)
            ? nowHHmm
            : addMinutesToHHmm(startHHmm, 5);
      } else {
        nextCheckInHHmm = currentDraft.checkInHHmm;
      }
      nextLate = calcLateMinutes(startHHmm, nextCheckInHHmm);
      nextCheckOutHHmm = currentDraft.checkOutHHmm || endHHmm;
    } else if (nextStatus === 'pulang_awal') {
      nextCheckInHHmm = currentDraft.checkInHHmm || startHHmm;
      nextCheckOutHHmm = currentDraft.checkOutHHmm || (nowHHmm > startHHmm ? nowHHmm : endHHmm);
    }

    const previousStatus = existing?.status || currentDraft.status || '';
    const isStatusChanged = Boolean(previousStatus && previousStatus !== nextStatus);
    const nextNotes = isStatusChanged ? '' : currentDraft.notes;
    const nextHealthNotes = isStatusChanged
      ? ''
      : nextStatus === 'sakit'
      ? currentDraft.healthNotes
      : '';
    const nextCorrectionReason = isStatusChanged ? '' : currentDraft.correctionReason;

    updateDraft(student, {
      status: nextStatus,
      lateMinutes: nextLate,
      checkInHHmm: nextCheckInHHmm,
      checkOutHHmm: nextCheckOutHHmm,
      notes: nextNotes,
      healthNotes: nextHealthNotes,
      correctionReason: nextCorrectionReason
    });

    setSavingStudentId(student.id);
    const res = await handleSaveAttendance({
      student,
      status: nextStatus,
      lateMinutes: nextLate,
      checkInTime: nextCheckInHHmm ? combineDateAndWibTime(selectedDate, nextCheckInHHmm) : null,
      checkOutTime: nextCheckOutHHmm ? combineDateAndWibTime(selectedDate, nextCheckOutHHmm) : null,
      notes: nextNotes,
      healthNotes: nextHealthNotes,
      correctionReason:
        nextCorrectionReason ||
        (existing?.id && existing.status !== nextStatus
          ? `Perubahan status ${getStatusMeta(existing.status).label} ke ${getStatusMeta(nextStatus).label}`
          : '')
    });
    setSavingStudentId(null);

    if (res.ok) {
      setDrafts((prev) => {
        const copy = { ...prev };
        delete copy[student.id];
        return copy;
      });
      // Tetap buka detail siswa yang baru diinput, sekaligus tutup border siswa lain
      setExpandedIds({ [student.id]: true });
    }
  };

  const handleSaveDetails = async (student) => {
    const draft = getStudentDraft(student);
    if (!draft.status) return;
    setSavingStudentId(student.id);
    const res = await handleSaveAttendance({
      student,
      status: draft.status,
      lateMinutes: draft.lateMinutes,
      checkInTime: draft.checkInHHmm ? combineDateAndWibTime(selectedDate, draft.checkInHHmm) : null,
      checkOutTime: draft.checkOutHHmm ? combineDateAndWibTime(selectedDate, draft.checkOutHHmm) : null,
      notes: draft.notes,
      healthNotes: draft.healthNotes,
      correctionReason: draft.correctionReason
    });
    setSavingStudentId(null);
    if (res.ok) {
      setDrafts((prev) => {
        const copy = { ...prev };
        delete copy[student.id];
        return copy;
      });
      setExpandedIds({});
    }
  };

  const handleTriggerAbsenceWa = async (student) => {
    const rec = student.record;
    if (!rec?.id) return;
    const parentContact = resolveStudentParentContact(student);
    const notificationType = NOTIFICATION_TYPE_BY_STATUS[rec.status] || 'absence_alert';
    const detailNote =
      rec.status === 'sakit'
        ? rec.health_notes || rec.notes
        : rec.notes || rec.health_notes;

    setSendingNotifId(student.id);
    await handleSendParentNotification({
      student_id: student.id,
      parent_id: parentContact.parentId,
      attendance_id: rec.id,
      notification_type: notificationType,
      channel: 'whatsapp',
      recipient_phone: parentContact.phone,
      title: `Pemberitahuan Kehadiran — ${student.full_name}`,
      message_body: `Yth. ${parentContact.parentName}, Orang Tua/Wali ${student.full_name} (${student.classes?.name || 'SD Binekas'}), pada ${formatDateIndo(selectedDate)} ananda tercatat dengan status ${getStatusMeta(rec.status).label}.${detailNote ? ` Catatan: ${detailNote}` : ''}`,
      metadata: { attendance_date: selectedDate, status: rec.status }
    });
    setSendingNotifId(null);
  };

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

  return (
    <div className="space-y-5">
      {/* Header & Progres Harian */}
      <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-[#0099A8]/12 text-[#006F7A] border border-[#0099A8]/25">
              <CalendarDays className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Presensi Harian</span>
            </span>
            <h1 className="font-display text-xl sm:text-2xl font-extrabold text-[#1E293B]">
              Input Kehadiran Harian Siswa
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 font-medium">
              {formatDateIndo(selectedDate)}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {currentRole.canAddStudent && (
              <button
                type="button"
                onClick={() => setAddStudentOpen(true)}
                className="min-h-[42px] inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#006F7A] hover:bg-[#005B64] text-white font-bold text-xs sm:text-sm transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0099A8]"
              >
                <UserPlus className="w-4 h-4" aria-hidden="true" />
                <span>Tambah Siswa</span>
              </button>
            )}

            {currentRole.canEditAttendance && (() => {
              const eligiblePresent = filteredStudents.filter((s) => {
                const { startHHmm } = getClassHours(s);
                return !(isTodaySelected && hhmmToMinutes(nowWibHHmm) > hhmmToMinutes(startHHmm));
              });
              const allPastCutoff = filteredStudents.length > 0 && eligiblePresent.length === 0;
              return (
                <button
                  type="button"
                  disabled={eligiblePresent.length === 0 || Boolean(activeHoliday)}
                  title={
                    allPastCutoff
                      ? 'Melewati batas jam masuk sekolah hari ini'
                      : 'Tandai semua siswa yang belum melewati batas masuk sebagai Hadir'
                  }
                  onClick={() => handleMarkClassPresent(eligiblePresent)}
                  className="min-h-[42px] inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#76BC21] hover:bg-[#65A31B] disabled:bg-slate-200 disabled:text-slate-400 disabled:cursor-not-allowed text-white font-bold text-xs sm:text-sm transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0099A8]"
                >
                  <CheckCheck className="w-4 h-4" aria-hidden="true" />
                  <span>Tandai Semua Hadir</span>
                </button>
              );
            })()}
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
                Sedang Melihat Kelas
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
            {activeClassObj && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/15 border border-white/25 text-xs font-bold text-white">
                <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  Masuk {activeClassObj.school_start_time?.slice(0, 5)} WIB • Pulang{' '}
                  {activeClassObj.school_end_time?.slice(0, 5)} WIB
                </span>
              </span>
            )}
            <span className="inline-flex items-center px-3 py-1.5 rounded-xl bg-white text-[#006F7A] text-xs font-extrabold">
              {scopedStudents.length} Siswa
            </span>
          </div>
        </div>

        {/* Banner Hari Libur Akademik */}
        {activeHoliday && (
          <div
            role="status"
            className="rounded-xl border border-[#F37021]/40 bg-[#F37021]/10 p-3.5 flex items-start gap-3 text-xs sm:text-sm text-[#B54708]"
          >
            <AlertTriangle className="w-5 h-5 text-[#F37021] shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="font-bold">
                Hari Libur Kalender Akademik: {activeHoliday.title}
              </p>
              <p className="text-xs mt-0.5 leading-relaxed">
                {activeHoliday.description || 'Tanggal ini ditandai bukan hari sekolah efektif. Sistem mencegah penandaan status Alpa pada hari libur.'}
              </p>
            </div>
          </div>
        )}

        {/* Mode Info untuk Manajemen / Keuangan (Update / Koreksi Only) */}
        {!currentRole.canEditAttendance && currentRole.canCorrectAttendance && (
          <div className="p-3.5 rounded-xl bg-[#29ABE2]/10 border border-[#29ABE2]/30 text-xs sm:text-sm text-[#0369A1] flex items-center gap-2.5">
            <Info className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>
              Peran <strong>{currentRole.label}</strong> dapat meninjau seluruh absensi dan melakukan{' '}
              <strong>koreksi pada catatan kehadiran yang sudah ada</strong> beserta alasan koreksi.
            </span>
          </div>
        )}

        {/* Progres Ringkasan Hari Ini */}
        <div className="bg-[#F8FAFC] rounded-xl p-4 border border-slate-200/80 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
            <span className="font-bold text-[#1E293B] flex items-center gap-1.5 tabular-nums">
              <ClipboardList className="w-4 h-4 text-[#0099A8]" aria-hidden="true" />
              <span>
                Progres Pencatatan: {progress.recorded} dari {progress.total} siswa ({progress.pct}%)
              </span>
            </span>
            <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold tabular-nums">
              <span className="px-2.5 py-0.5 rounded-md bg-[#76BC21]/15 text-[#3F6B0B] border border-[#76BC21]/30">
                Hadir: {progress.hadir}
              </span>
              <span className="px-2.5 py-0.5 rounded-md bg-[#F37021]/15 text-[#B54708] border border-[#F37021]/30">
                Telat: {progress.terlambat}
              </span>
              <span className="px-2.5 py-0.5 rounded-md bg-[#E31E24]/12 text-[#B91C1C] border border-[#E31E24]/30">
                Sakit: {progress.sakit}
              </span>
              <span className="px-2.5 py-0.5 rounded-md bg-[#29ABE2]/15 text-[#0369A1] border border-[#29ABE2]/30">
                Izin: {progress.izin}
              </span>
              <span className="px-2.5 py-0.5 rounded-md bg-rose-50 text-[#991B1B] border border-rose-200">
                Alpa: {progress.alpa}
              </span>
              <span className="px-2.5 py-0.5 rounded-md bg-[#0099A8]/12 text-[#006F7A] border border-[#0099A8]/30">
                Pulang Awal: {progress.pulang_awal}
              </span>
            </div>
          </div>

          <div
            className="w-full h-2.5 bg-slate-200 rounded-full overflow-hidden"
            role="progressbar"
            aria-valuenow={progress.pct}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Persentase siswa yang sudah diabsen hari ini"
          >
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                progress.pct === 100 ? 'bg-[#76BC21]' : 'bg-[#0099A8]'
              }`}
              style={{ width: `${progress.pct}%` }}
            />
          </div>
        </div>
      </section>

      {/* Filter Bar Kelas, Fase, Tanggal & Pencarian */}
      <ClassSearchFilterBar
        selectedPhase={selectedPhase}
        onPhaseChange={handlePhaseChange}
        selectedClass={selectedClass}
        onClassChange={handleClassChange}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        totalCount={scopedStudents.length}
        filteredCount={filteredStudents.length}
        extraControls={
          <div className="w-full sm:w-auto">
            <label
              htmlFor="attendance-date-input"
              className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1.5"
            >
              Tanggal Absensi
            </label>
            <input
              id="attendance-date-input"
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="w-full sm:w-44 min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white text-sm font-semibold text-[#1E293B] tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0099A8] cursor-pointer"
            />
          </div>
        }
      />

      {/* Daftar Siswa */}
      <section aria-label="Daftar presensi harian siswa" className="space-y-3">
        {masterLoading || dailyLoading ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-10 flex flex-col items-center gap-2 text-slate-500">
            <Loader2 className="w-6 h-6 animate-spin text-[#0099A8]" aria-hidden="true" />
            <p className="text-sm font-semibold">Memuat data siswa dan presensi...</p>
          </div>
        ) : filteredStudents.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-3">
            <p className="text-sm font-bold text-[#1E293B]">
              {activeClassObj && !searchQuery
                ? `Belum ada data siswa di ${activeClassObj.name}.`
                : 'Tidak ada siswa yang sesuai dengan filter saat ini.'}
            </p>
            <p className="text-xs text-slate-500">
              {activeClassObj && !searchQuery
                ? 'Silakan tambahkan siswa secara satuan atau impor daftar siswa kelas ini melalui CSV Master Siswa.'
                : 'Coba pilih "Semua Kelas" atau bersihkan kata kunci pencarian nama/NIS.'}
            </p>
            {activeClassObj && !searchQuery && currentRole.canAddStudent && (
              <div className="flex flex-wrap justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setAddStudentOpen(true)}
                  className="min-h-[42px] inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#006F7A] hover:bg-[#005B64] text-white text-xs font-bold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0099A8]"
                >
                  <UserPlus className="w-4 h-4" aria-hidden="true" />
                  <span>Tambah Siswa ke {activeClassObj.name}</span>
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100 max-h-[68vh] overflow-y-auto">
            {filteredStudents.map((student, idx) => {
              const rec = student.record;
              const draft = getStudentDraft(student);
              const activeStatus = draft.status || 'belum_diabsen';
              const editable = canModifyStudent(student);
              const isSaving = savingStudentId === student.id;
              const hasPendingChanges = Boolean(drafts[student.id]);
              const { startHHmm } = getClassHours(student);
              const isPastCheckInCutoff =
                isTodaySelected && hhmmToMinutes(nowWibHHmm) > hhmmToMinutes(startHHmm);
              const isExpanded = Boolean(expandedIds[student.id]);
              const parentContact = resolveStudentParentContact(student);

              return (
                <article
                  key={student.id}
                  className="px-3.5 py-2.5 sm:px-4 sm:py-3 transition hover:bg-[#F8FAFC]/80"
                >
                  <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-2.5">
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-bold text-[#1E293B] text-xs sm:text-sm truncate tabular-nums">
                          {idx + 1}. {student.full_name}
                        </span>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#29ABE2]/15 text-[#0369A1] border border-[#29ABE2]/30">
                          {student.classes?.name || '-'}
                        </span>
                        {student.gender && (
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                              student.gender === 'P'
                                ? 'bg-rose-50 text-[#9F1239] border-rose-200'
                                : 'bg-slate-100 text-[#1E293B] border-slate-200'
                            }`}
                          >
                            {student.gender === 'P' ? 'P' : 'L'}
                          </span>
                        )}
                        {!rec?.status && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-600 border border-slate-200">
                            Belum Diabsen
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-slate-500 tabular-nums">
                        <span className="font-mono">NIS: {student.nis}</span>
                        {rec?.check_in_time && (
                          <span className="inline-flex items-center gap-1 text-[#3F6B0B] font-semibold">
                            <Clock className="w-3 h-3" aria-hidden="true" />
                            Masuk: {formatTimeWIB(rec.check_in_time)}
                          </span>
                        )}
                        {rec?.check_out_time && (
                          <span className="inline-flex items-center gap-1 text-[#006F7A] font-semibold">
                            • Pulang: {formatTimeWIB(rec.check_out_time)}
                          </span>
                        )}
                        {rec?.status === 'terlambat' && rec?.late_minutes > 0 && (
                          <span className="text-[#B54708] font-bold">
                            • Telat {rec.late_minutes} mnt
                          </span>
                        )}
                        {(parentContact.hasPhone ||
                          rec?.status === 'alpa' ||
                          rec?.status === 'terlambat') && (
                          <span
                            className={`inline-flex items-center gap-1 font-semibold ${
                              parentContact.hasPhone ? 'text-[#006F7A]' : 'text-[#B54708]'
                            }`}
                          >
                            <Phone className="w-3 h-3" aria-hidden="true" />
                            {parentContact.hasPhone
                              ? `WA: ${parentContact.parentName} (${parentContact.phone})`
                              : 'No. WA orang tua belum terdaftar'}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* 6 Tombol Status Kehadiran + Toggle Detail */}
                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      <div
                        className="grid grid-cols-3 sm:grid-cols-6 gap-1 w-full sm:w-auto"
                        role="group"
                        aria-label={`Status kehadiran ${student.full_name}`}
                      >
                        {STATUS_OPTIONS.map((st) => {
                          const cfg = STATUS_STYLE[st];
                          const active = activeStatus === st;
                          const blockedByHoliday = st === 'alpa' && Boolean(activeHoliday);
                          const blockedByCutoff = st === 'hadir' && isPastCheckInCutoff;
                          return (
                            <button
                              key={st}
                              type="button"
                              disabled={!editable || isSaving || blockedByHoliday || blockedByCutoff}
                              aria-pressed={active}
                              title={
                                blockedByCutoff
                                  ? `Tombol Hadir dinonaktifkan karena melewati jam masuk (${startHHmm} WIB)`
                                  : blockedByHoliday
                                  ? 'Tidak dapat menandai Alpa pada hari libur kalender akademik'
                                  : cfg.label
                              }
                              onClick={() => handleSelectStatus(student, st)}
                              className={`min-h-[36px] py-1 px-2 sm:px-2.5 rounded-lg border font-bold text-[11px] flex items-center justify-center gap-1 transition active:scale-95 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0099A8] ${
                                active ? cfg.active : cfg.idle
                              }`}
                            >
                              <span className="font-extrabold leading-none">{cfg.code}</span>
                              <span className="leading-none">{cfg.shortLabel}</span>
                            </button>
                          );
                        })}
                      </div>

                      {activeStatus !== 'belum_diabsen' && (
                        <button
                          type="button"
                          aria-expanded={isExpanded}
                          onClick={() =>
                            setExpandedIds((prev) =>
                              prev[student.id] ? {} : { [student.id]: true }
                            )
                          }
                          className={`min-h-[36px] inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-bold transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0099A8] ${
                            isExpanded || hasPendingChanges
                              ? 'bg-[#0099A8]/12 border-[#0099A8]/40 text-[#006F7A]'
                              : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                          }`}
                        >
                          <span>{isExpanded ? 'Tutup' : 'Detail'}</span>
                          <ChevronDown
                            className={`w-3.5 h-3.5 transition-transform ${
                              isExpanded ? 'rotate-180' : ''
                            }`}
                            aria-hidden="true"
                          />
                        </button>
                      )}

                      {/* Tombol Kirim Notifikasi WA untuk Terlambat / Sakit / Izin / Alpa / Pulang Awal */}
                      {currentRole.canSendNotifications &&
                        rec?.id &&
                        Boolean(NOTIFICATION_TYPE_BY_STATUS[rec.status]) && (
                          <button
                            type="button"
                            disabled={sendingNotifId === student.id}
                            title={
                              parentContact.hasPhone
                                ? `Kirim WhatsApp ke ${parentContact.parentName} (${parentContact.phone})`
                                : 'Nomor WhatsApp belum terdeteksi pada data siswa lokal — klik untuk mengecek ke server'
                            }
                            onClick={() => handleTriggerAbsenceWa(student)}
                            className="min-h-[36px] inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#F37021]/35 bg-[#F37021]/10 hover:bg-[#F37021]/20 text-[#B54708] text-[11px] font-bold transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0099A8]"
                          >
                            {sendingNotifId === student.id ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                            ) : (
                              <Send className="w-3.5 h-3.5" aria-hidden="true" />
                            )}
                            <span>Kirim WA</span>
                          </button>
                        )}
                    </div>
                  </div>

                  {/* Detail Kontekstual (Tertutup otomatis setelah selesai input, dapat dibuka via Detail) */}
                  {activeStatus !== 'belum_diabsen' && isExpanded && (
                    <div className="mt-2.5 pt-2.5 border-t border-slate-100 space-y-2">
                      <div className="flex flex-col lg:flex-row lg:items-end gap-3">
                        <div className="flex-1 min-w-0 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5 items-end">
                          {/* Jam Masuk & Pulang */}
                          <div className="lg:col-span-2">
                            <label
                              htmlFor={`checkin-${student.id}`}
                              className="block text-[11px] font-bold text-slate-600 mb-1"
                            >
                              Jam Masuk (WIB)
                            </label>
                            <input
                              id={`checkin-${student.id}`}
                              type="time"
                              disabled={!editable}
                              value={draft.checkInHHmm}
                              onChange={(e) => {
                                const nextCheckIn = e.target.value;
                                updateDraft(student, {
                                  checkInHHmm: nextCheckIn,
                                  ...(activeStatus === 'terlambat'
                                    ? { lateMinutes: calcLateMinutes(startHHmm, nextCheckIn) }
                                    : {})
                                });
                              }}
                              className="w-full min-h-[38px] px-2.5 py-1.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-xs font-semibold text-[#1E293B] tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0099A8]"
                            />
                          </div>

                          <div className="lg:col-span-2">
                            <label
                              htmlFor={`checkout-${student.id}`}
                              className="block text-[11px] font-bold text-slate-600 mb-1"
                            >
                              Jam Pulang (WIB)
                            </label>
                            <input
                              id={`checkout-${student.id}`}
                              type="time"
                              disabled={!editable}
                              value={draft.checkOutHHmm}
                              onChange={(e) => updateDraft(student, { checkOutHHmm: e.target.value })}
                              className="w-full min-h-[38px] px-2.5 py-1.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-xs font-semibold text-[#1E293B] tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0099A8]"
                            />
                          </div>

                          {activeStatus === 'terlambat' && (
                            <div className="lg:col-span-2">
                              <label
                                htmlFor={`late-${student.id}`}
                                className="block text-[11px] font-bold text-[#B54708] mb-1"
                              >
                                Menit Terlambat
                              </label>
                              <input
                                id={`late-${student.id}`}
                                type="number"
                                min={0}
                                max={240}
                                disabled={!editable}
                                value={draft.lateMinutes}
                                onChange={(e) => {
                                  const nextLate = Math.max(0, parseInt(e.target.value, 10) || 0);
                                  updateDraft(student, {
                                    lateMinutes: nextLate,
                                    checkInHHmm: addMinutesToHHmm(startHHmm, nextLate)
                                  });
                                }}
                                className="w-full min-h-[38px] px-2.5 py-1.5 rounded-xl border border-[#F37021]/35 bg-[#F37021]/5 text-xs font-bold text-[#1E293B] tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0099A8]"
                              />
                            </div>
                          )}

                          {activeStatus === 'sakit' && (
                            <div className="lg:col-span-3">
                              <label
                                htmlFor={`health-${student.id}`}
                                className="block text-[11px] font-bold text-[#B91C1C] mb-1"
                              >
                                <span className="inline-flex items-center gap-1">
                                  <Stethoscope className="w-3.5 h-3.5" aria-hidden="true" />
                                  Catatan Kesehatan (UKS)
                                </span>
                              </label>
                              <input
                                id={`health-${student.id}`}
                                type="text"
                                disabled={!editable}
                                value={draft.healthNotes}
                                onChange={(e) => updateDraft(student, { healthNotes: e.target.value })}
                                placeholder="Keluhan / gejala untuk tim UKS..."
                                className="w-full min-h-[38px] px-3 py-1.5 rounded-xl border border-[#E31E24]/30 bg-[#E31E24]/5 text-xs text-[#1E293B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0099A8]"
                              />
                            </div>
                          )}

                          <div
                            className={
                              activeStatus === 'terlambat'
                                ? rec?.id
                                  ? 'lg:col-span-3'
                                  : 'lg:col-span-6'
                                : activeStatus === 'sakit'
                                ? rec?.id
                                  ? 'lg:col-span-2'
                                  : 'lg:col-span-5'
                                : rec?.id
                                ? 'lg:col-span-5'
                                : 'lg:col-span-8'
                            }
                          >
                            <label
                              htmlFor={`notes-${student.id}`}
                              className="block text-[11px] font-bold text-slate-600 mb-1"
                            >
                              <span className="inline-flex items-center gap-1">
                                <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                                Keterangan Kehadiran
                              </span>
                            </label>
                            <input
                              id={`notes-${student.id}`}
                              type="text"
                              disabled={!editable}
                              value={draft.notes}
                              onChange={(e) => updateDraft(student, { notes: e.target.value })}
                              placeholder="Catatan izin / keterangan..."
                              className="w-full min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white text-xs text-[#1E293B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0099A8]"
                            />
                          </div>

                          {rec?.id && (
                            <div className="lg:col-span-3">
                              <label
                                htmlFor={`reason-${student.id}`}
                                className="block text-[11px] font-bold text-[#006F7A] mb-1 truncate"
                                title="Alasan Koreksi (Opsional • Audit Log)"
                              >
                                Alasan Koreksi (Opsional)
                              </label>
                              <input
                                id={`reason-${student.id}`}
                                type="text"
                                disabled={!editable}
                                value={draft.correctionReason}
                                onChange={(e) =>
                                  updateDraft(student, { correctionReason: e.target.value })
                                }
                                placeholder="Catat alasan jika mengubah status..."
                                className="w-full min-h-[38px] px-3 py-1.5 rounded-xl border border-[#0099A8]/30 bg-[#0099A8]/5 text-xs text-[#1E293B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0099A8]"
                              />
                            </div>
                          )}
                        </div>

                        {editable && (
                          <div className="shrink-0 flex justify-end">
                            <button
                              type="button"
                              disabled={isSaving}
                              onClick={() => handleSaveDetails(student)}
                              className={`w-full lg:w-auto min-h-[38px] inline-flex items-center justify-center gap-1.5 px-4 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0099A8] ${
                                hasPendingChanges
                                  ? 'bg-[#006F7A] hover:bg-[#005B64] text-white'
                                  : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                              }`}
                            >
                              {isSaving ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                              ) : (
                                <Save className="w-3.5 h-3.5" aria-hidden="true" />
                              )}
                              <span>Simpan</span>
                            </button>
                          </div>
                        )}
                      </div>

                      {rec?.correction_reason && (
                        <p className="text-[11px] text-slate-500 flex items-center gap-1.5">
                          <Timer className="w-3.5 h-3.5 text-[#0099A8] shrink-0" aria-hidden="true" />
                          <span>
                            Koreksi terakhir: <strong className="text-slate-700">{rec.correction_reason}</strong>
                          </span>
                        </p>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      <AddStudentModal
        isOpen={addStudentOpen}
        onClose={() => setAddStudentOpen(false)}
        defaultClassId={selectedClass}
      />
    </div>
  );
}
