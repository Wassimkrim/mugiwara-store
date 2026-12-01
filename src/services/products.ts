import { supabase, isSupabaseConfigured } from '../lib/supabase';
import {
  CACHE_TTL,
  createDebouncer,
  dedupeInFlight,
  getCachedData,
  invalidateCacheByPrefix,
  isAbortError,
  isNetworkError,
  removeCachedData,
  scheduleIdleRealtime,
  setCachedData,
} from '../lib/cache';
import {
  DEMO_CATEGORIES,
  DEMO_HERO_SLIDES,
  DEMO_PRODUCTS,
  DEMO_PRODUCT_TYPES,
  DEMO_SUB_FILTERS,
} from '../data/demoData';
import { productMatchesTypeFilter } from '../lib/variants';
import type {
  Category,
  HeroSlide,
  Product,
  ProductType,
  SectionKey,
  SubFilter,
} from '../types/store';

export type { SectionKey };

export interface GetTrendingOptions {
  section: SectionKey;
  categoryId?: string;
  limit?: number;
  signal?: AbortSignal;
}

export interface FetchSectionProductsOptions {
  section: SectionKey;
  categoryId?: string;
  subFilterId?: string | null;
  productTypeId?: string | null;
  search?: string;
  signal?: AbortSignal;
}

export interface ProductStatRow {
  product_id: string;
  name: string;
  images: string[] | null;
  section: SectionKey;
  category_id: string | null;
  is_trending: boolean;
  sort_order: number;
  views: number;
  cart_adds: number;
  total_events: number;
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function buildCategoriesKey(section: SectionKey): string {
  return `categories:${section}`;
}

function buildSlugKey(slug: string): string {
  return `category_slug:${slug.trim()}`;
}

function buildSubFiltersKey(categoryId: string): string {
  return `sub_filters:${categoryId}`;
}

function buildTypesKey(section: SectionKey): string {
  return `product_types:${section}`;
}

function buildProductsCacheKey(section: SectionKey, categoryId?: string): string {
  return categoryId ? `products:${section}:cat:${categoryId}` : `products:${section}`;
}

function buildTrendingCacheKey(section: SectionKey, categoryId?: string, limit = 15): string {
  return `trending:${section}:${categoryId ?? 'none'}:${limit}`;
}

function buildHeroSlidesKey(section: SectionKey): string {
  return `hero_slides:${section}`;
}

function buildProductDetailKey(id: string): string {
  return `product:${id}`;
}

export function getCachedSectionCategories(section: SectionKey): Category[] | null {
  return getCachedData<Category[]>(buildCategoriesKey(section));
}

export function getCachedCategoryBySlug(slug: string): Category | null {
  const clean = slug.trim();
  if (!clean) return null;
  return getCachedData<Category>(buildSlugKey(clean));
}

export function getCachedCategorySubFilters(categoryId: string): SubFilter[] | null {
  if (!categoryId) return null;
  return getCachedData<SubFilter[]>(buildSubFiltersKey(categoryId));
}

export function getCachedSectionProducts(section: SectionKey, categoryId?: string): Product[] | null {
  return getCachedData<Product[]>(buildProductsCacheKey(section, categoryId));
}

export function getCachedTrendingProducts(options: {
  section: SectionKey;
  categoryId?: string;
  limit?: number;
}): Product[] | null {
  const { section, categoryId, limit = 15 } = options;
  return getCachedData<Product[]>(buildTrendingCacheKey(section, categoryId, limit));
}

export function getCachedProductById(id: string): Product | null {
  if (!id) return null;
  return getCachedData<Product>(buildProductDetailKey(id));
}

export function getCachedSectionHeroSlides(section: SectionKey): HeroSlide[] | null {
  const cached = getCachedData<HeroSlide[]>(buildHeroSlidesKey(section));
  if (!cached) return null;
  return filterActiveHeroSlides(cached, section);
}

export function invalidateSectionCache(section: SectionKey, categoryId?: string): void {
  removeCachedData(buildCategoriesKey(section));
  removeCachedData(buildTypesKey(section));
  removeCachedData(buildHeroSlidesKey(section));
  invalidateCacheByPrefix(`products:${section}`);
  invalidateCacheByPrefix(`trending:${section}:`);
  invalidateCacheByPrefix('product:');
  invalidateCacheByPrefix('category_slug:');
  if (categoryId) {
    removeCachedData(buildSubFiltersKey(categoryId));
  } else {
    invalidateCacheByPrefix('sub_filters:');
  }
}

/**
 * Defensive guard after every product fetch:
 * drops any product whose section differs from expectedSection
 * (or whose category_id differs when expectedCategoryId is set).
 */
export function guardSectionProducts(
  rows: Product[],
  expectedSection: SectionKey,
  expectedCategoryId?: string
): Product[] {
  const clean: Product[] = [];
  for (const p of rows) {
    if (!p || p.section !== expectedSection) {
      console.error('section leak', p?.id);
      continue;
    }
    if (expectedCategoryId && p.category_id !== expectedCategoryId) {
      console.error('section leak', p?.id);
      continue;
    }
    clean.push(p);
  }
  return clean;
}

export async function fetchSectionCategories(
  section: SectionKey,
  signal?: AbortSignal
): Promise<Category[]> {
  const key = buildCategoriesKey(section);
  if (!isSupabaseConfigured || !supabase) {
    const list = DEMO_CATEGORIES.filter((c) => c.section === section && c.active !== false).sort(
      (a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0)
    );
    setCachedData(key, list, CACHE_TTL.STATIC);
    return list;
  }

  return dedupeInFlight<Category[]>(
    key,
    async (internalSignal) => {
      const { data, error } = await supabase
        .from('categories')
        .select('*')
        .eq('section', section)
        .eq('active', true)
        .order('sort_order', { ascending: true })
        .abortSignal(internalSignal);

      if (error) {
        if (!isAbortError(error)) {
          if (isNetworkError(error)) {
            console.warn(`[Supabase categories(${section}) network fallback]`, error.message);
          } else {
            console.error(`[Supabase categories(${section}) Error]`, error.message);
          }
        }
        return getCachedData<Category[]>(key) || [];
      }

      const clean = ((data as Category[]) || []).filter(
        (c) => c.section === section && c.active !== false
      );
      setCachedData(key, clean, CACHE_TTL.STATIC);
      for (const c of clean) {
        if (c.slug) {
          setCachedData(buildSlugKey(c.slug), c, CACHE_TTL.STATIC);
        }
      }
      return clean;
    },
    signal
  );
}

export async function resolveCategoryBySlug(
  slug: string,
  signal?: AbortSignal
): Promise<Category | null> {
  const cleanSlug = slug.trim();
  if (!cleanSlug) return null;
  const key = buildSlugKey(cleanSlug);

  if (!isSupabaseConfigured || !supabase) {
    const found =
      DEMO_CATEGORIES.find((c) => c.slug === cleanSlug && c.active !== false) || null;
    if (found) setCachedData(key, found, CACHE_TTL.STATIC);
    return found;
  }

  return dedupeInFlight<Category | null>(
    key,
    async (internalSignal) => {
      const { data, error } = await supabase
        .from('categories')
        .select('*')
        .eq('slug', cleanSlug)
        .eq('active', true)
        .abortSignal(internalSignal)
        .maybeSingle();

      if (error) {
        if (!isAbortError(error)) {
          if (isNetworkError(error)) {
            console.warn(`[Supabase resolveCategoryBySlug(${cleanSlug}) network fallback]`, error.message);
          } else {
            console.error(`[Supabase resolveCategoryBySlug(${cleanSlug}) Error]`, error.message);
          }
        }
        return getCachedData<Category>(key);
      }

      const cat = (data as Category | null) || null;
      if (cat) {
        setCachedData(key, cat, CACHE_TTL.STATIC);
      } else {
        removeCachedData(key);
      }
      return cat;
    },
    signal
  );
}

export async function fetchCategorySubFilters(
  categoryId: string,
  signal?: AbortSignal
): Promise<SubFilter[]> {
  if (!categoryId) return [];
  const key = buildSubFiltersKey(categoryId);

  if (!isSupabaseConfigured || !supabase) {
    const list = DEMO_SUB_FILTERS.filter((sf) => sf.category_id === categoryId).sort(
      (a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0)
    );
    setCachedData(key, list, CACHE_TTL.STATIC);
    return list;
  }

  return dedupeInFlight<SubFilter[]>(
    key,
    async (internalSignal) => {
      const { data, error } = await supabase
        .from('sub_filters')
        .select('*')
        .eq('category_id', categoryId)
        .order('sort_order', { ascending: true })
        .abortSignal(internalSignal);

      if (error) {
        if (!isAbortError(error)) {
          if (isNetworkError(error)) {
            console.warn(`[Supabase sub_filters(${categoryId}) network fallback]`, error.message);
          } else {
            console.error(`[Supabase sub_filters(${categoryId}) Error]`, error.message);
          }
        }
        return getCachedData<SubFilter[]>(key) || [];
      }

      const clean = ((data as SubFilter[]) || []).filter((sf) => sf.category_id === categoryId);
      setCachedData(key, clean, CACHE_TTL.STATIC);
      return clean;
    },
    signal
  );
}

export async function fetchSectionProductTypes(
  section: SectionKey,
  signal?: AbortSignal
): Promise<ProductType[]> {
  const key = buildTypesKey(section);
  if (section === 'puzzle') {
    setCachedData(key, [], CACHE_TTL.STATIC);
    return [];
  }

  if (!isSupabaseConfigured || !supabase) {
    const list = DEMO_PRODUCT_TYPES.filter(
      (pt) => pt.section === section && pt.active !== false
    ).sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
    setCachedData(key, list, CACHE_TTL.STATIC);
    return list;
  }

  return dedupeInFlight<ProductType[]>(
    key,
    async (internalSignal) => {
      const { data, error } = await supabase
        .from('product_types')
        .select('*')
        .eq('section', section)
        .eq('active', true)
        .order('sort_order', { ascending: true })
        .abortSignal(internalSignal);

      if (error) {
        if (!isAbortError(error)) {
          if (isNetworkError(error)) {
            console.warn(`[Supabase product_types(${section}) network fallback]`, error.message);
          } else {
            console.error(`[Supabase product_types(${section}) Error]`, error.message);
          }
        }
        return getCachedData<ProductType[]>(key) || [];
      }

      const clean = ((data as ProductType[]) || []).filter(
        (pt) => pt.section === section && pt.active !== false
      );
      setCachedData(key, clean, CACHE_TTL.STATIC);
      return clean;
    },
    signal
  );
}

export function getCachedSectionProductTypes(section: SectionKey): ProductType[] {
  return getCachedData<ProductType[]>(buildTypesKey(section)) || [];
}

export async function fetchSectionProducts(
  options: FetchSectionProductsOptions
): Promise<Product[]> {
  const { section, categoryId, subFilterId, productTypeId, search, signal } = options;

  let baseList: Product[];
  const cacheKey = buildProductsCacheKey(section, categoryId);

  if (!isSupabaseConfigured || !supabase) {
    const raw = DEMO_PRODUCTS.filter((p) => {
      if (p.active === false) return false;
      if (p.section !== section) return false;
      if (categoryId && p.category_id !== categoryId) return false;
      return true;
    });
    baseList = guardSectionProducts(raw, section, categoryId);
    setCachedData(cacheKey, baseList, CACHE_TTL.DYNAMIC);
  } else {
    baseList = await dedupeInFlight<Product[]>(
      cacheKey,
      async (internalSignal) => {
        let query = supabase
          .from('products')
          .select('*')
          .eq('section', section)
          .eq('active', true)
          .order('sort_order', { ascending: true })
          .abortSignal(internalSignal);

        if (categoryId) {
          query = query.eq('category_id', categoryId);
        }

        const { data, error } = await query;
        if (error) {
          if (!isAbortError(error)) {
            if (isNetworkError(error)) {
              console.warn(`[Supabase products(${cacheKey}) network fallback]`, error.message);
            } else {
              console.error(`[Supabase products(${cacheKey}) Error]`, error.message);
            }
          }
          return getCachedData<Product[]>(cacheKey) || [];
        }

        const guarded = guardSectionProducts((data as Product[]) || [], section, categoryId);
        setCachedData(cacheKey, guarded, CACHE_TTL.DYNAMIC);
        return guarded;
      },
      signal
    );
  }

  const q = search?.trim().toLowerCase() || '';
  return baseList.filter((p) => {
    if (subFilterId && p.sub_filter_id !== subFilterId) return false;
    if (productTypeId && !productMatchesTypeFilter(p, productTypeId)) return false;
    if (q && !p.name.toLowerCase().includes(q)) return false;
    return true;
  });
}

export async function searchProducts(options: {
  section: SectionKey;
  query: string;
  categoryId?: string;
}): Promise<Product[]> {
  return fetchSectionProducts({
    section: options.section,
    categoryId: options.categoryId,
    search: options.query,
  });
}

/**
 * Fetches trending products strictly via the Postgres RPC `get_trending`.
 * Section is REQUIRED. Guards returned rows against section/category leaks.
 */
export async function getTrendingProducts(options: GetTrendingOptions): Promise<Product[]> {
  const { section, categoryId, limit = 15, signal } = options;
  const cacheKey = buildTrendingCacheKey(section, categoryId, limit);
  const isDemoCategory = Boolean(categoryId && !UUID_REGEX.test(categoryId));

  if (!isSupabaseConfigured || !supabase || isDemoCategory) {
    const demo = DEMO_PRODUCTS.filter((p) => {
      if (!p.active) return false;
      if (p.section !== section) return false;
      if (categoryId && p.category_id !== categoryId) return false;
      return true;
    }).slice(0, limit);
    const clean = guardSectionProducts(demo, section, categoryId);
    setCachedData(cacheKey, clean, CACHE_TTL.DYNAMIC);
    return clean;
  }

  return dedupeInFlight<Product[]>(
    cacheKey,
    async (internalSignal) => {
      const { data, error } = await supabase
        .rpc('get_trending', {
          p_section: section,
          p_category: categoryId ?? null,
          p_limit: limit,
        })
        .abortSignal(internalSignal);

      if (error || !Array.isArray(data)) {
        return getCachedData<Product[]>(cacheKey) || [];
      }

      const clean = guardSectionProducts(data as Product[], section, categoryId);
      setCachedData(cacheKey, clean, CACHE_TTL.DYNAMIC);
      return clean;
    },
    signal
  );
}

/**
 * "MAY YOU LIKE": same section AND same category (excluding itself);
 * if fewer than `limit` (default 9), completes with products of the SAME SECTION only.
 */
export async function fetchMayYouLikeProducts(options: {
  section: SectionKey;
  categoryId: string;
  excludeProductId: string;
  limit?: number;
  signal?: AbortSignal;
}): Promise<Product[]> {
  const { section, categoryId, excludeProductId, limit = 9, signal } = options;
  const sectionProducts = await fetchSectionProducts({ section, signal });
  const eligible = sectionProducts.filter((p) => p.id !== excludeProductId);
  const sameCategory = eligible.filter((p) => p.category_id === categoryId);
  if (sameCategory.length >= limit) {
    return sameCategory;
  }
  const sameSectionRest = eligible.filter((p) => p.category_id !== categoryId);
  return [...sameCategory, ...sameSectionRest.slice(0, Math.max(0, limit - sameCategory.length))];
}

/**
 * Fetches a single active product by ID (exception allowed by Phase 1 spec).
 */
export async function getProductById(id: string, signal?: AbortSignal): Promise<Product | null> {
  if (!id) return null;
  const key = buildProductDetailKey(id);

  if (!isSupabaseConfigured || !supabase) {
    const found = DEMO_PRODUCTS.find((p) => p.id === id && p.active !== false) || null;
    if (found) setCachedData(key, found, CACHE_TTL.DYNAMIC);
    return found;
  }

  return dedupeInFlight<Product | null>(
    key,
    async (internalSignal) => {
      const { data, error } = await supabase
        .from('products')
        .select('*')
        .eq('id', id)
        .eq('active', true)
        .abortSignal(internalSignal)
        .maybeSingle();

      if (error) {
        if (!isAbortError(error)) {
          if (isNetworkError(error)) {
            console.warn(`[Supabase getProductById(${id}) network fallback]`, error.message);
          } else {
            console.error(`[Supabase getProductById(${id}) Error]`, error.message);
          }
        }
        return getCachedData<Product>(key);
      }

      const prod = (data as Product | null) || null;
      if (prod) {
        setCachedData(key, prod, CACHE_TTL.DYNAMIC);
      } else {
        removeCachedData(key);
      }
      return prod;
    },
    signal
  );
}

/**
 * Fetches specific products by IDs (used only by CartDrawer for puzzle mini previews).
 */
export async function fetchProductsByIds(ids: string[]): Promise<Product[]> {
  const uniqueIds = Array.from(new Set(ids.filter(Boolean)));
  if (uniqueIds.length === 0) return [];

  if (!isSupabaseConfigured || !supabase) {
    return DEMO_PRODUCTS.filter((p) => uniqueIds.includes(p.id));
  }

  const { data, error } = await supabase.from('products').select('*').in('id', uniqueIds);
  if (error) {
    if (!isAbortError(error)) {
      if (isNetworkError(error)) {
        console.warn('[Supabase fetchProductsByIds network fallback]', error.message);
      } else {
        console.error('[Supabase fetchProductsByIds Error]', error.message);
      }
    }
    return [];
  }
  return (data as Product[]) || [];
}

/**
 * Section- and category-scoped Realtime subscription.
 * Deferred until after first render and debounced 500ms; never refetches on SUBSCRIBED.
 */
export function subscribeToSectionChanges(options: {
  section: SectionKey;
  categoryId?: string;
  onUpdate: () => void;
}): () => void {
  if (!isSupabaseConfigured || !supabase) return () => {};

  const { section, categoryId, onUpdate } = options;
  const channelName = categoryId
    ? `section-${section}-cat-${categoryId}`
    : `section-${section}`;

  const debouncer = createDebouncer(() => {
    invalidateSectionCache(section, categoryId);
    onUpdate();
  }, 500);

  const cancelIdle = scheduleIdleRealtime(() => {
    if (!supabase) return () => {};
    const channel = supabase.channel(channelName);

    const productsFilter = categoryId
      ? `category_id=eq.${categoryId}`
      : `section=eq.${section}`;
    channel.on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'products', filter: productsFilter },
      () => debouncer.trigger()
    );

    channel.on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'categories', filter: `section=eq.${section}` },
      () => debouncer.trigger()
    );

    if (section === 'mugs' || section === 'poster') {
      channel.on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'product_types', filter: `section=eq.${section}` },
        () => debouncer.trigger()
      );
    }

    if (categoryId) {
      channel.on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'sub_filters', filter: `category_id=eq.${categoryId}` },
        () => debouncer.trigger()
      );
    }

    channel.subscribe();

    return () => {
      supabase?.removeChannel(channel);
    };
  }, 1000);

  return () => {
    debouncer.cancel();
    cancelIdle();
  };
}

