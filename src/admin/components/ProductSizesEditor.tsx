import { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, GripVertical, Plus, Trash2 } from 'lucide-react';
import ConfirmDialog from './ConfirmDialog';
import ImageUploader from './ImageUploader';
import NumberInput from './NumberInput';
import { useAdminToast } from './Toast';
import { applySizesToProducts } from '../../services/adminService';
import type { Product, ProductSection, ProductSizeOption } from '../../types/store';

export interface SizeDraft {
  id: string;
  name: string;
  extra: number;
  in_stock: boolean;
  images: string[];
}

interface ProductSizesEditorProps {
  section?: ProductSection;
  currentProductId?: string;
  allProducts: Product[];
  frameSizesLibrary: string[];
  sizeDrafts: SizeDraft[];
  onChangeSizes: (updater: (prev: SizeDraft[]) => SizeDraft[]) => void;
  buildSizes: () => { sizes: ProductSizeOption[]; error?: string };
  onSaved: () => Promise<void>;
}

let uidCounter = 1;
export function makeSizeDraft(
  partial: Partial<SizeDraft> & { name: string; image?: string | null }
): SizeDraft {
  const imgs = Array.isArray(partial.images)
    ? partial.images.filter(Boolean)
    : partial.image
    ? [partial.image]
    : [];
  return {
    id: partial.id || `sz-${Date.now()}-${uidCounter++}`,
    name: partial.name,
    extra: Math.max(0, Number(partial.extra) || 0),
    in_stock: partial.in_stock !== false,
    images: imgs,
  };
}

