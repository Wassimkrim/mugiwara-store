import { m } from 'motion/react';
import { useAppReducedMotion } from '../lib/motion';
import { optimizeStorageUrl } from '../lib/media';
import type { ProductType } from '../types/store';

interface ProductTypesRowProps {
  title?: string;
  types: ProductType[];
  selectedTypeId: string | null;
  onSelectType: (typeId: string | null) => void;
  labelColorClass?: string;
}

export default function ProductTypesRow({
  title = 'Products',
  types,
  selectedTypeId,
  onSelectType,
  labelColorClass = 'text-[#00A3E0]',
}: ProductTypesRowProps) {
  const prefersReducedMotion = useAppReducedMotion();

  if (types.length === 0) return null;

  return (
    <section aria-label="Product types" className="mt-4">
      <div className="flex items-center justify-between mb-1.5">
        <h2 className="text-outline-blue text-[26px] sm:text-3xl leading-none">
          {title}
        </h2>
        {selectedTypeId && (
          <button
            type="button"
            onClick={() => onSelectType(null)}
            className="font-arabic text-xs text-white bg-[#006EA0]/60 px-3 py-1 rounded-full hover:bg-[#006EA0] cursor-pointer"
          >
            عرض الكل
          </button>
        )}
      </div>

      <div className="grid grid-cols-3 gap-2 sm:gap-4 lg:gap-6">
        {types.map((pt) => {
          const isSelected = selectedTypeId === pt.id;
          return (
            <m.button
              key={pt.id}
              type="button"
              whileTap={prefersReducedMotion ? undefined : { scale: 0.96 }}
              onClick={() => onSelectType(isSelected ? null : pt.id)}
              className={`text-left rounded-[16px] sm:rounded-[20px] bg-white p-1.5 sm:p-2.5 lg:p-3.5 border-2 transition-all shadow-sm cursor-pointer focus-visible:outline-2 focus-visible:outline-[#00AEEF] ${
                isSelected
                  ? 'border-[#00AEEF] ring-2 ring-[#00AEEF]/30'
                  : 'border-white hover:border-[#8ED8F8]'
              }`}
            >
              <div className="aspect-square lg:aspect-[5/4] w-full overflow-hidden rounded-[11px] sm:rounded-[14px] bg-black">
                {pt.image_url ? (
                  <img
                    src={optimizeStorageUrl(pt.image_url, { width: 400, quality: 78 })}
                    alt={pt.name}
                    width={400}
                    height={400}
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="h-full w-full bg-black" aria-hidden="true" />
                )}
              </div>
              <p
                className={`mt-1.5 lg:mt-2 px-0.5 font-latin font-extrabold text-[9.5px] sm:text-xs lg:text-sm uppercase leading-tight truncate ${labelColorClass}`}
              >
                {pt.name}
              </p>
            </m.button>
          );
        })}
      </div>
    </section>
  );
}
