import { supabase } from '../lib/supabase';
import { fetchAllDeliveryRates, upsertDeliveryRate } from './delivery';
import { fetchAllZrOfficesAdmin } from './zrOffices';
import { invalidateStorefrontCache } from './storeService';
import {
  DEFAULT_STORE_SETTINGS,
  DEMO_CATEGORIES,
  DEMO_HERO_SLIDES,
  DEMO_PRODUCTS,
  DEMO_PRODUCT_TYPES,
  DEMO_SECTIONS,
  DEMO_SUB_FILTERS,
} from '../data/demoData';
import type {
  Category,
  Coupon,
  DeliveryRate,
  HeroSlide,
  Order,
  OrderStatus,
  Product,
  ProductColor,
  ProductSection,
  ProductSizeOption,
  ProductType,
  ProductVariant,
  PuzzleConfig,
  SectionItem,
  StoreSettings,
  SubFilter,
  WilayaDeliveryMode,
} from '../types/store';
import { convertImageToWebP } from '../utils/imageWebp';
import { setAdminTrackingBypass } from './products';

export async function adminSignIn(email: string, password: string) {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error || !data.user) {
    const code = error?.code || 'auth_error';
    const message = error?.message || 'Unknown authentication error';
    console.error('[Supabase Admin Login Error]', { code, message });
    throw new Error(`فشل تسجيل الدخول (${code}: ${message})`);
  }

  const { data: adminRow, error: adminErr } = await supabase
    .from('admin_users')
    .select('user_id')
    .eq('user_id', data.user.id)
    .maybeSingle();

  if (adminErr) {
    console.error('[Supabase admin_users Query Error]', {
      code: adminErr.code,
      message: adminErr.message,
    });
    setAdminTrackingBypass(false);
    await supabase.auth.signOut();
    throw new Error(`ليس لديك صلاحية (${adminErr.code || 'db_error'}: ${adminErr.message})`);
  }

  if (!adminRow) {
    console.error('[Supabase Admin Access Denied]', {
      code: 'not_admin_user',
      message: `User ${data.user.id} not found in admin_users`,
    });
    setAdminTrackingBypass(false);
    await supabase.auth.signOut();
    throw new Error('ليس لديك صلاحية (not_admin_user: المستخدم غير مضاف في جدول admin_users)');
  }

  setAdminTrackingBypass(true);
  return data.user;
}

export async function checkCurrentAdminSession() {
  const { data, error } = await supabase.auth.getSession();
  if (error) {
    console.error('[Supabase Session Error]', { code: error.code, message: error.message });
    setAdminTrackingBypass(false);
    return null;
  }
  const user = data.session?.user;
  if (!user) {
    setAdminTrackingBypass(false);
    return null;
  }

  const { data: adminRow, error: adminErr } = await supabase
    .from('admin_users')
    .select('user_id')
    .eq('user_id', user.id)
    .maybeSingle();

  if (adminErr || !adminRow) {
    if (adminErr) {
      console.error('[Supabase admin_users Session Check Error]', {
        code: adminErr.code,
        message: adminErr.message,
      });
    }
    setAdminTrackingBypass(false);
    await supabase.auth.signOut();
    return null;
  }
  setAdminTrackingBypass(true);
  return user;
}

export async function adminSignOut() {
  setAdminTrackingBypass(false);
  await supabase.auth.signOut();
}

