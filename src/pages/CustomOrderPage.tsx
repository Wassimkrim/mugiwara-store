import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Image as ImageIcon,
  MessageCircle,
  Minus,
  PenLine,
  Plus,
  UploadCloud,
  X,
} from 'lucide-react';
import PageShell from '../components/PageShell';
import BottomSectionCards from '../components/BottomSectionCards';
import BottomFooterBar from '../components/BottomFooterBar';
import { useStore } from '../context/StoreContext';
import { validateDesignImageFile } from '../services/designUpload';
import { buildWhatsappOrderUrl, formatWhatsappDigits } from '../lib/orderMessage';
import {
  openWhatsappUrl,
  preparePngFilesFromUrls,
  shareImagesAndTextToWhatsapp,
} from '../lib/whatsappShare';
import { getCanonicalUrl, usePageSeo } from '../lib/seo';

const CUSTOM_TYPES = [
  { id: 'mug', labelAr: 'كوب مطبوع (MUG)', labelEn: 'MUG' },
  { id: 'magic-mug', labelAr: 'كوب سحري (MUG MAGIC)', labelEn: 'MUG MAGIC' },
  { id: 'poster', labelAr: 'إطار (FRAME)', labelEn: 'FRAME' },
  { id: 'puzzle', labelAr: 'إطارات سداسية (INFINITE PUZZEL)', labelEn: 'INFINITE PUZZEL' },
];

interface SelectedDesignImage {
  id: string;
  fileName: string;
  previewUrl: string;
}

