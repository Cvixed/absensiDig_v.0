import { requireSupabase } from '../lib/supabaseClient';
import { translateSupabaseError } from './errorTranslator';
import {
  INDONESIA_NATIONAL_HOLIDAYS,
  findUnsyncedNationalHolidays
} from '../constants/nationalHolidays';

/**
 * Mengambil Tahun Ajaran & Semester yang sedang aktif (is_active = true).
 */
export async function fetchActiveAcademicYear() {
  const supabase = requireSupabase();
  const { data, error } = await supabase
    .from('academic_years')
    .select('*')
    .eq('is_active', true)
    .limit(1)
    .maybeSingle();

  if (error) throw new Error(translateSupabaseError(error, 'Gagal memuat tahun ajaran aktif.'));
  return data;
}

/**
 * Mengambil seluruh daftar Tahun Ajaran untuk filter periode (mulai 2024/2025 ke atas).
 */
export async function fetchAllAcademicYears() {
  const supabase = requireSupabase();
  const { data, error } = await supabase
    .from('academic_years')
    .select('*')
    .gte('name', '2024/2025')
    .order('name', { ascending: false })
    .order('semester', { ascending: true });

  if (error) throw new Error(translateSupabaseError(error, 'Gagal memuat daftar tahun ajaran.'));
  return data || [];
}

/**
 * Menambahkan Tahun Ajaran & Semester baru (untuk semester depan & selanjutnya) oleh IT / Manajemen.
 */
export async function createAcademicYear({ name, semester = 1, startDate, endDate, isActive = false }) {
  const supabase = requireSupabase();
  const cleanName = String(name || '').trim().replace('-', '/');
  const semNum = Number(semester) === 2 ? 2 : 1;
  if (!/^\d{4}\/\d{4}$/.test(cleanName)) {
    throw new Error('Format Tahun Ajaran harus YYYY/YYYY (contoh: 2027/2028).');
  }

  const code = `${cleanName.replace('/', '-')}-S${semNum}`;

  if (isActive) {
    await supabase.from('academic_years').update({ is_active: false }).eq('is_active', true);
  }

  const { data, error } = await supabase
    .from('academic_years')
    .insert({
      code,
      name: cleanName,
      semester: semNum,
      start_date: startDate,
      end_date: endDate,
      is_active: Boolean(isActive)
    })
    .select('*')
    .single();

  if (error) {
    throw new Error(translateSupabaseError(error, 'Gagal menambahkan Tahun Ajaran & Semester baru.'));
  }
  return data;
}

/**
 * Memindahkan daftar siswa ke kelas tujuan (kenaikan kelas otomatis).
 */
export async function promoteStudentsToClass({ studentIds = [], targetClassId }) {
  const supabase = requireSupabase();
  if (!Array.isArray(studentIds) || studentIds.length === 0) {
    throw new Error('Pilih minimal 1 siswa untuk dinaikkan kelas.');
  }
  if (!targetClassId) {
    throw new Error('Pilih kelas tujuan kenaikan kelas.');
  }

  const { data, error } = await supabase
    .from('students')
    .update({ class_id: targetClassId })
    .in('id', studentIds)
    .select('id, nis, full_name, class_id');

  if (error) {
    throw new Error(translateSupabaseError(error, 'Gagal memperbarui kenaikan kelas siswa.'));
  }

  return data || [];
}

/**
 * Mengambil daftar kelas aktif (otomatis terfilter oleh RLS sesuai peran).
 */
export async function fetchClasses(academicYearId = null) {
  const supabase = requireSupabase();
  let query = supabase
    .from('classes')
    .select('id, academic_year_id, code, name, grade_level, phase, school_start_time, school_end_time, is_active')
    .eq('is_active', true)
    .order('grade_level', { ascending: true })
    .order('name', { ascending: true });

  if (academicYearId) {
    query = query.eq('academic_year_id', academicYearId);
  }

  const { data, error } = await query;
  if (error) throw new Error(translateSupabaseError(error, 'Gagal memuat daftar kelas.'));
  return data || [];
}

/**
 * Mengambil daftar siswa aktif beserta info kelas.
 * Parameter includeParents dimatikan untuk role `uks` agar tidak menyentuh `student_parents`.
 */
