import React, { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { m } from 'motion/react';
import type { Product, ProductType } from '../types/store';
import { useCart } from '../context/CartContext';
import { useStore } from '../context/StoreContext';
import { optimizeStorageUrl } from '../lib/media';
import { useAppReducedMotion } from '../lib/motion';
import { prefetchProduct } from '../lib/prefetch';
import {
  getAvailableProductSizes,
  getAvailableProductVariants,
  getOptionPrimaryImage,
} from '../lib/variants';
import { getCachedSectionProductTypes } from '../services/products';

interface ProductCardProps {
  product: Product;
  productTypes?: ProductType[];
  index?: number;
}

const HEXAGON_CLIP_PATH =
  'polygon(50% 2%, 93.3% 26%, 93.3% 74%, 50% 98%, 6.7% 74%, 6.7% 26%)';

export function computeDiscountPercent(price: number, oldPrice: number | null): number {
  if (!oldPrice || oldPrice <= price) return 0;
  return Math.round(((oldPrice - price) / oldPrice) * 100);
}

export default function ProductCard({
  product,
  productTypes,
  index = 0,
}: ProductCardProps) {
  const { addToCart } = useCart();
  const { settings, cartIconRef } = useStore();
  const imgBoxRef = useRef<HTMLDivElement | null>(null);
  const [plusRotated, setPlusRotated] = useState(false);
  const [imgLoaded, setImgLoaded] = useState(false);
  const prefersReducedMotion = useAppReducedMotion();

  const discount = computeDiscountPercent(product.price, product.old_price);
  const currency = settings.currency_label || 'DA';
  const mainImage = optimizeStorageUrl(product.images?.[0] || '', { width: 500, quality: 78 });
  const resolvedTypes = productTypes ?? getCachedSectionProductTypes(product.section);

  const handleAdd = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!product.in_stock) return;

    // Pick default variant if any
    const availableVariants = getAvailableProductVariants(product, resolvedTypes);
    const defaultVariant = availableVariants.length > 0 ? availableVariants[0] : null;

    // Pick default size if any
    const availableSizes = getAvailableProductSizes(product);
    const defaultSize = availableSizes.length > 0 ? availableSizes[0] : null;

    setPlusRotated(true);
    addToCart(
      product,
      1,
      imgBoxRef.current,
      cartIconRef.current,
      undefined,
      defaultVariant
        ? {
            type_id: defaultVariant.productType.id,
            name: defaultVariant.productType.name,
            extra: defaultVariant.extra,
            image: getOptionPrimaryImage(defaultVariant.variant),
          }
        : undefined,
      defaultSize
        ? {
            name: defaultSize.name,
            extra: defaultSize.extra,
            image: getOptionPrimaryImage(defaultSize),
          }
        : undefined
    );
    window.setTimeout(() => setPlusRotated(false), 350);
  };

  const isPoster = product.section === 'poster';
  const isPuzzle = product.section === 'puzzle';

  const cardHoverClass = isPoster
    ? 'rounded-[16px] bg-white p-[5px] sm:p-2 border border-white shadow-[0_2px_10px_rgba(27,88,112,0.08)] hover:shadow-[0_12px_28px_rgba(27,88,112,0.26)] hover:border-[#1B5870]/40 transition-all'
    : isPuzzle
    ? 'rounded-[16px] bg-white p-[5px] sm:p-2 border border-white shadow-[0_2px_10px_rgba(45,190,60,0.08)] hover:shadow-[0_12px_26px_rgba(45,190,60,0.25)] hover:border-[#2DBE3C]/45 transition-all'
    : 'rounded-[16px] bg-white p-[5px] sm:p-2 border border-white shadow-[0_2px_10px_rgba(0,110,160,0.08)] hover:shadow-[0_12px_26px_rgba(0,174,239,0.26)] hover:border-[#00AEEF]/45 transition-all';

  const imageHoverClass = isPoster
    ? 'h-full w-full object-cover transition-all duration-300 group-hover:scale-105 group-hover:brightness-105'
    : isPuzzle
    ? 'h-full w-full object-cover transition-transform duration-300 group-hover:scale-106 group-hover:rotate-1'
    : 'h-full w-full object-cover transition-transform duration-300 group-hover:scale-108';

  return (
    <m.div
      initial={prefersReducedMotion || index >= 8 ? false : { opacity: 0, y: 10 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 'some' }}
      transition={{
        duration: 0.2,
        delay: index < 8 ? Math.min(index * 0.02, 0.14) : 0,
      }}
      whileHover={prefersReducedMotion ? undefined : { y: -3 }}
      className="group"
    >
      <div className={cardHoverClass}>
        {/* Square image container (Hexagon clip for puzzle section, #7A7A7A placeholder otherwise) */}
        <div
          ref={imgBoxRef}
          className={`relative aspect-square w-full overflow-hidden rounded-[11px] ${
            isPuzzle ? 'bg-[#EBF7FD] p-1.5 sm:p-2' : 'bg-[#7A7A7A]'
          }`}
        >
          <Link
            to={`/product/${product.id}`}
            onMouseEnter={() => prefetchProduct(product.id)}
            onTouchStart={() => prefetchProduct(product.id)}
            className="block h-full w-full focus-visible:outline-2 focus-visible:outline-[#00AEEF]"
            style={
              isPuzzle
                ? { filter: 'drop-shadow(0 3px 8px rgba(0, 110, 160, 0.18))' }
                : undefined
            }
          >
            <div
              className="h-full w-full overflow-hidden bg-[#7A7A7A]"
              style={isPuzzle ? { clipPath: HEXAGON_CLIP_PATH } : undefined}
            >
              {mainImage ? (
                <img
                  src={mainImage}
                  alt={product.name}
                  width={500}
                  height={500}
                  loading={index < 4 ? 'eager' : 'lazy'}
                  decoding="async"
                  referrerPolicy="no-referrer"
                  onLoad={() => setImgLoaded(true)}
                  className={`${imageHoverClass} ${imgLoaded ? 'opacity-100' : 'opacity-0'}`}
                />
              ) : (
                <div className="h-full w-full bg-[#7A7A7A]" aria-hidden="true" />
              )}
            </div>

            {/* Out of stock overlay if needed */}
            {!product.in_stock && (
              <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
                <span className="font-arabic text-xs text-white bg-black/70 px-2 py-0.5 rounded">
                  نفذت الكمية
                </span>
              </div>
            )}

            {/* Red rectangular discount badge top-right (hidden if no discount) */}
            {discount > 0 && (
              <span
                className="absolute top-1.5 right-1.5 rounded-[5px] px-1.5 py-0.5 font-latin text-[10px] sm:text-[11px] leading-none text-white shadow-sm"
                style={{ backgroundColor: 'var(--color-red-accent)' }}
              >
                -{discount}%
              </span>
            )}
          </Link>

          {/* Black round "+" button bottom-right */}
          <button
            type="button"
            onClick={handleAdd}
            disabled={!product.in_stock}
            aria-label={`Add ${product.name} to cart`}
            className="absolute bottom-1.5 right-1.5 z-10 flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-full bg-black text-white shadow-md hover:bg-neutral-800 active:scale-90 disabled:opacity-40 transition-all cursor-pointer"
          >
            <m.span
              animate={{ rotate: plusRotated ? 180 : 0, scale: plusRotated ? 1.2 : 1 }}
              transition={{ duration: 0.25 }}
              className="flex items-center justify-center"
            >
              <Plus className="h-4 w-4" strokeWidth={3} />
            </m.span>
          </button>
        </div>

        {/* Product Name (small, bold, uppercase, blue #00A3E0) + Price (black) */}
        <Link
          to={`/product/${product.id}`}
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
            {product.price} {currency}
          </p>
        </Link>
      </div>
    </m.div>
  );
}
