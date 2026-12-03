import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  Loader2,
  Maximize2,
  Move,
  RotateCcw,
  RotateCw,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { exportCroppedHexWebp } from '../../components/puzzle/puzzleLayout';
import { uploadSiteImage } from '../../services/adminService';

export interface HexCropItem {
  file: File;
  replaceIndex?: number;
}

interface AdminHexCropModalProps {
  items: HexCropItem[];
  folder?: string;
  onCompleteItem: (url: string, replaceIndex?: number) => void;
  onCloseAll: () => void;
}

const PREVIEW_BOX = 290;
const EXPORT_SIZE = 1000;

// Matches ProductCard / ProductDetailPage / CartDrawer polygon:
// polygon(50% 2%, 93.3% 26%, 93.3% 74%, 50% 98%, 6.7% 74%, 6.7% 26%)
const HEX_POINTS = [
  [0.5, 0.02],
  [0.933, 0.26],
  [0.933, 0.74],
  [0.5, 0.98],
  [0.067, 0.74],
  [0.067, 0.26],
]
  .map(([x, y]) => `${(x * PREVIEW_BOX).toFixed(1)},${(y * PREVIEW_BOX).toFixed(1)}`)
  .join(' ');

export default function AdminHexCropModal({
  items,
  folder = 'products',
  onCompleteItem,
  onCloseAll,
}: AdminHexCropModalProps) {
  const [index, setIndex] = useState(0);
  const [imgEl, setImgEl] = useState<HTMLImageElement | null>(null);
  const [imgUrl, setImgUrl] = useState('');
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [uploading, setUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const dragRef = useRef<{
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);

  const currentItem = items[index];

  useEffect(() => {
    if (!currentItem) return;
    const objUrl = URL.createObjectURL(currentItem.file);
    setImgUrl(objUrl);
    setZoom(1);
    setRotation(0);
    setOffset({ x: 0, y: 0 });
    setErrorMsg(null);
    setImgEl(null);

    const img = new Image();
    img.onload = () => setImgEl(img);
    img.onerror = () => setErrorMsg('تعذر قراءة الصورة المختارة');
    img.src = objUrl;

    return () => {
      URL.revokeObjectURL(objUrl);
    };
  }, [currentItem]);

  if (!currentItem || typeof document === 'undefined') return null;

  const rotNorm = ((rotation % 360) + 360) % 360;
  const rotW = imgEl ? (rotNorm === 90 || rotNorm === 270 ? imgEl.height : imgEl.width) : 1;
  const rotH = imgEl ? (rotNorm === 90 || rotNorm === 270 ? imgEl.width : imgEl.height) : 1;
  const baseScale = imgEl ? Math.max(PREVIEW_BOX / rotW, PREVIEW_BOX / rotH) : 1;
  const effectiveScale = baseScale * zoom;

  // Generous pan bounds so even zoomed-out images can be positioned anywhere inside the hexagon
  const maxOffsetX = Math.max(PREVIEW_BOX * 0.45, (rotW * effectiveScale) / 2);
  const maxOffsetY = Math.max(PREVIEW_BOX * 0.45, (rotH * effectiveScale) / 2);

  const clampOffset = (nx: number, ny: number) => ({
    x: Math.max(-maxOffsetX, Math.min(maxOffsetX, nx)),
    y: Math.max(-maxOffsetY, Math.min(maxOffsetY, ny)),
  });

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture?.(e.pointerId);
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: offset.x,
      origY: offset.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    setOffset(clampOffset(dragRef.current.origX + dx, dragRef.current.origY + dy));
  };

  const handlePointerUp = () => {
    dragRef.current = null;
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.08 : -0.08;
    setZoom((prev) => Math.max(0.5, Math.min(3.5, Number((prev + delta).toFixed(2)))));
  };

  const handleConfirm = async () => {
    if (!imgEl || uploading) return;
    setUploading(true);
    setErrorMsg(null);
    try {
      const webpFile = await exportCroppedHexWebp({
        imgEl,
        previewBox: PREVIEW_BOX,
        exportSize: EXPORT_SIZE,
        offset,
        rotation,
        effectiveScale,
      });
      const uploadedUrl = await uploadSiteImage(webpFile, folder);
      onCompleteItem(uploadedUrl, currentItem.replaceIndex);

      if (index + 1 < items.length) {
        setIndex((i) => i + 1);
      } else {
        onCloseAll();
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'تعذر حفظ ورفع الصورة');
    } finally {
      setUploading(false);
    }
  };

  const handleSkipOrCancel = () => {
    if (uploading) return;
    if (index + 1 < items.length) {
      setIndex((i) => i + 1);
    } else {
      onCloseAll();
    }
  };

  return createPortal(
    <div
      dir="rtl"
      className="fixed inset-0 z-[120] flex items-center justify-center bg-black/65 p-3 sm:p-4 backdrop-blur-xs"
      onClick={handleSkipOrCancel}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-3xl bg-white shadow-2xl border border-slate-200 overflow-hidden"
      >
        <div className="flex items-center justify-between bg-[#00AEEF] px-4 py-3 text-white">
          <div>
            <h3 className="font-arabic text-sm sm:text-base font-bold">
              ضبط صورة الإطار السداسي
            </h3>
            {items.length > 1 && (
              <p className="font-arabic text-[11px] text-white/90">
                صورة {index + 1} من {items.length}
              </p>
            )}
          </div>
          <button
            type="button"
            disabled={uploading}
            onClick={onCloseAll}
            aria-label="إغلاق"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-white/20 hover:bg-white/30 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-4 space-y-3.5">
          <div className="flex items-center justify-center gap-1.5 font-arabic text-xs text-[#1B5870] bg-[#EBF7FD] rounded-xl py-1.5 px-2.5">
            <Move className="h-3.5 w-3.5 text-[#00AEEF] shrink-0" />
            <span>اسحب الصورة لتحريكها، وعدّل الحجم لتناسب الإطار السداسي</span>
          </div>

          {/* Interactive Hexagon Canvas */}
          <div
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onWheel={handleWheel}
            className="relative mx-auto overflow-hidden rounded-2xl bg-white border border-slate-200 touch-none select-none cursor-grab active:cursor-grabbing shadow-inner"
            style={{ width: PREVIEW_BOX, height: PREVIEW_BOX }}
          >
            {imgUrl && imgEl && (
              <img
                src={imgUrl}
                alt="معاينة الإطار السداسي"
                draggable={false}
                style={{
                  position: 'absolute',
                  left: '50%',
                  top: '50%',
                  width: imgEl.width,
                  height: imgEl.height,
                  maxWidth: 'none',
                  maxHeight: 'none',
                  transform: `translate(-50%, -50%) translate(${offset.x}px, ${offset.y}px) rotate(${rotation}deg) scale(${effectiveScale})`,
                  transformOrigin: 'center center',
                }}
              />
            )}

            <svg
              viewBox={`0 0 ${PREVIEW_BOX} ${PREVIEW_BOX}`}
              className="pointer-events-none absolute inset-0 h-full w-full"
            >
              <defs>
                <mask id="admin-hex-crop-mask">
                  <rect width={PREVIEW_BOX} height={PREVIEW_BOX} fill="white" />
                  <polygon points={HEX_POINTS} fill="black" />
                </mask>
              </defs>
              <rect
                width={PREVIEW_BOX}
                height={PREVIEW_BOX}
                fill="rgba(15, 23, 42, 0.56)"
                mask="url(#admin-hex-crop-mask)"
              />
              <polygon
                points={HEX_POINTS}
                fill="none"
                stroke="#00AEEF"
                strokeWidth="3"
              />
            </svg>
          </div>

          {/* Size / Zoom Slider */}
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  setZoom((z) => Math.max(0.5, Number((z - 0.1).toFixed(2))))
                }
                aria-label="تصغير الصورة"
                className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 cursor-pointer shrink-0"
              >
                <ZoomOut className="h-3.5 w-3.5" />
              </button>
              <input
                type="range"
                min={0.5}
                max={3.5}
                step={0.02}
                value={zoom}
                onChange={(e) => {
                  const nextZ = Number(e.target.value);
                  setZoom(nextZ);
                  setOffset((o) => clampOffset(o.x, o.y));
                }}
                className="flex-1 accent-[#00AEEF] cursor-pointer"
              />
              <button
                type="button"
                onClick={() =>
                  setZoom((z) => Math.min(3.5, Number((z + 0.1).toFixed(2))))
                }
                aria-label="تكبير الصورة"
                className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 cursor-pointer shrink-0"
              >
                <ZoomIn className="h-3.5 w-3.5" />
              </button>
              <span
                dir="ltr"
                className="font-latin text-xs font-bold text-[#1B5870] w-11 text-left tabular-nums"
              >
                {Math.round(zoom * 100)}%
              </span>
            </div>

            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  setZoom(1);
                  setOffset({ x: 0, y: 0 });
                }}
                className="flex-1 inline-flex items-center justify-center gap-1 rounded-xl border border-slate-200 bg-slate-50 py-1.5 font-arabic text-[11px] text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <Maximize2 className="h-3 w-3 text-[#00AEEF]" />
                <span>ملء السداسي</span>
              </button>
              <button
                type="button"
                onClick={() => setOffset({ x: 0, y: 0 })}
                className="flex-1 inline-flex items-center justify-center gap-1 rounded-xl border border-slate-200 bg-slate-50 py-1.5 font-arabic text-[11px] text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <RotateCcw className="h-3 w-3 text-[#00AEEF]" />
                <span>توسيط</span>
              </button>
              <button
                type="button"
                onClick={() => setRotation((r) => (r + 90) % 360)}
                className="flex-1 inline-flex items-center justify-center gap-1 rounded-xl border border-slate-200 bg-slate-50 py-1.5 font-arabic text-[11px] text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <RotateCw className="h-3 w-3 text-[#00AEEF]" />
                <span>تدوير 90°</span>
              </button>
            </div>
          </div>

          {errorMsg && (
            <p className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 font-arabic text-xs text-red-600 text-center">
              {errorMsg}
            </p>
          )}

          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              disabled={uploading}
              onClick={handleSkipOrCancel}
              className="flex-1 min-h-[42px] rounded-xl border border-slate-200 bg-white font-arabic text-xs text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              {items.length > 1 && index + 1 < items.length ? 'تخطي' : 'إلغاء'}
            </button>
            <button
              type="button"
              disabled={!imgEl || uploading}
              onClick={handleConfirm}
              className="flex-[1.6] min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#00AEEF] font-arabic text-xs font-bold text-white shadow hover:brightness-105 disabled:opacity-55 cursor-pointer"
            >
              {uploading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>جاري الرفع...</span>
                </>
              ) : (
                <>
                  <Check className="h-4 w-4" />
                  <span>اعتماد وحفظ الصورة</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
