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
  Info
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { PILOT_ACCOUNTS, getRoleConfig } from '../constants/schoolConfig';
import BinekasLogo from '../components/BinekasLogo';

/**
 * Halaman Login Portal Kehadiran Sekolah Binekas berbasis Supabase Auth.
 */
export default function LoginPage({ onNotify }) {
  const { signIn, isConfigured, configError, authError, setAuthError } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [showPilotDrawer, setShowPilotDrawer] = useState(false);
  const [showForgotHelp, setShowForgotHelp] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!isConfigured || submitting) return;

    setSubmitting(true);
    const res = await signIn({ email, password });
    setSubmitting(false);

    if (res.ok && res.profile) {
      const roleCfg = getRoleConfig(res.profile.role);
      onNotify?.(
        'success',
        `Selamat Datang, ${res.profile.full_name}`,
        `Masuk sebagai ${roleCfg.label} (${res.profile.unit || 'Sekolah Binekas'}).`
      );
    }
  };

  const handleFillPilotAccount = async (pilot, autoSubmit = false) => {
    setEmail(pilot.email);
    setPassword('Binekas2026!');
    setAuthError('');

    if (autoSubmit && isConfigured && !submitting) {
      setSubmitting(true);
      const res = await signIn({ email: pilot.email, password: 'Binekas2026!' });
      setSubmitting(false);
      if (res.ok && res.profile) {
        const roleCfg = getRoleConfig(res.profile.role);
        onNotify?.(
          'success',
          `Selamat Datang, ${res.profile.full_name}`,
          `Masuk sebagai ${roleCfg.label} (${pilot.note}).`
        );
      }
    }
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

          <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-white border border-slate-200 text-xs font-semibold text-slate-600 self-start sm:self-auto shrink-0 whitespace-nowrap">
            <BookOpen className="w-4 h-4 text-[#0099A8] shrink-0" aria-hidden="true" />
            <span>Portal Kehadiran SD • TA 2026/2027</span>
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
              <p className="font-bold">Konfigurasi Supabase (.env) Belum Valid atau Belum Terpasang</p>
              {configError ? (
                <p className="leading-relaxed font-medium">{configError}</p>
              ) : null}
              <p className="leading-relaxed text-xs opacity-90">
                Pastikan file <code className="font-mono font-bold">.env</code> berisi{' '}
                <code className="font-mono font-bold">VITE_SUPABASE_URL=https://&lt;project-ref&gt;.supabase.co</code>{' '}
                dan <code className="font-mono font-bold">VITE_SUPABASE_ANON_KEY=sb_publishable_...</code>{' '}
                (atau <code className="font-mono font-bold">anon key</code>), lalu mulai ulang server Vite.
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
                Gunakan akun Email Sekolah dan kata sandi Anda. Hak akses modul dan kelas akan
                menyesuaikan peran akun secara otomatis.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Input Email */}
              <div>
                <label
                  htmlFor="login-email"
                  className="block text-xs sm:text-sm font-bold text-slate-700 mb-1.5"
                >
                  Email Sekolah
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
                  placeholder="nama@binekas.sch.id"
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
                {submitting ? (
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
            </form>

            {/* Panel Bantuan Akun Uji Pilot (7 Peran dari supabase/seed.sql) */}
            <div className="pt-4 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowPilotDrawer((v) => !v)}
                aria-expanded={showPilotDrawer}
                className="w-full flex items-center justify-between gap-2 py-2 px-3 rounded-xl bg-[#F8FAFC] hover:bg-slate-100 border border-slate-200 text-xs font-bold text-slate-700 transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0099A8]"
              >
                <span className="inline-flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#0099A8]" aria-hidden="true" />
                  <span>Daftar Akun Uji Pilot Kelas 5 Binangkit (7 Peran)</span>
                </span>
                <ChevronDown
                  className={`w-4 h-4 text-slate-400 transition-transform ${
                    showPilotDrawer ? 'rotate-180 text-[#0099A8]' : ''
                  }`}
                  aria-hidden="true"
                />
              </button>

              {showPilotDrawer && (
                <div className="mt-3 space-y-2.5">
                  <p className="text-[11px] text-slate-500 px-1">
                    Klik salah satu kartu akun uji dari database seed untuk mengisi email &amp; masuk
                    otomatis ke lingkungan Supabase lokal/staging Anda:
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {PILOT_ACCOUNTS.map((pilot) => {
                      const roleCfg = getRoleConfig(pilot.roleId);
                      return (
                        <button
                          key={pilot.email}
                          type="button"
                          disabled={!isConfigured || submitting}
                          onClick={() => handleFillPilotAccount(pilot, true)}
                          className="text-left p-3 rounded-xl border border-slate-200 bg-white hover:border-[#0099A8]/50 hover:bg-[#0099A8]/[0.03] disabled:opacity-50 transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0099A8]"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-[#1E293B] truncate">
                              {pilot.name}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold border shrink-0 ${roleCfg.badgeClass}`}
                            >
                              {roleCfg.shortLabel}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-500 mt-0.5 truncate">{pilot.email}</p>
                          <p className="text-[10px] font-semibold text-[#006F7A] mt-0.5 truncate">
                            {pilot.note}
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
