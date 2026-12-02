import { useMemo, useRef, useState } from 'react';
import { Move, RefreshCw, RotateCcw, Trash2, X, ZoomIn, ZoomOut } from 'lucide-react';
import { m } from 'motion/react';
import { optimizeStorageUrl } from '../../lib/media';
import { useAppReducedMotion } from '../../lib/motion';
import type { Product, PuzzleCell, PuzzleConfig } from '../../types/store';
import {
  findNextFreeSpiralSlot,
  generateHoneycombLayout,
  getPuzzleProductSquareImage,
} from './puzzleLayout';
import { useHoneycombGestures } from './useHoneycombGestures';

interface HoneycombCanvasProps {
  config: PuzzleConfig;
  cells: PuzzleCell[];
  products: Product[];
  customUrls: Record<string, string>;
  selectedSlot: number | null;
  movingFromSlot: number | null;
  replacingSlot: number | null;
  onSelectEmptySlot: (slot: number | null) => void;
  onStartReplace: (slot: number) => void;
  onStartMove: (slot: number) => void;
  onRemoveSlot: (slot: number) => void;
  onMoveOrSwap: (fromSlot: number, toSlot: number) => void;
  onCancelModes: () => void;
}

export default function HoneycombCanvas({
  config,
  cells,
  products,
  customUrls,
  selectedSlot,
  movingFromSlot,
  replacingSlot,
  onSelectEmptySlot,
  onStartReplace,
  onStartMove,
  onRemoveSlot,
  onMoveOrSwap,
  onCancelModes,
}: HoneycombCanvasProps) {
  const prefersReducedMotion = useAppReducedMotion();
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [popoverSlot, setPopoverSlot] = useState<number | null>(null);

  const layout = useMemo(
    () => generateHoneycombLayout(config.slots, config.rows, 40, 3),
    [config.slots, config.rows]
  );

  const {
    zoom,
    setZoom,
    pan,
    setPan,
    dragState,
    isPanning,
    handleHexPointerDown,
    handleContainerPointerDown,
    handleContainerPointerMove,
    handleContainerPointerUp,
  } = useHoneycombGestures({ layout, svgRef, movingFromSlot, onMoveOrSwap });

  const cellMap = useMemo(() => {
    const map = new Map<number, PuzzleCell>();
    for (const c of cells) map.set(c.slot, c);
    return map;
  }, [cells]);

  const occupiedSet = useMemo(() => new Set(cells.map((c) => c.slot)), [cells]);
  const nextSpiralSlot = useMemo(() => findNextFreeSpiralSlot(layout, occupiedSet), [layout, occupiedSet]);
  const targetSlot = selectedSlot !== null && !occupiedSet.has(selectedSlot) ? selectedSlot : nextSpiralSlot;

  const productImgMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of products) {
      const img = getPuzzleProductSquareImage(p);
      if (img) map.set(p.id, optimizeStorageUrl(img, { width: 320, quality: 78 }));
    }
    return map;
  }, [products]);

  const handleSlotClick = (slotNum: number, cell: PuzzleCell | undefined) => {
    if (dragState?.active) return;
    if (movingFromSlot !== null) {
      if (movingFromSlot !== slotNum) onMoveOrSwap(movingFromSlot, slotNum);
      else onCancelModes();
      setPopoverSlot(null);
      return;
    }
    if (cell) {
      setPopoverSlot((prev) => (prev === slotNum ? null : slotNum));
    } else {
      setPopoverSlot(null);
      onSelectEmptySlot(selectedSlot === slotNum ? null : slotNum);
    }
  };

  const placedCount = cells.length;
  const emptyCount = Math.max(0, config.slots - placedCount);
  const popoverCell = popoverSlot !== null ? cellMap.get(popoverSlot) : undefined;

  return (
    <section
      aria-label="لوحة السداسيات"
      className="rounded-[24px] bg-white p-3.5 sm:p-5 shadow-[0_6px_22px_rgba(0,110,160,0.12)] space-y-3"
    >
      <div dir="rtl" className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <h2 className="font-arabic text-base sm:text-lg" style={{ color: 'var(--color-section-teal)' }}>
            2. صمّم لوحتك السداسية
          </h2>
          <span className="font-arabic text-xs text-slate-600 tabular-nums">
            <strong className="font-latin text-[#00AEEF]">{placedCount}</strong> موضوعة ·{' '}
            <strong className="font-latin text-slate-700">{emptyCount}</strong> فارغة
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              const next = Math.max(1, Number((zoom - 0.3).toFixed(2)));
              setZoom(next);
              if (next <= 1.02) setPan({ x: 0, y: 0 });
            }}
            disabled={zoom <= 1}
            aria-label="تصغير"
            className="flex h-8 w-8 items-center justify-center rounded-full border border-[#8ED8F8] bg-[#F4FAFD] text-[#1B5870] disabled:opacity-40 cursor-pointer"
          >
            <ZoomOut className="h-4 w-4" />
          </button>
          <span dir="ltr" className="font-latin text-xs text-slate-600 min-w-[40px] text-center tabular-nums">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(2.6, Number((z + 0.3).toFixed(2))))}
            disabled={zoom >= 2.6}
            aria-label="تكبير"
            className="flex h-8 w-8 items-center justify-center rounded-full border border-[#8ED8F8] bg-[#F4FAFD] text-[#1B5870] disabled:opacity-40 cursor-pointer"
          >
            <ZoomIn className="h-4 w-4" />
          </button>
          {zoom > 1 && (
            <button
              type="button"
              onClick={() => {
                setZoom(1);
                setPan({ x: 0, y: 0 });
              }}
              aria-label="إعادة ضبط التكبير"
              className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {(movingFromSlot !== null || replacingSlot !== null) && (
        <div
          dir="rtl"
          className="flex items-center justify-between gap-2 rounded-2xl bg-[#EBF7FD] border border-[#00AEEF] px-3 py-2 text-xs text-[#1B5870]"
        >
          <span className="font-arabic">
            {movingFromSlot !== null
              ? `اضغط على أي مكان لنقل أو تبديل السداسي #${movingFromSlot + 1}`
              : `اختر تصميماً من الأسفل لاستبدال السداسي #${(replacingSlot ?? 0) + 1}`}
          </span>
          <button
            type="button"
            onClick={onCancelModes}
            className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 font-arabic text-[11px] text-slate-700 border border-slate-200 cursor-pointer"
          >
            <X className="h-3 w-3" />
            <span>إلغاء</span>
          </button>
        </div>
      )}

      <div
        onPointerDown={handleContainerPointerDown}
        onPointerMove={handleContainerPointerMove}
        onPointerUp={handleContainerPointerUp}
        onPointerCancel={handleContainerPointerUp}
        className="relative w-full overflow-hidden rounded-[20px] bg-[#F4FAFD] border border-[#C8EAF9] p-1.5 sm:p-3 touch-pan-y select-none"
      >
        <div
          style={{
            transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
            transformOrigin: 'center center',
            transition: dragState || isPanning ? 'none' : 'transform 160ms ease-out',
          }}
        >
          <svg
            ref={svgRef}
            viewBox={`0 0 ${layout.width} ${layout.height}`}
            style={{ aspectRatio: `${layout.width} / ${layout.height}`, overflow: 'visible' }}
            className="w-full h-auto block overflow-visible"
          >
            <defs>
              <radialGradient id="hex-empty-inner-shadow" cx="50%" cy="50%" r="65%">
                <stop offset="55%" stopColor="#E6F5FC" />
                <stop offset="100%" stopColor="#D3ECFA" />
              </radialGradient>
              {layout.slots.map((slot) => (
                <clipPath key={slot.slot} id={`builder-hex-clip-${slot.slot}`}>
                  <polygon points={slot.points} />
                </clipPath>
              ))}
            </defs>

            {/* Single <g> with ONE drop-shadow filter for all 53 hexagons */}
            <g style={{ filter: 'drop-shadow(0 2px 3px rgba(0, 90, 140, 0.35))' }}>
              {layout.slots.map((slot) => {
                const cell = cellMap.get(slot.slot);
                const isSelectedEmpty = !cell && selectedSlot === slot.slot;
                const isNextTarget = !cell && targetSlot === slot.slot;
                const isPopoverTarget = popoverSlot === slot.slot;
                const isMovingSource = movingFromSlot === slot.slot;
                const isDragHover = dragState?.active && dragState.hoverSlot === slot.slot;

                let imgSrc = '';
                let isCustom = false;
                if (cell) {
                  if ('product_id' in cell) imgSrc = productImgMap.get(cell.product_id) || '';
                  else if ('custom_path' in cell) {
                    isCustom = true;
                    imgSrc = customUrls[cell.custom_path] || '';
                  }
                }

                const activeHighlight =
                  isDragHover || isPopoverTarget || isMovingSource || isSelectedEmpty;

                return (
                  <g
                    key={slot.slot}
                    data-slot={slot.slot}
                    data-filled={cell ? 'true' : 'false'}
                    onPointerDown={(e) => handleHexPointerDown(e, slot.slot, cell, imgSrc)}
                    onClick={() => handleSlotClick(slot.slot, cell)}
                    className="cursor-pointer"
                    style={
                      activeHighlight
                        ? {
                            filter:
                              'drop-shadow(0 0 4px rgba(0, 174, 239, 0.9)) drop-shadow(0 0 12px rgba(0, 174, 239, 0.6))',
                          }
                        : undefined
                    }
                  >
                    <polygon
                      points={slot.points}
                      fill={
                        cell
                          ? '#FFFFFF'
                          : isDragHover
                            ? '#CFEBFB'
                            : isNextTarget
                              ? '#DCF2FC'
                              : 'url(#hex-empty-inner-shadow)'
                      }
                    />

                    {cell ? (
                      <m.g
                        key={'product_id' in cell ? `${slot.slot}-${cell.product_id}` : `${slot.slot}-${cell.custom_path}`}
                        initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.72 }}
                        animate={{ opacity: isMovingSource ? 0.65 : 1, scale: 1 }}
                        transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                        style={{ transformOrigin: `${slot.cx}px ${slot.cy}px` }}
                      >
                        {imgSrc ? (
                          <image
                            href={imgSrc}
                            x={slot.cx - layout.hexWidth / 2}
                            y={slot.cy - layout.radius}
                            width={layout.hexWidth}
                            height={layout.hexHeight}
                            preserveAspectRatio="xMidYMid slice"
                            clipPath={`url(#builder-hex-clip-${slot.slot})`}
                          />
                        ) : (
                          <text x={slot.cx} y={slot.cy + 4} textAnchor="middle" fontSize="11" fontWeight="800" fill="#1B5870">
                            {isCustom ? 'CUSTOM' : slot.slot + 1}
                          </text>
                        )}
                        {isCustom && (
                          <g pointerEvents="none">
                            <rect x={slot.cx - 21} y={slot.cy + layout.radius * 0.34} width={42} height={13} rx={6.5} fill="#00AEEF" />
                            <text x={slot.cx} y={slot.cy + layout.radius * 0.34 + 9.5} textAnchor="middle" fontSize="7.5" fontWeight="800" fill="#FFFFFF">
                              CUSTOM
                            </text>
                          </g>
                        )}
                      </m.g>
                    ) : (
                      isNextTarget && (
                        <text x={slot.cx} y={slot.cy + 5} textAnchor="middle" fontSize="15" fontWeight="800" fill="#00AEEF" pointerEvents="none">
                          +
                        </text>
                      )
                    )}
                  </g>
                );
              })}
            </g>
          </svg>
        </div>

        {dragState?.active && (
          <div
            className="pointer-events-none fixed z-50 h-14 w-14 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#00AEEF] bg-white shadow-xl overflow-hidden"
            style={{ left: dragState.clientX, top: dragState.clientY }}
          >
            {dragState.imgSrc ? (
              <img src={dragState.imgSrc} alt="" className="h-full w-full object-cover" />
            ) : (
              <div className="flex h-full w-full items-center justify-center bg-[#EBF7FD] font-latin text-xs text-[#00AEEF]">HEX</div>
            )}
          </div>
        )}
      </div>

      {popoverSlot !== null && popoverCell && (
        <div dir="rtl" className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#8ED8F8] bg-[#F0F9FE] px-3.5 py-2.5">
          <span className="font-arabic text-xs text-[#1B5870]">
            السداسي #{popoverSlot + 1}
            {'custom_path' in popoverCell ? ' (صورة خاصة)' : ''}
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => { onStartReplace(popoverSlot); setPopoverSlot(null); }}
              className="inline-flex items-center gap-1 rounded-full bg-[#00AEEF] px-3 py-1.5 font-arabic text-xs text-white cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>استبدال</span>
            </button>
            <button
              type="button"
              onClick={() => { onStartMove(popoverSlot); setPopoverSlot(null); }}
              className="inline-flex items-center gap-1 rounded-full bg-white border border-[#8ED8F8] px-3 py-1.5 font-arabic text-xs text-[#1B5870] cursor-pointer"
            >
              <Move className="h-3.5 w-3.5" />
              <span>نقل</span>
            </button>
            <button
              type="button"
              onClick={() => { onRemoveSlot(popoverSlot); setPopoverSlot(null); }}
              className="inline-flex items-center gap-1 rounded-full bg-red-50 border border-red-200 px-3 py-1.5 font-arabic text-xs text-red-600 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>حذف</span>
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
