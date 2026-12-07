/**
 * Menerjemahkan error PostgreSQL / Supabase RLS / Edge Functions
 * menjadi pesan yang ramah dan jelas bagi pengguna sekolah.
 */
export function translateSupabaseError(error, fallback = 'Terjadi kendala saat memproses data.') {
  if (!error) return fallback;

  const code = error.code || '';
  const msg = String(error.message || error.error_description || '').trim();
  const details = String(error.details || '').trim();
  const combined = `${msg} ${details}`.toLowerCase();

  // PostgreSQL check_violation (misal: alpa di hari libur atau jam pulang < jam masuk)
  if (code === '23514' || combined.includes('check_violation')) {
    if (combined.includes('hari libur')) {
      return msg || 'Tanggal yang dipilih merupakan hari libur akademik; siswa tidak dapat ditandai Alpa.';
    }
    if (combined.includes('chk_attendances_time_order')) {
      return 'Jam pulang (check-out) tidak boleh lebih awal dari jam masuk (check-in).';
    }
    return msg || 'Data tidak memenuhi aturan validasi sistem.';
  }

  // PostgreSQL insufficient_privilege / RLS violation
  if (
    code === '42501' ||
    combined.includes('insufficient_privilege') ||
    combined.includes('row-level security') ||
    combined.includes('permission denied')
  ) {
    if (combined.includes('uks')) {
      return 'Petugas UKS hanya diperbolehkan memperbarui catatan kesehatan dan status tindak lanjut UKS.';
    }
    if (combined.includes('row-level security')) {
      return 'Akses ditolak: akun Anda hanya dapat mengelola data sesuai peran dan kelas yang diampu.';
    }
    return msg || 'Anda tidak memiliki hak akses untuk melakukan perubahan ini.';
  }

  // Unique constraint violation
  if (code === '23505') {
    if (combined.includes('nisn')) return 'NISN tersebut sudah terdaftar pada siswa lain.';
    if (combined.includes('nis')) return 'NIS tersebut sudah terdaftar pada siswa lain.';
    if (combined.includes('nip')) return 'NIP tersebut sudah digunakan oleh akun lain.';
    if (combined.includes('email')) return 'Email tersebut sudah terdaftar.';
    if (combined.includes('uq_attendances_student_date')) {
      return 'Absensi siswa untuk tanggal ini sudah tercatat.';
    }
    return 'Data yang sama sudah terdaftar di sistem.';
  }

  // No rows returned / not found
  if (code === 'PGRST116' || code === 'P0002' || combined.includes('no_data_found')) {
    return msg || 'Data yang diminta tidak ditemukan atau di luar jangkauan akses Anda.';
  }

  // Auth & Edge Function messages
  if (combined.includes('invalid login credentials')) {
    return 'Email atau kata sandi yang Anda masukkan salah.';
  }
  if (combined.includes('email not confirmed')) {
    return 'Email akun belum terkonfirmasi. Periksa kotak masuk email untuk tautan verifikasi, atau minta Tim IT menonaktifkan "Confirm email" di Supabase Auth / mengonfirmasi akun.';
  }
  if (
    combined.includes('email rate limit exceeded') ||
    combined.includes('over_email_send_rate_limit')
  ) {
    return 'Batas pengiriman email verifikasi Supabase tercapai (~2–4 email/jam). Matikan "Confirm email" di Authentication → Providers → Email atau deploy Edge Function admin-create-user.';
  }
  if (
    combined.includes('over_request_rate_limit') ||
    combined.includes('too many requests')
  ) {
    return 'Terlalu banyak permintaan dalam waktu singkat. Silakan tunggu beberapa saat lalu coba lagi.';
  }
  if (
    combined.includes('already registered') ||
    combined.includes('already been registered')
  ) {
    return 'Email sekolah tersebut sudah terdaftar pada akun lain.';
  }
  if (combined.includes('failed to send a request to the edge function')) {
    return 'Gagal terhubung ke Edge Function Supabase. Pastikan Edge Function terkait sudah di-deploy.';
  }

  return msg || fallback;
}

/**
 * Menentukan apakah error berasal dari Edge Function yang belum di-deploy / tidak terjangkau.
 */
export function isEdgeFunctionUnavailable(error) {
  if (!error) return false;
  const status = error?.context?.status;
  if (status === 404 || status === 502 || status === 503) return true;
  const msg = String(error?.message || '').toLowerCase();
  return (
    error?.name === 'FunctionsFetchError' ||
    msg.includes('failed to send') ||
    msg.includes('fetch') ||
    msg.includes('404') ||
    msg.includes('not found') ||
    msg.includes('edge function')
  );
}
