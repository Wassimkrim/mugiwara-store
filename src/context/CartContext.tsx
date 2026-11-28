import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import type { CartItem, Product, ProductColor } from '../types/store';
import { trackProductEvent } from '../services/products';

interface FlyingDot {
  id: number;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  imageUrl?: string;
}

interface CartContextValue {
  items: CartItem[];
  totalCount: number;
  subtotal: number;
  isCartOpen: boolean;
  setIsCartOpen: (open: boolean) => void;
  addToCart: (
    product: Product,
    qty?: number,
    sourceEl?: HTMLElement | null,
    targetEl?: HTMLElement | null,
    selectedColor?: ProductColor
  ) => void;
  updateQty: (productId: string, qty: number, color?: string) => void;
  removeItem: (productId: string, color?: string) => void;
  clearCart: () => void;
  badgeBounceKey: number;
  flyingDots: FlyingDot[];
}

const CART_STORAGE_KEY = 'mugiwara_store_cart_v1';
const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>(() => {
    try {
      const raw = localStorage.getItem(CART_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return [];
  });
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [badgeBounceKey, setBadgeBounceKey] = useState(0);
  const [flyingDots, setFlyingDots] = useState<FlyingDot[]>([]);

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
    } catch {
      // ignore quota errors
    }
  }, [items]);

  const addToCart = useCallback(
    (
      product: Product,
      qty = 1,
      sourceEl?: HTMLElement | null,
      targetEl?: HTMLElement | null,
      selectedColor?: ProductColor
    ) => {
      const colorName = selectedColor?.name;
      setItems((prev) => {
        const existing = prev.find(
          (i) => i.product.id === product.id && (i.color || '') === (colorName || '')
        );
        if (existing) {
          return prev.map((i) =>
            i.product.id === product.id && (i.color || '') === (colorName || '')
              ? { ...i, qty: i.qty + qty }
              : i
          );
        }
        return [
          ...prev,
          {
            product,
            qty,
            color: selectedColor?.name,
            color_ar: selectedColor?.name_ar,
            color_hex: selectedColor?.hex,
          },
        ];
      });

      setBadgeBounceKey((k) => k + 1);
      trackProductEvent(product.id, 'cart');

      if (sourceEl && targetEl) {
        const srcRect = sourceEl.getBoundingClientRect();
        const dstRect = targetEl.getBoundingClientRect();
        const id = Date.now() + Math.random();
        setFlyingDots((prev) => [
          ...prev,
          {
            id,
            startX: srcRect.left + srcRect.width / 2,
            startY: srcRect.top + srcRect.height / 2,
            endX: dstRect.left + dstRect.width / 2,
            endY: dstRect.top + dstRect.height / 2,
            imageUrl: selectedColor?.image || product.images?.[0],
          },
        ]);
        window.setTimeout(() => {
          setFlyingDots((prev) => prev.filter((d) => d.id !== id));
        }, 650);
      }
    },
    []
  );

  const updateQty = useCallback((productId: string, qty: number, color?: string) => {
    if (qty <= 0) {
      setItems((prev) =>
        prev.filter((i) => !(i.product.id === productId && (i.color || '') === (color || '')))
      );
      return;
    }
    setItems((prev) =>
      prev.map((i) =>
        i.product.id === productId && (i.color || '') === (color || '') ? { ...i, qty } : i
      )
    );
  }, []);

  const removeItem = useCallback((productId: string, color?: string) => {
    setItems((prev) =>
      prev.filter((i) => !(i.product.id === productId && (i.color || '') === (color || '')))
    );
  }, []);

  const clearCart = useCallback(() => {
    setItems([]);
  }, []);

  const totalCount = items.reduce((sum, item) => sum + item.qty, 0);
  const subtotal = items.reduce((sum, item) => sum + item.product.price * item.qty, 0);

  return (
    <CartContext.Provider
      value={{
        items,
        totalCount,
        subtotal,
        isCartOpen,
        setIsCartOpen,
        addToCart,
        updateQty,
        removeItem,
        clearCart,
        badgeBounceKey,
        flyingDots,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used inside CartProvider');
  return ctx;
}
