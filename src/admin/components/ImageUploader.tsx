import React, { useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Crop,
  FolderOpen,
  ImagePlus,
  Loader2,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { uploadSiteImage } from '../../services/adminService';
import AdminHexCropModal, { type HexCropItem } from './AdminHexCropModal';
import { useAdminToast } from './Toast';
import ImageLibraryModal from './ImageLibraryModal';

const HEXAGON_CLIP_PATH =
  'polygon(50% 2%, 93.3% 26%, 93.3% 74%, 50% 98%, 6.7% 74%, 6.7% 26%)';

interface SingleProps {
  multiple?: false;
  value: string;
  onChange: (url: string) => void;
  folder?: string;
  label?: string;
  ratioHint?: string;
  hexagonMode?: boolean;
}

interface MultiProps {
  multiple: true;
  values: string[];
  onChange: (urls: string[]) => void;
  maxImages?: number;
  folder?: string;
  label?: string;
  ratioHint?: string;
  hexagonMode?: boolean;
}

type ImageUploaderProps = SingleProps | MultiProps;

export default function ImageUploader(props: ImageUploaderProps) {
  const { showToast } = useAdminToast();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [hexQueue, setHexQueue] = useState<HexCropItem[]>([]);
  const [preparingHexUrl, setPreparingHexUrl] = useState(false);

  const folder = props.folder || 'general';
  const hexagonMode = Boolean(props.hexagonMode);
  const maxImages = props.multiple ? props.maxImages ?? 6 : 1;
  const currentList = props.multiple
    ? props.values.filter(Boolean)
    : props.value
    ? [props.value]
    : [];

  // Ref keeps batch multi-crop completions synchronized without stale closure overwrites
  const latestListRef = useRef<string[]>(currentList);
  latestListRef.current = currentList;

  const openHexCropFromUrl = async (url: string, replaceIndex?: number) => {
    setPreparingHexUrl(true);
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error('fetch_failed');
      const blob = await res.blob();
      const file = new File([blob], 'hex-edit.webp', {
        type: blob.type || 'image/webp',
      });
      setHexQueue([{ file, replaceIndex }]);
    } catch {
      if (replaceIndex === undefined) {
        if (props.multiple) {
          const next = [...latestListRef.current, url];
          latestListRef.current = next;
          props.onChange(next);
        } else {
          props.onChange(url);
        }
      } else {
        showToast('error', 'تعذر تحميل هذه الصورة للتعديل، يمكنك إعادة رفعها من جهازك');
      }
    } finally {
      setPreparingHexUrl(false);
    }
  };

  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const files = Array.from(fileList);

    if (hexagonMode) {
      if (props.multiple) {
        const remaining = Math.max(0, maxImages - currentList.length);
        if (remaining === 0) {
          showToast('error', `الحد الأقصى للصور هو ${maxImages}`);
          return;
        }
        setHexQueue(files.slice(0, remaining).map((file) => ({ file })));
      } else {
        setHexQueue([{ file: files[0], replaceIndex: 0 }]);
      }
      return;
    }

    if (props.multiple) {
      const remaining = Math.max(0, maxImages - currentList.length);
      if (remaining === 0) {
        showToast('error', `الحد الأقصى للصور هو ${maxImages}`);
        return;
      }
      const batch = files.slice(0, remaining);
      setProgress(15);
      try {
        const uploaded: string[] = [];
        for (let i = 0; i < batch.length; i++) {
          setProgress(Math.round(((i + 0.4) / batch.length) * 90));
          const url = await uploadSiteImage(batch[i], folder);
          uploaded.push(url);
        }
        setProgress(100);
        props.onChange([...currentList, ...uploaded]);
        showToast('success', 'تم ضغط ورفع الصور بنجاح (WebP)');
      } catch (e) {
        showToast('error', e instanceof Error ? e.message : 'فشل رفع الصورة');
      } finally {
        setTimeout(() => setProgress(null), 300);
      }
    } else {
      setProgress(25);
      try {
        const url = await uploadSiteImage(files[0], folder);
        setProgress(100);
        props.onChange(url);
        showToast('success', 'تم ضغط ورفع الصورة بنجاح (WebP)');
      } catch (e) {
        showToast('error', e instanceof Error ? e.message : 'فشل رفع الصورة');
      } finally {
        setTimeout(() => setProgress(null), 300);
      }
    }
  };

  const handleHexComplete = (url: string, replaceIndex?: number) => {
    if (props.multiple) {
      const list = [...latestListRef.current];
      if (
        typeof replaceIndex === 'number' &&
        replaceIndex >= 0 &&
        replaceIndex < list.length
      ) {
        list[replaceIndex] = url;
      } else if (list.length < maxImages) {
        list.push(url);
      }
      latestListRef.current = list;
      props.onChange(list);
    } else {
      props.onChange(url);
    }
    showToast('success', 'تم ضبط الصورة السداسية ورفعها بنجاح');
  };

  const handleLibrarySelect = (url: string) => {
    if (props.multiple && currentList.length >= maxImages) {
      showToast('error', `الحد الأقصى للصور هو ${maxImages}`);
      return;
    }
    if (hexagonMode) {
      void openHexCropFromUrl(url);
      return;
    }
    if (props.multiple) {
      props.onChange([...currentList, url]);
    } else {
      props.onChange(url);
    }
  };

  const moveMulti = (idx: number, delta: number) => {
    if (!props.multiple) return;
    const target = idx + delta;
    if (target < 0 || target >= currentList.length) return;
    const copy = [...currentList];
    const [item] = copy.splice(idx, 1);
    copy.splice(target, 0, item);
    props.onChange(copy);
  };

  const removeAt = (idx: number) => {
    if (props.multiple) {
      props.onChange(currentList.filter((_, i) => i !== idx));
    } else {
      props.onChange('');
    }
  };

  return (
    <div dir="rtl" className="space-y-2">
      {(props.label || props.ratioHint) && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          {props.label && (
            <label className="font-arabic text-xs font-bold text-[#1B5870]">
              {props.label}
            </label>
          )}
          {props.ratioHint && (
            <span className="font-arabic text-[11px] font-medium text-[#1B5870] bg-[#EBF7FD] border border-[#8ED8F8]/70 rounded-lg px-2 py-0.5">
              {props.ratioHint}
            </span>
          )}
        </div>
      )}

      {/* Drop / Tap zone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          handleFiles(e.dataTransfer.files);
        }}
        className={`rounded-xl border-2 border-dashed p-3 transition ${
          dragging
            ? 'border-[#00AEEF] bg-[#EBF7FD]'
            : 'border-slate-300 bg-slate-50/70 hover:border-[#00AEEF]/70'
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          multiple={Boolean(props.multiple)}
          className="hidden"
          onChange={(e) => {
            handleFiles(e.target.files);
            e.target.value = '';
          }}
        />

        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            disabled={progress !== null || preparingHexUrl}
            onClick={() => inputRef.current?.click()}
            className="inline-flex items-center gap-2 rounded-xl bg-[#00AEEF] px-3.5 py-2 font-arabic text-xs text-white shadow-xs hover:brightness-105 cursor-pointer disabled:opacity-60"
          >
            {progress !== null || preparingHexUrl ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <ImagePlus className="h-4 w-4" />
            )}
            <span>
              {preparingHexUrl
                ? 'جاري فتح المحرر...'
                : progress !== null
                ? 'جاري التحويل والرفع...'
                : props.multiple
                ? hexagonMode
                  ? `رفع وضبط صور سداسية (${currentList.length}/${maxImages})`
                  : `رفع صور (${currentList.length}/${maxImages})`
                : currentList.length > 0
                ? 'استبدال الصورة'
                : 'اختر صورة أو اسحبها هنا'}
            </span>
          </button>

          <button
            type="button"
            disabled={preparingHexUrl}
            onClick={() => setLibraryOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 font-arabic text-xs text-[#1B5870] hover:bg-slate-100 cursor-pointer disabled:opacity-60"
          >
            <FolderOpen className="h-3.5 w-3.5 text-[#00AEEF]" />
            <span>اختيار من المكتبة</span>
          </button>
        </div>

        {progress !== null && (
          <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
            <div
              className="h-full bg-[#00AEEF] transition-all duration-200"
              style={{ width: `${progress}%` }}
            />
          </div>
        )}
      </div>

      {/* Preview grid */}
      {currentList.length > 0 && (
        <div
          className={
            props.multiple
              ? 'grid grid-cols-3 sm:grid-cols-6 gap-2'
              : 'flex items-center gap-3'
          }
        >
          {currentList.map((url, idx) => (
            <div
              key={`${url}-${idx}`}
              className={`relative group rounded-xl border border-slate-200 overflow-hidden ${
                hexagonMode ? 'bg-[#EBF7FD] p-1' : 'bg-white'
              } ${props.multiple ? 'aspect-square' : 'h-20 w-20 shrink-0'}`}
            >
              <div
                style={hexagonMode ? { clipPath: HEXAGON_CLIP_PATH } : undefined}
                className="h-full w-full overflow-hidden bg-white"
              >
                <img src={url} alt="" className="h-full w-full object-cover" />
              </div>
              <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-0.5 bg-black/65 p-1">
                {props.multiple ? (
                  <div className="flex items-center gap-0.5">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => moveMulti(idx, -1)}
                      className="p-0.5 text-white disabled:opacity-30 cursor-pointer"
                      title="تقديم"
                    >
                      <ArrowRight className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === currentList.length - 1}
                      onClick={() => moveMulti(idx, 1)}
                      className="p-0.5 text-white disabled:opacity-30 cursor-pointer"
                      title="تأخير"
                    >
                      <ArrowLeft className="h-3 w-3" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => inputRef.current?.click()}
                    className="p-0.5 text-white cursor-pointer"
                    title="استبدال"
                  >
                    <RefreshCw className="h-3 w-3" />
                  </button>
                )}

                <div className="flex items-center gap-0.5">
                  {hexagonMode && (
                    <button
                      type="button"
                      disabled={preparingHexUrl}
                      onClick={() => openHexCropFromUrl(url, idx)}
                      className="p-0.5 text-[#8ED8F8] hover:text-white cursor-pointer"
                      title="تعديل الحجم والموضع داخل السداسي"
                    >
                      <Crop className="h-3 w-3" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => removeAt(idx)}
                    className="p-0.5 text-red-300 hover:text-red-400 cursor-pointer"
                    title="حذف"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <ImageLibraryModal
        open={libraryOpen}
        onClose={() => setLibraryOpen(false)}
        onSelect={handleLibrarySelect}
      />

      {hexQueue.length > 0 && (
        <AdminHexCropModal
          items={hexQueue}
          folder={folder}
          onCompleteItem={handleHexComplete}
          onCloseAll={() => setHexQueue([])}
        />
      )}
    </div>
  );
}
