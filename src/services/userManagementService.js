import { requireSupabase, createEphemeralAuthClient } from '../lib/supabaseClient';
import { translateSupabaseError, isEdgeFunctionUnavailable } from './errorTranslator';
import { normalizeWhatsAppPhone } from '../utils/whatsapp';

/**
 * Menentukan apakah error berasal dari fungsi RPC PostgreSQL yang belum di-deploy.
 */
function isMissingRpcFunction(error) {
  if (!error) return false;
  const msg = String(error?.message || '').toLowerCase();
  return (
    error?.code === '42883' ||
    error?.code === 'PGRST202' ||
    msg.includes('could not find the function') ||
    msg.includes('does not exist')
  );
}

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
      .select(
        'id, student_id, parent_id, relationship, students:student_id (id, nis, full_name, emergency_contact_name, emergency_contact_phone)'
      )
  ]);

  if (profilesRes.error) {
    throw new Error(translateSupabaseError(profilesRes.error, 'Gagal memuat daftar pengguna.'));
  }

  // Sinkronkan nomor WA orang tua ke students.emergency_contact_phone bila masih kosong
  // agar role UKS otomatis mendeteksi kontak orang tua tanpa input ulang.
  const backfillPromises = [];
  (profilesRes.data || []).forEach((p) => {
    if (p.role !== 'orang_tua' || !p.is_active) return;
    const cleanPhone = normalizeWhatsAppPhone(p.phone);
    if (!cleanPhone) return;
    const missingStudentIds = (studentParentsRes.data || [])
      .filter(
        (sp) =>
          sp.parent_id === p.id &&
          sp.students?.id &&
          !normalizeWhatsAppPhone(sp.students.emergency_contact_phone)
      )
      .map((sp) => sp.students.id);

    if (missingStudentIds.length > 0) {
      backfillPromises.push(
        supabase
          .from('students')
          .update({
            emergency_contact_name: p.full_name || 'Orang Tua/Wali',
            emergency_contact_phone: cleanPhone
          })
          .in('id', missingStudentIds)
      );
    }
  });
  if (backfillPromises.length > 0) {
    await Promise.allSettled(backfillPromises);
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

  // Jika migrasi RPC 0008 atau 0010 sudah diterapkan, konfirmasi email & sinkronkan role di auth.users
  let rpcConfirmed = false;
  try {
    const { data: rpcRes, error: rpcErr } = await supabase.rpc('admin_confirm_and_sync_user', {
      p_user_id: createdUser.id,
      p_role: profilePayload.role
    });
    if (!rpcErr && rpcRes?.ok) {
      rpcConfirmed = true;
    } else if (rpcErr && isMissingRpcFunction(rpcErr)) {
      const { data: credRes, error: credErr } = await supabase.rpc('admin_update_user_credentials', {
        p_user_id: createdUser.id,
        p_role: profilePayload.role
      });
      if (!credErr && credRes?.ok) {
        rpcConfirmed = true;
      }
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
  { classIds = null, studentIds = null, newPassword = null } = {}
) {
  const supabase = requireSupabase();
  const cleanPhone = normalizeWhatsAppPhone(profilePatch.phone);
  const cleanPassword = newPassword ? String(newPassword) : '';

  if (cleanPassword && cleanPassword.length < 8) {
    throw new Error('Kata sandi baru minimal 8 karakter.');
  }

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

      if (cleanPhone) {
        await supabase
          .from('students')
          .update({
            emergency_contact_name: profilePatch.full_name || 'Orang Tua/Wali',
            emergency_contact_phone: cleanPhone
          })
          .in('id', studentIds);
      }
    }
  }

  let passwordUpdated = false;
  let passwordUpdateRequiresBackend = false;

  // 1. Sinkronkan role & password ke auth.users via Edge Function `admin-update-user`
  let edgeUpdated = false;
  try {
    const body = { user_id: profileId, role: profilePatch.role };
    if (cleanPassword) {
      body.password = cleanPassword;
    }
    const { data: fnData, error: fnErr } = await supabase.functions.invoke('admin-update-user', {
      body
    });
    if (!fnErr && fnData?.ok !== false) {
      edgeUpdated = true;
      if (cleanPassword) passwordUpdated = true;
    } else if (fnData?.ok === false && fnData?.error) {
      throw new Error(fnData.error);
    } else if (fnErr && !isEdgeFunctionUnavailable(fnErr) && cleanPassword) {
      throw new Error(translateSupabaseError(fnErr, 'Gagal memperbarui akun pengguna.'));
    }
  } catch (err) {
    if (!isEdgeFunctionUnavailable(err) && cleanPassword) {
      throw err;
    }
    edgeUpdated = false;
  }

  // 2. Fallback RPC `admin_update_user_credentials` (0010) agar role & password tersimpan langsung di auth.users
  if (!edgeUpdated) {
    let rpcCredentialsSynced = false;
    try {
      const { data: credData, error: credErr } = await supabase.rpc(
        'admin_update_user_credentials',
        {
          p_user_id: profileId,
          p_role: profilePatch.role,
          p_password: cleanPassword || null
        }
      );
      if (!credErr && credData?.ok) {
        rpcCredentialsSynced = true;
        if (cleanPassword && credData.password_updated) {
          passwordUpdated = true;
        }
      } else if (credData?.ok === false && credData?.error) {
        throw new Error(credData.error);
      } else if (credErr && !isMissingRpcFunction(credErr)) {
        throw new Error(translateSupabaseError(credErr, 'Gagal memperbarui kredensial akun pengguna.'));
      }
    } catch (credEx) {
      if (!isMissingRpcFunction(credEx)) {
        throw credEx;
      }
    }

    if (!rpcCredentialsSynced) {
      try {
        await supabase.rpc('admin_confirm_and_sync_user', {
          p_user_id: profileId,
          p_role: profilePatch.role
        });
      } catch {
        // Abaikan jika RPC 0008 juga belum diterapkan
      }
    }
  }

  // 3. Jika kata sandi diisi namun belum terbarui di auth.users
  if (cleanPassword && !passwordUpdated) {
    const {
      data: { user: currentAuthUser }
    } = await supabase.auth.getUser();

    if (currentAuthUser?.id === profileId) {
      const { error: pwdErr } = await supabase.auth.updateUser({
        password: cleanPassword
      });
      if (pwdErr) {
        throw new Error(translateSupabaseError(pwdErr, 'Gagal memperbarui kata sandi Anda.'));
      }
      passwordUpdated = true;
    } else {
      passwordUpdateRequiresBackend = true;
    }
  }

  return {
    ...updatedProfile,
    passwordUpdated,
    passwordUpdateRequiresBackend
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

/**
 * Menghapus akun pengguna secara permanen oleh `admin_it`.
 * Urutan prioritas:
 * 1. Edge Function `admin-delete-user` (hapus `auth.users` + cascade `profiles` & relasi).
 * 2. RPC `admin_delete_user` (migrasi 0009, hapus `auth.users` + cascade `profiles`).
 * 3. Fallback RLS `public.profiles` DELETE (tetap memblokir login via `AuthContext` dan cascade relasi).
 */
export async function deleteUserAccount(profileId) {
  const supabase = requireSupabase();
  if (!profileId) {
    throw new Error('ID akun pengguna tidak valid.');
  }

  const {
    data: { user: currentAuthUser }
  } = await supabase.auth.getUser();

  if (currentAuthUser?.id && currentAuthUser.id === profileId) {
    throw new Error('Akun yang sedang Anda gunakan untuk login tidak dapat dihapus sendiri.');
  }

  // 1. Coba Edge Function `admin-delete-user`
  try {
    const { data, error } = await supabase.functions.invoke('admin-delete-user', {
      body: { user_id: profileId }
    });

    if (!error && data && data.ok !== false) {
      return {
        ok: true,
        deletedUserId: profileId,
        authDeleted: data.auth_deleted !== false,
        method: 'edge_function'
      };
    }

    if (data && data.ok === false && data.error) {
      throw new Error(data.error);
    }

    if (error && !isEdgeFunctionUnavailable(error)) {
      throw new Error(translateSupabaseError(error, 'Gagal menghapus akun pengguna.'));
    }
  } catch (invokeErr) {
    if (!isEdgeFunctionUnavailable(invokeErr)) {
      throw invokeErr;
    }
  }

  // 2. Coba RPC `admin_delete_user` (migrasi 0009)
  try {
    const { data: rpcData, error: rpcErr } = await supabase.rpc('admin_delete_user', {
      p_user_id: profileId
    });

    if (!rpcErr && rpcData && rpcData.ok !== false) {
      return {
        ok: true,
        deletedUserId: profileId,
        authDeleted: Boolean(rpcData.auth_deleted),
        method: 'rpc'
      };
    }

    if (rpcData && rpcData.ok === false && rpcData.error) {
      throw new Error(rpcData.error);
    }

    if (rpcErr && !isMissingRpcFunction(rpcErr)) {
      throw new Error(translateSupabaseError(rpcErr, 'Gagal menghapus akun pengguna.'));
    }
  } catch (rpcException) {
    if (!isMissingRpcFunction(rpcException)) {
      throw rpcException;
    }
  }

  // 3. Fallback hapus langsung dari `public.profiles` (mengandalkan policy `profiles_admin_it_all`)
  const { data: deletedRows, error: profileDelErr } = await supabase
    .from('profiles')
    .delete()
    .eq('id', profileId)
    .select('id');

  if (profileDelErr) {
    throw new Error(translateSupabaseError(profileDelErr, 'Gagal menghapus akun pengguna.'));
  }

  if (!Array.isArray(deletedRows) || deletedRows.length === 0) {
    throw new Error('Akun pengguna tidak ditemukan atau Anda tidak memiliki hak akses menghapusnya.');
  }

  return {
    ok: true,
    deletedUserId: profileId,
    authDeleted: false,
    method: 'profile_only'
  };
}
