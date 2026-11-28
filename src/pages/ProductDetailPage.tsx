import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { X, ZoomIn } from 'lucide-react';
import PageShell from '../components/PageShell';
import ProductCard, { computeDiscountPercent } from '../components/ProductCard';
import BottomSectionCards from '../components/BottomSectionCards';
import BottomFooterBar from '../components/BottomFooterBar';
import LoadMorePill from '../components/LoadMorePill';
import { useStore } from '../context/StoreContext';
import { useCart } from '../context/CartContext';
import { trackProductEvent } from '../services/products';
import { SafeRichText } from '../utils/safeRichText';
import { useProductSeo } from '../lib/seo';
import type { ProductColor } from '../types/store';

export default function ProductDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { products, settings, openSingleProductOrder, cartIconRef } = useStore();
  const { addToCart } = useCart();
  const prefersReducedMotion = useReducedMotion();

  const product = useMemo(
    () => products.find((p) => p.id === id) || products[0],
    [products, id]
  );

  const [activeImgIdx, setActiveImgIdx] = useState(0);
  const [colorImageOverride, setColorImageOverride] = useState<string | null>(null);
  const [selectedColor, setSelectedColor] = useState<ProductColor | null>(null);
  const [zoomOpen, setZoomOpen] = useState(false);
  const [relatedLimit, setRelatedLimit] = useState(10);
  const [touchStartX, setTouchStartX] = useState<number | null>(null);

  const productColors = useMemo(
    () => (Array.isArray(product?.colors) ? product.colors.filter((c) => c && c.hex) : []),
    [product]
  );

  useEffect(() => {
    setActiveImgIdx(0);
    setColorImageOverride(null);
    if (productColors.length > 0) {
      const firstAvailable = productColors.find((c) => c.in_stock) || null;
      setSelectedColor(firstAvailable);
      if (firstAvailable?.image) {
        setColorImageOverride(firstAvailable.image);
      }
    } else {
      setSelectedColor(null);
    }
    if (product?.id) {
      trackProductEvent(product.id, 'view');
    }
  }, [product?.id, productColors]);

  const images = useMemo(() => {
    const arr = product?.images?.filter(Boolean) || [];
    return arr;
  }, [product]);

  // Always show 3 thumbnail boxes on the layout to match 2EME_PAGE cleanly
  const thumbSlots = useMemo(() => {
    if (images.length >= 3) return images.slice(0, 3);
    return [images[0] || '', images[1] || '', images[2] || ''];
  }, [images]);

  const relatedProducts = useMemo(() => {
    if (!product) return [];
    const sameCat = products.filter(
      (p) => p.id !== product.id && (p.category_id === product.category_id || p.section === product.section)
    );
    const others = products.filter(
      (p) => p.id !== product.id && !sameCat.some((s) => s.id === p.id)
    );
    return [...sameCat, ...others];
  }, [products, product]);

  useProductSeo({
    product,
    storeName: settings.store_name,
    currencyLabel: settings.currency_label,
    fallbackImage: settings.logo_url,
  });

  if (!product) {
    return (
      <PageShell mirrorBg>
        <div className="rounded-[24px] bg-white p-10 text-center">
          <p className="font-arabic text-lg text-slate-700">المنتج غير موجود</p>
          <button
            type="button"
            onClick={() => navigate('/')}
            className="mt-4 rounded-full bg-[#00AEEF] px-6 py-2 font-arabic text-white cursor-pointer"
          >
            العودة للمتجر
          </button>
        </div>
      </PageShell>
    );
  }

  const discount = computeDiscountPercent(product.price, product.old_price);
  const currency = settings.currency_label || 'DA';
  const activeImage = colorImageOverride || images[activeImgIdx] || images[0] || '';
  const hasColors = productColors.length > 0;
  const canOrder = product.in_stock && (!hasColors || Boolean(selectedColor?.in_stock));

  const handleTouchStart = (e: React.TouchEvent) => {
    setTouchStartX(e.touches[0].clientX);
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX === null || images.length <= 1) return;
    const diff = e.changedTouches[0].clientX - touchStartX;
    if (Math.abs(diff) > 40) {
      setColorImageOverride(null);
      if (diff < 0) {
        setActiveImgIdx((i) => (i + 1) % images.length);
      } else {
        setActiveImgIdx((i) => (i - 1 + images.length) % images.length);
      }
    }
    setTouchStartX(null);
  };

  return (
    <PageShell mirrorBg>
      {/* Desktop 2-column layout (>=1024px), stacked single-column on mobile exactly matching 2EME_PAGE */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-6 items-start">
        {/* Big White Rounded Product Card */}
        <div className="lg:col-span-7 rounded-[24px] bg-white p-3 sm:p-4 shadow-[0_4px_18px_rgba(0,110,160,0.12)]">
          {/* Large Main Image (swipeable + tap to zoom) */}
          <div
            onClick={() => activeImage && setZoomOpen(true)}
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
            className="relative aspect-square w-full overflow-hidden rounded-[16px] bg-black cursor-zoom-in group"
          >
            {activeImage ? (
              <img
                src={activeImage}
                alt={product.name}
                className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
              />
            ) : (
              <div className="h-full w-full bg-black" aria-hidden="true" />
            )}

            {activeImage && (
              <span className="absolute bottom-3 left-3 flex h-9 w-9 items-center justify-center rounded-full bg-black/50 text-white backdrop-blur-xs">
                <ZoomIn className="h-4 w-4" />
              </span>
            )}
          </div>

          {/* 3 Small Thumbnails Row */}
          <div className="mt-2.5 grid grid-cols-3 gap-2 max-w-[270px] sm:max-w-[320px]">
            {thumbSlots.map((thumb, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => {
                  setColorImageOverride(null);
                  setActiveImgIdx(idx);
                }}
                aria-label={`View image ${idx + 1}`}
                className={`aspect-square overflow-hidden rounded-[8px] bg-black border-2 transition-all cursor-pointer ${
                  !colorImageOverride && activeImgIdx === idx
                    ? 'border-[#00AEEF] ring-2 ring-[#00AEEF]/30'
                    : 'border-transparent opacity-85 hover:opacity-100'
                }`}
              >
                {thumb ? (
                  <img
                    src={thumb}
                    alt={`${product.name} ${idx + 1}`}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="h-full w-full bg-black" aria-hidden="true" />
                )}
              </button>
            ))}
          </div>

          {/* Product Name + Price + Old Price + Red 10% OFF Badge */}
          <div className="mt-3 px-0.5">
            <h1
              className="font-latin text-lg sm:text-2xl uppercase leading-tight"
              style={{ color: 'var(--color-product-title)' }}
            >
              {product.name}
            </h1>

            <div className="mt-1 flex items-center justify-between gap-2">
              <div>
                <p className="font-latin text-2xl sm:text-3xl text-black leading-none tabular-nums">
                  {product.price} {currency}
                </p>
                {product.old_price && product.old_price > product.price && (
                  <p className="font-latin text-xs sm:text-sm text-slate-500 line-through mt-0.5 tabular-nums">
                    {product.old_price} {currency}
                  </p>
                )}
              </div>

              {discount > 0 && (
                <motion.span
                  animate={prefersReducedMotion ? undefined : { scale: [1, 1.05, 1] }}
                  transition={
                    prefersReducedMotion
                      ? undefined
                      : { duration: 2.2, repeat: Infinity, ease: 'easeInOut' }
                  }
                  className="rounded-lg px-3 py-1 font-latin text-xs sm:text-sm text-white shadow-sm"
                  style={{ backgroundColor: 'var(--color-red-accent)' }}
                >
                  {discount}% OFF
                </motion.span>
              )}
            </div>
          </div>
        </div>

        {/* Right Column on Desktop / Directly Below Card on Mobile: Color Swatches (only if product has colors) + CTA Buttons + Description */}
        <div className="lg:col-span-5 flex flex-col gap-3">
          {hasColors && (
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
                      onClick={() => {
                        setSelectedColor(col);
                        setColorImageOverride(col.image || null);
                      }}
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

          {/* Big RED full-width button: اطلب من هنا */}
          <button
            type="button"
            disabled={!canOrder}
            onClick={() => openSingleProductOrder(product, 1, selectedColor || undefined)}
            className="w-full min-h-[54px] rounded-[16px] py-3 font-arabic text-2xl text-white shadow-md hover:brightness-105 active:scale-[0.98] disabled:opacity-50 transition-all cursor-pointer btn-order-glow"
            style={{ backgroundColor: 'var(--color-red-accent)' }}
          >
            {canOrder
              ? settings.interface_texts?.order_now_btn || 'اطلب من هنا'
              : 'نفذت الكمية'}
          </button>

          {/* Two side-by-side buttons: GRAY "اضف الى السلة" (left) & GREEN "للطلبات الخاصة" (right) */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={!canOrder}
              onClick={(e) =>
                addToCart(
                  product,
                  1,
                  e.currentTarget,
                  cartIconRef.current,
                  selectedColor || undefined
                )
              }
              className="min-h-[46px] rounded-[14px] px-3 py-2.5 font-arabic text-sm sm:text-base text-white shadow-sm hover:brightness-95 active:scale-95 disabled:opacity-50 transition-all cursor-pointer"
              style={{ backgroundColor: 'var(--color-gray-btn)' }}
            >
              {settings.interface_texts?.add_to_cart_btn || 'اضف الى السلة'}
            </button>

            <Link
              to={settings.green_button?.link || '/custom-order'}
              className="min-h-[46px] flex items-center justify-center rounded-[14px] px-3 py-2.5 font-arabic text-sm sm:text-base text-white shadow-sm hover:brightness-105 active:scale-95 transition-all"
              style={{ backgroundColor: 'var(--color-green-soft)' }}
            >
              {settings.green_button?.text || 'للطلبات الخاصة'}
            </Link>
          </div>

          {/* Big White Rounded Box = Product Description / Details */}
          <div
            dir="rtl"
            className="rounded-[24px] bg-white p-5 shadow-[0_4px_16px_rgba(0,110,160,0.08)] min-h-[190px]"
          >
            <h2 className="font-arabic text-base text-[#1B5870] mb-2">
              تفاصيل المنتج
            </h2>
            <SafeRichText
              html={
                product.description ||
                'جودة طباعة عالية ومقاومة للغسل والحرارة. شحن سريع عبر ZR EXPRESS لجميع ولايات الجزائر مع الدفع عند الاستلام.'
              }
              className="font-arabic text-sm sm:text-base text-slate-700 leading-relaxed"
            />
          </div>
        </div>
      </div>

      {/* MAY YOU LIKE */}
      <section aria-label="May you like" className="mt-6">
        <h2
          className="font-latin text-2xl sm:text-3xl uppercase tracking-tight mb-2"
          style={{ color: 'var(--color-red-accent)' }}
        >
          {settings.interface_texts?.may_you_like_title || 'MAY YOU LIKE'}
        </h2>

        <div className="grid grid-cols-2 lg:grid-cols-5 gap-2.5 sm:gap-3.5">
          {relatedProducts.slice(0, relatedLimit).map((item, idx) => (
            <ProductCard key={item.id} product={item} index={idx} />
          ))}
        </div>

        <LoadMorePill
          visible={relatedLimit < relatedProducts.length}
          onClick={() => setRelatedLimit((n) => n + 10)}
        />
      </section>

      <BottomFooterBar />
      <BottomSectionCards />

      {/* Fullscreen Image Zoom Lightbox */}
      <AnimatePresence>
        {zoomOpen && activeImage && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setZoomOpen(false)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4"
          >
            <button
              type="button"
              onClick={() => setZoomOpen(false)}
              aria-label="Close zoom"
              className="absolute top-4 right-4 flex h-11 w-11 items-center justify-center rounded-full bg-white/15 text-white cursor-pointer"
            >
              <X className="h-6 w-6" />
            </button>
            <img
              src={activeImage}
              alt={product.name}
              className="max-h-[88vh] max-w-full rounded-2xl object-contain"
            />
          </motion.div>
        )}
      </AnimatePresence>
    </PageShell>
  );
}
