import { createClient } from '@supabase/supabase-js';

const rawSupabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim() || '';
const supabaseUrl = rawSupabaseUrl.replace(/\/rest\/v1\/?$/i, '').replace(/\/+$/, '');
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim() || '';

function validateSupabaseConfig(url, key) {
  if (!url || !key) {
    return 'VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY belum diisi pada file .env.';
  }

  let parsedUrl = null;
  try {
    parsedUrl = new URL(url);
  } catch {
    parsedUrl = null;
  }

  if (!parsedUrl || !['http:', 'https:'].includes(parsedUrl.protocol)) {
    return 'VITE_SUPABASE_URL tidak valid. Gunakan Project URL berawalan https:// (misal https://xxxx.supabase.co), bukan API key.';
  }

  const host = parsedUrl.hostname.toLowerCase();
  if (
    host.includes('sb_secret_') ||
    host.includes('sb_publishable_') ||
    host.includes('your-project-ref')
  ) {
    return 'VITE_SUPABASE_URL masih berisi API key atau placeholder, bukan Project URL asli. Salin Project URL dari Supabase Dashboard -> Project Settings -> Data API (format: https://<project-id>.supabase.co).';
  }

  if (key.startsWith('sb_secret_')) {
    return 'VITE_SUPABASE_ANON_KEY tidak boleh memakai key rahasia (sb_secret_...). Gunakan Publishable key (sb_publishable_...) atau anon key (eyJ...).';
  }

  return '';
}

export const supabaseConfigError = validateSupabaseConfig(supabaseUrl, supabaseAnonKey);

let clientInstance = null;
let runtimeInitError = supabaseConfigError;

if (!supabaseConfigError) {
  try {
    clientInstance = createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true
      }
    });
  } catch (err) {
    clientInstance = null;
    runtimeInitError = err?.message || 'Gagal menginisialisasi klien Supabase.';
  }
}

export const supabase = clientInstance;
export const isSupabaseConfigured = Boolean(clientInstance);
export const resolvedSupabaseConfigError = runtimeInitError;

/**
 * Mengembalikan instance Supabase client yang sudah terkonfigurasi
 * atau melempar pesan error yang jelas jika .env belum valid.
 */
export function requireSupabase() {
  if (!supabase) {
    throw new Error(
      resolvedSupabaseConfigError ||
        'Konfigurasi server data sekolah belum tersedia. Pastikan VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY sudah diisi dengan benar pada file .env.'
    );
  }
  return supabase;
}

/**
 * Membuat klien autentikasi sementara tanpa menyimpan sesi browser,
 * dipakai agar pembuatan akun pengguna baru tidak mengganti sesi Admin yang sedang aktif.
 */
export function createEphemeralAuthClient() {
  if (supabaseConfigError) {
    throw new Error(supabaseConfigError);
  }
  return createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
      storageKey: `binekas-ephemeral-${Date.now()}`
    }
  });
}
