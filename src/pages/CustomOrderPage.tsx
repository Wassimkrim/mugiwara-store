import React, { useState } from 'react';
import { UploadCloud, MessageCircle, Check, AlertCircle, Loader2, X } from 'lucide-react';
import PageShell from '../components/PageShell';
import BottomSectionCards from '../components/BottomSectionCards';
import BottomFooterBar from '../components/BottomFooterBar';
import OrderFormSection from '../components/OrderFormSection';
import { useStore } from '../context/StoreContext';
import { uploadCustomDesignFile } from '../services/storeService';
import { validateImageFile } from '../utils/imageWebp';

const CUSTOM_TYPES = [
  { id: 'mug', labelAr: 'كوب مطبوع (MUG)', labelEn: 'MUG' },
  { id: 'magic-mug', labelAr: 'كوب سحري (MUG MAGIC)', labelEn: 'MUG MAGIC' },
  { id: 'poster', labelAr: 'إطار / بوستر (POSTER)', labelEn: 'POSTER' },
  { id: 'puzzle', labelAr: 'إطارات سداسية (INFINITE PUZZEL)', labelEn: 'INFINITE PUZZEL' },
];

export default function CustomOrderPage() {
  const { settings } = useStore();
  const [itemType, setItemType] = useState('mug');
  const [qty, setQty] = useState(1);
  const [designNote, setDesignNote] = useState('');
  const [uploadedPaths, setUploadedPaths] = useState<string[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const storeName = settings.store_name || 'MUGIWARA STORE';
  const waClean = (settings.whatsapp || '').replace(/\D/g, '');
  const waText = encodeURIComponent(
    `مرحباً ${storeName}، أريد الاستفسار عن طلب مخصص (${
      CUSTOM_TYPES.find((t) => t.id === itemType)?.labelEn || itemType
    })`
  );
  const waUrl = waClean ? `https://wa.me/${waClean}?text=${waText}` : '#';

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setUploadError(null);
    setUploading(true);

    try {
      for (const file of files) {
        const err = validateImageFile(file);
        if (err) {
          setUploadError(err);
          continue;
        }
        const previewUrl = URL.createObjectURL(file);
        const path = await uploadCustomDesignFile(file);
        setPreviews((prev) => [...prev, previewUrl]);
        setUploadedPaths((prev) => [...prev, path]);
      }
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'تعذر رفع الصورة');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const removeUploaded = (idx: number) => {
    setPreviews((prev) => prev.filter((_, i) => i !== idx));
    setUploadedPaths((prev) => prev.filter((_, i) => i !== idx));
  };

  const typeLabel = CUSTOM_TYPES.find((t) => t.id === itemType)?.labelEn || 'CUSTOM';

  return (
    <PageShell mirrorBg>
      <div className="mx-auto max-w-3xl">
        <div
          dir="rtl"
          className="rounded-[24px] bg-white p-4 sm:p-6 shadow-[0_6px_22px_rgba(0,110,160,0.12)]"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <h1
                className="font-arabic text-2xl sm:text-3xl"
                style={{ color: 'var(--color-section-teal)' }}
              >
                طلبات خاصة وتصاميم مخصصة
              </h1>
              <p className="font-arabic text-xs sm:text-sm text-slate-500 mt-0.5">
                ارفع صورتك أو تصميمك وسنقوم بطباعته بأعلى جودة وإرساله لك عبر ZR EXPRESS
              </p>
            </div>

            {waClean && (
              <a
                href={waUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full px-5 py-2 font-arabic text-sm text-white shadow-sm hover:brightness-105 transition"
                style={{ backgroundColor: 'var(--color-green-soft)' }}
              >
                <MessageCircle className="h-4 w-4" />
                <span>أرسل التصميم عبر واتساب</span>
              </a>
            )}
          </div>

          {/* Step 1: Choose Item Type */}
          <div className="mt-5">
            <label className="block font-arabic text-sm text-slate-800 mb-2">
              1. اختر نوع المنتج المطلوب
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              {CUSTOM_TYPES.map((t) => {
                const active = itemType === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setItemType(t.id)}
                    className={`min-h-[50px] rounded-2xl border p-3 text-right transition-all cursor-pointer flex items-center justify-between ${
                      active
                        ? 'border-[#00AEEF] bg-[#EBF7FD] text-[#1B5870] shadow-xs'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                    }`}
                  >
                    <span className="font-arabic text-xs sm:text-sm">{t.labelAr}</span>
                    {active && <Check className="h-4 w-4 text-[#00AEEF] shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Step 2: Upload Design */}
          <div className="mt-5">
            <label className="block font-arabic text-sm text-slate-800 mb-2">
              2. ارفع صورة التصميم الخاص بك (PNG / JPG / WebP — الحد الأقصى 5MB)
            </label>

            <label className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[#8ED8F8] bg-[#F4FAFD] p-5 text-center cursor-pointer hover:bg-[#EBF7FD] transition">
              {uploading ? (
                <Loader2 className="h-8 w-8 text-[#00AEEF] animate-spin mb-2" />
              ) : (
                <UploadCloud className="h-8 w-8 text-[#00AEEF] mb-2" />
              )}
              <span className="font-arabic text-sm text-[#1B5870]">
                {uploading ? 'جاري ضغط ورفع الصورة...' : 'اضغط هنا لاختيار صورة من جهازك'}
              </span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                multiple
                onChange={handleFileChange}
                className="hidden"
              />
            </label>

            {uploadError && (
              <div className="mt-2 flex items-center gap-2 rounded-xl bg-red-50 p-2.5 text-red-700">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span className="font-arabic text-xs">{uploadError}</span>
              </div>
            )}

            {previews.length > 0 && (
              <div className="mt-3 grid grid-cols-3 sm:grid-cols-4 gap-2.5">
                {previews.map((src, idx) => (
                  <div key={idx} className="relative aspect-square rounded-xl overflow-hidden border border-slate-200">
                    <img src={src} alt={`تصميم ${idx + 1}`} className="h-full w-full object-cover" />
                    <button
                      type="button"
                      onClick={() => removeUploaded(idx)}
                      aria-label="حذف التصميم"
                      className="absolute top-1 right-1 flex h-6 w-6 items-center justify-center rounded-full bg-black/70 text-white cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Step 3: Quantity + Design Note */}
          <div className="mt-5 grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-arabic text-xs text-slate-700 mb-1">الكمية</label>
              <input
                type="number"
                min={1}
                max={100}
                value={qty}
                onChange={(e) => setQty(Math.max(1, Number(e.target.value) || 1))}
                className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3 py-2 font-latin text-base text-slate-900 tabular-nums"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block font-arabic text-xs text-slate-700 mb-1">
                تفاصيل التصميم (الألوان، الاسم المراد كتابته، إلخ)
              </label>
              <input
                type="text"
                value={designNote}
                onChange={(e) => setDesignNote(e.target.value)}
                placeholder="مثال: أريد كتابة اسمي بخط ذهبي..."
                className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3 py-2 font-arabic text-sm text-slate-900"
              />
            </div>
          </div>

          {/* Step 4: Customer Info + ZR EXPRESS Submit */}
          <div className="mt-6 border-t border-slate-100 pt-5">
            <h2 className="font-arabic text-base text-[#1B5870] mb-3">
              3. معلومات التوصيل (الدفع عند الاستلام)
            </h2>
            <OrderFormSection
              items={[{ product_id: `custom-${itemType}`, qty, name: `CUSTOM ${typeLabel}` }]}
              isCustom={true}
              customDesignUrls={uploadedPaths}
              extraNotesPrefix={`طلب مخصص | النوع: ${typeLabel} | الكمية: ${qty}${designNote ? ` | الوصف: ${designNote}` : ''}`}
              validateBeforeSubmit={() => {
                if (uploadedPaths.length === 0 && !designNote.trim()) {
                  return 'يرجى رفع صورة التصميم أو كتابة تفاصيل الطلب المخصص.';
                }
                return null;
              }}
            />
          </div>
        </div>
      </div>

      <BottomFooterBar />
      <BottomSectionCards />
    </PageShell>
  );
}
