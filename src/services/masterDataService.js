import { requireSupabase } from '../lib/supabaseClient';
import { translateSupabaseError } from './errorTranslator';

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
        id, relationship, is_primary_contact, receive_whatsapp,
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
    .order('full_name', { ascending: true });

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
 * Mengecek apakah tanggal tertentu adalah hari libur sekolah berdasarkan academic_calendar.
 */
export function findHolidayForDate(calendarEvents = [], dateIso, phase = null) {
  if (!dateIso || !Array.isArray(calendarEvents)) return null;
  return (
    calendarEvents.find(
      (ev) =>
        ev.event_date === dateIso &&
        ev.is_school_day === false &&
        (!ev.applies_to_phase || !phase || ev.applies_to_phase === phase)
    ) || null
  );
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
