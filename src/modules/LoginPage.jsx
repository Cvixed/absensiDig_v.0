import React, { useState } from 'react';
import {
  Eye,
  EyeOff,
  LogIn,
  AlertCircle,
  BookOpen,
  ChevronDown,
  Sparkles,
  Loader2,
  AlertTriangle,
  Info,
  Sun,
  Moon,
  ShieldCheck
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { LOGIN_ROLE_CARDS, getRoleConfig } from '../constants/schoolConfig';
import BinekasLogo from '../components/BinekasLogo';

// Akun demo sementara untuk semua 5 peran (hanya di halaman login)
const DEMO_ACCOUNTS_BY_ROLE = {
  orang_tua: { email: 'ortu.rafli@binekas.sch.id', password: 'Binekas2026!' },
  tim_kelas: { email: 'wali.5binangkit@binekas.sch.id', password: 'Binekas2026!' },
  uks: { email: 'uks@binekas.sch.id', password: 'Binekas2026!' },
  admin_it: { email: 'admin.it@binekas.sch.id', password: 'Binekas2026!' },
  manajemen: { email: 'manajemen@binekas.sch.id', password: 'Binekas2026!' }
};

const DEMO_EMAIL_SET = new Set(
  Object.values(DEMO_ACCOUNTS_BY_ROLE).map((acc) => acc.email.toLowerCase())
);

/**
 * Halaman Login Portal Kehadiran Sekolah Binekas berbasis Supabase Auth.
 */
export default function LoginPage({ onNotify }) {
  const { signIn, isConfigured, configError, authError, setAuthError } = useAuth();
  const { isDark, toggleTheme } = useTheme();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submittingMode, setSubmittingMode] = useState('');
  const [showRoleDrawer, setShowRoleDrawer] = useState(true);
  const [selectedRoleId, setSelectedRoleId] = useState('');
  const [showForgotHelp, setShowForgotHelp] = useState(false);

  const submitting = Boolean(submittingMode);

  const executeSignIn = async ({ loginEmail, loginPassword, expectedRole, mode }) => {
    if (!isConfigured || submitting) return;

    setSubmittingMode(mode);
    const res = await signIn({ email: loginEmail, password: loginPassword, expectedRole });
    setSubmittingMode('');

    if (res.ok && res.profile) {
      const roleCfg = getRoleConfig(res.profile.role);
      onNotify?.(
        'success',
        `Selamat Datang, ${res.profile.full_name}`,
        `Masuk sebagai ${roleCfg.label} (${res.profile.unit || 'Sekolah Binekas'}).`
      );
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    await executeSignIn({
      loginEmail: email,
      loginPassword: password,
      expectedRole: selectedRoleId,
      mode: 'manual'
    });
  };

  const handleQuickDemoLogin = async () => {
    if (!isConfigured || submitting) return;
    const targetRoleId = selectedRoleId && DEMO_ACCOUNTS_BY_ROLE[selectedRoleId]
      ? selectedRoleId
      : 'admin_it';
    const demoAccount = DEMO_ACCOUNTS_BY_ROLE[targetRoleId];

    setEmail(demoAccount.email);
    setPassword(demoAccount.password);
    setSelectedRoleId(targetRoleId);
    if (authError) setAuthError('');
    await executeSignIn({
      loginEmail: demoAccount.email,
      loginPassword: demoAccount.password,
      expectedRole: targetRoleId,
      mode: 'demo'
    });
  };

  const handleSelectRole = (roleCard) => {
    const nextRoleId = selectedRoleId === roleCard.roleId ? '' : roleCard.roleId;
    setSelectedRoleId(nextRoleId);

    const trimmedEmail = email.trim().toLowerCase();
    const canAutoFillDemo = !trimmedEmail || DEMO_EMAIL_SET.has(trimmedEmail);

    if (canAutoFillDemo) {
      if (nextRoleId && DEMO_ACCOUNTS_BY_ROLE[nextRoleId]) {
        setEmail(DEMO_ACCOUNTS_BY_ROLE[nextRoleId].email);
        setPassword(DEMO_ACCOUNTS_BY_ROLE[nextRoleId].password);
      } else {
        setEmail('');
        setPassword('');
      }
    }

    if (authError) setAuthError('');
  };

  return (
    <div className="relative min-h-screen bg-[#F8FAFC] text-[#1E293B] flex flex-col justify-center py-8 px-4 sm:px-6 overflow-hidden">
      {/* Aksen latar lembut khas Sekolah Binekas */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -top-28 -right-28 w-80 h-80 rounded-full bg-[#0099A8]/[0.06] blur-2xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -bottom-28 -left-28 w-80 h-80 rounded-full bg-[#76BC21]/[0.07] blur-2xl"
      />

      <div className="relative max-w-2xl w-full mx-auto space-y-5">
        {/* Header Identitas Sekolah Binekas */}
        <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-1">
          <BinekasLogo size="lg" showTagline />

          <div className="flex items-center gap-2 self-start sm:self-auto shrink-0">
            <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-white border border-slate-200 text-xs font-semibold text-slate-600 whitespace-nowrap">
              <BookOpen className="w-4 h-4 text-[#0099A8] shrink-0" aria-hidden="true" />
              <span>Portal Kehadiran SD • TA 2026/2027</span>
            </div>
            <button
              type="button"
              onClick={toggleTheme}
              aria-pressed={isDark}
              aria-label={isDark ? 'Ubah ke mode terang' : 'Ubah ke mode gelap'}
              title={isDark ? 'Mode Terang' : 'Mode Gelap'}
              className="p-2 rounded-full bg-white border border-slate-200 text-slate-600 dark:text-amber-300 hover:bg-slate-100 transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0099A8]"
            >
              {isDark ? (
                <Sun className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Moon className="w-4 h-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </header>

        {/* Peringatan jika .env Supabase belum dikonfigurasi atau tidak valid */}
        {!isConfigured && (
          <div
            role="alert"
            className="bg-[#F37021]/10 border border-[#F37021]/40 rounded-2xl p-4 flex items-start gap-3 text-xs sm:text-sm text-[#B54708]"
          >
            <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5 text-[#F37021]" aria-hidden="true" />
            <div className="space-y-1">
              <p className="font-bold">Konfigurasi Layanan Data Sekolah Belum Lengkap</p>
              {configError ? (
                <p className="leading-relaxed font-medium">{configError}</p>
              ) : null}
              <p className="leading-relaxed text-xs opacity-90">
                Mohon periksa konfigurasi environment portal sekolah sebelum melanjutkan login.
              </p>
            </div>
          </div>
        )}

        {/* Kartu Login Utama */}
        <main className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
          {/* Garis Aksen 5 Warna Sekolah Binekas */}
          <div className="grid grid-cols-5 h-1.5" aria-hidden="true">
            <div className="bg-[#76BC21]" />
            <div className="bg-[#F37021]" />
            <div className="bg-[#E31E24]" />
            <div className="bg-[#29ABE2]" />
            <div className="bg-[#0099A8]" />
          </div>

          <div className="p-6 sm:p-8 lg:p-10 space-y-6">
            <div className="space-y-1.5">
              <h1 className="font-display text-2xl sm:text-[28px] font-extrabold text-slate-900 tracking-tight">
                Masuk ke Portal Kehadiran
              </h1>
              <p className="text-sm text-slate-600 leading-relaxed">
                Gunakan Email dan kata sandi Anda. Hak akses modul dan kelas akan menyesuaikan
                peran akun secara otomatis.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Input Email */}
              <div>
                <label
                  htmlFor="login-email"
                  className="block text-xs sm:text-sm font-bold text-slate-700 mb-1.5"
                >
                  Email
                </label>
                <input
                  id="login-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (authError) setAuthError('');
                  }}
                  placeholder="nama@email.com"
                  autoComplete="username"
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white text-sm font-medium text-slate-800 placeholder:text-slate-400 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0099A8] focus-visible:border-[#0099A8]"
                />
              </div>

              {/* Input Kata Sandi */}
              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label
                    htmlFor="login-password"
                    className="block text-xs sm:text-sm font-bold text-slate-700"
                  >
                    Kata Sandi
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowForgotHelp((v) => !v)}
                    aria-expanded={showForgotHelp}
                    className="text-xs font-bold text-[#0099A8] hover:text-[#007E8B] hover:underline cursor-pointer rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0099A8]"
                  >
                    Lupa kata sandi?
                  </button>
                </div>

                <div className="relative">
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (authError) setAuthError('');
                    }}
                    placeholder="Masukkan kata sandi akun..."
                    autoComplete="current-password"
                    className="w-full pl-4 pr-12 py-3 rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white text-sm font-medium text-slate-800 placeholder:text-slate-400 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0099A8] focus-visible:border-[#0099A8]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0099A8]"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <Eye className="w-4 h-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              {showForgotHelp && (
                <div className="p-3.5 rounded-xl bg-[#0099A8]/[0.06] border border-[#0099A8]/25 text-xs text-slate-700 flex items-start gap-2.5">
                  <Info className="w-4 h-4 text-[#0099A8] shrink-0 mt-0.5" aria-hidden="true" />
                  <p className="leading-relaxed">
                    Hubungi Operator Tata Usaha atau Tim IT Sekolah Binekas untuk mengatur ulang kata
                    sandi akun Anda.
                  </p>
                </div>
              )}

              {/* Pesan Error */}
              {authError && (
                <div
                  role="alert"
                  className="p-3.5 rounded-xl bg-[#E31E24]/[0.07] border border-[#E31E24]/25 text-xs sm:text-sm text-[#B91C1C] font-semibold flex items-center gap-2.5"
                >
                  <AlertCircle className="w-4 h-4 text-[#E31E24] shrink-0" aria-hidden="true" />
                  <span>{authError}</span>
                </div>
              )}

              {/* Tombol Masuk Utama */}
              <button
                type="submit"
                disabled={!isConfigured || submitting}
                className="w-full py-3.5 px-5 rounded-xl bg-[#0099A8] hover:bg-[#007E8B] disabled:bg-slate-300 disabled:cursor-not-allowed active:scale-[0.99] text-white font-bold text-sm sm:text-base flex items-center justify-center gap-2 transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0099A8] focus-visible:ring-offset-2"
              >
                {submittingMode === 'manual' ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    <span>Memverifikasi Akun...</span>
                  </>
                ) : (
                  <>
                    <LogIn className="w-4 h-4" aria-hidden="true" />
                    <span>Masuk Sekarang</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleQuickDemoLogin}
                disabled={!isConfigured || submitting}
                className="w-full py-2.5 px-4 rounded-xl border border-[#0099A8]/35 bg-[#0099A8]/[0.07] hover:bg-[#0099A8]/[0.13] disabled:opacity-50 disabled:cursor-not-allowed active:scale-[0.99] text-[#006F7A] font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0099A8]"
              >
                {submittingMode === 'demo' ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    <span>Masuk Sekarang...</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                    <span>Gunakan Akun Demo Dulu</span>
                  </>
                )}
              </button>
            </form>

            {/* Panel Pilihan Peran Pengguna (5 Peran) */}
            <div className="pt-4 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowRoleDrawer((v) => !v)}
                aria-expanded={showRoleDrawer}
                className="w-full min-h-[42px] flex items-center justify-between gap-2 py-2 px-3 rounded-xl bg-[#F8FAFC] hover:bg-slate-100 border border-slate-200 text-xs font-bold text-slate-700 transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0099A8]"
              >
                <span className="inline-flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#0099A8]" aria-hidden="true" />
                  <span>Pilih Peran Pengguna (5 Peran)</span>
                </span>
                <ChevronDown
                  className={`w-4 h-4 text-slate-400 transition-transform ${
                    showRoleDrawer ? 'rotate-180 text-[#0099A8]' : ''
                  }`}
                  aria-hidden="true"
                />
              </button>

              {showRoleDrawer && (
                <div className="mt-3 space-y-2.5">
                  <p className="text-[11px] text-slate-500 px-1 leading-relaxed">
                    Pilih peran sesuai akun yang terdaftar di Manajemen Akun (opsional). Jika peran
                    dipilih, akun hanya dapat masuk apabila sesuai dengan perannya.
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {LOGIN_ROLE_CARDS.map((roleCard) => {
                      const roleCfg = getRoleConfig(roleCard.roleId);
                      const isSelected = selectedRoleId === roleCard.roleId;
                      return (
                        <button
                          key={roleCard.roleId}
                          type="button"
                          disabled={!isConfigured || submitting}
                          aria-pressed={isSelected}
                          onClick={() => handleSelectRole(roleCard)}
                          className={`text-left min-h-[60px] p-3.5 rounded-xl border transition active:scale-[0.99] disabled:opacity-50 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0099A8] ${
                            isSelected
                              ? 'border-[#0099A8] bg-[#0099A8]/[0.07] ring-1 ring-[#0099A8]'
                              : 'border-slate-200 bg-white hover:border-[#0099A8]/50 hover:bg-[#0099A8]/[0.03]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs sm:text-sm font-extrabold text-[#1E293B] truncate">
                              {roleCard.label}
                            </span>
                            <span
                              className={`w-2.5 h-2.5 rounded-full shrink-0 ${roleCfg.dotClass}`}
                              aria-hidden="true"
                            />
                          </div>
                          <p className="text-[11px] font-medium text-slate-600 mt-1 truncate">
                            {roleCard.note}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
