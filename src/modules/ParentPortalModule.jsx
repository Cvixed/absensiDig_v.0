import React, { useState, useEffect } from 'react';
import {
  User,
  CalendarDays,
  Clock,
  CheckCircle2,
  Bell,
  QrCode,
  HeartPulse,
  Loader2
} from 'lucide-react';
import { useSchool } from '../context/SchoolContext';
import { formatPhaseLabel, getStatusMeta } from '../constants/schoolConfig';
import {
  formatShortDateIndo,
  formatTimeWIB,
  formatDateTimeWIB,
  getInitials
} from '../utils/formatters';
import { fetchDailyAttendance } from '../services/attendanceService';
import { fetchWeeklyReport } from '../services/reportService';
import { fetchParentNotifications } from '../services/notificationService';
import { translateSupabaseError } from '../services/errorTranslator';

/**
 * Portal Khusus Orang Tua / Wali (`orang_tua`).
 * Otomatis terisolasi oleh RLS sehingga hanya menampilkan profil,
 * riwayat kehadiran, laporan mingguan, dan notifikasi milik anaknya sendiri.
 */
export default function ParentPortalModule() {
  const { profile, linkedChildren, addToast } = useSchool();

  const [selectedChildId, setSelectedChildId] = useState(() => linkedChildren[0]?.id || '');
  const [dailyHistory, setDailyHistory] = useState([]);
  const [weeklyReports, setWeeklyReports] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!selectedChildId && linkedChildren.length > 0) {
      setSelectedChildId(linkedChildren[0].id);
    }
  }, [linkedChildren, selectedChildId]);

  const activeChild =
    linkedChildren.find((c) => c.id === selectedChildId) || linkedChildren[0] || null;

  useEffect(() => {
    if (!activeChild?.id) return;
    let active = true;

    const loadChildData = async () => {
      setLoading(true);
      try {
        const [attRows, wkRows, notifRows] = await Promise.all([
          fetchDailyAttendance({ studentId: activeChild.id }),
          fetchWeeklyReport({ studentId: activeChild.id }),
          fetchParentNotifications({ studentId: activeChild.id, limit: 20 })
        ]);
        if (active) {
          setDailyHistory(attRows);
          setWeeklyReports(wkRows);
          setNotifications(notifRows);
        }
      } catch (err) {
        if (active) addToast('error', 'Gagal Memuat Data Anak', translateSupabaseError(err));
      } finally {
        if (active) setLoading(false);
      }
    };

    loadChildData();
    return () => {
      active = false;
    };
  }, [activeChild?.id, addToast]);

  if (linkedChildren.length === 0) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-2">
        <User className="w-10 h-10 text-slate-300 mx-auto" aria-hidden="true" />
        <h1 className="font-display text-lg font-extrabold text-[#1E293B]">
          Belum Ada Data Siswa Tertaut
        </h1>
        <p className="text-sm text-slate-500 max-w-md mx-auto">
          Akun orang tua ({profile?.email}) belum ditautkan ke data siswa. Hubungi Admin Sekolah atau
          Tim IT SD Binekas.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Header Portal Keluarga */}
      <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-[#0099A8]/10 text-[#006F7A] border border-[#0099A8]/25">
            <User className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Portal Keluarga Sekolah Binekas</span>
          </span>
          <h1 className="font-display text-xl sm:text-2xl font-extrabold text-[#1E293B]">
            Pantauan Kehadiran Ananda
          </h1>
          <p className="text-xs sm:text-sm text-slate-600">
            Selamat datang, <strong>{profile?.full_name}</strong>. Berikut ringkasan kehadiran,
            laporan mingguan, dan notifikasi sekolah untuk ananda.
          </p>
        </div>

        {linkedChildren.length > 1 && (
          <div className="flex flex-wrap gap-2">
            {linkedChildren.map((child) => {
              const active = child.id === activeChild?.id;
              return (
                <button
                  key={child.id}
                  type="button"
                  onClick={() => setSelectedChildId(child.id)}
                  className={`px-3.5 py-2 rounded-xl border text-xs font-bold transition cursor-pointer ${
                    active
                      ? 'bg-[#0099A8] text-white border-[#0099A8]'
                      : 'bg-[#F8FAFC] text-slate-700 border-slate-200 hover:border-[#0099A8]/40'
                  }`}
                >
                  {child.full_name}
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Kartu Profil Anak */}
      {activeChild && (
        <section className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-[#0099A8]/12 text-[#006F7A] font-extrabold text-base flex items-center justify-center shrink-0">
              {getInitials(activeChild.full_name)}
            </div>
            <div className="space-y-1">
              <h2 className="font-display text-lg font-extrabold text-[#1E293B]">
                {activeChild.full_name}
              </h2>
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
                <span className="px-2.5 py-0.5 rounded-full font-bold bg-[#29ABE2]/15 text-[#0369A1]">
                  {activeChild.classes?.name} • {formatPhaseLabel(activeChild.classes?.phase)}
                </span>
                <span className="font-mono tabular-nums">NIS: {activeChild.nis}</span>
                {activeChild.nisn && (
                  <span className="font-mono tabular-nums">• NISN: {activeChild.nisn}</span>
                )}
              </div>
              {activeChild.medical_notes && (
                <p className="text-xs text-[#B91C1C] inline-flex items-center gap-1.5 pt-0.5">
                  <HeartPulse className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Catatan Kesehatan: {activeChild.medical_notes}</span>
                </p>
              )}
            </div>
          </div>

          <div className="bg-[#F8FAFC] border border-slate-200 rounded-xl px-4 py-3 text-xs space-y-1 shrink-0">
            <p className="font-bold text-slate-500 inline-flex items-center gap-1.5">
              <QrCode className="w-3.5 h-3.5 text-[#0099A8]" aria-hidden="true" />
              <span>Kode QR Kartu Siswa</span>
            </p>
            <p className="font-mono font-extrabold text-sm text-[#006F7A] tabular-nums">
              {activeChild.qr_token}
            </p>
          </div>
        </section>
      )}

      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 flex flex-col items-center gap-2 text-slate-500">
          <Loader2 className="w-6 h-6 animate-spin text-[#0099A8]" aria-hidden="true" />
          <p className="text-sm font-semibold">Memuat riwayat kehadiran ananda...</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Kolom Kiri: Laporan Mingguan & Riwayat Harian */}
          <div className="lg:col-span-7 space-y-5">
            {/* Laporan Mingguan */}
            <section className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#76BC21]" aria-hidden="true" />
                <h2 className="font-display font-extrabold text-[#1E293B] text-base">
                  Ringkasan Laporan Mingguan
                </h2>
              </div>

              {weeklyReports.length === 0 ? (
                <p className="p-6 text-sm text-slate-500">Belum ada ringkasan mingguan tercatat.</p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {weeklyReports.map((wk) => (
                    <div key={wk.week_start} className="p-4 sm:p-5 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs sm:text-sm font-bold text-[#1E293B] tabular-nums">
                          {formatShortDateIndo(wk.week_start)} – {formatShortDateIndo(wk.week_end)}
                        </span>
                        <span className="px-2.5 py-0.5 rounded-full text-xs font-extrabold bg-[#76BC21]/15 text-[#3F6B0B] border border-[#76BC21]/35 tabular-nums">
                          {wk.attendance_rate_pct}% Kehadiran
                        </span>
                      </div>

                      <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5 text-center tabular-nums">
                        {[
                          { k: 'Hadir', v: wk.hadir_count, cls: 'bg-[#76BC21]/12 text-[#3F6B0B]' },
                          { k: 'Telat', v: wk.terlambat_count, cls: 'bg-[#F37021]/12 text-[#B54708]' },
                          { k: 'Sakit', v: wk.sakit_count, cls: 'bg-[#E31E24]/10 text-[#B91C1C]' },
                          { k: 'Izin', v: wk.izin_count, cls: 'bg-[#29ABE2]/12 text-[#0369A1]' },
                          { k: 'Alpa', v: wk.alpa_count, cls: 'bg-rose-50 text-[#991B1B]' },
                          { k: 'Pulang', v: wk.pulang_awal_count, cls: 'bg-[#0099A8]/10 text-[#006F7A]' }
                        ].map((box) => (
                          <div key={box.k} className={`rounded-xl py-1.5 px-1 ${box.cls}`}>
                            <p className="text-[10px] font-bold">{box.k}</p>
                            <p className="font-display text-sm font-extrabold">{box.v}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Riwayat Harian */}
            <section className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100 flex items-center gap-2">
                <CalendarDays className="w-4 h-4 text-[#0099A8]" aria-hidden="true" />
                <h2 className="font-display font-extrabold text-[#1E293B] text-base">
                  Riwayat Kehadiran Harian
                </h2>
              </div>

              {dailyHistory.length === 0 ? (
                <p className="p-6 text-sm text-slate-500">Belum ada riwayat harian.</p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {dailyHistory.map((row) => {
                    const meta = getStatusMeta(row.status);
                    return (
                      <div key={row.id} className="p-4 flex items-start justify-between gap-3">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs sm:text-sm font-bold text-[#1E293B] tabular-nums">
                              {formatShortDateIndo(row.attendance_date)}
                            </span>
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${meta.badge}`}
                            >
                              {meta.label}
                            </span>
                            {row.late_minutes > 0 && (
                              <span className="text-[11px] font-bold text-[#B54708] tabular-nums">
                                (+{row.late_minutes} menit)
                              </span>
                            )}
                          </div>
                          {(row.notes || row.health_notes) && (
                            <p className="text-xs text-slate-600">
                              {row.health_notes || row.notes}
                            </p>
                          )}
                        </div>
                        <div className="text-right text-[11px] text-slate-500 tabular-nums shrink-0">
                          {row.check_in_time && (
                            <p className="inline-flex items-center gap-1 font-semibold text-[#3F6B0B]">
                              <Clock className="w-3 h-3" aria-hidden="true" />
                              {formatTimeWIB(row.check_in_time)}
                            </p>
                          )}
                          {row.check_out_time && (
                            <p className="text-slate-500">
                              Pulang: {formatTimeWIB(row.check_out_time)}
                            </p>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>

          {/* Kolom Kanan: Notifikasi dari Sekolah */}
          <div className="lg:col-span-5">
            <section className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100 flex items-center gap-2">
                <Bell className="w-4 h-4 text-[#F37021]" aria-hidden="true" />
                <h2 className="font-display font-extrabold text-[#1E293B] text-base">
                  Pesan &amp; Notifikasi Sekolah
                </h2>
              </div>

              {notifications.length === 0 ? (
                <p className="p-6 text-sm text-slate-500">
                  Belum ada pemberitahuan yang dikirimkan ke akun Anda.
                </p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {notifications.map((n) => (
                    <div key={n.id} className="p-4 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-extrabold text-[#1E293B]">{n.title}</span>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#0099A8]/10 text-[#006F7A]">
                          {n.channel?.toUpperCase()}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 leading-relaxed whitespace-pre-line">
                        {n.message_body}
                      </p>
                      <p className="text-[11px] text-slate-400 tabular-nums">
                        {formatDateTimeWIB(n.sent_at || n.created_at)}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
