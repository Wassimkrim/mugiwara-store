import React, { useRef, useState } from 'react';
import { ImagePlus, Loader2, Plus, X, AlertCircle } from 'lucide-react';
import {
  uploadCustomDesign,
  validateDesignImageFile,
} from '../services/designUpload';

export interface AttachedDesignItem {
  id: string;
  path: string;
  previewUrl: string;
  uploading: boolean;
  progress: number;
  error?: string;
}

interface CompactDesignUploadProps {
  items: AttachedDesignItem[];
  onChange: React.Dispatch<React.SetStateAction<AttachedDesignItem[]>>;
  maxFiles?: number;
}

export default function CompactDesignUpload({
  items,
  onChange,
  maxFiles = 6,
}: CompactDesignUploadProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  const uploadedCount = items.filter((i) => i.path && !i.uploading && !i.error).length;
  const isUploading = items.some((i) => i.uploading);
  const showRow = expanded || items.length > 0;

  const handleFilesSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawFiles = Array.from(e.target.files || []);
    e.target.value = '';
    if (rawFiles.length === 0) return;

    setValidationError(null);
    const remaining = Math.max(0, maxFiles - items.length);
    if (remaining <= 0) {
      setValidationError(`الحد الأقصى ${maxFiles} صور فقط`);
      return;
    }

    const toProcess = rawFiles.slice(0, remaining);
    if (rawFiles.length > remaining) {
      setValidationError(`يمكنك إرفاق ${maxFiles} صور كحد أقصى`);
    }

    setExpanded(true);

    for (const file of toProcess) {
      const err = validateDesignImageFile(file);
      if (err) {
        setValidationError(err);
        continue;
      }

      const id = `pd-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const localPreview = URL.createObjectURL(file);

      onChange((prev) => [
        ...prev,
        {
          id,
          path: '',
          previewUrl: localPreview,
          uploading: true,
          progress: 5,
        },
      ]);

      void uploadCustomDesign({
        file,
        folder: 'custom',
        onProgress: (pct) => {
          onChange((prev) =>
            prev.map((it) => (it.id === id ? { ...it, progress: pct } : it))
          );
        },
      })
        .then((res) => {
          onChange((prev) =>
            prev.map((it) =>
              it.id === id
                ? {
                    ...it,
                    path: res.path,
                    previewUrl: res.previewUrl || it.previewUrl,
                    uploading: false,
                    progress: 100,
                    error: undefined,
                  }
                : it
            )
          );
        })
        .catch((uploadErr) => {
          const msg = uploadErr instanceof Error ? uploadErr.message : 'فشل رفع الصورة';
          onChange((prev) =>
            prev.map((it) =>
              it.id === id
                ? { ...it, uploading: false, error: msg }
                : it
            )
          );
        });
    }
  };

  const handleRemove = (id: string) => {
    onChange((prev) => prev.filter((it) => it.id !== id));
    setValidationError(null);
  };

  const triggerPicker = () => {
    if (items.length >= maxFiles) {
      setValidationError(`الحد الأقصى ${maxFiles} صور فقط`);
      return;
    }
    inputRef.current?.click();
  };

  return (
    <div
      dir="rtl"
      className="rounded-[14px] bg-white/95 border border-dashed border-[#8ED8F8] px-3 py-2 shadow-[0_2px_10px_rgba(0,110,160,0.06)] transition-all"
    >
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple
        onChange={handleFilesSelected}
        className="hidden"
      />

      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => (items.length === 0 ? triggerPicker() : setExpanded((v) => !v))}
          className="flex min-w-0 flex-1 items-center gap-2 text-right cursor-pointer"
        >
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#EBF7FD] text-[#00AEEF]">
            {isUploading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <ImagePlus className="h-3.5 w-3.5" />
            )}
          </span>
          <span className="truncate font-arabic text-xs sm:text-[13px] font-bold text-[#1B5870]">
            إرفاق صورة خاصة
            <span className="mr-1 font-normal text-slate-400">(اختياري)</span>
          </span>
          {uploadedCount > 0 && (
            <span className="shrink-0 rounded-full bg-[#00AEEF]/15 px-2 py-0.5 font-arabic text-[11px] font-bold text-[#007FB0]">
              {uploadedCount}
            </span>
          )}
        </button>

        {items.length < maxFiles && (
          <button
            type="button"
            onClick={triggerPicker}
            className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#EBF7FD] px-2.5 py-1 font-arabic text-[11px] font-bold text-[#007FB0] hover:bg-[#D8F0FA] active:scale-95 transition cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{items.length > 0 ? 'أخرى' : 'اختر'}</span>
          </button>
        )}
      </div>

      {showRow && items.length > 0 && (
        <div className="mt-2 flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
          {items.map((item) => (
            <div
              key={item.id}
              className={`relative h-12 w-12 shrink-0 overflow-hidden rounded-lg border bg-slate-50 ${
                item.error ? 'border-red-400' : 'border-slate-200'
              }`}
            >
              <img
                src={item.previewUrl}
                alt=""
                className={`h-full w-full object-cover ${item.uploading ? 'opacity-50' : ''}`}
              />
              {item.uploading && (
                <div className="absolute inset-0 flex items-center justify-center bg-black/25">
                  <Loader2 className="h-4 w-4 animate-spin text-white" />
                </div>
              )}
              {item.error && (
                <div
                  title={item.error}
                  className="absolute inset-0 flex items-center justify-center bg-red-600/55 text-white"
                >
                  <AlertCircle className="h-4 w-4" />
                </div>
              )}
              <button
                type="button"
                onClick={() => handleRemove(item.id)}
                aria-label="حذف الصورة"
                className="absolute -top-0.5 -left-0.5 flex h-4.5 w-4.5 items-center justify-center rounded-full bg-black/70 text-white hover:bg-red-600 cursor-pointer"
              >
                <X className="h-2.5 w-2.5" />
              </button>
            </div>
          ))}

          {items.length < maxFiles && (
            <button
              type="button"
              onClick={triggerPicker}
              aria-label="إضافة صورة أخرى"
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border border-dashed border-[#8ED8F8] bg-[#F5FBFE] text-[#00AEEF] hover:bg-[#EBF7FD] active:scale-95 transition cursor-pointer"
            >
              <Plus className="h-4 w-4" />
            </button>
          )}
        </div>
      )}

      {validationError && (
        <p className="mt-1.5 font-arabic text-[11px] text-red-600">{validationError}</p>
      )}
    </div>
  );
}
