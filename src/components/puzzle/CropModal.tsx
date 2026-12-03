import React, { useEffect, useRef, useState } from 'react';
import { Check, Loader2, RotateCw, X, ZoomIn } from 'lucide-react';
import { loadDecodedImage, uploadCustomDesign } from '../../services/designUpload';
import { exportCroppedHexWebp } from './puzzleLayout';

interface CropModalProps {
  files: File[];
  onCompleteCell: (result: { custom_path: string; previewUrl: string }) => void;
  onCloseAll: () => void;
}

const PREVIEW_BOX = 280;
const EXPORT_SIZE = 800;

export default function CropModal({
  files,
  onCompleteCell,
  onCloseAll,
}: CropModalProps) {
  const [index, setIndex] = useState(0);
  const [imgEl, setImgEl] = useState<HTMLImageElement | null>(null);
  const [imgUrl, setImgUrl] = useState('');
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const dragRef = useRef<{
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);

  const currentFile = files[index];

  useEffect(() => {
    if (!currentFile) return;
    let active = true;
    let loadedUrl = '';

    setImgUrl('');
    setZoom(1);
    setRotation(0);
    setOffset({ x: 0, y: 0 });
    setErrorMsg(null);
    setProgress(0);
    setImgEl(null);

    loadDecodedImage(currentFile)
      .then(({ img, objectUrl }) => {
        if (!active) {
          URL.revokeObjectURL(objectUrl);
          return;
        }
        loadedUrl = objectUrl;
        setImgUrl(objectUrl);
        setImgEl(img);
      })
      .catch((err) => {
        if (!active) return;
        setErrorMsg(
          err instanceof Error ? err.message : 'تعذر قراءة الصورة المختارة'
        );
      });

    return () => {
      active = false;
      if (loadedUrl) {
        URL.revokeObjectURL(loadedUrl);
      }
    };
  }, [currentFile]);

  if (!currentFile) return null;

  const rotNorm = ((rotation % 360) + 360) % 360;
  const rotW = imgEl ? (rotNorm === 90 || rotNorm === 270 ? imgEl.height : imgEl.width) : 1;
  const rotH = imgEl ? (rotNorm === 90 || rotNorm === 270 ? imgEl.width : imgEl.height) : 1;
  const baseScale = imgEl ? Math.max(PREVIEW_BOX / rotW, PREVIEW_BOX / rotH) : 1;
  const effectiveScale = baseScale * zoom;

  const maxOffsetX = Math.max(20, (rotW * effectiveScale - PREVIEW_BOX * 0.72) / 2);
  const maxOffsetY = Math.max(20, (rotH * effectiveScale - PREVIEW_BOX * 0.72) / 2);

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

  const handleConfirm = async () => {
    if (!imgEl || uploading) return;
    setUploading(true);
    setProgress(5);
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

      const { path, previewUrl } = await uploadCustomDesign({
        preConvertedBlob: webpFile,
        folder: 'puzzle',
        onProgress: setProgress,
      });

      onCompleteCell({ custom_path: path, previewUrl });

      if (index + 1 < files.length) {
        setIndex((i) => i + 1);
      } else {
        onCloseAll();
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'فشل رفع الصورة، أعد المحاولة'
      );
    } finally {
      setUploading(false);
    }
  };

  const handleSkipOrCancel = () => {
    if (uploading) return;
    if (index + 1 < files.length) {
      setIndex((i) => i + 1);
    } else {
      onCloseAll();
    }
  };

  // Pointy-top hex vertices inside 280x280 preview box (center 140,140, radius 126)
  const hexRadius = 126;
  const hexPoints = Array.from({ length: 6 })
    .map((_, i) => {
      const a = ((60 * i - 30) * Math.PI) / 180;
      const x = (PREVIEW_BOX / 2 + hexRadius * Math.cos(a)).toFixed(1);
      const y = (PREVIEW_BOX / 2 + hexRadius * Math.sin(a)).toFixed(1);
      return `${x},${y}`;
    })
    .join(' ');

  return (
    <div dir="rtl" className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
      <div className="w-full max-w-sm rounded-[24px] bg-white shadow-2xl overflow-hidden">
        <div
          className="flex items-center justify-between px-4 py-3 text-white"
          style={{ backgroundColor: 'var(--color-blue-primary)' }}
        >
          <div>
            <h3 className="font-arabic text-base">قص صورتك</h3>
            {files.length > 1 && (
              <p className="font-arabic text-[11px] text-white/90">
                صورة {index + 1} من {files.length}
              </p>
            )}
          </div>
          <button
            type="button"
            disabled={uploading}
            onClick={onCloseAll}
            aria-label="إغلاق"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-white/20 hover:bg-white/30 cursor-pointer disabled:opacity-50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-4 space-y-3.5">
          <p className="font-arabic text-xs text-slate-600 text-center">
            اسحب لتحديد الموضع، وكبّر لتملأ السداسي
          </p>

          {/* Interactive Crop Box */}
          <div
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            className="relative mx-auto overflow-hidden rounded-2xl bg-slate-900 touch-none select-none cursor-grab active:cursor-grabbing"
            style={{ width: PREVIEW_BOX, height: PREVIEW_BOX }}
          >
            {imgUrl && imgEl ? (
              <img
                src={imgUrl}
                alt="معاينة القص"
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
            ) : !errorMsg ? (
              <div className="flex h-full w-full items-center justify-center text-white/70">
                <Loader2 className="h-7 w-7 animate-spin" />
              </div>
            ) : null}

            {/* Pointy-top hexagon mask */}
            <svg
              viewBox={`0 0 ${PREVIEW_BOX} ${PREVIEW_BOX}`}
              className="pointer-events-none absolute inset-0 h-full w-full"
            >
              <defs>
                <mask id="puzzle-crop-hex-mask">
                  <rect width={PREVIEW_BOX} height={PREVIEW_BOX} fill="white" />
                  <polygon points={hexPoints} fill="black" />
                </mask>
              </defs>
              <rect
                width={PREVIEW_BOX}
                height={PREVIEW_BOX}
                fill="rgba(0,0,0,0.58)"
                mask="url(#puzzle-crop-hex-mask)"
              />
              <polygon
                points={hexPoints}
                fill="none"
                stroke="#00AEEF"
                strokeWidth="3"
              />
            </svg>
          </div>

          {/* Zoom + Rotate */}
          <div className="flex items-center gap-2.5">
            <ZoomIn className="h-4 w-4 text-[#00AEEF] shrink-0" />
            <input
              type="range"
              min={1}
              max={3}
              step={0.05}
              value={zoom}
              onChange={(e) => {
                const nextZ = Number(e.target.value);
                setZoom(nextZ);
                setOffset((o) => clampOffset(o.x, o.y));
              }}
              className="flex-1 accent-[#00AEEF] cursor-pointer"
            />
            <span dir="ltr" className="font-latin text-xs text-slate-700 w-10 text-left tabular-nums">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setRotation((r) => (r + 90) % 360)}
              className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-arabic text-xs text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              <RotateCw className="h-3.5 w-3.5 text-[#00AEEF]" />
              <span>تدوير</span>
            </button>
          </div>

          {/* Upload Progress Bar */}
          {uploading && (
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px] font-arabic text-[#1B5870]">
                <span>جاري رفع الصورة...</span>
                <span dir="ltr" className="font-latin tabular-nums">{progress}%</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-[#EBF7FD]">
                <div
                  className="h-full rounded-full bg-[#00AEEF] transition-all duration-150"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          )}

          {errorMsg && (
            <p className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 font-arabic text-xs text-red-600 text-center">
              {errorMsg}
            </p>
          )}

          {/* Actions */}
          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              disabled={uploading}
              onClick={handleSkipOrCancel}
              className="flex-1 min-h-[44px] rounded-full border border-slate-200 bg-white font-arabic text-sm text-slate-700 hover:bg-slate-50 cursor-pointer disabled:opacity-50"
            >
              إلغاء
            </button>
            <button
              type="button"
              disabled={!imgEl || uploading}
              onClick={handleConfirm}
              className="flex-[1.5] min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-full bg-[#00AEEF] font-arabic text-sm text-white shadow hover:brightness-105 disabled:opacity-55 cursor-pointer"
            >
              {uploading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>جاري رفع الصور...</span>
                </>
              ) : (
                <>
                  <Check className="h-4 w-4" />
                  <span>{errorMsg ? 'إعادة المحاولة' : '✓ تأكيد'}</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
