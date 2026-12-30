import React, { useEffect, useMemo, useState } from 'react';
import { Hexagon, Save } from 'lucide-react';
import NumberInput from '../components/NumberInput';
import { PuzzleTiersEditor } from '../components/PuzzleAdminEditors';
import { useAdminToast } from '../components/Toast';
import AdminConfirmBar from '../components/AdminConfirmBar';
import { DEFAULT_PUZZLE_CONFIG } from '../../data/demoData';
import { savePuzzleConfig } from '../../services/adminService';
import type { PuzzleConfig, PuzzleTier, StoreSettings } from '../../types/store';

interface PuzzleAdminPageProps {
  settings: StoreSettings;
  onRefresh: () => Promise<void>;
}

export default function PuzzleAdminPage({ settings, onRefresh }: PuzzleAdminPageProps) {
  const { showToast } = useAdminToast();
  const [config, setConfig] = useState<PuzzleConfig>(() =>
    structuredClone(settings.puzzle_config || DEFAULT_PUZZLE_CONFIG)
  );
  const [rowsText, setRowsText] = useState(() =>
    (settings.puzzle_config || DEFAULT_PUZZLE_CONFIG).rows.join(', ')
  );
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const next = structuredClone(settings.puzzle_config || DEFAULT_PUZZLE_CONFIG);
    setConfig(next);
    setRowsText(next.rows.join(', '));
  }, [settings.puzzle_config]);

  const parsedRows = useMemo(
    () =>
      rowsText
        .split(/[,،\s]+/)
        .map((s) => Number(s.trim()))
        .filter((n) => Number.isInteger(n) && n > 0),
    [rowsText]
  );

  const rowsSum = useMemo(() => parsedRows.reduce((s, n) => s + n, 0), [parsedRows]);

  const addTier = () => {
    setConfig((prev) => {
      const maxMin = prev.tiers.reduce((m, t) => Math.max(m, t.min), 0);
      return { ...prev, tiers: [...prev.tiers, { min: maxMin + 5, percent: 10 }] };
    });
  };

  const updateTier = (idx: number, patch: Partial<PuzzleTier>) => {
    setConfig((prev) => {
      const tiers = [...prev.tiers];
      tiers[idx] = { ...tiers[idx], ...patch };
      return { ...prev, tiers };
    });
  };

  const savedBaseline = useMemo(
    () => structuredClone(settings.puzzle_config || DEFAULT_PUZZLE_CONFIG),
    [settings.puzzle_config]
  );
  const isDirty =
    JSON.stringify(config) !== JSON.stringify(savedBaseline) ||
    rowsText !== savedBaseline.rows.join(', ');

  const handleRevert = () => {
    const next = structuredClone(settings.puzzle_config || DEFAULT_PUZZLE_CONFIG);
    setConfig(next);
    setRowsText(next.rows.join(', '));
    showToast('info', 'تم التراجع عن تعديلات الإطارات السداسية');
  };

  const handleSave = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const hexPrice = Number(config.price);
    if (!Number.isFinite(hexPrice) || hexPrice <= 0) {
      showToast('error', 'يرجى إدخال سعر السداسي الواحد (أكبر من 0)');
      return;
    }
    if (parsedRows.length === 0 || rowsSum !== config.slots) {
      showToast('error', `مجموع الصفوف (${rowsSum}) يجب أن يساوي عدد الخانات (${config.slots})`);
      return;
    }

    const cleanedTiers = config.tiers
      .map((t) => ({
        min: Math.max(1, Math.round(Number(t.min) || 1)),
        percent: Math.max(1, Math.min(90, Math.round(Number(t.percent) || 1))),
      }))
      .sort((a, b) => a.min - b.min);

    const payload: PuzzleConfig = {
      slots: config.slots,
      rows: parsedRows,
      price: Math.round(hexPrice),
      tiers: cleanedTiers,
      custom_extra: Math.max(0, Number(config.custom_extra) || 0),
    };

    setSaving(true);
    try {
      await savePuzzleConfig(payload);
      await onRefresh();
      showToast('success', 'تم حفظ إعدادات الإطارات السداسية');
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'تعذر الحفظ');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form dir="rtl" onSubmit={handleSave} className="space-y-5 max-w-4xl">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Hexagon className="h-5 w-5 text-[#00AEEF]" />
          <h2 className="font-arabic text-xl font-bold text-[#1B5870]">
            إعدادات الإطارات السداسية (INFINITE PUZZEL)
          </h2>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#00AEEF] px-5 py-2 font-arabic text-xs text-white shadow cursor-pointer disabled:opacity-60"
        >
          <Save className="h-4 w-4" />
          <span>{saving ? 'جاري الحفظ...' : 'حفظ الإعدادات'}</span>
        </button>
      </div>

      <div className="rounded-2xl bg-white border border-slate-200 p-4 space-y-2">
        <label className="block font-arabic text-sm font-bold text-[#1B5870]">
          سعر السداسي الواحد (DA) <span className="text-red-500">*</span>
        </label>
        <p className="font-arabic text-xs text-slate-500">
          السعر الأساسي المعتمد لكل قطعة سداسية واحدة قبل خصومات الكمية
        </p>
        <NumberInput
          min={1}
          value={config.price ?? null}
          onValueChange={(v) =>
            setConfig((prev) => ({ ...prev, price: v ?? 0 }))
          }
          className="w-full max-w-xs rounded-xl border border-slate-200 px-3 py-2 font-latin text-sm"
        />
      </div>

      <PuzzleTiersEditor
        tiers={config.tiers}
        onAddTier={addTier}
        onUpdateTier={updateTier}
        onRemoveTier={(idx) =>
          setConfig((prev) => ({ ...prev, tiers: prev.tiers.filter((_, i) => i !== idx) }))
        }
      />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-2xl bg-white border border-slate-200 p-4 space-y-2">
          <h3 className="font-arabic text-sm font-bold text-[#1B5870]">
            إضافة الصورة الخاصة (Custom Extra)
          </h3>
          <p className="font-arabic text-xs text-slate-500">
            المبلغ الإضافي لكل سداسي بصورة مرفوعة من العميل (DA)
          </p>
          <NumberInput
            min={0}
            value={config.custom_extra}
            onValueChange={(v) =>
              setConfig((prev) => ({ ...prev, custom_extra: Math.max(0, v ?? 0) }))
            }
            className="w-full rounded-xl border border-slate-200 px-3 py-2 font-latin text-sm"
          />
        </div>

        <div className="rounded-2xl bg-white border border-slate-200 p-4 space-y-2">
          <h3 className="font-arabic text-sm font-bold text-[#1B5870]">توزيع الشبكة السداسية</h3>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block font-arabic text-[10px] text-slate-500">عدد الخانات</label>
              <NumberInput
                min={1}
                value={config.slots}
                onValueChange={(v) =>
                  setConfig((prev) => ({ ...prev, slots: Math.max(1, v ?? 1) }))
                }
                className="w-full rounded-xl border border-slate-200 px-3 py-2 font-latin text-xs"
              />
            </div>
            <div className="col-span-2">
              <label className="block font-arabic text-[10px] text-slate-500">
                الصفوف (مفصولة بفاصلة)
              </label>
              <input
                dir="ltr"
                type="text"
                value={rowsText}
                onChange={(e) => setRowsText(e.target.value)}
                placeholder="11, 10, 11, 10, 11"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 font-latin text-xs"
              />
            </div>
          </div>
          <p className={`font-arabic text-[11px] ${rowsSum === config.slots ? 'text-[#2DBE3C]' : 'text-[#E03A3E]'}`}>
            مجموع الصفوف: {rowsSum} / {config.slots}
          </p>
        </div>
      </div>

      <AdminConfirmBar
        visible={isDirty}
        saving={saving}
        message="تم تعديل إعدادات الإطارات السداسية — تأكيد أم رجوع؟"
        confirmLabel="تأكيد التعديل"
        cancelLabel="رجوع"
        onConfirm={() => void handleSave()}
        onCancel={handleRevert}
      />
    </form>
  );
}
