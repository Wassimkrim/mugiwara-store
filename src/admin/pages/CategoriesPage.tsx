import React, { useState } from 'react';
import { Edit3, Plus, Trash2 } from 'lucide-react';
import ConfirmDialog from '../components/ConfirmDialog';
import ImageUploader from '../components/ImageUploader';
import SortableList from '../components/SortableList';
import { useAdminToast } from '../components/Toast';
import {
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

export default function CategoriesPage({
  categories,
  subFilters,
  onRefresh,
}: CategoriesPageProps) {
  const { showToast } = useAdminToast();
  const [form, setForm] = useState<Partial<Category>>({
    name: '',
    name_ar: '',
    slug: '',
    image_url: '',
    section: 'mugs',
    active: true,
  });
  const [saving, setSaving] = useState(false);
  const [bulkText, setBulkText] = useState('');
  const [sfCatId, setSfCatId] = useState(categories[0]?.id || '');
  const [sfName, setSfName] = useState('');
  const [confirmCat, setConfirmCat] = useState<Category | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name?.trim()) return;
    setSaving(true);
    try {
      const slug =
        form.slug?.trim() ||
        form.name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-');
      await upsertCategory({
        ...form,
        slug,
        sort_order: form.sort_order ?? categories.length + 1,
      });
      setForm({ name: '', name_ar: '', slug: '', image_url: '', section: 'mugs', active: true });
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
    setSaving(true);
    try {
      for (let i = 0; i < lines.length; i++) {
        const [en, ar] = lines[i].split('|').map((s) => s.trim());
        const name = en || ar;
        const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-') || `cat-${Date.now()}-${i}`;
        await upsertCategory({
          name,
          name_ar: ar || name,
          slug,
          section: 'mugs',
          sort_order: categories.length + i + 1,
          active: true,
        });
      }
      setBulkText('');
      await onRefresh();
      showToast('success', `تمت إضافة ${lines.length} أصناف`);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'تعذر الإضافة المتعددة');
    } finally {
      setSaving(false);
    }
  };

  const handleReorder = async (next: Category[]) => {
    try {
      await Promise.all(next.map((c, idx) => upsertCategory({ id: c.id, sort_order: idx + 1 })));
      await onRefresh();
      showToast('success', 'تم تحديث ترتيب الأصناف');
    } catch {
      showToast('error', 'تعذر حفظ الترتيب');
    }
  };

  const handleAddSubFilter = async () => {
    const targetCat = sfCatId || categories[0]?.id;
    if (!targetCat || !sfName.trim()) return;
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

  return (
    <div dir="rtl" className="space-y-6">
      <h2 className="font-arabic text-xl font-bold text-[#1B5870]">
        الأصناف والتصنيفات الفرعية ({categories.length})
      </h2>

      {/* Add / Edit Category */}
      <form onSubmit={handleSave} className="rounded-2xl bg-white border border-slate-200 p-4 space-y-3">
        <h3 className="font-arabic text-sm font-bold text-[#1B5870]">
          {form.id ? `تعديل: ${form.name}` : 'إضافة صنف جديد'}
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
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
            placeholder="Slug (anime)"
            value={form.slug || ''}
            onChange={(e) => setForm({ ...form, slug: e.target.value })}
            className="rounded-xl border border-slate-200 px-3 py-2 font-latin text-sm"
          />
          <select
            value={form.section || 'mugs'}
            onChange={(e) => setForm({ ...form, section: e.target.value as ProductSection })}
            className="rounded-xl border border-slate-200 px-3 py-2 font-arabic text-sm"
          >
            <option value="mugs">أكواب (MUGS)</option>
            <option value="poster">إطار (POSTER)</option>
            <option value="puzzle">إطارات سداسية (PUZZLE)</option>
          </select>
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
                onClick={() => setForm({ name: '', name_ar: '', slug: '', image_url: '', section: 'mugs', active: true })}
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

      {/* Sortable Categories */}
      <SortableList
        items={categories}
        onReorder={handleReorder}
        renderItem={(cat) => (
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="h-10 w-10 rounded-full border border-slate-200 bg-[#00AEEF] overflow-hidden shrink-0">
                {cat.image_url && <img src={cat.image_url} alt="" className="h-full w-full object-cover" />}
              </div>
              <div className="min-w-0">
                <p className="font-latin text-xs font-bold text-[#1B5870] truncate">{cat.name}</p>
                <p className="font-arabic text-[11px] text-slate-500">{cat.name_ar}</p>
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button type="button" onClick={() => setForm(cat)} className="p-1.5 rounded-lg bg-slate-100 text-slate-700 cursor-pointer">
                <Edit3 className="h-3.5 w-3.5" />
              </button>
              <button type="button" onClick={() => setConfirmCat(cat)} className="p-1.5 rounded-lg bg-red-50 text-red-600 cursor-pointer">
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      />

      {/* Quick Multi-Add */}
      <div className="rounded-2xl bg-white border border-slate-200 p-4 space-y-2">
        <h3 className="font-arabic text-sm font-bold text-[#1B5870]">إضافة متعددة سريعة (سطر لكل صنف)</h3>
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
          إضافة الكل دفعة واحدة
        </button>
      </div>

      {/* Sub-filters CRUD */}
      <div className="rounded-2xl bg-white border border-slate-200 p-4 space-y-3">
        <h3 className="font-arabic text-sm font-bold text-[#1B5870]">التصنيفات الفرعية (شريط الأسماء داخل الصنف)</h3>
        <div className="flex flex-wrap gap-2">
          <select
            value={sfCatId || categories[0]?.id || ''}
            onChange={(e) => setSfCatId(e.target.value)}
            className="rounded-xl border border-slate-200 px-3 py-2 font-arabic text-xs"
          >
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name} ({c.name_ar})</option>)}
          </select>
          <input
            type="text"
            value={sfName}
            onChange={(e) => setSfName(e.target.value)}
            placeholder="اسم التصنيف الفرعي (مثال: ONE PIECE)"
            className="flex-1 min-w-[160px] rounded-xl border border-slate-200 px-3 py-2 font-latin text-xs"
          />
          <button type="button" onClick={handleAddSubFilter} className="rounded-xl bg-[#00AEEF] px-4 py-2 font-arabic text-xs text-white cursor-pointer">
            إضافة
          </button>
        </div>
        <div className="flex flex-wrap gap-2">
          {subFilters
            .filter((sf) => sf.category_id === (sfCatId || categories[0]?.id))
            .map((sf) => (
              <span key={sf.id} className="inline-flex items-center gap-1.5 rounded-full bg-[#EBF7FD] border border-[#8ED8F8] px-3 py-1 font-latin text-xs text-[#1B5870]">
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
