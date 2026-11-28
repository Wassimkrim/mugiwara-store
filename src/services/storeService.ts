import { supabase, isSupabaseConfigured } from '../lib/supabase';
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
  ColorPaletteItem,
  CouponType,
  DeliveryRate,
  DeliveryType,
  HeroSlide,
  OrderItemPayload,
  Product,
  ProductType,
  SectionItem,
  StoreSettings,
  SubFilter,
} from '../types/store';
import { convertImageToWebP } from '../utils/imageWebp';

export interface StorefrontSnapshot {
  settings: StoreSettings;
  categories: Category[];
  subFilters: SubFilter[];
  productTypes: ProductType[];
  sections: SectionItem[];
  heroSlides: HeroSlide[];
  products: Product[];
  deliveryRates: DeliveryRate[];
  usingDemoFallback: boolean;
}

function mergeSettings(rows: Array<{ key: string; value: unknown }>): StoreSettings {
  const merged: StoreSettings = structuredClone(DEFAULT_STORE_SETTINGS);
  for (const row of rows) {
    if (!row || !row.key) continue;
    const val = row.value;
    switch (row.key) {
      case 'store_name':
        if (typeof val === 'string' && val.trim()) merged.store_name = val;
        break;
      case 'logo_url':
        if (typeof val === 'string' && val.trim()) merged.logo_url = val;
        break;
      case 'favicon_url':
        if (typeof val === 'string' && val.trim()) merged.favicon_url = val;
        break;
      case 'bg1_url':
        if (typeof val === 'string' && val.trim()) merged.bg1_url = val;
        break;
      case 'bg2_url':
        if (typeof val === 'string' && val.trim()) merged.bg2_url = val;
        break;
      case 'colors':
        if (val && typeof val === 'object') {
          merged.colors = { ...merged.colors, ...(val as StoreSettings['colors']) };
        }
        break;
      case 'color_palette':
        if (Array.isArray(val)) {
          merged.color_palette = val as ColorPaletteItem[];
        }
        break;
      case 'fonts':
        if (val && typeof val === 'object') {
          const f = val as Partial<StoreSettings['fonts']>;
          const latin = f.latin
            ? { ...merged.fonts.latin, ...f.latin }
            : {
                ...merged.fonts.latin,
                family: f.latin_name || merged.fonts.latin.family,
                url: f.latin_url || merged.fonts.latin.url,
                source: f.latin_url ? ('file' as const) : ('google' as const),
              };
          const arabic = f.arabic
            ? { ...merged.fonts.arabic, ...f.arabic }
            : {
                ...merged.fonts.arabic,
                family: f.arabic_name || merged.fonts.arabic.family,
                url: f.arabic_url || merged.fonts.arabic.url,
                source: 'file' as const,
              };
          merged.fonts = {
            ...merged.fonts,
            ...f,
            latin,
            arabic,
            latin_name: latin.family,
            latin_url: latin.url,
            arabic_name: arabic.family,
            arabic_url: arabic.url,
          };
        }
        break;
      case 'phone':
        if (typeof val === 'string') merged.phone = val;
        break;
      case 'whatsapp':
        if (typeof val === 'string') merged.whatsapp = val;
        break;
      case 'facebook':
        if (typeof val === 'string') merged.facebook = val;
        break;
      case 'instagram':
        if (typeof val === 'string') merged.instagram = val;
        break;
      case 'tiktok':
        if (typeof val === 'string') merged.tiktok = val;
        break;
      case 'address':
        if (typeof val === 'string') merged.address = val;
        break;
      case 'working_hours':
        if (typeof val === 'string') merged.working_hours = val;
        break;
      case 'about_title':
        if (typeof val === 'string') merged.about_title = val;
        break;
      case 'about_title_ar':
        if (typeof val === 'string') merged.about_title_ar = val;
        break;
      case 'about_text':
        if (typeof val === 'string') merged.about_text = val;
        break;
      case 'about_text_ar':
        if (typeof val === 'string') merged.about_text_ar = val;
        break;
      case 'about_image':
        if (typeof val === 'string') merged.about_image = val;
        break;
      case 'footer_text':
        if (typeof val === 'string') merged.footer_text = val;
        break;
      case 'currency_label':
        if (typeof val === 'string' && val.trim()) merged.currency_label = val;
        break;
      case 'maintenance_mode':
        if (typeof val === 'boolean') merged.maintenance_mode = val;
        break;
      case 'maintenance_message':
        if (typeof val === 'string') merged.maintenance_message = val;
        break;
      case 'hero_interval_seconds':
        if (typeof val === 'number' && val > 0) merged.hero_interval_seconds = val;
        break;
      case 'promo_strip':
        if (val && typeof val === 'object') {
          merged.promo_strip = { ...merged.promo_strip, ...(val as StoreSettings['promo_strip']) };
        }
        break;
      case 'green_button':
        if (val && typeof val === 'object') {
          merged.green_button = { ...merged.green_button, ...(val as StoreSettings['green_button']) };
        }
        break;
      case 'free_delivery_threshold':
        if (val && typeof val === 'object' && 'amount' in val) {
          merged.free_delivery_threshold = {
            amount: Number((val as { amount: number }).amount) || 0,
          };
        }
        break;
      case 'trending_config':
        if (val && typeof val === 'object') {
          const obj = val as Partial<{ mode: 'auto' | 'manual' | 'mixed'; days: number; limit: number }>;
          merged.trending_config = {
            mode:
              obj.mode === 'auto' || obj.mode === 'manual' || obj.mode === 'mixed'
                ? obj.mode
                : merged.trending_config?.mode || 'mixed',
            days:
              obj.days === 7 || obj.days === 30 || obj.days === 90 || obj.days === 3650
                ? obj.days
                : merged.trending_config?.days || 30,
            limit: Number(obj.limit) > 0 ? Number(obj.limit) : merged.trending_config?.limit || 15,
          };
        }
        break;
      case 'interface_texts':
        if (val && typeof val === 'object') {
          merged.interface_texts = {
            ...merged.interface_texts,
            ...(val as StoreSettings['interface_texts']),
          };
        }
        break;
    }
  }
  return merged;
}

