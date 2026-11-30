import { requireSupabase } from '../lib/supabaseClient';
import { translateSupabaseError } from './errorTranslator';

/**
 * Mengambil log audit koreksi & pencatatan absensi dari `public.attendance_audit_logs`
 * (terbatas otomatis oleh RLS sesuai peran dan kelas).
 */
export async function fetchAttendanceAuditLogs({
  classId = null,
  action = null,
  dateFrom = null,
  dateTo = null,
  limit = 100
} = {}) {
  const supabase = requireSupabase();
  let query = supabase
    .from('attendance_audit_logs')
    .select(
      `
      id, attendance_id, student_id, attendance_date, action,
      changed_by, changed_by_role, changed_at,
      old_status, new_status, old_data, new_data, correction_reason,
      students:student_id!inner (
        id, nis, nisn, full_name, class_id,
        classes:class_id (id, code, name)
      ),
      actor:changed_by (id, full_name, role, unit)
    `
    )
    .order('changed_at', { ascending: false })
    .limit(limit);

  if (classId && classId !== 'semua') {
    query = query.eq('students.class_id', classId);
  }
  if (action && action !== 'semua') {
    query = query.eq('action', action);
  }
  if (dateFrom) {
    query = query.gte('attendance_date', dateFrom);
  }
  if (dateTo) {
    query = query.lte('attendance_date', dateTo);
  }

  const { data, error } = await query;
  if (error) {
    throw new Error(translateSupabaseError(error, 'Gagal memuat riwayat audit koreksi absensi.'));
  }
  return data || [];
}
