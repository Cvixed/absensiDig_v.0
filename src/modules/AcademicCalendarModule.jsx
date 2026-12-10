import React, { useState, useMemo, useEffect } from 'react';
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Plus,
  Pencil,
  Trash2,
  X,
  AlertCircle,
  Loader2,
  ShieldCheck,
  Eye,
  CalendarX2,
  Sparkles,
  RefreshCw
} from 'lucide-react';
import { useSchool } from '../context/SchoolContext';
import {
  CALENDAR_EVENT_TYPES,
  PHASE_OPTIONS,
  formatPhaseLabel,
  getCalendarEventMeta
} from '../constants/schoolConfig';
import { getNationalHolidaysForMonth } from '../constants/nationalHolidays';
import { formatDateIndo, formatShortDateIndo, getTodayJakartaIso } from '../utils/formatters';

const WEEKDAY_HEADERS = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

function getMonthGridDays(year, monthIndex) {
  const firstDay = new Date(Date.UTC(year, monthIndex, 1));
  const daysInMonth = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
  const mondayBasedOffset = (firstDay.getUTCDay() + 6) % 7;

  const cells = [];
  for (let i = 0; i < mondayBasedOffset; i++) {
    cells.push(null);
  }
  for (let day = 1; day <= daysInMonth; day++) {
    const iso = `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const dow = new Date(Date.UTC(year, monthIndex, day)).getUTCDay();
    cells.push({
      day,
      iso,
      isWeekend: dow === 0 || dow === 6
    });
  }
  while (cells.length % 7 !== 0) {
    cells.push(null);
  }
  return cells;
}

const EMPTY_FORM = {
  eventDate: '',
  title: '',
  description: '',
  eventType: 'libur_sekolah',
  isSchoolDay: false,
  appliesToPhase: ''
};

/**
 * Modul Kalender Akademik & Hari Efektif Sekolah Binekas.
 * Dapat dilihat oleh seluruh peran di sidebar; penambahan, pengeditan,
 * dan penghapusan acara dibatasi khusus untuk peran IT (`admin_it`).
 */
export default function AcademicCalendarModule() {
  const {
    currentRole,
    activeAcademicYear,
    calendarEvents,
    unsyncedNationalCount,
    masterLoading,
    handleCreateCalendarEvent,
    handleUpdateCalendarEvent,
    handleDeleteCalendarEvent,
    handleSyncNationalHolidays
  } = useSchool();

  const canManage = Boolean(currentRole?.canManageCalendar);
  const todayIso = getTodayJakartaIso();

  const [monthCursor, setMonthCursor] = useState(() => {
    const [y, m] = todayIso.split('-').map(Number);
    return { year: y || 2026, monthIndex: (m ? m - 1 : 11) };
  });
  const [selectedDateIso, setSelectedDateIso] = useState('');
  const [listScope, setListScope] = useState('bulan'); // 'bulan' | 'semua'
  const [typeFilter, setTypeFilter] = useState('semua');

  // Modal Tambah / Edit (khusus admin_it)
  const [modalOpen, setModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState(null);
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  // Modal konfirmasi hapus (khusus admin_it)
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [syncingNational, setSyncingNational] = useState(false);

  useEffect(() => {
    if (!modalOpen && !deleteTarget) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape' && !saving && !deleting) {
        setModalOpen(false);
        setDeleteTarget(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [modalOpen, deleteTarget, saving, deleting]);

  const activeYearMonth = `${monthCursor.year}-${String(monthCursor.monthIndex + 1).padStart(2, '0')}`;
  const monthLabel = useMemo(() => {
    return new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric' }).format(
      new Date(monthCursor.year, monthCursor.monthIndex, 1)
    );
  }, [monthCursor]);

  const gridCells = useMemo(
    () => getMonthGridDays(monthCursor.year, monthCursor.monthIndex),
    [monthCursor]
  );

  const integratedEvents = useMemo(() => {
    const base = [...(calendarEvents || [])];
    const monthNational = getNationalHolidaysForMonth(activeYearMonth);
    monthNational.forEach((nat) => {
      const existsOnDate = base.some(
        (ev) =>
          ev.event_date === nat.event_date &&
          (String(ev.title || '').trim().toLowerCase() === String(nat.title || '').trim().toLowerCase() ||
            ev.event_type === 'libur_nasional' ||
            ev.event_type === 'cuti_bersama')
      );
      if (!existsOnDate) {
        base.push(nat);
      }
    });
    return base.sort((a, b) => String(a.event_date).localeCompare(String(b.event_date)));
  }, [calendarEvents, activeYearMonth]);

  const eventsByDate = useMemo(() => {
    const map = new Map();
    integratedEvents.forEach((ev) => {
      const list = map.get(ev.event_date) || [];
      list.push(ev);
      map.set(ev.event_date, list);
    });
    return map;
  }, [integratedEvents]);

  const monthStats = useMemo(() => {
    let weekdays = 0;
    let holidayDates = new Set();
    let specialDayCount = 0;

    gridCells.forEach((cell) => {
      if (!cell || cell.isWeekend) return;
      weekdays += 1;
      const dayEvents = eventsByDate.get(cell.iso) || [];
      if (dayEvents.some((ev) => ev.is_school_day === false && !ev.applies_to_phase)) {
        holidayDates.add(cell.iso);
      }
    });

    integratedEvents.forEach((ev) => {
      if (ev.event_date?.startsWith(activeYearMonth) && ev.is_school_day) {
        specialDayCount += 1;
      }
    });

    const monthHolidayEvents = integratedEvents.filter(
      (ev) => ev.event_date?.startsWith(activeYearMonth) && ev.is_school_day === false
    ).length;

    return {
      effectiveDays: Math.max(0, weekdays - holidayDates.size),
      holidayEvents: monthHolidayEvents,
      specialDays: specialDayCount,
      totalYearEvents: (calendarEvents || []).length
    };
  }, [gridCells, eventsByDate, integratedEvents, calendarEvents, activeYearMonth]);

  const visibleEvents = useMemo(() => {
    return integratedEvents
      .filter((ev) => {
        if (selectedDateIso && ev.event_date !== selectedDateIso) return false;
        if (!selectedDateIso && listScope === 'bulan' && !ev.event_date?.startsWith(activeYearMonth)) {
          return false;
        }
        if (typeFilter !== 'semua' && ev.event_type !== typeFilter) return false;
        return true;
      })
      .sort((a, b) => a.event_date.localeCompare(b.event_date));
  }, [integratedEvents, selectedDateIso, listScope, activeYearMonth, typeFilter]);

  const shiftMonth = (delta) => {
    setSelectedDateIso('');
    setMonthCursor((prev) => {
      const dt = new Date(Date.UTC(prev.year, prev.monthIndex + delta, 1));
      return { year: dt.getUTCFullYear(), monthIndex: dt.getUTCMonth() };
    });
  };

  const jumpToToday = () => {
    const [y, m] = todayIso.split('-').map(Number);
    setMonthCursor({ year: y, monthIndex: m - 1 });
    setSelectedDateIso('');
  };

  const openCreateModal = (prefillDate = '') => {
    if (!canManage) return;
    setEditingEvent(null);
    setFormData({
      ...EMPTY_FORM,
      eventDate: prefillDate || selectedDateIso || todayIso
    });
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (ev) => {
    if (!canManage) return;
    setEditingEvent(ev);
    setFormData({
      eventDate: ev.event_date || todayIso,
      title: ev.title || '',
      description: ev.description || '',
      eventType: ev.event_type || 'libur_sekolah',
      isSchoolDay: Boolean(ev.is_school_day),
      appliesToPhase: ev.applies_to_phase || ''
    });
    setFormError('');
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!canManage || saving) return;

    if (!formData.eventDate) {
      setFormError('Tanggal acara wajib diisi.');
      return;
    }
    if (!formData.title.trim()) {
      setFormError('Judul acara / hari libur wajib diisi.');
      return;
    }

    setFormError('');
    setSaving(true);
    const payload = {
      academicYearId: activeAcademicYear?.id,
      eventDate: formData.eventDate,
      title: formData.title.trim(),
      description: formData.description.trim() || null,
      eventType: formData.eventType,
      isSchoolDay: formData.isSchoolDay,
      appliesToPhase: formData.appliesToPhase || null
    };

    const isSavedInDb = Boolean(editingEvent && !editingEvent.isNationalBuiltin);
    const res = isSavedInDb
      ? await handleUpdateCalendarEvent(editingEvent.id, payload)
      : await handleCreateCalendarEvent(payload);

    setSaving(false);
    if (res.ok) {
      setModalOpen(false);
      setEditingEvent(null);
      const [y, m] = formData.eventDate.split('-').map(Number);
      if (y && m) {
        setMonthCursor({ year: y, monthIndex: m - 1 });
      }
    } else if (res.error) {
      setFormError(res.error);
    }
  };

  const handleConfirmDelete = async () => {
    if (!canManage || !deleteTarget || deleting) return;
    setDeleting(true);
    const res = await handleDeleteCalendarEvent(deleteTarget.id, deleteTarget.title);
    setDeleting(false);
    if (res.ok) {
      setDeleteTarget(null);
    }
  };

  const handleSyncNational = async () => {
    if (!canManage || syncingNational) return;
    setSyncingNational(true);
    await handleSyncNationalHolidays();
    setSyncingNational(false);
  };

  return (
    <div className="space-y-5">
      {/* Header Kalender Akademik */}
      <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-[#0099A8]/12 text-[#006F7A] border border-[#0099A8]/25">
            <CalendarDays className="w-3.5 h-3.5" aria-hidden="true" />
            <span>
              Kalender Akademik • TA {activeAcademicYear?.name || '2026/2027'} Sem.{' '}
              {activeAcademicYear?.semester || 1}
            </span>
          </span>
          <h1 className="font-display text-xl sm:text-2xl font-extrabold text-[#1E293B]">
            Kalender Akademik &amp; Hari Efektif
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 max-w-2xl">
            Menampilkan jadwal hari libur nasional, libur sekolah, ujian, dan kegiatan khusus.
            Tanggal yang ditandai libur otomatis mengecualikan status Alpa dan menyesuaikan jumlah
            Hari Efektif.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {canManage ? (
            <>
              {unsyncedNationalCount > 0 && (
                <button
                  type="button"
                  disabled={syncingNational}
                  onClick={handleSyncNational}
                  className="min-h-[42px] inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-[#0099A8]/35 bg-[#0099A8]/10 hover:bg-[#0099A8]/18 disabled:opacity-60 text-[#006F7A] text-xs sm:text-sm font-bold transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0099A8]"
                >
                  {syncingNational ? (
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <RefreshCw className="w-4 h-4" aria-hidden="true" />
                  )}
                  <span>Sinkronkan Libur Nasional ({unsyncedNationalCount})</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => openCreateModal()}
                className="min-h-[42px] inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#006F7A] hover:bg-[#005B64] text-white text-xs sm:text-sm font-bold transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0099A8]"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>Tambah Acara / Libur</span>
              </button>
            </>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-600">
              <Eye className="w-3.5 h-3.5 text-[#0099A8]" aria-hidden="true" />
              <span>Mode Lihat Saja • Pengeditan khusus Tim IT</span>
            </span>
          )}
        </div>
      </section>

      {/* 4 Kartu KPI Bulan Dipilih */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <p className="text-xs font-semibold text-slate-500">Hari Efektif ({monthLabel})</p>
          <p className="font-display text-2xl font-extrabold text-[#006F7A] mt-1 tabular-nums">
            {monthStats.effectiveDays} Hari
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <p className="text-xs font-semibold text-slate-500">Hari Libur Bulan Ini</p>
          <p className="font-display text-2xl font-extrabold text-[#B91C1C] mt-1 tabular-nums">
            {monthStats.holidayEvents}
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <p className="text-xs font-semibold text-slate-500">Kegiatan / Ujian Bulan Ini</p>
          <p className="font-display text-2xl font-extrabold text-[#0369A1] mt-1 tabular-nums">
            {monthStats.specialDays}
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <p className="text-xs font-semibold text-slate-500">Total Agenda TA Aktif</p>
          <p className="font-display text-2xl font-extrabold text-[#1E293B] mt-1 tabular-nums">
            {monthStats.totalYearEvents}
          </p>
        </div>
      </div>

      {/* Grid Kalender + Daftar Agenda */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Kiri: Grid Kalender Bulanan */}
        <section className="xl:col-span-7 bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => shiftMonth(-1)}
                aria-label="Bulan sebelumnya"
                className="p-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" aria-hidden="true" />
              </button>
              <h2 className="font-display font-extrabold text-base sm:text-lg text-[#1E293B] min-w-[160px] text-center">
                {monthLabel}
              </h2>
              <button
                type="button"
                onClick={() => shiftMonth(1)}
                aria-label="Bulan berikutnya"
                className="p-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="flex items-center gap-2">
              {selectedDateIso && (
                <button
                  type="button"
                  onClick={() => setSelectedDateIso('')}
                  className="px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-bold text-slate-600 cursor-pointer"
                >
                  Tampilkan Semua Tanggal
                </button>
              )}
              <button
                type="button"
                onClick={jumpToToday}
                className="px-3 py-1.5 rounded-xl border border-[#0099A8]/35 bg-[#0099A8]/10 hover:bg-[#0099A8]/20 text-xs font-bold text-[#006F7A] cursor-pointer"
              >
                Bulan Ini
              </button>
            </div>
          </div>

          <div className="p-4 sm:p-5">
            <div className="grid grid-cols-7 gap-1.5 mb-2">
              {WEEKDAY_HEADERS.map((wd, idx) => (
                <div
                  key={wd}
                  className={`text-center text-[11px] font-extrabold uppercase tracking-wider py-1 ${
                    idx >= 5 ? 'text-[#B91C1C]' : 'text-slate-500'
                  }`}
                >
                  {wd}
                </div>
              ))}
            </div>

            {masterLoading ? (
              <div className="py-16 flex flex-col items-center gap-2 text-slate-500">
                <Loader2 className="w-6 h-6 animate-spin text-[#0099A8]" aria-hidden="true" />
                <p className="text-sm font-semibold">Memuat kalender akademik...</p>
              </div>
            ) : (
              <div className="grid grid-cols-7 gap-1.5">
                {gridCells.map((cell, idx) => {
                  if (!cell) {
                    return (
                      <div
                        key={`empty-${idx}`}
                        className="min-h-[68px] sm:min-h-[80px] rounded-xl bg-slate-50/50 border border-transparent"
                      />
                    );
                  }

                  const dayEvents = eventsByDate.get(cell.iso) || [];
                  const hasHoliday = dayEvents.some((ev) => ev.is_school_day === false);
                  const isToday = cell.iso === todayIso;
                  const isSelected = cell.iso === selectedDateIso;

                  return (
                    <button
                      key={cell.iso}
                      type="button"
                      onClick={() =>
                        setSelectedDateIso((prev) => (prev === cell.iso ? '' : cell.iso))
                      }
                      className={`min-h-[68px] sm:min-h-[80px] p-1.5 sm:p-2 rounded-xl border text-left flex flex-col justify-between transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0099A8] ${
                        isSelected
                          ? 'border-[#0099A8] bg-[#0099A8]/10 ring-1 ring-[#0099A8]'
                          : hasHoliday
                          ? 'border-[#E31E24]/30 bg-[#E31E24]/[0.06] hover:border-[#E31E24]/50'
                          : cell.isWeekend
                          ? 'border-slate-100 bg-slate-50/70 hover:border-slate-200'
                          : 'border-slate-200 bg-white hover:border-[#0099A8]/50 hover:bg-[#F8FAFC]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1 w-full">
                        <span
                          className={`text-xs font-extrabold tabular-nums inline-flex items-center justify-center ${
                            isToday
                              ? 'w-6 h-6 rounded-full bg-[#0099A8] text-white'
                              : hasHoliday || cell.isWeekend
                              ? 'text-[#B91C1C]'
                              : 'text-[#1E293B]'
                          }`}
                        >
                          {cell.day}
                        </span>
                        {dayEvents.length > 0 && (
                          <span className="w-2 h-2 rounded-full bg-[#0099A8] shrink-0 sm:hidden" />
                        )}
                      </div>

                      {dayEvents.length > 0 && (
                        <div className="hidden sm:flex flex-col gap-0.5 w-full mt-1">
                          {dayEvents.slice(0, 2).map((ev) => (
                            <span
                              key={ev.id}
                              className={`block w-full truncate px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                ev.is_school_day === false
                                  ? 'bg-[#E31E24]/15 text-[#B91C1C]'
                                  : 'bg-[#0099A8]/15 text-[#006F7A]'
                              }`}
                            >
                              {ev.title}
                            </span>
                          ))}
                          {dayEvents.length > 2 && (
                            <span className="text-[10px] font-bold text-slate-500 px-1">
                              +{dayEvents.length - 2} lagi
                            </span>
                          )}
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center gap-4 text-[11px] font-semibold text-slate-500">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full bg-[#0099A8]" />
                Hari Ini
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded bg-[#E31E24]/25 border border-[#E31E24]/40" />
                Hari Libur (Non-Efektif)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded bg-[#0099A8]/20 border border-[#0099A8]/35" />
                Kegiatan / Ujian (Efektif)
              </span>
            </div>
          </div>
        </section>

        {/* Kanan: Daftar Acara & Hari Libur */}
        <section className="xl:col-span-5 bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display font-extrabold text-[#1E293B] text-base">
                  {selectedDateIso
                    ? `Agenda ${formatShortDateIndo(selectedDateIso)}`
                    : listScope === 'bulan'
                    ? `Agenda ${monthLabel}`
                    : `Semua Agenda TA ${activeAcademicYear?.name || ''}`}
                </h2>
                <p className="text-xs text-slate-500 tabular-nums">
                  {visibleEvents.length} acara tercatat
                </p>
              </div>

              {canManage && selectedDateIso && (
                <button
                  type="button"
                  onClick={() => openCreateModal(selectedDateIso)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#006F7A] hover:bg-[#005B64] text-white text-xs font-bold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Tambah di Tanggal Ini</span>
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {!selectedDateIso && (
                <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-0.5 text-xs font-bold">
                  <button
                    type="button"
                    onClick={() => setListScope('bulan')}
                    className={`px-3 py-1.5 rounded-lg transition cursor-pointer ${
                      listScope === 'bulan'
                        ? 'bg-[#0099A8] text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Bulan Ini
                  </button>
                  <button
                    type="button"
                    onClick={() => setListScope('semua')}
                    className={`px-3 py-1.5 rounded-lg transition cursor-pointer ${
                      listScope === 'semua'
                        ? 'bg-[#0099A8] text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Semua Bulan
                  </button>
                </div>
              )}

              <select
                aria-label="Filter jenis agenda"
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                className="px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                <option value="semua">Semua Jenis</option>
                {CALENDAR_EVENT_TYPES.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {visibleEvents.length === 0 ? (
            <div className="p-8 text-center space-y-2.5">
              <CalendarX2 className="w-9 h-9 text-slate-300 mx-auto" aria-hidden="true" />
              <p className="font-bold text-sm text-[#1E293B]">
                Belum ada acara atau hari libur pada periode ini
              </p>
              <p className="text-xs text-slate-500">
                {canManage
                  ? 'Klik "Tambah Acara / Libur" untuk menandai hari libur nasional, libur sekolah, atau kegiatan khusus.'
                  : 'Seluruh hari Senin–Jumat pada periode ini dihitung sebagai hari efektif sekolah.'}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 max-h-[540px] overflow-y-auto">
              {visibleEvents.map((ev) => {
                const typeMeta = getCalendarEventMeta(ev.event_type);
                return (
                  <article key={ev.id} className="p-4 hover:bg-[#F8FAFC] transition space-y-2">
                    <div className="flex items-start justify-between gap-3">
                      <div className="space-y-1 min-w-0">
                        <p className="text-xs font-bold text-[#006F7A] tabular-nums">
                          {formatDateIndo(ev.event_date)}
                        </p>
                        <h3 className="font-display font-extrabold text-sm text-[#1E293B]">
                          {ev.title}
                        </h3>
                      </div>

                      {canManage && (
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => openEditModal(ev)}
                            aria-label={`Edit ${ev.title}`}
                            className="p-2 rounded-xl border border-slate-200 bg-white hover:border-[#0099A8] text-slate-600 hover:text-[#006F7A] cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                          {!ev.isNationalBuiltin && (
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(ev)}
                              aria-label={`Hapus ${ev.title}`}
                              className="p-2 rounded-xl border border-slate-200 bg-white hover:border-[#E31E24] text-slate-600 hover:text-[#B91C1C] cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`inline-flex items-center whitespace-nowrap px-2 py-0.5 rounded-lg text-[10px] font-bold border ${typeMeta.badgeClass}`}
                      >
                        {typeMeta.label}
                      </span>
                      <span
                        className={`inline-flex items-center whitespace-nowrap px-2 py-0.5 rounded-lg text-[10px] font-bold border ${
                          ev.is_school_day
                            ? 'bg-[#76BC21]/15 text-[#3F6B0B] border-[#76BC21]/35'
                            : 'bg-[#E31E24]/12 text-[#B91C1C] border-[#E31E24]/30'
                        }`}
                      >
                        {ev.is_school_day ? 'Hari Sekolah Efektif' : 'Libur (Non-Efektif)'}
                      </span>
                      <span className="inline-flex items-center whitespace-nowrap px-2 py-0.5 rounded-lg text-[10px] font-semibold bg-slate-100 text-slate-600 border border-slate-200">
                        {ev.applies_to_phase
                          ? formatPhaseLabel(ev.applies_to_phase)
                          : 'Seluruh Sekolah'}
                      </span>
                      {ev.isNationalBuiltin && (
                        <span className="inline-flex items-center whitespace-nowrap px-2 py-0.5 rounded-lg text-[10px] font-semibold bg-[#0099A8]/10 text-[#006F7A] border border-[#0099A8]/25">
                          Kalender Nasional
                        </span>
                      )}
                    </div>

                    {ev.description && (
                      <p className="text-xs text-slate-600 leading-relaxed">{ev.description}</p>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Modal Tambah / Edit Acara (Khusus IT) */}
      {canManage && modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget && !saving) setModalOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="cal-modal-title"
            className="bg-white rounded-2xl border border-slate-200 shadow-xl max-w-lg w-full max-h-[92dvh] overflow-y-auto"
          >
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#0099A8]/12 text-[#006F7A] flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-5 h-5" aria-hidden="true" />
                </div>
                <div>
                  <h2 id="cal-modal-title" className="font-display font-extrabold text-base text-[#1E293B]">
                    {editingEvent ? 'Edit Acara Kalender Akademik' : 'Tambah Acara Kalender Akademik'}
                  </h2>
                  <p className="text-xs text-slate-500">
                    Khusus Tim IT • TA {activeAcademicYear?.name || '2026/2027'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={saving}
                onClick={() => setModalOpen(false)}
                aria-label="Tutup modal"
                className="p-2 rounded-xl text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="cal-date" className="block text-xs font-bold text-[#1E293B] mb-1">
                    Tanggal *
                  </label>
                  <input
                    id="cal-date"
                    type="date"
                    required
                    value={formData.eventDate}
                    onChange={(e) => setFormData((p) => ({ ...p, eventDate: e.target.value }))}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm font-semibold tabular-nums"
                  />
                </div>

                <div>
                  <label htmlFor="cal-type" className="block text-xs font-bold text-[#1E293B] mb-1">
                    Jenis Agenda *
                  </label>
                  <select
                    id="cal-type"
                    value={formData.eventType}
                    onChange={(e) => {
                      const nextType = e.target.value;
                      const meta = getCalendarEventMeta(nextType);
                      setFormData((p) => ({
                        ...p,
                        eventType: nextType,
                        isSchoolDay: Boolean(meta.defaultSchoolDay)
                      }));
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm font-semibold cursor-pointer"
                  >
                    {CALENDAR_EVENT_TYPES.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="cal-title" className="block text-xs font-bold text-[#1E293B] mb-1">
                  Judul Acara / Hari Libur *
                </label>
                <input
                  id="cal-title"
                  type="text"
                  required
                  value={formData.title}
                  onChange={(e) => setFormData((p) => ({ ...p, title: e.target.value }))}
                  placeholder="Contoh: Libur Natal / Rapat Guru / Ujian Tengah Semester"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="cal-phase" className="block text-xs font-bold text-[#1E293B] mb-1">
                    Berlaku Untuk
                  </label>
                  <select
                    id="cal-phase"
                    value={formData.appliesToPhase}
                    onChange={(e) => setFormData((p) => ({ ...p, appliesToPhase: e.target.value }))}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm font-semibold cursor-pointer"
                  >
                    <option value="">Seluruh Sekolah</option>
                    {PHASE_OPTIONS.map((ph) => (
                      <option key={ph.id} value={ph.id}>
                        {ph.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <span className="block text-xs font-bold text-[#1E293B] mb-1">
                    Status Hari Sekolah
                  </span>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => setFormData((p) => ({ ...p, isSchoolDay: false }))}
                      className={`py-2 px-2.5 rounded-xl border text-xs font-bold cursor-pointer transition ${
                        !formData.isSchoolDay
                          ? 'bg-[#E31E24] text-white border-[#E31E24]'
                          : 'bg-[#F8FAFC] text-slate-600 border-slate-200'
                      }`}
                    >
                      Hari Libur
                    </button>
                    <button
                      type="button"
                      onClick={() => setFormData((p) => ({ ...p, isSchoolDay: true }))}
                      className={`py-2 px-2.5 rounded-xl border text-xs font-bold cursor-pointer transition ${
                        formData.isSchoolDay
                          ? 'bg-[#76BC21] text-white border-[#76BC21]'
                          : 'bg-[#F8FAFC] text-slate-600 border-slate-200'
                      }`}
                    >
                      Hari Efektif
                    </button>
                  </div>
                </div>
              </div>

              <div>
                <label htmlFor="cal-desc" className="block text-xs font-bold text-[#1E293B] mb-1">
                  Keterangan (Opsional)
                </label>
                <textarea
                  id="cal-desc"
                  rows={3}
                  value={formData.description}
                  onChange={(e) => setFormData((p) => ({ ...p, description: e.target.value }))}
                  placeholder="Catatan tambahan untuk guru dan orang tua..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm"
                />
              </div>

              {formError && (
                <div
                  role="alert"
                  className="p-3 rounded-xl bg-[#E31E24]/10 border border-[#E31E24]/30 text-xs font-semibold text-[#B91C1C] flex items-center gap-2"
                >
                  <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{formError}</span>
                </div>
              )}

              <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setModalOpen(false)}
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
                    <Sparkles className="w-4 h-4" aria-hidden="true" />
                  )}
                  <span>{editingEvent ? 'Simpan Perubahan' : 'Simpan Acara'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Konfirmasi Hapus (Khusus IT) */}
      {canManage && deleteTarget && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget && !deleting) setDeleteTarget(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="cal-delete-title"
            className="bg-white rounded-2xl border border-slate-200 shadow-xl max-w-md w-full p-5 space-y-4"
          >
            <h2 id="cal-delete-title" className="font-display font-extrabold text-base text-[#1E293B]">
              Hapus Acara Kalender?
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              Anda akan menghapus acara <strong>{deleteTarget.title}</strong> pada tanggal{' '}
              <strong>{formatShortDateIndo(deleteTarget.event_date)}</strong>. Perubahan ini langsung
              memengaruhi perhitungan Hari Efektif.
            </p>
            <div className="flex justify-end gap-2.5 pt-2 border-t border-slate-100">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleConfirmDelete}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#B91C1C] hover:bg-[#991B1B] disabled:opacity-60 text-white text-xs font-bold cursor-pointer"
              >
                {deleting && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}
                <span>Hapus Acara</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
