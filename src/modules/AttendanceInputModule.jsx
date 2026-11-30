import React, { useState, useMemo, useEffect } from 'react';
import {
  ClipboardList,
  CheckCheck,
  Download,
  Timer,
  Stethoscope,
  Info,
  CalendarDays,
  QrCode,
  Clock,
  FileText,
  AlertTriangle,
  Send,
  X,
  CheckCircle2,
  Loader2,
  Save
} from 'lucide-react';
import { useSchool } from '../context/SchoolContext';
import ClassSearchFilterBar from '../components/ClassSearchFilterBar';
import {
  STATUS_OPTIONS,
  STATUS_STYLE,
  INPUT_METHOD_LABELS,
  formatPhaseLabel,
  getStatusMeta
} from '../constants/schoolConfig';
import {
  formatDateIndo,
  formatTimeWIB,
  getInitials,
  combineDateAndWibTime,
  extractWibTimeInput
} from '../utils/formatters';

/**
 * Halaman Input Kehadiran Harian SD Binekas terhubung ke Supabase `public.attendances`.
 * Mendukung pencatatan 6 status (hadir, terlambat, sakit, izin, alpa, pulang_awal),
 * proteksi hari libur kalender akademik, input jam masuk/pulang, alasan koreksi audit log,
 * scan QR Code via RPC `scan_qr_attendance`, dan notifikasi ketidakhadiran orang tua.
 */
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
    handleScanQr,
    handleSendParentNotification,
    setActiveModule
  } = useSchool();

  const [selectedPhase, setSelectedPhase] = useState('semua');
  const [selectedClass, setSelectedClass] = useState('semua');
  const [searchQuery, setSearchQuery] = useState('');
  const [savingStudentId, setSavingStudentId] = useState(null);

  // Draft editor lokal per siswa agar catatan/jam/alasan koreksi bisa diedit nyaman sebelum disimpan
  const [drafts, setDrafts] = useState({});

  // Modal Scan QR Code
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [qrTokenInput, setQrTokenInput] = useState('');
  const [qrMode, setQrMode] = useState('auto');
  const [qrLoading, setQrLoading] = useState(false);
  const [qrResult, setQrResult] = useState(null);

  const [sendingNotifId, setSendingNotifId] = useState(null);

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

  const filteredStudents = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return students
      .filter((s) => {
        const clsPhase = s.classes?.phase || '';
        const matchPhase = selectedPhase === 'semua' || clsPhase === selectedPhase;
        const matchClass = selectedClass === 'semua' || s.class_id === selectedClass;
        const matchQ =
          !q ||
          s.full_name.toLowerCase().includes(q) ||
          (s.nis && s.nis.toLowerCase().includes(q)) ||
          (s.nisn && s.nisn.includes(q)) ||
          (s.classes?.name && s.classes.name.toLowerCase().includes(q));
        return matchPhase && matchClass && matchQ;
      })
      .map((s) => ({
        ...s,
        record: dailyRecordsByStudentId[s.id] || null
      }));
  }, [students, selectedPhase, selectedClass, searchQuery, dailyRecordsByStudentId]);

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

  const handleSelectStatus = async (student, nextStatus) => {
    if (!canModifyStudent(student)) return;
    if (nextStatus === 'alpa' && activeHoliday) return;

    const currentDraft = getStudentDraft(student);
    const existing = student.record;
    const nowHHmm = extractWibTimeInput(new Date().toISOString());

    const nextCheckInHHmm =
      nextStatus === 'hadir' || nextStatus === 'terlambat' || nextStatus === 'pulang_awal'
        ? currentDraft.checkInHHmm || nowHHmm
        : '';
    const nextCheckOutHHmm =
      nextStatus === 'pulang_awal' ? currentDraft.checkOutHHmm || nowHHmm : currentDraft.checkOutHHmm;
    const nextLate =
      nextStatus === 'terlambat' ? Math.max(5, parseInt(currentDraft.lateMinutes, 10) || 10) : 0;

    updateDraft(student, {
      status: nextStatus,
      lateMinutes: nextLate,
      checkInHHmm: nextCheckInHHmm,
      checkOutHHmm: nextCheckOutHHmm
    });

    setSavingStudentId(student.id);
    const res = await handleSaveAttendance({
      student,
      status: nextStatus,
      lateMinutes: nextLate,
      checkInTime: nextCheckInHHmm ? combineDateAndWibTime(selectedDate, nextCheckInHHmm) : null,
      checkOutTime: nextCheckOutHHmm ? combineDateAndWibTime(selectedDate, nextCheckOutHHmm) : null,
      notes: currentDraft.notes,
      healthNotes: nextStatus === 'sakit' ? currentDraft.healthNotes : '',
      correctionReason:
        currentDraft.correctionReason ||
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
    }
  };

  const handleSubmitQr = async (e) => {
    e.preventDefault();
    if (!qrTokenInput.trim() || qrLoading) return;
    setQrLoading(true);
    const res = await handleScanQr(qrTokenInput.trim(), qrMode);
    setQrLoading(false);
    if (res.ok) {
      setQrResult(res.result);
      setQrTokenInput('');
    }
  };

  const handleTriggerAbsenceWa = async (student) => {
    const rec = student.record;
    if (!rec?.id) return;
    setSendingNotifId(student.id);
    await handleSendParentNotification({
      student_id: student.id,
      attendance_id: rec.id,
      notification_type: rec.status === 'terlambat' ? 'late_alert' : 'absence_alert',
      channel: 'whatsapp',
      title: `Pemberitahuan Kehadiran — ${student.full_name}`,
      message_body: `Yth. Orang Tua/Wali ${student.full_name} (${student.classes?.name || 'SD Binekas'}), pada ${formatDateIndo(selectedDate)} ananda tercatat dengan status ${getStatusMeta(rec.status).label}.${rec.notes ? ` Catatan: ${rec.notes}` : ''}`,
      metadata: { attendance_date: selectedDate, status: rec.status }
    });
    setSendingNotifId(null);
  };

  const activeClassObj = classes.find((c) => c.id === selectedClass);
  const activeClassInfo = activeClassObj
    ? `${activeClassObj.name} (${formatPhaseLabel(activeClassObj.phase)})`
    : selectedPhase !== 'semua'
    ? formatPhaseLabel(selectedPhase)
    : `Seluruh Kelas Terjangkau (${classes.length} kelas)`;

  return (
    <div className="space-y-5">
      {/* Header & Progres Harian */}
      <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-[#0099A8]/12 text-[#007E8B] border border-[#0099A8]/25">
                <CalendarDays className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Presensi Harian</span>
              </span>
              <span className="text-xs sm:text-sm font-medium text-slate-600">{activeClassInfo}</span>
            </div>
            <h1 className="font-display text-xl sm:text-2xl font-extrabold text-[#1E293B]">
              Input Kehadiran Harian Siswa
            </h1>
            <p className="text-xs sm:text-sm text-slate-500">
              {formatDateIndo(selectedDate)}
              {activeClassObj && (
                <span className="ml-2 text-[#006F7A] font-semibold tabular-nums">
                  • Jam Masuk: {activeClassObj.school_start_time?.slice(0, 5)} WIB
                </span>
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {currentRole.canScanQr && (
              <button
                type="button"
                onClick={() => {
                  setQrResult(null);
                  setQrModalOpen(true);
                }}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0099A8] hover:bg-[#007E8B] text-white font-bold text-xs sm:text-sm transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0099A8]"
              >
                <QrCode className="w-4 h-4" aria-hidden="true" />
                <span>Scan QR Siswa</span>
              </button>
            )}

            {currentRole.canEditAttendance && (
              <button
                type="button"
                disabled={filteredStudents.length === 0 || Boolean(activeHoliday)}
                onClick={() => handleMarkClassPresent(filteredStudents)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#76BC21] hover:bg-[#65A31B] disabled:bg-slate-200 disabled:text-slate-400 text-white font-bold text-xs sm:text-sm transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0099A8]"
              >
                <CheckCheck className="w-4 h-4" aria-hidden="true" />
                <span>Tandai Semua Hadir</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setActiveModule('export_csv')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white hover:bg-slate-50 text-slate-700 font-bold text-xs sm:text-sm border border-slate-200 transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0099A8]"
            >
              <Download className="w-4 h-4 text-[#0099A8]" aria-hidden="true" />
              <span>Export CSV</span>
            </button>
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
        totalCount={students.length}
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
            <p className="text-sm font-semibold">Memuat data siswa dan presensi dari Supabase...</p>
          </div>
        ) : filteredStudents.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-2">
            <p className="text-sm font-bold text-[#1E293B]">
              Tidak ada siswa yang sesuai dengan filter saat ini.
            </p>
            <p className="text-xs text-slate-500">
              Coba pilih &ldquo;Semua Kelas&rdquo; atau bersihkan kata kunci pencarian nama/NIS.
            </p>
          </div>
        ) : (
          filteredStudents.map((student, idx) => {
            const rec = student.record;
            const draft = getStudentDraft(student);
            const activeStatus = draft.status || 'belum_diabsen';
            const stStyle = getStatusMeta(activeStatus);
            const editable = canModifyStudent(student);
            const isSaving = savingStudentId === student.id;
            const hasPendingChanges = Boolean(drafts[student.id]);

            return (
              <article
                key={student.id}
                className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 transition hover:border-[#0099A8]/45 space-y-3.5"
              >
                <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-11 h-11 rounded-full bg-[#0099A8]/10 text-[#007E8B] border border-[#0099A8]/20 font-extrabold text-xs flex items-center justify-center shrink-0">
                      {getInitials(student.full_name)}
                    </div>
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-[#1E293B] text-sm sm:text-base truncate tabular-nums">
                          {idx + 1}. {student.full_name}
                        </span>
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#29ABE2]/15 text-[#0369A1] border border-[#29ABE2]/30">
                          {student.classes?.name || '-'}
                        </span>
                        {rec?.input_method && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-600 border border-slate-200">
                            {rec.input_method === 'qr_code' && (
                              <QrCode className="w-3 h-3 text-[#0099A8]" aria-hidden="true" />
                            )}
                            {INPUT_METHOD_LABELS[rec.input_method] || rec.input_method}
                          </span>
                        )}
                        {!rec?.status && (
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-600 border border-slate-200">
                            Belum Diabsen
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-slate-500 tabular-nums">
                        <span className="font-mono">NIS: {student.nis}</span>
                        {student.qr_token && (
                          <span className="font-mono text-[11px] text-slate-400">
                            QR: {student.qr_token}
                          </span>
                        )}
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
                      </div>
                    </div>
                  </div>

                  {/* 6 Tombol Status Kehadiran */}
                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <div
                      className="grid grid-cols-3 sm:grid-cols-6 gap-1.5 w-full sm:w-auto"
                      role="group"
                      aria-label={`Status kehadiran ${student.full_name}`}
                    >
                      {STATUS_OPTIONS.map((st) => {
                        const cfg = STATUS_STYLE[st];
                        const active = activeStatus === st;
                        const blockedByHoliday = st === 'alpa' && Boolean(activeHoliday);
                        return (
                          <button
                            key={st}
                            type="button"
                            disabled={!editable || isSaving || blockedByHoliday}
                            aria-pressed={active}
                            title={
                              blockedByHoliday
                                ? 'Tidak dapat menandai Alpa pada hari libur kalender akademik'
                                : cfg.label
                            }
                            onClick={() => handleSelectStatus(student, st)}
                            className={`min-h-[42px] py-1.5 px-2 sm:px-3 rounded-xl border font-bold text-xs flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1 transition active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0099A8] ${
                              active ? cfg.active : cfg.idle
                            }`}
                          >
                            <span className="text-xs font-extrabold leading-none">{cfg.code}</span>
                            <span className="text-[10px] sm:text-xs leading-none">
                              {cfg.shortLabel}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Tombol Kirim Notifikasi WA untuk Alpa / Terlambat */}
                    {currentRole.canSendNotifications &&
                      rec?.id &&
                      (rec.status === 'alpa' || rec.status === 'terlambat') && (
                        <button
                          type="button"
                          disabled={sendingNotifId === student.id}
                          onClick={() => handleTriggerAbsenceWa(student)}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#F37021]/35 bg-[#F37021]/10 hover:bg-[#F37021]/20 text-[#B54708] text-xs font-bold transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0099A8]"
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

                {/* Detail Kontekstual saat status terpilih */}
                {activeStatus !== 'belum_diabsen' && (
                  <div className="pt-3 border-t border-slate-100 grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
                    {/* Jam Masuk & Pulang */}
                    <div className="md:col-span-2">
                      <label
                        htmlFor={`checkin-${student.id}`}
                        className="block text-[11px] font-bold text-slate-500 mb-1"
                      >
                        Jam Masuk (WIB)
                      </label>
                      <input
                        id={`checkin-${student.id}`}
                        type="time"
                        disabled={!editable}
                        value={draft.checkInHHmm}
                        onChange={(e) => updateDraft(student, { checkInHHmm: e.target.value })}
                        className="w-full px-2.5 py-2 rounded-xl border border-slate-200 bg-[#F8FAFC] text-xs font-semibold text-[#1E293B] tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0099A8]"
                      />
                    </div>

                    <div className="md:col-span-2">
                      <label
                        htmlFor={`checkout-${student.id}`}
                        className="block text-[11px] font-bold text-slate-500 mb-1"
                      >
                        Jam Pulang (WIB)
                      </label>
                      <input
                        id={`checkout-${student.id}`}
                        type="time"
                        disabled={!editable}
                        value={draft.checkOutHHmm}
                        onChange={(e) => updateDraft(student, { checkOutHHmm: e.target.value })}
                        className="w-full px-2.5 py-2 rounded-xl border border-slate-200 bg-[#F8FAFC] text-xs font-semibold text-[#1E293B] tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0099A8]"
                      />
                    </div>

                    {activeStatus === 'terlambat' && (
                      <div className="md:col-span-2">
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
                          onChange={(e) =>
                            updateDraft(student, {
                              lateMinutes: Math.max(0, parseInt(e.target.value, 10) || 0)
                            })
                          }
                          className="w-full px-2.5 py-2 rounded-xl border border-[#F37021]/35 bg-[#F37021]/5 text-xs font-bold text-[#1E293B] tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0099A8]"
                        />
                      </div>
                    )}

                    {activeStatus === 'sakit' && (
                      <div className="md:col-span-4">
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
                          className="w-full px-3 py-2 rounded-xl border border-[#E31E24]/30 bg-[#E31E24]/5 text-xs text-[#1E293B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0099A8]"
                        />
                      </div>
                    )}

                    <div
                      className={
                        activeStatus === 'terlambat'
                          ? 'md:col-span-3'
                          : activeStatus === 'sakit'
                          ? 'md:col-span-2'
                          : 'md:col-span-4'
                      }
                    >
                      <label
                        htmlFor={`notes-${student.id}`}
                        className="block text-[11px] font-bold text-slate-500 mb-1"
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
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white text-xs text-[#1E293B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0099A8]"
                      />
                    </div>

                    {/* Alasan Koreksi (untuk Audit Log saat mengubah record existing) */}
                    {rec?.id && (
                      <div className="md:col-span-2">
                        <label
                          htmlFor={`reason-${student.id}`}
                          className="block text-[11px] font-bold text-[#006F7A] mb-1"
                        >
                          Alasan Koreksi (Audit Log)
                        </label>
                        <input
                          id={`reason-${student.id}`}
                          type="text"
                          disabled={!editable}
                          value={draft.correctionReason}
                          onChange={(e) =>
                            updateDraft(student, { correctionReason: e.target.value })
                          }
                          placeholder="Misal: Surat izin diterima..."
                          className="w-full px-3 py-2 rounded-xl border border-[#0099A8]/30 bg-[#0099A8]/5 text-xs text-[#1E293B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0099A8]"
                        />
                      </div>
                    )}

                    {editable && (
                      <div className="md:col-span-1 flex justify-end">
                        <button
                          type="button"
                          disabled={isSaving}
                          onClick={() => handleSaveDetails(student)}
                          className={`w-full md:w-auto inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0099A8] ${
                            hasPendingChanges
                              ? 'bg-[#0099A8] hover:bg-[#007E8B] text-white'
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
                )}

                {rec?.correction_reason && (
                  <p className="text-[11px] text-slate-500 flex items-center gap-1.5">
                    <Timer className="w-3.5 h-3.5 text-[#0099A8] shrink-0" aria-hidden="true" />
                    <span>
                      Koreksi terakhir: <strong className="text-slate-700">{rec.correction_reason}</strong>
                    </span>
                  </p>
                )}
              </article>
            );
          })
        )}
      </section>

      {/* Modal Scan QR Code Siswa */}
      {qrModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-[1px] flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setQrModalOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="qr-scan-title"
            className="bg-white rounded-2xl border border-slate-200 shadow-xl max-w-lg w-full overflow-hidden"
          >
            <div className="px-5 py-4 bg-[#0099A8] text-white flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <QrCode className="w-5 h-5" aria-hidden="true" />
                <div>
                  <h2 id="qr-scan-title" className="font-display font-extrabold text-base sm:text-lg">
                    Scan QR Code Kehadiran Siswa
                  </h2>
                  <p className="text-xs text-white/85">
                    Otomatis mencatat jam masuk WIB / pulang &amp; menghitung keterlambatan
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Tutup jendela scan QR"
                onClick={() => setQrModalOpen(false)}
                className="p-2 rounded-xl bg-white/15 hover:bg-white/25 cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSubmitQr} className="p-5 space-y-4">
              <div>
                <label
                  htmlFor="qr-mode-select"
                  className="block text-xs font-bold text-slate-700 mb-1.5"
                >
                  Mode Pemindaian
                </label>
                <select
                  id="qr-mode-select"
                  value={qrMode}
                  onChange={(e) => setQrMode(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-xs sm:text-sm font-semibold text-slate-800 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0099A8]"
                >
                  <option value="auto">Otomatis (Scan Masuk / Scan Pulang)</option>
                  <option value="check_in">Khusus Scan Masuk (Check-in)</option>
                  <option value="check_out">Khusus Scan Pulang (Check-out)</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="qr-token-input"
                  className="block text-xs font-bold text-slate-700 mb-1.5"
                >
                  Kode Token QR Kartu Siswa
                </label>
                <input
                  id="qr-token-input"
                  type="text"
                  autoFocus
                  value={qrTokenInput}
                  onChange={(e) => setQrTokenInput(e.target.value)}
                  placeholder="Arahkan scanner atau ketik misal BNK-QR-5BIN-005"
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white text-sm font-mono font-bold text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0099A8]"
                />
              </div>

              {/* Chip QR Siswa Aktif untuk Uji Cepat */}
              {students.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-[11px] font-bold text-slate-500">
                    Token QR Siswa di Kelas Anda (klik untuk uji cepat):
                  </p>
                  <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
                    {students.slice(0, 8).map((st) => (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => setQrTokenInput(st.qr_token)}
                        className="px-2.5 py-1 rounded-lg border border-slate-200 bg-[#F8FAFC] hover:border-[#0099A8] text-[11px] font-mono font-semibold text-slate-700 cursor-pointer"
                      >
                        {st.qr_token} ({st.full_name.split(' ')[0]})
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {qrResult && (
                <div className="rounded-xl border border-[#76BC21]/35 bg-[#76BC21]/10 p-3.5 flex items-start gap-2.5 text-xs text-[#3F6B0B]">
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <div className="space-y-1">
                    <p className="font-bold">{qrResult.message}</p>
                    {qrResult.student && (
                      <p className="text-[#1E293B]">
                        {qrResult.student.full_name} • {qrResult.student.class_name} • Status:{' '}
                        <strong>{getStatusMeta(qrResult.attendance?.status).label}</strong>
                      </p>
                    )}
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setQrModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Tutup
                </button>
                <button
                  type="submit"
                  disabled={!qrTokenInput.trim() || qrLoading}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0099A8] hover:bg-[#007E8B] disabled:bg-slate-300 text-white text-xs font-bold transition cursor-pointer"
                >
                  {qrLoading ? (
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <QrCode className="w-4 h-4" aria-hidden="true" />
                  )}
                  <span>Proses Scan QR</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
