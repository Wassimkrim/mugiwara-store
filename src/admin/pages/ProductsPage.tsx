import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Copy, Edit3, Flame, Image as ImageIcon, Plus, Search, Tag, Trash2 } from 'lucide-react';
import ConfirmDialog from '../components/ConfirmDialog';
import NumberInput from '../components/NumberInput';
import { useAdminToast } from '../components/Toast';
import ProductFormModal from './ProductFormModal';
import {
  applyBulkDiscountRpc,
  bulkMoveProductsCategory,
  bulkSetProductsActive,
  bulkSetProductsSizeUnifiedPrice,
  bulkSetProductsUnifiedPrice,
  bulkUpdateProductSize,
  bulkUpdateProductVariantType,
  clearBulkDiscountRpc,
  deleteProducts,
  upsertProduct,
} from '../../services/adminService';
import { productHasImage } from '../../lib/media';
import { productMatchesSizeFilter, productMatchesTypeFilter } from '../../lib/variants';
import HexImage from '../../components/puzzle/HexImage';
import type {
  Category,
  Product,
  ProductSection,
  ProductType,
  StoreSettings,
  SubFilter,
} from '../../types/store';

interface ProductsPageProps {
  products: Product[];
  categories: Category[];
  subFilters: SubFilter[];
  productTypes: ProductType[];
  settings: StoreSettings;
  onRefresh: () => Promise<void>;
}

const SECTION_TABS: Array<{ key: ProductSection; label: string }> = [
  { key: 'mugs', label: 'أكواب' },
  { key: 'poster', label: 'إطار' },
  { key: 'puzzle', label: 'إطارات سداسية' },
];

