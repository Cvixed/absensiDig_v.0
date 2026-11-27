import React from 'react';
import {
  CheckCircle2,
  ShieldAlert,
  AlertTriangle,
  Info,
  X
} from 'lucide-react';

export default function ToastStack({ toasts, onDismiss }) {
  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-20 lg:bottom-5 right-4 z-50 flex flex-col gap-2 max-w-sm w-[calc(100vw-2rem)] pointer-events-none">
      {toasts.map((t) => {
        const colors =
          t.type === 'success'
            ? 'bg-emerald-600 border-emerald-500 text-white'
            : t.type === 'warning'
            ? 'bg-amber-500 border-amber-400 text-white'
            : t.type === 'error'
            ? 'bg-rose-600 border-rose-500 text-white'
            : 'bg-indigo-600 border-indigo-500 text-white';

        return (
          <div
            key={t.id}
            className={`pointer-events-auto border rounded-2xl shadow-xl px-4 py-3 flex items-start gap-3 ${colors}`}
          >
            <div className="mt-0.5 shrink-0">
              {t.type === 'success' ? (
                <CheckCircle2 className="w-5 h-5" />
              ) : t.type === 'error' ? (
                <ShieldAlert className="w-5 h-5" />
              ) : t.type === 'warning' ? (
                <AlertTriangle className="w-5 h-5" />
              ) : (
                <Info className="w-5 h-5" />
              )}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-bold leading-snug">{t.title}</p>
              {t.message && <p className="text-xs opacity-90 mt-0.5 leading-relaxed">{t.message}</p>}
            </div>
            <button
              type="button"
              onClick={() => onDismiss(t.id)}
              className="opacity-80 hover:opacity-100 p-0.5 cursor-pointer"
              aria-label="Tutup notifikasi"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
