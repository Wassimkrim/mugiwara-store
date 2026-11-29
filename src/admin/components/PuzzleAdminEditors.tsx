import { Plus, Trash2 } from 'lucide-react';
import NumberInput from '../components/NumberInput';
import type { PuzzleTier } from '../../types/store';

export function PuzzleTiersEditor(props: {
  tiers: PuzzleTier[];
  onAddTier: () => void;
  onUpdateTier: (idx: number, patch: Partial<PuzzleTier>) => void;
  onRemoveTier: (idx: number) => void;
}) {
  const { tiers, onAddTier, onUpdateTier, onRemoveTier } = props;
  return (
    <div className="rounded-2xl bg-white border border-slate-200 p-4 space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="font-arabic text-sm font-bold text-[#1B5870]">
          شرائح الخصم حسب عدد السداسيات (1% - 90%)
        </h3>
        <button
          type="button"
          onClick={onAddTier}
          className="inline-flex items-center gap-1 rounded-xl bg-[#EBF7FD] border border-[#8ED8F8] px-3 py-1.5 font-arabic text-xs text-[#1B5870] cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5 text-[#00AEEF]" />
          <span>إضافة شريحة</span>
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
        {tiers.map((tier, idx) => (
          <div
            key={idx}
            className="flex items-end gap-2 rounded-xl border border-slate-200 p-2.5 bg-slate-50/50"
          >
            <div className="flex-1">
              <label className="block font-arabic text-[10px] text-slate-500">الحد الأدنى (قطع)</label>
              <NumberInput
                min={1}
                value={tier.min}
                onValueChange={(v) => onUpdateTier(idx, { min: Math.max(1, v ?? 1) })}
                className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-latin text-xs"
              />
            </div>
            <div className="flex-1">
              <label className="block font-arabic text-[10px] text-slate-500">الخصم (%)</label>
              <NumberInput
                min={1}
                max={90}
                value={tier.percent}
                onValueChange={(v) =>
                  onUpdateTier(idx, { percent: Math.max(1, Math.min(90, v ?? 1)) })
                }
                className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-latin text-xs"
              />
            </div>
            <button
              type="button"
              onClick={() => onRemoveTier(idx)}
              className="p-2 rounded-lg bg-red-50 text-red-600 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
