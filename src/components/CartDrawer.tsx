import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, m } from 'motion/react';
import { X, Plus, Minus, Trash2, ShoppingBag, Pencil } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { useStore } from '../context/StoreContext';
import { DEFAULT_PUZZLE_CONFIG } from '../data/demoData';
import { resolveCustomDesignShareUrl } from '../services/storeService';
import { fetchProductsByIds } from '../services/products';
import type { Product } from '../types/store';
import PuzzleMiniPreview from './puzzle/PuzzleMiniPreview';
import { calculatePuzzlePricing } from './puzzle/puzzleLayout';
import { getOptionPrimaryImage } from '../lib/variants';

export default function CartDrawer() {
  const navigate = useNavigate();
  const { items, isCartOpen, setIsCartOpen, updateQty, removeItem, removePuzzleItem } = useCart();
  const { settings, openCartOrder } = useStore();
  const currency = settings.currency_label || 'DA';
  const puzzleConfig = settings.puzzle_config || DEFAULT_PUZZLE_CONFIG;

  const [customUrls, setCustomUrls] = useState<Record<string, string>>({});
  const [puzzleProducts, setPuzzleProducts] = useState<Product[]>([]);
  const [fontScale, setFontScale] = useState<number>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('mugiwara_font_scale');
      if (saved) {
        const n = parseFloat(saved);
        if (!Number.isNaN(n)) return n;
      }
    }
    return typeof settings.font_scale === 'number' ? settings.font_scale : 1;
  });

  const puzzleProductIdsKey = useMemo(() => {
    const ids = new Set<string>();
    for (const item of items) {
      if (item.kind !== 'puzzle' || !item.puzzle_cells) continue;
      for (const c of item.puzzle_cells) {
        if ('product_id' in c && c.product_id) ids.add(c.product_id);
      }
    }
    return Array.from(ids).sort().join('|');
  }, [items]);

  useEffect(() => {
    if (!puzzleProductIdsKey || !isCartOpen) return;
    let active = true;
    const ids = puzzleProductIdsKey.split('|').filter(Boolean);
    fetchProductsByIds(ids).then((rows) => {
      if (active) setPuzzleProducts(rows);
    });
    return () => {
      active = false;
    };
  }, [puzzleProductIdsKey, isCartOpen]);

  const customPathsKey = useMemo(() => {
    const paths = new Set<string>();
    for (const item of items) {
      if (item.kind !== 'puzzle' || !item.puzzle_cells) continue;
      for (const c of item.puzzle_cells) {
        if ('custom_path' in c && c.custom_path) paths.add(c.custom_path);
      }
    }
    return Array.from(paths).sort().join('|');
  }, [items]);

  useEffect(() => {
    if (!customPathsKey || !isCartOpen) return;
    let active = true;
    const paths = customPathsKey.split('|').filter(Boolean);
    Promise.all(
      paths.map(async (p) => {
        if (customUrls[p]) return [p, customUrls[p]] as const;
        const url = await resolveCustomDesignShareUrl(p);
        return [p, url] as const;
      })
    ).then((pairs) => {
      if (!active) return;
      setCustomUrls((prev) => {
        const next = { ...prev };
        for (const [p, u] of pairs) next[p] = u;
        return next;
      });
    });
    return () => {
      active = false;
    };
  }, [customPathsKey, isCartOpen, customUrls]);

  const getPuzzleComputed = (item: (typeof items)[number]) => {
    const cells = item.puzzle_cells || [];
    const pricing = calculatePuzzlePricing(cells, puzzleConfig);
    return {
      cells,
      pricing,
    };
  };

  const liveSubtotal = items.reduce((sum, item) => {
    if (item.kind === 'puzzle') {
      return sum + getPuzzleComputed(item).pricing.finalTotal;
    }
    return sum + (item.product.price + (item.type_extra || 0) + (item.size_extra || 0)) * item.qty;
  }, 0);

  const handleCheckout = () => {
    if (items.length === 0) return;
    setIsCartOpen(false);
    openCartOrder(
      items.map((item) => {
        if (item.kind === 'puzzle') {
          const info = getPuzzleComputed(item);
          return {
            kind: 'puzzle',
            qty: 1,
            cells: info.cells,
            name: 'INFINITE PUZZEL',
            price: info.pricing.finalTotal,
            puzzle_summary: {
              cellCount: info.pricing.totalCount,
              customCount: info.pricing.customCount,
              baseTotal: info.pricing.baseTotal,
              discountPercent: info.pricing.discountPercent,
              finalTotal: info.pricing.finalTotal,
            },
          };
        }

        const typeExtra = Math.max(0, Number(item.type_extra) || 0);
        const sizeExtra = Math.max(0, Number(item.size_extra) || 0);
        const extra = typeExtra + sizeExtra;
        const sizeImg =
          item.size_image ||
          (item.size
            ? getOptionPrimaryImage(item.product.sizes?.find((s) => s.name === item.size))
            : undefined);
        const variantImg =
          item.type_image ||
          (item.type_id
            ? getOptionPrimaryImage(item.product.variants?.find((v) => v.type_id === item.type_id))
            : undefined);
        const colorImg = item.color
          ? item.product.colors?.find((c) => c.name === item.color)?.image
          : undefined;
        const resolvedImg = sizeImg || variantImg || colorImg || item.product.images?.[0];
        return {
          kind: 'product',
          product_id: item.product.id,
          qty: item.qty,
          color: item.color,
          color_ar: item.color_ar,
          color_hex: item.color_hex,
          type_id: item.type_id,
          type_name: item.type_name,
          ...(item.size ? { size: item.size } : {}),
          extra,
          name: item.product.name,
          price: item.product.price + extra,
          image: resolvedImg,
        };
      })
    );
  };

  return (
    <AnimatePresence>
      {isCartOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          {/* Backdrop */}
          <m.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setIsCartOpen(false)}
            className="fixed inset-0 bg-black/45 backdrop-blur-xs"
          />

          {/* Drawer */}
          <m.aside
            dir="rtl"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 28, stiffness: 280 }}
            className="relative z-10 flex h-full w-full max-w-md flex-col bg-white shadow-2xl"
          >
            {/* Header */}
            <div
              className="flex items-center justify-between px-5 py-4 text-white"
              style={{ backgroundColor: 'var(--color-blue-primary)' }}
            >
              <div className="flex items-center gap-2.5">
                <ShoppingBag className="h-5 w-5" />
                <h2 className="font-arabic text-xl">سلة المشتريات</h2>
              </div>
              <button
                type="button"
                onClick={() => setIsCartOpen(false)}
                aria-label="إغلاق السلة"
                className="flex h-10 w-10 items-center justify-center rounded-full bg-white/20 hover:bg-white/30 transition-colors cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Items */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#F4FAFD]">
              {/* Font Size Control Widget for Visitors */}
              <div className="rounded-2xl bg-white p-3 shadow-xs border border-[#8ED8F8]/60 flex items-center justify-between">
                <span className="font-arabic text-xs font-bold text-[#1B5870]">حجم خط الموقع:</span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      const next = Math.max(0.85, Number((fontScale - 0.08).toFixed(2)));
                      setFontScale(next);
                      localStorage.setItem('mugiwara_font_scale', String(next));
                      document.documentElement.style.setProperty('--font-scale', String(next));
                    }}
                    className="h-8 px-2.5 rounded-xl bg-slate-100 font-arabic text-xs text-slate-700 hover:bg-slate-200 cursor-pointer flex items-center justify-center"
                    title="تصغير الخط"
                  >
                    أ-
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setFontScale(1);
                      localStorage.setItem('mugiwara_font_scale', '1');
                      document.documentElement.style.setProperty('--font-scale', '1');
                    }}
                    className="h-8 px-2 rounded-xl bg-slate-100 font-arabic text-[11px] text-slate-600 hover:bg-slate-200 cursor-pointer"
                    title="إعادة ضبط"
                  >
                    {Math.round(fontScale * 100)}%
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const next = Math.min(1.35, Number((fontScale + 0.08).toFixed(2)));
                      setFontScale(next);
                      localStorage.setItem('mugiwara_font_scale', String(next));
                      document.documentElement.style.setProperty('--font-scale', String(next));
                    }}
                    className="h-8 px-2.5 rounded-xl bg-slate-100 font-arabic text-xs text-slate-700 hover:bg-slate-200 cursor-pointer flex items-center justify-center font-bold"
                    title="تكبير الخط"
                  >
                    أ+
                  </button>
                </div>
              </div>

              {items.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center text-center py-12">
                  <ShoppingBag className="h-14 w-14 text-[#00AEEF]/40 mb-3" />
                  <p className="font-arabic text-lg text-slate-600">سلة المشتريات فارغة حالياً</p>
                  <p className="font-arabic text-sm text-slate-400 mt-1">
                    أضف منتجاتك المفضلة للطلب السريع
                  </p>
                </div>
              ) : (
                items.map((item) => {
                  if (item.kind === 'puzzle' && item.puzzle_id) {
                    const info = getPuzzleComputed(item);
                    return (
                      <div
                        key={item.puzzle_id}
                        className="flex items-center gap-3 rounded-2xl bg-white p-2.5 shadow-xs border border-[#8ED8F8]/50"
                      >
                        <div className="w-20 shrink-0 rounded-xl bg-[#F4FAFD] border border-[#C8EAF9] p-1">
                          <PuzzleMiniPreview
                            compact
                            cells={info.cells}
                            config={puzzleConfig}
                            products={puzzleProducts}
                            customUrls={customUrls}
                          />
                        </div>

                        <div className="min-w-0 flex-1">
                          <p
                            dir="ltr"
                            className="font-latin text-xs uppercase truncate text-right"
                            style={{ color: 'var(--color-product-title)' }}
                          >
                            INFINITE PUZZEL
                          </p>
                          <p className="font-arabic text-[11.5px] text-slate-600 mt-0.5">
                            <strong className="font-latin">{info.pricing.totalCount}</strong> سداسي
                            {info.pricing.customCount > 0 && (
                              <span> ({info.pricing.customCount} خاصة)</span>
                            )}
                          </p>
                          <p dir="ltr" className="font-latin text-base font-extrabold text-black mt-0.5 text-right tabular-nums">
                            {info.pricing.finalTotal} {currency}
                          </p>

                          <div className="mt-2 flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setIsCartOpen(false);
                                navigate(`/puzzle?edit=${encodeURIComponent(item.puzzle_id || '')}`);
                              }}
                              className="inline-flex items-center gap-1 rounded-full bg-[#EBF7FD] border border-[#8ED8F8] px-3 py-1 font-arabic text-[11px] text-[#1B5870] hover:bg-[#D9F1FC] cursor-pointer"
                            >
                              <Pencil className="h-3 w-3 text-[#00AEEF]" />
                              <span>تعديل</span>
                            </button>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => removePuzzleItem(item.puzzle_id!)}
                          aria-label="حذف التركيبة"
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-red-500 hover:bg-red-50 cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    );
                  }

                  const {
                    product,
                    qty,
                    color,
                    color_ar,
                    color_hex,
                    type_id,
                    type_name,
                    type_extra,
                    type_image,
                    size,
                    size_extra,
                    size_image,
                  } = item;
                  const unitPrice =
                    product.price +
                    Math.max(0, Number(type_extra) || 0) +
                    Math.max(0, Number(size_extra) || 0);
                  const sizeImg =
                    size_image ||
                    (size
                      ? getOptionPrimaryImage(product.sizes?.find((s) => s.name === size))
                      : undefined);
                  const variantImg =
                    type_image ||
                    (type_id
                      ? getOptionPrimaryImage(product.variants?.find((v) => v.type_id === type_id))
                      : undefined);
                  const colorImg = color
                    ? product.colors?.find((c) => c.name === color)?.image
                    : undefined;
                  const itemImage = sizeImg || variantImg || colorImg || product.images?.[0];
                  return (
                    <div
                      key={`${product.id}-${color || ''}-${type_id || ''}-${size || ''}`}
                      className="flex items-center gap-3 rounded-2xl bg-white p-2.5 shadow-xs border border-[#8ED8F8]/30"
                    >
                      <div
                        className={`h-16 w-16 shrink-0 overflow-hidden rounded-xl ${
                          product.section === 'puzzle' ? 'bg-[#EBF7FD] p-1' : 'bg-[#7A7A7A]'
                        }`}
                      >
                        <div
                          className="h-full w-full overflow-hidden bg-[#7A7A7A]"
                          style={
                            product.section === 'puzzle'
                              ? {
                                  clipPath:
                                    'polygon(50% 2%, 93.3% 26%, 93.3% 74%, 50% 98%, 6.7% 74%, 6.7% 26%)',
                                }
                              : undefined
                          }
                        >
                          {itemImage ? (
                            <img
                              src={itemImage}
                              alt={product.name}
                              className="h-full w-full object-cover"
                            />
                          ) : null}
                        </div>
                      </div>

                      <div className="min-w-0 flex-1">
                        <p
                          dir="ltr"
                          className="font-latin text-xs uppercase truncate text-right"
                          style={{ color: 'var(--color-product-title)' }}
                        >
                          {product.name}
                        </p>
                        {(type_name || size) && (
                          <p dir="ltr" className="mt-0.5 font-latin text-[10.5px] uppercase text-slate-500 text-right truncate">
                            {[type_name, size].filter(Boolean).join(' · ')}
                          </p>
                        )}
                        {color && (
                          <div className="mt-0.5 flex items-center gap-1.5">
                            <span
                              className="inline-block h-3 w-3 rounded-full border border-slate-300 shrink-0"
                              style={{ backgroundColor: color_hex || '#CCCCCC' }}
                            />
                            <span className="font-arabic text-[11px] text-slate-600">
                              {color_ar || color}
                            </span>
                          </div>
                        )}
                        <p dir="ltr" className="font-latin text-base font-extrabold text-black mt-0.5 text-right tabular-nums">
                          {unitPrice * qty} {currency}
                        </p>

                        <div className="mt-2 flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => updateQty(product.id, qty - 1, color, type_id, size)}
                            aria-label="إنقاص الكمية"
                            className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-slate-700 hover:bg-slate-200 cursor-pointer"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="font-latin text-sm min-w-[20px] text-center tabular-nums">
                            {qty}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateQty(product.id, qty + 1, color, type_id, size)}
                            aria-label="زيادة الكمية"
                            className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-slate-700 hover:bg-slate-200 cursor-pointer"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => removeItem(product.id, color, type_id, size)}
                        aria-label="حذف المنتج"
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-red-500 hover:bg-red-50 cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  );
                })
              )}
            </div>

            {/* Footer */}
            {items.length > 0 && (
              <div className="border-t border-slate-100 bg-white p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-arabic text-base text-slate-600">المجموع الفرعي:</span>
                  <span dir="ltr" className="font-latin text-xl font-extrabold text-black tabular-nums">
                    {liveSubtotal} {currency}
                  </span>
                </div>
                <p className="font-arabic text-xs text-slate-500 text-center">
                  الدفع عند الاستلام — التوصيل عبر ZR EXPRESS
                </p>
                <button
                  type="button"
                  onClick={handleCheckout}
                  className="w-full min-h-[48px] rounded-2xl py-3 font-arabic text-lg text-white shadow-md transition-transform active:scale-[0.98] cursor-pointer btn-order-glow"
                  style={{ backgroundColor: 'var(--color-red-accent)' }}
                >
                  اطلب الآن
                </button>
              </div>
            )}
          </m.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
