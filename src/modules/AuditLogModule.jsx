import React, { useState, useMemo, useEffect } from 'react';
import {
  History,
  ShieldCheck,
  ArrowRight,
  Search,
  Loader2,
  UserCheck,
  FileEdit,
  PlusCircle,
  Trash2
} from 'lucide-react';
import { useSchool } from '../context/SchoolContext';
import { getRoleConfig, getStatusMeta } from '../constants/schoolConfig';
import { formatDateTimeWIB, formatShortDateIndo } from '../utils/formatters';
import { fetchAttendanceAuditLogs } from '../services/auditService';
import { translateSupabaseError } from '../services/errorTranslator';

const ACTION_BADGE = {
  INSERT: {
    label: 'Pencatatan Awal',
    cls: 'bg-[#76BC21]/15 text-[#3F6B0B] border-[#76BC21]/35',
    Icon: PlusCircle
  },
  UPDATE: {
    label: 'Koreksi / Pembaruan',
    cls: 'bg-[#F37021]/15 text-[#B54708] border-[#F37021]/35',
    Icon: FileEdit
  },
  DELETE: {
    label: 'Penghapusan',
    cls: 'bg-[#E31E24]/12 text-[#B91C1C] border-[#E31E24]/30',
    Icon: Trash2
  }
};

/**
 * Modul Audit Log & Hak Akses Peran terhubung ke `public.attendance_audit_logs`.
 * Menampilkan riwayat perubahan status absensi beserta pelaku dan alasan koreksi.
 */
