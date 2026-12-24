import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, X } from 'lucide-react';
import type { Product, ProductSizeOption } from '../types/store';
import {
  getAvailableProductSizes,
  getOptionPrimaryImage,
  type ResolvedVariantOption,
} from '../lib/variants';
import { optimizeStorageUrl } from '../lib/media';

interface QuickVariantModalProps {
  open: boolean;
  product: Product;
  availableVariants: ResolvedVariantOption[];
  currency: string;
  onClose: () => void;
  onComplete: (
    selectedVariant: ResolvedVariantOption | null,
    selectedSize: ProductSizeOption | null
  ) => void;
}

const ARABIC_CHAR_RE = /[\u0600-\u06FF]/;

export default function QuickVariantModal({
  open,
  product,
  availableVariants,
  currency,
  onClose,
  onComplete,
}: QuickVariantModalProps) {
  const [pickedTypeId, setPickedTypeId] = useState<string | null>(null);
  const [pickedSizeName, setPickedSizeName] = useState<string | null>(null);

  const hasTypes = availableVariants.length > 0;

  useEffect(() => {
    if (open) {
      setPickedTypeId(null);
      setPickedSizeName(null);
    }
  }, [open, product.id]);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  const pickedVariantOpt = useMemo(
    () =>
      pickedTypeId
        ? availableVariants.find((v) => v.productType.id === pickedTypeId) || null
        : null,
    [pickedTypeId, availableVariants]
  );

  const sizesForCurrentChoice = useMemo(() => {
    if (hasTypes) {
      if (!pickedVariantOpt) return [];
      return getAvailableProductSizes(product, pickedVariantOpt.variant);
    }
    return getAvailableProductSizes(product, null);
  }, [hasTypes, pickedVariantOpt, product]);

  const previewRawImg =
    (pickedVariantOpt ? getOptionPrimaryImage(pickedVariantOpt.variant) : undefined) ||
    product.images?.[0] ||
    '';
  const previewImg = previewRawImg
    ? optimizeStorageUrl(previewRawImg, { width: 220, quality: 78 })
    : '';

  const pickedSizeObj = pickedSizeName
    ? sizesForCurrentChoice.find((s) => s.name === pickedSizeName) || null
    : null;
  const displayedPrice =
    product.price +
    (pickedVariantOpt ? pickedVariantOpt.extra : 0) +
    (pickedSizeObj ? Math.max(0, Number(pickedSizeObj.extra) || 0) : 0);

  const handlePickType = (opt: ResolvedVariantOption) => {
    setPickedTypeId(opt.productType.id);
    setPickedSizeName(null);
    const variantSizes = getAvailableProductSizes(product, opt.variant);
    if (variantSizes.length === 0) {
      onComplete(opt, null);
    }
  };

  const handlePickSize = (sz: ProductSizeOption) => {
    setPickedSizeName(sz.name);
    if (hasTypes && !pickedVariantOpt) return;
    onComplete(pickedVariantOpt, sz);
  };

  if (!open || typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[120] flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-[2px] p-0 sm:p-4"
      onClick={(e) => {
        e.stopPropagation();
        onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label={`اختر خيارات ${product.name}`}
    >
      <div
        dir="rtl"
        className="w-full sm:max-w-md rounded-t-[26px] sm:rounded-[26px] bg-white p-4 sm:p-5 shadow-2xl border border-white max-h-[85vh] overflow-y-auto space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-14 w-14 shrink-0 overflow-hidden rounded-2xl bg-[#E5E7EB] border border-slate-100">
              {previewImg ? (
                <img
                  src={previewImg}
                  alt={product.name}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="h-full w-full bg-[#E5E7EB]" aria-hidden="true" />
              )}
            </div>
            <div className="min-w-0">
              <h3
                dir="ltr"
                className="font-latin text-xs sm:text-sm uppercase text-[#00A3E0] truncate text-right"
              >
                {product.name}
              </h3>
              <p className="font-latin text-lg font-extrabold text-black tabular-nums mt-0.5">
                {displayedPrice} {currency}
              </p>
              <p className="font-arabic text-[11px] text-slate-500">
                {hasTypes && !pickedVariantOpt
                  ? 'اختر النوع للإضافة إلى السلة'
                  : 'اختر المقاس للإضافة التلقائية إلى السلة'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-600 hover:bg-slate-200 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Step 1: Types (if product has types) */}
        {hasTypes && (
          <div className="space-y-2">
            <p className="font-arabic text-xs sm:text-sm font-bold text-[#1B5870]">
              اختر النوع
            </p>
            <div className="grid grid-cols-1 gap-2">
              {availableVariants.map((opt) => {
                const isSelected = pickedTypeId === opt.productType.id;
                const hasArabic = ARABIC_CHAR_RE.test(opt.productType.name);
                return (
                  <button
                    key={opt.productType.id}
                    type="button"
                    onClick={() => handlePickType(opt)}
                    className={`w-full min-h-[46px] flex items-center justify-between gap-2 rounded-2xl border px-3.5 py-2.5 transition-all cursor-pointer active:scale-[0.98] ${
                      isSelected
                        ? 'border-[#00AEEF] bg-[#00AEEF] text-white shadow-xs'
                        : 'border-[#8ED8F8] bg-[#F4FAFD] text-[#00A3E0] hover:border-[#00AEEF] hover:bg-[#EBF7FD]'
                    }`}
                  >
                    <span
                      dir="auto"
                      className={
                        hasArabic
                          ? 'font-arabic text-xs sm:text-sm font-bold'
                          : 'font-latin text-xs sm:text-[13px] font-extrabold uppercase'
                      }
                    >
                      {opt.productType.name}
                    </span>
                    <span className="flex items-center gap-1.5 shrink-0">
                      {opt.productType.name_ar && !hasArabic && (
                        <span
                          className={`font-arabic text-[11px] ${
                            isSelected ? 'text-white/90' : 'text-slate-500'
                          }`}
                        >
                          {opt.productType.name_ar}
                        </span>
                      )}
                      {isSelected && <Check className="h-4 w-4 text-white shrink-0" />}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Step 2 (or Step 1 if no types): Sizes */}
        {sizesForCurrentChoice.length > 0 && (
          <div className="space-y-2">
            <p className="font-arabic text-xs sm:text-sm font-bold text-[#1B5870]">
              المقاس
            </p>
            <div className="grid grid-cols-1 gap-2">
              {sizesForCurrentChoice.map((sz) => {
                const isSelected = pickedSizeName === sz.name;
                const hasArabic = ARABIC_CHAR_RE.test(sz.name);
                return (
                  <button
                    key={sz.name}
                    type="button"
                    onClick={() => handlePickSize(sz)}
                    className={`w-full min-h-[46px] flex items-center justify-between gap-2 rounded-2xl border px-3.5 py-2.5 transition-all cursor-pointer active:scale-[0.98] ${
                      isSelected
                        ? 'border-[#00AEEF] bg-[#00AEEF] text-white shadow-xs'
                        : 'border-[#8ED8F8] bg-white text-[#00A3E0] hover:border-[#00AEEF] hover:bg-[#F4FAFD]'
                    }`}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <span
                        className={`shrink-0 font-arabic text-[11px] font-bold ${
                          isSelected ? 'text-white/90' : 'text-[#1B5870]/75'
                        }`}
                      >
                        مقاس:
                      </span>
                      <span
                        dir="auto"
                        className={
                          hasArabic
                            ? 'font-arabic text-xs sm:text-sm font-bold'
                            : 'font-latin text-xs sm:text-[13.5px] font-extrabold uppercase tracking-wide'
                        }
                      >
                        {sz.name}
                      </span>
                    </span>
                    {isSelected && <Check className="h-4 w-4 text-white shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}
