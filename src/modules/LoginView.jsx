import React, { useState, useEffect } from 'react';
import {
  BookOpenCheck,
  CheckCircle2,
  Eye,
  EyeOff,
  LogIn,
  AlertCircle,
  Lock,
  Unlock,
  ShieldCheck,
  KeyRound,
  Info
} from 'lucide-react';
import { AUTH_ACCOUNTS } from '../constants/authAccounts';
import { ROLES } from '../constants/schoolConfig';
import { authenticateCredentials, createSessionPayload } from '../utils/authSession';

/**
 * Halaman Login Awal (Role-Based Access Authentication).
 * Setiap peran masuk dengan akun dan hak akses masing-masing sesuai Flowchart.
 */
export default function LoginView({ initialRoleId = 'guru', onLoginSuccess }) {
  const initialAccount = AUTH_ACCOUNTS.find((a) => a.roleId === initialRoleId) || AUTH_ACCOUNTS[0];

  const [selectedRoleId, setSelectedRoleId] = useState(initialAccount.roleId);
  const [identifier, setIdentifier] = useState(initialAccount.email);
  const [password, setPassword] = useState(initialAccount.password);
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [showForgotHelp, setShowForgotHelp] = useState(false);

  useEffect(() => {
    const acc = AUTH_ACCOUNTS.find((a) => a.roleId === initialRoleId);
    if (acc) {
      setSelectedRoleId(acc.roleId);
      setIdentifier(acc.email);
      setPassword(acc.password);
      setErrorMsg('');
    }
  }, [initialRoleId]);

  const activeAccount =
    AUTH_ACCOUNTS.find((a) => a.roleId === selectedRoleId) || AUTH_ACCOUNTS[0];
  const activeRoleConfig =
    ROLES.find((r) => r.id === selectedRoleId) || ROLES[0];

  const handleSelectRoleCard = (acc) => {
    setSelectedRoleId(acc.roleId);
    setIdentifier(acc.email);
    setPassword(acc.password);
    setErrorMsg('');
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const res = authenticateCredentials({
      selectedRoleId,
      identifier,
      password
    });

    if (!res.ok) {
      setErrorMsg(res.error);
      return;
    }

    setErrorMsg('');
    onLoginSuccess(res.session, res.account);
  };

  const handleQuickDemoLogin = (acc) => {
    setErrorMsg('');
    const session = createSessionPayload(acc, 'demo_quick');
    onLoginSuccess(session, acc);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-100 via-indigo-50/40 to-slate-100 flex flex-col justify-center py-8 px-4 sm:px-6">
      <div className="max-w-4xl w-full mx-auto space-y-5">
        {/* Header Identitas Sekolah */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-1">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-indigo-600 to-blue-700 text-white flex items-center justify-center shadow-md shadow-indigo-200 shrink-0">
              <BookOpenCheck className="w-6 h-6" />
            </div>
            <div>
              <h2 className="font-extrabold text-slate-900 text-lg leading-tight">
                SiHadir <span className="text-indigo-600">SD Bhinekas</span>
              </h2>
              <p className="text-xs text-slate-500 font-medium">
                Digitalisasi Absensi Sekolah • PIC: Pak Restu • Telkom University
              </p>
            </div>
          </div>

          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-indigo-200 text-[11px] font-bold text-indigo-700 shadow-xs self-start sm:self-auto">
            <KeyRound className="w-3.5 h-3.5" />
            Auth Frontend Aktif • Backend Laravel TBA
          </span>
        </div>

        {/* Kartu Login Utama */}
        <div className="bg-white rounded-3xl border border-slate-200/90 shadow-xl shadow-slate-200/60 overflow-hidden">
          <div className="h-1.5 bg-gradient-to-r from-indigo-600 via-blue-600 to-emerald-500" />

          <div className="p-6 sm:p-8 lg:p-10 space-y-6">
            <div>
              <h1 className="text-2xl sm:text-[26px] font-extrabold text-slate-900 tracking-tight">
                Masuk ke Aplikasi
              </h1>
              <p className="text-sm text-slate-500 mt-1">
                Pilih peran Anda di SD Bhinekas, lalu masuk menggunakan Email Sekolah atau NIP.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5">
              {/* PILIH PERAN AKSES (5 PERAN FLOWCHART) */}
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                  <label className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                    Pilih Peran Akses
                  </label>
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                      activeRoleConfig.canAccessRestricted
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'bg-slate-100 text-slate-600 border-slate-200'
                    }`}
                  >
                    {activeRoleConfig.canAccessRestricted ? (
                      <>
                        <Unlock className="w-3 h-3" />
                        Akses Terbatas 3 Komponen Rapor Dibuka
                      </>
                    ) : (
                      <>
                        <Lock className="w-3 h-3 text-rose-500" />
                        Akses Standar (Rapor Terbatas Terkunci)
                      </>
                    )}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {AUTH_ACCOUNTS.map((acc) => {
                    const isSelected = selectedRoleId === acc.roleId;
                    const roleMeta = ROLES.find((r) => r.id === acc.roleId);
                    return (
                      <button
                        key={acc.roleId}
                        type="button"
                        onClick={() => handleSelectRoleCard(acc)}
                        className={`text-left p-3.5 rounded-2xl border-2 transition relative cursor-pointer ${
                          isSelected
                            ? 'border-blue-600 bg-blue-50/40 shadow-xs'
                            : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/60'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span
                            className={`font-extrabold text-sm leading-snug ${
                              isSelected ? 'text-blue-700' : 'text-slate-800'
                            }`}
                          >
                            {acc.title}
                          </span>
                          {isSelected ? (
                            <CheckCircle2 className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                          ) : roleMeta?.canAccessRestricted ? (
                            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600/70 shrink-0 mt-0.5" />
                          ) : (
                            <Lock className="w-3.5 h-3.5 text-slate-300 shrink-0 mt-0.5" />
                          )}
                        </div>
                        <p className="text-[11px] text-slate-500 mt-1 leading-snug">
                          {acc.subtitle}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* INPUT EMAIL SEKOLAH ATAU NIP */}
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                  <label
                    htmlFor="login-identifier"
                    className="block text-xs sm:text-sm font-bold text-slate-700"
                  >
                    Email Sekolah atau NIP
                  </label>
                  <span className="text-[11px] text-slate-400 font-mono">
                    NIP Demo: {activeAccount.nip}
                  </span>
                </div>
                <input
                  id="login-identifier"
                  type="text"
                  value={identifier}
                  onChange={(e) => {
                    setIdentifier(e.target.value);
                    if (errorMsg) setErrorMsg('');
                  }}
                  placeholder="nama@sdbhinekas.sch.id atau NIP"
                  autoComplete="username"
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600 transition"
                />
              </div>

              {/* INPUT KATA SANDI */}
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
                    className="text-xs font-bold text-blue-600 hover:text-blue-700 hover:underline cursor-pointer"
                  >
                    Lupa sandi? Hubungi Operator TU / IT
                  </button>
                </div>

                <div className="relative">
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (errorMsg) setErrorMsg('');
                    }}
                    placeholder="Masukkan kata sandi akun..."
                    autoComplete="current-password"
                    className="w-full pl-4 pr-12 py-3 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600 transition"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-slate-700 cursor-pointer"
                    aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>

                <p className="text-[11px] text-slate-400 mt-1.5">
                  Kata sandi demo untuk <strong>{activeAccount.title}</strong>:{' '}
                  <code className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 font-mono font-bold">
                    {activeAccount.password}
                  </code>
                </p>
              </div>

              {/* INFO BANTUAN LUPA SANDI */}
              {showForgotHelp && (
                <div className="p-3.5 rounded-2xl bg-indigo-50/80 border border-indigo-200 text-xs text-indigo-900 flex items-start gap-2.5">
                  <Info className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <p className="font-bold">Bantuan Reset Kata Sandi & Daftar Kredensial Demo</p>
                    <p className="text-indigo-800/90 leading-relaxed">
                      Pada implementasi produksi nanti, reset sandi dikelola oleh{' '}
                      <strong>Bapak Restu Pratama (PIC / Admin Sekolah)</strong> atau{' '}
                      <strong>Tim IT Telkom University</strong> melalui backend Laravel. Untuk simulasi
                      saat ini, pilih kartu peran di atas agar Email & kata sandi demo terisi otomatis.
                    </p>
                  </div>
                </div>
              )}

              {/* PESAN ERROR AUTENTIKASI */}
              {errorMsg && (
                <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-xs sm:text-sm text-rose-800 font-semibold flex items-center gap-2.5">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {/* TOMBOL MASUK UTAMA */}
              <button
                type="submit"
                className="w-full py-3.5 px-5 rounded-xl bg-blue-600 hover:bg-blue-700 active:scale-[0.99] text-white font-extrabold text-sm sm:text-base shadow-md shadow-blue-200 flex items-center justify-center gap-2 transition cursor-pointer"
              >
                <LogIn className="w-4 h-4" />
                <span>Masuk Sekarang</span>
              </button>
            </form>

            {/* MASUK DEMO CEPAT (1 KLIK UNTUK PRESENTASI) */}
            <div className="pt-5 border-t border-slate-100 space-y-3">
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                Masuk Demo Cepat (1 Klik untuk Presentasi)
              </p>
              <div className="flex flex-wrap gap-2">
                {AUTH_ACCOUNTS.map((acc) => (
                  <button
                    key={acc.roleId}
                    type="button"
                    onClick={() => handleQuickDemoLogin(acc)}
                    className={`px-3.5 py-2 rounded-xl border text-xs font-bold transition cursor-pointer inline-flex items-center gap-1.5 ${acc.demoChipClass}`}
                  >
                    <span>{acc.demoLabel}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