export default function AuditLogModule() {
  const { profile, currentRole, assignedClasses, classes, dataVersion, addToast } = useSchool();

  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(false);
  const [classFilter, setClassFilter] = useState('semua');
  const [actionFilter, setActionFilter] = useState('semua');
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    let active = true;
    const loadLogs = async () => {
      setLoading(true);
      try {
        const rows = await fetchAttendanceAuditLogs({
          classId: classFilter,
          action: actionFilter,
          limit: 120
        });
        if (active) setLogs(rows);
      } catch (err) {
        if (active) addToast('error', 'Gagal Memuat Audit Log', translateSupabaseError(err));
      } finally {
        if (active) setLoading(false);
      }
    };
    loadLogs();
    return () => {
      active = false;
    };
  }, [classFilter, actionFilter, dataVersion, addToast]);

  const filteredLogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return logs.filter((log) => {
      if (!q) return true;
      return (
        (log.students?.full_name || '').toLowerCase().includes(q) ||
        (log.students?.nis || '').toLowerCase().includes(q) ||
        (log.actor?.full_name || '').toLowerCase().includes(q) ||
        (log.correction_reason || '').toLowerCase().includes(q)
      );
    });
  }, [logs, searchQuery]);

  const summary = useMemo(() => {
    return {
      total: filteredLogs.length,
      updates: filteredLogs.filter((l) => l.action === 'UPDATE').length,
      inserts: filteredLogs.filter((l) => l.action === 'INSERT').length
    };
  }, [filteredLogs]);

  return (
    <div className="space-y-5">
      {/* Ringkasan Hak Akses Akun Aktif */}
      <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-[#0099A8]/10 text-[#006F7A] border border-[#0099A8]/25">
              <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Hak Akses &amp; Jejak Audit Kehadiran</span>
            </span>
            <h1 className="font-display text-xl sm:text-2xl font-extrabold text-[#1E293B]">
              Audit Log Perubahan Absensi
            </h1>
            <p className="text-xs sm:text-sm text-slate-600">
              Setiap pencatatan dan koreksi kehadiran tersimpan otomatis bersama pelaku, waktu, dan
              alasan perubahan untuk menjaga transparansi data sekolah.
            </p>
          </div>

          <div className="bg-[#F8FAFC] border border-slate-200 rounded-xl p-3.5 text-xs space-y-1 shrink-0 min-w-[260px]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-500 font-semibold">Akun Aktif:</span>
              <span
                className={`px-2 py-0.5 rounded-full text-[11px] font-bold border ${currentRole.badgeClass}`}
              >
                {currentRole.label}
              </span>
            </div>
            <p className="font-bold text-[#1E293B]">{profile?.full_name}</p>
            <p className="text-slate-500">
              Cakupan:{' '}
              {assignedClasses.length > 0
                ? assignedClasses.map((c) => c.name).join(', ')
                : currentRole.unit}
            </p>
          </div>
        </div>

        {/* 3 Metrik Ringkas */}
        <div className="grid grid-cols-3 gap-3">
          <div className="rounded-xl bg-[#F8FAFC] border border-slate-200 p-3.5">
            <p className="text-xs font-semibold text-slate-500">Total Catatan Audit</p>
            <p className="font-display text-2xl font-extrabold text-[#1E293B] mt-1 tabular-nums">
              {summary.total}
            </p>
          </div>
          <div className="rounded-xl bg-[#F37021]/8 border border-[#F37021]/25 p-3.5">
            <p className="text-xs font-semibold text-[#B54708]">Koreksi / Pembaruan</p>
            <p className="font-display text-2xl font-extrabold text-[#B54708] mt-1 tabular-nums">
              {summary.updates}
            </p>
          </div>
          <div className="rounded-xl bg-[#76BC21]/10 border border-[#76BC21]/25 p-3.5">
            <p className="text-xs font-semibold text-[#3F6B0B]">Pencatatan Baru</p>
            <p className="font-display text-2xl font-extrabold text-[#3F6B0B] mt-1 tabular-nums">
              {summary.inserts}
            </p>
          </div>
        </div>
      </section>

      {/* Toolbar Filter */}
      <section className="bg-white rounded-2xl border border-slate-200 p-4 grid grid-cols-1 md:grid-cols-12 gap-3">
        <div className="md:col-span-5">
          <label htmlFor="audit-search" className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
            Cari Siswa, Pelaku, atau Alasan Koreksi
          </label>
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
            <input
              id="audit-search"
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama siswa, nama guru, atau alasan koreksi..."
              className="w-full pl-10 pr-3 py-2 rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white text-xs sm:text-sm"
            />
          </div>
        </div>

        <div className="md:col-span-4">
          <label htmlFor="audit-class" className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
            Kelas
          </label>
          <select
            id="audit-class"
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-[#F8FAFC] text-xs sm:text-sm font-semibold cursor-pointer"
          >
            <option value="semua">Semua Kelas Terjangkau</option>
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        <div className="md:col-span-3">
          <label htmlFor="audit-action" className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
            Jenis Aktivitas
          </label>
          <select
            id="audit-action"
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-[#F8FAFC] text-xs sm:text-sm font-semibold cursor-pointer"
          >
            <option value="semua">Semua Aktivitas</option>
            <option value="UPDATE">Koreksi / Pembaruan</option>
            <option value="INSERT">Pencatatan Awal</option>
            <option value="DELETE">Penghapusan</option>
          </select>
        </div>
      </section>

      {/* Daftar Log Audit */}
      <section className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        {loading ? (
          <div className="p-10 flex flex-col items-center gap-2 text-slate-500">
            <Loader2 className="w-6 h-6 animate-spin text-[#0099A8]" aria-hidden="true" />
            <p className="text-sm font-semibold">Memuat jejak audit absensi...</p>
          </div>
        ) : filteredLogs.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <History className="w-9 h-9 text-slate-300 mx-auto" aria-hidden="true" />
            <p className="font-bold text-sm text-slate-700">
              Belum ada catatan audit yang cocok dengan filter
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filteredLogs.map((log) => {
              const actMeta = ACTION_BADGE[log.action] || ACTION_BADGE.UPDATE;
              const ActIcon = actMeta.Icon;
              const actorRoleMeta = getRoleConfig(log.changed_by_role);
              const oldMeta = log.old_status ? getStatusMeta(log.old_status) : null;
              const newMeta = log.new_status ? getStatusMeta(log.new_status) : null;

              return (
                <div key={log.id} className="p-4 sm:p-5 hover:bg-[#F8FAFC] space-y-2">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${actMeta.cls}`}
                      >
                        <ActIcon className="w-3.5 h-3.5" aria-hidden="true" />
                        {actMeta.label}
                      </span>
                      <span className="font-bold text-sm text-[#1E293B]">
                        {log.students?.full_name || 'Siswa'}
                      </span>
                      <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-[#29ABE2]/15 text-[#0369A1]">
                        {log.students?.classes?.name || '-'}
                      </span>
                      <span className="text-xs text-slate-500 tabular-nums">
                        Tgl Absen: {formatShortDateIndo(log.attendance_date)}
                      </span>
                    </div>

                    <span className="text-[11px] font-semibold text-slate-500 tabular-nums">
                      {formatDateTimeWIB(log.changed_at)}
                    </span>
                  </div>

                  {/* Transisi Status & Alasan Koreksi */}
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    {oldMeta && (
                      <span className={`px-2 py-0.5 rounded-full font-bold border ${oldMeta.badge}`}>
                        {oldMeta.label}
                      </span>
                    )}
                    {oldMeta && newMeta && (
                      <ArrowRight className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                    )}
                    {newMeta && (
                      <span className={`px-2 py-0.5 rounded-full font-bold border ${newMeta.badge}`}>
                        {newMeta.label}
                      </span>
                    )}
                    {log.correction_reason && (
                      <span className="text-slate-700 font-medium">
                        • Alasan: <strong>{log.correction_reason}</strong>
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <UserCheck className="w-3.5 h-3.5 text-[#0099A8]" aria-hidden="true" />
                      <span>
                        Oleh: <strong className="text-slate-700">{log.actor?.full_name || 'Sistem'}</strong>
                      </span>
                    </span>
                    {log.changed_by_role && (
                      <span className={`px-2 py-0.5 rounded-full border font-bold ${actorRoleMeta.badgeClass}`}>
                        {actorRoleMeta.shortLabel}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