export async function fetchStudents({ classId = null, includeParents = true } = {}) {
  const supabase = requireSupabase();
  const selectClause = includeParents
    ? `
      id, nis, nisn, qr_token, full_name, gender, birth_date, class_id,
      medical_notes, emergency_contact_name, emergency_contact_phone, is_active, imported_batch_id,
      classes:class_id (id, code, name, grade_level, phase, school_start_time, school_end_time),
      student_parents (
        id, parent_id, relationship, is_primary_contact, receive_whatsapp,
        profiles:parent_id (id, full_name, phone, email)
      )
    `
    : `
      id, nis, nisn, qr_token, full_name, gender, birth_date, class_id,
      medical_notes, emergency_contact_name, emergency_contact_phone, is_active,
      classes:class_id (id, code, name, grade_level, phase, school_start_time, school_end_time)
    `;

  let query = supabase
    .from('students')
    .select(selectClause)
    .eq('is_active', true)
    .order('full_name', { ascending: true })
    .range(0, 4999);

  if (classId) {
    query = query.eq('class_id', classId);
  }

  const { data, error } = await query;
  if (error) throw new Error(translateSupabaseError(error, 'Gagal memuat daftar siswa.'));
  return data || [];
}

/**
 * Mengambil seluruh agenda & hari libur pada kalender akademik aktif.
 */
export async function fetchAcademicCalendar(academicYearId = null) {
  const supabase = requireSupabase();
  let query = supabase
    .from('academic_calendar')
    .select('id, academic_year_id, event_date, title, description, event_type, is_school_day, applies_to_phase')
    .order('event_date', { ascending: true });

  if (academicYearId) {
    query = query.eq('academic_year_id', academicYearId);
  }

  const { data, error } = await query;
  if (error) throw new Error(translateSupabaseError(error, 'Gagal memuat kalender akademik.'));
  return data || [];
}

/**
 * Mengecek apakah tanggal tertentu adalah hari libur sekolah berdasarkan academic_calendar
 * maupun Hari Libur Nasional / Cuti Bersama Indonesia (SKB 3 Menteri).
 */
export function findHolidayForDate(calendarEvents = [], dateIso, phase = null) {
  if (!dateIso) return null;
  if (Array.isArray(calendarEvents)) {
    const found = calendarEvents.find(
      (ev) =>
        ev.event_date === dateIso &&
        ev.is_school_day === false &&
        (!ev.applies_to_phase || !phase || ev.applies_to_phase === phase)
    );
    if (found) return found;
  }

  const nationalMatch = INDONESIA_NATIONAL_HOLIDAYS.find((nh) => nh.event_date === dateIso);
  if (nationalMatch) {
    return {
      id: `national-${nationalMatch.event_date}-${nationalMatch.event_type}`,
      event_date: nationalMatch.event_date,
      title: nationalMatch.title,
      description: nationalMatch.description,
      event_type: nationalMatch.event_type,
      is_school_day: false,
      applies_to_phase: null,
      isNationalBuiltin: true
    };
  }

  return null;
}

/**
 * Menyinkronkan daftar Hari Libur Nasional & Cuti Bersama Indonesia pada Tahun Ajaran aktif
 * ke `public.academic_calendar` agar trigger dan laporan database juga ikut terbarui (khusus `admin_it`).
 */
export async function syncNationalHolidaysToAcademicYear(academicYear, existingDbEvents = []) {
  const supabase = requireSupabase();
  if (!academicYear?.id) {
    throw new Error('Tahun ajaran aktif belum dipilih.');
  }

  const missing = findUnsyncedNationalHolidays(existingDbEvents, academicYear);
  if (missing.length === 0) {
    return { insertedCount: 0 };
  }

  const {
    data: { user }
  } = await supabase.auth.getUser();

  const payload = missing.map((item) => ({
    academic_year_id: academicYear.id,
    event_date: item.event_date,
    title: item.title,
    description: item.description || null,
    event_type: item.event_type || 'libur_nasional',
    is_school_day: false,
    applies_to_phase: null,
    created_by: user?.id || null
  }));

  const { error } = await supabase
    .from('academic_calendar')
    .upsert(payload, {
      onConflict: 'academic_year_id,event_date,title',
      ignoreDuplicates: true
    });

  if (error) {
    throw new Error(
      translateSupabaseError(error, 'Gagal menyinkronkan hari libur nasional ke kalender database.')
    );
  }

  return { insertedCount: payload.length };
}

