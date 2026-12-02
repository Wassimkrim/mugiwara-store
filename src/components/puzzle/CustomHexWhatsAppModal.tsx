import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Download,
  ImagePlus,
  MessageCircle,
  Minus,
  Plus,
  X,
} from 'lucide-react';
import { AnimatePresence, m } from 'motion/react';
import { useStore } from '../../context/StoreContext';
import { validatePuzzleImageFile } from './puzzleLayout';

export interface CroppedHexItem {
  id: string;
  custom_path: string;
  previewUrl: string;
  shareUrl: string;
}

interface CustomHexWhatsAppModalProps {
  open: boolean;
  items: CroppedHexItem[];
  onAddMoreFiles: (files: File[]) => void;
  onRemoveItem: (id: string) => void;
  onValidationError: (msg: string) => void;
  onClose: () => void;
}

function normalizeWhatsappNumber(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('0') && digits.length === 10) {
    return `213${digits.slice(1)}`;
  }
  return digits;
}

export default function CustomHexWhatsAppModal({
  open,
  items,
  onAddMoreFiles,
  onRemoveItem,
  onValidationError,
  onClose,
}: CustomHexWhatsAppModalProps) {
  const { settings } = useStore();
  const addMoreRef = useRef<HTMLInputElement | null>(null);

  const [quantity, setQuantity] = useState(Math.max(1, items.length));
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (items.length > 0) {
      setQuantity((prev) => Math.max(prev, items.length));
    }
  }, [items.length]);

  const storeName = settings.store_name || 'MUGIWARA STORE';
  const waNumber = normalizeWhatsappNumber(settings.whatsapp || '');

  const handleMoreFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawFiles = Array.from(e.target.files || []);
    e.target.value = '';
    if (rawFiles.length === 0) return;

    const valid: File[] = [];
    let firstErr: string | null = null;
    for (const f of rawFiles) {
      const err = validatePuzzleImageFile(f);
      if (err) {
        if (!firstErr) firstErr = err;
      } else {
        valid.push(f);
      }
    }
    if (firstErr) onValidationError(firstErr);
    if (valid.length > 0) onAddMoreFiles(valid);
  };

  const waUrl = useMemo(() => {
    if (!waNumber || items.length === 0) return '';
    const externalLinks = items
      .map((it) => it.shareUrl)
      .filter((u) => u.startsWith('http://') || u.startsWith('https://'));

    const lines = [
      `مرحباً ${storeName}، أريد طلب إطار سداسي مخصص (INFINITE PUZZEL):`,
      `• النوع: إطارات سداسية بصورة مخصصة (INFINITE PUZZEL)`,
      `• الكمية: ${quantity}`,
    ];

    if (externalLinks.length > 0) {
      lines.push(`• رابط الصورة المضبوطة:`);
      externalLinks.forEach((link, idx) => {
        lines.push(`${idx + 1}) ${link}`);
      });
    } else {
      lines.push(`• تم اختيار وضبط الصورة وسأرسلها لكم هنا مباشرة.`);
    }

    if (notes.trim()) {
      lines.push(`• ملاحظات: ${notes.trim()}`);
    }

    return `https://wa.me/${waNumber}?text=${encodeURIComponent(lines.join('\n'))}`;
  }, [waNumber, storeName, quantity, items, notes]);

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end lg:items-center justify-center p-0 lg:p-4">
          <m.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/55 backdrop-blur-xs"
          />

          <m.div
            dir="rtl"
            initial={{ y: '100%', opacity: 0.6 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: '100%', opacity: 0 }}
            transition={{ type: 'spring', damping: 28, stiffness: 300 }}
            className="relative z-10 w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-t-[28px] lg:rounded-[28px] bg-white shadow-2xl"
          >
            {/* Header */}
            <div
              className="sticky top-0 z-10 flex items-center justify-between px-5 py-3.5 text-white"
              style={{ backgroundColor: 'var(--color-blue-primary)' }}
            >
              <h2 className="font-arabic text-lg">طلب إطار سداسي بصورتك الخاصة</h2>
              <button
                type="button"
                onClick={onClose}
                aria-label="إغلاق"
                className="flex h-9 w-9 items-center justify-center rounded-full bg-white/20 hover:bg-white/30 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-4 sm:p-5 space-y-4">
              {/* 1. Cropped Hexagon Previews */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="font-arabic text-sm font-semibold text-slate-800">
                    الصور المضبوطة داخل السداسي ({items.length})
                  </label>
                  <button
                    type="button"
                    onClick={() => addMoreRef.current?.click()}
                    className="inline-flex items-center gap-1 rounded-full bg-[#EBF7FD] px-3 py-1 font-arabic text-xs text-[#006EA0] hover:bg-[#D9F0FB] cursor-pointer"
                  >
                    <ImagePlus className="h-3.5 w-3.5" />
                    <span>+ إضافة صورة</span>
                  </button>
                </div>

                {items.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center">
                    <p className="font-arabic text-xs text-slate-600">
                      لم تقم بإضافة أي صورة بعد. اضغط على «+ إضافة صورة» لاختيار صورتك وضبطها.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
                    {items.map((item, idx) => (
                      <div
                        key={item.id}
                        className="relative flex flex-col items-center rounded-2xl bg-[#F4FAFD] border border-[#8ED8F8]/60 p-2"
                      >
                        <div
                          className="w-full aspect-square overflow-hidden bg-slate-900"
                          style={{
                            clipPath:
                              'polygon(50% 2%, 93.3% 26%, 93.3% 74%, 50% 98%, 6.7% 74%, 6.7% 26%)',
                          }}
                        >
                          <img
                            src={item.previewUrl}
                            alt={`صورة سداسية ${idx + 1}`}
                            className="h-full w-full object-cover"
                          />
                        </div>

                        <div className="mt-1.5 flex items-center justify-between w-full px-0.5">
                          <a
                            href={item.previewUrl}
                            download={`hex-frame-${idx + 1}.webp`}
                            title="حفظ الصورة"
                            className="inline-flex items-center gap-0.5 font-arabic text-[10px] text-[#006EA0] hover:underline"
                          >
                            <Download className="h-3 w-3" />
                            <span>حفظ</span>
                          </a>
                          <button
                            type="button"
                            onClick={() => onRemoveItem(item.id)}
                            aria-label="حذف الصورة"
                            className="flex h-5 w-5 items-center justify-center rounded-full bg-red-50 text-red-600 hover:bg-red-100 cursor-pointer"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <input
                  ref={addMoreRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif,image/avif,image/bmp,image/heic,image/heif,.heic,.heif,.bmp,.avif,.gif,.webp,.png,.jpg,.jpeg"
                  multiple
                  onChange={handleMoreFiles}
                  className="hidden"
                />
              </div>

              {/* 2. Quantity + Notes */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
                <div>
                  <label className="block font-arabic text-xs text-slate-700 mb-1">
                    الكمية المطلوبة
                  </label>
                  <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 min-h-[44px]">
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                      aria-label="إنقاص الكمية"
                      className="flex h-8 w-8 items-center justify-center rounded-full bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 cursor-pointer"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="font-latin text-base text-slate-900 tabular-nums">
                      {quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => q + 1)}
                      aria-label="زيادة الكمية"
                      className="flex h-8 w-8 items-center justify-center rounded-full bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block font-arabic text-xs text-slate-700 mb-1">
                    ملاحظات إضافية (اختياري)
                  </label>
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="المقاس، الترتيب، أو أي تفاصيل..."
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-white px-3 py-2 font-arabic text-sm text-slate-900 focus:border-[#00AEEF] focus:outline-none"
                  />
                </div>
              </div>

              {!waNumber && (
                <div className="flex items-center gap-2 rounded-xl bg-red-50 border border-red-200 p-3 text-red-700">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <p className="font-arabic text-xs">
                    رقم الواتساب غير مضبوط حالياً في إعدادات المتجر.
                  </p>
                </div>
              )}

              {/* WhatsApp CTA */}
              {waUrl ? (
                <a
                  href={waUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full min-h-[54px] flex items-center justify-center gap-2.5 rounded-[16px] px-6 py-3 font-arabic text-lg sm:text-xl text-white shadow-md hover:brightness-105 active:scale-[0.98] transition-all"
                  style={{ backgroundColor: 'var(--color-green-accent)' }}
                >
                  <MessageCircle className="h-5 w-5" />
                  <span>طلب عبر واتساب</span>
                </a>
              ) : (
                <button
                  type="button"
                  disabled
                  className="w-full min-h-[54px] flex items-center justify-center gap-2.5 rounded-[16px] px-6 py-3 font-arabic text-lg sm:text-xl text-white opacity-55 cursor-not-allowed"
                  style={{ backgroundColor: 'var(--color-green-accent)' }}
                >
                  <MessageCircle className="h-5 w-5" />
                  <span>أضف صورة أولاً لإتمام الطلب</span>
                </button>
              )}
            </div>
          </m.div>
        </div>
      )}
    </AnimatePresence>
  );
}
