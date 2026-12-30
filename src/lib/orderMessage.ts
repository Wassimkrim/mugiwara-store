import type { OrderSummaryData, OrderSummaryItemData } from '../types/store';

export interface FormatOrderMessageOptions {
  storeName?: string;
  title?: string;
  currency?: string;
  isFallback?: boolean;
}

export const DEFAULT_WHATSAPP_ORDER_SETTINGS = {
  enabled: true,
  auto_open: true,
  title: 'طلب جديد',
} as const;

export function formatPriceWithSpaces(amount: number, currency = 'DA'): string {
  const rounded = Math.round(Number(amount) || 0);
  const sign = rounded < 0 ? '-' : '';
  const grouped = String(Math.abs(rounded)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `\u200E${sign}${grouped} ${currency}\u200E`;
}

export function formatWhatsappDigits(raw: string): string {
  const digits = (raw || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('00')) {
    return digits.slice(2);
  }
  if (digits.startsWith('0')) {
    return `213${digits.slice(1)}`;
  }
  if (digits.length === 9 && /^[567]/.test(digits)) {
    return `213${digits}`;
  }
  return digits;
}

export function isValidInternationalWhatsapp(raw: string): boolean {
  const trimmed = (raw || '').trim();
  if (!trimmed) return true;
  return /^[1-9]\d{9,14}$/.test(trimmed);
}

export function hasOrderCustomerImages(summary: Partial<OrderSummaryData> | null | undefined): boolean {
  if (!summary) return false;
  if (summary.is_custom) return true;
  if (Number(summary.custom_count || 0) > 0) return true;
  const items = Array.isArray(summary.items) ? summary.items : [];
  return items.some((it) => {
    if (Number(it.custom_count || 0) > 0) return true;
    if (Number(it.puzzle_summary?.customCount || 0) > 0) return true;
    if (Array.isArray(it.cells)) {
      return it.cells.some((c) => 'custom_path' in c && Boolean(c.custom_path));
    }
    return false;
  });
}

function clipText(value: string | null | undefined, maxLen: number): string {
  const clean = (value || '').replace(/\s+/g, ' ').trim();
  if (!clean) return '';
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, Math.max(1, maxLen - 1)).trimEnd()}…`;
}

function formatSingleItemLines(
  item: OrderSummaryItemData,
  index: number,
  currency: string,
  maxNameLen = 55
): string[] {
  if (item.kind === 'puzzle') {
    const cellCount =
      Number(item.cell_count ?? item.puzzle_summary?.cellCount ?? (Array.isArray(item.cells) ? item.cells.length : 0)) || 0;
    const customFromCells = Array.isArray(item.cells)
      ? item.cells.filter((c) => 'custom_path' in c && Boolean(c.custom_path)).length
      : 0;
    const customCount =
      Number(item.custom_count ?? item.puzzle_summary?.customCount ?? customFromCells) || 0;
    const tierPercent =
      Number(item.tier_percent ?? item.discount_percent ?? item.puzzle_summary?.discountPercent ?? 0) || 0;
    const puzzlePrice =
      Number(item.line_total ?? item.final_total ?? item.puzzle_summary?.finalTotal ?? item.price ?? 0) || 0;

    const lines = [
      `${index + 1}) INFINITE PUZZEL: ${cellCount} سداسي${customCount > 0 ? ` (${customCount} صور خاصة)` : ''} = ${formatPriceWithSpaces(puzzlePrice, currency)}`,
    ];
    if (tierPercent > 0) {
      lines.push(`خصم الكمية: ${Math.round(tierPercent)}%`);
    }
    return lines;
  }

  const rawName = (item.name || item.product_name || 'منتج').trim();
  const name = clipText(rawName, maxNameLen);
  const qty = Math.max(1, Math.round(Number(item.qty) || 1));
  const unitPrice = Number(item.unit_price ?? item.price ?? 0) || 0;
  const lineTotal =
    item.line_total !== undefined && item.line_total !== null
      ? Number(item.line_total) || 0
      : unitPrice * qty;

  const variantParts = [
    item.type_name?.trim(),
    item.size?.trim(),
    (item.color_ar || item.color || '').trim(),
  ].filter(Boolean);
  const variantText = variantParts.length > 0 ? ` (${variantParts.join(' / ')})` : '';

  return [`${index + 1}) ${name}${variantText} × ${qty} = ${formatPriceWithSpaces(lineTotal, currency)}`];
}

function buildMessageBody(
  summary: OrderSummaryData,
  options: FormatOrderMessageOptions,
  limits: {
    maxItems: number;
    includeNotes: boolean;
    maxNameLen: number;
    maxAddressLen: number;
    maxItemNameLen: number;
  }
): string {
  const storeName = (options.storeName || 'MUGIWARA STORE').trim();
  const title = (options.title || DEFAULT_WHATSAPP_ORDER_SETTINGS.title).trim() || DEFAULT_WHATSAPP_ORDER_SETTINGS.title;
  const currency = (options.currency || 'DA').trim() || 'DA';

  const lines: string[] = [];
  lines.push(`🛒 ${title} من ${storeName}`);
  lines.push(`رقم الطلب: ${summary.order_number}`);
  if (summary.is_custom) {
    lines.push('طلب مخصص');
  }

  lines.push('');
  lines.push(`👤 الاسم: ${clipText(summary.customer_name, limits.maxNameLen)}`);
  lines.push(`📞 الهاتف: ${summary.phone}`);

  const wilayaDisplay = summary.wilaya_name
    ? `${summary.wilaya_code} - ${summary.wilaya_name}`
    : String(summary.wilaya_code || '');
  lines.push(`📍 الولاية: ${wilayaDisplay}`);
  if (summary.commune?.trim()) {
    lines.push(`البلدية: ${clipText(summary.commune, 50)}`);
  }

  if (summary.delivery_type === 'desk') {
    lines.push('🏢 التوصيل: مكتب ZR EXPRESS');
    const deskLabel = clipText(summary.desk_name || summary.address, limits.maxAddressLen);
    if (deskLabel) {
      lines.push(`المكتب: ${deskLabel}`);
    }
  } else {
    lines.push('🏠 التوصيل: إلى المنزل (ZR EXPRESS)');
    const addr = clipText(summary.address, limits.maxAddressLen);
    if (addr) {
      lines.push(`العنوان: ${addr}`);
    }
  }

  const allItems = Array.isArray(summary.items) ? summary.items : [];
  if (allItems.length > 0) {
    lines.push('');
    lines.push('🧾 المنتجات:');
    const shownCount = Math.min(allItems.length, limits.maxItems);
    for (let i = 0; i < shownCount; i += 1) {
      lines.push(...formatSingleItemLines(allItems[i], i, currency, limits.maxItemNameLen));
    }
    const extraCount = allItems.length - shownCount;
    if (extraCount > 0) {
      lines.push(`+ ${extraCount} منتجات أخرى`);
    }
  }

  lines.push('');
  lines.push(`المجموع: ${formatPriceWithSpaces(summary.subtotal, currency)}`);
  if (Number(summary.discount || 0) > 0) {
    const codeLabel = summary.coupon_code ? ` (${summary.coupon_code})` : '';
    lines.push(`الخصم${codeLabel}: ${formatPriceWithSpaces(-Math.abs(Number(summary.discount) || 0), currency)}`);
  }
  lines.push(
    `التوصيل: ${
      Number(summary.delivery_fee || 0) <= 0
        ? 'مجاني'
        : formatPriceWithSpaces(summary.delivery_fee, currency)
    }`
  );
  lines.push(`💰 الإجمالي: ${formatPriceWithSpaces(summary.total, currency)} (الدفع عند الاستلام)`);

  if (limits.includeNotes && summary.notes?.trim()) {
    lines.push(`📝 ملاحظات: ${clipText(summary.notes, 300)}`);
  }

  if (options.isFallback) {
    lines.push('(الأسعار النهائية تُؤكَّد عند الاتصال)');
  }

  return lines.join('\n');
}

export function buildWhatsappOrderUrl(waNumber: string, message: string): string {
  const digits = formatWhatsappDigits(waNumber);
  if (!digits) return '';
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export function formatOrderWhatsAppMessage(
  summary: OrderSummaryData,
  options: FormatOrderMessageOptions & { whatsappNumber?: string } = {}
): string {
  const waDigits = formatWhatsappDigits(options.whatsappNumber || '213771288461') || '213771288461';
  const fitsBudget = (text: string) =>
    text.length <= 1500 && buildWhatsappOrderUrl(waDigits, text).length <= 2000;

  // Step 1: full message with up to 10 items and notes (max 300 chars)
  let msg = buildMessageBody(summary, options, {
    maxItems: 10,
    includeNotes: true,
    maxNameLen: 60,
    maxAddressLen: 100,
    maxItemNameLen: 55,
  });
  if (fitsBudget(msg)) return msg;

  // Step 2: drop notes first
  msg = buildMessageBody(summary, options, {
    maxItems: 10,
    includeNotes: false,
    maxNameLen: 50,
    maxAddressLen: 80,
    maxItemNameLen: 48,
  });
  if (fitsBudget(msg)) return msg;

  // Step 3: reduce visible items progressively (5 -> 3 -> 1) and clip names/addresses tighter
  for (const itemCap of [5, 3, 1]) {
    msg = buildMessageBody(summary, options, {
      maxItems: itemCap,
      includeNotes: false,
      maxNameLen: 36,
      maxAddressLen: 60,
      maxItemNameLen: 36,
    });
    if (fitsBudget(msg)) return msg;
  }

  // Final safety: trim message strictly if an extreme URL encoding still exceeds 2000 chars
  while (msg.length > 80 && !fitsBudget(msg)) {
    msg = msg.slice(0, msg.length - 40).trimEnd() + '…';
  }
  return msg;
}
