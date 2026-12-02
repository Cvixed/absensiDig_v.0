import React, { useState, useEffect, useMemo } from 'react';
import {
  Clock,
  ShieldCheck,
  Save,
  CheckCircle2,
  AlertTriangle,
  ArrowLeft,
  Loader2,
  SlidersHorizontal
} from 'lucide-react';
import { useSchool } from '../context/SchoolContext';
import { PHASE_OPTIONS, formatPhaseLabel } from '../constants/schoolConfig';
import { formatDateIndo } from '../utils/formatters';

/**
 * Modul Kontrol Jam Masuk & Jam Pulang Sekolah (Khusus Admin IT).
 * Mengelola `school_start_time` dan `school_end_time` pada `public.classes`
 * sehingga setiap pencatatan absensi otomatis mencatat jam masuk & jam pulang.
 */
export default function ScheduleSettingsModule() {
  const {
    currentRole,
    classes,
    selectedDate,
    masterLoading,
    handleUpdateClassSchedules,
    setActiveModule
  } = useSchool();

  const [draftTimes, setDraftTimes] = useState({});
  const [bulkPhase, setBulkPhase] = useState('semua');
  const [bulkStart, setBulkStart] = useState('07:00');
  const [bulkEnd, setBulkEnd] = useState('14:00');
  const [syncAttendanceDate, setSyncAttendanceDate] = useState(true);
  const [savingAll, setSavingAll] = useState(false);
  const [savingClassId, setSavingClassId] = useState(null);

  // Sinkronkan draft lokal setiap kali master `classes` dimuat/diperbarui
  useEffect(() => {
    const next = {};
    classes.forEach((cls) => {
      next[cls.id] = {
        start: (cls.school_start_time || '07:00:00').slice(0, 5),
        end: (cls.school_end_time || '14:00:00').slice(0, 5)
      };
    });
    setDraftTimes(next);
  }, [classes]);

  const sortedClasses = useMemo(
    () =>
      [...classes].sort(
        (a, b) => (a.grade_level ?? 99) - (b.grade_level ?? 99) || a.name.localeCompare(b.name)
      ),
    [classes]
  );

  const dirtyUpdates = useMemo(() => {
    return sortedClasses
      .filter((cls) => {
        const d = draftTimes[cls.id];
        if (!d) return false;
        const origStart = (cls.school_start_time || '07:00:00').slice(0, 5);
        const origEnd = (cls.school_end_time || '14:00:00').slice(0, 5);
        return d.start !== origStart || d.end !== origEnd;
      })
      .map((cls) => {
        const d = draftTimes[cls.id];
        return {
          classId: cls.id,
          name: cls.name,
          schoolStartTime: d.start,
          schoolEndTime: d.end,
          isValid: Boolean(d.start && d.end && d.end > d.start)
        };
      });
  }, [sortedClasses, draftTimes]);

  const updateClassDraft = (classId, field, value) => {
    setDraftTimes((prev) => ({
      ...prev,
      [classId]: {
        ...(prev[classId] || { start: '07:00', end: '14:00' }),
        [field]: value
      }
    }));
  };

  const handleSaveSingle = async (cls) => {
    const d = draftTimes[cls.id];
    if (!d || !d.start || !d.end || d.end <= d.start) return;
    setSavingClassId(cls.id);
    await handleUpdateClassSchedules(
      [
        {
          classId: cls.id,
          schoolStartTime: d.start,
          schoolEndTime: d.end
        }
      ],
      { syncToDate: syncAttendanceDate, targetDate: selectedDate }
    );
    setSavingClassId(null);
  };

  const handleSaveAllDirty = async () => {
    if (dirtyUpdates.length === 0 || dirtyUpdates.some((u) => !u.isValid)) return;
    setSavingAll(true);
    await handleUpdateClassSchedules(dirtyUpdates, {
      syncToDate: syncAttendanceDate,
      targetDate: selectedDate
    });
    setSavingAll(false);
  };

  const handleApplyBulk = async (e) => {
    e.preventDefault();
    if (!bulkStart || !bulkEnd || bulkEnd <= bulkStart) return;
    const targets =
      bulkPhase === 'semua'
        ? sortedClasses
        : sortedClasses.filter((cls) => cls.phase === bulkPhase);
    if (targets.length === 0) return;

    setSavingAll(true);
    const updates = targets.map((cls) => ({
      classId: cls.id,
      schoolStartTime: bulkStart,
      schoolEndTime: bulkEnd
    }));
    await handleUpdateClassSchedules(updates, {
      syncToDate: syncAttendanceDate,
      targetDate: selectedDate
    });
    setSavingAll(false);
  };

  if (!currentRole?.canManageSchedule) {
    return (
      <section className="max-w-xl mx-auto py-8">
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-[#0099A8]/12 text-[#007E8B] flex items-center justify-center mx-auto">
            <ShieldCheck className="w-7 h-7" aria-hidden="true" />
          </div>
          <h1 className="font-display text-xl font-extrabold text-[#1E293B]">
            Halaman Khusus Admin IT Sekolah
          </h1>
          <p className="text-sm text-slate-600">
            Pengaturan jam masuk dan jam pulang kelas hanya dapat dikelola oleh Admin IT.
          </p>
          <button
            type="button"
            onClick={() => setActiveModule('absensi_harian')}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0099A8] text-white text-sm font-bold cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Kembali</span>
          </button>
        </div>
      </section>
    );
  }

  const bulkInvalid = !bulkStart || !bulkEnd || bulkEnd <= bulkStart;

  return (
    <div className="space-y-5">
      {/* Header Panel */}
      <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-[#0099A8]/12 text-[#007E8B] border border-[#0099A8]/25">
            <Clock className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Kontrol Jam Sekolah • Admin IT</span>
          </span>
          <h1 className="font-display text-xl sm:text-2xl font-extrabold text-[#1E293B]">
            Pengaturan Jam Masuk &amp; Jam Pulang
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 max-w-2xl">
            Atur jam masuk dan jam pulang untuk setiap kelas (Kelas 1–6). Saat guru atau admin
            mencatat absensi manual (Hadir/Terlambat/Pulang Awal) maupun impor CSV, data jam masuk
            dan jam pulang langsung tercatat otomatis sesuai pengaturan ini.
          </p>
        </div>

        <button
          type="button"
          disabled={
            savingAll || dirtyUpdates.length === 0 || dirtyUpdates.some((u) => !u.isValid)
          }
          onClick={handleSaveAllDirty}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#0099A8] hover:bg-[#007E8B] disabled:bg-slate-200 disabled:text-slate-400 text-white font-bold text-xs sm:text-sm shrink-0 cursor-pointer disabled:cursor-not-allowed transition"
        >
          {savingAll ? (
            <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
          ) : (
            <Save className="w-4 h-4" aria-hidden="true" />
          )}
          <span>
            Simpan Semua Perubahan {dirtyUpdates.length > 0 ? `(${dirtyUpdates.length})` : ''}
          </span>
        </button>
      </section>

      {/* Pengaturan Cepat Massal (Per Fase atau Semua Kelas) */}
      <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="w-4 h-4 text-[#0099A8]" aria-hidden="true" />
            <h2 className="font-display font-extrabold text-base text-[#1E293B]">
              Terapkan Jam Masuk &amp; Pulang Massal
            </h2>
          </div>
          <span className="text-xs text-slate-500">
            Tanggal absensi aktif: <strong className="text-[#006F7A]">{formatDateIndo(selectedDate)}</strong>
          </span>
        </div>

        <form onSubmit={handleApplyBulk} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end">
          <div className="lg:col-span-4">
            <label
              htmlFor="bulk-phase-select"
              className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1.5"
            >
              Target Kelas / Fase
            </label>
            <select
              id="bulk-phase-select"
              value={bulkPhase}
              onChange={(e) => setBulkPhase(e.target.value)}
              className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white text-sm font-semibold text-slate-800 cursor-pointer"
            >
              <option value="semua">Semua Kelas (Kelas 1–6)</option>
              {PHASE_OPTIONS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-2">
            <label
              htmlFor="bulk-start-time"
              className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1.5"
            >
              Jam Masuk (WIB)
            </label>
            <input
              id="bulk-start-time"
              type="time"
              value={bulkStart}
              onChange={(e) => setBulkStart(e.target.value)}
              className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white text-sm font-bold text-slate-800 tabular-nums"
            />
          </div>

          <div className="lg:col-span-2">
            <label
              htmlFor="bulk-end-time"
              className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1.5"
            >
              Jam Pulang (WIB)
            </label>
            <input
              id="bulk-end-time"
              type="time"
              value={bulkEnd}
              onChange={(e) => setBulkEnd(e.target.value)}
              className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white text-sm font-bold text-slate-800 tabular-nums"
            />
          </div>

          <div className="lg:col-span-4 flex justify-end">
            <button
              type="submit"
              disabled={savingAll || bulkInvalid}
              className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#76BC21] hover:bg-[#65A31B] disabled:bg-slate-200 disabled:text-slate-400 text-white text-xs sm:text-sm font-bold transition cursor-pointer disabled:cursor-not-allowed"
            >
              {savingAll ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
              )}
              <span>Terapkan Jam ke Target</span>
            </button>
          </div>
        </form>

        {bulkInvalid && (
          <p className="text-xs font-semibold text-[#B91C1C] flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4" aria-hidden="true" />
            <span>Jam pulang harus lebih akhir daripada jam masuk.</span>
          </p>
        )}

        <label className="inline-flex items-center gap-2.5 pt-1 text-xs sm:text-sm text-slate-700 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={syncAttendanceDate}
            onChange={(e) => setSyncAttendanceDate(e.target.checked)}
            className="w-4 h-4 rounded border-slate-300 text-[#0099A8] focus:ring-[#0099A8] cursor-pointer"
          />
          <span>
            Sekaligus perbarui data <strong>jam masuk &amp; jam pulang</strong> pada absensi tanggal{' '}
            <strong>{formatDateIndo(selectedDate)}</strong> yang berstatus Hadir/Terlambat
          </span>
        </label>
      </section>

      {/* Daftar Jam per Kelas (Kelas 1-6) */}
      <section className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display font-extrabold text-base text-[#1E293B]">
              Jadwal Jam Masuk &amp; Pulang per Kelas (Kelas 1–6)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Setiap kelas dapat memiliki jam pulang berbeda (misal Fase A pulang lebih awal).
            </p>
          </div>
          <span className="px-3 py-1 rounded-full text-xs font-bold bg-[#F8FAFC] border border-slate-200 text-slate-600 tabular-nums">
            {sortedClasses.length} kelas aktif
          </span>
        </div>

        {masterLoading ? (
          <div className="p-10 flex flex-col items-center gap-2 text-slate-500">
            <Loader2 className="w-6 h-6 animate-spin text-[#0099A8]" aria-hidden="true" />
            <p className="text-sm font-semibold">Memuat daftar kelas...</p>
          </div>
        ) : sortedClasses.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            Belum ada data kelas aktif pada tahun ajaran berjalan.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-[#F8FAFC] border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="py-3.5 px-4">Kelas</th>
                  <th className="py-3.5 px-4">Fase Kurikulum</th>
                  <th className="py-3.5 px-4">Jam Masuk (WIB)</th>
                  <th className="py-3.5 px-4">Jam Pulang (WIB)</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sortedClasses.map((cls) => {
                  const draft = draftTimes[cls.id] || {
                    start: (cls.school_start_time || '07:00:00').slice(0, 5),
                    end: (cls.school_end_time || '14:00:00').slice(0, 5)
                  };
                  const origStart = (cls.school_start_time || '07:00:00').slice(0, 5);
                  const origEnd = (cls.school_end_time || '14:00:00').slice(0, 5);
                  const isDirty = draft.start !== origStart || draft.end !== origEnd;
                  const isInvalid = !draft.start || !draft.end || draft.end <= draft.start;
                  const isSaving = savingClassId === cls.id;

                  return (
                    <tr key={cls.id} className="hover:bg-[#F8FAFC]">
                      <td className="py-3.5 px-4">
                        <p className="font-bold text-[#1E293B]">{cls.name}</p>
                        <p className="text-[11px] font-mono text-slate-500">
                          Tingkat {cls.grade_level} • {cls.code}
                        </p>
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-[#29ABE2]/12 text-[#0369A1] border border-[#29ABE2]/30">
                          {formatPhaseLabel(cls.phase)}
                        </span>
                      </td>

                      <td className="py-3.5 px-4">
                        <input
                          type="time"
                          aria-label={`Jam masuk ${cls.name}`}
                          value={draft.start}
                          onChange={(e) => updateClassDraft(cls.id, 'start', e.target.value)}
                          className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm font-bold text-[#1E293B] tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0099A8]"
                        />
                      </td>

                      <td className="py-3.5 px-4">
                        <input
                          type="time"
                          aria-label={`Jam pulang ${cls.name}`}
                          value={draft.end}
                          onChange={(e) => updateClassDraft(cls.id, 'end', e.target.value)}
                          className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm font-bold text-[#1E293B] tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0099A8]"
                        />
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {isInvalid ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#E31E24]/12 text-[#B91C1C] border border-[#E31E24]/30">
                            Jam pulang &le; masuk
                          </span>
                        ) : isDirty ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#F37021]/15 text-[#B54708] border border-[#F37021]/35">
                            Belum disimpan
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#76BC21]/15 text-[#3F6B0B] border border-[#76BC21]/35">
                            Aktif ({origStart}–{origEnd})
                          </span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          disabled={isSaving || savingAll || !isDirty || isInvalid}
                          onClick={() => handleSaveSingle(cls)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0099A8] hover:bg-[#007E8B] disabled:bg-slate-100 disabled:text-slate-400 text-white text-xs font-bold transition cursor-pointer disabled:cursor-not-allowed"
                        >
                          {isSaving ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                          ) : (
                            <Save className="w-3.5 h-3.5" aria-hidden="true" />
                          )}
                          <span>Simpan</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
