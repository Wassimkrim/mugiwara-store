import React, { createContext, useContext, useEffect, useLayoutEffect, useState, useCallback, useRef } from 'react';
import { getBootState, subscribeBootState } from '../lib/boot';
import { isAbortError, stableHash } from '../lib/cache';
import { optimizeStorageUrl } from '../lib/media';
import { scheduleIdleTask } from '../lib/prefetch';
import { fetchEnabledWilayas } from '../services/delivery';
import {
  fetchStorefrontSnapshot,
  getInitialStorefrontSnapshot,
  subscribeToStorefrontChanges,
  type StorefrontSnapshot,
} from '../services/storeService';
import type {
  OrderItemPayload,
  Product,
  ProductColor,
  PuzzleCell,
  PuzzleSummary,
  StoreSettings,
} from '../types/store';

interface OrderModalState {
  open: boolean;
  items: OrderItemPayload[];
  singleProduct?: Product;
  isDirectOrder?: boolean;
  initialQty?: number;
}

interface StoreContextValue extends StorefrontSnapshot {
  loading: boolean;
  bootSplashActive: boolean;
  refreshStorefront: (signal?: AbortSignal) => Promise<void>;
  orderModal: OrderModalState;
  openSingleProductOrder: (
    product: Product,
    qty?: number,
    selectedColor?: ProductColor,
    selectedType?: { type_id: string; name: string; extra: number; image?: string },
    selectedSize?: { name: string; extra: number; image?: string },
    displayImage?: string
  ) => void;
  openPuzzleOrder: (params: {
    cells: PuzzleCell[];
    price: number;
    summary: PuzzleSummary;
  }) => void;
  openCartOrder: (items: OrderItemPayload[]) => void;
  closeOrderModal: () => void;
  cartIconRef: React.RefObject<HTMLButtonElement | null>;
}

const StoreContext = createContext<StoreContextValue | null>(null);

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) {
    return `rgba(0, 110, 160, ${alpha})`;
  }
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

let cancelDeferredFontInject: (() => void) | null = null;

const ARABIC_UNICODE_RANGE =
  'U+0600-06FF, U+0750-077F, U+0870-0891, U+0897-08E1, U+08E3-08FF, U+200C-200E, U+2010-2011, U+204F, U+2E41, U+FB50-FDFF, U+FE70-FE74, U+FE76-FEFC, U+102E0-102FB';

function isHeavyUncompressedFont(url: string): boolean {
  return /\.(ttf|otf)(\?|#|$)/i.test(url.trim());
}

function upsertDynamicFontStyle(styleId: string, cssText: string) {
  let styleEl = document.getElementById(styleId) as HTMLStyleElement | null;
  if (cssText.trim()) {
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = styleId;
      document.head.appendChild(styleEl);
    }
    if (styleEl.textContent !== cssText) {
      styleEl.textContent = cssText;
    }
  } else if (styleEl) {
    styleEl.remove();
  }
}

