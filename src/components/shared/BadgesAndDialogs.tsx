import React, { useEffect } from 'react';
import { AlertCircle, CheckCircle2, Info, Sparkles, X, AlertTriangle } from 'lucide-react';
import type { PriorityLevel, StockStatus } from '../../types/business';
import { useBusiness } from '../../store/businessStore';

export const AIBadge: React.FC<{ label?: string }> = ({ label = 'AI' }) => (
  <span
    className="inline-flex items-center gap-1 rounded-md bg-[#6D5BD0] px-1.5 py-0.5 text-[11px] font-semibold tracking-wide text-white whitespace-nowrap shrink-0"
    title="Generated live by Google Gemini"
  >
    <Sparkles className="h-2.5 w-2.5" aria-hidden="true" />
    {label}
  </span>
);

export const DemoBadge: React.FC<{ label?: string }> = ({ label = 'Demo result' }) => (
  <span className="inline-flex items-center rounded-md border border-slate-300 bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 whitespace-nowrap shrink-0">
    {label}
  </span>
);

export const StockStatusPill: React.FC<{ status: StockStatus }> = ({ status }) => {
  const styles: Record<StockStatus, string> = {
    Critical:
      'bg-red-50 text-[#C93C3C] border-red-200 dark:bg-red-950/50 dark:text-red-300 dark:border-red-900',
    Low:
      'bg-amber-50 text-[#C97619] border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-900',
    Healthy:
      'bg-emerald-50 text-[#13804F] border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-900',
    Overstock:
      'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-900',
  };

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${styles[status]}`}
    >
      {status}
    </span>
  );
};

export const PriorityLabel: React.FC<{ priority: PriorityLevel }> = ({ priority }) => {
  const styles: Record<PriorityLevel, string> = {
    High: 'text-[#C93C3C] dark:text-red-400',
    Medium: 'text-[#C97619] dark:text-amber-400',
    Low: 'text-[#0E9F92] dark:text-teal-400',
  };
  return <span className={`text-xs font-semibold ${styles[priority]}`}>{priority} priority</span>;
};

export const ToastViewport: React.FC = () => {
  const { toasts, dismissToast } = useBusiness();

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      aria-label="Notifications"
      className="fixed bottom-20 right-4 z-50 flex w-[calc(100%-2rem)] max-w-sm flex-col gap-2 sm:bottom-5 sm:right-5"
    >
      {toasts.map((toast) => {
        const iconMap = {
          success: <CheckCircle2 className="h-4 w-4 text-[#13804F] dark:text-emerald-400 shrink-0" />,
          error: <AlertCircle className="h-4 w-4 text-[#C93C3C] dark:text-red-400 shrink-0" />,
          warning: <AlertTriangle className="h-4 w-4 text-[#C97619] dark:text-amber-400 shrink-0" />,
          info: <Info className="h-4 w-4 text-[#0E9F92] dark:text-teal-400 shrink-0" />,
        };
        return (
          <div
            key={toast.id}
            role="status"
            className="flex items-start gap-3 rounded-xl border border-[#E1E7F0] bg-white p-3.5 shadow-lg dark:border-slate-700 dark:bg-slate-900"
          >
            <div className="mt-0.5">{iconMap[toast.type]}</div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-[#0B1F3A] dark:text-white">{toast.title}</p>
              {toast.message && (
                <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">{toast.message}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-2 focus-visible:outline-[#0E9F92] dark:hover:bg-slate-800 dark:hover:text-slate-200"
              aria-label="Dismiss notification"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
};

export const ConfirmDialog: React.FC<{
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'primary' | 'danger';
  onConfirm: () => void;
  onCancel: () => void;
}> = ({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  variant = 'primary',
  onConfirm,
  onCancel,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onCancel]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
    >
      <div className="w-full max-w-md rounded-xl border border-[#E1E7F0] bg-white p-6 shadow-xl dark:border-slate-700 dark:bg-slate-900">
        <h3 id="confirm-dialog-title" className="text-lg font-semibold text-[#0B1F3A] dark:text-white">
          {title}
        </h3>
        <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">{description}</p>
        <div className="mt-6 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg border border-[#E1E7F0] px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-[#0E9F92] dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`rounded-lg px-4 py-2 text-sm font-semibold text-white focus-visible:outline-2 focus-visible:outline-[#0E9F92] whitespace-nowrap ${
              variant === 'danger'
                ? 'bg-[#C93C3C] hover:bg-red-700'
                : 'bg-[#0B1F3A] hover:bg-[#132d52] dark:bg-[#0E9F92] dark:hover:bg-[#0c8b80]'
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
