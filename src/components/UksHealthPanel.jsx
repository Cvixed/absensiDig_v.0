import React, { useState, useMemo, useEffect } from 'react';
import {
  Stethoscope,
  HeartPulse,
  ClipboardEdit,
  Phone,
  UserCheck,
  AlertCircle,
  CheckCircle2,
  CalendarDays,
  X,
  Loader2,
  Info,
  Send,
  MessageCircle
} from 'lucide-react';
import { useSchool } from '../context/SchoolContext';
import {
  UKS_STATUS_OPTIONS,
  UKS_STATUS_META,
  getUksStatusMeta,
  formatPhaseLabel
} from '../constants/schoolConfig';
import { formatShortDateIndo, getInitials } from '../utils/formatters';
import { resolveStudentParentContact, normalizeWhatsAppPhone } from '../utils/whatsapp';
import { fetchStudentHealthSummary } from '../services/reportService';
import { translateSupabaseError } from '../services/errorTranslator';

function buildUksWaMessage(item, rec, contactName) {
  const dateText = rec?.attendance_date
    ? formatShortDateIndo(rec.attendance_date)
    : item.latest_sick_date
    ? formatShortDateIndo(item.latest_sick_date)
    : '-';
  const uksStatusLabel = getUksStatusMeta(
    rec?.uks_followup_status || item.latest_uks_followup_status
  ).label;
  const complaintText = rec?.health_notes || item.medical_notes || 'Sedang dalam pemantauan UKS';
  const actionText = rec?.uks_followup_notes || '-';

  const cleanContactName = String(contactName || '').trim();
  const salutation =
    cleanContactName && !/^orang\s*tua/i.test(cleanContactName)
      ? `Yth. ${cleanContactName}, Orang Tua/Wali ${item.student_name} (${item.class_name || 'SD Binekas'}),`
      : `Yth. Orang Tua/Wali ${item.student_name} (${item.class_name || 'SD Binekas'}),`;

  return [
    salutation,
    '',
    `Kami dari Unit Kesehatan Sekolah (UKS) SD Binekas menginformasikan kondisi kesehatan ananda pada ${dateText}:`,
    `• Status UKS: ${uksStatusLabel}`,
    `• Keluhan / Kondisi: ${complaintText}`,
    `• Tindakan UKS: ${actionText}`,
    '',
    'Mohon perhatian dan konfirmasinya. Terima kasih.'
  ].join('\n');
}

/**
 * Panel Kesehatan & Layanan UKS terhubung ke `public.v_student_health_summary`.
 * Mematuhi column-level guard PostgreSQL untuk role `uks`: hanya memperbarui
 * `health_notes`, `uks_followup_status`, dan `uks_followup_notes` (tanpa mengubah `status`).
 */
