import React, { useMemo, useState } from 'react';
import { AlertTriangle, Copy, ExternalLink, Save, Trash2, X } from 'lucide-react';
import ImageUploader from '../components/ImageUploader';
import NumberInput from '../components/NumberInput';
import ProductSizesEditor, { makeSizeDraft, type SizeDraft } from '../components/ProductSizesEditor';
import ProductVariantsEditor, { type VariantDraft } from '../components/ProductVariantsEditor';
import RichTextEditor from '../components/RichTextEditor';
import { useAdminToast } from '../components/Toast';
import { deleteProducts, upsertProduct } from '../../services/adminService';
import { getOptionImages, getOrderedSectionTypes } from '../../lib/variants';
import type {
  Category,
  Product,
  ProductSection,
  ProductSizeOption,
  ProductType,
  ProductVariant,
  SubFilter,
} from '../../types/store';

interface ProductFormModalProps {
  initial: Partial<Product>;
  allProducts: Product[];
  categories: Category[];
  subFilters: SubFilter[];
  productTypes: ProductType[];
  frameSizes: string[];
  onClose: () => void;
  onSaved: () => Promise<void>;
}

type ModalTab = 'basics' | 'images' | 'pricing' | 'description';

export default function ProductFormModal({
  initial,
  allProducts,
  categories,
  subFilters,
  productTypes,
  frameSizes,
  onClose,
  onSaved,
}: ProductFormModalProps) {
  const { showToast } = useAdminToast();
  const [tab, setTab] = useState<ModalTab>('basics');
  const [form, setForm] = useState<Partial<Product>>({
    section: 'mugs',
    in_stock: true,
    active: true,
    images: [],
    variants: [],
    sizes: [],
    ...initial,
  });

  const activeSection: ProductSection = form.section || 'mugs';
  const orderedMugsTypes = useMemo(() => getOrderedSectionTypes(productTypes, 'mugs'), [productTypes]);
  const orderedPosterTypes = useMemo(() => getOrderedSectionTypes(productTypes, 'poster'), [productTypes]);
  const orderedPuzzleTypes = useMemo(() => getOrderedSectionTypes(productTypes, 'puzzle'), [productTypes]);
  const activeSectionTypes =
    activeSection === 'poster'
      ? orderedPosterTypes
      : activeSection === 'puzzle'
      ? orderedPuzzleTypes
      : orderedMugsTypes;

  const mapExistingVariantDraft = (existing: ProductVariant): VariantDraft => {
    const rawSizes = Array.isArray(existing.sizes) ? existing.sizes.filter((s) => s && s.name) : [];
    return {
      enabled: true,
      extra: Math.max(0, Number(existing.extra) || 0),
      in_stock: existing.in_stock !== false,
      images: getOptionImages(existing),
      useCustomSizes: rawSizes.length > 0,
      sizes: rawSizes.map((s) =>
        makeSizeDraft({
          name: s.name,
          extra: s.extra,
          in_stock: s.in_stock,
          images: getOptionImages(s),
        })
      ),
    };
  };

  const [variantDrafts, setVariantDrafts] = useState<Record<string, VariantDraft>>(() => {
    const initialMap: Record<string, VariantDraft> = {};
    const existingVariants = Array.isArray(initial.variants) ? initial.variants : [];
    const existingById = new Map(existingVariants.map((v) => [v.type_id, v]));
    const isNewProduct = !initial.id;
    const initSection: ProductSection = initial.section || 'mugs';

    for (const pt of orderedMugsTypes) {
      const existing = existingById.get(pt.id);
      if (existing) {
        initialMap[pt.id] = mapExistingVariantDraft(existing);
      } else {
        initialMap[pt.id] = {
          enabled: isNewProduct && initSection === 'mugs',
          extra: 0,
          in_stock: true,
          images: [],
          useCustomSizes: false,
          sizes: [],
        };
      }
    }

    const defaultPosterType =
      orderedPosterTypes.find((t) => t.name.trim().toUpperCase() === '1 FRAME') ||
      orderedPosterTypes[0];
    for (const pt of orderedPosterTypes) {
      const existing = existingById.get(pt.id);
      if (existing) {
        initialMap[pt.id] = mapExistingVariantDraft(existing);
      } else {
        initialMap[pt.id] = {
          enabled: isNewProduct && initSection === 'poster' && defaultPosterType?.id === pt.id,
          extra: 0,
          in_stock: true,
          images: [],
          useCustomSizes: false,
          sizes: [],
        };
      }
    }

    for (const pt of orderedPuzzleTypes) {
      const existing = existingById.get(pt.id);
      if (existing) {
        initialMap[pt.id] = mapExistingVariantDraft(existing);
      } else {
        initialMap[pt.id] = {
          enabled: false,
          extra: 0,
          in_stock: true,
          images: [],
          useCustomSizes: false,
          sizes: [],
        };
      }
    }

    return initialMap;
  });

  const [sizeDrafts, setSizeDrafts] = useState<SizeDraft[]>(() =>
    Array.isArray(initial.sizes)
      ? initial.sizes
          .filter((s) => s && s.name)
          .map((s) =>
            makeSizeDraft({
              name: s.name,
              extra: s.extra,
              in_stock: s.in_stock,
              images: getOptionImages(s),
            })
          )
      : []
  );

  const [saving, setSaving] = useState(false);

  const sectionCategories = useMemo(
    () =>
      categories
        .filter((c) => (c.section || 'mugs') === activeSection)
        .slice()
        .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0)),
    [categories, activeSection]
  );

  const handleSectionChange = (nextSection: ProductSection) => {
    setForm((prev) => ({
      ...prev,
      section: nextSection,
      category_id: undefined,
      sub_filter_id: null,
      product_type_id: null,
    }));
    if (!form.id && nextSection === 'poster') {
      const hasPosterSelected = orderedPosterTypes.some((pt) => variantDrafts[pt.id]?.enabled);
      if (!hasPosterSelected && orderedPosterTypes.length > 0) {
        const defaultType =
          orderedPosterTypes.find((t) => t.name.trim().toUpperCase() === '1 FRAME') ||
          orderedPosterTypes[0];
        setVariantDrafts((prev) => ({
          ...prev,
          [defaultType.id]: {
            enabled: true,
            extra: 0,
            in_stock: true,
            images: [],
          },
        }));
      }
    }
  };

  const validCategorySelected = sectionCategories.some((c) => c.id === form.category_id);

  const availSubFilters = useMemo(
    () =>
      validCategorySelected
        ? subFilters.filter((sf) => sf.category_id === form.category_id)
        : [],
    [subFilters, form.category_id, validCategorySelected]
  );

  const discountPct = useMemo(() => {
    const p = Number(form.price || 0);
    const oldP = Number(form.old_price || 0);
    if (!oldP || oldP <= p || p <= 0) return 0;
    return Math.round(((oldP - p) / oldP) * 100);
  }, [form.price, form.old_price]);

  const applyDiscountPct = (pct: number) => {
    const base = Number(form.old_price || form.price || 0);
    if (!base || pct <= 0 || pct >= 100) return;
    const newPrice = Math.max(1, Math.round(base * (1 - pct / 100)));
    setForm((prev) => ({ ...prev, old_price: base, price: newPrice }));
  };

  const buildCompiledVariants = (): { variants: ProductVariant[]; error?: string } => {
    const list: ProductVariant[] = [];
    for (const pt of activeSectionTypes) {
      const draft = variantDrafts[pt.id];
      if (!draft?.enabled) continue;
      const extraNum = Number(draft.extra ?? 0);
      if (Number.isNaN(extraNum) || extraNum < 0) {
        return { variants: [], error: `فرق السعر للنوع ${pt.name} يجب أن يكون 0 أو أكثر` };
      }

      let customSizesPayload: ProductSizeOption[] | undefined;
      if (draft.useCustomSizes) {
        const rawDraftSizes = Array.isArray(draft.sizes) ? draft.sizes : [];
        if (rawDraftSizes.length === 0) {
          return {
            variants: [],
            error: `أضف حجماً واحداً على الأقل للنوع ${pt.name} أو ألغِ التخصيص`,
          };
        }
        const seen = new Set<string>();
        const compiledList: ProductSizeOption[] = [];
        for (const sz of rawDraftSizes) {
          const cleanName = sz.name.trim();
          if (!cleanName) {
            return { variants: [], error: `يرجى إدخال اسم صالح لكل حجم في النوع ${pt.name}` };
          }
          const key = cleanName.toLowerCase();
          if (seen.has(key)) {
            return { variants: [], error: `الحجم "${cleanName}" مكرر داخل النوع ${pt.name}` };
          }
          seen.add(key);
          const szExtra = Number(sz.extra ?? 0);
          if (Number.isNaN(szExtra) || szExtra < 0) {
            return {
              variants: [],
              error: `فرق السعر للحجم ${cleanName} (${pt.name}) يجب أن يكون 0 أو أكثر`,
            };
          }
          const szImgs = (sz.images || []).map((u) => u.trim()).filter(Boolean);
          compiledList.push({
            name: cleanName,
            extra: szExtra,
            in_stock: Boolean(sz.in_stock),
            image: szImgs[0] || null,
            images: szImgs,
          });
        }
        customSizesPayload = compiledList;
      }

      const imgs = (draft.images || []).map((u) => u.trim()).filter(Boolean);
      list.push({
        type_id: pt.id,
        extra: extraNum,
        in_stock: Boolean(draft.in_stock),
        image: imgs[0] || null,
        images: imgs,
        ...(customSizesPayload ? { sizes: customSizesPayload } : {}),
      });
    }
    return { variants: list };
  };

  const buildCompiledSizes = (): { sizes: ProductSizeOption[]; error?: string } => {
    const seen = new Set<string>();
    const list: ProductSizeOption[] = [];
    for (const draft of sizeDrafts) {
      const cleanName = draft.name.trim();
      if (!cleanName) {
        return { sizes: [], error: 'يرجى إدخال اسم صالح لكل متغير أو حذفه' };
      }
      const key = cleanName.toLowerCase();
      if (seen.has(key)) {
        return { sizes: [], error: `اسم المتغير "${cleanName}" مكرر داخل هذا المنتج` };
      }
      seen.add(key);
      const extraNum = Number(draft.extra ?? 0);
      if (Number.isNaN(extraNum) || extraNum < 0) {
        return { sizes: [], error: `فرق السعر للمتغير ${cleanName} يجب أن يكون 0 أو أكثر` };
      }
      const imgs = (draft.images || []).map((u) => u.trim()).filter(Boolean);
      list.push({
        name: cleanName,
        extra: extraNum,
        in_stock: Boolean(draft.in_stock),
        image: imgs[0] || null,
        images: imgs,
      });
    }
    return { sizes: list };
  };

  const selectAllSectionVariants = () => {
    setVariantDrafts((prev) => {
      const next = { ...prev };
      for (const pt of activeSectionTypes) {
        const current = next[pt.id];
        next[pt.id] = {
          enabled: true,
          extra: current ? Math.max(0, Number(current.extra) || 0) : 0,
          in_stock: current ? Boolean(current.in_stock) : true,
          images: current?.images || [],
          useCustomSizes: Boolean(current?.useCustomSizes),
          sizes: current?.sizes || [],
        };
      }
      return next;
    });
  };

  const handleSave = async (asDuplicate = false) => {
    if (!form.name?.trim()) {
      showToast('error', 'يرجى إدخال اسم المنتج');
      setTab('basics');
      return;
    }
    const compiledVariants = buildCompiledVariants();
    if (compiledVariants.error) {
      showToast('error', compiledVariants.error);
      setTab('basics');
      return;
    }
    const compiledSizes = buildCompiledSizes();
    if (compiledSizes.error) {
      showToast('error', compiledSizes.error);
      setTab('basics');
      return;
    }

    setSaving(true);
    try {
      const validCatId =
        form.category_id && sectionCategories.some((c) => c.id === form.category_id)
          ? form.category_id
          : undefined;
      const validSubFilterId =
        validCatId &&
        form.sub_filter_id &&
        availSubFilters.some((sf) => sf.id === form.sub_filter_id)
          ? form.sub_filter_id
          : null;
      const validProductTypeId =
        form.product_type_id &&
        activeSectionTypes.some((pt) => pt.id === form.product_type_id)
          ? form.product_type_id
          : null;

      const payload: Partial<Product> = {
        ...form,
        section: activeSection,
        category_id: validCatId,
        sub_filter_id: validSubFilterId,
        product_type_id: validProductTypeId,
        price: Number(form.price ?? 0),
        variants: compiledVariants.variants,
        sizes: compiledSizes.sizes,
      };
      if (asDuplicate) {
        delete payload.id;
        payload.name = `${form.name} (نسخة)`;
      }
      const cleanImages = (form.images || []).map((u) => u?.trim()).filter(Boolean);
      const isMissingImageWhileActive = form.active !== false && cleanImages.length === 0;

      await upsertProduct(payload);
      await onSaved();
      if (isMissingImageWhileActive) {
        showToast('warning', 'هذا المنتج بلا صورة ولن يظهر للزبائن');
      } else {
        showToast('success', asDuplicate ? 'تم نسخ المنتج بنجاح' : 'تم حفظ المنتج بنجاح');
      }
      onClose();
    } catch (e) {
      showToast('error', e instanceof Error ? e.message : 'تعذر حفظ المنتج');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!form.id) return;
    setSaving(true);
    try {
      await deleteProducts([form.id]);
      await onSaved();
      showToast('success', 'تم حذف المنتج');
      onClose();
    } catch (e) {
      showToast('error', e instanceof Error ? e.message : 'تعذر حذف المنتج');
    } finally {
      setSaving(false);
    }
  };

  const TABS: Array<{ id: ModalTab; label: string }> = [
    { id: 'basics', label: '1. الأساسيات' },
    { id: 'images', label: '2. الصور' },
    { id: 'pricing', label: '3. الأسعار' },
    { id: 'description', label: '4. الوصف' },
  ];

  return (
    <div dir="rtl" className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 sm:p-5">
      <div className="w-full max-w-3xl max-h-[92vh] flex flex-col rounded-2xl bg-white shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between border-b px-4 py-3 bg-[#F7FBFE]">
          <h3 className="font-arabic text-base font-bold text-[#1B5870]">
            {form.id ? `تعديل: ${form.name}` : 'إضافة منتج جديد'}
          </h3>
          <div className="flex items-center gap-2">
            {form.id && (
              <a
                href={`/product/${form.id}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded-lg bg-white border border-slate-200 px-2.5 py-1 font-arabic text-xs text-[#00AEEF]"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                <span>معاينة</span>
              </a>
            )}
            <button type="button" onClick={onClose} className="p-1.5 text-slate-400 hover:bg-slate-200/60 rounded-lg cursor-pointer">
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto border-b px-4 py-2 bg-white">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`shrink-0 rounded-xl px-3 py-1.5 font-arabic text-xs cursor-pointer transition ${
                tab === t.id ? 'bg-[#00AEEF] text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {tab === 'basics' && (
            <div className="space-y-3">
              <div>
                <label className="block font-arabic text-xs text-slate-600 mb-1">اسم المنتج (بالإنجليزية)</label>
                <input
                  dir="ltr"
                  type="text"
                  value={form.name || ''}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 font-latin text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-arabic text-xs text-slate-600 mb-1">القسم</label>
                  <select
                    value={activeSection}
                    onChange={(e) => handleSectionChange(e.target.value as ProductSection)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 font-arabic text-sm"
                  >
                    <option value="mugs">أكواب (MUGS)</option>
                    <option value="poster">إطار (POSTER)</option>
                    <option value="puzzle">إطارات سداسية (PUZZLE)</option>
                  </select>
                </div>

                <div>
                  <label className="block font-arabic text-xs text-slate-600 mb-1">الصنف (Category)</label>
                  <select
                    value={validCategorySelected ? form.category_id || '' : ''}
                    onChange={(e) => setForm({ ...form, category_id: e.target.value, sub_filter_id: null })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 font-arabic text-sm"
                  >
                    <option value="">بدون صنف</option>
                    {sectionCategories.map((c) => (
                      <option key={c.id} value={c.id}>{c.name} ({c.name_ar})</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-arabic text-xs text-slate-600 mb-1">التصنيف الفرعي</label>
                  <select
                    value={form.sub_filter_id || ''}
                    disabled={!validCategorySelected}
                    onChange={(e) => setForm({ ...form, sub_filter_id: e.target.value || null })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 font-arabic text-sm disabled:bg-slate-100 disabled:text-slate-400"
                  >
                    <option value="">بدون تصنيف فرعي</option>
                    {availSubFilters.map((sf) => (
                      <option key={sf.id} value={sf.id}>{sf.name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-arabic text-xs text-slate-600 mb-1">نوع المنتج الأساسي</label>
                  <select
                    value={form.product_type_id || ''}
                    onChange={(e) => setForm({ ...form, product_type_id: e.target.value || null })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 font-arabic text-sm"
                  >
                    <option value="">بدون نوع</option>
                    {activeSectionTypes.map((pt) => (
                      <option key={pt.id} value={pt.id}>{pt.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              {activeSectionTypes.length > 0 && (
                <ProductVariantsEditor
                  section={activeSection}
                  currentProductId={form.id}
                  sectionTypes={activeSectionTypes}
                  allProducts={allProducts}
                  frameSizesLibrary={frameSizes}
                  defaultSizeDrafts={sizeDrafts}
                  variantDrafts={variantDrafts}
                  onChangeDrafts={setVariantDrafts}
                  onSelectAll={selectAllSectionVariants}
                  buildVariants={buildCompiledVariants}
                  onSaved={onSaved}
                />
              )}

              <ProductSizesEditor
                section={activeSection}
                currentProductId={form.id}
                allProducts={allProducts}
                frameSizesLibrary={frameSizes}
                sizeDrafts={sizeDrafts}
                onChangeSizes={setSizeDrafts}
                buildSizes={buildCompiledSizes}
                onSaved={onSaved}
              />

              <div className="flex flex-wrap gap-4 pt-2">
                <label className="flex items-center gap-2 font-arabic text-xs text-slate-700 cursor-pointer">
                  <input type="checkbox" checked={Boolean(form.in_stock)} onChange={(e) => setForm({ ...form, in_stock: e.target.checked })} className="h-4 w-4 accent-[#00AEEF]" />
                  متوفر في المخزون
                </label>
                <label className="flex items-center gap-2 font-arabic text-xs text-slate-700 cursor-pointer">
                  <input type="checkbox" checked={Boolean(form.active)} onChange={(e) => setForm({ ...form, active: e.target.checked })} className="h-4 w-4 accent-[#00AEEF]" />
                  ظاهر في المتجر
                </label>
                <label className="flex items-center gap-2 font-arabic text-xs text-slate-700 cursor-pointer">
                  <input type="checkbox" checked={Boolean(form.is_trending)} onChange={(e) => setForm({ ...form, is_trending: e.target.checked })} className="h-4 w-4 accent-[#E03A3E]" />
                  تثبيت في TRENDING
                </label>
              </div>

              {form.active !== false && !(form.images || []).some((u) => u?.trim()) && (
                <div className="flex items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 font-arabic text-xs text-amber-800">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
                  <span>هذا المنتج بلا صورة ولن يظهر للزبائن</span>
                </div>
              )}
            </div>
          )}

          {tab === 'images' && (
            <ImageUploader
              multiple
              maxImages={6}
              folder="products"
              hexagonMode={activeSection === 'puzzle'}
              label={
                activeSection === 'puzzle'
                  ? 'صور التصميم السداسي الأساسية (يتم ضبط الحجم والموضع داخل الشكل السداسي تلقائياً)'
                  : 'صور المنتج الأساسية (حتى 6 صور — اسحب للترتيب)'
              }
              ratioHint={
                activeSection === 'puzzle'
                  ? 'تعديل الحجم والتحريك داخل السداسي'
                  : 'الموصى به: 1000 × 1000 بكسل (مربع 1:1، بحد أدنى 800 × 800)'
              }
              values={form.images || []}
              onChange={(images) => setForm({ ...form, images })}
            />
          )}

          {tab === 'pricing' && (
            <div className="space-y-4">
              {activeSection === 'puzzle' && (
                <div className="rounded-xl border border-[#8ED8F8] bg-[#F7FBFE] px-3.5 py-2.5 text-xs font-arabic text-[#1B5870]">
                  يُستخدم هذا السعر في صفحة المنتج الفردي مع فروق أسعار الأنواع والمتغيرات، بينما يظل تسعير لوحة التركيب الحر يُدار من صفحة «إطارات سداسية».
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-arabic text-xs text-slate-600 mb-1">السعر الحالي (DA)</label>
                  <NumberInput
                    min={0}
                    placeholder="0"
                    value={form.price ?? null}
                    onValueChange={(v) => setForm((prev) => ({ ...prev, price: v ?? 0 }))}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 font-latin text-sm"
                  />
                </div>
                <div>
                  <label className="block font-arabic text-xs text-slate-600 mb-1">السعر القديم (قبل التخفيض)</label>
                  <NumberInput
                    allowNull
                    min={0}
                    placeholder="اختياري"
                    value={form.old_price ?? null}
                    onValueChange={(v) => setForm((prev) => ({ ...prev, old_price: v }))}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 font-latin text-sm"
                  />
                </div>
                <div>
                  <label className="block font-arabic text-xs text-slate-600 mb-1">تطبيق نسبة تخفيض (%)</label>
                  <div className="flex gap-1.5">
                    {[10, 20, 30].map((pct) => (
                      <button
                        key={pct}
                        type="button"
                        onClick={() => applyDiscountPct(pct)}
                        className="flex-1 rounded-xl border border-slate-200 bg-slate-50 py-2 font-latin text-xs text-[#E03A3E] hover:bg-red-50 cursor-pointer"
                      >
                        -{pct}%
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {discountPct > 0 && (
                <div className="rounded-xl bg-[#F7FBFE] border border-[#8ED8F8] p-3 flex items-center justify-between">
                  <span className="font-arabic text-xs text-[#1B5870]">معاينة الشارة على البطاقة:</span>
                  <span className="rounded-lg bg-[#E03A3E] px-3 py-1 font-latin text-xs text-white">
                    {discountPct}% OFF
                  </span>
                </div>
              )}
            </div>
          )}

          {tab === 'description' && (
            <RichTextEditor value={form.description || ''} onChange={(description) => setForm({ ...form, description })} />
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t px-4 py-3 bg-slate-50">
          <div className="flex items-center gap-2">
            {form.id && (
              <>
                <button type="button" disabled={saving} onClick={handleDelete} className="inline-flex items-center gap-1 rounded-xl bg-red-50 px-3 py-2 font-arabic text-xs text-red-600 hover:bg-red-100 cursor-pointer">
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>حذف</span>
                </button>
                <button type="button" disabled={saving} onClick={() => handleSave(true)} className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 font-arabic text-xs text-slate-700 hover:bg-slate-100 cursor-pointer">
                  <Copy className="h-3.5 w-3.5" />
                  <span>نسخ</span>
                </button>
              </>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button type="button" onClick={onClose} className="rounded-xl border border-slate-200 bg-white px-4 py-2 font-arabic text-xs text-slate-600 cursor-pointer">
              إلغاء
            </button>
            <button type="button" disabled={saving} onClick={() => handleSave(false)} className="inline-flex items-center gap-1.5 rounded-xl bg-[#00AEEF] px-5 py-2 font-arabic text-xs text-white shadow-xs cursor-pointer disabled:opacity-60">
              <Save className="h-4 w-4" />
              <span>{saving ? 'جاري الحفظ...' : 'حفظ المنتج'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