export async function uploadSiteImage(file: File, folder = 'general'): Promise<string> {
  const isLargeBanner = folder === 'hero' || folder === 'backgrounds';
  const maxDimension = isLargeBanner ? 1600 : 1000;
  const quality = isLargeBanner ? 0.8 : 0.78;
  const webp = await convertImageToWebP(file, maxDimension, quality);
  const path = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.webp`;
  const { error } = await supabase.storage
    .from('site-images')
    .upload(path, webp, {
      contentType: 'image/webp',
      cacheControl: '31536000',
      upsert: true,
    });
  if (error) throw new Error(error.message);
  const { data } = supabase.storage.from('site-images').getPublicUrl(path);
  return data.publicUrl;
}

export async function uploadFontAsset(file: File, folder = 'fonts'): Promise<string> {
  const ext = file.name.split('.').pop() || 'ttf';
  const path = `${folder}/${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
  const { error } = await supabase.storage
    .from('site-images')
    .upload(path, file, {
      contentType: ext === 'woff2' ? 'font/woff2' : 'font/ttf',
      cacheControl: '31536000',
      upsert: true,
    });
  if (error) throw new Error(error.message);
  const { data } = supabase.storage.from('site-images').getPublicUrl(path);
  return data.publicUrl;
}

export interface SiteImageFile {
  name: string;
  path: string;
  url: string;
  createdAt: string;
}

const SITE_IMAGE_FOLDERS = [
  'products',
  'categories',
  'sections',
  'hero',
  'types',
  'product-types',
  'branding',
  'backgrounds',
  'about',
  'misc',
  'general',
  '',
];

export async function listSiteImages(): Promise<SiteImageFile[]> {
  const results: SiteImageFile[] = [];
  const seen = new Set<string>();

  await Promise.all(
    SITE_IMAGE_FOLDERS.map(async (folder) => {
      try {
        const { data, error } = await supabase.storage.from('site-images').list(folder, {
          limit: 100,
          sortBy: { column: 'created_at', order: 'desc' },
        });
        if (error || !Array.isArray(data)) return;
        for (const item of data) {
          if (!item.name || item.id === null) continue;
          const lower = item.name.toLowerCase();
          if (lower.endsWith('.ttf') || lower.endsWith('.otf') || lower.endsWith('.woff') || lower.endsWith('.woff2')) {
            continue;
          }
          const fullPath = folder ? `${folder}/${item.name}` : item.name;
          if (seen.has(fullPath)) continue;
          seen.add(fullPath);
          const { data: pub } = supabase.storage.from('site-images').getPublicUrl(fullPath);
          results.push({
            name: item.name,
            path: fullPath,
            url: pub.publicUrl,
            createdAt: String(item.created_at || ''),
          });
        }
      } catch {
        // Ignore unavailable folder
      }
    })
  );

  return results.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
}

export async function deleteSiteImageByPath(path: string): Promise<void> {
  const { error } = await supabase.storage.from('site-images').remove([path]);
  if (error) throw new Error(error.message);
}

const SIGNED_URL_TTL_SECONDS = 3600;
const signedCustomDesignCache = new Map<
  string,
  { signedUrl: string; expiresAt: number }
>();

export function normalizeCustomDesignPath(entry: string): string {
  const trimmed = (entry || '').trim();
  if (!trimmed || trimmed.startsWith('blob:') || trimmed.startsWith('data:')) {
    return '';
  }

  const marker = '/custom-designs/';
  const markerIdx = trimmed.indexOf(marker);
  if (markerIdx !== -1) {
    let after = trimmed.slice(markerIdx + marker.length);
    const qIdx = after.indexOf('?');
    if (qIdx !== -1) after = after.slice(0, qIdx);
    const hIdx = after.indexOf('#');
    if (hIdx !== -1) after = after.slice(0, hIdx);
    try {
      after = decodeURIComponent(after);
    } catch {
      // keep raw segment if malformed percent encoding
    }
    return after.replace(/^\/+/, '');
  }

  // If still an unknown external URL that doesn't target /custom-designs/, skip signing
  if (/^https?:\/\//i.test(trimmed)) {
    return '';
  }

  return trimmed.replace(/^\/+/, '');
}

export interface SignedDesignUrlBatchResult {
  urlMap: Record<string, string>;
  errors: Record<string, string>;
  batchError?: string;
}

export async function getSignedCustomDesignUrlMap(
  rawEntries: string[],
  options?: { forceRefresh?: boolean }
): Promise<SignedDesignUrlBatchResult> {
  const forceRefresh = Boolean(options?.forceRefresh);
  const urlMap: Record<string, string> = {};
  const errors: Record<string, string> = {};

  if (!rawEntries || rawEntries.length === 0) {
    return { urlMap, errors };
  }

  const normalizedPairs = rawEntries.map((raw) => ({
    raw,
    path: normalizeCustomDesignPath(raw),
  }));

  const now = Date.now();
  const pathsToSignSet = new Set<string>();

  for (const { raw, path } of normalizedPairs) {
    if (!path) {
      if (raw && /^https?:\/\//i.test(raw)) {
        urlMap[raw] = raw;
      } else if (raw) {
        errors[raw] = 'مسار الصورة غير صالح';
      }
      continue;
    }

    const cached = !forceRefresh ? signedCustomDesignCache.get(path) : undefined;
    if (cached && cached.expiresAt > now + 60_000) {
      urlMap[path] = cached.signedUrl;
      urlMap[raw] = cached.signedUrl;
    } else {
      pathsToSignSet.add(path);
    }
  }

  const pathsToSign = Array.from(pathsToSignSet);
  if (pathsToSign.length === 0) {
    return { urlMap, errors };
  }

  if (!supabase) {
    return {
      urlMap,
      errors,
      batchError: 'Supabase غير متصل',
    };
  }

  const { data, error } = await supabase.storage
    .from('custom-designs')
    .createSignedUrls(pathsToSign, SIGNED_URL_TTL_SECONDS);

  if (error) {
    console.error('[admin createSignedUrls error]', error.message, error);
    for (const p of pathsToSign) {
      errors[p] = error.message;
    }
    return { urlMap, errors, batchError: error.message };
  }

  const expiresAt = Date.now() + SIGNED_URL_TTL_SECONDS * 1000;
  const rows = data || [];

  for (let i = 0; i < pathsToSign.length; i += 1) {
    const reqPath = pathsToSign[i];
    const row = rows[i] || rows.find((r) => r.path === reqPath);
    if (row?.signedUrl && !row.error) {
      signedCustomDesignCache.set(reqPath, {
        signedUrl: row.signedUrl,
        expiresAt,
      });
      urlMap[reqPath] = row.signedUrl;
    } else {
      const errText = row?.error || 'تعذر توقيع رابط الصورة';
      console.error('[admin createSignedUrls item error]', reqPath, errText);
      errors[reqPath] = errText;
    }
  }

  for (const { raw, path } of normalizedPairs) {
    if (path && urlMap[path]) {
      urlMap[raw] = urlMap[path];
    }
    if (path && errors[path]) {
      errors[raw] = errors[path];
    }
  }

  return { urlMap, errors };
}

export async function getSignedCustomDesignUrls(
  paths: string[],
  forceRefresh = false
): Promise<string[]> {
  const { urlMap } = await getSignedCustomDesignUrlMap(paths, { forceRefresh });
  return paths.map((p) => urlMap[p] || '').filter(Boolean);
}

export async function fetchAllAdminData() {
  const [
    productsRes,
    categoriesRes,
    subFiltersRes,
    productTypesRes,
    sectionsRes,
    heroSlidesRes,
    deliveryRates,
    zrOffices,
    ordersRes,
    couponsRes,
  ] = await Promise.all([
    supabase.from('products').select('*').order('sort_order', { ascending: true }),
    supabase.from('categories').select('*').order('sort_order', { ascending: true }),
    supabase.from('sub_filters').select('*').order('sort_order', { ascending: true }),
    supabase.from('product_types').select('*').order('sort_order', { ascending: true }),
    supabase.from('sections').select('*').order('sort_order', { ascending: true }),
    supabase.from('hero_slides').select('*').order('sort_order', { ascending: true }),
    fetchAllDeliveryRates(),
    fetchAllZrOfficesAdmin(),
    supabase.from('orders').select('*').order('created_at', { ascending: false }),
    supabase.from('coupons').select('*').order('created_at', { ascending: false }),
  ]);

  return {
    products: (productsRes.data as Product[]) || [],
    categories: (categoriesRes.data as Category[]) || [],
    subFilters: (subFiltersRes.data as SubFilter[]) || [],
    productTypes: (productTypesRes.data as ProductType[]) || [],
    sections: (sectionsRes.data as SectionItem[]) || [],
    heroSlides: (heroSlidesRes.data as HeroSlide[]) || [],
    deliveryRates,
    zrOffices,
    orders: (ordersRes.data as Order[]) || [],
    coupons: (couponsRes.data as Coupon[]) || [],
  };
}

export function mapAdminDbError(rawMessage: string): string {
  const lower = (rawMessage || '').toLowerCase();
  if (lower.includes('section_mismatch_category')) {
    return 'الصنف لا ينتمي لهذا القسم';
  }
  if (lower.includes('section_mismatch_type')) {
    return 'النوع لا ينتمي لهذا القسم';
  }
  if (lower.includes('section_mismatch_filter')) {
    return 'الأنمي لا ينتمي لهذا الصنف';
  }
  if (lower.includes('section_mismatch_variant')) {
    return 'أحد الأنواع المتوفرة لا ينتمي لهذا القسم';
  }
  if (lower.includes('same_section')) {
    return 'الصنف موجود بالفعل في هذا القسم';
  }
  if (lower.includes('already_exists')) {
    return 'يوجد صنف بنفس الرابط (Slug) في هذا القسم بالفعل';
  }
  if (lower.includes('invalid_section')) {
    return 'القسم المحدد غير صالح';
  }
  if (lower.includes('not_found')) {
    return 'العنصر المطلوب غير موجود';
  }
  if (lower.includes('forbidden')) {
    return 'ليس لديك صلاحية تنفيذ هذا الإجراء';
  }
  return rawMessage;
}

export async function adminCloneCategoryRpc(
  categoryId: string,
  targetSection: ProductSection
): Promise<string> {
  if (!supabase) throw new Error('Supabase غير متصل');
  const { data, error } = await supabase.rpc('admin_clone_category', {
    p_category: categoryId,
    p_section: targetSection,
  });
  if (error) {
    throw new Error(mapAdminDbError(error.message));
  }
  return String(data || '');
}

export async function upsertProduct(product: Partial<Product>) {
  if (!supabase) throw new Error('Supabase غير متصل');
  const { data, error } = await supabase.from('products').upsert(product).select().single();
  if (error) throw new Error(mapAdminDbError(error.message));
  return data as Product;
}

export async function deleteProducts(ids: string[]) {
  if (!supabase) throw new Error('Supabase غير متصل');
  const { error } = await supabase.from('products').delete().in('id', ids);
  if (error) throw new Error(mapAdminDbError(error.message));
}

export async function bulkSetProductsActive(ids: string[], active: boolean) {
  if (!supabase) throw new Error('Supabase غير متصل');
  const { error } = await supabase.from('products').update({ active }).in('id', ids);
  if (error) throw new Error(mapAdminDbError(error.message));
}

export async function upsertCategory(category: Partial<Category>) {
  if (!supabase) throw new Error('Supabase غير متصل');
  const { data, error } = await supabase.from('categories').upsert(category).select().single();
  if (error) {
    throw new Error(mapAdminDbError(error.message));
  }
  return data as Category;
}

export async function deleteCategory(id: string) {
  if (!supabase) throw new Error('Supabase غير متصل');
  const { error } = await supabase.from('categories').delete().eq('id', id);
  if (error) throw new Error(mapAdminDbError(error.message));
}

export async function upsertSubFilter(subFilter: Partial<SubFilter>) {
  if (!supabase) throw new Error('Supabase غير متصل');
  const { data, error } = await supabase.from('sub_filters').upsert(subFilter).select().single();
  if (error) throw new Error(mapAdminDbError(error.message));
  return data as SubFilter;
}

export async function deleteSubFilter(id: string) {
  if (!supabase) throw new Error('Supabase غير متصل');
  const { error } = await supabase.from('sub_filters').delete().eq('id', id);
  if (error) throw new Error(mapAdminDbError(error.message));
}

export async function upsertProductType(pt: Partial<ProductType>) {
  if (!supabase) throw new Error('Supabase غير متصل');
  const { data, error } = await supabase.from('product_types').upsert(pt).select().single();
  if (error) throw new Error(mapAdminDbError(error.message));
  return data as ProductType;
}

export async function deleteProductType(id: string) {
  if (!supabase) throw new Error('Supabase غير متصل');
  const { error } = await supabase.from('product_types').delete().eq('id', id);
  if (error) throw new Error(mapAdminDbError(error.message));
}

export async function upsertSection(sec: Partial<SectionItem>) {
  if (!supabase) throw new Error('Supabase غير متصل');
  const { data, error } = await supabase.from('sections').upsert(sec).select().single();
  if (error) throw new Error(mapAdminDbError(error.message));
  invalidateStorefrontCache();
  return data as SectionItem;
}

export async function deleteSection(id: string) {
  if (!supabase) throw new Error('Supabase غير متصل');
  const { error } = await supabase.from('sections').delete().eq('id', id);
  if (error) throw new Error(mapAdminDbError(error.message));
  invalidateStorefrontCache();
}

export async function upsertHeroSlide(slide: Partial<HeroSlide>) {
  if (!supabase) throw new Error('Supabase غير متصل');
  const { data, error } = await supabase.from('hero_slides').upsert(slide).select().single();
  if (error) {
    const msg = error.message.toLowerCase();
    if ((msg.includes('starts_at') || msg.includes('ends_at')) && ('starts_at' in slide || 'ends_at' in slide)) {
      const { starts_at: _s, ends_at: _e, ...rest } = slide;
      const retry = await supabase.from('hero_slides').upsert(rest).select().single();
      if (retry.error) throw new Error(mapAdminDbError(retry.error.message));
      return retry.data as HeroSlide;
    }
    throw new Error(mapAdminDbError(error.message));
  }
  return data as HeroSlide;
}

export async function deleteHeroSlide(id: string) {
  if (!supabase) throw new Error('Supabase غير متصل');
  const { error } = await supabase.from('hero_slides').delete().eq('id', id);
  if (error) throw new Error(mapAdminDbError(error.message));
}

export async function bulkMoveProductsCategory(ids: string[], categoryId: string) {
  if (!supabase) throw new Error('Supabase غير متصل');
  const { error } = await supabase.from('products').update({ category_id: categoryId }).in('id', ids);
  if (error) throw new Error(mapAdminDbError(error.message));
}

export async function bulkSetCategoryUnifiedPrice(
  categoryId: string,
  price: number,
  section?: ProductSection
): Promise<number> {
  if (!supabase) throw new Error('Supabase غير متصل');
  const cleanPrice = Math.round(Number(price));
  if (!categoryId || !Number.isFinite(cleanPrice) || cleanPrice <= 0) {
    throw new Error('يرجى اختيار صنف وإدخال سعر صحيح أكبر من 0');
  }
  let query = supabase
    .from('products')
    .update({ price: cleanPrice })
    .eq('category_id', categoryId);
  if (section) {
    query = query.eq('section', section);
  }
  const { data, error } = await query.select('id');
  if (error) throw new Error(mapAdminDbError(error.message));
  return data ? data.length : 0;
}

export async function bulkSetProductsUnifiedPrice(
  ids: string[],
  price: number
): Promise<number> {
  if (!supabase) throw new Error('Supabase غير متصل');
  const cleanPrice = Math.round(Number(price));
  if (ids.length === 0 || !Number.isFinite(cleanPrice) || cleanPrice <= 0) {
    throw new Error('يرجى تحديد منتجات وإدخال سعر صحيح أكبر من 0');
  }
  const { data, error } = await supabase
    .from('products')
    .update({ price: cleanPrice })
    .in('id', ids)
    .select('id');
  if (error) throw new Error(mapAdminDbError(error.message));
  return data ? data.length : 0;
}

function normalizeSizeKey(name: string): string {
  return name.trim().toLowerCase();
}

export async function bulkSetProductsSizeUnifiedPrice(
  products: Product[],
  sizeName: string,
  targetPrice: number,
  typeId?: string
): Promise<number> {
  if (!supabase) throw new Error('Supabase غير متصل');
  const cleanPrice = Math.round(Number(targetPrice));
  const targetKey = normalizeSizeKey(sizeName);
  if (
    products.length === 0 ||
    !targetKey ||
    !Number.isFinite(cleanPrice) ||
    cleanPrice <= 0
  ) {
    throw new Error('يرجى اختيار مقاس ومنتجات وإدخال سعر صحيح أكبر من 0');
  }

  let updatedCount = 0;

  const updates: Array<{
    id: string;
    patch: {
      price?: number;
      sizes?: ProductSizeOption[];
      variants?: ProductVariant[];
    };
  }> = [];

  for (const product of products) {
    let nextPrice = Math.max(0, Number(product.price) || 0);
    let priceChanged = false;
    let sizesChanged = false;
    let variantsChanged = false;

    const hasTopSizes = Array.isArray(product.sizes) && product.sizes.length > 0;
    const hasVariants = Array.isArray(product.variants) && product.variants.length > 0;

    let nextSizes: ProductSizeOption[] | undefined = hasTopSizes
      ? product.sizes!.map((s) => ({ ...s }))
      : undefined;
    let nextVariants: ProductVariant[] | undefined = hasVariants
      ? product.variants!.map((v) => ({
          ...v,
          ...(Array.isArray(v.sizes) ? { sizes: v.sizes.map((s) => ({ ...s })) } : {}),
        }))
      : undefined;

    const raiseOtherPricesBy = (delta: number, skipVariantIndex?: number) => {
      if (delta <= 0) return;
      if (nextSizes) {
        for (const s of nextSizes) {
          if (normalizeSizeKey(s.name) !== targetKey) {
            s.extra = Math.max(0, Number(s.extra) || 0) + delta;
            sizesChanged = true;
          }
        }
      }
      if (nextVariants) {
        nextVariants.forEach((v, idx) => {
          if (idx === skipVariantIndex) return;
          v.extra = Math.max(0, Number(v.extra) || 0) + delta;
          variantsChanged = true;
        });
      }
    };

    if (typeId && nextVariants) {
      const vIdx = nextVariants.findIndex((v) => v.type_id === typeId);
      if (vIdx === -1) continue;
      const targetVariant = nextVariants[vIdx];
      const vHasOwnSizes =
        Array.isArray(targetVariant.sizes) && targetVariant.sizes.length > 0;

      if (vHasOwnSizes) {
        const sIdx = targetVariant.sizes!.findIndex(
          (s) => normalizeSizeKey(s.name) === targetKey
        );
        if (sIdx === -1) continue;
        const baseWithVariant = nextPrice + Math.max(0, Number(targetVariant.extra) || 0);
        if (cleanPrice >= baseWithVariant) {
          targetVariant.sizes![sIdx].extra = cleanPrice - baseWithVariant;
        } else {
          const deficit = baseWithVariant - cleanPrice;
          const vExtra = Math.max(0, Number(targetVariant.extra) || 0);
          if (vExtra >= deficit) {
            targetVariant.extra = vExtra - deficit;
            targetVariant.sizes!.forEach((s, i) => {
              if (i !== sIdx) s.extra = Math.max(0, Number(s.extra) || 0) + deficit;
            });
          } else {
            const rem = deficit - vExtra;
            targetVariant.extra = 0;
            nextPrice = Math.max(0, nextPrice - rem);
            priceChanged = true;
            raiseOtherPricesBy(rem, vIdx);
            targetVariant.sizes!.forEach((s, i) => {
              if (i !== sIdx) s.extra = Math.max(0, Number(s.extra) || 0) + deficit;
            });
          }
          targetVariant.sizes![sIdx].extra = 0;
        }
        variantsChanged = true;
      } else if (nextSizes) {
        const sIdx = nextSizes.findIndex((s) => normalizeSizeKey(s.name) === targetKey);
        if (sIdx === -1) continue;
        // Clone product sizes onto this variant so other variants are not affected
        const cloned = nextSizes.map((s) => ({ ...s }));
        const baseWithVariant = nextPrice + Math.max(0, Number(targetVariant.extra) || 0);
        if (cleanPrice >= baseWithVariant) {
          cloned[sIdx].extra = cleanPrice - baseWithVariant;
        } else {
          const deficit = baseWithVariant - cleanPrice;
          const vExtra = Math.max(0, Number(targetVariant.extra) || 0);
          if (vExtra >= deficit) {
            targetVariant.extra = vExtra - deficit;
            cloned.forEach((s, i) => {
              if (i !== sIdx) s.extra = Math.max(0, Number(s.extra) || 0) + deficit;
            });
          } else {
            const rem = deficit - vExtra;
            targetVariant.extra = 0;
            nextPrice = Math.max(0, nextPrice - rem);
            priceChanged = true;
            raiseOtherPricesBy(rem, vIdx);
            cloned.forEach((s, i) => {
              if (i !== sIdx) s.extra = Math.max(0, Number(s.extra) || 0) + deficit;
            });
          }
          cloned[sIdx].extra = 0;
        }
        targetVariant.sizes = cloned;
        variantsChanged = true;
      } else {
        continue;
      }
    } else {
      // Update matching size across top-level sizes and/or all variant sizes
      let matched = false;
      const topMatchIdx = nextSizes
        ? nextSizes.findIndex((s) => normalizeSizeKey(s.name) === targetKey)
        : -1;
      const matchingVariantIndices: number[] = [];
      if (nextVariants) {
        nextVariants.forEach((v, idx) => {
          if (
            Array.isArray(v.sizes) &&
            v.sizes.some((s) => normalizeSizeKey(s.name) === targetKey)
          ) {
            matchingVariantIndices.push(idx);
          }
        });
      }

      if (topMatchIdx === -1 && matchingVariantIndices.length === 0) continue;

      // Ensure base price is low enough for all matched entries without negative extras
      let minDeficit = 0;
      if (topMatchIdx !== -1 && cleanPrice < nextPrice) {
        minDeficit = Math.max(minDeficit, nextPrice - cleanPrice);
      }
      for (const vIdx of matchingVariantIndices) {
        const v = nextVariants![vIdx];
        const baseWithVariant = nextPrice + Math.max(0, Number(v.extra) || 0);
        if (cleanPrice < baseWithVariant) {
          minDeficit = Math.max(minDeficit, nextPrice - cleanPrice);
        }
      }

      if (minDeficit > 0) {
        const appliedDrop = Math.min(nextPrice, minDeficit);
        nextPrice -= appliedDrop;
        priceChanged = true;
        if (nextSizes) {
          for (const s of nextSizes) {
            if (normalizeSizeKey(s.name) !== targetKey) {
              s.extra = Math.max(0, Number(s.extra) || 0) + appliedDrop;
              sizesChanged = true;
            }
          }
        }
        if (nextVariants) {
          for (const v of nextVariants) {
            const vHasMatch =
              Array.isArray(v.sizes) &&
              v.sizes.some((s) => normalizeSizeKey(s.name) === targetKey);
            if (!vHasMatch) {
              v.extra = Math.max(0, Number(v.extra) || 0) + appliedDrop;
              variantsChanged = true;
            } else {
              for (const s of v.sizes!) {
                if (normalizeSizeKey(s.name) !== targetKey) {
                  s.extra = Math.max(0, Number(s.extra) || 0) + appliedDrop;
                }
              }
              variantsChanged = true;
            }
          }
        }
      }

      if (topMatchIdx !== -1 && nextSizes) {
        nextSizes[topMatchIdx].extra = Math.max(0, cleanPrice - nextPrice);
        sizesChanged = true;
        matched = true;
      }

      for (const vIdx of matchingVariantIndices) {
        const v = nextVariants![vIdx];
        const sIdx = v.sizes!.findIndex((s) => normalizeSizeKey(s.name) === targetKey);
        if (sIdx === -1) continue;
        const baseWithVariant = nextPrice + Math.max(0, Number(v.extra) || 0);
        if (cleanPrice >= baseWithVariant) {
          v.sizes![sIdx].extra = cleanPrice - baseWithVariant;
        } else {
          const vDeficit = baseWithVariant - cleanPrice;
          v.extra = Math.max(0, (Number(v.extra) || 0) - vDeficit);
          v.sizes!.forEach((s, i) => {
            if (i !== sIdx) s.extra = Math.max(0, Number(s.extra) || 0) + vDeficit;
          });
          v.sizes![sIdx].extra = 0;
        }
        variantsChanged = true;
        matched = true;
      }

      if (!matched) continue;
    }

    const patch: {
      price?: number;
      sizes?: ProductSizeOption[];
      variants?: ProductVariant[];
    } = {};
    if (priceChanged) patch.price = Math.round(nextPrice);
    if (sizesChanged && nextSizes) patch.sizes = nextSizes;
    if (variantsChanged && nextVariants) patch.variants = nextVariants;

    if (Object.keys(patch).length > 0) {
      updates.push({ id: product.id, patch });
    }
  }

  const chunkSize = 10;
  for (let i = 0; i < updates.length; i += chunkSize) {
    const chunk = updates.slice(i, i + chunkSize);
    const results = await Promise.all(
      chunk.map((item) =>
        supabase!
          .from('products')
          .update(item.patch)
          .eq('id', item.id)
          .select('id')
      )
    );
    for (const res of results) {
      if (res.error) throw new Error(mapAdminDbError(res.error.message));
      if (res.data && res.data.length > 0) updatedCount += 1;
    }
  }

  return updatedCount;
}

export async function applyColorsToProducts(ids: string[], colors: ProductColor[]) {
  if (!supabase) throw new Error('Supabase غير متصل');
  const { error } = await supabase.from('products').update({ colors }).in('id', ids);
  if (error) throw new Error(mapAdminDbError(error.message));
}

export async function applyVariantsToProducts(
  ids: string[],
  variants: ProductVariant[],
  section: ProductSection = 'mugs'
) {
  if (!supabase) throw new Error('Supabase غير متصل');
  if (ids.length === 0) return;
  const sanitized = variants.map((v) => {
    const cleanSizes = Array.isArray(v.sizes)
      ? v.sizes
          .filter((s) => s && s.name?.trim())
          .map((s) => ({
            name: s.name.trim(),
            extra: Math.max(0, Number(s.extra) || 0),
            in_stock: s.in_stock !== false,
          }))
      : [];
    return {
      type_id: v.type_id,
      extra: Math.max(0, Number(v.extra) || 0),
      in_stock: Boolean(v.in_stock),
      ...(cleanSizes.length > 0 ? { sizes: cleanSizes } : {}),
    };
  });
  const { error } = await supabase
    .from('products')
    .update({ variants: sanitized })
    .in('id', ids)
    .eq('section', section);
  if (error) throw new Error(mapAdminDbError(error.message));
}

export async function applySizesToProducts(
  ids: string[],
  sizes: ProductSizeOption[],
  section?: ProductSection
) {
  if (!supabase) throw new Error('Supabase غير متصل');
  if (ids.length === 0) return;
  const sanitized = sizes
    .filter((s) => s.name.trim())
    .map((s) => ({
      name: s.name.trim(),
      extra: Math.max(0, Number(s.extra) || 0),
      in_stock: s.in_stock !== false,
    }));
  let query = supabase
    .from('products')
    .update({ sizes: sanitized })
    .in('id', ids);
  if (section) {
    query = query.eq('section', section);
  }
  const { error } = await query;
  if (error) throw new Error(error.message);
}

export async function bulkUpdateProductSize(
  productsList: Product[],
  ids: string[],
  sizeName: string,
  action: 'add' | 'remove',
  targetSection?: ProductSection
): Promise<number> {
  if (!supabase) throw new Error('Supabase غير متصل');
  const cleanName = sizeName.trim();
  if (!cleanName || ids.length === 0) return 0;

  const targetProducts = productsList.filter(
    (p) => ids.includes(p.id) && (targetSection ? p.section === targetSection : true)
  );
  let updatedCount = 0;

  for (const prod of targetProducts) {
    const current = Array.isArray(prod.sizes) ? prod.sizes : [];
    let next: ProductSizeOption[] | null = null;
    const exists = current.some((s) => s.name.trim().toLowerCase() === cleanName.toLowerCase());

    if (action === 'add') {
      if (!exists) {
        next = [...current, { name: cleanName, extra: 0, in_stock: true }];
      }
    } else if (exists) {
      next = current.filter((s) => s.name.trim().toLowerCase() !== cleanName.toLowerCase());
    }

    if (next !== null) {
      const { error } = await supabase
        .from('products')
        .update({ sizes: next })
        .eq('id', prod.id);
      if (error) throw new Error(error.message);
      updatedCount += 1;
    }
  }

  return updatedCount;
}

export async function bulkUpdateProductVariantType(
  productsList: Product[],
  ids: string[],
  typeId: string,
  action: 'add' | 'remove',
  targetSection?: ProductSection
): Promise<number> {
  if (!supabase) throw new Error('Supabase غير متصل');
  if (!typeId || ids.length === 0) return 0;

  const targetProducts = productsList.filter(
    (p) => ids.includes(p.id) && (targetSection ? p.section === targetSection : true)
  );
  let updatedCount = 0;

  for (const prod of targetProducts) {
    const current = Array.isArray(prod.variants) ? prod.variants : [];
    let next: ProductVariant[] | null = null;

    if (action === 'add') {
      if (!current.some((v) => v.type_id === typeId)) {
        next = [...current, { type_id: typeId, extra: 0, in_stock: true }];
      }
    } else {
      if (current.some((v) => v.type_id === typeId)) {
        next = current.filter((v) => v.type_id !== typeId);
      }
    }

    if (next !== null) {
      const { error } = await supabase
        .from('products')
        .update({ variants: next })
        .eq('id', prod.id);
      if (error) throw new Error(error.message);
      updatedCount += 1;
    }
  }

  return updatedCount;
}

export async function applyBulkDiscountRpc(params: {
  percent: number;
  section?: ProductSection | null;
  categoryId?: string | null;
  ids?: string[] | null;
}): Promise<number> {
  if (!supabase) throw new Error('Supabase غير متصل');
  const { data, error } = await supabase.rpc('admin_apply_discount', {
    p_percent: params.percent,
    p_section: params.section ?? null,
    p_category: params.categoryId ?? null,
    p_ids: params.ids && params.ids.length > 0 ? params.ids : null,
  });
  if (error) throw new Error(error.message);
  return Number(data ?? 0);
}

export async function clearBulkDiscountRpc(params: {
  section?: ProductSection | null;
  categoryId?: string | null;
  ids?: string[] | null;
}): Promise<number> {
  if (!supabase) throw new Error('Supabase غير متصل');
  const { data, error } = await supabase.rpc('admin_clear_discount', {
    p_section: params.section ?? null,
    p_category: params.categoryId ?? null,
    p_ids: params.ids && params.ids.length > 0 ? params.ids : null,
  });
  if (error) throw new Error(error.message);
  return Number(data ?? 0);
}

export async function upsertCoupon(coupon: Partial<Coupon>) {
  if (!supabase) throw new Error('Supabase غير متصل');
  const { data, error } = await supabase.from('coupons').upsert(coupon).select().single();
  if (error) {
    if (error.message.toLowerCase().includes('unique') || error.message.toLowerCase().includes('duplicate')) {
      throw new Error('كود الخصم هذا مستخدم مسبقاً، يرجى اختيار كود آخر.');
    }
    throw new Error(error.message);
  }
  return data as Coupon;
}

export async function deleteCoupon(id: string) {
  if (!supabase) throw new Error('Supabase غير متصل');
  const { error } = await supabase.from('coupons').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

export async function updateDeliveryRate(rate: DeliveryRate) {
  await upsertDeliveryRate(rate);
}

export async function updateOrderAdmin(
  id: string,
  patch: { status?: OrderStatus; tracking_number?: string; notes?: string }
) {
  if (!supabase) throw new Error('Supabase غير متصل');
  const { error } = await supabase.from('orders').update(patch).eq('id', id);
  if (error) throw new Error(mapAdminDbError(error.message));
}

export async function deleteOrderAdmin(id: string) {
  if (!supabase) throw new Error('Supabase غير متصل');
  const { data, error } = await supabase
    .from('orders')
    .delete()
    .eq('id', id)
    .select('id');
  if (error) throw new Error(mapAdminDbError(error.message));
  if (!data || data.length === 0) {
    throw new Error('تعذر حذف الطلب (تحقق من صلاحية الحذف DELETE لجدول orders في Supabase)');
  }
}

export async function deleteOrdersAdmin(ids: string[]) {
  if (!supabase) throw new Error('Supabase غير متصل');
  if (ids.length === 0) return;
  const { data, error } = await supabase
    .from('orders')
    .delete()
    .in('id', ids)
    .select('id');
  if (error) throw new Error(mapAdminDbError(error.message));
  if (!data || data.length === 0) {
    throw new Error('تعذر حذف الطلبات المحددة (تحقق من صلاحية الحذف DELETE لجدول orders في Supabase)');
  }
}

export async function saveSettingsMap(settings: StoreSettings) {
  if (!supabase) throw new Error('Supabase غير متصل');
  const entries = Object.entries(settings).map(([key, value]) => ({ key, value }));
  const { error } = await supabase.from('settings').upsert(entries, { onConflict: 'key' });
  if (error) throw new Error(error.message);
}

export async function saveSettingKey(key: string, value: unknown) {
  if (!supabase) throw new Error('Supabase غير متصل');
  const { error } = await supabase
    .from('settings')
    .upsert({ key, value }, { onConflict: 'key' });
  if (error) throw new Error(error.message);
}

export async function savePuzzleConfig(config: PuzzleConfig) {
  await saveSettingKey('puzzle_config', config);
}

export async function saveFrameSizes(sizes: string[]) {
  const cleaned = sizes.map((s) => s.trim()).filter(Boolean);
  await saveSettingKey('frame_sizes', cleaned);
}

export async function saveWilayaDeliveryModes(
  modes: Record<string, WilayaDeliveryMode>
) {
  await saveSettingKey('wilaya_delivery_modes', modes);
}

export async function seedDemoDataToSupabase() {
  if (!supabase) throw new Error('Supabase غير متصل');

  // Strip local demo IDs where UUID might be expected, or upsert using deterministic slugs/UUIDs
  const catIdMap = new Map<string, string>();
  const sfIdMap = new Map<string, string>();
  const ptIdMap = new Map<string, string>();

  // 1. Categories
  for (const cat of DEMO_CATEGORIES) {
    const { data, error } = await supabase
      .from('categories')
      .upsert(
        {
          slug: cat.slug,
          name: cat.name,
          name_ar: cat.name_ar,
          image_url: cat.image_url,
          section: cat.section || 'mugs',
          sort_order: cat.sort_order,
          active: cat.active,
        },
        { onConflict: 'slug' }
      )
      .select()
      .single();
    if (error) throw new Error(`Categories: ${error.message}`);
    catIdMap.set(cat.id, data.id);
  }

  // 2. Sub filters
  for (const sf of DEMO_SUB_FILTERS) {
    const realCatId = catIdMap.get(sf.category_id);
    if (!realCatId) continue;
    const { data, error } = await supabase
      .from('sub_filters')
      .insert({
        category_id: realCatId,
        name: sf.name,
        sort_order: sf.sort_order,
      })
      .select()
      .single();
    if (!error && data) {
      sfIdMap.set(sf.id, data.id);
    }
  }

  // 3. Product types
  for (const pt of DEMO_PRODUCT_TYPES) {
    const { data, error } = await supabase
      .from('product_types')
      .insert({
        name: pt.name,
        name_ar: pt.name_ar,
        image_url: pt.image_url,
        section: pt.section,
        sort_order: pt.sort_order,
        active: pt.active,
      })
      .select()
      .single();
    if (!error && data) {
      ptIdMap.set(pt.id, data.id);
    }
  }

  // 4. Sections
  for (const sec of DEMO_SECTIONS) {
    await supabase.from('sections').upsert(
      {
        slug: sec.slug,
        title_en: sec.title_en,
        title_ar: sec.title_ar,
        image_url: sec.image_url,
        link: sec.link,
        sort_order: sec.sort_order,
        active: sec.active,
      },
      { onConflict: 'slug' }
    );
  }

  // 5. Hero slides
  for (const slide of DEMO_HERO_SLIDES) {
    await supabase.from('hero_slides').insert({
      image_url: slide.image_url,
      link: slide.link,
      section: slide.section || 'mugs',
      sort_order: slide.sort_order,
      active: slide.active,
    });
  }

  // 6. Products (~30)
  const productRows = DEMO_PRODUCTS.map((p) => ({
    name: p.name,
    price: p.price,
    old_price: p.old_price,
    images: p.images,
    category_id: catIdMap.get(p.category_id) || null,
    sub_filter_id: p.sub_filter_id ? sfIdMap.get(p.sub_filter_id) || null : null,
    product_type_id: p.product_type_id ? ptIdMap.get(p.product_type_id) || null : null,
    section: p.section,
    description: p.description,
    in_stock: p.in_stock,
    is_trending: p.is_trending,
    is_featured: p.is_featured,
    active: p.active,
    sort_order: p.sort_order,
  }));
  const { error: prodErr } = await supabase.from('products').insert(productRows);
  if (prodErr) throw new Error(`Products: ${prodErr.message}`);

  // 7. Default settings
  await saveSettingsMap(DEFAULT_STORE_SETTINGS);
}
