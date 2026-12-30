const CACHE_VERSION = 'v1';
const CACHE_PREFIX = `mgw_swr_${CACHE_VERSION}:`;

export const CACHE_TTL = {
  STATIC: 60 * 60 * 1000, // 1 hour: settings, sections, categories, product_types, sub_filters, delivery_rates
  DYNAMIC: 10 * 60 * 1000, // 10 minutes: products, trending, hero_slides, product detail
} as const;

interface CacheEnvelope<T> {
  t: number; // stored timestamp (ms)
  ttl: number; // ttl duration (ms)
  h: string; // deterministic JSON hash
  d: T; // cached payload
}

// Fast FNV-1a 32-bit hash over canonical JSON string for deep equality checks
export function stableHash(value: unknown): string {
  let str: string;
  try {
    str = JSON.stringify(value) ?? 'undefined';
  } catch {
    str = String(value);
  }
  let hash = 0x811c9dc5;
  for (let i = 0; i < str.length; i += 1) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return `${str.length}:${(hash >>> 0).toString(36)}`;
}

// In-memory mirror avoids repeated JSON.parse on same-session reads
const MAX_MEMORY_MIRROR_ENTRIES = 160;
const memoryMirror = new Map<string, CacheEnvelope<unknown>>();

function setMemoryMirror(fullKey: string, envelope: CacheEnvelope<unknown>): void {
  if (memoryMirror.has(fullKey)) {
    memoryMirror.delete(fullKey);
  } else if (memoryMirror.size >= MAX_MEMORY_MIRROR_ENTRIES) {
    const oldestKey = memoryMirror.keys().next().value;
    if (oldestKey) memoryMirror.delete(oldestKey);
  }
  memoryMirror.set(fullKey, envelope);
}

function evictStaleCacheEntries(preserveFullKey: string): void {
  if (typeof window === 'undefined') return;
  try {
    const now = Date.now();
    const expiredKeys: string[] = [];
    const dynamicKeys: string[] = [];
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const k = window.localStorage.key(i);
      if (!k || !k.startsWith(CACHE_PREFIX) || k === preserveFullKey) continue;
      const raw = window.localStorage.getItem(k);
      if (!raw) continue;
      try {
        const parsed = JSON.parse(raw) as Partial<CacheEnvelope<unknown>>;
        const t = typeof parsed?.t === 'number' ? parsed.t : 0;
        const ttl = typeof parsed?.ttl === 'number' ? parsed.ttl : CACHE_TTL.DYNAMIC;
        if (now - t >= ttl) {
          expiredKeys.push(k);
          continue;
        }
      } catch {
        expiredKeys.push(k);
        continue;
      }
      const shortKey = k.slice(CACHE_PREFIX.length);
      if (
        shortKey.startsWith('products:') ||
        shortKey.startsWith('trending:') ||
        shortKey.startsWith('product:') ||
        shortKey.startsWith('may_you_like:')
      ) {
        dynamicKeys.push(k);
      }
    }
    for (const k of expiredKeys) {
      window.localStorage.removeItem(k);
    }
    if (expiredKeys.length === 0) {
      for (const k of dynamicKeys.slice(0, 12)) {
        window.localStorage.removeItem(k);
      }
    }
  } catch {
    // Ignore storage errors
  }
}

export interface SwrReadResult<T> {
  data: T;
  hash: string;
  fresh: boolean;
  updatedAt: number;
}

export function getCachedEntry<T>(key: string): SwrReadResult<T> | null {
  const fullKey = `${CACHE_PREFIX}${key}`;
  const mem = memoryMirror.get(fullKey) as CacheEnvelope<T> | undefined;
  if (mem && mem.d !== undefined) {
    return {
      data: mem.d,
      hash: mem.h,
      fresh: Date.now() - mem.t < mem.ttl,
      updatedAt: mem.t,
    };
  }

  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(fullKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CacheEnvelope<T>;
    if (!parsed || typeof parsed !== 'object' || !('d' in parsed)) {
      return null;
    }
    const envelope: CacheEnvelope<T> = {
      t: typeof parsed.t === 'number' ? parsed.t : 0,
      ttl: typeof parsed.ttl === 'number' ? parsed.ttl : CACHE_TTL.DYNAMIC,
      h: typeof parsed.h === 'string' ? parsed.h : stableHash(parsed.d),
      d: parsed.d,
    };
    setMemoryMirror(fullKey, envelope as CacheEnvelope<unknown>);
    return {
      data: envelope.d,
      hash: envelope.h,
      fresh: Date.now() - envelope.t < envelope.ttl,
      updatedAt: envelope.t,
    };
  } catch {
    return null;
  }
}

