"use client";

import { useEffect, useRef, useState } from 'react';

export interface AppToastAction {
  label: string;
  onClick: () => void;
}

export interface AppToastItem {
  id: string;
  message: string;
  tone?: 'info' | 'success' | 'error';
  important?: boolean;
  action?: AppToastAction;
}

const listeners = new Set<(toast: AppToastItem) => void>();

export function showAppToast(
  message: string,
  tone: AppToastItem['tone'] = 'info',
  important = false,
  action?: AppToastAction
) {
  const item: AppToastItem = {
    id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    message,
    tone,
    important,
    action,
  };
  listeners.forEach((cb) => cb(item));
}

export default function ToastProvider() {
  const [toasts, setToasts] = useState<AppToastItem[]>([]);
  const popoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const timers = new Map<string, number>();

    const onToast = (item: AppToastItem) => {
      setToasts((prev) => [...prev.slice(-3), item]);
      const timer = window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== item.id));
        timers.delete(item.id);
      }, 5000);
      timers.set(item.id, timer);
    };

    listeners.add(onToast);
    return () => {
      listeners.delete(onToast);
      timers.forEach((t) => window.clearTimeout(t));
    };
  }, []);

  useEffect(() => {
    const el = popoverRef.current;
    if (!el || typeof el.showPopover !== 'function') return;
    if (toasts.length > 0) {
      try {
        if (el.matches(':popover-open')) el.hidePopover();
        el.showPopover();
      } catch {
        // Ignore if unsupported
      }
    } else if (toasts.length === 0 && el.matches(':popover-open')) {
      try {
        el.hidePopover();
      } catch {
        // Ignore
      }
    }
  }, [toasts]);

  const dismiss = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  return (
    <div
      id="bp-toast-shelf"
      ref={popoverRef}
      popover="manual"
      role="region"
      aria-label="Notifications"
      className="bp-toast-popover m-0 bg-transparent border-none p-0 fixed top-[max(1rem,env(safe-area-inset-top))] left-1/2 -translate-x-1/2 w-[min(92vw,28rem)] z-[200]"
    >
      <div className="flex flex-col gap-2" aria-live="polite" aria-atomic="false">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            role={toast.important ? 'alert' : 'status'}
            className={`flex items-center gap-3 px-4 py-3 rounded-[var(--radius-lg)] shadow-lg border backdrop-blur-md ${
              toast.tone === 'error'
                ? 'bg-[var(--md-sys-color-error-container)] border-[var(--md-sys-color-error)]/30 text-[var(--md-sys-color-on-error-container)]'
                : 'bg-[var(--md-sys-color-surface-container-high)] border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)]'
            }`}
          >
            <span className="material-symbols-rounded text-[18px] text-[var(--md-sys-color-primary)]">
              {toast.tone === 'error' ? 'error' : toast.tone === 'success' ? 'check_circle' : 'info'}
            </span>
            <p className="text-xs font-medium flex-1">{toast.message}</p>
            {toast.action && (
              <button
                type="button"
                onClick={() => {
                  toast.action?.onClick();
                  dismiss(toast.id);
                }}
                className="min-h-11 px-3 py-2 rounded-full bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] text-xs font-bold hover:opacity-90 transition-opacity flex-shrink-0"
              >
                {toast.action.label}
              </button>
            )}
            <button
              type="button"
              onClick={() => dismiss(toast.id)}
              aria-label="Dismiss notification"
              className="w-11 h-11 flex items-center justify-center opacity-75 hover:opacity-100 rounded-full"
            >
              <span className="material-symbols-rounded text-[16px]">close</span>
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
