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
}: ProductVariantSelectorsProps) {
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
        <div className="rounded-[18px] bg-white px-3.5 py-2.5 shadow-xs space-y-2">
          <div
            dir="ltr"
            className="flex flex-nowrap items-center gap-2 overflow-x-auto no-scrollbar py-0.5"
          >
            {sizeOptions.map((sz) => {
              const isSelected = selectedSizeName === sz.name;
              const unavailable = sz.in_stock === false;
              const hasArabic = ARABIC_CHAR_RE.test(sz.name);
              return (
                <button
                  key={sz.name}
                  type="button"
                  disabled={unavailable}
                  onClick={() => onSelectSize(sz)}
                  title={unavailable ? 'غير متوفر' : sz.name}
                  aria-label={unavailable ? `${sz.name} — غير متوفر` : sz.name}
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
                  <span>{sz.name}</span>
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
            متوفر في {availableSizeCount} من {sizeOptions.length} خيارات
          </p>
        </div>
      )}
    </>
  );
}