export function getCachedData<T>(key: string): T | null {
  const entry = getCachedEntry<T>(key);
  return entry ? entry.data : null;
}

export function hasCachedData(key: string): boolean {
  return getCachedEntry(key) !== null;
}

export function setCachedData<T>(key: string, data: T, ttlMs: number): string {
  const fullKey = `${CACHE_PREFIX}${key}`;
  const hash = stableHash(data);
  const envelope: CacheEnvelope<T> = {
    t: Date.now(),
    ttl: ttlMs,
    h: hash,
    d: data,
  };
  setMemoryMirror(fullKey, envelope as CacheEnvelope<unknown>);

  if (typeof window !== 'undefined') {
    let serialized: string | null = null;
    try {
      serialized = JSON.stringify(envelope);
      window.localStorage.setItem(fullKey, serialized);
    } catch {
      if (serialized) {
        evictStaleCacheEntries(fullKey);
        try {
          window.localStorage.setItem(fullKey, serialized);
        } catch {
          // Ignore quota / private browsing errors
        }
      }
    }
  }
  return hash;
}

export function removeCachedData(key: string): void {
  const fullKey = `${CACHE_PREFIX}${key}`;
  memoryMirror.delete(fullKey);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem(fullKey);
    } catch {
      // Ignore storage errors
    }
  }
}

export function invalidateCacheByPrefix(prefix: string): void {
  const fullPrefix = `${CACHE_PREFIX}${prefix}`;
  for (const key of Array.from(memoryMirror.keys())) {
    if (key.startsWith(fullPrefix)) {
      memoryMirror.delete(key);
    }
  }

  if (typeof window !== 'undefined') {
    try {
      const toRemove: string[] = [];
      for (let i = 0; i < window.localStorage.length; i += 1) {
        const k = window.localStorage.key(i);
        if (k && k.startsWith(fullPrefix)) {
          toRemove.push(k);
        }
      }
      for (const k of toRemove) {
        window.localStorage.removeItem(k);
      }
    } catch {
      // Ignore storage errors
    }
  }
}

interface InFlightRecord<T> {
  promise: Promise<T>;
  controller: AbortController;
  subscribers: number;
  abortTimer: number | null;
}

const inFlightRequests = new Map<string, InFlightRecord<unknown>>();

function createAbortError(): DOMException {
  return new DOMException('Request aborted', 'AbortError');
}

export function isAbortError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as { name?: string; message?: string; code?: string };
  return (
    e.name === 'AbortError' ||
    e.code === '20' ||
    (typeof e.message === 'string' && e.message.toLowerCase().includes('abort'))
  );
}

export function isNetworkError(err: unknown): boolean {
  if (!err) return false;
  if (isAbortError(err)) return false;
  const msg =
    typeof err === 'string'
      ? err
      : typeof err === 'object' && 'message' in err
        ? String((err as { message?: unknown }).message ?? '')
        : '';
  const lower = msg.toLowerCase();
  return (
    lower.includes('failed to fetch') ||
    lower.includes('networkerror') ||
    lower.includes('network request failed') ||
    lower.includes('load failed') ||
    lower.includes('fetch failed') ||
    lower.includes('err_network') ||
    lower.includes('econnreset') ||
    lower.includes('econnrefused')
  );
}

/**
 * Deduplicates concurrent / StrictMode requests under the same key.
 * Supports caller AbortSignal: when a subscriber aborts (e.g. route change),
 * its promise rejects promptly; if NO subscribers remain after a short StrictMode
 * grace window (45ms), the underlying AbortController aborts the network request.
 */
