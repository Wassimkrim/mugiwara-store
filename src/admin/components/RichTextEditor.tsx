import React, { useMemo, useRef, useState } from 'react';
import {
  Bold,
  List,
  ListOrdered,
  AlignRight,
  AlignLeft,
  CornerDownLeft,
  Sparkles,
  ImagePlus,
  Loader2,
  X,
} from 'lucide-react';
import { uploadSiteImage } from '../../services/adminService';
import { optimizeStorageUrl } from '../../lib/media';

interface RichTextEditorProps {
  value: string;
  onChange: (nextHtml: string) => void;
  placeholder?: string;
}

const TEMPLATES = [
  { label: 'المقاس (325ml)', text: '• المقاس: سعة قياسية 325 مل (مناسب للقهوة والشاي).\n' },
  { label: 'الخامة (سيراميك)', text: '• الخامة: سيراميك عالي الجودة بسطح أملس وطباعة ثابتة.\n' },
  { label: 'آمن للغسالة والميكروويف', text: '• الاستخدام: آمن للغسل اليومي والميكروويف دون تغير الألوان.\n' },
  { label: 'مدة التوصيل', text: '• التوصيل: من 24 إلى 72 ساعة عبر ZR EXPRESS لجميع الولايات مع الدفع عند الاستلام.\n' },
];

const MAX_FILE_BYTES = 10 * 1024 * 1024;
const IMG_TAG_REGEX = /<img\b[^>]*\bsrc\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))[^>]*\/?>/gi;

