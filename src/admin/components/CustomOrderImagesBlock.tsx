import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Loader2,
  MessageCircle,
  Phone,
  RefreshCw,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { normalizeCustomDesignPath } from '../../services/adminService';
import { downloadSignedImageAsFile, getOrderPuzzleCustomPaths } from '../utils/orderCustomImages';
import { useAdminToast } from './Toast';
import type { Order } from '../../types/store';

interface CustomOrderImagesBlockProps {
  order: Order;
  urlMap: Record<string, string>;
  errorMap: Record<string, string>;
  batchError?: string | null;
  loading: boolean;
  onRefreshUrls: () => void;
}

export default function CustomOrderImagesBlock({
  order,
  urlMap,
  errorMap,
  batchError,
  loading,
  onRefreshUrls,
}: CustomOrderImagesBlockProps) {
  const { showToast } = useAdminToast();
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const [zoomed, setZoomed] = useState(false);
  const [downloadingAll, setDownloadingAll] = useState(false);
  const [downloadingOne, setDownloadingOne] = useState<number | null>(null);
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);

  const designEntries = useMemo(
    () => (order.custom_design_urls || []).map((u) => (u || '').trim()).filter(Boolean),
    [order.custom_design_urls]
  );

  const puzzleCustomPaths = useMemo(() => getOrderPuzzleCustomPaths(order), [order]);

  const resolvedItems = useMemo(() => {
    return designEntries.map((raw, idx) => {
      const normalized = normalizeCustomDesignPath(raw);
      const signedUrl = urlMap[raw] || (normalized ? urlMap[normalized] : '') || '';
      const err =
        errorMap[raw] || (normalized ? errorMap[normalized] : '') || batchError || '';
      return {
        idx,
        raw,
        normalized,
        signedUrl,
        error: err,
        filename: `${order.order_number}-${idx + 1}.webp`,
      };
    });
  }, [designEntries, urlMap, errorMap, batchError, order.order_number]);

  const downloadableItems = resolvedItems.filter((it) => Boolean(it.signedUrl));
  const hasAnyOrderImages = designEntries.length > 0 || puzzleCustomPaths.length > 0;

  const handleDownloadOne = async (
    item: (typeof resolvedItems)[number]
  ) => {
    if (!item.signedUrl) return;
    setDownloadingOne(item.idx);
    try {
      await downloadSignedImageAsFile(item.signedUrl, item.filename);
    } catch (err) {
      showToast(
        'error',
        err instanceof Error ? `تعذر تحميل الصورة: ${err.message}` : 'تعذر تحميل الصورة'
      );
    } finally {
      setDownloadingOne(null);
    }
  };

  const handleDownloadAll = async () => {
    if (downloadingAll || downloadableItems.length === 0) return;
    setDownloadingAll(true);
    try {
      for (const item of downloadableItems) {
        await downloadSignedImageAsFile(item.signedUrl, item.filename);
        await new Promise((r) => setTimeout(r, 320));
      }
      showToast('success', `تم تحميل ${downloadableItems.length} صور`);
    } catch (err) {
      showToast(
        'error',
        err instanceof Error ? `تعذر تحميل بعض الصور: ${err.message}` : 'تعذر تحميل الصور'
      );
    } finally {
      setDownloadingAll(false);
    }
  };

  const handleCopyUrl = async (url: string, idx: number) => {
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedIdx(idx);
      showToast('success', 'تم نسخ الرابط');
      window.setTimeout(() => setCopiedIdx((cur) => (cur === idx ? null : cur)), 1800);
    } catch {
      showToast('error', 'تعذر نسخ الرابط');
    }
  };

  // Custom order with NO images at all (neither custom_design_urls nor puzzle custom_path)
  if (!hasAnyOrderImages) {
    if (!order.is_custom) return null;

    return (
      <div className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 space-y-2.5">
        <div className="flex items-start gap-2 text-amber-800">
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-amber-600" />
          <div>
            <h4 className="font-arabic text-xs font-bold">صور الزبون</h4>
            <p className="font-arabic text-xs mt-1">
              لم تصل صور مع هذا الطلب، تواصل مع الزبون
            </p>
          </div>
        </div>
        <div className="flex gap-2 no-print">
          <a
            href={`tel:${order.phone}`}
            className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg bg-[#00AEEF] py-1.5 font-arabic text-xs text-white"
          >
            <Phone className="h-3.5 w-3.5" />
            <span>اتصال</span>
          </a>
          <a
            href={`https://wa.me/213${order.phone.replace(/^0/, '')}`}
            target="_blank"
            rel="noreferrer"
            className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg bg-[#2DBE3C] py-1.5 font-arabic text-xs text-white"
          >
            <MessageCircle className="h-3.5 w-3.5" />
            <span>واتساب</span>
          </a>
        </div>
      </div>
    );
  }

  // Only show this block if custom_design_urls has entries (or is_custom without puzzle images)
  if (designEntries.length === 0) return null;

  const activeLightbox =
    lightboxIdx !== null && resolvedItems[lightboxIdx] ? resolvedItems[lightboxIdx] : null;

  return (
    <div className="rounded-xl border border-[#8ED8F8] bg-[#F7FBFE] p-3 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <h4 className="font-arabic text-xs font-bold text-[#1B5870]">
            صور الزبون ({designEntries.length})
          </h4>
          <button
            type="button"
            onClick={onRefreshUrls}
            title="تحديث الروابط الموقعة"
            className="p-1 rounded-lg text-[#00AEEF] hover:bg-[#EBF7FD] cursor-pointer no-print"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>

        {downloadableItems.length > 0 && (
          <button
            type="button"
            disabled={downloadingAll}
            onClick={handleDownloadAll}
            className="inline-flex items-center gap-1 rounded-lg bg-[#00AEEF] px-2.5 py-1 font-arabic text-[11px] text-white hover:brightness-105 disabled:opacity-60 cursor-pointer no-print"
          >
            {downloadingAll ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Download className="h-3.5 w-3.5" />
            )}
            <span>تحميل الكل</span>
          </button>
        )}
      </div>

      {loading && downloadableItems.length === 0 ? (
        <div className="flex items-center justify-center gap-2 py-6 text-[#00AEEF]">
          <Loader2 className="h-5 w-5 animate-spin" />
          <span className="font-arabic text-xs text-slate-600">جاري تحميل صور الزبون...</span>
        </div>
      ) : (
        <>
          {batchError && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-red-700">
              <p className="font-arabic text-xs font-bold">تعذر عرض الصورة</p>
              <p dir="ltr" className="font-latin text-[11px] mt-0.5 text-right break-all">
                {batchError}
              </p>
            </div>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {resolvedItems.map((item) => {
              if (!item.signedUrl) {
                return (
                  <div
                    key={`${item.raw}-${item.idx}`}
                    className="rounded-xl border border-red-200 bg-red-50 p-2.5 flex flex-col justify-between text-red-700 space-y-1.5"
                  >
                    <div className="flex items-center gap-1.5">
                      <AlertTriangle className="h-4 w-4 shrink-0 text-red-600" />
                      <span className="font-arabic text-[11px] font-bold">تعذر عرض الصورة</span>
                    </div>
                    <p dir="ltr" className="font-latin text-[10px] break-all text-right">
                      {item.error || 'Signed URL unavailable'}
                    </p>
                    <p dir="ltr" className="font-latin text-[9.5px] text-slate-500 break-all text-right">
                      {item.normalized || item.raw}
                    </p>
                  </div>
                );
              }

              return (
                <div
                  key={`${item.raw}-${item.idx}`}
                  className="rounded-xl border border-[#8ED8F8]/70 bg-white overflow-hidden flex flex-col"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setZoomed(false);
                      setLightboxIdx(item.idx);
                    }}
                    className="relative aspect-square w-full overflow-hidden bg-slate-100 group cursor-zoom-in"
                  >
                    <img
                      src={item.signedUrl}
                      alt={`صورة الزبون ${item.idx + 1}`}
                      className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
                    />
                    <span className="absolute top-1.5 right-1.5 rounded-md bg-black/65 px-1.5 py-0.5 font-latin text-[10px] text-white">
                      #{item.idx + 1}
                    </span>
                  </button>

                  <div className="p-1.5 flex items-center gap-1 no-print">
                    <button
                      type="button"
                      disabled={downloadingOne === item.idx}
                      onClick={() => handleDownloadOne(item)}
                      className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg bg-[#EBF7FD] px-2 py-1 font-arabic text-[10.5px] text-[#1B5870] hover:bg-[#D7EFFC] cursor-pointer disabled:opacity-50"
                    >
                      {downloadingOne === item.idx ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <Download className="h-3 w-3 text-[#00AEEF]" />
                      )}
                      <span>تحميل</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCopyUrl(item.signedUrl, item.idx)}
                      title="نسخ الرابط"
                      className="inline-flex items-center justify-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 font-arabic text-[10.5px] text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      {copiedIdx === item.idx ? (
                        <Check className="h-3 w-3 text-[#2DBE3C]" />
                      ) : (
                        <Copy className="h-3 w-3 text-slate-500" />
                      )}
                      <span>نسخ الرابط</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {/* Lightbox Modal (Zoom + Next / Previous + Download + Copy Link) */}
      {activeLightbox && activeLightbox.signedUrl && (
        <div
          dir="rtl"
          className="fixed inset-0 z-[90] flex flex-col bg-black/90 text-white"
          onClick={() => setLightboxIdx(null)}
        >
          <div
            className="flex items-center justify-between px-4 py-3 border-b border-white/10"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3">
              <span dir="ltr" className="font-latin text-sm text-[#8ED8F8]">
                {activeLightbox.filename}
              </span>
              <span className="font-latin text-xs text-white/70">
                ({activeLightbox.idx + 1} / {resolvedItems.length})
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setZoomed((z) => !z)}
                className="inline-flex items-center gap-1 rounded-lg bg-white/15 px-2.5 py-1.5 font-arabic text-xs hover:bg-white/25 cursor-pointer"
              >
                {zoomed ? <ZoomOut className="h-4 w-4" /> : <ZoomIn className="h-4 w-4" />}
                <span>{zoomed ? 'تصغير' : 'تكبير'}</span>
              </button>
              <button
                type="button"
                onClick={() => handleDownloadOne(activeLightbox)}
                className="inline-flex items-center gap-1 rounded-lg bg-[#00AEEF] px-2.5 py-1.5 font-arabic text-xs text-white hover:brightness-110 cursor-pointer"
              >
                <Download className="h-4 w-4" />
                <span>تحميل</span>
              </button>
              <button
                type="button"
                onClick={() => handleCopyUrl(activeLightbox.signedUrl, activeLightbox.idx)}
                className="inline-flex items-center gap-1 rounded-lg bg-white/15 px-2.5 py-1.5 font-arabic text-xs hover:bg-white/25 cursor-pointer"
              >
                <Copy className="h-4 w-4" />
                <span>نسخ الرابط</span>
              </button>
              <button
                type="button"
                onClick={() => setLightboxIdx(null)}
                aria-label="إغلاق"
                className="rounded-lg bg-white/15 p-1.5 hover:bg-white/25 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>

          <div
            className="relative flex-1 overflow-auto flex items-center justify-center p-4"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={activeLightbox.signedUrl}
              alt={activeLightbox.filename}
              onClick={() => setZoomed((z) => !z)}
              className={`rounded-lg shadow-2xl transition-transform duration-200 ${
                zoomed
                  ? 'max-w-none w-auto max-h-none scale-150 cursor-zoom-out'
                  : 'max-h-[82vh] max-w-full object-contain cursor-zoom-in'
              }`}
            />

            {resolvedItems.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    setLightboxIdx((i) =>
                      i === null ? 0 : (i - 1 + resolvedItems.length) % resolvedItems.length
                    )
                  }
                  aria-label="السابق"
                  className="fixed right-3 top-1/2 -translate-y-1/2 flex h-11 w-11 items-center justify-center rounded-full bg-black/65 text-white hover:bg-black/85 cursor-pointer"
                >
                  <ChevronRight className="h-6 w-6" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setLightboxIdx((i) =>
                      i === null ? 0 : (i + 1) % resolvedItems.length
                    )
                  }
                  aria-label="التالي"
                  className="fixed left-3 top-1/2 -translate-y-1/2 flex h-11 w-11 items-center justify-center rounded-full bg-black/65 text-white hover:bg-black/85 cursor-pointer"
                >
                  <ChevronLeft className="h-6 w-6" />
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
