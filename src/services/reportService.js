import { requireSupabase } from '../lib/supabaseClient';
import { downloadLaravelFile, isLaravelApiConfigured } from '../lib/laravelApiClient';
import { translateSupabaseError } from './errorTranslator';

/**
 * Mengambil rekapitulasi bulanan dari view `v_monthly_attendance_report`
 * (security_invoker = true, otomatis terfilter oleh RLS).
 */
export async function fetchMonthlyReport({ yearMonth = null, phase = null, classId = null } = {}) {
  const supabase = requireSupabase();
  let query = supabase
    .from('v_monthly_attendance_report')
    .select('*')
    .order('class_name', { ascending: true })
    .order('student_name', { ascending: true });

  if (yearMonth) query = query.eq('year_month', yearMonth);
  if (phase && phase !== 'semua') query = query.eq('phase', phase);
  if (classId && classId !== 'semua') query = query.eq('class_id', classId);

  const { data, error } = await query;
  if (error) {
    throw new Error(translateSupabaseError(error, 'Gagal memuat rekapitulasi absensi bulanan.'));
  }
  return data || [];
}

/**
 * Mengambil rekap mingguan dari view `v_weekly_attendance_report`.
 */
export async function fetchWeeklyReport({
  weekStart = null,
  classId = null,
  studentId = null
} = {}) {
  const supabase = requireSupabase();
  let query = supabase
    .from('v_weekly_attendance_report')
    .select('*')
    .order('week_start', { ascending: false })
    .order('class_name', { ascending: true })
    .order('student_name', { ascending: true });

  if (weekStart) query = query.eq('week_start', weekStart);
  if (classId && classId !== 'semua') query = query.eq('class_id', classId);
  if (studentId) query = query.eq('student_id', studentId);

  const { data, error } = await query;
  if (error) {
    throw new Error(translateSupabaseError(error, 'Gagal memuat laporan mingguan siswa.'));
  }
  return data || [];
}

/**
 * Mengambil daftar siswa dengan keterlambatan >= 3x di bulan berjalan
 * dari view `v_late_threshold_alerts`.
 */
export async function fetchLateThresholdAlerts({ classId = null } = {}) {
  const supabase = requireSupabase();
  let query = supabase
    .from('v_late_threshold_alerts')
    .select('*')
    .order('late_count', { ascending: false })
    .order('total_late_minutes', { ascending: false });

  if (classId && classId !== 'semua') query = query.eq('class_id', classId);

  const { data, error } = await query;
  if (error) {
    throw new Error(translateSupabaseError(error, 'Gagal memuat peringatan keterlambatan siswa.'));
  }
  return data || [];
}

/**
 * Mengambil ringkasan kualitas kesehatan & catatan UKS dari view `v_student_health_summary`.
 */
export async function fetchStudentHealthSummary({ yearMonth = null, classId = null } = {}) {
  const supabase = requireSupabase();
  let query = supabase
    .from('v_student_health_summary')
    .select('*')
    .order('needs_attention', { ascending: false })
    .order('latest_sick_date', { ascending: false });

  if (yearMonth) query = query.eq('year_month', yearMonth);
  if (classId && classId !== 'semua') query = query.eq('class_id', classId);

  const { data, error } = await query;
  if (error) {
    throw new Error(translateSupabaseError(error, 'Gagal memuat ringkasan kesehatan UKS.'));
  }
  return data || [];
}

/**
 * Memperbarui catatan kesehatan dan status tindak lanjut UKS pada record `attendances`.
 * HANYA mengirim 3 kolom kesehatan (`uks_followup_status`, `uks_followup_notes`, `health_notes`)
 * agar sesuai dengan column-level trigger guard untuk role `uks`.
 */
export async function updateUksFollowUp(
  attendanceId,
  { uks_followup_status, uks_followup_notes, health_notes }
) {
  const supabase = requireSupabase();
  if (!attendanceId) {
    throw new Error('ID catatan kehadiran tidak valid untuk pembaruan UKS.');
  }

  const patch = {};
  if (uks_followup_status !== undefined) patch.uks_followup_status = uks_followup_status;
  if (uks_followup_notes !== undefined) patch.uks_followup_notes = uks_followup_notes || null;
  if (health_notes !== undefined) patch.health_notes = health_notes || null;

  const { data, error } = await supabase
    .from('attendances')
    .update(patch)
    .eq('id', attendanceId)
    .select('id, student_id, attendance_date, status, health_notes, uks_followup_status, uks_followup_notes, updated_at')
    .single();

  if (error) {
    throw new Error(translateSupabaseError(error, 'Gagal menyimpan tindak lanjut UKS.'));
  }
  return data;
}

/**
 * Mengunduh PDF Rapor Kehadiran Siswa resmi dari backend Laravel jika dikonfigurasi.
 */
export async function downloadRaportPdf(studentId, yearMonth = null) {
  if (!isLaravelApiConfigured) {
    throw new Error(
      'Layanan PDF backend Laravel belum dikonfigurasi (isi VITE_LARAVEL_API_URL di .env).'
    );
  }
  if (!studentId) {
    throw new Error('ID siswa wajib dipilih untuk mengunduh PDF rapor.');
  }

  const query = yearMonth ? `?year_month=${encodeURIComponent(yearMonth)}` : '';
  const suffix = yearMonth || 'terbaru';
  return downloadLaravelFile(
    `/reports/raport/${encodeURIComponent(studentId)}/pdf${query}`,
    `rapor-kehadiran-${suffix}.pdf`
  );
}
