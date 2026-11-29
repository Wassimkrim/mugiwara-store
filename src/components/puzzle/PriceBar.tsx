import { useState } from 'react';
import { ShoppingBag, ShoppingCart, Trash2 } from 'lucide-react';
import type { PuzzlePricingResult } from './puzzleLayout';

interface PriceBarProps {
  pricing: PuzzlePricingResult;
  currency: string;
  isEditingCart: boolean;
  onOrderNow: () => void;
  onAddToCart: () => void;
  onClearAll: () => void;
}

export default function PriceBar({
  pricing,
  currency,
  isEditingCart,
  onOrderNow,
  onAddToCart,
  onClearAll,
}: PriceBarProps) {
  const [confirmClear, setConfirmClear] = useState(false);
  const canCheckout = pricing.totalCount >= 1;

  return (
    <div
      dir="rtl"
      className="sticky bottom-2 z-30 rounded-[22px] bg-white/95 backdrop-blur-md border border-[#8ED8F8] px-3.5 py-2.5 sm:px-5 sm:py-3.5 shadow-[0_8px_28px_rgba(0,110,160,0.2)] space-y-2"
    >
      {/* Top Row: Pricing + Tier hint + Clear */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-baseline gap-2">
          <span className="font-arabic text-xs sm:text-sm text-slate-600">المجموع:</span>
          <span dir="ltr" className="font-latin text-xl sm:text-2xl text-[#00AEEF] tabular-nums">
            {pricing.finalTotal} {currency}
          </span>
          {pricing.discountPercent > 0 && pricing.baseTotal > pricing.finalTotal && (
            <>
              <span dir="ltr" className="font-latin text-xs text-slate-400 line-through tabular-nums">
                {pricing.baseTotal} {currency}
              </span>
              <span
                dir="ltr"
                className="rounded-full bg-[#E03A3E] px-2 py-0.5 font-latin text-[10px] text-white"
              >
                -{pricing.discountPercent}%
              </span>
            </>
          )}
        </div>

        <div className="flex items-center gap-2">
          {pricing.nextTier && pricing.totalCount > 0 && (
            <span className="font-arabic text-[11px] sm:text-xs text-[#1B5870]">
              أضف <strong className="font-latin text-[#00AEEF]">{pricing.nextTier.remaining}</strong>{' '}
              سداسي آخر للحصول على خصم{' '}
              <strong className="font-latin text-[#E03A3E]">{pricing.nextTier.percent}%</strong>
            </span>
          )}

          {pricing.totalCount > 0 && !confirmClear && (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              className="inline-flex items-center gap-1 rounded-full border border-red-200 bg-red-50 px-2.5 py-1 font-arabic text-[11px] text-red-600 hover:bg-red-100 cursor-pointer"
            >
              <Trash2 className="h-3 w-3" />
              <span>مسح الكل</span>
            </button>
          )}

          {confirmClear && (
            <div className="flex items-center gap-1.5 rounded-full bg-red-50 border border-red-200 px-2.5 py-1">
              <span className="font-arabic text-[11px] text-red-700">هل أنت متأكد؟</span>
              <button
                type="button"
                onClick={() => {
                  onClearAll();
                  setConfirmClear(false);
                }}
                className="rounded-full bg-[#E03A3E] px-2 py-0.5 font-arabic text-[10px] text-white cursor-pointer"
              >
                نعم
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="rounded-full bg-white px-2 py-0.5 font-arabic text-[10px] text-slate-600 cursor-pointer"
              >
                لا
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Row: Primary CTAs matching Mugiwara store buttons */}
      <div className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          disabled={!canCheckout}
          onClick={onOrderNow}
          className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-full px-4 py-2 font-arabic text-sm sm:text-base text-white shadow-sm transition-transform active:scale-[0.98] disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed"
          style={{ backgroundColor: 'var(--color-red-accent)' }}
        >
          <ShoppingBag className="h-4 w-4 shrink-0" />
          <span>اطلب من هنا</span>
        </button>

        <button
          type="button"
          disabled={!canCheckout}
          onClick={onAddToCart}
          className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-full px-4 py-2 font-arabic text-sm sm:text-base text-white shadow-sm transition-transform active:scale-[0.98] disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed"
          style={{ backgroundColor: 'var(--color-gray-btn)' }}
        >
          <ShoppingCart className="h-4 w-4 shrink-0" />
          <span>{isEditingCart ? 'تحديث السلة' : 'اضف الى السلة'}</span>
        </button>
      </div>
    </div>
  );
}
