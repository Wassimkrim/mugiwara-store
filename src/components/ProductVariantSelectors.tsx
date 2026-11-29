import type { ProductColor, ProductSizeOption } from '../types/store';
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
  showColors: boolean;
  productColors: ProductColor[];
  selectedColor: ProductColor | null;
  onSelectColor: (col: ProductColor) => void;
}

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
  showColors,
  productColors,
  selectedColor,
  onSelectColor,
}: ProductVariantSelectorsProps) {
  return (
    <>
      {showTypesRow && (
        <div className="rounded-[18px] bg-white px-3.5 py-2.5 shadow-xs space-y-1.5">
          <div
            dir="ltr"
            className="flex flex-nowrap items-center gap-2 overflow-x-auto no-scrollbar py-0.5"
          >
            {typeOptions.map((opt) => {
              const isSelected = selectedTypeId === opt.productType.id;
              const unavailable = !opt.available;
              return (
                <button
                  key={opt.productType.id}
                  type="button"
                  disabled={unavailable}
                  onClick={() => onSelectType(opt)}
                  title={unavailable ? 'غير متوفر' : opt.productType.name}
                  aria-label={unavailable ? `${opt.productType.name} — غير متوفر` : opt.productType.name}
                  style={isSelected ? undefined : { color: '#00A3E0' }}
                  className={`relative min-h-[36px] shrink-0 overflow-hidden rounded-full border px-3.5 py-1.5 font-latin font-extrabold uppercase text-[11px] sm:text-xs whitespace-nowrap transition-colors ${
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
          <p dir="rtl" className="font-arabic text-[11px] text-slate-500 leading-tight">
            متوفر في {availableTypeCount} من {typeOptions.length} أنواع
          </p>
        </div>
      )}

      {showSizesRow && (
        <div className="rounded-[18px] bg-white px-3.5 py-2.5 shadow-xs space-y-1.5">
          <div
            dir="ltr"
            className="flex flex-nowrap items-center gap-2 overflow-x-auto no-scrollbar py-0.5"
          >
            {sizeOptions.map((sz) => {
              const isSelected = selectedSizeName === sz.name;
              const unavailable = sz.in_stock === false;
              return (
                <button
                  key={sz.name}
                  type="button"
                  disabled={unavailable}
                  onClick={() => onSelectSize(sz)}
                  title={unavailable ? 'غير متوفر' : sz.name}
                  aria-label={unavailable ? `${sz.name} — غير متوفر` : sz.name}
                  style={isSelected ? undefined : { color: '#00A3E0' }}
                  className={`relative min-h-[36px] shrink-0 overflow-hidden rounded-full border px-3.5 py-1.5 font-latin font-extrabold uppercase text-[11px] sm:text-xs whitespace-nowrap transition-colors ${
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
          <p dir="rtl" className="font-arabic text-[11px] text-slate-500 leading-tight">
            متوفر في {availableSizeCount} مقاسات
          </p>
        </div>
      )}

      {showColors && (
        <div dir="rtl" className="rounded-[18px] bg-white px-4 py-3 shadow-xs">
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="font-arabic text-xs text-slate-600">
              اللون:{' '}
              <strong className="text-[#1B5870]">
                {selectedColor ? selectedColor.name_ar || selectedColor.name : 'نفد'}
              </strong>
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {productColors.map((col) => {
              const isSelected = selectedColor?.name === col.name;
              return (
                <button
                  key={`${col.name}-${col.hex}`}
                  type="button"
                  disabled={!col.in_stock}
                  onClick={() => onSelectColor(col)}
                  title={col.in_stock ? col.name_ar || col.name : `${col.name_ar || col.name} (نفد)`}
                  aria-label={col.name_ar || col.name}
                  className={`relative h-7 w-7 rounded-full border-2 transition-transform cursor-pointer ${
                    isSelected
                      ? 'border-[#00AEEF] ring-2 ring-[#00AEEF]/35 scale-110'
                      : 'border-slate-300'
                  } ${!col.in_stock ? 'opacity-40 cursor-not-allowed' : ''}`}
                  style={{ backgroundColor: col.hex }}
                >
                  {!col.in_stock && (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 flex items-center justify-center"
                    >
                      <span className="block h-[2px] w-7 rotate-45 bg-red-600" />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </>
  );
}
