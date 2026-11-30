import { supabase, isSupabaseConfigured } from '../lib/supabase';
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
}

export interface FetchSectionProductsOptions {
  section: SectionKey;
  categoryId?: string;
  subFilterId?: string | null;
  productTypeId?: string | null;
  search?: string;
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

// Section- and category-scoped caches (never a global "all products" cache)
const categoriesCache = new Map<SectionKey, Category[]>();
const categorySlugCache = new Map<string, Category | null>();
const subFiltersCache = new Map<string, SubFilter[]>();
const productTypesCache = new Map<SectionKey, ProductType[]>();
const productsCache = new Map<string, Product[]>();
const trendingCache = new Map<string, Product[]>();
const heroSlidesCache = new Map<SectionKey, HeroSlide[]>();

function buildProductsCacheKey(section: SectionKey, categoryId?: string): string {
  return categoryId ? `products:${section}:cat:${categoryId}` : `products:${section}`;
}

export function invalidateSectionCache(section: SectionKey, categoryId?: string): void {
  categoriesCache.delete(section);
  productTypesCache.delete(section);
  heroSlidesCache.delete(section);
  productsCache.delete(`products:${section}`);
  if (categoryId) {
    productsCache.delete(`products:${section}:cat:${categoryId}`);
    subFiltersCache.delete(categoryId);
  }
  for (const key of productsCache.keys()) {
    if (key.startsWith(`products:${section}`)) {
      productsCache.delete(key);
    }
  }
  for (const key of trendingCache.keys()) {
    if (key.startsWith(`trending:${section}:`)) {
      trendingCache.delete(key);
    }
  }
  for (const [slug, cat] of categorySlugCache.entries()) {
    if (!cat || cat.section === section) {
      categorySlugCache.delete(slug);
    }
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

export async function fetchSectionCategories(section: SectionKey): Promise<Category[]> {
  if (!isSupabaseConfigured || !supabase) {
    const list = DEMO_CATEGORIES.filter((c) => c.section === section && c.active !== false).sort(
      (a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0)
    );
    categoriesCache.set(section, list);
    return list;
  }

  const { data, error } = await supabase
    .from('categories')
    .select('*')
    .eq('section', section)
    .eq('active', true)
    .order('sort_order', { ascending: true });

  if (error) {
    console.error(`[Supabase categories(${section}) Error]`, error.message);
    return categoriesCache.get(section) || [];
  }

  const clean = ((data as Category[]) || []).filter(
    (c) => c.section === section && c.active !== false
  );
  categoriesCache.set(section, clean);
  return clean;
}

export async function resolveCategoryBySlug(slug: string): Promise<Category | null> {
  const cleanSlug = slug.trim();
  if (!cleanSlug) return null;

  if (!isSupabaseConfigured || !supabase) {
    const found =
      DEMO_CATEGORIES.find((c) => c.slug === cleanSlug && c.active !== false) || null;
    categorySlugCache.set(cleanSlug, found);
    return found;
  }

  const { data, error } = await supabase
    .from('categories')
    .select('*')
    .eq('slug', cleanSlug)
    .eq('active', true)
    .maybeSingle();

  if (error) {
    console.error(`[Supabase resolveCategoryBySlug(${cleanSlug}) Error]`, error.message);
    return categorySlugCache.get(cleanSlug) ?? null;
  }

  const cat = (data as Category | null) || null;
  categorySlugCache.set(cleanSlug, cat);
  return cat;
}

export async function fetchCategorySubFilters(categoryId: string): Promise<SubFilter[]> {
  if (!categoryId) return [];

  if (!isSupabaseConfigured || !supabase) {
    const list = DEMO_SUB_FILTERS.filter((sf) => sf.category_id === categoryId).sort(
      (a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0)
    );
    subFiltersCache.set(categoryId, list);
    return list;
  }

  const { data, error } = await supabase
    .from('sub_filters')
    .select('*')
    .eq('category_id', categoryId)
    .order('sort_order', { ascending: true });

  if (error) {
    console.error(`[Supabase sub_filters(${categoryId}) Error]`, error.message);
    return subFiltersCache.get(categoryId) || [];
  }

  const clean = ((data as SubFilter[]) || []).filter((sf) => sf.category_id === categoryId);
  subFiltersCache.set(categoryId, clean);
  return clean;
}

export async function fetchSectionProductTypes(section: SectionKey): Promise<ProductType[]> {
  if (section === 'puzzle') {
    productTypesCache.set('puzzle', []);
    return [];
  }

  if (!isSupabaseConfigured || !supabase) {
    const list = DEMO_PRODUCT_TYPES.filter(
      (pt) => pt.section === section && pt.active !== false
    ).sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
    productTypesCache.set(section, list);
    return list;
  }

  const { data, error } = await supabase
    .from('product_types')
    .select('*')
    .eq('section', section)
    .eq('active', true)
    .order('sort_order', { ascending: true });

  if (error) {
    console.error(`[Supabase product_types(${section}) Error]`, error.message);
    return productTypesCache.get(section) || [];
  }

  const clean = ((data as ProductType[]) || []).filter(
    (pt) => pt.section === section && pt.active !== false
  );
  productTypesCache.set(section, clean);
  return clean;
}

export function getCachedSectionProductTypes(section: SectionKey): ProductType[] {
  return productTypesCache.get(section) || [];
}

export async function fetchSectionProducts(
  options: FetchSectionProductsOptions
): Promise<Product[]> {
  const { section, categoryId, subFilterId, productTypeId, search } = options;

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
    productsCache.set(cacheKey, baseList);
  } else {
    let query = supabase
      .from('products')
      .select('*')
      .eq('section', section)
      .eq('active', true)
      .order('sort_order', { ascending: true });

    if (categoryId) {
      query = query.eq('category_id', categoryId);
    }

    const { data, error } = await query;
    if (error) {
      console.error(`[Supabase products(${cacheKey}) Error]`, error.message);
      baseList = productsCache.get(cacheKey) || [];
    } else {
      baseList = guardSectionProducts((data as Product[]) || [], section, categoryId);
      productsCache.set(cacheKey, baseList);
    }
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
  const { section, categoryId, limit = 15 } = options;
  const cacheKey = `trending:${section}:${categoryId ?? 'none'}:${limit}`;
  const isDemoCategory = Boolean(categoryId && !UUID_REGEX.test(categoryId));

  if (!isSupabaseConfigured || !supabase || isDemoCategory) {
    const demo = DEMO_PRODUCTS.filter((p) => {
      if (!p.active) return false;
      if (p.section !== section) return false;
      if (categoryId && p.category_id !== categoryId) return false;
      return true;
    }).slice(0, limit);
    const clean = guardSectionProducts(demo, section, categoryId);
    trendingCache.set(cacheKey, clean);
    return clean;
  }

  const { data, error } = await supabase.rpc('get_trending', {
    p_section: section,
    p_category: categoryId ?? null,
    p_limit: limit,
  });

  if (error || !Array.isArray(data)) {
    return trendingCache.get(cacheKey) || [];
  }

  const clean = guardSectionProducts(data as Product[], section, categoryId);
  trendingCache.set(cacheKey, clean);
  return clean;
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
}): Promise<Product[]> {
  const { section, categoryId, excludeProductId, limit = 9 } = options;
  const sectionProducts = await fetchSectionProducts({ section });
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
export async function getProductById(id: string): Promise<Product | null> {
  if (!id) return null;

  if (!isSupabaseConfigured || !supabase) {
    return DEMO_PRODUCTS.find((p) => p.id === id && p.active !== false) || null;
  }

  const { data, error } = await supabase
    .from('products')
    .select('*')
    .eq('id', id)
    .eq('active', true)
    .maybeSingle();

  if (error) {
    console.error(`[Supabase getProductById(${id}) Error]`, error.message);
    return null;
  }

  return (data as Product | null) || null;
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
    console.error('[Supabase fetchProductsByIds Error]', error.message);
    return [];
  }
  return (data as Product[]) || [];
}

/**
 * Section- and category-scoped Realtime subscription.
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

  const handleEvent = () => {
    invalidateSectionCache(section, categoryId);
    onUpdate();
  };

  const channel = supabase.channel(channelName);

  const productsFilter = categoryId
    ? `category_id=eq.${categoryId}`
    : `section=eq.${section}`;
  channel.on(
    'postgres_changes',
    { event: '*', schema: 'public', table: 'products', filter: productsFilter },
    handleEvent
  );

  channel.on(
    'postgres_changes',
    { event: '*', schema: 'public', table: 'categories', filter: `section=eq.${section}` },
    handleEvent
  );

  if (section === 'mugs' || section === 'poster') {
    channel.on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'product_types', filter: `section=eq.${section}` },
      handleEvent
    );
  }

  if (categoryId) {
    channel.on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'sub_filters', filter: `category_id=eq.${categoryId}` },
      handleEvent
    );
  }

  channel.subscribe();

  return () => {
    supabase?.removeChannel(channel);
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

export async function fetchSectionHeroSlides(section: SectionKey): Promise<HeroSlide[]> {
  if (!isSupabaseConfigured || !supabase) {
    const demo = filterActiveHeroSlides(DEMO_HERO_SLIDES, section);
    heroSlidesCache.set(section, demo);
    return demo;
  }

  const { data, error } = await supabase
    .from('hero_slides')
    .select('*')
    .eq('section', section)
    .eq('active', true)
    .order('sort_order', { ascending: true });

  if (error) {
    console.error(`[Supabase hero_slides(${section}) Error]`, error.message);
    return heroSlidesCache.get(section) || [];
  }

  const clean = filterActiveHeroSlides((data as HeroSlide[]) || [], section);
  heroSlidesCache.set(section, clean);
  return clean;
}

export function subscribeToSectionHeroSlides(
  section: SectionKey,
  onUpdate: () => void
): () => void {
  if (!isSupabaseConfigured || !supabase) return () => {};

  const channel = supabase.channel(`hero-slides-${section}`);
  channel.on(
    'postgres_changes',
    { event: '*', schema: 'public', table: 'hero_slides', filter: `section=eq.${section}` },
    () => {
      heroSlidesCache.delete(section);
      onUpdate();
    }
  );
  channel.subscribe();

  return () => {
    supabase?.removeChannel(channel);
  };
}

let cachedAdminCheck: { checkedAt: number; isAdmin: boolean } = {
  checkedAt: 0,
  isAdmin: false,
};

export function setAdminTrackingBypass(isAdmin: boolean) {
  cachedAdminCheck = { checkedAt: Date.now(), isAdmin };
}

async function isAdminSessionActive(): Promise<boolean> {
  if (!supabase) return false;
  if (Date.now() - cachedAdminCheck.checkedAt < 30_000) {
    return cachedAdminCheck.isAdmin;
  }
  try {
    const { data } = await supabase.auth.getSession();
    const user = data.session?.user;
    if (!user) {
      cachedAdminCheck = { checkedAt: Date.now(), isAdmin: false };
      return false;
    }
    const { data: row } = await supabase
      .from('admin_users')
      .select('user_id')
      .eq('user_id', user.id)
      .maybeSingle();
    const isAdmin = Boolean(row);
    cachedAdminCheck = { checkedAt: Date.now(), isAdmin };
    return isAdmin;
  } catch {
    return false;
  }
}

/**
 * Fire-and-forget tracking for product 'view' or 'cart' events.
 * Enforces max 1 view and 1 cart event per product per browser session.
 * Never counts when an admin is logged in. Never throws or blocks UI.
 */
export function trackProductEvent(
  productId: string,
  eventType: 'view' | 'cart'
): void {
  if (!productId || !UUID_REGEX.test(productId) || !isSupabaseConfigured || !supabase) return;

  const storageKey = `mgw_evt_${eventType}_${productId}`;
  try {
    if (sessionStorage.getItem(storageKey)) {
      return;
    }
  } catch {
    // Ignore sessionStorage access issues
  }

  void (async () => {
    try {
      const adminActive = await isAdminSessionActive();
      if (adminActive) return;

      try {
        sessionStorage.setItem(storageKey, '1');
      } catch {
        // Ignore storage write errors
      }

      await supabase.rpc('track_product_event', {
        p_id: productId,
        p_type: eventType,
      });
    } catch {
      // Fire-and-forget: silently ignore errors
    }
  })();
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