function escapeAttr(val: string): string {
  return val
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function isSafeImageSrc(src: string): boolean {
  const s = src.trim();
  if (!s) return false;
  if (s.startsWith('https://') || s.startsWith('http://')) return true;
  if (s.startsWith('/') && !s.startsWith('//')) return true;
  return false;
}

interface AttachedImage {
  fullMatch: string;
  src: string;
  index: number;
}

export default function RichTextEditor({
  value,
  onChange,
  placeholder = 'اكتب وصف المنتج وتفاصيله هنا...',
}: RichTextEditorProps) {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [dir, setDir] = useState<'rtl' | 'ltr'>('rtl');
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const attachedImages = useMemo<AttachedImage[]>(() => {
    const list: AttachedImage[] = [];
    const regex = new RegExp(IMG_TAG_REGEX.source, 'gi');
    let match: RegExpExecArray | null;
    while ((match = regex.exec(value)) !== null) {
      const src = (match[1] || match[2] || match[3] || '').trim();
      if (isSafeImageSrc(src)) {
        list.push({
          fullMatch: match[0],
          src,
          index: match.index,
        });
      }
    }
    return list;
  }, [value]);

  const insertSnippet = (before: string, after = '', fallback = '') => {
    const el = textareaRef.current;
    if (!el) {
      onChange(`${value}${before}${fallback}${after}`);
      return;
    }
    const start = el.selectionStart ?? value.length;
    const end = el.selectionEnd ?? value.length;
    const selected = value.slice(start, end) || fallback;
    const next = `${value.slice(0, start)}${before}${selected}${after}${value.slice(end)}`;
    onChange(next);
    window.setTimeout(() => {
      el.focus();
      const pos = start + before.length + selected.length + after.length;
      el.setSelectionRange(pos, pos);
    }, 0);
  };

  const handleImagePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;

    const validFiles = files.filter((f) => f.type.startsWith('image/') && f.size <= MAX_FILE_BYTES);
    if (validFiles.length === 0) {
      setUploadError('يرجى اختيار صور صالحة (بحد أقصى 10MB لكل صورة).');
      return;
    }

    setUploadError(null);
    setUploading(true);
    try {
      const snippets: string[] = [];
      for (const file of validFiles) {
        const url = await uploadSiteImage(file, 'products');
        if (isSafeImageSrc(url)) {
          snippets.push(`<img src="${escapeAttr(url)}" alt="صورة الوصف" />`);
        }
      }
      if (snippets.length > 0) {
        const block = `\n${snippets.join('\n')}\n`;
        insertSnippet(block);
      }
      if (validFiles.length < files.length) {
        setUploadError('تم تخطي بعض الملفات غير الصالحة أو الكبيرة جداً.');
      }
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'تعذر رفع الصورة، حاول مرة أخرى.');
    } finally {
      setUploading(false);
    }
  };

  const handleRemoveImage = (img: AttachedImage) => {
    const before = value.slice(0, img.index);
    const after = value.slice(img.index + img.fullMatch.length);
    const cleaned = `${before}${after}`.replace(/\n{3,}/g, '\n\n');
    onChange(cleaned);
  };

  return (
    <div dir="rtl" className="rounded-xl border border-slate-200 bg-white overflow-hidden">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-200 bg-slate-50 px-2.5 py-2">
        <button
          type="button"
          onClick={() => insertSnippet('<b>', '</b>', 'نص عريض')}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
          title="عريض"
        >
          <Bold className="h-3.5 w-3.5" />
          <span className="font-arabic">عريض</span>
        </button>

        <button
          type="button"
          onClick={() => insertSnippet('<ul><li>', '</li></ul>', 'عنصر قائمة')}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-700 hover:bg-slate-100 cursor-pointer"
          title="قائمة نقطية"
        >
          <List className="h-3.5 w-3.5" />
          <span className="font-arabic">قائمة</span>
        </button>

        <button
          type="button"
          onClick={() => insertSnippet('<ol><li>', '</li></ol>', 'خطوة 1')}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-700 hover:bg-slate-100 cursor-pointer"
          title="قائمة مرقمة"
        >
          <ListOrdered className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          onClick={() => insertSnippet('<br/>')}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-700 hover:bg-slate-100 cursor-pointer"
          title="سطر جديد"
        >
          <CornerDownLeft className="h-3.5 w-3.5" />
          <span className="font-arabic">سطر جديد</span>
        </button>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          multiple
          onChange={handleImagePick}
          className="hidden"
        />
        <button
          type="button"
          disabled={uploading}
          onClick={() => fileInputRef.current?.click()}
          className="inline-flex items-center gap-1 rounded-lg border border-[#8ED8F8] bg-[#EBF7FD] px-2.5 py-1 text-xs font-medium text-[#1B5870] hover:bg-[#D9F0FC] disabled:opacity-60 cursor-pointer"
          title="إرفاق صورة في الوصف"
        >
          {uploading ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin text-[#00AEEF]" />
          ) : (
            <ImagePlus className="h-3.5 w-3.5 text-[#00AEEF]" />
          )}
          <span className="font-arabic">{uploading ? 'جاري الرفع...' : 'إرفاق صورة'}</span>
        </button>

        <div className="mr-auto flex items-center gap-1">
          <button
            type="button"
            onClick={() => setDir('rtl')}
            className={`rounded-lg px-2 py-1 text-xs cursor-pointer ${
              dir === 'rtl'
                ? 'bg-[#00AEEF] text-white'
                : 'border border-slate-200 bg-white text-slate-600'
            }`}
            title="اتجاه عربي RTL"
          >
            <AlignRight className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setDir('ltr')}
            className={`rounded-lg px-2 py-1 text-xs cursor-pointer ${
              dir === 'ltr'
                ? 'bg-[#00AEEF] text-white'
                : 'border border-slate-200 bg-white text-slate-600'
            }`}
            title="اتجاه لاتيني LTR"
          >
            <AlignLeft className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Quick templates */}
      <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-100 bg-[#F7FBFE] px-2.5 py-1.5">
        <span className="inline-flex items-center gap-1 font-arabic text-[11px] text-[#1B5870]">
          <Sparkles className="h-3 w-3 text-[#00AEEF]" />
          قوالب سريعة:
        </span>
        {TEMPLATES.map((tpl) => (
          <button
            key={tpl.label}
            type="button"
            onClick={() => insertSnippet(tpl.text)}
            className="rounded-lg border border-[#8ED8F8] bg-white px-2 py-0.5 font-arabic text-[11px] text-[#1B5870] hover:bg-[#EBF7FD] cursor-pointer"
          >
            + {tpl.label}
          </button>
        ))}
      </div>

      {uploadError && (
        <div className="flex items-center justify-between gap-2 border-b border-red-100 bg-red-50 px-3 py-1.5 font-arabic text-[11px] text-red-700">
          <span>{uploadError}</span>
          <button
            type="button"
            onClick={() => setUploadError(null)}
            className="text-red-500 hover:text-red-700 cursor-pointer"
            aria-label="إغلاق"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      <textarea
        ref={textareaRef}
        dir={dir}
        rows={6}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full p-3 font-arabic text-sm text-slate-800 focus:outline-none resize-y"
      />

      {attachedImages.length > 0 && (
        <div className="border-t border-slate-100 bg-slate-50/70 px-3 py-2">
          <div className="mb-1.5 flex items-center justify-between">
            <span className="font-arabic text-[11px] text-slate-600">
              الصور المرفقة داخل الوصف ({attachedImages.length})
            </span>
            <span className="font-arabic text-[10px] text-slate-400">
              تظهر بحجم مدمج داخل صفحة المنتج
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {attachedImages.map((img, i) => (
              <div
                key={`${img.index}-${img.src}`}
                className="relative h-14 w-14 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-white shadow-xs"
              >
                <img
                  src={optimizeStorageUrl(img.src, { width: 160, quality: 72 })}
                  alt={`صورة وصف ${i + 1}`}
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
                <button
                  type="button"
                  onClick={() => handleRemoveImage(img)}
                  className="absolute top-0.5 left-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-red-500 text-white shadow hover:bg-red-600 cursor-pointer"
                  title="حذف الصورة من الوصف"
                  aria-label="حذف الصورة من الوصف"
                >
                  <X className="h-2.5 w-2.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
