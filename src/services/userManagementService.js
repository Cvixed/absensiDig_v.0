import { requireSupabase } from '../lib/supabaseClient';
import { translateSupabaseError } from './errorTranslator';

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
 * (menggunakan Auth Admin API di server-side agar `app_metadata.role` terjaga).
 */
export async function createUserViaEdgeFunction(payload) {
  const supabase = requireSupabase();
  const { data, error } = await supabase.functions.invoke('admin-create-user', {
    body: payload
  });

  if (error) {
    throw new Error(
      translateSupabaseError(
        error,
        'Gagal memanggil Edge Function admin-create-user. Pastikan fungsi sudah di-deploy.'
      )
    );
  }

  if (data && data.ok === false) {
    throw new Error(data.error || 'Gagal membuat akun pengguna baru.');
  }

  return data;
}

/**
 * Memperbarui profil akun beserta penugasan kelas (`class_teachers`)
 * atau relasi anak (`student_parents`) oleh `admin_it`.
 */
export async function updateUserProfileAndAssignments(
  profileId,
  profilePatch,
  { classIds = null, studentIds = null } = {}
) {
  const supabase = requireSupabase();

  const { data: updatedProfile, error: profileErr } = await supabase
    .from('profiles')
    .update({
      full_name: profilePatch.full_name,
      phone: profilePatch.phone || null,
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

  return updatedProfile;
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
