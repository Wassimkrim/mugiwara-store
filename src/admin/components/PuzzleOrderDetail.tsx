import { useMemo, useState } from 'react';
import { Download, Image as ImageIcon, Loader2 } from 'lucide-react';
import PuzzleMiniPreview, {
  exportPuzzleCompositionPng,
} from '../../components/puzzle/PuzzleMiniPreview';
import { getPuzzleProductSquareImage } from '../../components/puzzle/puzzleLayout';
import type { OrderItemPayload, Product, PuzzleConfig } from '../../types/store';

interface PuzzleOrderDetailProps {
  orderNumber: string;
  item: OrderItemPayload;
  config: PuzzleConfig;
  products: Product[];
  customUrlMap: Record<string, string>;
  currency: string;
}

export default function PuzzleOrderDetail({
  orderNumber,
  item,
  config,
  products,
  customUrlMap,
  currency,
}: PuzzleOrderDetailProps) {
  const [exportingPng, setExportingPng] = useState(false);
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
    const seen = new Set<string>();
    const list: Array<{ slot: number; path: string; url: string }> = [];
    for (const c of cells) {
      if ('custom_path' in c && c.custom_path && !seen.has(c.custom_path)) {
        seen.add(c.custom_path);
        list.push({
          slot: c.slot,
          path: c.custom_path,
          url: customUrlMap[c.custom_path] || '',
        });
      }
    }
    return list;
  }, [cells, customUrlMap]);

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
        customUrls: customUrlMap,
      });
    } finally {
      setExportingPng(false);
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
          customUrls={customUrlMap}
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

      {/* Individual Custom Customer Images via Signed URLs */}
      {customCells.length > 0 && (
        <div className="space-y-1.5 pt-1 border-t border-[#C8EAF9] no-print">
          <p className="font-arabic text-[11px] font-bold text-[#1B5870]">
            صور العميل المخصصة:
          </p>
          <div className="flex flex-wrap gap-1.5">
            {customCells.map((c, idx) => (
              <a
                key={c.path}
                href={c.url || '#'}
                download={`customer-${orderNumber}-slot${c.slot + 1}.webp`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#8ED8F8] bg-white px-2.5 py-1 font-arabic text-[11px] text-[#1B5870] hover:bg-[#EBF7FD]"
              >
                <Download className="h-3 w-3 text-[#00AEEF]" />
                <span>صورة #{idx + 1} (خانة {c.slot + 1})</span>
              </a>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