function filterActiveHeroSlides(slides: HeroSlide[], section: SectionKey): HeroSlide[] {
  const now = Date.now();
  return slides
    .filter((s) => {
      if (!s || !s.active) return false;
      const slideSection: SectionKey = s.section || 'mugs';
      if (slideSection !== section) return false;
      if (s.starts_at && new Date(s.starts_at).getTime() > now) return false;
      if (s.ends_at && new Date(s.ends_at).getTime() < now) return false;
      return true;
    })
    .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
}

export async function fetchSectionHeroSlides(
  section: SectionKey,
  signal?: AbortSignal
): Promise<HeroSlide[]> {
  const key = buildHeroSlidesKey(section);
  if (!isSupabaseConfigured || !supabase) {
    const demo = filterActiveHeroSlides(DEMO_HERO_SLIDES, section);
    setCachedData(key, demo, CACHE_TTL.DYNAMIC);
    return demo;
  }

  return dedupeInFlight<HeroSlide[]>(
    key,
    async (internalSignal) => {
      const { data, error } = await supabase
        .from('hero_slides')
        .select('*')
        .eq('section', section)
        .eq('active', true)
        .order('sort_order', { ascending: true })
        .abortSignal(internalSignal);

      if (error) {
        if (!isAbortError(error)) {
          if (isNetworkError(error)) {
            console.warn(`[Supabase hero_slides(${section}) network fallback]`, error.message);
          } else {
            console.error(`[Supabase hero_slides(${section}) Error]`, error.message);
          }
        }
        return getCachedData<HeroSlide[]>(key) || [];
      }

      const raw = (data as HeroSlide[]) || [];
      const clean = filterActiveHeroSlides(raw, section);
      setCachedData(key, clean, CACHE_TTL.DYNAMIC);
      return clean;
    },
    signal
  );
}

