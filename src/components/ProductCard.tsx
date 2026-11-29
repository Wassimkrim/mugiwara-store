import React, { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import type { Product } from '../types/store';
import { useCart } from '../context/CartContext';
import { useStore } from '../context/StoreContext';
import { optimizeStorageUrl } from '../lib/media';
import { getAvailableProductVariants, getAvailableProductSizes } from '../lib/variants';

interface ProductCardProps {
  product: Product;
  index?: number;
}

export function computeDiscountPercent(price: number, oldPrice: number | null): number {
  if (!oldPrice || oldPrice <= price) return 0;
  return Math.round(((oldPrice - price) / oldPrice) * 100);
}

export default function ProductCard({ product, index = 0 }: ProductCardProps) {
  const navigate = useNavigate();
  const { addToCart } = useCart();
  const { settings, productTypes, cartIconRef } = useStore();
  const imgBoxRef = useRef<HTMLDivElement | null>(null);
  const [plusRotated, setPlusRotated] = useState(false);
  const prefersReducedMotion = useReducedMotion();

  const discount = computeDiscountPercent(product.price, product.old_price);
  const currency = settings.currency_label || 'DA';
  const mainImage = optimizeStorageUrl(product.images?.[0] || '', { width: 500, quality: 78 });

  const handleAdd = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!product.in_stock) return;

    // Pick default color if any
    const defaultColor =
      Array.isArray(product.colors) && product.colors.length > 0
        ? product.colors.find((c) => c.in_stock) || product.colors[0]
        : undefined;

    // Pick default variant if any
    const availableVariants = getAvailableProductVariants(product, productTypes);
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
      defaultColor,
      defaultVariant
        ? {
            type_id: defaultVariant.productType.id,
            name: defaultVariant.productType.name,
            extra: defaultVariant.extra,
            image: defaultVariant.variant?.image || undefined,
          }
        : undefined,
      defaultSize
        ? {
            name: defaultSize.name,
            extra: defaultSize.extra,
            image: defaultSize.image || undefined,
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
    <motion.div
      initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 'some' }}
      transition={{
        duration: 0.24,
        delay: index < 12 ? Math.min(index * 0.022, 0.24) : 0,
      }}
      whileHover={prefersReducedMotion ? undefined : { y: -3 }}
      className="group"
    >
      <div className={cardHoverClass}>
        {/* Square image container (#7A7A7A placeholder when no image) */}
        <div
          ref={imgBoxRef}
          className="relative aspect-square w-full overflow-hidden rounded-[11px] bg-[#7A7A7A]"
        >
          <Link
            to={`/product/${product.id}`}
            className="block h-full w-full focus-visible:outline-2 focus-visible:outline-[#00AEEF]"
          >
            {mainImage ? (
              <img
                src={mainImage}
                alt={product.name}
                loading="lazy"
                referrerPolicy="no-referrer"
                className={imageHoverClass}
              />
            ) : (
              <div className="h-full w-full bg-[#7A7A7A]" aria-hidden="true" />
            )}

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
              <motion.span
                animate={prefersReducedMotion ? undefined : { scale: [1, 1.04, 1] }}
                transition={
                  prefersReducedMotion
                    ? undefined
                    : { duration: 2.2, repeat: Infinity, ease: 'easeInOut' }
                }
                className="absolute top-1.5 right-1.5 rounded-[5px] px-1.5 py-0.5 font-latin text-[10px] sm:text-[11px] leading-none text-white shadow-sm"
                style={{ backgroundColor: 'var(--color-red-accent)' }}
              >
                -{discount}%
              </motion.span>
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
            <motion.span
              animate={{ rotate: plusRotated ? 180 : 0, scale: plusRotated ? 1.2 : 1 }}
              transition={{ duration: 0.25 }}
              className="flex items-center justify-center"
            >
              <Plus className="h-4 w-4" strokeWidth={3} />
            </motion.span>
          </button>
        </div>

        {/* Product Name (small, bold, uppercase, blue #00A3E0) + Price (black) */}
        <Link
          to={`/product/${product.id}`}
          className="block mt-1.5 px-0.5 pb-0.5 focus-visible:outline-2 focus-visible:outline-[#00AEEF]"
        >
          <h3
            className="font-latin text-[10px] sm:text-[11.5px] uppercase leading-tight truncate"
            style={{ color: 'var(--color-product-title)' }}
            title={product.name}
          >
            {product.name}
          </h3>
          <p className="font-latin text-[10.5px] sm:text-[12px] text-black leading-tight mt-0.5 tabular-nums">
            {product.price} {currency}
          </p>
        </Link>
      </div>
    </motion.div>
  );
}
