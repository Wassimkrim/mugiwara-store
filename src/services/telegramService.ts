import { supabase } from '../lib/supabase';
import type { OrderItemPayload } from '../types/store';

export interface NotifyOrderTelegramInput {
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
  items?: OrderItemPayload[];
}

export interface TelegramStatusResult {
  configured: boolean;
  hasToken: boolean;
  hasChatId: boolean;
}

export async function notifyOrderTelegram(
  payload: NotifyOrderTelegramInput
): Promise<void> {
  try {
    const res = await fetch('/api/orders/notify-telegram', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const errData = (await res.json().catch(() => null)) as { message?: string } | null;
      console.warn('[Telegram notification skipped/failed]', res.status, errData?.message);
    }
  } catch (err) {
    console.warn('[Telegram notification network error]', err);
  }
}

async function getAdminAccessToken(): Promise<string> {
  if (!supabase) throw new Error('Supabase غير متصل');
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error('انتهت جلسة المدير، يرجى إعادة تسجيل الدخول');
  return token;
}

export async function fetchTelegramStatus(): Promise<TelegramStatusResult> {
  const token = await getAdminAccessToken();
  const res = await fetch('/api/telegram/status', {
    headers: { Authorization: `Bearer ${token}` },
  });
  const json = (await res.json().catch(() => null)) as
    | (TelegramStatusResult & { ok?: boolean; message?: string })
    | null;
  if (!res.ok || !json?.ok) {
    throw new Error(json?.message || 'تعذر التحقق من حالة تلجرام');
  }
  return {
    configured: Boolean(json.configured),
    hasToken: Boolean(json.hasToken),
    hasChatId: Boolean(json.hasChatId),
  };
}

export async function sendTelegramTestMessage(): Promise<void> {
  const token = await getAdminAccessToken();
  const res = await fetch('/api/telegram/test', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
  });
  const json = (await res.json().catch(() => null)) as
    | { ok?: boolean; message?: string }
    | null;
  if (!res.ok || !json?.ok) {
    throw new Error(json?.message || 'فشل إرسال الرسالة التجريبية إلى تلجرام');
  }
}