export function subscribeToSectionHeroSlides(
  section: SectionKey,
  onUpdate: () => void
): () => void {
  if (!isSupabaseConfigured || !supabase) return () => {};

  const debouncer = createDebouncer(() => {
    removeCachedData(buildHeroSlidesKey(section));
    onUpdate();
  }, 500);

  const cancelIdle = scheduleIdleRealtime(() => {
    if (!supabase) return () => {};
    const channel = supabase.channel(`hero-slides-${section}`);
    channel.on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'hero_slides', filter: `section=eq.${section}` },
      () => debouncer.trigger()
    );
    channel.subscribe();

    return () => {
      supabase?.removeChannel(channel);
    };
  }, 1000);

  return () => {
    debouncer.cancel();
    cancelIdle();
  };
}

const ADMIN_BYPASS_KEY = 'mgw_admin_active';
let inMemoryAdminBypass = false;

export function setAdminTrackingBypass(isAdmin: boolean) {
  inMemoryAdminBypass = isAdmin;
  if (typeof window !== 'undefined') {
    try {
      if (isAdmin) {
        window.localStorage.setItem(ADMIN_BYPASS_KEY, '1');
      } else {
        window.localStorage.removeItem(ADMIN_BYPASS_KEY);
      }
    } catch {
      // Ignore storage errors
    }
  }
}