export default function CustomOrderPage() {
  const { settings } = useStore();
  const [itemType, setItemType] = useState('mug');
  const [selectedSize, setSelectedSize] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [orderMode, setOrderMode] = useState<'image' | 'description'>('image');
  const [customDescription, setCustomDescription] = useState('');
  const [selectedImages, setSelectedImages] = useState<SelectedDesignImage[]>([]);
  const [preparedFiles, setPreparedFiles] = useState<File[]>([]);
  const [shareStatus, setShareStatus] = useState<{
    text: string;
    tone: 'ok' | 'info';
    showDirectWaLink?: boolean;
  } | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const previewUrlsRef = useRef<Set<string>>(new Set());

  const storeName = settings.store_name || 'MUGIWARA STORE';
  const waClean = formatWhatsappDigits(settings.whatsapp || '');
  const frameSizes = useMemo(
    () => (settings.frame_sizes || []).map((s) => s.trim()).filter(Boolean),
    [settings.frame_sizes]
  );
  const effectiveSize =
    selectedSize && frameSizes.includes(selectedSize) ? selectedSize : frameSizes[0] || '';
  const selectedType =
    CUSTOM_TYPES.find((t) => t.id === itemType) || CUSTOM_TYPES[0];

  usePageSeo({
    title: `Custom Orders | ${storeName}`,
    description: `Choose your artwork or describe your idea to print custom mugs, magic mugs, frames, and hexagonal frames with ${storeName} via WhatsApp.`,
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

  useEffect(() => {
    const urlsSet = previewUrlsRef.current;
    return () => {
      for (const u of urlsSet) {
        URL.revokeObjectURL(u);
      }
      urlsSet.clear();
    };
  }, []);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawFiles = Array.from(e.target.files || []);
    e.target.value = '';
    if (rawFiles.length === 0) return;

    setValidationError(null);
    const rejectedErrors: string[] = [];
    const accepted: SelectedDesignImage[] = [];

    for (const file of rawFiles) {
      const err = validateDesignImageFile(file);
      if (err) {
        rejectedErrors.push(`${file.name}: ${err}`);
        continue;
      }

      const id = `cu-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const localUrl = URL.createObjectURL(file);
      previewUrlsRef.current.add(localUrl);

      accepted.push({
        id,
        fileName: file.name,
        previewUrl: localUrl,
      });
    }

    if (accepted.length > 0) {
      setSelectedImages((prev) => [...prev, ...accepted]);
    }
    if (rejectedErrors.length > 0) {
      setValidationError(rejectedErrors[0]);
    }
  };

  const handleRemoveImage = (itemId: string) => {
    setSelectedImages((prev) => {
      const target = prev.find((it) => it.id === itemId);
      if (target) {
        URL.revokeObjectURL(target.previewUrl);
        previewUrlsRef.current.delete(target.previewUrl);
      }
      return prev.filter((it) => it.id !== itemId);
    });
  };

  const selectedImageUrlsKey = useMemo(
    () => selectedImages.map((it) => it.previewUrl).filter(Boolean).join('|'),
    [selectedImages]
  );

  useEffect(() => {
    setShareStatus(null);
    if (!selectedImageUrlsKey) {
      setPreparedFiles([]);
      return;
    }
    let active = true;
    const urls = selectedImageUrlsKey.split('|').filter(Boolean);
    preparePngFilesFromUrls(urls, 'custom-design').then((files) => {
      if (active) setPreparedFiles(files);
    });
    return () => {
      active = false;
    };
  }, [selectedImageUrlsKey]);

  const trimmedDescription = customDescription.trim();
  const canSend =
    Boolean(waClean) &&
    (orderMode === 'image' ? selectedImages.length > 0 : trimmedDescription.length > 0);

  const waMessage = useMemo(() => {
    const lines = [
      `مرحباً ${storeName}، أريد طلباً مخصصاً عبر واتساب:`,
      `• نوع المنتج: ${selectedType.labelAr}`,
      ...(itemType === 'poster' && effectiveSize ? [`• المقاس: ${effectiveSize}`] : []),
      `• الكمية: ${quantity}`,
      ...(orderMode === 'image'
        ? [`• طريقة الطلب: صورة / تصميم جاهز`, `• عدد الصور المختارة: ${selectedImages.length}`]
        : [`• طريقة الطلب: وصف التصميم`, `• وصف الطلب:\n${trimmedDescription}`]),
    ];
    return lines.join('\n');
  }, [
    storeName,
    selectedType.labelAr,
    itemType,
    effectiveSize,
    quantity,
    orderMode,
    selectedImages.length,
    trimmedDescription,
  ]);

  const waFallbackUrl = useMemo(() => {
    if (!waClean) return '';
    return buildWhatsappOrderUrl(waClean, waMessage);
  }, [waClean, waMessage]);

  const handleSendWhatsapp = () => {
    if (!waClean) return;
    setValidationError(null);
    setShareStatus(null);

    if (orderMode === 'description') {
      if (!trimmedDescription) {
        setValidationError('يرجى كتابة وصف لما تريد تصميمه قبل الإرسال');
        return;
      }
      const { popupBlocked } = openWhatsappUrl(waFallbackUrl);
      if (popupBlocked) {
        setShareStatus({
          tone: 'info',
          text: 'المتصفح منع الفتح التلقائي — اضغط أدناه لفتح محادثة البائع على واتساب:',
          showDirectWaLink: true,
        });
      } else {
        setShareStatus({
          tone: 'ok',
          text: 'تم فتح محادثة البائع على واتساب ومعها وصف طلبك جاهز للإرسال.',
          showDirectWaLink: false,
        });
      }
      return;
    }

    if (selectedImages.length === 0) {
      setValidationError('اختر صورة واحدة على الأقل');
      return;
    }
    void shareImagesAndTextToWhatsapp({
      waNumberDigits: waClean,
      text: waMessage,
      files: preparedFiles,
    }).then((res) => {
      if (res.method === 'clipboard_and_wa') {
        setShareStatus({
          tone: 'ok',
          text: res.popupBlocked
            ? 'تم نسخ الصورة! اضغط على الرابط أدناه لفتح واتساب ثم ألصق الصورة (Ctrl+V).'
            : 'تم نسخ الصورة وفتح واتساب — ألصق الصورة داخل المحادثة (Ctrl+V) واضغط إرسال.',
          showDirectWaLink: res.popupBlocked,
        });
      } else if (res.method === 'download_and_wa') {
        setShareStatus({
          tone: 'ok',
          text: res.popupBlocked
            ? 'تم حفظ الصور! اضغط على الرابط أدناه لفتح واتساب ثم أرفق الصور في المحادثة.'
            : 'تم حفظ الصور وفتح واتساب — أرفق الصور المحفوظة داخل المحادثة واضغط إرسال.',
          showDirectWaLink: res.popupBlocked,
        });
      } else if (res.popupBlocked) {
        setShareStatus({
          tone: 'info',
          text: 'المتصفح منع الفتح التلقائي — اضغط أدناه لفتح محادثة المتجر على واتساب:',
          showDirectWaLink: true,
        });
      } else if (selectedImages.length > 0) {
        setShareStatus({
          tone: 'ok',
          text: 'تم فتح محادثة البائع على واتساب — أرسل صورك أيضاً داخل المحادثة.',
          showDirectWaLink: false,
        });
      }
    });
  };

  return (
    <PageShell mirrorBg>
      <div className="mx-auto max-w-2xl">
        <div
          dir="rtl"
          className="rounded-[24px] bg-white p-4 sm:p-6 shadow-[0_6px_22px_rgba(0,110,160,0.12)] space-y-6"
        >
          <div className="border-b border-slate-100 pb-4">
            <h1
              className="font-arabic text-2xl sm:text-3xl"
              style={{ color: 'var(--color-section-teal)' }}
            >
              طلبات خاصة وتصاميم مخصصة
            </h1>
            <p className="font-arabic text-xs sm:text-sm text-slate-500 mt-1">
              اختر نوع المنتج ثم أرسل صورتك أو صف لنا ما تريد عبر واتساب
            </p>
          </div>

          {/* Step 1: Choose Item Type + Size + Quantity */}
          <div className="space-y-4">
            <div>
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

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {itemType === 'poster' && frameSizes.length > 0 && (
                <div>
                  <label className="block font-arabic text-xs font-semibold text-slate-700 mb-1.5">
                    المقاس المطلوب
                  </label>
                  <select
                    value={effectiveSize}
                    onChange={(e) => setSelectedSize(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-white px-3 py-2 font-latin text-sm text-slate-800 focus:border-[#00AEEF] focus:outline-none"
                  >
                    {frameSizes.map((sz) => (
                      <option key={sz} value={sz}>
                        {sz}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block font-arabic text-xs font-semibold text-slate-700 mb-1.5">
                  الكمية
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
                  <span className="font-latin text-base font-bold text-slate-900 tabular-nums">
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
            </div>
          </div>

          {/* Step 2: Choose Image Upload OR Description */}
          <div className="space-y-4">
            <div>
              <label className="block font-arabic text-sm font-semibold text-slate-800 mb-2">
                2. كيف تريد إرسال طلبك المخصص؟
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setOrderMode('image');
                    setValidationError(null);
                    setShareStatus(null);
                  }}
                  className={`min-h-[54px] rounded-2xl border p-3 text-right transition-all cursor-pointer flex items-center gap-2.5 ${
                    orderMode === 'image'
                      ? 'border-[#00AEEF] bg-[#EBF7FD] text-[#1B5870] shadow-xs'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                  }`}
                >
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                      orderMode === 'image'
                        ? 'bg-[#00AEEF] text-white'
                        : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    <ImageIcon className="h-4.5 w-4.5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-arabic text-xs sm:text-sm font-bold">لدي صورة / تصميم</p>
                    <p className="font-arabic text-[10.5px] text-slate-500">أرسل الصورة مباشرة</p>
                  </div>
                  {orderMode === 'image' && (
                    <Check className="h-4 w-4 text-[#00AEEF] shrink-0" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setOrderMode('description');
                    setValidationError(null);
                    setShareStatus(null);
                  }}
                  className={`min-h-[54px] rounded-2xl border p-3 text-right transition-all cursor-pointer flex items-center gap-2.5 ${
                    orderMode === 'description'
                      ? 'border-[#00AEEF] bg-[#EBF7FD] text-[#1B5870] shadow-xs'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                  }`}
                >
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                      orderMode === 'description'
                        ? 'bg-[#00AEEF] text-white'
                        : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    <PenLine className="h-4.5 w-4.5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-arabic text-xs sm:text-sm font-bold">أريد وصف ما أريد</p>
                    <p className="font-arabic text-[10.5px] text-slate-500">اكتب فكرتك نصياً</p>
                  </div>
                  {orderMode === 'description' && (
                    <Check className="h-4 w-4 text-[#00AEEF] shrink-0" />
                  )}
                </button>
              </div>
            </div>

            {orderMode === 'image' ? (
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="block font-arabic text-sm font-semibold text-slate-800">
                    3. اختر صور التصميم
                  </label>
                  {selectedImages.length > 0 && (
                    <span className="rounded-full bg-[#EBF7FD] px-2.5 py-0.5 font-arabic text-[11px] font-bold text-[#00AEEF]">
                      {selectedImages.length} مختارة
                    </span>
                  )}
                </div>

                <label className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[#8ED8F8] bg-[#F4FAFD] p-5 text-center cursor-pointer hover:bg-[#EBF7FD] transition">
                  <UploadCloud className="h-8 w-8 text-[#00AEEF] mb-2" />
                  <span className="font-arabic text-sm text-[#1B5870]">
                    اضغط هنا لاختيار صورة أو أكثر من جهازك
                  </span>
                  <span className="font-arabic text-[11px] text-slate-500 mt-1">
                    JPG, PNG, WebP, HEIC, AVIF, GIF, BMP
                  </span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif,image/avif,image/bmp,image/heic,image/heif,.heic,.heif,.bmp,.avif,.gif,.webp,.png,.jpg,.jpeg"
                    multiple
                    onChange={handleFileChange}
                    className="hidden"
                  />
                </label>

                {selectedImages.length > 0 && (
                  <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {selectedImages.map((item, idx) => (
                      <div
                        key={item.id}
                        className="flex items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/30 p-2.5 transition"
                      >
                        <div className="relative h-16 w-16 shrink-0 rounded-xl overflow-hidden border border-slate-200 bg-white">
                          <img
                            src={item.previewUrl}
                            alt={`تصميم ${idx + 1}`}
                            className="h-full w-full object-cover"
                          />
                          <span className="absolute bottom-1 right-1 flex h-5 w-5 items-center justify-center rounded-full bg-[#2DBE3C] text-white shadow">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                          </span>
                        </div>

                        <div className="min-w-0 flex-1 space-y-1">
                          <p dir="ltr" className="font-latin text-xs text-slate-700 truncate text-right">
                            {item.fileName}
                          </p>
                          <p className="font-arabic text-[11px] font-semibold text-[#2DBE3C]">
                            جاهزة للإرسال عبر واتساب
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleRemoveImage(item.id)}
                          aria-label="حذف الصورة"
                          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white border border-slate-200 text-slate-600 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {selectedImages.length === 0 && (
                  <p className="mt-2 font-arabic text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
                    اختر صورة واحدة على الأقل لتفعيل زر الإرسال عبر واتساب
                  </p>
                )}
              </div>
            ) : (
              <div>
                <label
                  htmlFor="custom-order-description"
                  className="block font-arabic text-sm font-semibold text-slate-800 mb-2"
                >
                  3. صف لنا التصميم أو الفكرة التي تريدها
                </label>
                <textarea
                  id="custom-order-description"
                  rows={4}
                  value={customDescription}
                  onChange={(e) => {
                    setCustomDescription(e.target.value);
                    if (validationError) setValidationError(null);
                  }}
                  placeholder="مثال: أريد كوباً بصورة شخصية لوفي باللون الأزرق مع كتابة اسمي بخط أنيق..."
                  className="w-full rounded-2xl border border-[#8ED8F8] bg-[#F4FAFD] p-3.5 font-arabic text-sm text-slate-800 placeholder:text-slate-400 focus:border-[#00AEEF] focus:bg-white focus:outline-none resize-none"
                />
                {!trimmedDescription && (
                  <p className="mt-2 font-arabic text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
                    اكتب وصف طلبك لتفعيل زر الإرسال المباشر إلى واتساب
                  </p>
                )}
              </div>
            )}

            {validationError && (
              <div className="flex items-center gap-2 rounded-xl bg-red-50 border border-red-200 p-2.5 text-red-700">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span className="font-arabic text-xs">{validationError}</span>
              </div>
            )}
          </div>

          {/* WhatsApp Send Action */}
          <div className="border-t border-slate-100 pt-5 space-y-2.5">
            {!waFallbackUrl ? (
              <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-center font-arabic text-xs text-amber-800">
                رقم واتساب المتجر غير مضبوط حالياً في الإعدادات.
              </div>
            ) : canSend ? (
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={handleSendWhatsapp}
                  className="w-full min-h-[52px] flex items-center justify-center gap-2 rounded-2xl px-4 py-3 font-arabic text-base sm:text-lg text-white shadow-md hover:brightness-105 active:scale-[0.98] transition-all cursor-pointer"
                  style={{ backgroundColor: 'var(--color-green-accent)' }}
                >
                  <MessageCircle className="h-5 w-5 shrink-0" />
                  <span>
                    {orderMode === 'description'
                      ? 'إرسال الوصف والطلب عبر واتساب'
                      : selectedImages.length > 1
                        ? 'إرسال الصور والطلب عبر واتساب'
                        : 'إرسال الصورة والطلب عبر واتساب'}
                  </span>
                </button>

                {shareStatus && (
                  <div
                    className={`rounded-xl border px-3 py-2 text-center space-y-1.5 ${
                      shareStatus.tone === 'ok'
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                        : 'border-[#8ED8F8] bg-[#EBF7FD] text-[#1B5870]'
                    }`}
                  >
                    <p className="font-arabic text-xs">{shareStatus.text}</p>
                    {shareStatus.showDirectWaLink && (
                      <a
                        href={waFallbackUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-center gap-1 rounded-full bg-[#2DBE3C] px-3.5 py-1 font-arabic text-xs text-white hover:brightness-105"
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                        <span>فتح محادثة البائع على واتساب</span>
                      </a>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <button
                type="button"
                onClick={() =>
                  setValidationError(
                    orderMode === 'description'
                      ? 'يرجى كتابة وصف لما تريد تصميمه قبل الإرسال'
                      : 'اختر صورة واحدة على الأقل'
                  )
                }
                className="w-full min-h-[52px] flex items-center justify-center gap-2 rounded-2xl px-4 py-3 font-arabic text-base sm:text-lg text-white opacity-60 cursor-not-allowed transition-all"
                style={{ backgroundColor: 'var(--color-green-accent)' }}
              >
                <MessageCircle className="h-5 w-5 shrink-0" />
                <span>
                  {orderMode === 'description'
                    ? 'إرسال الوصف عبر واتساب'
                    : 'إرسال الصورة عبر واتساب'}
                </span>
              </button>
            )}

            {waFallbackUrl && !shareStatus && (
              <p className="font-arabic text-[11px] text-slate-500 text-center">
                {orderMode === 'description'
                  ? 'سيتم فتح واتساب مباشرة على محادثة البائع مع وصف طلبك'
                  : 'سيتم فتح واتساب مباشرة على محادثة البائع مع صورتك وتفاصيل الطلب'}
              </p>
            )}
          </div>
        </div>
      </div>

      <BottomFooterBar />
      <BottomSectionCards currentSection="custom" />
    </PageShell>
  );
}