export async function fetchStorefrontSnapshot(): Promise<StorefrontSnapshot> {
  if (!isSupabaseConfigured || !supabase) {
    return {
      settings: DEFAULT_STORE_SETTINGS,
      categories: DEMO_CATEGORIES,
      subFilters: DEMO_SUB_FILTERS,
      productTypes: DEMO_PRODUCT_TYPES,
      sections: DEMO_SECTIONS,
      heroSlides: DEMO_HERO_SLIDES,
      products: DEMO_PRODUCTS,
      deliveryRates: DEMO_DELIVERY_RATES,
      usingDemoFallback: true,
    };
  }

  try {
    const [
      settingsRes,
      categoriesRes,
      subFiltersRes,
      productTypesRes,
      sectionsRes,
      heroSlidesRes,
      productsRes,
      deliveryRes,
    ] = await Promise.all([
      supabase.from('settings').select('key, value'),
      supabase.from('categories').select('*').eq('active', true).order('sort_order', { ascending: true }),
      supabase.from('sub_filters').select('*').order('sort_order', { ascending: true }),
      supabase.from('product_types').select('*').eq('active', true).order('sort_order', { ascending: true }),
      supabase.from('sections').select('*').eq('active', true).order('sort_order', { ascending: true }),
      supabase.from('hero_slides').select('*').eq('active', true).order('sort_order', { ascending: true }),
      supabase.from('products').select('*').eq('active', true).order('sort_order', { ascending: true }),
      supabase.from('delivery_rates').select('*').eq('enabled', true).order('wilaya_code', { ascending: true }),
    ]);

    const settingsRows = settingsRes.data || [];
    const categories = (categoriesRes.data as Category[]) || [];
    const subFilters = (subFiltersRes.data as SubFilter[]) || [];
    const productTypes = (productTypesRes.data as ProductType[]) || [];
    const sections = (sectionsRes.data as SectionItem[]) || [];
    const heroSlides = (heroSlidesRes.data as HeroSlide[]) || [];
    const products = (productsRes.data as Product[]) || [];
    const deliveryRates = (deliveryRes.data as DeliveryRate[]) || [];

    const hasRealCatalog = products.length > 0 || categories.length > 0;

    return {
      settings: settingsRows.length > 0 ? mergeSettings(settingsRows) : DEFAULT_STORE_SETTINGS,
      categories: hasRealCatalog ? categories : DEMO_CATEGORIES,
      subFilters: hasRealCatalog ? subFilters : DEMO_SUB_FILTERS,
      productTypes: productTypes.length > 0 ? productTypes : hasRealCatalog ? [] : DEMO_PRODUCT_TYPES,
      sections: sections.length > 0 ? sections : DEMO_SECTIONS,
      heroSlides: heroSlides.length > 0 ? heroSlides : DEMO_HERO_SLIDES,
      products: hasRealCatalog ? products : DEMO_PRODUCTS,
      deliveryRates: deliveryRates.length > 0 ? deliveryRates : DEMO_DELIVERY_RATES,
      usingDemoFallback: !hasRealCatalog,
    };
  } catch (err) {
    console.warn('Failed to load Supabase storefront snapshot, falling back to demo data:', err);
    return {
      settings: DEFAULT_STORE_SETTINGS,
      categories: DEMO_CATEGORIES,
      subFilters: DEMO_SUB_FILTERS,
      productTypes: DEMO_PRODUCT_TYPES,
      sections: DEMO_SECTIONS,
      heroSlides: DEMO_HERO_SLIDES,
      products: DEMO_PRODUCTS,
      deliveryRates: DEMO_DELIVERY_RATES,
      usingDemoFallback: true,
    };
  }
}

