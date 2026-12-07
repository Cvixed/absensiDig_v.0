import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
};

const VALID_ROLES = new Set([
  'admin_it',
  'admin_tu',
  'manajemen',
  'tim_kelas',
  'keuangan',
  'uks',
  'orang_tua'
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

    const userClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } }
    });
    const {
      data: { user },
      error: authError
    } = await userClient.auth.getUser();

    if (authError || !user) {
      return jsonResponse(401, { ok: false, error: 'Sesi login tidak valid.' });
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey);
    const { data: callerProfile, error: callerErr } = await adminClient
      .from('profiles')
      .select('id, role, is_active')
      .eq('id', user.id)
      .single();

    if (callerErr || !callerProfile || !callerProfile.is_active || callerProfile.role !== 'admin_it') {
      return jsonResponse(403, {
        ok: false,
        error: 'Hanya akun Tim IT (admin_it) yang berwenang memperbarui akun pengguna.'
      });
    }

    const body = await req.json();
    const userId = String(body?.user_id || '').trim();
    const role = body?.role ? String(body.role).trim() : null;
    const password = body?.password ? String(body.password) : null;

    if (!userId) {
      return jsonResponse(400, { ok: false, error: 'Parameter user_id wajib diisi.' });
    }
    if (role && !VALID_ROLES.has(role)) {
      return jsonResponse(400, { ok: false, error: `Role "${role}" tidak valid.` });
    }
    if (password && password.length < 8) {
      return jsonResponse(400, { ok: false, error: 'Kata sandi baru minimal 8 karakter.' });
    }

    const updatePayload: Record<string, unknown> = {
      email_confirm: true
    };
    if (role) {
      updatePayload.app_metadata = { role };
    }
    if (password) {
      updatePayload.password = password;
    }

    const { data: updatedAuth, error: updateErr } = await adminClient.auth.admin.updateUserById(
      userId,
      updatePayload
    );

    if (updateErr || !updatedAuth?.user) {
      return jsonResponse(400, {
        ok: false,
        error: updateErr?.message || 'Gagal memperbarui pengguna di Supabase Auth.'
      });
    }

    return jsonResponse(200, {
      ok: true,
      user: updatedAuth.user
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Terjadi kesalahan internal pada server.';
    return jsonResponse(500, { ok: false, error: message });
  }
});
