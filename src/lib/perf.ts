const isDev = import.meta.env.DEV;

interface PerfState {
  bootStartMs: number;
  splashHiddenMs: number | null;
  bootComplete: boolean;
  requests: string[];
  duplicates: number;
  cls: number;
  reportPrinted: boolean;
}

const perfState: PerfState = {
  bootStartMs: typeof performance !== 'undefined' ? performance.now() : 0,
  splashHiddenMs: null,
  bootComplete: false,
  requests: [],
  duplicates: 0,
  cls: 0,
  reportPrinted: false,
};

const seenBootUrls = new Set<string>();

if (isDev && typeof window !== 'undefined' && typeof PerformanceObserver !== 'undefined') {
  try {
    const observer = new PerformanceObserver((list) => {
      for (const entry of list.getEntries() as Array<
        PerformanceEntry & { value?: number; hadRecentInput?: boolean }
      >) {
        if (!entry.hadRecentInput && typeof entry.value === 'number') {
          perfState.cls += entry.value;
        }
      }
    });
    observer.observe({ type: 'layout-shift', buffered: true });
  } catch {
    // Ignore unsupported PerformanceObserver entry types
  }
}

export function recordSupabaseBootRequest(url: string): void {
  if (!isDev || perfState.bootComplete) return;
  try {
    const u = new URL(url);
    const shortPath = `${u.pathname}${u.search}`.slice(0, 96);
    if (seenBootUrls.has(shortPath)) {
      perfState.duplicates += 1;
    }
    seenBootUrls.add(shortPath);
    perfState.requests.push(shortPath);
  } catch {
    perfState.requests.push(url.slice(0, 96));
  }
}

export function recordSplashHidden(): void {
  if (!isDev || perfState.splashHiddenMs !== null) return;
  const now = typeof performance !== 'undefined' ? performance.now() : 0;
  perfState.splashHiddenMs = Math.round(Math.max(0, now - perfState.bootStartMs));
}

export function printBootPerfSummary(): void {
  if (!isDev || perfState.reportPrinted) return;
  perfState.reportPrinted = true;
  perfState.bootComplete = true;

  if (typeof window === 'undefined') return;
  window.setTimeout(() => {
    const summary = [
      {
        Metric: 'Splash Hidden (ms)',
        Value: perfState.splashHiddenMs ?? 0,
      },
      {
        Metric: 'Supabase Boot Requests',
        Value: perfState.requests.length,
      },
      {
        Metric: 'Duplicate Requests',
        Value: perfState.duplicates,
      },
      {
        Metric: 'CLS (Cumulative Layout Shift)',
        Value: Number(perfState.cls.toFixed(4)),
      },
    ];
    console.table(summary);
    if (perfState.requests.length > 0) {
      console.info('[Boot Supabase Queries]', perfState.requests);
    }
  }, 600);
}
