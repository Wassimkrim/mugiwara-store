import React, { useState } from 'react';
import { Edit3, Info, Plus, Trash2 } from 'lucide-react';
import ConfirmDialog from '../components/ConfirmDialog';
import ImageUploader from '../components/ImageUploader';
import SortableList from '../components/SortableList';
import { useAdminToast } from '../components/Toast';
import { deleteProductType, upsertProductType } from '../../services/adminService';
import type { ProductType } from '../../types/store';

interface ProductTypesPageProps {
  productTypes: ProductType[];
  onRefresh: () => Promise<void>;
}

export default function ProductTypesPage({
  productTypes,
  onRefresh,
}: ProductTypesPageProps) {
  const { showToast } = useAdminToast();
  const [form, setForm] = useState<Partial<ProductType>>({
    name: '',
    name_ar: '',
    image_url: '',
    section: 'mugs',
    active: true,
  });
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ProductType | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name?.trim()) return;
    setSaving(true);
    try {
      await upsertProductType({
        ...form,
        section: 'mugs',
        sort_order: form.sort_order ?? productTypes.length + 1,
      });
      setForm({ name: '', name_ar: '', image_url: '', section: 'mugs', active: true });
      await onRefresh();
      showToast('success', 'تم حفظ نوع الكوب');
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'تعذر الحفظ');
    } finally {
      setSaving(false);
    }
  };

  const handleReorder = async (next: ProductType[]) => {
    try {
      await Promise.all(next.map((t, idx) => upsertProductType({ id: t.id, sort_order: idx + 1 })));
      await onRefresh();
      showToast('success', 'تم حفظ الترتيب');
    } catch {
      showToast('error', 'تعذر حفظ الترتيب');
    }
  };

  return (
    <div dir="rtl" className="space-y-5">
      <h2 className="font-arabic text-xl font-bold text-[#1B5870]">
        أنواع الأكواب ({productTypes.length})
      </h2>

      <div className="flex items-center gap-2 rounded-xl bg-[#EBF7FD] border border-[#8ED8F8] px-3.5 py-2.5 text-[#1B5870]">
        <Info className="h-4 w-4 text-[#00AEEF] shrink-0" />
        <p className="font-arabic text-xs font-bold">
          هذا الصف يظهر في قسم الأكواب فقط (MUG / MUG MAGIC / MUG MAGIC 2 PHASES).
        </p>
      </div>

      <form onSubmit={handleSave} className="rounded-2xl bg-white border border-slate-200 p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input
            dir="ltr"
            type="text"
            placeholder="Name (EN) e.g. MUG MAGIC"
            value={form.name || ''}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className="rounded-xl border border-slate-200 px-3 py-2 font-latin text-sm"
          />
          <input
            type="text"
            placeholder="الاسم بالعربية (كوب سحري)"
            value={form.name_ar || ''}
            onChange={(e) => setForm({ ...form, name_ar: e.target.value })}
            className="rounded-xl border border-slate-200 px-3 py-2 font-arabic text-sm"
          />
        </div>

        <ImageUploader
          folder="types"
          label="صورة البطاقة"
          ratioHint="الموصى به: 1000 × 1000 أو 1000 × 800 بكسل (المنتج في المنتصف)"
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
            مفعل
          </label>
          <div className="flex gap-2">
            {form.id && (
              <button
                type="button"
                onClick={() => setForm({ name: '', name_ar: '', image_url: '', section: 'mugs', active: true })}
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
              <span>{form.id ? 'تحديث' : 'إضافة نوع'}</span>
            </button>
          </div>
        </div>
      </form>

      <SortableList
        items={productTypes}
        onReorder={handleReorder}
        renderItem={(pt) => (
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="h-11 w-11 rounded-xl bg-black overflow-hidden shrink-0">
                {pt.image_url && <img src={pt.image_url} alt="" className="h-full w-full object-cover" />}
              </div>
              <div className="min-w-0">
                <p className="font-latin text-xs font-bold text-[#1B5870] truncate">{pt.name}</p>
                <p className="font-arabic text-[11px] text-slate-500">{pt.name_ar}</p>
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button type="button" onClick={() => setForm(pt)} className="p-1.5 rounded-lg bg-slate-100 text-slate-700 cursor-pointer">
                <Edit3 className="h-3.5 w-3.5" />
              </button>
              <button type="button" onClick={() => setDeleteTarget(pt)} className="p-1.5 rounded-lg bg-red-50 text-red-600 cursor-pointer">
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        message={`هل تريد حذف "${deleteTarget?.name || ''}"؟`}
        confirmLabel="حذف"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (!deleteTarget) return;
          await deleteProductType(deleteTarget.id);
          setDeleteTarget(null);
          await onRefresh();
          showToast('success', 'تم الحذف');
        }}
      />
    </div>
  );
}
