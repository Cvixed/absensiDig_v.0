import { AUTH_ACCOUNTS } from '../constants/authAccounts';

const AUTH_STORAGE_KEY = 'sihadir_auth_session_v1';

/**
 * Memverifikasi kredensial berdasarkan Email Sekolah atau NIP dan Kata Sandi,
 * serta memastikan akun sesuai dengan peran yang dipilih.
 */
export function authenticateCredentials({ selectedRoleId, identifier, password }) {
  const cleanId = (identifier || '').trim().toLowerCase();
  const cleanPass = password || '';

  if (!cleanId) {
    return { ok: false, error: 'Masukkan Email Sekolah atau NIP terlebih dahulu.' };
  }
  if (!cleanPass) {
    return { ok: false, error: 'Masukkan kata sandi Anda.' };
  }

  const matchedAccount = AUTH_ACCOUNTS.find(
    (acc) => acc.email.toLowerCase() === cleanId || acc.nip.toLowerCase() === cleanId
  );

  if (!matchedAccount) {
    return {
      ok: false,
      error: 'Email Sekolah atau NIP tidak ditemukan dalam daftar akun terdaftar.'
    };
  }

  if (matchedAccount.password !== cleanPass) {
    return {
      ok: false,
      error: 'Kata sandi yang Anda masukkan salah. Gunakan akun demo atau cek kembali sandi Anda.'
    };
  }

  if (selectedRoleId && matchedAccount.roleId !== selectedRoleId) {
    return {
      ok: false,
      error: `Akun ini terdaftar sebagai peran "${matchedAccount.title}", bukan peran yang sedang dipilih.`
    };
  }

  const session = createSessionPayload(matchedAccount, 'credentials');
  return { ok: true, session, account: matchedAccount };
}

export function createSessionPayload(account, method = 'credentials') {
  return {
    roleId: account.roleId,
    name: account.name,
    email: account.email,
    nip: account.nip,
    loginMethod: method,
    loggedInAt: new Date().toISOString(),
    tokenPreview: `mock_${account.roleId}_${Math.random().toString(36).slice(2, 10)}`
  };
}

export function saveAuthSession(session) {
  try {
    localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(session));
  } catch {
    // Abaikan jika storage penuh atau diblokir browser
  }
}

export function loadAuthSession() {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !parsed.roleId) return null;
    const validAccount = AUTH_ACCOUNTS.find((a) => a.roleId === parsed.roleId);
    return validAccount ? parsed : null;
  } catch {
    return null;
  }
}

export function clearAuthSession() {
  try {
    localStorage.removeItem(AUTH_STORAGE_KEY);
  } catch {
    // Abaikan jika storage tidak tersedia
  }
}
