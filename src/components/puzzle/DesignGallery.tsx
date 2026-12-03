import React, { useMemo, useState } from 'react';
import { ImagePlus, Plus, Search, Sparkles } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import {
  optimizeStorageUrl,
  productHasImage,
  shouldHideProductsWithoutImage,
} from '../../lib/media';
import { guardSectionProducts } from '../../services/products';
import type { Category, Product, PuzzleCell } from '../../types/store';
import HexImage from './HexImage';
import { getPuzzleProductSquareImage, validatePuzzleImageFile } from './puzzleLayout';

interface DesignGalleryProps {
  products: Product[];
  categories: Category[];
  cells: PuzzleCell[];
  loading: boolean;
  replacingSlot: number | null;
  onAddDesign: (product: Product) => void;
  onSelectCustomFiles: (files: File[]) => void;
  onValidationError: (msg: string) => void;
}

export default function DesignGallery({
  products,
  categories,
  cells,
  loading,
  replacingSlot,
  onAddDesign,
  onSelectCustomFiles,
  onValidationError,
}: DesignGalleryProps) {
  const { settings } = useStore();
  const hideNoImage = shouldHideProductsWithoutImage(settings);
  const [search, setSearch] = useState('');
  const [selectedCatId, setSelectedCatId] = useState<string>('all');

  const puzzleProducts = useMemo(
    () =>
      guardSectionProducts(
        products.filter((p) => p.active !== false && (!hideNoImage || productHasImage(p))),
        'puzzle'
      ),
    [products, hideNoImage]
  );

  const availableCategories = useMemo(() => {
    return categories
      .filter((c) => c.section === 'puzzle' && c.active !== false)
      .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
  }, [categories]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return puzzleProducts.filter((p) => {
      if (selectedCatId !== 'all' && p.category_id !== selectedCatId) return false;
      if (q && !p.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [puzzleProducts, selectedCatId, search]);

  const usageMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const c of cells) {
      if ('product_id' in c && c.product_id) {
        map.set(c.product_id, (map.get(c.product_id) || 0) + 1);
      }
    }
    return map;
  }, [cells]);

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawFiles = Array.from(e.target.files || []);
    e.target.value = '';
    if (rawFiles.length === 0) return;

    const validFiles: File[] = [];
    let firstErr: string | null = null;
    for (const f of rawFiles) {
      const err = validatePuzzleImageFile(f);
      if (err) {
        if (!firstErr) firstErr = err;
      } else {
        validFiles.push(f);
      }
    }

    if (firstErr) onValidationError(firstErr);
    if (validFiles.length > 0) onSelectCustomFiles(validFiles);
  };

  return (
    <section
      aria-label="تصاميم الإطارات السداسية"
      className="rounded-[24px] bg-white p-3.5 sm:p-5 shadow-[0_6px_22px_rgba(0,110,160,0.12)] space-y-3.5"
    >
      <div dir="rtl" className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2
            className="font-arabic text-base sm:text-lg"
            style={{ color: 'var(--color-section-teal)' }}
          >
            {replacingSlot !== null
              ? `اختر تصميماً لاستبدال السداسي #${replacingSlot + 1}`
              : '3. اختر التصاميم أو ارفع صورك'}
          </h2>
          <p className="font-arabic text-xs text-slate-500">
            اضغط على أي تصميم لإضافته تلقائياً إلى اللوحة السداسية
          </p>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ابحث عن تصميم..."
            className="w-full min-h-[40px] rounded-full border border-[#8ED8F8]/80 bg-[#F4FAFD] pr-9 pl-3 py-1.5 font-arabic text-xs text-slate-800 focus:border-[#00AEEF] focus:bg-white focus:outline-none"
          />
        </div>
      </div>

      {availableCategories.length > 0 && (
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
          <button
            type="button"
            onClick={() => setSelectedCatId('all')}
            className={`shrink-0 rounded-full px-3.5 py-1.5 font-latin text-[11px] uppercase whitespace-nowrap cursor-pointer transition-colors ${
              selectedCatId === 'all'
                ? 'bg-[#00AEEF] text-white'
                : 'bg-[#F0F9FE] text-[#1B5870] hover:bg-[#E1F3FC]'
            }`}
          >
            ALL
          </button>
          {availableCategories.map((cat) => {
            const active = selectedCatId === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCatId(active ? 'all' : cat.id)}
                className={`shrink-0 rounded-full px-3.5 py-1.5 font-latin text-[11px] uppercase whitespace-nowrap cursor-pointer transition-colors ${
                  active
                    ? 'bg-[#00AEEF] text-white'
                    : 'bg-[#F0F9FE] text-[#1B5870] hover:bg-[#E1F3FC]'
                }`}
              >
                {cat.name}
              </button>
            );
          })}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 sm:gap-3.5">
          {Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className="aspect-square rounded-[20px] bg-[#EBF7FD] animate-pulse"
            />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 sm:gap-3.5">
          {/* Custom Upload Tile */}
          <label
            dir="rtl"
            className="flex flex-col justify-between rounded-[20px] border-2 border-dashed border-[#00AEEF] bg-[#F0F9FE] p-2.5 text-center cursor-pointer hover:bg-[#E3F4FD] transition-colors"
          >
            <div className="flex-1 flex flex-col items-center justify-center py-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#00AEEF] text-white shadow-xs mb-2">
                <ImagePlus className="h-6 w-6" />
              </div>
              <span dir="ltr" className="font-latin text-xs uppercase text-[#00A3E0]">
                CUSTOM
              </span>
              <span className="font-arabic text-xs text-[#1B5870] mt-0.5">
                ارفع صورتك الخاصة
              </span>
              <span className="font-arabic text-[10px] text-slate-500 mt-0.5">
                حد أقصى 5MB
              </span>
            </div>
            <span className="mt-2 inline-flex w-full min-h-[36px] items-center justify-center gap-1 rounded-full bg-[#00AEEF] px-3 py-1.5 font-arabic text-xs text-white shadow-xs">
              <Sparkles className="h-3.5 w-3.5" />
              <span>+ إضافة صورة</span>
            </span>
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif,image/avif,image/bmp,image/heic,image/heif,.heic,.heif,.bmp,.avif,.gif,.webp,.png,.jpg,.jpeg"
              multiple
              onChange={handleFileInput}
              className="hidden"
            />
          </label>

          {filteredProducts.map((product) => {
            const hasImg = productHasImage(product);
            const rawImg = hasImg ? getPuzzleProductSquareImage(product) : '';
            const imgUrl = rawImg ? optimizeStorageUrl(rawImg, { width: 480, quality: 80 }) : '';
            const usedCount = usageMap.get(product.id) || 0;
            const outOfStock = product.in_stock === false;
            const cannotAdd = outOfStock || !hasImg || !imgUrl;

            return (
              <div
                key={product.id}
                className={`flex flex-col overflow-visible rounded-[20px] border border-[#8ED8F8]/50 bg-white p-2 shadow-xs transition-shadow hover:shadow-md ${
                  outOfStock ? 'opacity-55' : ''
                }`}
              >
                <button
                  type="button"
                  disabled={cannotAdd}
                  onClick={() => onAddDesign(product)}
                  className="group relative flex w-full items-center justify-center overflow-visible py-2.5 cursor-pointer disabled:cursor-not-allowed"
                >
                  <HexImage
                    src={imgUrl}
                    alt={product.name}
                    selected={usedCount > 0}
                    disabled={cannotAdd}
                    className="w-[82%] mx-auto"
                  />
                  {usedCount > 0 && (
                    <span
                      dir="ltr"
                      className="absolute top-1.5 left-1.5 rounded-full bg-[#0B8FC9] px-2 py-0.5 font-latin text-[10px] text-white shadow"
                    >
                      ×{usedCount}
                    </span>
                  )}
                </button>

                <p
                  dir="ltr"
                  className="mt-2 px-1 font-latin text-[11px] sm:text-xs uppercase truncate text-center"
                  style={{ color: 'var(--color-product-title)' }}
                >
                  {product.name}
                </p>

                <button
                  type="button"
                  disabled={cannotAdd}
                  onClick={() => onAddDesign(product)}
                  className="mt-2 inline-flex w-full min-h-[36px] items-center justify-center gap-1 rounded-full bg-[#00AEEF] px-3 py-1.5 font-arabic text-xs text-white hover:brightness-105 active:scale-[0.98] transition disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>{outOfStock ? 'غير متوفر' : '+ إضافة'}</span>
                </button>
              </div>
            );
          })}
        </div>
      )}

      {!loading && filteredProducts.length === 0 && (
        <div className="rounded-2xl bg-[#F4FAFD] p-6 text-center">
          <p className="font-arabic text-sm text-slate-600">
            لا توجد تصاميم مطابقة — يمكنك رفع صورك الخاصة باستخدام بطاقة CUSTOM
          </p>
        </div>
      )}
    </section>
  );
}
