import React from 'react';

interface ColorPickerProps {
  label: string;
  value: string;
  onChange: (hex: string) => void;
  hint?: string;
}

export default function ColorPicker({
  label,
  value,
  onChange,
  hint,
}: ColorPickerProps) {
  const safeHex = /^#[0-9a-fA-F]{6}$/.test(value) ? value : '#00AEEF';

  return (
    <div dir="rtl" className="rounded-xl border border-slate-200 bg-slate-50/70 p-2.5">
      <label className="block font-arabic text-xs text-slate-700 mb-1.5">{label}</label>
      <div className="flex items-center gap-2">
        <input
          type="color"
          value={safeHex}
          onChange={(e) => onChange(e.target.value.toUpperCase())}
          className="h-9 w-11 rounded-lg border border-slate-200 bg-white cursor-pointer shrink-0"
        />
        <input
          type="text"
          dir="ltr"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="#00AEEF"
          className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-latin text-xs text-slate-800 uppercase"
        />
      </div>
      {hint && <p className="mt-1 font-arabic text-[10px] text-slate-400">{hint}</p>}
    </div>
  );
}
