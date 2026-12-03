import { useEffect } from 'react';
import { XIcon } from './Icons';

interface ToastProps {
  message: string;
  actionLabel?: string;
  onAction?: () => void;
  onClose: () => void;
  isDark?: boolean;
  autoCloseMs?: number;
}

export function Toast({
  message,
  actionLabel,
  onAction,
  onClose,
  isDark = true,
  autoCloseMs = 5000,
}: ToastProps) {
  useEffect(() => {
    if (autoCloseMs <= 0) return;
    const timer = setTimeout(onClose, autoCloseMs);
    return () => clearTimeout(timer);
  }, [autoCloseMs, onClose]);

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-6 sm:bottom-6 z-50 flex justify-center sm:justify-end pointer-events-none"
    >
      <div
        className={`pointer-events-auto flex items-center gap-3 px-4 py-3 rounded-2xl shadow-2xl border backdrop-blur-md max-w-md w-full sm:w-auto ${
          isDark
            ? 'bg-neutral-900/95 border-neutral-700 text-neutral-100'
            : 'bg-white/95 border-neutral-200 text-neutral-900 shadow-neutral-300/60'
        }`}
      >
        <span className="text-sm font-medium flex-1">{message}</span>
        {actionLabel && onAction && (
          <button
            type="button"
            onClick={onAction}
            className="px-3 py-1.5 rounded-lg bg-amber-500 text-neutral-950 font-semibold text-xs hover:bg-amber-400 active:scale-95 transition-all shrink-0 cursor-pointer"
          >
            {actionLabel}
          </button>
        )}
        <button
          type="button"
          onClick={onClose}
          aria-label="Zamknij powiadomienie"
          className={`p-1.5 rounded-lg transition-colors shrink-0 cursor-pointer ${
            isDark
              ? 'text-neutral-400 hover:text-white hover:bg-neutral-800'
              : 'text-neutral-500 hover:text-neutral-900 hover:bg-neutral-100'
          }`}
        >
          <XIcon className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
