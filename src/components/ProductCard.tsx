import React, { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { m } from 'motion/react';
import type { Product, ProductSizeOption, ProductType } from '../types/store';
import { useCart } from '../context/CartContext';
import { useStore } from '../context/StoreContext';
import { optimizeStorageUrl } from '../lib/media';
import { useAppReducedMotion } from '../lib/motion';
import { prefetchProduct } from '../lib/prefetch';
import {
  getAvailableProductSizes,
  getAvailableProductVariants,
  getDefaultProductSize,
  getOptionPrimaryImage,
  getProductVariants,
  type ResolvedVariantOption,
} from '../lib/variants';
import { getCachedSectionProductTypes } from '../services/products';
import HexImage from './puzzle/HexImage';
import QuickVariantModal from './QuickVariantModal';

interface ProductCardProps {
  product: Product;
  productTypes?: ProductType[];
  selectedTypeId?: string | null;
  index?: number;
  prioritize?: boolean;
}

export function computeDiscountPercent(price: number, oldPrice: number | null): number {
  if (!oldPrice || oldPrice <= price) return 0;
  return Math.round(((oldPrice - price) / oldPrice) * 100);
}

export default function ProductCard({
  product,
  productTypes,
  selectedTypeId = null,
  index = 0,
  prioritize = true,
}: ProductCardProps) {
  const { addToCart } = useCart();
  const { settings, cartIconRef } = useStore();
  const prefersReducedMotion = useAppReducedMotion();
  const imgBoxRef = useRef<HTMLDivElement | null>(null);
  const [plusRotated, setPlusRotated] = useState(false);
  const [quickPickOpen, setQuickPickOpen] = useState(false);

  const resolvedTypes = productTypes ?? getCachedSectionProductTypes(product.section);
  const availableVariants = getAvailableProductVariants(product, resolvedTypes);
  const selectedVariant = selectedTypeId
    ? getProductVariants(product).find((v) => v.type_id === selectedTypeId) || null
    : null;
  const selectedVariantImg = selectedVariant ? getOptionPrimaryImage(selectedVariant) : undefined;
  const rawMainImage = selectedVariantImg || product.images?.[0] || '';
  const sizeLookupVariant =
    selectedVariant ||
    ((!Array.isArray(product.sizes) || product.sizes.length === 0) && availableVariants.length > 0
      ? availableVariants[0].variant
      : null);
  const availableSizes = getAvailableProductSizes(product, sizeLookupVariant);
  const defaultSize = getDefaultProductSize(availableSizes);
  const typeExtra = selectedVariant ? Math.max(0, Number(selectedVariant.extra) || 0) : 0;
  const sizeExtra = defaultSize ? Math.max(0, Number(defaultSize.extra) || 0) : 0;
  const displayedPrice = product.price + typeExtra + sizeExtra;
  const discount = computeDiscountPercent(product.price, product.old_price);
  const currency = settings.currency_label || 'DA';
  const mainImage = optimizeStorageUrl(rawMainImage, { width: 500, quality: 78 });
  const productHref = selectedTypeId
    ? `/product/${product.id}?type=${encodeURIComponent(selectedTypeId)}`
    : `/product/${product.id}`;

  const commitAddToCart = (
    chosenVariant: ResolvedVariantOption | null,
    chosenSize: ProductSizeOption | null
  ) => {
    const chosenVariantImg = chosenVariant ? getOptionPrimaryImage(chosenVariant.variant) : undefined;
    const chosenSizeImg = chosenSize ? getOptionPrimaryImage(chosenSize) : undefined;
    setPlusRotated(true);
    addToCart(
      product,
      1,
      imgBoxRef.current,
      cartIconRef.current,
      undefined,
      chosenVariant
        ? {
            type_id: chosenVariant.productType.id,
            name: chosenVariant.productType.name,
            extra: chosenVariant.extra,
            image: chosenVariantImg,
          }
        : undefined,
      chosenSize
        ? {
            name: chosenSize.name,
            extra: chosenSize.extra,
            image: chosenSizeImg,
          }
        : undefined,
      chosenSizeImg || chosenVariantImg || rawMainImage || undefined
    );
    window.setTimeout(() => setPlusRotated(false), 350);
  };

  const handleAdd = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!product.in_stock) return;

    const hasTypes = availableVariants.length > 0;
    const baseSizes = getAvailableProductSizes(product, null);
    const anyVariantHasSizes = availableVariants.some(
      (opt) => getAvailableProductSizes(product, opt.variant).length > 0
    );
    const hasSizes = baseSizes.length > 0 || anyVariantHasSizes;

    if (hasTypes || hasSizes) {
      setQuickPickOpen(true);
      return;
    }

    commitAddToCart(null, null);
  };

  const isPoster = product.section === 'poster';
  const isPuzzle = product.section === 'puzzle';
  const shouldStagger = !prefersReducedMotion && index < 8;

  const cardHoverClass = isPoster
    ? 'rounded-[16px] bg-white p-[5px] sm:p-2 border border-white shadow-[0_2px_10px_rgba(27,88,112,0.08)] hover:shadow-[0_12px_28px_rgba(27,88,112,0.26)] hover:border-[#1B5870]/40 transition-all'
    : isPuzzle
    ? 'rounded-[16px] bg-white p-[5px] sm:p-2 border border-white overflow-visible shadow-[0_2px_10px_rgba(45,190,60,0.08)] hover:shadow-[0_12px_26px_rgba(45,190,60,0.25)] hover:border-[#2DBE3C]/45 transition-all'
    : 'rounded-[16px] bg-white p-[5px] sm:p-2 border border-white shadow-[0_2px_10px_rgba(0,110,160,0.08)] hover:shadow-[0_12px_26px_rgba(0,174,239,0.26)] hover:border-[#00AEEF]/45 transition-all';

  const imageHoverClass = isPoster
    ? 'h-full w-full object-cover transition-all duration-300 group-hover:scale-105 group-hover:brightness-105'
    : isPuzzle
    ? 'h-full w-full object-cover transition-transform duration-300 group-hover:scale-106 group-hover:rotate-1'
    : 'h-full w-full object-cover transition-transform duration-300 group-hover:scale-108';

  return (
    <m.div
      initial={shouldStagger ? { opacity: 0, y: 10 } : false}
      animate={shouldStagger ? { opacity: 1, y: 0 } : undefined}
      transition={
        shouldStagger
          ? { duration: 0.24, delay: index * 0.022, ease: [0.22, 1, 0.36, 1] }
          : undefined
      }
      className="group transition-transform duration-200 hover:-translate-y-[3px] active:scale-[0.97]"
    >
      <div className={cardHoverClass}>
        {/* Image container (big SVG hexagon at 82% width for puzzle, light gray square for others) */}
        <div
          ref={imgBoxRef}
          className={`relative w-full ${
            isPuzzle
              ? 'flex items-center justify-center overflow-visible py-3 sm:py-3.5'
              : 'aspect-square overflow-hidden rounded-[11px] bg-[#E5E7EB]'
          }`}
        >
          {isPuzzle ? (
            <Link
              to={productHref}
              onMouseEnter={() => prefetchProduct(product.id)}
              onTouchStart={() => prefetchProduct(product.id)}
              className="mgw-hex-float flex w-[82%] mx-auto items-center justify-center overflow-visible focus-visible:outline-2 focus-visible:outline-[#00AEEF]"
              style={{ '--float-delay': `${(index % 4) * 0.65}s` } as React.CSSProperties}
            >
              <HexImage
                src={mainImage}
                alt={product.name}
                disabled={!product.in_stock}
                className="w-full"
              />
            </Link>
          ) : (
            <Link
              to={productHref}
              onMouseEnter={() => prefetchProduct(product.id)}
              onTouchStart={() => prefetchProduct(product.id)}
              className="block h-full w-full focus-visible:outline-2 focus-visible:outline-[#00AEEF]"
            >
              <div className="h-full w-full overflow-hidden bg-[#E5E7EB]">
                {mainImage ? (
                  <img
                    src={mainImage}
                    alt={product.name}
                    width={500}
                    height={500}
                    loading={prioritize && index < 2 ? 'eager' : 'lazy'}
                    fetchPriority={prioritize && index === 0 ? 'high' : undefined}
                    decoding="async"
                    referrerPolicy="no-referrer"
                    className={imageHoverClass}
                  />
                ) : (
                  <div className="h-full w-full bg-[#E5E7EB]" aria-hidden="true" />
                )}
              </div>
            </Link>
          )}

          {/* Out of stock badge */}
          {!product.in_stock && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <span className="font-arabic text-xs text-white bg-black/70 px-2.5 py-1 rounded-full shadow-sm">
                نفذت الكمية
              </span>
            </div>
          )}

          {/* Red rectangular discount badge top-right (hidden if no discount) */}
          {discount > 0 && (
            <span
              className="mgw-badge-pop pointer-events-none absolute top-1.5 right-1.5 rounded-[5px] px-1.5 py-0.5 font-latin text-[10px] sm:text-[11px] leading-none text-white shadow-sm"
              style={{ backgroundColor: 'var(--color-red-accent)' }}
            >
              -{discount}%
            </span>
          )}

          {/* Black round "+" button bottom-right */}
          <button
            type="button"
            onClick={handleAdd}
            disabled={!product.in_stock}
            aria-label={`Add ${product.name} to cart`}
            className="absolute bottom-1.5 right-1.5 z-10 flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-full bg-black text-white shadow-md hover:bg-neutral-800 active:scale-90 disabled:opacity-40 transition-all cursor-pointer"
          >
            <span
              className="flex items-center justify-center transition-transform duration-200"
              style={{
                transform: plusRotated ? 'rotate(180deg) scale(1.2)' : 'rotate(0deg) scale(1)',
              }}
            >
              <Plus className="h-4 w-4" strokeWidth={3} />
            </span>
          </button>
        </div>

        {/* Product Name (small, bold, uppercase, blue #00A3E0) + Price (black) */}
        <Link
          to={productHref}
          onMouseEnter={() => prefetchProduct(product.id)}
          onTouchStart={() => prefetchProduct(product.id)}
          className="block mt-1.5 px-0.5 pb-0.5 focus-visible:outline-2 focus-visible:outline-[#00AEEF]"
        >
          <h3
            className="font-latin text-[10px] sm:text-[11.5px] uppercase leading-tight truncate min-h-[14px]"
            style={{ color: 'var(--color-product-title)' }}
            title={product.name}
          >
            {product.name}
          </h3>
          <p className="font-latin text-[15px] sm:text-[17px] font-extrabold text-black leading-tight mt-1 tabular-nums min-h-[21px]">
            {displayedPrice} {currency}
          </p>
        </Link>
      </div>

      {quickPickOpen && (
        <QuickVariantModal
          open={quickPickOpen}
          product={product}
          availableVariants={availableVariants}
          currency={currency}
          onClose={() => setQuickPickOpen(false)}
          onComplete={(chosenVariant, chosenSize) => {
            setQuickPickOpen(false);
            commitAddToCart(chosenVariant, chosenSize);
          }}
        />
      )}
    </m.div>
  );
}
