import { requireSupabase } from '../lib/supabaseClient';
import { translateSupabaseError, isEdgeFunctionUnavailable } from './errorTranslator';
import {
  buildWhatsAppUrl,
  normalizeWhatsAppPhone,
  resolveStudentParentContact
} from '../utils/whatsapp';

/**
 * Mencari nomor WhatsApp & ID orang tua langsung dari database sebagai sumber terbaru.
 */
async function resolveRecipientFromDb(supabase, studentId, initialPhone, initialParentId) {
  let resolvedPhone = normalizeWhatsAppPhone(initialPhone);
  let resolvedParentId = initialParentId || null;

  if (!studentId || (resolvedPhone && resolvedParentId)) {
    return { recipientPhone: resolvedPhone, parentId: resolvedParentId };
  }

  const [{ data: spRows }, { data: studentRow }] = await Promise.all([
    supabase
      .from('student_parents')
      .select('id, parent_id, is_primary_contact, receive_whatsapp, profiles:parent_id (id, full_name, phone)')
      .eq('student_id', studentId)
      .order('is_primary_contact', { ascending: false }),
    supabase
      .from('students')
      .select('id, emergency_contact_name, emergency_contact_phone')
      .eq('id', studentId)
      .maybeSingle()
  ]);

  const contact = resolveStudentParentContact({
    ...(studentRow || {}),
    student_parents: spRows || []
  });

  if (!resolvedParentId) {
    resolvedParentId = contact.parentId;
  }
  if (!resolvedPhone) {
    resolvedPhone = contact.phone;
  }

  return { recipientPhone: resolvedPhone, parentId: resolvedParentId };
}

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

let edgeFunctionMarkedUnavailable = false;

/**
 * Mengirim notifikasi WhatsApp / Portal ke orang tua melalui Edge Function
 * `send-parent-notification`, dengan fallback pencatatan langsung + WhatsApp Web (`wa.me`)
 * saat Edge Function belum di-deploy.
 */
export async function sendParentNotification(payload) {
  const supabase = requireSupabase();
  const channel = payload?.channel || 'whatsapp';

  const { recipientPhone, parentId } = await resolveRecipientFromDb(
    supabase,
    payload?.student_id,
    payload?.recipient_phone,
    payload?.parent_id
  );

  if (channel === 'whatsapp' && !recipientPhone) {
    throw new Error(
      'Nomor WhatsApp orang tua untuk siswa ini belum terdaftar. Pastikan nomor WA sudah diisi dan siswa sudah ditautkan pada Manajemen Akun Orang Tua.'
    );
  }

  const enrichedPayload = {
    ...payload,
    channel,
    parent_id: parentId || null,
    recipient_phone: recipientPhone || null
  };

  let invokeError = null;
  if (!edgeFunctionMarkedUnavailable) {
    try {
      const { data, error } = await supabase.functions.invoke('send-parent-notification', {
        body: enrichedPayload
      });

      if (!error && data && data.ok !== false) {
        const finalPhone = normalizeWhatsAppPhone(
          data?.notification?.recipient_phone || recipientPhone
        );
        const waUrl =
          channel === 'whatsapp' && data?.mode !== 'gateway' && finalPhone
            ? buildWhatsAppUrl(finalPhone, enrichedPayload.message_body)
            : null;
        return {
          ...data,
          recipient_phone: finalPhone,
          whatsapp_url: waUrl
        };
      }

      if (data && data.ok === false && data.error) {
        throw new Error(data.error);
      }

      invokeError = error;
    } catch (err) {
      if (!isEdgeFunctionUnavailable(err)) {
        throw err instanceof Error
          ? err
          : new Error(translateSupabaseError(err, 'Gagal mengirim notifikasi ke orang tua.'));
      }
      invokeError = err;
    }

    if (invokeError && !isEdgeFunctionUnavailable(invokeError)) {
      throw new Error(
        translateSupabaseError(
          invokeError,
          'Gagal memanggil layanan pengiriman notifikasi.'
        )
      );
    }

    if (invokeError && isEdgeFunctionUnavailable(invokeError)) {
      edgeFunctionMarkedUnavailable = true;
    }
  }

  // Fallback langsung ke `public.parent_notifications` + tautan `wa.me` saat Edge Function belum aktif
  const {
    data: { user: currentUser }
  } = await supabase.auth.getUser();

  const waUrl =
    channel === 'whatsapp' && recipientPhone
      ? buildWhatsAppUrl(recipientPhone, enrichedPayload.message_body)
      : null;

  const deliveryMode = waUrl ? 'whatsapp_web' : 'portal';
  const nowIso = new Date().toISOString();

  const insertPayload = {
    student_id: enrichedPayload.student_id,
    parent_id: parentId || null,
    attendance_id: enrichedPayload.attendance_id || null,
    notification_type: enrichedPayload.notification_type || 'general',
    channel,
    recipient_phone: recipientPhone || null,
    title: enrichedPayload.title,
    message_body: enrichedPayload.message_body,
    status: 'sent',
    triggered_by: currentUser?.id || null,
    sent_at: nowIso,
    metadata: {
      ...(typeof enrichedPayload.metadata === 'object' && enrichedPayload.metadata !== null
        ? enrichedPayload.metadata
        : {}),
      delivery_mode: deliveryMode,
      processed_at: nowIso
    }
  };

  const { data: insertedNotif, error: insertErr } = await supabase
    .from('parent_notifications')
    .insert(insertPayload)
    .select('*')
    .single();

  if (insertErr) {
    const errMsg = String(insertErr.message || '').toLowerCase();
    const isRlsDenied =
      insertErr.code === '42501' ||
      errMsg.includes('row-level security') ||
      errMsg.includes('insufficient_privilege');

    if (isRlsDenied && waUrl) {
      return {
        ok: true,
        mode: 'whatsapp_web_only',
        notificationLogged: false,
        recipient_phone: recipientPhone,
        whatsapp_url: waUrl
      };
    }

    throw new Error(translateSupabaseError(insertErr, 'Gagal menyimpan notifikasi orang tua.'));
  }

  return {
    ok: true,
    mode: deliveryMode,
    notificationLogged: true,
    recipient_phone: recipientPhone,
    whatsapp_url: waUrl,
    notification: insertedNotif
  };
}
