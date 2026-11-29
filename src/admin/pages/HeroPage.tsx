import React, { useState } from 'react';
import { Edit3, Plus, Save, Trash2 } from 'lucide-react';
import ConfirmDialog from '../components/ConfirmDialog';
import ImageUploader from '../components/ImageUploader';
import NumberInput from '../components/NumberInput';
import SortableList from '../components/SortableList';
import { useAdminToast } from '../components/Toast';
import {
  deleteHeroSlide,
  saveSettingKey,
  upsertHeroSlide,
} from '../../services/adminService';
import type { Category, HeroSlide, Product, StoreSettings } from '../../types/store';

interface HeroPageProps {
  slides: HeroSlide[];
  products: Product[];
  categories: Category[];
  settings: StoreSettings;
  onRefresh: () => Promise<void>;
}

const SITE_PAGES = [
  { label: 'الأقسام الرئيسية (/)', value: '/' },
  { label: 'قسم الأكواب (/mugs)', value: '/mugs' },
  { label: 'بوسترات (/section/poster)', value: '/section/poster' },
  { label: 'إطارات سداسية (/section/puzzle)', value: '/section/puzzle' },
  { label: 'طلب مخصص (/custom-order)', value: '/custom-order' },
  { label: 'من نحن (/about)', value: '/about' },
  { label: 'اتصل بنا (/contact)', value: '/contact' },
];

