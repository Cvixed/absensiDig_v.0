import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
};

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
        error: 'Hanya akun Tim IT (admin_it) yang berwenang menghapus akun pengguna.'
      });
    }

    const body = await req.json();
    const userId = String(body?.user_id || '').trim();

    if (!userId) {
      return jsonResponse(400, { ok: false, error: 'Parameter user_id wajib diisi.' });
    }

    if (userId === user.id) {
      return jsonResponse(400, {
        ok: false,
        error: 'Akun yang sedang Anda gunakan untuk login tidak dapat dihapus sendiri.'
      });
    }

    const { error: deleteErr } = await adminClient.auth.admin.deleteUser(userId);
    if (deleteErr) {
      // Jika sudah tidak ada di auth.users namun masih tersisa di profiles, bersihkan profiles
      if (String(deleteErr.message || '').toLowerCase().includes('not found')) {
        const { error: profDelErr } = await adminClient
          .from('profiles')
          .delete()
          .eq('id', userId);
        if (profDelErr) {
          return jsonResponse(400, {
            ok: false,
            error: profDelErr.message || 'Gagal menghapus profil akun.'
          });
        }
        return jsonResponse(200, { ok: true, deleted_user_id: userId, auth_deleted: false });
      }

      return jsonResponse(400, {
        ok: false,
        error: deleteErr.message || 'Gagal menghapus akun dari Supabase Auth.'
      });
    }

    return jsonResponse(200, {
      ok: true,
      deleted_user_id: userId,
      auth_deleted: true
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Terjadi kesalahan internal pada server.';
    return jsonResponse(500, { ok: false, error: message });
  }
});
