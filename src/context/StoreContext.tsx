import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import {
  DEFAULT_STORE_SETTINGS,
  DEMO_CATEGORIES,
  DEMO_DELIVERY_RATES,
  DEMO_HERO_SLIDES,
  DEMO_PRODUCTS,
  DEMO_PRODUCT_TYPES,
  DEMO_SECTIONS,
  DEMO_SUB_FILTERS,
} from '../data/demoData';
import {
  fetchStorefrontSnapshot,
  subscribeToStorefrontChanges,
  type StorefrontSnapshot,
} from '../services/storeService';
import type { OrderItemPayload, Product, ProductColor, StoreSettings } from '../types/store';

interface OrderModalState {
  open: boolean;
  items: OrderItemPayload[];
  singleProduct?: Product;
  initialQty?: number;
}

interface StoreContextValue extends StorefrontSnapshot {
  loading: boolean;
  refreshStorefront: () => Promise<void>;
  orderModal: OrderModalState;
  openSingleProductOrder: (product: Product, qty?: number, selectedColor?: ProductColor) => void;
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

export function applyDynamicTheme(settings: StoreSettings) {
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
    url: settings.fonts?.arabic_url || '/fonts/AbdoLogo-Regular.ttf',
  };

  if (latinCfg.family) {
    root.style.setProperty('--font-latin', `"${latinCfg.family}", sans-serif`);
  }
  root.style.setProperty('--font-latin-weight', String(latinCfg.weight || 800));

  if (arabicCfg.family) {
    root.style.setProperty('--font-arabic', `"${arabicCfg.family}", "Cairo", sans-serif`);
  }
  root.style.setProperty('--font-arabic-weight', String(arabicCfg.weight || 400));

  // Google Fonts dynamic loader
  const googleFamilies: string[] = [];
  if (latinCfg.source === 'google' && latinCfg.family) {
    googleFamilies.push(
      `family=${encodeURIComponent(latinCfg.family)}:wght@400;500;600;700;800`
    );
  }
  if (
    arabicCfg.source === 'google' &&
    arabicCfg.family &&
    arabicCfg.family !== 'Abdo Logo'
  ) {
    googleFamilies.push(
      `family=${encodeURIComponent(arabicCfg.family)}:wght@400;500;600;700;800`
    );
  }

  const googleLinkId = 'mugiwara-google-fonts';
  let linkEl = document.getElementById(googleLinkId) as HTMLLinkElement | null;
  if (googleFamilies.length > 0) {
    if (!linkEl) {
      linkEl = document.createElement('link');
      linkEl.id = googleLinkId;
      linkEl.rel = 'stylesheet';
      document.head.appendChild(linkEl);
    }
    linkEl.href = `https://fonts.googleapis.com/css2?${googleFamilies.join('&')}&display=swap`;
  } else if (linkEl) {
    linkEl.remove();
  }

  // Uploaded font @font-face loader
  const styleId = 'mugiwara-dynamic-fonts';
  let styleEl = document.getElementById(styleId) as HTMLStyleElement | null;
  if (!styleEl) {
    styleEl = document.createElement('style');
    styleEl.id = styleId;
    document.head.appendChild(styleEl);
  }
  const rules: string[] = [];
  if (latinCfg.source === 'file' && latinCfg.url) {
    rules.push(`
      @font-face {
        font-family: "${latinCfg.family || 'CustomLatin'}";
        src: url("${latinCfg.url}");
        font-weight: ${latinCfg.weight || 800};
        font-display: swap;
      }
    `);
  }
  if (
    arabicCfg.source === 'file' &&
    arabicCfg.url &&
    arabicCfg.url !== '/fonts/AbdoLogo-Regular.ttf'
  ) {
    rules.push(`
      @font-face {
        font-family: "${arabicCfg.family || 'CustomArabic'}";
        src: url("${arabicCfg.url}");
        font-weight: ${arabicCfg.weight || 400};
        font-display: swap;
      }
    `);
  }
  styleEl.textContent = rules.join('\n');

  const name = settings.store_name || 'MUGIWARA STORE';
  document.title = `${name} | Mugs, Posters & Custom Orders`;
  const fav = document.querySelector('link[rel="icon"]') as HTMLLinkElement | null;
  if (fav && settings.favicon_url) {
    fav.href = settings.favicon_url;
  }
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [snapshot, setSnapshot] = useState<StorefrontSnapshot>({
    settings: DEFAULT_STORE_SETTINGS,
    categories: DEMO_CATEGORIES,
    subFilters: DEMO_SUB_FILTERS,
    productTypes: DEMO_PRODUCT_TYPES,
    sections: DEMO_SECTIONS,
    heroSlides: DEMO_HERO_SLIDES,
    products: DEMO_PRODUCTS,
    deliveryRates: DEMO_DELIVERY_RATES,
    usingDemoFallback: true,
  });
  const [loading, setLoading] = useState(true);
  const [orderModal, setOrderModal] = useState<OrderModalState>({
    open: false,
    items: [],
  });
  const cartIconRef = useRef<HTMLButtonElement | null>(null);

  const refreshStorefront = useCallback(async () => {
    const data = await fetchStorefrontSnapshot();
    setSnapshot(data);
    applyDynamicTheme(data.settings);
    setLoading(false);
  }, []);

  useEffect(() => {
    refreshStorefront();
    const unsubscribe = subscribeToStorefrontChanges(() => {
      refreshStorefront();
    });
    return unsubscribe;
  }, [refreshStorefront]);

  const openSingleProductOrder = useCallback(
    (product: Product, qty = 1, selectedColor?: ProductColor) => {
      setOrderModal({
        open: true,
        items: [
          {
            product_id: product.id,
            qty,
            color: selectedColor?.name,
            color_ar: selectedColor?.name_ar,
            color_hex: selectedColor?.hex,
            name: product.name,
            price: product.price,
            image: selectedColor?.image || product.images?.[0],
          },
        ],
        singleProduct: product,
        initialQty: qty,
      });
    },
    []
  );

  const openCartOrder = useCallback((items: OrderItemPayload[]) => {
    setOrderModal({
      open: true,
      items,
      singleProduct: undefined,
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
        refreshStorefront,
        orderModal,
        openSingleProductOrder,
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
