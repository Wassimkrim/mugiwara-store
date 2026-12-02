import React, { useEffect, useRef, useState } from 'react';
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
import HexImage from './puzzle/HexImage';

interface ProductCardProps {
  product: Product;
  productTypes?: ProductType[];
  index?: number;
}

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
  const imgElRef = useRef<HTMLImageElement | null>(null);
  const [plusRotated, setPlusRotated] = useState(false);
  const [imgLoaded, setImgLoaded] = useState(false);
  const prefersReducedMotion = useAppReducedMotion();

  const discount = computeDiscountPercent(product.price, product.old_price);
  const currency = settings.currency_label || 'DA';
  const mainImage = optimizeStorageUrl(product.images?.[0] || '', { width: 500, quality: 78 });
  const resolvedTypes = productTypes ?? getCachedSectionProductTypes(product.section);

  useEffect(() => {
    const el = imgElRef.current;
    if (el && el.complete) {
      setImgLoaded(true);
    }
  }, [mainImage]);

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
    ? 'rounded-[16px] bg-white p-[5px] sm:p-2 border border-white overflow-visible shadow-[0_2px_10px_rgba(45,190,60,0.08)] hover:shadow-[0_12px_26px_rgba(45,190,60,0.25)] hover:border-[#2DBE3C]/45 transition-all'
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
              to={`/product/${product.id}`}
              onMouseEnter={() => prefetchProduct(product.id)}
              onTouchStart={() => prefetchProduct(product.id)}
              className="flex w-[82%] mx-auto items-center justify-center overflow-visible focus-visible:outline-2 focus-visible:outline-[#00AEEF]"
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
              to={`/product/${product.id}`}
              onMouseEnter={() => prefetchProduct(product.id)}
              onTouchStart={() => prefetchProduct(product.id)}
              className="block h-full w-full focus-visible:outline-2 focus-visible:outline-[#00AEEF]"
            >
              <div className="h-full w-full overflow-hidden bg-[#E5E7EB]">
                {mainImage ? (
                  <img
                    ref={imgElRef}
                    src={mainImage}
                    alt={product.name}
                    width={500}
                    height={500}
                    loading={index < 4 ? 'eager' : 'lazy'}
                    decoding="async"
                    referrerPolicy="no-referrer"
                    onLoad={() => setImgLoaded(true)}
                    onError={() => setImgLoaded(true)}
                    className={`${imageHoverClass} transition-opacity duration-200 ${
                      imgLoaded ? 'opacity-100' : 'opacity-0'
                    }`}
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
              className="pointer-events-none absolute top-1.5 right-1.5 rounded-[5px] px-1.5 py-0.5 font-latin text-[10px] sm:text-[11px] leading-none text-white shadow-sm"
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
