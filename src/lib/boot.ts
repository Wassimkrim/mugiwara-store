import { hasCachedData } from './cache';
import { optimizeStorageUrl } from './media';
import { printBootPerfSummary, recordSplashHidden } from './perf';
import { prefetchImageUrl } from './prefetch';
import {
  fetchStorefrontSnapshot,
  hasCachedStorefrontSnapshot,
} from '../services/storeService';
import {
  fetchCategorySubFilters,
  fetchMayYouLikeProducts,
  fetchSectionCategories,
  fetchSectionHeroSlides,
  fetchSectionProducts,
  fetchSectionProductTypes,
  getCachedCategoryBySlug,
  getCachedProductById,
  getCachedSectionCategories,
  getCachedSectionHeroSlides,
  getCachedSectionProducts,
  getProductById,
  getTrendingProducts,
  resolveCategoryBySlug,
} from '../services/products';
import type { SectionKey } from '../types/store';

export const SPLASH_SESSION_KEY = 'mgw_splash_seen';
export const BOOT_MIN_SPLASH_MS = 0;
export const BOOT_MAX_SPLASH_MS = 90;
export const BOOT_EXIT_FADE_MS = 50;

interface BootState {
  started: boolean;
  startedAt: number;
  pathname: string;
  isAdminRoute: boolean;
  splashSeenInSession: boolean;
  warmCache: boolean;
  criticalReady: boolean;
  splashBlocking: boolean;
}

function readSplashSeen(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    return Boolean(window.sessionStorage.getItem(SPLASH_SESSION_KEY));
  } catch {
    return false;
  }
}

export function markSplashSeenInSession(): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(SPLASH_SESSION_KEY, '1');
  } catch {
    // Ignore storage errors
  }
}

function hasWarmCacheForRoute(pathname: string): boolean {
  if (!hasCachedStorefrontSnapshot()) return false;
  if (pathname.startsWith('/admin')) return true;

  if (pathname === '/' || pathname === '/sections') {
    return true;
  }

  if (pathname === '/mugs' || pathname === '/section/mugs') {
    return (
      getCachedSectionHeroSlides('mugs') !== null &&
      getCachedSectionCategories('mugs') !== null &&
      hasCachedData('product_types:mugs')
    );
  }

  if (
    pathname === '/section/poster' ||
    pathname === '/section/frame' ||
    pathname === '/puzzle' ||
    pathname === '/section/puzzle'
  ) {
    const sec: SectionKey =
      pathname === '/section/poster' || pathname === '/section/frame' ? 'poster' : 'puzzle';
    return (
      getCachedSectionCategories(sec) !== null &&
      getCachedSectionProducts(sec) !== null
    );
  }

  if (pathname.startsWith('/category/')) {
    const slug = decodeURIComponent(pathname.slice('/category/'.length).split('/')[0] || '');
    if (!slug) return false;
    const cat = getCachedCategoryBySlug(slug);
    if (!cat || !cat.section) return false;
    return (
      getCachedSectionCategories(cat.section) !== null &&
      getCachedSectionProducts(cat.section, cat.id) !== null
    );
  }

  if (pathname.startsWith('/product/')) {
    const id = decodeURIComponent(pathname.slice('/product/'.length).split('/')[0] || '');
    if (!id) return false;
    return getCachedProductById(id) !== null;
  }

  return true;
}

