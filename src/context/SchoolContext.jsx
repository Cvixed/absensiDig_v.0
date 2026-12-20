import React, { createContext, useContext, useState, useMemo, useEffect, useCallback } from 'react';
import { useAuth } from './AuthContext';
import { getTodayJakartaIso, combineDateAndWibTime } from '../utils/formatters';
import {
  fetchActiveAcademicYear,
  fetchAllAcademicYears,
  createAcademicYear,
  fetchClasses,
  fetchStudents,
  fetchAcademicCalendar,
  findHolidayForDate,
  importMasterStudents,
  createSingleStudent,
  promoteStudentsToClass,
  bulkUpdateClassSchedules,
  createCalendarEvent,
  updateCalendarEvent,
  deleteCalendarEvent,
  syncNationalHolidaysToAcademicYear
} from '../services/masterDataService';
import {
  mergeCalendarWithNationalHolidays,
  findUnsyncedNationalHolidays
} from '../constants/nationalHolidays';
import {
  fetchDailyAttendance,
  saveSingleAttendance,
  bulkUpsertAttendance,
  syncClassTimesToDailyAttendance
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
  const [academicYears, setAcademicYears] = useState([]);
  const [selectedAcademicYearId, setSelectedAcademicYearId] = useState('');
  const [activeAcademicYear, setActiveAcademicYear] = useState(null);
  const [classes, setClasses] = useState([]);
  const [students, setStudents] = useState([]);
  const [rawCalendarEvents, setRawCalendarEvents] = useState([]);
  const [masterLoading, setMasterLoading] = useState(false);

  // Absensi harian untuk `selectedDate`
  const [dailyRows, setDailyRows] = useState([]);
  const [dailyLoading, setDailyLoading] = useState(false);

  // Versi data untuk memicu refresh laporan/audit/UKS setelah mutasi
  const [dataVersion, setDataVersion] = useState(0);
  const [toasts, setToasts] = useState([]);

  const addToast = useCallback((type, title, message = '', options = {}) => {
    const id = Date.now() + Math.random();
    const duration = options?.duration || (options?.action ? 8000 : 4500);
    setToasts((prev) => [
      ...prev.slice(-2),
      { id, type, title, message, action: options?.action || null }
    ]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, duration);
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

  // Reset filter tahun ajaran ketika user berganti / keluar
  useEffect(() => {
    if (!profile?.id) {
      setSelectedAcademicYearId('');
      setAcademicYears([]);
    }
  }, [profile?.id]);

  // Memuat master data (Tahun Ajaran, Kelas, Siswa, Kalender)
  const refreshMasterData = useCallback(async () => {
    if (!profile?.id) {
      setActiveAcademicYear(null);
      setClasses([]);
      setStudents([]);
      setRawCalendarEvents([]);
      return;
    }

    setMasterLoading(true);
    try {
      const [ayList, ayActive] = await Promise.all([
        fetchAllAcademicYears(),
        fetchActiveAcademicYear()
      ]);
      setAcademicYears(ayList);
      const resolvedAy =
        ayList.find((y) => y.id === selectedAcademicYearId) || ayActive || ayList[0] || null;
      setActiveAcademicYear(resolvedAy);
      if (!selectedAcademicYearId && resolvedAy?.id) {
        setSelectedAcademicYearId(resolvedAy.id);
      }

      const includeParents = !roleConfig.isParentPortal;
      const [clsList, studentList, calList] = await Promise.all([
        fetchClasses(null),
        fetchStudents({ includeParents }),
        fetchAcademicCalendar(resolvedAy?.id || null)
      ]);

      setClasses(clsList);
      setStudents(studentList);
      setRawCalendarEvents(calList);
    } catch (err) {
      addToast('error', 'Gagal Memuat Master Data', translateSupabaseError(err));
    } finally {
      setMasterLoading(false);
    }
  }, [profile?.id, profile?.role, selectedAcademicYearId, addToast]);

  useEffect(() => {
    refreshMasterData();
  }, [refreshMasterData]);

  // Sinkronkan tanggal absensi saat user mengganti Tahun Ajaran / Semester di header
  const handleChangeSelectedAcademicYear = useCallback(
    (nextYearId) => {
      setSelectedAcademicYearId(nextYearId);
      const nextAy = academicYears.find((y) => y.id === nextYearId);
      if (!nextAy) return;
      setActiveAcademicYear(nextAy);

      const start = nextAy.start_date;
      const end = nextAy.end_date;
      if (start && end) {
        const today = getTodayJakartaIso();
        if (today >= start && today <= end) {
          setSelectedDate(today);
        } else if (today > end) {
          setSelectedDate(end);
        } else {
          setSelectedDate(start);
        }
      }
    },
    [academicYears]
  );

  // Memuat absensi harian pada `selectedDate` dan `activeAcademicYear?.id`
  const refreshDailyAttendance = useCallback(async () => {
    if (!profile?.id || profile.role === 'uks') {
      setDailyRows([]);
      return;
    }
    setDailyLoading(true);
    try {
      const rows = await fetchDailyAttendance({
        date: selectedDate,
        academicYearId: activeAcademicYear?.id || null
      });
      setDailyRows(rows);
    } catch (err) {
      addToast('error', 'Gagal Memuat Presensi Harian', translateSupabaseError(err));
    } finally {
      setDailyLoading(false);
    }
  }, [profile?.id, profile?.role, selectedDate, activeAcademicYear?.id, addToast]);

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

  const calendarEvents = useMemo(
    () => mergeCalendarWithNationalHolidays(rawCalendarEvents, activeAcademicYear),
    [rawCalendarEvents, activeAcademicYear]
  );

  const unsyncedNationalCount = useMemo(
    () => findUnsyncedNationalHolidays(rawCalendarEvents, activeAcademicYear).length,
    [rawCalendarEvents, activeAcademicYear]
  );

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
              gender: student.gender,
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

  const getClassScheduleHHmm = useCallback(
    (classId, fallbackClassObj = null) => {
      const cls = classes.find((c) => c.id === classId) || fallbackClassObj;
      const startHHmm = (cls?.school_start_time || '07:00:00').slice(0, 5);
      const endHHmm = (cls?.school_end_time || '14:00:00').slice(0, 5);
      return { startHHmm, endHHmm };
    },
    [classes]
  );

  // Aksi: tandai semua siswa di daftar aktif Hadir (Bulk Upsert)
  const handleMarkClassPresent = useCallback(
    async (targetStudents) => {
      if (!Array.isArray(targetStudents) || targetStudents.length === 0) return;
      try {
        const records = targetStudents.map((s) => {
          const existing = dailyRecordsByStudentId[s.id];
          const { startHHmm, endHHmm } = getClassScheduleHHmm(s.class_id, s.classes);
          const defaultCheckIn = combineDateAndWibTime(selectedDate, startHHmm);
          const defaultCheckOut = combineDateAndWibTime(selectedDate, endHHmm);
          return {
            studentId: s.id,
            classId: s.class_id,
            academicYearId: activeAcademicYear?.id || s.classes?.academic_year_id,
            attendanceDate: selectedDate,
            status: 'hadir',
            checkInTime: existing?.check_in_time || defaultCheckIn,
            checkOutTime: existing?.check_out_time || defaultCheckOut,
            lateMinutes: 0,
            inputMethod: 'manual',
            notes: existing?.id && existing.status === 'hadir' ? existing.notes : null,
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
          `${targetStudents.length} siswa tercatat Hadir dengan jam masuk & pulang sesuai jadwal kelas.`
        );
      } catch (err) {
        addToast('error', 'Gagal Tandai Hadir Massal', translateSupabaseError(err));
      }
    },
    [
      dailyRecordsByStudentId,
      getClassScheduleHHmm,
      activeAcademicYear?.id,
      selectedDate,
      refreshDailyAttendance,
      bumpDataVersion,
      addToast
    ]
  );

  // Aksi: Admin IT memperbarui jam masuk & pulang kelas (+ opsional sinkronisasi ke tanggal terpilih)
  const handleUpdateClassSchedules = useCallback(
    async (updates, { syncToDate = false, targetDate = selectedDate } = {}) => {
      try {
        const updatedClasses = await bulkUpdateClassSchedules(updates);

        if (syncToDate && targetDate) {
          for (const cls of updatedClasses) {
            const startHHmm = (cls.school_start_time || '07:00:00').slice(0, 5);
            const endHHmm = (cls.school_end_time || '14:00:00').slice(0, 5);
            await syncClassTimesToDailyAttendance({
              attendanceDate: targetDate,
              classId: cls.id,
              checkInTime: combineDateAndWibTime(targetDate, startHHmm),
              checkOutTime: combineDateAndWibTime(targetDate, endHHmm)
            });
          }
        }

        await refreshMasterData();
        if (syncToDate) {
          await refreshDailyAttendance();
        }
        bumpDataVersion();
        addToast(
          'success',
          'Jam Sekolah Diperbarui',
          syncToDate
            ? `${updatedClasses.length} kelas diperbarui dan jam absensi tanggal ${targetDate} ikut diselaraskan.`
            : `${updatedClasses.length} jadwal jam masuk & pulang kelas berhasil disimpan.`
        );
        return { ok: true, data: updatedClasses };
      } catch (err) {
        const msg = translateSupabaseError(err, 'Gagal memperbarui jadwal jam sekolah.');
        addToast('error', 'Pembaruan Jadwal Ditolak', msg);
        return { ok: false, error: msg };
      }
    },
    [selectedDate, refreshMasterData, refreshDailyAttendance, bumpDataVersion, addToast]
  );

  // Aksi: Impor CSV absensi harian / mingguan / bulanan
  const handleCommitCsvAttendanceImport = useCallback(
    async (dateIso, validRows) => {
      try {
        const records = validRows.map((r) => {
          const rowDate = r.attendanceDate || dateIso;
          const { startHHmm, endHHmm } = getClassScheduleHHmm(r.student.class_id, r.student.classes);
          const isPresentLike = r.status === 'hadir' || r.status === 'terlambat' || r.status === 'pulang_awal';
          const resolvedCheckIn = r.checkInHHmm
            ? combineDateAndWibTime(rowDate, r.checkInHHmm)
            : isPresentLike
            ? combineDateAndWibTime(rowDate, startHHmm)
            : null;
          const resolvedCheckOut = r.checkOutHHmm
            ? combineDateAndWibTime(rowDate, r.checkOutHHmm)
            : r.status === 'hadir' || r.status === 'terlambat'
            ? combineDateAndWibTime(rowDate, endHHmm)
            : null;

          return {
            studentId: r.student.id,
            classId: r.student.class_id,
            academicYearId: activeAcademicYear?.id || r.student.classes?.academic_year_id,
            attendanceDate: rowDate,
            status: r.status,
            checkInTime: resolvedCheckIn,
            checkOutTime: resolvedCheckOut,
            lateMinutes: r.lateMinutes || 0,
            inputMethod: 'manual',
            notes: r.note || null,
            healthNotes: r.healthNote || null,
            correctionReason: 'Impor presensi melalui file CSV'
          };
        });

        await bulkUpsertAttendance(records);
        if (records.some((rec) => rec.attendanceDate === selectedDate)) {
          await refreshDailyAttendance();
        }
        bumpDataVersion();
        addToast(
          'success',
          'Impor Absensi CSV Berhasil',
          `${records.length} catatan kehadiran tersimpan ke sistem dan memperbarui seluruh laporan.`
        );
        return true;
      } catch (err) {
        addToast('error', 'Impor Absensi Gagal', translateSupabaseError(err));
        return false;
      }
    },
    [getClassScheduleHHmm, activeAcademicYear?.id, selectedDate, refreshDailyAttendance, bumpDataVersion, addToast]
  );

  // Aksi: Tambah satu siswa secara manual (guru/wali kelas atau admin)
  const handleCreateStudent = useCallback(
    async (studentPayload) => {
      try {
        const created = await createSingleStudent(studentPayload);
        await refreshMasterData();
        bumpDataVersion();
        addToast(
          'success',
          'Siswa Berhasil Ditambahkan',
          `${created.full_name} (NIS: ${created.nis}) telah tersimpan ke sistem.`
        );
        return { ok: true, data: created };
      } catch (err) {
        const msg = translateSupabaseError(err, 'Gagal menambahkan siswa baru.');
        addToast('error', 'Penambahan Siswa Gagal', msg);
        return { ok: false, error: msg };
      }
    },
    [refreshMasterData, bumpDataVersion, addToast]
  );

  // Aksi: Kenaikan kelas siswa otomatis (pindah ke kelas tujuan)
  const handlePromoteStudents = useCallback(
    async ({ studentIds, targetClassId }) => {
      try {
        const updated = await promoteStudentsToClass({ studentIds, targetClassId });
        await refreshMasterData();
        bumpDataVersion();
        const targetName = classes.find((c) => c.id === targetClassId)?.name || 'kelas tujuan';
        addToast(
          'success',
          'Kenaikan Kelas Berhasil',
          `${updated.length} siswa berhasil dipindahkan ke ${targetName}.`
        );
        return { ok: true, data: updated };
      } catch (err) {
        const msg = translateSupabaseError(err, 'Gagal memproses kenaikan kelas.');
        addToast('error', 'Kenaikan Kelas Gagal', msg);
        return { ok: false, error: msg };
      }
    },
    [classes, refreshMasterData, bumpDataVersion, addToast]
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

  // Aksi: Kirim notifikasi WhatsApp / Portal via Edge Function atau fallback WhatsApp Web
  const handleSendParentNotification = useCallback(
    async (payload) => {
      try {
        const res = await sendParentNotification(payload);
        bumpDataVersion();

        let popupBlocked = false;
        if (res?.whatsapp_url && res?.mode !== 'gateway' && typeof window !== 'undefined') {
          const opened = window.open(res.whatsapp_url, '_blank');
          if (opened) {
            opened.opener = null;
          } else {
            popupBlocked = true;
          }
        }

        const phoneInfo = res?.recipient_phone ? ` ke ${res.recipient_phone}` : '';
        if (res?.mode === 'whatsapp_web_only') {
          addToast(
            'warning',
            'WhatsApp Siap • Riwayat Portal Butuh Migrasi 0012',
            `Pesan WhatsApp${phoneInfo} siap dikirim, tetapi penyimpanan ke Pesan & Notifikasi Sekolah membutuhkan migrasi SQL 0012_uks_parent_whatsapp_rls.sql di Supabase.`,
            {
              duration: 10000,
              action: res?.whatsapp_url ? { label: 'Buka WhatsApp', href: res.whatsapp_url } : null
            }
          );
          return { ok: true, data: res };
        }

        const modeText =
          res?.mode === 'gateway'
            ? `terkirim melalui WhatsApp Gateway${phoneInfo}`
            : res?.mode === 'whatsapp_web'
            ? popupBlocked
              ? `tercatat${phoneInfo}. Klik tombol "Buka WhatsApp" untuk membuka WhatsApp`
              : `siap dikirim lewat WhatsApp${phoneInfo} dan tercatat di portal orang tua`
            : res?.mode === 'dry_run'
            ? `tercatat pada antrean & WhatsApp${phoneInfo}`
            : 'tercatat di portal orang tua';

        addToast('success', 'Notifikasi Orang Tua Diproses', `Notifikasi ${modeText}.`, {
          action:
            res?.whatsapp_url && res?.mode !== 'gateway'
              ? { label: 'Buka WhatsApp', href: res.whatsapp_url }
              : null
        });
        return { ok: true, data: res };
      } catch (err) {
        const msg = translateSupabaseError(err);
        addToast('error', 'Pengiriman Notifikasi Gagal', msg);
        return { ok: false, error: msg };
      }
    },
    [bumpDataVersion, addToast]
  );

  const handleCreateAcademicYear = useCallback(
    async (payload) => {
      try {
        const created = await createAcademicYear(payload);
        const list = await fetchAllAcademicYears();
        setAcademicYears(list);
        if (created?.id) {
          setSelectedAcademicYearId(created.id);
          if (created.is_active) setActiveAcademicYear(created);
        }
        addToast(
          'success',
          'Tahun Ajaran Ditambahkan',
          `TA ${created.name} • Semester ${created.semester} siap digunakan.`
        );
        return { ok: true, data: created };
      } catch (err) {
        const msg = translateSupabaseError(err, 'Gagal menambahkan Tahun Ajaran.');
        addToast('error', 'Gagal Menambah Tahun Ajaran', msg);
        return { ok: false, error: msg };
      }
    },
    [addToast]
  );

  const handleCreateCalendarEvent = useCallback(
    async (payload) => {
      if (!roleConfig.canManageCalendar) {
        const msg = 'Hanya peran IT / Manajemen yang berwenang membuat acara kalender akademik.';
        addToast('error', 'Akses Ditolak', msg);
        return { ok: false, error: msg };
      }
      try {
        const created = await createCalendarEvent({
          ...payload,
          academicYearId: payload?.academicYearId || activeAcademicYear?.id
        });
        await refreshMasterData();
        bumpDataVersion();
        addToast('success', 'Acara Ditambahkan', `${created.title} berhasil disimpan ke kalender.`);
        return { ok: true, data: created };
      } catch (err) {
        const msg = translateSupabaseError(err, 'Gagal menambahkan acara kalender.');
        addToast('error', 'Gagal Menyimpan Acara', msg);
        return { ok: false, error: msg };
      }
    },
    [roleConfig.canManageCalendar, activeAcademicYear?.id, refreshMasterData, bumpDataVersion, addToast]
  );

  const handleUpdateCalendarEvent = useCallback(
    async (eventId, payload) => {
      if (!roleConfig.canManageCalendar) {
        const msg = 'Hanya peran IT / Manajemen yang berwenang mengubah acara kalender akademik.';
        addToast('error', 'Akses Ditolak', msg);
        return { ok: false, error: msg };
      }
      try {
        const updated = await updateCalendarEvent(eventId, payload);
        await refreshMasterData();
        bumpDataVersion();
        addToast('success', 'Acara Diperbarui', `${updated.title} berhasil diperbarui.`);
        return { ok: true, data: updated };
      } catch (err) {
        const msg = translateSupabaseError(err, 'Gagal memperbarui acara kalender.');
        addToast('error', 'Gagal Memperbarui Acara', msg);
        return { ok: false, error: msg };
      }
    },
    [roleConfig.canManageCalendar, refreshMasterData, bumpDataVersion, addToast]
  );

  const handleDeleteCalendarEvent = useCallback(
    async (eventId, title = '') => {
      if (!roleConfig.canManageCalendar) {
        const msg = 'Hanya peran IT / Manajemen yang berwenang menghapus acara kalender akademik.';
        addToast('error', 'Akses Ditolak', msg);
        return { ok: false, error: msg };
      }
      try {
        await deleteCalendarEvent(eventId);
        await refreshMasterData();
        bumpDataVersion();
        addToast(
          'info',
          'Acara Dihapus',
          title ? `${title} dihapus dari kalender akademik.` : 'Acara dihapus dari kalender akademik.'
        );
        return { ok: true };
      } catch (err) {
        const msg = translateSupabaseError(err, 'Gagal menghapus acara kalender.');
        addToast('error', 'Gagal Menghapus Acara', msg);
        return { ok: false, error: msg };
      }
    },
    [roleConfig.canManageCalendar, refreshMasterData, bumpDataVersion, addToast]
  );

  const handleSyncNationalHolidays = useCallback(async () => {
    if (!roleConfig.canManageCalendar) {
      const msg = 'Hanya peran Tim IT yang berwenang menyinkronkan libur nasional ke database.';
      addToast('error', 'Akses Ditolak', msg);
      return { ok: false, error: msg };
    }
    try {
      const res = await syncNationalHolidaysToAcademicYear(activeAcademicYear, rawCalendarEvents);
      await refreshMasterData();
      bumpDataVersion();
      if (res.insertedCount > 0) {
        addToast(
          'success',
          'Libur Nasional Tersinkron',
          `${res.insertedCount} hari libur nasional & cuti bersama berhasil disimpan ke database kalender akademik.`
        );
      } else {
        addToast(
          'info',
          'Kalender Sudah Sinkron',
          'Seluruh libur nasional pada tahun ajaran aktif sudah tersimpan di database.'
        );
      }
      return { ok: true, ...res };
    } catch (err) {
      const msg = translateSupabaseError(err, 'Gagal menyinkronkan libur nasional.');
      addToast('error', 'Gagal Sinkronisasi', msg);
      return { ok: false, error: msg };
    }
  }, [roleConfig.canManageCalendar, activeAcademicYear, rawCalendarEvents, refreshMasterData, bumpDataVersion, addToast]);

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
    academicYears,
    selectedAcademicYearId,
    setSelectedAcademicYearId: handleChangeSelectedAcademicYear,
    activeAcademicYear,
    classes,
    students,
    calendarEvents,
    unsyncedNationalCount,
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
    handleUpdateClassSchedules,
    handleCommitCsvAttendanceImport,
    handleCommitCsvStudentsImport,
    handleCreateStudent,
    handlePromoteStudents,
    handleCreateAcademicYear,
    handleCreateCalendarEvent,
    handleUpdateCalendarEvent,
    handleDeleteCalendarEvent,
    handleSyncNationalHolidays,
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