export function dedupeInFlight<T>(
  key: string,
  fetcher: (internalSignal: AbortSignal) => Promise<T>,
  signal?: AbortSignal
): Promise<T> {
  if (signal?.aborted) {
    return Promise.reject(createAbortError());
  }

  let record = inFlightRequests.get(key) as InFlightRecord<T> | undefined;

  if (!record) {
    const controller = new AbortController();
    const promise = Promise.resolve()
      .then(() => fetcher(controller.signal))
      .finally(() => {
        const current = inFlightRequests.get(key);
        if (current && current.controller === controller) {
          if (current.abortTimer !== null && typeof window !== 'undefined') {
            window.clearTimeout(current.abortTimer);
          }
          inFlightRequests.delete(key);
        }
      });

    record = {
      promise,
      controller,
      subscribers: 0,
      abortTimer: null,
    };
    inFlightRequests.set(key, record as InFlightRecord<unknown>);
  }

  record.subscribers += 1;
  if (record.abortTimer !== null && typeof window !== 'undefined') {
    window.clearTimeout(record.abortTimer);
    record.abortTimer = null;
  }

  const activeRecord = record;

  return new Promise<T>((resolve, reject) => {
    let settled = false;

    const detach = () => {
      if (signal && onAbort) {
        signal.removeEventListener('abort', onAbort);
      }
    };

    const releaseSubscriber = () => {
      activeRecord.subscribers = Math.max(0, activeRecord.subscribers - 1);
      if (
        activeRecord.subscribers === 0 &&
        inFlightRequests.get(key) === activeRecord &&
        !activeRecord.controller.signal.aborted
      ) {
        if (typeof window !== 'undefined') {
          activeRecord.abortTimer = window.setTimeout(() => {
            if (
              activeRecord.subscribers === 0 &&
              inFlightRequests.get(key) === activeRecord
            ) {
              inFlightRequests.delete(key);
              activeRecord.controller.abort();
            }
          }, 45);
        } else {
          inFlightRequests.delete(key);
          activeRecord.controller.abort();
        }
      }
    };

    const onAbort = () => {
      if (settled) return;
      settled = true;
      detach();
      releaseSubscriber();
      reject(createAbortError());
    };

    if (signal) {
      signal.addEventListener('abort', onAbort, { once: true });
    }

    activeRecord.promise.then(
      (value) => {
        if (settled) return;
        settled = true;
        detach();
        activeRecord.subscribers = Math.max(0, activeRecord.subscribers - 1);
        resolve(value);
      },
      (err) => {
        if (settled) return;
        settled = true;
        detach();
        activeRecord.subscribers = Math.max(0, activeRecord.subscribers - 1);
        reject(err);
      }
    );
  });
}

/**
 * Schedules Realtime setup strictly AFTER first render (~1s / idle callback)
 * so Realtime handshake never competes with boot fetches or first paint.
 */
export function scheduleIdleRealtime(setup: () => () => void, delayMs = 1000): () => void {
  if (typeof window === 'undefined') return () => {};

  let cancelled = false;
  let cleanup: (() => void) | undefined;
  let idleId: number | null = null;
  let timerId: number | null = null;

  const runSetup = () => {
    if (cancelled) return;
    cleanup = setup();
  };

  timerId = window.setTimeout(() => {
    timerId = null;
    if (cancelled) return;
    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
    };
    if (typeof win.requestIdleCallback === 'function') {
      idleId = win.requestIdleCallback(() => {
        idleId = null;
        runSetup();
      }, { timeout: 1500 });
    } else {
      runSetup();
    }
  }, delayMs);

  return () => {
    cancelled = true;
    if (timerId !== null) {
      window.clearTimeout(timerId);
    }
    if (idleId !== null) {
      const win = window as Window & { cancelIdleCallback?: (id: number) => void };
      win.cancelIdleCallback?.(idleId);
    }
    cleanup?.();
  };
}

export function createDebouncer(fn: () => void, delayMs = 500): {
  trigger: () => void;
  cancel: () => void;
} {
  let timer: number | null = null;
  return {
    trigger: () => {
      if (typeof window === 'undefined') {
        fn();
        return;
      }
      if (timer !== null) {
        window.clearTimeout(timer);
      }
      timer = window.setTimeout(() => {
        timer = null;
        fn();
      }, delayMs);
    },
    cancel: () => {
      if (timer !== null && typeof window !== 'undefined') {
        window.clearTimeout(timer);
        timer = null;
      }
    },
  };
}
