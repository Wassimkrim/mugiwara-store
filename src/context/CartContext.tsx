import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import type { CartItem, Product, ProductColor, PuzzleCell, PuzzleSummary } from '../types/store';
import { trackProductEvent } from '../services/products';

interface FlyingDot {
  id: number;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  imageUrl?: string;
}

export interface SelectedCartType {
  type_id: string;
  name: string;
  extra: number;
  image?: string;
}

export interface SelectedCartSize {
  name: string;
  extra: number;
  image?: string;
}

export interface PuzzleCartInput {
  cells: PuzzleCell[];
  price: number;
  summary: PuzzleSummary;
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
    selectedColor?: ProductColor,
    selectedType?: SelectedCartType,
    selectedSize?: SelectedCartSize,
    displayImage?: string
  ) => void;
  addPuzzleToCart: (input: PuzzleCartInput) => string;
  updatePuzzleCartItem: (puzzleId: string, input: PuzzleCartInput) => void;
  removePuzzleItem: (puzzleId: string) => void;
  updateQty: (productId: string, qty: number, color?: string, typeId?: string, size?: string) => void;
  removeItem: (productId: string, color?: string, typeId?: string, size?: string) => void;
  clearCart: () => void;
  badgeBounceKey: number;
  flyingDots: FlyingDot[];
}

const CART_STORAGE_KEY = 'mugiwara_store_cart_v1';
const CartContext = createContext<CartContextValue | null>(null);

function isSameLine(
  item: CartItem,
  productId: string,
  color?: string,
  typeId?: string,
  size?: string
): boolean {
  if (item.kind === 'puzzle') return false;
  return (
    item.product.id === productId &&
    (item.color || '') === (color || '') &&
    (item.type_id || '') === (typeId || '') &&
    (item.size || '') === (size || '')
  );
}

function makePuzzleStubProduct(puzzleId: string, price: number): Product {
  return {
    id: puzzleId,
    name: 'INFINITE PUZZEL',
    price,
    old_price: null,
    images: [],
    category_id: '',
    sub_filter_id: null,
    product_type_id: null,
    section: 'puzzle',
    description: '',
    in_stock: true,
    is_trending: false,
    is_featured: false,
    active: true,
    sort_order: 0,
    created_at: new Date().toISOString(),
  };
}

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
      selectedColor?: ProductColor,
      selectedType?: SelectedCartType,
      selectedSize?: SelectedCartSize,
      displayImage?: string
    ) => {
      const colorName = selectedColor?.name;
      const typeId = selectedType?.type_id;
      const typeName = selectedType?.name;
      const typeExtra = selectedType ? Math.max(0, Number(selectedType.extra) || 0) : 0;
      const typeImage = selectedType?.image || undefined;
      const sizeName = selectedSize?.name;
      const sizeExtra = selectedSize ? Math.max(0, Number(selectedSize.extra) || 0) : 0;
      const sizeImage = selectedSize?.image || undefined;

      setItems((prev) => {
        const existing = prev.find((i) => isSameLine(i, product.id, colorName, typeId, sizeName));
        if (existing) {
          return prev.map((i) =>
            isSameLine(i, product.id, colorName, typeId, sizeName)
              ? {
                  ...i,
                  qty: i.qty + qty,
                  ...(typeName ? { type_name: typeName } : {}),
                  ...(selectedType ? { type_extra: typeExtra, type_image: typeImage } : {}),
                  ...(selectedSize ? { size: sizeName, size_extra: sizeExtra, size_image: sizeImage } : {}),
                }
              : i
          );
        }
        return [
          ...prev,
          {
            kind: 'product',
            product,
            qty,
            color: selectedColor?.name,
            color_ar: selectedColor?.name_ar,
            color_hex: selectedColor?.hex,
            type_id: typeId,
            type_name: typeName,
            type_extra: typeExtra,
            type_image: typeImage,
            size: sizeName,
            size_extra: sizeExtra,
            size_image: sizeImage,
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
            imageUrl: displayImage || sizeImage || typeImage || selectedColor?.image || product.images?.[0],
          },
        ]);
        window.setTimeout(() => {
          setFlyingDots((prev) => prev.filter((d) => d.id !== id));
        }, 650);
      }
    },
    []
  );

  const addPuzzleToCart = useCallback((input: PuzzleCartInput): string => {
    const puzzleId = `pz-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
    setItems((prev) => [
      ...prev,
      {
        kind: 'puzzle',
        product: makePuzzleStubProduct(puzzleId, input.price),
        qty: 1,
        puzzle_id: puzzleId,
        puzzle_cells: input.cells,
        puzzle_price: input.price,
        puzzle_summary: input.summary,
      },
    ]);
    setBadgeBounceKey((k) => k + 1);
    return puzzleId;
  }, []);

  const updatePuzzleCartItem = useCallback((puzzleId: string, input: PuzzleCartInput) => {
    setItems((prev) =>
      prev.map((item) =>
        item.kind === 'puzzle' && item.puzzle_id === puzzleId
          ? {
              ...item,
              product: makePuzzleStubProduct(puzzleId, input.price),
              qty: 1,
              puzzle_cells: input.cells,
              puzzle_price: input.price,
              puzzle_summary: input.summary,
            }
          : item
      )
    );
    setBadgeBounceKey((k) => k + 1);
  }, []);

  const removePuzzleItem = useCallback((puzzleId: string) => {
    setItems((prev) =>
      prev.filter((i) => !(i.kind === 'puzzle' && i.puzzle_id === puzzleId))
    );
  }, []);

  const updateQty = useCallback(
    (productId: string, qty: number, color?: string, typeId?: string, size?: string) => {
      if (qty <= 0) {
        setItems((prev) => prev.filter((i) => !isSameLine(i, productId, color, typeId, size)));
        return;
      }
      setItems((prev) =>
        prev.map((i) => (isSameLine(i, productId, color, typeId, size) ? { ...i, qty } : i))
      );
    },
    []
  );

  const removeItem = useCallback(
    (productId: string, color?: string, typeId?: string, size?: string) => {
      setItems((prev) => prev.filter((i) => !isSameLine(i, productId, color, typeId, size)));
    },
    []
  );

  const clearCart = useCallback(() => {
    setItems([]);
  }, []);

  const totalCount = items.reduce((sum, item) => sum + item.qty, 0);
  const subtotal = items.reduce((sum, item) => {
    if (item.kind === 'puzzle') {
      return sum + (item.puzzle_price ?? item.product.price ?? 0);
    }
    return sum + (item.product.price + (item.type_extra || 0) + (item.size_extra || 0)) * item.qty;
  }, 0);

  return (
    <CartContext.Provider
      value={{
        items,
        totalCount,
        subtotal,
        isCartOpen,
        setIsCartOpen,
        addToCart,
        addPuzzleToCart,
        updatePuzzleCartItem,
        removePuzzleItem,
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
