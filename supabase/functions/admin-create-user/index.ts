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

    // 1. Verifikasi JWT pemanggil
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

    // 2. Pastikan pemanggil adalah admin_it aktif
    const adminClient = createClient(supabaseUrl, serviceRoleKey);
    const { data: callerProfile, error: callerErr } = await adminClient
      .from('profiles')
      .select('id, role, is_active')
      .eq('id', user.id)
      .single();

    if (callerErr || !callerProfile || !callerProfile.is_active || callerProfile.role !== 'admin_it') {
      return jsonResponse(403, {
        ok: false,
        error: 'Hanya akun Tim IT (admin_it) yang berwenang membuat pengguna baru.'
      });
    }

    // 3. Validasi input pembuatan akun
    const body = await req.json();
    const email = String(body?.email || '').trim().toLowerCase();
    const password = String(body?.password || '');
    const full_name = String(body?.full_name || '').trim();
    const role = String(body?.role || '').trim();
    const rawPhone = body?.phone ? String(body.phone).replace(/\D/g, '') : '';
    const phone = rawPhone
      ? rawPhone.startsWith('0')
        ? `62${rawPhone.slice(1)}`
        : rawPhone.startsWith('8')
        ? `62${rawPhone}`
        : rawPhone
      : null;
    const nip = body?.nip ? String(body.nip).trim() : null;
    const unit = body?.unit ? String(body.unit).trim() : null;
    const is_active = body?.is_active !== false;
    const class_ids: string[] = Array.isArray(body?.class_ids) ? body.class_ids : [];
    const student_ids: string[] = Array.isArray(body?.student_ids) ? body.student_ids : [];

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return jsonResponse(400, { ok: false, error: 'Format email tidak valid.' });
    }
    if (password.length < 8) {
      return jsonResponse(400, { ok: false, error: 'Kata sandi minimal 8 karakter.' });
    }
    if (!full_name) {
      return jsonResponse(400, { ok: false, error: 'Nama lengkap wajib diisi.' });
    }
    if (!VALID_ROLES.has(role)) {
      return jsonResponse(400, { ok: false, error: `Role "${role}" tidak valid.` });
    }

    // 4. Buat user via Auth Admin API dengan app_metadata.role (aman dari privilege escalation)
    const { data: createdAuth, error: createErr } = await adminClient.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      app_metadata: { role },
      user_metadata: { full_name }
    });

    if (createErr || !createdAuth?.user) {
      return jsonResponse(400, {
        ok: false,
        error: createErr?.message || 'Gagal membuat user baru di Supabase Auth.'
      });
    }

    const newUserId = createdAuth.user.id;

    // 5. Lengkapi baris public.profiles (trigger on_auth_user_created sudah membuatnya)
    const { data: updatedProfile, error: profileUpdateErr } = await adminClient
      .from('profiles')
      .upsert(
        {
          id: newUserId,
          full_name,
          email,
          phone,
          role,
          nip,
          unit,
          is_active
        },
        { onConflict: 'id' }
      )
      .select('*')
      .single();

    if (profileUpdateErr) {
      // Rollback auth user bila profil gagal disimpan (misal NIP duplikat)
      await adminClient.auth.admin.deleteUser(newUserId);
      return jsonResponse(400, {
        ok: false,
        error: `Gagal menyimpan profil pengguna: ${profileUpdateErr.message}`
      });
    }

    // 6. Penugasan kelas untuk tim_kelas atau relasi anak untuk orang_tua
    if (role === 'tim_kelas' && class_ids.length > 0) {
      const classRows = class_ids.map((cid, idx) => ({
        class_id: cid,
        teacher_id: newUserId,
        is_homeroom: idx === 0
      }));
      const { error: ctErr } = await adminClient
        .from('class_teachers')
        .upsert(classRows, { onConflict: 'class_id,teacher_id' });
      if (ctErr) {
        return jsonResponse(400, {
          ok: false,
          error: `Akun dibuat, namun gagal menautkan kelas ampu: ${ctErr.message}`
        });
      }
    }

    if (role === 'orang_tua' && student_ids.length > 0) {
      const parentRows = student_ids.map((sid) => ({
        student_id: sid,
        parent_id: newUserId,
        relationship: 'wali',
        is_primary_contact: true,
        receive_whatsapp: true
      }));
      const { error: spErr } = await adminClient
        .from('student_parents')
        .upsert(parentRows, { onConflict: 'student_id,parent_id' });
      if (spErr) {
        return jsonResponse(400, {
          ok: false,
          error: `Akun dibuat, namun gagal menautkan data siswa: ${spErr.message}`
        });
      }
    }

    return jsonResponse(201, {
      ok: true,
      user: createdAuth.user,
      profile: updatedProfile
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Terjadi kesalahan internal pada server.';
    return jsonResponse(500, { ok: false, error: message });
  }
});
