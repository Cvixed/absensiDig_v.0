import React from 'react';
import {
  CheckCircle2,
  ShieldAlert,
  AlertTriangle,
  Info,
  X
} from 'lucide-react';

const TOAST_STYLES = {
  success: {
    container: 'border-slate-200 border-l-4 border-l-[#76BC21]',
    iconWrap: 'bg-[#76BC21]/15 text-[#3F6B0B]',
    Icon: CheckCircle2
  },
  warning: {
    container: 'border-slate-200 border-l-4 border-l-[#F37021]',
    iconWrap: 'bg-[#F37021]/15 text-[#B54708]',
    Icon: AlertTriangle
  },
  error: {
    container: 'border-slate-200 border-l-4 border-l-[#E31E24]',
    iconWrap: 'bg-[#E31E24]/12 text-[#B91C1C]',
    Icon: ShieldAlert
  },
  info: {
    container: 'border-slate-200 border-l-4 border-l-[#0099A8]',
    iconWrap: 'bg-[#0099A8]/12 text-[#006F7A]',
    Icon: Info
  }
};

export default function ToastStack({ toasts = [], onDismiss }) {
  if (!toasts || toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      aria-atomic="true"
      className="no-print fixed bottom-5 right-4 z-50 flex flex-col gap-2.5 max-w-sm w-[calc(100vw-2rem)] pointer-events-none"
    >
      {toasts.map((t) => {
        const style = TOAST_STYLES[t.type] || TOAST_STYLES.info;
        const Icon = style.Icon;

        return (
          <div
            key={t.id}
            role={t.type === 'error' ? 'alert' : 'status'}
            className={`pointer-events-auto bg-white border rounded-xl shadow-lg shadow-slate-200/70 px-3.5 py-3 flex items-start gap-3 transition-all duration-200 ${style.container}`}
          >
            <div
              className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${style.iconWrap}`}
              aria-hidden="true"
            >
              <Icon className="w-4 h-4" />
            </div>

            <div className="flex-1 min-w-0">
              <p className="text-sm font-bold text-slate-900 leading-snug">{t.title}</p>
              {t.message && (
                <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">{t.message}</p>
              )}
              {t.action?.href && (
                <a
                  href={t.action.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 mt-1.5 px-2.5 py-1 rounded-lg bg-[#0099A8] hover:bg-[#007E8B] text-white text-[11px] font-bold transition"
                >
                  {t.action.label || 'Buka Tautan'}
                </a>
              )}
            </div>

            <button
              type="button"
              onClick={() => onDismiss?.(t.id)}
              aria-label="Tutup notifikasi"
              className="shrink-0 p-1.5 -mr-1 -mt-0.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0099A8]"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
