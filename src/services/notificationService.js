import { requireSupabase } from '../lib/supabaseClient';
import { translateSupabaseError } from './errorTranslator';

/**
 * Mengambil riwayat notifikasi orang tua dari `public.parent_notifications`.
 */
export async function fetchParentNotifications({ studentId = null, limit = 50 } = {}) {
  const supabase = requireSupabase();
  let query = supabase
    .from('parent_notifications')
    .select(
      `
      id, student_id, parent_id, attendance_id, notification_type, channel,
      recipient_phone, title, message_body, status, triggered_by, sent_at,
      error_message, metadata, created_at,
      students:student_id (id, nis, full_name, class_id, classes:class_id(id, name)),
      actor:triggered_by (id, full_name, role)
    `
    )
    .order('created_at', { ascending: false })
    .limit(limit);

  if (studentId) {
    query = query.eq('student_id', studentId);
  }

  const { data, error } = await query;
  if (error) {
    throw new Error(translateSupabaseError(error, 'Gagal memuat riwayat notifikasi orang tua.'));
  }
  return data || [];
}

/**
 * Mengirim notifikasi WhatsApp / Portal ke orang tua melalui Supabase Edge Function
 * `send-parent-notification`.
 */
export async function sendParentNotification(payload) {
  const supabase = requireSupabase();
  const { data, error } = await supabase.functions.invoke('send-parent-notification', {
    body: payload
  });

  if (error) {
    throw new Error(
      translateSupabaseError(
        error,
        'Gagal memanggil layanan pengiriman notifikasi. Pastikan Edge Function send-parent-notification sudah di-deploy.'
      )
    );
  }

  if (data && data.ok === false) {
    throw new Error(data.error || 'Pengiriman notifikasi gagal diproses.');
  }

  return data;
}
