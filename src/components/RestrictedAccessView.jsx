import React from 'react';
import { Lock, LogOut, ShieldAlert, ShieldCheck } from 'lucide-react';

/**
 * Halaman 403 Akses Terbatas ketika Guru / Wali Kelas mencoba membuka
 * 3 Komponen Rapor/Report (Kualitas Kesehatan, Keterlambatan, Laporan Dinas).
 */
export default function RestrictedAccessView({
  currentRole,
  onRequestLogoutToRole,
  onBackToAttendance
}) {
  return (
    <div className="max-w-3xl mx-auto py-8 px-4">
      <div className="bg-white rounded-3xl border border-rose-200 shadow-sm overflow-hidden">
        <div className="bg-gradient-to-r from-rose-600 to-rose-700 px-6 py-5 text-white flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-white/15 border border-white/25 flex items-center justify-center shrink-0">
            <Lock className="w-6 h-6" />
          </div>
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider bg-white/20 px-2.5 py-0.5 rounded-full">
              HTTP 403 • Akses Terbatas (RBAC)
            </span>
            <h1 className="text-lg sm:text-xl font-extrabold mt-1">
              Halaman Dilindungi Kebijakan Keamanan Data
            </h1>
          </div>
        </div>

        <div className="p-6 sm:p-8 space-y-6">
          <div className="p-4 rounded-2xl bg-rose-50 border border-rose-100 flex items-start gap-3">
            <ShieldAlert className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
            <div className="text-sm text-rose-900 leading-relaxed">
              Akun Anda masuk sebagai <strong>{currentRole.label}</strong>. Berdasarkan ketentuan{' '}
              <strong>Flowchart Digitalisasi Absensi Sekolah (Tahap 6 — Pengaturan Hak Akses)</strong>,
              data <strong>Kualitas Kesehatan</strong>, <strong>Keterlambatan</strong>, dan{' '}
              <strong>Laporan Dinas</strong> bersifat rahasia dan <strong>hanya dapat diakses oleh</strong>:
              <div className="flex flex-wrap gap-2 mt-3">
                {['UKS', 'Manajemen Sekolah', 'Admin Sekolah', 'IT'].map((allowed) => (
                  <span
                    key={allowed}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-rose-200 text-xs font-bold text-rose-800"
                  >
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                    {allowed}
                  </span>
                ))}
              </div>
            </div>
          </div>

          <div className="bg-slate-50 rounded-2xl p-4 border border-slate-200/80 space-y-2">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Implementasi Keamanan di Backend Laravel (Tahap Berikutnya — TBA)
            </p>
            <code className="block text-xs font-mono bg-slate-900 text-emerald-300 rounded-xl p-3 overflow-x-auto">
              Route::middleware([&apos;auth&apos;, &apos;role:uks,manajemen,admin,it&apos;])-&gt;get(&apos;/reports/rapor/&#123;component&#125;&apos;, ...);
            </code>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onBackToAttendance}
              className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-sm transition cursor-pointer"
            >
              Kembali ke Input Absensi
            </button>

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-slate-500 font-medium">Keluar & login ulang sebagai:</span>
              <button
                type="button"
                onClick={() => onRequestLogoutToRole('uks')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Login UKS</span>
              </button>
              <button
                type="button"
                onClick={() => onRequestLogoutToRole('manajemen')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Login Manajemen</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
