import React from 'react';
import { RefreshCw, Home } from 'lucide-react';

const CHUNK_RELOAD_KEY = 'mgw_chunk_reload';

export function isChunkLoadError(error: unknown): boolean {
  const msg =
    error instanceof Error
      ? `${error.name} ${error.message}`
      : typeof error === 'string'
        ? error
        : '';
  const lower = msg.toLowerCase();
  return (
    lower.includes('chunkloaderror') ||
    lower.includes('loading chunk') ||
    lower.includes('failed to fetch dynamically imported module') ||
    lower.includes('importing a module script failed') ||
    lower.includes('error loading dynamically imported module')
  );
}

export function attemptChunkReloadOnce(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    if (window.sessionStorage.getItem(CHUNK_RELOAD_KEY) === '1') {
      return false;
    }
    window.sessionStorage.setItem(CHUNK_RELOAD_KEY, '1');
    window.location.reload();
    return true;
  } catch {
    return false;
  }
}

export function clearChunkReloadFlag(): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.removeItem(CHUNK_RELOAD_KEY);
  } catch {
    // ignore storage errors
  }
}

interface State {
  hasError: boolean;
  isChunkError: boolean;
}

export default class StoreErrorBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, isChunkError: false };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      isChunkError: isChunkLoadError(error),
    };
  }

  componentDidCatch(error: Error): void {
    if (isChunkLoadError(error)) {
      attemptChunkReloadOnce();
    }
  }

  private handleReload = () => {
    clearChunkReloadFlag();
    window.location.reload();
  };

  private handleGoHome = () => {
    clearChunkReloadFlag();
    this.setState({ hasError: false, isChunkError: false });
    window.location.assign('/');
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div
        dir="rtl"
        className="min-h-[100dvh] flex flex-col items-center justify-center bg-[#C8EAF9] p-6 text-center"
      >
        <div className="w-full max-w-md rounded-[28px] bg-white/95 border border-white p-7 shadow-[0_12px_32px_rgba(0,62,102,0.14)]">
          <h1 className="font-arabic text-xl text-[#1B5870]">
            {this.state.isChunkError
              ? 'تم تحديث المتجر بنسخة جديدة'
              : 'حدث خطأ غير متوقع'}
          </h1>
          <p className="mt-2 font-arabic text-sm text-[#1B5870]/80">
            {this.state.isChunkError
              ? 'يرجى إعادة تحميل الصفحة للحصول على أحدث نسخة بسرعة.'
              : 'نعتذر عن الإزعاج، يمكنك إعادة تحميل الصفحة أو العودة للرئيسية.'}
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={this.handleReload}
              className="inline-flex items-center gap-2 rounded-full bg-[#00AEEF] px-5 py-2.5 font-arabic text-sm text-white shadow-sm hover:brightness-105 active:scale-[0.98] transition cursor-pointer"
            >
              <RefreshCw className="h-4 w-4" />
              <span>إعادة تحميل الصفحة</span>
            </button>
            <button
              type="button"
              onClick={this.handleGoHome}
              className="inline-flex items-center gap-2 rounded-full bg-[#E6F6FD] px-5 py-2.5 font-arabic text-sm text-[#1B5870] hover:bg-[#D5EFFB] active:scale-[0.98] transition cursor-pointer"
            >
              <Home className="h-4 w-4" />
              <span>العودة للرئيسية</span>
            </button>
          </div>
        </div>
      </div>
    );
  }
}
