import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Edit3, Eye, EyeOff, Plus, Save, Trash2, X } from 'lucide-react';
import ConfirmDialog from '../components/ConfirmDialog';
import ImageUploader from '../components/ImageUploader';
import NumberInput from '../components/NumberInput';
import SortableList from '../components/SortableList';
import { useAdminToast } from '../components/Toast';
import { useAdminConfirm } from '../components/AdminConfirmDialog';
import {
  deleteHeroSlide,
  saveSettingKey,
  upsertHeroSlide,
} from '../../services/adminService';
import { invalidateSectionCache } from '../../services/products';
import type {
  Category,
  HeroSlide,
  Product,
  SectionKey,
  StoreSettings,
} from '../../types/store';

interface HeroPageProps {
  slides: HeroSlide[];
  products: Product[];
  categories: Category[];
  settings: StoreSettings;
  onRefresh: () => Promise<void>;
  fixedSection?: SectionKey;
}

const SECTION_TABS: Array<{ key: SectionKey; label: string; defaultLink: string }> = [
  { key: 'mugs', label: 'أكواب', defaultLink: '/mugs' },
  { key: 'poster', label: 'إطار', defaultLink: '/section/frame' },
  { key: 'puzzle', label: 'إطارات سداسية', defaultLink: '/puzzle' },
];

const SITE_PAGES = [
  { label: 'الأقسام الرئيسية (/)', value: '/' },
  { label: 'قسم الأكواب (/mugs)', value: '/mugs' },
  { label: 'الإطارات (/section/frame)', value: '/section/frame' },
  { label: 'إطارات سداسية (/puzzle)', value: '/puzzle' },
  { label: 'طلب مخصص (/custom-order)', value: '/custom-order' },
  { label: 'من نحن (/about)', value: '/about' },
  { label: 'اتصل بنا (/contact)', value: '/contact' },
];

function isValidSection(value: string | null): value is SectionKey {
  return value === 'mugs' || value === 'poster' || value === 'puzzle';
}

function getDefaultLinkForSection(section: SectionKey): string {
  return SECTION_TABS.find((t) => t.key === section)?.defaultLink || '/mugs';
}

