const SUPABASE_PUBLIC_STORAGE_PREFIX =
  'https://jhfoebxozcmhkoogzqcv.supabase.co/storage/v1/object/public/';

export function optimizeStorageUrl(
  url?: string | null,
  opts?: { width?: number; quality?: number }
): string {
  const clean = (url || '').trim();
  if (!clean) return '';

  if (clean.startsWith(SUPABASE_PUBLIC_STORAGE_PREFIX)) {
    const isNetlifyHost =
      typeof window !== 'undefined' && window.location.hostname.endsWith('.netlify.app');
    if (isNetlifyHost && opts?.width) {
      const q = opts.quality ?? 76;
      return `/.netlify/images?url=${encodeURIComponent(clean)}&w=${opts.width}&q=${q}&fm=webp`;
    }
    const relPath = clean.slice(SUPABASE_PUBLIC_STORAGE_PREFIX.length);
    return `/sb-storage/${relPath}`;
  }

  return clean;
}
