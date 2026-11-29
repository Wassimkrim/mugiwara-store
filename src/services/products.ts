import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { DEMO_PRODUCTS } from '../data/demoData';
import type { Product, ProductSection } from '../types/store';

export interface GetTrendingOptions {
  section?: ProductSection;
  categoryId?: string;
  limit?: number;
}

export interface ProductStatRow {
  product_id: string;
  name: string;
  images: string[] | null;
  section: ProductSection;
  category_id: string | null;
  is_trending: boolean;
  sort_order: number;
  views: number;
  cart_adds: number;
  total_events: number;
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
  // Cache check for 30s to avoid extra queries on rapid clicks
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

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Fetches trending products strictly via the Postgres RPC `get_trending`.
 * Never computes trending in the browser when Supabase is connected.
 */
export async function getTrendingProducts(
  options: GetTrendingOptions = {}
): Promise<Product[]> {
  const { section, categoryId, limit = 15 } = options;
  const isDemoCategory = Boolean(categoryId && !UUID_REGEX.test(categoryId));

  if (!isSupabaseConfigured || !supabase || isDemoCategory) {
    let demo = DEMO_PRODUCTS.filter((p) => p.active);
    if (section) demo = demo.filter((p) => p.section === section);
    if (categoryId) demo = demo.filter((p) => p.category_id === categoryId);
    return demo.slice(0, limit);
  }

  const { data, error } = await supabase.rpc('get_trending', {
    p_section: section ?? null,
    p_category: categoryId ?? null,
    p_limit: limit,
  });

  if (error || !Array.isArray(data)) {
    return [];
  }

  return data as Product[];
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
    section: (row.section as ProductSection) || 'mugs',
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
