import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Eye, Flame, Loader2, Pin, PinOff, RefreshCw, Save, ShoppingCart } from 'lucide-react';
import NumberInput from '../components/NumberInput';
import SortableList from '../components/SortableList';
import { useAdminToast } from '../components/Toast';
import { useAdminConfirm } from '../components/AdminConfirmDialog';
import {
  fetchAdminProductStats,
  getTrendingProducts,
  type ProductStatRow,
} from '../../services/products';
import { saveSettingKey, upsertProduct } from '../../services/adminService';
import type { Category, Product, ProductSection, StoreSettings, TrendingConfig } from '../../types/store';

interface TrendingPageProps {
  products: Product[];
  categories: Category[];
  settings: StoreSettings;
  onRefresh: () => Promise<void>;
}

const SECTION_TABS: Array<{ key: ProductSection; label: string }> = [
  { key: 'mugs', label: 'أكواب' },
  { key: 'poster', label: 'إطار' },
  { key: 'puzzle', label: 'إطارات سداسية' },
];

export default function TrendingPage({
  products,
  categories,
  settings,
  onRefresh,
}: TrendingPageProps) {
  const { showToast } = useAdminToast();
  const { confirmChange } = useAdminConfirm();
  const [activeSection, setActiveSection] = useState<ProductSection>('mugs');
  const [config, setConfig] = useState<TrendingConfig>(
    settings.trending_config || { mode: 'mixed', days: 30, limit: 15 }
  );
  const [saving, setSaving] = useState(false);
  const [stats, setStats] = useState<ProductStatRow[]>([]);
  const [preview, setPreview] = useState<Product[]>([]);
  const [loading, setLoading] = useState(false);
  const [catF, setCatF] = useState('all');

  const sectionCategories = useMemo(
    () =>
      categories
        .filter((c) => (c.section || 'mugs') === activeSection)
        .slice()
        .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0)),
    [categories, activeSection]
  );

  const loadStats = useCallback(async (days: number, sec: ProductSection, limit: number) => {
    setLoading(true);
    try {
      const [s, secPreview] = await Promise.all([
        fetchAdminProductStats(days).catch(() => []),
        getTrendingProducts({ section: sec, limit: Math.max(10, limit) }).catch(() => []),
      ]);
      setStats(s);
      setPreview(secPreview);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStats(config.days, activeSection, config.limit);
  }, [config.days, config.limit, activeSection, loadStats]);

  const handleSelectSection = (sec: ProductSection) => {
    setActiveSection(sec);
    setCatF('all');
  };

  const handleSaveConfig = async () => {
    const ok = await confirmChange({
      title: 'تأكيد حفظ الإعدادات',
      message: 'هل تريد حفظ إعدادات قسم الأكثر رواجاً؟',
    });
    if (!ok) return;
    setSaving(true);
    try {
      await saveSettingKey('trending_config', config);
      await onRefresh();
      await loadStats(config.days, activeSection, config.limit);
      showToast('success', 'تم حفظ إعدادات الأكثر رواجاً');
    } catch {
      showToast('error', 'تعذر حفظ الإعدادات');
    } finally {
      setSaving(false);
    }
  };

  const pinned = useMemo(
    () =>
      products
        .filter((p) => p.section === activeSection && p.is_trending)
        .sort((a, b) => a.sort_order - b.sort_order),
    [products, activeSection]
  );

  const mergedStats = useMemo(() => {
    const map = new Map(stats.map((r) => [r.product_id, r]));
    return products
      .filter(
        (p) =>
          p.section === activeSection &&
          (catF === 'all' || p.category_id === catF)
      )
      .map((p) => {
        const s = map.get(p.id);
        return {
          product: p,
          views: s?.views ?? 0,
          cart_adds: s?.cart_adds ?? 0,
          total: s?.total_events ?? 0,
        };
      })
      .sort((a, b) => b.views - a.views || b.total - a.total);
  }, [stats, products, activeSection, catF]);

  const togglePin = async (p: Product) => {
    const ok = await confirmChange({
      title: p.is_trending ? 'تأكيد إلغاء التثبيت' : 'تأكيد التثبيت',
      message: p.is_trending
        ? `هل تريد إزالة "${p.name}" من قائمة الأكثر رواجاً؟`
        : `هل تريد تثبيت "${p.name}" في قائمة الأكثر رواجاً؟`,
    });
    if (!ok) return;
    await upsertProduct({ id: p.id, is_trending: !p.is_trending });
    await onRefresh();
    await loadStats(config.days, activeSection, config.limit);
    showToast('success', p.is_trending ? 'تم إلغاء التثبيت' : 'تم التثبيت في TRENDING');
  };

  const activeSectionLabel =
    SECTION_TABS.find((t) => t.key === activeSection)?.label || 'أكواب';

  return (
    <div dir="rtl" className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-arabic text-xl font-bold text-[#1B5870] flex items-center gap-2">
          <Flame className="h-5 w-5 text-[#E03A3E]" />
          <span>الأكثر رواجاً — {activeSectionLabel}</span>
        </h2>
        <button
          type="button"
          disabled={saving}
          onClick={handleSaveConfig}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#00AEEF] px-4 py-2 font-arabic text-xs text-white cursor-pointer"
        >
          <Save className="h-4 w-4" />
          <span>{saving ? 'جاري الحفظ...' : 'حفظ الإعدادات'}</span>
        </button>
      </div>

      {/* Section Tabs */}
      <div className="flex flex-wrap items-center gap-2 rounded-2xl bg-white border border-slate-200 p-2">
        {SECTION_TABS.map((tab) => {
          const isActive = activeSection === tab.key;
          const pinnedCount = products.filter(
            (p) => p.section === tab.key && p.is_trending
          ).length;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => handleSelectSection(tab.key)}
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
                {pinnedCount}
              </span>
            </button>
          );
        })}
      </div>

      {/* Mode / Days / Limit */}
      <div className="rounded-2xl bg-white border border-slate-200 p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label className="block font-arabic text-xs text-slate-600 mb-1">نظام الاختيار</label>
          <select
            value={config.mode}
            onChange={(e) => setConfig({ ...config, mode: e.target.value as TrendingConfig['mode'] })}
            className="w-full rounded-xl border border-slate-200 px-3 py-2 font-arabic text-xs"
          >
            <option value="mixed">مختلط (مثبت + تلقائي)</option>
            <option value="auto">تلقائي حسب المشاهدات والسلة</option>
            <option value="manual">يدوي (المثبت فقط)</option>
          </select>
        </div>
        <div>
          <label className="block font-arabic text-xs text-slate-600 mb-1">الفترة الزمنية</label>
          <select
            value={config.days}
            onChange={(e) =>
              setConfig({ ...config, days: Number(e.target.value) as TrendingConfig['days'] })
            }
            className="w-full rounded-xl border border-slate-200 px-3 py-2 font-arabic text-xs"
          >
            <option value={7}>آخر 7 أيام</option>
            <option value={30}>آخر 30 يوم</option>
            <option value={90}>آخر 90 يوم</option>
            <option value={3650}>الكل</option>
          </select>
        </div>
        <div>
          <label className="block font-arabic text-xs text-slate-600 mb-1">عدد المنتجات</label>
          <NumberInput
            min={1}
            max={60}
            emptyFallback={15}
            value={config.limit}
            onValueChange={(v) => setConfig((prev) => ({ ...prev, limit: v ?? 15 }))}
            className="w-full rounded-xl border border-slate-200 px-3 py-2 font-latin text-xs"
          />
        </div>
      </div>

      {/* Live Preview (scoped to activeSection only) */}
      <div className="rounded-2xl bg-white border border-slate-200 p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-arabic text-sm font-bold text-[#1B5870]">
            معاينة مباشرة لقسم {activeSectionLabel} (أول 10)
          </h3>
          <button
            type="button"
            onClick={() => loadStats(config.days, activeSection, config.limit)}
            className="inline-flex items-center gap-1 rounded-lg bg-[#EBF7FD] px-2.5 py-1 font-arabic text-xs text-[#1B5870] cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>تحديث</span>
          </button>
        </div>
        {loading ? (
          <div className="py-6 flex justify-center text-[#00AEEF]">
            <Loader2 className="h-5 w-5 animate-spin" />
          </div>
        ) : preview.length === 0 ? (
          <p className="font-arabic text-xs text-slate-400 py-4 text-center">
            لا توجد منتجات في الأكثر رواجاً لقسم {activeSectionLabel} حالياً
          </p>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {preview.slice(0, 10).map((p, idx) => (
              <div key={p.id} className="rounded-xl border border-slate-200 p-2 text-center">
                <div className="relative aspect-square rounded-lg bg-slate-200 overflow-hidden mb-1">
                  {p.images?.[0] && (
                    <img src={p.images[0]} alt="" className="h-full w-full object-cover" />
                  )}
                  <span className="absolute top-1 right-1 rounded-full bg-black/70 px-1.5 text-[10px] font-latin text-white">
                    #{idx + 1}
                  </span>
                </div>
                <p dir="ltr" className="font-latin text-[10px] text-[#00A3E0] truncate">
                  {p.name}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Pinned Sortable (only activeSection) */}
      <div className="rounded-2xl bg-white border border-slate-200 p-4 space-y-3">
        <h3 className="font-arabic text-sm font-bold text-[#1B5870]">
          المنتجات المثبتة في {activeSectionLabel} ({pinned.length})
        </h3>
        {pinned.length === 0 ? (
          <p className="font-arabic text-xs text-slate-400 py-3 text-center">
            لا توجد منتجات مثبتة في هذا القسم
          </p>
        ) : (
          <SortableList
            items={pinned}
            onReorder={async (next) => {
              await Promise.all(
                next.map((item, i) => upsertProduct({ id: item.id, sort_order: i + 1 }))
              );
              await onRefresh();
              showToast('success', 'تم تحديث الترتيب');
            }}
            renderItem={(p) => (
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <div className="h-9 w-9 rounded-lg bg-slate-200 overflow-hidden shrink-0">
                    {p.images?.[0] && (
                      <img src={p.images[0]} alt="" className="h-full w-full object-cover" />
                    )}
                  </div>
                  <span dir="ltr" className="font-latin text-xs text-[#00A3E0] truncate">
                    {p.name}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => togglePin(p)}
                  className="inline-flex items-center gap-1 rounded-lg bg-red-50 px-2.5 py-1 font-arabic text-xs text-red-600 cursor-pointer"
                >
                  <PinOff className="h-3 w-3" />
                  <span>إلغاء</span>
                </button>
              </div>
            )}
          />
        )}
      </div>

      {/* Stats table (scoped strictly to activeSection) */}
      <div className="rounded-2xl bg-white border border-slate-200 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-arabic text-sm font-bold text-[#1B5870]">
            إحصائيات التفاعل — {activeSectionLabel}
          </h3>
          <select
            value={catF}
            onChange={(e) => setCatF(e.target.value)}
            className="rounded-xl border border-slate-200 px-3 py-1.5 font-arabic text-xs"
          >
            <option value="all">كل أصناف {activeSectionLabel}</option>
            {sectionCategories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.name_ar})
              </option>
            ))}
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-right text-xs">
            <thead className="bg-slate-50 text-slate-600 font-arabic">
              <tr>
                <th className="p-2.5">المنتج</th>
                <th className="p-2.5">
                  <Eye className="inline h-3.5 w-3.5 text-[#00AEEF] ml-1" />
                  مشاهدات
                </th>
                <th className="p-2.5">
                  <ShoppingCart className="inline h-3.5 w-3.5 text-[#2DBE3C] ml-1" />
                  السلة
                </th>
                <th className="p-2.5">تثبيت</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {mergedStats.map(({ product, views, cart_adds }) => (
                <tr key={product.id}>
                  <td dir="ltr" className="p-2.5 font-latin text-[#00A3E0] text-right">
                    {product.name}
                  </td>
                  <td className="p-2.5 font-latin tabular-nums">{views}</td>
                  <td className="p-2.5 font-latin text-[#2DBE3C] tabular-nums">{cart_adds}</td>
                  <td className="p-2.5">
                    <button
                      type="button"
                      onClick={() => togglePin(product)}
                      className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-arabic cursor-pointer ${
                        product.is_trending
                          ? 'bg-[#E03A3E] text-white'
                          : 'bg-[#EBF7FD] text-[#1B5870]'
                      }`}
                    >
                      <Pin className="h-3 w-3" />
                      <span>{product.is_trending ? 'مثبت' : 'تثبيت'}</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