/**
 * Menambahkan agenda / hari libur baru pada `public.academic_calendar` (khusus `admin_it`).
 */
export async function createCalendarEvent({
  academicYearId,
  eventDate,
  title,
  description = null,
  eventType = 'libur_sekolah',
  isSchoolDay = false,
  appliesToPhase = null
}) {
  const supabase = requireSupabase();
  if (!academicYearId) throw new Error('Tahun ajaran belum dipilih.');
  if (!eventDate) throw new Error('Tanggal acara wajib diisi.');
  const cleanTitle = String(title || '').trim();
  if (!cleanTitle) throw new Error('Judul acara / hari libur wajib diisi.');

  const {
    data: { user }
  } = await supabase.auth.getUser();

  const { data, error } = await supabase
    .from('academic_calendar')
    .insert({
      academic_year_id: academicYearId,
      event_date: eventDate,
      title: cleanTitle,
      description: description ? String(description).trim() : null,
      event_type: eventType,
      is_school_day: Boolean(isSchoolDay),
      applies_to_phase: appliesToPhase || null,
      created_by: user?.id || null
    })
    .select('id, academic_year_id, event_date, title, description, event_type, is_school_day, applies_to_phase')
    .single();

  if (error) {
    throw new Error(translateSupabaseError(error, 'Gagal menambahkan acara kalender akademik.'));
  }
  return data;
}

/**
 * Memperbarui acara / hari libur pada `public.academic_calendar` (khusus `admin_it`).
 */
export async function updateCalendarEvent(
  eventId,
  {
    eventDate,
    title,
    description = null,
    eventType = 'libur_sekolah',
    isSchoolDay = false,
    appliesToPhase = null
  }
) {
  const supabase = requireSupabase();
  if (!eventId) throw new Error('ID acara kalender tidak valid.');
  if (!eventDate) throw new Error('Tanggal acara wajib diisi.');
  const cleanTitle = String(title || '').trim();
  if (!cleanTitle) throw new Error('Judul acara / hari libur wajib diisi.');

  const { data, error } = await supabase
    .from('academic_calendar')
    .update({
      event_date: eventDate,
      title: cleanTitle,
      description: description ? String(description).trim() : null,
      event_type: eventType,
      is_school_day: Boolean(isSchoolDay),
      applies_to_phase: appliesToPhase || null
    })
    .eq('id', eventId)
    .select('id, academic_year_id, event_date, title, description, event_type, is_school_day, applies_to_phase')
    .single();

  if (error) {
    throw new Error(translateSupabaseError(error, 'Gagal memperbarui acara kalender akademik.'));
  }
  return data;
}

/**
 * Menghapus acara / hari libur pada `public.academic_calendar` (khusus `admin_it`).
 */
export async function deleteCalendarEvent(eventId) {
  const supabase = requireSupabase();
  if (!eventId) throw new Error('ID acara kalender tidak valid.');

  const { error } = await supabase.from('academic_calendar').delete().eq('id', eventId);
  if (error) {
    throw new Error(translateSupabaseError(error, 'Gagal menghapus acara kalender akademik.'));
  }
  return true;
}

/**
 * Impor atau pembaruan massal master siswa (CSV/Excel) berdasarkan kunci unik `nis`
 * untuk peran `admin_tu` dan `admin_it`.
 */
