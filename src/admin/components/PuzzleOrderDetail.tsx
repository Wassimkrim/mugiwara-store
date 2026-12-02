import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  Image as ImageIcon,
  Loader2,
} from 'lucide-react';
import PuzzleMiniPreview, {
  exportPuzzleCompositionPng,
} from '../../components/puzzle/PuzzleMiniPreview';
import { getPuzzleProductSquareImage } from '../../components/puzzle/puzzleLayout';
import { normalizeCustomDesignPath } from '../../services/adminService';
import { downloadSignedImageAsFile } from '../utils/orderCustomImages';
import { useAdminToast } from './Toast';
import type { OrderItemPayload, Product, PuzzleConfig } from '../../types/store';

interface PuzzleOrderDetailProps {
  orderNumber: string;
  item: OrderItemPayload;
  config: PuzzleConfig;
  products: Product[];
  customUrlMap: Record<string, string>;
  customErrorMap?: Record<string, string>;
  currency: string;
}

export default function PuzzleOrderDetail({
  orderNumber,
  item,
  config,
  products,
  customUrlMap,
  customErrorMap = {},
  currency,
}: PuzzleOrderDetailProps) {
  const { showToast } = useAdminToast();
  const [exportingPng, setExportingPng] = useState(false);
  const [copiedPath, setCopiedPath] = useState<string | null>(null);
  const cells = item.cells || [];

  const productMap = useMemo(() => {
    const map = new Map<string, Product>();
    for (const p of products) map.set(p.id, p);
    return map;
  }, [products]);

  const designDownloads = useMemo(() => {
    const seen = new Set<string>();
    const list: Array<{ id: string; name: string; url: string }> = [];
    for (const c of cells) {
      if ('product_id' in c && c.product_id && !seen.has(c.product_id)) {
        seen.add(c.product_id);
        const prod = productMap.get(c.product_id);
        const url = getPuzzleProductSquareImage(prod);
        if (url) {
          list.push({ id: c.product_id, name: prod?.name || c.product_id, url });
        }
      }
    }
    return list;
  }, [cells, productMap]);

  const customCells = useMemo(() => {
    const list: Array<{ slot: number; path: string; url: string; error: string }> = [];
    for (const c of cells) {
      if ('custom_path' in c && c.custom_path) {
        const normalized = normalizeCustomDesignPath(c.custom_path);
        const url =
          customUrlMap[c.custom_path] ||
          (normalized ? customUrlMap[normalized] : '') ||
          '';
        const error =
          customErrorMap[c.custom_path] ||
          (normalized ? customErrorMap[normalized] : '') ||
          '';
        list.push({
          slot: c.slot,
          path: c.custom_path,
          url,
          error,
        });
      }
    }
    return list.sort((a, b) => a.slot - b.slot);
  }, [cells, customUrlMap, customErrorMap]);

  const normalizedCustomUrlMap = useMemo(() => {
    const map: Record<string, string> = { ...customUrlMap };
    for (const cc of customCells) {
      if (cc.url) map[cc.path] = cc.url;
    }
    return map;
  }, [customUrlMap, customCells]);

  const handleDownloadDesignImages = () => {
    for (const d of designDownloads) {
      const a = document.createElement('a');
      a.href = d.url;
      a.download = `${d.name.replace(/\s+/g, '_')}.webp`;
      a.target = '_blank';
      a.rel = 'noreferrer';
      a.click();
    }
  };

  const handleExportPng = async () => {
    if (exportingPng) return;
    setExportingPng(true);
    try {
      await exportPuzzleCompositionPng({
        filename: `puzzle-${orderNumber}.png`,
        title: `INFINITE PUZZEL · ${orderNumber}`,
        cells,
        config,
        products,
        customUrls: normalizedCustomUrlMap,
      });
    } finally {
      setExportingPng(false);
    }
  };

  const handleDownloadCustomSlot = async (url: string, slot: number) => {
    try {
      await downloadSignedImageAsFile(url, `${orderNumber}-slot${slot + 1}.webp`);
    } catch (err) {
      showToast(
        'error',
        err instanceof Error ? `تعذر تحميل الصورة: ${err.message}` : 'تعذر تحميل الصورة'
      );
    }
  };

  const handleCopyLink = async (url: string, path: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedPath(path);
      showToast('success', 'تم نسخ الرابط');
      window.setTimeout(() => setCopiedPath((p) => (p === path ? null : p)), 1800);
    } catch {
      showToast('error', 'تعذر نسخ الرابط');
    }
  };

  return (
    <div className="rounded-xl border border-[#8ED8F8] bg-[#F7FBFE] p-3 space-y-2.5 text-xs">
      <div className="flex items-center justify-between gap-2">
        <div>
          <p dir="ltr" className="font-latin text-slate-900">
            INFINITE PUZZEL
          </p>
          <p className="font-arabic text-[11px] text-slate-600 mt-0.5">
            {cells.length} سداسي
            {customCells.length > 0 && ` · ${customCells.length} صورة خاصة`}
            {item.discount_percent ? ` · خصم ${item.discount_percent}%` : ''}
          </p>
        </div>
        {item.price !== undefined && (
          <span dir="ltr" className="font-latin text-slate-900 tabular-nums">
            {item.price} {currency}
          </span>
        )}
      </div>

      {/* Full Honeycomb Preview */}
      <div className="rounded-xl bg-white border border-[#C8EAF9] p-2">
        <PuzzleMiniPreview
          cells={cells}
          config={config}
          products={products}
          customUrls={normalizedCustomUrlMap}
        />
      </div>

      {/* Export / Download Actions */}
      <div className="flex flex-wrap gap-1.5 no-print">
        <button
          type="button"
          onClick={handleExportPng}
          disabled={exportingPng}
          className="inline-flex items-center gap-1 rounded-lg bg-[#00AEEF] px-2.5 py-1.5 font-arabic text-[11px] text-white cursor-pointer disabled:opacity-60"
        >
          {exportingPng ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ImageIcon className="h-3.5 w-3.5" />}
          <span>تحميل المعاينة كصورة PNG</span>
        </button>

        {designDownloads.length > 0 && (
          <button
            type="button"
            onClick={handleDownloadDesignImages}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-arabic text-[11px] text-slate-700 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5 text-[#00AEEF]" />
            <span>تحميل صور التركيبة ({designDownloads.length})</span>
          </button>
        )}
      </div>

      {/* Individual Custom Customer Images next to each slot via Signed URLs */}
      {customCells.length > 0 && (
        <div className="space-y-2 pt-2 border-t border-[#C8EAF9]">
          <p className="font-arabic text-[11px] font-bold text-[#1B5870]">
            صور العميل المخصصة ({customCells.length}):
          </p>
          <div className="space-y-1.5">
            {customCells.map((c, idx) => (
              <div
                key={`${c.path}-${c.slot}-${idx}`}
                className="flex items-center gap-2.5 rounded-xl border border-[#8ED8F8]/70 bg-white p-2"
              >
                {c.url ? (
                  <img
                    src={c.url}
                    alt={`خانة ${c.slot + 1}`}
                    className="h-12 w-12 rounded-lg object-cover border border-slate-200 shrink-0"
                  />
                ) : (
                  <div className="h-12 w-12 rounded-lg bg-red-50 border border-red-200 flex items-center justify-center shrink-0 text-red-600">
                    <AlertTriangle className="h-4 w-4" />
                  </div>
                )}

                <div className="min-w-0 flex-1">
                  <p className="font-arabic text-[11px] font-bold text-[#1B5870]">
                    خانة #{c.slot + 1}
                  </p>
                  {c.url ? (
                    <p dir="ltr" className="font-latin text-[10px] text-slate-500 truncate text-right">
                      {c.path}
                    </p>
                  ) : (
                    <p className="font-arabic text-[10.5px] text-red-600">
                      تعذر عرض الصورة{c.error ? ` (${c.error})` : ''}
                    </p>
                  )}
                </div>

                {c.url && (
                  <div className="flex items-center gap-1 shrink-0 no-print">
                    <button
                      type="button"
                      onClick={() => handleDownloadCustomSlot(c.url, c.slot)}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#EBF7FD] px-2 py-1 font-arabic text-[10.5px] text-[#1B5870] hover:bg-[#D7EFFC] cursor-pointer"
                    >
                      <Download className="h-3 w-3 text-[#00AEEF]" />
                      <span>تحميل</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCopyLink(c.url, c.path)}
                      title="نسخ الرابط"
                      className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-50 cursor-pointer"
                    >
                      {copiedPath === c.path ? (
                        <Check className="h-3 w-3 text-[#2DBE3C]" />
                      ) : (
                        <Copy className="h-3 w-3" />
                      )}
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
