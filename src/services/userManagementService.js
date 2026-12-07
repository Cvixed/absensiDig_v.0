import { requireSupabase, createEphemeralAuthClient } from '../lib/supabaseClient';
import { translateSupabaseError, isEdgeFunctionUnavailable } from './errorTranslator';
import { normalizeWhatsAppPhone } from '../utils/whatsapp';

/**
 * Mengambil seluruh daftar akun pengguna (`public.profiles`) beserta
 * penugasan kelas (`class_teachers`) dan relasi anak (`student_parents`) untuk `admin_it`.
 */
export async function fetchUserDirectory() {
  const supabase = requireSupabase();

  const [profilesRes, classTeachersRes, studentParentsRes] = await Promise.all([
    supabase
      .from('profiles')
      .select('id, full_name, email, phone, role, nip, unit, is_active, created_at, updated_at')
      .order('created_at', { ascending: false }),
    supabase
      .from('class_teachers')
      .select('id, class_id, teacher_id, is_homeroom, classes:class_id (id, code, name, phase)'),
    supabase
      .from('student_parents')
      .select('id, student_id, parent_id, relationship, students:student_id (id, nis, full_name)')
  ]);

  if (profilesRes.error) {
    throw new Error(translateSupabaseError(profilesRes.error, 'Gagal memuat daftar pengguna.'));
  }

  const ctByTeacher = new Map();
  (classTeachersRes.data || []).forEach((row) => {
    const arr = ctByTeacher.get(row.teacher_id) || [];
    arr.push(row);
    ctByTeacher.set(row.teacher_id, arr);
  });

  const spByParent = new Map();
  (studentParentsRes.data || []).forEach((row) => {
    const arr = spByParent.get(row.parent_id) || [];
    arr.push(row);
    spByParent.set(row.parent_id, arr);
  });

  return (profilesRes.data || []).map((p) => ({
    ...p,
    classAssignments: ctByTeacher.get(p.id) || [],
    childLinks: spByParent.get(p.id) || []
  }));
}

/**
 * Membuat akun baru secara aman melalui Edge Function `admin-create-user`
 * atau fallback registrasi + update profil Admin IT (+ RPC konfirmasi bila tersedia).
 */
export async function createUserViaEdgeFunction(payload) {
  const supabase = requireSupabase();
  const cleanEmail = String(payload?.email || '').trim().toLowerCase();
  const cleanPhone = normalizeWhatsAppPhone(payload?.phone);

  try {
    const { data, error } = await supabase.functions.invoke('admin-create-user', {
      body: { ...payload, email: cleanEmail, phone: cleanPhone }
    });

    if (!error && data && data.ok !== false) {
      return { ...data, needsEmailConfirmation: false };
    }

    if (data && data.ok === false && data.error) {
      throw new Error(data.error);
    }

    if (!isEdgeFunctionUnavailable(error)) {
      throw new Error(translateSupabaseError(error, 'Gagal membuat akun pengguna baru.'));
    }
  } catch (invokeErr) {
    if (!isEdgeFunctionUnavailable(invokeErr)) {
      throw invokeErr;
    }
  }

  // Fallback saat Edge Function belum di-deploy: signUp via client non-persisten + upsert profil oleh Admin IT
  const ephemeral = createEphemeralAuthClient();
  const { data: signUpData, error: signUpErr } = await ephemeral.auth.signUp({
    email: cleanEmail,
    password: String(payload?.password || ''),
    options: {
      data: {
        full_name: String(payload?.full_name || '').trim()
      }
    }
  });

  if (signUpErr) {
    throw new Error(translateSupabaseError(signUpErr, 'Gagal mendaftarkan akun pengguna baru.'));
  }

  const createdUser = signUpData?.user;
  if (!createdUser?.id) {
    throw new Error('Gagal membuat akun pengguna baru. Silakan periksa email dan kata sandi.');
  }

  if (Array.isArray(createdUser.identities) && createdUser.identities.length === 0) {
    throw new Error(`Email "${cleanEmail}" sudah terdaftar sebelumnya.`);
  }

  // Beri jeda singkat agar trigger database selesai membuat baris awal profiles
  await new Promise((resolve) => setTimeout(resolve, 350));

  const profilePayload = {
    id: createdUser.id,
    email: cleanEmail,
    full_name: String(payload?.full_name || '').trim(),
    phone: cleanPhone,
    nip: payload?.nip ? String(payload.nip).trim() : null,
    unit: payload?.unit ? String(payload.unit).trim() : null,
    role: payload?.role || 'orang_tua',
    is_active: payload?.is_active !== false
  };

  const { error: upsertErr } = await supabase
    .from('profiles')
    .upsert(profilePayload, { onConflict: 'id' });

  if (upsertErr) {
    throw new Error(translateSupabaseError(upsertErr, 'Akun dibuat, namun gagal menyimpan profil peran.'));
  }

  const classIds =
    profilePayload.role === 'tim_kelas' && Array.isArray(payload?.class_ids)
      ? payload.class_ids
      : [];
  const studentIds =
    profilePayload.role === 'orang_tua' && Array.isArray(payload?.student_ids)
      ? payload.student_ids
      : [];

  await updateUserProfileAndAssignments(
    createdUser.id,
    profilePayload,
    { classIds, studentIds }
  );

  // Jika migrasi RPC 0008 sudah diterapkan, konfirmasi email & sinkronkan role di auth.users
  let rpcConfirmed = false;
  try {
    const { data: rpcRes, error: rpcErr } = await supabase.rpc('admin_confirm_and_sync_user', {
      p_user_id: createdUser.id,
      p_role: profilePayload.role
    });
    if (!rpcErr && rpcRes?.ok) {
      rpcConfirmed = true;
    }
  } catch {
    rpcConfirmed = false;
  }

  const isConfirmed = Boolean(
    signUpData?.session || createdUser?.email_confirmed_at || rpcConfirmed
  );

  return {
    ok: true,
    user: createdUser,
    needsEmailConfirmation: !isConfirmed
  };
}

