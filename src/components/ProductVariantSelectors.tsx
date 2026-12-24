import { useEffect, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import type { ProductSizeOption } from '../types/store';
import type { ResolvedVariantOption } from '../lib/variants';

interface ProductVariantSelectorsProps {
  showTypesRow: boolean;
  typeOptions: ResolvedVariantOption[];
  availableTypeCount: number;
  selectedTypeId: string | null;
  onSelectType: (opt: ResolvedVariantOption) => void;
  showSizesRow: boolean;
  sizeOptions: ProductSizeOption[];
  availableSizeCount: number;
  selectedSizeName: string | null;
  onSelectSize: (size: ProductSizeOption) => void;
  currency?: string;
}

const ARABIC_CHAR_RE = /[\u0600-\u06FF]/;

export default function ProductVariantSelectors({
  showTypesRow,
  typeOptions,
  availableTypeCount,
  selectedTypeId,
  onSelectType,
  showSizesRow,
  sizeOptions,
  availableSizeCount,
  selectedSizeName,
  onSelectSize,
  currency = 'DA',
}: ProductVariantSelectorsProps) {
  const [sizesOpen, setSizesOpen] = useState(false);

  useEffect(() => {
    setSizesOpen(false);
  }, [sizeOptions]);

  const selectedSizeObj = selectedSizeName
    ? sizeOptions.find((s) => s.name === selectedSizeName) || null
    : null;
  void currency;

  return (
    <>
      {showTypesRow && (
        <div className="rounded-[18px] bg-white px-3.5 py-2.5 shadow-xs space-y-2">
          <div
            dir="ltr"
            className="flex flex-nowrap items-center gap-2 overflow-x-auto no-scrollbar py-0.5"
          >
            {typeOptions.map((opt) => {
              const isSelected = selectedTypeId === opt.productType.id;
              const unavailable = !opt.available;
              const hasArabic = ARABIC_CHAR_RE.test(opt.productType.name);
              return (
                <button
                  key={opt.productType.id}
                  type="button"
                  disabled={unavailable}
                  onClick={() => onSelectType(opt)}
                  title={unavailable ? 'غير متوفر' : opt.productType.name}
                  aria-label={unavailable ? `${opt.productType.name} — غير متوفر` : opt.productType.name}
                  dir="auto"
                  style={isSelected ? undefined : { color: '#00A3E0' }}
                  className={`relative min-h-[38px] shrink-0 overflow-hidden rounded-full border px-3.5 py-1.5 ${
                    hasArabic
                      ? 'font-arabic font-bold text-xs sm:text-sm'
                      : 'font-latin font-extrabold uppercase text-[11px] sm:text-xs'
                  } whitespace-nowrap transition-colors ${
                    isSelected
                      ? 'border-[#00AEEF] bg-[#00AEEF] text-white shadow-xs cursor-pointer'
                      : unavailable
                        ? 'border-slate-200 bg-white opacity-45 cursor-not-allowed'
                        : 'border-[#8ED8F8] bg-white hover:border-[#00AEEF] cursor-pointer'
                  }`}
                >
                  <span>{opt.productType.name}</span>
                  {unavailable && (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0"
                      style={{
                        background:
                          'linear-gradient(to top left, transparent calc(50% - 0.75px), rgba(100,116,139,0.75) calc(50% - 0.75px), rgba(100,116,139,0.75) calc(50% + 0.75px), transparent calc(50% + 0.75px))',
                      }}
                    />
                  )}
                </button>
              );
            })}
          </div>
          <p dir="rtl" className="font-arabic text-xs sm:text-sm text-slate-600 leading-snug">
            متوفر في {availableTypeCount} من {typeOptions.length} أنواع
          </p>
        </div>
      )}

      {showSizesRow && (
        <div dir="rtl" className="rounded-[18px] bg-white px-3.5 py-2.5 shadow-xs space-y-2">
          <button
            type="button"
            aria-expanded={sizesOpen}
            onClick={() => setSizesOpen((o) => !o)}
            className="w-full min-h-[44px] flex items-center justify-between gap-2 rounded-full border border-[#8ED8F8] bg-[#F4FAFD] hover:border-[#00AEEF] px-4 py-2 transition-colors cursor-pointer"
          >
            <span className="font-arabic text-xs sm:text-sm font-bold text-[#1B5870] shrink-0">
              المقاس
            </span>
            <span className="flex items-center gap-1.5 min-w-0">
              {selectedSizeObj ? (
                <span
                  dir="auto"
                  className={`truncate ${
                    ARABIC_CHAR_RE.test(selectedSizeObj.name)
                      ? 'font-arabic font-bold text-xs sm:text-sm'
                      : 'font-latin font-extrabold uppercase text-xs sm:text-[13px]'
                  } text-[#00A3E0]`}
                >
                  {selectedSizeObj.name}
                </span>
              ) : (
                <span className="font-arabic text-xs text-slate-500">اختر المقاس</span>
              )}
              <ChevronDown
                className={`h-4 w-4 text-[#00AEEF] shrink-0 transition-transform duration-200 ${
                  sizesOpen ? 'rotate-180' : ''
                }`}
              />
            </span>
          </button>

          {sizesOpen && (
            <div className="flex flex-col gap-1.5 pt-0.5">
              {sizeOptions.map((sz) => {
                const isSelected = selectedSizeName === sz.name;
                const unavailable = sz.in_stock === false;
                const hasArabic = ARABIC_CHAR_RE.test(sz.name);
                return (
                  <button
                    key={sz.name}
                    type="button"
                    disabled={unavailable}
                    onClick={() => {
                      onSelectSize(sz);
                      setSizesOpen(false);
                    }}
                    title={unavailable ? 'غير متوفر' : sz.name}
                    aria-label={unavailable ? `${sz.name} — غير متوفر` : sz.name}
                    style={isSelected ? undefined : { color: '#00A3E0' }}
                    className={`relative w-full min-h-[44px] flex items-center justify-between gap-2 overflow-hidden rounded-xl border px-3.5 py-2.5 transition-colors ${
                      isSelected
                        ? 'border-[#00AEEF] bg-[#00AEEF] text-white shadow-xs cursor-pointer'
                        : unavailable
                          ? 'border-slate-200 bg-slate-50 opacity-50 cursor-not-allowed'
                          : 'border-[#8ED8F8] bg-white hover:bg-[#F4FAFD] hover:border-[#00AEEF] cursor-pointer'
                    }`}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <span
                        className={`shrink-0 font-arabic text-[11px] font-bold ${
                          isSelected ? 'text-white/90' : unavailable ? 'text-slate-400' : 'text-[#1B5870]/75'
                        }`}
                      >
                        مقاس:
                      </span>
                      <span
                        dir="auto"
                        className={`text-left ${
                          hasArabic
                            ? 'font-arabic font-bold text-xs sm:text-sm'
                            : 'font-latin font-extrabold uppercase text-xs sm:text-[13.5px] tracking-wide'
                        }`}
                      >
                        {sz.name}
                      </span>
                    </span>
                    <span className="flex items-center gap-2 shrink-0">
                      {unavailable && (
                        <span className="font-arabic text-[11px] text-slate-500">
                          غير متوفر
                        </span>
                      )}
                      {isSelected && <Check className="h-4 w-4 text-white shrink-0" />}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          <p className="font-arabic text-xs sm:text-sm text-slate-600 leading-snug">
            {selectedSizeObj ? `حجم المقاس: ${selectedSizeObj.name} — ` : ''}
            متوفر في {availableSizeCount} من {sizeOptions.length} مقاسات
          </p>
        </div>
      )}
    </>
  );
}
