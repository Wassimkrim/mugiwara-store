import React, { useMemo, useState } from 'react';
import { Edit3, Info, Plus, Trash2 } from 'lucide-react';
import ConfirmDialog from '../components/ConfirmDialog';
import ImageUploader from '../components/ImageUploader';
import SortableList from '../components/SortableList';
import { useAdminToast } from '../components/Toast';
import { useAdminConfirm } from '../components/AdminConfirmDialog';
import { deleteProductType, upsertProductType } from '../../services/adminService';
import type { ProductSection, ProductType } from '../../types/store';

interface ProductTypesPageProps {
  productTypes: ProductType[];
  onRefresh: () => Promise<void>;
}

export default function ProductTypesPage({
  productTypes,
  onRefresh,
}: ProductTypesPageProps) {
  const { showToast } = useAdminToast();
  const { confirmChange } = useAdminConfirm();
  const [activeSection, setActiveSection] = useState<ProductSection>('mugs');
  const [form, setForm] = useState<Partial<ProductType>>({
    name: '',
    name_ar: '',
    image_url: '',
    section: 'mugs',
    active: true,
  });
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ProductType | null>(null);

  const visibleTypes = useMemo(
    () =>
      productTypes
        .filter((pt) => pt.section === activeSection)
        .slice()
        .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0)),
    [productTypes, activeSection]
  );

  const resetForm = (sec: ProductSection = activeSection) => {
    setForm({ name: '', name_ar: '', image_url: '', section: sec, active: true });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name?.trim()) return;
    const ok = await confirmChange({
      title: form.id ? 'تأكيد تعديل النوع' : 'تأكيد إضافة نوع',
      message: form.id
        ? `هل تريد حفظ التعديلات على "${form.name.trim()}"؟`
        : `هل تريد إضافة النوع الجديد "${form.name.trim()}"؟`,
    });
    if (!ok) return;
    const targetSection: ProductSection =
      form.section === 'poster' || form.section === 'puzzle' || form.section === 'mugs'
        ? form.section
        : activeSection;
    setSaving(true);
    try {
      await upsertProductType({
        ...form,
        section: targetSection,
        sort_order: form.sort_order ?? productTypes.length + 1,
      });
      setActiveSection(targetSection);
      resetForm(targetSection);
      await onRefresh();
      showToast('success', 'تم حفظ نوع المنتج');
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'تعذر الحفظ');
    } finally {
      setSaving(false);
    }
  };

  const handleReorder = async (next: ProductType[]) => {
    const ok = await confirmChange({
      title: 'تأكيد تغيير الترتيب',
      message: 'هل تريد حفظ الترتيب الجديد لأنواع المنتجات؟',
    });
    if (!ok) return;
    try {
      await Promise.all(next.map((t, idx) => upsertProductType({ id: t.id, sort_order: idx + 1 })));
      await onRefresh();
      showToast('success', 'تم حفظ الترتيب');
    } catch {
      showToast('error', 'تعذر حفظ الترتيب');
    }
  };

  const currentSectionForNote: ProductSection =
    form.section === 'poster' || form.section === 'puzzle' || form.section === 'mugs'
      ? form.section
      : activeSection;

  const sectionLabel = (sec: ProductSection) =>
    sec === 'poster' ? 'إطار' : sec === 'puzzle' ? 'إطارات سداسية' : 'أكواب';

  return (
    <div dir="rtl" className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-arabic text-xl font-bold text-[#1B5870]">
          أنواع المنتجات ({productTypes.length})
        </h2>

        <div className="flex flex-wrap items-center gap-1.5 rounded-xl bg-white border border-slate-200 p-1">
          {([
            { id: 'mugs' as const, label: 'أكواب' },
            { id: 'poster' as const, label: 'إطار' },
            { id: 'puzzle' as const, label: 'إطارات سداسية' },
          ]).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setActiveSection(tab.id);
                if (!form.id) setForm((prev) => ({ ...prev, section: tab.id }));
              }}
              className={`rounded-lg px-3 py-1.5 font-arabic text-xs cursor-pointer transition ${
                activeSection === tab.id
                  ? 'bg-[#00AEEF] text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {tab.label} ({productTypes.filter((t) => t.section === tab.id).length})
            </button>
          ))}
        </div>
      </div>

      <div className="flex items-center gap-2 rounded-xl bg-[#EBF7FD] border border-[#8ED8F8] px-3.5 py-2.5 text-[#1B5870]">
        <Info className="h-4 w-4 text-[#00AEEF] shrink-0" />
        <p className="font-arabic text-xs font-bold">
          {currentSectionForNote === 'poster'
            ? 'أنواع قسم الإطارات (مثلاً: 1 FRAME / 3 FRAME / 4 FRAME) — وتُربط صور كل نوع من داخل المنتج.'
            : currentSectionForNote === 'puzzle'
            ? 'أنواع قسم الإطارات السداسية (مثلاً: لاصق / مغناطيسي / طقم جداري) — وتظهر في صفحة كل منتج مع صورها.'
            : 'أنواع قسم الأكواب (MUG SIMPLE / MUG MAGIC / MUG MAGIC 2 PHASES) — وتظهر في صفحة كل كوب مع صورها.'}
        </p>
      </div>

      <form onSubmit={handleSave} className="rounded-2xl bg-white border border-slate-200 p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input
            dir="auto"
            type="text"
            placeholder={
              currentSectionForNote === 'poster'
                ? 'Name e.g. 1 FRAME'
                : currentSectionForNote === 'puzzle'
                ? 'Name e.g. MAGNETIC HEX'
                : 'Name e.g. MUG MAGIC'
            }
            value={form.name || ''}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className="rounded-xl border border-slate-200 px-3 py-2 font-latin text-sm"
          />
          <input
            type="text"
            placeholder={
              currentSectionForNote === 'poster'
                ? 'الاسم بالعربية (إطار واحد)'
                : currentSectionForNote === 'puzzle'
                ? 'الاسم بالعربية (سداسي مغناطيسي)'
                : 'الاسم بالعربية (كوب سحري)'
            }
            value={form.name_ar || ''}
            onChange={(e) => setForm({ ...form, name_ar: e.target.value })}
            className="rounded-xl border border-slate-200 px-3 py-2 font-arabic text-sm"
          />
          <select
            value={currentSectionForNote}
            onChange={(e) => {
              const sec = e.target.value as ProductSection;
              setForm({ ...form, section: sec });
              setActiveSection(sec);
            }}
            className="rounded-xl border border-slate-200 px-3 py-2 font-arabic text-sm"
          >
            <option value="mugs">أكواب (MUGS)</option>
            <option value="poster">إطار (FRAME)</option>
            <option value="puzzle">إطارات سداسية (PUZZLE)</option>
          </select>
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
                onClick={() => resetForm()}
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
        items={visibleTypes}
        onReorder={handleReorder}
        renderItem={(pt) => (
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="h-11 w-11 rounded-xl bg-black overflow-hidden shrink-0">
                {pt.image_url && <img src={pt.image_url} alt="" className="h-full w-full object-cover" />}
              </div>
              <div className="min-w-0">
                <p className="font-latin text-xs font-bold text-[#1B5870] truncate">{pt.name}</p>
                <p className="font-arabic text-[11px] text-slate-500">
                  {pt.name_ar} · {sectionLabel(pt.section)}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setForm(pt);
                  setActiveSection(pt.section);
                }}
                className="p-1.5 rounded-lg bg-slate-100 text-slate-700 cursor-pointer"
              >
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
