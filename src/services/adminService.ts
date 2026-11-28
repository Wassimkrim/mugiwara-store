import { supabase } from '../lib/supabase';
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
  ProductType,
  SectionItem,
  StoreSettings,
  SubFilter,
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
  const webp = await convertImageToWebP(file, 1600, 0.82);
  const path = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.webp`;
  const { error } = await supabase.storage
    .from('site-images')
    .upload(path, webp, { contentType: 'image/webp', upsert: true });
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

export async function getSignedCustomDesignUrls(paths: string[]): Promise<string[]> {
  if (paths.length === 0) return [];
  const results: string[] = [];
  for (const path of paths) {
    if (path.startsWith('http://') || path.startsWith('https://') || path.startsWith('blob:')) {
      results.push(path);
      continue;
    }
    const { data, error } = await supabase.storage
      .from('custom-designs')
      .createSignedUrl(path, 3600);
    if (!error && data?.signedUrl) {
      results.push(data.signedUrl);
    }
  }
  return results;
}

export async function fetchAllAdminData() {
  const [
    productsRes,
    categoriesRes,
    subFiltersRes,
    productTypesRes,
    sectionsRes,
    heroSlidesRes,
    deliveryRes,
    ordersRes,
    couponsRes,
  ] = await Promise.all([
    supabase.from('products').select('*').order('sort_order', { ascending: true }),
    supabase.from('categories').select('*').order('sort_order', { ascending: true }),
    supabase.from('sub_filters').select('*').order('sort_order', { ascending: true }),
    supabase.from('product_types').select('*').order('sort_order', { ascending: true }),
    supabase.from('sections').select('*').order('sort_order', { ascending: true }),
    supabase.from('hero_slides').select('*').order('sort_order', { ascending: true }),
    supabase.from('delivery_rates').select('*').order('wilaya_code', { ascending: true }),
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
    deliveryRates: ((deliveryRes.data as Array<Record<string, unknown>>) || []).map((r) => ({
      wilaya_code: String(r.wilaya_code ?? '').padStart(2, '0'),
      wilaya_name: String(r.wilaya_name ?? ''),
      home_price: Number(r.home_price ?? 0),
      desk_price: Number(r.desk_price ?? 0),
      enabled: Boolean(r.enabled ?? true),
    })) as DeliveryRate[],
    orders: (ordersRes.data as Order[]) || [],
    coupons: (couponsRes.data as Coupon[]) || [],
  };
}

export async function upsertProduct(product: Partial<Product>) {
  if (!supabase) throw new Error('Supabase غير متصل');
  const { data, error } = await supabase.from('products').upsert(product).select().single();
  if (error) throw new Error(error.message);
  return data as Product;
}

export async function deleteProducts(ids: string[]) {
  if (!supabase) throw new Error('Supabase غير متصل');
  const { error } = await supabase.from('products').delete().in('id', ids);
  if (error) throw new Error(error.message);
}

export async function bulkSetProductsActive(ids: string[], active: boolean) {
  if (!supabase) throw new Error('Supabase غير متصل');
  const { error } = await supabase.from('products').update({ active }).in('id', ids);
  if (error) throw new Error(error.message);
}

export async function upsertCategory(category: Partial<Category>) {
  if (!supabase) throw new Error('Supabase غير متصل');
  const { data, error } = await supabase.from('categories').upsert(category).select().single();
  if (error) {
    if (error.message.toLowerCase().includes('section') && 'section' in category) {
      const { section: _ignored, ...withoutSection } = category;
      const retry = await supabase.from('categories').upsert(withoutSection).select().single();
      if (retry.error) throw new Error(retry.error.message);
      return retry.data as Category;
    }
    throw new Error(error.message);
  }
  return data as Category;
}

export async function deleteCategory(id: string) {
  if (!supabase) throw new Error('Supabase غير متصل');
  const { error } = await supabase.from('categories').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

export async function upsertSubFilter(subFilter: Partial<SubFilter>) {
  if (!supabase) throw new Error('Supabase غير متصل');
  const { data, error } = await supabase.from('sub_filters').upsert(subFilter).select().single();
  if (error) throw new Error(error.message);
  return data as SubFilter;
}

export async function deleteSubFilter(id: string) {
  if (!supabase) throw new Error('Supabase غير متصل');
  const { error } = await supabase.from('sub_filters').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

export async function upsertProductType(pt: Partial<ProductType>) {
  if (!supabase) throw new Error('Supabase غير متصل');
  const { data, error } = await supabase.from('product_types').upsert(pt).select().single();
  if (error) throw new Error(error.message);
  return data as ProductType;
}

export async function deleteProductType(id: string) {
  if (!supabase) throw new Error('Supabase غير متصل');
  const { error } = await supabase.from('product_types').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

export async function upsertSection(sec: Partial<SectionItem>) {
  if (!supabase) throw new Error('Supabase غير متصل');
  const { data, error } = await supabase.from('sections').upsert(sec).select().single();
  if (error) throw new Error(error.message);
  return data as SectionItem;
}

export async function deleteSection(id: string) {
  if (!supabase) throw new Error('Supabase غير متصل');
  const { error } = await supabase.from('sections').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

export async function upsertHeroSlide(slide: Partial<HeroSlide>) {
  if (!supabase) throw new Error('Supabase غير متصل');
  const { data, error } = await supabase.from('hero_slides').upsert(slide).select().single();
  if (error) {
    const msg = error.message.toLowerCase();
    if ((msg.includes('starts_at') || msg.includes('ends_at')) && ('starts_at' in slide || 'ends_at' in slide)) {
      const { starts_at: _s, ends_at: _e, ...rest } = slide;
      const retry = await supabase.from('hero_slides').upsert(rest).select().single();
      if (retry.error) throw new Error(retry.error.message);
      return retry.data as HeroSlide;
    }
    throw new Error(error.message);
  }
  return data as HeroSlide;
}

export async function deleteHeroSlide(id: string) {
  if (!supabase) throw new Error('Supabase غير متصل');
  const { error } = await supabase.from('hero_slides').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

export async function bulkMoveProductsCategory(ids: string[], categoryId: string) {
  if (!supabase) throw new Error('Supabase غير متصل');
  const { error } = await supabase.from('products').update({ category_id: categoryId }).in('id', ids);
  if (error) throw new Error(error.message);
}

export async function applyColorsToProducts(ids: string[], colors: ProductColor[]) {
  if (!supabase) throw new Error('Supabase غير متصل');
  const { error } = await supabase.from('products').update({ colors }).in('id', ids);
  if (error) throw new Error(error.message);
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
  const { error } = await supabase.from('delivery_rates').upsert({
    ...rate,
    wilaya_code: Number(rate.wilaya_code),
  });
  if (error) throw new Error(error.message);
}

export async function updateOrderAdmin(
  id: string,
  patch: { status?: OrderStatus; tracking_number?: string; notes?: string }
) {
  if (!supabase) throw new Error('Supabase غير متصل');
  const { error } = await supabase.from('orders').update(patch).eq('id', id);
  if (error) throw new Error(error.message);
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

  // 7. Delivery rates (58 wilayas)
  const { error: delErr } = await supabase.from('delivery_rates').upsert(
    DEMO_DELIVERY_RATES.map((r) => ({ ...r, wilaya_code: Number(r.wilaya_code) })),
    { onConflict: 'wilaya_code' }
  );
  if (delErr) throw new Error(`Delivery: ${delErr.message}`);

  // 8. Default settings
  await saveSettingsMap(DEFAULT_STORE_SETTINGS);
}
