import React, { useId, useMemo } from 'react';
import { Search, X, Users } from 'lucide-react';
import { useSchool } from '../context/SchoolContext';
import { PHASE_OPTIONS, PHASE_LABELS } from '../constants/schoolConfig';

/**
 * Bilah filter fase, kelas dinamis dari Supabase (`public.classes`),
 * dan pencarian nama/NIS/NISN siswa.
 */
export default function ClassSearchFilterBar({
  selectedClass = 'semua',
  onClassChange,
  searchQuery = '',
  onSearchChange,
  searchPlaceholder = 'Cari nama siswa, NIS, atau NISN...',
  selectedPhase,
  onPhaseChange,
  totalCount,
  filteredCount,
  extraControls,
  classOptions
}) {
  const { classes: schoolClasses } = useSchool();
  const phaseSelectId = useId();
  const classSelectId = useId();
  const searchInputId = useId();

  const sourceClasses = Array.isArray(classOptions) ? classOptions : schoolClasses;

  const showPhaseFilter = selectedPhase !== undefined && typeof onPhaseChange === 'function';
  const showClassFilter = selectedClass !== undefined || typeof onClassChange === 'function';
  const showSearch = typeof onSearchChange === 'function';
  const showResultBadge = typeof filteredCount === 'number' && typeof totalCount === 'number';

  const availablePhases = useMemo(() => {
    const phaseSet = new Set(sourceClasses.map((c) => c.phase).filter(Boolean));
    if (phaseSet.size === 0) return PHASE_OPTIONS;
    return PHASE_OPTIONS.filter((p) => phaseSet.has(p.id));
  }, [sourceClasses]);

  const renderedClassGroups = useMemo(() => {
    const activeClasses =
      showPhaseFilter && selectedPhase && selectedPhase !== 'semua'
        ? sourceClasses.filter((c) => c.phase === selectedPhase)
        : sourceClasses;

    const groups = [];
    const groupedMap = new Map();

    activeClasses.forEach((cls) => {
      const phaseKey = cls.phase || 'lainnya';
      if (!groupedMap.has(phaseKey)) {
        const group = {
          phase: phaseKey,
          label: PHASE_LABELS[phaseKey] || 'Kelas Lainnya',
          items: []
        };
        groupedMap.set(phaseKey, group);
        groups.push(group);
      }
      groupedMap.get(phaseKey).items.push(cls);
    });

    return {
      useGroups: groups.length > 1 && (!showPhaseFilter || selectedPhase === 'semua'),
      groups,
      flat: activeClasses
    };
  }, [sourceClasses, showPhaseFilter, selectedPhase]);

  const isFiltered = showResultBadge && filteredCount < totalCount;

  return (
    <section
      aria-label="Filter dan pencarian siswa"
      className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3"
    >
      <div className="flex flex-col lg:flex-row lg:items-end gap-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:flex lg:flex-wrap lg:items-end gap-3 flex-1 min-w-0">
          {showPhaseFilter && (
            <div className="lg:min-w-[185px]">
              <label
                htmlFor={phaseSelectId}
                className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1.5"
              >
                Filter Fase
              </label>
              <select
                id={phaseSelectId}
                value={selectedPhase}
                onChange={(e) => onPhaseChange(e.target.value)}
                className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0099A8] focus:border-[#0099A8] transition cursor-pointer"
              >
                <option value="semua">Semua Fase</option>
                {availablePhases.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>
          )}

          {showClassFilter && (
            <div className="lg:min-w-[205px]">
              <label
                htmlFor={classSelectId}
                className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1.5"
              >
                Filter Kelas
              </label>
              <select
                id={classSelectId}
                value={selectedClass ?? 'semua'}
                onChange={(e) => onClassChange?.(e.target.value)}
                className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0099A8] focus:border-[#0099A8] transition cursor-pointer"
              >
                <option value="semua">Semua Kelas ({renderedClassGroups.flat.length})</option>
                {renderedClassGroups.useGroups
                  ? renderedClassGroups.groups.map((grp) => (
                      <optgroup key={grp.phase} label={grp.label}>
                        {grp.items.map((cls) => (
                          <option key={cls.id} value={cls.id}>
                            {cls.name}
                          </option>
                        ))}
                      </optgroup>
                    ))
                  : renderedClassGroups.flat.map((cls) => (
                      <option key={cls.id} value={cls.id}>
                        {cls.name}
                      </option>
                    ))}
              </select>
            </div>
          )}

          {showSearch && (
            <div className="sm:col-span-2 lg:flex-1 lg:min-w-[220px]">
              <label
                htmlFor={searchInputId}
                className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1.5"
              >
                Cari Nama / NIS / NISN
              </label>
              <div className="relative">
                <Search
                  className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id={searchInputId}
                  type="text"
                  value={searchQuery}
                  onChange={(e) => onSearchChange(e.target.value)}
                  placeholder={searchPlaceholder}
                  className="w-full min-h-[42px] pl-10 pr-10 py-2 rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0099A8] focus:border-[#0099A8] transition"
                />
                {Boolean(searchQuery) && (
                  <button
                    type="button"
                    onClick={() => onSearchChange('')}
                    aria-label="Hapus pencarian"
                    className="absolute right-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded-lg flex items-center justify-center text-slate-500 hover:text-slate-800 hover:bg-slate-200/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0099A8] transition cursor-pointer"
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
          )}

          {extraControls}
        </div>

        {showResultBadge && (
          <div className="shrink-0 flex items-center justify-between sm:justify-end">
            <span
              aria-live="polite"
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-bold tabular-nums min-h-[42px] ${
                isFiltered
                  ? 'bg-[#0099A8]/10 text-[#006F7A] border-[#0099A8]/30'
                  : 'bg-slate-100 text-slate-700 border-slate-200'
              }`}
            >
              <Users className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>
                Menampilkan {filteredCount} dari {totalCount} siswa
              </span>
            </span>
          </div>
        )}
      </div>
    </section>
  );
}
