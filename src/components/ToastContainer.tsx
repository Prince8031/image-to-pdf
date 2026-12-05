import React from 'react';
import { CheckCircle2, AlertTriangle, XCircle, Info, X } from 'lucide-react';
import { ToastMessage } from '../types';

interface ToastContainerProps {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}

export const ToastContainer: React.FC<ToastContainerProps> = ({ toasts, onDismiss }) => {
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      aria-atomic="true"
      className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none px-4 sm:px-0"
    >
      {toasts.map((toast) => {
        let Icon = CheckCircle2;
        let bgClass = 'bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 border-slate-200 dark:border-slate-700';
        let iconColor = 'text-emerald-500';

        if (toast.type === 'error') {
          Icon = XCircle;
          iconColor = 'text-rose-500';
          bgClass = 'bg-rose-50 dark:bg-rose-950 text-rose-950 dark:text-rose-100 border-rose-200 dark:border-rose-900';
        } else if (toast.type === 'warning') {
          Icon = AlertTriangle;
          iconColor = 'text-amber-500';
          bgClass = 'bg-amber-50 dark:bg-amber-950 text-amber-950 dark:text-amber-100 border-amber-200 dark:border-amber-900';
        } else if (toast.type === 'info') {
          Icon = Info;
          iconColor = 'text-indigo-500';
          bgClass = 'bg-indigo-50 dark:bg-indigo-950 text-indigo-950 dark:text-indigo-100 border-indigo-200 dark:border-indigo-900';
        }

        return (
          <div
            key={toast.id}
            id={`toast-${toast.id}`}
            role="status"
            className={`pointer-events-auto flex items-start gap-3 p-4 rounded-2xl border shadow-lg transition-all duration-300 animate-in slide-in-from-bottom-5 fade-in ${bgClass}`}
          >
            <Icon className={`w-5 h-5 shrink-0 mt-0.5 ${iconColor}`} />
            <div className="flex-1 text-xs sm:text-sm font-medium leading-relaxed">
              {toast.message}
            </div>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              className="p-1 -mr-1 -mt-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors"
              aria-label="Dismiss toast"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
