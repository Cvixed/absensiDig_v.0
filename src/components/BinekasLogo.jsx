import React from 'react';
import binekasLogoUrl from '../assets/logo-binekas.png';

/**
 * Logo resmi Sekolah Binekas ("Your Family Learning Partner").
 * Mendukung mode ringkas untuk rail sidebar yang terlipat atau layar ponsel.
 */
export default function BinekasLogo({
  compact = false,
  showTagline = true,
  size = 'md',
  className = ''
}) {
  if (compact) {
    return (
      <div
        className={`inline-flex items-center justify-center shrink-0 ${className}`}
        title="Sekolah Binekas"
      >
        <img
          src={binekasLogoUrl}
          alt="Sekolah Binekas"
          className="h-8 w-auto max-w-[56px] object-contain select-none dark:bg-white/95 dark:rounded-lg dark:px-1 dark:py-0.5"
          draggable={false}
        />
      </div>
    );
  }

  const heightClass =
    size === 'lg'
      ? 'h-14 sm:h-16'
      : size === 'sm'
      ? 'h-10'
      : 'h-11 sm:h-12';

  const taglineClass =
    size === 'lg'
      ? 'text-[11px] sm:text-xs'
      : size === 'sm'
      ? 'text-[10px]'
      : 'text-[10px] sm:text-[11px]';

  return (
    <div className={`inline-flex items-center gap-3 min-w-0 ${className}`}>
      <img
        src={binekasLogoUrl}
        alt="Logo Sekolah Binekas"
        className={`${heightClass} w-auto object-contain shrink-0 select-none mix-blend-multiply dark:mix-blend-normal dark:bg-white/95 dark:rounded-xl dark:px-2 dark:py-0.5`}
        draggable={false}
      />
      {showTagline && (
        <div className="min-w-0 hidden sm:flex flex-col justify-center leading-snug border-l border-slate-200/90 dark:border-slate-700 pl-2.5 py-0.5">
          <span className={`font-semibold text-slate-600 dark:text-slate-300 ${taglineClass}`}>
            Your Family Learning Partner
          </span>
        </div>
      )}
    </div>
  );
}
