import React from 'react';
import {
  ArrowRight,
  Shield,
  Server,
  Lock,
  Check
} from 'lucide-react';
import { ROLES } from '../constants/schoolConfig';
import {
  FLOW_STEPS,
  RBAC_MATRIX,
  LARAVEL_ROUTES_SPEC
} from '../constants/laravelContract';

/**
 * Modul 6 Flowchart:
 * Alur Flowchart, Matriks RBAC, dan Kontrak Kesiapan Backend Laravel (TBA).
 */
export default function RbacAndLaravelModule({
  currentRole,
  onNavigateModule,
  onRequestLogoutToRole
}) {
  const renderCellBadge = (val) => {
    if (val.includes('Ditolak')) {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-50 text-rose-700 border border-rose-200 text-[11px] font-bold">
          <Lock className="w-3 h-3" /> {val}
        </span>
      );
    }
    if (val.includes('Penuh')) {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-bold">
          <Check className="w-3 h-3" /> {val}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[11px] font-semibold">
        {val}
      </span>
    );
  };

  return (
    <div className="space-y-6">
      {/* Visualisasi Interaktif 6 Tahap Flowchart */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-violet-50 text-violet-700 border border-violet-200">
              Tahap 6 Flowchart & Arsitektur Sistem
            </span>
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-800 mt-1">
              Alur Flowchart, Matriks RBAC & Kesiapan Laravel
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
              Klik kotak tahapan di bawah untuk langsung melompat ke modul terkait.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
          {FLOW_STEPS.map((s) => (
            <button
              key={s.step}
              type="button"
              onClick={() => onNavigateModule(s.target)}
              className="text-left p-3.5 rounded-2xl border border-slate-200 bg-slate-50/70 hover:bg-indigo-50/70 hover:border-indigo-300 transition group cursor-pointer"
            >
              <div className="flex items-center justify-between mb-1.5">
                <span className="px-2 py-0.5 rounded-lg bg-indigo-600 text-white text-[11px] font-extrabold">
                  {s.step}
                </span>
                <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-indigo-600 transition" />
              </div>
              <p className="font-extrabold text-slate-800 text-xs">{s.title}</p>
              <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">{s.desc}</p>
            </button>
          ))}
        </div>
      </div>

      {/* Tabel Matriks Hak Akses (RBAC) 5 Peran */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-extrabold text-slate-800 text-base flex items-center gap-2">
              <Shield className="w-5 h-5 text-indigo-600" />
              Matriks Hak Akses (Role-Based Access Control / RBAC)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Klik peran untuk keluar dari sesi saat ini dan login ulang menggunakan akun peran tersebut.
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {ROLES.map((r) => {
              const isCurrent = currentRole.id === r.id;
              return (
                <button
                  key={r.id}
                  type="button"
                  disabled={isCurrent}
                  onClick={() => onRequestLogoutToRole(r.id)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition cursor-pointer disabled:cursor-default ${
                    isCurrent
                      ? 'bg-indigo-600 text-white border-indigo-600'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {isCurrent ? `Aktif: ${r.shortLabel}` : `Login: ${r.shortLabel}`}
                </button>
              );
            })}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                <th className="py-3 px-4 font-bold">Modul / Komponen Flowchart</th>
                <th className="py-3 px-3 font-bold">Guru / Wali Kelas</th>
                <th className="py-3 px-3 font-bold">UKS</th>
                <th className="py-3 px-3 font-bold">Manajemen</th>
                <th className="py-3 px-3 font-bold">Admin</th>
                <th className="py-3 px-3 font-bold">IT</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {RBAC_MATRIX.map((row) => (
                <tr key={row.module} className="hover:bg-slate-50/70">
                  <td className="py-3 px-4 font-bold text-slate-800">{row.module}</td>
                  <td className="py-3 px-3 whitespace-nowrap">{renderCellBadge(row.guru)}</td>
                  <td className="py-3 px-3 whitespace-nowrap">{renderCellBadge(row.uks)}</td>
                  <td className="py-3 px-3 whitespace-nowrap">{renderCellBadge(row.manajemen)}</td>
                  <td className="py-3 px-3 whitespace-nowrap">{renderCellBadge(row.admin)}</td>
                  <td className="py-3 px-3 whitespace-nowrap">{renderCellBadge(row.it)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Kontrak API / Inertia Routes Laravel (Tahap Backend Menyusul - TBA) */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="p-5 border-b border-slate-100 flex items-center justify-between gap-2">
          <div>
            <h2 className="font-extrabold text-slate-800 text-base flex items-center gap-2">
              <Server className="w-5 h-5 text-violet-600" />
              Pemetaan Kontrak Route Laravel + Inertia.js (Backend Menyusul — TBA)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Seluruh state frontend ini telah distrukturkan agar mudah dihubungkan ke Laravel Controller & Middleware RBAC pada fase pengembangan berikutnya.
            </p>
          </div>
          {currentRole.id === 'it' && (
            <span className="px-2.5 py-1 rounded-full text-[11px] font-extrabold bg-violet-100 text-violet-800">
              Mode Inspeksi IT Aktif
            </span>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase">
                <th className="py-3 px-4 font-bold">Tahap</th>
                <th className="py-3 px-3 font-bold">Endpoint Laravel</th>
                <th className="py-3 px-3 font-bold">Controller</th>
                <th className="py-3 px-3 font-bold">Middleware RBAC</th>
                <th className="py-3 px-4 font-bold">Fungsi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {LARAVEL_ROUTES_SPEC.map((rt) => (
                <tr key={rt.path} className="hover:bg-slate-50/70">
                  <td className="py-3 px-4 font-bold text-slate-700 whitespace-nowrap">{rt.stage}</td>
                  <td className="py-3 px-3 whitespace-nowrap font-mono">
                    <span
                      className={`inline-block px-1.5 py-0.5 rounded font-bold mr-1.5 ${
                        rt.method === 'GET'
                          ? 'bg-emerald-100 text-emerald-800'
                          : rt.method === 'POST'
                          ? 'bg-indigo-100 text-indigo-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {rt.method}
                    </span>
                    <span className="text-slate-800 font-semibold">{rt.path}</span>
                  </td>
                  <td className="py-3 px-3 font-mono text-slate-600 whitespace-nowrap">{rt.controller}</td>
                  <td className="py-3 px-3 whitespace-nowrap">
                    <code className="px-2 py-0.5 rounded bg-slate-900 text-emerald-300 font-mono text-[11px]">
                      {rt.middleware}
                    </code>
                  </td>
                  <td className="py-3 px-4 text-slate-600">{rt.desc}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
