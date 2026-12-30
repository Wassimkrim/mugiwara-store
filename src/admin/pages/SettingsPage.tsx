import React, { useEffect, useMemo, useState } from 'react';
import { Database, Download, MessageCircle, Save, Send, Settings as SettingsIcon } from 'lucide-react';
import ImageUploader from '../components/ImageUploader';
import { useAdminToast } from '../components/Toast';
import AdminConfirmBar from '../components/AdminConfirmBar';
import { saveSettingsMap, seedDemoDataToSupabase } from '../../services/adminService';
import {
  fetchTelegramStatus,
  sendTelegramTestMessage,
  type TelegramStatusResult,
} from '../../services/telegramService';
import {
  DEFAULT_WHATSAPP_ORDER_SETTINGS,
  formatOrderWhatsAppMessage,
  formatWhatsappDigits,
  isValidInternationalWhatsapp,
} from '../../lib/orderMessage';
import type {
  Category,
  Coupon,
  DeliveryRate,
  HeroSlide,
  OrderSummaryData,
  Product,
  ProductType,
  SectionItem,
  StoreSettings,
  WhatsappOrderSettings,
} from '../../types/store';

const SAMPLE_PREVIEW_ORDER: OrderSummaryData = {
  order_number: 'MGW-000123',
  customer_name: 'أمين بن علي',
  phone: '0550123456',
  wilaya_code: 16,
  wilaya_name: 'Alger',
  commune: 'Bab Ezzouar',
  address: 'حي 05 جويلية، عمارة 12',
  delivery_type: 'home',
  items: [
    {
      kind: 'product',
      name: 'LUFFY GEAR 5 MUG',
      type_name: 'MUG',
      color_ar: 'أسود',
      qty: 2,
      unit_price: 1500,
      line_total: 3000,
    },
    {
      kind: 'puzzle',
      qty: 1,
      cell_count: 6,
      custom_count: 2,
      tier_percent: 10,
      line_total: 2700,
    },
  ],
  subtotal: 5700,
  discount: 500,
  coupon_code: 'MUGI500',
  delivery_fee: 500,
  total: 5700,
  is_custom: false,
  custom_count: 2,
};

interface SettingsPageProps {
  settings: StoreSettings;
  backupSnapshot: {
    products: Product[];
    categories: Category[];
    productTypes: ProductType[];
    sections: SectionItem[];
    heroSlides: HeroSlide[];
    deliveryRates: DeliveryRate[];
    coupons: Coupon[];
  };
  onRefresh: () => Promise<void>;
}

