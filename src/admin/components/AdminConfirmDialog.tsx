import React, { createContext, useCallback, useContext, useRef, useState } from 'react';
import { AlertCircle, Check, RotateCcw } from 'lucide-react';

export interface ConfirmOptions {
  title?: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
}

interface AdminConfirmContextValue {
  confirmChange: (options: ConfirmOptions) => Promise<boolean>;
}

const AdminConfirmContext = createContext<AdminConfirmContextValue | null>(null);

export function AdminConfirmProvider({ children }: { children: React.ReactNode }) {
  const [options, setOptions] = useState<ConfirmOptions | null>(null);
  const resolverRef = useRef<((accepted: boolean) => void) | null>(null);

  const confirmChange = useCallback((opts: ConfirmOptions): Promise<boolean> => {
    if (resolverRef.current) {
      resolverRef.current(false);
      resolverRef.current = null;
    }
    setOptions(opts);
    return new Promise<boolean>((resolve) => {
      resolverRef.current = resolve;
    });
  }, []);

  const closeWith = useCallback((accepted: boolean) => {
    const resolve = resolverRef.current;
    resolverRef.current = null;
    setOptions(null);
    resolve?.(accepted);
  }, []);

  return (
    <AdminConfirmContext.Provider value={{ confirmChange }}>
      {children}
      {options && (
        <div
          dir="rtl"
          onClick={() => closeWith(false)}
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-3xl bg-white border border-slate-100 p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-start gap-3">
              <span
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl ${
                  options.danger
                    ? 'bg-red-50 text-red-600'
                    : 'bg-[#EBF7FD] text-[#00AEEF]'
                }`}
              >
                <AlertCircle className="h-5 w-5" />
              </span>
              <div className="min-w-0 flex-1">
                <h3 className="font-arabic text-base font-bold text-[#1B5870]">
                  {options.title || 'تأكيد التعديل'}
                </h3>
                <p className="mt-1 font-arabic text-xs sm:text-sm leading-relaxed text-slate-600">
                  {options.message}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => closeWith(false)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 font-arabic text-xs font-bold text-slate-700 hover:bg-slate-50 active:scale-[0.98] transition cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>{options.cancelLabel || 'رجوع'}</span>
              </button>
              <button
                type="button"
                onClick={() => closeWith(true)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 font-arabic text-xs font-bold text-white shadow-xs hover:brightness-105 active:scale-[0.98] transition cursor-pointer ${
                  options.danger ? 'bg-[#E03A3E]' : 'bg-[#00AEEF]'
                }`}
              >
                <Check className="h-3.5 w-3.5" />
                <span>{options.confirmLabel || 'تأكيد'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </AdminConfirmContext.Provider>
  );
}

export function useAdminConfirm() {
  const ctx = useContext(AdminConfirmContext);
  if (!ctx) {
    return {
      confirmChange: async () => true,
    };
  }
  return ctx;
}
