import React, { useState } from 'react';
import { Edit3, Eye, EyeOff, Plus, Trash2 } from 'lucide-react';
import ConfirmDialog from '../components/ConfirmDialog';
import ImageUploader from '../components/ImageUploader';
import SortableList from '../components/SortableList';
import { useAdminToast } from '../components/Toast';
import { useAdminConfirm } from '../components/AdminConfirmDialog';
import { deleteSection, upsertSection } from '../../services/adminService';
import type { SectionItem } from '../../types/store';

interface SectionsPageProps {
  sections: SectionItem[];
  onRefresh: () => Promise<void>;
}

export default function SectionsPage({ sections, onRefresh }: SectionsPageProps) {
  const { showToast } = useAdminToast();
  const { confirmChange } = useAdminConfirm();
  const [form, setForm] = useState<Partial<SectionItem>>({
    title_en: '',
    title_ar: '',
    slug: '',
    link: '',
    image_url: '',
    active: true,
  });
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<SectionItem | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title_en?.trim()) return;
    const ok = await confirmChange({
      title: form.id ? 'تأكيد تعديل القسم' : 'تأكيد إضافة قسم',
      message: form.id
        ? `هل تريد حفظ التعديلات على "${form.title_en.trim()}"؟`
        : `هل تريد إضافة القسم "${form.title_en.trim()}"؟`,
    });
    if (!ok) return;
    setSaving(true);
    try {
      const slug =
        form.slug?.trim() ||
        form.title_en.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-');
      await upsertSection({
        ...form,
        slug,
        link: form.link?.trim() || `/section/${slug}`,
        sort_order: form.sort_order ?? sections.length + 1,
      });
      setForm({ title_en: '', title_ar: '', slug: '', link: '', image_url: '', active: true });
      await onRefresh();
      showToast('success', 'تم حفظ القسم بنجاح');
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'تعذر حفظ القسم');
    } finally {
      setSaving(false);
    }
  };

  const handleReorder = async (next: SectionItem[]) => {
    const ok = await confirmChange({
      title: 'تأكيد تغيير الترتيب',
      message: 'هل تريد حفظ الترتيب الجديد لبطاقات الأقسام؟',
    });
    if (!ok) return;
    try {
      await Promise.all(next.map((s, idx) => upsertSection({ id: s.id, sort_order: idx + 1 })));
      await onRefresh();
      showToast('success', 'تم تحديث ترتيب الأقسام');
    } catch {
      showToast('error', 'تعذر حفظ الترتيب');
    }
  };

  return (
    <div dir="rtl" className="space-y-5">
      <div>
        <h2 className="font-arabic text-xl font-bold text-[#1B5870]">
          بطاقات الأقسام ({sections.length})
        </h2>
        <p className="font-arabic text-xs text-slate-500 mt-0.5">
          تتحكم في البطاقات الأربع الرئيسية بالصفحة الأولى + البطاقات الثلاث السفلية في صفحات المتجر.
        </p>
      </div>

      <form onSubmit={handleSave} className="rounded-2xl bg-white border border-slate-200 p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <input
            dir="ltr"
            type="text"
            placeholder="Title (EN) e.g. MUGS"
            value={form.title_en || ''}
            onChange={(e) => setForm({ ...form, title_en: e.target.value })}
            className="rounded-xl border border-slate-200 px-3 py-2 font-latin text-sm"
          />
          <input
            type="text"
            placeholder="العنوان بالعربية (أكواب)"
            value={form.title_ar || ''}
            onChange={(e) => setForm({ ...form, title_ar: e.target.value })}
            className="rounded-xl border border-slate-200 px-3 py-2 font-arabic text-sm"
          />
          <input
            dir="ltr"
            type="text"
            placeholder="Slug (mugs, poster, puzzle, custom-order)"
            value={form.slug || ''}
            onChange={(e) => setForm({ ...form, slug: e.target.value })}
            className="rounded-xl border border-slate-200 px-3 py-2 font-latin text-sm"
          />
          <input
            dir="ltr"
            type="text"
            placeholder="Link (/mugs)"
            value={form.link || ''}
            onChange={(e) => setForm({ ...form, link: e.target.value })}
            className="rounded-xl border border-slate-200 px-3 py-2 font-latin text-sm"
          />
        </div>

        <ImageUploader
          folder="sections"
          label="صورة بطاقة القسم"
          ratioHint="الموصى به: 1280 × 720 بكسل (نسبة أفقية 16:9)"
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
                onClick={() => setForm({ title_en: '', title_ar: '', slug: '', link: '', image_url: '', active: true })}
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
              <span>{form.id ? 'تحديث القسم' : 'إضافة قسم'}</span>
            </button>
          </div>
        </div>
      </form>

      <SortableList
        items={sections}
        onReorder={handleReorder}
        renderItem={(sec) => (
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-3 min-w-0">
              <div className="h-12 w-20 rounded-xl bg-black overflow-hidden shrink-0">
                {sec.image_url && <img src={sec.image_url} alt="" className="h-full w-full object-cover" />}
              </div>
              <div className="min-w-0">
                <p className="font-latin text-xs font-bold text-[#1B5870] truncate">
                  {sec.title_en} <span className="font-arabic text-slate-500">({sec.title_ar})</span>
                </p>
                <p dir="ltr" className="font-latin text-[11px] text-slate-400 truncate text-right">
                  {sec.link}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={async () => {
                  await upsertSection({ id: sec.id, active: !sec.active });
                  await onRefresh();
                }}
                className={`p-1.5 rounded-lg cursor-pointer ${sec.active ? 'bg-[#EBF7FD] text-[#00AEEF]' : 'bg-slate-100 text-slate-400'}`}
                title={sec.active ? 'إخفاء' : 'إظهار'}
              >
                {sec.active ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
              </button>
              <button type="button" onClick={() => setForm(sec)} className="p-1.5 rounded-lg bg-slate-100 text-slate-700 cursor-pointer">
                <Edit3 className="h-3.5 w-3.5" />
              </button>
              <button type="button" onClick={() => setDeleteTarget(sec)} className="p-1.5 rounded-lg bg-red-50 text-red-600 cursor-pointer">
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        message={`هل تريد حذف بطاقة القسم "${deleteTarget?.title_en || ''}"؟`}
        confirmLabel="حذف"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (!deleteTarget) return;
          await deleteSection(deleteTarget.id);
          setDeleteTarget(null);
          await onRefresh();
          showToast('success', 'تم حذف القسم');
        }}
      />
    </div>
  );
}
