import { AnimatePresence, motion } from 'motion/react';
import { X, Plus, Minus, Trash2, ShoppingBag } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { useStore } from '../context/StoreContext';

export default function CartDrawer() {
  const { items, subtotal, isCartOpen, setIsCartOpen, updateQty, removeItem } = useCart();
  const { settings, openCartOrder } = useStore();
  const currency = settings.currency_label || 'DA';

  const handleCheckout = () => {
    if (items.length === 0) return;
    setIsCartOpen(false);
    openCartOrder(
      items.map((item) => ({
        product_id: item.product.id,
        qty: item.qty,
        color: item.color,
        color_ar: item.color_ar,
        color_hex: item.color_hex,
        name: item.product.name,
        price: item.product.price,
        image: item.product.images?.[0],
      }))
    );
  };

  return (
    <AnimatePresence>
      {isCartOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setIsCartOpen(false)}
            className="fixed inset-0 bg-black/45 backdrop-blur-xs"
          />

          {/* Drawer */}
          <motion.aside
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
              {items.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center text-center py-12">
                  <ShoppingBag className="h-14 w-14 text-[#00AEEF]/40 mb-3" />
                  <p className="font-arabic text-lg text-slate-600">سلة المشتريات فارغة حالياً</p>
                  <p className="font-arabic text-sm text-slate-400 mt-1">
                    أضف منتجاتك المفضلة للطلب السريع
                  </p>
                </div>
              ) : (
                items.map(({ product, qty, color, color_ar, color_hex }) => (
                  <div
                    key={`${product.id}-${color || ''}`}
                    className="flex items-center gap-3 rounded-2xl bg-white p-2.5 shadow-xs border border-[#8ED8F8]/30"
                  >
                    <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-[#7A7A7A]">
                      {product.images?.[0] ? (
                        <img
                          src={product.images[0]}
                          alt={product.name}
                          className="h-full w-full object-cover"
                        />
                      ) : null}
                    </div>

                    <div className="min-w-0 flex-1">
                      <p
                        dir="ltr"
                        className="font-latin text-xs uppercase truncate text-right"
                        style={{ color: 'var(--color-product-title)' }}
                      >
                        {product.name}
                      </p>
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
                      <p dir="ltr" className="font-latin text-sm text-black mt-0.5 text-right tabular-nums">
                        {product.price} {currency}
                      </p>

                      <div className="mt-2 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => updateQty(product.id, qty - 1, color)}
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
                          onClick={() => updateQty(product.id, qty + 1, color)}
                          aria-label="زيادة الكمية"
                          className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-slate-700 hover:bg-slate-200 cursor-pointer"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => removeItem(product.id, color)}
                      aria-label="حذف المنتج"
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-red-500 hover:bg-red-50 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))
              )}
            </div>

            {/* Footer */}
            {items.length > 0 && (
              <div className="border-t border-slate-100 bg-white p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-arabic text-base text-slate-600">المجموع الفرعي:</span>
                  <span dir="ltr" className="font-latin text-lg text-black tabular-nums">
                    {subtotal} {currency}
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
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
