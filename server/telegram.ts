import type { Request } from 'express';

export interface TelegramOrderItemPayload {
  kind?: 'product' | 'puzzle';
  name?: string;
  qty?: number;
  price?: number;
  type_name?: string;
  size?: string;
  color_ar?: string;
  color?: string;
  puzzle_summary?: {
    cellCount?: number;
    customCount?: number;
    discountPercent?: number;
    finalTotal?: number;
  };
}

export interface TelegramOrderPayload {
  order_number: string;
  customer_name: string;
  phone: string;
  wilaya_code?: number;
  wilaya_name?: string;
  commune?: string;
  address?: string;
  delivery_type?: 'home' | 'desk';
  desk_name?: string;
  hide_delivery?: boolean;
  notes?: string;
  coupon_code?: string;
  discount?: number;
  subtotal?: number;
  delivery_fee?: number;
  total?: number;
  currency?: string;
  is_custom?: boolean;
  custom_design_count?: number;
  items?: TelegramOrderItemPayload[];
}

const BOT_TOKEN_REGEX = /^\d+:[A-Za-z0-9_-]{20,}$/;
const CHAT_ID_REGEX = /^-?\d+$|^@[A-Za-z0-9_]{5,}$/;
const ORDER_NUM_REGEX = /^[A-Za-z0-9_-]{3,40}$/;

const DEDUP_TTL_MS = 60 * 60 * 1000;
const RATE_WINDOW_MS = 10 * 60 * 1000;
const RATE_MAX_REQUESTS = 10;

const sentOrdersCache = new Map<string, number>();
const ipRateMap = new Map<string, number[]>();

