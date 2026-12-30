import {
  fetchCategorySubFilters,
  fetchSectionCategories,
  fetchSectionHeroSlides,
  fetchSectionProducts,
  fetchSectionProductTypes,
  getCachedCategoryBySlug,
  getCachedProductById,
  getProductById,
  getTrendingProducts,
  resolveCategoryBySlug,
} from '../services/products';
import type { SectionKey } from '../types/store';

const prefetchedRoutes = new Set<string>();
const prefetchedImages = new Set<string>();

function shouldSkipPrefetch(): boolean {
  if (typeof navigator === 'undefined') return true;
  const conn = (navigator as Navigator & {
    connection?: { saveData?: boolean; effectiveType?: string };
  }).connection;
  if (!conn) return false;
  if (conn.saveData) return true;
  if (conn.effectiveType === 'slow-2g' || conn.effectiveType === '2g') return true;
  return false;
}

export function prefetchImageUrl(url?: string | null): void {
  if (typeof window === 'undefined' || !url || shouldSkipPrefetch()) return;
  if (prefetchedImages.has(url)) return;
  prefetchedImages.add(url);
  const img = new window.Image();
  img.decoding = 'async';
  img.src = url;
}

export function prefetchRouteChunk(path: string): void {
  if (!path) return;
  if (path === '/mugs' || path === '/section/mugs') {
    void import('../pages/HomePage');
  } else if (path.startsWith('/product/')) {
    void import('../pages/ProductDetailPage');
  } else if (path === '/custom-order') {
    void import('../pages/CustomOrderPage');
  } else if (path === '/about') {
    void import('../pages/About');
  } else if (path === '/contact') {
    void import('../pages/Contact');
  } else if (
    path === '/puzzle' ||
    path.startsWith('/category/') ||
    path === '/section/poster' ||
    path === '/section/frame'
  ) {
    void import('../pages/CategoryPage');
    if (path === '/puzzle') {
      void import('../components/puzzle/CropModal');
      void import('../components/puzzle/CustomHexWhatsAppModal');
    }
  }
}

export function prefetchRoute(path: string): void {
  if (!path || shouldSkipPrefetch()) return;
  prefetchRouteChunk(path);

  if (prefetchedRoutes.has(path)) return;
  prefetchedRoutes.add(path);

  if (path === '/mugs' || path === '/section/mugs') {
    void Promise.all([
      fetchSectionHeroSlides('mugs').catch(() => {}),
      fetchSectionCategories('mugs').catch(() => {}),
      fetchSectionProductTypes('mugs').catch(() => {}),
      fetchSectionProducts({ section: 'mugs' }).catch(() => {}),
      getTrendingProducts({ section: 'mugs', limit: 8 }).catch(() => {}),
    ]);
    return;
  }

  if (
    path === '/section/poster' ||
    path === '/section/frame' ||
    path === '/puzzle' ||
    path === '/section/puzzle'
  ) {
    const sec: SectionKey =
      path === '/section/poster' || path === '/section/frame' ? 'poster' : 'puzzle';
    void Promise.all([
      fetchSectionHeroSlides(sec).catch(() => {}),
      fetchSectionCategories(sec).catch(() => {}),
      fetchSectionProductTypes(sec).catch(() => {}),
      fetchSectionProducts({ section: sec }).catch(() => {}),
      getTrendingProducts({ section: sec, limit: 8 }).catch(() => {}),
    ]);
    return;
  }

  if (path.startsWith('/category/')) {
    const slug = decodeURIComponent(path.slice('/category/'.length).split('/')[0] || '');
    if (!slug) return;
    const cachedCat = getCachedCategoryBySlug(slug);
    if (cachedCat && cachedCat.section) {
      const sec = cachedCat.section;
      void Promise.all([
        fetchCategorySubFilters(cachedCat.id).catch(() => {}),
        fetchSectionProducts({ section: sec, categoryId: cachedCat.id }).catch(() => {}),
      ]);
      return;
    }
    void resolveCategoryBySlug(slug)
      .then((cat) => {
        if (!cat || !cat.section) return;
        return Promise.all([
          fetchCategorySubFilters(cat.id).catch(() => {}),
          fetchSectionProducts({ section: cat.section, categoryId: cat.id }).catch(() => {}),
        ]);
      })
      .catch(() => {});
    return;
  }

  if (path.startsWith('/product/')) {
    const id = decodeURIComponent(path.slice('/product/'.length).split('/')[0] || '');
    if (!id || getCachedProductById(id)) return;
    void getProductById(id).catch(() => {});
  }
}

export function prefetchCategorySlug(slug: string, section?: SectionKey, categoryId?: string): void {
  if (!slug || shouldSkipPrefetch()) return;
  prefetchRouteChunk(`/category/${slug}`);
  const key = `/category/${slug}`;
  if (prefetchedRoutes.has(key)) return;
  prefetchedRoutes.add(key);

  if (section && categoryId) {
    void Promise.all([
      fetchCategorySubFilters(categoryId).catch(() => {}),
      fetchSectionProducts({ section, categoryId }).catch(() => {}),
    ]);
  } else {
    prefetchRoute(key);
  }
}

export function prefetchProduct(id: string): void {
  if (!id || shouldSkipPrefetch()) return;
  prefetchRoute(`/product/${id}`);
}

export function scheduleIdleTask(fn: () => void, delayMs = 900): () => void {
  if (typeof window === 'undefined') return () => {};
  let cancelled = false;
  let idleId: number | null = null;
  const timerId = window.setTimeout(() => {
    if (cancelled) return;
    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
    };
    if (typeof win.requestIdleCallback === 'function') {
      idleId = win.requestIdleCallback(
        () => {
          idleId = null;
          if (!cancelled) fn();
        },
        { timeout: 1500 }
      );
    } else {
      fn();
    }
  }, delayMs);

  return () => {
    cancelled = true;
    window.clearTimeout(timerId);
    if (idleId !== null) {
      const win = window as Window & { cancelIdleCallback?: (id: number) => void };
      win.cancelIdleCallback?.(idleId);
    }
  };
}