export default function ProductsPage({
  products,
  categories,
  subFilters,
  productTypes,
  settings,
  onRefresh,
}: ProductsPageProps) {
  const { showToast } = useAdminToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const filterParam = searchParams.get('filter');
  const [activeSection, setActiveSection] = useState<ProductSection>('mugs');
  const [search, setSearch] = useState('');
  const [catF, setCatF] = useState('all');
  const [typeF, setTypeF] = useState('all');
  const [sizeF, setSizeF] = useState('all');
  const [stockF, setStockF] = useState<'all' | 'in' | 'out'>('all');
  const [discF, setDiscF] = useState<'all' | 'yes' | 'no'>('all');
  const [trendF, setTrendF] = useState<'all' | 'yes' | 'no'>('all');
  const [imgF, setImgF] = useState<'all' | 'with' | 'without'>(() =>
    filterParam === 'no-image' ? 'without' : 'all'
  );
  const autoSwitchedNoImageRef = useRef(false);

  useEffect(() => {
    if (filterParam === 'no-image') {
      setImgF('without');
    } else {
      autoSwitchedNoImageRef.current = false;
    }
  }, [filterParam]);

  useEffect(() => {
    if (filterParam !== 'no-image' || autoSwitchedNoImageRef.current || products.length === 0) {
      return;
    }
    const currentHasNoImg = products.some(
      (p) => p.section === activeSection && !productHasImage(p)
    );
    if (!currentHasNoImg) {
      const firstSectionWithMissing = SECTION_TABS.find((tab) =>
        products.some((p) => p.section === tab.key && !productHasImage(p))
      );
      if (firstSectionWithMissing) {
        setActiveSection(firstSectionWithMissing.key);
      }
    }
    autoSwitchedNoImageRef.current = true;
  }, [filterParam, products, activeSection]);

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [moveCategoryId, setMoveCategoryId] = useState('');
  const [bulkTypeId, setBulkTypeId] = useState('');
  const [bulkSizeName, setBulkSizeName] = useState('');
  const [bulkPct, setBulkPct] = useState(15);
  const [unifiedCatId, setUnifiedCatId] = useState('');
  const [unifiedSubFilterId, setUnifiedSubFilterId] = useState('');
  const [unifiedTypeId, setUnifiedTypeId] = useState('');
  const [unifiedSizeName, setUnifiedSizeName] = useState('');
  const [unifiedPrice, setUnifiedPrice] = useState<number>(0);
  const [unifiedSaving, setUnifiedSaving] = useState(false);
  const [confirmUnifiedOpen, setConfirmUnifiedOpen] = useState(false);
  const [editing, setEditing] = useState<Partial<Product> | null>(null);
  const [confirmDeleteIds, setConfirmDeleteIds] = useState<string[] | null>(null);

  const countsBySection = useMemo(() => {
    const counts: Record<ProductSection, number> = { mugs: 0, poster: 0, puzzle: 0 };
    for (const p of products) {
      if (p.section in counts) counts[p.section] += 1;
    }
    return counts;
  }, [products]);

  const sectionCategories = useMemo(
    () =>
      categories
        .filter((c) => (c.section || 'mugs') === activeSection)
        .slice()
        .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0)),
    [categories, activeSection]
  );

  const orderedTypes = useMemo(
    () =>
      productTypes
        .filter((pt) => pt.active && pt.section === activeSection)
        .slice()
        .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0)),
    [productTypes, activeSection]
  );

  const allSectionTypesForFilter = useMemo(
    () =>
      productTypes
        .filter((pt) => pt.section === activeSection)
        .slice()
        .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0)),
    [productTypes, activeSection]
  );

  const allFrameSizes = useMemo(() => {
    const set = new Set<string>();
    for (const s of settings.frame_sizes || []) {
      if (s.trim()) set.add(s.trim());
    }
    for (const p of products) {
      if (p.section !== activeSection) continue;
      if (Array.isArray(p.sizes)) {
        for (const sz of p.sizes) {
          if (sz?.name?.trim()) set.add(sz.name.trim());
        }
      }
      if (Array.isArray(p.variants)) {
        for (const v of p.variants) {
          if (Array.isArray(v?.sizes)) {
            for (const sz of v.sizes) {
              if (sz?.name?.trim()) set.add(sz.name.trim());
            }
          }
        }
      }
    }
    return Array.from(set);
  }, [activeSection, settings.frame_sizes, products]);

  const handleSelectSection = (sec: ProductSection) => {
    setActiveSection(sec);
    setCatF('all');
    setTypeF('all');
    setSizeF('all');
    setSelectedIds([]);
    setMoveCategoryId('');
    setBulkTypeId('');
    setBulkSizeName('');
    setUnifiedCatId('');
    setUnifiedSubFilterId('');
    setUnifiedTypeId('');
    setUnifiedSizeName('');
    setUnifiedPrice(0);
  };

  const noImageCountsBySection = useMemo(() => {
    const counts: Record<ProductSection, number> = { mugs: 0, poster: 0, puzzle: 0 };
    for (const p of products) {
      if (p.section in counts && !productHasImage(p)) counts[p.section] += 1;
    }
    return counts;
  }, [products]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (p.section !== activeSection) return false;
      if (q && !p.name.toLowerCase().includes(q)) return false;
      if (catF !== 'all' && p.category_id !== catF) return false;
      if (typeF !== 'all' && !productMatchesTypeFilter(p, typeF)) {
        return false;
      }
      if (sizeF !== 'all' && !productMatchesSizeFilter(p, sizeF)) {
        return false;
      }
      if (stockF === 'in' && !p.in_stock) return false;
      if (stockF === 'out' && p.in_stock) return false;
      const hasDisc = Boolean(p.old_price && p.old_price > p.price);
      if (discF === 'yes' && !hasDisc) return false;
      if (discF === 'no' && hasDisc) return false;
      if (trendF === 'yes' && !p.is_trending) return false;
      if (trendF === 'no' && p.is_trending) return false;
      const hasImg = productHasImage(p);
      if (imgF === 'without' && hasImg) return false;
      if (imgF === 'with' && !hasImg) return false;
      return true;
    });
  }, [products, activeSection, search, catF, typeF, sizeF, stockF, discF, trendF, imgF]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const quickToggle = async (p: Product, field: 'active' | 'in_stock' | 'is_trending') => {
    try {
      await upsertProduct({ id: p.id, [field]: !p[field] });
      await onRefresh();
    } catch (e) {
      showToast('error', e instanceof Error ? e.message : 'تعذر التحديث');
    }
  };

  const handleDuplicate = async (p: Product) => {
    try {
      const { id: _id, created_at: _c, ...rest } = p;
      await upsertProduct({ ...rest, name: `${p.name} (نسخة)` });
      await onRefresh();
      showToast('success', 'تم نسخ المنتج');
    } catch (e) {
      showToast('error', e instanceof Error ? e.message : 'تعذر النسخ');
    }
  };

  const handleBulkMove = async () => {
    if (!moveCategoryId || selectedIds.length === 0) return;
    const targetCat = sectionCategories.find((c) => c.id === moveCategoryId);
    if (!targetCat) {
      showToast('error', 'الصنف لا ينتمي لهذا القسم');
      return;
    }
    try {
      await bulkMoveProductsCategory(selectedIds, moveCategoryId);
      await onRefresh();
      setSelectedIds([]);
      showToast('success', 'تم نقل المنتجات المحددة');
    } catch (e) {
      showToast('error', e instanceof Error ? e.message : 'تعذر النقل');
    }
  };

  const handleBulkActive = async (active: boolean) => {
    try {
      await bulkSetProductsActive(selectedIds, active);
      await onRefresh();
      setSelectedIds([]);
      showToast('success', active ? 'تم إظهار المحدد' : 'تم إخفاء المحدد');
    } catch (e) {
      showToast('error', e instanceof Error ? e.message : 'تعذر التحديث');
    }
  };

  const unifiedTargetCategory = useMemo(
    () =>
      unifiedCatId && unifiedCatId !== 'all'
        ? sectionCategories.find((c) => c.id === unifiedCatId) || null
        : null,
    [sectionCategories, unifiedCatId]
  );

  const unifiedAvailableSubFilters = useMemo(() => {
    if (!unifiedCatId || unifiedCatId === 'all') return [];
    return subFilters
      .filter((sf) => sf.category_id === unifiedCatId)
      .slice()
      .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
  }, [subFilters, unifiedCatId]);

  const unifiedTargetSubFilter = useMemo(
    () =>
      unifiedSubFilterId
        ? unifiedAvailableSubFilters.find((sf) => sf.id === unifiedSubFilterId) || null
        : null,
    [unifiedAvailableSubFilters, unifiedSubFilterId]
  );

  const unifiedTargetType = useMemo(
    () =>
      unifiedTypeId
        ? allSectionTypesForFilter.find((pt) => pt.id === unifiedTypeId) || null
        : null,
    [allSectionTypesForFilter, unifiedTypeId]
  );

  const unifiedScopeBaseProducts = useMemo(() => {
    if (!unifiedCatId) return [];
    return products.filter((p) => {
      if (p.section !== activeSection) return false;
      if (unifiedCatId !== 'all' && p.category_id !== unifiedCatId) return false;
      if (unifiedSubFilterId && p.sub_filter_id !== unifiedSubFilterId) return false;
      if (unifiedTypeId && !productMatchesTypeFilter(p, unifiedTypeId)) return false;
      return true;
    });
  }, [products, activeSection, unifiedCatId, unifiedSubFilterId, unifiedTypeId]);

  const unifiedAvailableSizes = useMemo(() => {
    if (!unifiedCatId) return [];
    const counts = new Map<string, { label: string; count: number }>();
    const addProductSize = (rawName: string, seen: Set<string>) => {
      const clean = rawName?.trim();
      if (!clean) return;
      const key = clean.toLowerCase();
      if (seen.has(key)) return;
      seen.add(key);
      const existing = counts.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        counts.set(key, { label: clean, count: 1 });
      }
    };
    for (const p of unifiedScopeBaseProducts) {
      const seen = new Set<string>();
      if (unifiedTypeId && Array.isArray(p.variants)) {
        const matchedVariant = p.variants.find((v) => v.type_id === unifiedTypeId);
        if (matchedVariant && Array.isArray(matchedVariant.sizes) && matchedVariant.sizes.length > 0) {
          for (const sz of matchedVariant.sizes) addProductSize(sz.name, seen);
        } else if (Array.isArray(p.sizes)) {
          for (const sz of p.sizes) addProductSize(sz.name, seen);
        }
      } else {
        if (Array.isArray(p.sizes)) {
          for (const sz of p.sizes) addProductSize(sz.name, seen);
        }
        if (Array.isArray(p.variants)) {
          for (const v of p.variants) {
            if (Array.isArray(v?.sizes)) {
              for (const sz of v.sizes) addProductSize(sz.name, seen);
            }
          }
        }
      }
    }
    return Array.from(counts.values());
  }, [unifiedCatId, unifiedScopeBaseProducts, unifiedTypeId]);

  const unifiedTargetProducts = useMemo(() => {
    if (!unifiedCatId) return [];
    if (!unifiedSizeName) return unifiedScopeBaseProducts;
    const targetKey = unifiedSizeName.trim().toLowerCase();
    return unifiedScopeBaseProducts.filter((p) => {
      if (unifiedTypeId && Array.isArray(p.variants)) {
        const matchedVariant = p.variants.find((v) => v.type_id === unifiedTypeId);
        if (matchedVariant && Array.isArray(matchedVariant.sizes) && matchedVariant.sizes.length > 0) {
          return matchedVariant.sizes.some((s) => s.name.trim().toLowerCase() === targetKey);
        }
        return Array.isArray(p.sizes) && p.sizes.some((s) => s.name.trim().toLowerCase() === targetKey);
      }
      return productMatchesSizeFilter(p, unifiedSizeName);
    });
  }, [unifiedCatId, unifiedScopeBaseProducts, unifiedSizeName, unifiedTypeId]);

  const unifiedTargetCount = unifiedTargetProducts.length;

  const unifiedScopeLabel = useMemo(() => {
    const parts: string[] = [];
    const currentTabLabel = SECTION_TABS.find((t) => t.key === activeSection)?.label || '';
    if (unifiedCatId === 'all') {
      parts.push(`كل أصناف ${currentTabLabel}`);
    } else if (unifiedTargetCategory) {
      parts.push(unifiedTargetCategory.name_ar || unifiedTargetCategory.name);
    }
    if (unifiedTargetSubFilter) {
      parts.push(`تصنيف: ${unifiedTargetSubFilter.name}`);
    }
    if (unifiedTargetType) {
      parts.push(`النوع: ${unifiedTargetType.name}`);
    }
    if (unifiedSizeName) {
      parts.push(`المقاس: ${unifiedSizeName}`);
    }
    return parts.join(' • ');
  }, [
    unifiedCatId,
    activeSection,
    unifiedTargetCategory,
    unifiedTargetSubFilter,
    unifiedTargetType,
    unifiedSizeName,
  ]);

  const handleConfirmUnifiedPrice = async () => {
    if (!unifiedCatId || !unifiedPrice || unifiedPrice <= 0 || unifiedTargetCount === 0) return;
    setConfirmUnifiedOpen(false);
    setUnifiedSaving(true);
    try {
      const updated = unifiedSizeName
        ? await bulkSetProductsSizeUnifiedPrice(
            unifiedTargetProducts,
            unifiedSizeName,
            unifiedPrice,
            unifiedTypeId || undefined
          )
        : await bulkSetProductsUnifiedPrice(
            unifiedTargetProducts.map((p) => p.id),
            unifiedPrice
          );
      await onRefresh();
      showToast(
        'success',
        `تم توحيد سعر ${updated} منتج (${unifiedScopeLabel}) إلى ${unifiedPrice} DA`
      );
    } catch (e) {
      showToast('error', e instanceof Error ? e.message : 'تعذر توحيد السعر');
    } finally {
      setUnifiedSaving(false);
    }
  };

  const handleBulkDiscount = async (clear = false) => {
    try {
      const count = clear
        ? await clearBulkDiscountRpc({ ids: selectedIds })
        : await applyBulkDiscountRpc({ percent: bulkPct, ids: selectedIds });
      await onRefresh();
      setSelectedIds([]);
      showToast(
        'success',
        clear ? `تم إلغاء التخفيض عن ${count} منتج` : `تم تطبيق التخفيض على ${count} منتج`
      );
    } catch (e) {
      showToast('error', e instanceof Error ? e.message : 'تعذر تنفيذ العملية');
    }
  };

  const handleBulkVariantType = async (action: 'add' | 'remove') => {
    if (!bulkTypeId || selectedIds.length === 0) return;
    const targetPt = orderedTypes.find((t) => t.id === bulkTypeId);
    if (!targetPt || targetPt.section !== activeSection) {
      showToast('error', 'النوع لا ينتمي لهذا القسم');
      return;
    }
    try {
      const count = await bulkUpdateProductVariantType(
        products,
        selectedIds,
        bulkTypeId,
        action,
        activeSection
      );
      await onRefresh();
      setSelectedIds([]);
      showToast(
        'success',
        action === 'add'
          ? `تمت إضافة النوع إلى ${count} منتج`
          : `تمت إزالة النوع من ${count} منتج`
      );
    } catch (e) {
      showToast('error', e instanceof Error ? e.message : 'تعذر تحديث الأنواع');
    }
  };

  const handleBulkSize = async (action: 'add' | 'remove') => {
    if (!bulkSizeName.trim() || selectedIds.length === 0) return;
    try {
      const count = await bulkUpdateProductSize(
        products,
        selectedIds,
        bulkSizeName,
        action,
        activeSection
      );
      await onRefresh();
      setSelectedIds([]);
      showToast(
        'success',
        action === 'add'
          ? `تمت إضافة المتغير إلى ${count} منتج`
          : `تمت إزالة المتغير من ${count} منتج`
      );
    } catch (e) {
      showToast('error', e instanceof Error ? e.message : 'تعذر تحديث المتغيرات');
    }
  };

  const confirmDelete = async () => {
    if (!confirmDeleteIds) return;
    try {
      await deleteProducts(confirmDeleteIds);
      await onRefresh();
      setSelectedIds((prev) => prev.filter((id) => !confirmDeleteIds.includes(id)));
      showToast('success', 'تم حذف المنتجات المحددة');
    } catch (e) {
      showToast('error', e instanceof Error ? e.message : 'تعذر الحذف');
    } finally {
      setConfirmDeleteIds(null);
    }
  };

  const currency = settings.currency_label || 'DA';
  const activeTabLabel = SECTION_TABS.find((t) => t.key === activeSection)?.label || 'أكواب';

  return (
    <div dir="rtl" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-arabic text-xl font-bold text-[#1B5870]">
          إدارة المنتجات — {activeTabLabel} ({filtered.length})
        </h2>
        <button
          type="button"
          onClick={() => setEditing({ section: activeSection })}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#00AEEF] px-4 py-2 font-arabic text-xs text-white shadow-xs cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          <span>إضافة منتج ({activeTabLabel})</span>
        </button>
      </div>

      {/* Section Tabs (strict isolation) */}
      <div className="flex flex-wrap items-center gap-2 rounded-2xl bg-white border border-slate-200 p-2">
        {SECTION_TABS.map((tab) => {
          const isActive = activeSection === tab.key;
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
                {countsBySection[tab.key]}
              </span>
            </button>
          );
        })}
      </div>

      {/* Search + Section-scoped Filters */}
      <div className="rounded-2xl bg-white p-3 border border-slate-200 space-y-2.5">
        <div className="relative">
          <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={`بحث في قسم ${activeTabLabel}...`}
            className="w-full rounded-xl border border-slate-200 pr-9 pl-3 py-2 font-arabic text-sm"
          />
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
          <select
            value={catF}
            onChange={(e) => setCatF(e.target.value)}
            className="rounded-xl border border-slate-200 px-2.5 py-1.5 font-arabic text-xs"
          >
            <option value="all">كل الأصناف ({sectionCategories.length})</option>
            {sectionCategories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.name_ar})
              </option>
            ))}
          </select>

          <select
            value={typeF}
            onChange={(e) => setTypeF(e.target.value)}
            aria-label="تصفية حسب النوع"
            className="rounded-xl border border-slate-200 px-2.5 py-1.5 font-arabic text-xs"
          >
            <option value="all">كل الأنواع</option>
            {allSectionTypesForFilter.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>

          <select
            value={sizeF}
            onChange={(e) => setSizeF(e.target.value)}
            aria-label="تصفية حسب المتغير / المقاس"
            className="rounded-xl border border-slate-200 px-2.5 py-1.5 font-arabic text-xs"
          >
            <option value="all">كل المتغيرات والمقاسات</option>
            {allFrameSizes.map((sz) => (
              <option key={sz} value={sz}>
                {sz}
              </option>
            ))}
          </select>

          <select
            value={stockF}
            onChange={(e) => setStockF(e.target.value as 'all' | 'in' | 'out')}
            className="rounded-xl border border-slate-200 px-2.5 py-1.5 font-arabic text-xs"
          >
            <option value="all">كل المخزون</option>
            <option value="in">متوفر</option>
            <option value="out">نفد</option>
          </select>

          <select
            value={discF}
            onChange={(e) => setDiscF(e.target.value as 'all' | 'yes' | 'no')}
            className="rounded-xl border border-slate-200 px-2.5 py-1.5 font-arabic text-xs"
          >
            <option value="all">التخفيض: الكل</option>
            <option value="yes">مخفض</option>
            <option value="no">بدون تخفيض</option>
          </select>

          <select
            value={trendF}
            onChange={(e) => setTrendF(e.target.value as 'all' | 'yes' | 'no')}
            className="rounded-xl border border-slate-200 px-2.5 py-1.5 font-arabic text-xs"
          >
            <option value="all">TRENDING: الكل</option>
            <option value="yes">مثبت</option>
            <option value="no">غير مثبت</option>
          </select>

          <select
            value={imgF}
            onChange={(e) => {
              const next = e.target.value as 'all' | 'with' | 'without';
              setImgF(next);
              if (next !== 'without' && filterParam === 'no-image') {
                const params = new URLSearchParams(searchParams);
                params.delete('filter');
                setSearchParams(params, { replace: true });
              }
            }}
            aria-label="تصفية حسب الصورة"
            className={`rounded-xl border px-2.5 py-1.5 font-arabic text-xs ${
              imgF === 'without'
                ? 'border-red-300 bg-red-50 text-[#E03A3E] font-bold'
                : 'border-slate-200'
            }`}
          >
            <option value="all">كل الصور</option>
            <option value="without">
              بدون صورة ({noImageCountsBySection[activeSection]})
            </option>
            <option value="with">بصورة</option>
          </select>
        </div>
      </div>

      {/* Unified Price per Category / Sub-filter / Product Type */}
      {(sectionCategories.length > 0 || allSectionTypesForFilter.length > 0) && (
        <div className="rounded-2xl bg-white border border-slate-100 p-3 shadow-xs flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1.5 font-arabic text-xs font-bold text-[#1B5870] shrink-0">
            <Tag className="h-4 w-4 text-[#00AEEF]" />
            <span>سعر موحد:</span>
          </div>

          <select
            value={unifiedCatId}
            onChange={(e) => {
              setUnifiedCatId(e.target.value);
              setUnifiedSubFilterId('');
              setUnifiedSizeName('');
            }}
            aria-label="اختر الصنف لتوحيد السعر"
            className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-arabic text-xs text-slate-800"
          >
            <option value="">اختر صنفاً ({activeTabLabel})...</option>
            <option value="all">
              كل الأصناف ({countsBySection[activeSection]} منتج)
            </option>
            {sectionCategories.map((c) => {
              const cnt = products.filter(
                (p) => p.section === activeSection && p.category_id === c.id
              ).length;
              return (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.name_ar}) — {cnt} منتج
                </option>
              );
            })}
          </select>

          {unifiedAvailableSubFilters.length > 0 && (
            <select
              value={unifiedSubFilterId}
              onChange={(e) => {
                setUnifiedSubFilterId(e.target.value);
                setUnifiedSizeName('');
              }}
              aria-label="اختر التصنيف الفرعي لتوحيد السعر"
              className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-arabic text-xs text-slate-800"
            >
              <option value="">كل التصنيفات الفرعية</option>
              {unifiedAvailableSubFilters.map((sf) => {
                const cnt = products.filter(
                  (p) =>
                    p.section === activeSection &&
                    p.category_id === unifiedCatId &&
                    p.sub_filter_id === sf.id
                ).length;
                return (
                  <option key={sf.id} value={sf.id}>
                    {sf.name} — {cnt} منتج
                  </option>
                );
              })}
            </select>
          )}

          {unifiedCatId && allSectionTypesForFilter.length > 0 && (
            <select
              value={unifiedTypeId}
              onChange={(e) => {
                setUnifiedTypeId(e.target.value);
                setUnifiedSizeName('');
              }}
              aria-label="اختر النوع لتوحيد السعر"
              className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-arabic text-xs text-slate-800"
            >
              <option value="">كل الأنواع</option>
              {allSectionTypesForFilter.map((pt) => {
                const cnt = products.filter((p) => {
                  if (p.section !== activeSection) return false;
                  if (unifiedCatId !== 'all' && p.category_id !== unifiedCatId) return false;
                  if (unifiedSubFilterId && p.sub_filter_id !== unifiedSubFilterId) return false;
                  return productMatchesTypeFilter(p, pt.id);
                }).length;
                return (
                  <option key={pt.id} value={pt.id}>
                    {pt.name} ({pt.name_ar}) — {cnt} منتج
                  </option>
                );
              })}
            </select>
          )}

          {unifiedCatId && unifiedAvailableSizes.length > 0 && (
            <select
              value={unifiedSizeName}
              onChange={(e) => setUnifiedSizeName(e.target.value)}
              aria-label="اختر المقاس لتوحيد السعر"
              className="rounded-xl border border-[#8ED8F8] bg-[#F4FAFD] px-2.5 py-1.5 font-arabic text-xs font-bold text-[#1B5870]"
            >
              <option value="">كل المقاسات (السعر الأساسي)</option>
              {unifiedAvailableSizes.map((sz) => (
                <option key={sz.label} value={sz.label}>
                  مقاس: {sz.label} — {sz.count} منتج
                </option>
              ))}
            </select>
          )}

          <div className="flex items-center gap-1.5">
            <NumberInput
              min={1}
              emptyFallback={0}
              value={unifiedPrice > 0 ? unifiedPrice : null}
              onValueChange={(v) => setUnifiedPrice(Math.max(0, Number(v) || 0))}
              placeholder="السعر الموحد"
              className="w-28 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 font-latin text-xs text-slate-800"
            />
            <span className="font-latin text-xs font-bold text-slate-500">DA</span>
          </div>

          <button
            type="button"
            disabled={!unifiedCatId || unifiedPrice <= 0 || unifiedTargetCount === 0 || unifiedSaving}
            onClick={() => setConfirmUnifiedOpen(true)}
            className="rounded-xl bg-[#00AEEF] px-3.5 py-1.5 font-arabic text-xs font-bold text-white hover:brightness-105 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer transition"
          >
            {unifiedSaving ? 'جاري التحديث...' : 'تطبيق السعر الموحد'}
          </button>

          {unifiedCatId && (
            <span className="font-arabic text-[11px] text-slate-500">
              سيطبق على {unifiedTargetCount} منتج
            </span>
          )}
        </div>
      )}

      {/* Bulk action bar */}
      {selectedIds.length > 0 && (
        <div className="rounded-2xl bg-[#EBF7FD] border border-[#8ED8F8] p-3 flex flex-wrap items-center gap-2">
          <span className="font-arabic text-xs font-bold text-[#1B5870]">
            المحدد: {selectedIds.length}
          </span>
          <button
            type="button"
            onClick={() => handleBulkActive(true)}
            className="rounded-lg bg-white px-2.5 py-1 font-arabic text-xs text-slate-700 cursor-pointer"
          >
            إظهار
          </button>
          <button
            type="button"
            onClick={() => handleBulkActive(false)}
            className="rounded-lg bg-white px-2.5 py-1 font-arabic text-xs text-slate-700 cursor-pointer"
          >
            إخفاء
          </button>
          <div className="flex items-center gap-1">
            <select
              value={moveCategoryId}
              onChange={(e) => setMoveCategoryId(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-2 py-1 font-arabic text-xs"
            >
              <option value="">نقل إلى صنف ({activeTabLabel})...</option>
              {sectionCategories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.name_ar})
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={handleBulkMove}
              className="rounded-lg bg-[#00AEEF] px-2.5 py-1 font-arabic text-xs text-white cursor-pointer"
            >
              نقل
            </button>
          </div>
          <div className="flex items-center gap-1">
            <NumberInput
              min={1}
              max={90}
              emptyFallback={15}
              value={bulkPct}
              onValueChange={(v) => setBulkPct(v ?? 0)}
              className="w-14 rounded-lg border bg-white px-2 py-1 font-latin text-xs"
            />
            <button
              type="button"
              onClick={() => handleBulkDiscount(false)}
              className="rounded-lg bg-[#E03A3E] px-2.5 py-1 font-arabic text-xs text-white cursor-pointer"
            >
              تطبيق %
            </button>
            <button
              type="button"
              onClick={() => handleBulkDiscount(true)}
              className="rounded-lg bg-white px-2.5 py-1 font-arabic text-xs text-slate-700 cursor-pointer"
            >
              إزالة التخفيض
            </button>
          </div>
          {orderedTypes.length > 0 && (
            <div className="flex flex-wrap items-center gap-1">
              <select
                value={bulkTypeId}
                onChange={(e) => setBulkTypeId(e.target.value)}
                className="rounded-lg border border-slate-200 bg-white px-2 py-1 font-latin text-xs"
              >
                <option value="">النوع...</option>
                {orderedTypes.map((pt) => (
                  <option key={pt.id} value={pt.id}>
                    {pt.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={!bulkTypeId}
                onClick={() => handleBulkVariantType('add')}
                className="rounded-lg bg-[#00AEEF] px-2.5 py-1 font-arabic text-xs text-white disabled:opacity-50 cursor-pointer"
              >
                إضافة نوع إلى المحدد
              </button>
              <button
                type="button"
                disabled={!bulkTypeId}
                onClick={() => handleBulkVariantType('remove')}
                className="rounded-lg bg-white px-2.5 py-1 font-arabic text-xs text-slate-700 disabled:opacity-50 cursor-pointer"
              >
                إزالة نوع من المحدد
              </button>
            </div>
          )}
          {allFrameSizes.length > 0 && (
            <div className="flex flex-wrap items-center gap-1">
              <select
                value={bulkSizeName}
                onChange={(e) => setBulkSizeName(e.target.value)}
                aria-label="المتغير المجمع"
                className="rounded-lg border border-slate-200 bg-white px-2 py-1 font-latin text-xs"
              >
                <option value="">المتغير / المقاس...</option>
                {allFrameSizes.map((sz) => (
                  <option key={sz} value={sz}>
                    {sz}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={!bulkSizeName}
                onClick={() => handleBulkSize('add')}
                className="rounded-lg bg-[#00AEEF] px-2.5 py-1 font-arabic text-xs text-white disabled:opacity-50 cursor-pointer"
              >
                إضافة متغير إلى المحدد
              </button>
              <button
                type="button"
                disabled={!bulkSizeName}
                onClick={() => handleBulkSize('remove')}
                className="rounded-lg bg-white px-2.5 py-1 font-arabic text-xs text-slate-700 disabled:opacity-50 cursor-pointer"
              >
                إزالة متغير من المحدد
              </button>
            </div>
          )}
          <button
            type="button"
            onClick={() => setConfirmDeleteIds(selectedIds)}
            className="mr-auto rounded-lg bg-red-600 px-2.5 py-1 font-arabic text-xs text-white cursor-pointer"
          >
            حذف المحدد
          </button>
        </div>
      )}

      {/* List */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl bg-white border border-dashed border-slate-200 p-8 text-center font-arabic text-xs text-slate-400">
          لا توجد منتجات مطابقة في قسم {activeTabLabel}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {filtered.map((p) => {
            const checked = selectedIds.includes(p.id);
            const productVariantChips = (p.variants || [])
              .map((v) => {
                const pt = productTypes.find(
                  (t) => t.id === v.type_id && t.section === p.section
                );
                return pt
                  ? {
                      ...v,
                      name: pt.name,
                      sizesCount: Array.isArray(v.sizes)
                        ? v.sizes.filter((s) => s && s.name?.trim()).length
                        : 0,
                    }
                  : null;
              })
              .filter(Boolean) as Array<{
              type_id: string;
              extra: number;
              in_stock: boolean;
              name: string;
              sizesCount: number;
            }>;

            const productSizeChips = Array.isArray(p.sizes)
              ? p.sizes.filter((s) => s && s.name?.trim())
              : [];

            return (
              <div
                key={p.id}
                className={`rounded-2xl bg-white border p-3 shadow-xs space-y-2.5 ${
                  checked ? 'border-[#00AEEF] ring-1 ring-[#00AEEF]' : 'border-slate-200'
                }`}
              >
                <div className="flex items-start gap-2.5">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleSelect(p.id)}
                    className="mt-1 h-4 w-4 accent-[#00AEEF]"
                  />
                  {p.section === 'puzzle' ? (
                    <div className="w-14 shrink-0 flex items-center justify-center overflow-visible">
                      <HexImage
                        src={productHasImage(p) ? p.images[0] : ''}
                        alt={p.name}
                        size={52}
                        hoverScale={false}
                      />
                    </div>
                  ) : (
                    <div className="h-14 w-14 rounded-xl bg-slate-100 overflow-hidden shrink-0 flex items-center justify-center">
                      {productHasImage(p) ? (
                        <img src={p.images[0]} alt="" className="h-full w-full object-cover" />
                      ) : (
                        <ImageIcon className="h-5 w-5 text-slate-400" />
                      )}
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1.5">
                      {!productHasImage(p) && (
                        <span className="shrink-0 inline-flex items-center rounded-full bg-red-50 border border-red-200 px-2 py-0.5 font-arabic text-[10px] font-bold text-[#E03A3E]">
                          بدون صورة
                        </span>
                      )}
                      <p dir="ltr" className="font-latin text-xs text-[#00A3E0] truncate text-right flex-1">
                        {p.name}
                      </p>
                    </div>
                    <p dir="ltr" className="font-latin text-sm text-slate-900 text-right tabular-nums">
                      {p.price} {currency}{' '}
                      {p.old_price && p.old_price > p.price && (
                        <span className="text-xs text-slate-400 line-through">{p.old_price}</span>
                      )}
                    </p>
                    {productVariantChips.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1 mt-1">
                        {productVariantChips.map((chip) => (
                          <span
                            key={chip.type_id}
                            dir="ltr"
                            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-latin text-[9.5px] uppercase ${
                              chip.in_stock !== false
                                ? 'bg-[#EBF7FD] text-[#1B5870] border border-[#8ED8F8]/60'
                                : 'bg-slate-100 text-slate-400 line-through border border-slate-200'
                            }`}
                          >
                            <span>
                              {chip.name}
                              {chip.extra > 0 ? ` +${chip.extra}` : ''}
                            </span>
                            {chip.sizesCount > 0 && (
                              <span className="rounded bg-[#00AEEF]/15 px-1 text-[8.5px] text-[#0088C2]">
                                {chip.sizesCount}S
                              </span>
                            )}
                          </span>
                        ))}
                      </div>
                    )}
                    {productSizeChips.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1 mt-1">
                        {productSizeChips.map((sz) => (
                          <span
                            key={sz.name}
                            dir="ltr"
                            className={`inline-flex items-center rounded-full px-2 py-0.5 font-latin text-[9.5px] ${
                              sz.in_stock !== false
                                ? 'bg-slate-100 text-slate-700 border border-slate-200'
                                : 'bg-slate-50 text-slate-400 line-through border border-slate-200'
                            }`}
                          >
                            {sz.name}
                            {sz.extra > 0 ? ` +${sz.extra}` : ''}
                          </span>
                        ))}
                      </div>
                    )}

                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-1.5 pt-1 border-t border-slate-100">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => quickToggle(p, 'in_stock')}
                      className={`rounded-lg px-2 py-1 font-arabic text-[11px] cursor-pointer ${
                        p.in_stock ? 'bg-green-50 text-[#2DBE3C]' : 'bg-red-50 text-red-600'
                      }`}
                    >
                      {p.in_stock ? 'متوفر' : 'نفد'}
                    </button>
                    <button
                      type="button"
                      onClick={() => quickToggle(p, 'active')}
                      className={`rounded-lg px-2 py-1 font-arabic text-[11px] cursor-pointer ${
                        p.active ? 'bg-[#EBF7FD] text-[#00AEEF]' : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      {p.active ? 'ظاهر' : 'مخفي'}
                    </button>
                    <button
                      type="button"
                      onClick={() => quickToggle(p, 'is_trending')}
                      className={`rounded-lg p-1 cursor-pointer ${
                        p.is_trending ? 'bg-red-50 text-[#E03A3E]' : 'bg-slate-100 text-slate-400'
                      }`}
                      title="تثبيت في TRENDING"
                    >
                      <Flame className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setEditing(p)}
                      className="p-1.5 rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200 cursor-pointer"
                      title="تعديل"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDuplicate(p)}
                      className="p-1.5 rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200 cursor-pointer"
                      title="نسخ"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteIds([p.id])}
                      className="p-1.5 rounded-lg bg-red-50 text-red-600 hover:bg-red-100 cursor-pointer"
                      title="حذف"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {editing && (
        <ProductFormModal
          initial={editing}
          allProducts={products}
          categories={categories}
          subFilters={subFilters}
          productTypes={productTypes}
          frameSizes={settings.frame_sizes || []}
          onClose={() => setEditing(null)}
          onSaved={onRefresh}
        />
      )}

      <ConfirmDialog
        open={Boolean(confirmDeleteIds)}
        message={`هل تريد حذف ${confirmDeleteIds?.length || 0} منتج نهائياً؟`}
        confirmLabel="حذف"
        onCancel={() => setConfirmDeleteIds(null)}
        onConfirm={confirmDelete}
      />

      <ConfirmDialog
        open={confirmUnifiedOpen}
        message={`هل تريد تعيين السعر الموحد ${unifiedPrice} DA لجميع المنتجات المطابقة (${unifiedTargetCount} منتج) في "${unifiedScopeLabel}"؟`}
        confirmLabel="تطبيق السعر"
        onCancel={() => setConfirmUnifiedOpen(false)}
        onConfirm={handleConfirmUnifiedPrice}
      />
    </div>
  );
}
