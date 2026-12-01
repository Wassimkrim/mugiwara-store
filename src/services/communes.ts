import { supabase } from '../lib/supabase';
import { isAbortError, isNetworkError } from '../lib/cache';

export interface CommuneItem {
  id: number;
  wilaya_code?: number;
  name: string;
  name_ar: string;
}

export interface FetchCommunesResult {
  communes: CommuneItem[];
  error: { message: string; code?: string } | null;
}

const communesCache = new Map<number, CommuneItem[]>();

export function clearCommunesCache(wilayaCode?: number) {
  if (typeof wilayaCode === 'number' && !Number.isNaN(wilayaCode)) {
    communesCache.delete(Number(wilayaCode));
  } else {
    communesCache.clear();
  }
}

export async function fetchCommunesByWilaya(wilayaCode: number): Promise<FetchCommunesResult> {
  const code = Number(wilayaCode);
  if (!code || Number.isNaN(code)) {
    return { communes: [], error: null };
  }

  const cached = communesCache.get(code);
  if (cached && cached.length > 0) {
    return { communes: cached, error: null };
  }

  const { data, error } = await supabase
    .from('communes')
    .select('id, name, name_ar')
    .eq('wilaya_code', code)
    .order('name')
    .limit(500);

  if (error) {
    if (!isAbortError(error)) {
      if (isNetworkError(error)) {
        console.warn('[Supabase communes network fallback]', error.message);
      } else {
        console.error('[Supabase communes Error]', {
          code: error.code,
          message: error.message,
          wilaya_code: code,
        });
      }
    }
    return {
      communes: [],
      error: { message: error.message, code: error.code },
    };
  }

  const list = ((data as Array<Record<string, unknown>>) || []).map((row) => ({
    id: Number(row.id),
    wilaya_code: code,
    name: String(row.name ?? ''),
    name_ar: String(row.name_ar ?? ''),
  }));

  if (list.length > 0) {
    communesCache.set(code, list);
  }

  return { communes: list, error: null };
}

export async function fetchAdminCommunes(wilayaCode?: number): Promise<CommuneItem[]> {
  if (wilayaCode && !Number.isNaN(Number(wilayaCode))) {
    const code = Number(wilayaCode);
    const { data, error } = await supabase
      .from('communes')
      .select('id, wilaya_code, name, name_ar')
      .eq('wilaya_code', code)
      .order('name')
      .limit(500);

    if (error) {
      throw new Error(`${error.code ? `${error.code}: ` : ''}${error.message}`);
    }

    return ((data as Array<Record<string, unknown>>) || []).map((row) => ({
      id: Number(row.id),
      wilaya_code: Number(row.wilaya_code ?? code),
      name: String(row.name ?? ''),
      name_ar: String(row.name_ar ?? ''),
    }));
  }

  // Paginate in chunks of 1000 to retrieve all 1541 communes cleanly when viewing all wilayas
  const all: CommuneItem[] = [];
  let from = 0;
  const pageSize = 1000;
  while (true) {
    const { data, error } = await supabase
      .from('communes')
      .select('id, wilaya_code, name, name_ar')
      .order('wilaya_code', { ascending: true })
      .order('name', { ascending: true })
      .range(from, from + pageSize - 1);

    if (error) {
      throw new Error(`${error.code ? `${error.code}: ` : ''}${error.message}`);
    }

    const batch = ((data as Array<Record<string, unknown>>) || []).map((row) => ({
      id: Number(row.id),
      wilaya_code: Number(row.wilaya_code),
      name: String(row.name ?? ''),
      name_ar: String(row.name_ar ?? ''),
    }));
    all.push(...batch);
    if (batch.length < pageSize) break;
    from += pageSize;
  }

  return all;
}

export async function createCommune(input: {
  wilaya_code: number;
  name: string;
  name_ar: string;
}): Promise<CommuneItem> {
  const code = Number(input.wilaya_code);
  const { data, error } = await supabase
    .from('communes')
    .insert({
      wilaya_code: code,
      name: input.name.trim(),
      name_ar: input.name_ar.trim(),
    })
    .select('id, wilaya_code, name, name_ar')
    .single();

  if (error) {
    throw new Error(`${error.code ? `${error.code}: ` : ''}${error.message}`);
  }

  clearCommunesCache(code);
  return {
    id: Number(data.id),
    wilaya_code: Number(data.wilaya_code),
    name: String(data.name ?? ''),
    name_ar: String(data.name_ar ?? ''),
  };
}

export async function updateCommune(
  id: number,
  input: { wilaya_code: number; name: string; name_ar: string },
  previousWilayaCode?: number
): Promise<CommuneItem> {
  const code = Number(input.wilaya_code);
  const { data, error } = await supabase
    .from('communes')
    .update({
      wilaya_code: code,
      name: input.name.trim(),
      name_ar: input.name_ar.trim(),
    })
    .eq('id', id)
    .select('id, wilaya_code, name, name_ar')
    .single();

  if (error) {
    throw new Error(`${error.code ? `${error.code}: ` : ''}${error.message}`);
  }

  clearCommunesCache(code);
  if (previousWilayaCode && previousWilayaCode !== code) {
    clearCommunesCache(previousWilayaCode);
  }

  return {
    id: Number(data.id),
    wilaya_code: Number(data.wilaya_code),
    name: String(data.name ?? ''),
    name_ar: String(data.name_ar ?? ''),
  };
}

export async function deleteCommune(id: number, wilayaCode?: number): Promise<void> {
  const { error } = await supabase.from('communes').delete().eq('id', id);
  if (error) {
    throw new Error(`${error.code ? `${error.code}: ` : ''}${error.message}`);
  }
  clearCommunesCache(wilayaCode);
}
