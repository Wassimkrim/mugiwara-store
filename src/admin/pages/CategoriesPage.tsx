import React, { useEffect, useMemo, useState } from 'react';
import { Copy, Edit3, Plus, Trash2 } from 'lucide-react';
import ConfirmDialog from '../components/ConfirmDialog';
import ImageUploader from '../components/ImageUploader';
import SortableList from '../components/SortableList';
import { useAdminToast } from '../components/Toast';
import { useAdminConfirm } from '../components/AdminConfirmDialog';
import {
  adminCloneCategoryRpc,
  deleteCategory,
  deleteSubFilter,
  upsertCategory,
  upsertSubFilter,
} from '../../services/adminService';
import type { Category, ProductSection, SubFilter } from '../../types/store';

interface CategoriesPageProps {
  categories: Category[];
  subFilters: SubFilter[];
  onRefresh: () => Promise<void>;
}

const SECTION_TABS: Array<{ key: ProductSection; label: string; slugPrefix: string }> = [
  { key: 'mugs', label: 'أكواب', slugPrefix: '' },
  { key: 'poster', label: 'إطار', slugPrefix: 'poster-' },
  { key: 'puzzle', label: 'إطارات سداسية', slugPrefix: 'puzzle-' },
];

export default function CategoriesPage({
  categories,
  subFilters,
  onRefresh,
}: CategoriesPageProps) {
  const { showToast } = useAdminToast();
  const [activeSection, setActiveSection] = useState<ProductSection>('mugs');
  const [form, setForm] = useState<Partial<Category>>({
    name: '',
    name_ar: '',
    slug: '',
    image_url: '',
    section: 'mugs',
    active: true,
  });
  const [saving, setSaving] = useState(false);
  const { confirmChange } = useAdminConfirm();
  const [cloningId, setCloningId] = useState<string | null>(null);
  const [cloneTargets, setCloneTargets] = useState<Record<string, ProductSection>>({});
  const [bulkText, setBulkText] = useState('');
  const [sfCatId, setSfCatId] = useState('');
  const [sfName, setSfName] = useState('');
  const [confirmCat, setConfirmCat] = useState<Category | null>(null);

  const countsBySection = useMemo(() => {
    const counts: Record<ProductSection, number> = { mugs: 0, poster: 0, puzzle: 0 };
    for (const c of categories) {
      const sec = (c.section as ProductSection) || 'mugs';
      if (sec in counts) counts[sec] += 1;
    }
    return counts;
  }, [categories]);

  const sectionCategories = useMemo(
    () =>
      categories
        .filter((c) => (c.section || 'mugs') === activeSection)
        .slice()
        .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0)),
    [categories, activeSection]
  );

  // Keep selected sub-filter category locked inside activeSection
  useEffect(() => {
    if (!sectionCategories.some((c) => c.id === sfCatId)) {
      setSfCatId(sectionCategories[0]?.id || '');
    }
  }, [sectionCategories, sfCatId]);

  const resetForm = (sec: ProductSection = activeSection) => {
    setForm({
      name: '',
      name_ar: '',
      slug: '',
      image_url: '',
      section: sec,
      active: true,
    });
  };

  const handleSelectSection = (sec: ProductSection) => {
    setActiveSection(sec);
    resetForm(sec);
    setSfName('');
  };

  const buildSlug = (rawSlug: string | undefined, name: string, sec: ProductSection) => {
    const trimmed = rawSlug?.trim();
    if (trimmed) return trimmed;
    const base = name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    const prefix = SECTION_TABS.find((t) => t.key === sec)?.slugPrefix || '';
    const safeBase = base || `cat-${Date.now()}`;
    return prefix && !safeBase.startsWith(prefix) ? `${prefix}${safeBase}` : safeBase;
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name?.trim()) return;
    const ok = await confirmChange({
      title: form.id ? 'تأكيد تعديل الصنف' : 'تأكيد إضافة صنف',
      message: form.id
        ? `هل تريد حفظ التعديلات على الصنف "${form.name.trim()}"؟`
        : `هل تريد إضافة الصنف الجديد "${form.name.trim()}"؟`,
    });
    if (!ok) return;
    const targetSec: ProductSection = activeSection;
    setSaving(true);
    try {
      const slug = buildSlug(form.slug, form.name, targetSec);
      await upsertCategory({
        ...form,
        section: targetSec,
        slug,
        sort_order: form.sort_order ?? sectionCategories.length + 1,
      });
      resetForm(targetSec);
      await onRefresh();
      showToast('success', 'تم حفظ الصنف');
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'تعذر حفظ الصنف');
    } finally {
      setSaving(false);
    }
  };

  const handleBulkAdd = async () => {
    const lines = bulkText
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) return;
    const ok = await confirmChange({
      title: 'تأكيد الإضافة المتعددة',
      message: `هل تريد إضافة ${lines.length} أصناف إلى قسم ${activeSectionLabel}؟`,
    });
    if (!ok) return;
    setSaving(true);
    try {
      for (let i = 0; i < lines.length; i++) {
        const [en, ar] = lines[i].split('|').map((s) => s.trim());
        const name = en || ar;
        const slug = buildSlug(undefined, `${name}-${i > 0 ? i : ''}`, activeSection);
        await upsertCategory({
          name,
          name_ar: ar || name,
          slug,
          section: activeSection,
          sort_order: sectionCategories.length + i + 1,
          active: true,
        });
      }
      setBulkText('');
      await onRefresh();
      showToast('success', `تمت إضافة ${lines.length} أصناف إلى قسم ${activeSectionLabel}`);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'تعذر الإضافة المتعددة');
    } finally {
      setSaving(false);
    }
  };

  const handleReorder = async (next: Category[]) => {
    const ok = await confirmChange({
      title: 'تأكيد تغيير الترتيب',
      message: 'هل تريد حفظ الترتيب الجديد للأصناف؟',
    });
    if (!ok) return;
    try {
      await Promise.all(
        next.map((c, idx) =>
          upsertCategory({ id: c.id, section: activeSection, sort_order: idx + 1 })
        )
      );
      await onRefresh();
      showToast('success', 'تم تحديث ترتيب الأصناف');
    } catch {
      showToast('error', 'تعذر حفظ الترتيب');
    }
  };

  const handleCloneCategory = async (cat: Category) => {
    const otherSections = SECTION_TABS.filter((t) => t.key !== activeSection);
    const targetSec = cloneTargets[cat.id] || otherSections[0].key;
    const targetLabel = SECTION_TABS.find((t) => t.key === targetSec)?.label || targetSec;
    const ok = await confirmChange({
      title: 'تأكيد نسخ الصنف',
      message: `هل تريد نسخ "${cat.name}" إلى قسم ${targetLabel}؟`,
    });
    if (!ok) return;
    setCloningId(cat.id);
    try {
      await adminCloneCategoryRpc(cat.id, targetSec);
      await onRefresh();
      showToast('success', `تم نسخ "${cat.name}" وأسماء الأنمي إلى قسم ${targetLabel} (بدون منتجات)`);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'تعذر نسخ الصنف');
    } finally {
      setCloningId(null);
    }
  };

  const handleAddSubFilter = async () => {
    const targetCat = sectionCategories.find((c) => c.id === sfCatId)?.id || sectionCategories[0]?.id;
    if (!targetCat || !sfName.trim()) return;
    const ok = await confirmChange({
      title: 'تأكيد إضافة تصنيف فرعي',
      message: `هل تريد إضافة التصنيف الفرعي "${sfName.trim()}"؟`,
    });
    if (!ok) return;
    try {
      await upsertSubFilter({
        category_id: targetCat,
        name: sfName.trim(),
        sort_order: subFilters.filter((s) => s.category_id === targetCat).length + 1,
      });
      setSfName('');
      await onRefresh();
      showToast('success', 'تمت إضافة التصنيف الفرعي');
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'تعذر الإضافة');
    }
  };

  const activeSectionLabel =
    SECTION_TABS.find((t) => t.key === activeSection)?.label || 'أكواب';
  const otherSections = SECTION_TABS.filter((t) => t.key !== activeSection);
  const effectiveSfCatId = sectionCategories.some((c) => c.id === sfCatId)
    ? sfCatId
    : sectionCategories[0]?.id || '';

  return (
    <div dir="rtl" className="space-y-6">
      <h2 className="font-arabic text-xl font-bold text-[#1B5870]">
        الأصناف والتصنيفات الفرعية — {activeSectionLabel} ({sectionCategories.length})
      </h2>

      {/* Section Tabs */}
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

      {/* Add / Edit Category (locked to activeSection) */}
      <form
        onSubmit={handleSave}
        className="rounded-2xl bg-white border border-slate-200 p-4 space-y-3"
      >
        <h3 className="font-arabic text-sm font-bold text-[#1B5870]">
          {form.id ? `تعديل (${activeSectionLabel}): ${form.name}` : `إضافة صنف جديد في قسم ${activeSectionLabel}`}
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input
            dir="ltr"
            type="text"
            placeholder="Name (EN) e.g. ANIME"
            value={form.name || ''}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className="rounded-xl border border-slate-200 px-3 py-2 font-latin text-sm"
          />
          <input
            type="text"
            placeholder="الاسم بالعربية (أنمي)"
            value={form.name_ar || ''}
            onChange={(e) => setForm({ ...form, name_ar: e.target.value })}
            className="rounded-xl border border-slate-200 px-3 py-2 font-arabic text-sm"
          />
          <input
            dir="ltr"
            type="text"
            placeholder={
              activeSection === 'mugs'
                ? 'Slug (anime)'
                : `Slug (${activeSection}-anime)`
            }
            value={form.slug || ''}
            onChange={(e) => setForm({ ...form, slug: e.target.value })}
            className="rounded-xl border border-slate-200 px-3 py-2 font-latin text-sm"
          />
        </div>

        <ImageUploader
          folder="categories"
          label="صورة الدائرة"
          ratioHint="الموصى به: 512 × 512 بكسل (مربع داخل إطار دائري 1:1)"
          value={form.image_url || ''}
          onChange={(image_url) => setForm({ ...form, image_url })}
        />

        <div className="flex items-center justify-between pt-1">
          <label className="flex items-center gap-2 font-arabic text-xs text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(form.active)}
              onChange={(e) => setForm({ ...form, active: e.target.checked })}
              className="h-4 w-4 accent-[#00AEEF]"
            />
            ظاهر في المتجر
          </label>
          <div className="flex gap-2">
            {form.id && (
              <button
                type="button"
                onClick={() => resetForm(activeSection)}
                className="rounded-xl border border-slate-200 px-3 py-2 font-arabic text-xs text-slate-600 cursor-pointer"
              >
                إلغاء
              </button>
            )}
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1 rounded-xl bg-[#00AEEF] px-4 py-2 font-arabic text-xs text-white cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>{form.id ? 'تحديث الصنف' : 'إضافة صنف'}</span>
            </button>
          </div>
        </div>
      </form>

      {/* Sortable Categories of activeSection */}
      {sectionCategories.length === 0 ? (
        <div className="rounded-2xl bg-white border border-dashed border-slate-200 p-8 text-center font-arabic text-xs text-slate-400">
          لا توجد أصناف في قسم {activeSectionLabel} بعد.
        </div>
      ) : (
        <SortableList
          items={sectionCategories}
          onReorder={handleReorder}
          renderItem={(cat) => {
            const targetCloneSec = cloneTargets[cat.id] || otherSections[0].key;
            return (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="h-10 w-10 rounded-full border border-slate-200 bg-[#00AEEF] overflow-hidden shrink-0">
                    {cat.image_url && (
                      <img src={cat.image_url} alt="" className="h-full w-full object-cover" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="font-latin text-xs font-bold text-[#1B5870] truncate">
                      {cat.name}{' '}
                      <span dir="ltr" className="text-[10px] font-normal text-slate-400">
                        /{cat.slug}
                      </span>
                    </p>
                    <p className="font-arabic text-[11px] text-slate-500">{cat.name_ar}</p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  {/* Clone to another section (copies image + anime names, NOT products) */}
                  <div className="flex items-center gap-1 rounded-lg bg-[#F7FBFE] border border-slate-200 px-1.5 py-0.5">
                    <select
                      value={targetCloneSec}
                      onChange={(e) =>
                        setCloneTargets((prev) => ({
                          ...prev,
                          [cat.id]: e.target.value as ProductSection,
                        }))
                      }
                      aria-label="القسم الهدف للنسخ"
                      className="bg-transparent font-arabic text-[11px] text-slate-600 focus:outline-none"
                    >
                      {otherSections.map((sec) => (
                        <option key={sec.key} value={sec.key}>
                          إلى: {sec.label}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={cloningId === cat.id}
                      onClick={() => handleCloneCategory(cat)}
                      title="نسخ الصنف والصورة وأسماء الأنمي إلى القسم المحدد (بدون منتجات)"
                      className="inline-flex items-center gap-1 rounded-md bg-[#EBF7FD] px-2 py-1 font-arabic text-[11px] text-[#1B5870] hover:bg-[#D9F1FC] cursor-pointer disabled:opacity-50"
                    >
                      <Copy className="h-3 w-3 text-[#00AEEF]" />
                      <span>{cloningId === cat.id ? 'جاري...' : 'نسخ للقسم'}</span>
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => setForm(cat)}
                    className="p-1.5 rounded-lg bg-slate-100 text-slate-700 cursor-pointer"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmCat(cat)}
                    className="p-1.5 rounded-lg bg-red-50 text-red-600 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          }}
        />
      )}

      {/* Quick Multi-Add into activeSection */}
      <div className="rounded-2xl bg-white border border-slate-200 p-4 space-y-2">
        <h3 className="font-arabic text-sm font-bold text-[#1B5870]">
          إضافة متعددة سريعة لقسم {activeSectionLabel} (سطر لكل صنف)
        </h3>
        <textarea
          rows={3}
          value={bulkText}
          onChange={(e) => setBulkText(e.target.value)}
          placeholder={'مثال:\nONE PIECE | ون بيس\nNARUTO | ناروتو'}
          className="w-full rounded-xl border border-slate-200 p-2.5 font-arabic text-xs"
        />
        <button
          type="button"
          disabled={saving || !bulkText.trim()}
          onClick={handleBulkAdd}
          className="rounded-xl bg-[#1B5870] px-4 py-2 font-arabic text-xs text-white disabled:opacity-50 cursor-pointer"
        >
          إضافة الكل إلى {activeSectionLabel}
        </button>
      </div>

      {/* Sub-filters CRUD (strictly for categories inside activeSection) */}
      <div className="rounded-2xl bg-white border border-slate-200 p-4 space-y-3">
        <h3 className="font-arabic text-sm font-bold text-[#1B5870]">
          التصنيفات الفرعية / أسماء الأنمي ({activeSectionLabel})
        </h3>
        {sectionCategories.length === 0 ? (
          <p className="font-arabic text-xs text-slate-400">
            أضف صنفاً أولاً في قسم {activeSectionLabel} لتتمكن من إضافة تصنيفات فرعية له.
          </p>
        ) : (
          <>
            <div className="flex flex-wrap gap-2">
              <select
                value={effectiveSfCatId}
                onChange={(e) => setSfCatId(e.target.value)}
                className="rounded-xl border border-slate-200 px-3 py-2 font-arabic text-xs"
              >
                {sectionCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.name_ar})
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={sfName}
                onChange={(e) => setSfName(e.target.value)}
                placeholder="اسم التصنيف الفرعي (مثال: ONE PIECE)"
                className="flex-1 min-w-[160px] rounded-xl border border-slate-200 px-3 py-2 font-latin text-xs"
              />
              <button
                type="button"
                onClick={handleAddSubFilter}
                className="rounded-xl bg-[#00AEEF] px-4 py-2 font-arabic text-xs text-white cursor-pointer"
              >
                إضافة
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {subFilters
                .filter((sf) => sf.category_id === effectiveSfCatId)
                .map((sf) => (
                  <span
                    key={sf.id}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#EBF7FD] border border-[#8ED8F8] px-3 py-1 font-latin text-xs text-[#1B5870]"
                  >
                    <span>{sf.name}</span>
                    <button
                      type="button"
                      onClick={async () => {
                        await deleteSubFilter(sf.id);
                        await onRefresh();
                        showToast('success', 'تم حذف التصنيف الفرعي');
                      }}
                      className="text-red-500 hover:text-red-700 cursor-pointer"
                    >
                      ×
                    </button>
                  </span>
                ))}
            </div>
          </>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(confirmCat)}
        message={`هل تريد حذف الصنف "${confirmCat?.name || ''}"؟`}
        confirmLabel="حذف"
        onCancel={() => setConfirmCat(null)}
        onConfirm={async () => {
          if (!confirmCat) return;
          await deleteCategory(confirmCat.id);
          setConfirmCat(null);
          await onRefresh();
          showToast('success', 'تم حذف الصنف');
        }}
      />
    </div>
  );
}