export default function UksHealthPanel({ selectedClass = 'semua', searchQuery = '' }) {
  const {
    currentRole,
    students,
    dataVersion,
    handleUpdateUksRecord,
    handleSendParentNotification,
    addToast
  } = useSchool();

  const [healthSummaries, setHealthSummaries] = useState([]);
  const [loading, setLoading] = useState(false);

  const [editingTarget, setEditingTarget] = useState(null);
  const [saving, setSaving] = useState(false);
  const [formState, setFormState] = useState({
    attendanceId: '',
    attendanceDate: '',
    healthNotes: '',
    uksFollowupStatus: 'perlu_pemantauan',
    uksFollowupNotes: ''
  });

  const [waTarget, setWaTarget] = useState(null);
  const [sendingWa, setSendingWa] = useState(false);
  const [waForm, setWaForm] = useState({
    attendanceId: '',
    attendanceDate: '',
    parentId: null,
    parentName: 'Orang Tua/Wali',
    recipientPhone: '',
    hasRegisteredContact: false,
    editingPhone: false,
    messageBody: ''
  });
  const [waError, setWaError] = useState('');

  const canEdit = Boolean(currentRole?.canEditUksFollowUp);
  const canSendWa = Boolean(currentRole?.canSendNotifications);

  const studentById = useMemo(() => {
    const map = new Map();
    (students || []).forEach((s) => {
      map.set(s.id, s);
    });
    return map;
  }, [students]);

  const resolveUksParentContact = (item) => {
    const studentObj = studentById.get(item.student_id) || {};
    return resolveStudentParentContact({
      ...studentObj,
      emergency_contact_name: item.emergency_contact_name || studentObj.emergency_contact_name,
      emergency_contact_phone: item.emergency_contact_phone || studentObj.emergency_contact_phone
    });
  };

  useEffect(() => {
    let active = true;
    const loadHealth = async () => {
      setLoading(true);
      try {
        const rows = await fetchStudentHealthSummary({
          classId: selectedClass
        });
        if (active) setHealthSummaries(rows);
      } catch (err) {
        if (active) addToast('error', 'Gagal Memuat Data UKS', translateSupabaseError(err));
      } finally {
        if (active) setLoading(false);
      }
    };
    loadHealth();
    return () => {
      active = false;
    };
  }, [selectedClass, dataVersion, addToast]);

  useEffect(() => {
    if (!editingTarget && !waTarget) return undefined;
    const handleKeyDown = (e) => {
      if (e.key !== 'Escape') return;
      if (waTarget && !sendingWa) {
        setWaTarget(null);
      } else if (editingTarget && !saving) {
        setEditingTarget(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [editingTarget, saving, waTarget, sendingWa]);

  const filteredSummaries = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return healthSummaries.filter((item) => {
      if (!q) return true;
      return (
        (item.student_name || '').toLowerCase().includes(q) ||
        (item.nis || '').toLowerCase().includes(q) ||
        (item.class_name || '').toLowerCase().includes(q)
      );
    });
  }, [healthSummaries, searchQuery]);

  const kpi = useMemo(() => {
    const totalStudents = filteredSummaries.length;
    const totalSickDays = filteredSummaries.reduce((acc, s) => acc + (s.sick_days_count || 0), 0);
    const needAttention = filteredSummaries.filter((s) => s.needs_attention).length;
    const handled = filteredSummaries.filter(
      (s) => s.latest_uks_followup_status === 'sudah_ditangani'
    ).length;
    return { totalStudents, totalSickDays, needAttention, handled };
  }, [filteredSummaries]);

  const openEditModal = (summary, specificRecord = null) => {
    const records = Array.isArray(summary.health_records) ? summary.health_records : [];
    const targetRec = specificRecord || records[0];
    if (!targetRec?.attendance_id) {
      addToast('warning', 'Tidak Ada Catatan', 'Belum ada ID absensi sakit yang dapat diperbarui.');
      return;
    }

    setFormState({
      attendanceId: targetRec.attendance_id,
      attendanceDate: targetRec.attendance_date || summary.latest_sick_date,
      healthNotes: targetRec.health_notes || '',
      uksFollowupStatus: targetRec.uks_followup_status || 'perlu_pemantauan',
      uksFollowupNotes: targetRec.uks_followup_notes || ''
    });
    setEditingTarget(summary);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!editingTarget || !formState.attendanceId || saving) return;

    setSaving(true);
    const res = await handleUpdateUksRecord(formState.attendanceId, editingTarget.student_name, {
      health_notes: formState.healthNotes.trim(),
      uks_followup_status: formState.uksFollowupStatus,
      uks_followup_notes: formState.uksFollowupNotes.trim()
    });
    setSaving(false);

    if (res.ok) {
      setEditingTarget(null);
    }
  };

  const openWaModal = (summary, specificRecord = null) => {
    const records = Array.isArray(summary.health_records) ? summary.health_records : [];
    const targetRec = specificRecord || records[0] || null;
    const contact = resolveUksParentContact(summary);

    setWaForm({
      attendanceId: targetRec?.attendance_id || '',
      attendanceDate: targetRec?.attendance_date || summary.latest_sick_date || '',
      parentId: contact.parentId || null,
      parentName: contact.parentName || 'Orang Tua/Wali',
      recipientPhone: contact.phone || '',
      hasRegisteredContact: Boolean(contact.hasPhone),
      editingPhone: !contact.hasPhone,
      messageBody: buildUksWaMessage(summary, targetRec, contact.parentName)
    });
    setWaError('');
    setWaTarget(summary);
  };

  const handleSubmitWa = async (e) => {
    e.preventDefault();
    if (!waTarget || sendingWa) return;

    const cleanPhone = normalizeWhatsAppPhone(waForm.recipientPhone);
    if (!cleanPhone) {
      setWaError('Nomor WhatsApp orang tua/wali wajib diisi (misal 6281234567890).');
      return;
    }
    if (!waForm.messageBody.trim()) {
      setWaError('Isi pesan keterangan status anak wajib diisi.');
      return;
    }

    setWaError('');
    setSendingWa(true);
    const matchedRec = Array.isArray(waTarget.health_records)
      ? waTarget.health_records.find((r) => r.attendance_id === waForm.attendanceId)
      : null;

    const res = await handleSendParentNotification({
      student_id: waTarget.student_id,
      parent_id: waForm.parentId || null,
      attendance_id: waForm.attendanceId || null,
      notification_type: 'health_notice',
      channel: 'whatsapp',
      recipient_phone: cleanPhone,
      title: `Info Kesehatan UKS — ${waTarget.student_name}`,
      message_body: waForm.messageBody.trim(),
      metadata: {
        attendance_date: waForm.attendanceDate || waTarget.latest_sick_date,
        uks_followup_status:
          matchedRec?.uks_followup_status || waTarget.latest_uks_followup_status || 'perlu_pemantauan'
      }
    });
    setSendingWa(false);

    if (res.ok) {
      setWaTarget(null);
    } else if (res.error) {
      setWaError(res.error);
    }
  };

  return (
    <div className="space-y-5">
      {/* Banner Informasi UKS */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#76BC21]/15 text-[#3F6B0B] flex items-center justify-center shrink-0">
            <Stethoscope className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <h2 className="font-display text-lg font-extrabold text-[#1E293B]">
              Pemantauan Kualitas Kesehatan &amp; Tindak Lanjut UKS
            </h2>
            <p className="text-xs sm:text-sm text-slate-600">
              Menampilkan siswa dengan status <strong>Sakit</strong> atau catatan kesehatan. Petugas
              UKS dapat memperbarui catatan kondisi medis dan tindak lanjut penanganan UKS secara
              langsung.
            </p>
          </div>
        </div>

        {currentRole.id === 'uks' && (
          <div className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-[#76BC21]/10 border border-[#76BC21]/30 text-xs font-semibold text-[#3F6B0B] shrink-0">
            <Info className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Akses UKS khusus data kesehatan &amp; tindak lanjut</span>
          </div>
        )}
      </div>

      {/* 4 Kartu KPI UKS */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <p className="text-xs font-semibold text-slate-500">Siswa Tercatat Sakit</p>
          <p className="font-display text-2xl font-extrabold text-[#1E293B] mt-1 tabular-nums">
            {kpi.totalStudents}
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <p className="text-xs font-semibold text-slate-500">Total Hari Sakit</p>
          <p className="font-display text-2xl font-extrabold text-[#B91C1C] mt-1 tabular-nums">
            {kpi.totalSickDays}
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <p className="text-xs font-semibold text-slate-500">Perlu Pemantauan / Penanganan</p>
          <p className="font-display text-2xl font-extrabold text-[#B54708] mt-1 tabular-nums">
            {kpi.needAttention}
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <p className="text-xs font-semibold text-slate-500">Sudah Ditangani</p>
          <p className="font-display text-2xl font-extrabold text-[#3F6B0B] mt-1 tabular-nums">
            {kpi.handled}
          </p>
        </div>
      </div>

      {/* Daftar Kartu Siswa Sakit */}
      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 flex flex-col items-center gap-2 text-slate-500">
          <Loader2 className="w-6 h-6 animate-spin text-[#0099A8]" aria-hidden="true" />
          <p className="text-sm font-semibold">Memuat ringkasan kesehatan siswa...</p>
        </div>
      ) : filteredSummaries.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-2">
          <CheckCircle2 className="w-10 h-10 text-[#76BC21] mx-auto" aria-hidden="true" />
          <p className="font-display text-base font-extrabold text-[#1E293B]">
            Tidak ada siswa sakit atau catatan kesehatan pada filter saat ini
          </p>
          <p className="text-xs sm:text-sm text-slate-500">
            Data otomatis muncul saat wali kelas atau operator mencatat siswa berstatus Sakit.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredSummaries.map((item) => {
            const statusMeta = getUksStatusMeta(item.latest_uks_followup_status);
            const records = Array.isArray(item.health_records) ? item.health_records : [];
            const parentContact = resolveUksParentContact(item);

            return (
              <article
                key={`${item.student_id}-${item.year_month}`}
                className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4"
              >
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div className="w-11 h-11 rounded-full bg-[#E31E24]/10 text-[#B91C1C] border border-[#E31E24]/20 font-extrabold text-xs flex items-center justify-center shrink-0">
                      {getInitials(item.student_name)}
                    </div>
                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-display font-extrabold text-[#1E293B] text-base">
                          {item.student_name}
                        </h3>
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#29ABE2]/15 text-[#0369A1] border border-[#29ABE2]/30">
                          {item.class_name} • {formatPhaseLabel(item.phase)}
                        </span>
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#E31E24]/12 text-[#B91C1C] border border-[#E31E24]/30 tabular-nums">
                          {item.sick_days_count} Hari Sakit
                        </span>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${statusMeta.badgeClass}`}
                        >
                          {statusMeta.label}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                        <span className="font-mono tabular-nums">NIS: {item.nis}</span>
                        {item.latest_sick_date && (
                          <span className="inline-flex items-center gap-1 tabular-nums">
                            <CalendarDays className="w-3.5 h-3.5 text-[#0099A8]" aria-hidden="true" />
                            Terakhir sakit: {formatShortDateIndo(item.latest_sick_date)}
                          </span>
                        )}
                        {parentContact.hasPhone ? (
                          <span className="inline-flex items-center gap-1 tabular-nums text-[#006F7A] font-semibold">
                            <Phone className="w-3.5 h-3.5 text-[#0099A8]" aria-hidden="true" />
                            Orang Tua: {parentContact.parentName} ({parentContact.phone})
                          </span>
                        ) : item.emergency_contact_phone ? (
                          <span className="inline-flex items-center gap-1 tabular-nums">
                            <Phone className="w-3.5 h-3.5 text-[#0099A8]" aria-hidden="true" />
                            {item.emergency_contact_name} ({item.emergency_contact_phone})
                          </span>
                        ) : null}
                      </div>

                      {item.medical_notes && (
                        <p className="text-xs font-semibold text-[#B91C1C] bg-[#E31E24]/8 border border-[#E31E24]/20 rounded-lg px-2.5 py-1 inline-flex items-center gap-1.5">
                          <HeartPulse className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>Riwayat Medis Dasar: {item.medical_notes}</span>
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {canSendWa && (
                      <button
                        type="button"
                        onClick={() => openWaModal(item)}
                        className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#76BC21] hover:bg-[#65A31B] text-white text-xs sm:text-sm font-bold transition cursor-pointer shrink-0"
                      >
                        <Send className="w-4 h-4" aria-hidden="true" />
                        <span>Kirim WA Orang Tua</span>
                      </button>
                    )}
                    {canEdit && (
                      <button
                        type="button"
                        onClick={() => openEditModal(item)}
                        className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#0099A8] hover:bg-[#007E8B] text-white text-xs sm:text-sm font-bold transition cursor-pointer shrink-0"
                      >
                        <ClipboardEdit className="w-4 h-4" aria-hidden="true" />
                        <span>Perbarui Tindak Lanjut UKS</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Daftar Kejadian Sakit & Tindak Lanjut per Tanggal */}
                {records.length > 0 && (
                  <div className="space-y-2 pt-3 border-t border-slate-100">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      Riwayat Keluhan &amp; Penanganan per Tanggal
                    </p>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                      {records.map((rec) => {
                        const recMeta = getUksStatusMeta(rec.uks_followup_status);
                        return (
                          <div
                            key={rec.attendance_id}
                            className="rounded-xl bg-[#F8FAFC] border border-slate-200 p-3 space-y-2"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-bold text-[#1E293B] tabular-nums">
                                {formatShortDateIndo(rec.attendance_date)}
                              </span>
                              <div className="flex items-center gap-2">
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${recMeta.badgeClass}`}
                                >
                                  {recMeta.label}
                                </span>
                                {canSendWa && (
                                  <button
                                    type="button"
                                    onClick={() => openWaModal(item, rec)}
                                    className="text-[11px] font-bold text-[#3F6B0B] hover:underline cursor-pointer"
                                  >
                                    Kirim WA
                                  </button>
                                )}
                                {canEdit && (
                                  <button
                                    type="button"
                                    onClick={() => openEditModal(item, rec)}
                                    className="text-[11px] font-bold text-[#007E8B] hover:underline cursor-pointer"
                                  >
                                    Edit
                                  </button>
                                )}
                              </div>
                            </div>
                            <p className="text-xs text-slate-700">
                              <strong>Keluhan:</strong> {rec.health_notes || 'Belum diisi'}
                            </p>
                            <p className="text-xs text-slate-600">
                              <strong>Tindak Lanjut UKS:</strong>{' '}
                              {rec.uks_followup_notes || 'Belum ada catatan tindakan'}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* Modal Edit Tindak Lanjut UKS (Hanya Kolom Kesehatan) */}
      {editingTarget && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-[1px] flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setEditingTarget(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="uks-modal-title"
            className="bg-white rounded-2xl border border-slate-200 shadow-xl max-w-lg w-full overflow-hidden"
          >
            <div className="flex items-start justify-between gap-3 p-5 border-b border-slate-100">
              <div className="space-y-1">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#76BC21]/15 text-[#3F6B0B] border border-[#76BC21]/30">
                  <Stethoscope className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Tindak Lanjut UKS</span>
                </span>
                <h3 id="uks-modal-title" className="font-display text-lg font-extrabold text-[#1E293B]">
                  {editingTarget.student_name}
                </h3>
                <p className="text-xs text-slate-500 tabular-nums">
                  {editingTarget.class_name} • Tanggal Sakit:{' '}
                  {formatShortDateIndo(formState.attendanceDate)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingTarget(null)}
                aria-label="Tutup form UKS"
                className="p-2 rounded-xl text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-5 space-y-4">
              {Array.isArray(editingTarget.health_records) &&
                editingTarget.health_records.length > 1 && (
                  <div>
                    <label
                      htmlFor="uks-record-date"
                      className="block text-xs font-bold text-[#1E293B] mb-1"
                    >
                      Pilih Tanggal Catatan Sakit
                    </label>
                    <select
                      id="uks-record-date"
                      value={formState.attendanceId}
                      onChange={(e) => {
                        const found = editingTarget.health_records.find(
                          (r) => r.attendance_id === e.target.value
                        );
                        if (found) {
                          setFormState({
                            attendanceId: found.attendance_id,
                            attendanceDate: found.attendance_date,
                            healthNotes: found.health_notes || '',
                            uksFollowupStatus: found.uks_followup_status || 'perlu_pemantauan',
                            uksFollowupNotes: found.uks_followup_notes || ''
                          });
                        }
                      }}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-xs sm:text-sm font-semibold text-[#1E293B]"
                    >
                      {editingTarget.health_records.map((r) => (
                        <option key={r.attendance_id} value={r.attendance_id}>
                          {formatShortDateIndo(r.attendance_date)} —{' '}
                          {getUksStatusMeta(r.uks_followup_status).label}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

              <div>
                <label
                  htmlFor="uks-health-notes"
                  className="block text-xs font-bold text-[#1E293B] mb-1"
                >
                  Catatan Keluhan / Kondisi Kesehatan
                </label>
                <textarea
                  id="uks-health-notes"
                  rows={2}
                  value={formState.healthNotes}
                  onChange={(e) =>
                    setFormState((prev) => ({ ...prev, healthNotes: e.target.value }))
                  }
                  placeholder="Misal: Demam 38.2°C dan batuk ringan..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white text-xs sm:text-sm text-[#1E293B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0099A8]"
                />
              </div>

              <div>
                <label
                  htmlFor="uks-followup-status"
                  className="block text-xs font-bold text-[#1E293B] mb-1"
                >
                  Status Tindak Lanjut UKS
                </label>
                <select
                  id="uks-followup-status"
                  value={formState.uksFollowupStatus}
                  onChange={(e) =>
                    setFormState((prev) => ({ ...prev, uksFollowupStatus: e.target.value }))
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white text-xs sm:text-sm font-semibold text-[#1E293B] cursor-pointer"
                >
                  {UKS_STATUS_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {UKS_STATUS_META[opt].label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="uks-followup-notes"
                  className="block text-xs font-bold text-[#1E293B] mb-1"
                >
                  Catatan Penanganan / Tindak Lanjut UKS
                </label>
                <textarea
                  id="uks-followup-notes"
                  rows={3}
                  value={formState.uksFollowupNotes}
                  onChange={(e) =>
                    setFormState((prev) => ({ ...prev, uksFollowupNotes: e.target.value }))
                  }
                  placeholder="Misal: Diberi istirahat di UKS, kompres hangat, dan dihubungkan ke orang tua..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white text-xs sm:text-sm text-[#1E293B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0099A8]"
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditingTarget(null)}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0099A8] hover:bg-[#007E8B] disabled:opacity-60 text-white text-xs font-bold cursor-pointer"
                >
                  {saving ? (
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <UserCheck className="w-4 h-4" aria-hidden="true" />
                  )}
                  <span>Simpan Tindak Lanjut</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Kirim Pesan WhatsApp Orang Tua (Khusus UKS) */}
      {waTarget && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-[1px] flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget && !sendingWa) setWaTarget(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="uks-wa-modal-title"
            className="bg-white rounded-2xl border border-slate-200 shadow-xl max-w-lg w-full overflow-hidden"
          >
            <div className="flex items-start justify-between gap-3 p-5 border-b border-slate-100">
              <div className="space-y-1">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg text-[11px] font-bold bg-[#76BC21]/15 text-[#3F6B0B] border border-[#76BC21]/30">
                  <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Pemberitahuan Kesehatan UKS</span>
                </span>
                <h3 id="uks-wa-modal-title" className="font-display text-lg font-extrabold text-[#1E293B]">
                  Kirim WhatsApp ke Orang Tua
                </h3>
                <p className="text-xs text-slate-500">
                  {waTarget.student_name} • {waTarget.class_name}
                </p>
              </div>
              <button
                type="button"
                disabled={sendingWa}
                onClick={() => setWaTarget(null)}
                aria-label="Tutup modal WhatsApp UKS"
                className="p-2 rounded-xl text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSubmitWa} className="p-5 space-y-4">
              {Array.isArray(waTarget.health_records) && waTarget.health_records.length > 1 && (
                <div>
                  <label
                    htmlFor="uks-wa-date"
                    className="block text-xs font-bold text-[#1E293B] mb-1"
                  >
                    Pilih Tanggal Status Kesehatan
                  </label>
                  <select
                    id="uks-wa-date"
                    value={waForm.attendanceId}
                    onChange={(e) => {
                      const found = waTarget.health_records.find(
                        (r) => r.attendance_id === e.target.value
                      );
                      if (found) {
                        setWaForm((prev) => ({
                          ...prev,
                          attendanceId: found.attendance_id,
                          attendanceDate: found.attendance_date,
                          messageBody: buildUksWaMessage(waTarget, found, prev.parentName)
                        }));
                      }
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-xs sm:text-sm font-semibold text-[#1E293B]"
                  >
                    {waTarget.health_records.map((r) => (
                      <option key={r.attendance_id} value={r.attendance_id}>
                        {formatShortDateIndo(r.attendance_date)} —{' '}
                        {getUksStatusMeta(r.uks_followup_status).label}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <label
                    htmlFor="uks-wa-phone"
                    className="block text-xs font-bold text-[#1E293B]"
                  >
                    Nomor WhatsApp Orang Tua / Wali ({waForm.parentName}) *
                  </label>
                  {waForm.hasRegisteredContact && (
                    <button
                      type="button"
                      onClick={() =>
                        setWaForm((prev) => ({ ...prev, editingPhone: !prev.editingPhone }))
                      }
                      className="text-[11px] font-bold text-[#007E8B] hover:underline cursor-pointer"
                    >
                      {waForm.editingPhone ? 'Gunakan Nomor Terdaftar' : 'Ubah Nomor'}
                    </button>
                  )}
                </div>

                {waForm.hasRegisteredContact && !waForm.editingPhone ? (
                  <div className="rounded-xl border border-[#76BC21]/35 bg-[#76BC21]/10 px-3.5 py-2.5 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Phone className="w-4 h-4 text-[#3F6B0B] shrink-0" aria-hidden="true" />
                      <div className="min-w-0">
                        <p className="text-xs font-extrabold text-[#1E293B] truncate">
                          {waForm.parentName}
                        </p>
                        <p className="text-xs font-bold text-[#3F6B0B] tabular-nums">
                          {waForm.recipientPhone}
                        </p>
                      </div>
                    </div>
                    <span className="px-2 py-0.5 rounded-lg text-[10px] font-bold bg-white/80 text-[#3F6B0B] border border-[#76BC21]/30 shrink-0">
                      Nomor Terdaftar
                    </span>
                  </div>
                ) : (
                  <>
                    <input
                      id="uks-wa-phone"
                      type="tel"
                      value={waForm.recipientPhone}
                      onChange={(e) =>
                        setWaForm((prev) => ({ ...prev, recipientPhone: e.target.value }))
                      }
                      placeholder="Contoh: 6281234567890"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white text-xs sm:text-sm tabular-nums text-[#1E293B]"
                    />
                    <p className="text-[11px] text-slate-500 mt-1">
                      Nomor belum terdeteksi pada data siswa. Isi manual atau sinkronkan akun orang
                      tua di Manajemen Akun.
                    </p>
                  </>
                )}
              </div>

              <div>
                <label
                  htmlFor="uks-wa-message"
                  className="block text-xs font-bold text-[#1E293B] mb-1"
                >
                  Keterangan Status Anak (Isi Pesan WhatsApp) *
                </label>
                <textarea
                  id="uks-wa-message"
                  rows={7}
                  value={waForm.messageBody}
                  onChange={(e) => setWaForm((prev) => ({ ...prev, messageBody: e.target.value }))}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white text-xs sm:text-sm text-[#1E293B] leading-relaxed"
                />
              </div>

              {waError && (
                <div
                  role="alert"
                  className="p-3 rounded-xl bg-[#E31E24]/10 border border-[#E31E24]/30 text-xs font-semibold text-[#B91C1C] flex items-center gap-2"
                >
                  <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{waError}</span>
                </div>
              )}

              <div className="flex justify-end gap-2.5 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  disabled={sendingWa}
                  onClick={() => setWaTarget(null)}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={sendingWa}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#76BC21] hover:bg-[#65A31B] disabled:opacity-60 text-white text-xs font-bold cursor-pointer"
                >
                  {sendingWa ? (
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Send className="w-4 h-4" aria-hidden="true" />
                  )}
                  <span>Kirim via WhatsApp</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
