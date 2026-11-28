import { supabase } from '../lib/supabase';
import type { DeliveryRate } from '../types/store';

function normalizeRateRow(r: Record<string, unknown>): DeliveryRate {
  return {
    wilaya_code: Number(r.wilaya_code),
    wilaya_name: String(r.wilaya_name ?? ''),
    home_price: Number(r.home_price ?? 0),
    desk_price: Number(r.desk_price ?? 0),
    enabled: Boolean(r.enabled ?? true),
  };
}

export async function fetchEnabledWilayas(): Promise<{
  rates: DeliveryRate[];
  error: { message: string; code?: string } | null;
}> {
  const { data, error } = await supabase
    .from('delivery_rates')
    .select('wilaya_code, wilaya_name, home_price, desk_price, enabled')
    .eq('enabled', true)
    .order('wilaya_code', { ascending: true });

  if (error) {
    console.error('[Supabase delivery_rates Error]', {
      code: error.code,
      message: error.message,
    });
    return {
      rates: [],
      error: { message: error.message, code: error.code },
    };
  }

  return {
    rates: ((data as Array<Record<string, unknown>>) || []).map(normalizeRateRow),
    error: null,
  };
}

export async function fetchAllDeliveryRates(): Promise<DeliveryRate[]> {
  const { data, error } = await supabase
    .from('delivery_rates')
    .select('wilaya_code, wilaya_name, home_price, desk_price, enabled')
    .order('wilaya_code', { ascending: true });

  if (error) {
    throw new Error(`${error.code ? `${error.code}: ` : ''}${error.message}`);
  }

  return ((data as Array<Record<string, unknown>>) || []).map(normalizeRateRow);
}

export async function upsertDeliveryRate(rate: DeliveryRate): Promise<void> {
  const { error } = await supabase.from('delivery_rates').upsert({
    wilaya_code: Number(rate.wilaya_code),
    wilaya_name: rate.wilaya_name,
    home_price: Number(rate.home_price),
    desk_price: Number(rate.desk_price),
    enabled: Boolean(rate.enabled),
  });
  if (error) {
    throw new Error(`${error.code ? `${error.code}: ` : ''}${error.message}`);
  }
}