export async function importMasterStudents(studentRows, batchId = null) {
  const supabase = requireSupabase();
  if (!Array.isArray(studentRows) || studentRows.length === 0) {
    throw new Error('Tidak ada baris data siswa valid untuk diimpor.');
  }

  const resolvedBatchId = batchId || `IMP-${new Date().toISOString().slice(0, 10)}`;
  const payload = studentRows.map((row) => ({
    nis: String(row.nis).trim(),
    nisn: row.nisn ? String(row.nisn).trim() : null,
    full_name: String(row.full_name).trim(),
    gender: row.gender === 'P' ? 'P' : 'L',
    birth_date: row.birth_date || null,
    class_id: row.class_id,
    medical_notes: row.medical_notes ? String(row.medical_notes).trim() : null,
    emergency_contact_name: row.emergency_contact_name
      ? String(row.emergency_contact_name).trim()
      : null,
    emergency_contact_phone: row.emergency_contact_phone
      ? String(row.emergency_contact_phone).trim()
      : null,
    is_active: true,
    imported_batch_id: resolvedBatchId
  }));

  const { data, error } = await supabase
    .from('students')
    .upsert(payload, { onConflict: 'nis' })
    .select('id, nis, nisn, full_name, class_id, qr_token');

  if (error) {
    throw new Error(translateSupabaseError(error, 'Gagal mengimpor master data siswa.'));
  }

  return data || [];
}

/**
 * Menambahkan satu siswa baru secara manual (`public.students`) oleh guru/wali kelas atau admin.
 */
export async function createSingleStudent({
  nis,
  nisn = null,
  fullName,
  gender = 'L',
  birthDate = null,
  classId,
  medicalNotes = null,
  emergencyContactName = null,
  emergencyContactPhone = null
}) {
  const supabase = requireSupabase();
  const cleanNis = String(nis || '').trim();
  const cleanName = String(fullName || '').trim();

  if (!cleanNis) throw new Error('NIS wajib diisi.');
  if (!cleanName) throw new Error('Nama lengkap siswa wajib diisi.');
  if (!classId) throw new Error('Kelas siswa wajib dipilih.');

  const payload = {
    nis: cleanNis,
    nisn: nisn ? String(nisn).trim() : null,
    full_name: cleanName,
    gender: gender === 'P' ? 'P' : 'L',
    birth_date: birthDate || null,
    class_id: classId,
    medical_notes: medicalNotes ? String(medicalNotes).trim() : null,
    emergency_contact_name: emergencyContactName ? String(emergencyContactName).trim() : null,
    emergency_contact_phone: emergencyContactPhone ? String(emergencyContactPhone).trim() : null,
    is_active: true,
    imported_batch_id: `MANUAL-${new Date().toISOString().slice(0, 10)}`
  };

  const { data, error } = await supabase
    .from('students')
    .insert(payload)
    .select('id, nis, nisn, full_name, gender, class_id')
    .single();

  if (error) {
    throw new Error(translateSupabaseError(error, 'Gagal menambahkan data siswa baru.'));
  }

  return data;
}

/**
 * Memperbarui jam masuk (school_start_time) dan jam pulang (school_end_time)
 * untuk satu atau banyak kelas oleh Admin IT.
 */
export async function updateClassSchedule(classId, { schoolStartTime, schoolEndTime }) {
  const supabase = requireSupabase();
  if (!classId) throw new Error('ID kelas wajib diisi.');

  const normalizeTime = (t) => {
    const clean = String(t || '').trim();
    if (!/^\d{2}:\d{2}(:\d{2})?$/.test(clean)) {
      throw new Error(`Format waktu "${t}" tidak valid (gunakan HH:mm).`);
    }
    return clean.length === 5 ? `${clean}:00` : clean;
  };

  const start = normalizeTime(schoolStartTime);
  const end = normalizeTime(schoolEndTime);
  if (end <= start) {
    throw new Error('Jam pulang harus lebih akhir daripada jam masuk.');
  }

  const { data, error } = await supabase
    .from('classes')
    .update({
      school_start_time: start,
      school_end_time: end
    })
    .eq('id', classId)
    .select('id, academic_year_id, code, name, grade_level, phase, school_start_time, school_end_time, is_active')
    .single();

  if (error) {
    throw new Error(translateSupabaseError(error, 'Gagal memperbarui jam masuk dan jam pulang kelas.'));
  }

  return data;
}

export async function bulkUpdateClassSchedules(updates = []) {
  if (!Array.isArray(updates) || updates.length === 0) {
    throw new Error('Tidak ada perubahan jadwal kelas untuk disimpan.');
  }
  const results = [];
  for (const item of updates) {
    const updated = await updateClassSchedule(item.classId, {
      schoolStartTime: item.schoolStartTime,
      schoolEndTime: item.schoolEndTime
    });
    results.push(updated);
  }
  return results;
}
