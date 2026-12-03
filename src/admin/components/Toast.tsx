import React, { createContext, useCallback, useContext, useState } from 'react';
import { CheckCircle2, AlertTriangle, Info, X } from 'lucide-react';

export type AdminToastKind = 'success' | 'error' | 'warning' | 'info';

interface ToastItem {
  id: string;
  kind: AdminToastKind;
  message: string;
}

interface AdminToastContextValue {
  showToast: (kind: AdminToastKind, message: string) => void;
}

const AdminToastContext = createContext<AdminToastContextValue | null>(null);

export function AdminToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const showToast = useCallback((kind: AdminToastKind, message: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev, { id, kind, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const dismiss = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  return (
    <AdminToastContext.Provider value={{ showToast }}>
      {children}
      <div
        dir="rtl"
        className="fixed bottom-4 left-4 z-50 flex flex-col gap-2 max-w-xs sm:max-w-sm pointer-events-none"
      >
        {toasts.map((t) => {
          const styles =
            t.kind === 'success'
              ? 'bg-[#2DBE3C] text-white'
              : t.kind === 'error'
              ? 'bg-[#E03A3E] text-white'
              : t.kind === 'warning'
              ? 'bg-amber-500 text-white'
              : 'bg-[#1B5870] text-white';
          const Icon =
            t.kind === 'success'
              ? CheckCircle2
              : t.kind === 'error' || t.kind === 'warning'
              ? AlertTriangle
              : Info;
          return (
            <div
              key={t.id}
              className={`pointer-events-auto flex items-center justify-between gap-2.5 rounded-xl px-4 py-3 shadow-lg ${styles}`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <Icon className="h-4 w-4 shrink-0" />
                <span className="font-arabic text-xs sm:text-sm leading-snug">
                  {t.message}
                </span>
              </div>
              <button
                type="button"
                onClick={() => dismiss(t.id)}
                aria-label="إغلاق"
                className="opacity-80 hover:opacity-100 cursor-pointer shrink-0"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </AdminToastContext.Provider>
  );
}

export function useAdminToast() {
  const ctx = useContext(AdminToastContext);
  if (!ctx) {
    return {
      showToast: (_kind: AdminToastKind, _msg: string) => {},
    };
  }
  return ctx;
}
