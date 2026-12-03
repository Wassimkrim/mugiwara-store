import { useState } from 'react';
import ConfirmDialog from './ConfirmDialog';
import ImageUploader from './ImageUploader';
import NumberInput from './NumberInput';
import { useAdminToast } from './Toast';
import { applyVariantsToProducts } from '../../services/adminService';
import type { Product, ProductSection, ProductType, ProductVariant } from '../../types/store';

export interface VariantDraft {
  enabled: boolean;
  extra: number;
  in_stock: boolean;
  images: string[];
}

interface ProductVariantsEditorProps {
  section: ProductSection;
  currentProductId?: string;
  sectionTypes: ProductType[];
  allProducts: Product[];
  variantDrafts: Record<string, VariantDraft>;
  onChangeDrafts: (updater: (prev: Record<string, VariantDraft>) => Record<string, VariantDraft>) => void;
  onSelectAll: () => void;
  buildVariants: () => { variants: ProductVariant[]; error?: string };
  onSaved: () => Promise<void>;
}

export default function ProductVariantsEditor({
  section,
  currentProductId,
  sectionTypes,
  allProducts,
  variantDrafts,
  onChangeDrafts,
  onSelectAll,
  buildVariants,
  onSaved,
}: ProductVariantsEditorProps) {
  const { showToast } = useAdminToast();
  const [showBulkApply, setShowBulkApply] = useState(false);
  const [targetIds, setTargetIds] = useState<string[]>([]);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [applying, setApplying] = useState(false);

  if (sectionTypes.length === 0) return null;

  const otherSectionProducts = allProducts.filter(
    (p) => p.section === section && p.id !== currentProductId
  );

  const sectionImageLabel =
    section === 'poster'
      ? 'صور الإطار في هذا النوع (حتى 6 صور)'
      : section === 'puzzle'
      ? 'صور الإطار السداسي في هذا النوع (حتى 6 صور)'
      : 'صور الكوب في هذا النوع (حتى 6 صور)';

  const sectionBulkLabel =
    section === 'poster'
      ? 'اختر الإطارات المستهدفة لتطبيق نفس الأنواع وفروق الأسعار:'
      : section === 'puzzle'
      ? 'اختر الإطارات السداسية المستهدفة لتطبيق نفس الأنواع وفروق الأسعار:'
      : 'اختر الأكواب المستهدفة لتطبيق نفس الأنواع وفروق الأسعار:';

  const handleApplyConfirmed = async () => {
    if (targetIds.length === 0) {
      setConfirmOpen(false);
      return;
    }
    const compiled = buildVariants();
    if (compiled.error) {
      showToast('error', compiled.error);
      setConfirmOpen(false);
      return;
    }
    setApplying(true);
    try {
      const withoutImages = compiled.variants.map(({ type_id, extra, in_stock }) => ({
        type_id,
        extra,
        in_stock,
      }));
      await applyVariantsToProducts(targetIds, withoutImages, section);
      await onSaved();
      showToast('success', `تم تطبيق الأنواع على ${targetIds.length} منتج`);
      setShowBulkApply(false);
      setTargetIds([]);
    } catch (e) {
      showToast('error', e instanceof Error ? e.message : 'تعذر تطبيق الأنواع');
    } finally {
      setApplying(false);
      setConfirmOpen(false);
    }
  };

  return (
    <div className="rounded-2xl border border-[#8ED8F8] bg-[#F7FBFE] p-3.5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="font-arabic text-xs font-bold text-[#1B5870]">الأنواع المتوفرة</h4>
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={onSelectAll}
            className="rounded-lg bg-white border border-slate-200 px-2.5 py-1 font-arabic text-[11px] text-[#00AEEF] hover:bg-[#EBF7FD] cursor-pointer"
          >
            تحديد كل الأنواع
          </button>
          <button
            type="button"
            onClick={() => setShowBulkApply((v) => !v)}
            className="rounded-lg bg-white border border-slate-200 px-2.5 py-1 font-arabic text-[11px] text-[#1B5870] hover:bg-slate-100 cursor-pointer"
          >
            تطبيق على منتجات أخرى
          </button>
        </div>
      </div>

      <div className="space-y-2">
        {sectionTypes.map((pt) => {
          const draft = variantDrafts[pt.id] || {
            enabled: false,
            extra: 0,
            in_stock: true,
            images: [],
          };
          const updateDraft = (patch: Partial<VariantDraft>) =>
            onChangeDrafts((prev) => ({
              ...prev,
              [pt.id]: {
                ...(prev[pt.id] || { enabled: false, extra: 0, in_stock: true, images: [] }),
                ...patch,
              },
            }));

          return (
            <div
              key={pt.id}
              className={`rounded-xl border p-2.5 space-y-2.5 bg-white ${
                draft.enabled ? 'border-[#00AEEF]/60' : 'border-slate-200 opacity-80'
              }`}
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="h-9 w-9 rounded-lg bg-slate-100 overflow-hidden shrink-0 border border-slate-200">
                    {pt.image_url ? (
                      <img src={pt.image_url} alt={pt.name} className="h-full w-full object-cover" />
                    ) : null}
                  </div>
                  <div className="min-w-0">
                    <p dir="ltr" className="font-latin text-xs text-[#00A3E0] truncate text-right">
                      {pt.name}
                    </p>
                    <label className="mt-0.5 inline-flex items-center gap-1.5 font-arabic text-[11px] text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={draft.enabled}
                        onChange={(e) => updateDraft({ enabled: e.target.checked })}
                        className="h-3.5 w-3.5 accent-[#00AEEF]"
                      />
                      <span>متوفر في هذا النوع</span>
                    </label>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex items-center gap-1.5">
                    <span className="font-arabic text-[11px] text-slate-500">فرق السعر (DA):</span>
                    <NumberInput
                      min={0}
                      emptyFallback={0}
                      disabled={!draft.enabled}
                      value={draft.extra}
                      onValueChange={(val) =>
                        updateDraft({ extra: Math.max(0, Number(val ?? 0)) })
                      }
                      className="w-20 rounded-lg border border-slate-200 px-2 py-1 font-latin text-xs disabled:bg-slate-100 disabled:text-slate-400"
                    />
                  </div>

                  <label className="inline-flex items-center gap-1.5 font-arabic text-[11px] text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      disabled={!draft.enabled}
                      checked={draft.in_stock}
                      onChange={(e) => updateDraft({ in_stock: e.target.checked })}
                      className="h-3.5 w-3.5 accent-[#2DBE3C] disabled:opacity-50"
                    />
                    <span>متوفر في المخزون</span>
                  </label>
                </div>
              </div>

              {draft.enabled && (
                <div className="pt-2 border-t border-slate-100">
                  <ImageUploader
                    multiple
                    maxImages={6}
                    folder="products"
                    hexagonMode={section === 'puzzle'}
                    label={sectionImageLabel}
                    ratioHint={section === 'puzzle' ? 'تعديل الحجم والتحريك داخل السداسي' : 'مربعة 1:1'}
                    values={draft.images || []}
                    onChange={(images) => updateDraft({ images })}
                  />
                </div>
              )}
            </div>
          );
        })}
      </div>

      {showBulkApply && (
        <div className="rounded-xl border border-slate-200 p-3 space-y-2 bg-white">
          <p className="font-arabic text-xs font-bold text-slate-700">
            {sectionBulkLabel}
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
            onClick={() => setConfirmOpen(true)}
            className="rounded-lg bg-[#00AEEF] px-3 py-1.5 font-arabic text-xs text-white disabled:opacity-50 cursor-pointer"
          >
            تطبيق ({targetIds.length})
          </button>
        </div>
      )}

      <ConfirmDialog
        open={confirmOpen}
        danger={false}
        loading={applying}
        title="تأكيد تطبيق الأنواع"
        message={`هل تريد نسخ الأنواع المتوفرة وفروق الأسعار الحالية إلى ${targetIds.length} منتج؟ سيتم استبدال الأنواع السابقة لهذه المنتجات.`}
        confirmLabel="تطبيق"
        onCancel={() => setConfirmOpen(false)}
        onConfirm={handleApplyConfirmed}
      />
    </div>
  );
}