export function subscribeToStorefrontChanges(onUpdate: () => void): () => void {
  if (!isSupabaseConfigured || !supabase) return () => {};

  const tables = [
    'settings',
    'categories',
    'sub_filters',
    'product_types',
    'sections',
    'hero_slides',
    'products',
    'delivery_rates',
  ];

  const channel = supabase.channel('public-storefront-live');
  for (const table of tables) {
    channel.on('postgres_changes', { event: '*', schema: 'public', table }, () => {
      onUpdate();
    });
  }
  channel.subscribe();

  return () => {
    supabase?.removeChannel(channel);
  };
}

export interface CreateOrderInput {
  customer_name: string;
  phone: string;
  wilaya_code: string;
  commune: string;
  address: string;
  delivery_type: DeliveryType;
  desk_name?: string;
  notes?: string;
  coupon_code?: string;
  items: OrderItemPayload[];
  is_custom?: boolean;
  custom_design_urls?: string[];
}

export interface CheckCouponResult {
  valid: boolean;
  code: string;
  type?: CouponType;
  value?: number;
  discount: number;
  free_shipping?: boolean;
  message?: string;
}

export async function checkCouponRpc(
  code: string,
  subtotal: number
): Promise<CheckCouponResult> {
  const cleanCode = code.trim().toUpperCase();
  if (!cleanCode) {
    return { valid: false, code: '', discount: 0, message: 'يرجى إدخال كود الخصم' };
  }
  if (!isSupabaseConfigured || !supabase) {
    if (cleanCode === 'MUGI10') {
      const discount = Math.round(subtotal * 0.1);
      return { valid: true, code: cleanCode, type: 'percent', value: 10, discount };
    }
    return { valid: false, code: cleanCode, discount: 0, message: 'كود الخصم غير صالح أو منتهي' };
  }

  const { data, error } = await supabase.rpc('check_coupon', {
    p_code: cleanCode,
    p_subtotal: subtotal,
  });

  if (error) {
    return {
      valid: false,
      code: cleanCode,
      discount: 0,
      message: mapOrderRpcError(error.message || 'invalid_coupon'),
    };
  }

  if (data && typeof data === 'object') {
    const obj = data as Record<string, unknown>;
    const valid = Boolean(obj.valid);
    if (!valid) {
      return {
        valid: false,
        code: cleanCode,
        discount: 0,
        message: mapOrderRpcError(String(obj.error || obj.message || 'invalid_coupon')),
      };
    }
    const type = obj.type as CouponType | undefined;
    const value = Number(obj.value ?? 0);
    const discount = Number(obj.discount ?? 0);
    return {
      valid: true,
      code: cleanCode,
      type,
      value,
      discount,
      free_shipping: type === 'free_shipping' || Boolean(obj.free_shipping),
    };
  }

  return { valid: false, code: cleanCode, discount: 0, message: 'كود الخصم غير صالح أو منتهي' };
}

