import { supabase } from './supabaseClient';

const apiDriver = (import.meta.env.VITE_API_DRIVER || 'supabase').trim().toLowerCase();
const laravelBaseUrl = (import.meta.env.VITE_LARAVEL_API_URL || '').trim().replace(/\/+$/, '');

export const isLaravelApiConfigured = Boolean(laravelBaseUrl);
export const isLaravelDriverActive = apiDriver === 'laravel' && isLaravelApiConfigured;

async function getBearerHeaders(extraHeaders = {}) {
  const headers = {
    Accept: 'application/json',
    ...extraHeaders
  };

  if (supabase) {
    const {
      data: { session }
    } = await supabase.auth.getSession();
    if (session?.access_token) {
      headers.Authorization = `Bearer ${session.access_token}`;
    }
  }

  return headers;
}

/**
 * Mengirim permintaan JSON terautentikasi ke Laravel Backend API (/api/v1/...)
 * dengan meneruskan Bearer access token sesi Supabase pengguna saat ini.
 */
export async function laravelRequest(path, { method = 'GET', body = null, headers = {} } = {}) {
  if (!laravelBaseUrl) {
    throw new Error(
      'VITE_LARAVEL_API_URL belum dikonfigurasi pada file .env frontend.'
    );
  }

  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;

  const finalHeaders = await getBearerHeaders(
    isFormData || body === null
      ? headers
      : { 'Content-Type': 'application/json', ...headers }
  );

  const response = await fetch(`${laravelBaseUrl}${normalizedPath}`, {
    method,
    headers: finalHeaders,
    body: body === null ? undefined : isFormData ? body : JSON.stringify(body)
  });

  const contentType = response.headers.get('content-type') || '';
  const payload = contentType.includes('application/json') ? await response.json() : null;

  if (!response.ok) {
    throw new Error(payload?.message || `Permintaan API gagal (${response.status}).`);
  }

  return payload;
}

/**
 * Mengunduh file biner (seperti PDF Rapor Kehadiran Siswa) dari Laravel Backend API.
 */
export async function downloadLaravelFile(path, fallbackFilename = 'dokumen.pdf') {
  if (!laravelBaseUrl) {
    throw new Error('VITE_LARAVEL_API_URL belum dikonfigurasi pada file .env frontend.');
  }

  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const headers = await getBearerHeaders({ Accept: '*/*' });

  const response = await fetch(`${laravelBaseUrl}${normalizedPath}`, {
    method: 'GET',
    headers
  });

  if (!response.ok) {
    let message = `Gagal mengunduh berkas (${response.status}).`;
    try {
      const errJson = await response.json();
      if (errJson?.message) message = errJson.message;
    } catch {
      // Abaikan parsing non-JSON
    }
    throw new Error(message);
  }

  const blob = await response.blob();
  const disposition = response.headers.get('content-disposition') || '';
  const match = disposition.match(/filename="?([^";]+)"?/i);
  const filename = match?.[1] || fallbackFilename;

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);

  return filename;
}