export default function HeroPage({
  slides,
  products,
  categories,
  settings,
  onRefresh,
  fixedSection,
}: HeroPageProps) {
  const { showToast } = useAdminToast();
  const { confirmChange } = useAdminConfirm();
  const [searchParams, setSearchParams] = useSearchParams();
  const paramSection = searchParams.get('section');
  const [tabSection, setTabSection] = useState<SectionKey>(() =>
    isValidSection(paramSection) ? paramSection : 'mugs'
  );

  useEffect(() => {
    if (!fixedSection && isValidSection(paramSection)) {
      setTabSection(paramSection);
    }
  }, [fixedSection, paramSection]);

  const activeSection: SectionKey = fixedSection || tabSection;

  const sectionSlides = useMemo(
    () =>
      slides
        .filter((s) => (s.section || 'mugs') === activeSection)
        .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0)),
    [slides, activeSection]
  );

  const slideCountsBySection = useMemo(() => {
    const counts: Record<SectionKey, number> = { mugs: 0, poster: 0, puzzle: 0 };
    for (const s of slides) {
      const sec: SectionKey = (s.section as SectionKey) || 'mugs';
      if (sec in counts) counts[sec] += 1;
    }
    return counts;
  }, [slides]);

  const sectionCategories = useMemo(
    () => categories.filter((c) => (c.section || 'mugs') === activeSection),
    [categories, activeSection]
  );

  const sectionProducts = useMemo(
    () => products.filter((p) => p.section === activeSection),
    [products, activeSection]
  );

  const [form, setForm] = useState<Partial<HeroSlide>>({
    image_url: '',
    link: getDefaultLinkForSection(activeSection),
    active: true,
    starts_at: '',
    ends_at: '',
  });
  const [linkMode, setLinkMode] = useState<'page' | 'category' | 'product' | 'custom'>('page');

  const sectionConfig = settings.hero_config?.[activeSection];
  const [intervalSec, setIntervalSec] = useState<number>(sectionConfig?.interval ?? 5);
  const [greenText, setGreenText] = useState<string>(
    sectionConfig && 'button_text' in sectionConfig
      ? sectionConfig.button_text ?? ''
      : 'للطلبات الخاصة'
  );
  const [greenLink, setGreenLink] = useState<string>(sectionConfig?.button_link || '/custom-order');

  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<HeroSlide | null>(null);

  // Sync per-section settings and reset slide form when switching section tabs
  useEffect(() => {
    const cfg = settings.hero_config?.[activeSection];
    setIntervalSec(
      cfg?.interval ?? (activeSection === 'mugs' ? settings.hero_interval_seconds || 5 : 5)
    );
    setGreenText(
      cfg && 'button_text' in cfg
        ? cfg.button_text ?? ''
        : activeSection === 'mugs'
          ? settings.green_button?.text ?? 'للطلبات الخاصة'
          : 'للطلبات الخاصة'
    );
    setGreenLink(
      cfg?.button_link ||
        (activeSection === 'mugs' ? settings.green_button?.link || '/custom-order' : '/custom-order')
    );
    setForm({
      image_url: '',
      link: getDefaultLinkForSection(activeSection),
      active: true,
      starts_at: '',
      ends_at: '',
    });
    setLinkMode('page');
  }, [activeSection, settings.hero_config, settings.hero_interval_seconds, settings.green_button]);

  const handleSelectTab = (sec: SectionKey) => {
    setTabSection(sec);
    setSearchParams({ section: sec }, { replace: true });
  };

  const resetForm = () => {
    setForm({
      image_url: '',
      link: getDefaultLinkForSection(activeSection),
      active: true,
      starts_at: '',
      ends_at: '',
    });
    setLinkMode('page');
  };

  const handleSaveSlide = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.image_url?.trim()) {
      showToast('error', 'يرجى رفع أو اختيار صورة للهيرو');
      return;
    }
    const ok = await confirmChange({
      title: form.id ? 'تأكيد تعديل الشريحة' : 'تأكيد إضافة شريحة',
      message: form.id
        ? 'هل تريد حفظ التعديلات على هذه الشريحة؟'
        : 'هل تريد إضافة هذه الشريحة إلى سلايدر الهيرو؟',
    });
    if (!ok) return;
    setSaving(true);
    try {
      await upsertHeroSlide({
        ...form,
        section: activeSection,
        starts_at: form.starts_at || null,
        ends_at: form.ends_at || null,
        sort_order: form.sort_order ?? sectionSlides.length + 1,
      });
      invalidateSectionCache(activeSection);
      resetForm();
      await onRefresh();
      showToast('success', 'تم حفظ شريحة السلايدر');
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'تعذر حفظ الشريحة');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveHeroSettings = async () => {
    const ok = await confirmChange({
      title: 'تأكيد حفظ إعدادات الهيرو',
      message: 'هل تريد تطبيق الإعدادات الجديدة على الهيرو لهذا القسم؟',
    });
    if (!ok) return;
    setSaving(true);
    try {
      const cleanInterval = Math.max(2, Number(intervalSec) || 5);
      const cleanLink = greenLink.trim() || '/custom-order';
      const nextHeroConfig = {
        ...settings.hero_config,
        [activeSection]: {
          interval: cleanInterval,
          button_text: greenText,
          button_link: cleanLink,
        },
      };

      const tasks: Array<Promise<unknown>> = [saveSettingKey('hero_config', nextHeroConfig)];
      if (activeSection === 'mugs') {
        tasks.push(
          saveSettingKey('hero_interval_seconds', cleanInterval),
          saveSettingKey('green_button', { text: greenText, link: cleanLink })
        );
      }

      await Promise.all(tasks);
      invalidateSectionCache(activeSection);
      await onRefresh();
      showToast('success', 'تم حفظ إعدادات الهيرو لهذا القسم');
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'تعذر الحفظ');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleSlideActive = async (slide: HeroSlide) => {
    const ok = await confirmChange({
      title: slide.active ? 'تأكيد إخفاء الشريحة' : 'تأكيد تفعيل الشريحة',
      message: slide.active
        ? 'هل تريد إخفاء هذه الشريحة من المتجر؟'
        : 'هل تريد إظهار هذه الشريحة في المتجر؟',
    });
    if (!ok) return;
    try {
      await upsertHeroSlide({
        id: slide.id,
        section: activeSection,
        active: !slide.active,
      });
      invalidateSectionCache(activeSection);
      await onRefresh();
      showToast('success', slide.active ? 'تم إخفاء الشريحة' : 'تم تفعيل الشريحة');
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'تعذر تحديث الحالة');
    }
  };

  const handleReorder = async (next: HeroSlide[]) => {
    const ok = await confirmChange({
      title: 'تأكيد تغيير الترتيب',
      message: 'هل تريد حفظ الترتيب الجديد لشرائح الهيرو؟',
    });
    if (!ok) return;
    try {
      await Promise.all(
        next.map((s, idx) =>
          upsertHeroSlide({ id: s.id, section: activeSection, sort_order: idx + 1 })
        )
      );
      invalidateSectionCache(activeSection);
      await onRefresh();
      showToast('success', 'تم تحديث ترتيب الشرائح');
    } catch {
      showToast('error', 'تعذر حفظ الترتيب');
    }
  };

  const detectLinkMode = (link: string | undefined): 'page' | 'category' | 'product' | 'custom' => {
    const val = link || '/';
    if (SITE_PAGES.some((p) => p.value === val)) return 'page';
    if (val.startsWith('/category/')) return 'category';
    if (val.startsWith('/product/')) return 'product';
    return 'custom';
  };

  const activeSectionLabel =
    SECTION_TABS.find((t) => t.key === activeSection)?.label || 'أكواب';

  return (
    <div dir="rtl" className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-arabic text-xl font-bold text-[#1B5870]">
            {fixedSection === 'puzzle'
              ? `هيرو الإطارات السداسية (${sectionSlides.length})`
              : `سلايدر الهيرو — ${activeSectionLabel} (${sectionSlides.length})`}
          </h2>
          {fixedSection === 'puzzle' && (
            <p className="font-arabic text-xs text-slate-500 mt-1">
              الصور والإعدادات هنا خاصة بصفحة الإطارات السداسية فقط (<span dir="ltr">/puzzle</span>) ولا تظهر في الأقسام الأخرى.
            </p>
          )}
        </div>
      </div>

      {/* Section Tabs (shown on /admin/hero; hidden when locked to puzzle on /admin/puzzle-hero) */}
      {!fixedSection && (
        <div className="flex flex-wrap items-center gap-2 rounded-2xl bg-white border border-slate-200 p-2">
          {SECTION_TABS.map((tab) => {
            const isActive = activeSection === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => handleSelectTab(tab.key)}
                className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 font-arabic text-xs font-bold transition cursor-pointer ${
                  isActive
                    ? 'bg-[#00AEEF] text-white shadow-xs'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`rounded-full px-2 py-0.5 font-latin text-[10px] ${
                    isActive ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {slideCountsBySection[tab.key]}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Per-section slider interval & green button */}
      <div className="rounded-2xl bg-white border border-slate-200 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-arabic text-sm font-bold text-[#1B5870]">
            إعدادات التوقيت والزر الأخضر ({activeSectionLabel})
          </h3>
          <button
            type="button"
            disabled={saving}
            onClick={handleSaveHeroSettings}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#00AEEF] px-4 py-1.5 font-arabic text-xs text-white cursor-pointer disabled:opacity-60"
          >
            <Save className="h-3.5 w-3.5" />
            <span>حفظ الإعدادات</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block font-arabic text-xs text-slate-600 mb-1">
              مدة العرض لكل شريحة (ثانية)
            </label>
            <NumberInput
              min={2}
              max={30}
              allowDecimal
              emptyFallback={5}
              value={intervalSec}
              onValueChange={(v) => setIntervalSec(v ?? 5)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 font-latin text-sm"
            />
          </div>
          <div>
            <label className="block font-arabic text-xs text-slate-600 mb-1">
              نص الزر الأخضر (اتركه فارغاً لإخفاء الزر)
            </label>
            <input
              type="text"
              value={greenText}
              onChange={(e) => setGreenText(e.target.value)}
              placeholder="للطلبات الخاصة"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 font-arabic text-sm"
            />
          </div>
          <div>
            <label className="block font-arabic text-xs text-slate-600 mb-1">رابط الزر الأخضر</label>
            <input
              type="text"
              dir="ltr"
              value={greenLink}
              onChange={(e) => setGreenLink(e.target.value)}
              placeholder="/custom-order"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 font-latin text-sm"
            />
          </div>
        </div>
      </div>

      {/* Add / Edit Slide */}
      <form
        onSubmit={handleSaveSlide}
        className="rounded-2xl bg-white border border-slate-200 p-4 space-y-3"
      >
        <div className="flex items-center justify-between">
          <h3 className="font-arabic text-sm font-bold text-[#1B5870]">
            {form.id ? `تعديل شريحة (${activeSectionLabel})` : `إضافة شريحة جديدة (${activeSectionLabel})`}
          </h3>
          {form.id && (
            <button
              type="button"
              onClick={resetForm}
              className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 font-arabic text-xs text-slate-600 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
              <span>إلغاء التعديل</span>
            </button>
          )}
        </div>

        <ImageUploader
          folder="hero"
          label={`صورة بنر الهيرو (${activeSectionLabel})`}
          ratioHint="الموصى به: نسبة 2:1 (مثل 1600 × 800 أو 1920 × 960 بكسل)"
          value={form.image_url || ''}
          onChange={(image_url) => setForm({ ...form, image_url })}
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block font-arabic text-xs text-slate-600 mb-1">
              نوع الرابط عند النقر
            </label>
            <select
              value={linkMode}
              onChange={(e) =>
                setLinkMode(e.target.value as 'page' | 'category' | 'product' | 'custom')
              }
              className="w-full rounded-xl border border-slate-200 px-3 py-2 font-arabic text-xs"
            >
              <option value="page">صفحة بالموقع</option>
              <option value="category">صنف منتجات ({activeSectionLabel})</option>
              <option value="product">منتج محدد ({activeSectionLabel})</option>
              <option value="custom">رابط مخصص</option>
            </select>
          </div>
          <div>
            <label className="block font-arabic text-xs text-slate-600 mb-1">الوجهة</label>
            {linkMode === 'page' && (
              <select
                value={form.link || getDefaultLinkForSection(activeSection)}
                onChange={(e) => setForm({ ...form, link: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 font-arabic text-xs"
              >
                {SITE_PAGES.map((p) => (
                  <option key={p.value} value={p.value}>
                    {p.label}
                  </option>
                ))}
              </select>
            )}
            {linkMode === 'category' && (
              <select
                value={form.link || ''}
                onChange={(e) => setForm({ ...form, link: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 font-arabic text-xs"
              >
                <option value="">اختر صنفاً من {activeSectionLabel}...</option>
                {sectionCategories.map((c) => (
                  <option key={c.id} value={`/category/${c.slug}`}>
                    {c.name} ({c.name_ar})
                  </option>
                ))}
              </select>
            )}
            {linkMode === 'product' && (
              <select
                value={form.link || ''}
                onChange={(e) => setForm({ ...form, link: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 font-latin text-xs"
              >
                <option value="">اختر منتجاً من {activeSectionLabel}...</option>
                {sectionProducts.map((p) => (
                  <option key={p.id} value={`/product/${p.id}`}>
                    {p.name}
                  </option>
                ))}
              </select>
            )}
            {linkMode === 'custom' && (
              <input
                type="text"
                dir="ltr"
                value={form.link || ''}
                onChange={(e) => setForm({ ...form, link: e.target.value })}
                placeholder={`${getDefaultLinkForSection(activeSection)} أو https://...`}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 font-latin text-xs"
              />
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block font-arabic text-xs text-slate-600 mb-1">
              تاريخ البدء (اختياري)
            </label>
            <input
              type="date"
              dir="ltr"
              value={form.starts_at ? form.starts_at.slice(0, 10) : ''}
              onChange={(e) => setForm({ ...form, starts_at: e.target.value || null })}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 font-latin text-xs"
            />
          </div>
          <div>
            <label className="block font-arabic text-xs text-slate-600 mb-1">
              تاريخ الانتهاء (اختياري)
            </label>
            <input
              type="date"
              dir="ltr"
              value={form.ends_at ? form.ends_at.slice(0, 10) : ''}
              onChange={(e) => setForm({ ...form, ends_at: e.target.value || null })}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 font-latin text-xs"
            />
          </div>
        </div>

        <div className="flex items-center justify-between pt-1">
          <label className="flex items-center gap-2 font-arabic text-xs text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(form.active)}
              onChange={(e) => setForm({ ...form, active: e.target.checked })}
              className="h-4 w-4 accent-[#00AEEF]"
            />
            مفعل
          </label>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1 rounded-xl bg-[#00AEEF] px-4 py-2 font-arabic text-xs text-white cursor-pointer disabled:opacity-60"
          >
            <Plus className="h-4 w-4" />
            <span>{form.id ? 'تحديث الشريحة' : 'إضافة شريحة'}</span>
          </button>
        </div>
      </form>

      {sectionSlides.length === 0 ? (
        <div className="rounded-2xl bg-white border border-dashed border-slate-200 p-8 text-center font-arabic text-xs text-slate-400">
          لا توجد شرائح هيرو لقسم {activeSectionLabel} بعد. أضف أول صورة من النموذج أعلاه.
        </div>
      ) : (
        <SortableList
          items={sectionSlides}
          onReorder={handleReorder}
          renderItem={(s) => (
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-3 min-w-0">
                <div className="h-12 w-24 rounded-lg bg-slate-100 overflow-hidden shrink-0">
                  {s.image_url && (
                    <img src={s.image_url} alt="" className="h-full w-full object-cover" />
                  )}
                </div>
                <div className="min-w-0">
                  <p dir="ltr" className="font-latin text-xs text-[#00AEEF] truncate text-right">
                    {s.link || '/'}
                  </p>
                  <p className="font-arabic text-[11px] text-slate-400">
                    {s.active ? 'مفعّل' : 'مخفي'}
                    {s.starts_at ? ` • من ${s.starts_at.slice(0, 10)}` : ''}
                    {s.ends_at ? ` إلى ${s.ends_at.slice(0, 10)}` : ''}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => void handleToggleSlideActive(s)}
                  title={s.active ? 'إخفاء' : 'تفعيل'}
                  className={`p-1.5 rounded-lg cursor-pointer ${
                    s.active ? 'bg-[#EBF7FD] text-[#00AEEF]' : 'bg-slate-100 text-slate-400'
                  }`}
                >
                  {s.active ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setLinkMode(detectLinkMode(s.link));
                    setForm(s);
                  }}
                  title="تعديل"
                  className="p-1.5 rounded-lg bg-slate-100 text-slate-700 cursor-pointer"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(s)}
                  title="حذف"
                  className="p-1.5 rounded-lg bg-red-50 text-red-600 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}
        />
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        message="هل تريد حذف هذه الشريحة من الهيرو؟"
        confirmLabel="حذف"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (!deleteTarget) return;
          await deleteHeroSlide(deleteTarget.id);
          invalidateSectionCache(activeSection);
          setDeleteTarget(null);
          await onRefresh();
          showToast('success', 'تم حذف الشريحة');
        }}
      />
    </div>
  );
}