export function mapOrderRpcError(rawMessage: string): string {
  const lower = rawMessage.toLowerCase();
  if (lower.includes('invalid_color')) {
    return 'اللون غير متوفر';
  }
  if (lower.includes('color_unavailable')) {
    return 'هذا اللون نفد';
  }
  if (lower.includes('coupon_min_order')) {
    return 'الطلب أقل من الحد الأدنى للكود';
  }
  if (lower.includes('invalid_coupon')) {
    return 'كود الخصم غير صالح أو منتهي';
  }
  if (lower.includes('rate_limited')) {
    return 'لقد أرسلت طلباً منذ قليل. يرجى الانتظار قليلاً قبل إرسال طلب جديد.';
  }
  if (lower.includes('invalid_phone')) {
    return 'رقم الهاتف غير صالح. يرجى إدخال رقم جزائري صحيح يبدأ بـ 05 أو 06 أو 07 ومكوّن من 10 أرقام.';
  }
  if (lower.includes('invalid_wilaya')) {
    return 'الولاية المختارة غير متوفرة حالياً للتوصيل.';
  }
  if (lower.includes('invalid_product')) {
    return 'أحد المنتجات المختارة غير متوفر حالياً. يرجى تحديث السلة.';
  }
  if (lower.includes('invalid_name')) {
    return 'يرجى إدخال الاسم الكامل بشكل صحيح.';
  }
  return 'تعذر تسجيل الطلب حالياً. يرجى المحاولة مرة أخرى أو التواصل معنا عبر واتساب.';
}

export async function submitOrderRpc(
  payload: CreateOrderInput
): Promise<{ order_number: string; demo?: boolean }> {
  if (!isSupabaseConfigured || !supabase) {
    const randomNum = String(Math.floor(100 + Math.random() * 900)).padStart(6, '0');
    return { order_number: `MGW-${randomNum}`, demo: true };
  }

  const { data, error } = await supabase.rpc('create_order', { p: payload });
  if (error) {
    throw new Error(mapOrderRpcError(error.message || 'unknown_error'));
  }

  if (typeof data === 'string') {
    return { order_number: data };
  }
  if (data && typeof data === 'object' && 'order_number' in data) {
    return { order_number: String((data as { order_number: string }).order_number) };
  }
  return { order_number: 'MGW-000001' };
}

export async function uploadCustomDesignFile(file: File): Promise<string> {
  const webpFile = await convertImageToWebP(file, 1600, 0.88);
  if (!isSupabaseConfigured || !supabase) {
    return URL.createObjectURL(webpFile);
  }

  const ext = 'webp';
  const filePath = `orders/${Date.now()}-${Math.random().toString(36).slice(2, 10)}.${ext}`;
  const { error } = await supabase.storage
    .from('custom-designs')
    .upload(filePath, webpFile, {
      contentType: 'image/webp',
      upsert: false,
    });

  if (error) {
    throw new Error('تعذر رفع التصميم، يرجى التأكد من حجم ونوع الصورة.');
  }

  return filePath;
}