function escapeTelegramHtml(input: unknown): string {
  return String(input ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function cleanStr(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function cleanNum(val: unknown, fallback = 0): number {
  const n = Number(val);
  if (!Number.isFinite(n) || n < 0) return fallback;
  return Math.round(n * 100) / 100;
}

export function getTelegramConfig(): {
  token: string;
  chatId: string;
  hasToken: boolean;
  hasChatId: boolean;
  configured: boolean;
} {
  const rawToken = (process.env.TELEGRAM_BOT_TOKEN || '').trim();
  const rawChatId = (process.env.TELEGRAM_CHAT_ID || '').trim();
  const hasToken = BOT_TOKEN_REGEX.test(rawToken);
  const hasChatId = CHAT_ID_REGEX.test(rawChatId);
  return {
    token: hasToken ? rawToken : '',
    chatId: hasChatId ? rawChatId : '',
    hasToken,
    hasChatId,
    configured: hasToken && hasChatId,
  };
}

export function getClientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  return req.ip || req.socket.remoteAddress || 'unknown';
}

export function checkNotifyRateLimit(ip: string): boolean {
  const now = Date.now();
  const prev = ipRateMap.get(ip) || [];
  const recent = prev.filter((ts) => now - ts < RATE_WINDOW_MS);
  if (recent.length >= RATE_MAX_REQUESTS) {
    ipRateMap.set(ip, recent);
    return false;
  }
  recent.push(now);
  ipRateMap.set(ip, recent);
  if (ipRateMap.size > 1000) {
    for (const [k, timestamps] of ipRateMap.entries()) {
      const valid = timestamps.filter((ts) => now - ts < RATE_WINDOW_MS);
      if (valid.length === 0) ipRateMap.delete(k);
      else ipRateMap.set(k, valid);
    }
  }
  return true;
}

export function isDuplicateOrderNotification(orderNumber: string): boolean {
  const now = Date.now();
  const prevTs = sentOrdersCache.get(orderNumber);
  if (prevTs && now - prevTs < DEDUP_TTL_MS) {
    return true;
  }
  sentOrdersCache.set(orderNumber, now);
  if (sentOrdersCache.size > 2000) {
    for (const [k, ts] of sentOrdersCache.entries()) {
      if (now - ts >= DEDUP_TTL_MS) sentOrdersCache.delete(k);
    }
  }
  return false;
}

export function validateOrderPayload(
  raw: unknown
): { valid: true; data: TelegramOrderPayload } | { valid: false; error: string } {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { valid: false, error: 'بيانات الطلب غير صالحة' };
  }
  const obj = raw as Record<string, unknown>;
  const order_number = cleanStr(obj.order_number, 40);
  const customer_name = cleanStr(obj.customer_name, 120);
  const phone = cleanStr(obj.phone, 25);

  if (!ORDER_NUM_REGEX.test(order_number)) {
    return { valid: false, error: 'رقم الطلب غير صالح' };
  }
  if (customer_name.length < 2) {
    return { valid: false, error: 'اسم العميل غير صالح' };
  }
  if (phone.length < 8) {
    return { valid: false, error: 'رقم الهاتف غير صالح' };
  }

  const rawItems = Array.isArray(obj.items) ? obj.items.slice(0, 50) : [];
  const items: TelegramOrderItemPayload[] = rawItems
    .filter((it): it is Record<string, unknown> => Boolean(it) && typeof it === 'object')
    .map((it) => {
      const ps =
        it.puzzle_summary && typeof it.puzzle_summary === 'object'
          ? (it.puzzle_summary as Record<string, unknown>)
          : undefined;
      return {
        kind: it.kind === 'puzzle' ? 'puzzle' : 'product',
        name: cleanStr(it.name, 140),
        qty: Math.max(1, Math.min(999, Math.round(cleanNum(it.qty, 1)))),
        price: cleanNum(it.price, 0),
        type_name: cleanStr(it.type_name, 80) || undefined,
        size: cleanStr(it.size, 60) || undefined,
        color_ar: cleanStr(it.color_ar, 60) || undefined,
        color: cleanStr(it.color, 60) || undefined,
        puzzle_summary: ps
          ? {
              cellCount: Math.round(cleanNum(ps.cellCount, 0)),
              customCount: Math.round(cleanNum(ps.customCount, 0)),
              discountPercent: cleanNum(ps.discountPercent, 0),
              finalTotal: cleanNum(ps.finalTotal, 0),
            }
          : undefined,
      };
    });

  return {
    valid: true,
    data: {
      order_number,
      customer_name,
      phone,
      wilaya_code: typeof obj.wilaya_code === 'number' ? Math.round(obj.wilaya_code) : undefined,
      wilaya_name: cleanStr(obj.wilaya_name, 80) || undefined,
      commune: cleanStr(obj.commune, 100) || undefined,
      address: cleanStr(obj.address, 250) || undefined,
      delivery_type: obj.delivery_type === 'desk' ? 'desk' : 'home',
      desk_name: cleanStr(obj.desk_name, 160) || undefined,
      hide_delivery: Boolean(obj.hide_delivery),
      notes: cleanStr(obj.notes, 500) || undefined,
      coupon_code: cleanStr(obj.coupon_code, 40) || undefined,
      discount: cleanNum(obj.discount, 0),
      subtotal: cleanNum(obj.subtotal, 0),
      delivery_fee: cleanNum(obj.delivery_fee, 0),
      total: cleanNum(obj.total, 0),
      currency: cleanStr(obj.currency, 10) || 'DA',
      is_custom: Boolean(obj.is_custom),
      custom_design_count: Math.round(cleanNum(obj.custom_design_count, 0)),
      items,
    },
  };
}

export function formatOrderTelegramHtml(order: TelegramOrderPayload): string {
  const cur = escapeTelegramHtml(order.currency || 'DA');
  const lines: string[] = [];

  lines.push(
    order.is_custom ? '🎨 <b>طلب مخصص جديد!</b>' : '🛒 <b>طلب جديد في المتجر!</b>'
  );
  lines.push(`🧾 <b>رقم الطلب:</b> <code>${escapeTelegramHtml(order.order_number)}</code>`);
  lines.push(`👤 <b>العميل:</b> ${escapeTelegramHtml(order.customer_name)}`);
  lines.push(`📞 <b>الهاتف:</b> <code>${escapeTelegramHtml(order.phone)}</code>`);

  if (order.hide_delivery) {
    lines.push('🚚 <b>التوصيل:</b> بدون بيانات توصيل');
  } else {
    const wilayaLabel = order.wilaya_name
      ? order.wilaya_code
        ? `${order.wilaya_code} - ${order.wilaya_name}`
        : order.wilaya_name
      : order.wilaya_code
        ? `ولاية ${order.wilaya_code}`
        : 'غير محددة';
    lines.push(`📍 <b>الولاية:</b> ${escapeTelegramHtml(wilayaLabel)}`);

    if (order.delivery_type === 'desk') {
      lines.push(
        `🏢 <b>التوصيل:</b> مكتب ZR EXPRESS${
          order.desk_name ? ` — ${escapeTelegramHtml(order.desk_name)}` : ''
        }`
      );
    } else {
      lines.push('🏠 <b>التوصيل:</b> إلى المنزل');
      if (order.commune) {
        lines.push(`🗺️ <b>البلدية:</b> ${escapeTelegramHtml(order.commune)}`);
      }
      if (order.address) {
        lines.push(`📌 <b>العنوان:</b> ${escapeTelegramHtml(order.address)}`);
      }
    }
  }

  if (order.items && order.items.length > 0) {
    lines.push('');
    lines.push('📦 <b>المنتجات:</b>');
    for (const item of order.items) {
      if (item.kind === 'puzzle') {
        const count = item.puzzle_summary?.cellCount || 0;
        const custom = item.puzzle_summary?.customCount || 0;
        const pTotal = item.puzzle_summary?.finalTotal ?? item.price ?? 0;
        lines.push(
          `• <b>INFINITE PUZZEL</b> (${count} سداسي${custom > 0 ? `، ${custom} خاصة` : ''}) — ${escapeTelegramHtml(pTotal)} ${cur}`
        );
      } else {
        const qty = item.qty || 1;
        const details = [item.type_name, item.size, item.color_ar || item.color]
          .filter(Boolean)
          .map(escapeTelegramHtml)
          .join(' | ');
        const lineTotal = Math.round((item.price || 0) * qty);
        lines.push(
          `• <b>${escapeTelegramHtml(item.name || 'منتج')}</b> × ${qty}${
            details ? ` (${details})` : ''
          }${lineTotal > 0 ? ` — ${lineTotal} ${cur}` : ''}`
        );
      }
    }
  }

  if ((order.custom_design_count || 0) > 0) {
    lines.push(`🖼️ <b>صور مخصصة مرفقة:</b> ${order.custom_design_count}`);
  }

  lines.push('');
  if (typeof order.subtotal === 'number' && order.subtotal > 0) {
    lines.push(`💵 <b>المجموع الفرعي:</b> ${order.subtotal} ${cur}`);
  }
  if (order.coupon_code && (order.discount || 0) > 0) {
    lines.push(
      `🎟️ <b>الكوبون (${escapeTelegramHtml(order.coupon_code)}):</b> -${order.discount} ${cur}`
    );
  } else if (order.coupon_code) {
    lines.push(`🎟️ <b>الكوبون:</b> ${escapeTelegramHtml(order.coupon_code)}`);
  }
  if (!order.hide_delivery && typeof order.delivery_fee === 'number') {
    lines.push(
      `🚚 <b>سعر التوصيل:</b> ${
        order.delivery_fee === 0 ? 'مجاني' : `${order.delivery_fee} ${cur}`
      }`
    );
  }
  if (typeof order.total === 'number' && order.total > 0) {
    lines.push(`💰 <b>الإجمالي:</b> <b>${order.total} ${cur}</b>`);
  }

  if (order.notes) {
    lines.push('');
    lines.push(`📝 <b>ملاحظات:</b> ${escapeTelegramHtml(order.notes)}`);
  }

  return lines.join('\n');
}

export async function sendTelegramMessage(
  htmlText: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  const cfg = getTelegramConfig();
  if (!cfg.configured) {
    return {
      ok: false,
      error: 'إعدادات تلجرام غير مضبوطة على الخادم (TELEGRAM_BOT_TOKEN / TELEGRAM_CHAT_ID).',
    };
  }

  const endpoint = `https://api.telegram.org/bot${cfg.token}/sendMessage`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);

  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        chat_id: cfg.chatId,
        text: htmlText,
        parse_mode: 'HTML',
        disable_web_page_preview: true,
      }),
    });

    const json = (await res.json().catch(() => null)) as
      | { ok?: boolean; description?: string }
      | null;

    if (!res.ok || !json?.ok) {
      return {
        ok: false,
        error: json?.description || `Telegram API error (${res.status})`,
      };
    }

    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'تعذر الاتصال بخادم تلجرام',
    };
  } finally {
    clearTimeout(timeout);
  }
}
