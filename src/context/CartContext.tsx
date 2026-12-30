import React, { createContext, useContext, useEffect, useRef, useState, useCallback } from 'react';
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
    displayImage?: string,
    customDesignPaths?: string[]
  ) => void;
  addPuzzleToCart: (input: PuzzleCartInput) => string;
  updatePuzzleCartItem: (puzzleId: string, input: PuzzleCartInput) => void;
  removePuzzleItem: (puzzleId: string) => void;
  updateQty: (
    productId: string,
    qty: number,
    color?: string,
    typeId?: string,
    size?: string,
    customDesignPaths?: string[]
  ) => void;
  removeItem: (
    productId: string,
    color?: string,
    typeId?: string,
    size?: string,
    customDesignPaths?: string[]
  ) => void;
  clearCart: () => void;
  badgeBounceKey: number;
  flyingDots: FlyingDot[];
}

const CART_STORAGE_KEY = 'mugiwara_store_cart_v1';
const CartContext = createContext<CartContextValue | null>(null);

function designPathsKey(paths?: string[]): string {
  if (!Array.isArray(paths) || paths.length === 0) return '';
  return paths.filter(Boolean).join('|');
}

function isSameLine(
  item: CartItem,
  productId: string,
  color?: string,
  typeId?: string,
  size?: string,
  customDesignPaths?: string[]
): boolean {
  if (item.kind === 'puzzle') return false;
  return (
    item.product.id === productId &&
    (item.color || '') === (color || '') &&
    (item.type_id || '') === (typeId || '') &&
    (item.size || '') === (size || '') &&
    designPathsKey(item.custom_design_paths) === designPathsKey(customDesignPaths)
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

const MAX_LINE_QTY = 99;

function clampLineQty(raw: unknown): number {
  const n = Number(raw);
  if (!Number.isFinite(n)) return 1;
  return Math.min(MAX_LINE_QTY, Math.max(1, Math.floor(n)));
}

function sanitizeCartItems(rawList: unknown): CartItem[] {
  if (!Array.isArray(rawList)) return [];
  const clean: CartItem[] = [];
  for (const entry of rawList) {
    if (!entry || typeof entry !== 'object') continue;
    const item = entry as Partial<CartItem>;
    if (item.kind === 'puzzle') {
      const price = Number(item.puzzle_price ?? item.product?.price ?? 0);
      if (
        typeof item.puzzle_id !== 'string' ||
        !item.puzzle_id ||
        !Array.isArray(item.puzzle_cells) ||
        !Number.isFinite(price) ||
        price < 0
      ) {
        continue;
      }
      clean.push({
        ...(item as CartItem),
        kind: 'puzzle',
        product:
          item.product && typeof item.product === 'object' && typeof item.product.id === 'string'
            ? item.product
            : makePuzzleStubProduct(item.puzzle_id, price),
        qty: 1,
        puzzle_price: price,
      });
      continue;
    }

    const prod = item.product;
    const basePrice = Number(prod?.price);
    if (
      !prod ||
      typeof prod !== 'object' ||
      typeof prod.id !== 'string' ||
      !prod.id ||
      !Number.isFinite(basePrice) ||
      basePrice < 0
    ) {
      continue;
    }

    const typeExtra = Number(item.type_extra ?? 0);
    const sizeExtra = Number(item.size_extra ?? 0);
    clean.push({
      ...(item as CartItem),
      kind: 'product',
      product: {
        ...prod,
        price: basePrice,
        images: Array.isArray(prod.images) ? prod.images : [],
      },
      qty: clampLineQty(item.qty),
      type_extra: Number.isFinite(typeExtra) && typeExtra >= 0 ? typeExtra : 0,
      size_extra: Number.isFinite(sizeExtra) && sizeExtra >= 0 ? sizeExtra : 0,
    });
  }
  return clean;
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>(() => {
    try {
      const raw = localStorage.getItem(CART_STORAGE_KEY);
      if (raw) {
        return sanitizeCartItems(JSON.parse(raw));
      }
    } catch {
      // ignore corrupted storage errors
    }
    return [];
  });
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [badgeBounceKey, setBadgeBounceKey] = useState(0);
  const [flyingDots, setFlyingDots] = useState<FlyingDot[]>([]);
  const dotTimersRef = useRef<Set<number>>(new Set());

  useEffect(() => {
    const timers = dotTimersRef.current;
    return () => {
      for (const id of timers) {
        window.clearTimeout(id);
      }
      timers.clear();
    };
  }, []);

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
      displayImage?: string,
      customDesignPaths?: string[]
    ) => {
      const safeQty = clampLineQty(qty);
      const cleanDesignPaths = Array.isArray(customDesignPaths)
        ? customDesignPaths.map((p) => (typeof p === 'string' ? p.trim() : '')).filter(Boolean)
        : [];
      const colorName = selectedColor?.name;
      const typeId = selectedType?.type_id;
      const typeName = selectedType?.name;
      const typeExtra = selectedType ? Math.max(0, Number(selectedType.extra) || 0) : 0;
      const typeImage = selectedType?.image || undefined;
      const sizeName = selectedSize?.name;
      const sizeExtra = selectedSize ? Math.max(0, Number(selectedSize.extra) || 0) : 0;
      const sizeImage = selectedSize?.image || undefined;

      setItems((prev) => {
        const existing = prev.find((i) =>
          isSameLine(i, product.id, colorName, typeId, sizeName, cleanDesignPaths)
        );
        if (existing) {
          return prev.map((i) =>
            isSameLine(i, product.id, colorName, typeId, sizeName, cleanDesignPaths)
              ? {
                  ...i,
                  qty: Math.min(MAX_LINE_QTY, i.qty + safeQty),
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
            qty: safeQty,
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
            ...(cleanDesignPaths.length > 0 ? { custom_design_paths: cleanDesignPaths } : {}),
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
        const timerId = window.setTimeout(() => {
          dotTimersRef.current.delete(timerId);
          setFlyingDots((prev) => prev.filter((d) => d.id !== id));
        }, 650);
        dotTimersRef.current.add(timerId);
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
    (
      productId: string,
      qty: number,
      color?: string,
      typeId?: string,
      size?: string,
      customDesignPaths?: string[]
    ) => {
      if (!Number.isFinite(qty) || qty <= 0) {
        setItems((prev) =>
          prev.filter((i) => !isSameLine(i, productId, color, typeId, size, customDesignPaths))
        );
        return;
      }
      const nextQty = Math.min(MAX_LINE_QTY, Math.max(1, Math.floor(qty)));
      setItems((prev) =>
        prev.map((i) =>
          isSameLine(i, productId, color, typeId, size, customDesignPaths) ? { ...i, qty: nextQty } : i
        )
      );
    },
    []
  );

  const removeItem = useCallback(
    (
      productId: string,
      color?: string,
      typeId?: string,
      size?: string,
      customDesignPaths?: string[]
    ) => {
      setItems((prev) =>
        prev.filter((i) => !isSameLine(i, productId, color, typeId, size, customDesignPaths))
      );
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
