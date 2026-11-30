import { requireSupabase } from '../lib/supabaseClient';
import { translateSupabaseError } from './errorTranslator';
import { normalizeAttendanceStatus } from '../constants/schoolConfig';

/**
 * Mengambil data absensi harian berdasarkan tanggal (atau rentang tanggal) dan/atau kelas.
 */
export async function fetchDailyAttendance({
  date = null,
  startDate = null,
  endDate = null,
  classId = null,
  studentId = null
} = {}) {
  const supabase = requireSupabase();
  let query = supabase
    .from('attendances')
    .select(
      `
      id, student_id, class_id, academic_year_id, attendance_date,
      status, check_in_time, check_out_time, late_minutes, input_method,
      notes, health_notes, uks_followup_status, uks_followup_notes,
      recorded_by, updated_by, correction_reason, created_at, updated_at,
      students:student_id (id, nis, nisn, full_name, qr_token, class_id),
      classes:class_id (id, code, name, phase)
    `
    )
    .order('attendance_date', { ascending: false })
    .order('created_at', { ascending: false });

  if (date) query = query.eq('attendance_date', date);
  if (startDate) query = query.gte('attendance_date', startDate);
  if (endDate) query = query.lte('attendance_date', endDate);
  if (classId) query = query.eq('class_id', classId);
  if (studentId) query = query.eq('student_id', studentId);

  const { data, error } = await query;
  if (error) {
    throw new Error(translateSupabaseError(error, 'Gagal memuat catatan absensi harian.'));
  }
  return data || [];
}

/**
 * Menyimpan atau mengoreksi satu catatan absensi siswa.
 * Menggunakan `.update()` jika `attendanceId` sudah ada atau `updateOnly = true`
 * (mendukung peran manajemen/keuangan yang hanya memiliki policy UPDATE),
 * dan `.upsert()` dengan `onConflict: 'student_id,attendance_date'` untuk input/koreksi guru & admin.
 */
export async function saveSingleAttendance({
  attendanceId = null,
  studentId,
  classId,
  academicYearId,
  attendanceDate,
  status,
  checkInTime = undefined,
  checkOutTime = undefined,
  lateMinutes = 0,
  inputMethod = 'manual',
  notes = null,
  healthNotes = null,
  uksFollowupStatus = undefined,
  correctionReason = null,
  updateOnly = false
}) {
  const supabase = requireSupabase();
  const normalizedStatus = normalizeAttendanceStatus(status);
  if (!normalizedStatus) {
    throw new Error(`Status kehadiran "${status}" tidak dikenali.`);
  }

  const cleanLate =
    normalizedStatus === 'terlambat'
      ? Math.max(0, parseInt(lateMinutes, 10) || 0)
      : normalizedStatus === 'pulang_awal'
      ? Math.max(0, parseInt(lateMinutes, 10) || 0)
      : 0;

  if (attendanceId || updateOnly) {
    const updatePayload = {
      status: normalizedStatus,
      late_minutes: cleanLate,
      input_method: inputMethod,
      notes: notes ?? null,
      health_notes: healthNotes ?? null,
      correction_reason: correctionReason || 'Koreksi / pembaruan data kehadiran'
    };
    if (checkInTime !== undefined) updatePayload.check_in_time = checkInTime || null;
    if (checkOutTime !== undefined) updatePayload.check_out_time = checkOutTime || null;
    if (uksFollowupStatus !== undefined) updatePayload.uks_followup_status = uksFollowupStatus;

    let query = supabase.from('attendances').update(updatePayload);
    query = attendanceId
      ? query.eq('id', attendanceId)
      : query.eq('student_id', studentId).eq('attendance_date', attendanceDate);

    const { data, error } = await query.select('*').single();
    if (error) {
      throw new Error(translateSupabaseError(error, 'Gagal memperbarui catatan absensi.'));
    }
    return data;
  }

  const upsertPayload = {
    student_id: studentId,
    class_id: classId,
    academic_year_id: academicYearId,
    attendance_date: attendanceDate,
    status: normalizedStatus,
    check_in_time: checkInTime ?? null,
    check_out_time: checkOutTime ?? null,
    late_minutes: cleanLate,
    input_method: inputMethod,
    notes: notes ?? null,
    health_notes: healthNotes ?? null,
    correction_reason: correctionReason || null
  };

  if (uksFollowupStatus !== undefined) {
    upsertPayload.uks_followup_status = uksFollowupStatus;
  }

  const { data, error } = await supabase
    .from('attendances')
    .upsert(upsertPayload, { onConflict: 'student_id,attendance_date' })
    .select('*')
    .single();

  if (error) {
    throw new Error(translateSupabaseError(error, 'Gagal menyimpan catatan absensi.'));
  }
  return data;
}

/**
 * Bulk upsert absensi harian (misalnya "Tandai Semua Hadir" atau Impor CSV Absensi).
 */
export async function bulkUpsertAttendance(records) {
  const supabase = requireSupabase();
  if (!Array.isArray(records) || records.length === 0) {
    throw new Error('Tidak ada baris absensi valid untuk disimpan.');
  }

  const payload = records.map((rec) => {
    const normalizedStatus = normalizeAttendanceStatus(rec.status) || 'hadir';
    return {
      student_id: rec.studentId,
      class_id: rec.classId,
      academic_year_id: rec.academicYearId,
      attendance_date: rec.attendanceDate,
      status: normalizedStatus,
      check_in_time: rec.checkInTime ?? null,
      check_out_time: rec.checkOutTime ?? null,
      late_minutes:
        normalizedStatus === 'terlambat'
          ? Math.max(0, parseInt(rec.lateMinutes, 10) || 0)
          : 0,
      input_method: rec.inputMethod || 'manual',
      notes: rec.notes || null,
      health_notes: rec.healthNotes || null,
      correction_reason: rec.correctionReason || null
    };
  });

  const { data, error } = await supabase
    .from('attendances')
    .upsert(payload, { onConflict: 'student_id,attendance_date' })
    .select('*');

  if (error) {
    throw new Error(translateSupabaseError(error, 'Gagal menyimpan absensi massal.'));
  }
  return data || [];
}

/**
 * Memanggil RPC server-side `scan_qr_attendance` untuk mencatat jam masuk / pulang siswa via QR.
 */
export async function scanQrAttendance(qrToken, mode = 'auto') {
  const supabase = requireSupabase();
  const { data, error } = await supabase.rpc('scan_qr_attendance', {
    p_qr_token: String(qrToken || '').trim(),
    p_mode: mode
  });

  if (error) {
    throw new Error(translateSupabaseError(error, 'Gagal memproses scan QR absensi siswa.'));
  }

  return data;
}
