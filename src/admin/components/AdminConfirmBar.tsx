import React from 'react';
import { Check, Loader2, RotateCcw } from 'lucide-react';

interface AdminConfirmBarProps {
  visible: boolean;
  saving?: boolean;
  message?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export default function AdminConfirmBar({
  visible,
  saving = false,
  message = 'لديك تعديلات غير محفوظة',
  confirmLabel = 'تأكيد التعديل',
  cancelLabel = 'رجوع',
  onConfirm,
  onCancel,
}: AdminConfirmBarProps) {
  if (!visible) return null;

  return (
    <div
      dir="rtl"
      className="fixed bottom-16 lg:bottom-5 inset-x-3 lg:inset-x-auto lg:left-6 lg:right-[17rem] z-40 flex justify-center pointer-events-none"
    >
      <div className="pointer-events-auto flex w-full max-w-2xl flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#8ED8F8] bg-white/95 px-4 py-3 shadow-[0_12px_32px_rgba(0,62,102,0.22)] backdrop-blur-md">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-amber-500 animate-pulse" />
          <span className="font-arabic text-xs sm:text-sm font-bold text-[#1B5870] truncate">
            {message}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={saving}
            onClick={onCancel}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 font-arabic text-xs font-bold text-slate-700 hover:bg-slate-50 active:scale-[0.98] disabled:opacity-50 transition cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>{cancelLabel}</span>
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={onConfirm}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#00AEEF] px-4 py-2 font-arabic text-xs font-bold text-white shadow-xs hover:brightness-105 active:scale-[0.98] disabled:opacity-60 transition cursor-pointer"
          >
            {saving ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Check className="h-3.5 w-3.5" />
            )}
            <span>{saving ? 'جاري الحفظ...' : confirmLabel}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
