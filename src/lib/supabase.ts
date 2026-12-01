import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { isAbortError, isNetworkError } from './cache';
import { recordSupabaseBootRequest } from './perf';

const FALLBACK_SUPABASE_URL = 'https://jhfoebxozcmhkoogzqcv.supabase.co';
const FALLBACK_SUPABASE_ANON_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImpoZm9lYnhvemNtaGtvb2d6cWN2Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU4MTg5MTQsImV4cCI6MjExMTM5NDkxNH0.RtCRBCvA3taazwcgVDA0fevB34FeCTml6jyXS5SQ7I4';

const envUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() || '';
const envKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() || '';

const supabaseUrl =
  envUrl && !envUrl.includes('your-project-id') ? envUrl : FALLBACK_SUPABASE_URL;

const supabaseAnonKey =
  envKey && !envKey.includes('your-supabase-anon-key')
    ? envKey
    : FALLBACK_SUPABASE_ANON_KEY;

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

let preferProxyOrigin = false;

function waitWithAbort(ms: number, signal?: AbortSignal | null): Promise<void> {
  if (signal?.aborted) {
    return Promise.reject(new DOMException('Request aborted', 'AbortError'));
  }
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(new DOMException('Request aborted', 'AbortError'));
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

function buildProxyUrl(rawUrl: string): string | null {
  if (typeof window === 'undefined') return null;
  const normalizedBase = supabaseUrl.replace(/\/+$/, '');
  if (!rawUrl.startsWith(normalizedBase)) return null;
  const rest = rawUrl.slice(normalizedBase.length);
  return `${window.location.origin}/sb-proxy${rest.startsWith('/') ? rest : `/${rest}`}`;
}

async function tryProxyFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response | null> {
  const rawUrl = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
  const proxyUrl = buildProxyUrl(rawUrl);
  if (!proxyUrl) return null;

  let proxyInit: RequestInit | undefined = init;
  if (input instanceof Request) {
    const cloned = input.clone();
    proxyInit = {
      method: init?.method ?? cloned.method,
      headers: init?.headers ?? cloned.headers,
      body: init?.body ?? (cloned.method !== 'GET' && cloned.method !== 'HEAD' ? await cloned.arrayBuffer() : undefined),
      signal: init?.signal ?? input.signal,
      credentials: 'same-origin',
    };
  }

  const res = await fetch(proxyUrl, proxyInit);
  const isProxyHeader = res.headers.get('x-sb-proxy') === '1';
  const contentType = (res.headers.get('content-type') || '').toLowerCase();
  // Reject SPA HTML fallback if hosting environment does not serve /sb-proxy/*
  if (!isProxyHeader && contentType.includes('text/html')) {
    return null;
  }
  return res;
}

async function resilientSupabaseFetch(
  input: RequestInfo | URL,
  init?: RequestInit
): Promise<Response> {
  const signal = init?.signal ?? (input instanceof Request ? input.signal : undefined);
  if (signal?.aborted) {
    throw new DOMException('Request aborted', 'AbortError');
  }

  const rawUrl =
    typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
  recordSupabaseBootRequest(rawUrl);

  // If a prior direct fetch failed due to network blocking, try same-origin proxy first
  if (preferProxyOrigin) {
    try {
      const proxied = await tryProxyFetch(input, init);
      if (proxied) return proxied;
    } catch (err) {
      if (isAbortError(err) || signal?.aborted) throw err;
    }
  }

  let lastError: unknown;
  const retryDelays = [160, 420];

  for (let attempt = 0; attempt <= retryDelays.length; attempt += 1) {
    try {
      const attemptInput = input instanceof Request ? input.clone() : input;
      const response = await fetch(attemptInput, init);
      return response;
    } catch (err) {
      if (isAbortError(err) || signal?.aborted) {
        throw err;
      }
      lastError = err;
      if (!isNetworkError(err)) {
        throw err;
      }

      // On first network error, try same-origin proxy immediately before slower retries
      if (attempt === 0) {
        try {
          const proxied = await tryProxyFetch(input, init);
          if (proxied) {
            preferProxyOrigin = true;
            return proxied;
          }
        } catch (proxyErr) {
          if (isAbortError(proxyErr) || signal?.aborted) throw proxyErr;
        }
      }

      if (attempt < retryDelays.length) {
        await waitWithAbort(retryDelays[attempt], signal);
      }
    }
  }

  throw lastError;
}

export const supabase: SupabaseClient = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
  },
  global: {
    fetch: resilientSupabaseFetch,
  },
  realtime: {
    params: {
      eventsPerSecond: 5,
    },
  },
});