async function preloadRouteCriticalData(pathname: string): Promise<void> {
  if (pathname.startsWith('/admin')) return;

  if (pathname === '/' || pathname === '/sections') {
    // Critical for "/" is the 4 section cards + settings, fetched by fetchStorefrontSnapshot()
    return;
  }

  if (pathname === '/mugs' || pathname === '/section/mugs') {
    await Promise.all([
      fetchSectionHeroSlides('mugs'),
      fetchSectionCategories('mugs'),
      fetchSectionProductTypes('mugs'),
      fetchSectionProducts({ section: 'mugs' }),
      getTrendingProducts({ section: 'mugs', limit: 8 }),
    ]);
    return;
  }

  if (
    pathname === '/section/poster' ||
    pathname === '/section/frame' ||
    pathname === '/puzzle' ||
    pathname === '/section/puzzle'
  ) {
    const sec: SectionKey =
      pathname === '/section/poster' || pathname === '/section/frame' ? 'poster' : 'puzzle';
    await Promise.all([
      fetchSectionHeroSlides(sec),
      fetchSectionCategories(sec),
      fetchSectionProductTypes(sec),
      fetchSectionProducts({ section: sec }),
      getTrendingProducts({ section: sec, limit: 8 }),
    ]);
    return;
  }

  if (pathname.startsWith('/category/')) {
    const slug = decodeURIComponent(pathname.slice('/category/'.length).split('/')[0] || '');
    if (!slug) return;
    const cachedCat = getCachedCategoryBySlug(slug);
    if (cachedCat && cachedCat.section) {
      const catSection = cachedCat.section;
      await Promise.all([
        resolveCategoryBySlug(slug),
        fetchSectionCategories(catSection),
        fetchCategorySubFilters(cachedCat.id),
        fetchSectionProductTypes(catSection),
        fetchSectionProducts({ section: catSection, categoryId: cachedCat.id }),
        getTrendingProducts({ section: catSection, categoryId: cachedCat.id, limit: 8 }),
      ]);
      return;
    }

    const resolved = await resolveCategoryBySlug(slug);
    if (!resolved || resolved.active === false || !resolved.section) return;
    const catSection = resolved.section;
    await Promise.all([
      fetchSectionCategories(catSection),
      fetchCategorySubFilters(resolved.id),
      fetchSectionProductTypes(catSection),
      fetchSectionProducts({ section: catSection, categoryId: resolved.id }),
      getTrendingProducts({ section: catSection, categoryId: resolved.id, limit: 8 }),
    ]);
    return;
  }

  if (pathname.startsWith('/product/')) {
    const id = decodeURIComponent(pathname.slice('/product/'.length).split('/')[0] || '');
    if (!id) return;
    const cachedProd = getCachedProductById(id);
    if (cachedProd) {
      await Promise.all([
        getProductById(id),
        fetchSectionProductTypes(cachedProd.section),
        fetchMayYouLikeProducts({
          section: cachedProd.section,
          categoryId: cachedProd.category_id,
          excludeProductId: cachedProd.id,
          limit: 9,
        }),
      ]);
      return;
    }
    const found = await getProductById(id);
    if (!found || found.active === false) return;
    await Promise.all([
      fetchSectionProductTypes(found.section),
      fetchMayYouLikeProducts({
        section: found.section,
        categoryId: found.category_id,
        excludeProductId: found.id,
        limit: 9,
      }),
    ]);
  }
}

const initialPath =
  typeof window !== 'undefined' ? window.location.pathname : '/';
const initialSplashSeen = readSplashSeen();
const initialIsAdmin = initialPath.startsWith('/admin');
const initialWarmCache = hasWarmCacheForRoute(initialPath);

const state: BootState = {
  started: false,
  startedAt: typeof performance !== 'undefined' ? performance.now() : Date.now(),
  pathname: initialPath,
  isAdminRoute: initialIsAdmin,
  splashSeenInSession: initialSplashSeen,
  warmCache: initialWarmCache,
  criticalReady: initialIsAdmin || initialWarmCache,
  splashBlocking: !initialIsAdmin && !initialSplashSeen,
};

const listeners = new Set<() => void>();

function notifyListeners() {
  for (const listener of Array.from(listeners)) {
    listener();
  }
}

export function getBootState(): BootState {
  return state;
}

export function subscribeBootState(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function finishBootSplash(): void {
  if (!state.splashBlocking) return;
  state.splashBlocking = false;
  markSplashSeenInSession();
  recordSplashHidden();
  printBootPerfSummary();
  notifyListeners();
}

export function startAppBoot(pathname = initialPath): void {
  if (state.started) return;
  state.started = true;
  state.startedAt = typeof performance !== 'undefined' ? performance.now() : Date.now();
  state.pathname = pathname;
  state.isAdminRoute = pathname.startsWith('/admin');

  if (state.isAdminRoute || state.splashSeenInSession) {
    state.splashBlocking = false;
    state.criticalReady = true;
    recordSplashHidden();
    if (typeof document !== 'undefined') {
      const nativeSplash = document.getElementById('native-splash');
      nativeSplash?.remove();
    }
  }

  if (state.isAdminRoute) {
    // Admin lazy module loads its own data & auth; do not preload storefront snapshot aggressively
    void fetchStorefrontSnapshot().catch(() => {});
    return;
  }

  // Kick off settings + route critical data strictly in parallel BEFORE React mounts
  void Promise.all([
    fetchStorefrontSnapshot()
      .then((snap) => {
        if (snap?.sections && (pathname === '/' || pathname === '/sections')) {
          snap.sections.slice(0, 4).forEach((sec) => {
            if (sec.image_url) {
              prefetchImageUrl(optimizeStorageUrl(sec.image_url, { width: 800, quality: 78 }));
            }
          });
        }
        return snap;
      })
      .catch(() => null),
    preloadRouteCriticalData(pathname).catch(() => null),
  ]).finally(() => {
    if (!state.criticalReady) {
      state.criticalReady = true;
      notifyListeners();
    }
    if (!state.splashBlocking) {
      printBootPerfSummary();
    }
  });
}
