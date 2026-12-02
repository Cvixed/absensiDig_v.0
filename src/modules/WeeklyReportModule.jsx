import React, { useState, useMemo, useEffect } from 'react';
import {
  GraduationCap,
  Eye,
  Copy,
  Check,
  X,
  CheckCircle2,
  AlertCircle,
  MessageCircle,
  CalendarRange,
  Phone,
  SearchX,
  Send,
  Loader2,
  Bell
} from 'lucide-react';
import { useSchool } from '../context/SchoolContext';
import { formatPhaseLabel } from '../constants/schoolConfig';
import { copyTextSafe, getInitials, getWeekStartIso, formatShortDateIndo, formatDateTimeWIB } from '../utils/formatters';
import { fetchWeeklyReport } from '../services/reportService';
import { fetchParentNotifications } from '../services/notificationService';
import { translateSupabaseError } from '../services/errorTranslator';
import ClassSearchFilterBar from '../components/ClassSearchFilterBar';

/**
 * Modul Laporan Mingguan terhubung ke `public.v_weekly_attendance_report`
 * dan pemicu notifikasi WhatsApp melalui Edge Function `send-parent-notification`.
 */
export default function WeeklyReportModule() {
  const {
    classes,
    students,
    selectedDate,
    currentRole,
    dataVersion,
    handleSendParentNotification,
    addToast
  } = useSchool();

  const [selectedClass, setSelectedClass] = useState('semua');
  const [searchQuery, setSearchQuery] = useState('');
  const [weekStart, setWeekStart] = useState(''); // '' = tampilkan semua pekan yang tersedia atau filter spesifik
  const [weeklyData, setWeeklyData] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(false);

  const [previewRow, setPreviewRow] = useState(null);
  const [copiedId, setCopiedId] = useState(null);
  const [sendingKey, setSendingKey] = useState(null);

  useEffect(() => {
    let active = true;
    const loadWeekly = async () => {
      setLoading(true);
      try {
        const [wkRows, notifRows] = await Promise.all([
          fetchWeeklyReport({
            weekStart: weekStart || null,
            classId: selectedClass
          }),
          currentRole.canSendNotifications ? fetchParentNotifications({ limit: 30 }) : Promise.resolve([])
        ]);
        if (active) {
          setWeeklyData(wkRows);
          setNotifications(notifRows);
        }
      } catch (err) {
        if (active) addToast('error', 'Gagal Memuat Laporan Mingguan', translateSupabaseError(err));
      } finally {
        if (active) setLoading(false);
      }
    };
    loadWeekly();
    return () => {
      active = false;
    };
  }, [weekStart, selectedClass, dataVersion, currentRole.canSendNotifications, addToast]);

  useEffect(() => {
    if (!previewRow) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setPreviewRow(null);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [previewRow]);

  const studentLookup = useMemo(() => {
    const map = {};
    students.forEach((s) => {
      map[s.id] = s;
    });
    return map;
  }, [students]);

  const enrichedRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return weeklyData
      .map((row) => {
        const st = studentLookup[row.student_id];
        const primaryParent =
          st?.student_parents?.find((p) => p.is_primary_contact) || st?.student_parents?.[0];
        const parentName =
          primaryParent?.profiles?.full_name || st?.emergency_contact_name || 'Orang Tua / Wali';
        const parentPhone =
          primaryParent?.profiles?.phone || st?.emergency_contact_phone || '-';
        const parentId = primaryParent?.profiles?.id || null;
        const needsAttention =
          (row.alpa_count || 0) >= 1 || (row.sakit_count || 0) >= 2 || (row.terlambat_count || 0) >= 2;

        return {
          ...row,
          gender: row.gender || st?.gender || null,
          parentName,
          parentPhone,
          parentId,
          statusPemantauan: needsAttention ? 'Perlu Perhatian' : 'Aman'
        };
      })
      .filter((row) => {
        if (!q) return true;
        return (
          (row.student_name || '').toLowerCase().includes(q) ||
          (row.nis || '').toLowerCase().includes(q) ||
          (row.parentName || '').toLowerCase().includes(q)
        );
      });
  }, [weeklyData, studentLookup, searchQuery]);

  const summaryStats = useMemo(() => {
    const total = enrichedRows.length;
    const attention = enrichedRows.filter((r) => r.statusPemantauan === 'Perlu Perhatian').length;
    return { total, safe: total - attention, attention };
  }, [enrichedRows]);

  const buildParentReportText = (row) => {
    return [
      `Yth. ${row.parentName}`,
      `Orang Tua / Wali dari ananda *${row.student_name}* (${row.class_name})`,
      '',
      `Berikut kami sampaikan *Laporan Kehadiran Mingguan SD Binekas* periode *${formatShortDateIndo(row.week_start)} – ${formatShortDateIndo(row.week_end)}*:`,
      `• Hadir Tepat Waktu : ${row.hadir_count} hari`,
      `• Terlambat         : ${row.terlambat_count} hari (${row.total_late_minutes} menit)`,
      `• Sakit             : ${row.sakit_count} hari`,
      `• Izin              : ${row.izin_count} hari`,
      `• Alpa              : ${row.alpa_count} hari`,
      `• Pulang Awal       : ${row.pulang_awal_count} hari`,
      `• Persentase Hadir  : ${row.attendance_rate_pct}%`,
      row.notes_summary ? `• Catatan           : ${row.notes_summary}` : '',
      '',
      'Terima kasih atas kerja sama Bapak/Ibu dalam mendampingi kedisiplinan dan kesehatan ananda.',
      'Salam hangat,',
      'Sekolah Dasar Binekas'
    ]
      .filter((line) => line !== undefined && line !== null)
      .filter((line, idx, arr) => !(line === '' && arr[idx - 1] === ''))
      .join('\n');
  };

  const handleCopyText = async (row) => {
    const ok = await copyTextSafe(buildParentReportText(row));
    if (ok) {
      const key = `${row.student_id}-${row.week_start}`;
      setCopiedId(key);
      setTimeout(() => setCopiedId(null), 2500);
      addToast(
        'success',
        'Laporan Disalin',
        `Teks laporan mingguan ${row.student_name} siap ditempel ke WhatsApp.`
      );
    }
  };

  const handleSendWhatsApp = async (row) => {
    const key = `${row.student_id}-${row.week_start}`;
    setSendingKey(key);
    await handleSendParentNotification({
      student_id: row.student_id,
      parent_id: row.parentId,
      notification_type: 'weekly_report',
      channel: 'whatsapp',
      recipient_phone: row.parentPhone !== '-' ? row.parentPhone : null,
      title: `Laporan Mingguan — ${row.student_name} (${row.class_name})`,
      message_body: buildParentReportText(row),
      metadata: {
        week_start: row.week_start,
        week_end: row.week_end,
        attendance_rate_pct: row.attendance_rate_pct
      }
    });
    setSendingKey(null);
  };

  const scopedStudentsCount = useMemo(() => {
    if (selectedClass === 'semua') return students.length;
    return students.filter((s) => s.class_id === selectedClass).length;
  }, [students, selectedClass]);

  const activeClassObj = classes.find((c) => c.id === selectedClass);
  const activeClassTitle = activeClassObj
    ? activeClassObj.name
    : `Semua Kelas (${classes.length} Kelas)`;
  const activeClassPhaseLabel = activeClassObj
    ? formatPhaseLabel(activeClassObj.phase)
    : 'Seluruh Fase Sekolah';

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-4">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-[#29ABE2]/15 text-[#0369A1] border border-[#29ABE2]/35">
              <CalendarRange className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Komunikasi Orang Tua</span>
            </span>
            <h1 className="font-display text-xl sm:text-2xl font-extrabold text-[#1E293B] mt-2">
              Laporan Kehadiran Mingguan &amp; Notifikasi WhatsApp
            </h1>
            <p className="text-xs sm:text-sm text-[#334155] mt-1">
              Ringkasan kehadiran mingguan siswa untuk pemantauan wali kelas dan pengiriman langsung ke orang tua.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setWeekStart('')}
              className={`min-h-[42px] px-3.5 py-2 rounded-xl border text-xs font-bold transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0099A8] ${
                weekStart === ''
                  ? 'bg-[#006F7A] text-white border-[#006F7A]'
                  : 'bg-[#F8FAFC] text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              Semua Pekan
            </button>
            <button
              type="button"
              onClick={() => setWeekStart(getWeekStartIso(selectedDate))}
              className={`min-h-[42px] px-3.5 py-2 rounded-xl border text-xs font-bold transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0099A8] ${
                weekStart === getWeekStartIso(selectedDate)
                  ? 'bg-[#006F7A] text-white border-[#006F7A]'
                  : 'bg-[#F8FAFC] text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              Pekan Tanggal Terpilih
            </button>
          </div>
        </div>

        {/* Banner Indikator Kelas Aktif */}
        <div
          role="region"
          aria-label="Kelas aktif saat ini"
          className="rounded-2xl bg-gradient-to-r from-[#006F7A] to-[#008C9A] text-white p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border border-[#005B64]"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-white/15 border border-white/25 flex items-center justify-center shrink-0">
              <GraduationCap className="w-6 h-6 text-white" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-wider text-white/85">
                Sedang Melihat Laporan Kelas
              </p>
              <div className="flex flex-wrap items-center gap-2 mt-0.5">
                <span className="font-display text-lg sm:text-xl font-extrabold text-white truncate">
                  {activeClassTitle}
                </span>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-white/20 text-white border border-white/25">
                  {activeClassPhaseLabel}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:justify-end shrink-0 tabular-nums">
            <span className="inline-flex items-center px-3 py-1.5 rounded-xl bg-white text-[#006F7A] text-xs font-extrabold">
              {scopedStudentsCount} Siswa
            </span>
          </div>
        </div>
      </div>

      <ClassSearchFilterBar
        selectedClass={selectedClass}
        onClassChange={setSelectedClass}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder="Cari nama siswa, NIS, atau orang tua..."
        totalCount={weeklyData.length}
        filteredCount={enrichedRows.length}
        extraControls={
          <div className="flex flex-wrap items-center gap-2 text-xs font-bold tabular-nums">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-[#76BC21]/15 text-[#3F6B0B] border border-[#76BC21]/35">
              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{summaryStats.safe} Aman</span>
            </span>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-[#F37021]/15 text-[#B54708] border border-[#F37021]/35">
              <AlertCircle className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{summaryStats.attention} Perlu Perhatian</span>
            </span>
          </div>
        }
      />

      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 flex flex-col items-center gap-2 text-slate-500">
          <Loader2 className="w-6 h-6 animate-spin text-[#0099A8]" aria-hidden="true" />
          <p className="text-sm font-semibold">Memuat laporan mingguan dari Supabase...</p>
        </div>
      ) : enrichedRows.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-3">
          <div className="w-11 h-11 rounded-full bg-slate-100 text-slate-500 mx-auto flex items-center justify-center">
            <SearchX className="w-5 h-5" aria-hidden="true" />
          </div>
          <p className="font-display font-bold text-[#1E293B]">
            Tidak ada laporan mingguan pada filter saat ini
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {enrichedRows.map((row) => {
            const rowKey = `${row.student_id}-${row.week_start}`;
            const isAlert = row.statusPemantauan === 'Perlu Perhatian';
            return (
              <div
                key={rowKey}
                className={`bg-white rounded-2xl p-4 sm:p-5 border flex flex-col justify-between gap-3.5 transition ${
                  isAlert ? 'border-[#F37021]/45' : 'border-slate-200'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <span className="w-10 h-10 rounded-full shrink-0 bg-[#0099A8]/12 text-[#006F7A] flex items-center justify-center text-xs font-extrabold">
                      {getInitials(row.student_name)}
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h2 className="font-display font-extrabold text-[#1E293B] text-sm sm:text-base">
                          {row.student_name}
                        </h2>
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-[#29ABE2]/15 text-[#0369A1] border border-[#29ABE2]/30">
                          {row.class_name}
                        </span>
                        {row.gender && (
                          <span
                            className={`text-[11px] font-bold px-2 py-0.5 rounded-full border ${
                              row.gender === 'P'
                                ? 'bg-rose-50 text-[#9F1239] border-rose-200'
                                : 'bg-slate-100 text-[#1E293B] border-slate-200'
                            }`}
                          >
                            {row.gender === 'P' ? 'Perempuan' : 'Laki-laki'}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#334155] mt-0.5 truncate">
                        Wali: <strong className="text-[#1E293B]">{row.parentName}</strong>{' '}
                        <span className="text-slate-500 tabular-nums">({row.parentPhone})</span>
                      </p>
                      <p className="text-[11px] text-slate-500 tabular-nums mt-0.5">
                        Periode: {formatShortDateIndo(row.week_start)} – {formatShortDateIndo(row.week_end)} ({row.attendance_rate_pct}%)
                      </p>
                    </div>
                  </div>

                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-extrabold shrink-0 border ${
                      isAlert
                        ? 'bg-[#F37021]/15 text-[#B54708] border-[#F37021]/35'
                        : 'bg-[#76BC21]/15 text-[#3F6B0B] border-[#76BC21]/35'
                    }`}
                  >
                    {row.statusPemantauan}
                  </span>
                </div>

                <div className="grid grid-cols-6 gap-1.5 text-center tabular-nums">
                  {[
                    { k: 'Hadir', v: row.hadir_count, cls: 'text-[#3F6B0B] bg-[#76BC21]/12 border-[#76BC21]/25' },
                    { k: 'Telat', v: row.terlambat_count, cls: 'text-[#B54708] bg-[#F37021]/12 border-[#F37021]/25' },
                    { k: 'Sakit', v: row.sakit_count, cls: 'text-[#B91C1C] bg-[#E31E24]/10 border-[#E31E24]/20' },
                    { k: 'Izin', v: row.izin_count, cls: 'text-[#0369A1] bg-[#29ABE2]/12 border-[#29ABE2]/25' },
                    { k: 'Alpa', v: row.alpa_count, cls: 'text-[#991B1B] bg-rose-50 border-rose-200' },
                    { k: 'Pulang', v: row.pulang_awal_count, cls: 'text-[#006F7A] bg-[#0099A8]/10 border-[#0099A8]/25' }
                  ].map((box) => (
                    <div key={box.k} className={`rounded-xl border py-2 px-1 ${box.cls}`}>
                      <p className="text-[10px] font-bold opacity-90">{box.k}</p>
                      <p className="font-display text-sm sm:text-base font-extrabold mt-0.5">{box.v}</p>
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-slate-100">
                  <span className="text-xs text-slate-500 truncate max-w-[210px]">
                    {row.notes_summary || 'Tidak ada catatan khusus'}
                  </span>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setPreviewRow(row)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs transition cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Pratinjau</span>
                    </button>

                    {currentRole.canSendNotifications && (
                      <button
                        type="button"
                        disabled={sendingKey === rowKey}
                        onClick={() => handleSendWhatsApp(row)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#76BC21] hover:bg-[#65A31B] disabled:opacity-60 text-white font-bold text-xs transition cursor-pointer"
                      >
                        {sendingKey === rowKey ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                        ) : (
                          <Send className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                        <span>Kirim WA</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Riwayat Notifikasi Orang Tua Terbaru */}
      {currentRole.canSendNotifications && notifications.length > 0 && (
        <section className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Bell className="w-4 h-4 text-[#0099A8]" aria-hidden="true" />
              <h2 className="font-display font-extrabold text-[#1E293B] text-base">
                Riwayat Pengiriman Notifikasi Orang Tua
              </h2>
            </div>
            <span className="text-xs font-bold text-slate-500 tabular-nums">
              {notifications.length} catatan terbaru
            </span>
          </div>
          <div className="divide-y divide-slate-100">
            {notifications.slice(0, 8).map((n) => (
              <div key={n.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                <div className="space-y-0.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-[#1E293B]">{n.title}</span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#29ABE2]/15 text-[#0369A1]">
                      {n.channel?.toUpperCase()}
                    </span>
                    <span className="text-slate-500 tabular-nums">{n.recipient_phone || '-'}</span>
                  </div>
                  <p className="text-slate-500 truncate max-w-2xl">{n.message_body}</p>
                  <p className="text-[11px] text-slate-400 tabular-nums">
                    Dipicu oleh: {n.actor?.full_name || 'Sistem'} • {formatDateTimeWIB(n.sent_at || n.created_at)}
                  </p>
                </div>
                <span
                  className={`px-2.5 py-1 rounded-full text-[11px] font-bold border self-start sm:self-center ${
                    n.status === 'failed'
                      ? 'bg-[#E31E24]/12 text-[#B91C1C] border-[#E31E24]/30'
                      : n.status === 'pending'
                      ? 'bg-[#F37021]/15 text-[#B54708] border-[#F37021]/35'
                      : 'bg-[#76BC21]/15 text-[#3F6B0B] border-[#76BC21]/35'
                  }`}
                >
                  {n.status === 'delivered'
                    ? 'Terkirim (Delivered)'
                    : n.status === 'sent'
                    ? 'Terkirim'
                    : n.status === 'failed'
                    ? 'Gagal'
                    : 'Menunggu'}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Modal Pratinjau Pesan */}
      {previewRow && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setPreviewRow(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="weekly-modal-title"
            className="bg-white rounded-2xl border border-slate-200 shadow-lg max-w-lg w-full overflow-hidden"
          >
            <div className="px-6 py-4 bg-[#0099A8] text-white flex items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-white/85 tabular-nums">
                  {formatShortDateIndo(previewRow.week_start)} – {formatShortDateIndo(previewRow.week_end)}
                </p>
                <h2 id="weekly-modal-title" className="font-display font-extrabold text-base sm:text-lg">
                  Pratinjau Pesan Orang Tua
                </h2>
              </div>
              <button
                type="button"
                aria-label="Tutup jendela pratinjau"
                onClick={() => setPreviewRow(null)}
                className="p-2 rounded-xl bg-white/15 hover:bg-white/25 cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between gap-3 bg-[#F8FAFC] p-3.5 rounded-xl border border-slate-200">
                <div>
                  <p className="text-xs sm:text-sm font-bold text-[#1E293B]">{previewRow.parentName}</p>
                  <p className="text-xs text-slate-500 inline-flex items-center gap-1.5 mt-0.5 tabular-nums">
                    <Phone className="w-3.5 h-3.5 text-[#0099A8]" aria-hidden="true" />
                    <span>{previewRow.parentPhone}</span>
                  </p>
                </div>
                <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-[#29ABE2]/15 text-[#0369A1] border border-[#29ABE2]/30">
                  {previewRow.class_name}
                </span>
              </div>

              <div className="bg-[#76BC21]/8 border border-[#76BC21]/30 rounded-2xl p-4 space-y-2 max-h-72 overflow-y-auto text-xs sm:text-sm text-[#1E293B] leading-relaxed whitespace-pre-line">
                <div className="flex items-center gap-2 text-xs font-extrabold text-[#3F6B0B] pb-2 border-b border-[#76BC21]/20">
                  <MessageCircle className="w-4 h-4" aria-hidden="true" />
                  <span>Pratinjau Pesan WhatsApp</span>
                </div>
                {buildParentReportText(previewRow)}
              </div>

              <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setPreviewRow(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Tutup
                </button>
                <button
                  type="button"
                  onClick={() => handleCopyText(previewRow)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold cursor-pointer"
                >
                  {copiedId === `${previewRow.student_id}-${previewRow.week_start}` ? (
                    <>
                      <Check className="w-4 h-4" aria-hidden="true" />
                      <span>Tersalin!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4" aria-hidden="true" />
                      <span>Salin Teks</span>
                    </>
                  )}
                </button>
                {currentRole.canSendNotifications && (
                  <button
                    type="button"
                    disabled={sendingKey === `${previewRow.student_id}-${previewRow.week_start}`}
                    onClick={async () => {
                      await handleSendWhatsApp(previewRow);
                      setPreviewRow(null);
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#76BC21] hover:bg-[#65A31B] text-white text-xs font-bold cursor-pointer"
                  >
                    <Send className="w-4 h-4" aria-hidden="true" />
                    <span>Kirim via WhatsApp</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
