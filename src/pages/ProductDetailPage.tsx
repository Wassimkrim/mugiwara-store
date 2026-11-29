import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { X, ZoomIn } from 'lucide-react';
import PageShell from '../components/PageShell';
import ProductCard, { computeDiscountPercent } from '../components/ProductCard';
import ProductVariantSelectors from '../components/ProductVariantSelectors';
import BottomSectionCards from '../components/BottomSectionCards';
import BottomFooterBar from '../components/BottomFooterBar';
import LoadMorePill from '../components/LoadMorePill';
import { useStore } from '../context/StoreContext';
import { useCart } from '../context/CartContext';
import { trackProductEvent } from '../services/products';
import { SafeRichText } from '../utils/safeRichText';
import { useProductSeo } from '../lib/seo';
import {
  getAvailableProductSizes,
  getProductSizeOptions,
  getProductTypeOptions,
} from '../lib/variants';
import type { ProductColor } from '../types/store';

export default function ProductDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { products, productTypes, settings, openSingleProductOrder, cartIconRef } = useStore();
  const { addToCart } = useCart();
  const prefersReducedMotion = useReducedMotion();

  const product = useMemo(
    () => products.find((p) => p.id === id) || products[0],
    [products, id]
  );

  const [activeImgIdx, setActiveImgIdx] = useState(0);
  const [mainImageOverride, setMainImageOverride] = useState<string | null>(null);
  const [loadedImages, setLoadedImages] = useState<Record<string, boolean>>({});
  const [selectedColor, setSelectedColor] = useState<ProductColor | null>(null);
  const [selectedTypeId, setSelectedTypeId] = useState<string | null>(null);
  const [selectedSizeName, setSelectedSizeName] = useState<string | null>(null);
  const [zoomOpen, setZoomOpen] = useState(false);
  const [relatedLimit, setRelatedLimit] = useState(10);
  const [touchStartX, setTouchStartX] = useState<number | null>(null);

  const productColors = useMemo(
    () => (Array.isArray(product?.colors) ? product.colors.filter((c) => c && c.hex) : []),
    [product]
  );

  const typeOptions = useMemo(
    () => getProductTypeOptions(product, productTypes),
    [product, productTypes]
  );

  const availableTypeOptions = useMemo(
    () => typeOptions.filter((o) => o.available),
    [typeOptions]
  );

  const sizeOptions = useMemo(() => getProductSizeOptions(product), [product]);
  const availableSizeOptions = useMemo(() => getAvailableProductSizes(product), [product]);

  const images = useMemo(() => product?.images?.filter(Boolean) || [], [product]);

  // Always show 3 thumbnail boxes on the layout to match 2EME_PAGE cleanly
  const thumbSlots = useMemo(() => {
    if (images.length >= 3) return images.slice(0, 3);
    return [images[0] || '', images[1] || '', images[2] || ''];
  }, [images]);

  const lastInitProductIdRef = React.useRef<string | null>(null);

  useEffect(() => {
    const pid = product?.id || null;
    if (!pid) return;
    if (lastInitProductIdRef.current === pid) return;
    lastInitProductIdRef.current = pid;

    setActiveImgIdx(0);
    const firstAvailableColor = productColors.find((c) => c.in_stock) || null;
    setSelectedColor(firstAvailableColor);

    const isVariantSection = product?.section === 'mugs' || product?.section === 'poster';
    const firstAvailableType =
      isVariantSection && availableTypeOptions.length > 0 ? availableTypeOptions[0] : null;
    setSelectedTypeId(firstAvailableType ? firstAvailableType.productType.id : null);

    const firstAvailableSize =
      product?.section === 'poster' && availableSizeOptions.length > 0
        ? availableSizeOptions[0]
        : null;
    setSelectedSizeName(firstAvailableSize ? firstAvailableSize.name : null);

    if (firstAvailableSize?.image) {
      setMainImageOverride(firstAvailableSize.image);
    } else if (firstAvailableType?.variant?.image) {
      setMainImageOverride(firstAvailableType.variant.image);
    } else if (firstAvailableColor?.image) {
      setMainImageOverride(firstAvailableColor.image);
    } else {
      setMainImageOverride(null);
    }

    trackProductEvent(pid, 'view');
  }, [product?.id, product?.section, productColors, availableTypeOptions, availableSizeOptions]);

  // If productTypes load after product on initial mount, select first available type cleanly
  useEffect(() => {
    if (product?.section !== 'mugs' && product?.section !== 'poster') return;
    if (availableTypeOptions.length === 0) return;
    if (selectedTypeId && availableTypeOptions.some((o) => o.productType.id === selectedTypeId)) {
      return;
    }
    const firstType = availableTypeOptions[0];
    setSelectedTypeId(firstType.productType.id);
    if (firstType.variant?.image && !mainImageOverride) {
      setMainImageOverride(firstType.variant.image);
    }
  }, [product?.id, product?.section, availableTypeOptions, selectedTypeId, mainImageOverride]);

  useEffect(() => {
    const urls = new Set<string>();
    for (const u of images) {
      if (u) urls.add(u);
    }
    for (const opt of typeOptions) {
      if (opt.variant?.image) urls.add(opt.variant.image);
    }
    for (const sz of sizeOptions) {
      if (sz.image) urls.add(sz.image);
    }
    for (const col of productColors) {
      if (col.image) urls.add(col.image);
    }

    urls.forEach((url) => {
      const markReady = () => {
        setLoadedImages((prev) => (prev[url] ? prev : { ...prev, [url]: true }));
      };
      const img = new window.Image();
      img.onload = markReady;
      img.onerror = markReady;
      img.src = url;
      if (img.complete) markReady();
    });
  }, [product?.id, images, typeOptions, sizeOptions, productColors]);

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

  const isMug = product.section === 'mugs';
  const isPoster = product.section === 'poster';
  const showTypesRow = (isMug || isPoster) && availableTypeOptions.length > 0;
  const selectedTypeOption = showTypesRow
    ? availableTypeOptions.find((o) => o.productType.id === selectedTypeId) || availableTypeOptions[0]
    : null;

  const showSizesRow = isPoster && sizeOptions.length > 0;
  const selectedSizeOption = showSizesRow
    ? availableSizeOptions.find((s) => s.name === selectedSizeName) || availableSizeOptions[0] || null
    : null;

  const typeExtra = selectedTypeOption ? selectedTypeOption.extra : 0;
  const sizeExtra = selectedSizeOption ? selectedSizeOption.extra : 0;
  const totalExtra = typeExtra + sizeExtra;
  const displayedPrice = product.price + totalExtra;
  const displayedOldPrice =
    product.old_price && product.old_price > product.price ? product.old_price + totalExtra : null;
  const discount = computeDiscountPercent(product.price, product.old_price);
  const currency = settings.currency_label || 'DA';
  const activeImage = mainImageOverride || images[activeImgIdx] || images[0] || '';
  const hasColors = productColors.length > 0;
  const showColors = isMug && hasColors;
  const hasAvailableSizeIfNeeded = !showSizesRow || Boolean(selectedSizeOption);
  const canOrder =
    product.in_stock &&
    hasAvailableSizeIfNeeded &&
    (!showColors || Boolean(selectedColor?.in_stock));

  const selectedTypePayload = selectedTypeOption
    ? {
        type_id: selectedTypeOption.productType.id,
        name: selectedTypeOption.productType.name,
        extra: selectedTypeOption.extra,
        image: selectedTypeOption.variant?.image || undefined,
      }
    : undefined;

  const selectedSizePayload = selectedSizeOption
    ? {
        name: selectedSizeOption.name,
        extra: selectedSizeOption.extra,
        image: selectedSizeOption.image || undefined,
      }
    : undefined;

  const handleTouchStart = (e: React.TouchEvent) => {
    setTouchStartX(e.touches[0].clientX);
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX === null || images.length <= 1) return;
    const diff = e.changedTouches[0].clientX - touchStartX;
    if (Math.abs(diff) > 40) {
      setMainImageOverride(null);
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
          {/* Large Main Image (swipeable + tap to zoom + 200ms crossfade + gray placeholder) */}
          <div
            onClick={() => activeImage && setZoomOpen(true)}
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
            className="relative aspect-square w-full overflow-hidden rounded-[16px] bg-[#7A7A7A] cursor-zoom-in group"
          >
            <AnimatePresence mode="sync" initial={false}>
              {activeImage ? (
                <motion.img
                  key={activeImage}
                  src={activeImage}
                  alt={product.name}
                  onLoad={() =>
                    setLoadedImages((prev) =>
                      prev[activeImage] ? prev : { ...prev, [activeImage]: true }
                    )
                  }
                  onError={() =>
                    setLoadedImages((prev) =>
                      prev[activeImage] ? prev : { ...prev, [activeImage]: true }
                    )
                  }
                  initial={prefersReducedMotion ? false : { opacity: 0 }}
                  animate={{ opacity: loadedImages[activeImage] ? 1 : 0 }}
                  exit={prefersReducedMotion ? undefined : { opacity: 0 }}
                  transition={
                    prefersReducedMotion
                      ? { duration: 0 }
                      : { duration: 0.2, ease: 'easeInOut' }
                  }
                  className="absolute inset-0 h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
              ) : (
                <div className="h-full w-full bg-[#7A7A7A]" aria-hidden="true" />
              )}
            </AnimatePresence>

            {activeImage && (
              <span className="absolute bottom-3 left-3 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-black/50 text-white backdrop-blur-xs">
                <ZoomIn className="h-4 w-4" />
              </span>
            )}
          </div>

          {/* 3 Small Thumbnails Row */}
          <div className="mt-2.5 grid grid-cols-3 gap-2 max-w-[270px] sm:max-w-[320px]">
            {thumbSlots.map((thumb, idx) => {
              const isThumbSelected = mainImageOverride
                ? Boolean(thumb && thumb === mainImageOverride)
                : activeImgIdx === idx;
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    setMainImageOverride(null);
                    setActiveImgIdx(idx);
                  }}
                  aria-label={`View image ${idx + 1}`}
                  className={`aspect-square overflow-hidden rounded-[8px] bg-black border-2 transition-all cursor-pointer ${
                    isThumbSelected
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
              );
            })}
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
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={displayedPrice}
                  initial={prefersReducedMotion ? false : { opacity: 0.45, y: -4, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={prefersReducedMotion ? undefined : { opacity: 0.45, y: 4, scale: 0.98 }}
                  transition={{ duration: 0.16, ease: 'easeOut' }}
                >
                  <p className="font-latin text-2xl sm:text-3xl text-black leading-none tabular-nums">
                    {displayedPrice} {currency}
                  </p>
                  {displayedOldPrice && (
                    <p className="font-latin text-xs sm:text-sm text-slate-500 line-through mt-0.5 tabular-nums">
                      {displayedOldPrice} {currency}
                    </p>
                  )}
                </motion.div>
              </AnimatePresence>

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

        {/* Right Column on Desktop / Directly Below Card on Mobile: Types + Sizes + Color Swatches + CTA Buttons + Description */}
        <div className="lg:col-span-5 flex flex-col gap-3">
          <ProductVariantSelectors
            showTypesRow={showTypesRow}
            typeOptions={typeOptions}
            availableTypeCount={availableTypeOptions.length}
            selectedTypeId={selectedTypeOption?.productType.id || null}
            onSelectType={(opt) => {
              setSelectedTypeId(opt.productType.id);
              if (opt.variant?.image) {
                setMainImageOverride(opt.variant.image);
              }
            }}
            showSizesRow={showSizesRow}
            sizeOptions={sizeOptions}
            availableSizeCount={availableSizeOptions.length}
            selectedSizeName={selectedSizeOption?.name || null}
            onSelectSize={(sz) => {
              setSelectedSizeName(sz.name);
              if (sz.image) {
                setMainImageOverride(sz.image);
              }
            }}
            showColors={showColors}
            productColors={productColors}
            selectedColor={selectedColor}
            onSelectColor={(col) => {
              setSelectedColor(col);
              if (col.image) {
                setMainImageOverride(col.image);
              }
            }}
          />

          {/* Big RED full-width button: اطلب من هنا */}
          <button
            type="button"
            disabled={!canOrder}
            onClick={() =>
              openSingleProductOrder(
                product,
                1,
                showColors ? selectedColor || undefined : undefined,
                selectedTypePayload,
                selectedSizePayload,
                activeImage || undefined
              )
            }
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
                  showColors ? selectedColor || undefined : undefined,
                  selectedTypePayload,
                  selectedSizePayload,
                  activeImage || undefined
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
