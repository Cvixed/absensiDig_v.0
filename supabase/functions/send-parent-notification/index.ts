import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
};

const ALLOWED_ROLES = new Set([
  'admin_it',
  'admin_tu',
  'manajemen',
  'keuangan',
  'tim_kelas',
  'uks'
]);

function jsonResponse(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' }
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return jsonResponse(405, { ok: false, error: 'Method tidak diizinkan.' });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY');
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

    if (!supabaseUrl || !supabaseAnonKey || !serviceRoleKey) {
      return jsonResponse(500, {
        ok: false,
        error: 'Konfigurasi environment Supabase pada Edge Function belum lengkap.'
      });
    }

    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return jsonResponse(401, { ok: false, error: 'Token otorisasi tidak ditemukan.' });
    }

    // 1. Verifikasi JWT pengguna pemanggil
    const userClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } }
    });
    const {
      data: { user },
      error: authError
    } = await userClient.auth.getUser();

    if (authError || !user) {
      return jsonResponse(401, { ok: false, error: 'Sesi login tidak valid atau kedaluwarsa.' });
    }

    // 2. Cek role & status aktif pemanggil di public.profiles
    const adminClient = createClient(supabaseUrl, serviceRoleKey);
    const { data: callerProfile, error: profileError } = await adminClient
      .from('profiles')
      .select('id, role, is_active, full_name')
      .eq('id', user.id)
      .single();

    if (profileError || !callerProfile || !callerProfile.is_active) {
      return jsonResponse(403, { ok: false, error: 'Profil pengguna tidak aktif atau tidak ditemukan.' });
    }

    if (!ALLOWED_ROLES.has(callerProfile.role)) {
      return jsonResponse(403, {
        ok: false,
        error: `Role "${callerProfile.role}" tidak diizinkan mengirim notifikasi orang tua.`
      });
    }

    const payload = await req.json();
    const {
      notification_id,
      student_id,
      parent_id = null,
      attendance_id = null,
      notification_type = 'weekly_report',
      channel = 'whatsapp',
      recipient_phone = null,
      title,
      message_body,
      metadata = {}
    } = payload || {};

    let targetRecord: Record<string, unknown> | null = null;

    if (notification_id) {
      const { data: existingNotif, error: fetchNotifErr } = await adminClient
        .from('parent_notifications')
        .select('*')
        .eq('id', notification_id)
        .single();

      if (fetchNotifErr || !existingNotif) {
        return jsonResponse(404, { ok: false, error: 'Data notifikasi tidak ditemukan.' });
      }
      targetRecord = existingNotif;
    } else {
      if (!student_id || !title || !message_body) {
        return jsonResponse(400, {
          ok: false,
          error: 'Parameter student_id, title, dan message_body wajib diisi.'
        });
      }

      if (callerProfile.role === 'uks' && notification_type !== 'health_notice') {
        return jsonResponse(403, {
          ok: false,
          error: 'Peran UKS hanya dapat mengirim notifikasi informasi kesehatan (health_notice).'
        });
      }

      // Validasi cakupan kelas untuk tim_kelas
      if (callerProfile.role === 'tim_kelas') {
        const { data: studentRow } = await adminClient
          .from('students')
          .select('id, class_id')
          .eq('id', student_id)
          .single();

        if (!studentRow) {
          return jsonResponse(404, { ok: false, error: 'Siswa tidak ditemukan.' });
        }

        const { data: assignment } = await adminClient
          .from('class_teachers')
          .select('id')
          .eq('class_id', studentRow.class_id)
          .eq('teacher_id', user.id)
          .maybeSingle();

        if (!assignment) {
          return jsonResponse(403, {
            ok: false,
            error: 'Tim Kelas hanya dapat mengirim notifikasi untuk siswa di kelas yang diampu.'
          });
        }
      }

      // Cari nomor telepon/parent otomatis bila tidak dikirim eksplisit
      const normalizePhone = (raw: string | null | undefined) => {
        if (!raw) return null;
        const digits = String(raw).replace(/\D/g, '');
        if (digits.length < 8) return null;
        if (digits.startsWith('0')) return `62${digits.slice(1)}`;
        if (digits.startsWith('8')) return `62${digits}`;
        return digits;
      };

      let resolvedPhone = normalizePhone(recipient_phone);
      let resolvedParentId = parent_id;

      if (!resolvedPhone || !resolvedParentId) {
        const { data: parentLinks } = await adminClient
          .from('student_parents')
          .select('parent_id, is_primary_contact, receive_whatsapp, profiles:parent_id(phone)')
          .eq('student_id', student_id)
          .order('is_primary_contact', { ascending: false });

        const links = Array.isArray(parentLinks) ? parentLinks : [];
        const withPhone = links
          .map((l) => ({
            link: l,
            phone: normalizePhone((l.profiles as { phone?: string } | null)?.phone)
          }))
          .filter((item) => Boolean(item.phone));

        const preferred =
          withPhone.find((item) => item.link.receive_whatsapp !== false && item.link.is_primary_contact) ||
          withPhone.find((item) => item.link.receive_whatsapp !== false) ||
          withPhone[0] ||
          null;

        if (preferred) {
          resolvedParentId = resolvedParentId || preferred.link.parent_id;
          resolvedPhone = resolvedPhone || preferred.phone;
        } else if (!resolvedParentId && links[0]?.parent_id) {
          resolvedParentId = links[0].parent_id;
        }

        if (!resolvedPhone) {
          const { data: studentFallback } = await adminClient
            .from('students')
            .select('emergency_contact_phone')
            .eq('id', student_id)
            .single();
          resolvedPhone = normalizePhone(studentFallback?.emergency_contact_phone);
        }
      }

      const { data: insertedNotif, error: insertErr } = await adminClient
        .from('parent_notifications')
        .insert({
          student_id,
          parent_id: resolvedParentId,
          attendance_id,
          notification_type,
          channel,
          recipient_phone: resolvedPhone,
          title,
          message_body,
          status: 'pending',
          triggered_by: user.id,
          metadata: {
            ...(typeof metadata === 'object' && metadata !== null ? metadata : {}),
            triggered_by_name: callerProfile.full_name,
            triggered_by_role: callerProfile.role
          }
        })
        .select('*')
        .single();

      if (insertErr || !insertedNotif) {
        return jsonResponse(400, {
          ok: false,
          error: insertErr?.message || 'Gagal mencatat antrean notifikasi orang tua.'
        });
      }

      targetRecord = insertedNotif;
    }

    const activeChannel = String(targetRecord.channel || 'whatsapp');
    const targetPhone = String(targetRecord.recipient_phone || '').trim();
    const waGatewayUrl = Deno.env.get('WA_GATEWAY_URL')?.trim();
    const waGatewayToken = Deno.env.get('WA_GATEWAY_TOKEN')?.trim();

    let nextStatus: 'sent' | 'failed' = 'sent';
    let sentAt: string | null = new Date().toISOString();
    let errorMessage: string | null = null;
    let deliveryMode: 'gateway' | 'dry_run' | 'portal' = 'portal';

    if (activeChannel === 'whatsapp') {
      if (!targetPhone) {
        nextStatus = 'failed';
        sentAt = null;
        errorMessage = 'Nomor WhatsApp orang tua / kontak darurat belum tersedia.';
        deliveryMode = waGatewayUrl ? 'gateway' : 'dry_run';
      } else if (waGatewayUrl) {
        deliveryMode = 'gateway';
        try {
          const gwResp = await fetch(waGatewayUrl, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              ...(waGatewayToken ? { Authorization: `Bearer ${waGatewayToken}` } : {})
            },
            body: JSON.stringify({
              to: targetPhone,
              phone: targetPhone,
              title: targetRecord.title,
              message: targetRecord.message_body,
              notification_id: targetRecord.id
            })
          });

          if (!gwResp.ok) {
            const errBody = await gwResp.text();
            nextStatus = 'failed';
            sentAt = null;
            errorMessage = `WA Gateway HTTP ${gwResp.status}: ${errBody.slice(0, 240)}`;
          }
        } catch (gwErr) {
          nextStatus = 'failed';
          sentAt = null;
          errorMessage = gwErr instanceof Error ? gwErr.message : 'Gagal menghubungi WA Gateway.';
        }
      } else {
        // Mode dry-run aman jika WA_GATEWAY_URL belum dikonfigurasi
        deliveryMode = 'dry_run';
      }
    }

    const updatedMeta = {
      ...((targetRecord.metadata as Record<string, unknown>) || {}),
      delivery_mode: deliveryMode,
      processed_at: new Date().toISOString()
    };

    const { data: updatedNotif, error: updateErr } = await adminClient
      .from('parent_notifications')
      .update({
        status: nextStatus,
        sent_at: sentAt,
        error_message: errorMessage,
        metadata: updatedMeta
      })
      .eq('id', targetRecord.id)
      .select('*')
      .single();

    if (updateErr) {
      return jsonResponse(500, {
        ok: false,
        error: `Pengiriman diproses (${nextStatus}), namun gagal memperbarui status log: ${updateErr.message}`
      });
    }

    return jsonResponse(nextStatus === 'failed' ? 502 : 200, {
      ok: nextStatus !== 'failed',
      mode: deliveryMode,
      notification: updatedNotif,
      error: errorMessage
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Terjadi kesalahan internal pada server.';
    return jsonResponse(500, { ok: false, error: message });
  }
});