export default function ProductSizesEditor({
  section = 'poster',
  currentProductId,
  allProducts,
  frameSizesLibrary,
  sizeDrafts,
  onChangeSizes,
  buildSizes,
  onSaved,
}: ProductSizesEditorProps) {
  const { showToast } = useAdminToast();
  const [newSizeName, setNewSizeName] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [showBulkApply, setShowBulkApply] = useState(false);
  const [targetIds, setTargetIds] = useState<string[]>([]);
  const [confirmBulkOpen, setConfirmBulkOpen] = useState(false);
  const [applyingBulk, setApplyingBulk] = useState(false);

  const duplicateNames = useMemo(() => {
    const counts = new Map<string, number>();
    for (const s of sizeDrafts) {
      const key = s.name.trim().toLowerCase();
      if (!key) continue;
      counts.set(key, (counts.get(key) || 0) + 1);
    }
    const dups = new Set<string>();
    for (const [k, c] of counts.entries()) {
      if (c > 1) dups.add(k);
    }
    return dups;
  }, [sizeDrafts]);

  const addSizeByName = (rawName: string) => {
    const clean = rawName.trim();
    if (!clean) return;
    if (sizeDrafts.some((s) => s.name.trim().toLowerCase() === clean.toLowerCase())) {
      showToast('error', `المتغير "${clean}" مضاف مسبقاً لهذا المنتج`);
      return;
    }
    onChangeSizes((prev) => [...prev, makeSizeDraft({ name: clean })]);
    setNewSizeName('');
  };

  const selectAllLibrarySizes = () => {
    if (frameSizesLibrary.length === 0) {
      showToast('error', 'لا توجد قيم في مكتبة المقاسات والمتغيرات');
      return;
    }
    onChangeSizes((prev) => {
      const next = [...prev];
      for (const libName of frameSizesLibrary) {
        const clean = libName.trim();
        if (!clean) continue;
        if (!next.some((s) => s.name.trim().toLowerCase() === clean.toLowerCase())) {
          next.push(makeSizeDraft({ name: clean }));
        }
      }
      return next;
    });
  };

  const moveRow = (fromIdx: number, toIdx: number) => {
    if (toIdx < 0 || toIdx >= sizeDrafts.length || fromIdx === toIdx) return;
    onChangeSizes((prev) => {
      const copy = [...prev];
      const [moved] = copy.splice(fromIdx, 1);
      copy.splice(toIdx, 0, moved);
      return copy;
    });
  };

  const otherSectionProducts = allProducts.filter(
    (p) => p.section === section && p.id !== currentProductId
  );

  const handleApplySizesConfirmed = async () => {
    if (targetIds.length === 0) {
      setConfirmBulkOpen(false);
      return;
    }
    const compiled = buildSizes();
    if (compiled.error) {
      showToast('error', compiled.error);
      setConfirmBulkOpen(false);
      return;
    }
    setApplyingBulk(true);
    try {
      await applySizesToProducts(targetIds, compiled.sizes, section);
      await onSaved();
      showToast('success', `تم تطبيق المتغيرات على ${targetIds.length} منتج`);
      setShowBulkApply(false);
      setTargetIds([]);
    } catch (e) {
      showToast('error', e instanceof Error ? e.message : 'تعذر تطبيق المتغيرات');
    } finally {
      setApplyingBulk(false);
      setConfirmBulkOpen(false);
    }
  };

  return (
    <div className="rounded-2xl border border-[#8ED8F8] bg-[#F7FBFE] p-3.5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="font-arabic text-xs font-bold text-[#1B5870]">
          المتغيرات المتوفرة (أحجام، كتابة أو أرقام)
        </h4>
        <div className="flex flex-wrap items-center gap-1.5">
          {frameSizesLibrary.length > 0 && (
            <button
              type="button"
              onClick={selectAllLibrarySizes}
              className="rounded-lg bg-white border border-slate-200 px-2.5 py-1 font-arabic text-[11px] text-[#00AEEF] hover:bg-[#EBF7FD] cursor-pointer"
            >
              تحديد من المكتبة
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowBulkApply((v) => !v)}
            className="rounded-lg bg-white border border-slate-200 px-2.5 py-1 font-arabic text-[11px] text-[#1B5870] hover:bg-slate-100 cursor-pointer"
          >
            تطبيق على منتجات أخرى
          </button>
        </div>
      </div>

      {/* Add free-text variable / size / number */}
      <div className="flex flex-wrap items-center gap-2">
        <input
          dir="auto"
          type="text"
          value={newSizeName}
          onChange={(e) => setNewSizeName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              addSizeByName(newSizeName);
            }
          }}
          placeholder="مثال: 30x40 cm أو 5 قطع أو كتابة مخصصة"
          className="flex-1 min-w-[160px] rounded-xl border border-slate-200 bg-white px-3 py-1.5 font-latin text-xs"
        />
        <button
          type="button"
          onClick={() => addSizeByName(newSizeName)}
          disabled={!newSizeName.trim()}
          className="inline-flex items-center gap-1 rounded-xl bg-[#00AEEF] px-3 py-1.5 font-arabic text-xs text-white disabled:opacity-50 cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>إضافة</span>
        </button>
      </div>

      {/* Quick-add chips from settings.frame_sizes */}
      {frameSizesLibrary.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="font-arabic text-[11px] text-slate-500">إضافة سريعة:</span>
          {frameSizesLibrary.map((libSize) => {
            const added = sizeDrafts.some(
              (s) => s.name.trim().toLowerCase() === libSize.trim().toLowerCase()
            );
            return (
              <button
                key={libSize}
                type="button"
                disabled={added}
                onClick={() => addSizeByName(libSize)}
                dir="auto"
                className={`rounded-full px-2.5 py-0.5 font-latin text-[11px] border transition ${
                  added
                    ? 'bg-[#00AEEF]/10 border-[#00AEEF] text-[#00AEEF] cursor-default'
                    : 'bg-white border-slate-200 text-slate-700 hover:border-[#00AEEF] cursor-pointer'
                }`}
              >
                {added ? `✓ ${libSize}` : `+ ${libSize}`}
              </button>
            );
          })}
        </div>
      )}

      {duplicateNames.size > 0 && (
        <p className="rounded-lg bg-red-50 border border-red-200 px-2.5 py-1.5 font-arabic text-[11px] text-red-700">
          يوجد اسم متغير مكرر داخل هذا المنتج. يرجى استخدام أسماء فريدة.
        </p>
      )}

      {/* Variable / Size rows with drag-to-reorder */}
      {sizeDrafts.length > 0 && (
        <div className="space-y-2">
          {sizeDrafts.map((sz, idx) => {
            const isDup = Boolean(sz.name.trim() && duplicateNames.has(sz.name.trim().toLowerCase()));
            const updateRow = (patch: Partial<SizeDraft>) =>
              onChangeSizes((prev) => prev.map((r) => (r.id === sz.id ? { ...r, ...patch } : r)));

            return (
              <div
                key={sz.id}
                draggable
                onDragStart={() => setDraggedId(sz.id)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  if (!draggedId || draggedId === sz.id) return;
                  const fromIdx = sizeDrafts.findIndex((x) => x.id === draggedId);
                  setDraggedId(null);
                  if (fromIdx !== -1) moveRow(fromIdx, idx);
                }}
                className={`rounded-xl border bg-white p-2.5 space-y-2.5 ${
                  isDup ? 'border-red-400' : 'border-slate-200'
                } ${draggedId === sz.id ? 'opacity-60 border-[#00AEEF]' : ''}`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 flex-1 min-w-[140px]">
                    <span className="hidden sm:flex text-slate-400 cursor-grab" title="اسحب لإعادة الترتيب">
                      <GripVertical className="h-4 w-4" />
                    </span>
                    <input
                      dir="auto"
                      type="text"
                      value={sz.name}
                      onChange={(e) => updateRow({ name: e.target.value })}
                      placeholder="30x40 cm أو نص أو رقم"
                      className="w-full max-w-[190px] rounded-lg border border-slate-200 px-2.5 py-1 font-latin text-xs text-[#00A3E0] font-bold"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <div className="flex items-center gap-1.5">
                      <span className="font-arabic text-[11px] text-slate-500">فرق السعر (DA):</span>
                      <NumberInput
                        min={0}
                        emptyFallback={0}
                        value={sz.extra}
                        onValueChange={(val) => updateRow({ extra: Math.max(0, Number(val ?? 0)) })}
                        className="w-20 rounded-lg border border-slate-200 px-2 py-1 font-latin text-xs"
                      />
                    </div>

                    <label className="inline-flex items-center gap-1.5 font-arabic text-[11px] text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={sz.in_stock}
                        onChange={(e) => updateRow({ in_stock: e.target.checked })}
                        className="h-3.5 w-3.5 accent-[#2DBE3C]"
                      />
                      <span>متوفر في المخزون</span>
                    </label>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveRow(idx, idx - 1)}
                        aria-label="رفع للأعلى"
                        className="p-1 rounded-lg border border-slate-200 bg-slate-50 text-slate-600 disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === sizeDrafts.length - 1}
                        onClick={() => moveRow(idx, idx + 1)}
                        aria-label="إنزال للأسفل"
                        className="p-1 rounded-lg border border-slate-200 bg-slate-50 text-slate-600 disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      {confirmDeleteId === sz.id ? (
                        <div className="flex items-center gap-1 rounded-lg bg-red-50 border border-red-200 px-2 py-0.5">
                          <span className="font-arabic text-[10px] text-red-700">هل أنت متأكد؟</span>
                          <button
                            type="button"
                            onClick={() => {
                              onChangeSizes((prev) => prev.filter((r) => r.id !== sz.id));
                              setConfirmDeleteId(null);
                            }}
                            className="rounded bg-[#E03A3E] px-1.5 py-0.5 font-arabic text-[10px] text-white cursor-pointer"
                          >
                            نعم
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="rounded bg-white px-1.5 py-0.5 font-arabic text-[10px] text-slate-600 cursor-pointer"
                          >
                            لا
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(sz.id)}
                          aria-label="حذف المتغير"
                          className="p-1.5 rounded-lg bg-red-50 text-red-600 hover:bg-red-100 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-100">
                  <ImageUploader
                    multiple
                    maxImages={6}
                    folder="products"
                    hexagonMode={section === 'puzzle'}
                    label="صور المنتج في هذا المتغير / المقاس (حتى 6 صور)"
                    ratioHint={section === 'puzzle' ? 'تعديل الحجم والتحريك داخل السداسي' : 'مربعة 1:1'}
                    values={sz.images || []}
                    onChange={(images) => updateRow({ images })}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}

      {showBulkApply && (
        <div className="rounded-xl border border-slate-200 p-3 space-y-2 bg-white">
          <p className="font-arabic text-xs font-bold text-slate-700">
            اختر المنتجات المستهدفة لتطبيق نفس المتغيرات وفروق الأسعار (بدون الصور):
          </p>
          <div className="max-h-40 overflow-y-auto space-y-1">
            {otherSectionProducts.map((p) => (
              <label key={p.id} className="flex items-center gap-2 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={targetIds.includes(p.id)}
                  onChange={(e) =>
                    setTargetIds((prev) =>
                      e.target.checked ? [...prev, p.id] : prev.filter((x) => x !== p.id)
                    )
                  }
                  className="h-3.5 w-3.5 accent-[#00AEEF]"
                />
                <span dir="ltr" className="font-latin text-slate-800">{p.name}</span>
              </label>
            ))}
          </div>
          <button
            type="button"
            disabled={targetIds.length === 0}
            onClick={() => setConfirmBulkOpen(true)}
            className="rounded-lg bg-[#00AEEF] px-3 py-1.5 font-arabic text-xs text-white disabled:opacity-50 cursor-pointer"
          >
            تطبيق ({targetIds.length})
          </button>
        </div>
      )}

      <ConfirmDialog
        open={confirmBulkOpen}
        danger={false}
        loading={applyingBulk}
        title="تأكيد تطبيق المتغيرات"
        message={`هل تريد نسخ المتغيرات وفروق الأسعار الحالية (بدون الصور) إلى ${targetIds.length} منتج؟ سيتم استبدال المتغيرات السابقة لهذه المنتجات.`}
        confirmLabel="تطبيق"
        onCancel={() => setConfirmBulkOpen(false)}
        onConfirm={handleApplySizesConfirmed}
      />
    </div>
  );
}
