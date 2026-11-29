import React, { useMemo, useState } from 'react';
import { Copy, ExternalLink, Plus, Save, Trash2, X } from 'lucide-react';
import ImageUploader from '../components/ImageUploader';
import NumberInput from '../components/NumberInput';
import ProductSizesEditor, { makeSizeDraft, type SizeDraft } from '../components/ProductSizesEditor';
import ProductVariantsEditor, { type VariantDraft } from '../components/ProductVariantsEditor';
import RichTextEditor from '../components/RichTextEditor';
import { useAdminToast } from '../components/Toast';
import {
  applyColorsToProducts,
  deleteProducts,
  upsertProduct,
} from '../../services/adminService';
import { getOrderedSectionTypes } from '../../lib/variants';
import type {
  Category,
  ColorPaletteItem,
  Product,
  ProductColor,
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
  palette: ColorPaletteItem[];
  onClose: () => void;
  onSaved: () => Promise<void>;
}

type ModalTab = 'basics' | 'images' | 'pricing' | 'colors' | 'description';

export default function ProductFormModal({
  initial,
  allProducts,
  categories,
  subFilters,
  productTypes,
  frameSizes,
  palette,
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
    colors: [],
    variants: [],
    sizes: [],
    ...initial,
  });

  const activeSection: ProductSection = form.section || 'mugs';
  const orderedMugsTypes = useMemo(() => getOrderedSectionTypes(productTypes, 'mugs'), [productTypes]);
  const orderedPosterTypes = useMemo(() => getOrderedSectionTypes(productTypes, 'poster'), [productTypes]);
  const activeSectionTypes = activeSection === 'poster' ? orderedPosterTypes : activeSection === 'mugs' ? orderedMugsTypes : [];

  const [variantDrafts, setVariantDrafts] = useState<Record<string, VariantDraft>>(() => {
    const initialMap: Record<string, VariantDraft> = {};
    const existingVariants = Array.isArray(initial.variants) ? initial.variants : [];
    const existingById = new Map(existingVariants.map((v) => [v.type_id, v]));
    const isNewProduct = !initial.id;
    const initSection: ProductSection = initial.section || 'mugs';

    for (const pt of orderedMugsTypes) {
      const existing = existingById.get(pt.id);
      if (existing) {
        initialMap[pt.id] = {
          enabled: true,
          extra: Math.max(0, Number(existing.extra) || 0),
          in_stock: existing.in_stock !== false,
          image: existing.image || '',
        };
      } else {
        initialMap[pt.id] = {
          enabled: isNewProduct && initSection === 'mugs',
          extra: 0,
          in_stock: true,
          image: '',
        };
      }
    }

    const defaultPosterType =
      orderedPosterTypes.find((t) => t.name.trim().toUpperCase() === '1 FRAME') ||
      orderedPosterTypes[0];
    for (const pt of orderedPosterTypes) {
      const existing = existingById.get(pt.id);
      if (existing) {
        initialMap[pt.id] = {
          enabled: true,
          extra: Math.max(0, Number(existing.extra) || 0),
          in_stock: existing.in_stock !== false,
          image: existing.image || '',
        };
      } else {
        initialMap[pt.id] = {
          enabled: isNewProduct && initSection === 'poster' && defaultPosterType?.id === pt.id,
          extra: 0,
          in_stock: true,
          image: '',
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
              image: s.image || '',
            })
          )
      : []
  );

  const [saving, setSaving] = useState(false);
  const [customColor, setCustomColor] = useState<ProductColor>({
    name: '',
    name_ar: '',
    hex: '#000000',
    image: '',
    in_stock: true,
  });
  const [applyTargetIds, setApplyTargetIds] = useState<string[]>([]);
  const [showBulkApply, setShowBulkApply] = useState(false);

  const handleSectionChange = (nextSection: ProductSection) => {
    setForm((prev) => ({ ...prev, section: nextSection }));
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
            image: '',
          },
        }));
      }
    }
  };

  const availSubFilters = useMemo(
    () => subFilters.filter((sf) => sf.category_id === form.category_id),
    [subFilters, form.category_id]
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

  const togglePaletteColor = (pal: ColorPaletteItem) => {
    const list = form.colors || [];
    const exists = list.some((c) => c.name.toLowerCase() === pal.name.toLowerCase());
    if (exists) {
      setForm({ ...form, colors: list.filter((c) => c.name.toLowerCase() !== pal.name.toLowerCase()) });
    } else {
      setForm({
        ...form,
        colors: [...list, { name: pal.name, name_ar: pal.name_ar, hex: pal.hex, in_stock: true, image: '' }],
      });
    }
  };

  const addCustomColor = () => {
    if (!customColor.name.trim() || !customColor.name_ar.trim()) {
      showToast('error', 'يرجى إدخال اسم اللون بالعربية والإنجليزية');
      return;
    }
    setForm({
      ...form,
      colors: [...(form.colors || []), { ...customColor, name: customColor.name.trim(), name_ar: customColor.name_ar.trim() }],
    });
    setCustomColor({ name: '', name_ar: '', hex: '#000000', image: '', in_stock: true });
  };

  const buildCompiledVariants = (): { variants: ProductVariant[]; error?: string } => {
    if (activeSection !== 'mugs' && activeSection !== 'poster') {
      return { variants: [] };
    }
    const list: ProductVariant[] = [];
    for (const pt of activeSectionTypes) {
      const draft = variantDrafts[pt.id];
      if (!draft?.enabled) continue;
      const extraNum = Number(draft.extra ?? 0);
      if (Number.isNaN(extraNum) || extraNum < 0) {
        return { variants: [], error: `فرق السعر للنوع ${pt.name} يجب أن يكون 0 أو أكثر` };
      }
      list.push({
        type_id: pt.id,
        extra: extraNum,
        in_stock: Boolean(draft.in_stock),
        image: draft.image?.trim() || null,
      });
    }
    return { variants: list };
  };

  const buildCompiledSizes = (): { sizes: ProductSizeOption[]; error?: string } => {
    if (activeSection !== 'poster') return { sizes: [] };
    const seen = new Set<string>();
    const list: ProductSizeOption[] = [];
    for (const draft of sizeDrafts) {
      const cleanName = draft.name.trim();
      if (!cleanName) {
        return { sizes: [], error: 'يرجى إدخال اسم صالح لكل مقاس أو حذفه' };
      }
      const key = cleanName.toLowerCase();
      if (seen.has(key)) {
        return { sizes: [], error: `اسم المقاس "${cleanName}" مكرر داخل هذا المنتج` };
      }
      seen.add(key);
      const extraNum = Number(draft.extra ?? 0);
      if (Number.isNaN(extraNum) || extraNum < 0) {
        return { sizes: [], error: `فرق السعر للمقاس ${cleanName} يجب أن يكون 0 أو أكثر` };
      }
      list.push({
        name: cleanName,
        extra: extraNum,
        in_stock: Boolean(draft.in_stock),
        image: draft.image?.trim() || null,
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
          image: current?.image || '',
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
      const payload: Partial<Product> = {
        ...form,
        price: activeSection === 'puzzle' ? Number(form.price ?? 0) : form.price,
        variants: compiledVariants.variants,
        sizes: activeSection === 'poster' ? compiledSizes.sizes : [],
      };
      if (asDuplicate) {
        delete payload.id;
        payload.name = `${form.name} (نسخة)`;
      }
      await upsertProduct(payload);
      await onSaved();
      showToast('success', asDuplicate ? 'تم نسخ المنتج بنجاح' : 'تم حفظ المنتج بنجاح');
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

  const handleApplyColorsToOthers = async () => {
    if (applyTargetIds.length === 0) return;
    try {
      await applyColorsToProducts(applyTargetIds, form.colors || []);
      await onSaved();
      showToast('success', `تم تطبيق الألوان على ${applyTargetIds.length} منتج`);
      setShowBulkApply(false);
      setApplyTargetIds([]);
    } catch (e) {
      showToast('error', e instanceof Error ? e.message : 'تعذر تطبيق الألوان');
    }
  };

  const TABS: Array<{ id: ModalTab; label: string }> = [
    { id: 'basics', label: '1. الأساسيات' },
    { id: 'images', label: '2. الصور' },
    { id: 'pricing', label: '3. الأسعار' },
    { id: 'colors', label: `4. الألوان (${(form.colors || []).length})` },
    { id: 'description', label: '5. الوصف' },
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
                    value={form.category_id || ''}
                    onChange={(e) => setForm({ ...form, category_id: e.target.value, sub_filter_id: null })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 font-arabic text-sm"
                  >
                    <option value="">بدون صنف</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>{c.name} ({c.name_ar})</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-arabic text-xs text-slate-600 mb-1">التصنيف الفرعي</label>
                  <select
                    value={form.sub_filter_id || ''}
                    onChange={(e) => setForm({ ...form, sub_filter_id: e.target.value || null })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 font-arabic text-sm"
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
                    {productTypes
                      .filter((pt) => activeSection === 'puzzle' || pt.section === activeSection)
                      .map((pt) => (
                        <option key={pt.id} value={pt.id}>{pt.name}</option>
                      ))}
                  </select>
                </div>
              </div>

              {(activeSection === 'mugs' || activeSection === 'poster') && activeSectionTypes.length > 0 && (
                <ProductVariantsEditor
                  section={activeSection}
                  currentProductId={form.id}
                  sectionTypes={activeSectionTypes}
                  allProducts={allProducts}
                  variantDrafts={variantDrafts}
                  onChangeDrafts={setVariantDrafts}
                  onSelectAll={selectAllSectionVariants}
                  buildVariants={buildCompiledVariants}
                  onSaved={onSaved}
                />
              )}

              {activeSection === 'poster' && (
                <ProductSizesEditor
                  currentProductId={form.id}
                  allProducts={allProducts}
                  frameSizesLibrary={frameSizes}
                  sizeDrafts={sizeDrafts}
                  onChangeSizes={setSizeDrafts}
                  buildSizes={buildCompiledSizes}
                  onSaved={onSaved}
                />
              )}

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
            </div>
          )}

          {tab === 'images' && (
            <ImageUploader
              multiple
              maxImages={6}
              folder="products"
              label={
                activeSection === 'puzzle'
                  ? 'صور التصميم السداسي (الصورة المربعة 1:1 للسداسي توضع في الخانة الثانية أو الأولى)'
                  : 'صور المنتج (حتى 6 صور — اسحب للترتيب)'
              }
              ratioHint={
                activeSection === 'puzzle'
                  ? 'صورة مربعة 1:1 للسداسي'
                  : 'الموصى به: 1000 × 1000 بكسل (مربع 1:1، بحد أدنى 800 × 800)'
              }
              values={form.images || []}
              onChange={(images) => setForm({ ...form, images })}
            />
          )}

          {tab === 'pricing' && (
            activeSection === 'puzzle' ? (
              <div className="rounded-2xl border border-[#8ED8F8] bg-[#F7FBFE] p-4 text-center space-y-1">
                <p className="font-arabic text-sm font-bold text-[#1B5870]">
                  أسعار الإطارات السداسية تُدار من صفحة «إطارات سداسية»
                </p>
                <p className="font-arabic text-xs text-slate-600">
                  تصاميم الإطارات السداسية لا تحتاج إلى سعر فردي هنا — يتم احتساب السعر تلقائياً حسب السعر الموحد وعدد السداسيات.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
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
            )
          )}

          {tab === 'colors' && (
            <div className="space-y-4">
              <div>
                <p className="font-arabic text-xs font-bold text-[#1B5870] mb-2">اختيار سريع من باليت الألوان:</p>
                <div className="flex flex-wrap gap-2">
                  {palette.map((pal) => {
                    const selected = (form.colors || []).some((c) => c.name.toLowerCase() === pal.name.toLowerCase());
                    return (
                      <button
                        key={pal.name}
                        type="button"
                        onClick={() => togglePaletteColor(pal)}
                        className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs cursor-pointer ${
                          selected ? 'border-[#00AEEF] bg-[#EBF7FD] text-[#1B5870]' : 'border-slate-200 bg-white text-slate-700'
                        }`}
                      >
                        <span className="h-3.5 w-3.5 rounded-full border border-slate-300" style={{ backgroundColor: pal.hex }} />
                        <span className="font-arabic">{pal.name_ar}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2">
                <p className="font-arabic text-xs text-slate-700 font-bold">إضافة لون مخصص:</p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <input type="text" value={customColor.name_ar} onChange={(e) => setCustomColor({ ...customColor, name_ar: e.target.value })} placeholder="الاسم بالعربية (أحمر)" className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-arabic text-xs" />
                  <input type="text" dir="ltr" value={customColor.name} onChange={(e) => setCustomColor({ ...customColor, name: e.target.value })} placeholder="English (Red)" className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-latin text-xs" />
                  <div className="flex items-center gap-1.5">
                    <input type="color" value={customColor.hex} onChange={(e) => setCustomColor({ ...customColor, hex: e.target.value })} className="h-8 w-10 rounded border border-slate-200 cursor-pointer" />
                    <span dir="ltr" className="font-latin text-xs text-slate-500">{customColor.hex}</span>
                  </div>
                  <button type="button" onClick={addCustomColor} className="inline-flex items-center justify-center gap-1 rounded-lg bg-[#00AEEF] px-3 py-1.5 font-arabic text-xs text-white cursor-pointer">
                    <Plus className="h-3.5 w-3.5" />
                    <span>إضافة لون</span>
                  </button>
                </div>
              </div>

              {(form.colors || []).length > 0 && (
                <div className="space-y-2">
                  {(form.colors || []).map((col, idx) => (
                    <div key={`${col.name}-${idx}`} className="rounded-xl border border-slate-200 p-3 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="h-5 w-5 rounded-full border border-slate-300" style={{ backgroundColor: col.hex }} />
                          <span className="font-arabic text-xs font-bold text-slate-800">{col.name_ar}</span>
                          <span dir="ltr" className="font-latin text-xs text-slate-400">({col.name})</span>
                        </div>
                        <div className="flex items-center gap-3">
                          <label className="flex items-center gap-1.5 font-arabic text-xs text-slate-700 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={col.in_stock}
                              onChange={(e) => {
                                const next = [...(form.colors || [])];
                                next[idx] = { ...col, in_stock: e.target.checked };
                                setForm({ ...form, colors: next });
                              }}
                              className="h-4 w-4 accent-[#2DBE3C]"
                            />
                            متوفر
                          </label>
                          <button type="button" onClick={() => setForm({ ...form, colors: (form.colors || []).filter((_, i) => i !== idx) })} className="p-1 text-red-500 hover:bg-red-50 rounded cursor-pointer">
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                      <ImageUploader
                        folder="products"
                        label="صورة خاصة بهذا اللون (اختياري)"
                        ratioHint="الموصى به: 1000 × 1000 بكسل (1:1)"
                        value={col.image || ''}
                        onChange={(url) => {
                          const next = [...(form.colors || [])];
                          next[idx] = { ...col, image: url };
                          setForm({ ...form, colors: next });
                        }}
                      />
                    </div>
                  ))}

                  <button type="button" onClick={() => setShowBulkApply((v) => !v)} className="rounded-xl border border-[#8ED8F8] bg-[#EBF7FD] px-3 py-2 font-arabic text-xs text-[#1B5870] cursor-pointer">
                    تطبيق هذه الألوان على منتجات أخرى...
                  </button>

                  {showBulkApply && (
                    <div className="rounded-xl border border-slate-200 p-3 space-y-2 bg-slate-50">
                      <p className="font-arabic text-xs text-slate-600">اختر المنتجات المستهدفة:</p>
                      <div className="max-h-40 overflow-y-auto space-y-1">
                        {allProducts.filter((p) => p.id !== form.id).map((p) => (
                          <label key={p.id} className="flex items-center gap-2 text-xs cursor-pointer">
                            <input type="checkbox" checked={applyTargetIds.includes(p.id)} onChange={(e) => setApplyTargetIds((prev) => (e.target.checked ? [...prev, p.id] : prev.filter((x) => x !== p.id)))} />
                            <span dir="ltr" className="font-latin text-slate-800">{p.name}</span>
                          </label>
                        ))}
                      </div>
                      <button type="button" disabled={applyTargetIds.length === 0} onClick={handleApplyColorsToOthers} className="rounded-lg bg-[#00AEEF] px-3 py-1.5 font-arabic text-xs text-white disabled:opacity-50 cursor-pointer">
                        تطبيق ({applyTargetIds.length})
                      </button>
                    </div>
                  )}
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
