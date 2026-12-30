import React, { useEffect, useMemo, useState } from 'react';
import { Percent, Save, Truck, XCircle } from 'lucide-react';
import NumberInput from '../components/NumberInput';
import { useAdminToast } from '../components/Toast';
import { useAdminConfirm } from '../components/AdminConfirmDialog';
import {
  applyBulkDiscountRpc,
  clearBulkDiscountRpc,
  saveSettingKey,
  upsertProduct,
} from '../../services/adminService';
import type { Category, Product, ProductSection, StoreSettings } from '../../types/store';

interface DiscountsPageProps {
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

export default function DiscountsPage({
  products,
  categories,
  settings,
  onRefresh,
}: DiscountsPageProps) {
  const { showToast } = useAdminToast();
  const { confirmChange } = useAdminConfirm();
  const [activeSection, setActiveSection] = useState<ProductSection>('mugs');
  const [targetMode, setTargetMode] = useState<'section' | 'category' | 'selected'>('section');
  const [categoryId, setCategoryId] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [percent, setPercent] = useState(15);
  const [busy, setBusy] = useState(false);

  const [freeAmount, setFreeAmount] = useState(settings.free_delivery_threshold?.amount || 0);
  const currency = settings.currency_label || 'DA';

  const sectionProducts = useMemo(
    () => products.filter((p) => p.section === activeSection),
    [products, activeSection]
  );

  const sectionCategories = useMemo(
    () =>
      categories
        .filter((c) => (c.section || 'mugs') === activeSection)
        .slice()
        .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0)),
    [categories, activeSection]
  );

  useEffect(() => {
    if (!sectionCategories.some((c) => c.id === categoryId)) {
      setCategoryId(sectionCategories[0]?.id || '');
    }
  }, [sectionCategories, categoryId]);

  const handleSelectSection = (sec: ProductSection) => {
    setActiveSection(sec);
    setSelectedIds([]);
  };

  const targetProducts = useMemo(() => {
    if (targetMode === 'section') return sectionProducts;
    if (targetMode === 'category') {
      return categoryId ? sectionProducts.filter((p) => p.category_id === categoryId) : [];
    }
    return sectionProducts.filter((p) => selectedIds.includes(p.id));
  }, [sectionProducts, targetMode, categoryId, selectedIds]);

  const discountedProducts = useMemo(
    () => sectionProducts.filter((p) => p.old_price && p.old_price > p.price),
    [sectionProducts]
  );

  const handleApplyBulk = async () => {
    if (percent <= 0 || percent >= 95) {
      showToast('error', 'يرجى إدخال نسبة بين 1% و 94%');
      return;
    }
    const ok = await confirmChange({
      title: 'تأكيد تطبيق التخفيض',
      message: `هل تريد تطبيق تخفيض ${percent}% على المنتجات المحددة؟`,
    });
    if (!ok) return;
    setBusy(true);
    try {
      const count = await applyBulkDiscountRpc({
        percent,
        section: targetMode === 'section' ? activeSection : null,
        categoryId: targetMode === 'category' ? categoryId || null : null,
        ids: targetMode === 'selected' ? selectedIds : null,
      });
      await onRefresh();
      showToast('success', `تم تطبيق تخفيض ${percent}% على ${count} منتج`);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'تعذر تطبيق التخفيض');
    } finally {
      setBusy(false);
    }
  };

  const handleClearBulk = async () => {
    const ok = await confirmChange({
      title: 'تأكيد إزالة التخفيضات',
      message: 'هل تريد إزالة التخفيض عن المنتجات المحددة؟',
      danger: true,
    });
    if (!ok) return;
    setBusy(true);
    try {
      const count = await clearBulkDiscountRpc({
        section: targetMode === 'section' ? activeSection : null,
        categoryId: targetMode === 'category' ? categoryId || null : null,
        ids: targetMode === 'selected' ? selectedIds : null,
      });
      await onRefresh();
      showToast('success', `تم إزالة التخفيض عن ${count} منتج`);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'تعذر إزالة التخفيض');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveFreeDelivery = async () => {
    const ok = await confirmChange({
      title: 'تأكيد حد التوصيل المجاني',
      message: `هل تريد حفظ حد التوصيل المجاني (${Math.max(0, Number(freeAmount) || 0)} ${currency})؟`,
    });
    if (!ok) return;
    setBusy(true);
    try {
      await saveSettingKey('free_delivery_threshold', {
        amount: Math.max(0, Number(freeAmount) || 0),
      });
      await onRefresh();
      showToast('success', 'تم حفظ حد التوصيل المجاني');
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'تعذر الحفظ');
    } finally {
      setBusy(false);
    }
  };

  const activeSectionLabel =
    SECTION_TABS.find((t) => t.key === activeSection)?.label || 'أكواب';

  return (
    <div dir="rtl" className="space-y-6">
      <h2 className="font-arabic text-xl font-bold text-[#1B5870] flex items-center gap-2">
        <Percent className="h-5 w-5 text-[#E03A3E]" />
        <span>التخفيضات والعروض — {activeSectionLabel}</span>
      </h2>

      {/* Section Tabs */}
      <div className="flex flex-wrap items-center gap-2 rounded-2xl bg-white border border-slate-200 p-2">
        {SECTION_TABS.map((tab) => {
          const isActive = activeSection === tab.key;
          const discCount = products.filter(
            (p) => p.section === tab.key && p.old_price && p.old_price > p.price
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
                {discCount}
              </span>
            </button>
          );
        })}
      </div>

      {/* 1. Section-scoped Bulk Discount */}
      <div className="rounded-2xl bg-white border border-slate-200 p-4 space-y-4">
        <h3 className="font-arabic text-base font-bold text-[#1B5870]">
          تخفيض جماعي لقسم {activeSectionLabel}
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <select
            value={targetMode}
            onChange={(e) => setTargetMode(e.target.value as 'section' | 'category' | 'selected')}
            className="rounded-xl border border-slate-200 px-3 py-2 font-arabic text-sm"
          >
            <option value="section">كل منتجات {activeSectionLabel}</option>
            <option value="category">صنف محدد ({activeSectionLabel})</option>
            <option value="selected">منتجات محددة يدوياً</option>
          </select>

          {targetMode === 'category' && (
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="rounded-xl border border-slate-200 px-3 py-2 font-arabic text-sm"
            >
              {sectionCategories.length === 0 ? (
                <option value="">لا توجد أصناف في هذا القسم</option>
              ) : (
                sectionCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.name_ar})
                  </option>
                ))
              )}
            </select>
          )}

          <div className="flex items-center gap-2">
            <NumberInput
              min={1}
              max={94}
              emptyFallback={15}
              value={percent}
              onValueChange={(v) => setPercent(v ?? 0)}
              className="w-24 rounded-xl border border-slate-200 px-3 py-2 font-latin text-sm"
            />
            <span className="font-latin text-sm text-slate-600">%</span>
          </div>
        </div>

        {targetMode === 'selected' && (
          <div className="max-h-36 overflow-y-auto rounded-xl border border-slate-200 p-2.5 grid grid-cols-1 sm:grid-cols-3 gap-1.5">
            {sectionProducts.map((p) => (
              <label key={p.id} className="flex items-center gap-2 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={selectedIds.includes(p.id)}
                  onChange={(e) =>
                    setSelectedIds((prev) =>
                      e.target.checked ? [...prev, p.id] : prev.filter((x) => x !== p.id)
                    )
                  }
                />
                <span dir="ltr" className="font-latin truncate">
                  {p.name}
                </span>
              </label>
            ))}
          </div>
        )}

        {/* Preview */}
        {targetProducts.length > 0 && (
          <div className="max-h-44 overflow-y-auto rounded-xl border border-slate-100 bg-slate-50 p-2.5">
            <p className="font-arabic text-[11px] text-slate-500 mb-1.5">
              معاينة الأسعار ({targetProducts.length} منتج في {activeSectionLabel}):
            </p>
            <div className="space-y-1">
              {targetProducts.slice(0, 8).map((p) => {
                const base = p.old_price && p.old_price > p.price ? p.old_price : p.price;
                const previewPrice = Math.max(1, Math.round(base * (1 - percent / 100)));
                return (
                  <div key={p.id} className="flex items-center justify-between text-xs">
                    <span dir="ltr" className="font-latin text-slate-700 truncate">
                      {p.name}
                    </span>
                    <span dir="ltr" className="font-latin tabular-nums">
                      <span className="text-slate-400 line-through ml-2">{base}</span>
                      <span className="text-[#E03A3E] font-bold">
                        {previewPrice} {currency}
                      </span>
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={busy || targetProducts.length === 0}
            onClick={handleApplyBulk}
            className="rounded-xl bg-[#E03A3E] px-4 py-2 font-arabic text-xs text-white cursor-pointer disabled:opacity-50"
          >
            تطبيق التخفيض ({targetProducts.length})
          </button>
          <button
            type="button"
            disabled={busy || targetProducts.length === 0}
            onClick={handleClearBulk}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2 font-arabic text-xs text-slate-700 cursor-pointer disabled:opacity-50"
          >
            إزالة التخفيض عن المستهدف
          </button>
        </div>
      </div>

      {/* 2. Currently discounted in activeSection */}
      <div className="rounded-2xl bg-white border border-slate-200 p-4 space-y-3">
        <h3 className="font-arabic text-base font-bold text-[#1B5870]">
          المنتجات المخفضة حالياً في {activeSectionLabel} ({discountedProducts.length})
        </h3>
        {discountedProducts.length === 0 ? (
          <p className="font-arabic text-xs text-slate-400 py-4 text-center">
            لا توجد منتجات مخفضة حالياً في هذا القسم
          </p>
        ) : (
          <div className="space-y-2">
            {discountedProducts.map((p) => (
              <div
                key={p.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-100 p-2.5"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="h-10 w-10 rounded-lg bg-slate-200 overflow-hidden shrink-0">
                    {p.images?.[0] && (
                      <img src={p.images[0]} alt="" className="h-full w-full object-cover" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p dir="ltr" className="font-latin text-xs text-[#00A3E0] truncate text-right">
                      {p.name}
                    </p>
                    <p dir="ltr" className="font-latin text-xs text-slate-700 text-right tabular-nums">
                      {p.price} {currency}{' '}
                      <span className="text-slate-400 line-through">{p.old_price}</span>
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <NumberInput
                    min={1}
                    emptyFallback={p.price}
                    value={p.price}
                    onCommit={async (v) => {
                      if (v > 0 && v !== p.price) {
                        await upsertProduct({ id: p.id, price: v });
                        await onRefresh();
                        showToast('success', 'تم تحديث السعر');
                      }
                    }}
                    className="w-20 rounded-lg border border-slate-200 px-2 py-1 font-latin text-xs"
                  />
                  <button
                    type="button"
                    onClick={async () => {
                      await clearBulkDiscountRpc({ ids: [p.id] });
                      await onRefresh();
                      showToast('success', 'تم إلغاء التخفيض');
                    }}
                    className="inline-flex items-center gap-1 rounded-lg bg-red-50 px-2.5 py-1 font-arabic text-xs text-red-600 cursor-pointer"
                  >
                    <XCircle className="h-3.5 w-3.5" />
                    <span>إلغاء</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 3. Free Delivery Threshold */}
      <div className="rounded-2xl bg-white border border-slate-200 p-4 space-y-3">
        <div className="flex items-center gap-2">
          <Truck className="h-5 w-5 text-[#2DBE3C]" />
          <h3 className="font-arabic text-base font-bold text-[#1B5870]">التوصيل المجاني التلقائي</h3>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <label className="font-arabic text-xs text-slate-600">
            توصيل مجاني عند تجاوز الطلب مبلغ (0 = معطل):
          </label>
          <NumberInput
            min={0}
            value={freeAmount}
            onValueChange={(v) => setFreeAmount(v ?? 0)}
            className="w-32 rounded-xl border border-slate-200 px-3 py-2 font-latin text-sm"
          />
          <button
            type="button"
            disabled={busy}
            onClick={handleSaveFreeDelivery}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#2DBE3C] px-4 py-2 font-arabic text-xs text-white cursor-pointer"
          >
            <Save className="h-3.5 w-3.5" />
            <span>حفظ</span>
          </button>
        </div>
      </div>
    </div>
  );
}