export default function HeroPage({
  slides,
  products,
  categories,
  settings,
  onRefresh,
}: HeroPageProps) {
  const { showToast } = useAdminToast();
  const [form, setForm] = useState<Partial<HeroSlide>>({
    image_url: '',
    link: '/mugs',
    active: true,
    starts_at: '',
    ends_at: '',
  });
  const [linkMode, setLinkMode] = useState<'page' | 'category' | 'product' | 'custom'>('page');
  const [intervalSec, setIntervalSec] = useState(settings.hero_interval_seconds || 4.5);
  const [greenText, setGreenText] = useState(settings.green_button?.text || 'للطلبات الخاصة');
  const [greenLink, setGreenLink] = useState(settings.green_button?.link || '/custom-order');
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<HeroSlide | null>(null);

  const handleSaveSlide = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await upsertHeroSlide({
        ...form,
        starts_at: form.starts_at || null,
        ends_at: form.ends_at || null,
        sort_order: form.sort_order ?? slides.length + 1,
      });
      setForm({ image_url: '', link: '/mugs', active: true, starts_at: '', ends_at: '' });
      await onRefresh();
      showToast('success', 'تم حفظ شريحة السلايدر');
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'تعذر حفظ الشريحة');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveHeroSettings = async () => {
    setSaving(true);
    try {
      await Promise.all([
        saveSettingKey('hero_interval_seconds', Math.max(2, Number(intervalSec) || 4.5)),
        saveSettingKey('green_button', { text: greenText, link: greenLink }),
      ]);
      await onRefresh();
      showToast('success', 'تم حفظ إعدادات السلايدر والزر الأخضر');
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'تعذر الحفظ');
    } finally {
      setSaving(false);
    }
  };

  const handleReorder = async (next: HeroSlide[]) => {
    try {
      await Promise.all(next.map((s, idx) => upsertHeroSlide({ id: s.id, sort_order: idx + 1 })));
      await onRefresh();
      showToast('success', 'تم تحديث ترتيب الشرائح');
    } catch {
      showToast('error', 'تعذر حفظ الترتيب');
    }
  };

  return (
    <div dir="rtl" className="space-y-6">
      <h2 className="font-arabic text-xl font-bold text-[#1B5870]">
        سلايدر الهيرو الرئيسي ({slides.length})
      </h2>

      {/* Global slider interval & green button */}
      <div className="rounded-2xl bg-white border border-slate-200 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-arabic text-sm font-bold text-[#1B5870]">
            توقيت التبديل والزر الأخضر على الهيرو
          </h3>
          <button
            type="button"
            disabled={saving}
            onClick={handleSaveHeroSettings}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#00AEEF] px-4 py-1.5 font-arabic text-xs text-white cursor-pointer"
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
              emptyFallback={4.5}
              value={intervalSec}
              onValueChange={(v) => setIntervalSec(v ?? 4.5)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 font-latin text-sm"
            />
          </div>
          <div>
            <label className="block font-arabic text-xs text-slate-600 mb-1">نص الزر الأخضر</label>
            <input
              type="text"
              value={greenText}
              onChange={(e) => setGreenText(e.target.value)}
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
              className="w-full rounded-xl border border-slate-200 px-3 py-2 font-latin text-sm"
            />
          </div>
        </div>
      </div>

      {/* Add / Edit Slide */}
      <form onSubmit={handleSaveSlide} className="rounded-2xl bg-white border border-slate-200 p-4 space-y-3">
        <ImageUploader
          folder="hero"
          label="صورة البنر (Hero)"
          ratioHint="الموصى به: 1920 × 700 أو 1600 × 600 بكسل (ضع العناصر في المنتصف)"
          value={form.image_url || ''}
          onChange={(image_url) => setForm({ ...form, image_url })}
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block font-arabic text-xs text-slate-600 mb-1">نوع الرابط عند النقر</label>
            <select
              value={linkMode}
              onChange={(e) => setLinkMode(e.target.value as 'page' | 'category' | 'product' | 'custom')}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 font-arabic text-xs"
            >
              <option value="page">صفحة بالموقع</option>
              <option value="category">صنف منتجات</option>
              <option value="product">منتج محدد</option>
              <option value="custom">رابط مخصص</option>
            </select>
          </div>
          <div>
            <label className="block font-arabic text-xs text-slate-600 mb-1">الوجهة</label>
            {linkMode === 'page' && (
              <select
                value={form.link || '/'}
                onChange={(e) => setForm({ ...form, link: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 font-arabic text-xs"
              >
                {SITE_PAGES.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
              </select>
            )}
            {linkMode === 'category' && (
              <select
                value={form.link || ''}
                onChange={(e) => setForm({ ...form, link: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 font-arabic text-xs"
              >
                <option value="">اختر صنفاً...</option>
                {categories.map((c) => <option key={c.id} value={`/category/${c.slug}`}>{c.name} ({c.name_ar})</option>)}
              </select>
            )}
            {linkMode === 'product' && (
              <select
                value={form.link || ''}
                onChange={(e) => setForm({ ...form, link: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 font-latin text-xs"
              >
                <option value="">اختر منتجاً...</option>
                {products.map((p) => <option key={p.id} value={`/product/${p.id}`}>{p.name}</option>)}
              </select>
            )}
            {linkMode === 'custom' && (
              <input
                type="text"
                dir="ltr"
                value={form.link || ''}
                onChange={(e) => setForm({ ...form, link: e.target.value })}
                placeholder="/category/anime أو https://..."
                className="w-full rounded-xl border border-slate-200 px-3 py-2 font-latin text-xs"
              />
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block font-arabic text-xs text-slate-600 mb-1">تاريخ البدء (اختياري)</label>
            <input
              type="date"
              dir="ltr"
              value={form.starts_at ? form.starts_at.slice(0, 10) : ''}
              onChange={(e) => setForm({ ...form, starts_at: e.target.value || null })}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 font-latin text-xs"
            />
          </div>
          <div>
            <label className="block font-arabic text-xs text-slate-600 mb-1">تاريخ الانتهاء (اختياري)</label>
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
            <input type="checkbox" checked={Boolean(form.active)} onChange={(e) => setForm({ ...form, active: e.target.checked })} className="h-4 w-4 accent-[#00AEEF]" />
            مفعل
          </label>
          <button type="submit" disabled={saving} className="inline-flex items-center gap-1 rounded-xl bg-[#00AEEF] px-4 py-2 font-arabic text-xs text-white cursor-pointer">
            <Plus className="h-4 w-4" />
            <span>{form.id ? 'تحديث الشريحة' : 'إضافة شريحة'}</span>
          </button>
        </div>
      </form>

      <SortableList
        items={slides}
        onReorder={handleReorder}
        renderItem={(s) => (
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-3 min-w-0">
              <div className="h-12 w-24 rounded-lg bg-slate-100 overflow-hidden shrink-0">
                {s.image_url && <img src={s.image_url} alt="" className="h-full w-full object-cover" />}
              </div>
              <div className="min-w-0">
                <p dir="ltr" className="font-latin text-xs text-[#00AEEF] truncate text-right">{s.link || '/'}</p>
                <p className="font-arabic text-[11px] text-slate-400">
                  {s.active ? 'مفعّل' : 'مخفي'}
                  {s.starts_at ? ` • من ${s.starts_at.slice(0, 10)}` : ''}
                  {s.ends_at ? ` إلى ${s.ends_at.slice(0, 10)}` : ''}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button type="button" onClick={() => { setLinkMode('custom'); setForm(s); }} className="p-1.5 rounded-lg bg-slate-100 text-slate-700 cursor-pointer">
                <Edit3 className="h-3.5 w-3.5" />
              </button>
              <button type="button" onClick={() => setDeleteTarget(s)} className="p-1.5 rounded-lg bg-red-50 text-red-600 cursor-pointer">
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        message="هل تريد حذف هذه الشريحة من الهيرو؟"
        confirmLabel="حذف"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (!deleteTarget) return;
          await deleteHeroSlide(deleteTarget.id);
          setDeleteTarget(null);
          await onRefresh();
          showToast('success', 'تم حذف الشريحة');
        }}
      />
    </div>
  );
}