function isAdminSessionActiveSync(): boolean {
  if (inMemoryAdminBypass) return true;
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(ADMIN_BYPASS_KEY) === '1';
  } catch {
    return false;
  }
}

/**
 * Fire-and-forget tracking for product 'view' or 'cart' events.
 * Enforces max 1 view and 1 cart event per product per browser session.
 * Zero auth/admin requests executed on shop pages.
 */
export function trackProductEvent(
  productId: string,
  eventType: 'view' | 'cart'
): void {
  if (!productId || !UUID_REGEX.test(productId) || !isSupabaseConfigured || !supabase) return;
  if (isAdminSessionActiveSync()) return;

  const storageKey = `mgw_evt_${eventType}_${productId}`;
  try {
    if (sessionStorage.getItem(storageKey)) {
      return;
    }
    sessionStorage.setItem(storageKey, '1');
  } catch {
    // Ignore sessionStorage access issues
  }

  void Promise.resolve(
    supabase.rpc('track_product_event', {
      p_id: productId,
      p_type: eventType,
    })
  ).catch(() => {
    // Fire-and-forget: silently ignore errors
  });
}

/**
 * Admin-only stats query via Postgres RPC `admin_product_stats(p_days)`.
 */
export async function fetchAdminProductStats(days: number): Promise<ProductStatRow[]> {
  if (!isSupabaseConfigured || !supabase) return [];

  const { data, error } = await supabase.rpc('admin_product_stats', {
    p_days: days,
  });

  if (error || !Array.isArray(data)) {
    throw new Error(error?.message || 'تعذر تحميل إحصائيات المنتجات');
  }

  return (data as Array<Record<string, unknown>>).map((row) => ({
    product_id: String(row.product_id || row.id || ''),
    name: String(row.name || ''),
    images: Array.isArray(row.images) ? (row.images as string[]) : [],
    section: (row.section as SectionKey) || 'mugs',
    category_id: row.category_id ? String(row.category_id) : null,
    is_trending: Boolean(row.is_trending),
    sort_order: Number(row.sort_order ?? 1),
    views: Number(row.views ?? 0),
    cart_adds: Number(row.cart_adds ?? row.carts ?? 0),
    total_events: Number(
      row.total_events ??
        row.total ??
        Number(row.views ?? 0) + Number(row.cart_adds ?? row.carts ?? 0)
    ),
  }));
}
