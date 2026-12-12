import React, { useRef } from 'react';
import { Upload } from 'lucide-react';
import { m } from 'motion/react';
import { useAppReducedMotion } from '../../lib/motion';
import { validatePuzzleImageFile } from './puzzleLayout';

interface CustomHexAddCardProps {
  onSelectFiles: (files: File[]) => void;
  onValidationError: (msg: string) => void;
  existingCount?: number;
  onOpenExisting?: () => void;
  index?: number;
}

export default function CustomHexAddCard({
  onSelectFiles,
  onValidationError,
  existingCount = 0,
  onOpenExisting,
  index = 0,
}: CustomHexAddCardProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const prefersReducedMotion = useAppReducedMotion();

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawFiles = Array.from(e.target.files || []);
    e.target.value = '';
    if (rawFiles.length === 0) return;

    const valid: File[] = [];
    let firstErr: string | null = null;
    for (const file of rawFiles) {
      const err = validatePuzzleImageFile(file);
      if (err) {
        if (!firstErr) firstErr = err;
      } else {
        valid.push(file);
      }
    }

    if (firstErr) onValidationError(firstErr);
    if (valid.length > 0) onSelectFiles(valid);
  };

  return (
    <m.div
      initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 'some' }}
      transition={{
        duration: 0.24,
        delay: index < 12 ? Math.min(index * 0.022, 0.24) : 0,
      }}
      whileHover={prefersReducedMotion ? undefined : { y: -3 }}
      className="group"
    >
      <div className="h-full flex flex-col justify-between rounded-[16px] bg-white p-[5px] sm:p-2 border border-white shadow-[0_2px_10px_rgba(0,110,160,0.08)] hover:shadow-[0_12px_26px_rgba(0,174,239,0.26)] hover:border-[#00AEEF]/45 transition-all">
        {/* Square dashed hexagon + icon area in store's white & blue palette */}
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="relative aspect-square w-full overflow-hidden rounded-[11px] bg-[#EBF7FD] border border-[#8ED8F8]/70 flex flex-col items-center justify-center p-2 cursor-pointer active:scale-[0.97] transition-transform focus-visible:outline-2 focus-visible:outline-[#00AEEF]"
        >
          <svg
            viewBox="0 0 120 120"
            className="mgw-hex-float w-[74%] h-[74%] transition-transform duration-300 group-hover:scale-106"
            aria-hidden="true"
          >
            <polygon
              points="60,8 106,34 106,86 60,112 14,86 14,34"
              fill="#FFFFFF"
              stroke="#00AEEF"
              strokeWidth="2.8"
              strokeDasharray="6 4"
              strokeLinejoin="round"
            />
            <line
              x1="60"
              y1="44"
              x2="60"
              y2="76"
              stroke="#00AEEF"
              strokeWidth="4.2"
              strokeLinecap="round"
            />
            <line
              x1="44"
              y1="60"
              x2="76"
              y2="60"
              stroke="#00AEEF"
              strokeWidth="4.2"
              strokeLinecap="round"
            />
          </svg>

          {existingCount > 0 && (
            <span
              dir="ltr"
              className="mgw-badge-pop absolute top-1.5 right-1.5 rounded-[5px] bg-[#00AEEF] px-1.5 py-0.5 font-latin text-[10px] leading-none text-white shadow-sm"
            >
              {existingCount} جاهزة
            </span>
          )}
        </button>

        {/* Bottom action + label matching ProductCard white & blue identity */}
        <div className="mt-1.5 px-0.5 pb-0.5 text-center">
          <h3
            className="font-latin text-[10px] sm:text-[11.5px] uppercase leading-tight truncate"
            style={{ color: 'var(--color-product-title)' }}
          >
            CUSTOM + ADD
          </h3>

          <div className="mt-1 flex items-center justify-center gap-1">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="mgw-shine-sweep w-full inline-flex items-center justify-center gap-1 rounded-full border border-[#00AEEF] bg-white px-2.5 py-1 font-latin text-[10px] sm:text-[11px] uppercase text-[#00A3E0] hover:bg-[#00AEEF] hover:text-white active:scale-95 transition-colors cursor-pointer"
            >
              <Upload className="h-3 w-3 shrink-0" />
              <span>+ UPLOAD</span>
            </button>
          </div>

          {existingCount > 0 && onOpenExisting && (
            <button
              type="button"
              onClick={onOpenExisting}
              className="mt-1 w-full font-arabic text-[10px] text-[#006EA0] hover:underline cursor-pointer"
            >
              إكمال الطلب ({existingCount})
            </button>
          )}
        </div>

        <input
          ref={inputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif,image/avif,image/bmp,image/heic,image/heif,.heic,.heif,.bmp,.avif,.gif,.webp,.png,.jpg,.jpeg"
          multiple
          onChange={handleFileChange}
          className="hidden"
        />
      </div>
    </m.div>
  );
}
