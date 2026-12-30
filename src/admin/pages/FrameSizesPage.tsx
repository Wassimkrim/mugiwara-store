import React, { useEffect, useState } from 'react';
import { Check, Edit3, Info, Layers, Plus, Ruler, Trash2, X } from 'lucide-react';
import ConfirmDialog from '../components/ConfirmDialog';
import SortableList from '../components/SortableList';
import { useAdminToast } from '../components/Toast';
import { useAdminConfirm } from '../components/AdminConfirmDialog';
import { bulkUpdateProductSize, saveFrameSizes } from '../../services/adminService';
import type { Product, ProductSection, StoreSettings } from '../../types/store';

interface FrameSizesPageProps {
  products: Product[];
  settings: StoreSettings;
  onRefresh: () => Promise<void>;
}

interface SizeItem {
  id: string;
  name: string;
}

const SECTION_LABELS: Record<ProductSection, string> = {
  poster: 'الإطارات',
  puzzle: 'الإطارات السداسية',
  mugs: 'الأكواب',
};

export default function FrameSizesPage({
  products,
  settings,
  onRefresh,
}: FrameSizesPageProps) {
  const { showToast } = useAdminToast();
  const { confirmChange } = useAdminConfirm();
  const [sizes, setSizes] = useState<string[]>(() => settings.frame_sizes || []);
  const [newSize, setNewSize] = useState('');
  const [targetSection, setTargetSection] = useState<ProductSection>('poster');
  const [editingIdx, setEditingIdx] = useState<number | null>(null);
  const [editingVal, setEditingVal] = useState('');
  const [saving, setSaving] = useState(false);
  const [deleteIdx, setDeleteIdx] = useState<number | null>(null);
  const [applyAllSize, setApplyAllSize] = useState<string | null>(null);

  useEffect(() => {
    setSizes(settings.frame_sizes || []);
  }, [settings.frame_sizes]);

  const persistSizes = async (next: string[], successMsg: string) => {
    setSaving(true);
    try {
      await saveFrameSizes(next);
      setSizes(next);
      await onRefresh();
      showToast('success', successMsg);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'تعذر الحفظ');
    } finally {
      setSaving(false);
    }
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newSize.trim();
    if (!clean) return;
    if (sizes.some((s) => s.toLowerCase() === clean.toLowerCase())) {
      showToast('error', 'هذا المتغير موجود مسبقاً');
      return;
    }
    const ok = await confirmChange({
      title: 'تأكيد إضافة متغير',
      message: `هل تريد إضافة "${clean}" إلى قائمة المقاسات والمتغيرات؟`,
    });
    if (!ok) return;
    setNewSize('');
    await persistSizes([...sizes, clean], 'تمت إضافة المتغير إلى المكتبة');
  };

  const handleSaveEdit = async (idx: number) => {
    const clean = editingVal.trim();
    if (!clean) {
      showToast('error', 'يرجى إدخال اسم المتغير');
      return;
    }
    if (sizes.some((s, i) => i !== idx && s.toLowerCase() === clean.toLowerCase())) {
      showToast('error', 'هذا المتغير موجود مسبقاً');
      return;
    }
    const ok = await confirmChange({
      title: 'تأكيد تعديل المتغير',
      message: `هل تريد تغيير "${sizes[idx]}" إلى "${clean}"؟`,
    });
    if (!ok) return;
    const next = sizes.map((s, i) => (i === idx ? clean : s));
    setEditingIdx(null);
    await persistSizes(next, 'تم تحديث المتغير');
  };

  const sortableItems: SizeItem[] = sizes.map((name, idx) => ({
    id: `${idx}-${name}`,
    name,
  }));

  const targetSectionIds = products
    .filter((p) => p.section === targetSection)
    .map((p) => p.id);

  return (
    <div dir="rtl" className="space-y-5 max-w-3xl">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Ruler className="h-5 w-5 text-[#00AEEF]" />
          <h2 className="font-arabic text-xl font-bold text-[#1B5870]">
            مكتبة المقاسات والمتغيرات ({sizes.length})
          </h2>
        </div>

        <div className="flex items-center gap-1 rounded-xl bg-white border border-slate-200 p-1">
          {(['poster', 'puzzle', 'mugs'] as const).map((sec) => (
            <button
              key={sec}
              type="button"
              onClick={() => setTargetSection(sec)}
              className={`rounded-lg px-2.5 py-1 font-arabic text-xs cursor-pointer transition ${
                targetSection === sec
                  ? 'bg-[#00AEEF] text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {SECTION_LABELS[sec]}
            </button>
          ))}
        </div>
      </div>

      <div className="flex items-center gap-2 rounded-xl bg-[#EBF7FD] border border-[#8ED8F8] px-3.5 py-2.5 text-[#1B5870]">
        <Info className="h-4 w-4 text-[#00AEEF] shrink-0" />
        <p className="font-arabic text-xs font-bold">
          أضف أحجاماً أو نصوصاً أو أرقاماً هنا (مثل 30x40 cm أو 5 قطع أو كتابة مخصصة) لاستخدامها بسرعة في الإطارات والإطارات السداسية والأكواب.
        </p>
      </div>

      <form onSubmit={handleAdd} className="rounded-2xl bg-white border border-slate-200 p-4 flex flex-wrap gap-2.5">
        <input
          dir="auto"
          type="text"
          value={newSize}
          onChange={(e) => setNewSize(e.target.value)}
          placeholder="مثال: 30x40 cm أو 5 قطع أو كتابة مخصصة"
          className="flex-1 min-w-[180px] rounded-xl border border-slate-200 px-3 py-2 font-latin text-sm"
        />
        <button
          type="submit"
          disabled={saving || !newSize.trim()}
          className="inline-flex items-center gap-1 rounded-xl bg-[#00AEEF] px-4 py-2 font-arabic text-xs text-white disabled:opacity-50 cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          <span>إضافة</span>
        </button>
      </form>

      {sizes.length === 0 ? (
        <div className="rounded-2xl bg-white border border-slate-200 p-8 text-center">
          <p className="font-arabic text-sm text-slate-500">لا توجد متغيرات محفوظة في المكتبة حالياً</p>
        </div>
      ) : (
        <SortableList
          items={sortableItems}
          onReorder={(nextItems) => persistSizes(nextItems.map((x) => x.name), 'تم حفظ الترتيب')}
          renderItem={(item, idx) => (
            <div className="flex flex-wrap items-center justify-between gap-2">
              {editingIdx === idx ? (
                <div className="flex items-center gap-1.5 flex-1">
                  <input
                    dir="auto"
                    type="text"
                    value={editingVal}
                    onChange={(e) => setEditingVal(e.target.value)}
                    className="flex-1 rounded-lg border border-[#00AEEF] px-2.5 py-1 font-latin text-xs"
                  />
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleSaveEdit(idx)}
                    className="p-1.5 rounded-lg bg-[#2DBE3C] text-white cursor-pointer"
                    aria-label="حفظ"
                  >
                    <Check className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingIdx(null)}
                    className="p-1.5 rounded-lg bg-slate-100 text-slate-600 cursor-pointer"
                    aria-label="إلغاء"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ) : (
                <span dir="auto" className="font-latin text-sm text-[#1B5870] font-bold">
                  {item.name}
                </span>
              )}

              <div className="flex items-center gap-1.5 shrink-0">
                {targetSectionIds.length > 0 && editingIdx !== idx && (
                  <button
                    type="button"
                    onClick={() => setApplyAllSize(item.name)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#8ED8F8] bg-[#EBF7FD] px-2.5 py-1 font-arabic text-[11px] text-[#1B5870] hover:bg-[#D9F1FC] cursor-pointer"
                  >
                    <Layers className="h-3 w-3 text-[#00AEEF]" />
                    <span>إضافة لكل {SECTION_LABELS[targetSection]}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setEditingIdx(idx);
                    setEditingVal(item.name);
                  }}
                  className="p-1.5 rounded-lg bg-slate-100 text-slate-700 cursor-pointer"
                  aria-label="تعديل"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteIdx(idx)}
                  className="p-1.5 rounded-lg bg-red-50 text-red-600 cursor-pointer"
                  aria-label="حذف"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}
        />
      )}

      <ConfirmDialog
        open={deleteIdx !== null}
        message={`هل تريد حذف "${deleteIdx !== null ? sizes[deleteIdx] : ''}" من مكتبة المتغيرات؟ (لن يتم حذفه من المنتجات الموجودة)`}
        confirmLabel="حذف"
        onCancel={() => setDeleteIdx(null)}
        onConfirm={async () => {
          if (deleteIdx === null) return;
          const next = sizes.filter((_, i) => i !== deleteIdx);
          setDeleteIdx(null);
          await persistSizes(next, 'تم حذف المتغير من المكتبة');
        }}
      />

      <ConfirmDialog
        open={Boolean(applyAllSize)}
        danger={false}
        title={`إضافة المتغير لكل ${SECTION_LABELS[targetSection]}`}
        message={`هل تريد إضافة المتغير "${applyAllSize || ''}" إلى جميع منتجات ${SECTION_LABELS[targetSection]} (${targetSectionIds.length})؟`}
        confirmLabel="إضافة للكل"
        onCancel={() => setApplyAllSize(null)}
        onConfirm={async () => {
          if (!applyAllSize) return;
          const target = applyAllSize;
          setApplyAllSize(null);
          try {
            const count = await bulkUpdateProductSize(
              products,
              targetSectionIds,
              target,
              'add',
              targetSection
            );
            await onRefresh();
            showToast('success', `تمت إضافة المتغير إلى ${count} منتج`);
          } catch (err) {
            showToast('error', err instanceof Error ? err.message : 'تعذر التطبيق');
          }
        }}
      />
    </div>
  );
}
