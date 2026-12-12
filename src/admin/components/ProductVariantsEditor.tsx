import { useState } from 'react';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import ConfirmDialog from './ConfirmDialog';
import ImageUploader from './ImageUploader';
import NumberInput from './NumberInput';
import { makeSizeDraft, type SizeDraft } from './ProductSizesEditor';
import { useAdminToast } from './Toast';
import { applyVariantsToProducts } from '../../services/adminService';
import type { Product, ProductSection, ProductType, ProductVariant } from '../../types/store';

export interface VariantDraft {
  enabled: boolean;
  extra: number;
  in_stock: boolean;
  images: string[];
  useCustomSizes?: boolean;
  sizes?: SizeDraft[];
}

interface ProductVariantsEditorProps {
  section: ProductSection;
  currentProductId?: string;
  sectionTypes: ProductType[];
  allProducts: Product[];
  frameSizesLibrary?: string[];
  defaultSizeDrafts?: SizeDraft[];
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
  frameSizesLibrary = [],
  defaultSizeDrafts = [],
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
  const [newVariantSizeInputs, setNewVariantSizeInputs] = useState<Record<string, string>>({});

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
      const withoutImages: ProductVariant[] = compiled.variants.map(
        ({ type_id, extra, in_stock, sizes }) => ({
          type_id,
          extra,
          in_stock,
          ...(Array.isArray(sizes) && sizes.length > 0
            ? {
                sizes: sizes.map((s) => ({
                  name: s.name,
                  extra: s.extra,
                  in_stock: s.in_stock,
                })),
              }
            : {}),
        })
      );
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
            useCustomSizes: false,
            sizes: [],
          };
          const updateDraft = (patch: Partial<VariantDraft>) =>
            onChangeDrafts((prev) => ({
              ...prev,
              [pt.id]: {
                ...(prev[pt.id] || {
                  enabled: false,
                  extra: 0,
                  in_stock: true,
                  images: [],
                  useCustomSizes: false,
                  sizes: [],
                }),
                ...patch,
              },
            }));

          const variantSizes = Array.isArray(draft.sizes) ? draft.sizes : [];
          const newSizeInput = newVariantSizeInputs[pt.id] || '';
          const setVariantSizes = (updater: (prev: SizeDraft[]) => SizeDraft[]) => {
            onChangeDrafts((prev) => {
              const curr = prev[pt.id] || {
                enabled: true,
                extra: 0,
                in_stock: true,
                images: [],
                useCustomSizes: true,
                sizes: [],
              };
              const currSizes = Array.isArray(curr.sizes) ? curr.sizes : [];
              return {
                ...prev,
                [pt.id]: {
                  ...curr,
                  useCustomSizes: true,
                  sizes: updater(currSizes),
                },
              };
            });
          };

          const addVariantSizeByName = (rawName: string) => {
            const clean = rawName.trim();
            if (!clean) return;
            if (variantSizes.some((s) => s.name.trim().toLowerCase() === clean.toLowerCase())) {
              showToast('error', `الحجم "${clean}" مضاف مسبقاً لهذا النوع`);
              return;
            }
            setVariantSizes((prev) => [...prev, makeSizeDraft({ name: clean })]);
            setNewVariantSizeInputs((prev) => ({ ...prev, [pt.id]: '' }));
          };

          const copyDefaultsToVariant = () => {
            if (defaultSizeDrafts.length === 0) {
              showToast('error', 'لا توجد أحجام افتراضية لنسخها');
              return;
            }
            setVariantSizes(() =>
              defaultSizeDrafts
                .filter((s) => s.name.trim())
                .map((s) =>
                  makeSizeDraft({
                    name: s.name.trim(),
                    extra: s.extra,
                    in_stock: s.in_stock,
                  })
                )
            );
          };

          const addAllFromLibraryToVariant = () => {
            if (frameSizesLibrary.length === 0) return;
            setVariantSizes((prev) => {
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

          const moveVariantSizeRow = (fromIdx: number, toIdx: number) => {
            if (toIdx < 0 || toIdx >= variantSizes.length || fromIdx === toIdx) return;
            setVariantSizes((prev) => {
              const copy = [...prev];
              const [moved] = copy.splice(fromIdx, 1);
              copy.splice(toIdx, 0, moved);
              return copy;
            });
          };

          const dupCounts = new Map<string, number>();
          for (const s of variantSizes) {
            const k = s.name.trim().toLowerCase();
            if (k) dupCounts.set(k, (dupCounts.get(k) || 0) + 1);
          }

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
                <div className="pt-2 border-t border-slate-100 space-y-2.5">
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

                  {/* Per-variant custom sizes & pricing override */}
                  <div className="rounded-xl border border-slate-200 bg-[#F9FCFE] p-2.5 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="inline-flex items-center gap-2 font-arabic text-[11.5px] font-bold text-[#1B5870] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(draft.useCustomSizes)}
                          onChange={(e) => {
                            const checked = e.target.checked;
                            if (checked && variantSizes.length === 0 && defaultSizeDrafts.length > 0) {
                              updateDraft({
                                useCustomSizes: true,
                                sizes: defaultSizeDrafts
                                  .filter((s) => s.name.trim())
                                  .map((s) =>
                                    makeSizeDraft({
                                      name: s.name.trim(),
                                      extra: s.extra,
                                      in_stock: s.in_stock,
                                    })
                                  ),
                              });
                            } else {
                              updateDraft({ useCustomSizes: checked });
                            }
                          }}
                          className="h-3.5 w-3.5 accent-[#00AEEF]"
                        />
                        <span>تخصيص الأحجام وأسعارها لهذا النوع ({pt.name})</span>
                      </label>

                      {!draft.useCustomSizes && (
                        <span className="font-arabic text-[10.5px] text-slate-500">
                          يستخدم الأحجام الافتراضية للمنتج
                        </span>
                      )}
                    </div>

                    {draft.useCustomSizes && (
                      <div className="space-y-2 pt-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {defaultSizeDrafts.length > 0 && (
                            <button
                              type="button"
                              onClick={copyDefaultsToVariant}
                              className="rounded-lg bg-white border border-slate-200 px-2 py-1 font-arabic text-[10.5px] text-[#1B5870] hover:bg-slate-100 cursor-pointer"
                            >
                              نسخ من الأحجام الافتراضية
                            </button>
                          )}
                          {frameSizesLibrary.length > 0 && (
                            <button
                              type="button"
                              onClick={addAllFromLibraryToVariant}
                              className="rounded-lg bg-white border border-slate-200 px-2 py-1 font-arabic text-[10.5px] text-[#00AEEF] hover:bg-[#EBF7FD] cursor-pointer"
                            >
                              تحديد كل المكتبة
                            </button>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          <input
                            dir="auto"
                            type="text"
                            value={newSizeInput}
                            onChange={(e) =>
                              setNewVariantSizeInputs((prev) => ({
                                ...prev,
                                [pt.id]: e.target.value,
                              }))
                            }
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                addVariantSizeByName(newSizeInput);
                              }
                            }}
                            placeholder="أضف حجماً لهذا النوع (مثال: M أو 40x60)"
                            className="flex-1 min-w-[150px] rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-latin text-xs"
                          />
                          <button
                            type="button"
                            disabled={!newSizeInput.trim()}
                            onClick={() => addVariantSizeByName(newSizeInput)}
                            className="inline-flex items-center gap-1 rounded-lg bg-[#00AEEF] px-2.5 py-1 font-arabic text-[11px] text-white disabled:opacity-50 cursor-pointer"
                          >
                            <Plus className="h-3 w-3" />
                            <span>إضافة</span>
                          </button>
                        </div>

                        {frameSizesLibrary.length > 0 && (
                          <div className="flex flex-wrap items-center gap-1">
                            {frameSizesLibrary.map((libSize) => {
                              const added = variantSizes.some(
                                (s) => s.name.trim().toLowerCase() === libSize.trim().toLowerCase()
                              );
                              return (
                                <button
                                  key={libSize}
                                  type="button"
                                  disabled={added}
                                  onClick={() => addVariantSizeByName(libSize)}
                                  dir="auto"
                                  className={`rounded-full px-2 py-0.5 font-latin text-[10.5px] border transition ${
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

                        {variantSizes.length === 0 ? (
                          <p className="font-arabic text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
                            أضف حجماً واحداً على الأقل لهذا النوع أو ألغِ التخصيص.
                          </p>
                        ) : (
                          <div className="space-y-1.5">
                            {variantSizes.map((sz, idx) => {
                              const k = sz.name.trim().toLowerCase();
                              const isDup = Boolean(k && (dupCounts.get(k) || 0) > 1);
                              const updateSizeRow = (patch: Partial<SizeDraft>) =>
                                setVariantSizes((prev) =>
                                  prev.map((r) => (r.id === sz.id ? { ...r, ...patch } : r))
                                );
                              return (
                                <div
                                  key={sz.id}
                                  className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-white px-2.5 py-1.5 ${
                                    isDup ? 'border-red-400' : 'border-slate-200'
                                  }`}
                                >
                                  <input
                                    dir="auto"
                                    type="text"
                                    value={sz.name}
                                    onChange={(e) => updateSizeRow({ name: e.target.value })}
                                    className="w-28 sm:w-36 rounded-md border border-slate-200 px-2 py-0.5 font-latin text-xs font-bold text-[#00A3E0]"
                                  />
                                  <div className="flex flex-wrap items-center gap-2">
                                    <div className="flex items-center gap-1">
                                      <span className="font-arabic text-[10.5px] text-slate-500">
                                        فرق السعر (DA):
                                      </span>
                                      <NumberInput
                                        min={0}
                                        emptyFallback={0}
                                        value={sz.extra}
                                        onValueChange={(val) =>
                                          updateSizeRow({ extra: Math.max(0, Number(val ?? 0)) })
                                        }
                                        className="w-20 rounded-md border border-slate-200 px-2 py-0.5 font-latin text-xs"
                                      />
                                    </div>
                                    <label className="inline-flex items-center gap-1 font-arabic text-[10.5px] text-slate-700 cursor-pointer">
                                      <input
                                        type="checkbox"
                                        checked={sz.in_stock}
                                        onChange={(e) => updateSizeRow({ in_stock: e.target.checked })}
                                        className="h-3.5 w-3.5 accent-[#2DBE3C]"
                                      />
                                      <span>متوفر</span>
                                    </label>
                                    <div className="flex items-center gap-0.5">
                                      <button
                                        type="button"
                                        disabled={idx === 0}
                                        onClick={() => moveVariantSizeRow(idx, idx - 1)}
                                        aria-label="رفع للأعلى"
                                        className="p-1 rounded border border-slate-200 bg-slate-50 text-slate-600 disabled:opacity-30 cursor-pointer"
                                      >
                                        <ArrowUp className="h-3 w-3" />
                                      </button>
                                      <button
                                        type="button"
                                        disabled={idx === variantSizes.length - 1}
                                        onClick={() => moveVariantSizeRow(idx, idx + 1)}
                                        aria-label="إنزال للأسفل"
                                        className="p-1 rounded border border-slate-200 bg-slate-50 text-slate-600 disabled:opacity-30 cursor-pointer"
                                      >
                                        <ArrowDown className="h-3 w-3" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setVariantSizes((prev) =>
                                            prev.filter((r) => r.id !== sz.id)
                                          )
                                        }
                                        aria-label="حذف الحجم"
                                        className="p-1 rounded bg-red-50 text-red-600 hover:bg-red-100 cursor-pointer"
                                      >
                                        <Trash2 className="h-3 w-3" />
                                      </button>
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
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
