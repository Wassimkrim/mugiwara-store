import React, { useMemo, useState } from 'react';
import { UploadCloud, MessageCircle, Check, AlertCircle, Loader2, X } from 'lucide-react';
import PageShell from '../components/PageShell';
import BottomSectionCards from '../components/BottomSectionCards';
import BottomFooterBar from '../components/BottomFooterBar';
import { useStore } from '../context/StoreContext';
import {
  resolveCustomDesignShareUrl,
  uploadCustomDesignFile,
} from '../services/storeService';
import { validateImageFile } from '../utils/imageWebp';
import { getCanonicalUrl, usePageSeo } from '../lib/seo';

const CUSTOM_TYPES = [
  { id: 'mug', labelAr: 'كوب مطبوع (MUG)', labelEn: 'MUG' },
  { id: 'magic-mug', labelAr: 'كوب سحري (MUG MAGIC)', labelEn: 'MUG MAGIC' },
  { id: 'poster', labelAr: 'إطار / بوستر (POSTER)', labelEn: 'POSTER' },
  { id: 'puzzle', labelAr: 'إطارات سداسية (INFINITE PUZZEL)', labelEn: 'INFINITE PUZZEL' },
];

export default function CustomOrderPage() {
  const { settings } = useStore();
  const [itemType, setItemType] = useState('mug');
  const [uploadedShareUrls, setUploadedShareUrls] = useState<string[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const storeName = settings.store_name || 'MUGIWARA STORE';
  const waClean = (settings.whatsapp || '').replace(/\D/g, '');
  const selectedType =
    CUSTOM_TYPES.find((t) => t.id === itemType) || CUSTOM_TYPES[0];

  usePageSeo({
    title: `Custom Orders | ${storeName}`,
    description: `Upload your own artwork to print custom mugs, magic mugs, posters, and hexagonal frames with ${storeName}. Fast 58-wilaya cash-on-delivery shipping.`,
    image: settings.logo_url,
    imageAlt: `Custom Orders - ${storeName}`,
    type: 'website',
    siteName: storeName,
    structuredData: {
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      name: `Custom Orders | ${storeName}`,
      url: getCanonicalUrl(),
    },
  });

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setUploadError(null);
    setSubmitError(null);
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
        const shareUrl = await resolveCustomDesignShareUrl(path);
        setPreviews((prev) => [...prev, previewUrl]);
        setUploadedShareUrls((prev) => [...prev, shareUrl]);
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
    setUploadedShareUrls((prev) => prev.filter((_, i) => i !== idx));
  };

  const waUrl = useMemo(() => {
    if (!waClean) return '';
    const externalLinks = uploadedShareUrls.filter(
      (u) => u.startsWith('http://') || u.startsWith('https://')
    );
    const lines = [
      `مرحباً ${storeName}، أريد تأكيد طلب مخصص:`,
      `• نوع المنتج: ${selectedType.labelAr}`,
    ];
    if (externalLinks.length > 0) {
      lines.push(`• رابط الصورة المرفوعة:`);
      lines.push(...externalLinks);
    } else {
      lines.push(`• تم اختيار الصورة وسأرسلها لكم هنا مباشرة.`);
    }
    return `https://wa.me/${waClean}?text=${encodeURIComponent(lines.join('\n'))}`;
  }, [waClean, storeName, selectedType.labelAr, uploadedShareUrls]);

  const canConfirm = !uploading && uploadedShareUrls.length > 0 && Boolean(waUrl);

  const handleBlockedClick = () => {
    if (uploading) {
      setSubmitError('يرجى الانتظار حتى يكتمل رفع الصورة...');
      return;
    }
    if (uploadedShareUrls.length === 0) {
      setSubmitError('يرجى رفع صورة التصميم أولاً قبل تأكيد الطلب.');
      return;
    }
    if (!waClean) {
      setSubmitError('رقم الواتساب غير مضبوط حالياً في إعدادات المتجر.');
    }
  };

  return (
    <PageShell mirrorBg>
      <div className="mx-auto max-w-2xl">
        <div
          dir="rtl"
          className="rounded-[24px] bg-white p-4 sm:p-6 shadow-[0_6px_22px_rgba(0,110,160,0.12)]"
        >
          <div className="border-b border-slate-100 pb-4">
            <h1
              className="font-arabic text-2xl sm:text-3xl"
              style={{ color: 'var(--color-section-teal)' }}
            >
              طلبات خاصة وتصاميم مخصصة
            </h1>
            <p className="font-arabic text-xs sm:text-sm text-slate-500 mt-1">
              اختر نوع المنتج المطلوب وارفع صورتك، ثم أكّد طلبك مباشرة عبر الواتساب
            </p>
          </div>

          {/* Step 1: Choose Item Type */}
          <div className="mt-5">
            <label className="block font-arabic text-sm font-semibold text-slate-800 mb-2">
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
                    className={`min-h-[52px] rounded-2xl border p-3 text-right transition-all cursor-pointer flex items-center justify-between ${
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
            <label className="block font-arabic text-sm font-semibold text-slate-800 mb-2">
              2. ارفع الصورة (PNG / JPG / WebP — الحد الأقصى 5MB)
            </label>

            <label className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[#8ED8F8] bg-[#F4FAFD] p-6 text-center cursor-pointer hover:bg-[#EBF7FD] transition">
              {uploading ? (
                <Loader2 className="h-8 w-8 text-[#00AEEF] animate-spin mb-2" />
              ) : (
                <UploadCloud className="h-8 w-8 text-[#00AEEF] mb-2" />
              )}
              <span className="font-arabic text-sm text-[#1B5870]">
                {uploading ? 'جاري رفع الصورة...' : 'اضغط هنا لاختيار صورة من جهازك'}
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
                  <div
                    key={idx}
                    className="relative aspect-square rounded-xl overflow-hidden border border-slate-200"
                  >
                    <img
                      src={src}
                      alt={`تصميم ${idx + 1}`}
                      className="h-full w-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => removeUploaded(idx)}
                      aria-label="حذف الصورة"
                      className="absolute top-1 right-1 flex h-6 w-6 items-center justify-center rounded-full bg-black/70 text-white cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {submitError && (
            <div className="mt-4 flex items-center gap-2 rounded-xl bg-red-50 border border-red-200 p-3 text-red-700">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span className="font-arabic text-xs sm:text-sm">{submitError}</span>
            </div>
          )}

          {/* Confirm via WhatsApp */}
          <div className="mt-6">
            {canConfirm ? (
              <a
                href={waUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full min-h-[54px] flex items-center justify-center gap-2.5 rounded-[16px] px-6 py-3 font-arabic text-xl text-white shadow-md hover:brightness-105 active:scale-[0.98] transition-all"
                style={{ backgroundColor: 'var(--color-green-accent)' }}
              >
                <MessageCircle className="h-5 w-5" />
                <span>تأكيد الطلب عبر واتساب</span>
              </a>
            ) : (
              <button
                type="button"
                onClick={handleBlockedClick}
                className="w-full min-h-[54px] flex items-center justify-center gap-2.5 rounded-[16px] px-6 py-3 font-arabic text-xl text-white shadow-md hover:brightness-105 active:scale-[0.98] transition-all cursor-pointer"
                style={{ backgroundColor: 'var(--color-green-accent)' }}
              >
                {uploading ? (
                  <Loader2 className="h-5 w-5 animate-spin" />
                ) : (
                  <MessageCircle className="h-5 w-5" />
                )}
                <span>{uploading ? 'جاري رفع الصورة...' : 'تأكيد الطلب عبر واتساب'}</span>
              </button>
            )}
          </div>
        </div>
      </div>

      <BottomFooterBar />
      <BottomSectionCards />
    </PageShell>
  );
}