export function applyDynamicTheme(
  settings: StoreSettings,
  options?: { immediateFonts?: boolean }
) {
  const root = document.documentElement;
  if (settings.colors) {
    root.style.setProperty('--color-blue-primary', settings.colors.blue_primary || '#00AEEF');
    root.style.setProperty('--color-bg-pale', settings.colors.bg_pale || '#C8EAF9');
    root.style.setProperty('--color-red-accent', settings.colors.red_accent || '#E03A3E');
    root.style.setProperty('--color-green-accent', settings.colors.green_accent || '#00D120');
    root.style.setProperty('--color-green-soft', settings.colors.green_accent || '#2DBE3C');
    root.style.setProperty('--color-gray-btn', settings.colors.gray_btn || '#8A8A8A');
    root.style.setProperty('--color-product-title', settings.colors.product_title || '#00A3E0');
    root.style.setProperty('--color-section-teal', settings.colors.section_teal || '#1B5870');
    const pillColor = settings.colors.header_pill_color || '#006EA0';
    const pillOpacity =
      typeof settings.colors.header_pill_opacity === 'number'
        ? settings.colors.header_pill_opacity
        : 0.2;
    root.style.setProperty('--color-header-pill', hexToRgba(pillColor, pillOpacity));
    root.style.setProperty(
      '--color-header-pill-scrolled',
      hexToRgba(pillColor, Math.min(0.95, pillOpacity + 0.14))
    );
  }

  const latinCfg = settings.fonts?.latin || {
    family: settings.fonts?.latin_name || 'Barlow',
    weight: 800,
    source: settings.fonts?.latin_url ? ('file' as const) : ('google' as const),
    url: settings.fonts?.latin_url || '',
  };
  const arabicCfg = settings.fonts?.arabic || {
    family: settings.fonts?.arabic_name || 'Abdo Logo',
    weight: 400,
    source: 'file' as const,
    url: settings.fonts?.arabic_url || '',
  };

  if (latinCfg.family) {
    root.style.setProperty('--font-latin', `"${latinCfg.family}", "Barlow Fallback", sans-serif`);
  }
  root.style.setProperty('--font-latin-weight', String(latinCfg.weight || 800));

  if (arabicCfg.family) {
    root.style.setProperty('--font-arabic', `"${arabicCfg.family}", "Cairo", sans-serif`);
  }
  root.style.setProperty('--font-arabic-weight', String(arabicCfg.weight || 400));
  const arabicScale =
    typeof arabicCfg.scale === 'number' && Number.isFinite(arabicCfg.scale)
      ? arabicCfg.scale
      : 1.22;
  root.style.setProperty('--font-arabic-scale', String(arabicScale));
  const arabicTracking =
    typeof arabicCfg.letter_spacing === 'number' && Number.isFinite(arabicCfg.letter_spacing)
      ? arabicCfg.letter_spacing
      : 0;
  root.style.setProperty('--font-arabic-tracking', `${arabicTracking}em`);
  if (typeof window !== 'undefined') {
    try {
      if (localStorage.getItem('mugiwara_font_scale') !== null) {
        localStorage.removeItem('mugiwara_font_scale');
      }
    } catch {
      // Ignore storage access restrictions
    }
  }
  const fontScale = typeof settings.font_scale === 'number' ? settings.font_scale : 1;
  root.style.setProperty('--font-scale', String(fontScale));

  // Google Fonts dynamic loader: load ONLY if admin chose a non-default Google font
  const googleFamilies: string[] = [];
  if (
    latinCfg.source === 'google' &&
    latinCfg.family &&
    latinCfg.family.toLowerCase() !== 'barlow'
  ) {
    googleFamilies.push(
      `family=${encodeURIComponent(latinCfg.family)}:wght@400;500;600;700;800`
    );
  }
  if (
    arabicCfg.source === 'google' &&
    arabicCfg.family &&
    arabicCfg.family !== 'Abdo Logo' &&
    arabicCfg.family.toLowerCase() !== 'cairo'
  ) {
    googleFamilies.push(
      `family=${encodeURIComponent(arabicCfg.family)}:wght@400;500;600;700;800`
    );
  }

  const googleLinkId = 'mugiwara-google-fonts';
  let linkEl = document.getElementById(googleLinkId) as HTMLLinkElement | null;
  if (googleFamilies.length > 0) {
    const nextHref = `https://fonts.googleapis.com/css2?${googleFamilies.join('&')}&display=swap`;
    if (!linkEl) {
      linkEl = document.createElement('link');
      linkEl.id = googleLinkId;
      linkEl.rel = 'stylesheet';
      linkEl.media = 'print';
      linkEl.onload = function () {
        if (linkEl) linkEl.media = 'all';
      };
      linkEl.href = nextHref;
      document.head.appendChild(linkEl);
    } else if (linkEl.href !== nextHref) {
      linkEl.href = nextHref;
    }
  } else if (linkEl) {
    linkEl.remove();
  }

  // Uploaded font @font-face loader
  const immediateRules: string[] = [];
  const deferredRules: string[] = [];
  const allowDefer = !options?.immediateFonts;

  if (latinCfg.source === 'file' && latinCfg.url) {
    const isLocalBarlowWoff2 =
      latinCfg.url.toLowerCase().includes('barlow-extrabold') ||
      (latinCfg.family || '').toLowerCase() === 'barlow';
    const resolvedLatinUrl = isLocalBarlowWoff2
      ? '/fonts/Barlow-ExtraBold.woff2'
      : optimizeStorageUrl(latinCfg.url);
    const rule = `
      @font-face {
        font-family: "${latinCfg.family || 'CustomLatin'}";
        src: url("${resolvedLatinUrl}")${isLocalBarlowWoff2 ? ' format("woff2")' : ''};
        font-weight: ${latinCfg.weight || 800};
        font-display: swap;
      }
    `;
    if (allowDefer && !isLocalBarlowWoff2 && isHeavyUncompressedFont(resolvedLatinUrl)) {
      deferredRules.push(rule);
    } else {
      immediateRules.push(rule);
    }
  }
  if (
    arabicCfg.source === 'file' &&
    arabicCfg.url &&
    arabicCfg.url !== '/fonts/AbdoLogo-Regular.ttf'
  ) {
    const resolvedArabicUrl = optimizeStorageUrl(arabicCfg.url);
    const isWoff2 = /\.woff2(\?|#|$)/i.test(resolvedArabicUrl);
    const rule = `
      @font-face {
        font-family: "${arabicCfg.family || 'CustomArabic'}";
        src: url("${resolvedArabicUrl}")${isWoff2 ? ' format("woff2")' : ''};
        font-weight: ${arabicCfg.weight || 400};
        font-display: swap;
        unicode-range: ${ARABIC_UNICODE_RANGE};
      }
    `;
    // Keep heavy uncompressed .ttf/.otf fonts off the critical request chain;
    // the preloaded 31KB Cairo-Arabic.woff2 renders immediately until idle swap.
    if (allowDefer && isHeavyUncompressedFont(resolvedArabicUrl)) {
      deferredRules.push(rule);
    } else {
      immediateRules.push(rule);
    }
  }

  const styleId = 'mugiwara-dynamic-fonts';
  const deferredStyleId = 'mugiwara-dynamic-fonts-deferred';
  upsertDynamicFontStyle(styleId, immediateRules.join('\n'));

  if (cancelDeferredFontInject) {
    cancelDeferredFontInject();
    cancelDeferredFontInject = null;
  }

  const nextDeferredText = deferredRules.join('\n');
  if (!nextDeferredText.trim()) {
    upsertDynamicFontStyle(deferredStyleId, '');
  } else if (typeof window !== 'undefined') {
    const injectDeferred = () => {
      cancelDeferredFontInject = null;
      upsertDynamicFontStyle(deferredStyleId, nextDeferredText);
    };
    if (document.readyState === 'complete') {
      cancelDeferredFontInject = scheduleIdleTask(injectDeferred, 1200);
    } else {
      let cancelIdle: (() => void) | null = null;
      const onLoad = () => {
        cancelIdle = scheduleIdleTask(injectDeferred, 1200);
      };
      window.addEventListener('load', onLoad, { once: true });
      cancelDeferredFontInject = () => {
        window.removeEventListener('load', onLoad);
        if (cancelIdle) cancelIdle();
      };
    }
  }

  const fav = document.querySelector('link[rel="icon"]') as HTMLLinkElement | null;
  if (fav && settings.favicon_url) {
    fav.href = settings.favicon_url;
  }
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const initialBootRef = useRef<{ snapshot: StorefrontSnapshot; fromCache: boolean } | null>(null);
  if (initialBootRef.current === null) {
    initialBootRef.current = getInitialStorefrontSnapshot();
  }

  const [snapshot, setSnapshot] = useState<StorefrontSnapshot>(initialBootRef.current.snapshot);
  const [loading, setLoading] = useState(!initialBootRef.current.fromCache);
  const [bootSplashActive, setBootSplashActive] = useState(() => getBootState().splashBlocking);
  const [orderModal, setOrderModal] = useState<OrderModalState>({
    open: false,
    items: [],
  });
  const cartIconRef = useRef<HTMLButtonElement | null>(null);
  const snapshotHashRef = useRef<string>(
    initialBootRef.current.fromCache ? stableHash(initialBootRef.current.snapshot) : ''
  );
  const appliedSettingsHashRef = useRef<string>('');

  useLayoutEffect(() => {
    const initialHash = stableHash(initialBootRef.current!.snapshot.settings);
    if (appliedSettingsHashRef.current !== initialHash) {
      applyDynamicTheme(initialBootRef.current!.snapshot.settings);
      appliedSettingsHashRef.current = initialHash;
    }
  }, []);

  useEffect(() => {
    setBootSplashActive(getBootState().splashBlocking);
    return subscribeBootState(() => {
      setBootSplashActive(getBootState().splashBlocking);
    });
  }, []);

  const refreshStorefront = useCallback(async (signal?: AbortSignal) => {
    try {
      const data = await fetchStorefrontSnapshot(signal);
      if (signal?.aborted) return;

      const nextHash = stableHash(data);
      if (nextHash !== snapshotHashRef.current) {
        snapshotHashRef.current = nextHash;
        setSnapshot(data);
      }

      const nextSettingsHash = stableHash(data.settings);
      if (nextSettingsHash !== appliedSettingsHashRef.current) {
        appliedSettingsHashRef.current = nextSettingsHash;
        applyDynamicTheme(data.settings);
      }
    } catch (err) {
      if (isAbortError(err)) return;
    } finally {
      if (!signal?.aborted) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void refreshStorefront(controller.signal);
    const unsubscribe = subscribeToStorefrontChanges(() => {
      void refreshStorefront();
    });
    const cancelIdleRates = scheduleIdleTask(() => {
      void fetchEnabledWilayas(controller.signal).then((res) => {
        if (!controller.signal.aborted && res.rates.length > 0) {
          setSnapshot((prev) =>
            stableHash(prev.deliveryRates) === stableHash(res.rates)
              ? prev
              : { ...prev, deliveryRates: res.rates }
          );
        }
      });
    }, 1800);
    return () => {
      controller.abort();
      cancelIdleRates();
      unsubscribe();
    };
  }, [refreshStorefront]);

  const openSingleProductOrder = useCallback(
    (
      product: Product,
      qty = 1,
      selectedColor?: ProductColor,
      selectedType?: { type_id: string; name: string; extra: number; image?: string },
      selectedSize?: { name: string; extra: number; image?: string },
      displayImage?: string
    ) => {
      const typeExtra = selectedType ? Math.max(0, Number(selectedType.extra) || 0) : 0;
      const sizeExtra = selectedSize ? Math.max(0, Number(selectedSize.extra) || 0) : 0;
      const extra = typeExtra + sizeExtra;
      setOrderModal({
        open: true,
        items: [
          {
            product_id: product.id,
            qty,
            color: selectedColor?.name,
            color_ar: selectedColor?.name_ar,
            color_hex: selectedColor?.hex,
            type_id: selectedType?.type_id,
            type_name: selectedType?.name,
            ...(selectedSize ? { size: selectedSize.name } : {}),
            extra,
            name: product.name,
            price: product.price + extra,
            image:
              displayImage ||
              selectedSize?.image ||
              selectedType?.image ||
              selectedColor?.image ||
              product.images?.[0],
          },
        ],
        singleProduct: product,
        isDirectOrder: true,
        initialQty: qty,
      });
    },
    []
  );

  const openPuzzleOrder = useCallback(
    (params: {
      cells: PuzzleCell[];
      price: number;
      summary: PuzzleSummary;
    }) => {
      setOrderModal({
        open: true,
        items: [
          {
            kind: 'puzzle',
            qty: 1,
            cells: params.cells,
            name: 'INFINITE PUZZEL',
            price: params.price,
            puzzle_summary: params.summary,
          },
        ],
        singleProduct: undefined,
        isDirectOrder: true,
      });
    },
    []
  );

  const openCartOrder = useCallback((items: OrderItemPayload[]) => {
    setOrderModal({
      open: true,
      items,
      singleProduct: undefined,
      isDirectOrder: false,
    });
  }, []);

  const closeOrderModal = useCallback(() => {
    setOrderModal((prev) => ({ ...prev, open: false }));
  }, []);

  return (
    <StoreContext.Provider
      value={{
        ...snapshot,
        loading,
        bootSplashActive,
        refreshStorefront,
        orderModal,
        openSingleProductOrder,
        openPuzzleOrder,
        openCartOrder,
        closeOrderModal,
        cartIconRef,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