/**
 * Memperbarui profil akun beserta penugasan kelas (`class_teachers`)
 * atau relasi anak (`student_parents`) oleh `admin_it`.
 */
export async function updateUserProfileAndAssignments(
  profileId,
  profilePatch,
  { classIds = null, studentIds = null, newPassword = null, userEmail = null } = {}
) {
  const supabase = requireSupabase();
  const cleanPhone = normalizeWhatsAppPhone(profilePatch.phone);

  const { data: updatedProfile, error: profileErr } = await supabase
    .from('profiles')
    .update({
      full_name: profilePatch.full_name,
      phone: cleanPhone,
      nip: profilePatch.nip || null,
      unit: profilePatch.unit || null,
      role: profilePatch.role,
      is_active: profilePatch.is_active
    })
    .eq('id', profileId)
    .select('*')
    .single();

  if (profileErr) {
    throw new Error(translateSupabaseError(profileErr, 'Gagal memperbarui profil pengguna.'));
  }

  if (Array.isArray(classIds)) {
    const { error: delErr } = await supabase
      .from('class_teachers')
      .delete()
      .eq('teacher_id', profileId);
    if (delErr) {
      throw new Error(translateSupabaseError(delErr, 'Gagal memperbarui penugasan kelas guru.'));
    }

    if (profilePatch.role === 'tim_kelas' && classIds.length > 0) {
      const insertRows = classIds.map((cid, idx) => ({
        class_id: cid,
        teacher_id: profileId,
        is_homeroom: idx === 0
      }));
      const { error: insErr } = await supabase.from('class_teachers').insert(insertRows);
      if (insErr) {
        throw new Error(translateSupabaseError(insErr, 'Gagal menyimpan penugasan kelas baru.'));
      }
    }
  }

  if (Array.isArray(studentIds)) {
    const { error: delSpErr } = await supabase
      .from('student_parents')
      .delete()
      .eq('parent_id', profileId);
    if (delSpErr) {
      throw new Error(translateSupabaseError(delSpErr, 'Gagal memperbarui relasi siswa orang tua.'));
    }

    if (profilePatch.role === 'orang_tua' && studentIds.length > 0) {
      const parentRows = studentIds.map((sid) => ({
        student_id: sid,
        parent_id: profileId,
        relationship: 'wali',
        is_primary_contact: true,
        receive_whatsapp: true
      }));
      const { error: insSpErr } = await supabase.from('student_parents').insert(parentRows);
      if (insSpErr) {
        throw new Error(translateSupabaseError(insSpErr, 'Gagal menautkan anak ke akun orang tua.'));
      }
    }
  }

  let passwordUpdated = false;
  let passwordResetEmailSent = false;

  // Sinkronkan role (dan password bila diisi) ke auth.users via Edge Function atau RPC bila tersedia
  let edgeUpdated = false;
  try {
    const body = { user_id: profileId, role: profilePatch.role };
    if (newPassword && String(newPassword).length >= 8) {
      body.password = String(newPassword);
    }
    const { data: fnData, error: fnErr } = await supabase.functions.invoke('admin-update-user', {
      body
    });
    if (!fnErr && fnData?.ok !== false) {
      edgeUpdated = true;
      if (body.password) passwordUpdated = true;
    } else if (fnErr && !isEdgeFunctionUnavailable(fnErr) && body.password) {
      throw new Error(translateSupabaseError(fnErr, 'Gagal memperbarui akun pengguna.'));
    }
  } catch (err) {
    if (!isEdgeFunctionUnavailable(err) && newPassword) {
      throw err;
    }
    edgeUpdated = false;
  }

  if (!edgeUpdated) {
    try {
      await supabase.rpc('admin_confirm_and_sync_user', {
        p_user_id: profileId,
        p_role: profilePatch.role
      });
    } catch {
      // Abaikan jika RPC 0008 belum diterapkan
    }
  }

  if (newPassword && String(newPassword).length >= 8 && !passwordUpdated) {
    const {
      data: { user: currentAuthUser }
    } = await supabase.auth.getUser();

    if (currentAuthUser?.id === profileId) {
      const { error: pwdErr } = await supabase.auth.updateUser({
        password: String(newPassword)
      });
      if (pwdErr) {
        throw new Error(translateSupabaseError(pwdErr, 'Gagal memperbarui kata sandi Anda.'));
      }
      passwordUpdated = true;
    } else if (!edgeUpdated && userEmail) {
      const { error: resetErr } = await supabase.auth.resetPasswordForEmail(userEmail);
      if (resetErr) {
        throw new Error(
          translateSupabaseError(
            resetErr,
            'Profil disimpan, namun gagal mengirim tautan atur ulang kata sandi.'
          )
        );
      }
      passwordResetEmailSent = true;
    }
  }

  return {
    ...updatedProfile,
    passwordUpdated,
    passwordResetEmailSent
  };
}

/**
 * Mengaktifkan / menonaktifkan akun di `public.profiles`.
 */
export async function toggleUserActiveStatus(profileId, nextIsActive) {
  const supabase = requireSupabase();
  const { data, error } = await supabase
    .from('profiles')
    .update({ is_active: nextIsActive })
    .eq('id', profileId)
    .select('*')
    .single();

  if (error) {
    throw new Error(translateSupabaseError(error, 'Gagal mengubah status keaktifan akun.'));
  }
  return data;
}
