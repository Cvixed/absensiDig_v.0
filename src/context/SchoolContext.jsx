import React, { createContext, useContext, useState, useMemo, useEffect, useCallback } from 'react';
import { useAuth } from './AuthContext';
import { getTodayJakartaIso } from '../utils/formatters';
import {
  fetchActiveAcademicYear,
  fetchClasses,
  fetchStudents,
  fetchAcademicCalendar,
  findHolidayForDate,
  importMasterStudents
} from '../services/masterDataService';
import {
  fetchDailyAttendance,
  saveSingleAttendance,
  bulkUpsertAttendance,
  scanQrAttendance
} from '../services/attendanceService';
import { updateUksFollowUp } from '../services/reportService';
import { sendParentNotification } from '../services/notificationService';
import { translateSupabaseError } from '../services/errorTranslator';

const SchoolContext = createContext(null);

export function SchoolProvider({ children }) {
  const {
    profile,
    roleConfig,
    assignedClasses,
    linkedChildren,
    signOut
  } = useAuth();

  const [activeModule, setActiveModule] = useState('absensi_harian');
  const [selectedDate, setSelectedDate] = useState(() => getTodayJakartaIso());

  // Master data dinamis dari Supabase
  const [activeAcademicYear, setActiveAcademicYear] = useState(null);
  const [classes, setClasses] = useState([]);
  const [students, setStudents] = useState([]);
  const [calendarEvents, setCalendarEvents] = useState([]);
  const [masterLoading, setMasterLoading] = useState(false);

  // Absensi harian untuk `selectedDate`
  const [dailyRows, setDailyRows] = useState([]);
  const [dailyLoading, setDailyLoading] = useState(false);

  // Versi data untuk memicu refresh laporan/audit/UKS setelah mutasi
  const [dataVersion, setDataVersion] = useState(0);
  const [toasts, setToasts] = useState([]);

  const addToast = useCallback((type, title, message = '') => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev.slice(-2), { id, type, title, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const bumpDataVersion = useCallback(() => {
    setDataVersion((v) => v + 1);
  }, []);

  // Arahkan modul awal sesuai peran saat profil berhasil dimuat
  useEffect(() => {
    if (!profile?.role) return;
    setActiveModule(roleConfig.defaultModule || 'absensi_harian');
  }, [profile?.id, profile?.role, roleConfig.defaultModule]);

  // Memuat master data (Tahun Ajaran, Kelas, Siswa, Kalender)
  const refreshMasterData = useCallback(async () => {
    if (!profile?.id) {
      setActiveAcademicYear(null);
      setClasses([]);
      setStudents([]);
      setCalendarEvents([]);
      return;
    }

    setMasterLoading(true);
    try {
      const ay = await fetchActiveAcademicYear();
      setActiveAcademicYear(ay);

      const includeParents = profile.role !== 'uks';
      const [clsList, studentList, calList] = await Promise.all([
        fetchClasses(ay?.id || null),
        fetchStudents({ includeParents }),
        fetchAcademicCalendar(ay?.id || null)
      ]);

      setClasses(clsList);
      setStudents(studentList);
      setCalendarEvents(calList);
    } catch (err) {
      addToast('error', 'Gagal Memuat Master Data', translateSupabaseError(err));
    } finally {
      setMasterLoading(false);
    }
  }, [profile?.id, profile?.role, addToast]);

  useEffect(() => {
    refreshMasterData();
  }, [refreshMasterData]);

  // Memuat absensi harian pada `selectedDate` (kecuali UKS yang fokus ke v_student_health_summary)
  const refreshDailyAttendance = useCallback(async () => {
    if (!profile?.id || profile.role === 'uks') {
      setDailyRows([]);
      return;
    }
    setDailyLoading(true);
    try {
      const rows = await fetchDailyAttendance({ date: selectedDate });
      setDailyRows(rows);
    } catch (err) {
      addToast('error', 'Gagal Memuat Presensi Harian', translateSupabaseError(err));
    } finally {
      setDailyLoading(false);
    }
  }, [profile?.id, profile?.role, selectedDate, addToast]);

  useEffect(() => {
    refreshDailyAttendance();
  }, [refreshDailyAttendance]);

  const dailyRecordsByStudentId = useMemo(() => {
    const map = {};
    dailyRows.forEach((row) => {
      map[row.student_id] = row;
    });
    return map;
  }, [dailyRows]);

  const activeHoliday = useMemo(
    () => findHolidayForDate(calendarEvents, selectedDate),
    [calendarEvents, selectedDate]
  );

  // Aksi: simpan / koreksi 1 siswa
  const handleSaveAttendance = useCallback(
    async ({
      student,
      status,
      lateMinutes = 0,
      checkInTime,
      checkOutTime,
      notes = '',
      healthNotes = '',
      correctionReason = ''
    }) => {
      try {
        const existing = dailyRecordsByStudentId[student.id];
        const updateOnly = Boolean(existing?.id) || !roleConfig.canEditAttendance;

        const saved = await saveSingleAttendance({
          attendanceId: existing?.id || null,
          studentId: student.id,
          classId: student.class_id,
          academicYearId: activeAcademicYear?.id || student.classes?.academic_year_id,
          attendanceDate: selectedDate,
          status,
          checkInTime,
          checkOutTime,
          lateMinutes,
          inputMethod: existing?.input_method || 'manual',
          notes,
          healthNotes,
          correctionReason:
            correctionReason ||
            (existing?.id ? `Koreksi status/catatan oleh ${profile?.full_name || roleConfig.label}` : null),
          updateOnly
        });

        setDailyRows((prev) => {
          const idx = prev.findIndex((r) => r.student_id === student.id);
          const merged = {
            ...saved,
            students: existing?.students || {
              id: student.id,
              nis: student.nis,
              nisn: student.nisn,
              full_name: student.full_name,
              qr_token: student.qr_token,
              class_id: student.class_id
            },
            classes: existing?.classes || student.classes
          };
          if (idx === -1) return [merged, ...prev];
          const copy = [...prev];
          copy[idx] = merged;
          return copy;
        });

        bumpDataVersion();
        return { ok: true, data: saved };
      } catch (err) {
        const message = translateSupabaseError(err, 'Gagal menyimpan status kehadiran.');
        addToast('error', 'Penyimpanan Ditolak', message);
        return { ok: false, error: message };
      }
    },
    [
      dailyRecordsByStudentId,
      roleConfig.canEditAttendance,
      roleConfig.label,
      activeAcademicYear?.id,
      selectedDate,
      profile?.full_name,
      bumpDataVersion,
      addToast
    ]
  );

  // Aksi: tandai semua siswa di daftar aktif Hadir (Bulk Upsert)
  const handleMarkClassPresent = useCallback(
    async (targetStudents) => {
      if (!Array.isArray(targetStudents) || targetStudents.length === 0) return;
      try {
        const nowIso = new Date().toISOString();
        const records = targetStudents.map((s) => {
          const existing = dailyRecordsByStudentId[s.id];
          return {
            studentId: s.id,
            classId: s.class_id,
            academicYearId: activeAcademicYear?.id || s.classes?.academic_year_id,
            attendanceDate: selectedDate,
            status: 'hadir',
            checkInTime: existing?.check_in_time || nowIso,
            checkOutTime: existing?.check_out_time || null,
            lateMinutes: 0,
            inputMethod: existing?.input_method || 'manual',
            notes: existing?.notes || null,
            healthNotes: null,
            correctionReason: existing?.id ? 'Penandaan Hadir Massal Kelas' : null
          };
        });

        await bulkUpsertAttendance(records);
        await refreshDailyAttendance();
        bumpDataVersion();
        addToast(
          'success',
          'Semua Siswa Ditandai Hadir',
          `${targetStudents.length} siswa pada daftar aktif diperbarui di Supabase.`
        );
      } catch (err) {
        addToast('error', 'Gagal Tandai Hadir Massal', translateSupabaseError(err));
      }
    },
    [
      dailyRecordsByStudentId,
      activeAcademicYear?.id,
      selectedDate,
      refreshDailyAttendance,
      bumpDataVersion,
      addToast
    ]
  );

  // Aksi: scan QR Code via RPC `scan_qr_attendance`
  const handleScanQr = useCallback(
    async (qrToken, mode = 'auto') => {
      try {
        const result = await scanQrAttendance(qrToken, mode);
        await refreshDailyAttendance();
        bumpDataVersion();
        addToast('success', 'Scan QR Berhasil', result?.message || 'Absensi QR berhasil dicatat.');
        return { ok: true, result };
      } catch (err) {
        const msg = translateSupabaseError(err, 'Gagal memindai QR siswa.');
        addToast('error', 'Scan QR Ditolak', msg);
        return { ok: false, error: msg };
      }
    },
    [refreshDailyAttendance, bumpDataVersion, addToast]
  );

  // Aksi: Impor CSV absensi harian
  const handleCommitCsvAttendanceImport = useCallback(
    async (dateIso, validRows) => {
      try {
        const records = validRows.map((r) => ({
          studentId: r.student.id,
          classId: r.student.class_id,
          academicYearId: activeAcademicYear?.id || r.student.classes?.academic_year_id,
          attendanceDate: dateIso,
          status: r.status,
          lateMinutes: r.lateMinutes || 0,
          inputMethod: 'manual',
          notes: r.note || null,
          healthNotes: r.healthNote || null,
          correctionReason: 'Impor presensi harian melalui file CSV'
        }));

        await bulkUpsertAttendance(records);
        if (dateIso === selectedDate) {
          await refreshDailyAttendance();
        }
        bumpDataVersion();
        addToast(
          'success',
          'Impor Absensi CSV Berhasil',
          `${records.length} catatan kehadiran tersimpan ke Supabase dan memperbarui seluruh laporan.`
        );
        return true;
      } catch (err) {
        addToast('error', 'Impor Absensi Gagal', translateSupabaseError(err));
        return false;
      }
    },
    [activeAcademicYear?.id, selectedDate, refreshDailyAttendance, bumpDataVersion, addToast]
  );

  // Aksi: Impor Master Siswa CSV (admin_tu / admin_it)
  const handleCommitCsvStudentsImport = useCallback(
    async (validStudentRows) => {
      try {
        const saved = await importMasterStudents(validStudentRows);
        await refreshMasterData();
        bumpDataVersion();
        addToast(
          'success',
          'Impor Master Siswa Berhasil',
          `${saved.length} data siswa berhasil ditambahkan atau diperbarui berdasarkan NIS.`
        );
        return true;
      } catch (err) {
        addToast('error', 'Impor Master Siswa Gagal', translateSupabaseError(err));
        return false;
      }
    },
    [refreshMasterData, bumpDataVersion, addToast]
  );

  // Aksi: Update tindak lanjut UKS (khusus kolom kesehatan agar patuh trigger column guard)
  const handleUpdateUksRecord = useCallback(
    async (attendanceId, studentName, patch) => {
      try {
        const updated = await updateUksFollowUp(attendanceId, patch);
        bumpDataVersion();
        addToast(
          'success',
          'Tindak Lanjut UKS Disimpan',
          `Catatan kesehatan ${studentName} berhasil diperbarui.`
        );
        return { ok: true, data: updated };
      } catch (err) {
        const msg = translateSupabaseError(err);
        addToast('error', 'Pembaruan UKS Ditolak', msg);
        return { ok: false, error: msg };
      }
    },
    [bumpDataVersion, addToast]
  );

  // Aksi: Kirim notifikasi WhatsApp / Portal via Edge Function
  const handleSendParentNotification = useCallback(
    async (payload) => {
      try {
        const res = await sendParentNotification(payload);
        bumpDataVersion();
        const modeText =
          res?.mode === 'gateway'
            ? 'terkirim melalui WhatsApp Gateway'
            : res?.mode === 'dry_run'
            ? 'tercatat pada antrean & simulasi pengiriman WhatsApp'
            : 'tercatat di portal orang tua';
        addToast('success', 'Notifikasi Orang Tua Diproses', `Notifikasi ${modeText}.`);
        return { ok: true, data: res };
      } catch (err) {
        const msg = translateSupabaseError(err);
        addToast('error', 'Pengiriman Notifikasi Gagal', msg);
        return { ok: false, error: msg };
      }
    },
    [bumpDataVersion, addToast]
  );

  const handleLogout = useCallback(async () => {
    await signOut();
    addToast('info', 'Sesi Berakhir', 'Anda telah keluar dari Portal Kehadiran Sekolah Binekas.');
  }, [signOut, addToast]);

  const value = {
    profile,
    currentRole: roleConfig,
    assignedClasses,
    linkedChildren,
    activeModule,
    setActiveModule,
    selectedDate,
    setSelectedDate,
    activeAcademicYear,
    classes,
    students,
    calendarEvents,
    activeHoliday,
    masterLoading,
    dailyRows,
    dailyRecordsByStudentId,
    dailyLoading,
    dataVersion,
    bumpDataVersion,
    refreshMasterData,
    refreshDailyAttendance,
    handleSaveAttendance,
    handleMarkClassPresent,
    handleScanQr,
    handleCommitCsvAttendanceImport,
    handleCommitCsvStudentsImport,
    handleUpdateUksRecord,
    handleSendParentNotification,
    handleLogout,
    toasts,
    addToast,
    dismissToast
  };

  return <SchoolContext.Provider value={value}>{children}</SchoolContext.Provider>;
}

export function useSchool() {
  const ctx = useContext(SchoolContext);
  if (!ctx) throw new Error('useSchool harus digunakan di dalam SchoolProvider');
  return ctx;
}