export default function SettingsPage({
  settings,
  backupSnapshot,
  onRefresh,
}: SettingsPageProps) {
  const { showToast } = useAdminToast();
  const [form, setForm] = useState<StoreSettings>(() => ({
    ...settings,
    hide_products_without_image: settings.hide_products_without_image !== false,
    telegram_notifications_enabled: settings.telegram_notifications_enabled !== false,
    whatsapp_order: {
      enabled: settings.whatsapp_order?.enabled !== false,
      auto_open:
        settings.whatsapp_order?.auto_open ?? DEFAULT_WHATSAPP_ORDER_SETTINGS.auto_open,
      title: settings.whatsapp_order?.title?.trim() || DEFAULT_WHATSAPP_ORDER_SETTINGS.title,
    },
  }));
  const [waError, setWaError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [tgStatus, setTgStatus] = useState<TelegramStatusResult | null>(null);
  const [tgLoading, setTgLoading] = useState(false);
  const [tgTesting, setTgTesting] = useState(false);

  const waOrder: WhatsappOrderSettings = form.whatsapp_order ?? {
    ...DEFAULT_WHATSAPP_ORDER_SETTINGS,
  };
  const waCleanTrimmed = (form.whatsapp || '').trim();
  const waSuggestedIntl =
    waCleanTrimmed && !isValidInternationalWhatsapp(waCleanTrimmed)
      ? formatWhatsappDigits(waCleanTrimmed)
      : '';

  const previewMessage = useMemo(
    () =>
      formatOrderWhatsAppMessage(SAMPLE_PREVIEW_ORDER, {
        storeName: form.store_name,
        title: waOrder.title,
        currency: form.currency_label || 'DA',
        whatsappNumber: waCleanTrimmed || '213771288461',
      }),
    [form.store_name, form.currency_label, waCleanTrimmed, waOrder.title]
  );

  const loadTelegramStatus = async () => {
    setTgLoading(true);
    try {
      const status = await fetchTelegramStatus();
      setTgStatus(status);
    } catch {
      setTgStatus(null);
    } finally {
      setTgLoading(false);
    }
  };

  useEffect(() => {
    void loadTelegramStatus();
  }, []);

  const handleTelegramTest = async () => {
    setTgTesting(true);
    try {
      await sendTelegramTestMessage();
      showToast('success', 'تم إرسال الرسالة التجريبية إلى تلجرام بنجاح');
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'فشل إرسال الرسالة التجريبية');
    } finally {
      setTgTesting(false);
    }
  };

  const savedBaseline = useMemo<StoreSettings>(
    () => ({
      ...settings,
      hide_products_without_image: settings.hide_products_without_image !== false,
      telegram_notifications_enabled: settings.telegram_notifications_enabled !== false,
      whatsapp_order: {
        enabled: settings.whatsapp_order?.enabled !== false,
        auto_open:
          settings.whatsapp_order?.auto_open ?? DEFAULT_WHATSAPP_ORDER_SETTINGS.auto_open,
        title: settings.whatsapp_order?.title?.trim() || DEFAULT_WHATSAPP_ORDER_SETTINGS.title,
      },
    }),
    [settings]
  );

  const isDirty = JSON.stringify(form) !== JSON.stringify(savedBaseline);

  const handleRevert = () => {
    setForm(savedBaseline);
    setWaError(null);
    showToast('info', 'تم التراجع عن تعديلات الإعدادات');
  };

  const handleSave = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (waCleanTrimmed && !isValidInternationalWhatsapp(waCleanTrimmed)) {
      const msg = 'رقم الواتساب يجب أن يكون بصيغة دولية أرقام فقط بدون + (مثال: 213771288461)';
      setWaError(msg);
      showToast('error', msg);
      return;
    }
    setWaError(null);
    setSaving(true);
    try {
      const payload: StoreSettings = {
        ...form,
        whatsapp: waCleanTrimmed,
        whatsapp_order: {
          enabled: waOrder.enabled !== false,
          auto_open: Boolean(waOrder.auto_open),
          title: (waOrder.title || '').trim() || DEFAULT_WHATSAPP_ORDER_SETTINGS.title,
        },
      };
      await saveSettingsMap(payload);
      setForm(payload);
      await onRefresh();
      showToast('success', 'تم حفظ الإعدادات العامة للمتجر');
    } catch {
      showToast('error', 'تعذر حفظ الإعدادات');
    } finally {
      setSaving(false);
    }
  };

  const handleSeed = async () => {
    setSeeding(true);
    try {
      await seedDemoDataToSupabase();
      await onRefresh();
      showToast('success', 'تم تحميل البيانات التجريبية بنجاح');
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'تعذر تحميل البيانات التجريبية');
    } finally {
      setSeeding(false);
    }
  };

  const handleDownloadBackup = () => {
    const payload = {
      exported_at: new Date().toISOString(),
      settings: form,
      ...backupSnapshot,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mugiwara-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const updateText = (key: keyof StoreSettings['interface_texts'], val: string) => {
    setForm({
      ...form,
      interface_texts: { ...form.interface_texts, [key]: val },
    });
  };

  return (
    <form dir="rtl" onSubmit={handleSave} className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-arabic text-xl font-bold text-[#1B5870] flex items-center gap-2">
          <SettingsIcon className="h-5 w-5 text-[#00AEEF]" />
          <span>الإعدادات العامة والنسخ الاحتياطي</span>
        </h2>
        <button type="submit" disabled={saving} className="inline-flex items-center gap-1.5 rounded-xl bg-[#00AEEF] px-5 py-2 font-arabic text-xs text-white cursor-pointer">
          <Save className="h-4 w-4" />
          <span>{saving ? 'جاري الحفظ...' : 'حفظ الإعدادات'}</span>
        </button>
      </div>

      {/* Store Identity & Media */}
      <div className="rounded-2xl bg-white border border-slate-200 p-4 space-y-4">
        <h3 className="font-arabic text-base font-bold text-[#1B5870]">الهوية والخلفيات</h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block font-arabic text-xs text-slate-600 mb-1">اسم المتجر</label>
            <input type="text" dir="ltr" value={form.store_name} onChange={(e) => setForm({ ...form, store_name: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 font-latin text-sm" />
          </div>
          <div>
            <label className="block font-arabic text-xs text-slate-600 mb-1">رمز العملة</label>
            <input type="text" dir="ltr" value={form.currency_label} onChange={(e) => setForm({ ...form, currency_label: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 font-latin text-sm" />
          </div>
          <div>
            <label className="block font-arabic text-xs text-slate-600 mb-1">نص الفوتر</label>
            <input type="text" value={form.footer_text} onChange={(e) => setForm({ ...form, footer_text: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 font-arabic text-xs" />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <ImageUploader
            folder="branding"
            label="الشعار (Logo)"
            ratioHint="الموصى به: 512 × 512 بكسل (PNG أو WebP شفاف)"
            value={form.logo_url}
            onChange={(logo_url) => setForm({ ...form, logo_url })}
          />
          <ImageUploader
            folder="branding"
            label="أيقونة المتصفح (Favicon)"
            ratioHint="الموصى به: 128 × 128 بكسل (PNG / ICO)"
            value={form.favicon_url}
            onChange={(favicon_url) => setForm({ ...form, favicon_url })}
          />
          <ImageUploader
            folder="backgrounds"
            label="الخلفية 1 (BG1)"
            ratioHint="الموصى به: 1080 × 1920 بكسل (عمودي 9:16)"
            value={form.bg1_url}
            onChange={(bg1_url) => setForm({ ...form, bg1_url })}
          />
          <ImageUploader
            folder="backgrounds"
            label="الخلفية 2 (BG2)"
            ratioHint="الموصى به: 1080 × 1920 بكسل (عمودي 9:16)"
            value={form.bg2_url}
            onChange={(bg2_url) => setForm({ ...form, bg2_url })}
          />
        </div>
      </div>

      {/* Interface Texts */}
      <div className="rounded-2xl bg-white border border-slate-200 p-4 space-y-3">
        <h3 className="font-arabic text-base font-bold text-[#1B5870]">نصوص واجهة المتجر</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="block font-arabic text-xs text-slate-600 mb-1">عنوان الأصناف</label>
            <input type="text" dir="ltr" value={form.interface_texts.categories_title} onChange={(e) => updateText('categories_title', e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 font-latin text-xs" />
          </div>
          <div>
            <label className="block font-arabic text-xs text-slate-600 mb-1">عنوان المنتجات</label>
            <input type="text" dir="ltr" value={form.interface_texts.products_title} onChange={(e) => updateText('products_title', e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 font-latin text-xs" />
          </div>
          <div>
            <label className="block font-arabic text-xs text-slate-600 mb-1">عنوان الأكثر رواجاً</label>
            <input type="text" dir="ltr" value={form.interface_texts.trending_title} onChange={(e) => updateText('trending_title', e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 font-latin text-xs" />
          </div>
          <div>
            <label className="block font-arabic text-xs text-slate-600 mb-1">عنوان قد يعجبك</label>
            <input type="text" dir="ltr" value={form.interface_texts.may_you_like_title} onChange={(e) => updateText('may_you_like_title', e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 font-latin text-xs" />
          </div>
          <div>
            <label className="block font-arabic text-xs text-slate-600 mb-1">زر الطلب</label>
            <input type="text" value={form.interface_texts.order_now_btn} onChange={(e) => updateText('order_now_btn', e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 font-arabic text-xs" />
          </div>
          <div>
            <label className="block font-arabic text-xs text-slate-600 mb-1">زر أضف للسلة</label>
            <input type="text" value={form.interface_texts.add_to_cart_btn} onChange={(e) => updateText('add_to_cart_btn', e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 font-arabic text-xs" />
          </div>
          <div>
            <label className="block font-arabic text-xs text-slate-600 mb-1">زر تحميل المزيد</label>
            <input type="text" value={form.interface_texts.load_more_btn} onChange={(e) => updateText('load_more_btn', e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 font-arabic text-xs" />
          </div>
        </div>
      </div>

      {/* Hide Products Without Image */}
      <div className="rounded-2xl bg-white border border-slate-200 p-4 flex items-center justify-between gap-3">
        <div>
          <h3 className="font-arabic text-base font-bold text-[#1B5870]">
            إخفاء المنتجات التي بلا صورة
          </h3>
          <p className="font-arabic text-xs text-slate-500">
            عند التفعيل لا تظهر المنتجات التي لا تحتوي على صور في قوائم المتجر ومعرض البازل.
          </p>
        </div>
        <input
          type="checkbox"
          checked={form.hide_products_without_image !== false}
          onChange={(e) =>
            setForm({ ...form, hide_products_without_image: e.target.checked })
          }
          className="h-5 w-5 accent-[#00AEEF] cursor-pointer shrink-0"
        />
      </div>

      {/* Order WhatsApp Integration */}
      <div className="rounded-2xl bg-white border border-slate-200 p-4 space-y-4">
        <div className="flex items-center gap-2">
          <MessageCircle className="h-5 w-5 text-[#2DBE3C]" />
          <h3 className="font-arabic text-base font-bold text-[#1B5870]">واتساب الطلبات</h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block font-arabic text-xs text-slate-600 mb-1">
              رقم واتساب المتجر (صيغة دولية أرقام فقط)
            </label>
            <div className="flex items-center gap-2">
              <input
                type="text"
                dir="ltr"
                inputMode="numeric"
                value={form.whatsapp || ''}
                onChange={(e) => {
                  const digitsOnly = e.target.value.replace(/\D/g, '');
                  setForm({ ...form, whatsapp: digitsOnly });
                  if (waError && isValidInternationalWhatsapp(digitsOnly)) {
                    setWaError(null);
                  }
                }}
                placeholder="213771288461"
                className={`w-full rounded-xl border px-3 py-2 font-latin text-sm ${
                  waError || (waCleanTrimmed && !isValidInternationalWhatsapp(waCleanTrimmed))
                    ? 'border-red-300 bg-red-50/40'
                    : 'border-slate-200'
                }`}
              />
              {waSuggestedIntl && isValidInternationalWhatsapp(waSuggestedIntl) && (
                <button
                  type="button"
                  onClick={() => {
                    setForm({ ...form, whatsapp: waSuggestedIntl });
                    setWaError(null);
                  }}
                  className="shrink-0 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 font-arabic text-xs text-emerald-700 hover:bg-emerald-100 cursor-pointer"
                >
                  تحويل إلى {waSuggestedIntl}
                </button>
              )}
            </div>
            <p className="font-arabic text-[11px] text-slate-500 mt-1">
              مثال: <span dir="ltr" className="font-latin">213771288461</span> (أرقام دولية فقط بدون + أو فراغات، أو اتركه فارغاً لإخفاء الزر).
            </p>
            {(waError || (waCleanTrimmed && !isValidInternationalWhatsapp(waCleanTrimmed))) && (
              <p className="font-arabic text-[11px] text-red-600 mt-1">
                {waError || 'يرجى إدخال صيغة دولية صحيحة بأرقام فقط (مثال: 213771288461)'}
              </p>
            )}
          </div>

          <div>
            <label className="block font-arabic text-xs text-slate-600 mb-1">
              عنوان الرسالة
            </label>
            <input
              type="text"
              value={waOrder.title}
              onChange={(e) =>
                setForm({
                  ...form,
                  whatsapp_order: { ...waOrder, title: e.target.value },
                })
              }
              placeholder="طلب جديد"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 font-arabic text-sm"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 cursor-pointer">
            <div>
              <p className="font-arabic text-xs font-bold text-[#1B5870]">
                إظهار زر واتساب بعد الطلب
              </p>
              <p className="font-arabic text-[11px] text-slate-500">
                يعرض للزبون زر إرسال تفاصيل الطلب لواتساب المتجر بعد التسجيل.
              </p>
            </div>
            <input
              type="checkbox"
              checked={waOrder.enabled !== false}
              onChange={(e) =>
                setForm({
                  ...form,
                  whatsapp_order: { ...waOrder, enabled: e.target.checked },
                })
              }
              className="h-5 w-5 accent-[#2DBE3C] cursor-pointer shrink-0"
            />
          </label>

          <label className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 cursor-pointer">
            <div>
              <p className="font-arabic text-xs font-bold text-[#1B5870]">
                فتح واتساب تلقائياً
              </p>
              <p className="font-arabic text-[11px] text-slate-500">
                محاولة فتح محادثة واتساب تلقائياً بعد تأكيد الطلب (مع بقاء الزر ظاهراً).
              </p>
            </div>
            <input
              type="checkbox"
              checked={Boolean(waOrder.auto_open)}
              onChange={(e) =>
                setForm({
                  ...form,
                  whatsapp_order: { ...waOrder, auto_open: e.target.checked },
                })
              }
              className="h-5 w-5 accent-[#2DBE3C] cursor-pointer shrink-0"
            />
          </label>
        </div>

        <div className="rounded-xl bg-[#F4FAFD] border border-[#C8EAF9] p-3 space-y-2">
          <p className="font-arabic text-xs font-bold text-[#1B5870]">
            معاينة الرسالة التلقائية (طلب تجريبي):
          </p>
          <pre
            dir="rtl"
            className="whitespace-pre-wrap font-arabic text-xs leading-relaxed text-slate-800 bg-white rounded-xl border border-slate-200 p-3 max-h-72 overflow-y-auto"
          >
            {previewMessage}
          </pre>
        </div>
      </div>

      {/* Telegram Notifications */}
      <div className="rounded-2xl bg-white border border-slate-200 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-arabic text-base font-bold text-[#1B5870]">
                إشعارات الطلبات عبر تلجرام
              </h3>
              {tgLoading ? (
                <span className="rounded-md bg-slate-100 px-2 py-0.5 font-arabic text-[11px] text-slate-500">
                  جاري الفحص...
                </span>
              ) : tgStatus?.configured ? (
                <span className="rounded-md bg-emerald-50 border border-emerald-200 px-2 py-0.5 font-arabic text-[11px] font-semibold text-emerald-700">
                  متصل وجاهز
                </span>
              ) : (
                <span className="rounded-md bg-amber-50 border border-amber-200 px-2 py-0.5 font-arabic text-[11px] font-semibold text-amber-700">
                  يتطلب إعداد مفاتيح الخادم
                </span>
              )}
            </div>
            <p className="font-arabic text-xs text-slate-500 mt-0.5">
              تصل رسالة تفصيلية فورياً إلى بوت تلجرام عند تسجيل أي طلب جديد من الزبائن.
            </p>
          </div>
          <input
            type="checkbox"
            checked={form.telegram_notifications_enabled !== false}
            onChange={(e) =>
              setForm({ ...form, telegram_notifications_enabled: e.target.checked })
            }
            className="h-5 w-5 accent-[#00AEEF] cursor-pointer shrink-0"
          />
        </div>

        <div className="rounded-xl bg-[#F4FAFD] border border-[#C8EAF9] p-3 space-y-2">
          <p className="font-arabic text-xs text-[#1B5870] leading-relaxed">
            لحماية رمز البوت من الظهور للزوار، تُحفظ المفاتيح في إعدادات الخادم (Secrets / البيئة):{' '}
            <code dir="ltr" className="font-latin text-[11px] bg-white px-1.5 py-0.5 rounded border border-slate-200">
              TELEGRAM_BOT_TOKEN
            </code>{' '}
            و{' '}
            <code dir="ltr" className="font-latin text-[11px] bg-white px-1.5 py-0.5 rounded border border-slate-200">
              TELEGRAM_CHAT_ID
            </code>
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={tgTesting || !tgStatus?.configured}
              onClick={() => void handleTelegramTest()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#00AEEF] px-3.5 py-2 font-arabic text-xs text-white cursor-pointer disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" />
              <span>{tgTesting ? 'جاري الإرسال...' : 'إرسال رسالة تجريبية'}</span>
            </button>
            <button
              type="button"
              disabled={tgLoading}
              onClick={() => void loadTelegramStatus()}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 font-arabic text-xs text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              تحديث الحالة
            </button>
          </div>
        </div>
      </div>

      {/* Maintenance Mode */}
      <div className="rounded-2xl bg-white border border-slate-200 p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-arabic text-base font-bold text-[#E03A3E]">وضع الصيانة</h3>
            <p className="font-arabic text-xs text-slate-500">عند التفعيل يرى الزوار رسالة الصيانة بينما تبقى لوحة التحكم متاحة.</p>
          </div>
          <input
            type="checkbox"
            checked={form.maintenance_mode}
            onChange={(e) => setForm({ ...form, maintenance_mode: e.target.checked })}
            className="h-5 w-5 accent-[#E03A3E] cursor-pointer"
          />
        </div>
        <input
          type="text"
          value={form.maintenance_message || ''}
          onChange={(e) => setForm({ ...form, maintenance_message: e.target.value })}
          placeholder="رسالة وضع الصيانة للزوار..."
          className="w-full rounded-xl border border-slate-200 px-3 py-2 font-arabic text-sm"
        />
      </div>

      {/* Tools: Seed + Backup */}
      <div className="rounded-2xl bg-white border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-arabic text-sm font-bold text-[#1B5870]">أدوات البيانات</h3>
          <p className="font-arabic text-xs text-slate-500">تحميل نسخة احتياطية كاملة JSON أو تهيئة البيانات التجريبية.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleDownloadBackup}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 font-arabic text-xs text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <Download className="h-4 w-4 text-[#00AEEF]" />
            <span>نسخة احتياطية (JSON)</span>
          </button>
          <button
            type="button"
            disabled={seeding}
            onClick={handleSeed}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#1B5870] px-4 py-2 font-arabic text-xs text-white cursor-pointer disabled:opacity-60"
          >
            <Database className="h-4 w-4" />
            <span>{seeding ? 'جاري التحميل...' : 'تحميل بيانات تجريبية'}</span>
          </button>
        </div>
      </div>

      <AdminConfirmBar
        visible={isDirty}
        saving={saving}
        message="تم تعديل الإعدادات العامة — تأكيد أم رجوع؟"
        confirmLabel="تأكيد التعديل"
        cancelLabel="رجوع"
        onConfirm={() => void handleSave()}
        onCancel={handleRevert}
      />
    </form>
  );
}
