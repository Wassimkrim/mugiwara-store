import { Suspense, lazy } from 'react';
import { AnimatePresence, m } from 'motion/react';
import { X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { useCart } from '../context/CartContext';
import { useDelayedFlag } from '../lib/useDelayedFlag';

const OrderFormSection = lazy(() => import('./OrderFormSection'));

function OrderModalFallback() {
  const showSpinner = useDelayedFlag(true, 150);
  if (!showSpinner) return <div className="min-h-[260px]" />;
  return (
    <div className="min-h-[260px] flex items-center justify-center">
      <div className="h-7 w-7 rounded-full border-[3px] border-[#00AEEF]/30 border-t-[#00AEEF] animate-spin" />
    </div>
  );
}

export default function OrderModal() {
  const { orderModal, closeOrderModal } = useStore();
  const { clearCart } = useCart();

  return (
    <AnimatePresence>
      {orderModal.open && (
        <div className="fixed inset-0 z-50 flex items-end lg:items-center justify-center p-0 lg:p-4">
          {/* Backdrop */}
          <m.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={closeOrderModal}
            className="fixed inset-0 bg-black/50 backdrop-blur-xs"
          />

          {/* Modal / Bottom Sheet */}
          <m.div
            initial={{ y: '100%', opacity: 0.6 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: '100%', opacity: 0 }}
            transition={{ type: 'spring', damping: 28, stiffness: 300 }}
            className="relative z-10 w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-t-[28px] lg:rounded-[28px] bg-white shadow-2xl"
          >
            {/* Header */}
            <div
              dir="rtl"
              className="sticky top-0 z-10 flex items-center justify-between px-5 py-3.5 text-white"
              style={{ backgroundColor: 'var(--color-blue-primary)' }}
            >
              <h2 className="font-arabic text-lg">إتمام الطلب — الدفع عند الاستلام</h2>
              <button
                type="button"
                onClick={closeOrderModal}
                aria-label="إغلاق"
                className="flex h-9 w-9 items-center justify-center rounded-full bg-white/20 hover:bg-white/30 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-4 sm:p-5">
              <Suspense fallback={<OrderModalFallback />}>
                <OrderFormSection
                  items={orderModal.items}
                  allowQtyEdit={Boolean(orderModal.singleProduct)}
                  customDesignUrls={orderModal.customDesignUrls}
                  onSuccessClearCart={!orderModal.isDirectOrder ? clearCart : undefined}
                  onClose={closeOrderModal}
                />
              </Suspense>
            </div>
          </m.div>
        </div>
      )}
    </AnimatePresence>
  );
}
